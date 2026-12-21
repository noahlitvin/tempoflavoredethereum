// Unit tests provide only the rows relevant to the calculation under test.
// The snapshot integration tests exercise feed failures and coverage checks.
export function marketSource({ protocols = [], pools = [], caps = [], projects, chains = [], metrics = {} }) {
  return async (url, project) => {
    const { hostname, pathname, search } = new URL(url)
    if (hostname === 'api.coingecko.com') return project(caps)
    if (pathname === '/protocols') return project(protocols)
    if (pathname === '/pools') return project({ data: pools })
    if (pathname === '/v1/projects') return project(projects ?? [{ layer: 'layer2', isArchived: true }])
    if (pathname === '/v2/chains') return project(chains)
    if (pathname.startsWith('/v2/metrics/')) {
      const name = pathname.split('/').at(-1) + search
      return project({ protocols: metrics[name] ?? [] })
    }
    throw new Error('Unexpected market URL ' + url)
  }
}

export function rated(name, stage) {
  return { name, layer: 'layer2', isArchived: false, isUnderReview: false, stage: 'Stage ' + stage }
}
