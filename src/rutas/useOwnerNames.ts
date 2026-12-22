import { useEffect, useState } from 'react'
import { readProfile } from '../auth/useProfile'

// Names of the drivers behind other people's routes. Only the administrator may read them.
export function useOwnerNames(uids: string[]): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>({})
  // The array is new on every render; its content is what matters.
  const key = [...new Set(uids)].sort().join(' ')

  useEffect(() => {
    if (!key) return
    let cancelled = false
    for (const uid of key.split(' ')) {
      readProfile(uid)
        .then(({ name }) => {
          if (!cancelled && name) setNames((prev) => ({ ...prev, [uid]: name }))
        })
        // The card then says "otro conductor".
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
  }, [key])

  return names
}
