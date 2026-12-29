# Hegotá activity and frame transactions

Research checked on 29 December 2026 at 15:01 UTC. [EIP-8141](https://eips.ethereum.org/EIPS/eip-8141) is a draft. Public devnets run specific revisions and can be retired, so the examples below may stop resolving.

[Activity](screenshots/hegota-activity.png) · [Transaction details](screenshots/hegota-frames.png) · [Mobile frames](screenshots/hegota-frames-mobile.png) · [Gas by frame](screenshots/hegota-gas.png)

## Choosing the network

Activity and Blocks open on Ethereum mainnet. Turning on **Hegotá** selects the joint Ethereum testing network running Frames. The selected network travels in the URL so a transaction, its block and the return trip to Activity stay on the same chain.

| Network | Chain ID | Public execution RPC | Frames availability |
| --- | ---: | --- | --- |
| [hegota-devnet-0](https://hegota-devnet-0.ethpandaops.io/) | 705632405 | [rpc.hegota-devnet-0.ethpandaops.io](https://rpc.hegota-devnet-0.ethpandaops.io) | [Fork active](https://config.hegota-devnet-0.ethpandaops.io/el/genesis.json). Observed type 6 transactions in block 105,962. |
| [hegota-devnet-1](https://hegota-devnet-1.ethpandaops.io/) | 702633016 | [rpc.hegota-devnet-1.ethpandaops.io](https://rpc.hegota-devnet-1.ethpandaops.io) | [Genesis](https://config.hegota-devnet-1.ethpandaops.io/el/genesis.json) at 15:00 UTC on 29 December, with `bogotaTime` set to 17:09 UTC that day. |

Devnet 1 was still before the fork during this check. The switch selects it once both the clock and its latest execution block reach the fork timestamp. Existing links keep their explicit network. Future devnets need a new endpoint and a check against the [testing team's fork scope](https://notes.ethereum.org/@ethpandaops/hegota-devnet-1).

## What the explorer shows

[Dora's Frames view](https://github.com/ethpandaops/dora/blob/master/templates/transaction/frames.html) pairs each call with its receipt, groups atomic batches and expands rows for gas and data. [ETHBEAT's walkthroughs](https://ethbeat.org/pqai/frame-transactions#walkthroughs) show how proof, verification and execution fit together. The payment approval determines where validation ends. Mode alone cannot locate that boundary.

Our [existing layout](tempo-explorer.md) keeps the Hegotá switch just to the left of the live controls on both feeds. On Hegotá Activity, hover or focus the icons in **Frames** to see the total and the frame types in execution order. The Sender column shows the initiating account. Paymaster shows the fee payer, which can be the sender. Targets are listed on the individual frames. Overview shows both accounts above the expandable frames. The Execute label represents the SENDER mode. Expand a frame for gas used, limits and a copyable flags value. The recipient, value and input belong to each frame. An omitted or null frame target means the sender. An explicit zero address remains a distinct target.

The December 29 review of [Tempo Activity](https://tempo.com/explorer/activity/), a [multi-action transaction](https://tempo.com/explorer/tx/0x9f452ba832c1e139d0f0bf88958a664aabbf1093ddef9948201a73e7183ef06e/) and [its block](https://tempo.com/explorer/block/56241704/) informed the action summaries, compact counts and gas visualization. In the expanded frame, the amount is the requested value. The summary identifies confirmed ETH transfers from [EIP-7708 system logs](https://eips.ethereum.org/EIPS/eip-7708), with fees accounted for separately. Gas compares frame receipts on a common scale with distinct execution and state components. On a mixed block, **Frames only** keeps the original transaction indices.

**Generate Summary** explains the transaction using frame results and receipt logs. The settings menu offers brief and detailed versions. Automatic mode can rephrase the local account of the transaction with an already available [browser language model](https://developer.chrome.com/docs/ai/prompt-api). When unavailable, it displays the local summary directly, as does Receipt only mode. No transaction data is sent to an external model.

## Reading the data

* **Feed.** The devnet feed calls `eth_getBlockByNumber("latest", true)` once, then pages by pinned height, hash and offset. Type `0x6` identifies a frame transaction. For frame transactions, `eth_getBlockReceipts` looks up payers by block hash. Activity matches both block and transaction hashes before displaying a payer. If a node omits the payer, the table shows a dash. Ordinary transactions pay from the sender. Devnet blocks can also contain ordinary transactions.
* **Transaction.** Use `eth_getTransactionByHash(hash)` and `eth_getTransactionReceipt(hash)`, the same pair used by [Dora's direct RPC lookup](https://github.com/ethpandaops/dora/blob/master/clients/execution/rpc/executionapi.go#L265-L319). A block header from `eth_getBlockByHash(blockHash, false)` supplies the timestamp. These calls need no execution trace. The server retries sparse type 6 responses once against the same network. If the transaction still lacks frames, Overview checks the numbered block for a matching block and transaction hash. Raw preserves the hash lookup. A Besu response observed during testing omitted both `frameReceipts` and `payer`. While the data is incomplete, the transaction page retries twice at six-second intervals and offers a manual retry.
* **Frames.** Pair `frames[i]` with `frameReceipts[i]` by zero-based index. The sampled nodes supplied `from`, sometimes also `sender`, and receipt `payer`. Compare frame `executionGas` and `stateGas` with `executionGasUsed` and `stateGasUsed`. Use the receipt's billed gas for fees because intrinsic costs and the calldata floor can make the total exceed the sum of frame costs.
* **Outcomes.** Some nodes return a top-level status even on type 6. Read each result separately. Status `0x1` means success, `0x0` failure and `0x2` skipped. A missing result is unknown. Flag `0x04` links the current frame to the next in an atomic batch. If a later member fails, earlier successes in that batch are [rolled back](https://github.com/ethpandaops/dora/blob/master/indexer/execution/txindexer/process_frames.go).

## Examples checked against devnet 0 RPC

* [Sponsored execution](https://dora.hegota-devnet-0.ethpandaops.io/tx/0xb7491d89960a4f56e561ee715925830893c1d25bfcf6b06af80d64c46567bd9f?v=frames) in block 16,607 shows distinct sender and payer addresses, two proof schemes and separate execution and payment approvals.
* [Four successful frames](https://dora.hegota-devnet-0.ethpandaops.io/tx/0xbecaabd8c2269393f6fc49f80f594e7485a281b898d4f1ef4b4fdf545e9a88bd?v=frames) include a proof, two verification steps and a sender call. Frame execution used 9,251 gas. The receipt billed 27,552 gas.
* [A failed atomic batch](https://dora.hegota-devnet-0.ethpandaops.io/tx/0x5f676d00c5784a74b348ccc32bfb8df0f0188d79edbec473de4d3ed34dd2f1b4?v=frames) returned statuses `[1, 1, 1, 0, 2]`. Frame 2 ran successfully, then frame 3 failed and undid frame 2. Frame 4 never ran. The proof and verification in frames 0 and 1 remained successful.
