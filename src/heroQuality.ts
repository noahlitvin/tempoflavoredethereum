type Connection = {
  saveData?: boolean
  effectiveType?: string
  downlink?: number
}

type Display = { portrait: boolean; width: number; height: number; density: number }

// Use transfers already made by the page. Skip cached responses, small files,
// and the video itself. A fast local transfer can beat a stale network hint.
export function measuredMbps(resources: PerformanceResourceTiming[]) {
  let best = 0
  for (const r of resources) {
    if (!['link', 'script', 'css'].includes(r.initiatorType)) continue
    if (!r.transferSize || !r.responseStart || r.encodedBodySize < 64 * 1024) continue
    const ms = Math.max(1, r.responseEnd - r.responseStart)
    best = Math.max(best, (r.encodedBodySize * 8) / (ms * 1000))
  }
  return best || undefined
}

// Prefer full detail on dense screens when the connection is unknown.
// Use the rendered size after object-fit: cover to budget the wide video.
export function heroFile(screen: Display, connection?: Connection, measured?: number) {
  const { portrait, width, height, density } = screen
  const constrained = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType ?? '')
  // Transfers during startup share bandwidth with the poster and fonts.
  // Treat a single resource’s throughput as a lower bound.
  const hint = connection?.downlink || (connection?.effectiveType === '3g' ? 1.5 : 0)
  const speed = Math.max(hint, measured ?? 0) || Infinity
  if (constrained || speed < 3) return portrait ? 'atelier-lite' : 'atelier-wide-lite'
  if (portrait) return height * density > 1080 && speed >= 5.5 ? 'atelier-portrait' : 'atelier-mobile'
  const pixels = Math.max(width, height * 1920 / 1392) * density
  return pixels > 1280 && speed >= 10 ? 'atelier' : 'atelier-wide'
}

// On reload all startup files can come from cache. Reuse a recent same-tab
// measurement briefly so that a cached visit doesn't select a blurrier video.
function startupMbps(connection?: Connection) {
  const observed = measuredMbps(performance.getEntriesByType('resource') as PerformanceResourceTiming[])
  const key = 'hero-throughput'
  const type = connection?.effectiveType
  try {
    if (observed) {
      sessionStorage.setItem(key, JSON.stringify({ type, observed, time: Date.now() }))
    } else {
      const last = JSON.parse(sessionStorage.getItem(key) || 'null')
      if (last && last.type === type && Date.now() - last.time < 300_000 && Number.isFinite(last.observed))
        return last.observed as number
    }
  } catch {
    // Storage is optional in private windows.
  }
  return observed
}

export function selectHero(portrait: boolean) {
  const { connection } = navigator as Navigator & { connection?: Connection }
  return heroFile(
    { portrait, width: innerWidth, height: innerHeight, density: devicePixelRatio },
    connection,
    startupMbps(connection),
  )
}
