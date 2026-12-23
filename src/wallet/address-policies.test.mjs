import assert from 'node:assert/strict'
import test from 'node:test'
import { requiresTwo, restorePolicies, validPolicyId } from './address-policies.ts'

test('Default Policy uses the configured boundary, other presets use fixed approval counts', () => {
  assert.equal(requiresTwo('Default Policy', 499.99, 500), false)
  assert.equal(requiresTwo('Default Policy', 500, 500), true)
  assert.equal(requiresTwo('Default Policy', 500, 750), false)
  assert.equal(requiresTwo('Vault', 1, 500), true)
  assert.equal(requiresTwo('2 of 3', 1, 500), true)
  assert.equal(requiresTwo('Single signer', 750, 500), false)
})

test('old tabs keep independent addresses and cannot overwrite the shared Safe threshold', () => {
  assert.equal(restorePolicies().meridian.preset, 'Default Policy')
  assert.equal(restorePolicies(undefined, true, false).meridian.preset, 'Single signer')
  assert.equal(restorePolicies(undefined, false).personal.preset, 'Single signer')
  assert.equal(restorePolicies({ treasury: { preset: 'Single signer' } }).treasury.preset, '2 of 3')
})

test('custom preview IDs must be 32 bytes and preserve the last simulated rules', () => {
  const customId = '0x' + 'ab'.repeat(32)
  assert.equal(validPolicyId(customId), true)
  for (const invalid of [customId.slice(0, 42), customId + 'ff', '0x' + 'z'.repeat(64)]) {
    assert.equal(validPolicyId(invalid), false)
    assert.deepEqual(restorePolicies({ personal: { preset: 'Vault', customId: invalid } }).personal, { preset: 'Vault' })
  }
  const saved = { preset: 'Vault', customId }
  assert.deepEqual(restorePolicies({ personal: saved }).personal, saved)
})
