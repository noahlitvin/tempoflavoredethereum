import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Fingerprint, Hash, ShieldCheck, Users, Vault, X } from 'lucide-react'
import { Link, useMatch } from 'react-router-dom'
import { openDialog } from '../openDialog'
import AccountMark, { shortAccount, type Demo } from './AccountMark'
import { personalPresets, validPolicyId, type Preset } from './address-policies'
import { accountInfo } from './accounts'
import Draft from './Draft'
import { usd, type AccountId } from './wallet-data'
import './implementation.css'

type Option = Preset | 'Custom'
const icons = { Everyday: ShieldCheck, Vault, 'Single signer': Fingerprint, '2 of 3': Users, Custom: Hash }
type Props = { demo: Demo; id: AccountId }

function PolicyDialog({ demo, id, close }: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const title = useId()
  const security = useMatch('/terminal/security')
  useEffect(() => openDialog(ref.current), [])
  const saved = demo.assignments[id]
  const [choice, choose] = useState<Option>(saved.customId ? 'Custom' : saved.preset)
  const [choosing, showOptions] = useState(false)
  const [raw, setRaw] = useState(saved.customId ?? '')
  const customId = raw.trim().toLowerCase()
  const custom = choice === 'Custom'
  const valid = validPolicyId(customId)
  const changed = custom ? customId !== saved.customId : !!saved.customId || choice !== saved.preset
  const address = accountInfo[id]
  const target = id === 'personal' && demo.showBaseImplementation ? 'base' : id
  const options: Option[] = id === 'treasury' ? ['2 of 3', 'Custom'] : [...personalPresets, 'Custom']
  const descriptions = {
    Everyday: 'One signer below ' + usd(demo.threshold).replace(/\.00$/, '') + ', two at or above it.',
    Vault: 'Two signers for every transfer.',
    'Single signer': 'Any one signer can approve a transfer.',
    '2 of 3': 'Two of the three Safe owners must approve.',
    Custom: 'Reference a policy by its 32-byte ID.',
  }
  function label(name: Option) {
    const Icon = icons[name]
    return <><Icon /><span>{name}<small>{descriptions[name]}</small></span></>
  }
  return (
    <dialog className="wallet-action implementation address-policy" ref={ref} aria-labelledby={title} onClose={close}
      onClick={e => { if (e.target === e.currentTarget) ref.current?.close() }}>
      <div className="implementation-body">
        <header>
          <h2 id={title}>Address policy</h2>
          <Draft topic="policy" />
          <button className="icon" aria-label="Close" onClick={() => ref.current?.close()}><X size={18} /></button>
        </header>
        <div className="implementation-account">
          <AccountMark id={id} />
          <div>{address.name}<small>{shortAccount(address.address)} · {demo.implementations[target].name}{target === 'base' && ' · Base'}</small></div>
        </div>
        <div className="implementation-options">
          <button aria-label="Change policy" aria-expanded={choosing} onClick={() => showOptions(!choosing)}>
            {choosing ? <span>Choose policy</span> : label(choice)}
            <ChevronDown size={16} />
          </button>
          {choosing && options.map(name => (
            <div className="implementation-option" key={name}>
              <button aria-pressed={choice === name} onClick={() => { choose(name); showOptions(false) }}>
                {label(name)}{choice === name && <Check size={15} />}
              </button>
            </div>
          ))}
        </div>
        {!choosing && custom && <>
          <label className="wa-field">
            Policy ID
            <input value={raw} onChange={event => setRaw(event.target.value)} autoComplete="off" spellCheck={false}
              placeholder="0x…" aria-invalid={!!raw && !valid} aria-describedby={title + '-hint'} />
          </label>
          {raw && !valid && <div role="alert" className="wa-error">Use 0x followed by exactly 64 hexadecimal digits.</div>}
          <p id={title + '-hint'}>Use a demo ID only. Never enter a private key. This tab saves the ID locally and can’t verify its rules. {saved.preset} approvals still apply.</p>
        </>}
        {!choosing && !custom && <p>{id === 'treasury'
          ? 'Changing this shared policy requires approval from the Safe owners.'
          : changed && choice !== saved.preset
            ? 'This resets pending approvals for ' + address.name + ' only. Other addresses keep their policies.'
            : 'A compatible implementation checks this policy. Multiple addresses can share the same rules.'}</p>}
        {!choosing && changed && (
          <div className="implementation-apply">
            <button className="wa-submit" disabled={custom && !valid} onClick={() => {
              demo.assignPolicy(id, choice === 'Custom' ? { preset: saved.preset, customId } : { preset: choice })
              ref.current?.close()
            }}>Apply preview</button>
          </div>
        )}
        {!security && !choosing && !changed && <Link to="/terminal/security#account-policy">Manage policies <ChevronRight size={15} /></Link>}
      </div>
    </dialog>
  )
}

export default function AddressPolicy({ demo, id }: Props) {
  const [open, setOpen] = useState(false)
  const { preset, customId } = demo.assignments[id]
  const name = customId ? 'Custom' : preset
  const Icon = icons[name]
  return <>
    <button className="implementation-open policy-open" aria-haspopup="dialog"
      aria-description={'Address policy for ' + accountInfo[id].name} onClick={() => setOpen(true)}>
      <Icon /><span>{name}</span><ChevronDown size={14} />
    </button>
    {open && <PolicyDialog demo={demo} id={id} close={() => setOpen(false)} />}
  </>
}
