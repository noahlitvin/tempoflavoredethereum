export const networks = {
  mainnet: 'Ethereum mainnet',
  'hegota-devnet-0': 'Hegotá Devnet 0',
  'hegota-devnet-1': 'Hegotá Devnet 1',
}

export type Network = keyof typeof networks
export const hegotaNetworkId = 'hegota-devnet-0'

export function resolveNetwork(value: string) {
  return value === 'hegota' ? hegotaNetworkId : value
}

export function isNetwork(value: string): value is Network {
  return Object.hasOwn(networks, value)
}
