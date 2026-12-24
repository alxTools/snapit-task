// Shared test doubles for the Forge engine. No network, no git, no SSH.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ForgeEngine } from '../lib/engine.js'

export const OK_SHA = 'f'.repeat(40)
export const SECOND_SHA = 'e'.repeat(40)

export function ok(stdout = '') { return { code: 0, stdout, stderr: '', timedOut: false, truncated: false } }
export function fail(stderr = 'boom', code = 1, extra = {}) { return { code, stdout: '', stderr, timedOut: false, truncated: false, ...extra } }

export function tempHome(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapit-forge-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

export function star(fullName, extra = {}) {
  const [owner, name] = fullName.split('/')
  return {
    fullName, owner, name, url: 'https://github.com/' + fullName,
    description: extra.description ?? 'Herramienta de prueba para el arsenal.',
    homepage: '', language: extra.language ?? 'TypeScript', stars: extra.stars ?? 42,
    forks: 3, topics: extra.topics ?? ['security', 'cli'], license: extra.license ?? 'MIT',
    defaultBranch: extra.defaultBranch ?? 'main', archived: false, isFork: false,
    sizeKb: extra.sizeKb ?? 123, pushedAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z',
  }
}

export class FakeGh {
  constructor(initial = []) {
    this.viewerName = 'alxTools'
    this.starred = initial.slice()
    this.forkCalls = []
    this.listCalls = 0
    this.failList = null
    this.forkImpl = null
  }
  async viewer() { return this.viewerName }
  async listStarred() {
    this.listCalls += 1
    if (this.failList) throw this.failList
    return this.starred.slice()
  }
  async ensureFork(repo) {
    this.forkCalls.push(repo.fullName)
    if (this.forkImpl) return this.forkImpl(repo)
    return { fullName: this.viewerName + '/' + repo.name, url: 'https://github.com/' + this.viewerName + '/' + repo.name, defaultBranch: 'main', reused: false }
  }
}

export function fakeRunner() {
  const runner = {
    calls: [], sha: OK_SHA, sshSha: null, sshCode: 0, sshPath: '/opt/github-apps/octo--demo', sshStdout: '',
    gitOverrides: new Map(),
    async run(command, args, options = {}) {
      runner.calls.push({ command, args: args.slice(), options })
      if (command === 'ssh') {
        if (runner.sshCode !== 0) return fail('FORGE_CLONE_FAILED: fallo simulado', runner.sshCode)
        if (runner.sshStdout) return ok(runner.sshStdout)
        return ok('FORGE_OK ' + (runner.sshSha || runner.sha) + ' ' + runner.sshPath + '\n')
      }
      for (const [needle, response] of runner.gitOverrides) {
        if (args.includes(needle)) return typeof response === 'function' ? response(args) : response
      }
      if (args[0] === 'clone') {
        // Simulate a successful checkout directory so the engine can write its overlay.
        fs.mkdirSync(args[args.length - 1], { recursive: true })
        return ok('')
      }
      if (args.includes('rev-parse')) return ok(runner.sha + '\n')
      return ok('')
    },
  }
  return runner
}

export function makeEngine(t, options = {}) {
  const home = options.home || tempHome(t)
  const gh = options.gh || new FakeGh(options.starred || [star('octo/demo')])
  const runner = options.runner || fakeRunner()
  const engine = new ForgeEngine({ home, gh, run: runner.run, logger: { warn() {}, info() {}, error() {} }, ...(options.engine || {}) })
  t.after(() => engine.stop())
  return { engine, home, gh, runner }
}

export function gitCalls(runner) { return runner.calls.filter((call) => call.command === 'git') }
export function sshCalls(runner) { return runner.calls.filter((call) => call.command === 'ssh') }
export function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')) }
