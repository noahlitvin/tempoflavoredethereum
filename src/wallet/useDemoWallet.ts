import { useEffect, useState } from 'react'
import { durationDays, sampleApp, useAgentAccess } from './useAgentAccess'
import { tokens, sampleActivity, sampleUSDC, type Entry, type Transfer } from './wallet-data'

const baseTokens = tokens.filter(token => token.symbol === 'ETH' || token.symbol === 'USDC')
  .map(token => ({ ...token, network: 'Base' as const }))
const walletTokens = [...tokens, ...baseTokens]

export const swapRate = 3200
export function quoteSwap(symbol: 'ETH' | 'USDC', amount: number) {
  return symbol === 'ETH' ? amount * swapRate : amount / swapRate
}

export type StagedTransfer = Exclude<Transfer, { kind: 'Receive' }> & {
  id: string
  time: number
  app: string
  connectionTime?: number
}

type Session = { activity: Entry[]; showUnverified?: boolean; staged: StagedTransfer[] }
const storageKey = 'ethereum.demo-wallet.v1'

function appRequest(app: string, connectionTime: number): StagedTransfer {
  const time = Date.now()
  return {
    id: app + '-' + time, app, time, connectionTime,
    kind: 'Send', symbol: 'USDC', amount: 5, recipient: 'tempoflavoredethereum.eth',
  }
}

function loadSession(sampleTime?: number): Session {
  let saved: Session | undefined
  try {
    saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
  } catch {
    // The in-memory demo also works with storage disabled.
  }
  // Existing sessions may contain retired assets or predate the staging queue.
  const activity = Array.isArray(saved?.activity)
    ? saved.activity.filter(entry => walletTokens.some(t => t.symbol === entry?.symbol && t.network === entry.network))
    : sampleActivity()
  // Split the original deposit once so existing sessions keep their total value.
  const deposit = activity.findIndex(tx => tx.kind === 'Receive' && !tx.network &&
    tx.from === 'daniel.eth' && tx.symbol === 'USDC' && tx.amount === 7295.12)
  if (deposit >= 0) activity.splice(deposit, 1, ...sampleUSDC(activity[deposit].time))
  const staged = Array.isArray(saved?.staged)
    ? saved.staged
    : sampleTime ? [appRequest(sampleApp, sampleTime)] : []
  return { activity, staged, showUnverified: saved?.showUnverified === true }
}

export function useDemoWallet() {
  const access = useAgentAccess()
  const [session, setSession] = useState(() => loadSession(access.active.get(sampleApp)?.time))
  const { activity } = session

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(session))
    } catch {
      // Storage is optional.
    }
  }, [session])

  const assets = walletTokens.map(asset => {
    let amount = 0
    for (const tx of activity) {
      if (tx.network !== asset.network) continue
      if (tx.symbol === asset.symbol) amount += tx.kind === 'Receive' ? tx.amount : -tx.amount
      if (tx.kind === 'Swap' && tx.toSymbol === asset.symbol) amount += tx.toAmount
      amount = Number(amount.toFixed(8))
    }
    return { ...asset, amount }
  })

  const total = assets.reduce((sum, asset) => sum + asset.price * asset.amount, 0)

  function connected(app: string) {
    const connection = access.active.get(app)
    if (connection && connection.time + durationDays * 86_400_000 > Date.now()) return connection
  }

  // A reconnection must never revive requests from an older grant.
  const staged = session.staged.filter(tx => tx?.kind === 'Swap' ||
    (tx?.kind === 'Send' && tx.connectionTime !== undefined && tx.connectionTime === connected(tx.app)?.time))

  function spentToday(app: string) {
    const start = new Date().setHours(0, 0, 0, 0)
    const baseline = app === sampleApp && (connected(app)?.time ?? 0) >= start ? 0.46 : 0
    return activity.reduce((sum, tx) => tx.kind === 'Send' && tx.app === app &&
      tx.time >= start && tx.symbol === 'USDC' ? sum + tx.amount : sum, baseline)
  }

  function stage(app: string) {
    const connection = connected(app)
    if (!connection || staged.some(tx => tx.app === app)) return false
    setSession({ ...session, staged: [appRequest(app, connection.time), ...staged] })
    return true
  }

  function stageSwap(symbol: 'ETH' | 'USDC', amount: number) {
    const toSymbol = symbol === 'ETH' ? 'USDC' : 'ETH'
    const toAmount = quoteSwap(symbol, amount)
    if (!Number.isFinite(toAmount) || toAmount < 1e-8 || amount < 1e-8) return false
    if (staged.some(tx => tx.kind === 'Swap' && tx.symbol === symbol && tx.amount === amount)) return false
    const time = Date.now()
    const quote: StagedTransfer = {
      id: [symbol, amount, time].join('-'), time, app: 'CoW Swap',
      kind: 'Swap', symbol, amount, toSymbol, toAmount: Number(toAmount.toFixed(8)),
    }
    setSession({ ...session, staged: [quote, ...staged] })
    return true
  }

  function stagedError(id: string) {
    const tx = staged.find(item => item.id === id)
    if (!tx) return 'This request is no longer available.'
    if (tx.kind === 'Send') {
      const connection = connected(tx.app)
      if (!connection) return 'This app connection has expired.'
      if (spentToday(tx.app) + tx.amount > connection.limit) return 'This would exceed the app’s daily limit.'
    }
    const balance = assets.find(asset => asset.symbol === tx.symbol && asset.network === tx.network)?.amount ?? 0
    if (tx.amount > balance) return 'Insufficient ' + tx.symbol + ' balance.'
  }

  function signStaged(id: string) {
    const tx = staged.find(item => item.id === id)
    if (!tx || stagedError(id)) return false
    const { id: _, connectionTime: __, ...transfer } = tx
    setSession({
      ...session,
      staged: staged.filter(item => item.id !== id),
      activity: [{ ...transfer, time: Date.now() }, ...activity],
    })
    return true
  }

  function rejectStaged(id: string) {
    if (!staged.some(item => item.id === id)) return false
    setSession({ ...session, staged: staged.filter(item => item.id !== id) })
    return true
  }

  return {
    showUnverified: session.showUnverified === true,
    setShowUnverified: (showUnverified: boolean) => setSession({ ...session, showUnverified }),
    access,
    total,
    assets,
    activity,
    staged,
    stage,
    stageSwap,
    stagedError,
    signStaged,
    rejectStaged,
    spentToday,
    logout: () => {
      access.reset()
      setSession({ activity: sampleActivity(), staged: [] })
      try {
        sessionStorage.removeItem(storageKey)
      } catch {
        // Storage is optional.
      }
    },
    confirm: (tx: Transfer) => setSession({
      ...session,
      activity: [{ ...tx, time: Date.now() }, ...activity],
    }),
  }
}
