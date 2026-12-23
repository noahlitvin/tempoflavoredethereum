import { ArrowUpRight, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Copy } from '../shared'
import { shortAccount } from './AccountMark'
import { updateSimulation, type Simulation } from './exploration'
import { accountName } from './wallet-data'

export function SimulationOverview({ account }: { account: Simulation }) {
  return (
    <section className="portfolio-panel simulation-info">
      <header>
        <h2>{account.name}</h2>
        <Link to={'/address/' + account.address}>Explorer <ArrowUpRight /></Link>
      </header>
      <dl>
        <div><dt>Ethereum</dt><dd>{shortAccount(account.address)} <Copy value={account.address} /></dd></div>
        <div><dt>Snapshot</dt><dd>{new Date(account.start).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
        <div><dt>Simulated actions</dt><dd>{account.changes.length}</dd></div>
        <div><dt>Proposals</dt><dd><Link to="/terminal/activity?proposed=1">{account.staged.length} to review</Link></dd></div>
      </dl>
      <p>Balances cover {account.balances.map(token => token.symbol).join(', ')} on mainnet. Prices are estimates. Activity shows recent supported transfers.</p>
      {account.partial && <p role="status">Some balance or transfer data was unavailable.</p>}
      <p>Changes stay in this tab and disappear when you leave the simulation. {accountName} keeps its own keys and balances.</p>
      {!!(account.changes.length || account.staged.length) &&
        <button onClick={() => updateSimulation({ ...account, changes: [], staged: [] })}>
          <RotateCcw size={14} />Reset simulation
        </button>}
    </section>
  )
}
