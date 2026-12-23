import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PassThrough, Writable } from 'node:stream'
import { MAX_OUTPUT_CHARS, readBoard } from '../lib/board.js'
import {
  DSH_HARNESS,
  DispatchError,
  MAX_PROMPT_CHARS,
  dispatchRequest,
  findHarness,
  listHarnesses,
} from '../lib/harness.js'
import { readDshApiKey, resolveDshCli, runJob } from '../lib/dsh-runner.mjs'
import { createHandler } from '../index.js'

function tempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function put(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text, 'utf8')
}

function flagValue(args, flag) {
  const index = args.indexOf(flag)
  return index >= 0 ? args[index + 1] : undefined
}

// Fake PowerShell bridge: reads the request file and writes the result file
// exactly like dispatch.ps1 does, recording what it was asked for.
function fakeRunner(options = {}) {
  const calls = []
  const runner = async function (command, args) {
    calls.push({ command, args })
    const action = flagValue(args, '-Action')
    const resultFile = flagValue(args, '-ResultFile')
    if (action === 'list') {
      const payload = options.list || { ok: true, harnesses: options.harnesses || [] }
      fs.writeFileSync(resultFile, JSON.stringify(payload), 'utf8')
      return { code: 0, stdout: '', stderr: '' }
    }
    const requestFile = flagValue(args, '-RequestFile')
    const harness = flagValue(args, '-Harness')
    let prompt = ''
    try {
      prompt = fs.readFileSync(requestFile, 'utf8')
    } catch (error) {
      /* ignore */
    }
    if (options.onDispatch) options.onDispatch({ harness, prompt, args })
    const payload =
      options.dispatch || { ok: true, job: '20261223-120000', harness: harness, state: 'queued' }
    fs.writeFileSync(resultFile, JSON.stringify(payload), 'utf8')
    return { code: payload && payload.ok ? 0 : 1, stdout: '', stderr: 'stderr-from-fake-ps' }
  }
  return { runner, calls }
}

const DSH_DISPATCH =
  'SNAPIT DSH DISPATCH - DeepSeek Harness task\r\n\r\n-----BEGIN REQUEST-----\r\nHaz la tarea\r\n-----END REQUEST-----\r\n'

test('readBoard marks dsh jobs as their own channel and exposes the answer', () => {
  const home = tempDir('snapit-kanban-dsh-')
  try {
    const dir = path.join(home, 'jobs', '20261223-120000')
    put(path.join(dir, 'meta.json'), JSON.stringify({ createdAt: '2026-12-23T12:00:00.000Z', image: '' }))
    put(path.join(dir, 'dispatch.txt'), DSH_DISPATCH)
    put(path.join(dir, 'run-dsh-agent.ps1'), '& node.exe dsh-runner.mjs\r\n')
    put(path.join(dir, 'dsh-output.txt'), 'La respuesta final\r\n\r\n')
    put(
      path.join(dir, 'status.json'),
      JSON.stringify({
        version: 1,
        state: 'done',
        pid: null,
        profile: 'dsh',
        exitCode: 0,
        startedAt: '2026-12-23T12:00:01.000Z',
        finishedAt: '2026-12-23T12:00:05.000Z',
        updatedAt: '2026-12-23T12:00:05.000Z',
      }),
    )

    const board = readBoard({ home })
    const item = board.items.find((entry) => entry.id === 'job:20261223-120000')
    assert.ok(item)
    assert.equal(item.channel, 'dsh')
    assert.equal(item.state, 'done')
    assert.equal(item.column, 'done')
    assert.equal(item.profile, 'dsh')
    assert.equal(item.prompt, 'Haz la tarea')
    assert.equal(item.output, 'La respuesta final')
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})

test('readBoard caps huge dsh output to the tail', () => {
  const home = tempDir('snapit-kanban-dsh-big-')
  try {
    const dir = path.join(home, 'jobs', '20261223-120100')
    put(path.join(dir, 'dispatch.txt'), DSH_DISPATCH)
    put(path.join(dir, 'run-dsh-agent.ps1'), 'runner')
    put(path.join(dir, 'dsh-output.txt'), 'x'.repeat(MAX_OUTPUT_CHARS + 500) + 'FINAL')
    const item = readBoard({ home }).items[0]
    assert.equal(item.channel, 'dsh')
    assert.equal(item.output.length, MAX_OUTPUT_CHARS + 1)
    assert.ok(item.output.startsWith('…'))
    assert.ok(item.output.endsWith('FINAL'))
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})

test('listHarnesses puts dsh first, maps Hermes entries and skips duplicates', async () => {
  const { runner, calls } = fakeRunner({
    harnesses: [
      { id: 'spotifycanvas', name: 'Spotify Canvas', profile: 'spotifycanvas' },
      { id: 'dsh', name: 'Duplicado', profile: 'dsh' },
      { id: 'camarita', name: '', profile: 'camarita' },
      { id: '', name: 'sin id', profile: 'x' },
    ],
  })
  const list = await listHarnesses('C:\\tmp\\home', { runner })
  assert.equal(list.length, 3)
  assert.deepEqual(list[0], DSH_HARNESS)
  assert.equal(list[0].id, 'dsh')
  assert.equal(list[1].id, 'spotifycanvas')
  assert.equal(list[1].name, 'Spotify Canvas')
  assert.equal(list[1].kind, 'hermes')
  assert.equal(list[2].name, 'camarita')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].command, 'powershell.exe')
  assert.equal(flagValue(calls[0].args, '-Action'), 'list')
  assert.equal(flagValue(calls[0].args, '-SnapitHome'), 'C:\\tmp\\home')
  assert.ok(calls[0].args.includes('-ResultFile'))
})

test('listHarnesses throws a DispatchError when the bridge reports failure', async () => {
  const { runner } = fakeRunner({ list: { ok: false, error: 'list-failed', detail: 'boom' } })
  await assert.rejects(listHarnesses('C:\\tmp\\home', { runner }), (error) => {
    assert.ok(error instanceof DispatchError)
    assert.equal(error.code, 'list-failed')
    return true
  })
})

test('findHarness matches id, profile or name regardless of case', () => {
  const list = [{ ...DSH_HARNESS }, { id: 'h1', name: 'Mi Harness', profile: 'spotifycanvas', kind: 'hermes' }]
  assert.equal(findHarness(list, 'DSH').id, 'dsh')
  assert.equal(findHarness(list, 'h1').id, 'h1')
  assert.equal(findHarness(list, 'mi harness').id, 'h1')
  assert.equal(findHarness(list, 'spotifycanvas').id, 'h1')
  assert.equal(findHarness(list, 'nope'), null)
})

test('dispatchRequest runs dsh by default and trims the prompt', async () => {
  const seen = []
  const { runner, calls } = fakeRunner({
    harnesses: [{ id: 'spotifycanvas', name: 'spotifycanvas', profile: 'spotifycanvas' }],
    onDispatch: (info) => seen.push(info),
  })
  const result = await dispatchRequest({ home: 'C:\\tmp\\home', prompt: '  Haz algo  \r\nlinea 2  ' }, { runner })
  assert.equal(calls.length, 2)
  assert.equal(flagValue(calls[0].args, '-Action'), 'list')
  assert.equal(flagValue(calls[1].args, '-Action'), 'dispatch')
  assert.equal(seen[0].harness, 'dsh')
  assert.equal(seen[0].prompt, 'Haz algo  \nlinea 2')
  assert.deepEqual(result, {
    ok: true,
    job: '20261223-120000',
    harness: 'dsh',
    profile: 'dsh',
    state: 'queued',
    id: 'job:20261223-120000',
  })
})

test('dispatchRequest sends a listed Hermes harness by id', async () => {
  const seen = []
  const { runner } = fakeRunner({
    harnesses: [{ id: 'spotifycanvas', name: 'Spotify Canvas', profile: 'spotifycanvas' }],
    onDispatch: (info) => seen.push(info),
  })
  const result = await dispatchRequest(
    { home: 'C:\\tmp\\home', prompt: 'Pon musica', harness: 'spotifycanvas' },
    { runner },
  )
  assert.equal(seen[0].harness, 'spotifycanvas')
  assert.equal(result.harness, 'Spotify Canvas')
  assert.equal(result.profile, 'spotifycanvas')
})

test('dispatchRequest rejects empty, oversized and unknown harness requests', async () => {
  const { runner, calls } = fakeRunner({
    harnesses: [{ id: 'camarita', name: 'camarita', profile: 'camarita' }],
  })
  const opts = { runner }
  await assert.rejects(dispatchRequest({ prompt: '   ' }, opts), (error) => error.code === 'empty-request')
  await assert.rejects(
    dispatchRequest({ prompt: 'x'.repeat(MAX_PROMPT_CHARS + 1) }, opts),
    (error) => error.code === 'request-too-long',
  )
  await assert.rejects(
    dispatchRequest({ prompt: 'hola', harness: 'mal\nharness' }, opts),
    (error) => error.code === 'invalid-harness',
  )
  await assert.rejects(
    dispatchRequest({ prompt: 'hola', harness: 'no-existe' }, opts),
    (error) => error.code === 'invalid-harness',
  )
  assert.equal(calls.length, 1, 'only the unknown-harness case reached the list call')
})

test('dispatchRequest accepts a harness by its display name with spaces', async () => {
  const seen = []
  const { runner } = fakeRunner({
    harnesses: [{ id: 'spotifycanvas', name: 'Spotify Canvas', profile: 'spotifycanvas' }],
    onDispatch: (info) => seen.push(info),
  })
  const result = await dispatchRequest({ prompt: 'Pon musica', harness: 'Spotify Canvas' }, { runner })
  assert.equal(seen[0].harness, 'spotifycanvas')
  assert.equal(result.profile, 'spotifycanvas')
})

test('dispatchRequest surfaces a failed dispatch payload', async () => {
  const { runner } = fakeRunner({
    harnesses: [],
    dispatch: { ok: false, error: 'dispatch-failed', detail: 'no se pudo abrir la terminal' },
  })
  await assert.rejects(dispatchRequest({ prompt: 'hola' }, { runner }), (error) => {
    assert.ok(error instanceof DispatchError)
    assert.equal(error.code, 'dispatch-failed')
    assert.match(error.detail, /terminal/)
    return true
  })
})

test('HTTP handler serves harnesses and dispatches requests with the given harness', async () => {
  const home = tempDir('snapit-kanban-http-')
  const dispatched = []
  const handle = createHandler(
    { snapitHome: home },
    {
      listHarnesses: async () => [DSH_HARNESS, { id: 'camarita', name: 'Camarita', profile: 'camarita', kind: 'hermes' }],
      dispatchRequest: async (input) => {
        dispatched.push(input)
        if (input.harness === 'bad') throw new DispatchError('invalid-harness')
        return { ok: true, job: '20261223-120000', harness: input.harness || 'dsh', profile: 'dsh', state: 'queued', id: 'job:20261223-120000' }
      },
    },
  )
  try {
    const listResponse = await handle(new Request('http://localhost/snapit-kanban/api/harnesses'))
    assert.equal(listResponse.status, 200)
    const list = await listResponse.json()
    assert.equal(list.ok, true)
    assert.equal(list.harnesses[0].id, 'dsh')

    const okResponse = await handle(
      new Request('http://localhost/snapit-kanban/api/dispatch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: 'Hola dsh', harness: 'dsh' }),
      }),
    )
    assert.equal(okResponse.status, 200)
    assert.equal((await okResponse.json()).job, '20261223-120000')
    assert.deepEqual(dispatched[0], { home, prompt: 'Hola dsh', harness: 'dsh' })

    const emptyResponse = await handle(
      new Request('http://localhost/snapit-kanban/api/dispatch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: '   ' }),
      }),
    )
    assert.equal(emptyResponse.status, 400)
    assert.equal((await emptyResponse.json()).error, 'empty-request')
    assert.equal(dispatched.length, 1)

    const invalidResponse = await handle(
      new Request('http://localhost/snapit-kanban/api/dispatch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: 'Hola', harness: 'bad' }),
      }),
    )
    assert.equal(invalidResponse.status, 400)
    assert.equal((await invalidResponse.json()).error, 'invalid-harness')

    const malformedResponse = await handle(
      new Request('http://localhost/snapit-kanban/api/dispatch', { method: 'POST', body: 'not json' }),
    )
    assert.equal(malformedResponse.status, 400)
    assert.equal((await malformedResponse.json()).error, 'invalid-body')
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})

function fakeChild(options = {}) {
  const child = new EventEmitter()
  child.pid = options.pid || 4242
  child.stdout = new PassThrough()
  child.stderr = new PassThrough()
  const writes = []
  child.stdin = new Writable({
    write(chunk, encoding, callback) {
      writes.push(chunk.toString('utf8'))
      callback()
    },
  })
  child.writes = writes
  return child
}

test('runJob streams the request to DSH, records running then done, and saves the answer', async () => {
  const jobDir = tempDir('snapit-kanban-run-')
  try {
    put(path.join(jobDir, 'dispatch.txt'), DSH_DISPATCH)
    const child = fakeChild()
    let spawnedWith = null
    const result = await runJob(jobDir, {
      cli: { command: 'C:\\fake\\DeepSeek Harness.exe', args: ['--expose-internals', 'cli.js', '--profile', 'headless', '-'], env: { ELECTRON_RUN_AS_NODE: '1' } },
      spawnImpl: (command, args, options) => {
        spawnedWith = { command, args, options }
        return child
      },
    })
    assert.equal(result.ok, true)
    assert.equal(result.pid, 4242)
    assert.equal(spawnedWith.command, 'C:\\fake\\DeepSeek Harness.exe')
    assert.deepEqual(spawnedWith.args.slice(-3), ['--profile', 'headless', '-'])
    assert.equal(spawnedWith.options.env.ELECTRON_RUN_AS_NODE, '1')

    let status = JSON.parse(fs.readFileSync(path.join(jobDir, 'status.json'), 'utf8'))
    assert.equal(status.state, 'queued')
    assert.equal(status.profile, 'dsh')

    child.emit('spawn')
    status = JSON.parse(fs.readFileSync(path.join(jobDir, 'status.json'), 'utf8'))
    assert.equal(status.state, 'running')
    assert.equal(status.pid, 4242)
    assert.ok(status.startedAt)

    child.stdout.write('Hola ')
    child.stdout.write('mundo')
    child.emit('close', 0, null)
    const finished = await result.done
    assert.deepEqual(finished, { state: 'done', exitCode: 0, detail: '' })
    status = JSON.parse(fs.readFileSync(path.join(jobDir, 'status.json'), 'utf8'))
    assert.equal(status.state, 'done')
    assert.equal(status.exitCode, 0)
    assert.ok(status.finishedAt)
    assert.equal(child.writes.join(''), 'Haz la tarea')
    assert.equal(fs.readFileSync(path.join(jobDir, 'dsh-output.txt'), 'utf8'), 'Hola mundo')
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true })
  }
})

test('runJob records error state and exit code when DSH fails', async () => {
  const jobDir = tempDir('snapit-kanban-run-fail-')
  try {
    put(path.join(jobDir, 'dispatch.txt'), DSH_DISPATCH)
    const child = fakeChild({ pid: 99 })
    const result = await runJob(jobDir, {
      cli: { command: 'exe', args: [], env: {} },
      spawnImpl: () => child,
    })
    child.emit('spawn')
    child.stderr.write('fallo fatal')
    child.emit('close', 3, null)
    const finished = await result.done
    assert.equal(finished.state, 'error')
    assert.equal(finished.exitCode, 3)
    const status = JSON.parse(fs.readFileSync(path.join(jobDir, 'status.json'), 'utf8'))
    assert.equal(status.state, 'error')
    assert.equal(status.exitCode, 3)
    assert.equal(status.detail, 'exit-code-3')
    assert.equal(fs.readFileSync(path.join(jobDir, 'dsh-error.txt'), 'utf8'), 'fallo fatal')
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true })
  }
})

test('runJob aborts before spawning when dispatch or the native CLI is missing', async () => {
  const emptyDir = tempDir('snapit-kanban-run-empty-')
  const noCliDir = tempDir('snapit-kanban-run-nocli-')
  try {
    const empty = await runJob(emptyDir, { spawnImpl: () => { throw new Error('must not spawn') } })
    assert.equal(empty.ok, false)
    assert.equal(empty.error, 'empty-request')
    assert.equal(JSON.parse(fs.readFileSync(path.join(emptyDir, 'status.json'), 'utf8')).detail, 'empty-request')

    put(path.join(noCliDir, 'dispatch.txt'), DSH_DISPATCH)
    const original = process.env.SNAPIT_DSH_APP
    const originalLocal = process.env.LOCALAPPDATA
    delete process.env.SNAPIT_DSH_APP
    process.env.LOCALAPPDATA = path.join(noCliDir, 'no-existe')
    try {
      const missing = await runJob(noCliDir, { spawnImpl: () => { throw new Error('must not spawn') } })
      assert.equal(missing.ok, false)
      assert.equal(missing.error, 'dsh-cli-not-found')
    } finally {
      if (original === undefined) delete process.env.SNAPIT_DSH_APP
      else process.env.SNAPIT_DSH_APP = original
      if (originalLocal === undefined) delete process.env.LOCALAPPDATA
      else process.env.LOCALAPPDATA = originalLocal
    }
  } finally {
    fs.rmSync(emptyDir, { recursive: true, force: true })
    fs.rmSync(noCliDir, { recursive: true, force: true })
  }
})

test('runJob records a spawn error instead of leaving the job running', async () => {
  const jobDir = tempDir('snapit-kanban-run-spawn-')
  try {
    put(path.join(jobDir, 'dispatch.txt'), DSH_DISPATCH)
    const child = fakeChild()
    const result = await runJob(jobDir, { cli: { command: 'exe', args: [], env: {} }, spawnImpl: () => child })
    child.emit('error', new Error('ENOENT'))
    const finished = await result.done
    assert.equal(finished.state, 'error')
    assert.match(finished.detail, /spawn-failed/)
    assert.equal(JSON.parse(fs.readFileSync(path.join(jobDir, 'status.json'), 'utf8')).state, 'error')
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true })
  }
})

test('resolveDshCli builds the Electron-as-node command only when the app exists', () => {
  const appDir = path.join('C:\\Users\\X\\AppData\\Local', 'Programs', 'DeepSeek Harness')
  const cli = resolveDshCli({
    env: { LOCALAPPDATA: 'C:\\Users\\X\\AppData\\Local' },
    exists: (candidate) => candidate === path.join(appDir, 'DeepSeek Harness.exe') || candidate === path.join(appDir, 'resources', 'app.asar'),
  })
  assert.ok(cli)
  assert.equal(cli.command, path.join(appDir, 'DeepSeek Harness.exe'))
  assert.equal(cli.args[0], '--expose-internals')
  assert.ok(cli.args[1].endsWith(path.join('resources', 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js')))
  assert.deepEqual(cli.args.slice(-3), ['--profile', 'headless', '-'])
  assert.equal(cli.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(resolveDshCli({ env: { LOCALAPPDATA: 'C:\\Users\\X\\AppData\\Local' }, exists: () => false }), null)
})

test('readDshApiKey prefers the environment and reads refs from .credentials.yaml otherwise', () => {
  const home = tempDir('snapit-kanban-cred-')
  try {
    put(
      path.join(home, '.dsh', '.credentials.yaml'),
      ['version: 1', 'refs:', '  DEEPSEEK_API_KEY: sk-test-key', '  OTHER: zzz', ''].join('\n'),
    )
    assert.equal(readDshApiKey({}, home), 'sk-test-key')
    assert.equal(readDshApiKey({ DEEPSEEK_API_KEY: 'sk-env' }, home), 'sk-env')
    assert.equal(readDshApiKey({}, path.join(home, 'other')), '')

    put(path.join(home, 'quoted.yaml'), 'refs:\n  DEEPSEEK_API_KEY: "sk-quoted"\n')
    fs.mkdirSync(path.join(home, '.dsh'), { recursive: true })
    fs.copyFileSync(path.join(home, 'quoted.yaml'), path.join(home, '.dsh', '.credentials.yaml'))
    assert.equal(readDshApiKey({}, home), 'sk-quoted')
  } finally {
    fs.rmSync(home, { recursive: true, force: true })
  }
})
