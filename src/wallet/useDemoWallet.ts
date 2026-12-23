import { useState } from 'react'
import { useAgentAccess } from './useAgentAccess'
import { tokens, sampleActivity, type Entry, type Transfer } from './wallet-data'

type Session = { activity: Entry[]; showUnverified?: boolean }
const storageKey = 'ethereum.demo-wallet.v1'

function loadSession(): Session | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    return Array.isArray(saved?.activity) ? saved : null
  } catch {
    return null
  }
}

export function useDemoWallet() {
  const access = useAgentAccess()
  const [session, setSession] = useState(loadSession)
  const [samples] = useState(sampleActivity)
  const activity = session?.activity ?? samples

  function update(next: Session | null) {
    setSession(next)
    try {
      if (next) sessionStorage.setItem(storageKey, JSON.stringify(next))
      else sessionStorage.removeItem(storageKey)
    } catch {
      // The in-memory demo also works with storage disabled.
    }
  }

  const assets = tokens.map(asset => {
    let amount = 0
    for (const tx of activity) {
      if (tx.symbol === asset.symbol) amount += tx.kind === 'Receive' ? tx.amount : -tx.amount
      if (tx.kind === 'Swap' && tx.toSymbol === asset.symbol) amount += tx.toAmount
      amount = Number(amount.toFixed(8))
    }
    return { ...asset, amount }
  })

  const credits = activity.reduce((sum, tx) => tx.symbol === 'MACH' ? sum + tx.amount : sum, 0)
  const total = assets.reduce((sum, asset) => sum + asset.price * asset.amount, 0) + credits

  return {
    showUnverified: session?.showUnverified === true,
    setShowUnverified: (showUnverified: boolean) => update({ activity, showUnverified }),
    access,
    credits,
    total,
    assets,
    activity,
    logout: () => {
      access.reset()
      update(null)
    },
    confirm: (tx: Transfer) => update({
      ...session,
      activity: [{ ...tx, time: Date.now() }, ...activity],
    }),
  }
}
