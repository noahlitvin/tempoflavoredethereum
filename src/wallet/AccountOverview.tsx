import { useNavigate } from 'react-router-dom'
import Draft from './Draft'
import { ImplementationFooter } from './AccountImplementation'
import { ChevronRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import AccountMark, { accountGroups, shortAccount, type Demo } from './AccountMark'
import { accountAddress, usd } from './wallet-data'

const labels = {
  personal: shortAccount(accountAddress),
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
        {accountGroups(demo.accounts, all).flatMap(group => group.accounts).map(a => (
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
      {!all && <ImplementationFooter demo={demo} />}
    </section>
  )
}
