import { useEffect, useState } from 'react'
import { preload } from 'react-dom'
import { FilePenLine, Globe } from 'lucide-react'

const items = [
  { label: 'NFTs', caption: 'Collect the most valuable digital art.' },
  { label: 'Domains', caption: 'Give your Ethereum account a readable name.' },
  {
    label: 'Attestations',
    caption: 'Onchain posts stay in Ethereum’s public history, signed by your account, forever.',
  },
]

const works = [
  ['CryptoPunks', '/brand/collections/cryptopunks.avif'],
  ['Milady Maker', '/brand/collections/milady.avif'],
  ['Chromie Squiggle by Snowfro', '/brand/collections/squiggle.webp'],
  ['Bored Ape Yacht Club', '/brand/collections/bayc.avif'],
]

export function preloadGallery() {
  for (const [, url] of works) preload(url, { as: 'image', fetchPriority: 'low' })
  galleryCurve()
}

const names = [
  ['eth', 'ENS'],
  ['gwei', 'Gwei Name Service'],
  ['wei', 'Wei Name Service'],
]

// Project the strip onto a rounded surface. A fixed displacement map lets the
// artwork move underneath it without rebuilding geometry on each frame.
let curveMap: string
function galleryCurve() {
  if (curveMap) return curveMap
  const canvas = document.createElement('canvas')
  canvas.width = 508
  canvas.height = 200
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(canvas.width, canvas.height)
  for (let x = 0; x < canvas.width; x++) {
    const u = (x + 0.5 - canvas.width / 2) / 190
    const depth = u * u
    for (let y = 0; y < canvas.height; y++) {
      const v = (y + 0.5 - canvas.height / 2) / 100
      const i = (y * canvas.width + x) * 4
      pixels.data[i] = 127.5 + 108 * u * depth
      pixels.data[i + 1] = 127.5 + 72 * v * depth
      pixels.data[i + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  curveMap = canvas.toDataURL()
  return curveMap
}

function ArtCarousel() {
  return (
    <div className="nft-prints">
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter
          id="art-curve"
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="508"
          height="200"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            x="0"
            y="0"
            width="508"
            height="200"
            href={galleryCurve()}
            result="curve"
            preserveAspectRatio="none"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="curve"
            xChannelSelector="R"
            yChannelSelector="G"
            scale="8"
          />
        </filter>
      </svg>
      <div className="nft-band">
        {[0, 1].map((copy) => (
          <div key={copy} aria-hidden={copy === 1}>
            {works.map(([name, url]) => (
              <img key={name} src={url} alt={name} draggable={false} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function Attestations({ playing }: { playing: boolean }) {
  return (
    <div className="attestation-routes">
      <div className="attestation-paths">
        <span>
          <FilePenLine />
          Calldata
        </span>
        <span>
          <svg
            width="24"
            height="24"
            viewBox="0 0 500 500"
            fill="currentColor"
            fillRule="evenodd"
            aria-hidden="true"
          >
            <path d="M219 31h62l135 394v45H85v-45ZM231 127h39l85 248v28H146v-28Z" />
            <path opacity=".6" d="M231 127h39l85 248v28H146v-28ZM241 219h19l39 112v15h-97v-15Z" />
            <path opacity=".24" d="M241 219h19l39 112v15h-97v-15Z" />
          </svg>
          EAS
        </span>
      </div>
      <svg viewBox="0 0 280 52" width="280" height="52" className="demo-routes" aria-hidden="true">
        {[70, 210].map((x) => {
          const path = 'M' + x + ' 0 C' + x + ' 36 140 16 140 52'
          return (
            <g key={x}>
              <path d={path} fill="none" stroke="currentColor" strokeDasharray="2 4" strokeLinecap="round" />
              {playing && (
                <circle r="2.5" fill="var(--primary)">
                  <animateMotion dur="2s" path={path} repeatCount="indefinite" />
                </circle>
              )}
            </g>
          )
        })}
      </svg>
      <img alt="" src="/brand/eth.svg" width="18" height="30" />
      <span>Stored on Ethereum</span>
    </div>
  )
}

export default function CollectiblesSlide({ playing }: { playing: boolean }) {
  const [selected, select] = useState(0)
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => select((i) => (i + 1) % items.length), 4000)
    return () => window.clearInterval(timer)
  }, [playing])
  return (
    <div className="demo-summary demo-collectibles">
      <h2>Collect and publish on Ethereum</h2>
      <div className="demo-groups">
        {items.map(({ label }, i) => (
          <button key={label} aria-pressed={i === selected} onClick={() => select(i)}>
            {label}
          </button>
        ))}
      </div>
      <div className="demo-panel" key={selected}>
        <p>{items[selected].caption}</p>
        <div className="collectible-example">
          {selected === 0 && <ArtCarousel />}
          {selected === 1 && (
            <dl className="domain-names">
              {names.map(([suffix, service]) => (
                <div key={suffix}>
                  <dt>
                    <Globe aria-hidden="true" size={16} />
                    tempoflavoredethereum.{suffix}
                  </dt>
                  <dd>{service}</dd>
                </div>
              ))}
            </dl>
          )}
          {selected === 2 && <Attestations playing={playing} />}
        </div>
      </div>
    </div>
  )
}
