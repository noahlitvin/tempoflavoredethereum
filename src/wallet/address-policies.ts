import type { AccountId } from './wallet-data'

export const personalPresets = ['Everyday', 'Vault', 'Single signer'] as const
export type Preset = typeof personalPresets[number] | '2 of 3'

// A custom reference is illustrative. Never infer authorization from an unknown ID.
export type Assignment = { preset: Preset; customId?: string }
export type Assignments = Record<AccountId, Assignment>

export function validPolicyId(id: string) {
  return /^0x[0-9a-f]{64}$/i.test(id)
}

export function restorePolicies(saved?: Partial<Assignments>, shared = true, linked = true): Assignments {
  function read(id: AccountId, fallback: Preset): Assignment {
    const value = saved?.[id]
    const preset = id === 'treasury' ? '2 of 3' :
      personalPresets.find(name => name === value?.preset) ?? fallback
    return value?.customId && validPolicyId(value.customId) ? { preset, customId: value.customId } : { preset }
  }
  return {
    personal: read('personal', shared ? 'Everyday' : 'Single signer'),
    meridian: read('meridian', shared && linked ? 'Everyday' : 'Single signer'),
    treasury: read('treasury', '2 of 3'),
  }
}

export function requiresTwo(preset: Preset, amount: number, threshold: number) {
  return preset === '2 of 3' || preset === 'Vault' || (preset === 'Everyday' && amount >= threshold)
}
