import Interact from './Interact'
import { DetailTabs } from './DetailTabs'
import { ExplorerTable, Ghost } from './ExplorerTable'
import { useIndexedRows } from './useIndexedRows'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Download } from 'lucide-react'
import { Address, Copy, Hash, Short, State, Time, rpc, short, units, useData } from './shared'
import { catalog } from './catalog'
import { networks, onChain, useChain } from './useChain'
import { methods } from './methods'
import { exportPage } from './csv'
import './address.css'

const tabs = {
  Activity: 'transactions',
  Transfers: 'activity-transfers',
  Holdings: 'holdings',
  Fees: 'transactions',
} as const
type Tab = keyof typeof tabs
type Row = {
  id: string
  timestamp: string
  from: string
  to: string
  status: boolean
  value: string
  gasUsed: string
  gasPrice: string
  methodId?: string
  tokenAddress: string
  tokenSymbol: string
  tokenDecimals?: number
  tokenQuantity: string
  updatedAtBlock: number
  txHash: string
  amount: string
  logIndex: number
}

function quantity(raw: string, decimals?: number) {
  if (decimals == null || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
    return raw + ' base units'
  }
  return units(raw, decimals)
}

function TokenLink({ row }: { row: Row }) {
  return (
    <Link className="indexed-token" data-tooltip={row.tokenAddress} to={'/token/' + row.tokenAddress}>
      <bdi>{row.tokenSymbol || short(row.tokenAddress)}</bdi>
    </Link>
  )
}

function Holdings({ items }: { items?: Row[] }) {
  return items?.map((row) => (
    <tr key={row.tokenAddress}>
      <td>
        <TokenLink row={row} />
      </td>
      <td>
        <Address value={row.tokenAddress} compact />
      </td>
      <td>{quantity(row.tokenQuantity, row.tokenDecimals)}</td>
      <td>
        <Link to={'/block/' + row.updatedAtBlock}>{row.updatedAtBlock}</Link>
      </td>
    </tr>
  ))
}

function History({ id, tab, items }: { id: string; tab: Tab; items?: Row[] }) {
  const fees = tab === 'Fees'
  const transfers = tab === 'Transfers'
  return items?.map((row) => {
    const hash = transfers ? row.txHash : row.id
    const outgoing = row.from?.toLowerCase() === id.toLowerCase()
    const peer = outgoing ? row.to : row.from
    const failed = row.status === false
    const call = !transfers && row.value === '0' && row.methodId && row.methodId !== '0x'
    return (
      <tr key={hash + ':' + row.logIndex}>
        <td>
          <Hash value={hash} to={'/tx/' + hash} compact />
        </td>
        {fees ? (
          <>
            <td>
              <Address value={row.from} compact />
            </td>
            <td>
              {row.gasUsed && row.gasPrice
                ? units(String(BigInt(row.gasUsed) * BigInt(row.gasPrice)), 18, 10) + ' ETH'
                : '—'}
            </td>
          </>
        ) : (
          <td>
            <div className="indexed-action">
              {failed && <span className="negative">Failed</span>}
              {call ? (
                <span className="mono" tabIndex={0} data-tooltip={row.methodId}>
                  {methods[row.methodId!] || row.methodId}
                </span>
              ) : (
                <>
                  {!failed && <span className="muted">{outgoing ? 'Sent' : 'Received'}</span>}
                  {transfers ? (
                    <>
                      {quantity(row.amount, row.tokenDecimals)} <TokenLink row={row} />
                    </>
                  ) : (
                    <>{units(row.value)} ETH</>
                  )}
                </>
              )}
              <span className="muted">{outgoing ? 'to' : 'from'}</span>
              <Address value={peer} compact />
            </div>
          </td>
        )}
        <td>
          <Time value={Date.parse(row.timestamp) / 1000} />
        </td>
      </tr>
    )
  })
}

function AddressTabs({ tab, contract }: { tab: Tab | 'Interact'; contract: boolean }) {
  const { id } = useParams()
  const [, setQuery] = useSearchParams()
  const names = Object.keys(tabs)
  if (contract) names.push('Interact')
  return (
    <>
      <DetailTabs
        labels={names}
        active={tab}
        onChange={(name) =>
          setQuery(name === 'Activity' ? {} : { tab: name === 'Interact' ? 'interact' : name })
        }
      />
      {contract && (
        <Link className="btn address-contract" to={'/token/' + id} aria-label="Check ERC-20 details">
          <span>Check&nbsp;</span>ERC-20<span>&nbsp;details</span>
        </Link>
      )}
    </>
  )
}

function AddressNote({ tab }: { tab: Tab }) {
  if (tab !== 'Fees') return null
  return <p className="muted address-note">Execution fees use gas used × gas price and exclude blob fees.</p>
}

function Index({ id, tab, contract }: { id: string; tab: Tab; contract: boolean }) {
  const { items, table } = useIndexedRows<Row>('address/' + id + '/' + tabs[tab], (row) =>
    tab === 'Holdings' ? row.tokenAddress : tab === 'Transfers' ? row.txHash + ':' + row.logIndex : row.id,
  )
  const holdings = tab === 'Holdings'
  const fees = tab === 'Fees'
  return (
    <div className="address-index">
      <div className="heading">
        <AddressTabs tab={tab} contract={contract} />
        <button
          className="btn export-index"
          disabled={!items?.length}
          data-tooltip="Export loaded rows"
          aria-label="Export CSV"
          onClick={() => items && exportPage(items, id + '-' + tab)}
        >
          <Download size={15} /> <span>Export CSV</span>
        </button>
      </div>
      <AddressNote tab={tab} />
      {items?.length === 0 ? (
        <div className="load-state">No {tab.toLowerCase()} indexed.</div>
      ) : (
        <ExplorerTable
          name={tab}
          className={holdings ? 'indexed-holdings' : fees ? 'indexed-fees' : 'indexed-history'}
          columns={
            holdings
              ? ['Token', 'Contract', 'Balance', 'Last change']
              : fees
                ? ['Hash', 'Payer', 'Execution fee', 'Time']
                : ['Hash', 'Description', 'Time']
          }
          {...table}
        >
          {holdings ? <Holdings items={items} /> : <History id={id} tab={tab} items={items} />}
        </ExplorerTable>
      )}
    </div>
  )
}

export default function AddressPage() {
  const { id = '' } = useParams()
  const [query] = useSearchParams()
  const choice = query.get('tab') || ''
  const tab = Object.hasOwn(tabs, choice) ? (choice as Tab) : 'Activity'
  const network = useChain()
  const devnet = network !== 'mainnet'
  const known = !devnet && catalog.some((token) => token.address === id.toLowerCase())
  const valid = /^0x[0-9a-fA-F]{40}$/.test(id)
  const { data, error, retry } = useData(
    valid ? id : '',
    async () => {
      const [balance, nonce, code] = await Promise.all(
        ['eth_getBalance', 'eth_getTransactionCount', 'eth_getCode'].map((method) =>
          rpc(method, [id, 'latest'], network),
        ),
      )
      const type = code === '0x' ? 'Account' : /^0xef010[01]/.test(code) ? 'Delegated account' : 'Contract'
      return { balance, nonce, type }
    },
    60000,
  )
  const contract = data?.type === 'Contract' || (!data && known)
  const interact = choice.toLowerCase() === 'interact'
  if (!valid) return <h1>Invalid Ethereum address</h1>
  return (
    <>
      <div className="heading">
        <h1>{data?.type ?? (known ? 'Contract' : 'Address')}</h1>
        <span tabIndex={0} data-tooltip={id} className="mono">
          <Short value={id} compact />
        </span>
        <Copy value={id} />
      </div>
      <div className="split">
        <aside>
          <section className="panel">
            <h2>Details</h2>
            <dl className="details" aria-busy={!data && !error}>
              <div>
                <dt>Address</dt>
                <dd>
                  <Address value={id} detail />
                  <Copy value={id} />
                </dd>
              </div>
              {!data && !error && (
                <>
                  <div>
                    <dt>Balance</dt>
                    <dd>
                      <Ghost width={96} />
                    </dd>
                  </div>
                  <div>
                    <dt>Nonce</dt>
                    <dd>
                      <Ghost width={44} />
                    </dd>
                  </div>
                </>
              )}
              {data && (
                <>
                  <div>
                    <dt>Balance</dt>
                    <dd tabIndex={0} data-tooltip={units(data.balance, 18, 18) + ' ETH'}>{units(data.balance)} ETH</dd>
                  </div>
                  <div>
                    <dt>Nonce</dt>
                    <dd>{Number(data.nonce).toLocaleString('en-US')}</dd>
                  </div>
                </>
              )}
            </dl>
            {error && <State error={error} retry={retry} />}
          </section>
          <AddressNote tab={tab} />
        </aside>
        {devnet ? (
          <section className="panel">
            <h2>{networks[network]}</h2>
            <p className="muted address-note">Address history is unavailable on this devnet.</p>
            <Link to={onChain('/activity', network)}>View network activity</Link>
          </section>
        ) : interact && contract ? (
          <div className="address-index">
            <div className="heading">
              <AddressTabs tab="Interact" contract />
            </div>
            <Interact key={id} address={id} token={known} />
          </div>
        ) : interact && !data && !error ? (
          <div className="address-index">
            <Ghost width={190} />
          </div>
        ) : (
          <Index key={id + tab} id={id} tab={tab} contract={contract} />
        )}
      </div>
    </>
  )
}
