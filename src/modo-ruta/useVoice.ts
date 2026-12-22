import { useCallback, useEffect, useRef, useState } from 'react'
import type { FraseId } from './frases'
import { VoicePlayer } from './voice'

const MUTED_KEY = 'voz:silenciada'

function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === '1'
  } catch {
    return false
  }
}

export type Say = (frase: FraseId, options?: { name?: string; urgent?: boolean }) => void

export function useVoice(): { muted: boolean; blocked: boolean; say: Say; toggleMuted: () => void; unlock: () => void } {
  const [muted, setMuted] = useState(loadMuted)
  // True when the page was opened without a tap: the browser stays silent until there is one.
  const [blocked, setBlocked] = useState(false)
  const [player] = useState(() => new VoicePlayer(setBlocked))
  const mutedRef = useRef(muted)

  useEffect(() => () => player.stop(), [player])

  const say = useCallback<Say>(
    (frase, options) => {
      if (!mutedRef.current) player.say(frase, options)
    },
    [player],
  )

  function toggleMuted() {
    const next = !muted
    mutedRef.current = next
    setMuted(next)
    try {
      localStorage.setItem(MUTED_KEY, next ? '1' : '0')
    } catch {
      // Storage blocked: the choice lasts for this session.
    }
    if (next) player.stop()
    else player.say('voz-activada')
  }

  return { muted, blocked: blocked && !muted, say, toggleMuted, unlock: () => player.say('voz-activada', { urgent: true }) }
}
