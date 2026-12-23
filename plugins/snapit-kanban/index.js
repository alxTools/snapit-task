// Host half of the SnapIt kanban bundle: serves the board JSON to the panel,
// exposes a "reveal in Explorer" action and lets the panel dispatch a request
// with DeepSeek Harness ("dsh") or any Hermes harness configured in SnapIt.
import { spawn } from 'node:child_process'
import { readBoard } from './lib/board.js'
import { DispatchError, dispatchRequest, listHarnesses } from './lib/harness.js'

export const name = 'snapit-kanban'
export const inject = ['webServer']

const ROUTE_PREFIX = '/snapit-kanban/api'
const MAX_BODY_BYTES = 64 * 1024

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-snapit-kanban': '1',
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS,
  })
}

function resolveHome(config) {
  const value = config && typeof config.snapitHome === 'string' ? config.snapitHome.trim() : ''
  return value || undefined
}

// Launches Explorer detached and resolves once the process really spawned (or
// failed). spawn() errors are asynchronous, so answering before this event
// would report success even when explorer.exe could not start.
function launchExplorer(target) {
  return new Promise((resolve) => {
    let child
    try {
      child = spawn('explorer.exe', ['/select,', target], {
        detached: true,
        stdio: 'ignore',
      })
    } catch (error) {
      resolve({ ok: false, error: String((error && error.message) || error) })
      return
    }
    let settled = false
    const finish = (ok, error) => {
      if (settled) return
      settled = true
      child.removeListener('error', onError)
      child.removeListener('spawn', onSpawn)
      resolve({ ok, error })
    }
    const onError = (error) => finish(false, String((error && error.message) || error))
    const onSpawn = () => {
      try {
        child.unref()
      } catch (error) {
        /* already gone */
      }
      finish(true, '')
    }
    child.once('error', onError)
    child.once('spawn', onSpawn)
  })
}

export function createHandler(config = {}, deps = {}) {
  const home = resolveHome(config)
  const listH = deps.listHarnesses || listHarnesses
  const dispatch = deps.dispatchRequest || dispatchRequest

  return async function handle(request) {
    try {
      const url = new URL(request.url, 'http://localhost')
      const rest = url.pathname.startsWith(ROUTE_PREFIX)
        ? url.pathname.slice(ROUTE_PREFIX.length)
        : url.pathname
      const route = rest.replace(/\/+$/, '') || '/'
      const method = String(request.method || 'GET').toUpperCase()

      if (method === 'GET' || method === 'HEAD') {
        if (route === '/board' || route === '/') return jsonResponse(readBoard({ home }))
        if (route === '/health') return jsonResponse({ ok: true, plugin: 'snapit-kanban' })
        if (route === '/harnesses') {
          try {
            const harnesses = await listH(home)
            return jsonResponse({ ok: true, harnesses })
          } catch (error) {
            return jsonResponse(
              { ok: false, error: (error && error.code) || 'list-failed', detail: String((error && error.message) || error) },
              502,
            )
          }
        }
        return jsonResponse({ ok: false, error: 'not-found', path: route }, 404)
      }

      if (method === 'POST' && route === '/dispatch') {
        let body = null
        try {
          body = await request.json()
        } catch {
          body = null
        }
        if (!body || typeof body !== 'object') return jsonResponse({ ok: false, error: 'invalid-body' }, 400)
        if (typeof body.prompt !== 'string' || !body.prompt.trim()) {
          return jsonResponse({ ok: false, error: 'empty-request' }, 400)
        }
        if (body.harness !== undefined && typeof body.harness !== 'string') {
          return jsonResponse({ ok: false, error: 'invalid-harness' }, 400)
        }
        try {
          const result = await dispatch({
            home,
            prompt: body.prompt,
            harness: body.harness,
          })
          return jsonResponse(result)
        } catch (error) {
          if (error instanceof DispatchError) {
            const status =
              error.code === 'empty-request' || error.code === 'invalid-harness' || error.code === 'request-too-long'
                ? 400
                : error.code === 'invalid-body'
                  ? 400
                  : 500
            return jsonResponse({ ok: false, error: error.code, detail: error.detail || '' }, status)
          }
          return jsonResponse(
            { ok: false, error: 'dispatch-failed', detail: String((error && error.message) || error) },
            500,
          )
        }
      }

      if (method === 'POST' && route === '/reveal') {
        let body = null
        try {
          body = await request.json()
        } catch {
          body = null
        }
        const id = body && typeof body.id === 'string' ? body.id : ''
        if (!id) return jsonResponse({ ok: false, error: 'missing-id' }, 400)

        const board = readBoard({ home })
        const item = board.items.find((entry) => entry.id === id)
        if (!item) return jsonResponse({ ok: false, error: 'not-found' }, 404)
        if (process.platform !== 'win32') {
          return jsonResponse({ ok: false, error: 'unsupported-platform' }, 501)
        }

        const launched = await launchExplorer(item.path)
        if (!launched.ok) {
          return jsonResponse({ ok: false, error: 'reveal-failed', detail: launched.error }, 500)
        }
        return jsonResponse({ ok: true })
      }

      return jsonResponse({ ok: false, error: 'not-found', path: route }, 404)
    } catch (error) {
      return jsonResponse(
        { ok: false, error: 'internal-error', detail: String((error && error.message) || error) },
        500,
      )
    }
  }
}

function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0
    let tooLarge = false
    const chunks = []
    req.on('data', (chunk) => {
      if (tooLarge) return
      size += chunk.length
      if (size > limit) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) {
        const error = new Error('body-too-large')
        error.code = 'BODY_TOO_LARGE'
        reject(error)
        return
      }
      resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', (error) => reject(error))
  })
}

function writeJson(res, status, payload) {
  const text = JSON.stringify(payload)
  res.writeHead(status, {
    ...JSON_HEADERS,
    'content-length': String(Buffer.byteLength(text)),
  })
  res.end(text)
}

// DSH's webServer dispatches on the shape of the registered route: an object
// with `resource` is treated as a read-only GET/HEAD resource (so a POST would
// receive 405), while `handler` is the Node (req, res) style handler. This
// adapter runs the same routing logic behind that Node-style signature.
export function createNodeHandler(config = {}, deps = {}) {
  const handle = createHandler(config, deps)

  return async function nodeHandler(req, res) {
    try {
      const method = String((req && req.method) || 'GET').toUpperCase()
      const rawHost = req && req.headers && req.headers.host
      const host = typeof rawHost === 'string' && rawHost ? rawHost : 'localhost'
      const url = new URL(String((req && req.url) || '/'), 'http://' + host)

      let body
      if (method !== 'GET' && method !== 'HEAD') {
        body = await readBody(req)
      }

      const headers = new Headers()
      const raw = (req && req.headers) || {}
      for (const [key, value] of Object.entries(raw)) {
        if (Array.isArray(value)) {
          for (const item of value) headers.append(key, String(item))
        } else if (value !== undefined) {
          headers.append(key, String(value))
        }
      }

      const request = new Request(url, { method, headers, body })
      const response = await handle(request)
      const buffer = Buffer.from(await response.arrayBuffer())
      const outHeaders = {}
      response.headers.forEach((value, key) => {
        outHeaders[key] = value
      })
      outHeaders['content-length'] = String(buffer.length)
      res.writeHead(response.status, outHeaders)
      res.end(method === 'HEAD' ? undefined : buffer)
    } catch (error) {
      if (error && error.code === 'BODY_TOO_LARGE') {
        try {
          writeJson(res, 413, { ok: false, error: 'body-too-large' })
        } catch (ignored) {
          try {
            res.destroy()
          } catch (ignoredAgain) {
            /* socket already gone */
          }
        }
        return
      }
      try {
        writeJson(res, 500, {
          ok: false,
          error: 'internal-error',
          detail: String((error && error.message) || error),
        })
      } catch (ignored) {
        try {
          res.destroy()
        } catch (ignoredAgain) {
          /* socket already gone */
        }
      }
    }
  }
}

export function apply(ctx, rawConfig) {
  const config = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  const webServer = ctx.webServer
  if (!webServer || typeof webServer.register !== 'function') {
    console.error('[snapit-kanban] webServer.register no disponible; no se registró la ruta')
    return
  }

  const handler = createNodeHandler(config)
  const register = () => {
    const dispose = webServer.register({
      kind: 'prefix',
      path: ROUTE_PREFIX,
      handler,
    })
    return () => {
      if (typeof dispose === 'function') dispose()
    }
  }

  if (typeof ctx.effect === 'function') ctx.effect(register)
  else register()
}
