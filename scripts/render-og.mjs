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

async function terminalCard(title) {
  // Use the checked-in demo dashboard so account data and dates stay deterministic.
  const screen = (await readFile('docs/screenshots/wallet.png')).toString('base64')
  return `<!doctype html><meta charset="utf-8">
  <style>
    ${inter}
    body {
      margin:0; overflow:hidden; font-family:Inter; color:#17142a; height:100vh;
      background:
        radial-gradient(ellipse 38% 61% at 1% -7%, #fff1bd, #ffc9c5 38%, transparent 87%),
        radial-gradient(ellipse 58% 48% at 79% -5%, #c2fffa, transparent 79%),
        radial-gradient(ellipse 35% 69% at 0% 100%, #b6fff1, #86cffe 43%, transparent 95%),
        radial-gradient(ellipse 43% 81% at 100% 92%, #ffe8bb, #ffb5d4 45%, transparent 90%),
        linear-gradient(133deg, #a087ff, #d6c5ff 38%, #95acff 72%, #7858db);
    }
    body::before, body::after {
      content:''; position:absolute; width:820px; height:700px; border-radius:48%;
      border:2px solid #ffffff87; filter:blur(1.8px);
      box-shadow:inset 0 6px 40px #fff8, 0 -10px 58px #ffffffa1, 0 16px 76px 14px #6651dc9c;
    }
    body::before { top:66px; left:76px; transform:rotate(-31deg) skewX(-15deg) }
    body::after { right:-625px; top:85px; transform:rotate(20deg) skewX(22deg) }
    h1 {
      position:relative; z-index:1; display:flex; align-items:center; justify-content:center;
      height:201px; margin:0; gap:20px; font-weight:550; font-size:75px; line-height:1;
      letter-spacing:-.044em; word-spacing:.02em; font-feature-settings:'cv01','ss03';
    }
    h1 img { height:84px; filter:drop-shadow(0 3px 5px #5545ad24) }
    main {
      position:relative; z-index:1; width:1024px; margin:auto; overflow:hidden; background:#252529;
      border-radius:20px; border:1px solid #19191b; outline:1px solid #ffffff8a;
      box-shadow:0 8px 16px #33275638, 0 26px 66px -5px #1d165597;
    }
    main img { display:block; width:100% }
    header { height:32px; display:flex; align-items:center; margin-left:14px }
    header::before { content:''; width:10px; height:10px; background:#ff625c; border-radius:50%;
      box-shadow:17px 0 #ffbf45, 34px 0 #35ca59 }
  </style>
  <h1><img src="data:image/svg+xml;base64,${diamond}" alt="">${title}</h1>
  <main><header></header><img src="data:image/png;base64,${screen}" alt=""></main>`
}

function template(key, [title, description]) {
  if (key === 'terminal') return terminalCard(title)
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

const only = process.argv[2]
if (only && !Object.hasOwn(cards, only)) throw new Error('Unknown card ' + only)
await mkdir('public/og', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, offline: true })
  for (const [key, copy] of Object.entries(cards)) {
    if (only && key !== only) continue
    await page.setContent(await template(key, copy))
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(image => image.decode()))
      if (![...document.fonts].some((font) => font.status === 'loaded')) throw new Error('Font unavailable')
    })
    await page.screenshot({ path: `public/og/${key}.png` })
  }
} finally {
  await browser.close()
}
