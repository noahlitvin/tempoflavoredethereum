import { KeyRound, Timer, Wallet, ArrowLeftRight, type LucideIcon } from 'lucide-react'

// Use the struct names from the Solidity draft. The two public mappings
// generate getters, and receive and fallback have no function selector.
type Area = {
  title: string
  icon: LucideIcon
  calls: {
    name: string
    params: string[]
    view?: boolean
    returns?: string
    summary: string
  }[]
}

const areas: Area[] = [
  {
    title: 'Signing keys', icon: KeyRound,
    calls: [
      {
        name: 'setOwners',
        params: ['bytes32 oldId', 'uint256 threshold', 'Member[] members', 'bytes[] memberData'],
        summary: 'Replace the signing group and set how many keys must sign, with approval from both groups.',
      },
      {
        name: 'isValidSignature', params: ['bytes32 hash', 'bytes auth'], view: true, returns: 'bytes4',
        summary: 'Check whether the account’s signing group approved a message.',
      },
    ],
  },
  {
    title: 'Session permissions', icon: Timer,
    calls: [
      {
        name: 'grant',
        params: ['bytes32 id', 'address authenticator', 'Session policy'],
        summary: 'Issue a session key with a fee sponsor, an expiry, spending limits and allowed calls.',
      },
      {
        name: 'session', params: ['bytes32 id'], view: true, returns: 'Session',
        summary: 'See who pays fees, when the key expires and what it can spend or call.',
      },
      {
        name: 'version', params: ['bytes32 id'], view: true, returns: 'uint256',
        summary: 'See how many times this key has been granted access, even after revocation.',
      },
      {
        name: 'revoke', params: ['bytes32 id'],
        summary: 'Cancel a session key’s permissions immediately.',
      },
    ],
  },
  {
    title: 'Spending limits', icon: Wallet,
    calls: [
      {
        name: 'startedAt', params: ['bytes32 id'], view: true, returns: 'uint256',
        summary: 'Find the start time used to calculate when recurring limits reset.',
      },
      {
        name: 'remaining', params: ['bytes32 id', 'uint256 tokenIndex'], view: true, returns: 'uint256',
        summary: 'Check how much of a token the key can still spend in the current period.',
      },
      {
        name: 'spend',
        params: ['bytes32 id', 'uint256 grantVersion', 'uint256 ruleIndex', 'uint256 amount'],
        summary: 'Make an approved transfer or protocol call within the session key’s spending limit.',
      },
    ],
  },
  {
    title: 'Transaction handling', icon: ArrowLeftRight,
    calls: [
      {
        name: 'receive', params: [],
        summary: 'Accept ETH sent directly to the account.',
      },
      {
        name: 'fallback', params: [],
        summary: 'Check who authorized the transaction and whether the account can execute it, pay its fees or both.',
      },
    ],
  },
]

export default function AccountInterface() {
  return (
    <section className="account-interface" aria-labelledby="interface-title">
      <h2 id="interface-title">Interface</h2>
      <div className="interface-list">
        {areas.map(({ title, icon: Icon, calls }) => (
          <section key={title}>
            <h3><Icon size={16} aria-hidden />{title}</h3>
            <dl>
              {calls.map(({ name, params, view, returns, summary }) => (
                <div key={name}>
                  <dt>
                    <code>
                      <strong>{name}</strong>(<wbr />{params.map((param, index) => (
                        <span key={param}>{index > 0 && ', '}<span className="interface-param">{param}</span></span>
                      ))})
                      {(view || returns) && <span className="interface-result">
                        {view && <span className="interface-view">view</span>}
                        {returns && <> → {returns}</>}
                      </span>}
                    </code>
                  </dt>
                  <dd>{summary}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </section>
  )
}
