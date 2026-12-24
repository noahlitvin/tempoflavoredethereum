import { ArrowRight, Check, Copy, FileCode2, Plus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import source from './ethereum-account/EthereumAccount.sol?raw'
import './ethereum-account.css'

// Keep the source selectable as one continuous string, separate from the gutter.
const lineNumbers = source.trimEnd().split('\n').map((_, i) => i + 1).join('\n')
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

const highlightedSource = highlightSolidity(source)

function CopyCode() {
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

export default function EthereumAccount() {
  return (
    <main id="explorer-content" className="ethereum-account">
      <header className="account-hero">
        <img src="/brand/account-diamond.webp" alt="" fetchPriority="high" />
        <h1>Ethereum Account</h1>
        <p>The default code for every Ethereum Account</p>
      </header>
      <p className="account-intro">
        This draft adds <a href="https://tips.sh/1011">Tempo-style session keys</a> to{' '}
        <a href="https://github.com/ethereum/EIPs/pull/13025">Lightclient’s proposal</a>.
        We further propose a single protocol-level account implementation that users can’t
        replace, so offchain integrations can rely on its behavior. Anyone can still deploy
        a custom account as an ordinary smart contract.
      </p>
      <div className="account-features">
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
        </ul>
        <ul>
          <li><strong>Limit each session key</strong> to specific contracts, functions and recipients. Set an expiry or revoke the key early.</li>
          <li><strong>Set one-time or recurring limits</strong> per token, like 25 USDC every 24 hours. The account checks balances and clears temporary approvals.</li>
          <li><strong>Choose a fee sponsor</strong> to pay for session transactions in a separate frame.</li>
        </ul>
      </div>
      <section className="account-editor" aria-label="Account source code">
        <div className="account-editor-bar">
          <FileCode2 size={17} aria-hidden />
          EthereumAccount.sol
          <span className="account-draft">
            Based on <a href="https://eips.ethereum.org/EIPS/eip-8141">Frames (EIP-8141)</a> and
            the <a href="https://github.com/ethereum/EIPs/blob/master/EIPS/eip-8571.md">Minimal Keystore (EIP-8571)</a>.
          </span>
          <CopyCode />
        </div>
        <pre tabIndex={0} aria-label="EthereumAccount.sol, read-only Solidity source">
          <span aria-hidden>{lineNumbers}</span>
          <code>{highlightedSource}</code>
        </pre>
      </section>
    </main>
  )
}
