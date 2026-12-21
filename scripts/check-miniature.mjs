import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const origin = process.env.EXPLORER_URL || 'http://127.0.0.1:5193'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.setDefaultTimeout(15000)
const button = (name) => page.getByRole('button', { name, exact: true })
try {
  for (const [scene, width, height, length] of [
    ['miniature', 1600, 960, 8],
    ['atelier', 1920, 1392, 16],
  ]) {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto(scene === 'atelier' ? origin : origin + '/?motion=1')
    assert.equal(await page.locator('dialog[open], .motion-controls').count(), 0)
    assert.equal(await button('Illustration').count(), 0)
    const video = page.locator('.' + scene + ' video')
    await page.waitForFunction((s) => document.querySelector('.' + s + ' video')?.readyState >= 2, scene)
    const details = await video.evaluate((v) => ({
      width: v.videoWidth,
      height: v.videoHeight,
      length: v.duration,
      loop: v.loop,
      muted: v.muted,
      mask: getComputedStyle(v.parentElement).maskImage,
    }))
    assert.deepEqual(details, { width, height, length, loop: true, muted: true, mask: 'none' })
    await video.evaluate((v) => {
      v.currentTime = v.duration - 0.35
    })
    await page.waitForFunction(() => {
      const v = document.querySelector('.home video')
      return !v.seeking && v.currentTime < 1.5
    })
    assert.equal(await page.locator('.motion-toggle, .project-buttons').count(), 0)
    await video.evaluate((v) => v.pause())
    for (const [w, h, suffix] of [
      [1440, 1000, ''],
      ...(scene === 'atelier'
        ? [
            [1920, 1080, '-wide'],
            [1366, 768, '-laptop'],
          ]
        : []),
      [390, 844, '-mobile'],
    ]) {
      await page.setViewportSize({ width: w, height: h })
      await page.evaluate(() => document.fonts.ready)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      if (scene === 'miniature')
        assert.ok(
          await page.evaluate(
            () =>
              document.querySelector('.search-box').getBoundingClientRect().bottom >
              document.querySelector('.miniature').getBoundingClientRect().top,
          ),
        )
      if (scene === 'atelier') {
        if (suffix === '-mobile') {
          await page.waitForFunction(() => document.querySelector('.atelier video')?.videoWidth === 810)
          await video.evaluate((v) => v.pause())
        }
        const bg = await video.boundingBox()
        const box = await page.locator('.search-box').boundingBox()
        assert.deepEqual(bg, { x: 0, y: 0, width: w, height: h })
        const heading = await page.locator('.home h1').boundingBox()
        assert.ok(Math.abs(heading.y - h * 0.165) < 1)
        assert.ok(box.y + box.height < h * 0.4)
      }
      const name = scene === 'miniature' ? 'home-motion' : 'home-illustration'
      await page.screenshot({ path: 'docs/screenshots/' + name + suffix + '.png' })
      console.log(scene, w, h)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await video.waitFor({ state: 'detached' })
    assert.ok(
      (await page.locator('.' + scene).evaluate((el) => getComputedStyle(el).backgroundImage)).includes(
        scene === 'atelier' ? 'atelier-portrait.webp' : 'miniature.webp',
      ),
    )
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForFunction(() => document.querySelector('.home video')?.paused === false)
  }
  await page.goto(origin + '/?motion=still')
  await page.locator('.atrium').waitFor()
  assert.equal(await page.locator('.home video, .motion-toggle').count(), 0)
  await page.evaluate(async () => {
    const img = new Image()
    img.src = '/brand/hero.webp'
    await img.decode()
  })
  await page.screenshot({ path: 'docs/screenshots/home-original-mobile.png' })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'docs/screenshots/home-original.png' })
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto(origin + '/?motion=1')
  await page.locator('.miniature video').waitFor()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
