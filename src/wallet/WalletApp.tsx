import { useState, ViewTransition } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import WalletSidebar from './WalletSidebar'
import Wallet from './Wallet'
import { protocolBySlug } from './WalletProtocols'
import DeviceAuthorization from './DeviceAuthorization'
import { useDemoWallet } from './useDemoWallet'

export default function WalletApp() {
  const { pathname, search, hash } = useLocation()
  const demo = useDemoWallet()
  const [quickActions, setQuickActions] = useState<HTMLDivElement | null>(null)
  const [, , view = 'home', detail] = pathname.split('/')
  const protocol = view === 'protocols' && detail ? protocolBySlug(detail) : undefined
  if (view === 'protocols' && detail && !protocol) return <Navigate replace to={{ pathname: '/terminal/protocols', search, hash }} />
  if (view === 'sponsorships' || (view === 'security' && (hash === '#sponsorships' || new URLSearchParams(search).has('sponsorships'))))
    return <Navigate replace to={demo.simulation ? '/terminal/settings' : '/terminal/settings?sponsorships=1'} />
  if (view === 'device' && demo.simulation) return <Navigate replace to="/terminal/security" />
  if (view === 'device') return <DeviceAuthorization access={demo.access} total={demo.accounts.find(a => a.id === 'personal')!.total} />
  if (view === 'balances') return <Navigate replace to={{ pathname: '/terminal/assets', search, hash }} />
  if (view === 'keys' || view === 'apps' || view === 'agents') return <Navigate replace to={{ pathname: '/terminal/security', search, hash }} />
  if (demo.simulation && (view === 'collectibles' || detail === 'collectibles')) return <Navigate replace to="/terminal/assets" />
  if (view === 'collectibles') return <Navigate replace to={{ pathname: '/terminal/assets/collectibles', search, hash }} />

  const scopeKey = view === 'security' ? '' : demo.scope

  function logout() {
    demo.logout()
    try {
      sessionStorage.removeItem('ethereum.demo-wallet.rpc.v1')
    } catch {
      // The demo can also run without browser storage.
    }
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
