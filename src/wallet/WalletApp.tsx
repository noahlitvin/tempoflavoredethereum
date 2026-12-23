import { ViewTransition } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import WalletSidebar from './WalletSidebar'
import Wallet from './Wallet'
import DeviceAuthorization from './DeviceAuthorization'
import { useDemoWallet } from './useDemoWallet'

export default function WalletApp() {
  const { pathname } = useLocation()
  const demo = useDemoWallet()
  const view = pathname.split('/')[2] || 'home'
  if (view === 'device') return <DeviceAuthorization access={demo.access} total={demo.total} />
  if (view === 'balances') return <Navigate replace to="/wallet/assets" />
  if (view === 'keys' || view === 'agents') return <Navigate replace to="/wallet/apps" />
  if (view === 'collectibles') return <Navigate replace to="/wallet/assets/collectibles" />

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
      <WalletSidebar logout={logout} />
      <ViewTransition key={pathname} enter="page-fade" exit="page-fade" update="none">
        <Wallet demo={demo} view={pathname.split('/')[3] || view} />
      </ViewTransition>
    </div>
  )
}
