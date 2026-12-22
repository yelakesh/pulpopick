import { useRef } from 'react'
import { useBlocker } from 'react-router-dom'

// Android's back button (or gesture) leaves a screen without passing through its own buttons. While
// `active`, any way out stops and `asking` turns true, so the screen can show its dialog.
export function useLeaveGuard(active: boolean) {
  const allowed = useRef(false)
  const blocker = useBlocker(() => active && !allowed.current)
  return {
    asking: blocker.state === 'blocked',
    /** Goes on to wherever the user was going. */
    leave: () => blocker.proceed?.(),
    stay: () => blocker.reset?.(),
    /** The next navigation is already decided: do not ask. */
    allow: () => {
      allowed.current = true
    },
  }
}
