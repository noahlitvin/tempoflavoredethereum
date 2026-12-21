import { cards, socialTags } from './social'
import { projectTitle } from './project'
import { Atrium } from './Atrium'
import Login from './Login'
import { Tokens, Protocols } from './Directory'
import Token from './Token'
import { useLayoutEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Shell from './Shell'
import { Activity, Blocks, Block, Tx } from './Chain'
import AddressPage from './Address'
import Search from './Search'

export default function App() {
  const { pathname, search } = useLocation()
  const home = pathname === '/'
  useLayoutEffect(() => {
    for (const { property, name, content } of socialTags(new URL(location.href))) {
      const selector = property ? `meta[property="${property}"]` : `meta[name="${name}"]`
      const tag = document.querySelector<HTMLMetaElement>(selector)
      if (tag) tag.content = content
    }
    window.scrollTo(0, 0)
    const segment = pathname.split('/')[1]
    const title = segment === 'login' ? 'Log in' : segment
    document.title = (title ? title[0].toUpperCase() + title.slice(1) + ' · ' : '') + projectTitle
  }, [pathname])
  if (pathname === '/login' || pathname === '/login/') return <Login />
  return (
    <Shell>
      {home ? (
        <div className="home">
          <h1>{cards.home[1]}</h1>
          <Search />
          <Atrium />
        </div>
      ) : (
        <div className="page" key={pathname}>
          <Routes>
            <Route path="/blocks" element={<Blocks />} />
            <Route path="/activity" element={<Activity />} />
            <Route path="/block/:id" element={<Block />} />
            <Route path="/tx/:id" element={<Tx />} />
            <Route path="/tokens" element={<Tokens />} />
            <Route path="/protocols" element={<Protocols />} />
            <Route path="/markets" element={<Navigate replace to={'/protocols' + search} />} />
            <Route path="/token/:id" element={<Token />} />
            <Route path="/address/:id" element={<AddressPage />} />
            <Route path="*" element={<Link to="/">Back to search</Link>} />
          </Routes>
        </div>
      )}
      {!home && <Search footer key={'search' + pathname} />}
    </Shell>
  )
}
