import assert from 'node:assert/strict'
import test from 'node:test'
import { personalTarget, targetChain, targetAccount } from './implementations.ts'
import { matchesPolicy, policyChoice, policyName, policyTarget, requiresTwo, restorePolicies, validPolicyId } from './address-policies.ts'

test('only Escalating switches at the configured two-signature threshold', () => {
  assert.equal(requiresTwo('Default Policy', 5000, 500), false)
  assert.equal(requiresTwo('Escalating', 499.99, 500), false)
  assert.equal(requiresTwo('Escalating', 500, 500), true)
  assert.equal(requiresTwo('Escalating', 500, 750), false)
  assert.equal(requiresTwo('Vault', 1, 500), true)
  assert.equal(requiresTwo('2 of 3', 1, 500), true)
})

test('fresh policies require the owner and old tabs preserve their threshold rules', () => {
  const fresh = restorePolicies()
  for (const key of ['personal', 'base', 'meridian']) assert.equal(fresh[key].preset, 'Default Policy')
  const migrated = restorePolicies({
    personal: { preset: 'Default Policy' }, base: { preset: 'Single signer' },
    meridian: { preset: 'Everyday' }, treasury: { preset: 'Single signer' },
  }, true)
  assert.equal(migrated.personal.preset, 'Escalating')
  assert.equal(migrated.base.preset, 'Default Policy')
  assert.equal(migrated.meridian.preset, 'Escalating')
  assert.equal(migrated.treasury.preset, '2 of 3')
  assert.deepEqual(restorePolicies(migrated), migrated)
})

test('Base inherits the old personal policy once and keeps its own rules after reload', () => {
  const personal = { preset: 'Vault', customId: '0x' + 'af'.repeat(32) }
  const migrated = restorePolicies({ personal })
  assert.deepEqual(migrated.base, personal)
  assert.notEqual(migrated.base, migrated.personal)
  const base = { preset: 'Default Policy' }
  const restored = restorePolicies({ ...migrated, base })
  assert.deepEqual(restored.personal, personal)
  assert.deepEqual(restored.base, base)
})

test('approval targets and history distinguish the network even at the same address', () => {
  const assignments = restorePolicies({ base: { preset: 'Vault' }, meridian: { preset: 'Default Policy' } })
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
  assert.equal(policyChoice(saved), 'Custom')
  assert.equal(matchesPolicy(saved, 'Custom', customId), true)
  assert.equal(matchesPolicy(saved, 'Custom', '0x' + 'cd'.repeat(32)), false)
  assert.equal(matchesPolicy(saved, 'Vault', customId), false)
  assert.equal(matchesPolicy({ preset: 'Vault' }, 'Vault', customId), true)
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
    [arbitrum]: { preset: 'Default Policy' },
  })
  assert.equal(restored[robinhood].preset, 'Vault')
  assert.equal(restored[arbitrum].preset, 'Default Policy')
  assert.equal(restored.meridian.preset, 'Default Policy')
  assert.equal(restored.personal.preset, 'Default Policy')
})
