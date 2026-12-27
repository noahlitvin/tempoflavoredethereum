import { tokens } from './wallet-data'

export const safeDefaults: Record<string, Record<string, string>> = {
  'Spending limits': { delegate: 'alice.eth', token: 'USDC', amount: '250', reset: 'Weekly' },
  'Recurring payments': { recipient: 'bob.eth', token: 'USDC', amount: '125', frequency: 'Monthly' },
}

const addressPattern = /0x(?!0{40}$)[a-fA-F0-9]{40}|(?:[a-zA-Z0-9](?:[a-zA-Z0-9\-]*[a-zA-Z0-9])?\.)+eth/

export default function SafeExtensionOptions({ item, values, change }: {
  item: string
  values: Record<string, string>
  change: (field: string, value: string) => void
}) {
  const limit = item === 'Spending limits'
  const address = limit ? 'delegate' : 'recipient'
  const cadence = limit ? 'reset' : 'frequency'
  const step = values.token === 'USDC' ? 0.000001 : 0.00000001

  return (
    <div className="extension-fields extension-payment">
      <label className="extension-wide">
        {limit ? 'Delegate' : 'Recipient'}
        <input required pattern={addressPattern.source}
          placeholder="Address or .eth name" autoComplete="off" autoCapitalize="none" spellCheck={false}
          maxLength={255} value={values[address]} onChange={e => change(address, e.target.value.trim())} />
      </label>
      <label>
        {limit ? 'Spending limit' : 'Amount per payment'}
        <input required type="number" inputMode="decimal" min={step} step={step}
          value={values.amount} onChange={e => change('amount', e.target.value)} />
      </label>
      <label>
        Token
        <select required value={values.token} onChange={e => change('token', e.target.value)}>
          {tokens.map(({ symbol }) => <option key={symbol}>{symbol}</option>)}
        </select>
      </label>
      <label className="extension-wide">
        {limit ? 'Reset allowance' : 'Payment frequency'}
        <select required value={values[cadence]} onChange={e => change(cadence, e.target.value)}>
          <option>Daily</option>
          <option>Weekly</option>
          <option>Monthly</option>
          {limit && <option>Never</option>}
        </select>
      </label>
      {!limit && <p className="extension-wide">A service or another account must trigger each payment.</p>}
    </div>
  )
}
