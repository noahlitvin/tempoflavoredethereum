import { ethereumL2s } from '../server/ethereum-l2s.ts'

export function chainIcon(chain: string): string | undefined {
  if (chain === 'Ethereum') return '/brand/eth.svg'
  if (!ethereumL2s.has(chain)) return undefined
  return `/brand/chains/${chain.toLowerCase().replaceAll(' ', '-')}.webp`
}
