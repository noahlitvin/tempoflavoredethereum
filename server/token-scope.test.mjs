import assert from 'node:assert/strict'
import test from 'node:test'
import { tokens } from './tokens.ts'
import { loadDefi } from './defi.ts'
import { marketSource } from './market-fixtures.mjs'
import { catalog, l2Stocks } from '../src/catalog.ts'

test('the curated list contains unique mainnet address identifiers', () => {
  assert.ok(catalog.every((t) => /^0x[a-f0-9]{40}$/.test(t.address)))
  assert.equal(new Set(catalog.map((t) => t.address)).size, catalog.length)
})

test('token quotes use one cutoff and reject unrelated stablecoins with matching symbols', async () => {
  const urls = []
  const { rows } = await tokens(async (url, project) => {
    urls.push(new URL(url))
    const peggedAssets = []
    const coins = {}
    for (const [symbol, id] of [['USDS', '209'], ['BOLD', '269']]) {
      const address = catalog.find((token) => token.symbol === symbol).address
      coins['ethereum:' + address] = { price: 1 }
      for (const value of ['other', id]) {
        peggedAssets.push({
          id: value, symbol, pegType: 'peggedUSD', chainCirculating: { Ethereum: {} },
          circulating: { peggedUSD: value === id ? 7 : 99 },
        })
      }
    }
    return project({ coins, peggedAssets })
  })
  const prices = urls.find((url) => url.pathname.startsWith('/prices/historical/'))
  const changes = urls.find((url) => url.pathname.startsWith('/percentage/'))
  assert.equal(prices.pathname.split('/')[3], changes.searchParams.get('timestamp'))
  for (const symbol of ['USDS', 'BOLD']) assert.equal(rows.find((row) => row.symbol === symbol).mcap, 7)
})

test('stablecoin caps use token supply in the matching peg and a USD quote', async () => {
  const fixtures = [
    ['EURC', 'peggedEUR', 80, 1.25],
    ['DAI', 'peggedUSD', 50, 1],
  ]
  const coins = {}
  const peggedAssets = fixtures.map(([symbol, pegType, supply, price]) => {
    const token = catalog.find((row) => row.symbol === symbol)
    coins['ethereum:' + token.address] = { price }
    return { symbol, pegType, circulating: { [pegType]: supply }, chainCirculating: { Ethereum: {} } }
  })
  const { rows } = await tokens(async (url, project) =>
    project(url.includes('stablecoins.llama.fi') ? { peggedAssets } : { coins }),
  )
  assert.equal(rows.find((row) => row.symbol === 'EURC').mcap, 100)
  assert.equal(rows.find((row) => row.symbol === 'DAI').mcap, 50)
})

test('login stock quotes use their own chains and stay out of the mainnet list', async () => {
  const { rows, stockQuotes } = await tokens(async (url, project) => {
    if (url.includes('stablecoins.llama.fi')) return project({ peggedAssets: [] })
    const coins = {}
    for (const [index, { chain, address }] of l2Stocks.entries()) {
      const key = chain + ':' + address
      if (url.includes(key)) coins[key] = url.includes('/percentage/') ? 0 - index : { price: 50 + index }
    }
    return project({ coins })
  })
  for (const [index, { address }] of l2Stocks.entries()) {
    assert.ok(!rows.some((row) => row.address === address))
    assert.equal(stockQuotes.find((row) => row.address === address).price, 50 + index)
    assert.equal(stockQuotes.find((row) => row.address === address).change, 0 - index)
  }
})

test('token volume includes mapped L2 pools and counts native and bridged versions only once', async () => {
  const usdc = catalog.find((t) => t.symbol === 'USDC').address
  const base = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
  const bridged = '0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca'
  const op = '0x0b2c639c533813f4aa9d7837caf62653d097ff85'
  const linea = '0x176211869ca2b568f2a7d4ee941e073a821ee1ff'
  const pool = (chain, volumeUsd1d, ...underlyingTokens) => ({ chain, volumeUsd1d, underlyingTokens })
  const caps = [
    { id: 'usd-coin', symbol: 'usdc', market_cap: 42, circulating_supply: 42 },
    { id: 'chainlink', symbol: 'link', market_cap: 500, circulating_supply: 80 },
    { id: 'apple-robinhood-tokenized-stock', symbol: 'aapl', market_cap: 100, circulating_supply: 1 },
    { id: 'apple-ondo-tokenized-stock', symbol: 'aapl', market_cap: 111, circulating_supply: 1 },
    { id: 'uniswap', symbol: 'uni', market_cap: 999, circulating_supply: null },
    { id: 'weth', symbol: 'weth', market_cap: 0, circulating_supply: 99 },
  ]
  const pools = [
    pool('Ethereum', 7, usdc),
    pool('Base', 8, base, bridged),
    pool('Base', 11, usdc),
    pool('Arbitrum', 13, base),
    pool('Optimism', 17, op),
    pool('Linea', 19, linea),
    pool('Solana', 100, usdc),
  ]
  const protocols = [{ address: usdc, mcap: 999 }]
  const { stats } = await loadDefi(marketSource({ caps, protocols, pools }))
  const link = catalog.find((t) => t.symbol === 'LINK').address
  const aapl = l2Stocks.find((t) => t.symbol === 'AAPL').address
  assert.deepEqual(stats, {
    [usdc]: { mcap: 999, volume: 51 },
    [link]: { mcap: 500, volume: null },
    [aapl]: { mcap: 100, volume: null },
  })
})
