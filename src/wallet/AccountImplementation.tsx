import { useRef, useState } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { openDialog } from '../openDialog'
import AccountMark, { type Account } from './AccountMark'
import Draft from './Draft'
import { Selector } from './WalletChart'

const implementations = {
  personal: 'Terminal smart wallet',
  treasury: 'Safe',
  meridian: 'ZeroDev Kernel',
}

function Delegation() {
  const [network, select] = useState<'Ethereum' | 'Base'>('Ethereum')
  const ethereum = network === 'Ethereum'
  return <>
    <Selector name="Implementation network" options={['Ethereum', 'Base']} value={network} select={select} />
    <div className="wa-field">
      <div className="wa-row">Delegation
        {ethereum ? <span>Wallet-controlled <Draft topic="delegation" /></span>
          : <a href="https://eips.ethereum.org/EIPS/eip-7702" target="_blank" rel="noreferrer">EIP-7702</a>}
      </div>
      <div className="wa-row">Original key<span>{ethereum ? 'Permanently retired' : 'Active'}</span></div>
    </div>
    <p>{ethereum
      ? 'In this example, only the wallet code can change how this address works. The original key can no longer spend directly or replace the wallet.'
      : 'The original key can still spend directly, bypass approval rules or remove the wallet code on Base.'}</p>
    <details key={network}>
      <summary><ChevronRight size={15} />{ethereum ? 'Can I switch to Ethereum Default?' : 'Can I remove the delegation?'}</summary>
      {ethereum ? <>
        <p>Ethereum Default is the proposed built-in way to approve transactions with one configured key.</p>
        <p>To keep this address, the current wallet code must support switching and leave a usable key in place. If that code breaks, another app may be unable to help. Switching back never restores the original key’s authority.</p>
      </> : <p>Yes. The original key can clear the delegation on Base without the wallet’s permission. This leaves the address and its balances in place. Ethereum is unaffected.</p>}
    </details>
  </>
}

export default function AccountImplementation({ account }: { account: Account }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const name = implementations[account.id]
  return (
    <div className="implementation-row">
      <dt>Account implementation<small>How this address approves transactions</small></dt>
      <dd>
        <button className="implementation-open" aria-haspopup="dialog" onClick={() => openDialog(dialog.current)}>
          {name}<ChevronRight size={16} />
        </button>
        <dialog ref={dialog} className="wallet-action implementation" aria-labelledby="implementation-title"
          onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
          <div className="implementation-body">
            <header>
              <h2 id="implementation-title">Account implementation</h2>
              <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} /></button>
            </header>
            <div className="implementation-account">
              <AccountMark id={account.id} />
              <div>{account.name}<small>{name} · Demo</small></div>
            </div>
            {account.id === 'personal' ? <Delegation /> : account.id === 'treasury'
              ? <p>This shared Safe on Ethereum requires two of its three owners to approve a transfer. Your signature alone can’t change its rules.</p>
              : <p>This subaccount uses ZeroDev Kernel on Robinhood Chain. Its configured signers and permissions control which actions it can take.</p>}
            <Link to="/terminal/keys">View keys <ChevronRight size={15} /></Link>
          </div>
        </dialog>
      </dd>
    </div>
  )
}
