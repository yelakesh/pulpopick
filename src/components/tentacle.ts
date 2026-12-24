// Shapes of the octopus arms. They are worked out here instead of drawn by hand so that they can taper
// and really ripple: each arm is a curve with a wave running along it, computed for a few moments of the
// loop, and the SVG morphs from one to the next.

export type Point = readonly [number, number]

export interface Arm {
  /** The centre line, from the body to the tip. */
  spine: Point[]
  /** Half of the thickness, at the body and at the tip. */
  from: number
  to: number
  /** How far the wave moves the arm, and where in the loop it starts (0 to 1). */
  sway: number
  phase: number
  /** Which side of the arm shows the suckers. */
  suckers: 1 | -1
}

export interface ArmFrames {
  outline: string[]
  suckers: string[]
  shine: string[]
  tip: Point[]
}

const FRAMES = 12
const SAMPLES = 26

/** Catmull-Rom: a smooth curve that goes through all the points. */
function along(points: Point[], t: number): Point {
  const last = points.length - 1
  const i = Math.min(Math.floor(t * last), last - 1)
  const u = t * last - i
  const [a, b, c, d] = [points[Math.max(i - 1, 0)], points[i], points[i + 1], points[Math.min(i + 2, last)]]
  const axis = (k: 0 | 1) =>
    0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u ** 2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)
  return [axis(0), axis(1)]
}

function normals(line: Point[]): Point[] {
  return line.map((_, i) => {
    const [ax, ay] = line[Math.max(i - 1, 0)]
    const [bx, by] = line[Math.min(i + 1, line.length - 1)]
    const length = Math.hypot(bx - ax, by - ay) || 1
    return [-(by - ay) / length, (bx - ax) / length]
  })
}

const text = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`

/** Rounded line through the points, always with the same commands so that the frames can be morphed. */
function smooth(line: Point[]): string {
  let d = `M${text(line[0])}`
  for (let i = 1; i < line.length - 1; i++) {
    const [x, y] = line[i]
    const [nx, ny] = line[i + 1]
    d += `Q${text([x, y])} ${text([(x + nx) / 2, (y + ny) / 2])}`
  }
  return `${d}L${text(line[line.length - 1])}`
}

const ts = Array.from({ length: SAMPLES }, (_, i) => i / (SAMPLES - 1))

/** Centre line of the arm at a moment of the loop (0 to 1), with the wave running along it. */
function rippled({ sway, phase }: Arm, spine: Point[], moment: number): Point[] {
  const rest = ts.map((t) => along(spine, t))
  const push = normals(rest)
  return rest.map(([x, y], i): Point => {
    const t = ts[i]
    const move = sway * t ** 1.3 * Math.sin(2 * Math.PI * (moment + phase - t * 0.6))
    return [x + push[i][0] * move, y + push[i][1] * move]
  })
}

export function armFrames(arm: Arm): ArmFrames {
  // One more than needed: the last frame is the first one, which closes the loop.
  return draw(arm, Array.from({ length: FRAMES + 1 }, (_, f) => rippled(arm, arm.spine, f / FRAMES)))
}

/** When things happen in the greeting, as parts of its loop: up, waving until `down`, and resting from `rest`. */
export const GREETING = { up: 0.18, wave: 0.27, down: 0.62, rest: 0.73 }
const WAVES = 4
const WAVE_ANGLE = 0.3

/** Direction and length of each stretch, with the directions unrolled so that they can be blended. */
function bends(spine: Point[]) {
  let last = Math.PI
  return spine.slice(1).map(([x, y], i) => {
    const [dx, dy] = [x - spine[i][0], y - spine[i][1]]
    const angle = Math.atan2(dy, dx)
    last = angle + 2 * Math.PI * Math.round((last - angle) / (2 * Math.PI))
    return { angle: last, length: Math.hypot(dx, dy) }
  })
}

const ease = (t: number) => t * t * (3 - 2 * t)

// An arm that rests as in `arm.spine`, goes up to `raised`, waves and comes down again. It turns at each joint
// instead of sliding from one drawing to the other, which would shrink it halfway.
export function greetingFrames(arm: Arm, raised: Point[]): ArmFrames & { keyTimes: string } {
  const { up, wave, down, rest } = GREETING
  // Close together while it waves, which is fast, and far apart while it rests.
  const steps = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / n)
  const times = [...steps(0, up, 3), ...steps(up, wave, 8), ...steps(wave, down, WAVES * 8), ...steps(down, rest, 8), ...steps(rest, 1, 5), 1]
  const low = bends(arm.spine)
  const high = bends(raised)
  const lines = times.map((time) => {
    const lift = time <= up || time >= rest ? 0 : time < wave ? ease((time - up) / (wave - up)) : time <= down ? 1 : ease((rest - time) / (rest - down))
    const swing = time > wave && time < down ? WAVE_ANGLE * Math.sin((2 * Math.PI * WAVES * (time - wave)) / (down - wave)) : 0
    const spine: Point[] = [arm.spine[0]]
    low.forEach((bend, i) => {
      // The shoulder stays still; the elbow swings half as much as the hand.
      const angle = bend.angle + (high[i].angle - bend.angle) * lift + swing * Math.min(i / 2, 1)
      const length = bend.length + (high[i].length - bend.length) * lift
      const [x, y] = spine[i]
      spine.push([x + Math.cos(angle) * length, y + Math.sin(angle) * length])
    })
    return rippled(arm, spine, time * 2)
  })
  return { ...draw(arm, lines), keyTimes: times.map((t) => t.toFixed(4)).join(';') }
}

function draw({ from, to, suckers }: Arm, lines: Point[][]): ArmFrames {
  const half = (t: number) => from + (to - from) * t ** 0.8
  const result: ArmFrames = { outline: [], suckers: [], shine: [], tip: [] }

  for (const line of lines) {
    const side = normals(line)
    const offset = (amount: (t: number) => number) =>
      line.map(([x, y], i): Point => [x + side[i][0] * amount(ts[i]), y + side[i][1] * amount(ts[i])])

    const end = line[SAMPLES - 1]
    const [sx, sy] = side[SAMPLES - 1]
    const cap = [0.25, 0.5, 0.75].map((k): Point => {
      const angle = Math.PI * k
      return [end[0] + to * (sx * Math.cos(angle) + sy * Math.sin(angle)), end[1] + to * (sy * Math.cos(angle) - sx * Math.sin(angle))]
    })
    result.outline.push(`${smooth([...offset(half), ...cap, ...offset((t) => -half(t)).reverse()])}Z`)
    result.suckers.push(smooth(offset((t) => suckers * half(t) * 0.5).slice(6)))
    result.shine.push(smooth(offset((t) => -suckers * half(t) * 0.5).slice(3, 19)))
    result.tip.push(end)
  }
  return result
}
