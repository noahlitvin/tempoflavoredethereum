import { useEffect, useId, useRef } from 'react'
import { ArrowUpRight, CircleDashed, LockKeyhole } from 'lucide-react'
import './draft.css'

const sources = {
  policy: ['Private Policy Keystore', 'https://github.com/ethereum/ERCs/pull/2413'],
  research: ['Private account abstraction', 'https://ethresear.ch/t/private-account-abstraction/26517'],
  frames: ['EIP-8141', 'https://eips.ethereum.org/EIPS/eip-8141'],
  delegation: ['EIP-7851', 'https://eips.ethereum.org/EIPS/eip-7851'],
  aggregation: ['EIP-8288', 'https://eips.ethereum.org/EIPS/eip-8288'],
} as const

const topics = {
  defaultAccount: {
    text: 'Ethereum Default uses one configured key to approve frame transactions. Choosing it leaves the original key retired.',
    links: ['frames', 'delegation'],
  },
  delegation: {
    text: 'In this example, the wallet code controls delegation. The retired original key can no longer spend directly or replace the wallet.',
    links: ['delegation', 'frames'],
  },
  policy: {
    text: 'A private policy could protect multiple accounts without publicly linking them through their signers or recovery rules.',
    links: ['policy', 'research'],
  },
  privatePolicy: {
    text: 'A private policy would let you prove approval without revealing your signers or rules onchain. Transfers can still be public. This demo simulates privacy.',
    links: ['policy', 'research'],
  },
  notes: {
    text: 'A participating privacy protocol could let the same policy control private notes. The protocol would still handle payment privacy.',
    links: ['research', 'policy'],
  },
  fees: {
    text: 'Frame transactions could record the payer in the receipt. A private approval would hide the signers while leaving the payer visible.',
    links: ['frames', 'research'],
  },
  approval: {
    text: 'A proof could show that your policy was met without publishing the signers or approval threshold. Transfers can still be public.',
    links: ['research', 'frames', 'aggregation'],
  },
} as const

export default function Draft({ topic }: { topic: keyof typeof topics }) {
  const id = useId()
  const anchor = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLSpanElement>(null)
  const timer = useRef<number>(0)
  const pinned = useRef(false)
  const { text, links } = topics[topic]
  const privacy = topic === 'privatePolicy'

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
      <button type="button" ref={anchor} className={privacy ? 'policy-privacy' : 'draft-mark'} aria-describedby={id} popoverTarget={id}
        aria-label={privacy ? 'About private policies' : 'Draft proposal · ' + sources[links[0]][0]}
        onPointerEnter={event => { if (event.pointerType === 'mouse') show() }}
        onFocus={event => { if (event.target.matches(':focus-visible')) show() }}
        onClick={event => {
          event.preventDefault()
          if (pinned.current) panel.current?.hidePopover()
          else { show(); pinned.current = true }
        }}>
        {privacy ? <><LockKeyhole size={13} aria-hidden="true" />Private</> : <><CircleDashed size={12} aria-hidden="true" />Draft</>}
      </button>
      <span ref={panel} id={id} popover="auto" className="draft-tip" role="group" aria-label={privacy ? 'Private policy' : 'Draft proposal'}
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
