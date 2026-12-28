import { useEffect, useRef, useState } from 'react'
import video from '../assets/pulpito-triste.mp4'
import still from '../assets/pulpito-triste.webp'
import { prefersReducedMotion } from '../components/motion'
import { typed } from './bocadillo'

/** The mascot finds the bin empty and says so, in a speech bubble written as it talks. */
export function PulpitoTriste({ sentences }: { sentences: [string, string] }) {
  const player = useRef<HTMLVideoElement>(null)
  // Without motion, or if the video cannot play (battery saver, no network): the last image and all the text.
  const [quiet, setQuiet] = useState(prefersReducedMotion)
  const [time, setTime] = useState(0)

  useEffect(() => {
    if (quiet) return
    const element = player.current
    if (!element) return
    // React does not write the attribute, and phones only start by themselves what is muted.
    element.muted = true
    element.play().catch(() => setQuiet(true))
    let frame = requestAnimationFrame(function follow() {
      setTime(element.currentTime)
      if (!element.ended) frame = requestAnimationFrame(follow)
    })
    return () => cancelAnimationFrame(frame)
  }, [quiet])

  const counts = quiet ? sentences.map((s) => s.length) : typed(sentences, time)

  return (
    <div className="w-full flex flex-col items-center">
      <p className="sr-only">{sentences.join(' ')}</p>
      {/* The whole text takes its room from the start, so nothing moves while it is written. */}
      <p aria-hidden="true" className={`bocadillo ${counts[0] > 0 ? '' : 'invisible'}`}>
        {sentences.map((sentence, i) => (
          <span key={i} className={i === 1 ? 'block font-semibold text-title-md' : 'block'}>
            {sentence.slice(0, counts[i])}
            <span className="invisible">{sentence.slice(counts[i])}</span>
          </span>
        ))}
      </p>
      <div className="w-[240px] short:w-[170px] aspect-[478/612]">
        {quiet ? (
          <img src={still} alt="" className="pulpito" />
        ) : (
          <video ref={player} src={video} poster={still} muted playsInline preload="auto" aria-hidden="true" onError={() => setQuiet(true)} className="pulpito" />
        )}
      </div>
    </div>
  )
}
