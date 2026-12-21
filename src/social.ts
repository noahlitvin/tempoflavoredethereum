export const cards = {
  home: ['Ethereum', 'The platform for an uncensored and neutral internet'],
  blocks: ['Blocks', 'Explore blocks on Ethereum'],
  activity: ['Activity', 'Follow transactions on Ethereum'],
  tokens: ['Tokens', 'Explore tokens on Ethereum'],
  protocols: ['Protocols', 'Explore Ethereum protocols and liquidity'],
  block: ['Block', 'Explore transactions in an Ethereum block'],
  tx: ['Transaction', 'View transaction details on Ethereum'],
  address: ['Address', 'Explore balances and activity on Ethereum'],
  token: ['Token', 'View token details and transfers on Ethereum'],
  login: ['Log in', 'Choose or create an account'],
} as const

function cardFor(pathname: string): keyof typeof cards {
  const section = pathname.split('/')[1]
  if (section === 'markets') return 'protocols'
  return Object.hasOwn(cards, section) ? (section as keyof typeof cards) : 'home'
}

export function socialTags(url: URL) {
  const card = cardFor(url.pathname)
  const [heading, description] = cards[card]
  const image = new URL('/og/' + card + '.png', url.origin).href
  const alt = heading + ' — ' + description
  const metadata = {
    'og:type': 'website',
    'og:site_name': 'Ethereum',
    'og:title': 'Ethereum',
    'og:description': description,
    'og:url': url.origin + url.pathname,
    'og:image': image,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': alt,
    'twitter:card': 'summary_large_image',
    'twitter:title': 'Ethereum',
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  }
  return Object.entries(metadata).map(([key, content]) => ({
    [key.startsWith('og:') ? 'property' : 'name']: key,
    content,
  }))
}
