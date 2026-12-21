import { useEffect, useRef } from 'react'
import './tooltip.css'

// One viewport-level bubble stays outside the clipping bounds of scrollable tables.
export default function Tooltip() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const tip = ref.current!
    let active: HTMLElement | null = null
    let pending = 0
    const content = new MutationObserver(position)
    const bounds = new ResizeObserver(position)

    function close() {
      window.clearTimeout(pending)
      content.disconnect()
      bounds.disconnect()
      active?.removeAttribute('aria-describedby')
      active = null
      tip.hidden = true
    }
    function position() {
      const text = active?.dataset.tooltip
      if (!active?.isConnected || !text || !active.getClientRects().length) return close()
      tip.textContent = text
      tip.classList.toggle('wide', text.length > 200)
      tip.hidden = false
      const rect = active.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = tip
      const center = rect.left + (rect.width - width) / 2
      const above = rect.top - height - 6
      const top = above >= 8 ? above : Math.min(rect.bottom + 6, innerHeight - height - 8)
      tip.style.left = Math.max(8, Math.min(center, document.documentElement.clientWidth - width - 8)) + 'px'
      tip.style.top = Math.max(8, top) + 'px'
    }
    function trigger(target: EventTarget | null) {
      return target instanceof Element ? target.closest<HTMLElement>('[data-tooltip]') : null
    }
    function show(el: HTMLElement, delay = 0) {
      close()
      active = el
      function open() {
        if (!el.isConnected) return close()
        el.setAttribute('aria-describedby', tip.id)
        content.observe(el, { attributeFilter: ['data-tooltip'] })
        bounds.observe(el)
        position()
      }
      if (delay) pending = window.setTimeout(open, delay)
      else open()
    }
    const controller = new AbortController()
    const options = { signal: controller.signal, capture: true }
    document.addEventListener(
      'pointerover',
      (event) => {
        const el = trigger(event.target)
        if (el && el !== active && event.pointerType !== 'touch') show(el, 200)
      },
      options,
    )
    document.addEventListener(
      'pointerout',
      (event) => {
        if (event.pointerType !== 'touch' && active && !active.contains(event.relatedTarget as Node | null))
          close()
      },
      options,
    )
    document.addEventListener(
      'focusin',
      (event) => {
        const el = trigger(event.target)
        if (el && el.matches(':focus-visible')) show(el)
      },
      options,
    )
    document.addEventListener('focusout', close, options)
    document.addEventListener('pointerdown', close, options)
    document.addEventListener(
      'click',
      (event) => {
        const el = trigger(event.target)
        if (el && !el.closest('a, [aria-expanded], #stage-options')) show(el)
      },
      options,
    )
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') close()
      },
      options,
    )
    window.addEventListener('scroll', close, options)
    window.addEventListener('resize', close, options)
    window.addEventListener('blur', close, { signal: controller.signal })
    return () => {
      close()
      controller.abort()
    }
  }, [])
  return <div ref={ref} role="tooltip" id="explorer-tooltip" hidden />
}
