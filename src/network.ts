export const networks = {
  mainnet: 'Ethereum mainnet',
  'hegota-devnet-0': 'Hegota Devnet 0',
  'hegota-devnet-1': 'Hegota Devnet 1',
}

export type Network = keyof typeof networks

export function isNetwork(value: string): value is Network {
  return Object.hasOwn(networks, value)
}
