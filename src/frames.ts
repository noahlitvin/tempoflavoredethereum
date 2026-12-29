// EIP-8141, as exposed by the Hegota execution RPC. A missing target resolves
// to the transaction sender. An explicit zero address is a real target.
export type Frame = {
  mode: string | number
  flags: string | number
  target?: string | null
  executionGas: string
  stateGas: string
  value: string
  data: string
}

export type Log = { address: string; logIndex: string; topics: string[]; data: string }
export type FrameReceipt = {
  status: string | number
  gasUsed?: string
  executionGasUsed?: string
  stateGasUsed?: string
  logs: Log[]
}

const modes = ['Default', 'Verify', 'Sender', 'Proof'] as const
const statuses = ['Failed', 'Success', 'Skipped'] as const
const scopes = ['None', 'Payment', 'Execution', 'Payment and execution'] as const

type FrameResult = {
  frame: Frame
  receipt: FrameReceipt | undefined
  mode: (typeof modes)[number] | 'Unknown'
  status: (typeof statuses)[number] | 'Rolled back' | 'Unknown'
  batch: number | undefined
}

export function isFrameTransaction(tx: { type?: string; frames?: Frame[] }) {
  return Number(tx.type) === 6 || !!tx.frames?.length
}

export function proofName(target?: string | null) {
  switch (target?.toLowerCase()) {
    case '0x00000000000000000000000000000000000081a1':
      return 'secp256k1'
    case '0x00000000000000000000000000000000000081a3':
      return 'leanSPHINCS'
    default:
      return 'Custom verifier'
  }
}

export function approvalScope(flags: Frame['flags']) {
  return scopes[Number(flags) & 3]
}

function normalizeReceipt(receipt?: FrameReceipt) {
  if (!receipt) return
  const { gasUsed, executionGasUsed, stateGasUsed } = receipt
  if (gasUsed != null || executionGasUsed == null || stateGasUsed == null) return receipt
  const total = Number(executionGasUsed) + Number(stateGasUsed)
  return { ...receipt, gasUsed: '0x' + total.toString(16) }
}

export function frameResults(frames: Frame[], receipts?: FrameReceipt[] | null): FrameResult[] {
  const results = frames.map((frame, i): FrameResult => {
    const receipt = normalizeReceipt(receipts?.[i])
    return {
      frame,
      receipt,
      mode: modes[Number(frame.mode ?? NaN)] ?? 'Unknown',
      status: statuses[Number(receipt?.status ?? NaN)] ?? 'Unknown',
      batch: undefined,
    }
  })

  // Bit 2 links this frame to the next. The first unflagged frame ends the
  // batch. Earlier successes keep receipt status 1 even after a rollback.
  let batch = 0
  for (let start = 0; start < results.length; start++) {
    let end = start
    while (end + 1 < results.length && (Number(frames[end].flags) & 4)) end++
    if (end === start) continue
    batch++
    let failed = false
    for (let i = end; i >= start; i--) {
      const result = results[i]
      result.batch = batch
      if (result.status === 'Failed') failed = true
      if (failed && result.status === 'Success') result.status = 'Rolled back'
    }
    start = end
  }
  return results
}
