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
  const allowance = '0xdd62ed3e' + ('0'.repeat(24) + to.slice(2)).repeat(2)
  assert.ok(valid('eth_call', [{ to, data: allowance }, 'latest']))
  assert.equal(valid('eth_call', [{ to, data: allowance.slice(0, -2) }, 'latest']), false)
  for (const selector of ['0178b8bf', '3b3b57de']) {
    const data = '0x' + selector + '0'.repeat(64)
    assert.ok(valid('eth_call', [{ to, data }, 'latest']))
    assert.equal(valid('eth_call', [{ to, data: data + '00' }, 'latest']), false)
  }
  assert.equal(valid('eth_call', [{ to, data: '0x12345678' }, 'latest']), false)
  assert.equal(valid('eth_call', [{ to, data: '0x313ce567', value: 1 }, 'latest']), false)
})
