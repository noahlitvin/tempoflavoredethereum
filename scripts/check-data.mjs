import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = process.argv[2] ?? fileURLToPath(new URL('../public/data', import.meta.url))
const expected = ['tokens', 'token-stats', 'lend', 'markets-all', 'markets-0', 'markets-1', 'markets-2', 'markets-chains']

try {
  const { updatedAt, files } = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  if (new Date(updatedAt).toISOString() !== updatedAt) throw Error('Invalid timestamp')
  for (const name of expected) {
    const filename = name + '.json'
    const entry = files[filename]
    const bytes = readFileSync(join(dir, filename))
    if (bytes.length !== entry?.bytes || createHash('sha256').update(bytes).digest('hex') !== entry.sha256)
      throw Error('Checksum mismatch for ' + filename)
    const data = JSON.parse(bytes)
    const timestamp = entry.updatedAt ?? updatedAt
    if (new Date(timestamp).toISOString() !== timestamp || !Object.keys(data).length ||
        (name !== 'token-stats' && data.updatedAt !== timestamp))
      throw Error('Empty or inconsistent snapshot in ' + filename)
  }
  console.log('Verified ' + expected.length + ' data files')
} catch (error) {
  console.error(error.message + '. Restore public/data or run npm run update-data.')
  process.exitCode = 1
}
