# Tempo Explorer reference

I opened [Tempo Explorer](https://tempo.com/explorer/) on December 20, 2026, using a fresh headless Chrome session on Tempo mainnet. The screenshots include desktop, tablet and 390 × 844 phone layouts. They are for comparison only. The Ethereum app uses its own components and does not load Tempo code or imagery.

## Navigation and search

- [Home](screenshots/tempo/overview.png) has an inset rounded bar. The brand and product selector sit on the left. Activity, Blocks, Stablecoins, Markets and [Resources](screenshots/tempo/resources.png) occupy the center. The right edge holds the testnet switch and Console link. Resources lists API, wallet and simulator links.
- The first screen centers a three-line, increasingly bold invitation above a 640-pixel search box with an inset arrow. Faint arcs emerge along the bottom. [Focusing the input](screenshots/tempo/search.png) opens suggestions. [Typing USD](screenshots/tempo/search-results.png) filters tokens by name or ticker and offers a natural-language question.
- [Entering a number](screenshots/tempo/search-block.png) offers the matching block first. Pressing Return with 54848399 opened [that block](https://tempo.com/explorer/block/54848399/). A 20-byte hex string offered an address. A 32-byte hash offered both transaction and block destinations. Other pages have a fixed bottom search field. [Command-K](screenshots/tempo/floating-blocks.png) opened its list upwards with tokens and contracts.
- [Phone layout](screenshots/tempo/mobile.png) keeps a compact top bar and bottom search, with wide table columns extending beyond the first screen. The [side drawer](screenshots/tempo/mobile-navigation.png) adds icons and explanations to links and groups network controls at the bottom.

## Responsive layouts

On December 21 I compared the desktop experience with the [phone home screen](screenshots/tempo/overview-mobile.png), [focused search](screenshots/tempo/search-mobile.png) and [992px tablet view](screenshots/tempo/blocks-tablet.png). Below 1024px the 48px header keeps the product menu and moves sign-in into a right-hand drawer. Navigation entries have an icon, a short explanation and a highlight for the current page. On touch screens the bottom search is 48px high. In the prototype the Design Preview control collapses to an info icon beside search on narrower pages.

| Tempo observation | Ethereum adaptation |
| --- | --- |
| [Activity](screenshots/tempo/activity-mobile.png) and [Blocks](screenshots/tempo/blocks-mobile.png) keep dense rows, compact IDs and sideways scrolling within the table. | [Activity](screenshots/activity-mobile.png) and [Blocks](screenshots/blocks-mobile.png) use full-row links with separately accessible address links. |
| [Block](screenshots/tempo/block-mobile.png) and [transaction](screenshots/tempo/tx-mobile.png) place details above the related panels. | [Block](screenshots/block-mobile.png) and [transaction](screenshots/tx-mobile.png) keep the copy actions and swipeable tabs. |
| [Address](screenshots/tempo/address-mobile.png), [token](screenshots/tempo/token-mobile.png) and [Interact](screenshots/tempo/interact-mobile.png) keep their controls beside the tabs. | [Address](screenshots/address-mobile.png), [token](screenshots/token-mobile.png) and [Interact](screenshots/interact-mobile.png) reveal the active tab when selected. The ERC-20 link and export button shorten on narrow screens. |
| [Stablecoins](screenshots/tempo/stablecoins-mobile.png) uses linked rows. [Markets](screenshots/tempo/markets-mobile.png) stacks the overview on phones. | [Tokens](screenshots/tokens-mobile.png) keeps the entire row clickable. [Protocols](screenshots/protocols-mobile.png) wraps metrics and keeps network selection beside the filter strip. |

## Live lists

A roughly 1152-pixel column holds a page heading and controls above a rounded table. A green indicator accompanies the live state. Both lists refreshed without navigation. The first visible block advanced from 54,848,400 to 54,848,409 in about five seconds. [Pausing](screenshots/tempo/paused.png) kept the top block fixed while its age advanced. Continue replaces Pause. Scrolling down [the activity feed](screenshots/tempo/activity-scrolled.png) also switched it to paused and revealed older entries. The [block list](screenshots/tempo/blocks-scrolled.png) similarly loads earlier rows.

| Page | Rows and actions |
| --- | --- |
| [Activity](screenshots/tempo/activity.png) | Each row combines a short transaction hash, a sentence describing an action and a relative time. Colored circles distinguish linked accounts. Token icons, amounts and extra-action counts fit inline. The hash leads to the transaction. |
| [Blocks](screenshots/tempo/blocks.png) | A linked height, abbreviated hash, transaction count with a small proportional bar and age. Empty blocks use lower contrast. |
| [Stablecoins](screenshots/tempo/stablecoins.png) | Token icon, symbol, name, currency, holder and transfer counts, and circulating value by supply. The symbol opens the token tab of its address. |

## Detail pages

A breadcrumb and copy control precede a narrow left column of labeled values and a wider right column of tables or tabbed panels. The transaction and block below show the same transfer.

| Page | Details and related views |
| --- | --- |
| [Block](screenshots/tempo/block.png) | Previous and next arrows, height, finality, block and parent hashes, timestamp, proposer, transaction count, gas utilization and base fee. The transaction table shows position, action, fee and a total. |
| [Transaction](screenshots/tempo/tx.png) | Block and time, sender, recipient, fee and payer, gas used and price, nonce, position, receipt and simulation links. Overview summarizes actions and before/after balance changes. Other tabs cover calls, trace, gas, events, balances and raw data. |
| [Address](screenshots/tempo/address.png) | The sampled validator shows role, address and holdings value. Tabs cover activity, transfers, holdings and fees. Export CSV targets the current table. |
| [Token](screenshots/tempo/token.png) | Symbol, name, contract, standard, denomination, precision, supply, holders, verification and policy. Live transfers list time, sender, recipient and amount with pause and export controls. Other links lead to holders, source and contract interaction. |
| [Interact](screenshots/tempo/interact.png) | The [OpenUSD page](https://tempo.com/explorer/address/0x20c0000000000000000000006a37da5c996874be/?tab=interact) keeps the details column visible. Each bordered row shows a function signature, compact copy and run controls, and the getter result underneath. |

Our [contract panel](screenshots/interact.png) keeps Tempo’s inline results and borrows the read and write distinction from [Etherscan’s proxy interface](https://etherscan.io/token/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48#readProxyContract). Search narrows long lists. Only the four standard token metadata getters run automatically. Other reads wait for a query, and writes stay in preview.

## Markets

[Markets](screenshots/tempo/markets.png) groups venues into an aggregate view, a stablecoin exchange, PropAMM and Uniswap. The summary shows liquidity and one-day and 30-day volume. A verification switch sits opposite two counted tabs.

- Pairs lists paired logos, venue, price, liquidity, spread and both volume windows. Numeric headers offer sorting. Selecting the first pair opened a [quote and order book](screenshots/tempo/pair.png) with reversible direction, rate, impact, venue, reference block, refresh and tabs for swaps and details.
- [Trades](screenshots/tempo/trades.png) lists time, side and pair, value, amount, execution price and taker. Green and red distinguish buys and sells.

## Sign in

Tempo’s [standalone login](screenshots/tempo/login.png) puts a 384px form in the centre of an inset grey panel with a brand mark above it and line art below. The explorer header is absent. Compare [mobile](screenshots/tempo/login-mobile.png) and [dark mode](screenshots/tempo/login-dark.png). The [Console entry](screenshots/tempo/login-console.png) uses a split desktop layout, with the form on one side and artwork on the other. It reduces to a [single column on mobile](screenshots/tempo/login-console-mobile.png). The Ethereum login page follows Console. At 1024px and wider, the form occupies the left half and an interactive price display sits in a rounded panel with 12px margins on the right. At smaller sizes only the form remains. The Ethereum form includes separate Self-custody and Hosted sections.

The [Tempo access-key demo](https://tempo.com/docs/guide/access-keys/set-permissions-and-limits/#demo) shows a [rounded wallet dialog](screenshots/tempo/permission-demo.png). Opening an account is required to see its approval step. In the [Tempo ID playground](https://id-playground-wagmi.tempo.xyz/), choosing Modify beside Authorize access key reveals [limits and scopes](screenshots/tempo/permission-settings.png) without connecting a wallet. The login carousel adapts those fields into a read-only session key example with a daily transfer limit and a single recipient.

## Ethereum adaptation

The prototype defaults to Ethereum mainnet and includes a [Hegota devnet switch](hegota.md) on Activity and Blocks. The interface combines ethereum.org’s artwork and semantic tokens with Linear’s Inter typography and neutral colours. A floating search field stays above the bottom edge on internal pages. The header keeps the diamond, a subtle divider and an Explorer menu for Home, Docs and Explorer. There is no footer. The Log in link replaces Resources and Tokens expands the stablecoin directory. Search accepts chain identifiers and tokens. A local parser also recognizes questions about balances, gas, current block height, token prices and TVL. The prototype omits Tempo's question service, console, simulator and chain-specific policies. Public RPC supplies chain records, with narrower coverage than Tempo's indexed history, traces and address balances over time. DefiLlama supplies protocol and token data. [Protocols](screenshots/protocols.png) adapts the Markets layout with ranked categories, a stage popover and a [derivatives ranking by open interest](screenshots/protocols-open-interest.png). The default scope includes Ethereum mainnet and all tracked L2s. Its public summaries do not reproduce Tempo's exchange execution, quotes or order book.
