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
    text: 'Retiring the original key permanently ends its direct authority on this chain. Future wallet changes depend on the account code. Hegotá is planned and has no activation date.',
    links: ['delegation', 'frames'],
  },
  paymaster: {
    stage: 'Available today',
    text: 'A bundler submits the operation to EntryPoint. A paymaster can cover the network fee in ETH and charge you in USDC where supported.',
    links: ['today', 'reimbursement'],
  },
  frameFees: {
    stage: 'Hegotá',
    text: 'The proposed transaction can include a separate payer’s approval. Separate sponsorship needs a submission route outside the public mempool under the current draft. USDC reimbursement still needs an agreement with the payer.',
    links: ['frames'],
  },
  policy: {
    stage: 'Available today',
    text: 'Compatible smart accounts can enforce signer thresholds and limited permissions today. Each implementation defines its own rules and modules.',
    links: ['safe', 'permission'],
  },
  privatePolicy: {
    stage: 'Post-Hegotá',
    text: 'A proof could hide signers, thresholds and recovery rules. Transfers and the fee payer could remain public. This research needs compatible accounts, a policy store and proof verification. This preview applies to the selected account and chain. Changing it clears pending approvals.',
    links: ['research', 'policy', 'aggregation'],
  },
  notes: {
    stage: 'Post-Hegotá',
    text: 'Participating wallets and privacy protocols could share one private policy across accounts and notes. The privacy protocol would still handle payment privacy.',
    links: ['research', 'policy'],
  },
  fees: {
    stage: 'Hegotá',
    text: 'The proposed transaction receipt identifies who paid the network fee, even if the approval hides the signers.',
    links: ['frames', 'research'],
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
  const Icon = privacy ? LockKeyhole : stage === 'Available today' ? CircleCheck : CircleDashed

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
    <span className="draft-info" onPointerLeave={leave} onBlur={event => {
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
        <Icon size={12} aria-hidden="true" />{stage}
      </button>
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
