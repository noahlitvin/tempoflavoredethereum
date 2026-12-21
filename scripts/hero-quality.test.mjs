import assert from 'node:assert/strict'
import test from 'node:test'
import { heroFile, measuredMbps } from '../src/heroQuality.ts'

const phone = { portrait: true, width: 390, height: 844, density: 3 }
const wide = { portrait: false, width: 1440, height: 1000, density: 1 }

test('full detail on dense screens with fast or unknown connections', () => {
  assert.equal(heroFile(phone), 'atelier-portrait')
  assert.equal(heroFile(phone, { downlink: 10 }, 2), 'atelier-portrait')
  assert.equal(heroFile(phone, { downlink: 1.5 }, 20), 'atelier-portrait')
  assert.equal(heroFile({ ...phone, density: 1 }), 'atelier-mobile')
  assert.equal(heroFile(wide), 'atelier')
  assert.equal(heroFile({ ...wide, width: 1024, height: 720 }), 'atelier-wide')
})

test('moderate connections use smaller loops and explicit data saving takes precedence', () => {
  assert.equal(heroFile(phone, { downlink: 4 }), 'atelier-mobile')
  assert.equal(heroFile(wide, { downlink: 4 }), 'atelier-wide')
  assert.equal(heroFile(phone, { saveData: true }, 40), 'atelier-lite')
  assert.equal(heroFile(wide, { effectiveType: '2g' }, 40), 'atelier-wide-lite')
  assert.equal(heroFile(phone, { downlink: 2 }), 'atelier-lite')
})

test('bandwidth estimate excludes cached assets, video and tiny files', () => {
  const resource = { initiatorType: 'script', transferSize: 100300, encodedBodySize: 100000, responseStart: 20, responseEnd: 120 }
  const ignored = [
    { ...resource, transferSize: 0 },
    { ...resource, encodedBodySize: 1000 },
    { ...resource, initiatorType: 'video' },
  ]
  assert.equal(measuredMbps(ignored), undefined)
  assert.equal(measuredMbps([...ignored, resource]), 8)
})
