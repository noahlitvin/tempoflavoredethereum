import { cards, socialTags } from './social'
import { accountTitle, projectTitle } from './project'
import { Atrium } from './Atrium'
import Login from './Login'
import { Tokens, Protocols } from './Directory'
import Token from './Token'
import { lazy, Suspense, useEffect, useLayoutEffect, ViewTransition } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useChain } from './useChain'
import { hegotaNetworkId } from './network'
import Shell from './Shell'
import { ChainFeed, Block, Tx } from './Chain'
import AddressPage from './Address'
import Search from './Search'

const retryKey = 'terminal.load-retried'
const WalletApp = lazy(async () => {
  try {
    const wallet = await import('./wallet/WalletApp')
    try { sessionStorage.removeItem(retryKey) } catch { /* Storage is optional. */ }
    return wallet
  } catch (error) {
    console.error('Terminal failed to load', error)
    return { default: TerminalLoadError }
  }
})
const EthereumAccount = lazy(() => import('./EthereumAccount'))

function TerminalLoadError() {
  useEffect(() => {
    // A restored tab can still reference assets from an earlier deployment.
    // Fetch fresh HTML once, only when the tab can actually use it.
    function retry() {
      if (document.hidden || !navigator.onLine) return
      try {
        if (sessionStorage.getItem(retryKey)) return
        sessionStorage.setItem(retryKey, '1')
      } catch { return }
      location.reload()
    }
    retry()
    document.addEventListener('visibilitychange', retry)
    window.addEventListener('online', retry)
    return () => {
      document.removeEventListener('visibilitychange', retry)
      window.removeEventListener('online', retry)
    }
  }, [])
  return (
    <main className="terminal-load" role="alert">
      Terminal couldn’t load.
      <button onClick={() => location.reload()}>Try again</button>
    </main>
  )
}

// Only a new pathname swaps the page. Keep polling, pagination and filters local.
export default function App() {
  const { pathname, search, hash } = useLocation()
  const network = useChain()
  const home = pathname === '/'
  const login = pathname === '/login' || pathname === '/login/'
  useLayoutEffect(() => {
    for (const { property, name, content } of socialTags(new URL(location.href))) {
      const selector = property ? `meta[property="${property}"]` : `meta[name="${name}"]`
      const tag = document.querySelector<HTMLMetaElement>(selector)
      if (tag) tag.content = content
    }
    window.scrollTo(0, 0)
    const segment = pathname.split('/')[1]
    const title = segment === 'login' ? cards.login[0] : segment
    document.title = segment === 'ethereum-account'
      ? accountTitle
      : (title ? title[0].toUpperCase() + title.slice(1) + ' · ' : '') + projectTitle
  }, [pathname])
  // Keep old transaction and block links on their original chain.
  const params = new URLSearchParams(search)
  const legacyFeed = /^\/(activity|blocks)\/?$/.test(pathname) && network !== 'mainnet'
  if (params.get('network') !== 'hegota' && (legacyFeed || network === hegotaNetworkId)) {
    params.set('network', 'hegota')
    return <Navigate replace to={{ pathname, search: params.toString(), hash }} />
  }
  if (pathname === '/ethereum-account' || pathname === '/ethereum-account/') {
    return <Suspense fallback={<main className="ethereum-account" />}><EthereumAccount /></Suspense>
  }
  if (pathname === '/wallet' || pathname.startsWith('/wallet/')) {
    return <Navigate replace to={{ pathname: pathname.replace('/wallet', '/terminal'), search, hash }} />
  }
  if (/^\/terminal(\/(activity|assets(\/collectibles)?|apps|protocols(\/[a-z0-9-]+)?|agents|device|sponsorships|network-fees|settings|balances|collectibles|keys|security))?\/?$/.test(pathname)) {
    return <Suspense fallback={<main className="terminal-load" role="status">Loading Terminal…</main>}><WalletApp /></Suspense>
  }
  return (
    <>
      {!login && <Shell />}
      <ViewTransition key={pathname} enter="page-fade" exit="page-fade" update="none">
        {login ? (
          <Login />
        ) : home ? (
          <main id="explorer-content" className="home">
            <h1>{cards.home[1]}</h1>
            <Search />
            <Atrium />
          </main>
        ) : (
          <main id="explorer-content" className="page">
            <Routes key={network}>
              <Route path="/blocks" element={<ChainFeed title="Blocks" />} />
              <Route path="/activity" element={<ChainFeed title="Activity" />} />
              <Route path="/block/:id" element={<Block />} />
              <Route path="/tx/:id" element={<Tx />} />
              <Route path="/tokens" element={<Tokens />} />
              <Route path="/protocols" element={<Protocols />} />
              <Route path="/markets" element={<Navigate replace to={'/protocols' + search} />} />
              <Route path="/token/:id" element={<Token />} />
              <Route path="/address/:id" element={<AddressPage />} />
              <Route path="*" element={<Link to="/">Back to search</Link>} />
            </Routes>
          </main>
        )}
      </ViewTransition>
      {!login && !home && <Search footer key={'search' + pathname + network} />}
    </>
  )
}
