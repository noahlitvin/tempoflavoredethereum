import { useEffect, useRef, useState } from 'react'
import { preload } from 'react-dom'
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  Gauge,
  KeyRound,
  Pause,
  Play,
  RotateCcw,
  Euro,
} from 'lucide-react'
import { catalog, l2Stocks } from './catalog'
import { Ghost } from './ExplorerTable'
import { useSnapshot, type Quote } from './snapshots'
import { TokenLogo, tokenLogoUrl } from './shared'
import { useMedia } from './useMedia'
import CollectiblesSlide, { preloadGallery } from './CollectiblesSlide'
import LendingSlide, { preloadLending } from './LendingSlide'
import PrivacySlide, { preloadPrivacy } from './PrivacySlide'
import DemoRoute from './DemoRoute'
import { CowMark, LlamaMark } from './ServiceMarks'
import VenueHelp from './VenueHelp'
import './login-demo.css'

const quoteTokens = [...catalog, ...l2Stocks]
const quoteDuration = 4000
const groups = [
  { name: 'Stock tokens', symbols: ['NVDAon', 'AAPL', 'GOOGLc', 'TSLAx'] },
  { name: 'Stablecoins', symbols: ['USDC', 'USDT', 'EURC', 'BOLD'] },
  { name: 'DeFi tokens', symbols: ['UNI', 'AAVE', 'ENA', 'LDO'] },
].map(({ name, symbols }) => ({
  name,
  tokens: symbols.map((symbol) => quoteTokens.find((t) => t.symbol === symbol)!),
}))

function SwapHelp() {
  return (
    <VenueHelp
      label="How swap prices work"
      description="CoW Swap runs an auction for your trade. LlamaSwap compares quotes."
    >
      <CowMark />
      <LlamaMark />
    </VenueHelp>
  )
}

type SlideProps = { playing: boolean; quotes?: Quote[]; error: string; retry: () => void }
function TokenSlide({ playing, quotes, error, retry }: SlideProps) {
  const [group, setGroup] = useState(0)
  const [active, setActive] = useState(0)
  const tokens = groups[group].tokens
  const token = tokens[active]
  const l2Stock = l2Stocks.find((stock) => stock.symbol === token.symbol)
  const compact = useMedia('(max-width: 410px)')
  const network = compact && l2Stock?.chain === 'robinhood' ? 'Robinhood' : l2Stock?.network ?? 'Ethereum'
  const quote = quotes?.find((row) => row.address === token.address)
  const price = quote?.price
  const change = quote?.change
  useEffect(() => {
    if (!playing) return
    const timeout = window.setTimeout(() => setActive((active + 1) % tokens.length), quoteDuration)
    return () => window.clearTimeout(timeout)
  }, [active, playing, tokens])

  return (
    <div className="demo-summary demo-trading">
      <h2>Buy and sell tokens on Ethereum</h2>
      <div className="demo-groups">
        {groups.map(({ name }, i) => (
          <button
            key={name}
            aria-pressed={group === i}
            onClick={() => {
              setGroup(i)
              setActive(0)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="demo-panel">
        <div className="demo-token-rows">
          {groups.map(({ name, tokens }, row) => (
            <div
              key={name}
              className="demo-tokens"
              inert={row !== group}
              aria-hidden={row !== group}
            >
              {tokens.map((t, i) => (
                <button
                  key={t.symbol}
                  aria-label={t.symbol}
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                >
                  <span>
                    <TokenLogo token={t} />
                  </span>
                  {t.symbol}
                </button>
              ))}
            </div>
          ))}
        </div>
        <Routes names={tokens.map((t) => t.symbol)} active={active} />
        {error ? (
          <button className="demo-retry" onClick={retry}>
            Prices unavailable. Retry
          </button>
        ) : (
          <div className="demo-values" aria-busy={!quotes}>
            <div>
              <strong>
                {!quotes ? (
                  <Ghost width={78} />
                ) : price == null ? (
                  '—'
                ) : (
                  price.toLocaleString('en-US', {
                    style: 'currency',
                    currency: 'USD',
                    maximumFractionDigits: price < 10 ? 4 : 2,
                  })
                )}
              </strong>
              {token.symbol}
              {groups[group].name === 'Stock tokens' ? (
                <>
                  {' '}
                  · <span className="stock-network">{network}</span>
                </>
              ) : (
                ' price'
              )}
            </div>
            <SwapHelp />
            <div>
              <strong>
                {!quotes ? (
                  <Ghost width={56} />
                ) : change == null ? (
                  '—'
                ) : (
                  <span className={change > 0 ? 'positive' : change < 0 ? 'negative' : undefined}>
                    {change > 0 ? '+' : ''}
                    {change.toFixed(2)}%
                  </span>
                )}
              </strong>
              Change, 24h
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const derivativeVenues = [
  ['Variational', 'Perps'],
  ['Lighter', 'Perps'],
  ['Meridian', 'Perps and Predict'],
  ['Trueo', 'Predict'],
  ['Derive', 'Predict'],
]

function DerivativesSlide() {
  const mobile = useMedia('(max-width: 1023px)')
  // Venue and account centers in the SVG viewBox. Meridian connects to both accounts.
  const [perps, predict] = mobile ? [85.5, 280.25] : [93, 287]
  const venues = mobile ? [38, 114, 190, 190, 266, 342] : [46, 118, 190, 190, 262, 334]
  const routes = venues.map((x, i) => {
    const end = i < 3 ? perps : predict
    return `M${x} 0 C${x} 36 ${end} 32 ${end} 68`
  })
  return (
    <div className="demo-summary demo-derivatives">
      <h2>Trade perpetual futures, binary options, and event&nbsp;contracts on Ethereum</h2>
      <p>Go long or short with leverage or predict events.</p>
      <div className="derivatives-venues">
        {derivativeVenues.map(([name, accounts]) => (
          <div className="demo-glow" key={name} tabIndex={0} data-tooltip={name + ' · ' + accounts}>
            <img src={'/brand/' + name.toLowerCase() + '.svg'} alt={name} width="22" height="22" />
          </div>
        ))}
      </div>
      <svg viewBox="0 0 380 68" className="demo-routes" aria-hidden="true">
        {routes.map((d, i) => (
          <DemoRoute key={d} d={d} delay={i * 0.8} />
        ))}
      </svg>
      <div className="derivatives-examples">
        <div role="group" aria-label="Perps Account">
          <span>Perps Account</span>
          <div className="derivatives-position">
            <img src="/brand/models/anthropic.svg" alt="Anthropic" width="24" height="24" />
            <div>
              <strong>ANT</strong>
              <span>2× leverage</span>
            </div>
            <span className="position-badge">Long</span>
          </div>
          <div className="derivatives-position">
            <div className="euro-mark">
              <Euro size={16} aria-hidden="true" />
            </div>
            <div>
              <strong>EUR</strong>
              <span>5× leverage</span>
            </div>
            <span className="position-badge negative">Short</span>
          </div>
        </div>
        <div role="group" aria-label="Predict Account">
          <span>Predict Account</span>
          <div className="derivatives-event bitcoin-event">
            <strong>BTC over $100k in 2027?</strong>
            <span className="position-badge">Yes</span>
          </div>
          <div className="derivatives-event election-event">
            <strong>Republican US president in 2028?</strong>
            <span className="position-badge negative">No</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function Routes({
  names,
  active,
  layer = 'tokens',
}: {
  names: string[]
  active: number
  layer?: 'tokens' | 'permissions'
}) {
  const permissions = layer === 'permissions'
  const height = permissions ? 38 : 64
  return (
    <svg
      key={names[active]}
      className="demo-routes"
      aria-hidden="true"
      viewBox={permissions ? '50 0 280 38' : '0 0 380 64'}
      preserveAspectRatio="none"
    >
      {names.map((name, i) => {
        const x = permissions ? 190 + (i - 0.5) * 140 : (i + 0.5) * (380 / names.length)
        const d = `M${x} 0 C${x} ${height * 0.55} 190 ${height * 0.45} 190 ${height}`
        return (
          <DemoRoute
            key={name}
            d={d}
            delay={((i - active + names.length) % names.length) * (permissions ? 3 : 1.25)}
            duration={permissions ? 1.1 : 1.8}
            selected={i === active}
            variant={permissions ? 'permissions' : undefined}
          />
        )
      })}
    </svg>
  )
}

const models = [
  ['Claude', 'claude'],
  ['DeepSeek', 'deepseek'],
  ['Qwen', 'qwen'],
  ['GPT', 'openai'],
]
const providers = [
  ['OpenRouter', 'openrouter'],
  ['Venice', 'venice'],
]

// Each half has a direct route on the outside and a provider serving two models.
function InferenceRoutes() {
  return (
    <div className="agent-network">
      <svg className="demo-routes" viewBox="0 0 380 144" preserveAspectRatio="none" aria-hidden="true">
        {[false, true].map((right) => (
          <g key={String(right)} transform={right ? 'translate(380 0) scale(-1 1)' : undefined}>
            {[
              'M190 0 C190 22 24 1 24 72 C24 108 47.5 115 47.5 144',
              'M190 0 C190 20 95 18 95 44',
              'M95 100 C95 122 47.5 119 47.5 144',
              'M95 100 C95 122 142.5 119 142.5 144',
            ].map((d, i) => (
              <DemoRoute
                key={d}
                d={d}
                delay={(right ? 2.4 : 0) + [0, 0.7, 1.85, 2.4][i]}
                duration={i ? 1 : 2.4}
              />
            ))}
          </g>
        ))}
      </svg>
      <div className="agent-providers">
        {providers.map(([label, id]) => (
          <div key={id}>
            <img src={'/brand/models/' + id + '.svg'} alt="" width="20" height="20" />
            {label}
          </div>
        ))}
      </div>
    </div>
  )
}

function AgentSlide() {
  const [limited, setLimited] = useState(true)
  return (
    <div className="demo-summary demo-agents">
      <h2>Transact with AI agents on Ethereum</h2>
      <p>Ask an agent to prepare Ethereum transactions for you, or let it send them within limits you set.</p>
      <div className="agent-permissions">
        <div
          className="demo-groups"
          role="group"
          aria-label="Agent permissions"
          aria-describedby="agent-policy"
        >
          <button aria-pressed={limited} onClick={() => setLimited(true)}>
            <Gauge size={15} />
            Daily limit
          </button>
          <button aria-pressed={!limited} onClick={() => setLimited(false)}>
            <FileCheck2 size={15} />
            Review each
          </button>
        </div>
        <div className="agent-policy" id="agent-policy" aria-live="polite" aria-atomic="true">
          <div className="demo-panel" key={String(limited)}>
            {limited ? (
              <>
                <h3>
                  <KeyRound size={14} />
                  Session Key
                </h3>
                <dl>
                  <div>
                    <dt>Limit</dt>
                    <dd>Max 25 USDC per day</dd>
                  </div>
                  <div>
                    <dt>Recipient</dt>
                    <dd>tempoflavoredethereum.eth</dd>
                  </div>
                </dl>
              </>
            ) : (
              <>
                <h3>
                  <FileCheck2 size={14} />
                  Manual Approval
                </h3>
                <div className="agent-approval">You approve each transaction in the app before it’s sent.</div>
              </>
            )}
          </div>
        </div>
      </div>
      <Routes
        names={['Daily limit', 'Review each']}
        active={limited ? 0 : 1}
        layer="permissions"
      />
      <div className="agent-label">
        <Bot size={18} strokeWidth={1.6} />
        Your agent
      </div>
      <InferenceRoutes />
      <div className="agent-marks">
        {models.map(([label, id]) => (
          <div key={id}>
            <img src={'/brand/models/' + id + '.svg'} alt="" width="32" height="32" />
            {label}
          </div>
        ))}
      </div>
    </div>
  )
}

const slides = [
  { name: 'Tokens', View: TokenSlide },
  { name: 'Lending', View: LendingSlide },
  { name: 'Derivatives', View: DerivativesSlide },
  { name: 'Collectibles', View: CollectiblesSlide },
  { name: 'AI agents', View: AgentSlide },
  { name: 'Privacy', View: PrivacySlide },
]
export default function LoginDemo() {
  const swipe = useRef<React.Touch | null>(null)
  const { data, error, retry } = useSnapshot('tokens')
  const lending = useSnapshot('lend')
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [cycle, restart] = useState(0)
  const { name, View } = slides[index]
  useEffect(() => {
    // Mounting the carousel warms every slide, even when autoplay is off.
    for (const { tokens } of groups) {
      for (const token of tokens) {
        preload(tokenLogoUrl(token), { as: 'image', referrerPolicy: 'no-referrer' })
      }
    }
    preloadLending()
    preload('/brand/eth.svg', { as: 'image' })
    for (const [name] of derivativeVenues) preload('/brand/' + name.toLowerCase() + '.svg', { as: 'image' })
    for (const [, id] of [...models, ...providers]) preload('/brand/models/' + id + '.svg', { as: 'image' })
    preload('/brand/models/anthropic.svg', { as: 'image' })
    preloadGallery()
    preloadPrivacy()
  }, [])
  useEffect(() => {
    if (!playing) return
    const duration = index === 0 ? quoteDuration * groups[0].tokens.length : 12000
    const timer = window.setTimeout(() => setIndex((index + 1) % slides.length), duration)
    return () => window.clearTimeout(timer)
  }, [index, playing, cycle])
  function show(i: number) {
    setIndex((i + slides.length) % slides.length)
    setPlaying(false)
  }
  return (
    <section
      className="login-demo"
      aria-label="Account features"
      aria-roledescription="carousel"
      onTouchStart={(event) => {
        swipe.current = event.touches.length === 1 ? event.touches[0] : null
      }}
      onTouchEnd={(event) => {
        const start = swipe.current
        swipe.current = null
        if (!start) return
        const end = event.changedTouches[0]
        const dx = end.clientX - start.clientX
        if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(end.clientY - start.clientY))
          show(index + (dx < 0 ? 1 : -1))
      }}
    >
      <div className="demo-controls">
        <button
          aria-label={playing ? 'Pause carousel' : 'Play carousel'}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button
          aria-label="Restart carousel"
          onClick={() => {
            setIndex(0)
            restart((c) => c + 1)
            setPlaying(true)
          }}
        >
          <RotateCcw />
        </button>
      </div>
      <div
        className="demo-slide"
        key={cycle + '-' + index}
        role="group"
        aria-roledescription="slide"
        aria-label={name}
        onFocus={() => setPlaying(false)}
        onPointerDown={() => setPlaying(false)}
      >
        <View
          playing={playing}
          rates={lending.data ?? (lending.error ? null : undefined)}
          quotes={data && [...data.rows, ...(data.stockQuotes ?? [])]}
          error={error}
          retry={retry}
        />
      </div>
      <div className="demo-pages" role="group" aria-label="Select a slide">
        <button aria-label="Previous slide" onClick={() => show(index - 1)}>
          <ChevronLeft size={15} />
        </button>
        {slides.map((slide, i) => (
          <button
            key={slide.name}
            aria-label={'Show ' + slide.name}
            aria-pressed={index === i}
            onClick={() => show(i)}
          >
            <span />
          </button>
        ))}
        <button aria-label="Next slide" onClick={() => show(index + 1)}>
          <ChevronRight size={15} />
        </button>
      </div>
    </section>
  )
}
