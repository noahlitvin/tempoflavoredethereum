import { useEffect, useState, ViewTransition } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { clearRpcSettings } from './RpcSettings'
import WalletSidebar from './WalletSidebar'
import Wallet from './Wallet'
import { protocolBySlug } from './WalletProtocols'
import DeviceAuthorization from './DeviceAuthorization'
import { useDemoWallet } from './useDemoWallet'

export default function WalletApp() {
  const { pathname, search, hash } = useLocation()
  const demo = useDemoWallet()
  const [quickActions, setQuickActions] = useState<HTMLDivElement | null>(null)
  // Don't carry a page snapshot or a closing drawer across a tab suspension.
  useEffect(() => {
    function syncVisibility() {
      if (document.hidden) document.activeViewTransition?.skipTransition()
      document.documentElement.toggleAttribute('data-terminal-hidden', document.hidden)
    }
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility)
      document.documentElement.removeAttribute('data-terminal-hidden')
    }
  }, [])
  const [, , view = 'home', detail] = pathname.split('/')
  const protocol = view === 'protocols' && detail ? protocolBySlug(detail) : undefined
  if (view === 'protocols' && detail && !protocol) return <Navigate replace to={{ pathname: '/terminal/protocols', search, hash }} />
  const params = new URLSearchParams(search)
  if (view === 'sponsorships' || (['security', 'settings'].includes(view) && (hash === '#sponsorships' || params.has('sponsorships'))))
    return <Navigate replace to="/terminal/network-fees?sponsorships=1" />
  if (view === 'settings' && params.get('tab') === 'account')
    return <Navigate replace to="/terminal/network-fees" />
  if (view === 'device' && demo.simulation) return <Navigate replace to="/terminal/security" />
  if (view === 'device') return <DeviceAuthorization frames={demo.implementations.personal.name === 'Default'} access={demo.access} total={demo.accounts.find(a => a.id === 'personal')!.total} />
  if (view === 'balances') return <Navigate replace to={{ pathname: '/terminal/assets', search, hash }} />
  if (view === 'keys' || view === 'apps' || view === 'agents') return <Navigate replace to={{ pathname: '/terminal/security', search, hash }} />
  if (demo.simulation && (view === 'collectibles' || detail === 'collectibles')) return <Navigate replace to="/terminal/assets" />
  if (view === 'collectibles') return <Navigate replace to={{ pathname: '/terminal/assets/collectibles', search, hash }} />

  const scopeKey = view === 'security' ? '' : demo.scope

  function logout() {
    demo.logout()
    clearRpcSettings()
  }
  return (
    <div className="wallet-frame">
      <a href="#explorer-content" className="eth-skip">Skip to main content</a>
      <WalletSidebar actionsRef={setQuickActions} demo={demo} logout={logout} staged={demo.staged.length} />
      <ViewTransition key={(view === 'protocols' ? view : pathname) + scopeKey + (demo.simulation?.start ?? '')} enter="page-fade" exit="page-fade" update="none">
        <Wallet quickActions={quickActions} demo={demo} view={view === 'protocols' ? view : detail || view || 'home'} protocol={protocol} />
      </ViewTransition>
    </div>
  )
}
