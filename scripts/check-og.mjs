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
for (const key of Object.keys(cards)) {
  const path = paths[key] || '/' + key
  const response = await fetch(origin + path + '?test=1', { headers: { Accept: 'text/html' } })
  assert.ok(response.ok)
  const html = await response.text()
  const image = origin + '/og/' + key + '.png'
  for (const [tag, value] of Object.entries({
    'og:title': 'Ethereum',
    'twitter:title': 'Ethereum',
    'og:image': image,
    'twitter:image': image,
    'og:url': origin + path,
  })) {
    assert.ok(html.includes(`"${tag}" content="${value}"`), path + ' ' + tag)
  }
  const png = await fetch(image)
  assert.equal(png.headers.get('content-type'), 'image/png')
  const data = Buffer.from(await png.arrayBuffer())
  assert.equal(data.readUInt32BE(16), 1200)
  assert.equal(data.readUInt32BE(20), 630)
  console.log(image)
}
