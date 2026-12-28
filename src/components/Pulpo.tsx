import type { ReactNode } from 'react'
import { prefersReducedMotion } from './motion'
import { armFrames, GREETING, greetingFrames, type Arm, type ArmFrames, type Point } from './tentacle'
import './Pulpo.css'

interface Props {
  className?: string
  /** `party`: arms up and happy eyes, for a finished route. `greeting`: every now and then it raises an arm and waves.
   * `empty`: it turns a bin upside down, nothing falls out and it is sad, for when there is nothing. */
  mood?: 'normal' | 'party' | 'greeting' | 'empty'
  /** The pin has a tick instead of its hole. */
  check?: boolean
  /** Without it, only the octopus: whoever uses it draws the scene. */
  scene?: boolean
  /** How many times the arms move before resting. Forever by default. */
  loops?: number
}

const LOOP = '3.2s'
// Twice the other one, so that the resting arm ripples in time with the rest.
const GREETING_LOOP = '6.4s'

// Eight arms, as it should be: four behind and two in front on the road, one waving and one with the pin.
const BACK: Arm[] = [
  { spine: [[94, 118], [68, 128], [48, 146], [38, 168], [24, 172], [17, 161], [25, 154]], from: 10, to: 3, sway: 4, phase: 0.1, suckers: -1 },
  { spine: [[146, 118], [172, 128], [192, 146], [202, 168], [216, 172], [223, 161], [215, 154]], from: 10, to: 3, sway: 4, phase: 0.6, suckers: 1 },
  { spine: [[112, 124], [108, 146], [112, 166], [104, 184], [91, 188], [85, 179]], from: 10, to: 3, sway: 3, phase: 0.45, suckers: -1 },
  { spine: [[128, 124], [132, 146], [128, 166], [136, 184], [149, 188], [155, 179]], from: 10, to: 3, sway: 3, phase: 0.95, suckers: 1 },
]
const FRONT: Arm[] = [
  { spine: [[102, 122], [88, 142], [80, 164], [66, 181], [49, 182], [43, 169], [54, 164]], from: 11.5, to: 3.2, sway: 4, phase: 0.3, suckers: -1 },
  { spine: [[138, 122], [152, 142], [160, 164], [174, 181], [191, 182], [197, 169], [186, 164]], from: 11.5, to: 3.2, sway: 4, phase: 0.8, suckers: 1 },
]
const WAVING: Arm = { spine: [[92, 112], [64, 116], [38, 104], [24, 80], [30, 56], [46, 52], [51, 65], [41, 70]], from: 11.5, to: 3.2, sway: 9, phase: 0, suckers: 1 }
const HOLDING: Arm = { spine: [[148, 112], [176, 116], [200, 108], [214, 92], [210, 77], [198, 74], [193, 82], [200, 86]], from: 11.5, to: 3.2, sway: 4, phase: 0.5, suckers: -1 }

// Hanging by its side, until it goes up to WAVING.
const RESTING: Arm = { ...WAVING, spine: [[92, 112], [64, 112], [42, 122], [28, 138], [22, 154], [10, 158], [5, 148], [13, 143]], sway: 4 }

// Both raised, for the party.
const CHEER_LEFT: Arm = { spine: [[92, 112], [62, 106], [42, 86], [36, 58], [44, 34], [58, 30], [62, 42], [53, 46]], from: 11.5, to: 3.2, sway: 10, phase: 0, suckers: 1 }
const CHEER_RIGHT: Arm = { spine: [[148, 112], [178, 108], [200, 90], [206, 70], [198, 58], [187, 61], [186, 70], [194, 73]], from: 11.5, to: 3.2, sway: 8, phase: 0.5, suckers: -1 }

// Holding the bin low by its side, until it lifts it to BIN_UP and shakes it.
const BIN_LOW: Arm = { spine: [[148, 112], [178, 114], [200, 122], [214, 128], [222, 124], [220, 116]], from: 11.5, to: 3.6, sway: 2, phase: 0.5, suckers: -1 }
const BIN_UP: Point[] = [[148, 112], [178, 106], [198, 92], [208, 72], [208, 54], [200, 48]]

const back = BACK.map(armFrames)
const front = FRONT.map(armFrames)
const waving = armFrames(WAVING)
const holding = armFrames(HOLDING)
const greeting = greetingFrames(RESTING, WAVING.spine)
const binArm = greetingFrames(BIN_LOW, BIN_UP)
const hanging = armFrames(RESTING)
const cheerLeft = armFrames(CHEER_LEFT)
const cheerRight = armFrames(CHEER_RIGHT)

export type Repeat = number | 'indefinite'

function Morph({ frames, repeat, keyTimes }: { frames: string[]; repeat: Repeat; keyTimes?: string }) {
  return <animate attributeName="d" dur={keyTimes ? GREETING_LOOP : LOOP} keyTimes={keyTimes} repeatCount={repeat} values={frames.join(';')} />
}

/** `repeat` null: it does not move. */
export function Tentacle({ frames, fill, repeat }: { frames: ArmFrames & { keyTimes?: string }; fill: string; repeat: Repeat | null }) {
  return (
    <>
      <path d={frames.outline[0]} fill={fill} className="pulpo-outline">{repeat && <Morph frames={frames.outline} repeat={repeat} keyTimes={frames.keyTimes} />}</path>
      {/* A dotted line: each dot is a sucker, and they all follow the arm. */}
      <path d={frames.suckers[0]} className="pulpo-suckers">{repeat && <Morph frames={frames.suckers} repeat={repeat} keyTimes={frames.keyTimes} />}</path>
      <path d={frames.shine[0]} className="pulpo-shine">{repeat && <Morph frames={frames.shine} repeat={repeat} keyTimes={frames.keyTimes} />}</path>
    </>
  )
}

function Eye({ x, gaze }: { x: number; gaze?: Point }) {
  return (
    <g transform={`translate(${x} 99)`}>
      <ellipse rx="11" ry="13" fill="#0f2027" />
      <g className="pulpo-gaze" style={gaze && { animation: 'none', transform: `translate(${gaze[0]}px, ${gaze[1]}px)` }}>
        <ellipse cy="5" rx="7" ry="5.5" fill="url(#pulpo-iris)" />
        <circle cx="-3" cy="-5" r="4.2" fill="#fff" />
        <circle cx="4" cy="3.5" r="1.8" fill="#fff" opacity="0.9" />
      </g>
    </g>
  )
}

/** Swaps the open eyes for the closed ones, and the same for the mouth, in time with the arm. */
function Blink({ values, repeat }: { values: string; repeat: Repeat }) {
  return <animate attributeName="opacity" calcMode="discrete" dur={GREETING_LOOP} repeatCount={repeat} keyTimes={`0;${GREETING.up + 0.04};${GREETING.down + 0.04}`} values={values} />
}

/** Leans towards the arm that waves, rocking a little with it. */
function Tilt({ repeat }: { repeat: Repeat }) {
  const { up, wave, down, rest } = GREETING
  const quarter = (down - wave) / 4
  const steps = [[0, 0], [up, 0], [wave, -8], [wave + quarter, -5], [wave + 2 * quarter, -8], [wave + 3 * quarter, -5], [down, -8], [rest, 0], [1, 0]]
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      dur={GREETING_LOOP}
      repeatCount={repeat}
      calcMode="spline"
      keyTimes={steps.map(([time]) => time.toFixed(4)).join(';')}
      keySplines={steps.slice(1).map(() => '0.4 0 0.6 1').join(';')}
      values={steps.map(([, angle]) => `${angle} 120 126`).join(';')}
    />
  )
}

const HEAD = 'M120 30C82 30 62 58 66 90C68 106 78 114 82 123C90 138 150 138 158 123C162 114 172 106 174 90C178 58 158 30 120 30Z'
const ROAD = 'M4 211A330 330 0 0 1 236 211'

function Pin({ check }: { check: boolean }) {
  return (
    <g transform="translate(-1 -5)">
      <g className="pulpo-pin">
        <circle cy="-44" r="15" className="pulpo-ping" />
        <path d="M0 0C-3-13-18-25-18-43A18 18 0 1 1 18-43C18-25 3-13 0 0Z" fill="url(#pulpo-pin)" className="pulpo-outline" />
        {check ? (
          <path d="M-8-43L-2-37L8-49" stroke="#3c9914" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <circle cy="-43" r="7.5" fill="#58bd1a" stroke="#0f2027" strokeWidth="3.5" />
        )}
      </g>
    </g>
  )
}

// The story of the empty bin, as parts of the loop. The arm is up from GREETING.wave to GREETING.down.
const SAD = { from: 0.46, to: 0.94 }

/** Upright, upside down while it is shaken, and upright again. */
const BIN_TURN = [[0, 0], [GREETING.up, 0], [0.3, 168], [0.34, 152], [0.38, 180], [0.42, 155], [0.46, 178], [0.5, 168], [GREETING.down, 168], [GREETING.rest, 0], [1, 0]]

/** The bin in the tip of the arm: nothing ever comes out of it. */
function Bin({ tip, keyTimes, repeat }: { tip: Point[]; keyTimes: string; repeat: Repeat | null }) {
  return (
    <g transform={`translate(${tip[0].join(' ')})`}>
      {repeat && <animateTransform attributeName="transform" type="translate" dur={GREETING_LOOP} keyTimes={keyTimes} repeatCount={repeat} values={tip.map((p) => p.join(' ')).join(';')} />}
      <g>
        {repeat && (
          <animateTransform attributeName="transform" type="rotate" dur={GREETING_LOOP} repeatCount={repeat} keyTimes={BIN_TURN.map(([time]) => time).join(';')} values={BIN_TURN.map(([, angle]) => angle).join(';')} />
        )}
        {/* Bigger than life, to be read at a glance. The open mouth shows the dark, empty inside. */}
        <g transform="scale(1.35)">
        <path d="M-17-20H21L17 22Q16 28 10 28H-6Q-12 28-13 22Z" fill="#3ddc97" className="pulpo-outline" />
        <ellipse cx="2" cy="-20" rx="19" ry="6" fill="#06120e" stroke="#8ef0c4" strokeWidth="3.5" />
        <path d="M-6-7L-4 17M2-7V17M10-7L8 17" stroke="#0f4d39" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      </g>
      {/* Shake marks. */}
      <path d="M-36-12Q-44 0-36 12M42-12Q50 0 42 12" stroke="#a9b9c4" strokeWidth="3.5" strokeLinecap="round" opacity="0">
        {repeat && <animate attributeName="opacity" calcMode="discrete" dur={GREETING_LOOP} repeatCount={repeat} keyTimes="0;0.3;0.5" values="0;1;0" />}
      </path>
    </g>
  )
}

/** Shows its content only during the sad part of the loop, or only outside it. Still, it is always sad. */
function While({ sad, repeat, children }: { sad: boolean; repeat: Repeat | null; children: ReactNode }) {
  return (
    <g opacity={sad ? 1 : 0}>
      {repeat && <animate attributeName="opacity" calcMode="discrete" dur={GREETING_LOOP} repeatCount={repeat} keyTimes={`0;${SAD.from};${SAD.to}`} values={sad ? '0;1;0' : '1;0;1'} />}
      {children}
    </g>
  )
}

/** The road of the logos, over the curve of the planet. Drawn inside an SVG that also has the octopus or its own. */
export function PulpoRoad() {
  return (
    <>
      <defs>
        <linearGradient id="pulpo-fade">
          <stop offset="0%" stopColor="#000" />
          <stop offset="22%" stopColor="#fff" />
          <stop offset="78%" stopColor="#fff" />
          <stop offset="100%" stopColor="#000" />
        </linearGradient>
        <mask id="pulpo-road-ends" maskUnits="userSpaceOnUse" x="0" y="150" width="240" height="90">
          <rect y="150" width="240" height="90" fill="url(#pulpo-fade)" />
        </mask>
      </defs>
      <g mask="url(#pulpo-road-ends)">
        <path d={ROAD} stroke="#7d95a3" strokeWidth="36" />
        <path d={ROAD} stroke="#1b2c37" strokeWidth="32" />
        <path d={ROAD} stroke="#9cf032" strokeWidth="4" strokeDasharray="16 12" className="pulpo-road-dash" />
      </g>
    </>
  )
}

/** Colours shared by everything that draws the octopus. */
export function PulpoDefs() {
  return (
    <defs>
      <radialGradient id="pulpo-skin" cx="36%" cy="24%" r="82%">
        <stop offset="0%" stopColor="#d8ff7a" />
        <stop offset="38%" stopColor="#9cf032" />
        <stop offset="74%" stopColor="#58bd1a" />
        <stop offset="100%" stopColor="#2b7f1c" />
      </radialGradient>
      <linearGradient id="pulpo-arm" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="190">
        <stop offset="0%" stopColor="#b4f84c" />
        <stop offset="45%" stopColor="#6fcf1f" />
        <stop offset="55%" stopColor="#58b81a" />
        <stop offset="100%" stopColor="#8fe32c" />
      </linearGradient>
      <linearGradient id="pulpo-arm-back" gradientUnits="userSpaceOnUse" x1="0" y1="118" x2="0" y2="190">
        <stop offset="0%" stopColor="#1f6417" />
        <stop offset="100%" stopColor="#4aa31a" />
      </linearGradient>
      <linearGradient id="pulpo-pin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor="#cfe6d8" />
      </linearGradient>
      <radialGradient id="pulpo-iris" cx="50%" cy="100%" r="100%">
        <stop offset="0%" stopColor="#9cf032" />
        <stop offset="100%" stopColor="#9cf032" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="pulpo-glow">
        <stop offset="0%" stopColor="#9cf032" stopOpacity="0.34" />
        <stop offset="100%" stopColor="#9cf032" stopOpacity="0" />
      </radialGradient>
      <clipPath id="pulpo-head-clip">
        <path d={HEAD} />
      </clipPath>
    </defs>
  )
}

/** `gaze`: where the eyes look, instead of wandering on their own. `calm`: mouth closed.
 * `greets`: while the arm waves, the eyes close, the mouth opens and the head tilts. */
export function PulpoHead({
  happy = false,
  calm = false,
  gaze,
  greets = null,
  sad,
}: { happy?: boolean; calm?: boolean; gaze?: Point; greets?: Repeat | null; sad?: Repeat | null }) {
  // Given (even as null, without motion) it has a sad part.
  const droops = sad !== undefined
  return (
    <g className="pulpo-head">
      <g>
        {greets && <Tilt repeat={greets} />}
        {sad && (
          <animateTransform attributeName="transform" type="translate" dur={GREETING_LOOP} repeatCount={sad} keyTimes={`0;${SAD.from};${SAD.from + 0.08};${SAD.to - 0.06};${SAD.to};1`} values="0 0;0 0;0 7;0 7;0 0;0 0" />
        )}
        <path d={HEAD} fill="url(#pulpo-skin)" />
        <g clipPath="url(#pulpo-head-clip)">
          {/* Light bouncing back from the right, and shade under the chin. */}
          <path d="M146 41C166 54 172 82 163 108" stroke="#e4ffb0" strokeWidth="5" strokeLinecap="round" opacity="0.5" />
          <path d="M66 112C92 132 148 132 174 112V145H66Z" fill="#17530f" opacity="0.35" />
          <g fill="#2b7f1c" opacity="0.4">
            <circle cx="146" cy="52" r="5.5" />
            <circle cx="157" cy="66" r="3.5" />
            <circle cx="141" cy="66" r="2.6" />
          </g>
          <path d="M78 70C80 52 94 40 110 39C115 39 116 44 111 46C99 50 91 58 87 71C85 77 78 76 78 70Z" fill="#fff" opacity="0.72" />
          <circle cx="80" cy="84" r="3.4" fill="#fff" opacity="0.6" />
        </g>
        <path d={HEAD} className="pulpo-outline" />
        {(happy || greets) && (
          <path d="M88 103Q99 86 110 103M130 103Q141 86 152 103" stroke="#0f2027" strokeWidth="6" strokeLinecap="round" opacity={happy ? 1 : 0}>
            {greets && <Blink values="0;1;0" repeat={greets} />}
          </path>
        )}
        {!happy && (
          <g>
            {greets && <Blink values="1;0;1" repeat={greets} />}
            <g className="pulpo-eyes">
              <Eye x={99} gaze={gaze} />
              <Eye x={141} gaze={gaze} />
            </g>
          </g>
        )}
        <ellipse cx="87" cy="115" rx="5.5" ry="3.6" fill="#ff9d7a" opacity="0.8" />
        <ellipse cx="153" cy="115" rx="5.5" ry="3.6" fill="#ff9d7a" opacity="0.8" />
        {calm && (
          <path d="M110 112Q120 122 130 112" stroke="#0f2027" strokeWidth="4.5" strokeLinecap="round">
            {greets && <Blink values="1;0;1" repeat={greets} />}
          </path>
        )}
        {!droops && (!calm || greets) && (
          <g opacity={calm ? 0 : 1}>
            {greets && <Blink values="0;1;0" repeat={greets} />}
            <OpenMouth />
          </g>
        )}
        {droops && (
          <>
            <While sad={false} repeat={sad}>
              <path d="M110 114Q120 120 130 114" stroke="#0f2027" strokeWidth="4.5" strokeLinecap="round" />
            </While>
            <While sad repeat={sad}>
              {/* Eyebrows up in the middle, mouth down and a tear. */}
              <path d="M86 84L108 76M154 84L132 76M109 121Q120 110 131 121" stroke="#0f2027" strokeWidth="5" strokeLinecap="round" />
              <path d="M152 112C158 120 160 124 156 128C152 131 147 128 147 124C147 121 149 117 152 112Z" fill="#8fd8ff" stroke="#0f2027" strokeWidth="2" />
            </While>
          </>
        )}
      </g>
    </g>
  )
}

function OpenMouth() {
  return (
    <>
      <path d="M111 111Q120 114 129 111Q128 123 120 123Q112 123 111 111Z" fill="#0f2027" stroke="#0f2027" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M115 119.5Q120 116 125 119.5Q123 122.5 120 122.5Q117 122.5 115 119.5Z" fill="#ff8b85" />
    </>
  )
}

// The mascot. Always decorative: the text beside it says what is going on.
export function Pulpo({ className = '', mood = 'normal', check = mood === 'party', scene = true, loops }: Props) {
  const party = mood === 'party'
  const greets = mood === 'greeting'
  const empty = mood === 'empty'
  const left = party ? cheerLeft : greets ? greeting : empty ? hanging : waving
  const right = party ? cheerRight : empty ? binArm : holding
  // The arms move with SVG's own animation, which index.css cannot switch off.
  const repeat = prefersReducedMotion() ? null : (loops ?? 'indefinite')
  return (
    <svg className={`pulpo-svg ${className}`} viewBox="0 0 240 240" fill="none" aria-hidden="true">
      <PulpoDefs />

      {scene && (
        <>
          <ellipse cx="120" cy="112" rx="118" ry="108" fill="url(#pulpo-glow)" className="pulpo-glow" />
          <PulpoRoad />
          <ellipse cx="120" cy="187" rx="78" ry="7" fill="#050b10" opacity="0.5" className="pulpo-shadow" />
        </>
      )}

      {back.map((frames, i) => <Tentacle key={i} frames={frames} fill="url(#pulpo-arm-back)" repeat={repeat} />)}

      <g className="pulpo-body">
        <Tentacle frames={left} fill="url(#pulpo-arm)" repeat={repeat} />

        {/* The pin follows the tip of the arm, which curls in front of it. */}
        {!empty && (
          <g transform={`translate(${right.tip[0].join(' ')})`}>
            {repeat && <animateTransform attributeName="transform" type="translate" dur={LOOP} repeatCount={repeat} values={right.tip.map((p) => p.join(' ')).join(';')} />}
            <Pin check={check} />
          </g>
        )}
        <Tentacle frames={right} fill="url(#pulpo-arm)" repeat={repeat} />
      </g>

      {front.map((frames, i) => <Tentacle key={i} frames={frames} fill="url(#pulpo-arm)" repeat={repeat} />)}

      {/* In front of everything: it is what the scene is about. */}
      {empty && (
        <g className="pulpo-body">
          <Bin tip={binArm.tip} keyTimes={binArm.keyTimes} repeat={repeat} />
        </g>
      )}

      <g className="pulpo-body">
        <PulpoHead happy={party} calm={greets} greets={greets ? repeat : null} sad={empty ? repeat : undefined} />
      </g>
    </svg>
  )
}
