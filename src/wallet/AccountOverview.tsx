import { useNavigate } from 'react-router-dom'
import Draft from './Draft'
import { ChevronRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import AccountMark, { type Demo } from './AccountMark'
import { usd } from './wallet-data'

const labels = {
  personal: 'atlas.eth',
  fees: 'Ethereum · Base',
  treasury: '2 of 3 signatures',
  meridian: 'Robinhood Chain',
}

export default function AccountOverview({ demo, hidden, toggle }: { demo: Demo; hidden: boolean; toggle: () => void }) {
  const navigate = useNavigate()
  const all = demo.scope === 'all'
  return (
    <section className="portfolio-panel wallet-holdings">
      <header>
        <h2>{all ? 'All accounts' : 'Wallet balance'}</h2>
        <button onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
          {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </header>
      <div className="wallet-total">{hidden ? '••••••' : usd(all ? demo.combinedTotal : demo.personalTotal)}</div>
      <div className="wallet-account-list">
        {demo.accounts.filter(a => all || a.id !== 'treasury').map(a => (
          <button key={a.id} onClick={() => {
            if (a.id === demo.scope) navigate('/terminal/assets')
            else demo.selectAccount(a.id)
          }}>
            <AccountMark id={a.id} />
            <span>{a.name}<small>{labels[a.id]}</small></span>
            {hidden ? '••••' : usd(a.total)}
            <ChevronRight size={15} />
          </button>
        ))}
        <div className="overview-notes">
          <button onClick={() => navigate('/terminal/assets#private-balances')}>
            <LockKeyhole className="account-mark" />
            <span>Private balances<small>{demo.privateNotes.length} notes</small></span>
            {hidden ? '••••' : usd(demo.privateTotal)}
            <ChevronRight size={15} />
          </button>
          <Draft topic="notes" />
        </div>
      </div>
    </section>
  )
}
