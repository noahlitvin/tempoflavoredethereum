import { ArrowRightLeft, ArrowUpRight, CircleHelp, Eye, EyeOff } from 'lucide-react'
import { usd, type Asset } from './wallet-data'
import './holdings.css'

const colors: Record<string, string> = {
  ETH: '#a99adb', USDC: '#729fe1', wstETH: '#83ced9', AAVE: '#ca8eae', UNI: '#dbadb9', MACH: '#aaa',
}

type Props = {
  assets: Asset[]
  credits: number
  total: number
  hidden: boolean
  toggle: () => void
  home?: boolean
  showUnverified?: boolean
  inspect: (asset: Asset) => void
  start: (kind: 'Send' | 'Swap', symbol: string) => void
}

export default function Holdings({ assets, credits, total, hidden, toggle, home, showUnverified, inspect, start }: Props) {
  const balances = assets.filter(a => a.amount > 0)
  const allocation = balances.map(a => ({ symbol: a.symbol, share: a.price * a.amount / total }))
  if (credits) allocation.push({ symbol: 'MACH', share: credits / total })
  const money = (n: number) => hidden ? '••••' : usd(n).replace(/\.00$/, '')

  const rows = (
    <div className="wallet-coins">
      {balances.map(asset => (
        <div key={asset.symbol}>
          <button onClick={() => inspect(asset)}>
            <img src={asset.icon} alt="" />
            {asset.name}
            <span>{money(asset.amount * asset.price)}</span>
          </button>
          {!home && (
            <>
              <button aria-label={'Swap ' + asset.symbol} data-tooltip="Swap" onClick={() => start('Swap', asset.symbol)}>
                <ArrowRightLeft />
              </button>
              <button aria-label={'Send ' + asset.symbol} data-tooltip="Send" onClick={() => start('Send', asset.symbol)}>
                <ArrowUpRight />
              </button>
            </>
          )}
        </div>
      ))}
      {!home && showUnverified && (
        <div className="wallet-unverified">
          <CircleHelp aria-hidden="true" />
          <div>Atlas Points<small>Unverified</small></div>
          <span>{hidden ? '••••' : '250 ATLP'}</span>
        </div>
      )}
      {!balances.length && !home && !showUnverified && <p className="wallet-empty">No tokens yet</p>}
    </div>
  )

  return (
    <>
      <section className="portfolio-panel wallet-holdings">
        <header>
          <h2>{home ? 'Wallet balance' : 'Total balance'}</h2>
          <button onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
            {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </header>
        <div className="wallet-total">{hidden ? '••••••' : money(total)}</div>
        <div className="wallet-allocation">
          {!hidden && (home
            ? <div style={{ width: (total ? (total - credits) / total * 100 : 0) + '%' }} />
            : allocation.map(({ symbol, share }) => (
              <div key={symbol} style={{ width: share * 100 + '%', background: colors[symbol] }} />
            )))}
        </div>
        {home ? (
          <>
            <div className="wallet-legend">
              <div><span tabIndex={0} data-tooltip="The estimated dollar value of the tokens in your wallet.">Cash</span>
                {money(total - credits)}</div>
              <div><span tabIndex={0} data-tooltip="Demo credits for agent payments.">Credits</span>
                {money(credits)}</div>
            </div>
            {rows}
          </>
        ) : (
          <div className="wallet-shares">
            {allocation.map(({ symbol, share }) => (
              <span key={symbol}><i style={{ background: colors[symbol] }} />{symbol}
                <small>{hidden ? '••' : Number((share * 100).toFixed(1)) + '%'}</small>
              </span>
            ))}
          </div>
        )}
      </section>
      {!home && (
        <section className="portfolio-panel wallet-tokens">
          <h2>Tokens</h2>
          {rows}
          {credits > 0 && <div className="wallet-credits">MACH credits <span>{money(credits)}</span></div>}
        </section>
      )}
    </>
  )
}
