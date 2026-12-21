import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, CornerDownRight, Play, Search } from 'lucide-react'
import type { ContractFunction, ContractInfo, ContractParam, ContractValue } from './contract-types'
import { Ghost } from './ExplorerTable'
import { usePreviewToast } from './PreviewToast'
import { Address, Copy, State, api, useData } from './shared'
import './interact.css'

const getters = ['name()', 'symbol()', 'decimals()', 'totalSupply()']
const readable = (fn: ContractFunction) => ['view', 'pure'].includes(fn.stateMutability)
type Result = { values: ContractValue[] } | { error: string } | null

async function query(path: string, signature: string, args: string[], signal: AbortSignal): Promise<Result> {
  try {
    return await api(path, { signature, args }, signal)
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Unable to read this function.' }
  }
}

function Parameter({ param, index }: { param: ContractParam; index: number }) {
  const { name, type, components } = param
  const label = name || 'Argument ' + (index + 1)
  const field = { name: String(index), 'aria-label': label }
  const structured = type.includes('[') || type === 'tuple'
  return (
    <label>
      <span>
        {label}
        <span className="muted">{type}</span>
      </span>
      {type === 'bool' ? (
        <select {...field}>
          <option>false</option>
          <option>true</option>
        </select>
      ) : structured ? (
        <textarea
          {...field}
          rows={2}
          spellCheck={false}
          placeholder={
            components
              ? 'JSON array [' + components.map((c) => c.name || c.type).join(', ') + ']'
              : 'JSON array'
          }
        />
      ) : (
        <input
          {...field}
          autoComplete="off"
          spellCheck={false}
          placeholder={type === 'address' || type.startsWith('bytes') ? '0x…' : type}
        />
      )}
    </label>
  )
}

function Output({ result, outputs }: { result: Result; outputs: ContractParam[] }) {
  if (!result) return <Ghost width={90} />
  if ('error' in result)
    return (
      <span className="negative" role="alert">
        {result.error}
      </span>
    )
  if (!result.values.length) return <span className="muted">No return value</span>
  return result.values.map((value, i) => {
    const output = outputs[i]
    const text = Array.isArray(value) ? JSON.stringify(value) : value
    return (
      <div className="contract-value" key={i}>
        {output?.name && <span className="muted">{output.name}</span>}
        {output?.type === 'address' && /^0x[0-9a-f]{40}$/i.test(text) ? (
          <Address value={text} />
        ) : (
          <bdi tabIndex={0} data-tooltip={output?.type}>{text || '""'}</bdi>
        )}
        <Copy value={text} />
      </div>
    )
  })
}

function Method({
  path,
  fn,
  initial,
  preview,
}: {
  path: string
  fn: ContractFunction
  initial?: Result
  preview: () => void
}) {
  const [open, setOpen] = useState<boolean>()
  const [manual, setManual] = useState<Result>()
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const result = manual === undefined ? initial : manual
  const read = readable(fn)
  const expandable = fn.inputs.length > 0 || fn.stateMutability === 'payable'
  const action = (read ? 'Query ' : 'Write ') + fn.name
  function reset() {
    request.current?.abort()
    setManual(undefined)
  }
  async function run(form: HTMLFormElement) {
    if (expandable && !open) {
      setOpen(true)
      return
    }
    if (!read) return preview()
    if (result === null) return
    const data = new FormData(form)
    const args = fn.inputs.map((_, i) => String(data.get(String(i)) ?? ''))
    const controller = new AbortController()
    request.current = controller
    setManual(null)
    const response = await query(path, fn.signature, args, controller.signal)
    if (!controller.signal.aborted) setManual(response)
  }
  return (
    <form
      className="contract-method"
      onChange={reset}
      onSubmit={(event) => {
        event.preventDefault()
        void run(event.currentTarget)
      }}
    >
      <div className="contract-heading">
        <button
          className="contract-signature"
          type={expandable ? 'button' : 'submit'}
          aria-label={fn.signature}
          aria-expanded={expandable ? !!open : undefined}
          data-tooltip={fn.signature + ' · ' + fn.selector}
          onClick={expandable ? () => setOpen(!open) : undefined}
          disabled={!expandable && result === null}
        >
          {fn.name}
          <span className="muted">
            ({fn.inputs.map(({ name, type }) => [type, name].filter(Boolean).join(' ')).join(', ')})
          </span>
        </button>
        <Copy value={fn.signature} />
        <button className="icon contract-run" aria-label={action} data-tooltip={action} disabled={result === null}>
          <Play />
        </button>
        {expandable && (
          <button
            className="icon"
            type="button"
            aria-label={(open ? 'Collapse ' : 'Expand ') + fn.name}
            aria-expanded={!!open}
            onClick={() => setOpen(!open)}
          >
            <ChevronDown />
          </button>
        )}
      </div>
      {open !== undefined && (
        <div className="contract-inputs" hidden={!open}>
          {fn.stateMutability === 'payable' && (
            <label>
              <span>
                Value <span className="muted">ETH</span>
              </span>
              <input placeholder="0.0" inputMode="decimal" />
            </label>
          )}
          {fn.inputs.map((param, index) => (
            <Parameter key={index} param={param} index={index} />
          ))}
          <button className="btn" disabled={result === null}>
            {read ? 'Query' : 'Preview write'}
          </button>
        </div>
      )}
      {result !== undefined && (
        <div className="contract-result" aria-live="polite" aria-busy={result === null}>
          <CornerDownRight size={14} className="muted" />
          <div>
            <Output result={result} outputs={fn.outputs} />
          </div>
        </div>
      )}
    </form>
  )
}

function Functions({ info, path }: { info: ContractInfo; path: string }) {
  const { preview, toast } = usePreviewToast()
  const [write, setWrite] = useState(!info.functions.some(readable))
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<Record<string, Result>>({})
  // Read only the standard metadata getters automatically, one at a time.
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      for (const signature of getters) {
        if (!info.functions.some((fn) => readable(fn) && fn.signature === signature)) continue
        const result = await query(path, signature, [], controller.signal)
        if (controller.signal.aborted) return
        setResults((previous) => ({ ...previous, [signature]: result }))
      }
    }
    void load()
    return () => controller.abort()
  }, [path, info])

  const filter = term.toLowerCase().trim()
  const matches = info.functions.filter(
    (fn) =>
      readable(fn) !== write && (fn.signature.toLowerCase().includes(filter) || fn.selector.includes(filter)),
  )
  const rank = (fn: ContractFunction) => {
    const index = getters.indexOf(fn.signature)
    return index < 0 ? getters.length : index
  }
  matches.sort((a, b) => rank(a) - rank(b))
  return (
    <>
      <div className="contract-tools">
        <div className="tabs" role="group" aria-label="Function type">
          {['Read', 'Write'].map((label) => {
            const active = write === (label === 'Write')
            return (
              <button
                key={label}
                className={active ? 'active' : ''}
                aria-pressed={active}
                onClick={() => {
                  if (!active) setTerm('')
                  setWrite(label === 'Write')
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
        <label>
          <Search size={15} />
          <input
            type="search"
            aria-label="Search functions"
            value={term}
            placeholder="Search functions"
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
      </div>
      {!matches.length && (
        <div className="load-state">{filter ? 'No matching functions.' : 'No functions of this type.'}</div>
      )}
      {matches.map((fn) => (
        <Method
          key={fn.signature}
          fn={fn}
          path={path}
          initial={!write && getters.includes(fn.signature) ? (results[fn.signature] ?? null) : undefined}
          preview={preview}
        />
      ))}
      {toast}
    </>
  )
}

export default function Interact({ address, token }: { address: string; token?: boolean }) {
  const path = 'contract/' + address + (token ? '?token=1' : '')
  const { data, error, retry } = useData<ContractInfo>(path, () => api(path))
  return (
    <section className="panel interact" aria-label="Contract functions" aria-busy={!data && !error}>
      {error ? (
        <State error={error} retry={retry} />
      ) : !data ? (
        Array.from({ length: 7 }, (_, index) => (
          <div className="contract-method" key={index}>
            <Ghost width={index % 2 ? 156 : 94} />
          </div>
        ))
      ) : (
        <>
          {data.functions.length ? (
            <Functions info={data} path={path} />
          ) : (
            <div className="load-state">No verified contract interface available.</div>
          )}
          <div className="contract-source">
            {data.fallback
              ? 'Standard ERC-20 interface. A verified ABI is unavailable.'
              : data.source &&
                (data.link ? (
                  <a href={data.link} target="_blank" rel="noreferrer">
                    {data.source} <ArrowUpRight size={13} />
                  </a>
                ) : (
                  data.source
                ))}
            {data.implementation && (
              <>
                Implementation <Address value={data.implementation} />
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}
