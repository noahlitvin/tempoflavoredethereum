import { useEffect, useRef, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { tokens, type Asset } from './wallet-data'
import './receive.css'

type Props = {
  accountAddress: string
  initialSymbol?: string
  initialNetwork?: Asset['network']
  onClose: () => void
  onSimulate: (symbol: string, network?: Asset['network']) => void
}

// Decorative dots only. The pattern is independent of any address or payment data.
const pattern = Array.from({ length: 33 * 33 }, (_, i) => {
  const x = i % 33
  const y = Math.floor(i / 33)
  if ((x < 8 && y > 24) || (y < 8 && (x < 8 || x > 24))) return ''
  if (Math.abs(x - 16) < 4 && Math.abs(y - 16) < 4) return ''
  return Math.sin(i * i + x) > 0 ? `M${x + 0.5} ${y + 0.5}h0` : ''
}).join('')

function NetworkMark({ network }: { network: string }) {
  return network === 'Base' ? <span className="receive-base" /> : <img src="/brand/eth.svg" alt="" />
}

function DemoCode({ network }: { network: string }) {
  return (
    <div className="receive-code" aria-hidden="true">
      <svg viewBox="0 0 33 33">
        <path d={pattern} stroke="black" strokeWidth=".78" strokeLinecap="round" />
        {['0 0', '26 0', '0 26'].map(point => (
          <g key={point} transform={`translate(${point})`}>
            <rect x=".5" y=".5" width="6" height="6" rx="1" fill="none" stroke="black" />
            <rect x="2" y="2" width="3" height="3" rx=".5" />
          </g>
        ))}
      </svg>
      <NetworkMark network={network} />
    </div>
  )
}

export default function Receive({ accountAddress, initialSymbol, initialNetwork, onClose, onSimulate }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [network, setNetwork] = useState(initialNetwork ?? 'Ethereum')
  const [symbol, setSymbol] = useState(initialSymbol)
  const [copied, setCopied] = useState(false)
  const [help, setHelp] = useState(false)
  const available = network === 'Base' ? tokens.filter(t => ['ETH', 'USDC'].includes(t.symbol)) : tokens
  const token = available.find(t => t.symbol === symbol) ?? available[0]

  useEffect(() => openDialog(dialog.current), [])
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(accountAddress)
      setCopied(true)
    } catch {
      window.prompt('Copy this demo address', accountAddress)
    }
  }

  return (
    <dialog ref={dialog} className="wallet-receive" aria-labelledby="receive-heading"
      aria-describedby="receive-warning" onClose={onClose}
      onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <div>
        <header>
          <h2 id="receive-heading">Receive</h2>
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X strokeWidth={1.5} />
          </button>
        </header>
        <DemoCode network={network} />
        <div className="receive-address">
          <code>{accountAddress}</code>
          <label>
            Network
            <span><NetworkMark network={network} />{network}<ChevronDown /></span>
            <select aria-label="Network" value={network} onChange={e => setNetwork(e.target.value)}>
              <option>Ethereum</option>
              <option>Base</option>
            </select>
          </label>
        </div>
        <label>
          Accepts
          <span><img src={token.icon} alt="" />{token.symbol}<ChevronDown /></span>
          <select aria-label="Accepts" value={token.symbol} onChange={e => setSymbol(e.target.value)}>
            {available.map(t => <option key={t.symbol}>{t.symbol}</option>)}
          </select>
        </label>
        <p id="receive-warning">Demo account. Do not send real funds to this address. The QR code is a placeholder.</p>
        <button className="receive-link" onClick={() => onSimulate(token.symbol, network === 'Base' ? network : undefined)}>Simulate deposit</button>
        <button className="receive-link" aria-expanded={help} onClick={() => setHelp(!help)}>Where are my funds?</button>
        {help && (
          <p>After you confirm a simulated deposit, check Activity for the transfer and Assets for your new balance. This demo cannot receive real funds.</p>
        )}
        <button className="receive-copy" onClick={copy} aria-live="polite">
          {copied ? 'Address copied' : 'Copy address'}
        </button>
      </div>
    </dialog>
  )
}
