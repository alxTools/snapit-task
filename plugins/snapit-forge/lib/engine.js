// Forge engine: one serialized pipeline from starred repo → fork → overlay
// commit → pending → VPL8 clone. All mutations are persisted before moving on.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { runProcess, quoteSh } from './process.js'
import { GhClient, ForgeError, errorDetail, isRepoFullName } from './github.js'
import {
  resolveForgeHome, readState, writeState, snapshot, addActivity, isoNow, emptyState, normalizeState,
} from './store.js'

const PALETTES = [
  { id: 'acid', accent: '#C1FF4D', name: 'Acid Terminal' },
  { id: 'ice', accent: '#52E7F2', name: 'Ice Protocol' },
  { id: 'ember', accent: '#FF8A4C', name: 'Ember Shell' },
  { id: 'ultra', accent: '#B18CFF', name: 'Ultra Violet' },
  { id: 'pulse', accent: '#FF6FAE', name: 'Pulse Wire' },
]
const GLYPHS = ['λ', '⌁', '⟁', '◇', '⟠', '⌬', '✶', '⚡']

function sha1(value) { return crypto.createHash('sha1').update(String(value)).digest('hex') }
function workSlug(fullName) {
  const safe = fullName.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64)
  return safe + '-' + sha1(fullName).slice(0, 8)
}

function lastLines(text, max = 800) {
  return String(text || '').replace(/\r/g, '').trim().split('\n').filter((line) => line.trim()).slice(-4).join(' | ').slice(-max)
}

export function forgeProfile(repo) {
  const h = sha1(repo.fullName)
  const palette = PALETTES[parseInt(h.slice(0, 2), 16) % PALETTES.length]
  const glyph = GLYPHS[parseInt(h.slice(2, 4), 16) % GLYPHS.length]
  const words = String(repo.name || 'tool').replace(/[-_.]+/g, ' ').trim().split(/\s+/)
  const monogram = words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : String(repo.name || '??').slice(0, 2).toUpperCase()
  return {
    version: 1, generatedBy: 'SnapIt Forge', campaign: 'ARSENAL / CYBER OPS',
    callsign: repo.name, classification: repo.language || 'MULTI-STACK',
    glyph, monogram, palette,
    source: { fullName: repo.fullName, url: repo.url, license: repo.license || 'unspecified' },
    description: repo.description || '',
  }
}

// Write only the three fixed overlay files. A starred repository is untrusted
// input: `.snapit` or an overlay file must not be a symlink/special file that
// could redirect a write outside the disposable work clone.
function writeOverlay(dir, files) {
  const namespace = path.join(dir, '.snapit')
  let stat = null
  try { stat = fs.lstatSync(namespace) } catch (error) { if (error.code !== 'ENOENT') throw error }
  if (stat && (stat.isSymbolicLink() || !stat.isDirectory())) {
    throw new ForgeError('overlay-conflict', 'El repo ya tiene .snapit y no es un directorio seguro; no se modificó')
  }
  if (!stat) fs.mkdirSync(namespace, { recursive: true })
  for (const [relative, content] of Object.entries(files)) {
    const parts = relative.split('/')
    if (parts[0] !== '.snapit' || parts.length !== 2 || parts[1] === '.' || parts[1] === '..' || relative.includes('\\')) {
      throw new ForgeError('invalid-overlay', 'Ruta de overlay inválida: ' + relative)
    }
    const target = path.join(namespace, parts[1])
    let existing = null
    try { existing = fs.lstatSync(target) } catch (error) { if (error.code !== 'ENOENT') throw error }
    if (existing && (existing.isSymbolicLink() || !existing.isFile())) {
      throw new ForgeError('overlay-conflict', 'El archivo .snapit/' + parts[1] + ' no es un archivo regular; no se tocó')
    }
    fs.writeFileSync(target, content, 'utf8')
  }
}

function overlayFiles(entry, fork, viewer, now) {
  const repo = entry.repo
  const profile = forgeProfile(repo)
  const manifest = {
    version: 1, generatedBy: 'SnapIt Forge', generatedAt: now,
    source: { fullName: repo.fullName, url: repo.url, license: repo.license || '', defaultBranch: repo.defaultBranch },
    fork: { fullName: fork.fullName, url: fork.url, owner: viewer },
    target: { label: entry.__targetLabel || 'VPL8', installRoot: entry.__installRoot || '/opt/github-apps' },
    statusPath: ['discovered', 'preparing', 'pending', 'installing', 'installed'],
    rules: ['Star is discovery only', 'Fork before changing anything', 'Commit + push every adaptation', 'Pending is not installed', 'Clone only — never execute repository scripts'],
  }
  delete manifest.target.label
  manifest.target.label = entry.__targetLabel || 'VPL8'
  const guide = [
    '# ' + repo.name + ' · ficha de arsenal',
    '',
    '> Capa de identidad SnapIt Forge. No reemplaza la documentación upstream ni cambia su licencia.',
    '',
    '- Upstream: ' + repo.url,
    '- Cada operativa: ' + fork.url,
    '- Clasificación: `' + profile.classification + '` · ' + profile.palette.name + ' · ' + profile.glyph,
    '- Estado: preparado en fork; pendiente de despliegue explícito.',
    '',
    '## Señal',
    '',
    repo.description || 'Sin descripción upstream. Inspeccionar README antes de operar.',
    '',
    '## Arranque',
    '',
    'Consulta el README, los requisitos y las instrucciones de ejecución del upstream. Esta adaptación no instala dependencias, no configura secretos y no inicia servicios. En el destino el código se clona en `' + (entry.__installRoot || '/opt/github-apps') + '/' + repo.owner + '--' + repo.name + '`.',
    '',
    '## Flujo Forge',
    '',
    '1. Star detectada por el escáner de SnapIt.',
    '2. Fork propio creado o reutilizado (nunca se escribe en upstream).',
    '3. Overlay de identidad versionado en `.snapit/`.',
    '4. Commit y push al fork; la app queda PENDING en el arsenal.',
    '5. Despliegue explícito: clon del fork en VPL8 con HEAD verificado.',
    '',
    'Este archivo es informativo: no ejecutes comandos de repositorios no revisados.',
    '',
  ].join('\n')
  return {
    '.snapit/forge.json': JSON.stringify(manifest, null, 2) + '\n',
    '.snapit/arsenal-profile.json': JSON.stringify(profile, null, 2) + '\n',
    '.snapit/OPERATOR.md': guide,
  }
}

export class ForgeEngine {
  constructor(options = {}) {
    this.home = resolveForgeHome(options.home)
    this.workDir = path.join(this.home, 'work')
    this.gh = options.gh || new GhClient()
    this.run = options.run || runProcess
    this.now = options.now || (() => Date.now())
    this.logger = options.logger || console
    const cfg = options.config || {}
    this.config = {
      targetLabel: typeof cfg.targetLabel === 'string' && cfg.targetLabel.trim() ? cfg.targetLabel.trim() : 'VPL8',
      sshHost: typeof cfg.sshHost === 'string' ? cfg.sshHost.trim() : 'root@vpl8.tailbc2747.ts.net',
      installRoot: typeof cfg.installRoot === 'string' && cfg.installRoot.trim() ? cfg.installRoot.trim() : '/opt/github-apps',
      scanIntervalSeconds: Math.max(30, Number(cfg.scanIntervalSeconds) || 300),
    }
    this._fresh = !fs.existsSync(path.join(this.home, 'state.json'))
    this.state = this._fresh ? emptyState(this.now()) : readState(this.home)
    if (this._fresh && cfg.autoPrepare === true) this.state.settings.autoPrepare = true
    this._serial = Promise.resolve()
    this._working = new Set()
    this._flushing = null
    this._started = false
    this._stopping = false
    this._timer = null
    this.scanning = false
  }

  _exclusive(task) {
    const previous = this._serial
    let release
    this._serial = new Promise((resolve) => { release = resolve })
    return previous.then(task).finally(release)
  }

  _persist() {
    this.state.updatedAt = isoNow(this.now())
    writeState(this.home, this.state)
  }

  _configureState() {
    this.state.target = { label: this.config.targetLabel, sshHost: this.config.sshHost, installRoot: this.config.installRoot }
    this.state.version = 1
  }

  async _initialize() {
    if (this._initialized) return
    this._configureState()
    this._persist()
    this._initialized = true
  }

  getState() {
    return snapshot(this.state, { scanning: this.scanning, working: Array.from(this._working), intervalSeconds: this.config.scanIntervalSeconds, home: this.home })
  }

  async start() {
    if (this._started) return this.getState()
    this._started = true
    this._stopping = false
    await this._exclusive(() => this._initialize())
    this._tick()
    return this.getState()
  }

  stop() {
    this._stopping = true
    if (this._timer) clearTimeout(this._timer)
    this._timer = null
  }

  _tick() {
    if (this._stopping) return
    const run = async () => {
      try { await this.scan() } catch (error) { this.logger.warn?.('[snapit-forge] scan tick:', errorDetail(error)) }
      if (this._stopping) return
      this._timer = setTimeout(run, this.config.scanIntervalSeconds * 1000)
      this._timer.unref?.()
    }
    run()
  }

  _scanStep() {
    // wrapped by scan(), runs inside the serial queue
    return this._exclusive(async () => {
      this.scanning = true
      this.state.scan.lastAttemptAt = isoNow(this.now())
      try {
        const login = await this.gh.viewer()
        const starred = await this.gh.listStarred()
        const now = this.now()
        const present = new Set()
        let added = 0
        let removed = 0
        this.state.viewer = login
        this.state.source.login = login
        this.state.source.kind = 'github-stars'
        for (const repo of starred) {
          if (!repo || !isRepoFullName(repo.fullName)) continue
          present.add(repo.fullName)
          const entry = this.state.entries[repo.fullName]
          if (entry) {
            entry.repo = { ...repo }
            entry.profile = forgeProfile(repo)
            if (entry.starred === false) { entry.starred = true; entry.updatedAt = isoNow(now) }
          } else {
            this.state.entries[repo.fullName] = {
              key: repo.fullName, repo, profile: forgeProfile(repo), status: 'discovered', starred: true,
              createdAt: isoNow(now - added), updatedAt: isoNow(now),
              autoEligible: this.state.settings.autoPrepare === true,
            }
            added += 1
          }
        }
        for (const [key, entry] of Object.entries(this.state.entries)) {
          if (present.has(key) || entry.starred === false) continue
          if (entry.status === 'discovered' && !entry.fork && !entry.commit) {
            delete this.state.entries[key]
            removed += 1
          } else {
            entry.starred = false
            entry.autoEligible = false
            entry.updatedAt = isoNow(now)
          }
        }
        this.state.scan.ok = true
        this.state.scan.lastScanAt = isoNow(now)
        this.state.scan.count = starred.length
        this.state.scan.error = ''
        this.state.scan.consecutiveFailures = 0
        if (added > 0) addActivity(this.state, 'scan', added + ' nueva' + (added === 1 ? '' : 's') + ' star' + (added === 1 ? '' : 's') + ' en el radar', '')
        this._persist()
      } catch (error) {
        this.state.scan.ok = false
        this.state.scan.error = errorDetail(error)
        this.state.scan.consecutiveFailures = (this.state.scan.consecutiveFailures || 0) + 1
        addActivity(this.state, 'error', 'Escaneo fallido: ' + this.state.scan.error, '')
        this._persist()
      } finally {
        this.scanning = false
      }
      return added
    })
  }

  async scan() {
    await this._exclusive(() => this._initialize())
    let added = 0
    try { added = await this._scanStep() } catch (error) { /* _scanStep persists its own failures */ }
    if (this.state.settings.autoPrepare) await this._flushAuto()
    return this.getState()
  }

  async _flushAuto() {
    if (this._flushing) return this._flushing
    const task = (async () => {
      if (!this.state.settings.autoPrepare) return
      const eligible = Object.values(this.state.entries).filter((entry) => entry.status === 'discovered' && entry.autoEligible).map((entry) => entry.key)
      for (const key of eligible) {
        if (!this.state.settings.autoPrepare) break
        await this.prepare(key, { automatic: true })
      }
    })()
    this._flushing = task
    try { await task } finally { if (this._flushing === task) this._flushing = null }
  }

  _entry(fullName) {
    if (!isRepoFullName(fullName)) throw new ForgeError('invalid-repo', 'Repositorio inválido')
    const entry = this.state.entries[fullName]
    if (!entry) throw new ForgeError('not-found', 'Ese repo no está en el radar actual: ' + fullName)
    return entry
  }

  async setAutoPrepare(enabled) {
    return this._exclusive(async () => {
      await this._initialize()
      const next = enabled === true
      if (this.state.settings.autoPrepare !== next) {
        this.state.settings.autoPrepare = next
        addActivity(this.state, 'setting', next ? 'AUTO-FORGE activado: solo las nuevas stars de los próximos escaneos se prepararán solas.' : 'AUTO-FORGE en pausa. Nada se pierde.', '')
        if (!next) {
          for (const entry of Object.values(this.state.entries)) if (entry.status === 'discovered') entry.autoEligible = false
        }
        this._persist()
      }
      return this.getState()
    })
  }

  async prepare(fullName, options = {}) {
    return this._exclusive(async () => {
      await this._initialize()
      const entry = this._entry(fullName)
      if (entry.status === 'pending' || entry.status === 'installed' || entry.status === 'installing') return this.getState()
      this._working.add(fullName)
      entry.status = 'preparing'
      entry.autoEligible = false
      entry.updatedAt = isoNow(this.now())
      entry.lastError = ''
      entry.lastErrorCode = ''
      this._persist()
      try {
        const now = isoNow(this.now())
        const fork = await this.gh.ensureFork(entry.repo)
        entry.fork = { fullName: fork.fullName, url: fork.url, defaultBranch: fork.defaultBranch || entry.repo.defaultBranch || 'main' }
        entry.updatedAt = isoNow(this.now())
        this._persist()
        addActivity(this.state, 'fork', 'Fork ' + (fork.reused ? 'reutilizado' : 'creado') + ': ' + fork.fullName, fullName)
        const dir = path.join(this.workDir, workSlug(fullName))
        const forkUrl = 'https://github.com/' + fork.fullName + '.git'
        fs.mkdirSync(this.workDir, { recursive: true })
        fs.rmSync(dir, { recursive: true, force: true })
        const branch = fork.defaultBranch || entry.repo.defaultBranch || 'main'
        await this._git(['clone', '--depth', '1', '--branch=' + branch, forkUrl, dir], 'clone-failed', 'No se pudo clonar tu fork')
        writeOverlay(dir, overlayFiles({ ...entry, __targetLabel: this.config.targetLabel, __installRoot: this.config.installRoot }, fork, this.state.viewer, now))
        await this._git(['-C', dir, 'add', '--', '.snapit/forge.json', '.snapit/arsenal-profile.json', '.snapit/OPERATOR.md'], 'git-add-failed', 'No se pudo preparar el cambio')
        const message = 'chore(forge): prepara ' + entry.repo.name + ' para el arsenal'
        await this._git(['-C', dir, 'commit', '-m', message], 'git-commit-failed', 'No se pudo crear el commit del overlay')
        const sha = (await this._git(['-C', dir, 'rev-parse', 'HEAD'], 'git-rev-parse-failed', 'No se pudo leer el commit')).trim()
        if (!/^[0-9a-f]{40}$/.test(sha)) throw new ForgeError('git-rev-parse-failed', 'SHA inválido tras el commit')
        await this._git(['-C', dir, 'push', 'origin', 'HEAD:' + branch], 'git-push-failed', 'No se pudo hacer push a tu fork. Se conserva el fork y puedes reintentar.')
        const at = isoNow(this.now())
        entry.commit = { sha, url: 'https://github.com/' + fork.fullName + '/commit/' + sha, message, at }
        entry.status = 'pending'
        entry.preparedAt = at
        entry.installedAt = undefined
        entry.lastError = ''
        entry.lastErrorCode = ''
        entry.updatedAt = at
        addActivity(this.state, 'commit', 'Commit listo en ' + fork.fullName + ' · ' + sha.slice(0, 7) + '. En PENDING.', fullName)
        this._persist()
      } catch (error) {
        entry.status = 'attention'
        entry.lastError = errorDetail(error)
        entry.lastErrorCode = error && error.code ? String(error.code) : 'prepare-failed'
        entry.updatedAt = isoNow(this.now())
        addActivity(this.state, 'error', 'Atención en ' + fullName + ': ' + entry.lastError, fullName)
        this._persist()
      } finally {
        this._working.delete(fullName)
      }
      return this.getState()
    })
  }

  async _git(args, code, fallback, options = {}) {
    const res = await this.run('git', args, { timeoutMs: 180000, env: { GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', GH_PROMPT_DISABLED: '1' } })
    if (res.code === 0 && !res.timedOut) return res.stdout || ''
    if (options.allowFailure) return ''
    const detail = lastLines(res.stderr || res.stdout)
    throw new ForgeError(code, (res.timedOut ? 'Tiempo de espera agotado. ' : '') + (detail || fallback))
  }

  async install(fullName) {
    return this._exclusive(async () => {
      await this._initialize()
      const entry = this._entry(fullName)
      if (entry.status === 'installing') return this.getState()
      if (entry.status === 'installed') return this.getState()
      if (!entry.commit || !entry.commit.sha || !entry.fork) throw new ForgeError('not-prepared', 'Primero prepara el fork y su commit; después despliega.')
      if (!this.config.sshHost) throw new ForgeError('no-target', 'Configura sshHost para el destino VPL8')
      if (!/^[A-Za-z0-9_.@:-]+$/.test(this.config.sshHost) || this.config.sshHost.startsWith('-')) throw new ForgeError('invalid-target', 'sshHost inválido')
      if (!this.config.installRoot.startsWith('/') || /[\r\n]/.test(this.config.installRoot)) throw new ForgeError('invalid-target', 'installRoot debe ser una ruta absoluta POSIX')
      this._working.add(fullName)
      entry.status = 'installing'
      entry.lastError = ''
      entry.lastErrorCode = ''
      entry.updatedAt = isoNow(this.now())
      this._persist()
      try {
        const name = entry.repo.name
        if (!name || name === '.' || name === '..') throw new ForgeError('invalid-repo', 'Nombre de repo inválido')
        const root = this.config.installRoot.replace(/\/+$/, '') || '/'
        // Namespace by owner: two different starred repos can share a name,
        // and an existing /opt/github-apps/<name> may belong to something else.
        const dest = path.posix.join(root, entry.repo.owner + '--' + name)
        const url = 'https://github.com/' + entry.fork.fullName + '.git'
        const sha = entry.commit.sha
        const script = [
          'set -eu',
          'url=' + quoteSh(url),
          'sha=' + quoteSh(sha),
          'root=' + quoteSh(root),
          'dest=' + quoteSh(dest),
          'if [ -e "$dest" ]; then',
          '  if [ ! -d "$dest/.git" ]; then echo "FORGE_PATH_CONFLICT: $dest existe y no es un clon git" >&2; exit 32; fi',
          '  origin=$(git -C "$dest" remote get-url origin 2>/dev/null || true)',
          '  if [ "$origin" != "$url" ] && [ "$origin" != "$url.git" ]; then echo "FORGE_PATH_CONFLICT: $dest no pertenece a tu fork ($origin)" >&2; exit 32; fi',
          '  if [ -n "$(git -C "$dest" status --porcelain 2>/dev/null)" ]; then echo "FORGE_DIRTY_TREE: $dest tiene cambios locales; no se tocó" >&2; exit 33; fi',
          'else',
          '  mkdir -p "$root"',
          '  git clone --no-tags --no-checkout "$url" "$dest" >/dev/null 2>&1 || { echo "FORGE_CLONE_FAILED: no se pudo clonar el fork en $dest" >&2; exit 34; }',
          'fi',
          'git -C "$dest" fetch --depth=1 origin "$sha" >/dev/null 2>&1 || git -C "$dest" fetch origin >/dev/null 2>&1 || { echo "FORGE_FETCH_FAILED: commit $sha no disponible en el fork" >&2; exit 35; }',
          'git -C "$dest" checkout --detach --force "$sha" >/dev/null 2>&1 || { echo "FORGE_CHECKOUT_FAILED: $sha" >&2; exit 35; }',
          'head=$(git -C "$dest" rev-parse HEAD)',
          'if [ "$head" != "$sha" ]; then echo "FORGE_VERIFY_FAILED: HEAD $head != $sha" >&2; exit 36; fi',
          'printf "FORGE_OK %s %s\n" "$head" "$dest"',
        ].join('\n')
        const res = await this.run('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', this.config.sshHost, 'bash -lc ' + quoteSh(script)], { timeoutMs: 240000 })
        if (res.timedOut) throw new ForgeError('install-timeout', 'VPL8 no respondió a tiempo; se puede reintentar')
        if (res.code !== 0) throw new ForgeError('install-failed', lastLines(res.stderr || res.stdout) || ('ssh code ' + res.code))
        const okLine = String(res.stdout || '').split(/\r?\n/).reverse().find((line) => line.startsWith('FORGE_OK '))
        if (!okLine) throw new ForgeError('install-verify-failed', 'VPL8 no confirmó HEAD=' + sha)
        const parts = okLine.trim().split(/\s+/)
        if (parts[1] !== sha) throw new ForgeError('install-verify-failed', 'HEAD remoto no coincide: ' + parts[1])
        const at = isoNow(this.now())
        entry.install = { label: this.config.targetLabel, host: this.config.sshHost, path: parts[2] || dest, sha, at, mode: 'code-only / detached HEAD', url }
        entry.status = 'installed'
        entry.installedAt = at
        entry.lastError = ''
        entry.lastErrorCode = ''
        entry.updatedAt = at
        addActivity(this.state, 'install', 'Desplegado en ' + this.config.targetLabel + ': ' + entry.install.path + ' @ ' + sha.slice(0, 7), fullName)
        this._persist()
      } catch (error) {
        entry.status = 'attention'
        entry.lastError = errorDetail(error)
        entry.lastErrorCode = error && error.code ? String(error.code) : 'install-failed'
        entry.updatedAt = isoNow(this.now())
        addActivity(this.state, 'error', 'Atención al desplegar ' + fullName + ': ' + entry.lastError, fullName)
        this._persist()
      } finally {
        this._working.delete(fullName)
      }
      return this.getState()
    })
  }
}
