import { tokens, type Entry } from './wallet-data.ts'

// Illustrative quote shared by the receipt, funding steps and demo ledger.
export const chatPlan = {
  purchase: 25, ethPrice: tokens[0].price,
  topUp: 10, gasReserve: 0.25, mainnetFee: 0.12, baseFee: 0.01,
  limit: 10, days: 30, messageCost: 0.01,
}

type KeyEvent = { action: 'Connected' | 'Revoked'; time: number }
export type ChatSession = {
  purchased: boolean
  history: KeyEvent[]
  created: number
  revoked: number
  usdc: number
  gasUsd: number
  funded: boolean
  usageDay: number
  messages: number
}

export const initialChat: ChatSession = {
  purchased: false, history: [], created: 0, revoked: 0, usdc: 0, gasUsd: 0,
  funded: false, usageDay: 0, messages: 0,
}

const { ethPrice, topUp, mainnetFee, gasReserve, messageCost, days, limit } = chatPlan
const bridgeAmount = (topUp + gasReserve) / ethPrice
const feeAmount = mainnetFee / ethPrice

export function chatStatus(session: ChatSession, credits: number, personalEth: number, needsTwo: boolean, now: number) {
  const day = new Date(now).setHours(0, 0, 0, 0)
  const expires = session.created + days * 86_400_000
  const active = !!session.created && !session.revoked && expires > now
  const stage = !active ? 'authorize' : session.funded ? 'ready' : session.usdc >= topUp ? 'topup' : 'bridge'
  const needsEth = personalEth < bridgeAmount + feeAmount
  const canBuy = !session.purchased || needsEth
  const bridgeError = needsEth ? 'Not enough ETH in your logged-in account.' : needsTwo
    ? 'Your account policy requires two signers. This demo only supports single-signer bridges.' : ''
  const messages = session.usageDay === day ? session.messages : 0
  const spent = Number((messages * messageCost).toFixed(2))
  const blocked = spent + messageCost > limit ? 'Daily chat limit reached. Try again tomorrow.'
    : credits < messageCost ? 'Top up your Venice credits to continue.' : ''

  return { ...session, messages, usageDay: day, stage, active, expires, limit, credits, spent,
    canBuy, needsEth, bridgeError, blocked } as const
}

export function bridgeEntry(time: number, privateApproval: boolean): Entry {
  return {
    kind: 'Send', symbol: 'ETH', amount: bridgeAmount, time, privateApproval,
    account: 'personal', app: 'CoW Swap', recipient: 'Terminal Chat · Base',
    fee: { payer: 'personal', symbol: 'ETH', amount: feeAmount, cost: mainnetFee },
  }
}
