import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

export function useWalletAnchor(id: string, block: ScrollLogicalPosition, fallback = false) {
  const { hash, key } = useLocation()
  useEffect(() => {
    const linked = hash === '#' + id
    if (!linked && !fallback) return
    const panel = document.getElementById(id)
    if (!panel || (!linked && panel.contains(document.activeElement))) return
    panel.focus({ preventScroll: true })
    panel.scrollIntoView({ block })
    if (!linked) return
    panel.classList.add('wallet-target')
    return () => panel.classList.remove('wallet-target')
  }, [id, block, fallback, hash, key])
}
