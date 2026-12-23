import { accountInfo, owner } from './accounts.ts'
import type { Target } from './implementations'
import type { Transfer } from './wallet-data'

export const personalPresets = ['Default Policy', 'Vault', 'Single signer'] as const
export type Preset = typeof personalPresets[number] | '2 of 3'

export const usesPrivatePolicy = (choice: Preset | 'Custom') =>
  choice === 'Default Policy' || choice === 'Vault'

// A custom reference is illustrative. Never infer authorization from an unknown ID.
export type Assignment = { preset: Preset; customId?: string }
export type Assignments = Record<Target, Assignment>

export const policyChains = {
  personal: 'Ethereum', base: 'Base', meridian: 'Robinhood Chain', treasury: 'Ethereum',
} as const satisfies Record<Target, string>

export function policyTarget(tx: Transfer): Target {
  const account = owner(tx)
  return account === 'personal' && tx.network === 'Base' ? 'base' : account
}

export function policyName(target: Target) {
  const account = accountInfo[target === 'base' ? 'personal' : target]
  return account.name + ' · ' + policyChains[target]
}

export function validPolicyId(id: string) {
  return /^0x[0-9a-f]{64}$/i.test(id)
}

export function restorePolicies(saved?: Partial<Assignments>, shared = true, linked = true): Assignments {
  function read(id: Target, fallback: Preset): Assignment {
    const value = saved?.[id]
    const savedName = String(value?.preset) === 'Everyday' ? 'Default Policy' : value?.preset
    const preset = id === 'treasury' ? '2 of 3' :
      personalPresets.find(name => name === savedName) ?? fallback
    return value?.customId && validPolicyId(value.customId) ? { preset, customId: value.customId } : { preset }
  }
  const personal = read('personal', shared ? 'Default Policy' : 'Single signer')
  return {
    personal,
    // Older tabs used the same personal assignment on both networks.
    base: saved?.base ? read('base', personal.preset) : { ...personal },
    meridian: read('meridian', shared && linked ? 'Default Policy' : 'Single signer'),
    treasury: read('treasury', '2 of 3'),
  }
}

export function requiresTwo(preset: Preset, amount: number, threshold: number) {
  return preset === '2 of 3' || preset === 'Vault' || (preset === 'Default Policy' && amount >= threshold)
}
