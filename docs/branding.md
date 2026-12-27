# Ethereum.org branding

This is an independent design prototype. The visual references come from the [Ethereum.org website](https://ethereum.org/) and [ethereum/ethereum-org-website at 0434b3a](https://github.com/ethereum/ethereum-org-website/tree/0434b3a79565a46319c2450e3db22968335b18ce). No endorsement is implied.

## Design and code

The explorer uses the [colour palette](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/styles/colors.css), [semantic tokens](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/styles/semantic-tokens.css) and [theme](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/styles/theme.css). The upstream code is MIT licensed, copyright © 2019–2026 ethereum.org contributors. The [full notice](../public/brand/LICENSE-ethereum.org.txt) is included locally.

The explorer adapts ethereum.org’s semantic tokens, retaining the light-theme purple accents and status colours. The revised neutrals follow [Linear](https://linear.app/), with a near-black #08090a canvas, #0f1011 panels, #23252a borders and a cool periwinkle link colour. The white illustration homepage and dark explorer are fixed regardless of device preference. The floating header uses a 52px bar with 12px outer margins. It includes the 27px Ethereum diamond linking home, a 22px divider, a dropdown linking to Home, Docs and Explorer, centred navigation and a monochrome Log in button. The homepage removes the grey panel and border so navigation sits directly on the white canvas. The Log in page has a standalone layout.

## Images

The Terminal uses the [white OpenSea mark](../public/brand/opensea.svg) from [OpenSea’s official brand assets](https://docs.opensea.io/docs/logos).

The [Gwei mark](../public/brand/gwei.svg) uses the inline favicon from [Gwei Name Service](https://gwei.domains/). The domain list and protocol directory invert the ENS artwork for dark backgrounds.

The [USDS logo](../public/brand/tokens/USDS.png) comes from [Trust Wallet’s Ethereum asset registry](https://github.com/trustwallet/assets/tree/master/blockchains/ethereum/assets/0xdC035D45d973E3EC169d2276DDab16f1e407384F) for [Sky](https://sky.money/). It is stored locally for the token list, search results and token details.

The Terminal uses the [Ethena USDe logo](../public/brand/tokens/USDe.png) from [Trust Wallet’s Ethereum asset registry](https://github.com/trustwallet/assets/tree/master/blockchains/ethereum/assets/0x4c9EDD5852cd905f086C759E8383e09bff1E68B3).

[Ethereum.org's terms](https://ethereum.org/terms-of-use/) distinguish code from non-code content. Unless otherwise marked, images are available under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

- The [Ethereum diamond](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/components/icons/eth-home-icon.svg) from ethereum.org is saved as `public/brand/eth.svg` for the header, favicon and Log in page.
- The [homepage city illustration](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/public/images/home/hero.png) by [Liam Cobb](https://liamcobb.com/) for [ethereum.org](https://ethereum.org/assets/) is resized to 2850px wide and converted to WebP in `public/brand/hero.webp`. CSS adapts the crop and fade for the legacy previews only. The [upstream asset catalogue](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/app/%5Blocale%5D/assets/page.tsx#L120) identifies the artist.

## Type

The explorer follows [Linear](https://linear.app/) for sans-serif typography. It serves the [official Inter Variable v4.1 WOFF2](https://rsms.me/inter/font-files/InterVariable.woff2?v=4.1) locally, with the [upstream SIL Open Font License 1.1](../public/brand/inter-OFL.txt). Its SHA-256 digest matches the file Linear served during inspection.

The body uses 16px regular text with 1.5 line height. The explorer keeps its own type sizes and weights to preserve the measured layouts. The variable font supports optical sizing and weights from 100 to 900. As on Linear, the sans-serif styling enables the cv01 and ss03 OpenType features and antialiased smoothing.

Hashes, addresses and code retain [IBM Plex Mono](../public/brand/ibmplexmono-OFL.txt) regular as configured by [ethereum.org](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/app/fonts.ts). The Latin WOFF2 from ethereum.org is served locally under the SIL Open Font License 1.1.

## Motion study and wallet marks

The Terminal implementation picker uses the [ZeroDev logo](https://zerodev.app/hero/logo-mark.svg) for [Kernel](https://docs.zerodev.app/smart-account), rendered in white, and [Safe’s green mark](https://github.com/safe-global/safe-wallet-web/blob/dev/apps/web/public/images/safe-logo-green.png).

The lending comparison uses marks from [Aave’s brand assets](https://www.aave.com/aave-brand-assets.zip) and [Morpho’s brand kit](https://brand.morpho.org/logos/Morpho-logo-symbol-darkmode.svg). They identify the two lending markets in the preview.

The privacy diagram uses the [Tornado Cash Classic symbol](https://github.com/tornadocash/tornado-classic-ui/blob/a83fae0772c8da084c0e76b3a756b456f5b9f5bb/assets/img/logo.svg) and the [Privacy Pools symbol](https://docs.privacypools.com/img/logo.svg) from 0xbow’s documentation. Both retain their original paths and appear in monochrome.

The derivatives preview uses the [Meridian mark](../public/brand/meridian.svg) from the [official SVG favicon](https://www.meridian.xyz/favicon.svg) linked by [Meridian’s mPerps and prediction markets site](https://www.meridian.xyz/). The original symbol path appears in near-black on a transparent background with the surrounding tile removed. The black Derive icon comes from [Derive’s media kit](https://www.derive.xyz/images/derive_media-kit-logos.zip). The respective owners retain rights to these marks. The kits list no separate open licence. The preview implies no endorsement or integration.

Hosted sign-in links use [Privy’s logo-only mark](https://www.privy.io/brand-guidelines#logo) and [Turnkey’s black icon](https://cdn.prod.website-files.com/676848b756c25a3a99d7f262/691eebc2511410a5dd8f4cae_Icon%20-%20Black.svg) from the [Turnkey brand kit](https://www.turnkey.com/turnkey-brand-kit). The SVGs retain their original shapes and use a white treatment. Privy and Turnkey retain the rights to their marks. The links identify providers in a design preview and imply no endorsement or integration.

The [Blender scenes](../blender/README.md) adapt Liam Cobb’s ethereum.org city illustration in three dimensions. Attribution for the adaptations is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [wallet picker](../src/Login.tsx) bundles the directory marks from [ethereum.org’s published wallet images](https://github.com/ethereum/ethereum-org-website/tree/0434b3a79565a46319c2450e3db22968335b18ce/public/images/wallets) at the same pinned revision. The two exceptions are the [blue WalletConnect icon](https://github.com/WalletConnect/walletconnect-assets/tree/master/Icon) and [Porto extension icon](https://github.com/ithacaxyz/porto/blob/03cd2582664524468aee999d599cb3d9e316f8f5/apps/extension/public/icon/128.png). Marks belong to the respective wallet projects. Available browser wallets can also provide their own icons.

The login diagram groups Ethereum assets by category. [Liquity](https://github.com/liquity/bold/blob/d262669ef3c4d37bf0544df3bb2624c07b8a5ee0/frontend/uikit/src/token-icons/bold.svg) supplies the BOLD mark and [Ondo](https://ondo.finance/ondo-stocks) supplies its stock token icons. Other stock marks come from [xStocks](https://xstocks.com/products) and [Coinbase](https://api.coinbase.com/v1/tokenized-stocks). The [AAPL icon](../public/brand/aapl.svg) places the [Simple Icons Apple glyph](https://unpkg.com/simple-icons@15.0.0/icons/apple.svg) ([CC0](https://unpkg.com/simple-icons@15.0.0/LICENSE.md)) on a [Robinhood lime](https://brandcolorshub.com/brand/robinhood) circle. The two inline pictograms represent [CoW Swap](https://icons.llamao.fi/icons/protocols/cowswap) and LlamaSwap. The latter uses the body of [DefiLlama’s AI button from a public app snapshot](https://github.com/Omni-Chain-Protocols/defillama-app/blob/7c694eb7725a20cf20a11606a54007234b2d900a/public/assets/llamaai/ask-llamaai-3.svg) without the two stars. The other token icons come from [1inch](https://tokens.1inch.io/). The [carousel icons](../public/brand/tokens/) are stored locally so slide changes do not wait for external image servers. These marks belong to their respective owners.

The fourth login slide shows the 50 leading [Ethereum collections by all-time USD trading volume on OpenSea](https://opensea.io/collections?chains=ethereum&timeframe=all_time&sortBy=volume) as of December 21, 2026. The [local portraits](../public/brand/collections/) are 192 × 192 WebP thumbnails of OpenSea’s collection avatars. Animated avatars use a still frame. The respective rights holders retain the artwork. This selection is independent of any wallet and the financial data snapshots.

| OpenSea collection | Source image |
| --- | --- |
| [Bored Ape Yacht Club](https://opensea.io/collection/boredapeyachtclub) | [Collection portrait](https://i2c.seadn.io/collection/boredapeyachtclub/image/1a09c26b1c30427b26944c47fc7bb9/d81a09c26b1c30427b26944c47fc7bb9.png?h=250&w=250) |
| [CryptoPunks](https://opensea.io/collection/cryptopunks) | [Collection portrait](https://i2c.seadn.io/ethereum/41f13fa2cbb64d908a9add3243345bbc/f092b6ebf5bbfaca498a6135cad5a8/4bf092b6ebf5bbfaca498a6135cad5a8.png?h=250&w=250) |
| [Mutant Ape Yacht Club](https://opensea.io/collection/mutant-ape-yacht-club) | [Collection portrait](https://i2c.seadn.io/collection/mutant-ape-yacht-club/image/33dcf5ce12bc4760bf912a5b3f5979/f033dcf5ce12bc4760bf912a5b3f5979.png?h=250&w=250) |
| [Azuki](https://opensea.io/collection/azuki) | [Collection portrait](https://i2c.seadn.io/collection/azuki/image/d62d4b9df96c961712b03f41c4231c/4dd62d4b9df96c961712b03f41c4231c.jpeg?h=250&w=250) |
| [Pudgy Penguins](https://opensea.io/collection/pudgypenguins) | [Collection portrait](https://i2c.seadn.io/collection/pudgypenguins/image/f489fb69fd11886b468c0f7ff1376c/cdf489fb69fd11886b468c0f7ff1376c.png?h=250&w=250) |
| [Otherdeed for Otherside](https://opensea.io/collection/otherdeed) | [Collection portrait](https://i2c.seadn.io/collection/otherdeed/image/8031a7bfbb75c4777a63957828f657/028031a7bfbb75c4777a63957828f657.jpeg?h=250&w=250) |
| [CLONE X - X TAKASHI MURAKAMI](https://opensea.io/collection/clonex) | [Collection portrait](https://i2c.seadn.io/ethereum/75db99053ab444cfa0d8fb55d1f60547/2a98bfb35de339b49f3a4f0c4696c4/5c2a98bfb35de339b49f3a4f0c4696c4.png?h=250&w=250) |
| [Doodles](https://opensea.io/collection/doodles-official) | [Collection portrait](https://i2c.seadn.io/collection/doodles-official/image/63a85a2900fdd4bfe8f34a444b72d3/e663a85a2900fdd4bfe8f34a444b72d3.jpeg?h=250&w=250) |
| [Bored Ape Kennel Club](https://opensea.io/collection/bored-ape-kennel-club) | [Collection portrait](https://i2c.seadn.io/admin-uploads/c4d5c95d036dca096cf5a3aa62cbb6/7bc4d5c95d036dca096cf5a3aa62cbb6.jpeg?h=250&w=250) |
| [Meebits](https://opensea.io/collection/meebits) | [Collection portrait](https://i2c.seadn.io/ethereum/333a4a1b74694e5b8b12d9a6983ec00d/036c8c2bed042a1588622c3173677f/2d036c8c2bed042a1588622c3173677f.png?h=250&w=250) |
| [Milady Maker](https://opensea.io/collection/milady) | [Collection portrait](https://i2c.seadn.io/collection/milady/image/d4499e2e55f5e85ead4b0eb7f7dad7/90d4499e2e55f5e85ead4b0eb7f7dad7.jpeg?h=250&w=250) |
| [Cool Cats](https://opensea.io/collection/cool-cats-nft) | [Collection portrait](https://i2c.seadn.io/ethereum/aaa51fcc7e44421b8a9f54bab4269fd1/2c31f59ad9d5f4565d33e0351fa8e9/872c31f59ad9d5f4565d33e0351fa8e9.png?h=250&w=250) |
| [BEANZ Official](https://opensea.io/collection/beanzofficial) | [Collection portrait](https://i2c.seadn.io/collection/beanzofficial/image/55051cfd6611e32edc843d7cc5acf7/5c55051cfd6611e32edc843d7cc5acf7.png?h=250&w=250) |
| [Lil Pudgys](https://opensea.io/collection/lilpudgys) | [Collection portrait](https://i2c.seadn.io/collection/lilpudgys/image/9289b91d3d0cefccfe6b9c7f83f471/649289b91d3d0cefccfe6b9c7f83f471.png?h=250&w=250) |
| [Audioglyphs](https://opensea.io/collection/audioglyphs) | [Collection portrait](https://raw2.seadn.io/ethereum/c2434cb56e044277b98c6cde89d847a5/bedeeed1fb1cac38cb9c5d3ea909cd/50bedeeed1fb1cac38cb9c5d3ea909cd.svg) |
| [Hashmasks](https://opensea.io/collection/hashmasks) | [Collection portrait](https://i2c.seadn.io/ethereum/f0cdf725b16f4c9886e712a16dfaed87/94640b4fabf4edc4982ef594386c7f/8d94640b4fabf4edc4982ef594386c7f.jpeg?h=250&w=250) |
| [Loot (for Adventurers)](https://opensea.io/collection/lootproject) | [Collection portrait](https://i2c.seadn.io/ethereum/778aa4ffe5c54067b64b21202c6cbfd5/5239cd491b4f5059e514c88304fd3a/b75239cd491b4f5059e514c88304fd3a.png?h=250&w=250) |
| [CrypToadz by GREMPLIN](https://opensea.io/collection/cryptoadz-by-gremplin) | [Collection portrait](https://i2c.seadn.io/ethereum/017770c7600c4a9aa235e7a10f49e092/5527bc461fe26e3820635ec950826c/1f5527bc461fe26e3820635ec950826c.gif?frame-time=1&h=250&w=250) |
| [Memeland Captainz](https://opensea.io/collection/memelandcaptainz) | [Collection portrait](https://i2c.seadn.io/collection/memelandcaptainz/image_type_logo/c089cc9b591954638c64fec58fc80b/5cc089cc9b591954638c64fec58fc80b.png?h=250&w=250) |
| [World of Women](https://opensea.io/collection/world-of-women-nft) | [Collection portrait](https://i2c.seadn.io/admin-uploads/20e55f17e6d30cc82f8fcd35347339/e320e55f17e6d30cc82f8fcd35347339.png?h=250&w=250) |
| [Chromie Squiggle by Snowfro](https://opensea.io/collection/chromie-squiggle-by-snowfro) | [Collection portrait](https://i2c.seadn.io/admin-uploads/63959fdb80a02c7d362658624522df/a063959fdb80a02c7d362658624522df.gif?frame-time=1&h=250&w=250) |
| [Azuki Elementals](https://opensea.io/collection/azukielementals) | [Collection portrait](https://i2c.seadn.io/collection/azukielementals/image/af43ee4a02d5affb7e8fc186d0bdb5/bbaf43ee4a02d5affb7e8fc186d0bdb5.png?h=250&w=250) |
| [Bored Ape Chemistry Club](https://opensea.io/collection/bored-ape-chemistry-club) | [Collection portrait](https://i2c.seadn.io/collection/bored-ape-chemistry-club/image/da50e9201542f997b4bdc6ccec04fc/d4da50e9201542f997b4bdc6ccec04fc.jpeg?h=250&w=250) |
| [mfers](https://opensea.io/collection/mfers) | [Collection portrait](https://i2c.seadn.io/collection/mfers/image/bc27b08502e1d686f1c220d302494d/01bc27b08502e1d686f1c220d302494d.png?h=250&w=250) |
| [HYTOPIA Worlds](https://opensea.io/collection/topia-worlds) | [Collection portrait](https://i2c.seadn.io/ethereum/872843eaa12b433d854b0e2bd14387b1/4329da267669950c65d95b030a305f/b14329da267669950c65d95b030a305f.png?h=250&w=250) |
| [ENS: Ethereum Name Service](https://opensea.io/collection/ens) | [Collection portrait](https://i2c.seadn.io/admin-uploads/b04f852d5f262ea171f2193b02de4f/63b04f852d5f262ea171f2193b02de4f.png?h=250&w=250) |
| [Opepen Edition](https://opensea.io/collection/opepen-edition) | [Collection portrait](https://i2c.seadn.io/collection/opepen-edition/image/c9ed2e584b4f6e418bf1ca15311844/b1c9ed2e584b4f6e418bf1ca15311844.jpeg?h=250&w=250) |
| [HAPE PRIME](https://opensea.io/collection/hapeprime) | [Collection portrait](https://i2c.seadn.io/ethereum/01760078c47e4c5190f499783221d175/76da086f4bbd07d8e6cdac14e3c02f/3f76da086f4bbd07d8e6cdac14e3c02f.png?h=250&w=250) |
| [Creepz by OVERLORD](https://opensea.io/collection/genesis-creepz) | [Collection portrait](https://i2c.seadn.io/collection/genesis-creepz/image_type_logo/dd03affe66a88b23ed2ba1d463133f/8add03affe66a88b23ed2ba1d463133f.png?h=250&w=250) |
| [Redacted Remilio Babies](https://opensea.io/collection/remilio-babies) | [Collection portrait](https://i2c.seadn.io/collection/remilio-babies/image/6168e731afd02d5e878eb03876cfd4/9d6168e731afd02d5e878eb03876cfd4.gif?frame-time=1&h=250&w=250) |
| [PrePunks (Wrapped)](https://opensea.io/collection/prepunks-wrapped) | [Collection portrait](https://i2c.seadn.io/ethereum/02f824468dff4b24a833595a9e78a7bb/d304bc6186f75f8e5127c99744c6ed/3dd304bc6186f75f8e5127c99744c6ed.png?h=250&w=250) |
| [My Curio Cards](https://opensea.io/collection/curiocardswrapper) | [Collection portrait](https://i2c.seadn.io/ethereum/3b4a0b708bca47f192b61e80a87d74e5/08b0e72a79496cb5eb67b26ba6bf9e/7c08b0e72a79496cb5eb67b26ba6bf9e.png?h=250&w=250) |

The Attestations diagram uses a monochrome SVG adaptation of the [Ethereum Attestation Service mark](https://docs.attest.org/img/eas-logo.png). Its three nested shapes use the current text colour at different opacities.
| [Creatures](https://opensea.io/collection/creatures) | [Collection portrait](https://i2c.seadn.io/ethereum/94bebc26c6834612a6afa9f8cc5bd019/ec38d27001c530e1204681154816b2/66ec38d27001c530e1204681154816b2.jpeg?h=250&w=250) |
| [Sappy Seals](https://opensea.io/collection/sappy-seals) | [Collection portrait](https://i2c.seadn.io/collection/sappy-seals/image/570389cac190891fea96fe285cbf01/11570389cac190891fea96fe285cbf01.png?h=250&w=250) |
| [PhantaBear](https://opensea.io/collection/phantabear) | [Collection portrait](https://i2c.seadn.io/ethereum/a196ede68d2d456885ac76f9a0dfdb00/6315f1708295cf237330035aa26b4f/0a6315f1708295cf237330035aa26b4f.png?h=250&w=250) |
| [Checks - VV Edition](https://opensea.io/collection/vv-checks) | [Collection portrait](https://i2c.seadn.io/ethereum/13eaaad50c6d467089a6095e6a6c0aaf/4dce41a43d14e0c083ad9434cb8261/864dce41a43d14e0c083ad9434cb8261.png?h=250&w=250) |
| [goblintown.wtf](https://opensea.io/collection/goblintownwtf) | [Collection portrait](https://i2c.seadn.io/ethereum/a68479575a6e46c6a2b999a8c855c3c0/fb29b9d1274b4a0a1d8592b0c8d1c7/41fb29b9d1274b4a0a1d8592b0c8d1c7.jpeg?h=250&w=250) |
| [PXN: Ghost Division](https://opensea.io/collection/pxnghostdivision) | [Collection portrait](https://i2c.seadn.io/ethereum/18f257cb6110438ca28b145ff3854c0f/45bf80e9b5e7fa993624fd132cf299/bd45bf80e9b5e7fa993624fd132cf299.jpeg?h=250&w=250) |
| [CyberKongz VX](https://opensea.io/collection/cyberkongz-vx) | [Collection portrait](https://i2c.seadn.io/collection/cyberkongz-vx/image/1e37ba0f1aa703aa27704162e597e8/011e37ba0f1aa703aa27704162e597e8.png?h=250&w=250) |
| [Nakamigos](https://opensea.io/collection/nakamigos) | [Collection portrait](https://i2c.seadn.io/ethereum/79d749801e0d4a2fa3ddd4ca31a8cd05/19b033c453fe36c5d9e2ac451379a7/1619b033c453fe36c5d9e2ac451379a7.png?h=250&w=250) |
| [Memeland Potatoz](https://opensea.io/collection/memelandpotatoz) | [Collection portrait](https://i2c.seadn.io/collection/memelandpotatoz/image/9b97582f0071212ee7cf440644fc28/129b97582f0071212ee7cf440644fc28.gif?frame-time=1&h=250&w=250) |
| [CyberBrokers](https://opensea.io/collection/cyberbrokers) | [Collection portrait](https://i2c.seadn.io/ethereum/d1839286b596401a83a5b77901677529/1263ee327373d92346ff44c129dc40/571263ee327373d92346ff44c129dc40.png?h=250&w=250) |
| [Deadfellaz](https://opensea.io/collection/deadfellaz) | [Collection portrait](https://i2c.seadn.io/ethereum/c71431e52dd14ad1804cd13c554e88f2/709d3828d8c42007c6712d4655f16b/21709d3828d8c42007c6712d4655f16b.png?h=250&w=250) |
| [The Doge Pound](https://opensea.io/collection/the-doge-pound) | [Collection portrait](https://i2c.seadn.io/ethereum/eed8f4ffc71d4e189dd8f3e5e0aeefda/209a47c8e80d9876a7ea31c4e9c434/88209a47c8e80d9876a7ea31c4e9c434.gif?frame-time=1&h=250&w=250) |
| [CyberKongz](https://opensea.io/collection/cyberkongz) | [Collection portrait](https://i2c.seadn.io/admin-uploads/ea1f86c5f21a021529352fbbdf710d/a6ea1f86c5f21a021529352fbbdf710d.jpeg?h=250&w=250) |
| [alien frens](https://opensea.io/collection/alienfrensnft) | [Collection portrait](https://i2c.seadn.io/ethereum/a83703b5a4d943e3a4d6de021e9d6402/713e69e3a3a3e304ea7f0cd5d379ac/c8713e69e3a3a3e304ea7f0cd5d379ac.png?h=250&w=250) |
| [Cool Pets NFT](https://opensea.io/collection/coolpetsnft) | [Collection portrait](https://i2c.seadn.io/ethereum/e68b3215d70a4603aa1f12d73a50d3d0/d03b83faf9bb2e1ba72b1f6d29b6ae/26d03b83faf9bb2e1ba72b1f6d29b6ae.png?h=250&w=250) |
| [VeeFriends Series 2](https://opensea.io/collection/veefriends-series-2) | [Collection portrait](https://i2c.seadn.io/collection/veefriends-series-2/image_type_logo/d51cdf9418d18ed7b12ae299e4f96a/b9d51cdf9418d18ed7b12ae299e4f96a.png?h=250&w=250) |
| [Psychedelics Anonymous](https://opensea.io/collection/psychedelics-anonymous-genesis) | [Collection portrait](https://i2c.seadn.io/collection/psychedelics-anonymous-genesis/image_type_logo/001bae135f49015c922c0acd5b280f/98001bae135f49015c922c0acd5b280f.jpeg?h=250&w=250) |
| [RENGA](https://opensea.io/collection/renga) | [Collection portrait](https://i2c.seadn.io/ethereum/05357f37a6184a97b07f7cefc099d993/b11e36be14a5d31c75b19d03996fed/f3b11e36be14a5d31c75b19d03996fed.gif?frame-time=1&h=250&w=250) |

The fifth slide uses [six model and provider marks](model-marks.md).

The implementation links use the [Etherscan light circle mark](https://etherscan.io/brandassets) and GitHub’s [Octicons mark](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg) ([MIT license](../public/brand/github-LICENSE.txt)).
