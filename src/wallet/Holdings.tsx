import { ArrowRightLeft, ArrowUpRight, CircleHelp, Eye, EyeOff } from 'lucide-react'
import TokenIcon from './TokenIcon'
import type { Demo } from './AccountMark'
import { ImplementationFooter } from './AccountImplementation'
import { accountName, usd, type Asset } from './wallet-data'
import './holdings.css'

const colors: Record<string, string> = {
  ETH: '#a99adb', USDC: '#729fe1', wstETH: '#83ced9', AAVE: '#ca8eae', UNI: '#dbadb9',
}

type Props = {
  assets: Asset[]
  total: number
  hidden: boolean
  toggle: () => void
  home?: Demo
  personal?: boolean
  showUnverified?: boolean
  inspect: (asset: Asset) => void
  start: (kind: 'Send' | 'Swap', symbol: string, network?: Asset['network']) => void
}

export default function Holdings({ assets, total, hidden, toggle, home, personal, showUnverified, inspect, start }: Props) {
  const balances = assets.filter(a => a.amount > 0)
  const values = new Map<string, number>()
  for (const { symbol, price, amount } of balances) {
    values.set(symbol, (values.get(symbol) ?? 0) + price * amount)
  }
  const allocation = Array.from(values, ([symbol, value]) => ({ symbol, share: value / total }))
  const money = (n: number) => hidden ? '••••' : usd(n).replace(/\.00$/, '')

  const rows = (
    <div className="wallet-coins">
      {balances.map(asset => {
        const { symbol, network } = asset
        const chain = network ?? 'Ethereum mainnet'
        const value = money(asset.amount * asset.price)
        return (
          <div key={symbol + '-' + chain}>
            <button aria-label={asset.name + ' on ' + chain + ', ' + value} onClick={() => inspect(asset)}>
              <TokenIcon icon={asset.icon} network={network} />
              {asset.name}
              <span>{value}</span>
            </button>
            {!home && (
              <>
                <button aria-label={'Swap ' + symbol + ' on ' + chain} data-tooltip="Swap" onClick={() => start('Swap', symbol, network)}>
                  <ArrowRightLeft />
                </button>
                <button aria-label={'Send ' + symbol + ' on ' + chain} data-tooltip="Send" onClick={() => start('Send', symbol, network)}>
                  <ArrowUpRight />
                </button>
              </>
            )}
          </div>
        )
      })}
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
          <h2>{home ? 'Wallet balance' : personal ? accountName + ' balance' : 'Total balance'}</h2>
          <button onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
            {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </header>
        <div className="wallet-total">{hidden ? '••••••' : money(total)}</div>
        <div className="wallet-allocation">
          {!hidden && allocation.map(({ symbol, share }) => (
            <div key={symbol} style={{ width: share * 100 + '%', background: colors[symbol] }} />
          ))}
        </div>
        <div className="wallet-shares">
          {allocation.map(({ symbol, share }) => (
            <span key={symbol}><i style={{ background: colors[symbol] }} />{symbol}
              <small>{hidden ? '••' : Number((share * 100).toFixed(1)) + '%'}</small>
            </span>
          ))}
        </div>
        {home && rows}
        {home && !home.simulation && <ImplementationFooter demo={home} />}
      </section>
      {!home && (
        <section className="portfolio-panel wallet-tokens">
          <h2>Tokens</h2>
          {rows}
        </section>
      )}
    </>
  )
}
