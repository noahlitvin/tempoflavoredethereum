// Native type, vector geometry and the same local brand assets used on the site.
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { cards } from '../src/social.ts'

const asset = async (file) => (await readFile('public/brand/' + file)).toString('base64')
const font = await asset('inter.woff2')
const diamond = await asset('eth.svg')
const courtyard = await asset('atelier.webp')
const palette = ['#88aaf1', '#c9b3f5', '#f0cdc2', '#b8faf6']

// Slim crystalline rays, each split along its axis like a facet of the diamond.
function ray(angle, start, end, width, color) {
  const mid = start + (end - start) * 0.68
  const notch = start + (end - start) * 0.42
  return `<g transform="rotate(${angle})" stroke="#64669f" stroke-width="1.2" stroke-linejoin="round">
    <path d="M${start} 0 L${mid} ${-width} L${end} 0 L${mid} ${width}Z" fill="${palette[color]}" fill-opacity=".65"/>
    <path d="M${start} 0 L${mid} ${width} L${end} 0Z" fill="#fff" fill-opacity=".74" />
    <path d="M${mid} ${-width} L${notch} 0 L${mid} ${width}" fill="none"/>
  </g>`
}
function artwork() {
  const rays = [
    [12, 345, 556, 5, 1],
    [23, 72, 596, 8, 0],
    [33, 242, 461, 6, 3],
    [48, 96, 375, 7, 2],
    [59, 208, 318, 4, 1],
  ]
  return [0, 1, 2, 3]
    .map(
      (i) =>
        `<g transform="translate(600 315) scale(${i < 2 ? 1 : -1} ${i % 2 ? 1 : -1})">
      ${rays.map(([a, start, end, w, c]) => ray(a, start, end, w, (c + i) % 4)).join('')}
    </g>`,
    )
    .join('')
}
const inter = `@font-face {font-family: Inter; src: url(data:font/woff2;base64,${font}); font-weight:100 900}`

function homeCard(headline) {
  return `<!doctype html><meta charset="utf-8">
  <style>
    ${inter}
    body {margin:0; background:white; color:#282a30; font-family:Inter; font-feature-settings:'cv01','ss03'; -webkit-font-smoothing:antialiased}
    img {position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:50% 66%}
    h1 {position:relative; margin:0 auto; padding-top:58px; max-width:27ch; text-align:center; text-wrap:balance;
      font-size:52px; line-height:1.1; letter-spacing:-.045em; font-weight:590}
  </style>
  <img src="data:image/webp;base64,${courtyard}" alt="">
  <h1>${headline}</h1>`
}

function template(key, [title, description]) {
  if (key === 'home') return homeCard(description)
  return `<!doctype html><meta charset="utf-8">
  <style>
    ${inter}
    body {margin:0; background:#faf9fc; font-family:Inter; text-align:center; color:#22232a;}
    svg {position:absolute; inset:0}
    main {position:absolute; inset:0; background:radial-gradient(ellipse 55% 65%, #faf9fc 26%, #faf9fcf5 43%, #faf9fc50 73%, transparent 97%);}
    h1 {margin:225px 0 18px; font-size:94px; letter-spacing:-.036em; font-weight:445; line-height:116px}
    p {margin:0; font-size:27px; letter-spacing:-.014em; color:#686976}
    footer {position:absolute; bottom:41px; left:0; right:0; display:flex; align-items:center; justify-content:center; gap:10px; font-size:30px; font-weight:540; letter-spacing:-.025em}
    img {height:47px}
  </style>
  <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">${artwork()}</svg>
  <main><h1>${title}</h1><p>${description}</p></main>
  <footer><img src="data:image/svg+xml;base64,${diamond}">Ethereum</footer>`
}

await mkdir('public/og', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, offline: true })
  for (const [key, copy] of Object.entries(cards)) {
    await page.setContent(template(key, copy))
    await page.evaluate(async () => {
      await document.fonts.ready
      await document.images[0].decode()
      if (![...document.fonts].some((font) => font.status === 'loaded')) throw new Error('Font unavailable')
    })
    await page.screenshot({ path: `public/og/${key}.png` })
  }
} finally {
  await browser.close()
}
