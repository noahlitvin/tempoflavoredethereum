import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Check, CircleDashed, Eye, Fingerprint, KeyRound, Laptop, RotateCcw, Smartphone, Usb, X } from 'lucide-react'
import { Selector } from './WalletChart'
import './upgrade-comparison.css'

const versions = ['Today', 'Hegotá', 'Research'] as const
const tasks = ['Replace passkey', 'Send USDC'] as const
const amounts = ['25 USDC', '750 USDC'] as const
type Version = typeof versions[number]

const proposals = {
  'EIP-7702': 'https://eips.ethereum.org/EIPS/eip-7702',
  'Hegotá roadmap': 'https://ethereum.org/roadmap/hegota/',
  'EIP-7851': 'https://eips.ethereum.org/EIPS/eip-7851',
  'EIP-8141': 'https://eips.ethereum.org/EIPS/eip-8141',
  'EIP-8272': 'https://eips.ethereum.org/EIPS/eip-8272',
  'EIP-8288': 'https://eips.ethereum.org/EIPS/eip-8288',
  'Private approvals': 'https://ethresear.ch/t/private-account-abstraction/26517',
  'Keystore draft': 'https://github.com/ethereum/ERCs/pull/2413',
}
const references: Record<Version, (keyof typeof proposals)[]> = {
  Today: ['EIP-7702'],
  Hegotá: ['Hegotá roadmap', 'EIP-8141', 'EIP-7851'],
  Research: ['Private approvals', 'Keystore draft', 'EIP-8141', 'EIP-8272', 'EIP-8288'],
}

function Explanation({ version, send }: { version: Version; send: boolean }) {
  const copy = {
    Today: send
      ? 'The wallet checks the spending limit. The original account key can still bypass it by sending directly.'
      : 'The same address uses smart wallet code on two networks. Each has its own list of signers. The original wallet key can still spend on both.',
    Hegotá: send
      ? 'A frame transaction lets the account check signatures, approve fees and send USDC. Here the owner has permanently disabled the original key on Ethereum.'
      : 'Here the owner permanently retired the original key on Ethereum before losing the device. This optional upgrade leaves Base unchanged.',
    Research: send
      ? 'A proof could show that the wallet collected enough approvals without revealing who signed or how many signatures were required. The payment stays public.'
      : 'Assume both networks support private approvals and the owner already retired the original key on each. One update could reach both as they sync. Older proofs may still work briefly.',
  }
  return (
    <aside className="upgrade-info" aria-label="How it works">
      <h2>{version === 'Today' ? 'Available today' : version === 'Hegotá' ? 'Planned for Hegotá' : 'Research proposal'}</h2>
      <p>{copy[version]}</p>
      <div>{references[version].map(label => (
        <a key={label} href={proposals[label]} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight size={13} /></a>
      ))}</div>
    </aside>
  )
}

function Progress({ done, label, detail }: { done: boolean; label: string; detail: string }) {
  return (
    <div className="upgrade-step">
      {done ? <Check size={17} className="upgrade-done" /> : <CircleDashed size={17} />}
      {label}<span>{done ? 'Approved' : detail}</span>
    </div>
  )
}

// All progress is local to one example. No keys, connections or demo balances are changed.
function Example({ version, send, amount }: { version: Version; send: boolean; amount: string }) {
  const [step, advance] = useState(0)
  const [tested, test] = useState(false)
  const shared = version === 'Research'
  const two = amount === '750 USDC'
  const actions = send
    ? (two ? ['Approve with iPhone', 'Approve with Ledger'] : ['Approve with iPhone'])
    : (shared ? ['Update shared rules'] : ['Approve on Ethereum', 'Approve on Base'])
  const finished = step === actions.length
  const changes = shared ? 'One shared update' : 'Two network updates'
  const record = send ? [
    ['Transaction', version === 'Today' ? 'Relayed wallet call' : 'Frame transaction'],
    ['Transfer', amount + ' to alice.eth'],
    ['Approval', shared ? 'Private proof' : two ? 'Two signatures' : 'One signature'],
    ['Spending rule', shared ? 'Hidden' : 'Public'],
  ] : [
    ['Transactions', shared ? '1 keystore update' : '1 per network'],
    ['Passkey change', shared ? 'Hidden' : 'Public keys visible'],
    ['Approval rules', shared ? 'Hidden' : 'Public'],
  ]
  return (
    <div className="upgrade-example">
      <section className="upgrade-review">
        {send ? <>
          <div className="upgrade-transfer"><img src="/brand/tokens/USDC.png" width="32" height="32" alt="" />{amount}</div>
          <p>Send to alice.eth on Ethereum. This wallet asks for a second signature at 500 USDC and above.</p>
        </> : <>
          <div className="upgrade-devices">
            <span><Laptop />MacBook</span><ArrowRight size={18} /><span><Smartphone />iPhone</span>
          </div>
          {tested ? <p>Could the original wallet key still spend directly? This key is separate from the lost passkey.</p> :
          <p>You lost your MacBook. Use your backup Ledger to replace its passkey with your iPhone passkey.</p>}
        </>}
        <div className="upgrade-progress" aria-live="polite">
          {tested ? <>
            <div className="upgrade-step">Ethereum<span>{version === 'Today' ? 'Can spend' : 'Key retired'}</span></div>
            <div className="upgrade-step">Base<span>{shared ? 'Key retired' : 'Can spend'}</span></div>
          </> : send ? <>
            <Progress label="iPhone" done={step > 0} detail="Passkey" />
            {two && <Progress label="Ledger" done={finished} detail="Hardware wallet" />}
          </> : shared ?
            <Progress label="Ethereum + Base" done={finished} detail="Shared rules" />
          : <>
            <Progress label="Ethereum" done={step > 0} detail="Ledger" />
            <Progress label="Base" done={finished} detail="Ledger" />
          </>}
        </div>
        {!finished ?
          <button className="upgrade-confirm" onClick={() => advance(step + 1)}>
            {send && !step ? <Fingerprint /> : <Usb />}{actions[step]}
          </button>
        : <div className="upgrade-actions">
            {!send && !tested && <button className="upgrade-confirm" onClick={() => test(true)}><KeyRound />Test original key</button>}
            <button className="upgrade-confirm" onClick={() => { advance(0); test(false) }}><RotateCcw />Replay</button>
          </div>}
        <small role="status">{tested ? 'Simulated checks · No funds sent' : finished
          ? send ? 'Transfer simulated' : shared ? 'Rules updated · Networks syncing' : 'Passkey replaced on both networks'
          : 'Simulation only · ' + (send ? (two ? 'Two approvals' : 'One approval') : changes)}</small>
      </section>
      <section className="upgrade-result">
        <h2><Eye size={16} />{finished ? 'Simulated public record' : 'What would be public?'}</h2>
        <dl>
          {record.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
        <Explanation version={version} send={send} />
      </section>
    </div>
  )
}

export default function UpgradeComparison() {
  const [version, choose] = useState<Version>('Today')
  const [task, select] = useState<typeof tasks[number]>('Replace passkey')
  const [amount, change] = useState<typeof amounts[number]>('750 USDC')
  const send = task === 'Send USDC'
  return (
    <main className="portfolio upgrade-preview" id="explorer-content">
      <header>
        <h1>Upgrade comparison</h1>
        <Link to="/terminal/keys" replace>Exit preview <X size={15} /></Link>
      </header>
      <div className="upgrade-switch">
        <Selector name="Ethereum version" options={versions} value={version} select={choose} />
        <span>Try the same action under different account rules.</span>
      </div>
      <div className="portfolio-panel">
        <div className="upgrade-scenarios">
          <Selector name="Example" options={tasks} value={task} select={select} />
          {send && <Selector name="Transfer amount" options={amounts} value={amount} select={change} />}
        </div>
        <Example key={version + task + amount} version={version} send={send} amount={amount} />
      </div>
    </main>
  )
}
