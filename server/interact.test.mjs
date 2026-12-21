import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'
import { FunctionFragment, Interface } from 'ethers'
import { functionsFor, query } from './interact.ts'
import { handle } from './api.ts'

const target = '0x' + '1'.repeat(40)
const abi = (...items) => items.map((item) => JSON.parse(FunctionFragment.from(item).format('json')))

test('Unverified contracts offer standard methods only in token mode', () => {
  assert.deepEqual(functionsFor([], false).functions, [])
  const fallback = functionsFor([], true)
  assert.ok(fallback.fallback)
  assert.equal(fallback.fragments.get('balanceOf(address)').selector, '0x70a08231')
  const verified = functionsFor([{ type: 'event' }, ...abi('foo() pure returns (uint8)')], true)
  assert.deepEqual([...verified.fragments.keys()], ['foo()'])
  assert.equal(verified.fallback, false)
})

test('Queries cannot invoke writes or arbitrary selectors, even on token fallback', async () => {
  const { fragments } = functionsFor(abi('withdraw()', 'add() payable'), false)
  for (const signature of ['withdraw()', 'add()', 'unknown()', '0xf00dbabe']) {
    await assert.rejects(query(target, fragments, { signature, args: [] }), /Only listed/)
  }
  await assert.rejects(
    query(target, functionsFor([], true).fragments, {
      signature: 'approve(address,uint256)',
      args: [target, '0'],
    }),
    /Only listed/,
  )
})

test('Check typed arguments before calling mainnet', async () => {
  const { fragments } = functionsFor(abi('read(uint8 count, bool flag, int256[] list) view'), false)
  const call = (...args) => query(target, fragments, { signature: 'read(uint8,bool,int256[])', args })
  await assert.rejects(call('0'), /number of arguments/)
  await assert.rejects(call('256', 'false', '[]'), /range/)
  await assert.rejects(call('2', 'no', '[]'), /flag/)
  await assert.rejects(call('2', 'true', '[9007199254740993]'), /list/)
  await assert.rejects(call('2', 'false', '{}'), /list/)
})

test('A typed query targets the requested contract and preserves overloaded signatures and nested values', async (t) => {
  const items = abi(
    'read() view returns (address)',
    'read(bool flag, (int256,bool)[] pairs) pure returns (uint256, (uint256,bool)[])',
  )
  const { functions, fragments } = functionsFor(items, false)
  assert.equal(functions.length, 2)
  const iface = new Interface(items)
  const signature = 'read(bool,(int256,bool)[])'
  const max = (2n ** 256n - 1n).toString()
  const expected = iface.encodeFunctionData(signature, [false, [[-7n, true]]])
  const result = iface.encodeFunctionResult(signature, [max, [[6n, false]]])
  const mock = t.mock.method(globalThis, 'fetch', async (_, init) => {
    const { id, method, params } = JSON.parse(init.body)
    assert.equal(method, 'eth_call')
    assert.deepEqual(params, [{ to: target, data: expected }, 'latest'])
    return Response.json({ id, result })
  })
  const reply = await query(target, fragments, { signature, args: ['false', '[["-7",true]]'] })
  assert.deepEqual(reply.values, [max, [['6', 'false']]])
  assert.equal(mock.mock.callCount(), 1)
})

test('The contract route enforces payload size and content type', async () => {
  const request = (type, body) =>
    Object.assign(Readable.from([body]), {
      method: 'POST',
      headers: { 'content-type': type },
      url: '/contract/' + target,
    })
  await assert.rejects(handle(request('text/plain', '{}')), /Expected JSON/)
  await assert.rejects(handle(request('application/json', ' '.repeat(65537))), /too large/)
})
