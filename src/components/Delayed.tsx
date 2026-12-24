import { useEffect, useState, type ReactNode } from 'react'

const DELAY_MS = 250

// Most waits are over at once (copy on the phone, good coverage): showing a loader for an instant would
// only flicker, so it waits a little before appearing.
export function Delayed({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), DELAY_MS)
    return () => clearTimeout(timer)
  }, [])
  return shown ? children : null
}
