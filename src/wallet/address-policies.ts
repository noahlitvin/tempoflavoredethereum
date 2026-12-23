import { accountInfo, owner } from './accounts.ts'
import { targetAccount, targetChain, personalTarget, type Target } from './implementations.ts'
import { usd, type Transfer } from './wallet-data.ts'

export const personalPresets = ['Default Policy', 'Escalating', 'Vault'] as const
export const personalOptions = [...personalPresets, 'Custom'] as const
export type Preset = typeof personalPresets[number] | '2 of 3'
export type PolicyOption = Preset | 'Custom'

export const usesPrivatePolicy = (choice: PolicyOption) =>
  choice === 'Escalating' || choice === 'Vault'

// A custom reference is illustrative. Never infer authorization from an unknown ID.
export type Assignment = { preset: Preset; customId?: string }
export type Assignments = Record<Target, Assignment>

export function policyChoice(assignment: Assignment): PolicyOption {
  return assignment.customId ? 'Custom' : assignment.preset
}

export function matchesPolicy(saved: Assignment, choice: PolicyOption, customId: string) {
  return choice === 'Custom' ? saved.customId === customId : !saved.customId && saved.preset === choice
}

export function formatThreshold(threshold: number) {
  return usd(threshold).replace(/\.00$/, '')
}

export function policyDescriptions(threshold: number) {
  return {
    'Default Policy': 'Only the account owner can approve transfers.',
    Escalating: 'One signer below ' + formatThreshold(threshold) + ', two at or above it.',
    Vault: 'Two signers for every transfer.',
    '2 of 3': 'Two of the three Safe owners must approve.',
    Custom: 'Reference a policy by its 32-byte ID.',
  }
}

export function policyTarget(tx: Transfer): Target {
  const account = owner(tx)
  return account === 'personal' && tx.network === 'Base' ? 'base' : account
}

export function policyName(target: Target) {
  const account = accountInfo[targetAccount(target)]
  return account.name + ' · ' + targetChain(target)
}

export function validPolicyId(id: string) {
  return /^0x[0-9a-f]{64}$/i.test(id)
}

export function restorePolicies(saved?: Partial<Assignments>, legacy = false): Assignments {
  function read(id: Target): Assignment {
    const value = saved?.[id]
    // The original Default Policy required two signatures above the threshold.
    const oldThreshold = String(value?.preset) === 'Everyday' || (legacy && value?.preset === 'Default Policy')
    const savedName = oldThreshold ? 'Escalating' : value?.preset
    const preset = id === 'treasury' ? '2 of 3' :
      personalPresets.find(name => name === savedName) ?? 'Default Policy'
    return value?.customId && validPolicyId(value.customId) ? { preset, customId: value.customId } : { preset }
  }
  const personal = read('personal')
  const assignments: Assignments = {
    personal,
    // Older tabs used the same personal assignment on both networks.
    base: saved?.base ? read('base') : { ...personal },
    meridian: read('meridian'),
    treasury: read('treasury'),
  }
  for (const key of Object.keys(saved ?? {})) {
    if (!key.startsWith('chain:')) continue
    const target = personalTarget(key.slice(6))
    if (key === target) assignments[target] = read(target)
  }
  return assignments
}

export function requiresTwo(preset: Preset, amount: number, threshold: number) {
  return preset === '2 of 3' || preset === 'Vault' || (preset === 'Escalating' && amount >= threshold)
}
