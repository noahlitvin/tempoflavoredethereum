import { FunctionFragment, Interface, type ParamType } from 'ethers'
import type { ContractFunction, ContractParam, ContractValue } from '../src/contract-types.ts'
import { rpc } from './rpc.ts'

const erc20 = [
  'name() view returns (string)',
  'symbol() view returns (string)',
  'decimals() view returns (uint8)',
  'totalSupply() view returns (uint256)',
  'balanceOf(address account) view returns (uint256)',
  'allowance(address owner, address spender) view returns (uint256)',
  'transfer(address to, uint256 value) returns (bool)',
  'approve(address spender, uint256 value) returns (bool)',
  'transferFrom(address from, address to, uint256 value) returns (bool)',
]

function parameter(param: ParamType): ContractParam {
  const { name = '', type, components } = JSON.parse(param.format('json'))
  return { name, type, ...(components && { components }) }
}

// Keep the original fragments server-side. Never accept a client-provided ABI,
// call target override, arbitrary calldata, or write request.
export function functionsFor(abi: Record<string, unknown>[], token: boolean) {
  const fragments = new Map<string, FunctionFragment>()
  function add(entry: Record<string, unknown> | string) {
    try {
      const fn = FunctionFragment.from(entry)
      fragments.set(fn.format(), fn)
    } catch {
      // An unsupported fragment shouldn't hide the rest of the contract.
    }
  }
  for (const item of abi) if (item?.type === 'function') add(item)
  const fallback = !fragments.size && token
  if (fallback) erc20.forEach(add)
  const functions: ContractFunction[] = Array.from(fragments, ([signature, fn]) => ({
    signature,
    name: fn.name,
    selector: fn.selector,
    stateMutability: fn.stateMutability,
    inputs: fn.inputs.map(parameter),
    outputs: fn.outputs.map(parameter),
  }))
  return { fragments, functions, fallback }
}

function parseValue(param: ParamType, value: unknown): unknown {
  if (param.isArray() || param.isTuple()) {
    if (!Array.isArray(value) || value.length > 256) throw Error()
    if (param.isArray()) return value.map((v) => parseValue(param.arrayChildren, v))
    if (value.length !== param.components.length) throw Error()
    return param.components.map((p, i) => parseValue(p, value[i]))
  }
  if (param.type === 'bool') {
    if (value === true || value === 'true') return true
    if (value === false || value === 'false') return false
    throw Error()
  }
  if (/^u?int/.test(param.type)) {
    if (typeof value === 'number' && Number.isSafeInteger(value)) return value
    if (typeof value !== 'string' || !/^(?:-?\d+|0x[0-9a-f]+)$/i.test(value)) throw Error()
    return BigInt(value)
  }
  if (typeof value !== 'string') throw Error()
  return value
}

function encode(iface: Interface, fn: FunctionFragment, args: string[]) {
  if (!Array.isArray(args) || args.length !== fn.inputs.length) throw Error('Check the number of arguments.')
  const parsed = fn.inputs.map((param, index) => {
    try {
      const raw = args[index]
      if (typeof raw !== 'string') throw Error()
      const value =
        param.isArray() || param.isTuple() ? JSON.parse(raw) : param.type === 'string' ? raw : raw.trim()
      return parseValue(param, value)
    } catch {
      throw Error('Check ' + (param.name || 'argument ' + (index + 1)) + ' (' + param.type + ').')
    }
  })
  try {
    return iface.encodeFunctionData(fn, parsed)
  } catch {
    throw Error('Check address, number range, byte length and array sizes.')
  }
}

function display(value: unknown): ContractValue {
  if (Array.isArray(value)) return value.map(display)
  return String(value)
}

export async function query(
  address: string,
  fragments: Map<string, FunctionFragment>,
  request: { signature: string; args: string[] },
) {
  const fn = fragments.get(request?.signature)
  if (!fn || !fn.constant) throw Error('Only listed view and pure functions can be queried.')
  const iface = new Interface([fn])
  const data = encode(iface, fn, request.args)
  if (data.length > 65538) throw Error('Encoded arguments exceed 32 KiB.')
  const result = await rpc('eth_call', [{ to: address, data }, 'latest'])
  if (typeof result !== 'string' || result.length > 262146) throw Error('Result exceeds the display limit.')
  try {
    const values = iface.decodeFunctionResult(fn, result).map(display)
    return { values }
  } catch {
    throw Error('The returned data did not match this function’s output types.')
  }
}
