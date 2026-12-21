# Ethereum.org branding

This is an independent design prototype. The visual references come from the [Ethereum.org website](https://ethereum.org/) and [ethereum/ethereum-org-website at 0434b3a](https://github.com/ethereum/ethereum-org-website/tree/0434b3a79565a46319c2450e3db22968335b18ce). No endorsement is implied.

## Design and code

The explorer uses the [colour palette](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/styles/colors.css), [semantic tokens](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/styles/semantic-tokens.css) and [theme](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/styles/theme.css). The upstream code is MIT licensed, copyright © 2019–2026 ethereum.org contributors. The [full notice](../public/brand/LICENSE-ethereum.org.txt) is included locally.

The explorer adapts ethereum.org’s semantic tokens, retaining the light-theme purple accents and status colours. The revised neutrals follow [Linear](https://linear.app/), with a near-black #08090a canvas, #0f1011 panels, #23252a borders and a cool periwinkle link colour. The white illustration homepage and dark explorer are fixed regardless of device preference. The floating header uses a 52px bar with 12px outer margins. It includes the 27px Ethereum diamond linking home, a 22px divider, a dropdown linking to Home, Docs and Explorer, centred navigation and a monochrome Log in button. The homepage removes the grey panel and border so navigation sits directly on the white canvas. The Log in page has a standalone layout.

## Images

The [USDS logo](../public/brand/tokens/USDS.png) comes from [Trust Wallet’s Ethereum asset registry](https://github.com/trustwallet/assets/tree/master/blockchains/ethereum/assets/0xdC035D45d973E3EC169d2276DDab16f1e407384F) for [Sky](https://sky.money/). It is stored locally for the token list, search results and token details.

[Ethereum.org's terms](https://ethereum.org/terms-of-use/) distinguish code from non-code content. Unless otherwise marked, images are available under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

- The [Ethereum diamond](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/src/components/icons/eth-home-icon.svg) from ethereum.org is saved as `public/brand/eth.svg` for the header, favicon and Log in page.
- The [homepage city illustration](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/public/images/home/hero.png) by [Liam Cobb](https://liamcobb.com/) for [ethereum.org](https://ethereum.org/assets/) is resized to 2850px wide and converted to WebP in `public/brand/hero.webp`. CSS adapts the crop and fade for the legacy previews only. The [upstream asset catalogue](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/app/%5Blocale%5D/assets/page.tsx#L120) identifies the artist.

## Type

The explorer follows [Linear](https://linear.app/) for sans-serif typography. It serves the [official Inter Variable v4.1 WOFF2](https://rsms.me/inter/font-files/InterVariable.woff2?v=4.1) locally, with the [upstream SIL Open Font License 1.1](../public/brand/inter-OFL.txt). Its SHA-256 digest matches the file Linear served during inspection.

The body uses 16px regular text with 1.5 line height. The explorer keeps its own type sizes and weights to preserve the measured layouts. The variable font supports optical sizing and weights from 100 to 900. As on Linear, the sans-serif styling enables the cv01 and ss03 OpenType features and antialiased smoothing.

Hashes, addresses and code retain [IBM Plex Mono](../public/brand/ibmplexmono-OFL.txt) regular as configured by [ethereum.org](https://github.com/ethereum/ethereum-org-website/blob/0434b3a79565a46319c2450e3db22968335b18ce/app/fonts.ts). The Latin WOFF2 from ethereum.org is served locally under the SIL Open Font License 1.1.

## Motion study and wallet marks

The lending comparison uses marks from [Aave’s brand assets](https://www.aave.com/aave-brand-assets.zip) and [Morpho’s brand kit](https://brand.morpho.org/logos/Morpho-logo-symbol-darkmode.svg). They identify the two lending markets in the preview.

The derivatives preview uses the [Meridian mark](../public/brand/meridian.svg) from the [official SVG favicon](https://www.meridian.xyz/favicon.svg) linked by [Meridian’s mPerps and prediction markets site](https://www.meridian.xyz/). The original symbol path appears in near-black on a transparent background with the surrounding tile removed. The [Veranta symbol](https://www.veranta.xyz/images/home/brand/veranta-mark.svg) comes from the header of Veranta’s website. The black Derive icon comes from [Derive’s media kit](https://www.derive.xyz/images/derive_media-kit-logos.zip). The remaining symbols come from [Lighter’s official SVG archive](https://lighter.xyz/media/brand/lighter-svg-logos.zip) and [Trueo’s brand kit](https://trueo.com/en/brand). The Lighter dark icon is unchanged. The [Trueo symbol](https://trueo.com/assets/trueo-logo-circle.svg) retains its original path, cropped and shown in near-black without the blue circle. The respective owners retain rights to these marks. The kits list no separate open licence. The preview implies no endorsement or integration.

Hosted sign-in links use [Privy’s logo-only mark](https://www.privy.io/brand-guidelines#logo) and [Turnkey’s black icon](https://cdn.prod.website-files.com/676848b756c25a3a99d7f262/691eebc2511410a5dd8f4cae_Icon%20-%20Black.svg) from the [Turnkey brand kit](https://www.turnkey.com/turnkey-brand-kit). The SVGs retain their original shapes and use a white treatment. Privy and Turnkey retain the rights to their marks. The links identify providers in a design preview and imply no endorsement or integration.

The [Blender scenes](../blender/README.md) adapt Liam Cobb’s ethereum.org city illustration in three dimensions. Attribution for the adaptations is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [wallet picker](../src/Login.tsx) bundles the directory marks from [ethereum.org’s published wallet images](https://github.com/ethereum/ethereum-org-website/tree/0434b3a79565a46319c2450e3db22968335b18ce/public/images/wallets) at the same pinned revision. The two exceptions are the [blue WalletConnect icon](https://github.com/WalletConnect/walletconnect-assets/tree/master/Icon) and [Porto extension icon](https://github.com/ithacaxyz/porto/blob/03cd2582664524468aee999d599cb3d9e316f8f5/apps/extension/public/icon/128.png). Marks belong to the respective wallet projects. Available browser wallets can also provide their own icons.

The login diagram groups Ethereum assets by category. [Liquity](https://github.com/liquity/bold/blob/d262669ef3c4d37bf0544df3bb2624c07b8a5ee0/frontend/uikit/src/token-icons/bold.svg) supplies the BOLD mark and [Ondo](https://ondo.finance/ondo-stocks) supplies its stock token icons. Other stock marks come from [xStocks](https://xstocks.com/products) and [Coinbase](https://api.coinbase.com/v1/tokenized-stocks). The [AAPL icon](../public/brand/aapl.svg) places the [Simple Icons Apple glyph](https://unpkg.com/simple-icons@15.0.0/icons/apple.svg) ([CC0](https://unpkg.com/simple-icons@15.0.0/LICENSE.md)) on a [Robinhood lime](https://brandcolorshub.com/brand/robinhood) circle. The two inline pictograms represent [CoW Swap](https://icons.llamao.fi/icons/protocols/cowswap) and LlamaSwap. The latter uses the body of [DefiLlama’s AI button from a public app snapshot](https://github.com/Omni-Chain-Protocols/defillama-app/blob/7c694eb7725a20cf20a11606a54007234b2d900a/public/assets/llamaai/ask-llamaai-3.svg) without the two stars. The other token icons come from [1inch](https://tokens.1inch.io/). The [carousel icons](../public/brand/tokens/) are stored locally so slide changes do not wait for external image servers. These marks belong to their respective owners.

The fourth login slide uses the collection avatars displayed by OpenSea. These [local copies](../public/brand/collections/) retain the original aspect ratios. The respective rights holders retain the artwork. The examples are independent of any wallet.

| OpenSea collection | Source image |
| --- | --- |
| [CryptoPunks](https://opensea.io/collection/cryptopunks) | [Punk with red mohawk](https://i2c.seadn.io/ethereum/41f13fa2cbb64d908a9add3243345bbc/f092b6ebf5bbfaca498a6135cad5a8/4bf092b6ebf5bbfaca498a6135cad5a8.png) |
| [Milady Maker](https://opensea.io/collection/milady) | [Collection portrait](https://i2c.seadn.io/collection/milady/image/d4499e2e55f5e85ead4b0eb7f7dad7/90d4499e2e55f5e85ead4b0eb7f7dad7.jpeg?w=400&h=400) |
| [Chromie Squiggle by Snowfro](https://opensea.io/collection/chromie-squiggle-by-snowfro) | [Static frame](https://i2c.seadn.io/admin-uploads/63959fdb80a02c7d362658624522df/a063959fdb80a02c7d362658624522df.gif?frame-time=1&h=400&w=400) |
| [Bored Ape Yacht Club](https://opensea.io/collection/boredapeyachtclub) | [Skull badge](https://i2c.seadn.io/collection/boredapeyachtclub/image/1a09c26b1c30427b26944c47fc7bb9/d81a09c26b1c30427b26944c47fc7bb9.png) |

The Attestations diagram uses a monochrome SVG adaptation of the [Ethereum Attestation Service mark](https://docs.attest.org/img/eas-logo.png). Its three nested shapes use the current text colour at different opacities.

The fifth slide uses [six model and provider marks](model-marks.md).
