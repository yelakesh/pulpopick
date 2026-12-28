/** Seconds of the video in which Pulpito says each sentence. */
const TIMES: [from: number, to: number][] = [
  [4.9, 7.2],
  [8, 9.3],
]

/** How many letters of each sentence are written at a moment of the video. */
export function typed(sentences: string[], time: number): number[] {
  return sentences.map((sentence, i) => {
    const [from, to] = TIMES[i]
    return Math.floor(sentence.length * Math.min(Math.max((time - from) / (to - from), 0), 1))
  })
}
