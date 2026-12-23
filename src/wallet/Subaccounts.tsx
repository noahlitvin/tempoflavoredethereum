import { ArrowRight, ChevronRight, Eye, EyeOff } from 'lucide-react'
import { Copy } from '../shared'
import AccountMark, { shortAccount, type Account, type Demo } from './AccountMark'
import { accountName, units, usd } from './wallet-data'
import './subaccounts.css'

const descriptions = {
  personal: accountName,
  treasury: 'Safe · 2 of 3 signatures',
  fees: 'Network fees on Ethereum and Base',
  meridian: 'Smart account on Robinhood Chain',
}

const meridianAvailable = 85

type Props = { demo: Demo; hidden: boolean; toggle?: () => void }

function Details({ account, hidden, demo }: Props & { account: Account }) {
  const { address, id, assets } = account
  const balance = (amount: number, symbol: string) => hidden ? '••••••' : units(amount) + ' ' + symbol
  const owner = id === 'treasury' ? 'You, Alice, Bob' : accountName
  return (
    <dl>
      <div>
        <dt>Account address</dt>
        <dd><code>{shortAccount(address)}</code><Copy value={address} /></dd>
      </div>
      <div><dt>{id === 'treasury' ? 'Owners' : 'Owner'}</dt><dd>{owner}</dd></div>
      {id === 'treasury' && <div><dt>Approval threshold</dt><dd>2 of 3</dd></div>}
      {id === 'fees' && <>
        <div>
          <dt>Fee budget used today</dt>
          <dd>{hidden ? '••••••' : usd(demo.feeSpent) + ' of ' + usd(demo.policy.limit)}</dd>
        </div>
        {assets.map(asset => {
          if (asset.network ? asset.symbol !== 'USDC' : asset.symbol !== 'ETH') return null
          return <div key={asset.symbol}><dt>{asset.network ?? 'Ethereum Mainnet'}</dt><dd>{balance(asset.amount, asset.symbol)}</dd></div>
        })}
      </>}
      {id === 'meridian' && <>
        <div><dt>Account type</dt><dd>ZeroDev Kernel</dd></div>
        <div><dt>Available</dt><dd>{balance(meridianAvailable, 'USDe')}</dd></div>
        <div><dt>Open positions</dt><dd>{balance(account.total - meridianAvailable, 'USDe')}</dd></div>
      </>}
    </dl>
  )
}

export default function Subaccounts({ hidden, demo, toggle }: Props) {
  const selected = demo.accounts.find(account => account.id === demo.scope)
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
        <button aria-label={'View ' + account.name} onClick={() => demo.selectAccount(account.id)}>
          View account <ArrowRight size={14} />
        </button>
      </details>
    )
  }

  if (selected) return (
    <section className="portfolio-panel wallet-subaccounts">
      <header>
        <h2>Account details</h2>
        {toggle && <button onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
          {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>}
        <button aria-label="View all accounts" onClick={() => demo.selectAccount('all')}>All accounts <ArrowRight size={14} /></button>
      </header>
      <div className="wallet-account-summary">{summary(selected)}</div>
      <Details account={selected} hidden={hidden} demo={demo} />
    </section>
  )

  return (
    <section className="portfolio-panel wallet-subaccounts">
      <header>
        <h2>All accounts</h2>
        <span>{hidden ? '••••••' : usd(demo.combinedTotal)}</span>
      </header>
      {demo.accounts.filter(({ id }) => id === 'personal' || id === 'treasury').map(row)}
      <h2>Subaccounts</h2>
      {demo.accounts.filter(({ id }) => id === 'fees' || id === 'meridian').map(row)}
    </section>
  )
}
