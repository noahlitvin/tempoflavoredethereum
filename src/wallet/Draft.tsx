import { useEffect, useId, useRef } from 'react'
import { ArrowUpRight, CircleCheck, CircleDashed, LockKeyhole } from 'lucide-react'
import './draft.css'

const sources = {
  today: ['ERC-4337', 'https://eips.ethereum.org/EIPS/eip-4337'],
  permission: ['Kernel permissions', 'https://docs.zerodev.app/smart-account/features/permissions/overview'],
  safe: ['Safe owners', 'https://docs.safe.global/advanced/smart-account-concepts'],
  reimbursement: ['Circle Paymaster', 'https://developers.circle.com/paymaster'],
  original: ['EIP-7702', 'https://eips.ethereum.org/EIPS/eip-7702'],
  policy: ['Private Policy Keystore', 'https://github.com/ethereum/ERCs/pull/2413'],
  research: ['Private account abstraction', 'https://ethresear.ch/t/private-account-abstraction/26517'],
  frames: ['EIP-8141', 'https://eips.ethereum.org/EIPS/eip-8141'],
  delegation: ['EIP-7851', 'https://eips.ethereum.org/EIPS/eip-7851'],
  aggregation: ['EIP-8288', 'https://eips.ethereum.org/EIPS/eip-8288'],
} as const

const topics = {
  currentDelegation: {
    stage: 'Available today',
    text: 'The original key can sign directly. On networks supporting EIP-7702 it can also delegate, replace or remove wallet code.',
    links: ['original'],
  },
  defaultAccount: {
    stage: 'Hegotá',
    text: 'The proposed default code can use the original key or a replacement key. After retirement, rotating the replacement needs both the current and new keys. Losing the only key can lock you out.',
    links: ['frames', 'delegation'],
  },
  delegation: {
    stage: 'Hegotá',
    text: 'Retirement permanently ends the original key’s direct authority on this chain. Your current wallet code must allow you to switch implementations or return to Default Account.',
    links: ['delegation', 'frames'],
  },
  paymaster: {
    stage: 'Available today',
    text: 'A bundler submits the operation to EntryPoint. A paymaster can cover the network fee in ETH and charge you in USDC where supported.',
    links: ['today', 'reimbursement'],
  },
  policy: {
    stage: 'Available today',
    text: 'Compatible smart accounts can enforce signer thresholds and limited permissions today. Each implementation defines its own rules and modules.',
    links: ['safe', 'permission'],
  },
  privatePolicy: {
    stage: 'Post-Hegotá',
    text: 'This Post-Hegotá concept uses a proof to keep signers, thresholds and recovery rules private. Transfers and the fee payer can still be public. This demo generates no proofs.',
    links: ['research', 'policy', 'aggregation'],
  },
  notes: {
    stage: 'Post-Hegotá',
    text: 'Participating wallets and privacy protocols could share one private policy across accounts and notes. The privacy protocol would still handle payment privacy.',
    links: ['research', 'policy'],
  },
  fees: {
    stage: 'Hegotá',
    text: 'With Frames, the sender approves the actions. One payer approves the fee in ETH, up to the transaction’s maximum. The payer gets any refund and appears on the receipt.',
    links: ['frames'],
  },
  approval: {
    stage: 'Post-Hegotá',
    text: 'A proof could show that your policy was met without publishing the signers or threshold. Transfers can still be public. This preview generates no proof.',
    links: ['research', 'frames', 'aggregation'],
  },
} as const

export default function Draft({ topic }: { topic: keyof typeof topics }) {
  const id = useId()
  const anchor = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLSpanElement>(null)
  const timer = useRef<number>(0)
  const pinned = useRef(false)
  const { stage, text, links } = topics[topic]
  const privacy = topic === 'privatePolicy'
  const Icon = stage === 'Available today' ? CircleCheck : CircleDashed
  const stageBadge = <><Icon size={12} aria-hidden="true" />{stage}</>

  function show() {
    clearTimeout(timer.current)
    const el = panel.current!
    const rect = anchor.current!.getBoundingClientRect()
    if (!el.matches(':popover-open')) el.showPopover()
    const left = Math.min(rect.left + rect.width / 2 - el.offsetWidth / 2, document.documentElement.clientWidth - el.offsetWidth - 12)
    const above = rect.top - el.offsetHeight - 7
    el.style.left = Math.max(12, left) + 'px'
    el.style.top = Math.max(8, above > 8 ? above : Math.min(rect.bottom + 7, innerHeight - el.offsetHeight - 8)) + 'px'
  }

  function leave() {
    timer.current = window.setTimeout(() => {
      if (!pinned.current && !panel.current?.matches(':focus-within')) panel.current?.hidePopover()
    }, 140)
  }

  useEffect(() => {
    const el = panel.current!
    function close(event: Event) {
      if (el.matches(':popover-open') && event.target !== el) el.hidePopover()
    }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [])

  return (
    <span className={privacy ? 'draft-info draft-pair' : 'draft-info'} onPointerLeave={leave} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) panel.current?.hidePopover()
    }}>
      <button type="button" ref={anchor} className="draft-mark" data-stage={stage} aria-describedby={id} popoverTarget={id}
        aria-label={privacy ? 'About private policies' : stage + ' · ' + sources[links[0]][0]}
        onPointerEnter={event => { if (event.pointerType === 'mouse') show() }}
        onFocus={event => { if (event.target.matches(':focus-visible')) show() }}
        onClick={event => {
          event.preventDefault()
          if (pinned.current) panel.current?.hidePopover()
          else { show(); pinned.current = true }
        }}>
        {privacy ? <><LockKeyhole size={12} aria-hidden="true" />Private</> : stageBadge}
      </button>
      {privacy && (
        <a className="draft-mark draft-stage" data-stage={stage}
          href="https://x.com/VitalikButerin/status/2135393806660833338"
          aria-label="Post-Hegotá · Vitalik Buterin on private account abstraction on X"
          target="_blank" rel="noopener noreferrer">
          <ArrowUpRight size={12} aria-hidden="true" />{stage}
        </a>
      )}
      <span ref={panel} id={id} popover="auto" className="draft-tip" role="group" aria-label={privacy ? 'Private policy' : stage}
        onPointerEnter={() => clearTimeout(timer.current)}
        onToggle={event => { if (event.newState === 'closed') pinned.current = false }}>
        {text}
        <span className="draft-sources">
          {links.map(key => <a key={key} href={sources[key][1]} target="_blank" rel="noopener noreferrer">
            {sources[key][0]}<ArrowUpRight size={12} aria-hidden="true" />
          </a>)}
        </span>
      </span>
    </span>
  )
}
