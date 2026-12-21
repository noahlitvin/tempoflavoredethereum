import type { SnapshotSource } from './feed.ts'
import { ethereumL2s } from './ethereum-l2s.ts'

type Stage = '0' | '1' | '2'

// L2BEAT moved to ETHBEAT on 2026-12-15. See https://ethbeat.org/api-migration.
const endpoint = 'https://api.ethbeat.org/v1/projects'

// ETHBEAT project IDs for chains with different display names in DefiLlama.
const names = new Map([
  ['arbitrum', 'Arbitrum'],
  ['base', 'Base'],
  ['bobanetwork', 'Boba'],
  ['lumia', 'Lumia'],
  ['mantapacific', 'Manta'],
  ['metal', 'MetalL2'],
  ['metis', 'Metis'],
  ['mode', 'Mode'],
  ['pepeunchained2', 'Pepu'],
  ['reya', 'ReyaChain'],
  ['swan', 'Swan'],
  ['taiko', 'Taiko'],
  ['zkfair', 'Zkfair'],
])

function parseStages(projects: unknown) {
  if (!Array.isArray(projects) || !projects.some((p) => p.layer === 'layer2'))
    throw new Error('Unexpected ETHBEAT projects response')

  const result = new Map<string, Stage>()
  for (const project of projects) {
    if (project.layer !== 'layer2' || project.isArchived !== false || project.isUnderReview !== false)
      continue
    const name = names.get(project.id) ?? project.name
    if (!ethereumL2s.has(name)) continue
    if (project.stage === 'Stage 0') result.set(name, '0')
    if (project.stage === 'Stage 1') result.set(name, '1')
    if (project.stage === 'Stage 2') result.set(name, '2')
  }
  return result
}

export function getStages(source: SnapshotSource) {
  return source(endpoint, parseStages)
}
