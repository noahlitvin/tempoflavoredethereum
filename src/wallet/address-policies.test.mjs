import assert from 'node:assert/strict'
import test from 'node:test'
import { personalTarget, targetChain, targetAccount } from './implementations.ts'
import { policyName, policyTarget, requiresTwo, restorePolicies, validPolicyId } from './address-policies.ts'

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

test('Base inherits the old personal policy once and keeps its own rules after reload', () => {
  const personal = { preset: 'Vault', customId: '0x' + 'af'.repeat(32) }
  const migrated = restorePolicies({ personal })
  assert.deepEqual(migrated.base, personal)
  assert.notEqual(migrated.base, migrated.personal)
  const base = { preset: 'Single signer' }
  const restored = restorePolicies({ ...migrated, base })
  assert.deepEqual(restored.personal, personal)
  assert.deepEqual(restored.base, base)
  assert.equal(restorePolicies(undefined, false).base.preset, 'Single signer')
})

test('approval targets and history distinguish the network even at the same address', () => {
  const assignments = restorePolicies({ base: { preset: 'Vault' }, meridian: { preset: 'Single signer' } })
  const send = { kind: 'Send', symbol: 'USDC', amount: 5, recipient: 'alice.eth' }
  for (const [source, name, two] of [
    [{}, 'atlas.eth · Ethereum', false],
    [{ network: 'Base' }, 'atlas.eth · Base', true],
    [{ account: 'personal', network: 'Base' }, 'atlas.eth · Base', true],
    [{ account: 'meridian' }, 'Meridian Predict · Robinhood Chain', false],
    [{ account: 'treasury' }, 'Treasury Safe · Ethereum', true],
  ]) {
    const target = policyTarget({ ...send, ...source })
    assert.equal(policyName(target), name)
    assert.equal(requiresTwo(assignments[target].preset, send.amount, 500), two)
  }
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

test('the same personal address has independent policies on additional networks', () => {
  const robinhood = personalTarget('Robinhood Chain')
  const arbitrum = personalTarget('Arbitrum')
  assert.equal(targetAccount(robinhood), 'personal')
  assert.equal(targetAccount('meridian'), 'meridian')
  assert.equal(targetChain(robinhood), targetChain('meridian'))
  assert.equal(policyName(robinhood), 'atlas.eth · Robinhood Chain')
  assert.equal(personalTarget('Ethereum'), 'personal')
  assert.equal(personalTarget('Base'), 'base')
  const restored = restorePolicies({
    [robinhood]: { preset: 'Vault' },
    [arbitrum]: { preset: 'Single signer' },
  })
  assert.equal(restored[robinhood].preset, 'Vault')
  assert.equal(restored[arbitrum].preset, 'Single signer')
  assert.equal(restored.meridian.preset, 'Default Policy')
  assert.equal(restored.personal.preset, 'Default Policy')
})
