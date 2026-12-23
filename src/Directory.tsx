import { useActiveTab } from './DetailTabs'
import { useSlidingHighlight } from './useSlidingHighlight'
import { useScrollEnd } from './useScrollEnd'
import { ExplorerTable, Ghost, RefreshNotice } from './ExplorerTable'
import { ChainMark } from './ChainDialog'
import { ChainSelector, useChainScope } from './ChainSelector'
import { l2Stocks } from './catalog'
import { memo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react'
import { State, Logo, TokenLogo } from './shared'
import { SnapshotDate, useSnapshot, type MarketRows, type Scope } from './snapshots'
import './directory.css'

type Cell = string | number | null
type Row = { id: string; values: Cell[]; render: () => ReactNode[] }
const missing = <span className="muted">—</span>

function money(value: number | null, price = false) {
  if (value === null || !Number.isFinite(value)) return missing
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: price ? (value < 0.01 ? 10 : value < 100 ? 4 : 2) : 0,
  })
}
const DirectoryRow = memo(function DirectoryRow({ row, rank }: { row: Row; rank: number }) {
  return (
    <tr>
      <td>{rank}</td>
      {row.render().map((cell, i) => (
        <td key={i}>{cell}</td>
      ))}
    </tr>
  )
})

function Directory({
  columns,
  rows,
  initial = -1,
  notes,
  loading,
  empty,
  name,
}: {
  columns: string[]
  rows: Row[]
  initial?: number
  notes?: Record<string, string>
  loading?: boolean
  empty?: ReactNode
  name: string
}) {
  const [sort, order] = useState({ column: initial, desc: true })
  // Sort the complete set before rendering batches so active venues with no TVL
  // can still lead when ranking by volume or open interest.
  const [limit, setLimit] = useState(100)
  const end = useScrollEnd(limit < rows.length && limit, () => setLimit(limit + 100), 600)
  const sorted = rows.slice().sort((a, b) => {
    const x = a.values[sort.column],
      y = b.values[sort.column]
    if (x == null || y == null) return Number(x == null) - Number(y == null)
    const diff = typeof x === 'number' ? x - Number(y) : x.localeCompare(String(y))
    return diff * (sort.desc ? -1 : 1)
  })
  return (
    <ExplorerTable
      name={name}
      className={[
        'directory',
        columns.includes('Category') && 'with-category',
        columns.includes('Open Interest') && 'with-interest',
        name === 'Protocols' && !columns.includes('Volume, 24h') && 'tvl-only',
      ]
        .filter(Boolean)
        .join(' ')}
      loading={loading}
      ghostCount={20}
      columns={[
        '#',
        ...columns.map(
          (c, i) =>
            ({
              label: c,
              sort: sort.column === i ? (sort.desc ? 'descending' : 'ascending') : 'none',
              content: (
                <button
                  data-tooltip={notes?.[c]}
                  onClick={() =>
                    order({ column: i, desc: i === sort.column ? !sort.desc : i > 1 || i === initial })
                  }
                >
                  {c}
                  {i === sort.column && (sort.desc ? <ChevronDown size={13} /> : <ChevronUp size={13} />)}
                </button>
              ),
            }) as const,
        ),
      ]}
      after={
        <>
          {!loading && !rows.length && (empty ?? <div className="load-state">No matching entries.</div>)}
          {limit < rows.length && <div ref={end} aria-hidden="true" />}
        </>
      }
    >
      {sorted.slice(0, limit).map((row, index) => (
        <DirectoryRow key={row.id} row={row} rank={index + 1} />
      ))}
    </ExplorerTable>
  )
}

export function Tokens() {
  const quotes = useSnapshot('tokens')
  const stats = useSnapshot('token-stats')
  const tokens = [...(quotes.data?.rows ?? [])]
  if (quotes.data) {
    for (const stock of l2Stocks) {
      const quote = quotes.data.stockQuotes?.find((q) => q.address === stock.address)
      if (quote) tokens.push({ ...stock, ...quote, name: stock.name + ' · ' + stock.network, mcap: null })
    }
  }
  const rows = tokens.map((t) => {
    const extra = stats.data?.[t.address]
    const cap = t.mcap ?? extra?.mcap ?? null
    const volume = t.explorer ? null : (extra?.volume ?? null)
    const pending = !stats.data && !stats.error
    return {
      id: t.address,
      values: [t.symbol, t.name, t.price, t.change, cap, volume],
      render: () => [
        t.explorer ? (
          <a className="asset" href={t.explorer + t.address} target="_blank" rel="noreferrer">
            <TokenLogo token={t} />
            {t.symbol}
            {t.chain !== 'base' && <ArrowUpRight size={14} />}
          </a>
        ) : (
          <Link className="asset" to={'/token/' + t.address}>
            <TokenLogo token={t} />
            {t.symbol}
          </Link>
        ),
        t.name,
        money(t.price, true),
        t.change === null ? (
          missing
        ) : (
          <span className={t.change >= 0 ? 'positive' : 'negative'}>
            {t.change >= 0 ? '+' : ''}
            {t.change.toFixed(2)}%
          </span>
        ),
        pending && cap === null ? <Ghost width={84} /> : money(cap),
        pending ? <Ghost width={92} /> : money(volume),
      ],
    }
  })
  return (
    <>
      <div className="heading">
        <h1>Tokens</h1>
        <SnapshotDate value={quotes.data?.updatedAt} />
      </div>
      {stats.error && stats.data && <RefreshNotice retry={stats.retry} />}
      {stats.error && !stats.data && <State error="Pool volume is unavailable." retry={stats.retry} />}
      {quotes.error && !quotes.data && <State error="Token prices are unavailable." retry={quotes.retry} />}
      {quotes.error && quotes.data && <RefreshNotice retry={quotes.retry} />}
      {(quotes.data || !quotes.error) && (
        <Directory
          name="Tokens"
          initial={4}
          loading={!quotes.data}
          columns={['Token', 'Name', 'Price', 'Change, 24h', 'Market Cap', 'Pool Volume, 24h']}
          rows={rows}
          notes={{
            Token: 'Selected ERC-20 contracts. RPC has no complete token directory.',
            'Market Cap':
              'Circulating token value in USD. Stock tokens reflect the issued tokens only. A dash means no reported cap.',
            'Pool Volume, 24h':
              'Full volume of reporting pools on mainnet and mapped L2 contracts. Pools can appear under multiple tokens.',
          }}
        />
      )}
    </>
  )
}
function ProjectLink({ url, children }: { url: string | null; children: ReactNode }) {
  if (!url) return <span className="asset">{children}</span>
  return (
    <a className="asset" href={url} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={14} />
    </a>
  )
}

function Summary({ data, loading }: { data?: Scope; loading: boolean }) {
  const value = (amount?: number | null) => (loading ? null : money(amount ?? null))
  return (
    <section className="panel metrics" aria-label="Ethereum overview" aria-busy={loading}>
      <div>
        Total Value Locked<strong>{value(data?.tvl)}</strong>
      </div>
      <div>
        Swap Volume, 24h<strong>{value(data?.volume24h)}</strong>
      </div>
      <div>
        Open Interest<strong>{value(data?.openInterest)}</strong>
      </div>
    </section>
  )
}

function PoolYields({ pools }: Pick<MarketRows, 'pools'>) {
  if (!pools.length) return null
  return (
    <details className="pool-yields">
      <summary>
        Pool yields <ChevronDown size={14} />
      </summary>
      <Directory
        name="Pool yields"
        initial={2}
        columns={['Pool', 'Protocol', 'TVL', 'APY', 'Volume, 24h', 'Network']}
        rows={pools.map((p) => ({
          id: p.pool,
          values: [p.symbol, p.project, p.tvlUsd, p.apy, p.volumeUsd1d, p.chain],
          render: () => [
            <ProjectLink url={p.url}>{p.symbol}</ProjectLink>,
            p.project,
            money(p.tvlUsd),
            p.apy == null ? missing : p.apy.toFixed(2) + '%',
            money(p.volumeUsd1d),
            <><ChainMark name={p.chain} /> {p.chain}</>,
          ],
        }))}
      />
    </details>
  )
}

const categories = [
  ['all', 'All'],
  ['swaps', 'Swaps'],
  ['lending', 'Lending'],
  ['derivatives', 'Derivatives'],
  ['events', 'Event Contracts'],
  ['collectibles', 'Collectibles'],
] as const

export function Protocols() {
  const [params, setParams] = useSearchParams()
  const stage = useChainScope()
  const market = useSnapshot(`markets-${stage ?? 'all'}`)
  const data = market.data
  const requestedChain = params.get('chain')
  const chain = data?.groups.all.find(name => name.toLowerCase() === requestedChain?.toLowerCase())
  const [loadChains, setLoadChains] = useState(false)
  const single = useSnapshot('markets-chains', loadChains || !!requestedChain)
  const { error: loadError, retry } = chain ? single : market
  const error = loadError ? 'Protocol data is unavailable. Try again in a minute.' : ''
  const requested = params.get('category')
  const category =
    requested === 'exchanges' ? 'swaps' : (categories.find(([value]) => value === requested)?.[0] ?? 'all')
  const activeTab = useActiveTab(category)
  const filters = useSlidingHighlight<HTMLDivElement>(category)
  const combined = !chain && stage !== null
  const scope = chain ? single.data?.chains[chain] : combined ? data?.combined : data
  const loading = !(chain ? single.data : data) && !error
  const segment = (value: (typeof categories)[number][0]) =>
    value === 'all' ? scope : scope?.[value === 'swaps' ? 'exchanges' : value]
  const selected = segment(category)
  const showCategory = category === 'all'
  const showInterest = category === 'derivatives'
  const showVolume = category !== 'lending' && category !== 'collectibles'
  function chooseCategory(value: string) {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete('category')
    else next.set('category', value)
    setParams(next)
  }
  return (
    <>
      <div className="heading">
        <h1>Protocols</h1>
        <SnapshotDate value={chain ? single.data?.updatedAt : data?.updatedAt} />
      </div>
      {error && scope && <RefreshNotice retry={retry} />}
      <Summary data={scope} loading={loading} />
      <div className="dir-tools">
        <div
          ref={filters}
          className="tabs market-filters sliding-highlight"
          role="group"
          aria-label="Protocol category"
        >
          {categories.map(([value, label]) => (
            <button
              key={value}
              ref={value === category ? activeTab : null}
              className={value === category ? 'active' : ''}
              aria-label={label}
              aria-pressed={value === category}
              onClick={() => chooseCategory(value)}
            >
              {label}
              <small aria-busy={loading}>
                {segment(value)?.count.toLocaleString('en-US') ?? (loading ? null : '—')}
              </small>
            </button>
          ))}
        </div>
        <ChainSelector chain={chain} groups={data?.groups} chainTvls={data?.chainTvls}
          individual={single.data?.chains} loadChains={() => setLoadChains(true)} />
      </div>
      <Directory
        key={category + (chain ?? stage)}
        name="Protocols"
        loading={loading}
        empty={!scope && error ? <State error={error} retry={retry} /> : chain
          ? <div className="load-state">No matching protocols reported for {chain}.</div> : undefined}
        initial={showCategory ? 2 : 1}
        columns={[
          'Protocol',
          ...(showCategory ? ['Category'] : []),
          ...(showInterest ? ['Open Interest'] : []),
          combined ? 'Total TVL' : chain ? 'TVL' : 'Mainnet TVL',
          ...(showVolume ? ['Volume, 24h'] : []),
          ...(combined ? ['Mainnet TVL', 'L2 TVL'] : []),
        ]}
        notes={{
          Protocol: 'Protocols with TVL, trading volume or open interest on the selected networks.',
          'Open Interest': 'Reported notional value of open perpetuals, options and interest-rate derivatives on the selected networks.',
          'Volume, 24h':
            'Swap and prediction market trades, derivatives notional volume or bridge transfers on the selected networks. A dash means unavailable or overlapping data.',
          'L2 TVL': 'Total value locked on the selected L2s, excluding mainnet.',
          'Total TVL': 'Mainnet and L2 TVL combined. Bridge deposits can back assets used elsewhere.',
        }}
        rows={(selected?.protocols ?? []).map((p) => ({
          id: p.slug,
          values: [
            p.name,
            ...(showCategory ? [p.category] : []),
            ...(showInterest ? [p.openInterest] : []),
            p.tvl,
            ...(showVolume ? [p.volume24h] : []),
            ...(combined ? [p.mainnet, p.l2] : []),
          ],
          render: () => [
            <>
              <ProjectLink url={p.url}>
                <Logo url={p.logo ? p.logo + '?w=48&h=48' : ''} name={p.name} />
                {p.name}
              </ProjectLink>
              {showCategory && <small className="compact-category muted">{p.category}</small>}
            </>,
            ...(showCategory ? [p.category] : []),
            ...(showInterest ? [money(p.openInterest)] : []),
            p.slug.startsWith('derive-v3-') ? (
              <span tabIndex={0} data-tooltip="Derive V3 shares collateral across markets. DefiLlama counts the vault once under Derive V3 Options.">
                {money(p.tvl)}
              </span>
            ) : money(p.tvl),
            ...(showVolume
              ? [
                  <span tabIndex={0} data-tooltip={p.volume24h == null ? 'No comparable volume' : p.volumeLabel}>
                    {money(p.volume24h)}
                  </span>,
                ]
              : []),
            ...(combined ? [money(p.mainnet), money(p.l2)] : []),
          ],
        }))}
      />
      <PoolYields key={'pools-' + category + (chain ?? stage)} pools={selected?.pools ?? []} />
    </>
  )
}
