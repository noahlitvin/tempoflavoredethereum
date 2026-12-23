import assert from 'node:assert/strict'
import test from 'node:test'
import { expiredKeys } from './expired-keys.ts'

const day = 86_400_000
const app = (action, time, name = 'Codex') => ({ name, action, time: time * day })
const chat = (action, time) => ({ action, time: time * day })
const demo = (changes, history = [], signerChanges = []) => ({
  access: { changes, signerChanges }, chat: { history },
})

test('limit edits leave the original deadline intact and active keys stay out', () => {
  const keys = demo([
    app('Connected', 1), app('Connected', 2, 'Amp'), app('Limit changed', 4),
  ])
  assert.deepEqual(expiredKeys(keys, 31 * day - 1), [])
  assert.deepEqual(expiredKeys(keys, 31 * day), [
    { name: 'Codex', detail: 'Expired', time: 31 * day },
  ])
})

test('each grant ends once across replacements, revocations and later reconnections', () => {
  const keys = demo([
    app('Connected', 1), app('Connected', 5), app('Revoked', 8),
    app('Connected', 10), app('Connected', 42), app('Revoked', 80),
  ])
  assert.deepEqual(expiredKeys(keys, 81 * day), [
    { name: 'Codex', detail: 'Expired', time: 72 * day },
    { name: 'Codex', detail: 'Expired', time: 40 * day },
    { name: 'Codex', detail: 'Revoked', time: 8 * day },
    { name: 'Codex', detail: 'Replaced', time: 5 * day },
  ])
})

test('chat, apps and removed signers interleave by end time, preserving newer active keys', () => {
  const history = Object.freeze([
    chat('Connected', 50), chat('Revoked', 44), chat('Connected', 42), chat('Connected', 1),
  ])
  const keys = demo([app('Connected', 8), app('Revoked', 37)], history, [
    { name: 'Ledger', action: 'Removed', time: 40 * day },
    { name: 'Ledger', action: 'Added', time: 45 * day },
  ])
  assert.deepEqual(expiredKeys(keys, 51 * day), [
    { name: 'Terminal Chat', detail: 'Revoked', time: 44 * day },
    { name: 'Ledger', detail: 'Removed', time: 40 * day },
    { name: 'Codex', detail: 'Revoked', time: 37 * day },
    { name: 'Terminal Chat', detail: 'Expired', time: 31 * day },
  ])
})
