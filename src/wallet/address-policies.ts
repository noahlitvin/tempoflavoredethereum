import type { AccountId } from './wallet-data'

export const personalPresets = ['Default Policy', 'Vault', 'Single signer'] as const
export type Preset = typeof personalPresets[number] | '2 of 3'

export const usesPrivatePolicy = (choice: Preset | 'Custom') =>
  choice === 'Default Policy' || choice === 'Vault'

// A custom reference is illustrative. Never infer authorization from an unknown ID.
export type Assignment = { preset: Preset; customId?: string }
export type Assignments = Record<AccountId, Assignment>

export function validPolicyId(id: string) {
  return /^0x[0-9a-f]{64}$/i.test(id)
}

export function restorePolicies(saved?: Partial<Assignments>, shared = true, linked = true): Assignments {
  function read(id: AccountId, fallback: Preset): Assignment {
    const value = saved?.[id]
    const savedName = String(value?.preset) === 'Everyday' ? 'Default Policy' : value?.preset
    const preset = id === 'treasury' ? '2 of 3' :
      personalPresets.find(name => name === savedName) ?? fallback
    return value?.customId && validPolicyId(value.customId) ? { preset, customId: value.customId } : { preset }
  }
  return {
    personal: read('personal', shared ? 'Default Policy' : 'Single signer'),
    meridian: read('meridian', shared && linked ? 'Default Policy' : 'Single signer'),
    treasury: read('treasury', '2 of 3'),
  }
}

export function requiresTwo(preset: Preset, amount: number, threshold: number) {
  return preset === '2 of 3' || preset === 'Vault' || (preset === 'Default Policy' && amount >= threshold)
}
