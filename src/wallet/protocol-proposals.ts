import { protocolSkills } from './protocol-skills.ts'
import type { AccountId, Transfer } from './wallet-data.ts'

export type SwapRequest = { sell: 'ETH' | 'USDC'; amount: number }
export type ProtocolProposal = Exclude<Transfer, { kind: 'Receive' }> & { app: string }

export const swapRate = 3200
export function quoteSwap(symbol: SwapRequest['sell'], amount: number) {
  return symbol === 'ETH' ? amount * swapRate : amount / swapRate
}

export function parseSwap(question: string): SwapRequest | undefined {
  const text = question.toUpperCase().replace(/(\d),(?=\d{3}\b)/g, '$1')
  const match = text.match(/(?:^|\s|\$)(\d{1,10}(?:\.\d{1,8})?|\.\d{1,8})\s*(USDC|ETH)\b/)
  if (!match) return
  const sell = match[2] === 'ETH' ? 'ETH' : 'USDC'
  if (!(sell === 'ETH' ? /\bUSDC\b/ : /\bETH\b/).test(text)) return
  const amount = Number(match[1])
  if (quoteSwap(sell, amount) >= 1e-8) return { sell, amount }
}

// Only swaps have a free-form parser. Never reuse a preset after its terms change.
export function protocolProposal(app: string, question: string, swap = parseSwap(question)): ProtocolProposal | undefined {
  if (app === 'CoW Swap' || app === 'LlamaSwap') {
    if (!swap) return
    const { sell: symbol, amount } = swap
    const toSymbol = symbol === 'ETH' ? 'USDC' : 'ETH'
    const toAmount = Number(quoteSwap(symbol, amount).toFixed(8))
    return { kind: 'Swap', app, symbol, amount, toSymbol, toAmount }
  }
  const action = protocolSkills[app]?.examples.find(item => item.question === question)?.operation
  if (!action) return
  const { title, detail, recipient, symbol, amount } = action
  return { kind: 'Send', app, symbol, amount, recipient, operation: { title, detail } }
}

export function sameProposal(tx: ProtocolProposal, proposal: ProtocolProposal, account: AccountId) {
  if ((tx.account ?? 'personal') !== account || tx.app !== proposal.app || tx.network !== proposal.network ||
      tx.symbol !== proposal.symbol || tx.amount !== proposal.amount) return false
  if (tx.kind === 'Swap') return proposal.kind === 'Swap' && tx.toSymbol === proposal.toSymbol && tx.toAmount === proposal.toAmount
  return proposal.kind === 'Send' && tx.recipient === proposal.recipient &&
    tx.operation?.title === proposal.operation?.title && tx.operation?.detail === proposal.operation?.detail
}
