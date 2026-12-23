import { TriangleAlert } from 'lucide-react'
import { shortAccount } from './AccountMark'
import { policyChains } from './address-policies'
import { implementationName, type Implementation, type Target } from './implementations'

type Props = { implementation: Implementation; target: Target; id?: string }

export default function PolicyCompatibility({ implementation, target, id }: Props) {
  const { name, address } = implementation
  const label = name === 'Custom'
    ? address ? 'the contract at ' + shortAccount(address) : 'the custom contract'
    : implementationName(name)
  return (
    <div className="policy-compatibility" role="note" aria-label="Policy compatibility" id={id}>
      <TriangleAlert size={18} aria-hidden="true" />
      <div>
        <strong>Check policy compatibility</strong>
        Confirm that {label} on {policyChains[target]} can enforce your custom policy.
        An incompatible policy could lock you out of your account.
      </div>
    </div>
  )
}
