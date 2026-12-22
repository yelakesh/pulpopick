import { useState } from 'react'
import { Icon } from '../components/Icon'
import { AvisoSheet } from './AvisoSheet'

interface Props {
  /** Where in the app the user is, sent with the report. */
  screen: string
  withText?: boolean
  className?: string
}

const LABEL = 'Avisar de un fallo o idea'

export function AvisoButton({ screen, withText, className = '' }: Props) {
  // Fixed on opening: the screen may change behind the sheet.
  const [openOn, setOpenOn] = useState<string | null>(null)
  return (
    <>
      {withText ? (
        <button type="button" onClick={() => setOpenOn(screen)} className={`btn-secondary ${className}`}>
          <Icon name="feedback" className="text-[20px] shrink-0" />
          {LABEL}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpenOn(screen)}
          aria-label={LABEL}
          title={LABEL}
          className={`inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline shrink-0 ${className}`}
        >
          <Icon name="feedback" className="text-[22px]" />
        </button>
      )}
      {openOn !== null && <AvisoSheet screen={openOn} onClose={() => setOpenOn(null)} />}
    </>
  )
}
