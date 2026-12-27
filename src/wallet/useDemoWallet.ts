import { sameProposal, type ProtocolProposal } from './protocol-proposals'
import { useEffect, useState } from 'react'
import { policyName, policyTarget, restorePolicies, requiresTwo, type Assignment, type Assignments } from './address-policies'
import { canKeepPolicy, supportsPolicies } from './policy-compatibility'
import { initialImplementations, normalizeImplementation, personalTarget, proposalsOnly, targetChain, type PersonalTarget, type Implementation, type Target } from './implementations'
import { updateSimulation, useSimulation } from './exploration'
import { bridgeEntries, bridgeStatus, chatPlan, chatStatus, cloudflarePlan, initialChat, type ChatSession } from './chat-session'
import { durationDays, ownerSigner, sampleApp, useAgentAccess } from './useAgentAccess'
import { tokens, sampleStablecoins, usd, type Entry, type Transfer, type AccountId, type Scope, type FeeSource, type Asset } from './wallet-data'
import { accountIds, accountInfo, chooseFee, defaultFees, baseTokenFee, initialActivity, initialGrants, personalFeeHistory, sponsorshipUsage, overDailyLimit, feeLabel, feeOptions, holdings, otherAccounts, owner, walletTokens, type FeePreferences, type Sponsorship } from './accounts'

const privateNotes = [200, 100, 50]
export const privateTotal = privateNotes.reduce((sum, note) => sum + note, 0)

export type StagedTransfer = Exclude<Transfer, { kind: 'Receive' }> & {
  id: string
  time: number
  app: string
  connectionTime?: number
  approvals?: string[]
  source?: FeeSource
  quoteExpires?: number
}

type Change = { name: string; detail: string; time: number; address?: string }

type FeeAccount = AccountId | 'base'
const feeAccount = (id: AccountId, network?: Asset['network']): FeeAccount => id === 'personal' && network === 'Base' ? 'base' : id

type Session = {
  implementations: Record<Target, Implementation>
  personalTarget: PersonalTarget
  activity: Entry[]
  showUnverified?: boolean
  staged: StagedTransfer[]
  scope: Scope
  chat: ChatSession
  credits: number
  policyVersion: 2
  assignments: Assignments
  protectNotes: boolean
  threshold: number
  guardians: string[]
  grants: Sponsorship[]
  policyChanges: Change[]
  sponsorshipChanges: Change[]
  preferences: Partial<Record<FeeAccount, FeePreferences>>
}
const storageKey = 'ethereum.demo-wallet.v1'

function appRequest(app: string, connectionTime: number): StagedTransfer {
  const time = Date.now()
  return {
    id: app + '-' + time, app, time, connectionTime,
    sponsoredBy: app === sampleApp ? app + ' sponsor' : undefined,
    kind: 'Send', symbol: 'USDC', amount: 5, recipient: 'tempoflavoredethereum.eth',
  }
}

function loadSession(sampleTime?: number): Session {
  let saved: (Session & { showBaseImplementation?: boolean; policy?: unknown; privatePolicy?: boolean }) | undefined
  try {
    saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
  } catch {
    // The in-memory demo also works with storage disabled.
  }
  // Fold the retired fee account into the login and re-review affected proposals.
  if (saved) {
    if (String(saved.scope) === 'fees') saved.scope = 'personal'
    for (const tx of saved.activity ?? []) {
      if (String(tx.account) === 'fees') tx.account = 'personal'
      if (String(tx.fee?.payer) === 'fees' && tx.fee) tx.fee.payer = 'personal'
    }
    for (const tx of saved.staged ?? []) {
      if (String(tx.account) === 'fees' || String(tx.source) === 'reserve') {
        if (String(tx.account) === 'fees') tx.account = 'personal'
        tx.source = 'automatic'
        tx.approvals = []
      }
    }
    if (saved.preferences) {
      for (const id of accountIds) {
        const old = saved.preferences[id]
        if (typeof old === 'string') {
          saved.preferences[id] = old === 'eth' || old === 'usdc'
            ? { ...defaultFees, automatic: false, token: old } : defaultFees
        }
      }
    }
  }
  // Existing sessions may contain retired assets or predate the staging queue.
  const activity = Array.isArray(saved?.activity)
    ? saved.activity.filter(entry => walletTokens.some(t => t.symbol === entry?.symbol && t.network === entry.network))
    : initialActivity()
  // Split the original deposit once so existing sessions keep their total value.
  const deposit = activity.findIndex(tx => tx.kind === 'Receive' && !tx.network &&
    tx.from === 'daniel.eth' && tx.symbol === 'USDC' && (tx.amount === 7295.12 || tx.amount === 7290.12))
  if (deposit >= 0) {
    const { time, amount } = activity[deposit]
    const deposits = sampleStablecoins(time, amount === 7295.12)
    const usdc = holdings('personal', activity).find(asset => asset.symbol === 'USDC' && !asset.network)
    if (usdc && usdc.amount >= amount - deposits[0].amount) activity.splice(deposit, 1, ...deposits)
  }
  const staged = Array.isArray(saved?.staged)
    ? saved.staged
    : sampleTime ? [appRequest(sampleApp, sampleTime)] : []
  if (!saved?.policy && !saved?.grants) {
    activity.push(...otherAccounts(Date.now() - 32 * 86_400_000))
    staged.push({
      id: 'studio', time: Date.now() - 20 * 60_000, account: 'treasury', app: 'Alice',
      kind: 'Send', amount: 1250, symbol: 'USDC', recipient: 'studio.eth', approvals: ['Alice'], source: 'usdc',
    })
  }
  // Older sessions stored sponsorships alongside policy changes.
  const history = saved?.policyChanges ?? []
  const sponsorship = (change: Change) => change.detail.startsWith('Sponsorship ')
  const legacy = !!saved && saved.policyVersion !== 2
  const assignments = restorePolicies(saved?.assignments, legacy)
  const rename = (text: string) => text.replaceAll('Default Policy', 'Escalating').replaceAll('Single signer', 'Default Policy')
  const policyChanges = history.filter(change => !sponsorship(change) && change.name !== 'Private balances')
  const implementations = { ...initialImplementations, ...saved?.implementations }
  for (const target of Object.keys(assignments) as Target[]) {
    const wallet = implementations[target]
    if (!wallet) continue
    implementations[target] = normalizeImplementation(target, wallet)
  }
  const active = saved?.personalTarget ? personalTarget(targetChain(saved.personalTarget))
    : saved?.showBaseImplementation ? 'base' : 'personal'
  return {
    activity, staged, showUnverified: saved?.showUnverified === true,
    scope: saved?.scope ?? 'personal', credits: saved?.credits ?? 0,
    chat: saved?.chat ?? initialChat,
    policyVersion: 2, assignments,
    protectNotes: saved?.protectNotes ?? saved?.privatePolicy ?? true,
    threshold: saved?.threshold ?? 500, guardians: saved?.guardians ?? ['alice.eth', 'bob.eth', 'charlie.eth'],
    grants: saved?.grants ?? initialGrants,
    policyChanges: legacy ? policyChanges.map(change => ({
      ...change, name: rename(change.name), detail: rename(change.detail),
    })) : policyChanges,
    sponsorshipChanges: saved?.sponsorshipChanges ?? history.filter(sponsorship),
    preferences: saved?.preferences ?? {},
    implementations, personalTarget: assignments[active] && implementations[active] ? active : 'personal',
  }
}

export function useDemoWallet() {
  const access = useAgentAccess()
  const [login, setLogin] = useState(() => loadSession(access.active.get(sampleApp)?.time))
  const simulation = useSimulation()
  // Never replay indexed history against current balances. Only local changes
  // and proposals belong to the simulated session.
  const session: Session = simulation ? {
    ...login, scope: 'personal', activity: simulation.changes, staged: simulation.staged,
    assignments: restorePolicies(), protectNotes: false, preferences: {}, grants: [], policyChanges: [], sponsorshipChanges: [],
  } : login
  function setSession(next: Session) {
    if (!simulation) return setLogin(next)
    updateSimulation({ ...simulation, changes: next.activity, staged: next.staged })
  }
  function exitSimulation() {
    updateSimulation()
    setLogin(prev => ({ ...prev, scope: 'personal' }))
  }
  const { activity } = session

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(login))
    } catch {
      // Storage is optional.
    }
  }, [login])

  const { scope, grants, preferences, credits, assignments, protectNotes, threshold, guardians } = session
  const ownerOnly = (tx: Transfer) => assignments[policyTarget(tx)].preset === 'Default Policy'
  const isPrivate = (target: Target) => !simulation && target !== 'treasury' && supportsPolicies(session.implementations[target])
  const policyNeedsTwo = (target: Target, amount: number) => requiresTwo(assignments[target].preset, amount, threshold)
  const baseNeedsTwo = (amount: number) => policyNeedsTwo('base', amount)
  const needsTwo = (tx: Transfer) => tx.kind !== 'Receive' && policyNeedsTwo(
    policyTarget(tx), tx.amount * (tokens.find(t => t.symbol === tx.symbol)?.price ?? 0),
  )
  const accountId = scope === 'all' ? 'personal' : scope
  const accounts = accountIds.filter(id => !simulation || id === 'personal').map(id => {
    const assets = holdings(id, activity, simulation?.balances)
    const total = id === 'meridian' ? 125 : assets.reduce((sum, asset) => sum + asset.price * asset.amount, 0)
    const { name, address } = simulation ?? accountInfo[id]
    return { id, name, address, assets, total }
  })
  const account = accounts.find(a => a.id === accountId)!
  const combinedTotal = accounts.reduce((sum, a) => sum + a.total, simulation ? 0 : privateTotal)
  const personalTotal = combinedTotal - (accounts.find(a => a.id === 'treasury')?.total ?? 0)
  const baseUSDC = accounts.find(a => a.id === 'personal')!.assets.find(a => a.symbol === 'USDC' && a.network === 'Base')?.amount ?? 0
  const loginUSDC = simulation ? holdings('personal', login.activity).find(a => a.symbol === 'USDC' && a.network === 'Base')!.amount : baseUSDC
  const matches = (tx: Transfer) => scope === 'all' || (scope === 'personal' ? owner(tx) !== 'treasury' : scope === owner(tx))
  const visible: Entry[] = []
  for (const tx of activity) {
    if (matches(tx)) visible.push(tx)
    else if (tx.fee && tx.fee.payer === scope) visible.push({
      kind: 'Send', account: scope, symbol: tx.fee.symbol, amount: tx.fee.amount,
      network: tx.network, time: tx.time, recipient: 'Network fees for ' + accountInfo[owner(tx)].name,
    })
  }
  const entries = simulation ? [...visible, ...simulation.activity].map(tx => ({ ...tx, simulatedName: simulation.name })) : visible
  const { sponsorships, sponsoredFees } = sponsorshipUsage(grants, activity)
  function changeSponsorship(address: string, grant?: Sponsorship) {
    if (simulation || (grant && (!Number.isFinite(grant.limit) || grant.limit < 0.01 || grant.limit > 10000))) return
    if (grant?.maxFeeEth !== undefined && (!Number.isFinite(grant.maxFeeEth) || grant.maxFeeEth <= 0)) return
    const previous = grants.find(g => g.address === address)
    const name = grant?.name ?? previous?.name
    if (!name || (previous && previous.limit === grant?.limit && previous.active === grant.active && previous.maxFeeEth === grant.maxFeeEth)) return
    const detail = !grant ? 'Sponsorship removed'
      : !previous ? 'Sponsorship added · ' + usd(grant.limit) + ' per month'
      : previous.active !== grant.active ? (grant.active ? 'Sponsorship resumed' : 'Sponsorship paused')
      : 'Limits updated · ' + usd(grant.limit) + ' per month' +
        (grant.maxFeeEth ? ' · ' + grant.maxFeeEth + ' ETH per transaction' : '')
    const others = grants.filter(g => g.address !== address)
    setSession({
      ...session, grants: grant ? [grant, ...others] : others,
      sponsorshipChanges: [{ name, address, detail, time: Date.now() }, ...session.sponsorshipChanges],
    })
  }

  const feePreferences = (id: FeeAccount) => preferences[id] ?? defaultFees
  const feesFor = (tx: Transfer) => feeOptions(tx, accounts,
    feePreferences(feeAccount(owner(tx), tx.network)), sponsorships, session.implementations[policyTarget(tx)])
  function defaultPayer(id: AccountId, network?: Asset['network']): FeeSource {
    const preference = feePreferences(feeAccount(id, network))
    return preference.automatic ? 'automatic' : preference.token
  }
  function payerFor(tx: Transfer, source = defaultPayer(owner(tx), tx.network)) {
    return chooseFee(feesFor(tx), source)
  }

  function connected(app: string) {
    const connection = access.active.get(app)
    if (connection && connection.time + durationDays * 86_400_000 > Date.now()) return connection
  }

  // A reconnection must never revive requests from an older grant.
  const queue = session.staged.filter(tx => tx?.kind === 'Swap' || tx?.account === 'treasury' ||
    (tx?.kind === 'Send' && (tx.operation || tx.app === 'You' || tx.app === 'Venice')) ||
    (tx?.kind === 'Send' && tx.connectionTime !== undefined && tx.connectionTime === connected(tx.app)?.time))

  const staged = queue.filter(matches).map(tx => {
    if (owner(tx) === 'treasury' || !tx.approvals?.length || tx.approvals.every(name => access.signers.has(name))) return tx
    return { ...tx, approvals: [] }
  })
  function assignPolicy(target: Target, value: Assignment) {
    if (simulation || !supportsPolicies(session.implementations[target])) return
    const previous = assignments[target]
    const changed = previous.preset !== value.preset
    if (!changed && previous.customId === value.customId) return
    const label = ({ preset, customId }: Assignment) => customId
      ? 'Custom ' + customId.slice(0, 6) + '…' + customId.slice(-4)
      : preset
    const event = {
      name: policyName(target), time: Date.now(),
      detail: label(previous) + ' → ' + label(value),
    }
    setSession({
      ...session, assignments: { ...assignments, [target]: value },
      staged: changed ? queue.map(tx => policyTarget(tx) === target ? { ...tx, approvals: [] } : tx) : queue,
      policyChanges: [event, ...session.policyChanges],
    })
  }

  function updatePolicy(update: Partial<Pick<Session, 'threshold' | 'guardians'>>) {
    const next = { ...session, ...update }
    const changes: Session['policyChanges'] = []
    const record = (name: string, detail: string) => changes.push({ name, detail, time: Date.now() })
    if (next.threshold !== threshold) record('Escalating · Two-signature threshold', usd(threshold) + ' → ' + usd(next.threshold))
    if (next.guardians.length !== guardians.length || next.guardians.some((name, i) => name !== guardians[i]))
      record('Escalating · Recovery', guardians.join(', ') + ' → ' + next.guardians.join(', '))
    if (changes.length) next.staged = queue.map(tx => assignments[policyTarget(tx)].preset === 'Escalating' ? { ...tx, approvals: [] } : tx)
    if (changes.length) setSession({ ...next, policyChanges: [...changes, ...session.policyChanges] })
  }

  function spentToday(app: string) {
    const start = new Date().setHours(0, 0, 0, 0)
    const baseline = app === sampleApp && (connected(app)?.time ?? 0) >= start ? 0.46 : 0
    return activity.reduce((sum, tx) => tx.kind === 'Send' && tx.app === app &&
      tx.time >= start && tx.symbol === 'USDC' ? sum + tx.amount + (tx.fee?.cost ?? 0) : sum, baseline)
  }

  // Session keys are granted by the login address, even while viewing a shared address.
  const pendingApps = new Map(queue.filter(tx => tx.connectionTime !== undefined).map(tx => [tx.app, tx.id]))
  function openAppProposal(app: string) {
    const connection = connected(app)
    if (simulation || !connection) return false
    setSession({
      ...session, scope: 'personal',
      staged: pendingApps.has(app) ? queue : [appRequest(app, connection.time), ...queue],
    })
    return true
  }

  function propose(tx: Exclude<Transfer, { kind: 'Receive' }>, source?: FeeSource) {
    const time = Date.now()
    const request: StagedTransfer = {
      ...tx, id: 'proposal-' + time, time, app: tx.app ?? 'You', source, approvals: [],
    }
    setSession({ ...session, scope: tx.app === 'Venice' ? 'personal' : scope, staged: [request, ...queue] })
    return true
  }

  function pendingProposal(tx: ProtocolProposal) {
    return staged.find(item => sameProposal(item, tx, accountId))
  }

  function stageProtocol(tx: ProtocolProposal) {
    if (accountId === 'meridian' || pendingProposal(tx)) return false
    return propose({ ...tx, account: accountId })
  }

  function errorFor(tx: Transfer, source?: FeeSource) {
    const feeOnly = tx.kind === 'Send' && tx.operation && tx.app === 'EAS' && tx.amount === 0
    if (!Number.isFinite(tx.amount) || (tx.amount <= 0 && !feeOnly) || owner(tx) === 'meridian') return 'Invalid transfer.'
    if (tx.kind === 'Receive') return
    const balance = accounts.find(a => a.id === owner(tx))!.assets
      .find(asset => asset.symbol === tx.symbol && asset.network === tx.network)?.amount ?? 0
    if (tx.amount > balance) return 'Insufficient ' + tx.symbol + ' balance.'
    if (!payerFor(tx, source)) return 'No eligible fee payer. Check balances and fee settings.'
  }

  // Unattended requests use a fixed grant route. Only the owner can review a fallback.
  function sessionPayment(app: string) {
    const tx = appRequest(app, connected(app)?.time ?? 0)
    const source = connected(app)?.feeRoute ?? 'sponsor'
    if (source === 'sponsor') tx.sponsoredBy = app + ' sponsor'
    const incompatible = source === 'usdc' && session.implementations.personal.name === 'Default'
    return { tx, source, fee: incompatible ? undefined : payerFor(tx, source) }
  }

  function sessionError(app: string) {
    const grant = connected(app)
    if (simulation || grant?.mode !== 'session') return 'Requires an active session key.'
    if (proposalsOnly(session.implementations.personal))
      return 'This account only allows apps to propose transactions for review.'
    const { tx, fee, source } = sessionPayment(app)
    if (!fee) return 'This key’s fee route is unavailable. Propose the transaction for review.'
    if (overDailyLimit(spentToday(app), tx.amount, fee.cost, grant.limit)) return 'This payment including network fees would exceed the app’s daily limit.'
    if (needsTwo(tx)) return 'This amount requires two signers. Propose the transaction for review.'
    return errorFor(tx, source)
  }

  function sessionFee(app: string) {
    const { fee } = sessionPayment(app)
    return fee ? feeLabel(fee) + ' · ' + fee.provider : 'Unavailable'
  }

  function runSession(app: string) {
    if (sessionError(app)) return false
    const { tx, fee } = sessionPayment(app)
    setSession({ ...session, scope: 'personal', activity: [{ ...tx, automated: true, fee }, ...activity] })
    return true
  }

  function stagedError(id: string, source?: FeeSource) {
    const tx = staged.find(item => item.id === id)
    if (!tx) return 'This request is no longer available.'
    if (tx.connectionTime !== undefined) {
      const connection = connected(tx.app)
      if (!connection) return 'This app connection has expired.'
      if (connection.mode === 'session' && overDailyLimit(spentToday(tx.app), tx.amount, payerFor(tx, tx.approvals?.length ? tx.source : source)?.cost ?? 0, connection.limit))
        return 'This payment including network fees would exceed the app’s daily limit.'
    }
    return errorFor(tx, tx.approvals?.length ? tx.source : source)
  }

  function resetApprovals(id: string) {
    setSession({ ...session, staged: queue.map(tx => tx.id === id ? { ...tx, approvals: [], quoteExpires: undefined } : tx) })
  }

  function signStaged(id: string, source?: FeeSource, signer?: string, quoteExpires?: number) {
    const tx = staged.find(item => item.id === id)
    if (!tx || stagedError(id, source) || (ownerOnly(tx) && signer !== ownerSigner.name)) return false
    const approvals = tx.approvals ?? []
    const expires = approvals.length && tx.quoteExpires ? tx.quoteExpires : quoteExpires
    if (expires && expires <= Date.now()) return false
    const fee = payerFor(tx, approvals.length ? tx.source : source)!
    if (needsTwo(tx) && approvals.length < 2) {
      const name = owner(tx) === 'treasury' ? (approvals.includes('You') ? 'Alice' : 'You') : signer
      if (!name || approvals.includes(name) || (owner(tx) !== 'treasury' && !access.signers.has(name))) return false
      const next = [...approvals, name]
      setSession({ ...session, staged: queue.map(item => item.id === id ? { ...tx, approvals: next, source: fee.source, quoteExpires: expires } : item) })
    } else {
      setSession({
        ...session, staged: queue.filter(item => item.id !== id),
        credits: tx.app === 'Venice' ? credits + tx.amount : credits,
        chat: tx.app === 'Venice' ? { ...session.chat, funded: true } : session.chat,
        activity: [{ ...tx, fee, privateApproval: isPrivate(policyTarget(tx)), time: Date.now() }, ...activity],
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
    if (tx.kind !== 'Receive' && needsTwo(tx)) return propose(tx, source)
    setSession({ ...session, activity: [{ ...tx, privateApproval: tx.kind !== 'Receive' && isPrivate(policyTarget(tx)), fee: payerFor(tx, source), time: Date.now() }, ...activity] })
    return true
  }

  // The browser can consume prepaid inference credits. It never holds tokens.
  const personalEth = accounts.find(a => a.id === 'personal')!.assets.find(a => a.symbol === 'ETH' && !a.network)!.amount
  const browser = session.chat
  const venicePayment = (amount: number) => ({
    kind: 'Send', symbol: 'USDC', network: 'Base', amount, recipient: 'Venice', app: 'Venice', account: 'personal',
  } as const)
  const veniceFee = (amount: number) => payerFor(venicePayment(amount))
  const baseFee = veniceFee(chatPlan.topUp)
  const reserve = baseFee?.symbol === 'USDC' || (!baseFee && defaultPayer('personal', 'Base') !== 'eth') ? baseTokenFee : 0
  const readChat = () => chatStatus(browser, credits, personalEth, policyNeedsTwo, Date.now(), baseUSDC, reserve)
  const chat = readChat()
  const [, refreshChat] = useState(0)
  useEffect(() => {
    if (!chat.active) return
    const midnight = new Date().setHours(24, 0, 0, 0)
    const timer = window.setTimeout(() => refreshChat(x => x + 1), Math.min(chat.expires, midnight) - Date.now() + 1)
    return () => clearTimeout(timer)
  }, [chat.active, chat.expires, chat.usageDay])

  function buyChatEth() {
    if (!chat.canBuy) return
    const receipt: Entry = { kind: 'Receive', symbol: 'ETH', from: 'Apple Pay', time: Date.now(),
      amount: chatPlan.purchase / chatPlan.ethPrice, account: 'personal' }
    setSession({ ...session, chat: { ...browser, purchased: true }, activity: [receipt, ...activity] })
  }

  function authorizeChat() {
    if (readChat().active) return
    const time = Date.now()
    setSession({ ...session, chat: { ...browser, created: time, revoked: 0,
      history: [{ action: 'Connected', time }, ...browser.history] } })
  }

  function revokeChat() {
    if (!readChat().active) return
    const time = Date.now()
    setSession({ ...session, chat: { ...browser, revoked: time,
      history: [{ action: 'Revoked', time }, ...browser.history] } })
  }

  function bridgeChat() {
    if (readChat().stage !== 'bridge' || chat.bridgeError) return
    setSession({ ...session, activity: [...bridgeEntries(Date.now(), isPrivate('personal'), chat.bridgeUsd), ...activity] })
  }

  function fundChat() {
    if (readChat().stage === 'topup' && !chat.bridgeError) topUp(chatPlan.topUp)
  }

  function sendChat() {
    const current = readChat()
    if (current.stage !== 'ready' || current.blocked) {
      refreshChat(x => x + 1)
      return false
    }
    setLogin({ ...login, credits: Number((credits - chatPlan.messageCost).toFixed(2)),
      chat: { ...browser, messages: current.messages + 1, usageDay: current.usageDay } })
    return true
  }

  function topUp(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0 || amount > baseUSDC) return false
    const tx = venicePayment(amount)
    const fee = payerFor(tx)
    if (!fee) return false
    if (needsTwo(tx)) {
      return propose(tx, fee.source)
    }
    setSession({ ...session, chat: { ...browser, funded: true }, credits: credits + amount,
      activity: [{ ...tx, fee, privateApproval: isPrivate('base'), time: Date.now() }, ...activity] })
    return true
  }

  // A direct request requires the full authorization, but only the quoted cost settles.
  const canPayCloudflare = baseUSDC >= cloudflarePlan.max
  const cloudflareBridgeError = canPayCloudflare ? '' : bridgeStatus(
    cloudflarePlan.bridge, personalEth, policyNeedsTwo('personal', cloudflarePlan.bridge),
  ).bridgeError

  function bridgeCloudflare() {
    if (simulation || canPayCloudflare || cloudflareBridgeError) return false
    const entries = bridgeEntries(Date.now(), isPrivate('personal'), cloudflarePlan.bridge)
    setSession({ ...session, activity: [...entries, ...activity] })
    return true
  }

  function payCloudflare() {
    if (simulation || !canPayCloudflare || baseNeedsTwo(cloudflarePlan.max)) return false
    const payment: Entry = {
      kind: 'Send', symbol: 'USDC', network: 'Base', amount: cloudflarePlan.cost,
      recipient: 'Cloudflare', app: 'Cloudflare', account: 'personal', privateApproval: isPrivate('base'), time: Date.now(),
    }
    setSession({ ...session, activity: [payment, ...activity] })
    return true
  }

  return {
    assignments, assignPolicy, protectNotes, threshold, guardians, privateTotal, privateNotes, personalTotal,
    ownerOnly, isPrivate, needsTwo, baseNeedsTwo,
    setProtectNotes: (protectNotes: boolean) => setSession({ ...session, protectNotes }),
    setThreshold: (threshold: number) => updatePolicy({ threshold }),
    setGuardians: (guardians: string[]) => updatePolicy({ guardians }),
    scope, accountId, accounts, combinedTotal, account, total: account.total, assets: account.assets,
    implementations: session.implementations,
    personalTarget: session.personalTarget,
    implementationTarget: accountId === 'personal' ? session.personalTarget : accountId,
    selectImplementationNetwork: (chain: string) => {
      const target = personalTarget(chain)
      if (session.personalTarget === target) return
      setSession({
        ...session, personalTarget: target,
        implementations: { ...session.implementations, [target]: session.implementations[target] ?? { name: 'Default', authority: 'original', extensions: [] } },
        assignments: { ...assignments, [target]: assignments[target] ?? { preset: 'Default Policy' } },
      })
    },
    setImplementation: (target: Target, value: Implementation) => {
      const next = normalizeImplementation(target, value, session.implementations[target])
      if (!canKeepPolicy(next, assignments[target])) return
      setSession({
        ...session, implementations: { ...session.implementations, [target]: next },
        staged: queue.map(tx => policyTarget(tx) === target ? { ...tx, approvals: [] } : tx),
      })
    },
    selectAccount: (scope: Scope) => setSession({ ...session, scope }),
    simulation, exitSimulation, activity: entries, feesFor, payerFor, defaultPayer, veniceFee,
    policyChanges: session.policyChanges, sponsorshipChanges: session.sponsorshipChanges,
    sponsorships, sponsoredFees, personalFees: () => personalFeeHistory(activity),
    saveSponsorship: (grant: Sponsorship) => changeSponsorship(grant.address, grant),
    removeSponsorship: (address: string) => changeSponsorship(address),
    feePreferences,
    setFeePreferences: (id: FeeAccount, changes: Partial<FeePreferences>) =>
      setSession({ ...session, preferences: { ...preferences, [id]: { ...feePreferences(id), ...changes } } }),
    showUnverified: session.showUnverified === true,
    setShowUnverified: (showUnverified: boolean) => setSession({ ...session, showUnverified }),
    access, staged, pendingApps, openAppProposal, pendingProposal, stageProtocol, stagedError, signStaged, rejectStaged, resetApprovals, spentToday,
    chat, buyChatEth, authorizeChat, revokeChat, bridgeChat, fundChat, sendChat,
    payCloudflare, bridgeCloudflare, cloudflareBridgeError,
    confirm, credits, baseUSDC, loginUSDC, topUp, sessionError, sessionFee, runSession,
    logout: () => {
      if (simulation) return exitSimulation()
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
