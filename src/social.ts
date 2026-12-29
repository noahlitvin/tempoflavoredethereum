import { accountTitle } from './project.ts'

export const cards = {
  home: ['Ethereum', 'The platform for a neutral and uncensored internet'],
  blocks: ['Blocks', 'Explore blocks on Ethereum'],
  activity: [
    'Activity',
    'Follow transactions on Ethereum',
    'Ethereum Activity shows Hegotá transactions and frame icons in a dark browser window over a luminous gradient',
  ],
  tokens: ['Tokens', 'Explore tokens on Ethereum'],
  protocols: ['Protocols', 'Explore Ethereum protocols and liquidity'],
  block: ['Block', 'Explore transactions in an Ethereum block'],
  tx: ['Transaction', 'View transaction details on Ethereum'],
  address: ['Address', 'Explore balances and activity on Ethereum'],
  token: ['Token', 'View token details and transfers on Ethereum'],
  login: ['Log in', 'Choose or create an account'],
  'ethereum-account': [
    'Ethereum Account',
    'Proposed default account implementation',
    'The Ethereum diamond above the proposed default account and its Solidity code in a browser window',
  ],
  terminal: [
    'Ethereum Terminal',
    'A design concept for managing Ethereum accounts, assets and activity',
    'Ethereum Terminal with a dark dashboard over a luminous gradient',
  ],
} as const

export function cardFor(pathname: string): keyof typeof cards {
  const section = pathname.split('/')[1]
  if (section === 'markets') return 'protocols'
  if (section === 'wallet') return 'terminal'
  return Object.hasOwn(cards, section) ? (section as keyof typeof cards) : 'home'
}

export function socialTags(url: URL) {
  const card = cardFor(url.pathname)
  const title = card === 'ethereum-account' ? accountTitle : 'Ethereum'
  const [heading, description, alt = heading + ' — ' + description] = cards[card]
  const image = new URL('/og/' + card + '.png', url.origin)
  if (card === 'terminal' || card === 'activity') image.searchParams.set('v', '2')
  if (card === 'ethereum-account') image.searchParams.set('v', '3')
  const metadata = {
    'og:type': 'website',
    'og:site_name': 'Ethereum',
    'og:title': title,
    'og:description': description,
    'og:url': url.origin + (card === 'terminal' ? '/terminal' : url.pathname),
    'og:image': image.href,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': alt,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image.href,
    'twitter:image:alt': alt,
  }
  return Object.entries(metadata).map(([key, content]) => ({
    [key.startsWith('og:') ? 'property' : 'name']: key,
    content,
  }))
}
