import { accountInfo, owner } from './accounts.ts'
import { targetAccount, targetChain, personalTarget, type Target } from './implementations.ts'
import type { Transfer } from './wallet-data'

export const personalPresets = ['Default Policy', 'Vault', 'Single signer'] as const
export type Preset = typeof personalPresets[number] | '2 of 3'

export const usesPrivatePolicy = (choice: Preset | 'Custom') =>
  choice === 'Default Policy' || choice === 'Vault'

// A custom reference is illustrative. Never infer authorization from an unknown ID.
export type Assignment = { preset: Preset; customId?: string }
export type Assignments = Record<Target, Assignment>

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

export function restorePolicies(saved?: Partial<Assignments>, shared = true, linked = true): Assignments {
  function read(id: Target, fallback: Preset): Assignment {
    const value = saved?.[id]
    const savedName = String(value?.preset) === 'Everyday' ? 'Default Policy' : value?.preset
    const preset = id === 'treasury' ? '2 of 3' :
      personalPresets.find(name => name === savedName) ?? fallback
    return value?.customId && validPolicyId(value.customId) ? { preset, customId: value.customId } : { preset }
  }
  const personal = read('personal', shared ? 'Default Policy' : 'Single signer')
  const assignments: Assignments = {
    personal,
    // Older tabs used the same personal assignment on both networks.
    base: saved?.base ? read('base', personal.preset) : { ...personal },
    meridian: read('meridian', shared && linked ? 'Default Policy' : 'Single signer'),
    treasury: read('treasury', '2 of 3'),
  }
  for (const key of Object.keys(saved ?? {})) {
    if (!key.startsWith('chain:')) continue
    const target = personalTarget(key.slice(6))
    if (key === target) assignments[target] = read(target, 'Single signer')
  }
  return assignments
}

export function requiresTwo(preset: Preset, amount: number, threshold: number) {
  return preset === '2 of 3' || preset === 'Vault' || (preset === 'Default Policy' && amount >= threshold)
}
