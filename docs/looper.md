# Lending in the login carousel

The second panel in Log in opens on [Lend](screenshots/login-lend.png) with USDC. Select [Loop](screenshots/login-looper.png) to explore wstETH leverage. The panel is a design study. It does not read a wallet, request approvals or submit orders.

## Design references

| Reference | Observed pattern | Decision for this panel |
| --- | --- | --- |
| [DeFi Saver, Boost and Repay](https://help.defisaver.com/features/boost-and-repay) and [Spark dashboard](https://help.defisaver.com/protocols/spark/dashboard-and-use-case) | Borrow, swap and add collateral in one action. Preview position metrics alongside the leverage amount. | Show both supplied and borrowed quantities, with a return path for the swap. |
| [Contango, Strategies and Trade](https://medium.com/contango-xyz/contango-the-looping-layer-of-defi-8183bf8ae045) | A simplified strategy view puts the pair and position metrics together. The return depends on rates, size and leverage. | Use one illustrative pair and show debt beside supply. Show the three token amounts and the return path for staking and resupplying. |
| [Euler Multiply](https://docs.euler.finance/use/multiply-strategies/) | The user chooses a target multiplier. The interface previews the resulting exposure before any transaction. | Use a fixed position to highlight how the three amounts relate. Lend shows 12 months of interest. |

## Model

[Lend](screenshots/login-lend.png) estimates [lending interest](https://aave.com/help/supplying/supply-tokens) on 1,000 USDC at the average of the saved [Aave V3 Core supply APY](https://defillama.com/yields/pool/aa70268e-4b52-42bf-a116-608b370f9501) and the [Gauntlet USDC Prime vault’s base APY](https://defillama.com/yields/pool/71b34441-5a46-431b-a9b3-8c081cd0d74c) on Morpho. Each bar shows cumulative interest after *n* months using 1,000 × ((1 + APY) ^ (*n* / 12) − 1), with APY expressed as a fraction. The calculation uses the unrounded rate and assumes it stays constant for the year. Hover over or tap the paired logos to see [which rates are included](screenshots/login-lending-rates.png).

[Loop](screenshots/login-looper.png) illustrates a position that started with one wstETH. The user [borrows USDC against collateral](https://aave.com/help/borrowing/borrow-tokens), swaps USDC for ETH, [stakes the ETH for wstETH](https://docs.lido.fi/guides/steth-integration-guide/) and supplies it again. The diagram summarizes the combined balances after looping, with two wstETH supplied and debt worth one wstETH. These are aggregate amounts across the loop, not a quote for a single loan.

The example uses DefiLlama spot prices from the saved snapshot. Divide the USD value of one wstETH by the USDC price for the estimated debt and by the WETH price for the estimated ETH bought. Missing prices appear as dashes. The calculation ignores swap costs, slippage and differences between market and staking conversion rates.

Borrowing USDC increases exposure to ETH price moves. When the USDC borrowing rate exceeds the staking rate, the additional stake earns less than the debt costs at unchanged prices. Real outcomes depend on changing rates, ETH prices, fees, available liquidity and liquidation rules.
