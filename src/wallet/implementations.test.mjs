import assert from 'node:assert/strict'
import test from 'node:test'
import { initialImplementations, normalizeImplementation } from './implementations.ts'
import { ownerOnlyImplementation, policyRequirements } from './policy-compatibility.ts'

test('retiring direct authority persists across implementation changes on that chain only', () => {
  const original = initialImplementations.base
  const retired = normalizeImplementation('base', { ...original, authority: 'retired' }, original)
  for (const name of ['Default', 'Kernel', 'Ambire', 'MetaMask DeleGator', 'Safe', 'Custom']) {
    const next = normalizeImplementation('base', { ...original, name }, retired)
    assert.equal(next.authority, 'retired')
    assert.equal(normalizeImplementation('chain:Arbitrum', { ...original, name }).authority, 'original')
  }
  assert.equal(original.authority, 'original')
})

test('legacy states migrate once and deployed contracts have no original key', () => {
  const legacy = { name: 'Kernel', extensions: ['Passkeys'] }
  assert.equal(normalizeImplementation('personal', legacy).authority, 'retired')
  assert.equal(normalizeImplementation('base', legacy).authority, 'original')
  for (const id of ['treasury', 'meridian']) {
    const restored = normalizeImplementation(id, { ...legacy, authority: 'retired' })
    assert.equal(restored.authority, 'contract')
    assert.equal(restored.name, initialImplementations[id].name)
  }
})

test('implementation-specific previews explain signer and price dependencies', () => {
  for (const name of ['Default', 'MetaMask DeleGator']) {
    const wallet = { ...initialImplementations.base, name }
    assert.equal(ownerOnlyImplementation(wallet), true)
    assert.deepEqual(policyRequirements(wallet, 'Default Policy'), [])
    assert.match(policyRequirements(wallet, 'Vault').join(' '), /single key/)
  }
  const wallet = initialImplementations.personal
  assert.equal(ownerOnlyImplementation(wallet), false)
  assert.match(policyRequirements(wallet, 'Escalating').join(' '), /USD price feed/)
  assert.match(policyRequirements(wallet, 'Vault').join(' '), /multisig/)
  assert.match(policyRequirements({ ...wallet, authority: 'original' }, 'Vault').join(' '), /bypass/)
})
