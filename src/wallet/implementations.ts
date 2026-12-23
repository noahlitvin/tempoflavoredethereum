import { ethereumL2s } from '../../server/ethereum-l2s.ts'
import type { AccountId } from './wallet-data'

export const choices = ['Default', 'Kernel', 'Safe', 'MetaMask DeleGator', 'Ambire', 'Custom'] as const
export type Implementation = {
  name: typeof choices[number]
  address?: string
  extensions: string[]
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
  personal: { name: 'Kernel', extensions: [] },
  base: { name: 'MetaMask DeleGator', extensions: [] },
  treasury: { name: 'Safe', extensions: [] },
  meridian: { name: 'Kernel', extensions: [] },
}

export function implementationName(name: Implementation['name']) {
  return name === 'Default' ? 'Default Account' : name
}
