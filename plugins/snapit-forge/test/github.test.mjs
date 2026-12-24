import test from 'node:test'
import assert from 'node:assert/strict'
import { GhClient, ForgeError, normalizeStar, normalizeFork, isRepoFullName } from '../lib/github.js'

const ok = (stdout) => ({ code: 0, stdout, stderr: '', timedOut: false })
const notFound = { code: 1, stdout: '', stderr: 'gh: Not Found (HTTP 404)', timedOut: false }
const mkfork = (fullName, parent, extra = {}) => ({ full_name: fullName, html_url: 'https://github.com/' + fullName, default_branch: 'trunk', fork: true, parent: { full_name: parent }, ...extra })

function client(handler) {
  const calls = []
  const sleeps = []
  const gh = new GhClient({ run: async (command, args, options) => { calls.push({ command, args, options }); return handler(args, calls) }, sleep: async (ms) => { sleeps.push(ms) } })
  return { gh, calls, sleeps }
}
function route(handler) { return (args, calls) => handler(args, calls) }

test('isRepoFullName only accepts bounded owner/name pairs', () => {
  assert.equal(isRepoFullName('octo/demo'), true)
  assert.equal(isRepoFullName('octo/../demo'), false)
  assert.equal(isRepoFullName('octo/a/b'), false)
  assert.equal(isRepoFullName('octo/demo\n'), false)
  assert.equal(isRepoFullName(''), false)
  assert.equal(isRepoFullName(null), false)
  assert.equal(isRepoFullName('a'.repeat(139) + '/b'), false)
})

test('normalizeStar limits text/topics and tolerates sparse GitHub payloads', () => {
  const raw = { full_name: 'octo/demo', owner: { login: 'octo' }, stargazers_count: 77, forks_count: 3, license: { spdx_id: 'MIT' }, default_branch: 'dev', topics: ['a', 7, 'b'], description: 'x'.repeat(1000), disabled: true }
  const repo = normalizeStar(raw)
  assert.equal(repo.fullName, 'octo/demo')
  assert.equal(repo.url, 'https://github.com/octo/demo')
  assert.equal(repo.owner, 'octo')
  assert.equal(repo.name, 'demo')
  assert.equal(repo.stars, 77)
  assert.equal(repo.license, 'MIT')
  assert.equal(repo.defaultBranch, 'dev')
  assert.equal(repo.description.length, 800)
  assert.deepEqual(repo.topics, ['a', 'b'])
  assert.equal(repo.archived, true)
  const sparse = normalizeStar({ full_name: 'a/b' })
  assert.equal(sparse.defaultBranch, 'main')
  assert.equal(sparse.language, '')
  assert.equal(normalizeStar({ full_name: 'bad' }), null)
  assert.equal(normalizeFork({ full_name: 'x/y', fork: true, parent: { full_name: 'a/b' } }).parent, 'a/b')
  assert.equal(normalizeFork({}), null)
})

test('viewer asks gh once and rejects an invalid login', async () => {
  let c = client((args) => { assert.deepEqual(args, ['api', 'user', '--jq', '.login']); return ok('alxTools\n') })
  assert.equal(await c.gh.viewer(), 'alxTools')
  assert.equal(await c.gh.viewer(), 'alxTools')
  assert.equal(c.calls.length, 1)
  assert.equal(c.calls[0].command, 'gh')
  assert.equal(c.calls[0].options.env.GH_PROMPT_DISABLED, '1')
  c = client(() => ok('not a login!'))
  await assert.rejects(c.gh.viewer(), (error) => error instanceof ForgeError && error.code === 'gh-not-authenticated')
})

test('listStarred flattens slurped pages, dedupes and rejects malformed payloads', async () => {
  const page1 = [ { full_name: 'octo/one', stargazers_count: 2, owner: { login: 'octo' }, name: 'one' }, { full_name: 'bad' } ]
  const page2 = [ { full_name: 'octo/one', stargazers_count: 2 }, { full_name: 'octo/two', default_branch: 'main' } ]
  const c = client((args) => { assert.deepEqual(args, ['api', '--paginate', '--slurp', 'user/starred?per_page=100']); return ok(JSON.stringify([page1, page2])) })
  const repos = await c.gh.listStarred()
  assert.deepEqual(repos.map((r) => r.fullName), ['octo/one', 'octo/two'])
  const bad = client(() => ok('not json'))
  await assert.rejects(bad.gh.listStarred(), (error) => error.code === 'gh-invalid-response')
})

test('ensureFork refuses an upstream the authenticated user owns without trying to modify it', async () => {
  const c = client((args) => { assert.deepEqual(args, ['api', 'user', '--jq', '.login']); return ok('alxTools') })
  await assert.rejects(c.gh.ensureFork({ fullName: 'alxTools/mine', owner: 'alxTools', name: 'mine' }), (error) => error.code === 'cannot-fork-own')
  assert.equal(c.calls.length, 1)
})

test('ensureFork reuses an existing fork of the exact same upstream', async () => {
  const c = client((args) => { if (args[1] === 'user') return ok('alxTools'); if (args[1] === 'repos/alxTools/demo') return ok(JSON.stringify(mkfork('alxTools/demo', 'octo/demo'))) ; throw new Error('unexpected ' + args.join(' ')) })
  const fork = await c.gh.ensureFork({ fullName: 'octo/demo', owner: 'octo', name: 'demo' })
  assert.equal(fork.fullName, 'alxTools/demo')
  assert.equal(fork.url, 'https://github.com/alxTools/demo')
  assert.equal(fork.defaultBranch, 'trunk')
  assert.equal(fork.reused, true)
  assert.equal(c.calls.some((call) => call.args.includes('POST')), false)
})

test('ensureFork refuses a same-name repository that is not a fork of this upstream', async () => {
  const other = mkfork('alxTools/demo', 'someone/else')
  const c = client((args) => { if (args[1] === 'user') return ok('alxTools'); return ok(JSON.stringify(other)) })
  await assert.rejects(c.gh.ensureFork({ fullName: 'octo/demo', owner: 'octo', name: 'demo' }), (error) => error.code === 'fork-name-conflict')
  assert.equal(c.calls.some((call) => call.args.includes('POST')), false)
})

test('ensureFork creates via POST, polls until GitHub is ready and returns normalized fork', async () => {
  let polls = 0
  let created = false
  const c = client((args) => {
    if (args[1] === 'user') return ok('alxTools')
    if (args.includes('POST')) { assert.deepEqual(args, ['api', '--method', 'POST', 'repos/octo/demo/forks']); created = true; return ok('{}') }
    if (args[1] === 'repos/alxTools/demo') {
      if (!created) return notFound // first GET checks for a pre-existing fork
      polls += 1
      return polls < 3 ? notFound : ok(JSON.stringify(mkfork('alxTools/demo', 'octo/demo')))
    }
    throw new Error('unexpected ' + args.join(' '))
  })
  const fork = await c.gh.ensureFork({ fullName: 'octo/demo', owner: 'octo', name: 'demo' })
  assert.equal(fork.fullName, 'alxTools/demo')
  assert.equal(fork.isFork, true)
  assert.equal(polls, 3)
  assert.deepEqual(c.sleeps, [1500, 1500])
})

test('ensureFork handles a POST race by re-reading the created fork, but propagates real failures', async () => {
  let gets = 0
  const race = client((args) => {
    if (args[1] === 'user') return ok('alxTools')
    if (args.includes('POST')) return { code: 1, stdout: '', stderr: 'HTTP 422: already exists', timedOut: false }
    gets += 1
    if (gets === 1) return notFound
    return ok(JSON.stringify(mkfork('alxTools/demo', 'octo/demo')))
  })
  const fork = await race.gh.ensureFork({ fullName: 'octo/demo', owner: 'octo', name: 'demo' })
  assert.equal(fork.fullName, 'alxTools/demo')
  const failure = client((args) => { if (args[1] === 'user') return ok('alxTools'); if (args.includes('POST')) return { code: 1, stdout: '', stderr: 'HTTP 500 upstream exploded', timedOut: false }; return notFound })
  await assert.rejects(failure.gh.ensureFork({ fullName: 'octo/demo', owner: 'octo', name: 'demo' }), (error) => error.code === 'gh-failed' && error.detail.includes('HTTP 500'))
})

test('ensureFork eventually fails with fork-timeout after polling', async () => {
  const c = client((args) => { if (args[1] === 'user') return ok('alxTools'); if (args.includes('POST')) return ok('{}'); return notFound })
  await assert.rejects(c.gh.ensureFork({ fullName: 'octo/demo', owner: 'octo', name: 'demo' }), (error) => error.code === 'fork-timeout')
  assert.equal(c.sleeps.length, 12)
})
