import { Check } from 'lucide-react'
import type { Account, Demo } from './AccountMark'
import { accountName, tokens } from './wallet-data'
import TokenIcon from './TokenIcon'
import { Selector } from './WalletChart'

const feeTokens = [
  { value: 'eth', asset: tokens[0], detail: 'Your account pays the network directly.' },
  { value: 'usdc', asset: tokens[1], detail: 'A paymaster pays in ETH. You reimburse it in USDC.' },
] as const

export default function AccountFees({ demo, account: { id, name, address } }: { demo: Demo; account: Account }) {
  const { automatic, token, allowSponsor } = demo.feePreferences(id)
  const primary = id === 'personal'
  const covered = !primary && demo.sponsorships.some(g => g.address === address && g.active && g.spent < g.limit)
  const fallback = token === 'usdc' ? 'ETH' : 'USDC'
  return (
    <section className={primary ? 'portfolio-panel wallet-account-fees' : 'wallet-account-fees'}>
      <header>
        {primary ? <h2>{demo.accountId === 'personal' ? 'How you pay' : 'How ' + name + ' pays'}</h2> : <h3>Payment method</h3>}
        <Selector name={name + ' Payment method'} options={['Automatic', 'Manual']}
          value={automatic ? 'Automatic' : 'Manual'}
          select={choice => demo.setFeePreferences(id, { automatic: choice === 'Automatic' })} />
      </header>
      {automatic && <div className="fee-sponsor-choice">
        <div>
          Allow app sponsorship
          <small>Let apps cover your fees before using your balance.</small>
        </div>
        <button className="wallet-switch" role="switch" aria-checked={allowSponsor}
          aria-label={name + ' Allow app sponsorship'}
          onClick={() => demo.setFeePreferences(id, { allowSponsor: !allowSponsor })} />
      </div>}
      {automatic && covered && <div className="fee-sponsor-choice">
        <div>Sponsored by {accountName}<small>Eligible fees on Ethereum Mainnet only.</small></div>
      </div>}
      <div>
        {automatic ? 'Preferred token' : 'Payment token'}
        <div className="fee-tokens" role="group" aria-label={name + ' Preferred token'}>
          {feeTokens.map(({ value, asset, detail }) => (
            <button key={value} aria-label={asset.symbol} aria-pressed={token === value}
              onClick={() => demo.setFeePreferences(id, { token: value })}>
              <TokenIcon icon={asset.icon} size={24} />
              <span>{asset.symbol}<small>{detail}</small></span>
              {token === value && <Check size={16} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
      <small aria-live="polite">
        {automatic ? 'If your ' + token.toUpperCase() + ' balance is too low, Terminal tries ' + fallback + ' on the same network.'
          : 'Use only ' + token.toUpperCase() + ' by default.'} You can switch when you review a transaction.
      </small>
    </section>
  )
}
