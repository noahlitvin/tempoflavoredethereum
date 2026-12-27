import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, ChevronDown } from 'lucide-react'
import { ChainMark } from '../ChainDialog'
import type { Account, Demo } from './AccountMark'
import { accountName, tokens, units } from './wallet-data'
import { implementationName } from './implementations'
import { feeProvider } from './accounts'
import Draft from './Draft'
import TokenIcon from './TokenIcon'
import { Selector } from './WalletChart'

export default function AccountFees({ demo, account: { id, name, address, assets } }: { demo: Demo; account: Account }) {
  const primary = id === 'personal'
  const [params] = useSearchParams()
  const [chain, select] = useState<'Ethereum' | 'Base'>(primary && params.get('network') === 'Base' ? 'Base' : 'Ethereum')
  const network = chain === 'Base' ? chain : undefined
  const target = primary && network ? 'base' : id
  const implementation = demo.implementations[target]
  const { automatic, token, allowSponsor } = demo.feePreferences(target)
  const provider = feeProvider(implementation, network)
  const covered = !primary && demo.sponsorships.some(g => g.address === address && g.active && g.spent < g.limit)
  const frames = implementation.name === 'Default' && !network
  const fallback = token === 'usdc' ? 'ETH' : 'USDC'
  const preferred = token === 'usdc' && !provider && automatic ? 'eth' : token

  return (
    <section className={primary ? 'portfolio-panel wallet-account-fees' : 'wallet-account-fees'}>
      {primary && <header>
        <h2>{demo.accountId === 'personal' ? 'How you pay' : 'How ' + name + ' pays'}</h2>
        <label className="fee-chain">
          <ChainMark name={chain} />{chain}<ChevronDown size={14} />
          <select aria-label="Fee network" value={chain}
            onChange={event => select(event.target.value === 'Base' ? 'Base' : 'Ethereum')}>
            <option>Ethereum</option><option>Base</option>
          </select>
        </label>
      </header>}
      <div className="fee-preferences">
        <div className="fee-method">
          <div>{primary ? name : 'Payment method'}
            <small>{implementationName(implementation.name)} · {chain}</small>
          </div>
          <Selector name={name + ' Payment method'} options={['Automatic', 'Manual']}
            value={automatic ? 'Automatic' : 'Manual'}
            select={choice => demo.setFeePreferences(target, { automatic: choice === 'Automatic' })} />
        </div>
        <div>
          <div className="fee-tokens" role="group" aria-label={name + ' Preferred token'}>
            {(['eth', 'usdc'] as const).map(value => {
              const asset = tokens[value === 'eth' ? 0 : 1]
              const balance = assets.find(a => a.symbol === asset.symbol && a.network === network)?.amount ?? 0
              const unavailable = value === 'usdc' && !provider
              return (
                <button key={value} aria-label={asset.symbol} aria-pressed={preferred === value}
                  disabled={unavailable} onClick={() => demo.setFeePreferences(target, { token: value })}>
                  <TokenIcon icon={asset.icon} network={network} size={26} />
                  <span>{asset.symbol}<small>{value === 'eth' ? 'Pay in ETH' : provider ? 'Via ' + provider : 'No compatible paymaster'}</small></span>
                  <span className="fee-balance">{units(balance)}<small>Available</small></span>
                  {preferred === value && !unavailable && <Check size={16} />}
                </button>
              )
            })}
          </div>
          <small className="fee-rule" aria-live="polite">
            {provider && (automatic
              ? 'Try ' + token.toUpperCase() + ' first, then ' + fallback + ' on ' + chain + '.'
              : 'Only use ' + token.toUpperCase() + ' unless you choose another method at review.')}
            {!provider && (automatic || token === 'eth' ? 'Only ETH is supported for this implementation on ' + chain + '.' : 'USDC is unavailable. Choose ETH to pay fees.')}
            {provider && preferred === 'usdc' && <> A {frames ? 'sponsor' : 'paymaster'} pays in ETH and charges you in USDC. <Draft topic={frames ? 'fees' : 'paymaster'} /></>}
          </small>
        </div>
        {automatic && <div className="fee-sponsor-choice">
          <div>Allow app sponsorship
            <small>Use an app’s offer to cover the fee before spending your balance.</small>
          </div>
          <button className="wallet-switch" role="switch" aria-checked={allowSponsor}
            aria-label={name + ' Allow app sponsorship'}
            onClick={() => demo.setFeePreferences(target, { allowSponsor: !allowSponsor })} />
        </div>}
        {automatic && covered && <small>Eligible Ethereum fees are covered by {accountName}’s sponsor contract.</small>}
      </div>
    </section>
  )
}
