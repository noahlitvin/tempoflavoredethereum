import { useId, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Ellipsis } from 'lucide-react'
import { ChainDialog, ChainMark } from '../ChainDialog'
import './implementation-network.css'

const networks = ['Ethereum', 'Base', 'Arbitrum', 'Robinhood Chain']

type Props = { value: string; select: (chain: string) => void }

export default function ImplementationNetwork({ value, select }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [browsing, browse] = useState(false)

  function close() {
    menu.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <button ref={trigger} className="implementation-network" popoverTarget={id}
        aria-label="Implementation network" aria-description={value}>
        <ChainMark name={value} />{value}<ChevronDown size={14} />
      </button>
      <div ref={menu} id={id} className="implementation-networks" popover="auto" role="group" aria-label="Networks">
        {networks.map(name => (
          <button key={name} aria-pressed={name === value} onClick={() => { close(); select(name) }}>
            <ChainMark name={name} />{name}
            {name === value && <Check size={15} />}
          </button>
        ))}
        <button aria-haspopup="dialog" onClick={() => { close(); browse(true) }}>
          <Ellipsis size={18} />Other<ChevronRight size={15} />
        </button>
      </div>
      {browsing && <ChainDialog selected={value} choose={select} close={() => browse(false)} />}
    </>
  )
}
