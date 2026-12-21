import { useLayoutEffect, useRef } from 'react'

export function useSlidingHighlight<T extends HTMLElement>(selection: string) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const rail = ref.current
    const active = rail?.querySelector<HTMLElement>('.active')
    if (!rail || !active) return

    const align = () => {
      const rect = active.getBoundingClientRect()
      if (!rect.width) return
      // The background moves with the rail's contents, including when scrolled.
      const x = rect.left - rail.getBoundingClientRect().left - rail.clientLeft + rail.scrollLeft
      rail.style.setProperty('--active-x', x + 'px')
      rail.style.setProperty('--active-width', rect.width + 'px')
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(rail)
    // Counts loading into earlier buttons can move the selection without resizing it.
    for (const item of rail.children) observer.observe(item)
    return () => observer.disconnect()
  }, [selection])
  return ref
}
