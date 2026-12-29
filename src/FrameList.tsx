import { useId, useState } from 'react'
import { ArrowUpRight, Box, ChevronDown, Fingerprint, ShieldCheck } from 'lucide-react'
import { approvalScope, frameResults, proofName, type Frame, type Log } from './frames'
import { Address, Copy, Short, units } from './shared'
import { Link } from 'react-router-dom'
import { networks, onChain, useChain } from './useChain'
import { methods } from './methods'
import './frames.css'

type Result = ReturnType<typeof frameResults>[number]
export const frameIcons = { Proof: Fingerprint, Verify: ShieldCheck, Sender: ArrowUpRight, Default: Box, Unknown: Box }
const gas = (value?: string) => value == null ? '—' : Number(value).toLocaleString('en-US')

export function frameLabel(mode: Result['mode']) {
  return mode === 'Sender' ? 'Execute' : mode
}

// Devnet transfers are often only a few gwei. Keep the exact wei value available.
export function frameValue(raw: string) {
  return BigInt(raw) > 0n && BigInt(raw) < 1_000_000_000_000n
    ? units(raw, 9, 4) + ' gwei'
    : units(raw, 18, 8) + ' ETH'
}

export function FrameSequence({ frames, hash }: { frames: Frame[]; hash: string }) {
  const network = useChain()
  const modes = frameResults(frames).map(result => result.mode)
  const labels = modes.map(frameLabel)
  const total = modes.length + (modes.length === 1 ? ' frame' : ' frames')
  return (
    <Link
      className="frame-sequence"
      to={onChain('/tx/' + hash, network)}
      aria-label={total + ', ' + labels.join(', ')}
      data-tooltip-title={total}
      data-tooltip={labels.join('\n')}
      data-tooltip-list
    >
      {modes.map((mode, i) => {
        const Icon = frameIcons[mode]
        return <Icon key={i} size={15} aria-hidden="true" />
      })}
      {modes.length > 6 && <span>…</span>}
    </Link>
  )
}

export function FrameStatus({ results }: { results: Result[] }) {
  if (results.some(r => r.status === 'Failed' || r.status === 'Skipped'))
    return <span className="negative">● Frame failure</span>
  if (!results.length || results.some(r => r.status === 'Unknown')) return <>Included</>
  return <span className="positive">● Success</span>
}

function description({ frame, mode }: Result, target: string) {
  if (mode === 'Proof') return proofName(target)
  if (mode === 'Verify') {
    const scope = approvalScope(frame.flags)
    return scope === 'None' ? 'Validation' : scope + ' approval allowed'
  }
  if (Number(frame.value) > 0) return frameValue(frame.value)
  const selector = frame.data?.slice(0, 10)
  return methods[selector] || (mode === 'Sender' ? 'Target' : 'Call')
}

function FrameDetails({ result, target, renderLog }: {
  result: Result
  target: string
  renderLog: (log: Log) => React.ReactNode
}) {
  const { frame, receipt, mode, status, batch } = result
  const scope = approvalScope(frame.flags)
  const data = frame.data
  const execution = gas(receipt?.executionGasUsed) + ' of ' + gas(frame.executionGas)
  const state = gas(receipt?.stateGasUsed) + ' of ' + gas(frame.stateGas)
  const flags = String(frame.flags)
  const meaning = batch ? 'Atomic batch ' + batch : scope !== 'None' ? scope + ' allowed' : 'No flags set'
  return (
    <div className="frame-details">
      {status === 'Rolled back' && <p>This call succeeded, but another frame in the batch failed. Its changes were discarded.</p>}
      {status === 'Skipped' && <p>An earlier frame in the batch failed, so this call never ran.</p>}
      <dl className="details">
        {mode === 'Sender' && <div><dt>Mode</dt><dd className="mono">SENDER</dd></div>}
        <div>
          <dt>{mode === 'Proof' ? 'Verifier' : 'Target'}</dt>
          <dd><Address value={target} detail /> <Copy value={target} /></dd>
        </div>
        {mode !== 'Proof' && <div><dt>Value</dt><dd>{units(frame.value, 18, 18)} ETH</dd></div>}
      </dl>
      <dl className="frame-metrics">
        <div><dt>Execution gas</dt><dd tabIndex={0} data-tooltip={execution + ' gas'}>{execution}</dd></div>
        <div><dt>State gas</dt><dd tabIndex={0} data-tooltip={state + ' gas'}>{state}</dd></div>
        <div>
          <dt>Flags</dt>
          <dd className="frame-flags">
            <span className="mono" tabIndex={0} data-tooltip={meaning}>{flags}</span>
            <Copy value={flags} />
          </dd>
        </div>
      </dl>
      <div className="frame-data">
        {mode === 'Proof' ? 'Proof data' : 'Input data'}
        <span className="muted">{data ? ((data.length - 2) / 2).toLocaleString('en-US') + ' bytes' : 'Unavailable'}</span>
        {data && data !== '0x' && <Copy value={data} />}
      </div>
      {data && data !== '0x' && <pre>{data}</pre>}
      {receipt?.logs?.map(renderLog)}
    </div>
  )
}

export function Frames({ results, sender, pending, renderLog }: {
  results: Result[]
  sender: string
  pending: boolean
  renderLog: (log: Log) => React.ReactNode
}) {
  const [open, setOpen] = useState<Set<number>>(new Set())
  const network = useChain()
  const id = useId()
  const all = open.size === results.length
  function toggle(index: number) {
    const next = new Set(open)
    if (next.has(index)) next.delete(index)
    else next.add(index)
    setOpen(next)
  }
  return (
    <section className="panel frame-panel">
      <div className="frame-heading">
        <h2>
          Frames {!!results.length && <span className="detail-count">{results.length}</span>}
          <span className="frame-network muted"> · {networks[network]}</span>
        </h2>
        {!!results.length && (
          <button onClick={() => setOpen(all ? new Set() : new Set(results.keys()))}>
            {all ? 'Collapse all' : 'Expand all'}
          </button>
        )}
      </div>
      {!results.length && <p className="muted">Frame list unavailable.</p>}
      <ol start={0}>
        {results.map((result, index) => {
          const { mode, status, frame, receipt, batch } = result
          const target = frame.target ?? sender
          const Icon = frameIcons[mode]
          const expanded = open.has(index)
          const detailId = id + '-' + index
          const tone = status === 'Success' ? 'positive' : status === 'Failed' ? 'negative' : 'muted'
          return (
            <li key={index}>
              <button className="frame-summary" aria-expanded={expanded} aria-controls={detailId} onClick={() => toggle(index)}>
                <span className="frame-index mono">{index}</span>
                <span className="frame-mode"><Icon size={16} />{frameLabel(mode)}</span>
                <span className="frame-purpose">
                  {description(result, target)}
                  {mode !== 'Proof' && <span className="mono muted"><Short value={target} compact /></span>}
                </span>
                <span className="frame-usage muted">
                  {batch && <span>Batch {batch}</span>}
                  {receipt?.logs?.length ? <span>{receipt.logs.length} {receipt.logs.length === 1 ? 'log' : 'logs'}</span> : null}
                  {receipt?.gasUsed != null && <span>{gas(receipt.gasUsed)} gas</span>}
                </span>
                <span className={'frame-status ' + tone}>{pending ? 'Pending' : status}</span>
                <ChevronDown size={16} />
              </button>
              <div id={detailId} hidden={!expanded}>
                {expanded && <FrameDetails result={result} target={target} renderLog={renderLog} />}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export function TransactionAccounts({ sender, payer }: { sender: string; payer?: string }) {
  return (
    <dl className="panel tx-accounts">
      <div>
        <dt>Sender</dt>
        <dd><Address value={sender} compact /> <Copy value={sender} /></dd>
      </div>
      <div>
        <dt><span tabIndex={0} data-tooltip={payerHelp}>Paymaster</span></dt>
        <dd>{payer ? <><Address value={payer} compact /> <Copy value={payer} /></> : '—'}</dd>
      </div>
    </dl>
  )
}

export const payerHelp = 'The account that paid the transaction fee. This can be the sender.'
