import { useEffect, useState } from 'react'
import { preload } from 'react-dom'
import { FilePenLine, Globe } from 'lucide-react'
import DemoRoute from './DemoRoute'

const items = [
  { label: 'NFTs', caption: 'Collect and create the most valuable digital art.' },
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
].map(([name, slug]) => [name, '/brand/collections/' + slug + '.webp'])

// Start the highest-volume portraits near the center, clear of the edge fades.
const gallery = Array.from({ length: 4 }, (_, row) => {
  const portraits = works.filter((_, index) => index % 4 === row)
  return [...portraits.slice(-3), ...portraits.slice(0, -3)]
})

export function preloadGallery() {
  for (const [, url] of works) preload(url, { as: 'image', fetchPriority: 'low' })
}

const names = [
  ['eth', 'ENS'],
  ['gwei', 'Gwei Name Service'],
  ['wei', 'Wei Name Service'],
]

function ArtCarousel() {
  return (
    <div className="nft-prints">
      {gallery.map((row) => (
        <div key={row[0][0]} className="nft-band">
          {row.map(([name, url], index) => (
            <img
              key={name}
              src={url}
              alt={name}
              draggable={false}
              style={{ animationDelay: '-' + (index + 1) * 4 + 's' }}
            />
          ))}
        </div>
      ))}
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
