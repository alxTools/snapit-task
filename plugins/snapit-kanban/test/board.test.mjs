import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import {
  classifyStatus,
  extractProfile,
  extractRequest,
  makeTitle,
  readBoard,
} from '../lib/board.js'
import { apply, createHandler, createNodeHandler } from '../index.js'

const BOM = '\uFEFF'

function tempHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'snapit-kanban-test-'))
}

function put(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text, 'utf8')
}

function putJson(file, value, bom = false) {
  put(file, (bom ? BOM : '') + JSON.stringify(value, null, 2))
}

function job(home, name, files) {
  for (const [file, content] of Object.entries(files)) put(path.join(home, 'jobs', name, file), content)
}

function addDispatch(home, name, request) {
  put(
    path.join(home, 'jobs', name, 'dispatch.txt'),
    `SNAPIT DISPATCH\r\n\r\n-----BEGIN REQUEST-----\r\n${request}\r\n-----END REQUEST-----\r\n`,
  )
}

const runnerText = "& 'C:\\hermes.exe' -p 'spotifycanvas' chat -q $d --yolo\r\n"

test('extractRequest reads the request block and falls back to raw text', () => {
  assert.equal(extractRequest('header\n-----BEGIN REQUEST-----\nHaz algo\n-----END REQUEST-----\nfooter'), 'Haz algo')
  assert.equal(extractRequest('solo texto\n'), 'solo texto')
  assert.equal(extractRequest(''), '')
})

test('makeTitle collapses whitespace and truncates on a word boundary', () => {
  assert.equal(makeTitle('  hola   mundo  '), 'hola mundo')
  assert.equal(makeTitle('a'.repeat(40), 20), 'a'.repeat(20) + '…')
  assert.ok(makeTitle('palabra '.repeat(30), 40).endsWith('…'))
  assert.equal(makeTitle(''), '')
})

test('extractProfile reads the generated runner profile', () => {
  assert.equal(extractProfile(runnerText), 'spotifycanvas')
  assert.equal(extractProfile("& 'hermes.exe' -p 'Mi Perfil' chat -q $d"), 'Mi Perfil')
  assert.equal(extractProfile('no profile here'), '')
})

test('classifyStatus derives attention columns without inventing success', () => {
  const now = 1_800_000_000_000
  assert.deepEqual(classifyStatus(null, now), { column: 'untracked', state: 'untracked', statusReason: '' })
  assert.equal(classifyStatus({ state: 'running', pid: 10 }, now, () => true).column, 'doing')
  assert.equal(classifyStatus({ state: 'running', pid: 10 }, now, () => false).column, 'attention')
  assert.equal(classifyStatus({ state: 'running', pid: 10 }, now, () => false).state, 'interrupted')
  assert.equal(classifyStatus({ state: 'running', pid: 10 }, now, () => null).column, 'attention')
  assert.equal(classifyStatus({ state: 'running', pid: 10 }, now, () => null).statusReason, 'pid-missing')
  assert.equal(classifyStatus({ state: 'running' }, now, () => null).column, 'attention')
  assert.equal(classifyStatus({ state: 'queued', updatedAt: new Date(now - 5000).toISOString() }, now).column, 'queued')
  assert.equal(classifyStatus({ state: 'queued', updatedAt: new Date(now - 500_000).toISOString() }, now).column, 'attention')
  assert.equal(classifyStatus({ state: 'queued', updatedAt: new Date(now - 500_000).toISOString() }, now).state, 'stalled')
  assert.equal(classifyStatus({ state: 'done' }, now).column, 'done')
  assert.equal(classifyStatus({ state: 'error', exitCode: 2 }, now).column, 'attention')
  assert.equal(classifyStatus({ state: 'weird' }, now).column, 'untracked')
})

test('readBoard maps drafts and every job state into columns', () => {
  const home = tempHome()
  const now = 1_800_000_000_000
  try {
    putJson(path.join(home, 'drafts', '20260907-044342-869.json'), {
      createdAt: '2026-09-07T04:43:42.8695586-04:00',
      profile: 'default',
      text: 'Pon música de concentración en mi Chrome y verifica que se reproduzca.',
    }, true)
    put(path.join(home, 'drafts', 'broken.json'), '{not json')

    // Legacy job, written before status tracking existed.
    putJson(path.join(home, 'jobs', '20260907-161314', 'meta.json'), {
      createdAt: '2026-09-07T16:13:14.1234567-04:00',
      image: '',
    }, true)
    addDispatch(home, '20260907-161314', 'Revisar el correo y responder lo urgente')
    job(home, '20260907-161314', { 'run-voice-agent.ps1': runnerText })

    // queued (fresh)
    putJson(path.join(home, 'jobs', '20261223-120000', 'status.json'), {
      state: 'queued', profile: 'default', updatedAt: new Date(now).toISOString(),
    }, true)
    addDispatch(home, '20261223-120000', 'Tarea en cola')
    job(home, '20261223-120000', { 'run-agent.ps1': runnerText })

    // queued too long -> attention/stalled
    putJson(path.join(home, 'jobs', '20261223-120100', 'status.json'), {
      state: 'queued', updatedAt: new Date(now - 500_000).toISOString(),
    })
    addDispatch(home, '20261223-120100', 'Tarea atascada')
    job(home, '20261223-120100', { 'run-agent.ps1': runnerText })

    // running with a live PID (the test process is definitely alive)
    putJson(path.join(home, 'jobs', '20261223-120200', 'status.json'), {
      state: 'running', pid: process.pid, sessionId: 'abc', updatedAt: new Date(now).toISOString(),
    })
    addDispatch(home, '20261223-120200', 'Tarea en curso')
    job(home, '20261223-120200', { 'run-agent.ps1': runnerText })

    // running but the recorded PID is gone -> attention/interrupted
    putJson(path.join(home, 'jobs', '20261223-120300', 'status.json'), {
      state: 'running', pid: 2147483646, updatedAt: new Date(now).toISOString(),
    })
    addDispatch(home, '20261223-120300', 'Tarea interrumpida')
    job(home, '20261223-120300', { 'run-agent.ps1': runnerText })

    // done
    putJson(path.join(home, 'jobs', '20261223-120400', 'status.json'), {
      state: 'done', exitCode: 0, pid: process.pid, sessionId: 's-1', startedAt: new Date(now - 9000).toISOString(),
      finishedAt: new Date(now - 1000).toISOString(), updatedAt: new Date(now - 1000).toISOString(),
    })
    addDispatch(home, '20261223-120400', 'Tarea terminada')
    job(home, '20261223-120400', { 'run-agent.ps1': runnerText })

    // error
    putJson(path.join(home, 'jobs', '20261223-120500', 'status.json'), {
      state: 'error', exitCode: 2, finishedAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(),
    })
    addDispatch(home, '20261223-120500', 'Tarea con error')
    job(home, '20261223-120500', { 'run-agent.ps1': runnerText })

    // web prefill job (no runner, no status)
    put(path.join(home, 'jobs', '20261223-120600', 'web_prompt.txt'), 'Preguntar en la web')

    // job without dispatch text
    job(home, '20261223-120700', { 'meta.json': '{ "createdAt": "2026-12-23T12:07:00-04:00", "image": "" }' })

    const board = readBoard({ home, now })
    assert.equal(board.ok, true)
    assert.equal(board.homeExists, true)
    assert.equal(board.items.length, 10)
    assert.deepEqual(board.counts, { draft: 1, queued: 1, doing: 1, done: 1, attention: 3, untracked: 3 })
    assert.equal(board.warnings.length, 1)
    assert.match(board.warnings[0], /broken\.json/)

    const byId = Object.fromEntries(board.items.map((item) => [item.id, item]))

    const draft = byId['draft:20260907-044342-869.json']
    assert.equal(draft.kind, 'draft')
    assert.equal(draft.column, 'draft')
    assert.equal(draft.profile, 'default')
    assert.match(draft.title, /^Pon música de concentración/)
    assert.equal(draft.createdAt, '2026-09-07T08:43:42.869Z')

    const legacy = byId['job:20260907-161314']
    assert.equal(legacy.column, 'untracked')
    assert.equal(legacy.state, 'untracked')
    assert.equal(legacy.channel, 'voice')
    assert.equal(legacy.profile, 'spotifycanvas')
    assert.equal(legacy.title, 'Revisar el correo y responder lo urgente')
    assert.equal(legacy.pid, null)
    assert.equal(legacy.exitCode, null)

    assert.equal(byId['job:20261223-120000'].column, 'queued')
    assert.equal(byId['job:20261223-120000'].channel, 'capture')

    const stalled = byId['job:20261223-120100']
    assert.equal(stalled.column, 'attention')
    assert.equal(stalled.state, 'stalled')
    assert.equal(stalled.statusReason, 'queued-too-long')

    const live = byId['job:20261223-120200']
    assert.equal(live.column, 'doing')
    assert.equal(live.pid, process.pid)
    assert.equal(live.sessionId, 'abc')

    const dead = byId['job:20261223-120300']
    assert.equal(dead.column, 'attention')
    assert.equal(dead.state, 'interrupted')
    assert.equal(dead.statusReason, 'process-not-running')
    assert.equal(dead.pidAlive, false)

    const done = byId['job:20261223-120400']
    assert.equal(done.column, 'done')
    assert.equal(done.exitCode, 0)
    assert.equal(done.sessionId, 's-1')
    assert.equal(done.pidAlive, true)
    assert.equal(done.startedAt, new Date(now - 9000).toISOString())
    assert.equal(done.finishedAt, new Date(now - 1000).toISOString())

    const failed = byId['job:20261223-120500']
    assert.equal(failed.column, 'attention')
    assert.equal(failed.state, 'error')
    assert.equal(failed.exitCode, 2)

    const web = byId['job:20261223-120600']
    assert.equal(web.channel, 'web')
    assert.equal(web.column, 'untracked')
    assert.equal(web.title, 'Preguntar en la web')

    assert.equal(byId['job:20261223-120700'].title, '(tarea sin texto)')

    // Newest first.
    const times = board.items.map((item) => Date.parse(item.createdAt || ''))
    assert.deepEqual(times, [...times].sort((a, b) => b - a))
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})

test('readBoard reports a missing SnapIt home without failing', () => {
  const home = path.join(tempHome(), 'no-existe')
  const board = readBoard({ home })
  assert.equal(board.ok, true)
  assert.equal(board.homeExists, false)
  assert.deepEqual(board.items, [])
  assert.deepEqual(board.counts, { draft: 0, queued: 0, doing: 0, done: 0, attention: 0, untracked: 0 })
})

test('HTTP handler serves the board, health and controlled errors', async () => {
  const home = tempHome()
  try {
    put(path.join(home, 'jobs', '20261223-130000', 'web_prompt.txt'), 'Solo web')
    const handle = createHandler({ snapitHome: home })

    const boardResponse = await handle(new Request('http://localhost/snapit-kanban/api/board'))
    assert.equal(boardResponse.status, 200)
    assert.equal(boardResponse.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(boardResponse.headers.get('cache-control'), 'no-store')
    const payload = await boardResponse.json()
    assert.equal(payload.ok, true)
    assert.equal(payload.items.length, 1)
    assert.equal(payload.items[0].channel, 'web')

    const healthResponse = await handle(new Request('http://localhost/snapit-kanban/api/health'))
    assert.equal(healthResponse.status, 200)
    assert.deepEqual(await healthResponse.json(), { ok: true, plugin: 'snapit-kanban' })

    const missing = await handle(new Request('http://localhost/snapit-kanban/api/nope'))
    assert.equal(missing.status, 404)
    assert.equal((await missing.json()).error, 'not-found')

    const badReveal = await handle(new Request('http://localhost/snapit-kanban/api/reveal', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }))
    assert.equal(badReveal.status, 400)
    assert.equal((await badReveal.json()).error, 'missing-id')

    const badJson = await handle(new Request('http://localhost/snapit-kanban/api/reveal', {
      method: 'POST',
      body: 'not json',
    }))
    assert.equal(badJson.status, 400)
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})

test('apply registers a POST-capable Node handler, never a read-only resource', () => {
  let captured = null
  let registered = false
  const ctx = {
    webServer: {
      register(route) {
        captured = route
        return () => {}
      },
    },
    effect(fn) {
      registered = true
      fn()
    },
  }
  apply(ctx, { snapitHome: tempHome() })
  assert.equal(registered, true)
  assert.ok(captured)
  assert.equal(captured.kind, 'prefix')
  assert.equal(captured.path, '/snapit-kanban/api')
  assert.equal(typeof captured.handler, 'function')
  // DSH dispatches on shape: a `resource` route answers 405 to any non-GET.
  assert.equal('resource' in captured, false)
})

test('Node handler answers GET, HEAD and POST through a real HTTP server', async () => {
  const home = tempHome()
  const server = http.createServer(createNodeHandler({ snapitHome: home }))
  try {
    put(path.join(home, 'jobs', '20261223-130000', 'web_prompt.txt'), 'Solo web')
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const base = 'http://127.0.0.1:' + server.address().port + '/snapit-kanban/api'

    const board = await fetch(base + '/board')
    assert.equal(board.status, 200)
    assert.equal(board.headers.get('cache-control'), 'no-store')
    assert.equal((await board.json()).items.length, 1)

    const head = await fetch(base + '/health', { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(await head.text(), '')

    // A valid POST reaches the reveal branch (it fails on validation, so no
    // Explorer window is opened by the test suite).
    const badReveal = await fetch(base + '/reveal', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })
    assert.equal(badReveal.status, 400)
    assert.equal((await badReveal.json()).error, 'missing-id')

    const unknownReveal = await fetch(base + '/reveal', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'job:no-existe' }),
    })
    assert.equal(unknownReveal.status, 404)
    assert.equal((await unknownReveal.json()).error, 'not-found')

    const notFound = await fetch(base + '/board', { method: 'DELETE' })
    assert.equal(notFound.status, 404)
    assert.equal((await notFound.json()).error, 'not-found')
  } finally {
    await new Promise((resolve) => server.close(resolve))
    fs.rmSync(home, { recursive: true, force: true })
  }
})
