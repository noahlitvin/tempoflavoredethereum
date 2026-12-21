import { useEffect, useState } from 'react'
import { preload } from 'react-dom'
import { FilePenLine, Globe } from 'lucide-react'
import DemoRoute from './DemoRoute'

const items = [
  { label: 'NFTs', caption: 'Create and collect the most valuable digital art.' },
  { label: 'Domains', caption: 'Give your Ethereum account a readable name.' },
  {
    label: 'Attestations',
    caption: 'Onchain posts stay in Ethereum’s public history, signed by your account, forever.',
  },
]

// OpenSea Ethereum collections by all-time USD trading volume. Sources in docs/branding.md.
const works = [
  ['Bored Ape Yacht Club', 'boredapeyachtclub'],
  ['CryptoPunks', 'cryptopunks'],
  ['Mutant Ape Yacht Club', 'mutant-ape-yacht-club'],
  ['Azuki', 'azuki'],
  ['Pudgy Penguins', 'pudgypenguins'],
  ['Otherdeed for Otherside', 'otherdeed'],
  ['CLONE X - X TAKASHI MURAKAMI', 'clonex'],
  ['Doodles', 'doodles-official'],
  ['Bored Ape Kennel Club', 'bored-ape-kennel-club'],
  ['Meebits', 'meebits'],
  ['Milady Maker', 'milady'],
  ['Cool Cats', 'cool-cats-nft'],
  ['BEANZ Official', 'beanzofficial'],
  ['Lil Pudgys', 'lilpudgys'],
  ['Audioglyphs', 'audioglyphs'],
  ['Hashmasks', 'hashmasks'],
  ['Loot (for Adventurers)', 'lootproject'],
  ['CrypToadz by GREMPLIN', 'cryptoadz-by-gremplin'],
  ['Memeland Captainz', 'memelandcaptainz'],
  ['World of Women', 'world-of-women-nft'],
  ['Chromie Squiggle by Snowfro', 'chromie-squiggle-by-snowfro'],
  ['Azuki Elementals', 'azukielementals'],
  ['Bored Ape Chemistry Club', 'bored-ape-chemistry-club'],
  ['mfers', 'mfers'],
  ['HYTOPIA Worlds', 'topia-worlds'],
  ['ENS: Ethereum Name Service', 'ens'],
  ['Opepen Edition', 'opepen-edition'],
  ['HAPE PRIME', 'hapeprime'],
  ['Creepz by OVERLORD', 'genesis-creepz'],
  ['Redacted Remilio Babies', 'remilio-babies'],
  ['PrePunks (Wrapped)', 'prepunks-wrapped'],
  ['My Curio Cards', 'curiocardswrapper'],
  ['Creatures', 'creatures'],
  ['Sappy Seals', 'sappy-seals'],
  ['PhantaBear', 'phantabear'],
  ['Checks - VV Edition', 'vv-checks'],
  ['goblintown.wtf', 'goblintownwtf'],
  ['PXN: Ghost Division', 'pxnghostdivision'],
  ['CyberKongz VX', 'cyberkongz-vx'],
  ['Nakamigos', 'nakamigos'],
  ['Memeland Potatoz', 'memelandpotatoz'],
  ['CyberBrokers', 'cyberbrokers'],
  ['Deadfellaz', 'deadfellaz'],
  ['The Doge Pound', 'the-doge-pound'],
  ['CyberKongz', 'cyberkongz'],
  ['alien frens', 'alienfrensnft'],
  ['Cool Pets NFT', 'coolpetsnft'],
  ['VeeFriends Series 2', 'veefriends-series-2'],
  ['Psychedelics Anonymous', 'psychedelics-anonymous-genesis'],
  ['RENGA', 'renga'],
].map(([name, slug]) => [name, '/brand/collections/' + slug + '.webp'])

// Start the highest-volume portraits near the center, clear of the edge fades.
const rowCount = 5
const gallery = Array.from({ length: rowCount }, (_, row) => {
  const portraits = works.filter((_, index) => index % rowCount === row)
  const center = Math.floor(portraits.length / 2)
  return [...portraits.slice(-center), ...portraits.slice(0, -center)]
})

export function preloadGallery() {
  for (const [, url] of works) preload(url, { as: 'image', fetchPriority: 'low' })
}

const names = [
  ['eth', 'ENS'],
  ['gwei', 'Gwei Name Service'],
  ['wei', 'Wei Name Service'],
]

// One stationary lens samples the entire moving grid. The red and green
// channels encode the horizontal and vertical offsets from the flat image.
let lens: string | undefined
function galleryLens() {
  if (lens) return lens
  const canvas = document.createElement('canvas')
  canvas.width = 380
  canvas.height = 230
  const { width, height } = canvas
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const map = ctx.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (2 * x + 1) / width - 1
      const v = (2 * y + 1) / height - 1
      const i = (y * width + x) * 4
      map.data[i] = 127.5 + u * (60 * v * v + 58 * u * u - 20)
      map.data[i + 1] = 127.5 + v * (112 * u * u + 14 * v * v - 15)
      map.data[i + 3] = 255
    }
  }
  ctx.putImageData(map, 0, 0)
  lens = canvas.toDataURL()
  return lens
}

function ArtCarousel() {
  const map = galleryLens()
  return (
    <div className="nft-prints">
      {map && (
        <svg width="0" height="0" aria-hidden="true">
          <filter id="gallery-lens" x="-15%" width="130%" y="0" height="100%" colorInterpolationFilters="sRGB">
            <feImage href={map} x="0" y="0" width="380" height="230" result="lens" />
            <feDisplacementMap in="SourceGraphic" in2="lens" scale="52" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <div className="nft-surface">
        {gallery.map((row) => (
          <div key={row[0][0]} className="nft-band">
            {[0, 1, 2].map((copy) => (
              <div key={copy} aria-hidden={copy !== 1}>
                {row.map(([name, url]) => (
                  <img key={name} src={url} alt={name} draggable={false} />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function Attestations() {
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
        {[70, 210].map((x, i) => (
          <DemoRoute key={x} d={`M${x} 0 C${x} 36 140 16 140 52`} delay={i * 3} />
        ))}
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
          {selected === 2 && <Attestations />}
        </div>
      </div>
    </div>
  )
}
