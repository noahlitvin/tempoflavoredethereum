import { AsyncLocalStorage } from 'node:async_hooks'
import { cardFor, cards, socialTags } from './src/social.ts'
import { accountTitle, projectTitle } from './src/project.ts'
import { defineConfig, loadEnv, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import serve from './api/live.ts'

const localOrigin = 'http://127.0.0.1:5193'
const { EXPLORER_DEV_ORIGIN } = loadEnv('development', import.meta.dirname, 'EXPLORER_DEV_ORIGIN')
const devOrigin = new URL(EXPLORER_DEV_ORIGIN || localOrigin)
const requestOrigin = new AsyncLocalStorage<string>()
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
const origin = new URL(process.env.SITE_ORIGIN || (host ? 'https://' + host : 'http://127.0.0.1:4173')).origin

function pageTitle(key: string) {
  return key === 'ethereum-account' ? accountTitle : projectTitle
}

function staticSocialTags(key: string) {
  const url = new URL(key === 'home' ? '/' : '/' + key, origin)
  const dynamic = ['block', 'address', 'tx', 'token'].includes(key)
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  return socialTags(url)
    .filter((tag) => !dynamic || tag.property !== 'og:url')
    .map((tag) => {
      const attrs = Object.entries(tag).map(([k, v]) => k + '="' + escape(v) + '"')
      return '<meta ' + attrs.join(' ') + '>'
    })
    .join('\n    ')
}

const liveApi: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.startsWith('/api/')) void serve(req, res)
  else next()
}

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5193,
    strictPort: true,
    allowedHosts: [devOrigin.hostname],
    cors: false,
  },
  plugins: [
    react(),
    {
      name: 'explorer-routes',
      enforce: 'post',
      configureServer(server) {
        server.middlewares.use(liveApi)
        server.middlewares.use((req, _res, next) => {
          const host = req.headers.host
          const local = host === '127.0.0.1:5193' || host === 'localhost:5193'
          requestOrigin.run(local ? 'http://' + host : devOrigin.origin, next)
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use(liveApi)
        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url || '/', 'http://localhost')
          if (url.pathname.startsWith('/data/'))
            res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate')
          const page = cardFor(url.pathname)
          if (page !== 'home') req.url = '/' + page + '.html' + url.search
          next()
        })
      },
      transformIndexHtml(_html, ctx) {
        if (!ctx.server) return
        const url = new URL(requestOrigin.getStore() ?? localOrigin)
        url.pathname = (ctx.originalUrl || '/').split('?')[0]
        return [
          { tag: 'title', children: pageTitle(cardFor(url.pathname)) },
          ...socialTags(url).map((attrs) => ({ tag: 'meta', attrs })),
        ]
      },
      // Emit one static share card per route, with the same JS entry for all pages.
      generateBundle(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') return
        const html = String(index.source)
        for (const key of Object.keys(cards)) {
          const source = html.replace('</head>', `<title>${pageTitle(key)}</title>\n    ${staticSocialTags(key)}\n  </head>`)
          if (key === 'home') index.source = source
          else this.emitFile({ type: 'asset', fileName: key + '.html', source })
        }
      },
    },
  ],
})
