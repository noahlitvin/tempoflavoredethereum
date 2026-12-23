import type { Preset } from './address-policies'
import type { Implementation } from './implementations'

// These are the capabilities of the configurations illustrated in Terminal.
// The demo never queries deployed code or installs a module.
export function ownerOnlyImplementation({ name }: Implementation) {
  return name === 'Default' || name === 'MetaMask DeleGator'
}

export function policyRequirements(wallet: Implementation, preset: Preset): string[] {
  if (preset === 'Default Policy' || preset === '2 of 3') return []
  const escalating = preset === 'Escalating'
  if (ownerOnlyImplementation(wallet)) {
    const implementation = wallet.name === 'Default' ? 'Default Account' : 'This stateless DeleGator'
    return [implementation + ' uses a single key here. Choose a compatible smart wallet to assign ' + preset + '.']
  }
  const requirements: string[] = []
  if (escalating) {
    requirements.push('Requires a threshold module and a trusted USD price feed. This preview uses sample prices.')
  } else if (wallet.name === 'Kernel') {
    requirements.push('Requires a multisig validator in Kernel.')
  } else if (wallet.name === 'Safe') {
    requirements.push('Requires two Safe owners and a threshold of two.')
  }
  if (wallet.name === 'Custom' || wallet.name === 'Ambire') {
    requirements.push('Verify that the account supports these signing rules on this network.')
  }
  if (wallet.authority === 'original') requirements.push('The original key can bypass wallet rules under EIP-7702.')
  return requirements
}
