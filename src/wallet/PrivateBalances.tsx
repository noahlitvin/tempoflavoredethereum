import { useEffect, useRef } from 'react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import type { Demo } from './AccountMark'
import { supportsPolicies } from './policy-compatibility'
import Draft from './Draft'
import TokenIcon from './TokenIcon'
import { tokens, units, usd } from './wallet-data'
import './subaccounts.css'

const usdc = tokens.find(token => token.symbol === 'USDC')!

export default function PrivateBalances({ demo, hidden }: { demo: Demo; hidden: boolean }) {
  const notes = demo.privateNotes
  const { hash } = useLocation()
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (hash === '#private-balances') panel.current?.scrollIntoView({ block: 'center' })
  }, [hash])
  return (
    <section ref={panel} id="private-balances" className="portfolio-panel wallet-account-group wallet-private-balances">
      <header>
        <h2>Private balances</h2>
        <Draft topic="notes" />
      </header>
      <details open={hash === '#private-balances'}>
        <summary>
          <TokenIcon icon={usdc.icon} />
          <span>{usdc.name}<small>{notes.length} notes · Ethereum</small></span>
          <span>{hidden ? '••••••' : usd(demo.privateTotal)}</span>
          <ChevronRight size={16} />
        </summary>
        <dl>
          {notes.map((value, index) => (
            <div key={index}>
              <dt>Note {index + 1}</dt>
              <dd>{hidden ? '••••••' : units(value) + ' USDC'}</dd>
            </div>
          ))}
          <div>
            <dt>Policy</dt>
            <dd>
              {!demo.protectNotes ? 'Independent' : supportsPolicies(demo.implementations.personal)
                ? <Link to="/terminal/security?policy=escalating#account-policy" onClick={() => demo.selectImplementationNetwork('Ethereum')}>Escalating <ArrowRight size={14} /></Link>
                : 'Escalating'}
            </dd>
          </div>
        </dl>
        <p>
          {demo.protectNotes
            ? 'The Escalating policy can authorize these notes without revealing its signers.'
            : 'Each note has its own spending key while private authorization is off.'}
          {' '}Deposits and withdrawals can still be visible onchain.
        </p>
      </details>
    </section>
  )
}
