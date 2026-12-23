import { ChevronRight, Eye, EyeOff } from 'lucide-react'
import AccountMark, { type Demo } from './AccountMark'
import { usd } from './wallet-data'

const labels = {
  personal: 'atlas.eth',
  fees: 'Ethereum · Base',
  treasury: '2 of 3 signatures',
  meridian: 'Robinhood Chain',
}

export default function AccountOverview({ demo, hidden, toggle }: { demo: Demo; hidden: boolean; toggle: () => void }) {
  return (
    <section className="portfolio-panel wallet-holdings">
      <header>
        <h2>Wallet balance</h2>
        <button onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
          {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </header>
      <div className="wallet-total">{hidden ? '••••••' : usd(demo.combinedTotal)}</div>
      <div className="wallet-account-list">
        {demo.accounts.map(a => (
          <button key={a.id} onClick={() => demo.selectAccount(a.id)}>
            <AccountMark id={a.id} />
            <span>{a.name}<small>{labels[a.id]}</small></span>
            {hidden ? '••••' : usd(a.total)}
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
    </section>
  )
}
