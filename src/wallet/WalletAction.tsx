import { useEffect, useRef, useState } from 'react'
import { ArrowDownUp, ArrowLeft, ChevronDown, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { Copy } from '../shared'
import TokenIcon from './TokenIcon'
import { accountAddress, accountName, units, usd, type Asset, type Transfer } from './wallet-data'
import './wallet-action.css'

type Props = {
  action: Transfer['kind']
  assets: Asset[]
  initialSymbol?: string
  onClose: () => void
  onConfirm: (tx: Transfer) => void
}

function decimals(symbol: string) {
  return symbol === 'USDC' || symbol === 'USDT' ? 6 : 8
}

function editableAmount(amount: number) {
  return units(amount).replaceAll(',', '')
}

function recipientError(value: string) {
  if (!/^0x[\da-f]{40}$/i.test(value) && !/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+eth$/i.test(value))
    return 'Enter an Ethereum address or .eth name.'
  if (/^0x0{40}$/i.test(value) || [accountName, accountAddress].some(s => s.toLowerCase() === value.toLowerCase()))
    return 'Choose a different recipient.'
}

function TokenPicker({ asset, assets, label, onSelect }: {
  asset: Asset
  assets: Asset[]
  label: string
  onSelect?: (symbol: string) => void
}) {
  return (
    <span className="wa-picker">
      <TokenIcon icon={asset.icon} network={asset.network} size={23} />
      {asset.symbol}
      {onSelect && (
        <>
          <ChevronDown size={15} />
          <select aria-label={label} value={asset.symbol} onChange={e => onSelect(e.target.value)}>
            {assets.map(a => <option key={a.symbol} value={a.symbol}>{a.symbol} · {a.name}</option>)}
          </select>
        </>
      )}
    </span>
  )
}

export default function WalletAction({ action, assets, initialSymbol, onClose, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => openDialog(dialog.current), [])
  const [review, setReview] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [checkedRecipient, setCheckedRecipient] = useState(false)
  const [raw, setRaw] = useState('')
  const [symbol, setSymbol] = useState(initialSymbol)
  const asset = assets.find(a => a.symbol === symbol) ?? assets[0]
  const [target, setTarget] = useState(asset.symbol === 'USDC' ? 'ETH' : 'USDC')
  const swap = action === 'Swap'
  const receive = action === 'Receive'
  const to = assets.find(a => a.symbol === target) ?? assets.find(a => a.symbol !== asset.symbol)
  const dest = recipient.trim()
  const invalidRecipient = action === 'Send' && recipientError(dest)
  const amount = Number(raw)
  const value = amount * asset.price
  const precision = decimals(asset.symbol)
  const rate = to ? asset.price / to.price : 0
  const output = to ? Number((amount * rate).toFixed(decimals(to.symbol))) : 0

  function amountError() {
    if (!/^\d*\.?\d*$/.test(raw) || !Number.isFinite(value) || amount <= 0)
      return 'Enter a positive amount.'
    if ((raw.split('.')[1]?.length ?? 0) > precision)
      return `Use up to ${precision} decimal places.`
    if (!receive && amount > asset.amount) return `Insufficient ${asset.symbol} balance.`
    if (amount * 10 ** precision > Number.MAX_SAFE_INTEGER) return 'Enter a smaller amount.'
    if (swap && (!Number.isFinite(output) || output <= 0)) return 'Increase the amount to swap.'
  }

  const invalidAmount = amountError()
  const error = (checkedRecipient && dest && invalidRecipient) || (raw && invalidAmount)
  const ready = !invalidRecipient && !invalidAmount

  function changeStep(next: boolean) {
    setReview(next)
    dialog.current?.focus({ preventScroll: true })
    dialog.current?.scrollTo(0, 0)
  }

  function submit() {
    if (!ready) return
    if (!review) return changeStep(true)
    const transfer = { symbol: asset.symbol, amount, network: asset.network }
    if (action === 'Send') onConfirm({ ...transfer, kind: action, recipient: dest })
    if (action === 'Receive') onConfirm({ ...transfer, kind: action })
    if (action === 'Swap' && to) onConfirm({ ...transfer, kind: action, toSymbol: to.symbol, toAmount: output })
  }

  function reverse() {
    if (!to) return
    setTarget(asset.symbol)
    setSymbol(to.symbol)
    setRaw(!invalidAmount ? editableAmount(output) : '')
  }

  return (
    <dialog
      ref={dialog}
      className="wallet-action"
      aria-labelledby="wa-title"
      onClose={onClose}
      onClick={e => {
        if (e.target === e.currentTarget) e.currentTarget.close()
      }}
    >
      <form onSubmit={e => {
        e.preventDefault()
        submit()
      }}>
        <header>
          {review && (
            <button type="button" className="icon" aria-label="Back" onClick={() => changeStep(false)}>
              <ArrowLeft />
            </button>
          )}
          <h2 id="wa-title">{review ? 'Review' : action}</h2>
          <span>{asset.network && asset.network + ' · '}Demo account</span>
          <button type="button" className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </header>
        {action === 'Send' && (
          <div className="wa-field">
            <label htmlFor="wa-recipient">To</label>
            {review ? <strong>{dest}</strong> : (
              <input id="wa-recipient" placeholder="Address or ENS name" value={recipient}
                autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={255}
                onChange={e => setRecipient(e.target.value)} onBlur={() => setCheckedRecipient(true)} />
            )}
          </div>
        )}
        {receive && (
          <div className="wa-field">
            <div className="wa-row">{accountName}<Copy value={accountAddress} /></div>
            <code>{accountAddress}</code>
            <span>Do not send real funds to this address.</span>
          </div>
        )}
        <div className="wa-field">
          <div className="wa-row">
            <label htmlFor="wa-amount">{swap ? 'You pay' : receive ? 'You receive' : 'You send'}</label>
            {!receive && !review && (
              <button type="button" className="wa-max" onClick={() => setRaw(editableAmount(asset.amount))}>
                {units(asset.amount)} {asset.symbol} <b>Max</b>
              </button>
            )}
          </div>
          <div className="wa-row">
            {review ? <strong className="wa-amount">{units(amount)}</strong> : (
              <input id="wa-amount" className="wa-amount" inputMode="decimal" autoComplete="off"
                placeholder="0" maxLength={18} value={raw} onChange={e => setRaw(e.target.value.replace(',', '.'))} />
            )}
            <TokenPicker asset={asset} assets={assets} label="Token" onSelect={review ? undefined : next => {
              if (swap && next === to?.symbol) setTarget(asset.symbol)
              setSymbol(next)
            }} />
          </div>
          <span>{usd(raw && !invalidAmount ? value : 0)}</span>
        </div>
        {swap && to && (
          <>
            {!review && (
              <button type="button" className="icon wa-flip" aria-label="Reverse swap" onClick={reverse}>
                <ArrowDownUp />
              </button>
            )}
            <div className="wa-field">
              You receive
              <div className="wa-row">
                <strong className="wa-amount">{!invalidAmount ? units(output) : '0'}</strong>
                <TokenPicker asset={to} assets={assets} label="Receive token" onSelect={review ? undefined : next => {
                  if (next === asset.symbol) setSymbol(to.symbol)
                  setTarget(next)
                }} />
              </div>
              <span>1 {asset.symbol} = {units(rate)} {to.symbol}</span>
            </div>
          </>
        )}
        {error && <div className="wa-error" role="alert">{error}</div>}
        <button className="btn wa-submit" type="submit" disabled={!ready}>
          {review ? `Simulate ${action.toLowerCase()}` : 'Review'}
        </button>
      </form>
    </dialog>
  )
}
