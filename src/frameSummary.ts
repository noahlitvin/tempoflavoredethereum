import type { frameResults, Log } from './frames'

export type FrameSummaryInput = {
  results: ReturnType<typeof frameResults>
  sender: string
  payer?: string
  fee: bigint | null
  pending: boolean
  // Native ETH transfer logs from the receipt, already filtered by the transaction page.
  transfers: Log[]
}

function address(value: string) {
  return /^0x[0-9a-f]{40}$/i.test(value) ? value.slice(0, 6) + '…' + value.slice(-4) : 'an unknown account'
}

// Preserve the exact amount, including transfers smaller than one gwei.
function amount(wei: bigint) {
  const gwei = wei > 0n && wei < 1_000_000_000_000n
  const decimals = gwei ? 9 : 18
  const digits = wei.toString().padStart(decimals + 1, '0')
  const fraction = digits.slice(-decimals).replace(/0+$/, '')
  return digits.slice(0, -decimals) + (fraction ? '.' + fraction : '') + (gwei ? ' gwei' : ' ETH')
}

function feeSummary({ payer, sender, fee }: FrameSummaryInput) {
  if (!payer) return fee == null ? '' : 'The transaction fee was ' + amount(fee) + '.'
  const who = payer.toLowerCase() === sender.toLowerCase() ? 'The sender paid' : address(payer) + ' sponsored'
  return who + ' the ' + (fee == null ? '' : amount(fee) + ' ') + 'fee.'
}

export function describeTransaction(input: FrameSummaryInput, detailed: boolean): string {
  const { results, sender, pending, transfers } = input
  const calls = results.filter(r => r.mode === 'Sender')
  const request = calls.length === 1
    ? 'a call to ' + address(calls[0].frame.target ?? sender)
    : calls.length ? calls.length + ' calls' : 'this transaction'
  if (pending) return address(sender) + ' requested ' + request + '. The receipt is still pending.'

  const text: string[] = []
  const incomplete = !results.length || results.some(r => r.status === 'Unknown')
  const failed = results.findIndex(r => r.status === 'Failed')
  if (failed >= 0) {
    const { batch } = results[failed]
    text.push('Frame ' + failed + ' failed' + (batch ? ', so batch ' + batch + ' was rolled back.' : '.'))
    const skipped = results.filter(r => r.status === 'Skipped').length
    if (skipped) text.push(skipped === 1 ? 'One frame was skipped.' : skipped + ' frames were skipped.')
  } else if (results.some(r => r.status === 'Skipped')) {
    text.push('Some frames were skipped.')
  }
  if (incomplete) text.push('Some frame results are unavailable.')

  // Only logs establish an ETH transfer. A successful frame can still be
  // undone by a later failure in its atomic batch.
  if (transfers.length === 1) {
    const { topics, data } = transfers[0]
    const from = address('0x' + topics[1].slice(-40))
    const to = address('0x' + topics[2].slice(-40))
    text.push(from + ' sent ' + amount(BigInt(data)) + ' to ' + to + '.')
  } else if (transfers.length > 1) {
    text.push('The receipt recorded ' + transfers.length + ' ETH transfers.')
  }

  const unresolved = new Set(results.filter(r => r.batch && r.status !== 'Success').map(r => r.batch))
  const completed = calls.filter(r => r.status === 'Success' && !unresolved.has(r.batch))
  if (completed.length && (!transfers.length || detailed)) {
    text.push(completed.length === 1
      ? address(sender) + ' successfully called ' + address(completed[0].frame.target ?? sender) + '.'
      : completed.length + ' calls from ' + address(sender) + ' succeeded.')
  } else if (!text.length) {
    text.push(results.length === 1 ? 'The frame succeeded.' : 'All ' + results.length + ' frames succeeded.')
  }
  if (detailed) {
    const count = (mode: 'Proof' | 'Verify') => results.filter(r => r.mode === mode && r.status === 'Success').length
    const proofs = count('Proof')
    const checks = count('Verify')
    const passed = [
      proofs && proofs + (proofs === 1 ? ' proof' : ' proofs'),
      checks && checks + (checks === 1 ? ' verification check' : ' verification checks'),
    ].filter(Boolean)
    if (passed.length) text.push(passed.join(' and ') + ' passed.')
  }
  return [...text, feeSummary(input)].filter(Boolean).join(' ')
}
