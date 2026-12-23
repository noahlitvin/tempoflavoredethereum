import test from 'node:test'
import assert from 'node:assert/strict'
import { accountIds, accountInfo, chooseFee, defaultPolicy, feeOptions, holdings, otherAccounts } from './accounts.ts'
import { sampleActivity } from './wallet-data.ts'

const entries = [...sampleActivity(), ...otherAccounts(0)]
const accounts = accountIds.map(id => ({ ...accountInfo[id], id, assets: holdings(id, entries) }))
const send = { kind: 'Send', symbol: 'USDC', amount: 1, recipient: 'alice.eth' }
const sources = (...args) => feeOptions(...args).map(fee => fee.source)

test('automatic fees use sponsorship or the sender’s assets on the same network', () => {
  assert.deepEqual(sources(send, accounts, defaultPolicy, 0), ['eth', 'usdc'])
  const base = { ...send, network: 'Base' }
  assert.deepEqual(sources(base, accounts, defaultPolicy, 0), ['usdc'])
  assert.deepEqual(sources({ ...base, app: 'Venice' }, accounts, defaultPolicy, 0), ['sponsor', 'usdc'])
  assert.deepEqual(sources({ ...base, amount: 5 }, accounts, defaultPolicy, 0), [])
  assert.deepEqual(sources({ ...send, account: 'treasury' }, accounts, defaultPolicy, 0), ['usdc'])
})

test('the daily automated fee cap and opt-in apply only to session payments', () => {
  assert.deepEqual(sources(send, accounts, defaultPolicy, 0, true), [])
  const policy = { agents: true, limit: 2 }
  assert.deepEqual(sources(send, accounts, policy, 1.96, true), ['eth'])
  assert.deepEqual(sources(send, accounts, policy, 2, true), [])
  assert.deepEqual(sources(send, accounts, policy, 2), ['eth', 'usdc'])
})

test('a USDC override debits only the sending account including its fee', () => {
  const options = feeOptions(send, accounts, defaultPolicy, 0)
  assert.equal(chooseFee(options, 'automatic').source, 'eth')
  const fee = chooseFee(options, 'usdc')
  const balance = (id, ledger) => holdings(id, ledger).find(t => t.symbol === 'USDC' && !t.network).amount
  const after = [...entries, { ...send, fee }]
  assert.equal(balance('personal', after), balance('personal', entries) - 1 - fee.amount)
  assert.equal(balance('treasury', after), balance('treasury', entries))
})
