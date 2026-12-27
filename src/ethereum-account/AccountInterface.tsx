import { KeyRound, Timer, Wallet, ArrowLeftRight, Braces, Scale, Radio, type LucideIcon } from 'lucide-react'

// The public mappings generate getters. Receive and fallback have no selector.
type Area = {
  title: string
  icon: LucideIcon
  moreOnly?: boolean
  contract?: string
  events?: boolean
  calls: {
    name: string
    params: string[]
    moreOnly?: boolean
    view?: boolean
    returns?: string
    summary: string
  }[]
}

const rotationParams = ['bytes32 oldId', 'uint256 threshold', 'Member[] members', 'bytes[] memberData']

const areas = (more: boolean): Area[] => [
  {
    title: 'Signing keys', icon: KeyRound,
    calls: [
      {
        name: 'setOwners',
        params: rotationParams,
        summary: more
          ? 'Set a new signing group and weight threshold with both groups’ approval, keeping existing sessions.'
          : 'Replace the signing group and set how many keys must sign, with approval from both groups.',
      },
      {
        name: 'recover', params: rotationParams, moreOnly: true,
        summary: 'Rotate keys with both groups’ approval and invalidate all sessions in the same transaction.',
      },
      {
        name: 'isValidSignature', params: ['bytes32 hash', 'bytes auth'], view: true, returns: 'bytes4',
        summary: 'Check whether the account’s signing group approved a message.',
      },
    ],
  },
  {
    title: 'Weighted signatures', icon: Scale, moreOnly: true, contract: 'WeightedGroup',
    calls: [
      {
        name: 'authenticate', params: ['bytes32 hash', 'bytes data'], view: true, returns: 'bytes32',
        summary: 'Check the signatures on a message and return the group ID if their combined weight meets the threshold.',
      },
      {
        name: 'authenticateTransaction', params: ['bytes data'], view: true, returns: 'bytes32',
        summary: 'Check the proofs for the current transaction and count each signing key’s weight once.',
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
        name: 'grantAccount', params: ['address delegate', 'Session policy'], moreOnly: true,
        summary: 'Give another Ethereum Account a session that follows its current signing group as keys rotate.',
      },
      {
        name: 'editPermissions', moreOnly: true,
        params: ['bytes32 id', 'uint256 expectedVersion', 'uint256[] caps', 'CallScope[] calls'],
        summary: 'Replace calls and caps in token order while keeping the current period and spending history. An empty call list pauses the key.',
      },
      {
        name: 'session', params: ['bytes32 id'], view: true, returns: 'Session',
        summary: 'See who pays fees, when the key expires and what it can spend or call.',
      },
      {
        name: 'version', params: ['bytes32 id'], view: true, returns: 'uint256',
        summary: more
          ? 'Read the revision that advances with each grant or edit, so old signatures can’t authorize new rules.'
          : 'See how many times this key has been granted access, even after revocation.',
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
        name: 'authenticateTransaction', params: ['bytes data'], moreOnly: true, view: true, returns: 'bytes32',
        summary: 'Let the Keystore verify a delegate’s current signing group and return its session ID.',
      },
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
  {
    title: 'Account events', icon: Radio, moreOnly: true, events: true,
    calls: [
      {
        name: 'OwnersSet', params: ['bytes32 indexed id', 'uint256 threshold', 'Member[] members'],
        summary: 'Records the signing group, each key’s weight and the threshold when the account is created or its keys rotate.',
      },
      {
        name: 'SessionsCancelled', params: ['uint256 epoch'],
        summary: 'Marks the start of a new session epoch after recovery. All earlier sessions are invalid.',
      },
      {
        name: 'AccountGranted', params: ['bytes32 indexed id', 'address indexed delegate'],
        summary: 'Links a session ID to the Ethereum Account that can spend within its limits.',
      },
      {
        name: 'PermissionsEdited', params: ['bytes32 indexed id', 'uint256 version'],
        summary: 'Identifies the updated session and its new version so wallets can refresh the allowed calls and limits.',
      },
    ],
  },
]

const policyStructs = [
  {
    name: 'Session',
    fields: ['address sponsor', 'uint64 expiresAt', 'TokenLimit[] limits', 'CallScope[] allowedCalls'],
    summary: 'Pass this policy to grant() to set the fee sponsor, expiry, token limits and allowed calls. Read it back with session().',
  },
  {
    name: 'TokenLimit',
    fields: ['address token', 'uint256 amount', 'uint64 period'],
    summary: 'All calls for a token share one limit. The first period starts at grant time and lasts the specified number of seconds. A zero period means the limit never resets.',
  },
  {
    name: 'CallScope',
    fields: ['uint256 tokenIndex', 'bytes4 selector', 'address recipient', 'bytes protocolCall'],
    summary: 'Each rule selects a token limit by index. For transfers, specify the recipient and leave protocolCall empty. For approvals, specify the spender and the exact protocol call.',
  },
]

export default function AccountInterface({ more }: { more: boolean }) {
  return (
    <section className="account-interface" aria-labelledby="interface-title">
      <h2 id="interface-title">Interface</h2>
      <div className="interface-list">
        {areas(more).filter(area => more || !area.moreOnly).map(({ title, icon: Icon, calls, contract, events }) => (
          <section key={title}>
            <h3><Icon size={16} aria-hidden />{title}{contract && <code>{contract}</code>}</h3>
            <dl>
              {calls.filter(call => more || !call.moreOnly).map(({ name, params, view, returns, summary }) => (
                <div key={name}>
                  <dt>
                    <code>
                      {events && 'event '}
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
              {contract === 'WeightedGroup' && <div>
                <dt><code className="interface-struct">struct <strong>Member</strong>{` {
  address authenticator;
  bytes32 id;
  uint8 weight;
}`}</code></dt>
                <dd>Each distinct key contributes its weight once. Keys with a combined weight at or above the threshold have full control.</dd>
              </div>}
            </dl>
          </section>
        ))}
        <section>
          <h3><Braces size={16} aria-hidden />Session policy</h3>
          <dl>
            {policyStructs.map(({ name, fields, summary }) => (
              <div key={name}>
                <dt>
                  <code className="interface-struct">
                    struct <strong>{name}</strong>{` {\n  ${fields.join(';\n  ')};\n}`}
                  </code>
                </dt>
                <dd>{summary}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </section>
  )
}
