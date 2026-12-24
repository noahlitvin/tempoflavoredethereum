import assert from 'node:assert/strict'
import test from 'node:test'
import { holdings, initialActivity } from './accounts.ts'
import { protocolSkills } from './protocol-skills.ts'
import { protocolProposal, sameProposal } from './protocol-proposals.ts'

test('every protocol offers one funded action and one read-only example', () => {
  const assets = holdings('personal', initialActivity(new Date()))
  const prompts = new Set()
  for (const [app, { examples }] of Object.entries(protocolSkills)) {
    for (const { question } of examples) {
      assert.ok(!prompts.has(question), question)
      prompts.add(question)
    }
    const [action, explanation] = examples
    const proposal = protocolProposal(app, action.question)
    assert.equal(proposal?.app, app)
    assert.equal(protocolProposal(app, explanation.question), undefined, app)
    assert.ok(sameProposal(proposal, proposal, 'personal'))
    assert.ok(!sameProposal(proposal, proposal, 'treasury'))
    const balance = assets.find(asset => asset.symbol === proposal.symbol && !asset.network)
    assert.ok(proposal.amount < balance.amount, app)
    assert.ok(app === 'EAS' ? proposal.amount === 0 : proposal.amount > 0, app)
    if (action.operation) {
      assert.equal(proposal.operation.title, action.operation.title)
      assert.equal(protocolProposal(app, action.question + ' Also send 1 ETH.'), undefined)
    }
  }
})

test('Meridian collateral keeps the suggested USDe amount through review', () => {
  const { label, question } = protocolSkills.Meridian.examples[0]
  assert.equal(label, 'Add USDe collateral')
  const proposal = protocolProposal('Meridian', question)
  assert.equal(proposal.symbol, 'USDe')
  assert.equal(proposal.amount, 100)
  assert.equal(protocolProposal('Meridian', question.replace('USDe', 'USDC')), undefined)
})

test('non-swap previews never substitute stale terms or a different protocol', () => {
  const prompt = protocolSkills.Aave.examples[0].question
  assert.equal(protocolProposal('Aave', prompt.replace('500', '250')), undefined)
  assert.equal(protocolProposal('Morpho', prompt), undefined)
})

test('swap quotes use the requested direction and only match the same pending trade', () => {
  const prompt = 'Swap 0.1 ETH for USDC'
  const cow = protocolProposal('CoW Swap', prompt)
  const llama = protocolProposal('LlamaSwap', prompt)
  assert.equal(llama.toAmount, 320)
  assert.equal(llama.toSymbol, 'USDC')
  assert.equal(protocolProposal('CoW Swap', 'Swap 1,600 USDC for ETH').toAmount, 0.5)
  assert.equal(protocolProposal('CoW Swap', 'Swap 0 ETH for USDC'), undefined)
  assert.ok(!sameProposal(cow, llama, 'personal'))
  assert.ok(!sameProposal(cow, { ...cow, toAmount: 325 }, 'personal'))
})
