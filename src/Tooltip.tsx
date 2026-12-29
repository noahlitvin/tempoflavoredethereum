import { chainIcon } from './chainIcons'
import { useEffect, useRef } from 'react'
import './tooltip.css'

function positionNetworks(tip: HTMLElement, rect: DOMRect, rows: [string, string][]) {
  const below = matchMedia('(max-width: 1023px)').matches
  const available = (below ? rect.right : rect.left) - 16
  const preferred = rows.length > 30 ? 3 : rows.length > 10 ? 2 : 1
  const columns = Math.min(preferred, Math.max(1, Math.floor(available / 246)))
  const tables = document.createElement('div')
  // Read down each column in TVL order, balancing the final rows.
  for (let i = 0; i < columns; i++) {
    const table = document.createElement('table')
    const header = table.createTHead().insertRow()
    for (const label of ['Chain', 'TVL']) {
      const th = document.createElement('th')
      th.scope = 'col'
      th.textContent = label
      header.append(th)
    }
    const body = table.createTBody()
    const start = Math.ceil((i * rows.length) / columns)
    const end = Math.ceil(((i + 1) * rows.length) / columns)
    for (const [chain, amount] of rows.slice(start, end)) {
      const row = body.insertRow()
      const label = row.insertCell()
      const icon = document.createElement('i')
      icon.className = 'chain-mark'
      icon.setAttribute('aria-hidden', 'true')
      icon.dataset.letter = chain[0]
      const url = chainIcon(chain)
      if (url) {
        const image = new Image(15, 15)
        image.alt = ''
        image.src = url
        image.onerror = () => image.remove()
        icon.append(image)
      }
      label.append(icon, chain)
      row.insertCell().textContent = amount
    }
    tables.append(table)
  }
  tip.replaceChildren(tables)
  tip.scrollTop = 0
  tip.style.maxHeight = (below ? innerHeight - rect.bottom - 16 : innerHeight - 16) + 'px'
  const { offsetWidth: width, offsetHeight: height } = tip
  const top = below ? rect.bottom + 8 : Math.min(rect.top + (rect.height - height) / 2, innerHeight - height - 8)
  tip.style.left = Math.max(8, (below ? rect.right : rect.left - 8) - width) + 'px'
  tip.style.top = Math.max(8, top) + 'px'
}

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
      tip.replaceChildren()
      tip.style.maxHeight = ''
    }
    function position() {
      const text = active?.dataset.tooltip
      if (!active?.isConnected || !text || !active.getClientRects().length) return close()
      const networks = active.hasAttribute('data-network-list')
      tip.classList.toggle('networks', networks)
      tip.classList.toggle('wide', !networks && text.length > 200)
      tip.hidden = false
      const rect = active.getBoundingClientRect()
      if (networks) return positionNetworks(tip, rect, JSON.parse(text))
      const list = active.hasAttribute('data-tooltip-list')
      if (list) {
        const items = document.createElement('ul')
        const icons = active.querySelectorAll(':scope > svg')
        for (const [i, label] of text.split('\n').entries()) {
          const item = document.createElement('li')
          if (icons[i]) item.append(icons[i].cloneNode(true))
          item.append(label)
          items.append(item)
        }
        tip.replaceChildren(items)
        tip.scrollTop = 0
        tip.style.maxHeight = Math.max(rect.top - 14, innerHeight - rect.bottom - 14) + 'px'
      } else tip.textContent = text
      if (active.dataset.tooltipTitle) {
        const title = document.createElement('strong')
        title.textContent = active.dataset.tooltipTitle
        tip.prepend(title)
      }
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
        content.observe(el, { attributeFilter: ['data-tooltip', 'data-tooltip-title'] })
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
        if (event.pointerType === 'touch' || !active) return
        const next = event.relatedTarget as Node | null
        if (active.contains(next) || tip.contains(next)) return
        if (!tip.hidden && active.matches('[data-network-list], [data-tooltip-list]')) {
          window.clearTimeout(pending)
          pending = window.setTimeout(close, 100)
        } else close()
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
    document.addEventListener(
      'focusout',
      (event) => {
        if (event.target === active && !tip.contains(event.relatedTarget as Node | null)) close()
      },
      options,
    )
    tip.addEventListener('pointerenter', () => window.clearTimeout(pending), options)
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (tip.contains(event.target as Node)) {
          event.preventDefault()
          return
        }
        close()
        // A hold previews the list on touchscreens. A tap still selects the network.
        const el = trigger(event.target)
        if (event.pointerType === 'touch' && el?.hasAttribute('data-network-list')) show(el, 450)
      },
      options,
    )
    document.addEventListener(
      'pointercancel',
      () => {
        if (tip.hidden) close()
      },
      options,
    )
    document.addEventListener(
      'click',
      (event) => {
        const el = trigger(event.target)
        if (el && el === active && el.hasAttribute('data-network-list') && event.pointerType === 'touch') {
          if (tip.hidden) close()
          else event.stopPropagation()
          return
        }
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
    window.addEventListener(
      'scroll',
      (event) => {
        if (event.target !== tip) close()
      },
      options,
    )
    window.addEventListener('resize', close, options)
    window.addEventListener('blur', close, { signal: controller.signal })
    return () => {
      close()
      controller.abort()
    }
  }, [])
  return <div ref={ref} role="tooltip" id="explorer-tooltip" hidden />
}
