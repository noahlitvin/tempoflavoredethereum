import { useLocation } from 'react-router-dom'
import { isNetwork, networks, type Network } from './network'

// Only chain pages participate. Markets, the terminal and token indexes are independent.
export function useChain(): Network {
  const { pathname, search } = useLocation()
  const value = new URLSearchParams(search).get('network') ?? ''
  return /^\/(activity|blocks|block|tx|address)(\/|$)/.test(pathname) && isNetwork(value) ? value : 'mainnet'
}

export function onChain(path: string, network: Network) {
  return network === 'mainnet' ? path : path + (path.includes('?') ? '&' : '?') + 'network=' + network
}

export { networks, type Network }
