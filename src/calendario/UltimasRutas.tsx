import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { recogidas } from '../historial/jornada'
import { duracion, resumen } from '../historial/resumen'
import type { Jornada, Ruta } from '../types'
import { Separador } from './Separador'

const LIMIT = 5
const whenFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })

interface Props {
  jornadas: Jornada[]
  today: string
  /** To offer seeing the ones that still exist. */
  rutas: Ruta[] | null
  /** Name of another driver, null for one's own. */
  otherName: (autorUid: string) => string | null
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse gap-[2px] min-w-0">
      <dt className="text-label-sm font-normal text-on-surface-variant">{label}</dt>
      <dd className="font-headline text-[22px] narrow:text-[18px] leading-[26px] tabular-nums whitespace-nowrap">{value}</dd>
    </div>
  )
}

/** What has been done lately, to take in at a glance. */
export function UltimasRutas({ jornadas, today, rutas, otherName }: Props) {
  const { rutas: latest, semana } = resumen(jornadas, today, LIMIT)

  return (
    <section aria-labelledby="ultimas" className="flex flex-col gap-md pt-lg">
      <Separador variant={0} />
      <h2 id="ultimas" className="text-title-lg">Últimas rutas</h2>
      {latest.length === 0 && <p className="text-body-md text-on-surface-variant">Aquí aparecerán las rutas que vayas haciendo.</p>}
      {semana.jornadas > 0 && (
        <dl aria-label="Esta semana" className="flex flex-wrap justify-between gap-x-lg gap-y-md rounded-lg p-lg narrow:p-md border border-primary/40 bg-primary/10">
          <Figure label={semana.jornadas === 1 ? 'ruta esta semana' : 'rutas esta semana'} value={String(semana.jornadas)} />
          <Figure label="recogidas" value={String(semana.recogidas)} />
          <Figure label="recogiendo" value={duracion(semana.milisegundos) ?? '0 min'} />
        </dl>
      )}
      {latest.map(({ ultima, milisegundos, vecesSemana }, i) => {
        const other = otherName(ultima.autorUid)
        const exists = rutas?.some((r) => r.id === ultima.rutaId)
        return (
          <Fragment key={ultima.id}>
            {i > 0 && <Separador variant={i} />}
            <article className="rounded-lg p-lg narrow:p-md border border-outline-variant bg-surface-container-low flex flex-col gap-md break-words">
              <div className="flex flex-col gap-xs">
                <h3 className="text-title-lg uppercase">{ultima.rutaNombre}</h3>
                <p className="text-body-md text-on-surface-variant first-letter:uppercase">{whenFormat.format(ultima.terminadaEn.toDate())}</p>
                {other && <p className="text-label-sm text-secondary">De {other}</p>}
              </div>
              <dl className="flex flex-wrap justify-between gap-x-lg gap-y-md">
                <Figure label="duración" value={duracion(milisegundos) ?? 'Sin dato'} />
                <Figure label="recogidas" value={`${recogidas(ultima)}/${ultima.total}`} />
                {vecesSemana > 0 && <Figure label="esta semana" value={`${vecesSemana} ${vecesSemana === 1 ? 'vez' : 'veces'}`} />}
              </dl>
              {ultima.sinRecoger.length > 0 && (
                <p className="flex items-center gap-sm text-body-md">
                  <Icon name="report" className="text-[20px] text-error shrink-0" />
                  {ultima.sinRecoger.length} sin recoger
                </p>
              )}
              {exists && (
                <Link to={`/ruta/${ultima.rutaId}/ver`} className="btn-secondary w-full">
                  <Icon name="map" className="text-[22px]" />
                  Ver ruta
                </Link>
              )}
            </article>
          </Fragment>
        )
      })}
      {latest.length > 0 && (
        <Link to="/historial" className="btn-secondary w-full">
          <Icon name="history" className="text-[22px]" />
          Ver todo el historial
        </Link>
      )}
    </section>
  )
}
