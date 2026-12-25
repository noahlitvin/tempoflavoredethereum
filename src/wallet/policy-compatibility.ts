import type { Assignment, Preset } from './address-policies'
import type { Implementation } from './implementations'

// These are the capabilities of the configurations illustrated in Terminal.
// The demo never queries deployed code or installs a module.
export function supportsPolicies({ name }: Implementation) {
  return name === 'Kernel' || name === 'Safe' || name === 'Ambire'
}

export function canKeepPolicy(wallet: Implementation, assignment: Assignment) {
  return supportsPolicies(wallet) || (assignment.preset === 'Default Policy' && !assignment.customId)
}

export function ownerOnlyImplementation({ name }: Implementation) {
  return name === 'Default' || name === 'MetaMask DeleGator'
}

export function policyRequirements(wallet: Implementation, preset: Preset): string[] {
  if (preset === '2 of 3') return []
  if (preset === 'Default Policy') {
    if (wallet.name === 'Kernel') return ['The root validator checks the owner’s signature.']
    if (wallet.name === 'Safe') return ['Standard transactions require one owner. Enabled modules can use separate rules.']
    if (wallet.name === 'Custom') return ['Verify that the contract enforces owner approval.']
    return []
  }
  const escalating = preset === 'Escalating'
  if (ownerOnlyImplementation(wallet)) {
    const implementation = wallet.name === 'Default' ? 'Default Account' : 'This stateless DeleGator'
    return [implementation + ' uses a single key. Switch implementations to use ' + preset + '.']
  }
  const requirements: string[] = []
  if (wallet.name === 'Kernel') {
    requirements.push(escalating
      ? 'Requires a multisig root and a custom policy that checks a trusted USD price feed before allowing one signer.'
      : 'Requires a multisig validator with a threshold of two.')
    if (wallet.extensions.includes('Session keys')) requirements.push('Session keys need matching restrictions.')
  } else if (wallet.name === 'Safe') {
    requirements.push(escalating
      ? 'Requires a two-owner threshold and a custom module with a trusted USD price feed for smaller transfers.'
      : 'Set the Safe threshold to two. Enabled modules can execute without owner signatures.')
  } else if (wallet.name === 'Ambire') {
    requirements.push(escalating
      ? 'Requires a custom validator with a trusted USD price feed.'
      : 'Authorize a combined signer. Separately authorized keys can still act alone.')
  } else {
    requirements.push('Verify that the contract enforces these rules.' + (escalating ? ' A trusted USD price feed is required.' : ''))
  }
  if (wallet.authority === 'original') requirements.push('The original key can bypass wallet rules under EIP-7702.')
  return requirements
}
