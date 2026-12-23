import { catalog } from '../catalog'
import { rpc, units, useData } from '../shared'
import TokenIcon from './TokenIcon'
import './simulation-access.css'

// Aave v3 Ethereum Core: aToken and variable debt token, in underlying units.
// https://github.com/aave-dao/aave-address-book/blob/main/src/AaveV3Ethereum.sol
const reserves = [
  {
    symbol: 'USDC', decimals: 6, icon: '/brand/tokens/USDC.png',
    supplied: '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c',
    borrowed: '0x72E95b8931767C79bA4EeE721354d6E99a61D004',
  },
  {
    symbol: 'WETH', decimals: 18, icon: '/brand/eth.svg',
    supplied: '0x4d5F47FA6A74757f35C14fD3a6Ef8E3C9BC514E8',
    borrowed: '0xeA51d7853EEFb32b6ee06b1C12E6dcCA88Be0fFE',
  },
]

// ERC-20 spender addresses only. Permit2's own permissions are separate.
// https://docs.cow.fi/cow-protocol/reference/contracts/core
// https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments
const spenders = [
  { name: 'CoW Swap Vault Relayer', address: '0xC92E8bdf79f0507f65a392b0ab4667716BFE0110' },
  { name: 'Permit2', address: '0x000000000022D473030F116dDEE9F6B43aC78BA3' },
]

type Props = { address: string; view: 'assets' | 'security' }
const word = (address: string) => address.slice(2).padStart(64, '0')

async function read(to: string, data: string) {
  const value = await rpc('eth_call', [{ to, data }, 'latest'])
  if (typeof value !== 'string' || !/^0x[0-9a-f]{64}$/i.test(value)) throw Error('Invalid contract response')
  return BigInt(value)
}

async function load({ address, view }: Props) {
  return Promise.all(reserves.map(async token => {
    const underlying = catalog.find(t => t.symbol === token.symbol)!.address
    const calls = view === 'security'
      ? spenders.map(s => read(underlying, '0xdd62ed3e' + word(address) + word(s.address)))
      : [token.supplied, token.borrowed].map(to => read(to, '0x70a08231' + word(address)))
    const results = await Promise.allSettled(calls)
    const amounts = results.map(result => result.status === 'fulfilled' ? result.value : null)
    return { ...token, amounts }
  }))
}

function Amount({ amount, decimals, allowance }: { amount: bigint | null; decimals: number; allowance: boolean }) {
  if (amount === null) return <small>Unavailable</small>
  if (!amount) return <small>{allowance ? 'None' : '—'}</small>
  if (allowance && amount === (1n << 256n) - 1n) return <>Unlimited</>
  const value = units(String(amount), decimals)
  const exact = units(String(amount), decimals, decimals)
  return <span data-tooltip={exact !== value ? exact : undefined}>{value}</span>
}

export function SimulationAccess({ address, view }: Props) {
  const allowance = view === 'security'
  const { data, error, retry } = useData(address + view, () => load({ address, view }))
  const rows = data?.filter(row => allowance || row.amounts.some(value => value !== 0n))
  const unavailable = error || rows?.some(row => row.amounts.includes(null))
  const title = allowance ? 'Token allowances' : 'Aave v3 positions'

  return (
    <section className="portfolio-panel simulation-access" aria-label={title}>
      <header>
        <h2>{title}</h2>
        {unavailable && <button type="button" onClick={retry}>Retry</button>}
      </header>
      <small>{allowance
        ? 'Ethereum · Direct ERC-20 approvals only. This excludes permissions granted through Permit2.'
        : 'Ethereum Core · USDC and WETH supply and variable debt'}</small>
      {!rows ? (
        <p role="status">{error ? 'Data unavailable' : 'Checking Ethereum…'}</p>
      ) : !rows.length ? (
        <p>No USDC or WETH positions found.</p>
      ) : (
        <table>
          <thead><tr>
            <th>Token</th>
            {allowance
              ? spenders.map(s => <th key={s.address} data-tooltip={s.address}>{s.name}</th>)
              : <><th>Supplied</th><th>Borrowed</th></>}
          </tr></thead>
          <tbody>{rows.map(row => (
            <tr key={row.symbol}>
              <th scope="row"><span><TokenIcon icon={row.icon} size={22} />{row.symbol}</span></th>
              {row.amounts.map((amount, i) => (
                <td key={i}><Amount amount={amount} decimals={row.decimals} allowance={allowance} /></td>
              ))}
            </tr>
          ))}</tbody>
        </table>
      )}
    </section>
  )
}
