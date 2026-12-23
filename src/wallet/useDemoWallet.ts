import { useEffect, useState } from 'react'
import { durationDays, sampleApp, useAgentAccess } from './useAgentAccess'
import { sampleActivity, sampleUSDC, type Entry, type Transfer, type AccountId, type Scope, type FeeSource } from './wallet-data'
import { accountIds, accountInfo, defaultPolicy, feeLabel, feeOptions, holdings, otherAccounts, owner, walletTokens, type FeePolicy } from './accounts'

export const swapRate = 3200
export function quoteSwap(symbol: 'ETH' | 'USDC', amount: number) {
  return symbol === 'ETH' ? amount * swapRate : amount / swapRate
}

export type StagedTransfer = Exclude<Transfer, { kind: 'Receive' }> & {
  id: string
  time: number
  app: string
  connectionTime?: number
  approvals?: string[]
  source?: FeeSource
}

type Session = {
  activity: Entry[]
  showUnverified?: boolean
  staged: StagedTransfer[]
  scope: Scope
  credits: number
  policy: FeePolicy
  preferences: Partial<Record<AccountId, FeeSource>>
}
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
  if (!saved?.policy) {
    activity.push(...otherAccounts(Date.now() - 32 * 86_400_000))
    staged.push({
      id: 'studio', time: Date.now() - 20 * 60_000, account: 'treasury', app: 'Alice',
      kind: 'Send', amount: 1250, symbol: 'USDC', recipient: 'studio.eth', approvals: ['Alice'], source: 'usdc',
    })
  }
  return {
    activity, staged, showUnverified: saved?.showUnverified === true,
    scope: saved?.scope ?? 'all', credits: saved?.credits ?? 2.5,
    policy: saved?.policy ?? defaultPolicy, preferences: saved?.preferences ?? {},
  }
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

  const { scope, policy, preferences, credits } = session
  const accountId = scope === 'all' ? 'personal' : scope
  const accounts = accountIds.map(id => {
    const assets = holdings(id, activity)
    const total = id === 'meridian' ? 125 : assets.reduce((sum, asset) => sum + asset.price * asset.amount, 0)
    return { id, ...accountInfo[id], assets, total }
  })
  const account = accounts.find(a => a.id === accountId)!
  const combinedTotal = accounts.reduce((sum, a) => sum + a.total, 0)
  const baseUSDC = accounts.find(a => a.id === 'personal')!.assets.find(a => a.symbol === 'USDC' && a.network === 'Base')!.amount
  const matches = (tx: Transfer) => scope === 'all' || scope === owner(tx)
  const visible: Entry[] = []
  for (const tx of activity) {
    if (matches(tx)) visible.push(tx)
    else if (tx.fee?.payer === scope) visible.push({
      kind: 'Send', account: scope, symbol: tx.fee.symbol, amount: tx.fee.amount,
      network: tx.network, time: tx.time, recipient: 'Gas for ' + accountInfo[owner(tx)].name,
    })
  }
  const feeSpendToday = () => {
    const today = new Date().setHours(0, 0, 0, 0)
    return activity.reduce((sum, tx) => tx.fee?.payer === 'fees' && owner(tx) !== 'fees' &&
      tx.time >= today ? sum + tx.fee.cost : sum, 0)
  }
  const feesFor = (tx: Transfer, automated = false) => feeOptions(tx, accounts, policy, feeSpendToday(), automated)
  const defaultPayer = (id: AccountId) => preferences[id] ?? 'automatic'
  function payerFor(tx: Transfer, source = defaultPayer(owner(tx)), automated = false) {
    const options = feesFor(tx, automated)
    return source === 'automatic' ? options[0] : options.find(o => o.source === source)
  }

  function connected(app: string) {
    const connection = access.active.get(app)
    if (connection && connection.time + durationDays * 86_400_000 > Date.now()) return connection
  }

  // A reconnection must never revive requests from an older grant.
  const queue = session.staged.filter(tx => tx?.kind === 'Swap' || tx?.account === 'treasury' ||
    (tx?.kind === 'Send' && tx.connectionTime !== undefined && tx.connectionTime === connected(tx.app)?.time))

  const staged = queue.filter(matches)

  function spentToday(app: string) {
    const start = new Date().setHours(0, 0, 0, 0)
    const baseline = app === sampleApp && (connected(app)?.time ?? 0) >= start ? 0.46 : 0
    return activity.reduce((sum, tx) => tx.kind === 'Send' && tx.app === app &&
      tx.time >= start && tx.symbol === 'USDC' ? sum + tx.amount : sum, baseline)
  }

  function stage(app: string) {
    const connection = connected(app)
    if (accountId !== 'personal' || !connection || staged.some(tx => tx.app === app)) return false
    setSession({ ...session, staged: [appRequest(app, connection.time), ...queue] })
    return true
  }

  function propose(tx: Exclude<Transfer, { kind: 'Receive' }>, source?: FeeSource) {
    const time = Date.now()
    const request: StagedTransfer = {
      ...tx, id: 'proposal-' + time, time, app: tx.app ?? 'You', source, approvals: [],
    }
    setSession({ ...session, staged: [request, ...queue] })
    return true
  }

  function stageSwap(symbol: 'ETH' | 'USDC', amount: number) {
    const toSymbol = symbol === 'ETH' ? 'USDC' : 'ETH'
    const toAmount = quoteSwap(symbol, amount)
    if (accountId === 'meridian' || !Number.isFinite(toAmount) || toAmount < 1e-8 || amount < 1e-8) return false
    if (staged.some(tx => owner(tx) === accountId && tx.kind === 'Swap' && tx.symbol === symbol && tx.amount === amount)) return false
    return propose({
      account: accountId, app: 'CoW Swap', kind: 'Swap', symbol, amount, toSymbol, toAmount: Number(toAmount.toFixed(8)),
    })
  }

  function errorFor(tx: Transfer, source?: FeeSource, automated = false) {
    if (!Number.isFinite(tx.amount) || tx.amount <= 0 || owner(tx) === 'meridian') return 'Invalid transfer.'
    if (tx.kind === 'Receive') return
    const balance = accounts.find(a => a.id === owner(tx))!.assets
      .find(asset => asset.symbol === tx.symbol && asset.network === tx.network)?.amount ?? 0
    if (tx.amount > balance) return 'Insufficient ' + tx.symbol + ' balance.'
    if (!payerFor(tx, source, automated)) return 'No eligible fee payer. Check balances and fee settings.'
  }

  function sessionError(app: string) {
    const grant = connected(app)
    if (accountId !== 'personal' || grant?.mode !== 'session') return 'Requires an active session key.'
    const tx = appRequest(app, grant.time)
    if (spentToday(app) + tx.amount > grant.limit) return 'This would exceed the app’s daily limit.'
    if (!policy.agents) return 'Enable session key fees in Settings to run this demo.'
    return errorFor(tx, 'reserve', true)
  }

  function sessionFee(app: string) {
    const fee = payerFor(appRequest(app, 0), 'reserve', true)
    return fee ? feeLabel(fee) : 'Unavailable'
  }

  function runSession(app: string) {
    if (sessionError(app)) return false
    const tx = appRequest(app, connected(app)!.time)
    setSession({ ...session, activity: [{ ...tx, fee: payerFor(tx, 'reserve', true) }, ...activity] })
    return true
  }

  function stagedError(id: string, source?: FeeSource) {
    const tx = staged.find(item => item.id === id)
    if (!tx) return 'This request is no longer available.'
    if (tx.connectionTime !== undefined) {
      const connection = connected(tx.app)
      if (!connection) return 'This app connection has expired.'
      if (connection.mode === 'session' && spentToday(tx.app) + tx.amount > connection.limit)
        return 'This would exceed the app’s daily limit.'
    }
    return errorFor(tx, tx.approvals?.length ? tx.source : source)
  }

  function signStaged(id: string, source?: FeeSource) {
    const tx = staged.find(item => item.id === id)
    if (!tx || stagedError(id, source)) return false
    const approvals = tx.approvals ?? []
    const fee = payerFor(tx, approvals.length ? tx.source : source)!
    if (owner(tx) === 'treasury' && approvals.length < 2) {
      const next = [...approvals, approvals.includes('You') ? 'Alice' : 'You']
      setSession({ ...session, staged: queue.map(item => item.id === id ? { ...tx, approvals: next, source: fee.source } : item) })
    } else {
      setSession({
        ...session, staged: queue.filter(item => item.id !== id),
        activity: [{ ...tx, fee, time: Date.now() }, ...activity],
      })
    }
    return true
  }

  function rejectStaged(id: string) {
    if (!staged.some(item => item.id === id)) return false
    setSession({ ...session, staged: queue.filter(item => item.id !== id) })
    return true
  }

  function confirm(input: Transfer, source?: FeeSource) {
    const tx = { ...input, account: accountId }
    if (errorFor(tx, source)) return false
    if (accountId === 'treasury' && tx.kind !== 'Receive') return propose(tx, source)
    setSession({ ...session, activity: [{ ...tx, fee: payerFor(tx, source), time: Date.now() }, ...activity] })
    return true
  }

  function topUp(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0 || amount > baseUSDC) return false
    const tx: Transfer = { kind: 'Send', symbol: 'USDC', network: 'Base', amount, recipient: 'Venice', app: 'Venice', account: 'personal' }
    setSession({ ...session, credits: credits + amount,
      activity: [{ ...tx, fee: payerFor(tx, 'sponsor'), time: Date.now() }, ...activity] })
    return true
  }

  return {
    scope, accountId, accounts, combinedTotal, account, total: account.total, assets: account.assets,
    selectAccount: (scope: Scope) => setSession(prev => ({ ...prev, scope })),
    activity: visible, policy, feeSpent: feeSpendToday(), feesFor, payerFor, defaultPayer,
    setPolicy: (change: Partial<FeePolicy>) => setSession({ ...session, policy: { ...policy, ...change } }),
    setDefaultPayer: (id: AccountId, source: FeeSource) =>
      setSession({ ...session, preferences: { ...preferences, [id]: source } }),
    showUnverified: session.showUnverified === true,
    setShowUnverified: (showUnverified: boolean) => setSession({ ...session, showUnverified }),
    access, staged, stage, stageSwap, stagedError, signStaged, rejectStaged, spentToday,
    confirm, credits, baseUSDC, topUp, sessionError, sessionFee, runSession,
    logout: () => {
      access.reset()
      try {
        sessionStorage.removeItem(storageKey)
      } catch {
        // Storage is optional.
      }
      setSession({ ...loadSession(), staged: [] })
    },
  }
}
