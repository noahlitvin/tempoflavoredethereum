import { ArrowRight, ChevronRight, Eye, EyeOff } from 'lucide-react'
import { Copy } from '../shared'
import AccountMark, { accountGroups, shortAccount, type Account, type Demo } from './AccountMark'
import Draft from './Draft'
import AccountImplementation from './AccountImplementation'
import AccountPolicyLink from './AccountPolicyLink'
import { accountAddress, accountName, units, usd } from './wallet-data'
import './subaccounts.css'

const descriptions = {
  personal: shortAccount(accountAddress),
  treasury: 'Safe · 2 of 3 signatures',
  meridian: 'Smart account on Robinhood Chain',
}

const meridianAvailable = 85

type Props = { demo: Demo; hidden: boolean; home?: boolean; toggle?: () => void }

function AccountPolicy({ account: { id }, demo }: { account: Account; demo: Demo }) {
  const selectable = id === 'meridian'
  const shared = demo.isPrivate(id)
  return (
    <div className="wallet-account-policy">
      <dt>Policy {(selectable || shared) && <Draft topic="policy" />}</dt>
      <dd>
        {selectable && demo.privatePolicy ? (
          <select aria-label="Meridian Predict policy" value={demo.linked ? 'personal' : 'independent'}
            onChange={event => demo.setLinked(event.target.value === 'personal')}>
            <option value="personal">{accountName} · Private</option>
            <option value="independent">Independent</option>
          </select>
        ) : id === 'treasury' ? 'Treasury Safe · Shared' : shared ? accountName + ' · Private' : 'Independent'}
      </dd>
    </div>
  )
}

function Details({ account, hidden, demo, home }: Props & { account: Account }) {
  const { address, id } = account
  const balance = (amount: number, symbol: string) => hidden ? '••••••' : units(amount) + ' ' + symbol
  const owner = id === 'treasury' ? 'You, Alice, Bob' : accountName
  return (
    <dl>
      <div>
        <dt>Account address</dt>
        <dd><code>{shortAccount(address)}</code><Copy value={address} /></dd>
      </div>
      <div><dt>{id === 'treasury' ? 'Owners' : 'Owner'}</dt><dd>{owner}</dd></div>
      {id === 'meridian' && !home && <AccountImplementation demo={demo} account={account} compact />}
      {id === 'meridian' && home ? <AccountPolicyLink demo={demo} /> : <AccountPolicy account={account} demo={demo} />}
      {id === 'treasury' && <div><dt>Approval threshold</dt><dd>2 of 3</dd></div>}
      {id === 'meridian' && <>
        <div><dt>Available</dt><dd>{balance(meridianAvailable, 'USDe')}</dd></div>
        <div><dt>Open positions</dt><dd>{balance(account.total - meridianAvailable, 'USDe')}</dd></div>
      </>}
    </dl>
  )
}

export default function Subaccounts({ hidden, demo, home, toggle }: Props) {
  const all = demo.scope === 'all'
  const selected = demo.accounts.find(account => account.id === demo.scope && account.id !== 'personal')
  function summary(account: Account) {
    return (
      <>
        <AccountMark id={account.id} />
        <span>{account.name}<small>{descriptions[account.id]}</small></span>
        <span>{hidden ? '••••••' : usd(account.total)}</span>
      </>
    )
  }
  function row(account: Account) {
    return (
      <details key={account.id}>
        <summary>{summary(account)}<ChevronRight size={16} /></summary>
        <Details account={account} hidden={hidden} demo={demo} />
        {demo.scope !== account.id && (
          <button aria-label={'View ' + account.name} onClick={() => demo.selectAccount(account.id)}>
            View account <ArrowRight size={14} />
          </button>
        )}
      </details>
    )
  }

  if (selected) return (
    <section className="portfolio-panel wallet-subaccounts wallet-account-group">
      <header>
        <h2>Account details</h2>
        {toggle && <button onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
          {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>}
        <button aria-label="View all accounts" onClick={() => demo.selectAccount('all')}>All accounts <ArrowRight size={14} /></button>
      </header>
      <div className="wallet-account-summary">{summary(selected)}</div>
      <Details account={selected} hidden={hidden} demo={demo} home={home} />
    </section>
  )

  return (
    <section className="portfolio-panel wallet-subaccounts wallet-account-group">
      <header>
        <div>
          <h2>{all ? 'All accounts' : 'Accounts'}</h2>
          <small>{all ? 'Includes private balances' : 'Includes private balances and excludes shared accounts'}</small>
        </div>
        <span>{hidden ? '••••••' : usd(all ? demo.combinedTotal : demo.personalTotal)}</span>
      </header>
      {accountGroups(demo.accounts).map(({ label, accounts }) => (
        <div key={label} className="account-section">
          <h2>{label}</h2>
          {accounts.map(row)}
        </div>
      ))}
    </section>
  )
}
