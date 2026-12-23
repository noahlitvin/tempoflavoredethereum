import { useEffect, useRef, useState } from 'react'
import { preload } from 'react-dom'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRightLeft, GalleryHorizontalEnd, ChevronRight, Mail, Search, Smartphone, Wallet, X } from 'lucide-react'
import { usePreviewToast } from './PreviewToast'
import { useMedia } from './useMedia'
import LoginDemo from './LoginDemo'
import ExploreAccount from './wallet/ExploreAccount'
import './login.css'

type Provider = { request: unknown }
type LoginSectionProps = { preview: () => void; mobile: boolean }
type Announcement = {
  info: { uuid: string; name: string; icon?: string; rdns?: string }
  provider: Provider
}

const ambire = ['Ambire', 'ambire', 'Browser Wallet']
const rainbow = ['Rainbow', 'rainbow', 'Mobile Wallet']
const directory = [
  ambire,
  ['WalletConnect', 'walletconnect', 'Mobile Wallet'],
  ['MetaMask', 'metamask', 'Browser Wallet'],
  ['Rabby Wallet', 'rabbywallet', 'Browser Wallet'],
  ['Porto', 'porto', 'Passkey'],
  ['Ledger', 'ledger', 'Hardware'],
  ['Trezor', 'trezor', 'Hardware'],
  rainbow,
  ['Phantom', 'phantom', 'Browser Wallet'],
  ['Trust Wallet', 'trustwallet', 'Mobile Wallet'],
  ['Uniswap Wallet', 'uniswapwallet', 'Mobile Wallet'],
  ['Zerion', 'zerion', 'Mobile Wallet'],
]

// Swap the two suggestions without disturbing the directory order for other wallets.
const mobileDirectory = directory.map((row) => (row === ambire ? rainbow : row === rainbow ? ambire : row))

function useWallets() {
  const [found, setFound] = useState<Announcement[]>([])
  const [legacy, setLegacy] = useState<Provider>()

  useEffect(() => {
    function announce(e: Event) {
      const { info, provider } = (e as CustomEvent<Announcement>).detail || {}
      if (
        typeof provider?.request !== 'function' ||
        typeof info?.uuid !== 'string' ||
        !info.uuid ||
        typeof info.name !== 'string' ||
        !info.name.trim()
      )
        return
      setFound((items) =>
        items.some((item) => item.info.uuid === info.uuid || item.provider === provider)
          ? items
          : [...items, { info, provider }],
      )
    }
    function detect() {
      window.dispatchEvent(new Event('eip6963:requestProvider'))
      const injected = (window as Window & { ethereum?: Provider }).ethereum
      if (typeof injected?.request === 'function') setLegacy(injected)
    }
    window.addEventListener('eip6963:announceProvider', announce)
    window.addEventListener('ethereum#initialized', detect)
    detect()
    return () => {
      window.removeEventListener('eip6963:announceProvider', announce)
      window.removeEventListener('ethereum#initialized', detect)
    }
  }, [])

  if (found.length || !legacy) return found
  return [{ info: { uuid: 'legacy', name: 'Browser wallet' }, provider: legacy }]
}

function Mark({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false)
  return src && !failed ? (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      width={30}
      height={30}
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="wallet-mark">
      <Wallet size={17} />
    </span>
  )
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" strokeWidth="3">
      <path stroke="#ea4335" d="M12.2 3.7A6 6 0 0 0 2.6 5.4" />
      <path stroke="#fbbc04" d="M2.6 5.4A6 6 0 0 0 2.7 10.9" />
      <path stroke="#34a853" d="M2.7 10.9A6 6 0 0 0 12 12.5" />
      <path stroke="#4285f4" d="M12 12.5Q14 10.9 14 8.2H8" />
    </svg>
  )
}

function Hosted({ preview, mobile }: LoginSectionProps) {
  preload('/brand/turnkey.svg', { as: 'image' })
  const [provider, setProvider] = useState('Privy')
  const next = provider === 'Privy' ? 'Turnkey' : 'Privy'
  const url = provider === 'Privy' ? 'https://www.privy.io/' : 'https://www.turnkey.com/'
  const size = provider === 'Privy' ? 13 : 20
  return (
    <section className="login-hosted" aria-labelledby="hosted">
      <div className="login-heading">
        <h2 id="hosted">Hosted</h2>
        <span className="hosted-provider">
          <a href={url} target="_blank" rel="noreferrer">
            <img src={'/brand/' + provider.toLowerCase() + '.svg'} alt="" width={size} height={size} />
            {provider}
          </a>
          <button
            type="button"
            aria-label={`${provider}, switch to ${next}`}
            data-tooltip={mobile ? undefined : `Switch to ${next}`}
            onClick={() => setProvider(next)}
          >
            <ArrowRightLeft size={13} aria-hidden="true" />
          </button>
          holds your account
        </span>
      </div>
      <div className="login-methods" role="group" aria-label={provider}>
        {[
          { label: 'email', Icon: Mail },
          { label: 'Google', Icon: GoogleMark },
          { label: 'mobile', Icon: Smartphone },
        ].map(({ label, Icon }) => (
          <button key={label} type="button" onClick={preview}>
            <Icon size={15} />
            Continue with {label}
          </button>
        ))}
      </div>
    </section>
  )
}

function WalletPicker({ preview, mobile }: LoginSectionProps) {
  const wallets: Announcement[] = useWallets()
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  useEffect(() => {
    list.current?.scrollTo(0, 0)
  }, [query])

  const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, '')
  const term = normalize(query)
  const matches = (name: string, tag = '') => normalize(name + tag).includes(term)
  const available = wallets.filter(({ info }) => matches(info.name, 'Browser Wallet'))
  const suggestions = mobile && !wallets.length ? mobileDirectory : directory
  const others = suggestions.filter(
    ([name, , tag]) =>
      matches(name, tag) && !wallets.some(({ info }) => info.name.toLowerCase() === name.toLowerCase()),
  )

  const options = [
    ...available.map(({ info }) => ({
      id: 'detected-' + info.uuid,
      name: info.name,
      icon: typeof info.icon === 'string' && /^data:image\//i.test(info.icon) ? info.icon : undefined,
      tag: 'Detected in this browser',
    })),
    ...others.map(([name, icon, tag]) => ({
      id: icon,
      name,
      icon: '/brand/wallets/' + icon + '.png',
      tag,
    })),
  ]

  useEffect(() => {
    const node = list.current!
    const measure = () => setMore(node.scrollTop + node.clientHeight < node.scrollHeight - 1)
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    node.addEventListener('scroll', measure)
    measure()
    return () => {
      observer.disconnect()
      node.removeEventListener('scroll', measure)
    }
  }, [options.length])

  return (
    <section className="wallet-picker" aria-labelledby="self-custody">
      <div className="login-heading">
        <h2 id="self-custody">Self-custody</h2>
        <span>You hold your account</span>
      </div>
      <div className="wallet-select">
        <label className="wallet-filter">
          <Search size={16} />
          <input
            ref={input}
            aria-label="Filter wallets"
            placeholder="Search wallets"
            value={query}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQuery('')
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear filter"
              onClick={() => {
                setQuery('')
                input.current?.focus()
              }}
            >
              <X size={15} />
            </button>
          )}
        </label>
        <div className="wallet-list" ref={list} data-more={more}>
          {options.map(({ id, name, icon, tag }) => (
            <button
              key={id}
              type="button"
              className="wallet-row"
              aria-label={name}
              aria-description={tag}
              onClick={preview}
            >
              <Mark src={icon} />
              <bdi>{name}</bdi>
              {tag === 'Detected in this browser' ? (
                <small className="wallet-detected">
                  Detected<span> in this browser</span>
                </small>
              ) : (
                tag && <small className="wallet-kind">{tag}</small>
              )}
              <ChevronRight size={15} />
            </button>
          ))}
          {!options.length && (
            <div className="wallet-empty" role="status">
              No matching wallets.
              <button className="btn" onClick={() => setQuery('')}>
                Show all wallets
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default function Login() {
  const { preview, toast } = usePreviewToast()
  const desktop = useMedia('(min-width: 1024px)')
  const [features, setFeatures] = useState(false)
  function toggleFeatures() {
    setFeatures(!features)
    window.scrollTo(0, 0)
  }
  return (
    <main className="login" data-features={!desktop && features}>
      <div className="login-column">
        <Link className="login-home" to="/" aria-label="Back to explorer">
          <img src="/brand/eth.svg" width="22" height="36" alt="" />
        </Link>
        <div className="login-form">
          <h1>Welcome to Ethereum</h1>
          <p>Choose or create an account.</p>
          <WalletPicker preview={preview} mobile={!desktop} />
          <ExploreAccount />
          <Hosted preview={preview} mobile={!desktop} />
        </div>
      </div>
      {!desktop && (
        <button
          type="button"
          className="feature-toggle"
          aria-expanded={features}
          aria-controls="account-features"
          onClick={toggleFeatures}
        >
          {features ? <ArrowLeft /> : <GalleryHorizontalEnd />}
          {features ? 'Log in' : 'Explore features'}
        </button>
      )}
      <div className="login-showcase" id="account-features">
        {(desktop || features) && <LoginDemo />}
      </div>
      {toast}
    </main>
  )
}
