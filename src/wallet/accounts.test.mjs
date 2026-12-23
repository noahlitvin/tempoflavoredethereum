import test from 'node:test'
import assert from 'node:assert/strict'
import { accountIds, accountInfo, chooseFee, defaultPolicy, feeOptions, holdings, otherAccounts } from './accounts.ts'
import { sampleActivity } from './wallet-data.ts'

const entries = [...sampleActivity(), ...otherAccounts(0)]
const accounts = accountIds.map(id => ({ ...accountInfo[id], id, assets: holdings(id, entries) }))
const send = { kind: 'Send', symbol: 'USDC', amount: 1, recipient: 'alice.eth' }
const sources = (...args) => feeOptions(...args).map(fee => fee.source)

test('fee priority uses sponsorship and only funded assets on the right network', () => {
  assert.deepEqual(sources(send, accounts, defaultPolicy, 0), ['reserve', 'eth', 'usdc'])
  const base = { ...send, network: 'Base' }
  assert.deepEqual(sources(base, accounts, defaultPolicy, 0), ['reserve', 'usdc'])
  assert.deepEqual(sources({ ...base, app: 'Venice' }, accounts, defaultPolicy, 0), ['sponsor', 'reserve', 'usdc'])
  assert.deepEqual(sources({ ...base, amount: 5 }, accounts, { ...defaultPolicy, base: false }, 0), [])
  assert.deepEqual(sources({ ...send, account: 'treasury' }, accounts, defaultPolicy, 0), ['usdc'])
  assert.deepEqual(sources({ ...send, account: 'treasury' }, accounts, { ...defaultPolicy, treasury: true }, 0), ['reserve', 'usdc'])
})

test('automated session fees stop at the shared daily cap and never fall back to sender funds', () => {
  const policy = { ...defaultPolicy, agents: true }
  assert.deepEqual(sources(send, accounts, defaultPolicy, 0, true), [])
  assert.deepEqual(sources(send, accounts, policy, 1.96, true), ['reserve'])
  assert.deepEqual(sources(send, accounts, policy, 1.97, true), [])
  assert.deepEqual(sources(send, accounts, { ...policy, mainnet: false }, 0, true), [])
  const delegated = feeOptions(send, accounts, policy, 0, true, true)
  assert.equal(chooseFee(delegated, 'automatic'), undefined)
  assert.equal(chooseFee(delegated, 'reserve').payer, 'fees')
})

test('a Base transfer charges principal and fee once to the selected accounts', () => {
  const tx = { ...send, network: 'Base' }
  const [reserve, own] = feeOptions(tx, accounts, defaultPolicy, 0)
  const balance = (id, fee) => holdings(id, [...entries, { ...tx, fee }]).find(t => t.symbol === 'USDC' && t.network === 'Base').amount
  assert.equal(balance('personal', reserve), 4)
  assert.equal(balance('fees', reserve), 18 - reserve.amount)
  assert.equal(balance('personal', own), 4 - own.amount)
  assert.equal(balance('fees', own), 18)
})

test('privacy-aware fees skip a shared payer until explicitly selected', () => {
  const options = (tx, policy = defaultPolicy) => feeOptions(tx, accounts, policy, 0, false, true)
  assert.equal(chooseFee(options(send), 'automatic').source, 'eth')
  assert.equal(chooseFee(options(send), 'reserve').source, 'reserve')
  assert.equal(chooseFee(options(send, { ...defaultPolicy, privacy: false }), 'automatic').source, 'reserve')
  const base = { ...send, network: 'Base' }
  assert.equal(chooseFee(options(base), 'automatic').source, 'usdc')
  assert.equal(chooseFee(options({ ...base, app: 'Venice' }), 'automatic').source, 'sponsor')
  const fullBalance = options({ ...base, amount: 5 })
  assert.equal(chooseFee(fullBalance, 'automatic'), undefined)
  assert.equal(chooseFee(fullBalance, 'reserve').payer, 'fees')
  assert.equal(chooseFee(options(base, { ...defaultPolicy, base: false }), 'reserve'), undefined)
})
