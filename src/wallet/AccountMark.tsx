import { Layers, ShieldCheck, UserRound } from 'lucide-react'
import type { useDemoWallet } from './useDemoWallet'

export type Demo = ReturnType<typeof useDemoWallet>
export type Account = Demo['accounts'][number]

export function shortAccount(address: string) {
  return address.slice(0, 6) + '…' + address.slice(-4)
}

const icons = { all: Layers, personal: UserRound, treasury: ShieldCheck }

export function accountGroups(accounts: Account[], includeShared = true) {
  return [
    { label: 'Logged-in account', accounts: accounts.filter(a => a.id === 'personal') },
    { label: 'Subaccounts', accounts: accounts.filter(a => a.id === 'meridian') },
    { label: 'Shared accounts', accounts: accounts.filter(a => includeShared && a.id === 'treasury') },
  ].filter(group => group.accounts.length)
}

export default function AccountMark({ id }: { id: Demo['scope'] }) {
  if (id === 'meridian') return <img className="account-mark" src="/brand/meridian.svg" alt="" />
  const Icon = icons[id]
  return <Icon className="account-mark" data-account={id} aria-hidden="true" strokeWidth={1.6} />
}
