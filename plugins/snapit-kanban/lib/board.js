// Read-only view of SnapIt's local task folders for the DSH kanban panel.
// Everything here is resilient to missing files and malformed JSON: the board
// must render even when SnapIt has never run or an old job folder is damaged.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const COLUMN_IDS = ['draft', 'queued', 'doing', 'done', 'attention', 'untracked']

export const DEFAULT_SNAPIT_HOME = path.join(os.homedir(), '.snapit')

// A queued job is written immediately before its runner is spawned; the runner
// rewrites the state to "running" within moments. A queue entry older than
// this means the runner never started (Wave/Start-Process failure, etc.).
export const STALE_QUEUED_MS = 90 * 1000

// Upper bound for the assistant answer surfaced in the detail drawer.
export const MAX_OUTPUT_CHARS = 20000

const JOB_NAME_RE = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/

export function stripBom(value) {
  return String(value == null ? '' : value).replace(/^\uFEFF/, '')
}

function safeReaddir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
}

function statSafe(target) {
  try {
    return fs.statSync(target)
  } catch {
    return null
  }
}

function readText(file) {
  try {
    return stripBom(fs.readFileSync(file, 'utf8'))
  } catch {
    return ''
  }
}

function readJson(file) {
  const text = readText(file)
  if (!text.trim()) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function toIso(value) {
  if (value === null || value === undefined || value === '') return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

function jobNameDate(name) {
  const match = JOB_NAME_RE.exec(name)
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  )
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

// Pulls the user's request out of a SnapIt dispatch (capture) or web prompt.
export function extractRequest(dispatch) {
  const text = String(dispatch == null ? '' : dispatch)
  const match = text.match(/-----BEGIN REQUEST-----\s*([\s\S]*?)\s*-----END REQUEST-----/)
  const body = match ? match[1].trim() : ''
  return body || text.trim()
}

// Card title: one line, trimmed at a word boundary when it is too long.
export function makeTitle(text, max = 110) {
  const clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  const base = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut
  return base.replace(/[\s,.;:…-]+$/, '') + '…'
}

// Reads the Hermes profile baked into a generated runner:
//   & 'hermes.exe' -p 'spotifycanvas' chat ...
export function extractProfile(runnerBody) {
  const match = /-p\s+'((?:[^']|'')+)'\s+chat\b/.exec(String(runnerBody == null ? '' : runnerBody))
  if (!match) return ''
  return match[1].replace(/''/g, "'")
}

// Node can probe a PID without attaching to it on Windows.
export function isProcessAlive(pid) {
  const numeric = Number(pid)
  if (!Number.isFinite(numeric) || numeric <= 0) return null
  try {
    process.kill(numeric, 0)
    return true
  } catch (error) {
    if (error && error.code === 'EPERM') return true
    return false
  }
}

function channelForJob(fileSet, dispatch) {
  if (fileSet.has('run-voice-agent.ps1') || /CAMARITA VOICE DISPATCH/i.test(dispatch)) return 'voice'
  if (fileSet.has('run-dsh-agent.ps1') || /SNAPIT DSH DISPATCH/.test(dispatch)) return 'dsh'
  if (fileSet.has('run-agent.ps1')) return 'capture'
  if (fileSet.has('web_prompt.txt')) return 'web'
  return 'job'
}

function readOutput(file) {
  const text = readText(file).replace(/\s+$/, '')
  if (!text) return ''
  return text.length > MAX_OUTPUT_CHARS ? '…' + text.slice(-MAX_OUTPUT_CHARS) : text
}

// Maps status.json onto a board column. The runner is the only writer during a
// run; the board only derives a state when the recorded one cannot be trusted
// (PID gone, or a queue entry that never advanced).
export function classifyStatus(status, now = Date.now(), alive = isProcessAlive) {
  if (!status || typeof status !== 'object') {
    return { column: 'untracked', state: 'untracked', statusReason: '' }
  }
  const state = typeof status.state === 'string' ? status.state.trim().toLowerCase() : ''
  switch (state) {
    case 'running': {
      const running = alive(status.pid)
      // A "running" state without a verifiable live PID cannot be trusted: a
      // missing/zero PID used to probe as null and kept the job in "doing".
      if (running !== true) {
        return {
          column: 'attention',
          state: 'interrupted',
          statusReason: running === null ? 'pid-missing' : 'process-not-running',
        }
      }
      return { column: 'doing', state, statusReason: '' }
    }
    case 'queued': {
      const updated = Date.parse(status.updatedAt || '')
      if (Number.isFinite(updated) && now - updated > STALE_QUEUED_MS) {
        return { column: 'attention', state: 'stalled', statusReason: 'queued-too-long' }
      }
      return { column: 'queued', state, statusReason: '' }
    }
    case 'done':
      return { column: 'done', state, statusReason: '' }
    case 'error':
    case 'interrupted':
      return { column: 'attention', state, statusReason: '' }
    default:
      return { column: 'untracked', state: state || 'unknown', statusReason: 'unknown-state' }
  }
}

function draftItem(full, filename, data, stat) {
  const text = typeof data.text === 'string' ? data.text.trim() : ''
  const created = toIso(data.createdAt) || (stat ? stat.mtime.toISOString() : null)
  const updated = stat ? toIso(stat.mtime) : created
  return {
    id: 'draft:' + filename,
    kind: 'draft',
    column: 'draft',
    state: 'draft',
    statusReason: '',
    channel: 'draft',
    title: makeTitle(text) || '(borrador sin texto)',
    prompt: text,
    createdAt: created,
    updatedAt: updated,
    startedAt: null,
    finishedAt: null,
    profile: typeof data.profile === 'string' ? data.profile : '',
    exitCode: null,
    pid: null,
    pidAlive: null,
    sessionId: '',
    detail: '',
    image: '',
    dir: path.dirname(full),
    path: full,
    filename,
    files: [filename],
    runner: '',
    output: '',
  }
}

function jobItem(dir, name, files, now) {
  const fileSet = new Set(files)
  const meta = readJson(path.join(dir, 'meta.json'))
  const metaObj = meta && typeof meta === 'object' ? meta : {}
  const stat = statSafe(dir)
  const created =
    toIso(metaObj.createdAt) ||
    jobNameDate(name) ||
    (stat ? stat.mtime.toISOString() : null)

  const runner =
    files.find((file) => /^run-voice-agent\.ps1$/i.test(file)) ||
    files.find((file) => /^run-agent\.ps1$/i.test(file)) ||
    files.find((file) => /^run-.*\.ps1$/i.test(file)) ||
    ''
  const runnerBody = runner ? readText(path.join(dir, runner)) : ''
  const dispatchFile = fileSet.has('dispatch.txt')
    ? path.join(dir, 'dispatch.txt')
    : fileSet.has('web_prompt.txt')
      ? path.join(dir, 'web_prompt.txt')
      : ''
  const dispatch = dispatchFile ? readText(dispatchFile) : ''
  const request = extractRequest(dispatch)
  const channel = channelForJob(fileSet, dispatch)
  const output = channel === 'dsh' ? readOutput(path.join(dir, 'dsh-output.txt')) : ''

  const statusRaw = readJson(path.join(dir, 'status.json'))
  const status = statusRaw && typeof statusRaw === 'object' ? statusRaw : null
  const classification = classifyStatus(status, now)
  const profileFromStatus =
    status && typeof status.profile === 'string' ? status.profile.trim() : ''

  return {
    id: 'job:' + name,
    kind: 'job',
    column: classification.column,
    state: classification.state,
    statusReason: classification.statusReason,
    channel,
    title: makeTitle(request) || '(tarea sin texto)',
    prompt: request,
    createdAt: created,
    updatedAt: toIso(status && (status.updatedAt || status.finishedAt || status.startedAt)) || created,
    startedAt: toIso(status && status.startedAt),
    finishedAt: toIso(status && status.finishedAt),
    profile: profileFromStatus || extractProfile(runnerBody),
    exitCode: status && typeof status.exitCode === 'number' ? status.exitCode : null,
    pid: status && typeof status.pid === 'number' ? status.pid : null,
    // A finished runner may still keep its Hermes interactive session open;
    // the panel uses this flag to say so instead of implying the process ended.
    pidAlive: status && typeof status.pid === 'number' ? isProcessAlive(status.pid) : null,
    sessionId: status && typeof status.sessionId === 'string' ? status.sessionId : '',
    detail: status && typeof status.detail === 'string' ? status.detail : '',
    image: typeof metaObj.image === 'string' ? metaObj.image : '',
    dir,
    path: dir,
    filename: name,
    files,
    runner,
    output,
  }
}

export function readBoard(options = {}) {
  const home = options.home ? String(options.home) : DEFAULT_SNAPIT_HOME
  const now = Number.isFinite(options.now) ? options.now : Date.now()
  const warnings = []
  const items = []

  const homeStat = statSafe(home)
  const homeExists = Boolean(homeStat && homeStat.isDirectory())
  if (!homeExists) {
    return {
      ok: true,
      home,
      homeExists: false,
      generatedAt: new Date(now).toISOString(),
      items: [],
      counts: Object.fromEntries(COLUMN_IDS.map((id) => [id, 0])),
      warnings,
    }
  }

  const draftsDir = path.join(home, 'drafts')
  const draftFiles = safeReaddir(draftsDir)
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.json'))
    .sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of draftFiles) {
    const full = path.join(draftsDir, entry.name)
    const data = readJson(full)
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      warnings.push('drafts/' + entry.name + ': JSON inválido')
      continue
    }
    items.push(draftItem(full, entry.name, data, statSafe(full)))
  }

  const jobsDir = path.join(home, 'jobs')
  for (const entry of safeReaddir(jobsDir)) {
    if (!entry.isDirectory()) continue
    const dir = path.join(jobsDir, entry.name)
    const files = safeReaddir(dir)
      .filter((child) => child.isFile())
      .map((child) => child.name)
      .sort()
    items.push(jobItem(dir, entry.name, files, now))
  }

  items.sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0))

  const counts = Object.fromEntries(COLUMN_IDS.map((id) => [id, 0]))
  for (const item of items) {
    if (item.column in counts) counts[item.column] += 1
  }

  return {
    ok: true,
    home,
    homeExists: true,
    generatedAt: new Date(now).toISOString(),
    items,
    counts,
    warnings,
  }
}
