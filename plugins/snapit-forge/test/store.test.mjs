import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { emptyState, normalizeState, writeState, readState, deriveStats, snapshot, installList, addActivity, resolveForgeHome } from '../lib/store.js'
import { tempHome } from './helpers.mjs'

test('emptyState is a safe default: nothing pending, no secrets, autoPrepare off', () => {
  const state = emptyState(1700000000000)
  assert.equal(state.version, 1)
  assert.equal(state.settings.autoPrepare, false)
  assert.equal(state.target.label, 'VPL8')
  assert.deepEqual(state.entries, {})
  assert.equal(state.scan.ok, null)
  assert.equal(JSON.stringify(state).includes('token'), false)
})

test('normalizeState repairs invalid or partial files without throwing data away', () => {
  const raw = { entries: { 'a/b': { status: 'weird', repo: {}, createdAt: 'bad' }, 'c/d': null }, settings: { autoPrepare: true }, scan: { count: 2 } }
  const state = normalizeState(raw, 1700000000000)
  assert.equal(state.entries['a/b'].status, 'discovered')
  assert.equal(state.entries['a/b'].key, 'a/b')
  assert.equal(state.entries['a/b'].createdAt, '2023-11-14T22:13:20.000Z')
  assert.equal(state.entries['c/d'], undefined)
  assert.equal(state.settings.autoPrepare, true)
  assert.equal(state.scan.count, 2)
  assert.equal(normalizeState(null).version, 1)
})

test('writeState persists state.json plus a stable sorted install list', (t) => {
  const home = tempHome(t)
  const state = emptyState(1700000000000)
  state.viewer = 'alxTools'
  state.source.login = 'alxTools'
  addActivity(state, 'scan', 'Dos estrellas nuevas')
  state.entries = {
    'zeta/tool': { key: 'zeta/tool', repo: { fullName: 'zeta/tool', url: 'https://github.com/zeta/tool', stars: 3 }, status: 'pending', fork: { fullName: 'alxTools/tool' }, commit: { sha: 'a'.repeat(40) } },
    'alpha/kit': { key: 'alpha/kit', repo: { fullName: 'alpha/kit', url: 'https://github.com/alpha/kit', stars: 9 }, status: 'discovered' },
  }
  writeState(home, state)
  assert.ok(fs.existsSync(path.join(home, 'state.json')))
  const list = JSON.parse(fs.readFileSync(path.join(home, 'install-list.json'), 'utf8'))
  assert.equal(list.version, 1)
  assert.equal(list.count, 2)
  assert.deepEqual(list.repos.map((repo) => repo.fullName), ['alpha/kit', 'zeta/tool'])
  assert.equal(list.repos[1].fork, 'alxTools/tool')
  assert.equal(list.repos[1].commit, 'a'.repeat(40))
  assert.equal(list.repos[0].status, 'discovered')
  assert.equal(readState(home).entries['zeta/tool'].status, 'pending')
})

test('readState returns an empty state for missing or corrupt JSON', (t) => {
  const home = tempHome(t)
  assert.deepEqual(readState(home).entries, {})
  fs.writeFileSync(path.join(home, 'state.json'), '{not json', 'utf8')
  assert.deepEqual(readState(home).entries, {})
})

test('deriveStats and snapshot expose counts and recent activity without losing entries', () => {
  const state = emptyState(1700000000000)
  state.entries = {
    'a/one': { key: 'a/one', repo: { fullName: 'a/one', name: 'one' }, status: 'discovered', createdAt: '2026-01-01T00:00:00.000Z' },
    'b/two': { key: 'b/two', repo: { fullName: 'b/two', name: 'two' }, status: 'pending', fork: { fullName: 'alxTools/two' }, commit: { sha: 'b'.repeat(40) }, createdAt: '2026-02-01T00:00:00.000Z' },
    'c/three': { key: 'c/three', repo: { fullName: 'c/three', name: 'three' }, status: 'installed', fork: { fullName: 'alxTools/three' }, commit: { sha: 'c'.repeat(40) }, createdAt: '2026-03-01T00:00:00.000Z' },
  }
  for (let i = 0; i < 40; i += 1) addActivity(state, 'scan', 'event ' + i, '')
  const stats = deriveStats(state)
  assert.equal(stats.total, 3)
  assert.equal(stats.discovered, 1)
  assert.equal(stats.pending, 1)
  assert.equal(stats.installed, 1)
  assert.equal(stats.forks, 2)
  assert.equal(stats.commits, 2)
  const view = snapshot(state, { scanning: false, working: [], home: 'C:\\tmp\\forge' })
  assert.equal(view.entries[0].key, 'c/three')
  assert.equal(view.activity.length, 24)
  assert.equal(view.live.home, 'C:\\tmp\\forge')
  assert.equal(view.stats.pending, 1)
  assert.equal(installList(state).count, 3)
})

test('resolveForgeHome trims a custom path and falls back under ~/.snapit/forge', () => {
  assert.ok(resolveForgeHome('   ').endsWith(path.join('.snapit', 'forge')))
  assert.equal(resolveForgeHome('  C:\\custom\\forge  '), path.resolve('C:\\custom\\forge'))
})
