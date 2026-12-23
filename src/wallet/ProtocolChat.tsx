import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUp, ArrowUpRight, Check, ChevronDown, SquarePen } from 'lucide-react'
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

type Turn = { question: string; answer: string; model: string }

function reply(protocol: Protocol, question: string) {
  const { examples } = protocolSkills[protocol.name]
  const match = examples.find(item => item.question === question)
  if (match) return match.answer

  if (protocol.name === 'CoW Swap') {
    if (/\bauctions?\b|\bsolvers?\b/i.test(question)) return examples[1].answer
    const swap = question.replaceAll(',', '').match(/\b(\d+(?:\.\d+)?)\s*USDC\b.*\bETH\b/i)
    if (swap && Number(swap[1]) > 0 && Number(swap[1]) <= 1e9) {
      const amount = Number(swap[1])
      const eth = (amount / 3200).toLocaleString('en-US', { maximumFractionDigits: 8 })
      return `At a sample price of 3,200 USDC per ETH, ${amount.toLocaleString('en-US', { maximumFractionDigits: 6 })} USDC would buy about ${eth} ETH before fees. The auction would determine the final amount.`
    }
  }

  return `This preview uses sample replies. Try “${examples[0].label}” or “${examples[1].label}” to explore ${protocol.name}.`
}

export default function ProtocolChat({ protocol }: { protocol: Protocol }) {
  const [model, setModel] = useState(models[0])
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const messages = useRef<HTMLDivElement>(null)
  const skill = protocolSkills[protocol.name]
  const prompt = `You are the ${protocol.name} assistant in an Ethereum wallet. ${skill.instruction} Use illustrative data only. Never request secrets, sign transactions or claim a transaction succeeded.`
  const empty = !turns.length

  useLayoutEffect(() => {
    const log = messages.current
    if (log) log.scrollTop = log.scrollHeight
  }, [turns])

  function send(text: string) {
    const question = text.trim()
    if (!question) return
    setTurns(previous => [...previous, { question, answer: reply(protocol, question), model: model.name }])
    setDraft('')
  }

  return (
    <main id="explorer-content" className={'protocol-chat' + (empty ? ' chat-empty' : '')}>
      <header className="chat-toolbar">
        <Link to="/wallet/protocols"><ArrowLeft size={16} />Protocols</Link>
        {!empty && <h1>{protocol.name}</h1>}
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
          <button popoverTarget="chat-skill" className="chat-skill">
            <i />Skill loaded<ChevronDown size={14} />
          </button>
          <section popover="auto" id="chat-skill" className="chat-popup">
            <header><ProtocolIcon icon={protocol.icon} /><strong>{protocol.name} skill</strong><Copy value={prompt} /></header>
            <small>System prompt</small>
            <p>{prompt}</p>
          </section>
        </div>
        {!empty && (
          <button className="chat-reset" aria-label="New chat" data-tooltip="New chat" onClick={() => {
            setTurns([])
            setDraft('')
            input.current?.focus()
          }}><SquarePen size={17} /></button>
        )}
      </header>
      {empty ? (
        <section className="chat-welcome">
          <ProtocolIcon icon={protocol.icon} />
          <h1>{protocol.name}</h1>
          <p>{protocol.summary}</p>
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
                  <Copy value={turn.answer} />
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
            <small>Simulated replies</small>
            <button aria-label="Send message" disabled={!draft.trim()}><ArrowUp size={20} /></button>
          </div>
        </form>
        <div className="chat-examples">
          {skill.examples.map(example => (
            <button key={example.question} onClick={() => send(example.question)}
              data-tooltip={example.question}>
              {example.label}<ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
