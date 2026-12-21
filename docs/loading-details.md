# Detail page loading checks

Each contact sheet reads left to right, then top to bottom. Chrome opens a fresh context for each page. Playwright holds requests at the network boundary to reveal intermediate states. All values come from actual mainnet responses. There are no added waits in the app.

1. On first paint, headings, field labels and relevant table headers are visible with placeholders.
2. The primary data is available. Independent requests remain in flight.
3. The remaining data has arrived.
4. The page scrolls down 525 px where content allows. The desktop transaction page fits in one viewport.

| Page | What becomes available first | Desktop | Mobile |
| --- | --- | --- | --- |
| Block 26,676,053 | Block header and transactions appear while finality and chain height are pending. | [1220 × 800](screenshots/loading-details/block.png) | [390 × 844](screenshots/loading-details/block-mobile.png) |
| First transaction in that block | The transaction and receipt appear while the timestamp is still loading. | [Desktop](screenshots/loading-details/tx.png) | [Mobile](screenshots/loading-details/tx-mobile.png) |
| USDC contract | The ETH balance and nonce appear before indexed history. | [Desktop](screenshots/loading-details/address.png) | [Mobile](screenshots/loading-details/address-mobile.png) |
| USDC token | Metadata appears before prices and transfer history. | [Desktop](screenshots/loading-details/token.png) | [Mobile](screenshots/loading-details/token-mobile.png) |

Run with Chrome, ffmpeg, Node 22+ and the local Vite server running. The checks verify the initial and intermediate placeholders, absence of a page spinner, successful resolution, absence of page errors and no document-level horizontal overflow at each step.

```sh
node scripts/check-loading-details.mjs
DETAIL_MOBILE=1 node scripts/check-loading-details.mjs
```

Use `DETAIL_OUT` to write the contact sheets elsewhere. Table content may scroll horizontally on narrower screens. The screenshots show reduced-motion mode for stable comparisons.

## Scrolling through history

The scroll check holds the next cursor request until Chrome captures the existing rows and the placeholders beneath them. It then releases the request and checks that only one batch arrived, the first row and scroll position stayed in place, and the CSV includes all loaded rows. On the token page it also resumes live updates.

| History | Desktop | Mobile |
| --- | --- | --- |
| Address activity | [Desktop](screenshots/loading-details/address-scroll.png) | [Mobile](screenshots/loading-details/address-scroll-mobile.png) |
| USDC transfers | [Desktop](screenshots/loading-details/token-scroll.png) | [Mobile](screenshots/loading-details/token-scroll-mobile.png) |

```sh
DETAIL_SCROLL=1 node scripts/check-loading-details.mjs
DETAIL_SCROLL=1 DETAIL_MOBILE=1 node scripts/check-loading-details.mjs
```
