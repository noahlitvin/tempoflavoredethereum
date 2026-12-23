import { useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Layers, ChevronsUpDown, Clock, Compass, House, KeyRound, LogOut, Menu, Settings, UserRound, Wallet, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { useMedia } from '../useMedia'
import { accountName } from './wallet-data'
import './wallet-sidebar.css'

const pages = [
  { label: 'Home', icon: House, path: '/terminal' },
  { label: 'Activity', icon: Clock, path: '/terminal/activity' },
  { label: 'Assets', icon: Wallet, path: '/terminal/assets' },
  { label: 'Protocols', icon: Layers, path: '/terminal/protocols' },
  { label: 'Keys', icon: KeyRound, path: '/terminal/keys' },
  { label: 'Settings', icon: Settings, path: '/terminal/settings' },
]

function WalletLogo() {
  return (
    <Link to="/terminal" className="wallet-logo">
      <img src="/brand/eth.svg" width="17" height="27" alt="" />
      Terminal
    </Link>
  )
}

export default function WalletSidebar({ logout, staged }: { logout: () => void; staged: number }) {
  const mobile = useMedia('(max-width: 940px)')
  const drawer = useRef<HTMLDialogElement>(null)
  const [showTip, setShowTip] = useState(true)
  const logOutLink = <Link to="/login" onClick={logout}><LogOut size={16} />Log out</Link>

  const sidebar = (
    <aside className="wallet-sidebar">
      <header>
        <WalletLogo />
        {mobile && (
          <button aria-label="Close menu" onClick={() => drawer.current?.close()}><X size={20} /></button>
        )}
      </header>
      <nav aria-label="Wallet">
        {pages.map(({ label, icon: Icon, path }) => (
          <NavLink key={path} to={path} end={path === '/terminal'}
            aria-description={label === 'Activity' && staged ? staged + ' awaiting signature' : undefined}>
            <Icon size={20} strokeWidth={1.45} />
            {label}
            {label === 'Activity' && staged > 0 && <span className="staged-count" aria-hidden="true">{staged}</span>}
          </NavLink>
        ))}
      </nav>
      {showTip && (
        <div className="wallet-agent-tip">
          <strong>Let your agent pay</strong>
          <button aria-label="Dismiss agent tip" onClick={() => setShowTip(false)}><X size={15} /></button>
          <p>Connect Claude, Codex or Cursor to pay within limits you approve.</p>
          <Link to="/terminal/keys?connect=1">New key</Link>
        </div>
      )}
      {mobile ? (
        <div className="wallet-mobile-account">
          <span>{accountName} · Demo account</span>
          {logOutLink}
        </div>
      ) : (
        <>
          <button className="wallet-profile-trigger" popoverTarget="wallet-profile" aria-label="Account menu">
            <UserRound size={32} strokeWidth={1.5} />
            <span>Ethereum Wallet<small>{accountName}</small></span>
            <ChevronsUpDown size={16} strokeWidth={1.5} />
          </button>
          <div popover="auto" id="wallet-profile">
            <strong>Ethereum Wallet</strong>
            <span>{accountName} · Demo account</span>
            <Link to="/"><Compass size={16} />Explorer</Link>
            {logOutLink}
          </div>
        </>
      )}
    </aside>
  )

  if (!mobile) return sidebar
  return (
    <>
      <header className="wallet-mobile-bar">
        <WalletLogo />
        <button aria-label="Open menu" onClick={() => openDialog(drawer.current)}><Menu size={21} /></button>
      </header>
      <dialog className="wallet-menu-dialog" aria-label="Wallet navigation" ref={drawer}
        onClick={event => {
          if (event.target === event.currentTarget || (event.target as Element).closest('a')) event.currentTarget.close()
        }}
      >
        {sidebar}
      </dialog>
    </>
  )
}
