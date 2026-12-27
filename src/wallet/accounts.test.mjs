import test from 'node:test'
import assert from 'node:assert/strict'
import {
  accountIds, accountInfo, chooseFee, defaultFees, personalFeeHistory, coveredFee, sponsorshipUsage,
  initialActivity, initialGrants, overDailyLimit, feeOptions, holdings, otherAccounts, feeProvider,
  feeLabel, sponsorName, sponsorshipSpent, baseTokenFee,
} from './accounts.ts'
import { initialImplementations } from './implementations.ts'
import { sampleActivity } from './wallet-data.ts'

const entries = [...sampleActivity(), ...otherAccounts(0)]
const accounts = accountIds.map(id => ({ ...accountInfo[id], id, assets: holdings(id, entries) }))
const send = { kind: 'Send', symbol: 'USDC', amount: 1, recipient: 'alice.eth' }
const sources = (...args) => feeOptions(...args).map(fee => fee.source)

test('a new wallet starts with one Treasury Safe fee even just after the month rolls over', () => {
  const now = new Date(2027, 0, 1, 0, 5)
  const activity = initialActivity(now)
  const { sponsorships, sponsoredFees } = sponsorshipUsage(initialGrants, activity, now)
  assert.equal(sponsoredFees.length, 1)
  assert.equal(sponsoredFees[0].address, accountInfo.treasury.address)
  assert.equal(sponsoredFees[0].eth, activity.find(tx => tx.sponsoredFor).amount)
  assert.equal(sponsorships[0].spent, 0.04)
  const eth = holdings('personal', activity).find(t => t.symbol === 'ETH' && !t.network)
  assert.equal(Math.round((accounts[0].assets[0].amount - eth.amount) * eth.price * 100), 4)
})

test('personal fees include ETH and USDC charges and exclude sponsorships in either direction', () => {
  const now = new Date(2026, 11, 24)
  const ledger = [
    ...initialActivity(now),
    { ...send, account: 'treasury', time: +now, fee: { payer: 'personal', cost: 1 } },
    { ...send, time: +now, fee: { payer: 'sponsor', cost: 0 } },
  ]
  const { spent, payments } = personalFeeHistory(ledger, now)
  assert.equal(spent, 0.17)
  assert.deepEqual(payments.map(p => p.symbol), ['USDC', 'ETH'])
  assert.equal(personalFeeHistory(ledger, new Date(2027, 0, 1)).spent, 0)
})

test('Venice requires a funded Base route and reserves the fee in addition to the top-up', () => {
  assert.deepEqual(sources(send, accounts), ['usdc', 'eth'])
  const base = { ...send, network: 'Base', app: 'Venice' }
  assert.deepEqual(sources(base, accounts), ['usdc'])
  assert.deepEqual(sources({ ...base, amount: 5 - baseTokenFee }, accounts), ['usdc'])
  assert.deepEqual(sources({ ...base, amount: 5 }, accounts), [])
  assert.deepEqual(sources(base, accounts, defaultFees, [], initialImplementations.personal), [])
  assert.equal(chooseFee(feeOptions(base, accounts), 'eth'), undefined)
  assert.deepEqual(sources({ ...send, account: 'treasury' }, accounts), ['usdc'])
})

test('only an explicit offer on a supported route can cover an app request', () => {
  const app = { ...send, app: 'CoW Swap' }
  assert.deepEqual(sources(app, accounts), ['usdc', 'eth'])
  const offered = { ...app, sponsoredBy: 'Demo sponsor' }
  assert.deepEqual(sources(offered, accounts), ['sponsor', 'usdc', 'eth'])
  const [fee] = feeOptions(offered, accounts)
  assert.equal(fee.networkPayer, offered.sponsoredBy)
  assert.equal(fee.cost, 0)
  assert.equal(fee.networkCost, 0.04)
  assert.deepEqual(sources(offered, accounts, { ...defaultFees, token: 'eth', allowSponsor: false }), ['eth', 'usdc'])
  assert.equal(chooseFee(feeOptions(app, accounts), 'sponsor'), undefined)
  assert.deepEqual(sources(offered, accounts, defaultFees, [], { ...initialImplementations.personal, name: 'Custom' }), ['eth'])
})

test('a signed CoW order has no separate network charge regardless of token preferences', () => {
  const order = { kind: 'Swap', app: 'CoW Swap', symbol: 'USDC', amount: 500, toSymbol: 'ETH', toAmount: 0.15625 }
  const options = feeOptions(order, accounts, { ...defaultFees, automatic: false, allowSponsor: false })
  assert.deepEqual(options.map(fee => fee.source), ['included'])
  for (const source of ['automatic', 'eth', 'usdc']) {
    const fee = chooseFee(options, source)
    assert.equal(fee.payer, 'solver')
    assert.equal(fee.maxAmount, 0)
    assert.equal(feeLabel(fee), 'Included in quote')
  }
  assert.deepEqual(sources({ ...order, app: 'LlamaSwap' }, accounts), ['usdc', 'eth'])
  assert.deepEqual(sources({ ...order, symbol: 'ETH', amount: 1, toSymbol: 'USDC' }, accounts), ['usdc', 'eth'])
})

test('USDC quotes bind provider, implementation, network, price and maximum charge', () => {
  const [frames] = feeOptions(send, accounts)
  assert.equal(frames.provider, 'Frames sponsor')
  assert.match(frames.route, /Private.*8141/)
  const [safe] = feeOptions({ ...send, account: 'treasury' }, accounts)
  const [base] = feeOptions({ ...send, network: 'Base' }, accounts)
  assert.equal(safe.provider, 'Pimlico')
  assert.equal(base.provider, 'Circle')
  assert.equal(base.markup, 10)
  assert.equal(base.amount, baseTokenFee)
  for (const fee of [safe, base]) {
    assert.match(fee.route, /Bundler.*0\.7/)
    assert.equal(fee.amount, fee.maxAmount)
    assert.equal(fee.ethPrice, accounts[0].assets[0].price)
    assert.equal(Number((fee.networkCost * (1 + fee.markup / 100)).toFixed(6)), fee.amount)
    assert.ok(fee.validFor > 0)
  }
  for (const name of ['Kernel', 'Ambire', 'MetaMask DeleGator']) {
    const wallet = { ...initialImplementations.personal, name }
    assert.equal(feeProvider(wallet), 'Pimlico')
    assert.equal(feeProvider(wallet, 'Base'), 'Circle')
  }
  for (const name of ['Safe', 'Custom']) {
    const wallet = { ...initialImplementations.personal, name }
    assert.equal(feeProvider(wallet), undefined)
    assert.equal(feeProvider(wallet, 'Base'), undefined)
    assert.equal(chooseFee(feeOptions(send, accounts, defaultFees, [], wallet), 'usdc'), undefined)
  }
  assert.equal(feeProvider({ ...initialImplementations.base, authority: 'retired' }, 'Base'), undefined)
})

test('session limits include the quoted network fee and allow exact spends', () => {
  assert.equal(overDailyLimit(0, 5, 0.05, 5), true)
  assert.equal(overDailyLimit(5.05, 5, 0.05, 10.10), false)
  assert.equal(overDailyLimit(5.05, 5, 0.05, 10.09), true)
})

test('sponsoring a Safe charges only mainnet ETH and respects monthly budgets', () => {
  const tx = { ...send, account: 'treasury' }
  const grant = { ...initialGrants[0], limit: 0.04, spent: 0 }
  const fee = chooseFee(feeOptions(tx, accounts, defaultFees, [grant]), 'automatic')
  assert.equal(fee.source, 'covered')
  assert.equal(fee.payer, 'personal')
  assert.equal(fee.networkPayer, sponsorName)
  assert.equal(fee.maxAmount, fee.amount)
  assert.equal(coveredFee({ ...grant, maxFeeEth: fee.amount / 2 }, accounts, 0.04), undefined)
  assert.equal(coveredFee({ ...grant, maxFeeEth: fee.amount }, accounts, 0.04).amount, fee.amount)
  assert.equal(coveredFee({ ...grant, active: false }, accounts, 0.04), undefined)
  assert.equal(coveredFee(grant, [], 0.04), undefined)
  assert.deepEqual(sources({ ...tx, network: 'Base' }, accounts, defaultFees, [grant]), [])
  const now = new Date(2026, 11, 4)
  const paid = { ...tx, time: now.getTime(), fee }
  const ledger = [...entries, paid]
  const eth = holdings('personal', ledger).find(t => t.symbol === 'ETH' && !t.network)
  assert.equal(eth.amount, Number((accounts[0].assets[0].amount - fee.amount).toFixed(8)))
  const { sponsorships, sponsoredFees } = sponsorshipUsage([grant], ledger, now)
  assert.equal(sponsoredFees.length, 1)
  assert.equal(sponsorships[0].spent, 0.04)
  const removed = sponsorshipUsage([], ledger, now)
  assert.equal(sponsorshipSpent(removed.sponsoredFees, grant.address, now), 0.04)
  assert.deepEqual(sources(tx, accounts, defaultFees, sponsorships), ['usdc'])
  assert.equal(sponsorshipUsage([grant], ledger, new Date(2027, 0, 1)).sponsorships[0].spent, 0)
})

test('a USDC override debits only the sending account including its fee', () => {
  const options = feeOptions(send, accounts)
  assert.equal(chooseFee(options, 'automatic').source, 'usdc')
  const fee = chooseFee(options, 'usdc')
  const balance = (id, ledger) => holdings(id, ledger).find(t => t.symbol === 'USDC' && !t.network).amount
  const after = [...entries, { ...send, fee }]
  const expected = balance('personal', entries) - send.amount - fee.amount
  assert.equal(balance('personal', after), Number(expected.toFixed(6)))
  assert.equal(balance('treasury', after), balance('treasury', entries))
})
