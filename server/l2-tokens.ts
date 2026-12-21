import { catalog } from '../src/catalog.ts'

// Selected contracts in DefiLlama's core asset registry on 2026-12-20.
// https://github.com/DefiLlama/DefiLlama-Adapters/blob/main/projects/helper/coreAssets.json
// Covers a subset of assets on networks reporting pool volume. Include native
// and bridged versions such as USDC and USDC.e. Keep cbBTC separate from WBTC.
// The final field references our own catalog. Never match on pool tickers.
const contracts = [
  ['Arbitrum', '0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f', 'WBTC'],
  ['Arbitrum', '0x5979d7b546e38e414f7e9822514be443a4800529', 'wstETH'],
  ['Arbitrum', '0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34', 'USDe'],
  ['Arbitrum', '0x82af49447d8a07e3bd95bd0d56f35241523fbab1', 'WETH'],
  ['Arbitrum', '0xaf88d065e77c8cc2239327c5edb3a432268e5831', 'USDC'],
  ['Arbitrum', '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1', 'DAI'],
  ['Arbitrum', '0xf97f4df75117a78c1a5a0dbb814af92458539fb4', 'LINK'],
  ['Arbitrum', '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9', 'USDT'],
  ['Arbitrum', '0xff970a61a04b1ca14834a43f5de4533ebddb5cc8', 'USDC'],
  ['Base', '0x0555e30da8f98308edb960aa94c0db47230d2b9c', 'WBTC'],
  ['Base', '0x4200000000000000000000000000000000000006', 'WETH'],
  ['Base', '0x50c5725949a6f0c72e6c4a641f24049a917db0cb', 'DAI'],
  ['Base', '0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34', 'USDe'],
  ['Base', '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', 'USDC'],
  ['Base', '0xb6fe221fe9eef5aba221c348ba20a1bf5e73624c', 'rETH'],
  ['Base', '0xc1cba3fcea344f92d9239c08c0568f6f2f0ee452', 'wstETH'],
  ['Base', '0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca', 'USDC'],
  ['Base', '0xfde4c96c8593536e31f229ea8f37b2ada2699bb2', 'USDT'],
  ['Celo', '0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e', 'USDT'],
  ['Celo', '0x66803fb87abd4aac3cbb3fad7c3aa01f6f3fb207', 'WETH'],
  ['Celo', '0x90ca507a5d4458a4c6c6249d186b6dcb02a5bccd', 'DAI'],
  ['Celo', '0xbaab46e28388d2779e6e31fd00cf0e5ad95e327b', 'WBTC'],
  ['Celo', '0xceba9300f2b948710d2653dd7b07f33a8b32118c', 'USDC'],
  ['Fraxtal', '0xa8a59d73388d0c4344a7b0ba287ddb654227c38a', 'WETH'],
  ['Linea', '0x176211869ca2b568f2a7d4ee941e073a821ee1ff', 'USDC'],
  ['Linea', '0x4af15ec2a0bd43db75dd04e62faa3b8ef36b00d5', 'DAI'],
  ['Linea', '0xa219439258ca9da29e9cc4ce5596924745e12b93', 'USDT'],
  ['Linea', '0xe5d7c2a44ffddf6b295a15c148167daaaf5cf34f', 'WETH'],
  ['Mantle', '0x09bc4e0d864854c6afb6eb9a9cdf58ac190d0df9', 'USDC'],
  ['Mantle', '0x201eba5cc46d216ce6dc03f6a759e8e766e956ae', 'USDT'],
  ['Mantle', '0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34', 'USDe'],
  ['Mantle', '0xdeaddeaddeaddeaddeaddeaddeaddeaddead1111', 'WETH'],
  ['Metis', '0x420000000000000000000000000000000000000a', 'WETH'],
  ['Metis', '0x4651b38e7ec14bb3db731369bfe5b08f2466bd0a', 'DAI'],
  ['Metis', '0xa5b55ab1daf0f8e1efc0eb1931a957fd89b918f4', 'WBTC'],
  ['OP Mainnet', '0x0b2c639c533813f4aa9d7837caf62653d097ff85', 'USDC'],
  ['OP Mainnet', '0x1f32b1c2345538c0c6f582fcb022739c4a194ebb', 'wstETH'],
  ['OP Mainnet', '0x4200000000000000000000000000000000000006', 'WETH'],
  ['OP Mainnet', '0x68f180fcce6836688e9084f035309e29bf0a2095', 'WBTC'],
  ['OP Mainnet', '0x7f5c764cbc14f9669b88837ca1490cca17c31607', 'USDC'],
  ['OP Mainnet', '0x94b008aa00579c1307b0ef2c499ad98a8ce58e58', 'USDT'],
  ['OP Mainnet', '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1', 'DAI'],
  ['Robinhood Chain', '0x0bd7d308f8e1639fab988df18a8011f41eacad73', 'WETH'],
  ['Robinhood Chain', '0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34', 'USDe'],
  ['Shape', '0x4200000000000000000000000000000000000006', 'WETH'],
  ['Shape', '0xdb7dd8b00edc5778fe00b2408bf35c7c054f8bbe', 'USDC'],
  ['Unichain', '0x078d782b760474a361dda0af3839290b0ef57ad6', 'USDC'],
  ['Unichain', '0x20cab320a855b39f724131c69424240519573f81', 'DAI'],
  ['Unichain', '0x4200000000000000000000000000000000000006', 'WETH'],
  ['Unichain', '0x8f187aa05619a017077f5308904739877ce9ea21', 'UNI'],
]

const mainnet = new Map(catalog.map(({ symbol, address }) => [symbol, address]))
const mapping = new Map(
  contracts.map(([chain, address, asset]) => [chain + ':' + address, mainnet.get(asset)]),
)

export function l2Underlying(chain: string, address: string) {
  return mapping.get(chain + ':' + address.toLowerCase())
}
