import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Layers, SlidersHorizontal, ArrowUp, ArrowUpRight, Check, ChevronDown, SquarePen, X } from 'lucide-react'
import { openDialog } from '../openDialog'
import { useMedia } from '../useMedia'
import SwapPreview from './SwapPreview'
import type { useDemoWallet } from './useDemoWallet'
import { parseSwap, protocolProposal, swapRate, type ProtocolProposal, type SwapRequest } from './protocol-proposals'
import { accountName, proposalPath, units, usd } from './wallet-data'
import { ChatSetup } from './ChatSetup'
import CloudflarePayment from './CloudflarePayment'
import { chatPlan, cloudflarePlan } from './chat-session'
import VeniceCredits from './VeniceCredits'
import { Copy } from '../shared'
import TokenIcon from './TokenIcon'
import { protocolSites } from './protocol-sites'
import WalletProtocols, { groups, ProtocolIcon, type Protocol } from './WalletProtocols'
import { protocolSkills } from './protocol-skills'
import './protocol-chat.css'

// The demo handles all messages and payments locally.
const providers = [
  { name: 'Venice', icon: 'venice', models: [
    'Claude Sonnet 5.6', 'GPT-6.3 Astra', 'Qwen 4 Max', 'DeepSeek V4.1 Flash',
  ] },
  { name: 'Cloudflare', icon: 'cloudflare', models: [
    'GLM 4.7 Flash', 'Gemma 4 26B A4B IT', 'GPT-OSS 20B', 'Qwen 3.8 27B',
  ] },
]

type Turn = { protocol?: Protocol; question: string; answer: string; model: string; proposal?: ProtocolProposal }

const protocols = Object.values(groups).flat()
const auction = /\bauctions?\b|\bsolvers?\b/i

// The directory controls browsing only. Resolve examples even when they omit a name.
function skillFor(question: string, swap?: SwapRequest) {
  const example = protocols.find(({ name }) =>
    protocolSkills[name].examples.some(item => item.question === question))
  if (example) return example
  const words = ' ' + question.toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' '
  const named = protocols.find(({ name }) =>
    words.includes(' ' + name.toLowerCase() + ' ') || words.includes(' ' + name.toLowerCase().replaceAll(' ', '') + ' '))
  if (named) return named
  if (swap || auction.test(question)) return protocols.find(item => item.name === 'CoW Swap')
}

function StageProposal({ demo, proposal }: { demo: ReturnType<typeof useDemoWallet>; proposal: ProtocolProposal }) {
  if (demo.accountId === 'meridian') return <span>Switch accounts to propose a transaction.</span>
  const pending = demo.pendingProposal(proposal)
  return pending ? (
    <Link className="stage-swap" to={proposalPath(pending.id)}><Check size={15} />View proposal</Link>
  ) : (
    <button type="button" className="stage-swap" onClick={() => demo.stageProtocol(proposal)}>
      {proposal.kind === 'Swap' ? 'Propose swap' : 'Propose transaction'}
    </button>
  )
}

function reply(protocol: Protocol, question: string, proposal?: ProtocolProposal) {
  const { examples } = protocolSkills[protocol.name]
  const explainAuction = protocol.name === 'CoW Swap' && auction.test(question)
  if (proposal?.kind === 'Swap') {
    const { symbol, amount, toSymbol, toAmount } = proposal
    const quote = `At a sample price of ${units(swapRate)} USDC per ETH, ${units(amount)} ${symbol} would buy ${units(toAmount)} ${toSymbol} before fees.`
    return explainAuction ? quote + ' ' + examples[1].answer : quote
  }
  if (explainAuction) return examples[1].answer
  const match = examples.find(item => item.question === question)
  if (match) return match.answer

  return `This preview uses sample replies. Try “${examples[0].label}” or “${examples[1].label}” to explore ${protocol.name}.`
}

export default function ProtocolChat({ protocol, demo, actions }: {
  protocol?: Protocol
  demo: ReturnType<typeof useDemoWallet>
  actions: ReactNode
}) {
  const [params, setParams] = useSearchParams()
  const setup = params.get('setup') === '1'
  function showSetup(open: boolean) {
    const next = new URLSearchParams(params)
    if (open) next.set('setup', '1')
    else next.delete('setup')
    setParams(next, { replace: true })
  }
  const ready = demo.chat.stage === 'ready'
  const [model, setModel] = useState(providers[0].models[0])
  const provider = providers.find(item => item.models.includes(model))!
  const cloudflare = provider.name === 'Cloudflare'
  const [payment, setPayment] = useState<string>()
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const widget = useRef<HTMLDialogElement>(null)
  const [browse, setBrowse] = useState(false)
  const [useCredits, charge] = useState(false)
  const preview = demo.simulation && (cloudflare || !useCredits || !ready)
  const needsSetup = !cloudflare && !demo.simulation && !ready
  const external = useRef<HTMLDialogElement>(null)
  const site = protocol && protocolSites[protocol.name]
  const compact = useMedia('(max-width: 800px), (min-width: 941px) and (max-width: 1050px)')
  const input = useRef<HTMLTextAreaElement>(null)
  const messages = useRef<HTMLDivElement>(null)
  const harness = useRef<HTMLDialogElement>(null)
  const [balances, setBalances] = useState(false)
  const [proposals, setProposals] = useState(true)
  const prompt = [
    'You are the Ethereum assistant in Terminal. Use the protocol skills relevant to each request.',
    'Ask for clarification if the user’s intent is unclear.',
    balances ? 'Use the selected account’s balances when relevant.' : 'Do not include wallet balances.',
    proposals ? 'Offer supported transactions for review.' : 'Do not propose transactions.',
    'Use illustrative data only. Never request secrets, sign transactions or claim a transaction succeeded.',
  ].join(' ')
  const empty = !turns.length
  useLayoutEffect(() => {
    const log = messages.current
    if (log) log.scrollTop = log.scrollHeight
  }, [turns])

  function prefill(question: string) {
    setBrowse(false)
    setDraft(question)
    requestAnimationFrame(() => input.current?.focus())
  }

  function send() {
    const question = draft.trim()
    if (!question) return
    setBrowse(false)
    if (!preview && cloudflare) {
      setDraft(question)
      setPayment(question)
      return
    }
    if (!preview && !demo.sendChat()) {
      setDraft(question)
      if (!ready) showSetup(true)
      return
    }
    answerQuestion(question)
  }

  function answerQuestion(question: string) {
    const request = parseSwap(question)
    const context = skillFor(question, request)
    const proposal = context && protocolProposal(context.name, question, request)
    let answer = context ? reply(context, question, proposal)
      : 'Choose a protocol to see example questions you can try in this chat.'
    if (balances && proposal?.amount) {
      const available = demo.assets.find(asset => !asset.network && asset.symbol === proposal.symbol)?.amount ?? 0
      answer += ` ${demo.account.name} has ${units(available)} ${proposal.symbol} on Ethereum mainnet.`
    } else if (!context && /\b(my balance|balances?|holdings|what do i own)\b/i.test(question)) {
      answer = balances
        ? `${demo.account.name} holds ${usd(demo.total)} in this demo account.`
        : 'Turn on “Include balances” in Harness settings to ask about your account.'
    }
    setTurns(previous => [...previous, { protocol: context, question, answer, model, proposal }])
    setDraft('')
  }

  return (
    <div className={'protocol-chat' + (empty ? ' chat-empty' : '')}>
      <div className="chat-workspace">
        {(!compact || browse) && (
          <aside className="protocol-browser">
            <WalletProtocols protocol={protocol} ask={prefill}
              widget={protocol?.name === 'CoW Swap' ? () => openDialog(widget.current) : undefined}
              close={compact ? () => setBrowse(false) : undefined} launch={() => openDialog(external.current)} />
          </aside>
        )}
        {site && <dialog className="chat-warning" ref={external} aria-labelledby="external-heading"
          onClick={event => { if (event.target === event.currentTarget) external.current?.close() }}>
          <div>
            <h2 id="external-heading">Leaving Terminal</h2>
            <p>You’re opening <strong>{new URL(site).hostname}</strong> in a new tab. {demo.simulation && 'Your simulation won’t carry over. '}Check the address before connecting a wallet. Transactions there can use real funds.</p>
            <footer>
              <button onClick={() => external.current?.close()}>Cancel</button>
              <a href={site} target="_blank" rel="noopener noreferrer"
                onClick={() => external.current?.close()}>Continue <ArrowUpRight size={15} /></a>
            </footer>
          </div>
        </dialog>}
        {protocol?.name === 'CoW Swap' && (
          <dialog ref={widget} className="chat-widget" aria-label="CoW Swap widget"
            onClick={event => { if (event.target === event.currentTarget) widget.current?.close() }}>
            <div>
              <header>
                <ProtocolIcon icon={protocol.icon} />
                <strong>CoW Swap</strong>
                <button aria-label="Close widget" onClick={() => widget.current?.close()}><X size={17} /></button>
              </header>
              <SwapPreview demo={demo} onAsk={question => {
                widget.current?.close()
                prefill(question)
              }} />
            </div>
          </dialog>
        )}
        <div className="chat-thread" hidden={compact && browse}>
          <div className="chat-toolbar">
            <div className="chat-tools">
              <button className="chat-settings" aria-label="Harness settings" data-tooltip="Harness settings"
                aria-haspopup="dialog" onClick={() => openDialog(harness.current)}>
                <SlidersHorizontal size={16} />
              </button>
              <div popover="auto" id="chat-models" className="chat-popup">
                {providers.map(group => (
                  <section key={group.name}>
                    <small>
                      <img src={'/brand/models/' + group.icon + '.svg'} alt="" />
                      <span>{group.name}</span>
                      <span className="chat-rate">{group.name === 'Venice'
                        ? units(chatPlan.messageCost) + ' USDC per reply'
                        : 'Up to ' + cloudflarePlan.max + ' USDC'}</span>
                    </small>
                    {group.models.map(name => (
                      <button key={name} aria-pressed={name === model} onClick={event => {
                        setModel(name)
                        event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
                      }}>
                        {name}{name === model && <Check size={15} />}
                      </button>
                    ))}
                  </section>
                ))}
              </div>
              <span className="chat-base" tabIndex={0} role="img"
                aria-label={units(demo.loginUSDC) + ' USDC on Base'} data-tooltip={accountName + ' · USDC on Base'}>
                <TokenIcon icon="/brand/tokens/USDC.png" network="Base" size={20} />
                {units(demo.loginUSDC)} USDC
              </span>
              {cloudflare ? <button aria-haspopup="dialog" onClick={() => setPayment('')}
                data-tooltip="Cloudflare per-request payments">x402</button> : demo.simulation ? (ready
                ? <button aria-pressed={useCredits} onClick={() => charge(!useCredits)}
                    data-tooltip="Toggle use of your own demo credits">{useCredits ? usd(demo.credits) : 'Use my credits'}</button>
                : <small>Preview</small>) : ready && <VeniceCredits demo={demo} />}
            </div>
            {actions}
            <div className="chat-context">
              {compact && <button className="feature-toggle" onClick={() => setBrowse(true)}><Layers />Protocols</button>}
              {!empty && <button className="chat-reset" aria-label="New chat" data-tooltip="New chat" onClick={() => {
                setTurns([])
                setDraft('')
                input.current?.focus()
              }}><SquarePen size={17} /></button>}
            </div>
          </div>
          {empty ? (
            <h1 className="chat-welcome">
              <img src="/brand/eth.svg" width="30" height="48" alt="" />
              Ask questions and use protocols on Ethereum
            </h1>
          ) : (
            <div className="chat-log" role="log" aria-label="Conversation" ref={messages}>
              {turns.map((turn, index) => (
                <article key={index}>
                  <p className="chat-question">{turn.question}</p>
                  <div className="chat-answer">
                    {turn.protocol && <ProtocolIcon icon={turn.protocol.icon} />}
                    <div>
                      <strong>{turn.protocol?.name ?? 'Terminal'}</strong>
                      <span>{turn.model}</span>
                      <p>{turn.answer}</p>
                      <div className="chat-answer-actions">
                        {proposals && turn.proposal && <StageProposal demo={demo} proposal={turn.proposal} />}
                        <Copy value={turn.answer} />
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="chat-controls">
            <form onSubmit={event => { event.preventDefault(); send() }}>
              <textarea aria-label="Message" ref={input} value={draft} rows={1} maxLength={4000}
                placeholder="Generate charts about your account and prepare transactions for your approval"
                onChange={event => setDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    send()
                  }
                }} />
              <div>
                <button type="button" popoverTarget="chat-models" className="chat-model"
                  aria-label={provider.name + ', ' + model}>
                  <img src={'/brand/models/' + provider.icon + '.svg'} alt="" />
                  <span>{provider.name}</span>
                  <bdi>{model}</bdi>
                  <ChevronDown size={14} />
                </button>
                {needsSetup ? (
                  <button type="button" className="chat-enable" aria-haspopup="dialog" onClick={() => showSetup(true)}>
                    {demo.chat.active ? 'Resume setup' : 'Enable chat'}
                  </button>
                ) : (
                  <button className="chat-send" aria-label="Send message" disabled={!draft.trim()}><ArrowUp size={20} /></button>
                )}
              </div>
            </form>
            {!cloudflare && ready && !preview && demo.chat.blocked &&
              <small className="chat-blocked" role="status">{demo.chat.blocked}</small>}
          </div>
        </div>
      </div>
      {payment !== undefined && <CloudflarePayment demo={demo} model={model} request={payment}
        close={() => setPayment(undefined)} approve={answerQuestion} />}
      {!demo.simulation && setup && <ChatSetup demo={demo} onClose={() => showSetup(false)} onReady={() => {
        showSetup(false)
        requestAnimationFrame(() => input.current?.focus())
      }} />}
      <dialog className="chat-harness" ref={harness} aria-labelledby="harness-heading"
        onClick={event => { if (event.target === event.currentTarget) harness.current?.close() }}>
        <div>
          <header>
            <h2 id="harness-heading">Harness settings</h2>
            <button aria-label="Close" onClick={() => harness.current?.close()}><X size={18} /></button>
          </header>
          <p>{provider.name} · {model} · x402</p>
          <section>
            <strong>Skills and context</strong>
            <p>This chat has skills and context for all {protocols.length} listed protocols. Ask about any of them without switching chats or selecting one first.</p>
            <details className="harness-skills">
              <summary>Protocol skills</summary>
              {protocols.map(item => (
                <details key={item.name} name="protocol-skill">
                  <summary><ProtocolIcon icon={item.icon} />{item.name}<ChevronDown size={14} /></summary>
                  <p>{protocolSkills[item.name].instruction}</p>
                </details>
              ))}
            </details>
            <details>
              <summary>System prompt</summary>
              <div><p>{prompt}</p><Copy value={prompt} /></div>
            </details>
          </section>
          <div className="harness-option">
            <div>
              <strong>Include balances</strong>
              <p>Use {demo.account.name}’s balance in replies and swap estimates.</p>
            </div>
            <button role="switch" className="wallet-switch" aria-label="Include balances"
              aria-checked={balances} onClick={() => setBalances(!balances)} />
          </div>
          <div className="harness-option">
            <div>
              <strong>Transaction proposals</strong>
              <p>Let chat suggest transactions for you to review in Activity.</p>
            </div>
            <button role="switch" className="wallet-switch" aria-label="Transaction proposals"
              aria-checked={proposals} onClick={() => setProposals(!proposals)} />
          </div>
          <footer>Messages and settings reset when you leave Protocols. This preview runs locally. No messages or payments leave your browser.</footer>
        </div>
      </dialog>
    </div>
  )
}
