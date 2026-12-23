import { useRef, ViewTransition } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { House, KeyRound, LogOut, Menu, Table2, UserRound, WalletMinimal, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { accountName } from './wallet-data'
import Wallet from './Wallet'
import { useDemoWallet } from './useDemoWallet'

const pages = [
  { label: 'Dashboard', icon: House, path: '/wallet' },
  { label: 'Balances', icon: WalletMinimal, path: '/wallet/balances' },
  { label: 'Activity', icon: Table2, path: '/wallet/activity' },
  { label: 'Access keys', icon: KeyRound, path: '/wallet/keys' },
]

export default function WalletApp() {
  const { pathname } = useLocation()
  const demo = useDemoWallet()
  const drawer = useRef<HTMLDialogElement>(null)
  const links = pages.map(({ label, icon: Icon, path }) => (
    <NavLink to={path} key={path} end><Icon size={18} strokeWidth={1.6} />{label}</NavLink>
  ))
  function logout() {
    demo.logout()
    try {
      sessionStorage.removeItem('ethereum.demo-access.v1')
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }
  return (
    <div className="wallet-frame">
      <a href="#explorer-content" className="eth-skip">Skip to main content</a>
      <header className="wallet-mast">
        <Link to="/" aria-label="Ethereum explorer home"><img src="/brand/eth.svg" width="18" height="28" alt="" /></Link>
        <small>Demo account</small>
        <button popoverTarget="wallet-profile" aria-label="Account menu"><UserRound size={17} /></button>
        <div popover="auto" id="wallet-profile">
          <strong>{accountName}</strong>
          <Link to="/">Explorer</Link>
          <Link to="/login" onClick={logout}><LogOut size={15} />Log out</Link>
        </div>
        <button className="wallet-nav-toggle" aria-label="Open menu" onClick={() => openDialog(drawer.current)}>
          <Menu size={19} />
        </button>
      </header>
      <nav className="wallet-nav" aria-label="Wallet">{links}</nav>
      <dialog className="wallet-drawer" aria-label="Wallet navigation" ref={drawer}
        onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest('a')) drawer.current?.close() }}>
        <div>
          <header>Wallet<button className="icon" aria-label="Close menu" onClick={() => drawer.current?.close()}><X /></button></header>
          <nav aria-label="Wallet">{links}</nav>
          <Link to="/login" onClick={logout}><LogOut size={18} />Log out</Link>
        </div>
      </dialog>
      <ViewTransition key={pathname} enter="page-fade" exit="page-fade" update="none">
        <Wallet demo={demo} view={pathname.split('/')[2]} />
      </ViewTransition>
    </div>
  )
}
