import { DetailTabs } from './DetailTabs'
import { ExplorerTable, Ghost, GhostRows, RefreshNotice } from './ExplorerTable'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Address, Copy, Hash, Short, State, Time, api, rpc, short, units, useData } from './shared'
import { useScrollEnd } from './useScrollEnd'
import { catalog } from './catalog'
import { methods } from './methods'
import { networks, onChain, useChain, type Network } from './useChain'
import { frameResults, isFrameTransaction, type Frame, type FrameReceipt, type Log } from './frames'
import { FrameGas } from './FrameGas'
import { FrameSequence, Frames, FrameStatus, frameValue, TransactionAccounts, payerHelp } from './FrameList'
import { TransactionSummary } from './TransactionSummary'
import './chain.css'

type Transaction = {
  type?: string
  frames?: Frame[]
  maxFee?: string
  hash: string
  from: string
  to: string | null
  value: string
  blockNumber: string
  blockHash: string
  transactionIndex: string
  gas?: string
  gasPrice?: string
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
  transactions: (Transaction & { timestamp: string; payer?: string })[]
}
type Receipt = {
  payer?: string
  frameReceipts?: FrameReceipt[]
  status?: string
  gasUsed: string
  effectiveGasPrice?: string
  contractAddress?: string
  blobGasUsed?: string
  blobGasPrice?: string
  logs: Log[]
}

const fmt = (n: string | number) => Number(n).toLocaleString('en-US')
const hex = (n: number) => '0x' + n.toString(16)
const isHash = (s: string) => /^0x[\da-f]{64}$/i.test(s)

async function fetchBlock(id: string, network: Network): Promise<BlockData> {
  const byHash = isHash(id)
  if (!byHash && (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)))) {
    throw Error('Enter a block number or a 32-byte block hash.')
  }
  const block = byHash
    ? await rpc('eth_getBlockByHash', [id, true], network)
    : await rpc('eth_getBlockByNumber', [hex(Number(id)), true], network)
  if (!block) throw Error('Block not found on ' + networks[network] + '.')
  return block
}

function TokenLink({ address }: { address: string }) {
  const network = useChain()
  if (network !== 'mainnet') return <Address value={address} compact />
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
  const network = useChain()
  if (isFrameTransaction(tx)) {
    const calls = tx.frames?.filter(f => Number(f.mode) === 2) ?? []
    const first = calls[0]
    const target = first?.target ?? tx.from
    const same = calls.every(f => (f.target ?? tx.from) === target)
    const method = first && methods[first.data?.slice(0, 10)]
    return (
      <span className="chain-action frame-action">
        <Address value={tx.from} compact />
        {first && (
          <span className="frame-intent">
            {calls.length > 1 ? calls.length + ' calls' : Number(first.value) > 0
              ? <span data-tooltip={BigInt(first.value) + ' wei'}>{frameValue(first.value)}</span> : method || 'Call'}
            {same && <> <span className="muted">to</span> <Address value={target} compact /></>}
          </span>
        )}
        <Link className="frame-count" to={onChain('/tx/' + tx.hash, network)}>
          {tx.frames?.length ? tx.frames.length + (tx.frames.length === 1 ? ' frame' : ' frames') : 'Frame transaction'}
        </Link>
      </span>
    )
  }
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
  const network = useChain()
  const delay = useFeedRowDelay()
  const maximum = Math.max(1, ...blocks.map((b) => b.transactionCount))
  return blocks.map((b) => {
    const url = onChain('/block/' + Number(b.number), network)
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
          <Link className="mono" data-tooltip={b.hash} to={onChain('/block/' + b.hash, network)}>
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

function HegotaCells({ tx }: { tx: Feed['transactions'][number] }) {
  const framed = isFrameTransaction(tx)
  const payer = framed ? tx.payer : tx.from
  return (
    <>
      <td data-label="Sender"><Address value={tx.from} compact /></td>
      <td data-label="Paymaster">
        {payer ? <Address value={payer} compact /> : <span className="muted" data-tooltip="Fee payer unavailable">—</span>}
      </td>
      <td>
        {tx.frames?.length ? (
          <FrameSequence frames={tx.frames} hash={tx.hash} />
        ) : (
          <span className="muted" data-tooltip={framed ? 'Frame list unavailable' : undefined}>—</span>
        )}
      </td>
    </>
  )
}

function ActivityRows({ transactions }: Pick<Feed, 'transactions'>) {
  const network = useChain()
  const delay = useFeedRowDelay()
  return transactions.map((t) => (
    <tr key={t.hash} ref={delay}>
      <td>
        <Hash value={t.hash} to={onChain('/tx/' + t.hash, network)} compact />
      </td>
      {network === 'mainnet' ? <td><Action tx={t} /></td> : <HegotaCells tx={t} />}
      <td>
        <Time value={t.timestamp} />
      </td>
    </tr>
  ))
}

const hegotaColumns = [
  'Hash',
  'Sender',
  {
    label: 'Paymaster',
    content: <span tabIndex={0} data-tooltip={payerHelp}>Paymaster</span>,
  },
  'Frames',
  'Time',
]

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

function HegotaSwitch({ checked }: { checked: boolean }) {
  const [, setParams] = useSearchParams()
  return (
    <label className="hegota-switch" data-tooltip="Explore EIP-8141 frame transactions on the Hegotá devnet">
      Hegotá
      <input
        type="checkbox"
        role="switch"
        autoComplete="off"
        checked={checked}
        onChange={() => setParams(checked ? {} : { network: 'hegota' })}
      />
    </label>
  )
}

function FeedHeading({ title, children, resolving }: {
  title: string
  children?: ReactNode
  resolving?: boolean
}) {
  const network = useChain()
  const devnet = network !== 'mainnet'
  return (
    <div className="heading feed-heading">
      <h1>{title}</h1>
      {devnet && <span className="devnet-label muted">{networks[network].replace('Hegotá ', '')}</span>}
      <div className="feed-controls">
        <HegotaSwitch checked={devnet || !!resolving} />
        {children}
      </div>
    </div>
  )
}

export function ChainFeed({ title }: { title: 'Activity' | 'Blocks' }) {
  const [params] = useSearchParams()
  const resolve = params.get('network') === 'hegota'
  const current = useData<Network>(resolve ? 'hegota' : '', () => api('hegota'))
  if (!resolve) return title === 'Activity' ? <ActivityFeed /> : <BlocksFeed />
  if (current.data) return <Navigate replace to={onChain('/' + title.toLowerCase(), current.data)} />
  return (
    <>
      <FeedHeading title={title} resolving />
      <State {...current} />
    </>
  )
}

function ActivityFeed() {
  const network = useChain()
  const devnet = network !== 'mainnet'
  const columns = devnet ? hegotaColumns : ['Hash', 'Description', 'Time']
  const path = onChain(devnet ? 'recent?activity=1' : 'recent', network)
  const [live, setLive] = useState(true)
  const [rows, setRows] = useState<Feed['transactions']>([])
  const [next, setNext] = useState('')
  const [pending, load] = useState('')
  const end = useScrollEnd(!pending && next, () => load(next))
  const head = useData<Feed>(live ? path : '', () => api(path), 12_000)
  const older = useData<Feed>(pending, () => api(onChain(pending, network)))
  const [loaded, setLoaded] = useState(false)
  const latest = useRef<Transaction | undefined>(undefined)

  useLayoutEffect(() => {
    if (!head.data || !live) return
    // A tall screen may already show two pages. Keep both when a poll repeats the same head.
    const first = head.data.transactions[0]
    if (first && latest.current?.hash === first.hash && latest.current.blockHash === first.blockHash) return
    setLoaded(true)
    const partial = head.data.transactions.some(tx => isFrameTransaction(tx) && (!tx.frames?.length || !tx.payer))
    latest.current = partial ? undefined : first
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
      <FeedHeading title="Activity">
        {(!head.error || !!rows.length) && <LiveControl live={live} toggle={toggle} pending={!loaded} />}
      </FeedHeading>
      {head.error && (rows.length ? <RefreshNotice retry={head.retry} /> : <State {...head} />)}
      {(rows.length > 0 || !head.error) && (
        <ExplorerTable
          name="Activity"
          className={devnet ? 'chain-activity hegota-activity' : 'chain-activity'}
          columns={columns}
          loading={(!loaded || !!pending) && !older.error}
          ghostCount={20}
          after={older.error ? <State {...older} /> : <div ref={end} style={{ height: 1 }} />}
        >
          <ActivityRows transactions={rows} />
          {loaded && !rows.length && !pending && !next && (
            <tr><td colSpan={columns.length}>No transactions yet.</td></tr>
          )}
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

function BlocksFeed() {
  const network = useChain()
  const [live, setLive] = useState(true)
  const [rows, setRows] = useState<Feed['blocks']>([])
  const [height, setHeight] = useState<number>()
  const { data, error, retry } = useData<Feed>(live ? 'recent' : '', () => api(onChain('recent', network)), 12_000)
  const path = height == null ? '' : 'recent?height=' + height
  const older = useData<Feed>(path, async () => {
    const page: Feed = await api(onChain(path, network))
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
      <FeedHeading title="Blocks">
        {(!error || !!rows.length) && <LiveControl live={live} toggle={toggle} pending={!revealed} />}
      </FeedHeading>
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

function GasUsage({ used, limit }: { used: string; limit?: string }) {
  if (!limit || !Number(limit)) return <>{fmt(used)}</>
  const ratio = Number(used) / Number(limit)
  return (
    <span className="gas-usage">
      {fmt(used)} <small className="muted">of {fmt(limit)} ({(100 * ratio).toFixed(1)}%)</small>
      <span aria-hidden="true"><i style={{ width: Math.min(100, 100 * ratio) + '%' }} /></span>
    </span>
  )
}

function BlockTransactions({ rows }: { rows?: Transaction[] }) {
  const network = useChain()
  const [limit, setLimit] = useState(25)
  const [onlyFrames, setOnlyFrames] = useState(false)
  const frames = network === 'mainnet' ? [] : rows?.filter(isFrameTransaction) ?? []
  const visible = onlyFrames ? frames : rows
  const end = useScrollEnd(visible && limit < visible.length ? limit : null, () => setLimit(limit + 25))
  return (
    <section className="panel">
      <div className="block-tx-heading">
        <h2>Transactions {rows && <span className="detail-count">{fmt(rows.length)}</span>}</h2>
        {frames.length > 0 && frames.length !== rows?.length && (
          <button className="frame-filter" onClick={() => setOnlyFrames(!onlyFrames)} aria-pressed={onlyFrames}>
            Frames only <span className="detail-count">{fmt(frames.length)}</span>
          </button>
        )}
      </div>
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
              {visible?.slice(0, limit).map((t) => (
                <tr key={t.hash}>
                  <td>
                    <Link to={onChain('/tx/' + t.hash, network)}>{fmt(t.transactionIndex)}</Link>
                  </td>
                  <td>
                    <Action tx={t} />
                  </td>
                  <td>
                    <Hash value={t.hash} to={onChain('/tx/' + t.hash, network)} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {rows?.length === 0 && <span className="muted">No transactions in this block.</span>}
      {!!visible?.length && (
        <p className="block-tx-progress muted">
          {fmt(Math.min(limit, visible.length))} of {fmt(visible.length)} {onlyFrames ? 'frame transactions' : 'transactions'}
        </p>
      )}
      <div ref={end} style={{ height: 1 }} />
    </section>
  )
}

export function Block() {
  const network = useChain()
  const { id = '' } = useParams()
  const { data: b, error, retry } = useData<BlockData>(id, () => fetchBlock(id, network))
  const { data: final, error: finalError } = useData(
    'finalized',
    () => rpc('eth_getBlockByNumber', ['finalized', false], network),
    60_000,
  )
  const { data: head } = useData('height', () => rpc('eth_blockNumber', [], network), 12_000)
  if (error) return <State error={error} retry={retry} />
  const n = b ? Number(b.number) : /^\d+$/.test(id) ? Number(id) : NaN
  const done = final && n <= Number(final.number)
  return (
    <>
      <div className="heading">
        <Link to={onChain('/blocks', network)}>Blocks</Link>
        <ChevronRight size={14} />
        <h1>
          Block <span className="chain-id">{Number.isFinite(n) ? fmt(n) : <Short value={id} compact />}</span>
        </h1>
        <Copy value={Number.isFinite(n) ? String(n) : id} />
        <div className="chain-controls">
          {n > 0 && (
            <Link className="icon" aria-label="Previous block" to={onChain('/block/' + (n - 1), network)}>
              <ChevronLeft size={18} />
            </Link>
          )}
          {n < Number(head) && (
            <Link className="icon" aria-label="Next block" to={onChain('/block/' + (n + 1), network)}>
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
              'Base fee',
            ]}
          />
        ) : (
          <section className="panel">
            <h2>Details</h2>
            <dl className="details">
              {network !== 'mainnet' && <Field label="Network">{networks[network]}</Field>}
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
                  <Hash value={b.parentHash} to={onChain('/block/' + b.parentHash, network)} detail />{' '}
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
                <GasUsage used={b.gasUsed} limit={b.gasLimit} />
              </Field>
              {b.baseFeePerGas && <Field label="Base fee">{units(b.baseFeePerGas, 9)} gwei</Field>}
            </dl>
          </section>
        )}
        <BlockTransactions key={id} rows={b?.transactions} />
      </div>
    </>
  )
}

async function fetchTransaction(id: string, network: Network) {
  if (!isHash(id)) throw Error('Enter a 32-byte transaction hash.')
  const [tx, receipt]: [Transaction, Receipt | null] = await Promise.all([
    rpc('eth_getTransactionByHash', [id], network),
    rpc('eth_getTransactionReceipt', [id], network),
  ])
  if (!tx) throw Error('Transaction not found on ' + networks[network] + '.')
  // Some clients omit frames on the hash lookup. The feed's full block is
  // usually still cached. Match hashes so a reorg cannot supply other data.
  let frames = tx.frames
  if (!frames?.length && tx.blockNumber && (isFrameTransaction(tx) || receipt?.frameReceipts?.length)) {
    const block: BlockData | null = await rpc('eth_getBlockByNumber', [tx.blockNumber, true], network).catch(() => null)
    if (block && block.hash === tx.blockHash)
      frames = block.transactions.find(item => item.hash === tx.hash)?.frames
  }
  return { tx, receipt, frames }
}

// ERC-20 and ERC-721 share an event signature. An indexed fourth topic
// denotes the token ID, whereas the fungible amount lives in the data word.
const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const isTransfer = (log: Log) =>
  log.topics[0] === transferTopic &&
  (log.topics.length === 4 || (log.topics.length === 3 && isHash(log.data)))

// EIP-7708 uses the Transfer signature for native ETH on Hegota.
const isNativeTransfer = (log: Log) =>
  log.address.toLowerCase() === '0xfffffffffffffffffffffffffffffffffffffffe' &&
  log.topics.length === 3 && isTransfer(log)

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
  const network = useChain()
  const transfers = logs.filter(log => isTransfer(log) && (network === 'mainnet' || !isNativeTransfer(log)))
  // Bound metadata lookups even if a receipt contains hundreds of logs.
  const addresses = [...new Set(transfers.filter((log) => !log.topics[3]).map((log) => log.address))].slice(
    0,
    5,
  )
  const { data: decimals } = useData<Record<string, number>>(addresses.join(','), async () => {
    const values: Record<string, number> = {}
    await Promise.all(
      addresses.map(async (to) => {
        const raw = await rpc('eth_call', [{ to, data: '0x313ce567' }, 'latest'], network).catch(() => null)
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

function renderLog(log: Log) {
  return (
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
  )
}

function Events({ logs }: { logs: Log[] }) {
  if (!logs.length) return <section className="panel">No events in this receipt.</section>
  return (
    <section className="panel">
      {logs.map(renderLog)}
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
  const network = useChain()
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { data, error, retry } = useData<Awaited<ReturnType<typeof fetchTransaction>>>(id, () =>
    fetchTransaction(id, network),
  )
  const { tx, receipt, frames } = data ?? {}
  const framed = tx && (isFrameTransaction(tx) || !!receipt?.frameReceipts?.length)
  const results = framed ? frameResults(frames ?? [], receipt?.frameReceipts) : []
  const showAccounts = network !== 'mainnet' || framed
  const incomplete = framed && receipt && (!receipt.payer || !results.length || results.some(r => r.status === 'Unknown'))
  const attempts = useRef(0)
  useEffect(() => {
    if (!data || (receipt && !incomplete)) return
    // A gateway can serve the same sparse client for several seconds.
    // Keep what we have visible and try again after its routing changes.
    if (incomplete && attempts.current >= 2) return
    const timer = window.setTimeout(() => {
      if (incomplete) attempts.current++
      retry()
    }, incomplete ? 6000 : 12_000)
    return () => window.clearTimeout(timer)
  }, [data, error, incomplete])
  const blockHash = data?.tx.blockHash
  const { data: block, error: blockError } = useData<Header | null>(blockHash || '', () =>
    rpc('eth_getBlockByHash', [blockHash, false], network),
  )
  if (!data && error) return <State error={error} retry={retry} />
  const logs = receipt?.logs?.length ? receipt.logs : results.flatMap(({ receipt }) => receipt?.logs ?? [])
  const gasPrice = receipt?.effectiveGasPrice ?? tx?.gasPrice
  const fee =
    receipt?.gasUsed != null && gasPrice != null
      ? BigInt(receipt.gasUsed) * BigInt(gasPrice) +
        BigInt(receipt.blobGasUsed || 0) * BigInt(receipt.blobGasPrice || 0)
      : null
  const tabs = ['Overview', 'Events', 'Gas', 'Receipt', 'Raw']
  const tab = tabs.find((name) => name.toLowerCase() === params.get('tab')) || 'Overview'
  return (
    <>
      <div className="heading">
        <Link to={onChain('/activity', network)}>Activity</Link>
        <ChevronRight size={14} />
        <h1>
          Transaction{' '}
          <span className="mono chain-id">
            <Short value={id} compact />
          </span>
        </h1>
        <Copy value={id} />
      </div>
      <div className={framed ? 'split frame-transaction' : 'split'}>
        {!tx ? (
          <PendingDetails
            fields={[
              'Status',
              'Block',
              'Time',
              ...(showAccounts ? ['Network', 'Type'] : ['From', 'To', 'Value']),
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
              {network !== 'mainnet' && <Field label="Network">{networks[network]}</Field>}
              <Field label="Status">
                {framed && receipt ? <FrameStatus results={results} /> : <TxStatus receipt={receipt ?? null} />}
              </Field>
              {tx.blockNumber && (
                <Field label="Block">
                  <Link to={onChain('/block/' + Number(tx.blockNumber), network)}>{fmt(tx.blockNumber)}</Link>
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
              {!showAccounts && (
                <>
                  <Field label="From"><Address value={tx.from} detail /></Field>
                  <Field label="To">{tx.to ? <Address value={tx.to} detail /> : 'Contract creation'}</Field>
                </>
              )}
              {receipt?.contractAddress && (
                <Field label="Created">
                  <Address value={receipt.contractAddress} detail />
                </Field>
              )}
              {framed ? (
                <Field label="Type">Frame transaction (0x06)</Field>
              ) : (
                <Field label="Value">{units(tx.value, 18, 18)} ETH</Field>
              )}
              {fee != null && (
                <Field label="Fee">
                  <span tabIndex={0} data-tooltip={fee + ' wei'}>{units(fee.toString(), 18, 10)} ETH</span>
                </Field>
              )}
              {receipt && (
                <Field label="Gas used">
                  <GasUsage used={receipt.gasUsed} limit={tx.gas} />
                </Field>
              )}
              {gasPrice && <Field label="Gas price">{units(gasPrice, 9, 9)} gwei</Field>}
              <Field label="Nonce">{fmt(tx.nonce)}</Field>
              {tx.transactionIndex && <Field label="Position in block">{fmt(tx.transactionIndex)}</Field>}
            </dl>
          </section>
        )}
        <div className="chain-tabs">
          <div className="tx-toolbar">
            <DetailTabs
              labels={tabs}
              active={tab}
              onChange={(name) => {
                params.set('tab', name.toLowerCase())
                setParams(params)
              }}
              renderLabel={(name) => name === 'Events' && data ? (
                <>{name} <span className="detail-count">{logs.length}</span></>
              ) : name}
            />
            {tx && framed && (
              <TransactionSummary key={tx.hash} results={results} transfers={logs.filter(isNativeTransfer)}
                sender={tx.from} payer={receipt?.payer} fee={fee} pending={!receipt} />
            )}
          </div>
          {tx && showAccounts && tab === 'Overview' && (
            <TransactionAccounts sender={tx.from} payer={framed ? receipt?.payer : tx.from} />
          )}
          {!tx && (
            <>
              <section className="panel" aria-busy="true">
                <h2>{tab === 'Overview' ? (showAccounts ? 'Sender' : 'Activity') : tab}</h2>
                <p>
                  <Ghost width={280} />
                </p>
              </section>
              {tab === 'Overview' && (
                <section className="panel" aria-busy="true">
                  <h2>{showAccounts ? 'Frames' : 'Input data'}</h2>
                  <p>
                    <Ghost width={120} />
                  </p>
                </section>
              )}
            </>
          )}
          {tx && framed && tab === 'Overview' && (
            <>
              <Frames results={results} sender={tx.from} pending={!receipt} renderLog={renderLog} />
              {incomplete && (
                <State error="The devnet returned incomplete frame data." retry={retry} />
              )}
              <Transfers logs={logs} />
            </>
          )}
          {tx && !framed && tab === 'Overview' && (
            <>
              {!showAccounts && (
                <section className="panel">
                  <h2>Activity</h2>
                  <Action tx={tx} receipt={receipt} />
                  {receipt?.status === '0x0' && (
                    <p className="negative">Execution failed. The sender still paid the transaction fee.</p>
                  )}
                </section>
              )}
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
          {tx && framed && tab === 'Gas' && <FrameGas results={results} />}
          {tx && tab === 'Gas' && (
            <section className="panel">
              <h2>Gas</h2>
              <dl className="details">
                {tx.gas && <Field label="Gas limit">{fmt(tx.gas)}</Field>}
                {tx.maxFee && <Field label="Max fee">{units(tx.maxFee, 18, 18)} ETH</Field>}
                {receipt && (
                  <Field label="Gas used">
                    {fmt(receipt.gasUsed)}{tx.gas && ' (' + ((Number(receipt.gasUsed) / Number(tx.gas)) * 100).toFixed(2) + '%)'}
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
