import Interact from './Interact'
import { DetailTabs } from './DetailTabs'
import { ExplorerTable, Ghost } from './ExplorerTable'
import { useIndexedRows } from './useIndexedRows'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronRight, Download } from 'lucide-react'
import { Address, Copy, State, Time, TokenLogo, rpc, short, units, useData } from './shared'
import { catalog } from './catalog'
import { exportPage } from './csv'
import { SnapshotDate, useSnapshot } from './snapshots'
import './token.css'

type Transfer = {
  from: string
  to: string
  amount: string
  tokenDecimals: number
  txHash: string
  timestamp: string
  logIndex: number
}
const validAddress = /^0x[0-9a-f]{40}$/i
const word = /^0x[0-9a-f]{64}$/i
const tokenTabs = ['Transfers', 'Balance', 'Interact']
const usd = (value: number) =>
  value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 10 ? 8 : 2,
  })

// Most ERC-20 names and symbols are ABI strings. Older contracts may return
// a single bytes32 word instead. Bound reads before decoding untrusted data.
function decodeText(raw: string) {
  if (!/^0x[\da-f]+$/i.test(raw)) return ''
  let bytes = raw.slice(2)
  if (bytes.length !== 64) {
    if (bytes.length < 128 || Number('0x' + bytes.slice(0, 64)) !== 32) return ''
    const length = Number('0x' + bytes.slice(64, 128))
    if (length > 256 || bytes.length < 128 + 2 * length) return ''
    bytes = bytes.slice(128, 128 + 2 * length)
  }
  return new TextDecoder()
    .decode(Uint8Array.from(bytes.match(/../g) ?? [], (x) => parseInt(x, 16)))
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
}

function call(to: string, data: string): Promise<string> {
  return rpc('eth_call', [{ to, data }, 'latest'])
}

async function metadata(id: string) {
  const [symbol, name, precision, supply] = await Promise.all(
    ['0x95d89b41', '0x06fdde03', '0x313ce567', '0x18160ddd'].map((data) => call(id, data).catch(() => '')),
  )
  const decimals = word.test(precision) && Number(precision) <= 255 ? Number(precision) : undefined
  return {
    symbol: decodeText(symbol),
    name: decodeText(name),
    decimals,
    supply: word.test(supply) ? supply : '',
  }
}

function amount(raw: string, decimals?: number) {
  if (!/^(0x[\da-f]+|\d+)$/i.test(raw)) return '—'
  if (decimals == null || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
    return BigInt(raw).toLocaleString() + ' base units'
  }
  return units(raw, decimals, 8)
}

function TransferList({ id, symbol, decimals }: { id: string; symbol: string; decimals?: number }) {
  const { items, live, toggle, table } = useIndexedRows<Transfer>(
    'address/' + id + '/transfers',
    (row) => row.txHash + ':' + row.logIndex,
    32_000,
  )
  return (
    <>
      <div className="token-actions">
        <span className={live ? 'live-label positive' : 'live-label muted'}>{live ? 'Live' : 'Paused'}</span>
        <button className="btn" disabled={live && !items} onClick={toggle}>
          {live ? 'Pause' : 'Continue'}
        </button>
        <button
          className="btn"
          disabled={!items?.length}
          aria-label="Export CSV"
          data-tooltip="Export loaded transfers"
          onClick={() => items && exportPage(items, id + '-transfers')}
        >
          <Download size={15} /> <span>Export CSV</span>
        </button>
      </div>
      <ExplorerTable
        name="Transfers"
        className="token-table"
        columns={['Time', 'From', 'To', 'Amount']}
        {...table}
      >
        {items?.length === 0 && (
          <tr className="muted" aria-label="No indexed transfers">
            <td>—</td>
            <td>—</td>
            <td>—</td>
            <td>—</td>
          </tr>
        )}
        {items?.map((row) => (
          <tr key={row.txHash + ':' + row.logIndex}>
            <td>
              <Link to={'/tx/' + row.txHash} data-tooltip={'Transaction ' + row.txHash}>
                <Time value={Date.parse(row.timestamp) / 1000} />
              </Link>
            </td>
            <td>
              <Address value={row.from} />
            </td>
            <td>
              <Address value={row.to} />
            </td>
            <td>
              <Link to={'/tx/' + row.txHash} data-tooltip={row.amount + ' base units'}>
                {amount(row.amount, decimals ?? row.tokenDecimals)} <bdi>{symbol}</bdi>
              </Link>
            </td>
          </tr>
        ))}
      </ExplorerTable>
    </>
  )
}

function Balance({ id, symbol, decimals }: { id: string; symbol: string; decimals?: number }) {
  const [input, edit] = useState('')
  const [owner, setOwner] = useState('')
  const { data, error, retry } = useData<string>(owner && id + owner, async () => {
    const result = await call(id, '0x70a08231' + owner.slice(2).padStart(64, '0'))
    if (!word.test(result)) throw Error('This contract did not return a balance.')
    return result
  })
  return (
    <section className="panel token-balance">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (input.trim() === owner) retry()
          else setOwner(input.trim())
        }}
      >
        <input
          aria-label="Ethereum address"
          id="token-owner"
          className="mono"
          placeholder="Ethereum address"
          autoComplete="off"
          value={input}
          onChange={(e) => {
            edit(e.target.value)
            setOwner('')
          }}
        />
        <button className="btn" disabled={!validAddress.test(input.trim())}>
          Read balance
        </button>
      </form>
      {owner &&
        (data ? (
          <p>
            <Address value={owner} /> holds {amount(data, decimals)} <bdi>{symbol}</bdi>
          </p>
        ) : error ? (
          <State error={error} retry={retry} />
        ) : (
          <p aria-busy="true">
            <Ghost width={210} />
          </p>
        ))}
    </section>
  )
}

export default function Token() {
  const id = (useParams().id || '').toLowerCase()
  const valid = validAddress.test(id)
  const known = catalog.find((t) => t.address === id)
  const { data, error } = useData<Awaited<ReturnType<typeof metadata>>>(
    valid ? id : '',
    () => metadata(id),
    120_000,
  )
  const { data: quotes, error: quoteError } = useSnapshot('tokens', !!known)
  const quote = quotes?.rows.find((row) => row.address.toLowerCase() === id)
  const stats = useSnapshot('token-stats', !!known && quote?.mcap == null)
  const cap = quote?.mcap ?? stats.data?.[id]?.mcap
  const loadingCap = !!known && cap == null && !stats.data && !stats.error
  const loading = !data && !error
  const loadingQuote = !!known && !quotes && !quoteError
  const [params, setParams] = useSearchParams()
  const choice = params.get('tab')?.toLowerCase()
  const tab = tokenTabs.find((name) => name.toLowerCase() === choice) ?? 'Transfers'
  if (!valid) return <h1>Invalid token contract address</h1>
  const symbol = known?.symbol || data?.symbol || ''
  return (
    <>
      <div className="heading token-heading">
        <Link to="/tokens">Tokens</Link>
        <ChevronRight size={14} />
        <h1>
          Token <bdi>{symbol || short(id)}</bdi>
        </h1>
        <Copy value={id} />
      </div>
      <div className="split">
        <aside className="token-details">
          <section className="panel">
            <h2>Details</h2>
            <dl className="details" aria-busy={loading || loadingQuote || loadingCap}>
              <div>
                <dt>Token</dt>
                <dd className="token-symbol">
                  {known && <TokenLogo token={known} />}
                  {symbol ? <bdi>{symbol}</bdi> : loading ? <Ghost width={56} /> : '—'}
                </dd>
              </div>
              <div>
                <dt>Name</dt>
                <dd>
                  {data?.name || known ? (
                    <bdi>{data?.name || known?.name}</bdi>
                  ) : loading ? (
                    <Ghost width={110} />
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd>
                  <Address value={id} detail />
                  <Copy value={id} />
                </dd>
              </div>
              <div>
                <dt>Standard</dt>
                <dd>
                  {known || (data?.decimals != null && data.supply) ? (
                    'ERC-20'
                  ) : loading ? (
                    <Ghost width={52} />
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>Decimals</dt>
                <dd>{loading ? <Ghost width={32} /> : (data?.decimals ?? '—')}</dd>
              </div>
              <div>
                <dt>Total supply</dt>
                <dd>{loading ? <Ghost width={142} /> : amount(data?.supply ?? '', data?.decimals)}</dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>{loadingQuote ? <Ghost width={64} /> : quote?.price == null ? '—' : usd(quote.price)}</dd>
              </div>
              <div>
                <dt>24h change</dt>
                <dd>
                  {loadingQuote ? (
                    <Ghost width={44} />
                  ) : quote?.change == null ? (
                    '—'
                  ) : (
                    <span className={quote.change >= 0 ? 'positive' : 'negative'}>
                      {quote.change.toFixed(2)}%
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Global market cap</dt>
                <dd>{loadingQuote || loadingCap ? <Ghost width={116} /> : cap == null ? '—' : usd(cap)}</dd>
              </div>
            </dl>
            <SnapshotDate value={quotes?.updatedAt} />
          </section>
        </aside>
        <div className="token-index">
          <DetailTabs
            labels={tokenTabs}
            active={tab}
            onChange={(name) => setParams(name === 'Transfers' ? {} : { tab: name.toLowerCase() })}
          />
          {tab === 'Interact' ? (
            <Interact key={id} address={id} token />
          ) : tab === 'Balance' ? (
            <Balance key={id} id={id} symbol={symbol} decimals={data?.decimals} />
          ) : (
            <TransferList key={id} id={id} symbol={symbol} decimals={data?.decimals} />
          )}
        </div>
      </div>
    </>
  )
}
