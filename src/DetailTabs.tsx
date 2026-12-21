import { useLayoutEffect, useRef, type ReactNode } from 'react'
import './detail-tabs.css'

// Only move the horizontal rail. Calling scrollIntoView here also moves the page.
export function useActiveTab(key: string) {
  const ref = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const tab = ref.current
    const rail = tab?.parentElement
    if (!tab || !rail) return
    const reveal = () => {
      const left = tab.offsetLeft - rail.scrollLeft
      if (left < 4 || left + tab.offsetWidth > rail.clientWidth - 4) {
        rail.scrollLeft = tab.offsetLeft + (tab.offsetWidth - rail.clientWidth) / 2
      }
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(rail)
    observer.observe(tab)
    return () => observer.disconnect()
  }, [key])
  return ref
}

export function DetailTabs({
  labels,
  active,
  onChange,
  renderLabel,
}: {
  labels: string[]
  active: string
  onChange: (name: string) => void
  renderLabel?: (name: string) => ReactNode
}) {
  const current = useActiveTab(active)
  return (
    <div className="tabs detail-tabs">
      {labels.map((name) => (
        <button
          key={name}
          ref={active === name ? current : null}
          className={active === name ? 'active' : ''}
          aria-pressed={active === name}
          onClick={() => onChange(name)}
        >
          {renderLabel ? renderLabel(name) : name}
        </button>
      ))}
    </div>
  )
}
