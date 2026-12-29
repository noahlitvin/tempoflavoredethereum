import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, LoaderCircle, Sparkles, X } from 'lucide-react'
import { describeTransaction, type FrameSummaryInput } from './frameSummary'
import { Copy } from './shared'
import './transaction-summary.css'

// The optional browser model only sees our receipt-derived text, never arbitrary
// transaction input. Don't start a model download or send data to a hosted API.
type LocalModel = {
  availability(): Promise<string>
  create(options: { signal: AbortSignal }): Promise<{
    prompt(input: string, options: { signal: AbortSignal }): Promise<string>
    destroy(): void
  }>
}

async function explain(facts: string, signal: AbortSignal) {
  const model = (window as Window & { LanguageModel?: LocalModel }).LanguageModel
  if (!model || await model.availability() !== 'available') return
  const session = await model.create({ signal })
  try {
    const prompt = [
      'Explain the following Ethereum transaction in plain English. Use only the supplied facts.',
      'Preserve exact amounts, units, addresses, outcomes and who paid the fee.',
      'Distinguish failed, skipped and reverted actions from completed ones.',
      'Return a short paragraph without headings, Markdown, or advice.',
      facts,
    ].join('\n')
    return (await session.prompt(prompt, { signal })).trim()
  } finally {
    session.destroy()
  }
}

export function TransactionSummary(input: FrameSummaryInput) {
  const id = useId()
  const [detailed, setDetailed] = useState(false)
  const [useAI, setUseAI] = useState(true)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<{ text: string; ai: boolean }>()
  const job = useRef<AbortController | null>(null)
  const facts = describeTransaction(input, detailed)
  useEffect(() => {
    setAnswer(undefined)
    setBusy(false)
    return () => job.current?.abort()
  }, [facts, useAI, detailed])

  async function generate() {
    const controller = new AbortController()
    job.current = controller
    setBusy(true)
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    const text = useAI ? await explain(facts, signal).catch(() => undefined) : undefined
    if (controller.signal.aborted) return
    setAnswer({ text: text || facts, ai: !!text })
    setBusy(false)
  }

  return (
    <>
      <div className="summary-split">
        <button type="button" disabled={busy} onClick={generate} aria-label="Generate Summary">
          {busy ? <LoaderCircle className="spin" size={15} /> : <Sparkles size={15} />}
          <span>{busy ? 'Generating…' : 'Generate Summary'}</span>
        </button>
        <button type="button" popoverTarget={id} aria-label="Summary settings">
          <ChevronDown size={14} />
        </button>
      </div>
      <div className="summary-options" popover="auto" id={id} role="group" aria-label="Summary settings">
        <small>Detail</small>
        {['Brief', 'Detailed'].map((name, i) => (
          <button key={name} aria-pressed={detailed === !!i} onClick={() => setDetailed(!!i)}>
            {name}{detailed === !!i && <Check size={15} />}
          </button>
        ))}
        <small>Generation</small>
        <button aria-pressed={useAI} onClick={() => setUseAI(true)}>
          Automatic{useAI && <Check size={15} />}
        </button>
        <button aria-pressed={!useAI} onClick={() => setUseAI(false)}>
          Receipt only{!useAI && <Check size={15} />}
        </button>
        <p>Automatic uses on-device AI when available. Otherwise, the summary comes directly from the transaction data.</p>
      </div>
      {answer && (
        <section className="panel tx-summary" aria-live="polite">
          <header>
            <h2>Transaction summary</h2>
            <span className="muted">{answer.ai ? 'On-device AI' : 'Local summary'}</span>
            <Copy value={answer.text} />
            <button className="icon" aria-label="Close summary" onClick={() => setAnswer(undefined)}><X /></button>
          </header>
          <p>{answer.text}</p>
        </section>
      )}
    </>
  )
}
