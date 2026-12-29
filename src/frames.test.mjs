import assert from 'node:assert/strict'
import test from 'node:test'
import { approvalScope, frameResults, isFrameTransaction, proofName } from './frames.ts'

const frame = (mode, flags = '0x0') => ({
  mode, flags, executionGas: '0x7530', stateGas: '0x0', value: '0x0', data: '0x',
})
const receipt = (status) => ({ status, logs: [] })

test('detects type 6 even without the payload, and frames when the type is absent', () => {
  assert.ok(isFrameTransaction({ type: '0x6' }))
  assert.ok(isFrameTransaction({ type: '0x06', frames: [] }))
  assert.ok(isFrameTransaction({ frames: [frame(1)] }))
  assert.equal(isFrameTransaction({ type: '0x2', frames: [] }), false)
  assert.equal(isFrameTransaction({ to: null }), false)
})

test('recognizes Hegota verifiers by full address and decodes approval scope separately from batching', () => {
  assert.equal(proofName('0x00000000000000000000000000000000000081A1'), 'secp256k1')
  assert.equal(proofName('0x00000000000000000000000000000000000081a3'), 'leanSPHINCS')
  assert.equal(proofName('0x10000000000000000000000000000000000081a3'), 'Custom verifier')
  assert.equal(proofName(null), 'Custom verifier')
  assert.deepEqual(['0x4', '0x1', 2, '0x3'].map(approvalScope), [
    'None', 'Payment', 'Execution', 'Payment and execution',
  ])
})

test('matches results by index and tolerates pending, partial and unknown receipts', () => {
  const frames = [frame('0x3'), frame('0x1'), frame('0x2'), frame('0x0'), frame('0xff')]
  const pending = frameResults(frames, null)
  assert.deepEqual(pending.map(r => r.mode), ['Proof', 'Verify', 'Sender', 'Default', 'Unknown'])
  assert.ok(pending.every(r => r.status === 'Unknown' && r.receipt === undefined && !r.batch))
  const results = frameResults(frames, [receipt(1), null, receipt('0x0'), receipt('0xff')])
  assert.deepEqual(results.map(r => r.status), ['Success', 'Unknown', 'Failed', 'Unknown', 'Unknown'])
})

test('Hegota block 0x19dea, tx 0x39fa9d89…4437 rolls back successful calls in a failed batch', () => {
  const frames = [
    frame('0x3'), frame('0x1', '0x3'), frame('0x2', '0x4'), frame('0x2', '0x4'), frame('0x2'),
  ]
  const receipts = ['0x1', '0x1', '0x1', '0x0', '0x2'].map(receipt)
  const results = frameResults(frames, receipts)
  assert.deepEqual(results.map(r => r.status), ['Success', 'Success', 'Rolled back', 'Failed', 'Skipped'])
  assert.deepEqual(results.map(r => r.batch), [undefined, undefined, 1, 1, 1])
  assert.equal(results[2].receipt.status, '0x1')
})

test('includes the unflagged terminator and confines rollback to its own batch', () => {
  const frames = [4, 0, 4, 0, 0].map(flags => frame(2, flags))
  const results = frameResults(frames, [1, 1, 1, 0, 1].map(receipt))
  assert.deepEqual(results.map(r => r.batch), [1, 1, 2, 2, undefined])
  assert.deepEqual(results.map(r => r.status), ['Success', 'Success', 'Rolled back', 'Failed', 'Success'])
})

test('derives missing frame gas totals only when both dimensions are known', () => {
  const receipts = [
    { ...receipt(1), executionGasUsed: '0x3bce', stateGasUsed: '0x813e4' },
    { ...receipt(1), gasUsed: '0x0' },
    { ...receipt(1), executionGasUsed: '0x100' },
  ]
  const results = frameResults([frame(0), frame(1), frame(2)], receipts)
  assert.deepEqual(results.map(r => r.receipt.gasUsed), ['0x84fb2', '0x0', undefined])
  assert.equal(receipts[0].gasUsed, undefined)
})
