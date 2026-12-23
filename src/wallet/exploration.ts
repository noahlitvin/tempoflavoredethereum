import { useSyncExternalStore } from 'react'
import type { Asset, Entry } from './wallet-data'
import type { StagedTransfer } from './useDemoWallet'

export type Simulation = {
  address: string
  name: string
  balances: Asset[]
  activity: Entry[]
  partial: boolean
  start: number
  staged: StagedTransfer[]
  changes: Entry[]
}
const storage = 'ethereum.simulation.v1'
function restore(): Simulation | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storage) ?? 'null')
    if (saved && Array.isArray(saved.balances) && Array.isArray(saved.changes)) return saved
  } catch {
    // Session storage is optional.
  }
}

let current = restore()
const listeners = new Set<() => void>()
function subscribe(callback: () => void) {
  listeners.add(callback)
  return () => { listeners.delete(callback) }
}

export function updateSimulation(next?: Simulation) {
  current = next
  try {
    if (next) sessionStorage.setItem(storage, JSON.stringify(next))
    else sessionStorage.removeItem(storage)
  } catch {
    // Keep the preview working in memory.
  }
  listeners.forEach(callback => callback())
}

export const useSimulation = () => useSyncExternalStore(subscribe, () => current)
