import { useState } from 'react'
import { ArrowDownUp, MessageCircle } from 'lucide-react'
import { tokens, units } from './wallet-data'
import './swap-preview.css'

const rate = 3200
type Symbol = 'ETH' | 'USDC'

function Coin({ symbol }: { symbol: Symbol }) {
  return (
    <span className="swap-preview-coin">
      <img width="20" height="20" src={tokens.find(token => token.symbol === symbol)?.icon} alt="" />
      {symbol}
    </span>
  )
}

export default function SwapPreview({ onAsk }: { onAsk: (question: string) => void }) {
  const [sell, setSell] = useState<Symbol>('USDC')
  const [draft, setDraft] = useState('500')
  const [review, setReview] = useState(false)
  const buy = sell === 'ETH' ? 'USDC' : 'ETH'
  const amount = Number(draft)
  const received = sell === 'ETH' ? amount * rate : amount / rate
  const valid = amount > 0 && received >= 1e-8

  function reverse() {
    setSell(buy)
    setDraft(valid ? units(received).replaceAll(',', '') : '')
  }

  return (
    <div className="swap-preview">
      <div className="swap-preview-field">
        <span>You sell</span>
        <div>
          {review
            ? <span>{units(amount)}</span>
            : <input aria-label={'Amount to sell in ' + sell} inputMode="decimal" autoComplete="off"
                placeholder="0" value={draft} onChange={event => {
                  const value = event.target.value.replace(',', '.')
                  if (/^\d{0,10}(\.\d{0,8})?$/.test(value)) setDraft(value)
                }} />}
          <Coin symbol={sell} />
        </div>
      </div>
      {!review && (
        <button type="button" className="swap-preview-reverse" onClick={reverse} aria-label="Switch tokens">
          <ArrowDownUp size={15} />
        </button>
      )}
      <div className="swap-preview-field">
        <span>You receive</span>
        <div>
          <output>{valid ? units(received) : '0'}</output>
          <Coin symbol={buy} />
        </div>
      </div>
      <div className="swap-preview-rate">
        <span>Simulated quote</span>
        <span>1 ETH = {units(rate)} USDC</span>
      </div>
      {review && (
        <p role="status">This preview excludes fees. No order will be placed.</p>
      )}
      <button type="button" className="swap-preview-review" disabled={!valid} onClick={() => setReview(!review)}>
        {review ? 'Edit swap' : 'Review swap'}
      </button>
      <button type="button" className="swap-preview-ask" onClick={() => onAsk(valid
        ? 'How would a CoW Swap auction handle my swap of ' + units(amount) + ' ' + sell + ' for ' + buy + '?'
        : 'How does a CoW Swap batch auction work?')}>
        <MessageCircle size={15} /> Ask in chat
      </button>
    </div>
  )
}
