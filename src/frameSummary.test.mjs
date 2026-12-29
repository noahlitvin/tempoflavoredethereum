import assert from 'node:assert/strict'
import test from 'node:test'
import { frameResults } from './frames.ts'
import { describeTransaction } from './frameSummary.ts'

const sender = '0x' + 'a'.repeat(40)
const recipient = '0x' + 'b'.repeat(40)
const payer = '0x' + 'c'.repeat(40)
const call = { mode: 2, flags: 0, target: recipient, value: '0x1' }
const receipt = status => ({ status, logs: [] })
const inputs = {
  sender, payer: sender, fee: 0n, transfers: [], pending: false,
  results: frameResults([{ mode: 3 }, { mode: 1 }, call], [1, 1, 1].map(receipt)),
}

test('uses confirmed ETH transfer amounts and distinguishes a sponsor from the sender', () => {
  const topics = ['', sender, recipient]
  const input = { ...inputs, payer, fee: 100000000000000n, transfers: [{ topics, data: '0x3b9aca00' }] }
  const text = describeTransaction(input, false)
  assert.equal(text, '0xaaaa…aaaa sent 1 gwei to 0xbbbb…bbbb. 0xcccc…cccc sponsored the 0.0001 ETH fee.')
  assert.match(describeTransaction(input, true), /1 proof and 1 verification check passed/)
  assert.match(describeTransaction({ ...input, payer: sender.toUpperCase() }, false), /The sender paid/)
})

test('a call value alone does not establish a transfer or a sponsor', () => {
  const text = describeTransaction({ ...inputs, payer: undefined, fee: 1n }, false)
  assert.match(text, /successfully called 0xbbbb…bbbb/)
  assert.match(text, /0.000000001 gwei/)
  assert.doesNotMatch(text, /sent|sponsored|sender paid/)
})

test('pending or incomplete receipts never imply completed calls in an unresolved batch', () => {
  const pending = describeTransaction({ ...inputs, pending: true }, true)
  assert.match(pending, /pending/)
  assert.doesNotMatch(pending, /sent|paid|successful|passed/)
  const results = frameResults([{ ...call, flags: 4 }, call], [receipt(1)])
  const text = describeTransaction({ ...inputs, results }, false)
  assert.match(text, /unavailable/)
  assert.doesNotMatch(text, /sent|success|succeeded/)
})

test('identifies rolled back and skipped frames separately from successful calls', () => {
  const results = frameResults([{ ...call, flags: 4 }, { ...call, flags: 4 }, call], [1, 0, 2].map(receipt))
  const text = describeTransaction({ ...inputs, results }, true)
  assert.match(text, /Frame 1 failed, so batch 1 was rolled back/)
  assert.match(text, /One frame was skipped/)
  assert.doesNotMatch(text, /sent|success|succeeded/)
})

test('an independent call remains successful after another batch fails', () => {
  const results = frameResults([{ ...call, target: null }, { ...call, flags: 4 }, call], [1, 1, 0].map(receipt))
  const text = describeTransaction({ ...inputs, results }, false)
  assert.match(text, /Frame 2 failed/)
  assert.match(text, /successfully called 0xaaaa…aaaa/)
  assert.doesNotMatch(text, /0xbbbb…bbbb/)
})

test('handles missing frames and summarizes a large transfer list without copying raw logs', () => {
  assert.match(describeTransaction({ ...inputs, results: [] }, false), /unavailable/)
  const transfers = Array(300).fill({ topics: ['', sender, recipient], data: '0x1' })
  const text = describeTransaction({ ...inputs, transfers }, false)
  assert.match(text, /300 ETH transfers/)
  assert.ok(text.length < 100)
})
