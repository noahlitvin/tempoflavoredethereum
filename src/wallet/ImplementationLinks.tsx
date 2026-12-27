import { useId, useRef, useState } from 'react'
import { Clipboard, ShieldAlert, X } from 'lucide-react'
import type { Implementation } from './implementations'

// Reference contracts on Ethereum, independent of the network selected in the demo.
// Safe's singleton is a source reference only. A delegation proxy is account-specific.
const references = {
  Kernel: {
    label: 'Kernel v3.3',
    address: '0xd6CEDDe84be40893d153Be9d467CD6aD37875b28',
    source: 'zerodevapp/kernel/blob/v3.3/src/Kernel.sol',
  },
  Safe: {
    label: 'Safe v1.5.0 singleton',
    address: '0xFf51A5898e281Db6DfC7855790607438dF2ca44b',
    source: 'safe-fndn/safe-smart-account/blob/v1.5.0/contracts/Safe.sol',
  },
  'MetaMask DeleGator': {
    label: 'MetaMask Stateless DeleGator v1.3.0',
    address: '0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B',
    source: 'MetaMask/delegation-framework/blob/bfbdf9795a976833ed2fa000baf42fbb83958b03/src/EIP7702/EIP7702StatelessDeleGator.sol',
  },
  Ambire: {
    label: 'AmbireAccount7702',
    address: '0x5A7FC11397E9a8AD41BF10bf13F22B0a63f96f6d',
    source: 'AmbireTech/ambire-common/blob/dc48c9df33dad089d35c9e96872a8374b8309fb7/contracts/AmbireAccount7702.sol',
  },
}

function SourceLink({ href, label, icon }: { href: string; label: string; icon: 'github' | 'etherscan' }) {
  return (
    <a className="implementation-source" href={href} target="_blank" rel="noopener noreferrer"
      aria-label={label} data-tooltip={label}>
      <img src={'/brand/' + icon + '.svg'} alt="" width="16" height="16" />
    </a>
  )
}

export function ImplementationLinks({ name }: { name: Exclude<Implementation['name'], 'Default' | 'Custom'> }) {
  const { label, address, source } = references[name]
  return (
    <div className="implementation-links">
      <SourceLink icon="etherscan" href={'https://etherscan.io/address/' + address + '#code'}
        label={label + ' on Etherscan · Ethereum mainnet'} />
      <SourceLink icon="github" href={'https://github.com/' + source} label={label + ' source on GitHub'} />
    </div>
  )
}

const explorers: Record<string, string> = {
  Ethereum: 'etherscan.io', Base: 'basescan.org', Arbitrum: 'arbiscan.io', 'OP Mainnet': 'optimistic.etherscan.io',
}

export function CustomImplementation({ address, valid, network, change }: {
  address: string; valid: boolean; network: string; change: (value: string) => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim()
      if (!input.current) return
      if (/^0x[0-9a-f]{40}$/i.test(text)) {
        change(text)
        setMessage('')
      } else setMessage('Copy a contract address starting with 0x.')
    } catch {
      setMessage('Paste the contract address into the field.')
    }
    input.current?.focus()
  }
  return (
    <div className="custom-implementation">
      <label htmlFor={id}>Implementation address</label>
      <div className="custom-address">
        <input ref={input} id={id} autoComplete="off" autoCapitalize="none" spellCheck={false}
          placeholder="0x…" value={address} aria-invalid={!!address && !valid}
          onChange={e => { change(e.target.value.trim()); setMessage('') }} />
        {valid && explorers[network] && <SourceLink icon="etherscan" label={'View contract on ' + network}
          href={'https://' + explorers[network] + '/address/' + address + '#code'} />}
        {address ? (
          <button type="button" aria-label="Clear address" onClick={() => { change(''); input.current?.focus() }}><X size={16} /></button>
        ) : (
          <button type="button" onClick={paste}><Clipboard size={14} />Paste</button>
        )}
      </div>
      {(message || (address && !valid)) && <small role="alert">{message || 'Enter a nonzero address with 40 hexadecimal digits after 0x.'}</small>}
      <p><ShieldAlert size={16} />Only delegate to code you trust. This contract can control your account on {network}.</p>
    </div>
  )
}
