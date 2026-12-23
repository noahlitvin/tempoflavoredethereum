import type { AccountId } from './wallet-data'

export const choices = ['Default', 'Kernel', 'Safe', 'MetaMask DeleGator', 'Ambire', 'Custom'] as const
export type Implementation = {
  name: typeof choices[number]
  address?: string
  extensions: string[]
}

// Base is a second deployment for the same personal address.
export type Target = AccountId | 'base'
export const initialImplementations: Record<Target, Implementation> = {
  personal: { name: 'Kernel', extensions: [] },
  base: { name: 'MetaMask DeleGator', extensions: [] },
  treasury: { name: 'Safe', extensions: [] },
  meridian: { name: 'Kernel', extensions: [] },
}

export function implementationName(name: Implementation['name']) {
  return name === 'Default' ? 'Default Account' : name
}
