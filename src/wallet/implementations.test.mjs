import assert from 'node:assert/strict'
import test from 'node:test'
import { initialImplementations, normalizeImplementation, proposalsOnly } from './implementations.ts'
import { canKeepPolicy, ownerOnlyImplementation, policyRequirements, supportsPolicies } from './policy-compatibility.ts'

test('only compatible implementations expose policy controls or accept non-default assignments', () => {
  for (const name of ['Default', 'MetaMask DeleGator', 'Custom', 'Kernel', 'Safe', 'Ambire']) {
    const wallet = { ...initialImplementations.personal, name }
    const supported = ['Kernel', 'Safe', 'Ambire'].includes(name)
    assert.equal(supportsPolicies(wallet), supported)
    assert.equal(canKeepPolicy(wallet, { preset: 'Default Policy' }), true)
    assert.equal(canKeepPolicy(wallet, { preset: 'Vault' }), supported)
    assert.equal(canKeepPolicy(wallet, { preset: 'Default Policy', customId: '0x' + 'a'.repeat(64) }), supported)
  }
})

test('personal accounts start on Default Account on Ethereum and DeleGator on Base', () => {
  assert.deepEqual(initialImplementations.personal, { name: 'Default', authority: 'original', extensions: [] })
  assert.deepEqual(initialImplementations.base, { name: 'MetaMask DeleGator', authority: 'original', extensions: [] })
})

test('session restrictions apply to enabled Kernel session keys only', () => {
  const wallet = { ...initialImplementations.meridian, extensions: ['Session keys'], settings: { 'Session keys': { access: 'propose' } } }
  assert.equal(proposalsOnly(wallet), true)
  assert.equal(proposalsOnly({ ...wallet, extensions: [] }), false)
  assert.equal(proposalsOnly({ ...wallet, name: 'Safe' }), false)
  assert.equal(proposalsOnly({ ...wallet, settings: undefined }), false)
})

test('fixed accounts retain extension settings without changing implementation', () => {
  const settings = { 'Social recovery': { delay: '7' } }
  const edit = { ...initialImplementations.personal, extensions: ['Social recovery'], settings }
  for (const id of ['treasury', 'meridian']) {
    const saved = normalizeImplementation(id, edit)
    assert.equal(saved.name, initialImplementations[id].name)
    assert.deepEqual(saved.settings, settings)
  }
})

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
  for (const wallet of [initialImplementations.personal, initialImplementations.base]) {
    assert.equal(ownerOnlyImplementation(wallet), true)
    assert.deepEqual(policyRequirements(wallet, 'Default Policy'), [])
    assert.match(policyRequirements(wallet, 'Vault').join(' '), /single key/)
  }
  const wallet = { ...initialImplementations.personal, name: 'Kernel' }
  assert.equal(ownerOnlyImplementation(wallet), false)
  assert.match(policyRequirements(wallet, 'Default Policy').join(' '), /root validator/)
  assert.match(policyRequirements(wallet, 'Escalating').join(' '), /custom policy/)
  assert.match(policyRequirements(wallet, 'Escalating').join(' '), /USD price feed/)
  assert.match(policyRequirements(wallet, 'Vault').join(' '), /multisig/)
  assert.match(policyRequirements({ ...wallet, extensions: ['Session keys'] }, 'Vault').join(' '), /matching restrictions/)
  assert.match(policyRequirements(wallet, 'Vault').join(' '), /bypass/)
  assert.doesNotMatch(policyRequirements({ ...wallet, authority: 'retired' }, 'Vault').join(' '), /bypass/)
})

test('policy descriptions reflect the selected implementation', () => {
  const safe = initialImplementations.treasury
  assert.match(policyRequirements(safe, 'Vault').join(' '), /modules/)
  assert.match(policyRequirements(safe, 'Escalating').join(' '), /custom module/)
  const ambire = { ...initialImplementations.personal, name: 'Ambire' }
  assert.match(policyRequirements(ambire, 'Vault').join(' '), /combined signer/)
  assert.match(policyRequirements(ambire, 'Escalating').join(' '), /custom validator/)
  assert.match(policyRequirements({ ...ambire, name: 'Custom' }, 'Default Policy').join(' '), /Verify/)
})
