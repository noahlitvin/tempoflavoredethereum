import assert from 'node:assert/strict'
import test from 'node:test'
import { valid } from './api.ts'
import { catalog } from '../src/catalog.ts'

test('RPC proxy permits read methods with bounded parameters only', () => {
  const to = catalog[0].address
  assert.ok(valid('eth_getBalance', [to, 'latest']))
  assert.equal(valid('eth_sendTransaction', [{ to }]), false)
  assert.equal(valid('eth_getBlockByNumber', ['0x5', 'true']), false)
  assert.ok(valid('eth_call', [{ to, data: '0x313ce567' }, 'latest']))
  assert.equal(valid('eth_call', [{ to, data: '0x12345678' }, 'latest']), false)
  assert.equal(valid('eth_call', [{ to, data: '0x313ce567', value: 1 }, 'latest']), false)
})
