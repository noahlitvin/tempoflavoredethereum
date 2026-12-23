import { useLayoutEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { chatPlan, cloudflarePlan } from './chat-session'
import { accountName, units, usd } from './wallet-data'
import type { useDemoWallet } from './useDemoWallet'
import './wallet-action.css'
import './funding.css'

type Props = {
  demo: ReturnType<typeof useDemoWallet>
  model: string
  request: string
  close: () => void
  approve: (question: string) => void
}

// The network, cap and settlement are example terms, never a signed payment.
export default function CloudflarePayment({ demo, model, request, close, approve }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => openDialog(dialog.current), [])
  const { max, cost, bridge } = cloudflarePlan
  const needsApproval = !!request && demo.loginNeedsTwo(max)
  const needsBridge = !!request && demo.loginUSDC < max
  return (
    <dialog className="wallet-action wallet-deposit" ref={dialog} aria-labelledby="cloudflare-heading"
      onClose={close} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}>
      <form onSubmit={event => {
        event.preventDefault()
        if (needsBridge) {
          demo.bridgeCloudflare()
          return
        }
        if (request) {
          if (!demo.payCloudflare()) return
          approve(request)
        }
        dialog.current?.close()
      }}>
        <header>
          <h2 id="cloudflare-heading">{needsBridge ? 'Add USDC on Base' : 'Cloudflare x402'}</h2>
          <span>Simulation</span>
          <button className="icon" aria-label="Close" type="button" onClick={() => dialog.current?.close()}><X /></button>
        </header>
        <p className="fund-note">{needsBridge
          ? 'Swap ETH on Ethereum for USDC on Base, then review the request separately.'
          : 'Approve a maximum for one reply. Cloudflare settles the actual cost up to that limit.'}</p>
        <dl className="fund-summary">
          <dt>Account</dt><dd>{accountName}</dd>
          <dt>USDC on Base</dt><dd>{units(demo.loginUSDC)} USDC</dd>
          {needsBridge ? <>
            <dt>Receive via CoW Swap</dt><dd>{bridge} USDC</dd>
            <dt>Mainnet fee</dt><dd>{usd(chatPlan.mainnetFee)}</dd>
            <dt>Total in ETH</dt><dd>{units((bridge + chatPlan.mainnetFee) / chatPlan.ethPrice)} ETH</dd>
          </> : <>
            <dt>Model</dt><dd>{model}</dd>
            <dt>Maximum</dt><dd>{max} USDC</dd>
            <dt>Demo charge</dt><dd>{cost} USDC</dd>
          </>}
        </dl>
        {needsBridge ? demo.cloudflareBridgeError && <p className="fund-note" role="alert">{demo.cloudflareBridgeError}</p> :
          <p className="fund-note">This preview uses sample pricing and Base USDC. <a href="https://developers.cloudflare.com/ai-gateway/features/machine-payments/"
            target="_blank" rel="noopener noreferrer">Live access</a> requires a US-based user, a card on file and an authenticated Cloudflare gateway with an API token.</p>}
        {needsApproval && !needsBridge && <p className="fund-note">This payment needs two signers. The chat demo only supports one.</p>}
        <button className="btn wa-submit" disabled={needsApproval || (needsBridge && !!demo.cloudflareBridgeError)}>
          {needsBridge ? 'Simulate swap and bridge' : request ? 'Simulate payment' : 'Done'}
        </button>
      </form>
    </dialog>
  )
}
