import { accountName, tokens, type Entry } from './wallet-data.ts'

// Illustrative quote shared by the receipt, funding steps and demo ledger.
export const chatPlan = {
  purchase: 25, ethPrice: tokens[0].price,
  topUp: 10, mainnetFee: 0.12,
  limit: 10, days: 30, messageCost: 0.01,
}

export const cloudflarePlan = { max: 0.02, cost: 0.01, bridge: 1 }

type KeyEvent = { action: 'Connected' | 'Revoked'; time: number }
export type ChatSession = {
  purchased: boolean
  history: KeyEvent[]
  created: number
  revoked: number
  funded: boolean
  usageDay: number
  messages: number
}

export const initialChat: ChatSession = {
  purchased: false, history: [], created: 0, revoked: 0,
  funded: false, usageDay: 0, messages: 0,
}

const { ethPrice, topUp, mainnetFee, messageCost, days, limit } = chatPlan
const feeAmount = mainnetFee / ethPrice

export function bridgeStatus(bridgeUsd: number, personalEth: number, needsTwo: boolean) {
  const needsEth = bridgeUsd > 0 && personalEth < bridgeUsd / ethPrice + feeAmount
  const bridgeError = needsEth ? 'Not enough ETH in your logged-in account.' : needsTwo
    ? 'Your account policy requires two signers. This demo only supports single-signer funding.' : ''
  return { needsEth, bridgeError }
}

type FundingPolicy = (target: 'personal' | 'base', amount: number) => boolean

export function chatStatus(session: ChatSession, credits: number, personalEth: number, needsTwo: FundingPolicy, now: number, baseUSDC: number, reserve = 0) {
  const day = new Date(now).setHours(0, 0, 0, 0)
  const expires = session.created + days * 86_400_000
  const active = !!session.created && !session.revoked && expires > now
  const bridgeUsd = Math.max(0, Number((topUp + reserve - baseUSDC).toFixed(6)))
  const stage = !active ? 'authorize' : session.funded ? 'ready' : bridgeUsd > 0 ? 'bridge' : 'topup'
  const twoSigners = bridgeUsd > 0 ? needsTwo('personal', bridgeUsd) : needsTwo('base', topUp)
  const { needsEth, bridgeError } = bridgeStatus(bridgeUsd, personalEth, twoSigners)
  const canBuy = !session.purchased || needsEth
  const messages = session.usageDay === day ? session.messages : 0
  const spent = Number((messages * messageCost).toFixed(2))
  const blocked = spent + messageCost > limit ? 'Daily chat limit reached. Try again tomorrow.'
    : credits < messageCost ? 'Top up your Venice credits to continue.' : ''

  return { ...session, messages, usageDay: day, stage, active, expires, limit, credits, spent,
    canBuy, needsEth, bridgeError, bridgeUsd, reserve, blocked } as const
}

export function bridgeEntries(time: number, privateApproval: boolean, amount: number): Entry[] {
  return [
    { kind: 'Receive', symbol: 'USDC', network: 'Base', amount, time, from: 'CoW Swap · Ethereum' },
    { kind: 'Send', symbol: 'ETH', amount: amount / ethPrice, time, privateApproval,
      account: 'personal', app: 'CoW Swap', recipient: accountName + ' · Base',
      fee: { payer: 'personal', symbol: 'ETH', amount: feeAmount, cost: mainnetFee } },
  ]
}
