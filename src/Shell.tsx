import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  Hash,
  Layers,
  Coins,
  ChartNoAxesCombined,
  BookText,
  ChevronDown,
  House,
  Menu,
  Search,
  SquareTerminal,
  X,
} from 'lucide-react'
import { onChain, useChain } from './useChain'
import { docsUrl } from './project'
import { openDialog } from './openDialog'
import { useSlidingHighlight } from './useSlidingHighlight'
import './brand.css'

const pages = [
  { label: 'Activity', icon: Hash, hint: 'Latest transactions on Ethereum' },
  { label: 'Blocks', icon: Layers, hint: 'New blocks as they arrive' },
  { label: 'Tokens', icon: Coins, hint: 'Token prices, market caps and volume' },
  { label: 'Protocols', icon: ChartNoAxesCombined, hint: 'Decentralized finance on Ethereum and L2s' },
]

function LoginLink() {
  return (
    <Link className="eth-login" to="/login">
      <SquareTerminal size={14} strokeWidth={1.6} /> Log in
    </Link>
  )
}

export default function Shell() {
  const [showProducts, setShowProducts] = useState(false)
  const products = useRef<HTMLButtonElement>(null)
  const drawer = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const network = useChain()
  function pagePath(label: string) {
    const path = '/' + label.toLowerCase()
    return label === 'Activity' || label === 'Blocks' ? onChain(path, network) : path
  }
  const navigation = useSlidingHighlight<HTMLElement>(pathname)

  useEffect(() => {
    setShowProducts(false)
    drawer.current?.close()
  }, [pathname])
  useEffect(() => {
    const desktop = matchMedia('(min-width: 1024px)')
    const close = () => drawer.current?.close()
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])
  useEffect(() => {
    if (!showProducts) return
    function outside(e: Event) {
      if (!(e.target instanceof Element && e.target.closest('.eth-products'))) setShowProducts(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      setShowProducts(false)
      products.current?.focus()
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [showProducts])

  return (
    <>
      <a href="#explorer-content" className="eth-skip">
        Skip to main content
      </a>
      <header
        className="eth-header"
        onClick={(e) => {
          if ((e.target as Element).closest('a')) setShowProducts(false)
        }}
      >
        <div className="eth-brand">
          <Link className="eth-home" to="/" aria-label="Ethereum explorer home">
            <img src="/brand/eth.svg" width="17" height="27" alt="" />
          </Link>
          <div className="eth-products">
            <button
              type="button"
              ref={products}
              aria-expanded={showProducts}
              aria-controls="eth-products"
              onClick={() => setShowProducts(!showProducts)}
            >
              Explorer <ChevronDown size={16} />
            </button>
            <div hidden={!showProducts} id="eth-products">
              <a href="https://ethereum.org/">
                <House /> Home
              </a>
              <a href={docsUrl}>
                <BookText /> Docs
              </a>
              <Link to="/" aria-current="true">
                <Search /> Explorer
              </Link>
            </div>
          </div>
        </div>
        <nav ref={navigation} aria-label="Primary" id="eth-nav" className="sliding-highlight">
          {pages.map(({ label }) => (
            <NavLink key={label} to={pagePath(label)}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="eth-actions">
          <LoginLink />
          <button
            type="button"
            className="eth-menu"
            aria-haspopup="dialog"
            aria-controls="eth-drawer"
            aria-label="Open menu"
            onClick={() => openDialog(drawer.current)}
          >
            <Menu size={18} />
          </button>
        </div>
      </header>
      <dialog
        ref={drawer}
        id="eth-drawer"
        aria-label="Explorer navigation"
        onClick={(event) => {
          if (event.target === event.currentTarget || (event.target as Element).closest('a'))
            drawer.current?.close()
        }}
      >
        <div className="drawer-body">
          <header>
            <Link to="/">
              <img src="/brand/eth.svg" width="18" height="28" alt="Ethereum" /> Explorer
            </Link>
            <button
              type="button"
              aria-label="Close menu"
              className="icon"
              onClick={() => drawer.current?.close()}
            >
              <X size={16} />
            </button>
          </header>
          <nav aria-label="Primary">
            {pages.map(({ label, hint, icon: Icon }) => (
              <NavLink key={label} to={pagePath(label)} aria-label={label}>
                <Icon strokeWidth={1.6} />
                <span>
                  {label}
                  <small>{hint}</small>
                </span>
              </NavLink>
            ))}
          </nav>
          <LoginLink />
        </div>
      </dialog>
    </>
  )
}
