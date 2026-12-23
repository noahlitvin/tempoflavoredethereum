import test from 'node:test'
import assert from 'node:assert/strict'
import { bridgeEntry, chatPlan, chatStatus, initialChat } from './chat-session.ts'
import { holdings } from './accounts.ts'

const now = new Date(2026, 11, 22, 12).getTime()
const authorized = { ...initialChat, created: now }
const status = (key, credits = 0) => chatStatus(key, credits, 1, false, now)

test('browser authorization, bridge and inference credits have separate lifetimes', () => {
  assert.equal(status(initialChat).stage, 'authorize')
  assert.equal(status(authorized).stage, 'bridge')
  assert.equal(status({ ...authorized, usdc: 10 }).stage, 'topup')
  const funded = { ...authorized, funded: true }
  assert.equal(status(funded, 10).stage, 'ready')
  assert.ok(status(funded, 0).blocked)
  assert.equal(status({ ...funded, revoked: now }, 10).stage, 'authorize')
  assert.equal(chatStatus(funded, 10, 1, false, status(funded).expires).active, false)
})

test('inference cap survives reauthorization and resets at local midnight', () => {
  const funded = { ...authorized, funded: true, messages: 1000, usageDay: status(authorized).usageDay }
  const renewed = { ...funded, created: now + 100 }
  assert.match(chatStatus(renewed, 1, 0, false, now + 100).blocked, /Daily/)
  assert.equal(status({ ...funded, messages: 999 }, 1).blocked, '')
  assert.equal(chatStatus(renewed, 1, 0, false, now + 86_400_000).spent, 0)
})

test('bridge respects the logged-in account balance and signer policy without a separate fee payer', () => {
  assert.ok(chatStatus(authorized, 0, 0, false, now).bridgeError)
  assert.ok(chatStatus(authorized, 0, 1, true, now).bridgeError)
  const ledger = [{ kind: 'Receive', symbol: 'ETH', amount: 1, time: now }, bridgeEntry(now, true)]
  const eth = holdings('personal', ledger).find(a => a.symbol === 'ETH' && !a.network)
  assert.equal(((1 - eth.amount) * chatPlan.ethPrice).toFixed(2), '10.37')
  assert.equal(ledger[1].fee.payer, 'personal')
})
