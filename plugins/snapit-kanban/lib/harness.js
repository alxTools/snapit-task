// Host-side bridge to SnapIt's dispatcher: lists harnesses and launches a
// request with the chosen one (DSH headless or a Hermes profile).
//
// Everything that touches SnapIt config / Hermes profiles runs in PowerShell
// through scripts/dispatch.ps1, so the plugin uses the same harness list and
// the same job creation path as the rest of SnapIt.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_SNAPIT_HOME } from './board.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const DISPATCH_SCRIPT = path.join(HERE, '..', 'scripts', 'dispatch.ps1')

export const DSH_HARNESS = {
  id: 'dsh',
  name: 'DeepSeek Harness',
  profile: 'dsh',
  kind: 'dsh',
}

export const MAX_PROMPT_CHARS = 20000

const DEFAULT_TIMEOUT_MS = 45000

export class DispatchError extends Error {
  constructor(code, detail = '') {
    super(detail || code)
    this.name = 'DispatchError'
    this.code = code
    this.detail = detail
  }
}

function resolveHome(home) {
  const value = typeof home === 'string' ? home.trim() : ''
  return value || DEFAULT_SNAPIT_HOME
}

function spawnCollect(command, args, options = {}) {
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : DEFAULT_TIMEOUT_MS
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (error) {
      resolve({ code: -1, stdout: '', stderr: String((error && error.message) || error), error: true })
      return
    }
    let stdout = ''
    let stderr = ''
    let settled = false
    let timer = null
    function done(code, error) {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve({ code, stdout: stdout.slice(-8000), stderr: stderr.slice(-8000), error: Boolean(error) })
    }
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8')
    })
    child.once('error', () => done(-1, true))
    child.once('close', (code) => done(typeof code === 'number' ? code : -1, false))
    timer = setTimeout(() => {
      try {
        child.kill()
      } catch (error) {
        /* ignore */
      }
      done(-1, true)
    }, timeoutMs)
  })
}

// Runs dispatch.ps1 in list or dispatch mode and returns its JSON result file.
// Exported for tests: `runner` can be swapped for a fake by callers of the
// higher-level helpers (see dispatchWith below).
export async function runBridge(action, options = {}) {
  const home = resolveHome(options.home)
  const runner = options.runner || spawnCollect
  if (process.platform !== 'win32' && !options.runner) {
    throw new DispatchError('unsupported-platform', 'SnapIt dispatch requires Windows PowerShell')
  }
  if (!fs.existsSync(DISPATCH_SCRIPT)) {
    throw new DispatchError('bridge-missing', DISPATCH_SCRIPT)
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snapit-kanban-'))
  try {
    const resultFile = path.join(tmp, 'result.json')
    const args = [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      DISPATCH_SCRIPT,
      '-Action',
      action === 'list' ? 'list' : 'dispatch',
      '-ResultFile',
      resultFile,
      '-SnapitHome',
      home,
    ]
    if (action === 'dispatch') {
      const requestFile = path.join(tmp, 'request.txt')
      fs.writeFileSync(requestFile, String(options.prompt || ''), 'utf8')
      args.push('-RequestFile', requestFile, '-Harness', String(options.harness || 'dsh'))
    }
    const proc = await runner('powershell.exe', args, { timeoutMs: options.timeoutMs || DEFAULT_TIMEOUT_MS })
    let payload = null
    try {
      const text = fs.readFileSync(resultFile, 'utf8').replace(/^\uFEFF/, '')
      payload = JSON.parse(text)
    } catch (error) {
      payload = null
    }
    if (!payload || typeof payload !== 'object') {
      const detail = (proc && (proc.stderr || '')) || ''
      throw new DispatchError('bridge-failed', detail.slice(0, 600))
    }
    return payload
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true })
    } catch (error) {
      /* ignore */
    }
  }
}

// Returns the selectable harnesses: "dsh" first, then SnapIt's Hermes harnesses.
export async function listHarnesses(home, options = {}) {
  const payload = await runBridge('list', { home, runner: options.runner, timeoutMs: options.timeoutMs })
  if (!payload.ok || !Array.isArray(payload.harnesses)) {
    throw new DispatchError(payload.error || 'list-failed', payload.detail || '')
  }
  const list = [{ ...DSH_HARNESS }]
  const seen = new Set(['dsh'])
  for (const raw of payload.harnesses) {
    if (!raw || typeof raw !== 'object') continue
    const id = typeof raw.id === 'string' ? raw.id.trim() : ''
    const profile = typeof raw.profile === 'string' ? raw.profile.trim() : ''
    if (!id || !profile) continue
    const key = id.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : profile
    list.push({ id, name, profile, kind: 'hermes' })
  }
  return list
}

export function findHarness(harnesses, wanted) {
  const key = String(wanted == null ? '' : wanted).trim().toLowerCase()
  if (!key) return null
  for (const entry of harnesses) {
    if (
      entry.id.toLowerCase() === key ||
      entry.profile.toLowerCase() === key ||
      entry.name.toLowerCase() === key
    ) {
      return entry
    }
  }
  return null
}

// Validates the request and asks SnapIt (through dispatch.ps1) to create and
// launch the job. Returns the dispatcher payload: { ok, job, harness, state }.
export async function dispatchRequest(input = {}, options = {}) {
  const prompt = typeof input.prompt === 'string' ? input.prompt.replace(/\r\n/g, '\n').trim() : ''
  if (!prompt) throw new DispatchError('empty-request')
  if (prompt.length > MAX_PROMPT_CHARS) throw new DispatchError('request-too-long')
  const wanted = typeof input.harness === 'string' ? input.harness.trim() : ''
  const harness = wanted || 'dsh'
  if (harness.length > 80 || /[\u0000-\u001f]/.test(harness)) throw new DispatchError('invalid-harness')

  const harnesses = await listHarnesses(input.home, { runner: options.runner, timeoutMs: options.timeoutMs })
  const found = findHarness(harnesses, harness)
  if (!found) throw new DispatchError('invalid-harness')

  const payload = await runBridge('dispatch', {
    home: input.home,
    prompt,
    harness: found.kind === 'dsh' ? 'dsh' : found.id,
    runner: options.runner,
    timeoutMs: options.timeoutMs,
  })
  if (!payload.ok) {
    throw new DispatchError(payload.error || 'dispatch-failed', payload.detail || '')
  }
  const job = typeof payload.job === 'string' ? payload.job.trim() : ''
  if (!job || !/^[A-Za-z0-9._-]+$/.test(job)) {
    throw new DispatchError('dispatch-failed', 'unexpected job id')
  }
  return {
    ok: true,
    job,
    harness: found.id === 'dsh' ? 'dsh' : found.name || found.id,
    profile: found.profile,
    state: payload.state || 'queued',
    id: 'job:' + job,
  }
}
