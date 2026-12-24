import { usePreviewToast } from '../PreviewToast'
import RpcSettings from './RpcSettings'
import './wallet-settings.css'

type Props = { showUnverified: boolean; onChange: (show: boolean) => void }

export default function WalletSettings({ showUnverified, onChange }: Props) {
  const { preview, toast } = usePreviewToast()
  return (
    <div className="wallet-settings">
      <section>
        <h2>Preferences</h2>
        <dl className="portfolio-panel wallet-details">
          <div>
            <dt>Appearance<small>Applies to this browser</small></dt>
            <dd>
              <div className="wallet-chart-options" role="group" aria-label="Appearance">
                {['System', 'Dark', 'Light'].map(mode => (
                  <button key={mode} aria-pressed={mode === 'System'} onClick={preview}>{mode}</button>
                ))}
              </div>
            </dd>
          </div>
          <div>
            <dt id="unverified-label">Show unverified assets<small>Tokens outside the default list</small></dt>
            <dd>
              <button className="wallet-switch" role="switch" aria-checked={showUnverified}
                aria-labelledby="unverified-label" onClick={() => onChange(!showUnverified)} />
            </dd>
          </div>
        </dl>
      </section>
      <RpcSettings />
      {toast}
    </div>
  )
}
