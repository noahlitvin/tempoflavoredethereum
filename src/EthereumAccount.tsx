import { ArrowRight, Check, Copy, FileCode2, Plus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SceneLoop } from './Atrium'
import AccountInterface from './ethereum-account/AccountInterface'
import core from './ethereum-account/AccountCore.sol?raw'
import weightedGroup from './ethereum-account/WeightedGroup.sol?raw'
import basic from './ethereum-account/EthereumAccount.sol?raw'
import expanded from './ethereum-account/EthereumAccountMore.sol?raw'
import { cards } from './social'
import { useMedia } from './useMedia'
import './ethereum-account.css'

// Display and copy a single file with one license and pragma in either view.
function draft(filename: string, variant: string) {
  const body = (file: string) => file.replace(/^[\s\S]*?pragma solidity [^;]+;/, '').trim()
  const source = variant
    .replace('import "./WeightedGroup.sol";', () => body(weightedGroup))
    .replace('import "./AccountCore.sol";', () => body(core))
  const lineNumbers = source.trimEnd().split('\n').map((_, i) => i + 1).join('\n')
  return { filename, source, lineNumbers, highlightedSource: highlightSolidity(source) }
}

const keywords = new Set(`
  pragma solidity import abstract contract interface library is using for struct enum
  function constructor receive fallback modifier event error emit revert
  external internal public private virtual override view pure payable constant require
  immutable memory storage calldata indexed mapping returns return if else
  while break continue delete new unchecked assembly let switch case default
`.trim().split(/\s+/))

function highlightSolidity(text: string) {
  const tokens = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:0x[\da-fA-F_]+|[\d_]+(?:\.[\d_]+)*)\b|[\w$]+/g
  const result: ReactNode[] = []
  let end = 0
  for (const match of text.matchAll(tokens)) {
    const word = match[0]
    const start = match.index
    const next = start + word.length
    let kind
    if (word.startsWith('/')) kind = 'comment'
    else if (/^["']/.test(word)) kind = 'string'
    else if (/^(\d|true$|false$)/.test(word)) kind = 'literal'
    else if (keywords.has(word)) kind = 'keyword'
    else if (/^(address|bool|string|u?int\d*|bytes\d*)$/.test(word)) kind = 'type'
    else if (text[next] === '(') kind = 'call'
    else if (/^[A-Z]/.test(word)) kind = 'type'
    else continue
    result.push(text.slice(end, start), <span className={`sol-${kind}`} key={start}>{word}</span>)
    end = next
  }
  result.push(text.slice(end))
  return result
}

const standardDraft = draft('EthereumAccount.sol', basic)
const extendedDraft = draft('EthereumAccountMore.sol', expanded)

function CopyCode({ source }: { source: string }) {
  const [label, setLabel] = useState('Copy code')
  useEffect(() => {
    if (label === 'Copy code') return
    const timer = setTimeout(() => setLabel('Copy code'), 2500)
    return () => clearTimeout(timer)
  }, [label])

  async function copy() {
    try {
      await navigator.clipboard.writeText(source)
      setLabel('Copied')
    } catch {
      setLabel('Copy failed')
    }
  }

  const Icon = label === 'Copied' ? Check : Copy
  return (
    <button type="button" onClick={copy}>
      <Icon size={15} aria-hidden />
      <span aria-live="polite">{label}</span>
    </button>
  )
}

function AccountDiamond() {
  const [params] = useSearchParams()
  const reduce = useMedia('(prefers-reduced-motion: reduce)')
  const mobile = useMedia('(max-width: 740px)')
  const file = mobile ? 'account-diamond-mobile' : 'account-diamond'
  const poster = `/brand/${file}.webp`
  return (
    <div className="account-diamond" aria-hidden="true">
      {reduce || params.get('motion') === 'still' ? (
        <img src={poster} alt="" fetchPriority="high" />
      ) : (
        <SceneLoop key={file} src={`/brand/${file}.mp4?v=3`} poster={poster} fallback={poster} />
      )}
    </div>
  )
}

export default function EthereumAccount() {
  const [more, setMore] = useState(false)
  const { filename, source, lineNumbers, highlightedSource } = more ? extendedDraft : standardDraft
  return (
    <main id="explorer-content" className="ethereum-account">
      <header className="account-hero">
        <AccountDiamond />
        <h1>Ethereum Account</h1>
        <p>{cards['ethereum-account'][1]}</p>
      </header>
      <p className="account-intro">
        This is a variation on <a href="https://github.com/ethereum/EIPs/pull/13025">lightclient’s proposal</a>{' '}
        that adds <a href="https://tips.sh/1011">Tempo-style session keys</a>. Every account would always use
        the same built-in code, so wallets could reliably and securely display each key’s permissions.
        Anyone could still deploy a custom subaccount as a smart contract with an owner.
      </p>
      <div className="account-features">
        <div className="features-heading">
          <h2>Features</h2>
          <label>
            More
            <input type="checkbox" role="switch" autoComplete="off" checked={more} onChange={event => setMore(event.target.checked)} />
          </label>
        </div>
        <ul>
          <li>
            <strong>Rotate signing keys</strong> in one transaction without changing your Ethereum address.
            <span className="rotation-flow" role="img" aria-label="The current and new signing groups both sign the same transaction to rotate keys.">
              <span>Current keys sign</span>
              <Plus size={13} />
              <span>New keys sign</span>
              <ArrowRight size={16} />
              <span>Keys rotate</span>
            </span>
          </li>
          <li><strong>Choose a signing threshold</strong> such as two out of three signing keys.</li>
          <li><strong>Require that threshold</strong> for unrestricted transfers and contract calls.</li>
          {more && <>
            <li>
              <strong>Give keys different weights.</strong> A hardware wallet could sign alone, or your phone and laptop could sign together. <a href="https://tips.sh/1107">TIP-1107</a>
            </li>
            <li>
              <strong>Recover after a compromise.</strong> With enough current signers, rotate keys and revoke every session at once. Routine rotation keeps sessions active as in <a href="https://tips.sh/1111">TIP-1111</a>.
            </li>
          </>}
        </ul>
        <ul>
          <li><strong>Issue session keys</strong> limited to specific contracts, functions and recipients. Set an expiry or revoke a key early.</li>
          <li><strong>Set one-time or recurring limits</strong> per token, like 25 USDe every 24 hours. The account checks balances and clears temporary approvals.</li>
          <li><strong>Choose a fee sponsor</strong> to pay for session transactions in a separate frame.</li>
          {more && <>
            <li>
              <strong>Use another account as a session key.</strong> It must meet its own signing threshold for each spend and can’t delegate that permission further. <a href="https://tips.sh/1111">TIP-1111</a>
            </li>
            <li>
              <strong>Edit allowed calls and spending limits</strong> as in <a href="https://tips.sh/1011">TIP-1011</a>. This draft also counts earlier spending in the same period toward the new limit.
            </li>
          </>}
        </ul>
      </div>
      <AccountInterface more={more} />
      <section className="account-editor" aria-label="Account source code">
        <div className="account-editor-bar">
          <FileCode2 size={17} aria-hidden />
          <span className="account-filename">{filename}</span>
          <span className="account-draft">
            Based on <a href="https://eips.ethereum.org/EIPS/eip-8141">Frames (EIP-8141)</a> and
            the <a href="https://github.com/ethereum/EIPs/blob/master/EIPS/eip-8571.md">Minimal Keystore <span>(EIP-8571)</span></a>.
          </span>
          <CopyCode key={filename} source={source} />
        </div>
        <pre key={filename} tabIndex={0} aria-label={`${filename}, read-only Solidity source`}>
          <span aria-hidden>{lineNumbers}</span>
          <code>{highlightedSource}</code>
        </pre>
      </section>
    </main>
  )
}
