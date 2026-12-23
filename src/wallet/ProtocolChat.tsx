import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUp, ArrowUpRight, Check, ChevronDown, SquarePen, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { useMedia } from '../useMedia'
import SwapPreview, { StageSwap, type SwapRequest } from './SwapPreview'
import { quoteSwap, swapRate, type useDemoWallet } from './useDemoWallet'
import { units, usd } from './wallet-data'
import { ChatSetup } from './ChatSetup'
import { chatPlan } from './chat-session'
import VeniceCredits from './VeniceCredits'
import LlamaSwapPanel from './LlamaSwapPanel'
import { Copy } from '../shared'
import { ProtocolIcon, type Protocol } from './WalletProtocols'
import { protocolSkills } from './protocol-skills'
import './protocol-chat.css'

// A short selection from Venice's text model catalog. This demo runs entirely locally.
const models = [
  { name: 'Claude Sonnet 5.6', icon: 'claude' },
  { name: 'GPT-6.3 Astra', icon: 'openai' },
  { name: 'Qwen 4 Max', icon: 'qwen' },
  { name: 'DeepSeek V4.1 Flash', icon: 'deepseek' },
]

type Turn = { question: string; answer: string; model: string; swap?: SwapRequest }

function parseSwap(question: string): SwapRequest | undefined {
  const text = question.toUpperCase().replace(/(\d),(?=\d{3}\b)/g, '$1')
  const match = text.match(/(?:^|\s|\$)(\d{1,10}(?:\.\d{1,8})?|\.\d{1,8})\s*(USDC|ETH)\b/)
  if (!match) return
  const sell = match[2] === 'ETH' ? 'ETH' : 'USDC'
  if (!(sell === 'ETH' ? /\bUSDC\b/ : /\bETH\b/).test(text)) return
  const amount = Number(match[1])
  if (quoteSwap(sell, amount) >= 1e-8) return { sell, amount }
}

function reply(protocol: Protocol, question: string, swap?: SwapRequest) {
  const { examples } = protocolSkills[protocol.name]
  const explainAuction = protocol.name === 'CoW Swap' && /\bauctions?\b|\bsolvers?\b/i.test(question)
  if (swap) {
    const { sell, amount } = swap
    const buy = sell === 'ETH' ? 'USDC' : 'ETH'
    const quote = `At a sample price of ${units(swapRate)} USDC per ETH, ${units(amount)} ${sell} would buy ${units(quoteSwap(sell, amount))} ${buy} before fees.`
    return explainAuction ? quote + ' ' + examples[1].answer : quote
  }
  if (explainAuction) return examples[1].answer
  const match = examples.find(item => item.question === question)
  if (match) return match.answer

  return `This preview uses sample replies. Try “${examples[0].label}” or “${examples[1].label}” to explore ${protocol.name}.`
}

export default function ProtocolChat({ protocol, demo }: { protocol: Protocol; demo: ReturnType<typeof useDemoWallet> }) {
  const [params, setParams] = useSearchParams()
  const setup = params.get('setup') === '1'
  function showSetup(open: boolean) {
    const next = new URLSearchParams(params)
    if (open) next.set('setup', '1')
    else next.delete('setup')
    setParams(next, { replace: true })
  }
  const ready = demo.chat.stage === 'ready'
  const [model, setModel] = useState(models[0])
  const [turns, setTurns] = useState<Turn[]>([])
  const [appOpen, setAppOpen] = useState(false)
  const compact = useMedia('(max-width: 800px), (min-width: 941px) and (max-width: 1050px)')
  const warning = useRef<HTMLDialogElement>(null)
  const llama = protocol.name === 'LlamaSwap'
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const messages = useRef<HTMLDivElement>(null)
  const skill = protocolSkills[protocol.name]
  const prompt = `You are the ${protocol.name} assistant in an Ethereum wallet. ${skill.instruction} Use illustrative data only. Never request secrets, sign transactions or claim a transaction succeeded.`
  const empty = !turns.length
  const skillButton = (
    <button popoverTarget="chat-skill" className="chat-skill">
      <i />Skill loaded<ChevronDown size={14} />
    </button>
  )

  useLayoutEffect(() => {
    const log = messages.current
    if (log) log.scrollTop = log.scrollHeight
  }, [turns])

  function send(text: string) {
    const question = text.trim()
    if (!question) return
    if (!demo.sendChat()) {
      setDraft(question)
      if (!ready) showSetup(true)
      return
    }
    const swap = protocol.name === 'CoW Swap' ? parseSwap(question) : undefined
    setTurns(previous => [...previous, { question, answer: reply(protocol, question, swap), model: model.name, swap }])
    setDraft('')
  }

  return (
    <main id="explorer-content" className={'protocol-chat' + (empty ? ' chat-empty' : '')}>
      <header className="chat-toolbar">
        <Link to="/terminal/protocols"><ArrowLeft size={16} />Protocols</Link>
        {!empty && <><h1>{protocol.name}</h1>{skillButton}</>}
        <div className="chat-tools">
          <button popoverTarget="chat-models" className="chat-model">
            <img src="/brand/models/venice.svg" alt="" />
            <span>Venice</span> {model.name}<ChevronDown size={14} />
          </button>
          <div popover="auto" id="chat-models" className="chat-popup">
            <small>Venice models</small>
            {models.map(item => (
              <button key={item.name} aria-pressed={item === model} onClick={event => {
                setModel(item)
                event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
              }}>
                <img src={'/brand/models/' + item.icon + '.svg'} alt="" />{item.name}
                {item === model && <Check size={15} />}
              </button>
            ))}
          </div>
          {ready ? <VeniceCredits demo={demo} /> : (
            <button className="chat-enable" aria-haspopup="dialog" onClick={() => showSetup(true)}>
              {demo.chat.active ? 'Resume setup' : 'Enable chat'}
            </button>
          )}
        </div>
        {!empty && (
          <button className="chat-reset" aria-label="New chat" data-tooltip="New chat" onClick={() => {
            setTurns([])
            setDraft('')
            input.current?.focus()
          }}><SquarePen size={17} /></button>
        )}
      </header>
      <div className="chat-workspace">
        <div className="chat-thread" hidden={appOpen && compact}>
          {empty ? (
            <section className="chat-welcome">
              <ProtocolIcon icon={protocol.icon} />
              <h1>{protocol.name}</h1>
              <div className="chat-intro"><p>{protocol.summary}</p>{skillButton}</div>
            </section>
          ) : (
            <div className="chat-log" role="log" aria-label="Conversation" ref={messages}>
              {turns.map((turn, index) => (
                <article key={index}>
                  <p className="chat-question">{turn.question}</p>
                  <div className="chat-answer">
                    <ProtocolIcon icon={protocol.icon} />
                    <div>
                      <strong>{protocol.name}</strong>
                      <span>{turn.model}</span>
                      <p>{turn.answer}</p>
                      <div className="chat-answer-actions">
                        {turn.swap && <StageSwap demo={demo} {...turn.swap} />}
                        <Copy value={turn.answer} />
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="chat-controls">
            <form onSubmit={event => { event.preventDefault(); send(draft) }}>
              <textarea aria-label="Message" ref={input} value={draft} rows={1} maxLength={4000}
                placeholder={'Ask about ' + protocol.name + '…'}
                onChange={event => setDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    send(draft)
                  }
                }} />
              <div>
                <small role="status">{ready
                  ? demo.chat.blocked || 'Simulated replies · ' + usd(chatPlan.messageCost) + ' each'
                  : 'Simulated replies'}</small>
                <button aria-label="Send message" disabled={!draft.trim()}><ArrowUp size={20} /></button>
              </div>
            </form>
            <div className="chat-examples">
              {(protocol.name === 'CoW Swap' || llama) && !appOpen && (
                <button className="chat-launch" aria-haspopup={llama ? 'dialog' : undefined}
                  onClick={() => llama ? openDialog(warning.current) : setAppOpen(true)}>
                  Use the app<ArrowUpRight size={14} />
                </button>
              )}
              {skill.examples.map(example => (
                <button key={example.question} onClick={() => send(example.question)}
                  data-tooltip={example.question}>
                  {example.label}<ArrowUpRight size={14} />
                </button>
              ))}
            </div>
          </div>
        </div>
        {llama && (
          <>
            <dialog className="chat-warning" ref={warning} aria-labelledby="llama-heading"
              onClick={event => { if (event.target === event.currentTarget) warning.current?.close() }}>
              <div>
                <h2 id="llama-heading">Open LlamaSwap?</h2>
                <p>This loads <strong>swap.defillama.com</strong> inside Terminal. It uses its own wallet connection and can submit <strong>real transactions</strong>. Review each request in your wallet before signing.</p>
                <footer>
                  <button onClick={() => warning.current?.close()}>Cancel</button>
                  <button onClick={() => { warning.current?.close(); setAppOpen(true) }}>Load app</button>
                </footer>
              </div>
            </dialog>
            {appOpen && <LlamaSwapPanel close={() => setAppOpen(false)} />}
          </>
        )}
        {protocol.name === 'CoW Swap' && (
          <aside className="chat-app" aria-label="CoW Swap app" hidden={!appOpen}>
            <header>
              <ProtocolIcon icon={protocol.icon} />
              <strong>CoW Swap</strong>
              <button aria-label="Close app" onClick={() => setAppOpen(false)}><X size={17} /></button>
            </header>
            <SwapPreview demo={demo} onAsk={question => {
              send(question)
              if (compact) setAppOpen(false)
            }} />
            <button className="chat-external" onClick={() => openDialog(warning.current)}>
              Open swap.cow.fi <ArrowUpRight size={14} />
            </button>
            <dialog className="chat-warning" ref={warning} aria-labelledby="external-heading"
              onClick={event => { if (event.target === event.currentTarget) warning.current?.close() }}>
              <div>
                <h2 id="external-heading">Leaving Terminal</h2>
                <p>You’re opening <strong>swap.cow.fi</strong> in a new tab. Check the address before connecting your wallet and review each request before signing.</p>
                <footer>
                  <button onClick={() => warning.current?.close()}>Cancel</button>
                  <a href="https://swap.cow.fi/" target="_blank" rel="noopener noreferrer"
                    onClick={() => warning.current?.close()}>Continue <ArrowUpRight size={15} /></a>
                </footer>
              </div>
            </dialog>
          </aside>
        )}
      </div>
      {setup && <ChatSetup demo={demo} onClose={() => showSetup(false)} onReady={() => {
        showSetup(false)
        requestAnimationFrame(() => input.current?.focus())
      }} />}
      <section popover="auto" id="chat-skill" className="chat-popup">
        <header><ProtocolIcon icon={protocol.icon} /><strong>{protocol.name} skill</strong><Copy value={prompt} /></header>
        <small>System prompt</small>
        <p>{prompt}</p>
      </section>
    </main>
  )
}
