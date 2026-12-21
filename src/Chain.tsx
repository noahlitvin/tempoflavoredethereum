import { DetailTabs } from './DetailTabs'
import { ExplorerTable, Ghost, GhostRows, RefreshNotice } from './ExplorerTable'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Address, Copy, Hash, Short, State, Time, api, rpc, short, units, useData } from './shared'
import { useScrollEnd } from './useScrollEnd'
import { catalog } from './catalog'
import { methods } from './methods'
import './chain.css'

type Transaction = {
  hash: string
  from: string
  to: string | null
  value: string
  blockNumber: string
  blockHash: string
  transactionIndex: string
  gas: string
  gasPrice: string
  input: string
  nonce: string
  maxFeePerGas?: string
  maxPriorityFeePerGas?: string
}
type Header = {
  number: string
  timestamp: string
  parentHash: string
  hash: string
  miner: string
  gasLimit: string
  gasUsed: string
  baseFeePerGas?: string
}
type BlockData = Header & { transactions: Transaction[] }
type Feed = {
  blocks: (Header & { transactionCount: number })[]
  transactions: (Transaction & { timestamp: string })[]
}
type Log = { address: string; logIndex: string; topics: string[]; data: string }
type Receipt = {
  status?: string
  gasUsed: string
  effectiveGasPrice: string
  contractAddress?: string
  blobGasUsed?: string
  blobGasPrice?: string
  logs: Log[]
}

const fmt = (n: string | number) => Number(n).toLocaleString('en-US')
const hex = (n: number) => '0x' + n.toString(16)
const isHash = (s: string) => /^0x[\da-f]{64}$/i.test(s)

async function fetchBlock(id: string): Promise<BlockData> {
  const byHash = isHash(id)
  if (!byHash && (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)))) {
    throw Error('Enter a block number or a 32-byte block hash.')
  }
  const block = byHash
    ? await rpc('eth_getBlockByHash', [id, true])
    : await rpc('eth_getBlockByNumber', [hex(Number(id)), true])
  if (!block) throw Error('Block not found on Ethereum mainnet.')
  return block
}

function TokenLink({ address }: { address: string }) {
  const token = catalog.find((t) => t.address === address.toLowerCase())
  return (
    <Link data-tooltip={address} to={'/token/' + address}>
      {token?.symbol ?? (
        <span className="mono">
          <Short value={address} compact />
        </span>
      )}
    </Link>
  )
}

function Action({ tx, receipt }: { tx: Transaction; receipt?: Receipt | null }) {
  const selector = tx.input?.slice(0, 10)
  if (tx.to && selector === '0xa9059cbb' && tx.input.length === 138) {
    return (
      <span className="chain-action">
        <Address value={tx.from} compact /> requested a <TokenLink address={tx.to} /> transfer to
        <Address value={'0x' + tx.input.slice(34, 74)} compact />
      </span>
    )
  }
  return (
    <span className="chain-action">
      <Address value={tx.from} compact />
      {!tx.to ? (
        <>contract creation</>
      ) : (
        <>
          {tx.input === '0x' ? (
            <>
              {receipt?.status === '0x0' ? 'tried to send' : 'sent'}{' '}
              <span tabIndex={0} data-tooltip={units(tx.value, 18, 18) + ' ETH'}>
                {units(tx.value, 18, receipt ? 18 : 6)} ETH
              </span>{' '}
              to
            </>
          ) : (
            <>
              called <span className="mono">{methods[selector] || selector}</span> on
            </>
          )}
          <Address value={tx.to} compact />
        </>
      )}
    </span>
  )
}

function LiveControl({ live, toggle, pending }: { live: boolean; toggle: () => void; pending: boolean }) {
  if (pending)
    return (
      <div className="chain-controls">
        <Ghost width={44} />
        <Ghost />
      </div>
    )
  return (
    <div className="chain-controls">
      <span className={live ? 'live-label positive' : 'live-label muted'}>{live ? 'Live' : 'Paused'}</span>
      <button className="btn" onClick={toggle}>
        {live ? 'Pause' : 'Continue'}
      </button>
    </div>
  )
}

// Only newly mounted rows attach the stable ref. Restart the stagger after
// each commit, even when the previous page ended partway through a block.
function useFeedRowDelay() {
  const index = useRef(0)
  useLayoutEffect(() => {
    index.current = 0
  })
  return useCallback((row: HTMLTableRowElement | null) => {
    if (row) row.style.animationDelay = Math.min(index.current++, 10) * 12 + 'ms'
  }, [])
}

function BlockRows({ blocks }: Pick<Feed, 'blocks'>) {
  const delay = useFeedRowDelay()
  const maximum = Math.max(1, ...blocks.map((b) => b.transactionCount))
  return blocks.map((b) => {
    const url = '/block/' + Number(b.number)
    const height = fmt(b.number)
    return (
      <tr key={b.hash} ref={delay}>
        <td>
          <Link to={url}>
            <span>{height.slice(0, -3)}</span>
            {height.slice(-3)}
          </Link>
        </td>
        <td>
          <Link className="mono" data-tooltip={b.hash} to={'/block/' + b.hash}>
            <span>{b.hash.slice(0, 16)}</span>…<span>{b.hash.slice(-16)}</span>
          </Link>
        </td>
        <td>
          <div className="chain-count">
            <span>
              <i style={{ width: (b.transactionCount / maximum) * 100 + '%' }} />
            </span>
            {fmt(b.transactionCount)}
          </div>
        </td>
        <td>
          <Time value={b.timestamp} />
        </td>
      </tr>
    )
  })
}

function ActivityRows({ transactions }: Pick<Feed, 'transactions'>) {
  const delay = useFeedRowDelay()
  return transactions.map((t) => (
    <tr key={t.hash} ref={delay}>
      <td>
        <Hash value={t.hash} to={'/tx/' + t.hash} compact />
      </td>
      <td>
        <Action tx={t} />
      </td>
      <td>
        <Time value={t.timestamp} />
      </td>
    </tr>
  ))
}

// The next position includes the block hash to detect forks and the offset
// so the first transaction of the following page is never skipped.
function nextPage(feed: Feed) {
  const tx = feed.transactions.at(-1)
  const block = tx ? feed.blocks.find((b) => b.hash === tx.blockHash)! : feed.blocks.at(-1)!
  const offset = tx ? Number(tx.transactionIndex) + 1 : 0
  if (offset < block.transactionCount)
    return 'activity/' + Number(block.number) + '/' + offset + '/' + block.hash
  return Number(block.number) > 0 ? 'activity/' + (Number(block.number) - 1) + '/0/' + block.parentHash : ''
}

export function Activity() {
  const [live, setLive] = useState(true)
  const [rows, setRows] = useState<Feed['transactions']>([])
  const [next, setNext] = useState('')
  const [pending, load] = useState('')
  const end = useScrollEnd(!pending && next, () => load(next))
  const head = useData<Feed>(live ? 'recent' : '', () => api('recent'), 12_000)
  const older = useData<Feed>(pending, () => api(pending))
  const latest = useRef<Transaction | undefined>(undefined)

  useLayoutEffect(() => {
    if (!head.data || !live) return
    // A tall screen may already show two pages. Keep both when a poll repeats the same head.
    const first = head.data.transactions[0]
    if (first && latest.current?.hash === first.hash && latest.current.blockHash === first.blockHash) return
    latest.current = first
    setRows(head.data.transactions)
    setNext(nextPage(head.data))
    load('')
  }, [head.data, live])

  useEffect(() => {
    if (!older.data || !pending) return
    const page = older.data
    setRows((current) => current.concat(page.transactions))
    setNext(nextPage(page))
    load('')
  }, [older.data, pending])

  useEffect(() => {
    if (!live || !rows.length) return
    const onScroll = () => {
      if (window.scrollY > 12) setLive(false)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [live, rows.length])

  function toggle() {
    if (!live) {
      latest.current = undefined
      window.scrollTo(0, 0)
      load('')
      setNext('')
    }
    setLive(!live)
  }
  return (
    <>
      <div className="heading">
        <h1>Activity</h1>
        {(!head.error || !!rows.length) && <LiveControl live={live} toggle={toggle} pending={!rows.length} />}
      </div>
      {head.error && (rows.length ? <RefreshNotice retry={head.retry} /> : <State {...head} />)}
      {(rows.length > 0 || !head.error) && (
        <ExplorerTable
          name="Activity"
          className="chain-activity"
          columns={['Hash', 'Description', 'Time']}
          loading={(!rows.length || !!pending) && !older.error}
          ghostCount={20}
          after={older.error ? <State {...older} /> : <div ref={end} style={{ height: 1 }} />}
        >
          <ActivityRows transactions={rows} />
        </ExplorerTable>
      )}
    </>
  )
}

// Retain older rows only where their hashes join the current chain. This
// avoids refetching the second page every time a new head arrives.
function joinBlocks(newer: Feed['blocks'], older: Feed['blocks']) {
  const parent = newer.at(-1)?.parentHash
  const start = older.findIndex((b) => b.hash === parent)
  return start < 0 ? newer : [...newer, ...older.slice(start)]
}

export function Blocks() {
  const [live, setLive] = useState(true)
  const [rows, setRows] = useState<Feed['blocks']>([])
  const [height, setHeight] = useState<number>()
  const { data, error, retry } = useData<Feed>(live ? 'recent' : '', () => api('recent'), 12_000)
  const path = height == null ? '' : 'recent?height=' + height
  const older = useData<Feed>(path, async () => {
    const page: Feed = await api(path)
    if (page.blocks[0]?.hash !== rows.at(-1)?.parentHash) {
      throw Error('The block chain changed. Refresh the latest blocks.')
    }
    return page
  })
  const next = Number(rows.at(-1)?.number) - 1
  const end = useScrollEnd(height == null && next >= 0 ? next : null, () => setHeight(next), live ? 0 : 160)

  // The RPC returns ten blocks at a time. Keep their placeholders in place
  // until the visible pages can enter together, even on tall screens.
  const [revealed, setRevealed] = useState(false)
  const staging = !revealed && rows.length > 0
  useLayoutEffect(() => {
    if (!staging) return
    const filled = height == null && end.current && end.current.getBoundingClientRect().top > window.innerHeight
    if (filled || older.error || next < 0) setRevealed(true)
  }, [staging, older.error, next, height, end])
  useEffect(() => {
    if (!staging || height == null) return
    // If a history request stalls, show the blocks we already have.
    const timer = window.setTimeout(() => setRevealed(true), 1200)
    return () => window.clearTimeout(timer)
  }, [staging, height])
  const pending = height != null && !older.error
  const ghosts = !rows.length ? 20 : (staging ? rows.length : 0) + (pending ? 10 : 0)

  useEffect(() => {
    // Keep tall viewports filled when the head advances.
    if (data) setRows((current) => joinBlocks(data.blocks, current).slice(0, Math.max(20, current.length)))
  }, [data])
  useEffect(() => {
    if (!older.data) return
    const page = older.data.blocks
    setRows((current) => joinBlocks(current, page))
    setHeight(undefined)
  }, [older.data])
  useEffect(() => {
    if (!live || !rows.length) return
    const pause = () => {
      if (window.scrollY > 160) setLive(false)
    }
    window.addEventListener('scroll', pause, { passive: true })
    return () => window.removeEventListener('scroll', pause)
  }, [live, rows.length])
  function toggle() {
    if (!live) {
      window.scrollTo(0, 0)
      setHeight(undefined)
      setRows((current) => current.slice(0, 20))
    }
    setLive(!live)
  }

  return (
    <>
      <div className="heading">
        <h1>Blocks</h1>
        {(!error || !!rows.length) && <LiveControl live={live} toggle={toggle} pending={!revealed} />}
      </div>
      {error && (rows.length ? <RefreshNotice retry={retry} /> : <State error={error} retry={retry} />)}
      {(rows.length > 0 || !error) && (
        <ExplorerTable
          name="Blocks"
          className="chain-blocks"
          columns={['Block', 'Hash', 'Transactions', 'Time']}
          loading={ghosts > 0}
          ghostCount={ghosts}
          after={older.error ? <State {...older} /> : <div ref={end} style={{ height: 1 }} />}
        >
          {revealed && <BlockRows blocks={rows} />}
        </ExplorerTable>
      )}
    </>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function PendingDetails({ fields }: { fields: string[] }) {
  return (
    <section className="panel" aria-busy="true">
      <h2>Details</h2>
      <dl className="details">
        {fields.map((label, index) => (
          <Field key={label} label={label}>
            <Ghost width={[84, 64, 134, 134, 96][index % 5]} />
          </Field>
        ))}
      </dl>
    </section>
  )
}

function BlockTransactions({ rows }: { rows?: Transaction[] }) {
  const [limit, setLimit] = useState(25)
  const end = useScrollEnd(rows && limit < rows.length ? limit : null, () => setLimit(limit + 25))
  return (
    <section className="panel">
      <h2>Transactions</h2>
      <div className="table-wrap">
        {(!rows || rows.length > 0) && (
          <table aria-busy={!rows} className="block-transactions">
            <thead>
              <tr>
                <th>Index</th>
                <th>Description</th>
                <th>Hash</th>
              </tr>
            </thead>
            <tbody>
              {!rows && <GhostRows columns={3} count={16} />}
              {rows?.slice(0, limit).map((t) => (
                <tr key={t.hash}>
                  <td>
                    <Link to={'/tx/' + t.hash}>{fmt(t.transactionIndex)}</Link>
                  </td>
                  <td>
                    <Action tx={t} />
                  </td>
                  <td>
                    <Hash value={t.hash} to={'/tx/' + t.hash} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {rows?.length === 0 && <span className="muted">No transactions in this block.</span>}
      <div ref={end} style={{ height: 1 }} />
    </section>
  )
}

export function Block() {
  const { id = '' } = useParams()
  const { data: b, error, retry } = useData<BlockData>(id, () => fetchBlock(id))
  const { data: final, error: finalError } = useData(
    'finalized',
    () => rpc('eth_getBlockByNumber', ['finalized', false]),
    60_000,
  )
  const { data: head } = useData('height', () => rpc('eth_blockNumber'), 12_000)
  if (error) return <State error={error} retry={retry} />
  const n = b ? Number(b.number) : /^\d+$/.test(id) ? Number(id) : NaN
  const done = final && n <= Number(final.number)
  return (
    <>
      <div className="heading">
        <Link to="/blocks">Blocks</Link>
        <ChevronRight size={14} />
        <h1>
          Block <span className="chain-id">{Number.isFinite(n) ? fmt(n) : <Short value={id} compact />}</span>
        </h1>
        <Copy value={Number.isFinite(n) ? String(n) : id} />
        <div className="chain-controls">
          {n > 0 && (
            <Link className="icon" aria-label="Previous block" to={'/block/' + (n - 1)}>
              <ChevronLeft size={18} />
            </Link>
          )}
          {n < Number(head) && (
            <Link className="icon" aria-label="Next block" to={'/block/' + (n + 1)}>
              <ChevronRight size={18} />
            </Link>
          )}
        </div>
      </div>
      <div className="split">
        {!b ? (
          <PendingDetails
            fields={[
              'Block',
              'Status',
              'Hash',
              'Parent',
              'Time',
              'Fee recipient',
              'Transactions',
              'Gas used',
              'Gas limit',
              'Base fee',
            ]}
          />
        ) : (
          <section className="panel">
            <h2>Details</h2>
            <dl className="details">
              <Field label="Block">{fmt(n)}</Field>
              <Field label="Status">
                {final === undefined && !finalError ? (
                  <Ghost width={68} />
                ) : done ? (
                  <span className="positive">● Finalized</span>
                ) : (
                  'Included'
                )}
              </Field>
              <Field label="Hash">
                <span className="mono" tabIndex={0} data-tooltip={b.hash}>
                  <Short value={b.hash} detail />
                </span>{' '}
                <Copy value={b.hash} />
              </Field>
              {n > 0 && (
                <Field label="Parent">
                  <Hash value={b.parentHash} to={'/block/' + b.parentHash} detail />{' '}
                  <Copy value={b.parentHash} />
                </Field>
              )}
              <Field label="Time">
                <Time value={b.timestamp} />
              </Field>
              <Field label="Fee recipient">
                <Address value={b.miner} detail />
              </Field>
              <Field label="Transactions">{fmt(b.transactions.length)}</Field>
              <Field label="Gas used">
                {fmt(b.gasUsed)} ({((100 * Number(b.gasUsed)) / Number(b.gasLimit)).toFixed(1)}%)
              </Field>
              <Field label="Gas limit">{fmt(b.gasLimit)}</Field>
              {b.baseFeePerGas && <Field label="Base fee">{units(b.baseFeePerGas, 9)} gwei</Field>}
            </dl>
          </section>
        )}
        <BlockTransactions key={id} rows={b?.transactions} />
      </div>
    </>
  )
}

async function fetchTransaction(id: string) {
  if (!isHash(id)) throw Error('Enter a 32-byte transaction hash.')
  const [tx, receipt]: [Transaction, Receipt | null] = await Promise.all([
    rpc('eth_getTransactionByHash', [id]),
    rpc('eth_getTransactionReceipt', [id]),
  ])
  if (!tx) throw Error('Transaction not found on Ethereum mainnet.')
  return { tx, receipt }
}

// ERC-20 and ERC-721 share an event signature. An indexed fourth topic
// denotes the token ID, whereas the fungible amount lives in the data word.
const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const isTransfer = (log: Log) =>
  log.topics[0] === transferTopic &&
  (log.topics.length === 4 || (log.topics.length === 3 && isHash(log.data)))

function TransferAmount({ log, decimals }: { log: Log; decimals?: number }) {
  const nft = log.topics[3]
  if (nft) return <>Token #{BigInt(nft).toString()}</>
  return decimals == null ? (
    <>{BigInt(log.data).toLocaleString()} base units</>
  ) : (
    <span tabIndex={0} data-tooltip={BigInt(log.data) + ' base units'}>{units(log.data, decimals, 10)}</span>
  )
}

function Transfers({ logs }: { logs: Log[] }) {
  const transfers = logs.filter(isTransfer)
  // Bound metadata lookups even if a receipt contains hundreds of logs.
  const addresses = [...new Set(transfers.filter((log) => !log.topics[3]).map((log) => log.address))].slice(
    0,
    5,
  )
  const { data: decimals } = useData<Record<string, number>>(addresses.join(','), async () => {
    const values: Record<string, number> = {}
    await Promise.all(
      addresses.map(async (to) => {
        const raw = await rpc('eth_call', [{ to, data: '0x313ce567' }, 'latest']).catch(() => null)
        if (isHash(raw) && Number(raw) <= 255) values[to] = Number(raw)
      }),
    )
    return values
  })
  if (!transfers.length) return null
  return (
    <section className="panel">
      <h2>Token transfers</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>From</th>
              <th>To</th>
              <th>Token</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {transfers.map((log) => (
              <tr key={log.logIndex}>
                <td>
                  <Address value={'0x' + log.topics[1].slice(-40)} compact />
                </td>
                <td>
                  <Address value={'0x' + log.topics[2].slice(-40)} compact />
                </td>
                <td>
                  <TokenLink address={log.address} />
                </td>
                <td>
                  {!decimals && !log.topics[3] && addresses.includes(log.address) ? (
                    <Ghost width={78} />
                  ) : (
                    <TransferAmount log={log} decimals={decimals?.[log.address]} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Events({ logs }: { logs: Log[] }) {
  if (!logs.length) return <section className="panel">No events in this receipt.</section>
  return (
    <section className="panel">
      {logs.map((log) => (
        <details className="chain-event" key={log.logIndex}>
          <summary>
            Log {fmt(log.logIndex)} ·{' '}
            {isTransfer(log) ? 'Transfer' : short(log.topics[0]) || 'Anonymous event'}
          </summary>
          <Address value={log.address} />
          {log.topics.map((value, i) => (
            <div key={i}>
              <strong>Topic {i}</strong>
              <pre>{value}</pre>
            </div>
          ))}
          <strong>Data</strong>
          <pre>{log.data}</pre>
        </details>
      ))}
    </section>
  )
}

function TxStatus({ receipt }: { receipt: Receipt | null }) {
  if (!receipt) return <>Awaiting receipt</>
  if (receipt.status == null) return <>Included</>
  return Number(receipt.status) === 1 ? (
    <span className="positive">● Success</span>
  ) : (
    <span className="negative">● Failed</span>
  )
}

export function Tx() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { data, error, retry } = useData<Awaited<ReturnType<typeof fetchTransaction>>>(id, () =>
    fetchTransaction(id),
  )
  useEffect(() => {
    if (!data || data.receipt) return
    const timer = window.setTimeout(retry, 12_000)
    return () => window.clearTimeout(timer)
  }, [data, error])
  const blockHash = data?.tx.blockHash
  const { data: block, error: blockError } = useData<Header | null>(blockHash || '', () =>
    rpc('eth_getBlockByHash', [blockHash, false]),
  )
  if (!data && error) return <State error={error} retry={retry} />
  const { tx, receipt } = data ?? {}
  const logs = receipt?.logs ?? []
  const gasPrice = receipt?.effectiveGasPrice ?? tx?.gasPrice
  const fee =
    receipt && gasPrice != null
      ? BigInt(receipt.gasUsed) * BigInt(gasPrice) +
        BigInt(receipt.blobGasUsed || 0) * BigInt(receipt.blobGasPrice || 0)
      : null
  const tabs = ['Overview', 'Events', 'Gas', 'Receipt', 'Raw']
  const tab = tabs.find((name) => name.toLowerCase() === params.get('tab')) || 'Overview'
  return (
    <>
      <div className="heading">
        <Link to="/activity">Activity</Link>
        <ChevronRight size={14} />
        <h1>
          Transaction{' '}
          <span className="mono chain-id">
            <Short value={id} compact />
          </span>
        </h1>
        <Copy value={id} />
      </div>
      <div className="split">
        {!tx ? (
          <PendingDetails
            fields={[
              'Status',
              'Block',
              'Time',
              'From',
              'To',
              'Value',
              'Fee',
              'Gas used',
              'Gas price',
              'Nonce',
              'Position in block',
            ]}
          />
        ) : (
          <section className="panel">
            <h2>Details</h2>
            <dl className="details">
              <Field label="Status">
                <TxStatus receipt={receipt ?? null} />
              </Field>
              {tx.blockNumber && (
                <Field label="Block">
                  <Link to={'/block/' + Number(tx.blockNumber)}>{fmt(tx.blockNumber)}</Link>
                </Field>
              )}
              {blockHash && (
                <Field label="Time">
                  {block ? (
                    <Time value={block.timestamp} />
                  ) : blockError || block === null ? (
                    '—'
                  ) : (
                    <Ghost width={90} />
                  )}
                </Field>
              )}
              <Field label="From">
                <Address value={tx.from} detail />
              </Field>
              <Field label="To">{tx.to ? <Address value={tx.to} detail /> : 'Contract creation'}</Field>
              {receipt?.contractAddress && (
                <Field label="Created">
                  <Address value={receipt.contractAddress} detail />
                </Field>
              )}
              <Field label="Value">{units(tx.value, 18, 18)} ETH</Field>
              {fee != null && (
                <Field label="Fee">
                  <span tabIndex={0} data-tooltip={fee + ' wei'}>{units(fee.toString(), 18, 10)} ETH</span>
                </Field>
              )}
              {receipt && (
                <Field label="Gas used">
                  {fmt(receipt.gasUsed)} of {fmt(tx.gas)}
                </Field>
              )}
              {gasPrice && <Field label="Gas price">{units(gasPrice, 9, 9)} gwei</Field>}
              <Field label="Nonce">{fmt(tx.nonce)}</Field>
              {tx.transactionIndex && <Field label="Position in block">{fmt(tx.transactionIndex)}</Field>}
            </dl>
          </section>
        )}
        <div className="chain-tabs">
          <DetailTabs
            labels={tabs}
            active={tab}
            onChange={(name) => setParams({ tab: name.toLowerCase() })}
            renderLabel={(name) => (name === 'Events' && data ? name + ' (' + logs.length + ')' : name)}
          />
          {!tx && (
            <>
              <section className="panel" aria-busy="true">
                <h2>{tab === 'Overview' ? 'Activity' : tab}</h2>
                <p>
                  <Ghost width={280} />
                </p>
              </section>
              {tab === 'Overview' && (
                <section className="panel" aria-busy="true">
                  <h2>Input data</h2>
                  <p>
                    <Ghost width={120} />
                  </p>
                </section>
              )}
            </>
          )}
          {tx && tab === 'Overview' && (
            <>
              <section className="panel">
                <h2>Activity</h2>
                <Action tx={tx} receipt={receipt} />
                {receipt?.status === '0x0' && (
                  <p className="negative">Execution failed. The sender still paid the transaction fee.</p>
                )}
              </section>
              <Transfers logs={logs} />
              <section className="panel">
                <h2>
                  Input data <Copy value={tx.input} />
                </h2>
                {tx.input === '0x' ? <p className="muted">No input data</p> : <pre>{tx.input}</pre>}
              </section>
              <p className="muted">
                Standard RPC provides receipts and logs. Internal calls and complete balance changes require
                transaction traces.
              </p>
            </>
          )}
          {tx && tab === 'Events' && <Events logs={logs} />}
          {tx && tab === 'Gas' && (
            <section className="panel">
              <h2>Gas</h2>
              <dl className="details">
                <Field label="Gas limit">{fmt(tx.gas)}</Field>
                {receipt && (
                  <Field label="Gas used">
                    {fmt(receipt.gasUsed)} ({((Number(receipt.gasUsed) / Number(tx.gas)) * 100).toFixed(2)}%)
                  </Field>
                )}
                {gasPrice && <Field label="Gas price">{units(gasPrice, 9, 9)} gwei</Field>}
                {block?.baseFeePerGas && (
                  <Field label="Block base fee">{units(block.baseFeePerGas, 9, 9)} gwei</Field>
                )}
                {tx.maxFeePerGas && (
                  <Field label="Max fee per gas">{units(tx.maxFeePerGas, 9, 9)} gwei</Field>
                )}
                {tx.maxPriorityFeePerGas && (
                  <Field label="Max priority fee">{units(tx.maxPriorityFeePerGas, 9, 9)} gwei</Field>
                )}
                {receipt?.blobGasUsed && <Field label="Blob gas used">{fmt(receipt.blobGasUsed)}</Field>}
                {receipt?.blobGasPrice && (
                  <Field label="Blob gas price">{units(receipt.blobGasPrice, 9, 9)} gwei</Field>
                )}
              </dl>
            </section>
          )}
          {tx && (tab === 'Raw' || tab === 'Receipt') && (
            <section className="panel">
              <h2>
                {tab === 'Raw' ? 'Transaction' : 'Receipt'}{' '}
                <Copy value={JSON.stringify(tab === 'Raw' ? tx : receipt, null, 2)} />
              </h2>
              <pre>{JSON.stringify(tab === 'Raw' ? tx : receipt, null, 2)}</pre>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
