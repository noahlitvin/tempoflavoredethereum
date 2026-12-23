import { Fuel, Layers, ShieldCheck, UserRound } from 'lucide-react'
import type { useDemoWallet } from './useDemoWallet'

export type Demo = ReturnType<typeof useDemoWallet>
export type Account = Demo['accounts'][number]

export function shortAccount(address: string) {
  return address.slice(0, 6) + '…' + address.slice(-4)
}

const icons = { all: Layers, personal: UserRound, fees: Fuel, treasury: ShieldCheck }

export default function AccountMark({ id }: { id: Demo['scope'] }) {
  if (id === 'meridian') return <img className="account-mark" src="/brand/meridian.svg" alt="" />
  const Icon = icons[id]
  return <Icon className="account-mark" data-account={id} aria-hidden="true" strokeWidth={1.6} />
}
