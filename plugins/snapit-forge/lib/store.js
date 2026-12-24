// Durable state + install list for SnapIt Forge. All files live under
// ~/.snapit/forge by default and are local, plain JSON, easy to inspect.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const FORGE_VERSION = 1
export const STATUSES = ['discovered', 'preparing', 'pending', 'installing', 'installed', 'attention', 'ignored']
export const DEFAULT_FORGE_HOME = path.join(os.homedir(), '.snapit', 'forge')

export function resolveForgeHome(value) {
  if (typeof value === 'string' && value.trim()) return path.resolve(value.trim())
  return DEFAULT_FORGE_HOME
}

export function isoNow(nowMs = Date.now()) { return new Date(nowMs).toISOString() }

export function emptyState(nowMs = Date.now()) {
  const now = isoNow(nowMs)
  return {
    version: FORGE_VERSION,
    createdAt: now,
    updatedAt: now,
    viewer: '',
    source: { kind: 'github-stars', label: 'GitHub stars', login: '' },
    target: { label: 'VPL8', sshHost: '', installRoot: '/opt/github-apps' },
    settings: { autoPrepare: false },
    scan: { lastAttemptAt: null, lastScanAt: null, ok: null, count: 0, error: '', consecutiveFailures: 0 },
    entries: {},
    activity: [],
  }
}

export function normalizeState(raw, nowMs = Date.now()) {
  const base = emptyState(nowMs)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const state = { ...base, ...raw }
  state.version = FORGE_VERSION
  state.settings = { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) }
  state.source = { ...base.source, ...(raw.source && typeof raw.source === 'object' ? raw.source : {}) }
  state.target = { ...base.target, ...(raw.target && typeof raw.target === 'object' ? raw.target : {}) }
  state.scan = { ...base.scan, ...(raw.scan && typeof raw.scan === 'object' ? raw.scan : {}) }
  state.entries = raw.entries && typeof raw.entries === 'object' && !Array.isArray(raw.entries) ? raw.entries : {}
  for (const [key, entry] of Object.entries(state.entries)) {
    if (!entry || typeof entry !== 'object') { delete state.entries[key]; continue }
    if (!entry.key) entry.key = key
    if (!STATUSES.includes(entry.status)) entry.status = 'discovered'
    if (!entry.repo || typeof entry.repo !== 'object') entry.repo = {}
    if (!Number.isFinite(Date.parse(entry.createdAt || ''))) entry.createdAt = isoNow(nowMs)
  }
  state.activity = Array.isArray(raw.activity) ? raw.activity.slice(0, 120) : []
  return state
}

export function readState(home) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(home, 'state.json'), 'utf8'))
    return normalizeState(raw)
  } catch (error) {
    return emptyState()
  }
}

export function writeJsonAtomic(file, value) {
  const text = JSON.stringify(value, null, 2) + '\n'
  const dir = path.dirname(file)
  fs.mkdirSync(dir, { recursive: true })
  const tmp = file + '.' + process.pid + '.tmp'
  fs.writeFileSync(tmp, text, 'utf8')
  try {
    fs.renameSync(tmp, file)
  } catch (error) {
    // Windows can briefly lock a JSON file while another reader has it open.
    fs.writeFileSync(file, text, 'utf8')
    try { fs.rmSync(tmp, { force: true }) } catch (ignored) { /* ignore */ }
  }
}

export function installList(state) {
  const entries = Object.values(state.entries)
  return {
    version: 1,
    generatedAt: isoNow(),
    source: state.source,
    count: entries.length,
    repos: entries
      .slice()
      .sort((a, b) => String(a.repo.fullName || '').localeCompare(String(b.repo.fullName || '')))
      .map((entry) => ({
        fullName: entry.repo.fullName,
        url: entry.repo.url,
        description: entry.repo.description || '',
        language: entry.repo.language || '',
        stars: entry.repo.stars || 0,
        topics: entry.repo.topics || [],
        status: entry.status,
        fork: entry.fork ? entry.fork.fullName : null,
        commit: entry.commit ? entry.commit.sha : null,
        installPath: entry.install ? entry.install.path : null,
      })),
  }
}

export function writeState(home, state) {
  writeJsonAtomic(path.join(home, 'state.json'), state)
  writeJsonAtomic(path.join(home, 'install-list.json'), installList(state))
}

export function deriveStats(state) {
  const entries = Object.values(state.entries)
  const count = (status) => entries.filter((entry) => entry.status === status).length
  return {
    total: entries.length,
    discovered: count('discovered'),
    preparing: count('preparing'),
    pending: count('pending'),
    installing: count('installing'),
    installed: count('installed'),
    attention: count('attention'),
    ignored: count('ignored'),
    forks: entries.filter((entry) => entry.fork && entry.fork.fullName).length,
    commits: entries.filter((entry) => entry.commit && entry.commit.sha).length,
  }
}

export function snapshot(state, live = {}) {
  const entries = Object.values(state.entries).slice().sort((a, b) => {
    const ta = Date.parse(a.createdAt || '') || 0
    const tb = Date.parse(b.createdAt || '') || 0
    return tb - ta
  })
  return {
    version: state.version,
    viewer: state.viewer || '',
    source: state.source,
    target: state.target,
    settings: state.settings,
    scan: state.scan,
    stats: deriveStats(state),
    entries: entries.map((entry) => ({ ...entry })),
    activity: (state.activity || []).slice(0, 24),
    live,
    generatedAt: isoNow(),
  }
}

export function addActivity(state, kind, text, key = '') {
  const event = { id: isoNow() + '-' + Math.random().toString(36).slice(2, 7), at: isoNow(), kind, text, key }
  state.activity.unshift(event)
  if (state.activity.length > 80) state.activity.length = 80
  return event
}
