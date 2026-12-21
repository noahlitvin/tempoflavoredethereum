# Lending in the login carousel

The second panel in Log in opens on [Lend](screenshots/login-lend.png) with USDC. Select [Loop](screenshots/login-looper.png) to explore wstETH leverage or [Short](screenshots/login-short.png) to see how a short sale works. The panel is a design study. It does not read a wallet, request approvals or submit orders.

## Design references

| Reference | Observed pattern | Decision for this panel |
| --- | --- | --- |
| [DeFi Saver, Boost and Repay](https://help.defisaver.com/features/boost-and-repay) and [Spark dashboard](https://help.defisaver.com/protocols/spark/dashboard-and-use-case) | Borrow, swap and add collateral in one action. Preview position metrics alongside the leverage amount. | Show both supplied and borrowed quantities, with a return path for resupplying collateral. |
| [Contango, Strategies and Trade](https://medium.com/contango-xyz/contango-the-looping-layer-of-defi-8183bf8ae045) | A simplified strategy view puts the pair and position metrics together. The return depends on rates, size and leverage. | Use one illustrative pair and show debt beside supply. Show the three token amounts and the return path for staking and resupplying. |
| [Euler Multiply](https://docs.euler.finance/use/multiply-strategies/) | The user chooses a target multiplier. The interface previews the resulting exposure before any transaction. | Use a fixed position to highlight how the three amounts relate. Lend shows 12 months of interest. |

## Model

[Lend](screenshots/login-lend.png) estimates [lending interest](https://aave.com/help/supplying/supply-tokens) on 1,000 USDC at the average of the saved [Aave V3 Core supply APY](https://defillama.com/yields/pool/aa70268e-4b52-42bf-a116-608b370f9501) and the [Gauntlet USDC Prime vault’s base APY](https://defillama.com/yields/pool/71b34441-5a46-431b-a9b3-8c081cd0d74c) on Morpho. Each bar shows cumulative interest after *n* months using 1,000 × ((1 + APY) ^ (*n* / 12) − 1), with APY expressed as a fraction. The calculation uses the unrounded rate and assumes it stays constant for the year. Hover over or tap the paired logos to see [which rates are included](screenshots/login-lending-rates.png).

Loop models starting with one wstETH, [borrowing ETH against it](https://aave.com/help/borrowing/borrow-tokens), then [staking and wrapping the ETH](https://docs.lido.fi/contracts/wsteth/) and resupplying the wstETH. The diagram shows aggregate balances across multiple rounds. At 2× exposure the position holds two wstETH against ETH debt worth one wstETH. The saved wstETH and WETH spot prices estimate the debt in ETH. If either price is missing, the diagram shows a dash.

The fixed example uses [block 26,680,527](https://etherscan.io/block/26680527) on Dec 21, 2026. The annualized growth in ETH per wstETH over the preceding 50,000 blocks was 3.41355%. Aave V3 Core’s variable WETH borrowing APY was 1.95639%. Two units earn staking rewards and one incurs interest, so the estimated annual return on equity in ETH is 2 × 3.41355% − 1.95639% ≈ **4.87%**. The example assumes unchanged rates and no change in the market discount of wstETH to its underlying ETH. It excludes fees and slippage. Changes in borrowing rates or collateral values can reduce returns or lead to [liquidation](https://aave.com/help/borrowing/liquidations).

## Short selling

The illustrative trade uses 4,000 USDC as collateral to borrow 1 ETH. Selling that ETH for 2,000 USDC and buying it back for 1,800 USDC leaves 200 USDC after repaying the principal. The same trade would lose 200 USDC if the repurchase cost rose to 2,200 USDC. These are hypothetical prices. The gross result excludes interest, fees, slippage and any yield on the collateral. A rise in the price of ETH increases the debt relative to the collateral and can trigger [liquidation](https://aave.com/help/borrowing/liquidations).
