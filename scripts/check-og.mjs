import assert from 'node:assert/strict'
import { cards } from '../src/social.ts'

const origin = new URL(process.env.EXPLORER_URL || 'http://127.0.0.1:5193').origin
const paths = {
  home: '/',
  block: '/block/123',
  tx: '/tx/0x123',
  address: '/address/0x123',
  token: '/token/0x123',
}
async function checkTags(path, key) {
  const url = new URL(path, origin)
  url.searchParams.set('test', '1')
  const response = await fetch(url, { headers: { Accept: 'text/html' } })
  assert.ok(response.ok, path)
  const html = await response.text()
  const account = key === 'ethereum-account'
  const title = account ? 'The Ethereum Account' : 'Ethereum'
  assert.ok(html.includes(`<title>${account ? title : 'Tempo-flavored Ethereum'}</title>`), path + ' title')
  const version = { activity: '?v=2', terminal: '?v=2', 'ethereum-account': '?v=3' }[key] ?? ''
  const image = origin + '/og/' + key + '.png' + version
  const [heading, description, alt = heading + ' — ' + description] = cards[key]
  for (const [tag, value] of Object.entries({
    'og:title': title,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'og:description': description,
    'twitter:description': description,
    'og:image': image,
    'twitter:image': image,
    'og:image:alt': alt,
    'twitter:image:alt': alt,
    'og:url': origin + (key === 'terminal' ? '/terminal' : url.pathname),
  })) {
    assert.ok(html.includes(`"${tag}" content="${value}"`), path + ' ' + tag)
  }
  return image
}
for (const key of Object.keys(cards)) {
  const image = await checkTags(paths[key] || '/' + key, key)
  const png = await fetch(image)
  assert.equal(png.headers.get('content-type'), 'image/png')
  const data = Buffer.from(await png.arrayBuffer())
  assert.equal(data.readUInt32BE(16), 1200)
  assert.equal(data.readUInt32BE(20), 630)
  console.log(image)
}
await checkTags('/activity?network=hegota', 'activity')
for (const path of ['/terminal/security', '/wallet', '/wallet/protocols/cowswap']) {
  await checkTags(path, 'terminal')
}
