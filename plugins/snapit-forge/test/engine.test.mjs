import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ForgeError } from '../lib/github.js'
import { readState, installList } from '../lib/store.js'
import { makeEngine, FakeGh, star, fakeRunner, OK_SHA, SECOND_SHA, tempHome, gitCalls, sshCalls, ok, fail } from './helpers.mjs'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function waitFor(predicate, ms = 3000) {
  const started = Date.now()
  while (Date.now() - started < ms) {
    if (await predicate()) return
    await sleep(10)
  }
  throw new Error('waitFor timed out')
}

test('start runs a first scan and arms the periodic timer; stop clears it', async (t) => {
  const gh = new FakeGh([star('octo/demo'), star('octo/kit', { language: 'Go' })])
  const { engine } = makeEngine(t, { gh })
  await engine.start()
  await waitFor(() => engine.getState().live.scanning === false && engine.state.scan.ok === true)
  assert.equal(gh.listCalls, 1)
  assert.equal(engine.getState().stats.discovered, 2)
  assert.ok(engine._timer, 'the next scan should be scheduled')
  assert.equal(engine.config.scanIntervalSeconds, 300)
  await engine.start()
  await sleep(30)
  assert.equal(gh.listCalls, 1, 'start is idempotent while already started')
  engine.stop()
  assert.equal(engine._timer, null)
})

test('default scan discovers stars, writes state + install list, and never forks automatically', async (t) => {
  const gh = new FakeGh([star('octo/demo'), star('octo/kit')])
  const { engine, home, runner } = makeEngine(t, { gh, engine: { now: () => 1700000000000 } })
  const view = await engine.scan()
  assert.equal(view.stats.total, 2)
  assert.equal(view.settings.autoPrepare, false)
  assert.equal(view.scan.ok, true)
  assert.equal(view.scan.count, 2)
  assert.equal(view.source.login, 'alxTools')
  assert.equal(gh.forkCalls.length, 0)
  assert.equal(gitCalls(runner).length, 0)
  const disk = readState(home)
  assert.equal(Object.keys(disk.entries).length, 2)
  assert.equal(disk.entries['octo/demo'].status, 'discovered')
  const list = JSON.parse(fs.readFileSync(path.join(home, 'install-list.json'), 'utf8'))
  assert.equal(list.count, 2)
  assert.equal(view.stats.pending, 0)
})

test('scan tracks metadata, removes untouched unstarred discoveries and preserves work in progress', async (t) => {
  const gh = new FakeGh([star('octo/demo', { description: 'old' }), star('octo/keep')])
  const { engine, runner } = makeEngine(t, { gh })
  await engine.scan()
  await engine.prepare('octo/demo')
  assert.equal(engine.state.entries['octo/demo'].status, 'pending')
  gh.starred = [star('octo/keep'), star('octo/fresh')]
  await engine.scan()
  assert.equal(engine.state.entries['octo/demo'].status, 'pending')
  assert.equal(engine.state.entries['octo/demo'].starred, false)
  assert.equal(engine.state.entries['octo/keep'].starred, true)
  assert.equal(engine.state.entries['octo/fresh'].status, 'discovered')
  gh.starred = []
  await engine.scan()
  assert.equal(engine.state.entries['octo/keep'], undefined)
  assert.equal(engine.state.entries['octo/fresh'], undefined)
  assert.equal(engine.state.entries['octo/demo'].status, 'pending', 'forked work is never discarded because of an unstar')
  assert.equal(engine.state.entries['octo/demo'].starred, false)
})

test('a scanner failure is persisted and surfaced; the next good scan recovers', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine } = makeEngine(t, { gh })
  await engine.scan()
  const before = engine.state.entries['octo/demo']
  gh.failList = new ForgeError('gh-failed', 'HTTP 503 service unavailable')
  const failed = await engine.scan()
  assert.equal(failed.scan.ok, false)
  assert.match(failed.scan.error, /503/)
  assert.equal(failed.scan.consecutiveFailures, 1)
  assert.equal(failed.entries.length, 1)
  assert.equal(engine.state.entries['octo/demo'].status, 'discovered')
  assert.ok(before)
  assert.equal(engine.getState().live.scanning, false)
  assert.ok(failed.activity.some((item) => item.kind === 'error' && item.text.includes('503')))
  gh.failList = null
  const recovered = await engine.scan()
  assert.equal(recovered.scan.ok, true)
  assert.equal(recovered.scan.consecutiveFailures, 0)
  assert.equal(recovered.scan.error, '')
})

test('enabling AUTO-FORGE never turns the existing backlog into auto work; only a future new star is prepared', async (t) => {
  const gh = new FakeGh([star('octo/old-one'), star('octo/old-two')])
  const { engine, runner } = makeEngine(t, { gh })
  await engine.scan()
  let view = await engine.setAutoPrepare(true)
  assert.equal(view.settings.autoPrepare, true)
  assert.equal(view.stats.forks, 0)
  assert.equal(gh.forkCalls.length, 0)
  assert.equal(view.entries.every((entry) => entry.autoEligible === false), true)
  gh.starred.push(star('octo/brand-new'))
  view = await engine.scan()
  assert.equal(gh.forkCalls.length, 1)
  assert.equal(gh.forkCalls[0], 'octo/brand-new')
  assert.equal(view.entries.find((entry) => entry.key === 'octo/brand-new').status, 'pending')
  assert.equal(view.entries.find((entry) => entry.key === 'octo/old-one').status, 'discovered')
  assert.equal(view.entries.find((entry) => entry.key === 'octo/old-two').status, 'discovered')
  assert.ok(gitCalls(runner).length > 0)
  // Disabling stops automatic preparation and clears only pending auto eligibility.
  await engine.setAutoPrepare(false)
  gh.starred.push(star('octo/later'))
  view = await engine.scan()
  assert.equal(view.entries.find((entry) => entry.key === 'octo/later').status, 'discovered')
  assert.equal(gh.forkCalls.length, 1)
})

test('prepare is serialized, clones the fork, writes the identity overlay, commits, pushes, then marks pending', async (t) => {
  const gh = new FakeGh([star('octo/demo', { description: 'Demo security CLI', topics: ['security'] })])
  const { engine, home, runner } = makeEngine(t, { gh })
  await engine.scan()
  const [first, second] = await Promise.all([engine.prepare('octo/demo'), engine.prepare('octo/demo')])
  assert.equal(first.entries[0].status, 'pending')
  assert.equal(second.entries[0].status, 'pending')
  const entry = engine.state.entries['octo/demo']
  assert.deepEqual(entry.fork, { fullName: 'alxTools/demo', url: 'https://github.com/alxTools/demo', defaultBranch: 'main' })
  assert.equal(entry.commit.sha, OK_SHA)
  assert.equal(entry.commit.url, 'https://github.com/alxTools/demo/commit/' + OK_SHA)
  assert.equal(entry.commit.message, 'chore(forge): prepara demo para el arsenal')
  assert.ok(entry.preparedAt)
  assert.equal(entry.install, undefined)
  assert.equal(gh.forkCalls.length, 1, 'second queued prepare must no-op after the first made it pending')
  assert.equal(engine.getState().live.working.length, 0)
  const git = gitCalls(runner)
  assert.equal(git.length, 5)
  assert.deepEqual(git[0].args.slice(0, 4), ['clone', '--depth', '1', '--branch=main'])
  assert.equal(git[0].args[4], 'https://github.com/alxTools/demo.git')
  assert.equal(path.basename(git[0].args[5]).startsWith('octo_demo-'), true)
  assert.deepEqual(git[1].args.slice(0, 4), ['-C', git[0].args[5], 'add', '--'])
  assert.equal(git[2].args.includes('commit'), true)
  assert.equal(git[3].args.includes('rev-parse'), true)
  assert.deepEqual(git[4].args.slice(-2), ['origin', 'HEAD:main'])
  for (const call of git) assert.equal(call.options.env.GIT_TERMINAL_PROMPT, '0')
  const cloneDir = git[0].args[5]
  const manifest = JSON.parse(fs.readFileSync(path.join(cloneDir, '.snapit', 'forge.json'), 'utf8'))
  assert.equal(manifest.source.fullName, 'octo/demo')
  assert.equal(manifest.fork.fullName, 'alxTools/demo')
  assert.equal(manifest.target.label, 'VPL8')
  assert.equal(manifest.target.installRoot, '/opt/github-apps')
  assert.ok(manifest.rules.includes('Fork before changing anything'))
  const profile = JSON.parse(fs.readFileSync(path.join(cloneDir, '.snapit', 'arsenal-profile.json'), 'utf8'))
  assert.equal(profile.callsign, 'demo')
  assert.equal(profile.campaign, 'ARSENAL / CYBER OPS')
  assert.equal(profile.source.fullName, 'octo/demo')
  assert.equal(profile.source.license, 'MIT')
  assert.deepEqual(profile, entry.profile)
  const guide = fs.readFileSync(path.join(cloneDir, '.snapit', 'OPERATOR.md'), 'utf8')
  assert.match(guide, /No reemplaza la documentación upstream/)
  assert.match(guide, /no inicia servicios/)
  assert.match(guide, /github.com\/alxTools\/demo/)
  assert.match(guide, /octo--demo/)
  const diskList = installList(readState(home))
  assert.equal(diskList.repos[0].status, 'pending')
  assert.equal(diskList.repos[0].commit, OK_SHA)
  const noop = await engine.prepare('octo/demo')
  assert.equal(noop.stats.pending, 1)
  assert.equal(gh.forkCalls.length, 1)
  assert.equal(gitCalls(runner).length, 5)
})

test('an existing .snapit file in an untrusted repo is never overwritten', async (t) => {
  const runner = fakeRunner()
  runner.gitOverrides.set('clone', (args) => {
    const dir = args[args.length - 1]
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, '.snapit'), 'upstream owns this file')
    return ok('')
  })
  const { engine } = makeEngine(t, { runner })
  await engine.scan()
  await engine.prepare('octo/demo')
  const entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'attention')
  assert.equal(entry.lastErrorCode, 'overlay-conflict')
  assert.equal(entry.commit, undefined)
  const git = gitCalls(runner)
  assert.equal(git.length, 1, 'stop after clone: no add, commit or push of untrusted state')
  assert.equal(fs.readFileSync(path.join(git[0].args.at(-1), '.snapit'), 'utf8'), 'upstream owns this file')
})

test('a fork failure lands in attention with the reason, and a retry can recover', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine } = makeEngine(t, { gh })
  await engine.scan()
  gh.forkImpl = async () => { throw new ForgeError('fork-name-conflict', 'Ya existe alxTools/demo y no es un fork') }
  let view = await engine.prepare('octo/demo')
  let entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'attention')
  assert.match(entry.lastError, /no es un fork/)
  assert.equal(entry.commit, undefined)
  assert.equal(view.stats.attention, 1)
  gh.forkImpl = null
  view = await engine.prepare('octo/demo')
  entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'pending')
  assert.equal(entry.lastError, '')
  assert.equal(view.stats.attention, 0)
})

test('a rejected push is never shown as pending; retry produces the pending commit', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine, runner } = makeEngine(t, { gh })
  await engine.scan()
  runner.gitOverrides.set('push', fail('remote: permission denied\npara alxTools/demo.git', 128))
  await engine.prepare('octo/demo')
  let entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'attention')
  assert.match(entry.lastError, /permission denied/)
  assert.equal(entry.status !== 'pending', true)
  assert.equal(entry.commit, undefined, 'only a successful push may publish the commit in state')
  assert.ok(entry.fork.fullName)
  runner.gitOverrides.clear()
  runner.sha = SECOND_SHA
  await engine.prepare('octo/demo')
  entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'pending')
  assert.equal(entry.commit.sha, SECOND_SHA)
})

test('install refuses an unprepared repo and invalid remote targeting without calling SSH', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine, runner } = makeEngine(t, { gh })
  await engine.scan()
  await assert.rejects(engine.install('octo/demo'), (error) => error instanceof ForgeError && error.code === 'not-prepared')
  assert.equal(sshCalls(runner).length, 0)
  await engine.prepare('octo/demo')
  const bad = engine.config.sshHost
  engine.config.sshHost = '-oProxyCommand=bad'
  await assert.rejects(engine.install('octo/demo'), (error) => error.code === 'invalid-target')
  engine.config.sshHost = bad
  assert.equal(sshCalls(runner).length, 0)
  assert.equal(engine.state.entries['octo/demo'].status, 'pending')
})

test('install clones the fork on VPL8, checks out the exact SHA, verifies it and records code-only deployment', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine, home, runner } = makeEngine(t, { gh })
  await engine.scan()
  await engine.prepare('octo/demo')
  const view = await engine.install('octo/demo')
  const entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'installed')
  assert.equal(entry.install.sha, OK_SHA)
  assert.equal(entry.install.path, '/opt/github-apps/octo--demo')
  assert.equal(entry.install.label, 'VPL8')
  assert.equal(entry.install.host, 'root@vpl8.tailbc2747.ts.net')
  assert.equal(entry.install.mode, 'code-only / detached HEAD')
  assert.equal(entry.install.url, 'https://github.com/alxTools/demo.git')
  assert.equal(view.stats.installed, 1)
  assert.equal(view.stats.pending, 0)
  assert.equal(engine.getState().live.working.length, 0)
  const ssh = sshCalls(runner)
  assert.equal(ssh.length, 1)
  assert.equal(ssh[0].args[0], '-o')
  assert.ok(ssh[0].args.includes('BatchMode=yes'))
  assert.equal(ssh[0].args[ssh[0].args.length - 2], 'root@vpl8.tailbc2747.ts.net')
  const command = ssh[0].args[ssh[0].args.length - 1]
  assert.match(command, /git clone --no-tags --no-checkout/)
  assert.match(command, /--detach --force/)
  assert.match(command, /rev-parse HEAD/)
  assert.equal(/npm |pnpm |yarn |pip |docker |systemctl |pm2 /.test(command), false)
  assert.equal(ssh[0].options.timeoutMs, 240000)
  const onDisk = readState(home).entries['octo/demo']
  assert.equal(onDisk.status, 'installed')
  assert.equal(onDisk.install.sha, OK_SHA)
  const list = installList(readState(home))
  assert.equal(list.repos[0].status, 'installed')
  assert.equal(list.repos[0].installPath, '/opt/github-apps/octo--demo')
  await engine.install('octo/demo')
  assert.equal(sshCalls(runner).length, 1, 'installed is idempotent')
})

test('a failed or unverifiable deployment stays in attention and can be retried', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine, runner } = makeEngine(t, { gh })
  await engine.scan()
  await engine.prepare('octo/demo')
  runner.sshCode = 34
  await engine.install('octo/demo')
  let entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'attention')
  assert.match(entry.lastError, /FORGE_CLONE_FAILED/)
  assert.equal(entry.install, undefined)
  assert.equal(entry.commit.sha, OK_SHA)
  runner.sshCode = 0
  runner.sshSha = SECOND_SHA
  await engine.install('octo/demo')
  entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'attention')
  assert.match(entry.lastError, /no coincide/)
  assert.equal(entry.install, undefined)
  runner.sshSha = null
  runner.sshStdout = 'MOTD welcome\nsomething else\n'
  await engine.install('octo/demo')
  entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'attention')
  assert.match(entry.lastError, /no confirmó HEAD/)
  runner.sshStdout = ''
  await engine.install('octo/demo')
  entry = engine.state.entries['octo/demo']
  assert.equal(entry.status, 'installed')
  assert.equal(entry.lastError, '')
})

test('a timed-out SSH install is surfaced and retryable', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine, runner } = makeEngine(t, { gh })
  await engine.scan()
  await engine.prepare('octo/demo')
  const original = engine.run
  engine.run = async () => ({ code: null, stdout: '', stderr: '', timedOut: true, truncated: false })
  await engine.install('octo/demo')
  assert.equal(engine.state.entries['octo/demo'].status, 'attention')
  assert.match(engine.state.entries['octo/demo'].lastError, /no respondió a tiempo/)
  engine.run = original
  await engine.install('octo/demo')
  assert.equal(engine.state.entries['octo/demo'].status, 'installed')
})

test('forged or malformed repo names never reach git, SSH or the filesystem', async (t) => {
  const gh = new FakeGh([star('octo/demo')])
  const { engine, runner } = makeEngine(t, { gh })
  await engine.scan()
  for (const bad of ['octo/../etc', 'x', '', 'a/b/c', '-o/evil']) {
    await assert.rejects(engine.prepare(bad), (error) => error.code === 'invalid-repo')
    await assert.rejects(engine.install(bad), (error) => error.code === 'invalid-repo')
  }
  assert.equal(gh.forkCalls.length, 0)
  assert.equal(runner.calls.length, 0)
  const home2 = tempHome(t)
  const { engine: strict } = makeEngine(t, { gh: new FakeGh([star('octo/demo')]), home: home2, engine: { config: { targetLabel: 'Destino', sshHost: 'root@example', installRoot: '/srv/tools', scanIntervalSeconds: 100 } } })
  assert.equal(strict.config.scanIntervalSeconds, 100)
  assert.equal(strict.config.targetLabel, 'Destino')
  assert.equal(strict.config.sshHost, 'root@example')
  assert.equal(strict.config.installRoot, '/srv/tools')
})
