import { useEffect, useRef, type RefObject } from 'react'

// Every screen names the browser tab and moves the focus to its heading, so a screen reader
// announces where the user has landed. The heading needs tabIndex={-1}.
export function useScreen(title: string): RefObject<HTMLHeadingElement | null> {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = `${title} | PulpoPick`
  }, [title])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])
  return heading
}
