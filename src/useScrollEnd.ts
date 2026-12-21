import { useLayoutEffect, useRef } from 'react'

// Recheck after each page, even if the marker stays inside a tall viewport.
export function useScrollEnd(
  next: string | number | boolean | null | undefined,
  onEnd: () => void,
  margin = 160,
) {
  const end = useRef<HTMLDivElement>(null)
  const latest = useRef(onEnd)
  useLayoutEffect(() => {
    latest.current = onEnd
  }, [onEnd])

  useLayoutEffect(() => {
    if (next == null || next === false || next === '' || !end.current) return
    if (end.current.getBoundingClientRect().top <= window.innerHeight + margin) {
      latest.current()
      return
    }
    let active = true
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!active || !entry.isIntersecting) return
        active = false
        observer.disconnect()
        latest.current()
      },
      { rootMargin: '0px 0px ' + margin + 'px' },
    )
    observer.observe(end.current)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [next, margin])
  return end
}
