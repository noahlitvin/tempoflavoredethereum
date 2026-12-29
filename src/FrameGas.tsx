import { frameIcons, frameLabel } from './FrameList'
import type { frameResults } from './frames'
import './frame-gas.css'

function gas(value?: string) {
  if (value == null || value === '') return null
  const amount = Number(value)
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : null
}

const format = (value: number | null) => value == null ? '—' : value.toLocaleString('en-US')

export function FrameGas({ results }: { results: ReturnType<typeof frameResults> }) {
  const rows = results.map(({ mode, receipt }) => ({
    mode,
    execution: gas(receipt?.executionGasUsed),
    state: gas(receipt?.stateGasUsed),
    total: gas(receipt?.gasUsed),
  }))
  // The largest individual frame sets the scale. Billed gas also includes
  // transaction-level costs and can differ from the sum of these receipts.
  const maximum = rows.reduce((max, row) => Math.max(max, row.total ?? 0), 1)
  const width = (value: number) => value === 0 ? '0' : 'max(1px, ' + (value / maximum * 100) + '%)'
  const missing = rows.some(row => row.execution == null || row.state == null || row.total == null)
  return (
    <section className="panel frame-gas">
      <h2>Gas by frame</h2>
      {rows.length === 0 ? <p className="muted">Frame gas unavailable.</p> : (
        <>
          <div className="frame-gas-header muted" aria-hidden="true">
            <span>Frame</span>
            <span className="gas-execution">Execution</span>
            <span className="gas-state">State</span>
            <span>Total gas</span>
          </div>
          <ol start={0} aria-label="Gas used by frame">
            {rows.map(({ mode, execution, state, total }, index) => {
              const Icon = frameIcons[mode]
              return (
                <li key={index}>
                  <span className="frame-index mono">{index}</span>
                  <span className="frame-mode"><Icon size={16} />{frameLabel(mode)}</span>
                  <span className="frame-gas-track" aria-hidden="true">
                    {execution != null && state != null && execution + state === total ? (
                      <>
                        <i className="gas-execution" style={{ width: width(execution) }} />
                        <i className="gas-state" style={{ width: width(state) }} />
                      </>
                    ) : total != null && <i style={{ width: width(total) }} />}
                  </span>
                  <span className="gas-execution"><span>Execution</span> {format(execution)}</span>
                  <span className="gas-state"><span>State</span> {format(state)}</span>
                  <span className="gas-total">{format(total)} <span>gas</span></span>
                </li>
              )
            })}
          </ol>
          <p className="muted">
            Frame gas excludes transaction overhead.{missing && ' A dash means the node omitted a measurement.'}
          </p>
        </>
      )}
    </section>
  )
}
