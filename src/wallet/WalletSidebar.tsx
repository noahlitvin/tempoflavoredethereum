import { useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, Layers, ChevronsUpDown, Clock, Compass, LayoutDashboard, Shield, LogOut, Menu, Settings, Undo2, UserRound, Wallet, X } from 'lucide-react'
import { Copy } from '../shared'
import { openDialog } from '../openDialog'
import { useMedia } from '../useMedia'
import { accountName, reviewLabel } from './wallet-data'
import AccountMark, { accountGroups, shortAccount, type Demo } from './AccountMark'
import ExploreAccount from './ExploreAccount'
import './wallet-sidebar.css'

const pages = [
  { label: 'Dashboard', icon: LayoutDashboard, path: '/terminal' },
  { label: 'Activity', icon: Clock, path: '/terminal/activity' },
  { label: 'Assets', icon: Wallet, path: '/terminal/assets' },
  { label: 'Protocols', icon: Layers, path: '/terminal/protocols' },
  { label: 'Security', icon: Shield, path: '/terminal/security' },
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

function AccountSwitcher({ demo }: { demo: Demo }) {
  const list = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const selected = demo.accounts.find(account => account.id === demo.scope)
  const { simulation } = demo
  const groups = simulation ? [{ label: 'Simulated account', accounts: demo.accounts }] : accountGroups(demo.accounts)
  const returnLabel = 'Return to ' + accountName
  function exit() {
    list.current?.hidePopover()
    demo.exitSimulation()
    navigate('/terminal', { replace: true })
  }
  function choose(id: Demo['scope']) {
    list.current?.hidePopover()
    if (id === demo.scope) return
    demo.selectAccount(id)
    if (pathname.startsWith('/terminal/protocols/')) navigate('/terminal/protocols')
    if (pathname.startsWith('/terminal/assets/')) navigate('/terminal/assets')
  }

  return (
    <div className={'wallet-switcher' + (simulation ? ' simulating' : '')}>
      <button className="wallet-account-switch" popoverTarget="wallet-account-list"
        aria-label="Switch account" aria-description={simulation ? 'Simulating ' + simulation.name : selected?.name ?? 'All accounts'}>
        <AccountMark id={demo.scope} />
        <span>{simulation && <small>Simulating</small>}{selected?.name ?? 'All accounts'}</span>
        <ChevronDown size={15} />
      </button>
      {simulation && (
        <button className="exit-simulation" onClick={exit} aria-label="End simulation" data-tooltip={returnLabel}>
          <Undo2 size={16} />
        </button>
      )}
      <div id="wallet-account-list" role="group" aria-labelledby="wallet-addresses" popover="auto" ref={list}>
        <h2 id="wallet-addresses">Addresses</h2>
        {groups.map(({ label, accounts }) => (
          <div key={label} role="group" aria-label={label}>
            <div className="account-group-label">{label}</div>
            {accounts.map(({ id, name, address }) => (
              <button key={id} onClick={() => choose(id)} aria-pressed={id === demo.scope} aria-label={name}>
                <AccountMark id={id} />
                <span>{name}{name !== shortAccount(address) && <small>{shortAccount(address)}
                  {id === 'treasury' && ' · Co-signer'}</small>}</span>
                {id === demo.scope && <Check size={16} />}
              </button>
            ))}
          </div>
        ))}
        {simulation && (
          <button onClick={exit}><Undo2 className="account-mark" />{returnLabel}</button>
        )}
        <ExploreAccount compact onOpen={() => list.current?.hidePopover()} />
      </div>
    </div>
  )
}

export default function WalletSidebar({ logout, staged, demo, actionsRef }: {
  logout: () => void
  staged: number
  demo: Demo
  actionsRef: (node: HTMLDivElement | null) => void
}) {
  const mobile = useMedia('(max-width: 940px)')
  const drawer = useRef<HTMLDialogElement>(null)
  const [showTip, setShowTip] = useState(true)
  const switchWallet = <Link to="/login"><Wallet size={16} />Switch wallet</Link>
  const logOutLink = <Link to="/login" onClick={logout}><LogOut size={16} />Log out</Link>

  const sidebar = (
    <aside className="wallet-sidebar">
      <header>
        <WalletLogo />
        {mobile && (
          <button aria-label="Close menu" onClick={() => drawer.current?.close()}><X size={20} /></button>
        )}
      </header>
      {!mobile && <AccountSwitcher demo={demo} />}
      <div className="wallet-quick-actions" role="group" aria-label="Account actions" ref={actionsRef}>
        <Copy key={demo.account.address} value={demo.account.address} label={shortAccount(demo.account.address)} />
      </div>
      <nav aria-label="Wallet">
        {pages.map(({ label, icon: Icon, path }) => (
          <NavLink key={path} to={path} end={path === '/terminal'}
            aria-description={label === 'Activity' && staged ? staged + ' ' + (demo.simulation ? 'simulated proposals' : reviewLabel(staged)) : undefined}>
            <Icon size={20} strokeWidth={1.45} />
            {label}
            {label === 'Activity' && staged > 0 && <span className="staged-count demo-glow" aria-hidden="true">{staged}</span>}
          </NavLink>
        ))}
      </nav>
      {showTip && !demo.simulation && (demo.scope === 'all' || demo.scope === 'personal') && (
        <div className="wallet-agent-tip">
          <div className="wallet-tip-heading">
            <strong>Let your agent spend</strong>
            <button aria-label="Dismiss agent tip" onClick={() => setShowTip(false)}><X size={15} /></button>
          </div>
          <p>Connect Claude, Codex, or Grok to transact with limits you approve.</p>
          <Link to="/terminal/security?connect=1">Connect agent</Link>
        </div>
      )}
      {mobile ? (
        <div className="wallet-mobile-account">
          <span>{accountName} · Demo passkey</span>
          {switchWallet}
          {logOutLink}
        </div>
      ) : (
        <>
          <button className="wallet-profile-trigger" popoverTarget="wallet-profile" aria-label="Account menu">
            <UserRound size={32} strokeWidth={1.5} />
            <span>{accountName}<small>Demo passkey</small></span>
            <ChevronsUpDown size={16} strokeWidth={1.5} />
          </button>
          <div popover="auto" id="wallet-profile">
            <strong>{accountName}</strong>
            <span>MacBook · Demo passkey</span>
            {switchWallet}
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
        <AccountSwitcher demo={demo} />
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
