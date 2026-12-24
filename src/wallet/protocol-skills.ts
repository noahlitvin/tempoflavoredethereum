export type ProtocolOperation = {
  title: string
  detail: string
  recipient: string
  amount: number
  symbol: 'ETH' | 'USDC' | 'USDe'
}

type ProtocolSkill = {
  instruction: string
  examples: {
    label: string
    question: string
    answer: string
    operation?: ProtocolOperation
  }[]
}

export const protocolSkills: Record<string, ProtocolSkill> = {
  'CoW Swap': {
    instruction: 'Explain CoW Swap batch auctions. Compare what reaches the wallet after fees and distinguish a quote from a completed trade.',
    examples: [
      {
        label: 'Preview a swap',
        question: 'How much ETH could I get for 500 USDC on CoW Swap?',
        answer: 'In this example, 500 USDC buys 0.15625 ETH at 3,200 USDC per ETH before fees.',
      },
      {
        label: 'Explain auctions',
        question: 'How does a CoW Swap batch auction work?',
        answer: 'Solvers compete to fill your order alongside others in the batch. They can match you with traders going the other way or use liquidity pools. The winning settlement determines what you receive after fees.',
      },
    ],
  },
  LlamaSwap: {
    instruction: 'Compare LlamaSwap routes for the same input amount. Show network fees separately and rank routes by the amount received after costs.',
    examples: [
      {
        label: 'Swap ETH for USDC',
        question: 'Swap 0.1 ETH for USDC on LlamaSwap.',
        answer: 'At a sample price of 3,200 USDC per ETH, the proposed swap would return 320 USDC before fees.',
      },
      {
        label: 'Understand routing',
        question: 'Why might LlamaSwap split a swap across routes?',
        answer: 'A single pool might have little ETH available near the quoted price. Splitting an order across two pools can reduce price impact, though the extra steps can increase network fees.',
      },
    ],
  },
  Aave: {
    instruction: 'Preview Aave deposits separately from borrowing. State the assumed rate and time horizon for interest estimates and explain liquidation risk for loans.',
    examples: [
      {
        label: 'Supply USDC',
        question: 'Supply 500 USDC on Aave V3.',
        answer: 'The proposed 500 USDC deposit would earn about 15 USDC before fees over a year if the sample 3% APY held steady. The rate can change.',
        operation: {
          title: 'Supply USDC',
          detail: 'Supply 500 USDC to the Aave V3 lending pool.',
          recipient: 'Aave V3', amount: 500, symbol: 'USDC',
        },
      },
      {
        label: 'Explain collateral',
        question: 'What happens if the ETH backing my USDC loan on Aave falls in value?',
        answer: 'The same USDC debt is backed by less value. That lowers the account’s health factor. If it falls below the liquidation threshold, some collateral can be sold to cover debt.',
      },
    ],
  },
  Morpho: {
    instruction: 'Explain how Morpho vaults distribute deposits across lending markets. Compare collateral, fee assumptions and withdrawal liquidity.',
    examples: [
      {
        label: 'Deposit in a vault',
        question: 'Deposit 250 USDC into a Morpho vault.',
        answer: 'This proposal would put 250 USDC in a sample vault. The curator would allocate the funds across Morpho lending markets.',
        operation: {
          title: 'Deposit in Morpho vault',
          detail: 'Deposit 250 USDC into the sample Morpho vault.',
          recipient: 'Morpho USDC Vault', amount: 250, symbol: 'USDC',
        },
      },
      {
        label: 'Calculate fees',
        question: 'How does a Morpho vault’s performance fee affect my earnings?',
        answer: 'If a sample vault earns 40 USDC on your deposit and charges 10% of earnings, the fee is 4 USDC. That leaves 36 USDC in earnings before other costs.',
      },
    ],
  },
  'Privacy Pools': {
    instruction: 'Describe Privacy Pools deposit screening and public transaction data. Distinguish what a proof establishes from what remains visible.',
    examples: [
      {
        label: 'Preview an ETH deposit',
        question: 'Can you propose a demo deposit of 0.2 ETH into Privacy Pools?',
        answer: 'The proposed 0.2 ETH deposit would be public. Screening would determine whether it joins the set of eligible deposits.',
        operation: {
          title: 'Deposit in Privacy Pools',
          detail: 'Simulate a public deposit of 0.2 ETH subject to screening.',
          recipient: 'Privacy Pools', amount: 0.2, symbol: 'ETH',
        },
      },
      {
        label: 'Review public data',
        question: 'What can someone see when a Privacy Pools withdrawal is recorded?',
        answer: 'The withdrawal transaction is public. An observer can see the recipient, amount and block time. A proof does not make the recipient’s future account activity private.',
      },
    ],
  },
  'Tornado Cash': {
    instruction: 'Explain pooled deposits and the limits of transaction privacy at a conceptual level. Describe what observers can read on Ethereum.',
    examples: [
      {
        label: 'Preview a pool deposit',
        question: 'Can you propose a demo deposit of 0.1 ETH into Tornado Cash?',
        answer: 'This proposal models a 0.1 ETH deposit into a shared pool. The deposit amount and sending address would remain public.',
        operation: {
          title: 'Deposit in Tornado Cash',
          detail: 'Simulate a 0.1 ETH deposit into a shared pool.',
          recipient: 'Tornado Cash', amount: 0.1, symbol: 'ETH',
        },
      },
      {
        label: 'Review visibility',
        question: 'Which Tornado Cash transaction details remain public?',
        answer: 'Deposits and withdrawals leave public records. Observers can see the contract, transaction times and addresses involved in each interaction. Those records remain part of Ethereum’s history.',
      },
    ],
  },
  Meridian: {
    instruction: 'Distinguish Meridian perpetual futures from event contracts. Keep sample collateral deposits separate from open positions and the Predict smart account.',
    examples: [
      {
        label: 'Add USDe collateral',
        question: 'Add 100 USDe as collateral on Meridian.',
        answer: 'The proposed deposit would set aside 100 USDe as demo collateral on Meridian. Opening a position would be a separate step.',
        operation: {
          title: 'Add Meridian collateral',
          detail: 'Set aside 100 USDe as collateral without opening a position.',
          recipient: 'Meridian', amount: 100, symbol: 'USDe',
        },
      },
      {
        label: 'Explore high vol contracts',
        question: 'Which Meridian contracts had the most trading volume in the last 24 hours?',
        answer: 'In this demo, BTC perpetuals lead with $18.4M traded over 24 hours, followed by ETH perpetuals at $12.7M. The busiest event contract is “BTC over $100k in 2027?” at $840K. These figures are simulated.',
      },
    ],
  },
  Derive: {
    instruction: 'Separate Derive collateral deposits from options orders. Explain how strike, premium and expiry affect the buyer’s profit.',
    examples: [
      {
        label: 'Fund a margin account',
        question: 'Deposit 200 USDC as collateral on Derive.',
        answer: 'This proposal would add 200 USDC to a sample Derive margin account. It would leave your options positions unchanged.',
        operation: {
          title: 'Fund Derive account',
          detail: 'Add 200 USDC as margin without placing an order.',
          recipient: 'Derive', amount: 200, symbol: 'USDC',
        },
      },
      {
        label: 'Model a put',
        question: 'How would a lower ETH price affect a put option on Derive?',
        answer: 'A sample put on 1 ETH with a $3,000 strike pays $200 if ETH settles at $2,800. With a $90 premium, the buyer’s gain is $110 before fees.',
      },
    ],
  },
  OpenSea: {
    instruction: 'Explain OpenSea collections, listings and completed sales. Distinguish asking prices from proceeds after marketplace fees.',
    examples: [
      {
        label: 'Preview an NFT purchase',
        question: 'Buy Night Garden #12 for 0.05 ETH on OpenSea.',
        answer: 'The proposed purchase uses a fictional listing for Night Garden #12 at 0.05 ETH. Network fees would be extra.',
        operation: {
          title: 'Buy Night Garden #12',
          detail: 'Buy the sample NFT on OpenSea for 0.05 ETH.',
          recipient: 'OpenSea', amount: 0.05, symbol: 'ETH',
        },
      },
      {
        label: 'Estimate proceeds',
        question: 'How much might a seller receive from a 2 ETH sale on OpenSea?',
        answer: 'With hypothetical combined fees of 3%, 0.06 ETH would go to fees and the seller would receive 1.94 ETH before any network costs.',
      },
    ],
  },
  ENS: {
    instruction: 'Explain ENS address records, ownership and renewals for .eth names. Treat all sample name records and dates as fictional.',
    examples: [
      {
        label: 'Renew atlas.eth',
        question: 'Renew atlas.eth on ENS for one year.',
        answer: 'The proposed renewal would extend atlas.eth by one year at a sample cost of 0.0016 ETH plus network fees.',
        operation: {
          title: 'Renew atlas.eth',
          detail: 'Extend the ENS registration by one year for 0.0016 ETH.',
          recipient: 'ENS', amount: 0.0016, symbol: 'ETH',
        },
      },
      {
        label: 'Explain renewals',
        question: 'What would a one-year ENS renewal do to my expiry date?',
        answer: 'If a sample registration expires March 1, 2028, adding a year moves the expiry to March 1, 2029. The registration fee and network cost are separate.',
      },
    ],
  },
  'Gwei Name Service': {
    instruction: 'Preview .gwei names and address records. Keep registration availability and support in other wallets explicitly hypothetical.',
    examples: [
      {
        label: 'Register a .gwei name',
        question: 'Register atlas.gwei for one year with Gwei Name Service.',
        answer: 'This proposal assumes atlas.gwei is available for 0.002 ETH for one year. Both availability and price are hypothetical.',
        operation: {
          title: 'Register atlas.gwei',
          detail: 'Simulate a one-year registration for 0.002 ETH.',
          recipient: 'Gwei Name Service', amount: 0.002, symbol: 'ETH',
        },
      },
      {
        label: 'Explain resolution',
        question: 'How would a wallet look up an address with Gwei Name Service?',
        answer: 'A wallet with support for the name service could look up its address record and display the resulting account. Another wallet might only recognize the full address.',
      },
    ],
  },
  EAS: {
    instruction: 'Explain Ethereum Attestation Service schemas, issuers and recipients. Use fictional attestations and distinguish a signed claim from proof of its truth.',
    examples: [
      {
        label: 'Attest attendance',
        question: 'Attest with EAS that atlas.eth attended Demo Day.',
        answer: 'The proposed attestation would record your claim that atlas.eth attended a fictional Demo Day. Only the network fee would apply.',
        operation: {
          title: 'Attest attendance',
          detail: 'Record Demo Day attendance for atlas.eth on EAS.',
          recipient: 'EAS', amount: 0, symbol: 'ETH',
        },
      },
      {
        label: 'Read an attestation',
        question: 'What does an organizer’s signature on an EAS attestation tell me?',
        answer: 'The signature ties a specific claim to the organizer’s account. Whether the attendee actually showed up still depends on how the organizer checked attendance.',
      },
    ],
  },
}
