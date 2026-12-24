import test from 'node:test'
import assert from 'node:assert/strict'
import { accountIds, accountInfo, chooseFee, defaultFees, personalFeeHistory, coveredFee, sponsorshipUsage, initialActivity, initialGrants, overDailyLimit, feeOptions, holdings, otherAccounts } from './accounts.ts'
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

test('automatic fees use sponsorship or the sender’s assets on the same network', () => {
  assert.deepEqual(sources(send, accounts), ['usdc', 'eth'])
  const base = { ...send, network: 'Base' }
  assert.deepEqual(sources(base, accounts), ['usdc'])
  assert.deepEqual(sources({ ...base, app: 'Venice' }, accounts), ['sponsor', 'usdc'])
  assert.deepEqual(sources({ ...base, amount: 5 }, accounts), [])
  assert.deepEqual(sources({ ...send, account: 'treasury' }, accounts), ['usdc'])
})

test('automatic honors the preferred token and can exclude app sponsors', () => {
  const swap = { ...send, app: 'CoW Swap' }
  assert.deepEqual(sources(swap, accounts), ['sponsor', 'usdc', 'eth'])
  assert.deepEqual(sources(swap, accounts, { ...defaultFees, token: 'eth', allowSponsor: false }), ['eth', 'usdc'])
  assert.equal(chooseFee(feeOptions({ ...send, network: 'Base' }, accounts), 'eth'), undefined)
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
