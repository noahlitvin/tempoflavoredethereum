import { ethereumL2s } from '../../server/ethereum-l2s.ts'
import type { AccountId } from './wallet-data'

export const choices = ['Default', 'Kernel', 'Safe', 'MetaMask DeleGator', 'Ambire', 'Custom'] as const
export type Implementation = {
  name: typeof choices[number]
  authority: 'original' | 'retired' | 'contract'
  address?: string
  extensions: string[]
  settings?: Record<string, Record<string, string>>
}

// Keep legacy session keys for Ethereum and Base. A personal deployment on
// Robinhood Chain is distinct from the Meridian subaccount on that chain.
export type PersonalTarget = 'personal' | 'base' | `chain:${string}`
export type Target = AccountId | PersonalTarget

export function personalTarget(chain: string): PersonalTarget {
  if (chain === 'Base') return 'base'
  return ethereumL2s.has(chain) ? `chain:${chain}` : 'personal'
}

export function targetAccount(target: Target): AccountId {
  return target === 'meridian' || target === 'treasury' ? target : 'personal'
}

export function targetChain(target: Target) {
  if (target === 'base') return 'Base'
  if (target === 'meridian') return 'Robinhood Chain'
  return target.startsWith('chain:') ? target.slice(6) : 'Ethereum'
}

export const initialImplementations: Record<Target, Implementation> = {
  personal: { name: 'Default', authority: 'original', extensions: [] },
  base: { name: 'MetaMask DeleGator', authority: 'original', extensions: [] },
  treasury: { name: 'Safe', authority: 'contract', extensions: [] },
  meridian: { name: 'Kernel', authority: 'contract', extensions: [] },
}

export function normalizeImplementation(target: Target, value: Implementation, previous?: Implementation): Implementation {
  if (target === 'treasury' || target === 'meridian') {
    return { ...initialImplementations[target], extensions: value.extensions, settings: value.settings }
  }
  if (previous?.authority === 'retired') return { ...value, authority: 'retired' }
  if (value.authority === 'original' || value.authority === 'retired') return value
  // Only legacy sessions inferred key status from the selected wallet.
  const retired = target === 'personal' && value.name !== 'MetaMask DeleGator' && value.name !== 'Ambire'
  return { ...value, authority: retired ? 'retired' : 'original' }
}

export function implementationName(name: Implementation['name']) {
  return name === 'Default' ? 'Default Account' : name
}

export function proposalsOnly(wallet: Implementation) {
  return wallet.name === 'Kernel' && wallet.extensions.includes('Session keys') &&
    wallet.settings?.['Session keys']?.access === 'propose'
}
