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

async function accountCard(title, description) {
  const crystal = await asset('account-diamond.webp')
  // A 2× capture of lines 11–13 in the account page's Solidity editor.
  const editor = (await readFile('docs/screenshots/ethereum-account-editor.png')).toString('base64')
  return `<!doctype html><meta charset="utf-8">
  <style>
    ${inter}
    body {margin:0; height:100vh; font-family:Inter; color:#191a20; font-feature-settings:'cv01','ss03';
      background:
        radial-gradient(ellipse 34% 55% at 0 0, #ffebba, #ffb7ddaa 52%, transparent),
        radial-gradient(ellipse 31% 45% at 70% -5%, #c5fff5, #8ee5ffbb 45%, transparent),
        radial-gradient(ellipse 30% 58% at 4% 98%, #c5fff5, #8ee5ffbb 45%, transparent),
        radial-gradient(ellipse 35% 46% at 87% 105%, #ffe2ba, #ffafe7 53%, transparent),
        linear-gradient(135deg, #695ce5, #cbaefb 42%, #8b83ff 75%, #485bd7)}
    main {position:absolute; inset:38px 72px; border-radius:16px; text-align:center; overflow:hidden;
      background:white; box-shadow:0 0 0 1px #33215624, 0 4px 8px #2c165922, 0 24px 60px -16px #1b114c99}
    header {display:flex; align-items:center; height:30px; padding-left:15px;
      background:linear-gradient(#fcfcfe,#eeedf2); box-shadow:inset 0 -1px #0001}
    header::before {content:''; width:10px; height:10px; border-radius:50%; background:#ff6059;
      box-shadow:17px 0 #ffbd44, 34px 0 #28c941}
    img {display:block; margin:auto}
    .diamond {height:180px; margin-top:20px}
    h1 {font-size:72px; font-weight:570; letter-spacing:-.05em; line-height:1.05; margin:10px 0}
    p {margin:0; font-size:24px; font-weight:500; color:#65646d; letter-spacing:-.026em}
    .code {position:absolute; bottom:0; left:0; right:0; width:90%; border-radius:14px 14px 0 0;
      box-shadow:0 12px 48px -14px #16133055}
  </style>
  <main>
    <header></header>
    <img class="diamond" src="data:image/webp;base64,${crystal}" alt="">
    <h1>${title}</h1><p>${description}</p>
    <img class="code" src="data:image/png;base64,${editor}" alt="">
  </main>`
}

async function browserCard(title, screenshot, theme) {
  // Use the checked-in captures so transaction and account data stay deterministic.
  const screen = (await readFile('docs/screenshots/' + screenshot)).toString('base64')
  return `<!doctype html><meta charset="utf-8">
  <style>
    ${inter}
    body {
      margin:0; overflow:hidden; font-family:Inter; color:#fcfbff; height:100vh;
      background:
        radial-gradient(ellipse 67% 53% at 51% -3%, #070810 8%, #100f22 40%, transparent 85%),
        radial-gradient(ellipse 32% 60% at -7% 86%, #bafff4, #5ca5fb 40%, transparent 89%),
        radial-gradient(ellipse 33% 70% at 106% 81%, #ffceb3, #eb90da 35%, transparent 86%),
        radial-gradient(ellipse 37% 50% at 97% 13%, #295993, transparent 80%),
        radial-gradient(ellipse 45% 60% at 8% 19%, #523792, transparent 75%),
        linear-gradient(177deg, #0b0e1d, #423781 33%, #9885ff 55%, #4327ac);
    }
    body::before, body::after {
      content:''; position:absolute; width:900px; height:660px; border-radius:48%;
      border:2px solid #e7e1ff99; filter:blur(1.8px);
      box-shadow:inset 0 8px 36px #eeeaff65, inset 0 34px 100px #9379ff9e,
        0 -5px 26px #bcecff78, 0 18px 72px #9876ffcc;
    }
    body::before { top:162px; left:-660px; transform:rotate(39deg) skewX(18deg) }
    body::after { right:-583px; top:164px; transform:rotate(-38deg) skewX(-9deg) }
    body.activity {
      background:
        radial-gradient(ellipse 62% 48% at 49% -5%, #080a18 4%, #171534 46%, transparent 88%),
        radial-gradient(ellipse 32% 54% at -4% 88%, #b7fff7, #6bc8f9 38%, transparent 90%),
        radial-gradient(ellipse 36% 64% at 105% 64%, #fff1cb, #ffb4d9 27%, transparent 80%),
        radial-gradient(ellipse 36% 55% at 102% 0, #335fad, transparent 80%),
        radial-gradient(ellipse 40% 49% at 0 10%, #724cb8, transparent 76%),
        linear-gradient(173deg, #11162c 7%, #7468da 43%, #ad93fb 64%, #5141b9);
    }
    .activity::before { top:138px; left:-585px; transform:rotate(22deg) skewX(-15deg) }
    .activity::after { top:155px; right:-600px; transform:rotate(-26deg) skewX(15deg) }
    h1 {
      position:relative; z-index:1; display:flex; align-items:center; justify-content:center;
      height:201px; margin:0; gap:20px; font-weight:510; font-size:75px; line-height:1;
      letter-spacing:-.044em; word-spacing:.02em; font-feature-settings:'cv01','ss03';
    }
    h1 img { height:84px; filter:drop-shadow(0 0 17px #9181ff66) }
    main {
      position:relative; z-index:1; width:1024px; margin:auto; overflow:hidden; background:#252529;
      border-radius:20px; border:1px solid #19191b; outline:1px solid #ffffff8a;
      box-shadow:0 8px 16px #33275638, 0 26px 66px -5px #1d165597;
    }
    .activity main { border-radius:20px 20px 0 0 }
    main img { display:block; width:100% }
    header { height:32px; display:flex; align-items:center; margin-left:14px }
    header::before { content:''; width:10px; height:10px; background:#ff625c; border-radius:50%;
      box-shadow:17px 0 #ffbf45, 34px 0 #35ca59 }
  </style>
  <body class="${theme}">
  <h1><img src="data:image/svg+xml;base64,${diamond}" alt="">${title}</h1>
  <main><header></header><img src="data:image/png;base64,${screen}" alt=""></main>`
}

function template(key, [title, description]) {
  if (key === 'ethereum-account') return accountCard(title, description)
  if (key === 'terminal') return browserCard(title, 'wallet.png', key)
  if (key === 'activity') return browserCard('Ethereum ' + title, 'activity-feed.png', key)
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
