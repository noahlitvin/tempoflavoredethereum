import { useLocation } from 'react-router-dom'
import { hegotaNetworkId, isNetwork, resolveNetwork, networks, type Network } from './network'

// Only chain pages participate. Markets, the terminal and token indexes are independent.
export function useChain(): Network {
  const { pathname, search } = useLocation()
  if (!/^\/(activity|blocks|block|tx|address)(\/|$)/.test(pathname)) return 'mainnet'
  const value = resolveNetwork(new URLSearchParams(search).get('network') ?? '')
  return isNetwork(value) ? value : 'mainnet'
}

export function onChain(path: string, network: Network) {
  const value = network === hegotaNetworkId ? 'hegota' : network
  return network === 'mainnet' ? path : path + (path.includes('?') ? '&' : '?') + 'network=' + value
}

export { networks, type Network }
