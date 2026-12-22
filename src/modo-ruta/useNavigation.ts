import { useMemo, useRef, useState } from 'react'
import { distanceMeters } from '../mapa/geo'
import type { GpsPosition } from '../mapa/useGeolocation'
import type { Parada, PuntoRastro } from '../types'
import { INITIAL_ADVANCE, isPassed, nextStop, stepAdvance, undoAdvance, type AdvanceState } from './autoAdvance'
import type { FraseId } from './frases'
import { buildTrack, findTurns, initialTrackState, placeStops, pointIndexAt, stepTrack, type TrackState, type Turn, type TurnKind } from './guidance'
import type { Say } from './useVoice'

const TURN_NOW_M = 40
const TURN_SOON_MIN_M = 60
const SOON_MAX_M = 120
const STOP_CLOSE_M = 70
const STOP_SILENT_M = 30
/** Slower than this (m/s) the truck is stopped. */
const STOPPED_SPEED = 1
/** Going back this far along the trail means its turns are ahead again. */
const BACKWARDS_M = 60

const TURN_SOON: Record<TurnKind, FraseId> = { left: 'giro-izquierda-100', right: 'giro-derecha-100', uturn: 'cambio-sentido-100' }
const TURN_NOW: Record<TurnKind, FraseId> = { left: 'giro-izquierda', right: 'giro-derecha', uturn: 'cambio-sentido' }

interface Params {
  /** Saved trail used as the guide. Fewer than two points means no guidance along the way. */
  guide: PuntoRastro[]
  paradas: Parada[]
  doneIds: string[]
  onDone: (ids: string[]) => void
  say: Say
}

// Follows the truck along the saved trail: next turn, distance to the next stop, automatic stop
// completion and voice prompts. `onFix` must receive every GPS fix.
export function useNavigation({ guide, paradas, doneIds, onDone, say }: Params) {
  const { track, turns, stopAlong } = useMemo(() => {
    const built = buildTrack(guide)
    const placed = built ? placeStops(built, paradas) : []
    return {
      track: built,
      turns: built ? findTurns(built) : [],
      stopAlong: new Map(paradas.map((p, i) => [p.id, placed[i] ?? null])),
    }
  }, [guide, paradas])

  // Resuming a half-done route: the truck is expected around the last finished stop.
  const [view, setView] = useState<TrackState>(() =>
    initialTrackState(Math.max(0, ...paradas.filter((p) => doneIds.includes(p.id)).map((p) => stopAlong.get(p.id) ?? 0))),
  )
  // Fixes can arrive faster than React renders, so the working state lives in refs.
  const trackState = useRef(view)
  const [advanceView, setAdvanceView] = useState<AdvanceState>(INITIAL_ADVANCE)
  const advance = useRef(advanceView)
  const said = useRef(new Set<string>())

  function setAdvance(next: AdvanceState) {
    advance.current = next
    setAdvanceView(next)
  }

  function once(key: string, frase: FraseId, options?: Parameters<Say>[1]) {
    if (said.current.has(key)) return false
    said.current.add(key)
    say(frase, options)
    return true
  }

  function distanceTo(p: Parada, fix: { lat: number; lng: number }, state: TrackState): number {
    const straight = distanceMeters(fix.lat, fix.lng, p.lat, p.lng)
    const at = stopAlong.get(p.id) ?? null
    // Already driven past it (or no guide): the way back is unknown, so use the straight line.
    if (!state.onTrack || at === null || at < state.along) return straight
    return Math.max(straight, at - state.along)
  }

  function announceTurns(state: TrackState, collecting: boolean) {
    const index = turns.findIndex((t) => t.at > state.along)
    if (index === -1) return
    const turn = turns[index]
    const d = turn.at - state.along
    // While a bin is being emptied the turn can wait: it would cut the note of the stop.
    if (d <= TURN_NOW_M && collecting) return
    if (d <= TURN_NOW_M) once(`turn:${index}`, TURN_NOW[turn.kind], { urgent: true })
    else if (d <= SOON_MAX_M && d >= TURN_SOON_MIN_M) once(`turn-soon:${index}`, TURN_SOON[turn.kind])
  }

  function onFix(fix: GpsPosition) {
    const pending = paradas.filter((p) => !doneIds.includes(p.id))
    if (pending.length === 0) return

    let state = trackState.current
    if (track) {
      const before = state
      state = stepTrack(track, before, fix)
      trackState.current = state
      setView(state)
      if (state.offRoute && !before.offRoute) say('fuera-ruta')
      if (!state.offRoute && before.offRoute) say('vuelta-ruta')
      if (state.along < before.along - BACKWARDS_M) {
        turns.forEach((t, i) => {
          if (t.at <= state.along) return
          said.current.delete(`turn:${i}`)
          said.current.delete(`turn-soon:${i}`)
        })
      }
    }

    const step = stepAdvance(advance.current, {
      fix,
      pending,
      along: state.onTrack ? state.along : null,
      stopAlong: (id) => stopAlong.get(id) ?? null,
    })
    setAdvance(step.state)

    if (step.done.length > 0) {
      onDone(step.done.map((p) => p.id))
      if (step.done.length === pending.length) {
        say('ruta-completada')
        return
      }
      say('parada-hecha')
    }
    for (const p of step.reached) once(`reached:${p.id}`, 'llegada', { name: [p.nombre?.trim(), p.nota?.trim()].filter(Boolean).join('. ') })

    // Several at once (back from Maps, for example) are told in one go.
    const missed = step.passed.filter((p) => !said.current.has(`passed:${p.id}`))
    for (const p of missed) said.current.add(`passed:${p.id}`)
    if (missed.length > 0) say('parada-sin-marcar', { name: missed.length === 1 ? missed[0].nombre?.trim() : undefined })

    const remaining = pending.filter((p) => !step.done.includes(p))
    const next = nextStop(step.state, remaining)
    if (next && !step.state.arrived.includes(next.id)) {
      const d = distanceTo(next, fix, state)
      if (d <= SOON_MAX_M && d > STOP_SILENT_M) {
        const isNew = once(`near:${next.id}`, d > STOP_CLOSE_M ? 'parada-100' : 'parada-cerca', { name: next.nombre?.trim() })
        if (isNew && remaining.length === 1) say('ultima-parada')
      }
    }
    // Last, because an imminent turn interrupts everything else.
    if (state.onTrack && track) announceTurns(state, step.state.arrived.length > 0 && fix.speed !== null && fix.speed < STOPPED_SPEED)
  }

  const allPending = paradas.filter((p) => !doneIds.includes(p.id))
  const next = nextStop(advanceView, allPending)
  const nextTurn: Turn | null = view.onTrack ? (turns.find((t) => t.at > view.along) ?? null) : null

  return {
    onFix,
    next,
    /** Driven past without being detected. Not the next stop, which is already on screen. */
    passed: allPending.filter((p) => p !== next && isPassed(advanceView, p.id)),
    /** Trail points already behind the truck. */
    drivenIndex: track && view.started ? pointIndexAt(track, view.along) : 0,
    hasGuide: track !== null,
    onTrack: view.onTrack,
    offRoute: view.offRoute,
    /** False while still driving to the start of the trail. */
    started: view.started,
    turn: nextTurn && { kind: nextTurn.kind, distance: nextTurn.at - view.along },
    distanceFrom: (position: GpsPosition | null) => (next && position ? distanceTo(next, position, view) : null),
    /** The stop was marked by hand; without this the voice would stay silent at the end. */
    manualDone(id: string) {
      onDone([id])
      if (paradas.every((p) => p.id === id || doneIds.includes(p.id))) say('ruta-completada', { urgent: true })
    },
    undone(id: string) {
      setAdvance(undoAdvance(advance.current, id))
      said.current.delete(`reached:${id}`)
      // Undone on purpose: no need to say that it is still pending.
      said.current.add(`passed:${id}`)
    },
    restart() {
      setAdvance(INITIAL_ADVANCE)
      said.current.clear()
      trackState.current = initialTrackState(0)
      setView(trackState.current)
    },
  }
}
