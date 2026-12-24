// SnapIt Forge host half: always-on star radar, fork/commit queue, and the
// explicit VPL8 deploy action. Also exposes the gallery JSON API.
import { ForgeEngine } from './lib/engine.js'
import { ForgeError, errorDetail } from './lib/github.js'

export const name = 'snapit-forge'
export const inject = ['webServer']

export const ROUTE_PREFIX = '/snapit-forge/api'
const MAX_BODY_BYTES = 16 * 1024

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-snapit-forge': '1',
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: HEADERS })
}

// Engine actions always persist their outcome. An action that ends in
// `attention` is still a failed HTTP action so the gallery can show the reason.
function actionResponse(state, repo, action) {
  const entry = state && Array.isArray(state.entries) ? state.entries.find((item) => item.key === repo) : null
  if (entry && entry.status === 'attention') {
    return jsonResponse({ ok: false, error: entry.lastErrorCode || (action + '-failed'), detail: entry.lastError || 'La acción quedó en atención', state }, 409)
  }
  return jsonResponse({ ok: true, state })
}

export function createHandler(config = {}, deps = {}) {
  const engine = deps.engine || new ForgeEngine({ config, home: config.forgeHome || undefined })
  const started = deps.started === true
  return async function handle(request) {
    try {
      const url = new URL(request.url, 'http://localhost')
      const rest = url.pathname.startsWith(ROUTE_PREFIX) ? url.pathname.slice(ROUTE_PREFIX.length) : url.pathname
      const route = rest.replace(/\/+$/, '') || '/'
      const method = String(request.method || 'GET').toUpperCase()
      if (method === 'GET' || method === 'HEAD') {
        if (route === '/state' || route === '/') return jsonResponse({ ok: true, state: engine.getState() })
        if (route === '/health') return jsonResponse({ ok: true, plugin: 'snapit-forge', version: '1.0.0' })
        return jsonResponse({ ok: false, error: 'not-found' }, 404)
      }
      if (method !== 'POST') return jsonResponse({ ok: false, error: 'method-not-allowed' }, 405)
      if (request.headers.get('x-snapit-forge') !== '1') return jsonResponse({ ok: false, error: 'missing-forge-header' }, 403)
      const contentType = String(request.headers.get('content-type') || '').toLowerCase()
      if (!contentType.startsWith('application/json')) return jsonResponse({ ok: false, error: 'content-type-required' }, 415)
      let body = null
      try { body = await request.json() } catch { body = null }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return jsonResponse({ ok: false, error: 'invalid-body' }, 400)
      if (route === '/scan') return jsonResponse({ ok: true, state: await engine.scan() })
      if (route === '/settings') {
        if (typeof body.autoPrepare !== 'boolean') return jsonResponse({ ok: false, error: 'autoPrepare-must-be-boolean' }, 400)
        return jsonResponse({ ok: true, state: await engine.setAutoPrepare(body.autoPrepare) })
      }
      if (route === '/repo') {
        if (typeof body.repo !== 'string' || !body.repo) return jsonResponse({ ok: false, error: 'repo-required' }, 400)
        if (body.action === 'prepare') return actionResponse(await engine.prepare(body.repo), body.repo, 'prepare')
        if (body.action === 'install') return actionResponse(await engine.install(body.repo), body.repo, 'install')
        return jsonResponse({ ok: false, error: 'invalid-action' }, 400)
      }
      return jsonResponse({ ok: false, error: 'not-found' }, 404)
    } catch (error) {
      const known = error instanceof ForgeError
      const status = known ? (error.code === 'not-found' ? 404 : ['invalid-repo', 'not-prepared', 'invalid-target', 'no-target'].includes(error.code) ? 400 : 409) : 500
      return jsonResponse({ ok: false, error: known ? error.code : 'internal-error', detail: errorDetail(error), state: engine.getState() }, status)
    }
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        const error = new Error('Body too large')
        error.code = 'BODY_TOO_LARGE'
        reject(error)
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', (error) => reject(error))
  })
}

function writeJson(res, status, payload) {
  res.writeHead(status, HEADERS)
  res.end(JSON.stringify(payload))
}

// DSH's webServer prefix route uses the Node (req, res) signature. Keep the
// fetch-style handler for direct tests and adapt with Request/Response.
export function createNodeHandler(config = {}, deps = {}) {
  const handle = createHandler(config, deps)
  return async function nodeHandler(req, res) {
    try {
      const method = String((req && req.method) || 'GET').toUpperCase()
      const rawHost = req && req.headers && req.headers.host
      const host = typeof rawHost === 'string' && rawHost ? rawHost : 'localhost'
      const url = new URL(String((req && req.url) || '/'), 'http://' + host)
      let body
      if (method !== 'GET' && method !== 'HEAD') body = await readBody(req)
      const headers = new Headers()
      const raw = (req && req.headers) || {}
      for (const [key, value] of Object.entries(raw)) {
        if (Array.isArray(value)) { for (const item of value) headers.append(key, String(item)) }
        else if (value !== undefined) headers.append(key, String(value))
      }
      const response = await handle(new Request(url, { method, headers, body }))
      const buffer = Buffer.from(await response.arrayBuffer())
      const outHeaders = {}
      response.headers.forEach((value, key) => { outHeaders[key] = value })
      res.writeHead(response.status, { ...outHeaders, 'content-length': String(buffer.length) })
      res.end(method === 'HEAD' ? undefined : buffer)
    } catch (error) {
      if (error && error.code === 'BODY_TOO_LARGE') { try { writeJson(res, 413, { ok: false, error: 'body-too-large' }) } catch (ignored) { /* gone */ } return }
      try { writeJson(res, 500, { ok: false, error: 'internal-error', detail: String((error && error.message) || error) }) } catch (ignored) { /* gone */ }
    }
  }
}

export function apply(ctx, rawConfig) {
  const config = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  const webServer = ctx.webServer
  if (!webServer || typeof webServer.register !== 'function') {
    console.error('[snapit-forge] webServer.register no disponible; no se inició el radar')
    return
  }
  const register = () => {
    const engine = new ForgeEngine({ config, home: config.forgeHome || undefined })
    const handler = createNodeHandler(config, { engine })
    const dispose = webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler })
    engine.start().catch((error) => console.error('[snapit-forge] start:', errorDetail(error)))
    return () => {
      try { if (typeof dispose === 'function') dispose() } catch (ignored) { /* route already gone */ }
      engine.stop()
    }
  }
  if (typeof ctx.effect === 'function') ctx.effect(register)
  else register()
}
