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
import { SnapshotDate, useSnapshot, type Quote } from './snapshots'
import { TokenLogo, tokenLogoUrl } from './shared'
import { useMedia } from './useMedia'
import CollectiblesSlide, { preloadGallery } from './CollectiblesSlide'
import LendingSlide, { preloadLending } from './LendingSlide'
import VenueHelp from './VenueHelp'
import './login-demo.css'

const quoteTokens = [...catalog, ...l2Stocks]
const quoteDuration = 4000
const groups = [
  { name: 'Stablecoins', symbols: ['USDC', 'USDT', 'EURC', 'BOLD'] },
  { name: 'Stock tokens', symbols: ['NVDAon', 'AAPL', 'GOOGLc', 'TSLAx'] },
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
      <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M2.9 5h18.2l-2 2.9h3.8L21.8 11q-.65 1.8-3.5 1.8l-1.6 5Q16.2 20 14 20h-4q-2.2 0-2.8-2.2l-1.6-5Q2.7 12.8 2.1 11L1 7.9h3.9ZM8 11a1.35 1.45 0 1 0 2.7 0A1.35 1.45 0 1 0 8 11m5.3 0a1.35 1.45 0 1 0 2.7 0 1.35 1.45 0 1 0-2.7 0"
        />
      </svg>
      <svg viewBox="-1.15 .3 16 16" width="18" height="18" fill="currentColor" aria-hidden="true">
        <path d="M13.6125 11.7313C13.4946 11.6869 13.254 11.6774 13.1111 11.6457C11.783 11.3522 10.7291 10.6179 10.231 9.40744C9.96804 8.76907 9.89581 8.10375 9.73776 7.44233C9.35096 5.82532 8.55191 4.04208 6.95336 3.1805C6.8706 3.13585 6.59093 3.03422 6.5501 2.99246C6.47019 2.91058 6.41926 2.56887 6.37865 2.44338C6.12554 1.65914 5.61296 1.09278 4.80205 0.773284C4.61041 0.697988 4.13712 0.502753 4.19573 0.868125L5.20421 2.95749L4.61129 2.94741C4.30967 2.51805 4.20891 1.9019 3.86448 1.50794C3.67569 1.29172 3.17211 0.832328 2.93217 0.674124C2.62462 0.471277 2.56711 0.802292 2.59762 1.0288C2.65536 1.45568 3.04523 2.0813 3.38197 2.37158C3.62454 2.5806 4.00321 2.77274 4.21505 2.96921C4.23349 2.98629 4.24622 2.98793 4.23832 3.01921C3.49898 3.17617 3.1372 3.83224 2.61431 4.26426C2.3432 4.4881 1.99218 4.69485 1.6629 4.83331C1.27413 4.99665 0.392754 5.19847 0.146232 5.48998C-0.0803133 5.75784 -0.0618735 6.10326 0.330849 6.18781C-0.169658 6.762 0.0641315 7.53532 0.934532 7.50385C1.42428 7.48615 1.90745 7.28927 2.42705 7.31931C3.62739 7.38864 4.71117 8.43702 5.90712 7.43246C6.05486 7.30841 6.22762 6.98418 6.44517 7.17448C6.61442 7.32281 6.46997 7.46394 6.35714 7.58675C6.03137 7.94143 5.45096 8.2241 4.95176 8.26545C4.82159 8.27614 4.67758 8.25742 4.54565 8.26545C4.73115 9.19122 4.57199 10.1386 4.61063 11.0744C4.67495 12.6306 5.12694 14.8039 6.60256 15.7294C6.83767 15.8767 7.24071 16.0936 7.51665 15.9563C9.55402 14.5915 11.6419 13.2897 13.6562 11.8967C13.7221 11.8334 13.6973 11.7634 13.6125 11.7313ZM4.83915 5.30174C4.19552 5.3326 4.10178 4.43934 4.71556 4.341C5.46018 4.22147 5.55062 5.26759 4.83915 5.30174Z" />
      </svg>
    </VenueHelp>
  )
}

type SlideProps = { playing: boolean; quotes?: Quote[]; error: string; retry: () => void }
function TokenSlide({ playing, quotes, error, retry }: SlideProps) {
  const [group, setGroup] = useState(() => groups.findIndex((g) => g.name === 'Stock tokens'))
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
        <Routes names={tokens.map((t) => t.symbol)} active={active} playing={playing} />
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
  ['Veranta', 'Perps'],
  ['Lighter', 'Perps'],
  ['Meridian', 'Perps and Predict'],
  ['Trueo', 'Predict'],
  ['Derive', 'Predict'],
]

function DerivativesSlide({ playing }: SlideProps) {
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
      <h2>Trade derivatives and event&nbsp;contracts on Ethereum</h2>
      <p>Go long or short with leverage and trade event contracts.</p>
      <div className="derivatives-venues">
        {derivativeVenues.map(([name, accounts]) => (
          <div className="derivatives-source" key={name} tabIndex={0} data-tooltip={name + ' · ' + accounts}>
            <img src={'/brand/' + name.toLowerCase() + '.svg'} alt={name} width="22" height="22" />
          </div>
        ))}
      </div>
      <svg viewBox="0 0 380 68" className="demo-routes" aria-hidden="true">
        {routes.map((d, i) => (
          <g key={d}>
            <path d={d} fill="none" stroke="currentColor" strokeDasharray="2 4" strokeLinecap="round" />
            {playing && (
              <circle r="3" fill="var(--primary)">
                <animateMotion dur="3s" begin={-i * 0.5 + 's'} repeatCount="indefinite" path={d} />
              </circle>
            )}
          </g>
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
          <div className="derivatives-event">
            <strong>BTC over $100k in 2027?</strong>
            <span className="position-badge">Yes</span>
          </div>
          <div className="derivatives-event">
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
  playing,
  layer = 'tokens',
}: {
  names: string[]
  active: number
  playing: boolean
  layer?: 'tokens' | 'permissions'
}) {
  const permissions = layer === 'permissions'
  const height = permissions ? 38 : 64
  return (
    <svg className="demo-routes" aria-hidden="true" viewBox={`0 0 380 ${height}`} preserveAspectRatio="none">
      {names.map((name, i) => {
        const x = permissions ? 190 + (i - 0.5) * 140 : (i + 0.5) * (380 / names.length)
        const d = `M${x} 0 C${x} ${height * 0.55} 190 ${height * 0.45} 190 ${height}`
        return (
          <g key={name}>
            <path
              d={d}
              opacity={permissions && i !== active ? 0.45 : 1}
              fill="none"
              stroke={permissions && i === active ? 'var(--primary)' : 'currentColor'}
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
            {i === active && playing && (
              <circle r="3" fill="var(--primary)">
                <animateMotion dur={permissions ? '1.9s' : quoteDuration / 2 + 'ms'} repeatCount="indefinite" path={d} />
                {!permissions && (
                  <animate
                    attributeName="opacity"
                    values="0;1;1;0"
                    keyTimes="0;0.1;0.9;1"
                    dur={quoteDuration / 2 + 'ms'}
                    repeatCount="indefinite"
                  />
                )}
              </circle>
            )}
          </g>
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
function InferenceRoutes({ playing }: { playing: boolean }) {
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
            ].map((d, i) => {
              const begin = -(right ? 2 : 0) - [0, 3, 2, 0][i] + 's'
              return (
                <g key={d}>
                  <path d={d} fill="none" stroke="currentColor" strokeDasharray="2 4" strokeLinecap="round" />
                  {playing && (
                    <circle r="2.5" fill="var(--primary)">
                      <animateMotion
                        dur="4s"
                        begin={begin}
                        repeatCount="indefinite"
                        path={d}
                        keyTimes={i ? '0;0.22;1' : '0;0.6;1'}
                        keyPoints="0;1;1"
                        calcMode="linear"
                      />
                      <animate
                        attributeName="opacity"
                        values="0;1;1;0;0"
                        keyTimes={i ? '0;0.04;0.18;0.22;1' : '0;0.04;0.56;0.6;1'}
                        begin={begin}
                        dur="4s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  )}
                </g>
              )
            })}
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

function AgentSlide({ playing }: SlideProps) {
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
        playing={playing}
        layer="permissions"
      />
      <div className="derivatives-source">
        <Bot size={18} strokeWidth={1.6} />
        Your agent
      </div>
      <InferenceRoutes playing={playing} />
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
      {index < 2 && <SnapshotDate value={index === 0 ? data?.updatedAt : lending.data?.updatedAt} />}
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
