type ProtocolSkill = {
  instruction: string
  examples: { label: string; question: string; answer: string }[]
}

export const protocolSkills: Record<string, ProtocolSkill> = {
  'CoW Swap': {
    instruction: 'Explain CoW Swap batch auctions. Compare what reaches the wallet after fees and distinguish a quote from a completed trade.',
    examples: [
      {
        label: 'Preview a swap',
        question: 'How much ETH could I get for 500 USDC on CoW Swap?',
        answer: 'In this example, 500 USDC buys 0.15625 ETH at 3,200 USDC per ETH. After a sample fee of 0.00025 ETH, you’d receive 0.156 ETH.',
      },
      {
        label: 'Explain auctions',
        question: 'How does a CoW Swap batch auction work?',
        answer: 'Solvers compete to fill your order alongside others in the batch. They can match you with traders going the other way or use liquidity pools. The winning settlement determines what you receive after fees.',
      },
    ],
  },
  LlamaSwap: {
    instruction: 'Compare LlamaSwap routes for the same input amount. Show gas separately and rank routes by the amount received after costs.',
    examples: [
      {
        label: 'Compare quotes',
        question: 'Compare two LlamaSwap quotes for 500 USDC to ETH.',
        answer: 'In this example, route A returns 0.156 ETH with 0.001 ETH in gas. Route B returns 0.1558 ETH with 0.0003 ETH in gas. B leaves you with 0.1555 ETH, or 0.0005 ETH more.',
      },
      {
        label: 'Understand routing',
        question: 'Why might a swap take more than one route?',
        answer: 'A single pool might have little ETH available near the quoted price. Splitting an order across two pools can reduce price impact, though the extra steps can cost more gas.',
      },
    ],
  },
  Aave: {
    instruction: 'Explain Aave supply interest, collateral and borrowing. State the assumed rate, time horizon and any liquidation risk in examples.',
    examples: [
      {
        label: 'Estimate interest',
        question: 'What could 1,000 USDC earn in a year on Aave?',
        answer: 'At an illustrative 3% supply APY held constant for a year, 1,000 USDC would grow to 1,030 USDC before fees. The supply rate can change as borrowing demand changes.',
      },
      {
        label: 'Explain collateral',
        question: 'What happens if the ETH backing a USDC loan falls in value?',
        answer: 'The same USDC debt is backed by less value. That lowers the account’s health factor. If it falls below the liquidation threshold, some collateral can be sold to cover debt.',
      },
    ],
  },
  Morpho: {
    instruction: 'Explain how Morpho vaults distribute deposits across lending markets. Compare collateral, fee assumptions and withdrawal liquidity.',
    examples: [
      {
        label: 'Compare vaults',
        question: 'How can two Morpho USDC vaults differ?',
        answer: 'Suppose vault A lends only against ETH and vault B also accepts another collateral token. Both take USDC deposits, but B depends on the prices and liquidity of both collateral assets.',
      },
      {
        label: 'Calculate fees',
        question: 'How does a performance fee affect my earnings?',
        answer: 'If a sample vault earns 40 USDC on your deposit and charges 10% of earnings, the fee is 4 USDC. That leaves 36 USDC in earnings before other costs.',
      },
    ],
  },
  'Privacy Pools': {
    instruction: 'Describe Privacy Pools deposit screening and public transaction data. Distinguish what a proof establishes from what remains visible.',
    examples: [
      {
        label: 'Explain screening',
        question: 'What does deposit screening mean in Privacy Pools?',
        answer: 'A provider evaluates deposits against its criteria and groups eligible deposits into a set. A proof can show that a deposit belongs to the set without identifying which one it is.',
      },
      {
        label: 'Review public data',
        question: 'What can someone see when a withdrawal is recorded?',
        answer: 'The withdrawal transaction is public. An observer can see the recipient, amount and block time. A proof does not make the recipient’s future account activity private.',
      },
    ],
  },
  'Tornado Cash': {
    instruction: 'Explain pooled deposits and the limits of transaction privacy at a conceptual level. Describe what observers can read on Ethereum.',
    examples: [
      {
        label: 'Explain pooled deposits',
        question: 'What is a pooled deposit?',
        answer: 'Several deposits share a contract. A withdrawal proof can establish that someone controls a valid deposit without explicitly naming the corresponding deposit transaction.',
      },
      {
        label: 'Review visibility',
        question: 'Which transaction details remain public?',
        answer: 'Deposits and withdrawals leave public records. Observers can see the contract, transaction times and addresses involved in each interaction. Those records remain part of Ethereum’s history.',
      },
    ],
  },
  Variational: {
    instruction: 'Explain Variational perpetual futures. Separate position size, funding payments and open interest, with units and time intervals.',
    examples: [
      {
        label: 'Estimate funding',
        question: 'What would one funding payment look like on an ETH perpetual?',
        answer: 'For a sample $2,000 position with longs paying shorts 0.01% for one interval, the long pays $0.20. The next interval can have a different rate or payment direction.',
      },
      {
        label: 'Explain open interest',
        question: 'How does open interest differ from volume?',
        answer: 'Open interest measures contracts still open. Volume counts trades during a period. If a pair of traders opens and closes one $1,000 contract, volume rises by $2,000 and open interest ends where it started.',
      },
    ],
  },
  Lighter: {
    instruction: 'Read a sample Lighter order book. Explain bid, ask, spread and how much depth is available at each price.',
    examples: [
      {
        label: 'Check the spread',
        question: 'What is the spread on a sample ETH order book?',
        answer: 'With a best bid of $3,199 and a best ask of $3,201, the spread is $2 per ETH. The midpoint is $3,200.',
      },
      {
        label: 'Explore market depth',
        question: 'Why might a 2 ETH order fill at two prices?',
        answer: 'Suppose only 1 ETH is offered at $3,200 and the next 1 ETH costs $3,204. Buying both would cost $6,404, an average of $3,202 per ETH before fees.',
      },
    ],
  },
  Meridian: {
    instruction: 'Distinguish Meridian perpetual futures from event contracts. Explain the demo Predict smart account and separate available funds from open positions.',
    examples: [
      {
        label: 'Review Predict account',
        question: 'What makes up my Meridian Predict balance?',
        answer: 'Your sample Predict smart account on Robinhood Chain holds $85 available and $40 in open positions. Its $125 total is separate from the main wallet balance.',
      },
      {
        label: 'Compare contracts',
        question: 'How does a perpetual differ from a prediction contract?',
        answer: 'A perpetual tracks price changes and can involve funding and liquidation. A prediction contract settles according to a defined event, such as whether BTC closes above a specified price on a given date.',
      },
    ],
  },
  Trueo: {
    instruction: 'Explain Trueo event contracts by stating the resolution source, cutoff time and payout condition for each sample market.',
    examples: [
      {
        label: 'Read market rules',
        question: 'What would settle a sample ETH price prediction?',
        answer: 'Imagine a market asking whether ETH closes above $4,000 on December 31. If the rules use a named index at midnight UTC, only that reading counts. Exactly $4,000 would resolve to No.',
      },
      {
        label: 'Compare outcomes',
        question: 'How does a Yes contract pay out?',
        answer: 'In a sample market paying $1 for a correct outcome, ten Yes contracts bought for $0.60 each cost $6. A Yes result pays $10 and a No result pays $0, before fees.',
      },
    ],
  },
  Derive: {
    instruction: 'Explain Derive options using strike, premium and expiry. Show the difference between an option’s payout and the buyer’s profit.',
    examples: [
      {
        label: 'Model a call',
        question: 'What happens if ETH expires above my call’s strike?',
        answer: 'For a sample call on 1 ETH with a $3,000 strike and a $120 premium, a $3,200 settlement price gives a $200 payout. Subtracting the premium leaves $80 before fees.',
      },
      {
        label: 'Model a put',
        question: 'How does a put option respond to a lower ETH price?',
        answer: 'A sample put on 1 ETH with a $3,000 strike pays $200 if ETH settles at $2,800. With a $90 premium, the buyer’s gain is $110 before fees.',
      },
    ],
  },
  OpenSea: {
    instruction: 'Explain OpenSea collections, listings and completed sales. Distinguish asking prices from proceeds after marketplace fees.',
    examples: [
      {
        label: 'Compare NFT prices',
        question: 'How does a collection floor differ from the last sale?',
        answer: 'If the lowest active listing is 2 ETH and the latest completed sale was 1.8 ETH, the floor is 2 ETH. The two numbers may refer to different pieces in the collection.',
      },
      {
        label: 'Estimate proceeds',
        question: 'How much might a seller receive from a 2 ETH sale?',
        answer: 'With hypothetical combined fees of 3%, 0.06 ETH would go to fees and the seller would receive 1.94 ETH before any network costs.',
      },
    ],
  },
  ENS: {
    instruction: 'Explain ENS address records, ownership and renewals for .eth names. Treat all sample name records and dates as fictional.',
    examples: [
      {
        label: 'Inspect my name',
        question: 'What does atlas.eth point to in this wallet?',
        answer: 'In this demo, atlas.eth represents the account 0x7b18…c97e. An ENS address record lets a compatible app look up the full address from the name.',
      },
      {
        label: 'Explain renewals',
        question: 'What would a one-year renewal do to my expiry date?',
        answer: 'If a sample registration expires March 1, 2028, adding a year moves the expiry to March 1, 2029. The registration fee and network cost are separate.',
      },
    ],
  },
  'Gwei Name Service': {
    instruction: 'Preview .gwei names and address records. Keep registration availability and support in other wallets explicitly hypothetical.',
    examples: [
      {
        label: 'Preview a name',
        question: 'How would tempoflavoredethereum.gwei look in my wallet?',
        answer: 'A sample recipient entry could show tempoflavoredethereum.gwei above 0x7b18…c97e. This preview does not check whether the name is available.',
      },
      {
        label: 'Explain resolution',
        question: 'How would a wallet resolve a .gwei name?',
        answer: 'A wallet with support for the name service could look up its address record and display the resulting account. Another wallet might only recognize the full address.',
      },
    ],
  },
  'Wei Name Service': {
    instruction: 'Explain .wei aliases and their relationship to the underlying account. Use example records without implying a live registration.',
    examples: [
      {
        label: 'Preview an alias',
        question: 'What would a .wei alias look like for my account?',
        answer: 'In this example, tempoflavoredethereum.wei points to 0x7b18…c97e. The name is a readable label for the same account and has no separate balance.',
      },
      {
        label: 'Compare names',
        question: 'Could atlas.eth and atlas.wei point to the same account?',
        answer: 'Yes, in a sample setup both records could hold the same address. Each name would still have its own record, and support depends on which name services an app recognizes.',
      },
    ],
  },
  EAS: {
    instruction: 'Explain Ethereum Attestation Service schemas, issuers and recipients. Use fictional attestations and distinguish a signed claim from proof of its truth.',
    examples: [
      {
        label: 'Draft a schema',
        question: 'What fields would describe attendance at a meetup?',
        answer: 'A simple sample schema has an event name, event date and attendance flag. The organizer signs the claim and the attendee’s address identifies the recipient.',
      },
      {
        label: 'Read an attestation',
        question: 'What does an organizer’s signature tell me?',
        answer: 'The signature ties a specific claim to the organizer’s account. Whether the attendee actually showed up still depends on how the organizer checked attendance.',
      },
    ],
  },
}
