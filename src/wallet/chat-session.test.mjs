import test from 'node:test'
import assert from 'node:assert/strict'
import { bridgeEntries, chatPlan, chatStatus, initialChat } from './chat-session.ts'
import { holdings } from './accounts.ts'

const now = new Date(2026, 11, 22, 12).getTime()
const authorized = { ...initialChat, created: now }
const status = (key, credits = 0) => chatStatus(key, credits, 1, false, now, 5)

test('browser authorization, bridge and inference credits have separate lifetimes', () => {
  assert.equal(status(initialChat).stage, 'authorize')
  assert.equal(status(authorized).stage, 'bridge')
  assert.equal(chatStatus(authorized, 0, 0, false, now, 10).stage, 'topup')
  const funded = { ...authorized, funded: true }
  assert.equal(status(funded, 10).stage, 'ready')
  assert.ok(status(funded, 0).blocked)
  assert.equal(status({ ...funded, revoked: now }, 10).stage, 'authorize')
  assert.equal(chatStatus(funded, 10, 1, false, status(funded).expires, 5).active, false)
})

test('bridge covers only the USDC shortfall for the Venice top-up and its Base network fee', () => {
  const quote = (balance, reserve) => chatStatus(authorized, 0, 1, false, now, balance, reserve)
  assert.equal(quote(5).bridgeUsd, 5)
  assert.equal(quote(5, 0.02).bridgeUsd, 5.02)
  assert.equal(quote(10).stage, 'topup')
  assert.equal(quote(10, 0.02).stage, 'bridge')
  assert.equal(quote(10.01, 0.02).bridgeUsd, 0.01)
  assert.equal(quote(10.02, 0.02).stage, 'topup')
  assert.equal(quote(12, 0.02).bridgeUsd, 0)
})

test('inference cap survives reauthorization and resets at local midnight', () => {
  const funded = { ...authorized, funded: true, messages: 1000, usageDay: status(authorized).usageDay }
  const renewed = { ...funded, created: now + 100 }
  assert.match(chatStatus(renewed, 1, 0, false, now + 100, 5).blocked, /Daily/)
  assert.equal(status({ ...funded, messages: 999 }, 1).blocked, '')
  assert.equal(chatStatus(renewed, 1, 0, false, now + 86_400_000, 5).spent, 0)
})

test('bridge respects the logged-in account balance and signer policy without a separate fee payer', () => {
  assert.ok(chatStatus(authorized, 0, 0, false, now, 5).bridgeError)
  assert.ok(chatStatus(authorized, 0, 1, true, now, 5).bridgeError)
  const ledger = [{ kind: 'Receive', symbol: 'ETH', amount: 1, time: now }, ...bridgeEntries(now, true, status(authorized).bridgeUsd)]
  const eth = holdings('personal', ledger).find(a => a.symbol === 'ETH' && !a.network)
  assert.equal(((1 - eth.amount) * chatPlan.ethPrice).toFixed(2), '5.12')
  assert.equal(ledger[2].fee.payer, 'personal')
  assert.equal(ledger[1].amount, 5)
  assert.equal(ledger[1].network, 'Base')
})
