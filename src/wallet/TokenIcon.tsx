import type { Asset } from './wallet-data'
import './token-icon.css'

export default function TokenIcon({ icon, network, size }: {
  icon: string
  network?: Asset['network']
  size?: number
}) {
  return (
    <i className="wallet-token-icon" style={size ? { width: size, height: size } : undefined}
      data-tooltip={network}>
      <img src={icon} alt="" />
      {network && <b role="img" aria-label={network} className="token-network-base" />}
    </i>
  )
}
