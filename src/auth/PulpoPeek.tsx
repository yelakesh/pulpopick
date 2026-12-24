import { prefersReducedMotion } from '../components/motion'
import { PulpoDefs, PulpoHead, Tentacle } from '../components/Pulpo'
import { armFrames, type Arm, type Point } from '../components/tentacle'
import './PulpoPeek.css'

/** Height of the drawing where the form starts. */
const EDGE = 130

const GRIP_LEFT: Arm = { spine: [[94, 114], [68, 106], [46, 110], [34, 126], [35, 144], [46, 150], [51, 141]], from: 11.5, to: 3.4, sway: 2.5, phase: 0, suckers: 1 }
const GRIP_RIGHT: Arm = { spine: [[146, 114], [172, 106], [194, 110], [206, 126], [205, 144], [194, 150], [189, 141]], from: 11.5, to: 3.4, sway: 2.5, phase: 0.5, suckers: -1 }
const COVER_LEFT: Arm = { spine: [[74, 200], [72, 160], [70, 126], [78, 100], [98, 90], [110, 100], [101, 109], [93, 101]], from: 13, to: 7, sway: 1.2, phase: 0, suckers: -1 }
const COVER_RIGHT: Arm = { spine: [[166, 200], [168, 160], [170, 126], [162, 100], [142, 90], [130, 100], [139, 109], [147, 101]], from: 13, to: 7, sway: 1.2, phase: 0.5, suckers: 1 }

const gripLeft = armFrames(GRIP_LEFT)
const gripRight = armFrames(GRIP_RIGHT)
const coverLeft = armFrames(COVER_LEFT)
const coverRight = armFrames(COVER_RIGHT)

interface Props {
  /** The box being filled in: it follows the email and looks away from the password. */
  field: 'email' | 'password' | null
  /** How much has been written in the email, so that the eyes follow it. */
  emailLength: number
  /** The password can be read on the screen: it peeks with one eye. */
  passwordShown: boolean
}

// The octopus leaning over the top edge of the form. The body is cut at the edge, as if it were behind, and
// two arms hang in front. It only knows how long the email is, never what is written.
export function PulpoPeek({ field, emailLength, passwordShown }: Props) {
  const repeat = prefersReducedMotion() ? null : 'indefinite'
  const covering = field === 'password'
  const gaze: Point | undefined = field === 'email' ? [Math.min(emailLength, 26) * 0.35 - 4.5, 4] : covering ? [0, 4] : undefined
  return (
    <svg viewBox={`0 0 240 ${EDGE}`} fill="none" className="pulpo-peek" aria-hidden="true">
      <PulpoDefs />
      <clipPath id="pulpo-peek-edge">
        <rect x="-20" y="-60" width="280" height={60 + EDGE} />
      </clipPath>
      <g className="pulpo-peek-arms">
        <Tentacle frames={gripLeft} fill="url(#pulpo-arm)" repeat={repeat} />
        <Tentacle frames={gripRight} fill="url(#pulpo-arm)" repeat={repeat} />
      </g>
      <g clipPath="url(#pulpo-peek-edge)">
        <g className="pulpo-peek-rise">
          <PulpoHead gaze={gaze} />
          <g className={`pulpo-cover ${covering ? 'pulpo-cover--up' : ''}`}>
            <Tentacle frames={coverLeft} fill="url(#pulpo-arm)" repeat={repeat} />
          </g>
          <g className={`pulpo-cover ${covering ? (passwordShown ? 'pulpo-cover--half' : 'pulpo-cover--up') : ''}`}>
            <Tentacle frames={coverRight} fill="url(#pulpo-arm)" repeat={repeat} />
          </g>
        </g>
      </g>
    </svg>
  )
}
