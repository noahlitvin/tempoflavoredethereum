import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import './llama-swap-panel.css'

const url = 'https://swap.defillama.com/?chain=ethereum'

export default function LlamaSwapPanel({ close }: { close: () => void }) {
  const [loading, setLoading] = useState(true)
  const viewport = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = viewport.current!
    // LlamaSwap's tabs and wallet button need about 410 CSS pixels.
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      if (width) element.style.setProperty('--widget-scale', String(Math.min(1, width / 410)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <aside className="chat-app llama-panel" aria-label="LlamaSwap app">
      <header>
        <span>Live</span>
        <a href={url} target="_blank" rel="noopener noreferrer">
          swap.defillama.com <ArrowUpRight size={14} />
        </a>
        <button aria-label="Close app" onClick={close}><X size={17} /></button>
      </header>
      {loading && <p role="status">Loading LlamaSwap…</p>}
      <div ref={viewport}>
        <iframe title="LlamaSwap" src={url} referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          onLoad={() => setLoading(false)} />
      </div>
    </aside>
  )
}
