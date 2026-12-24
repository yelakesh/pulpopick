import { Pulpo } from './Pulpo'

interface Props {
  /** What the app is doing. With null it is just a drawing, for example in an empty list. */
  message?: string | null
  size?: number
}

export function PulpoLoader({ message = 'Grabando y trazando ruta...', size = 160 }: Props) {
  return (
    <div className="pulpo-loader-container" role={message ? 'status' : undefined}>
      <div style={{ width: size }}>
        <Pulpo />
      </div>
      {message && <p className="pulpo-loader-text">{message}</p>}
    </div>
  )
}
