import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

// Only the two published read-only archive endpoints are reachable here.
// Construct the upstream address locally. Never forward cookies, arbitrary
// URLs or an Authorization header from the client.
export function archiveURL(path: string) {
  const params = /^\/api\/archive\/([\w-]{1,50})\/(archives|\d{4}\/(?:0[1-9]|1[0-2]))$/.exec(path)
  if (!params) return null
  return 'https://api.chess.com/pub/player/' + params[1].toLowerCase() + '/games/' + params[2]
}

export async function archive(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const path = req.url ?? ''
  if (!path.startsWith('/api/archive/')) return next()
  const endpoint = archiveURL(path)
  const send = (status: number, content: string) => {
    res.setHeader('Content-Type', 'application/json')
    res.statusCode = status
    res.end(content)
  }
  if (req.method !== 'GET' || !endpoint) return send(400, '{}')
  try {
    const response = await fetch(endpoint, {
      headers: { 'User-Agent': 'Knightfall/0.1 (public game replay viewer)', Accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
      redirect: 'error',
    })
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      await response.body?.cancel()
      return send([404, 410, 429].includes(response.status) ? response.status : 502, '{}')
    }
    const body = await response.text()
    const cache = response.headers.get('cache-control')
    res.setHeader('Cache-Control', cache || 'public, max-age=120')
    send(200, body)
  } catch {
    send(502, '{}')
  }
}

export const chessArchive: Plugin = {
  name: 'chess-archive',
  configureServer(server) {
    server.middlewares.use(archive)
  },
  configurePreviewServer(server) {
    server.middlewares.use(archive)
  },
}
