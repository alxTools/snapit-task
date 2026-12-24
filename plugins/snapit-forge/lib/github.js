// GitHub boundary for Forge. Uses the already-authenticated `gh` CLI, never
// stores tokens and never runs a repository's code.
import { runProcess, firstLine } from './process.js'

export class ForgeError extends Error {
  constructor(code, detail = '') {
    super(detail || code)
    this.name = 'ForgeError'
    this.code = code
    this.detail = String(detail || '')
  }
}

export function errorDetail(error, max = 900) {
  if (!error) return 'unknown-error'
  const text = String(error.detail || error.message || error)
  return text.slice(0, max)
}

function apiError(res, args) {
  const detail = firstLine(res.stderr || res.stdout || '', 800) || ('gh exited with code ' + res.code)
  return new ForgeError('gh-failed', detail)
}

export function isRepoFullName(value) {
  if (typeof value !== 'string' || value.length > 140 || value.includes('..')) return false
  const parts = value.split('/')
  if (parts.length !== 2) return false
  const [owner, name] = parts
  // Values from GitHub are untrusted input. Owner can never start with '-' or '.',
  // and repo-name path tokens must never be '.' or '..'.
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(owner) && /^[A-Za-z0-9_.-]+$/.test(name) && name !== '.' && name !== '..'
}

export function normalizeStar(raw) {
  if (!raw || typeof raw !== 'object' || !isRepoFullName(raw.full_name)) return null
  // Do not trust redundant fields: owner/name used in API calls and paths are
  // derived from the already-validated full_name, not from raw.owner/raw.name.
  const [owner, name] = raw.full_name.split('/')
  const license = raw.license && typeof raw.license === 'object' ? raw.license : {}
  return {
    fullName: raw.full_name,
    owner,
    name,
    description: typeof raw.description === 'string' ? raw.description.slice(0, 800) : '',
    url: typeof raw.html_url === 'string' ? raw.html_url : 'https://github.com/' + raw.full_name,
    homepage: typeof raw.homepage === 'string' ? raw.homepage : '',
    language: typeof raw.language === 'string' ? raw.language : '',
    stars: Number.isFinite(raw.stargazers_count) ? raw.stargazers_count : 0,
    forks: Number.isFinite(raw.forks_count) ? raw.forks_count : 0,
    topics: Array.isArray(raw.topics) ? raw.topics.filter((t) => typeof t === 'string').slice(0, 12) : [],
    license: typeof license.spdx_id === 'string' ? license.spdx_id : '',
    defaultBranch: typeof raw.default_branch === 'string' ? raw.default_branch : 'main',
    archived: raw.archived === true || raw.disabled === true,
    isFork: raw.fork === true,
    sizeKb: Number.isFinite(raw.size) ? raw.size : 0,
    pushedAt: raw.pushed_at || null,
    updatedAt: raw.updated_at || null,
  }
}

export function normalizeFork(raw) {
  const name = raw && typeof raw.full_name === 'string' ? raw.full_name : ''
  if (!isRepoFullName(name)) return null
  return {
    fullName: name,
    url: typeof raw.html_url === 'string' ? raw.html_url : 'https://github.com/' + name,
    defaultBranch: typeof raw.default_branch === 'string' ? raw.default_branch : 'main',
    parent: raw.parent && typeof raw.parent.full_name === 'string' ? raw.parent.full_name : '',
    isFork: raw.fork === true,
  }
}

export class GhClient {
  constructor(options = {}) {
    this.run = options.run || runProcess
    this.sleep = options.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
    this.viewerLogin = ''
    this.timeoutMs = options.timeoutMs || 120000
  }

  async exec(args, options = {}) {
    const res = await this.run('gh', args, {
      timeoutMs: options.timeoutMs || this.timeoutMs,
      env: { GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', NO_COLOR: '1', GIT_TERMINAL_PROMPT: '0' },
    })
    if (res.code !== 0 || res.timedOut) throw apiError(res, args)
    return String(res.stdout || '').trim()
  }

  async viewer() {
    if (this.viewerLogin) return this.viewerLogin
    const login = (await this.exec(['api', 'user', '--jq', '.login'])).trim()
    if (!/^[A-Za-z0-9-]{1,39}$/.test(login)) throw new ForgeError('gh-not-authenticated', 'No se pudo resolver el usuario autenticado de gh')
    this.viewerLogin = login
    return login
  }

  async listStarred() {
    const raw = await this.exec(['api', '--paginate', '--slurp', 'user/starred?per_page=100'], { timeoutMs: 120000 })
    let pages
    try { pages = JSON.parse(raw) } catch (error) { throw new ForgeError('gh-invalid-response', 'GitHub devolvió JSON inválido al listar stars') }
    const flat = []
    if (Array.isArray(pages)) {
      for (const page of pages) {
        if (Array.isArray(page)) flat.push(...page)
        else if (page && typeof page === 'object') flat.push(page)
      }
    }
    const seen = new Set()
    const repos = []
    for (const item of flat) {
      const repo = normalizeStar(item)
      if (!repo || seen.has(repo.fullName)) continue
      seen.add(repo.fullName)
      repos.push(repo)
    }
    return repos
  }

  async tryRepo(fullName) {
    try {
      const raw = await this.exec(['api', 'repos/' + fullName])
      try { return JSON.parse(raw) } catch (error) { throw new ForgeError('gh-invalid-response', 'Repo JSON inválido: ' + fullName) }
    } catch (error) {
      if (error instanceof ForgeError && /HTTP 404|Not Found|status 404/i.test(error.detail)) return null
      throw error
    }
  }

  // A fork is mandatory before touching anything. If the authenticated user
  // already owns a real fork of this exact upstream, reuse it. A same-name repo
  // from another upstream is a conflict, never something to overwrite.
  async ensureFork(repo) {
    if (!repo || !isRepoFullName(repo.fullName)) throw new ForgeError('invalid-repo', 'fullName inválido')
    const login = await this.viewer()
    if (String(repo.owner).toLowerCase() === login.toLowerCase()) {
      throw new ForgeError('cannot-fork-own', 'GitHub no permite crear un fork de un repo propio (' + repo.fullName + '). Queda en atención; no se modificó el original.')
    }
    const target = login + '/' + repo.name
    const existing = await this.tryRepo(target)
    if (existing) {
      const parent = existing.parent && typeof existing.parent.full_name === 'string' ? existing.parent.full_name : ''
      if (existing.fork === true && parent.toLowerCase() === repo.fullName.toLowerCase()) {
        const normalized = normalizeFork(existing)
        if (normalized) return { ...normalized, reused: true }
      }
      throw new ForgeError('fork-name-conflict', 'Ya existe ' + target + ' y no es un fork de ' + repo.fullName + '. Se detiene para no tocar ese repo.')
    }
    try {
      await this.exec(['api', '--method', 'POST', 'repos/' + repo.owner + '/' + repo.name + '/forks'])
    } catch (error) {
      // A race with a previous attempt may have created the fork between our
      // GET and POST. Only treat that as recoverable after re-reading it.
      const again = await this.tryRepo(target).catch(() => null)
      if (again && again.fork === true) {
        const parent = again.parent && again.parent.full_name
        if (parent && parent.toLowerCase() === repo.fullName.toLowerCase()) return normalizeFork(again)
      }
      throw error
    }
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const created = await this.tryRepo(target).catch(() => null)
      if (created) {
        const parent = created.parent && typeof created.parent.full_name === 'string' ? created.parent.full_name : ''
        if (created.fork === true && parent.toLowerCase() === repo.fullName.toLowerCase()) return normalizeFork(created)
        throw new ForgeError('fork-name-conflict', 'El fork ' + target + ' no apunta a ' + repo.fullName)
      }
      await this.sleep(1500)
    }
    throw new ForgeError('fork-timeout', 'GitHub todavía no publicó el fork ' + target + '; reintenta en unos segundos')
  }
}
