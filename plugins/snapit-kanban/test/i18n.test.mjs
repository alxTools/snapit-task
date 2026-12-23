import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// client.js is a browser module served as text; read it as data so the test
// runs in plain Node. Only the two flat dictionaries are inspected.
const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function dictionary(name) {
  const start = source.indexOf('const ' + name + ' = {')
  assert.ok(start >= 0, name + ' dictionary not found')
  const end = source.indexOf('\n    }', start)
  assert.ok(end > start, name + ' dictionary end not found')
  const block = source.slice(start, end)
  const out = {}
  for (const match of block.matchAll(/^\s*'([^']+)':\s*'((?:[^'\\]|\\.)*)',?\s*$/gm)) {
    out[match[1]] = match[2].replace(/\\(.)/g, '$1')
  }
  return out
}

const ES = dictionary('ES')
const EN = dictionary('EN')

function literalList(name) {
  const start = source.indexOf('const ' + name + ' = [')
  assert.ok(start >= 0, name + ' list not found')
  const end = source.indexOf(']', start)
  return Array.from(source.slice(start, end).matchAll(/'([^']+)'/g), (match) => match[1])
}

function columnIds() {
  const start = source.indexOf('const COLUMNS = [')
  const end = source.indexOf('\n    ]', start)
  return Array.from(source.slice(start, end).matchAll(/id:\s*'([^']+)'/g), (match) => match[1])
}

function placeholders(text) {
  return Array.from(text.matchAll(/\{(\w+)\}/g), (match) => match[1]).sort().join(',')
}

test('Spanish and English dictionaries define the same non-empty keys', () => {
  assert.ok(Object.keys(ES).length > 100, 'sanity: dictionaries were parsed')
  assert.deepEqual(Object.keys(ES).sort(), Object.keys(EN).sort())
  for (const key of Object.keys(ES)) {
    assert.ok(ES[key].trim().length > 0, 'ES value for ' + key)
    assert.ok(EN[key].trim().length > 0, 'EN value for ' + key)
  }
})

test('literal tr() calls resolve in both dictionaries', () => {
  const missingES = new Set()
  const missingEN = new Set()
  for (const match of source.matchAll(/tr\('([^']+)'/g)) {
    const key = match[1]
    // Dynamic prefixes such as tr('state.' + value) are covered by the next test.
    if (key.endsWith('.')) continue
    if (!(key in ES)) missingES.add(key)
    if (!(key in EN)) missingEN.add(key)
  }
  assert.deepEqual(Array.from(missingES), [])
  assert.deepEqual(Array.from(missingEN), [])
})

test('dynamic keys (state, channel, column, note, error detail) exist in both dictionaries', () => {
  const keys = new Set()
  for (const state of literalList('STATES')) keys.add('state.' + state)
  for (const channel of literalList('CHANNELS')) keys.add('channel.' + channel)
  for (const id of columnIds()) {
    keys.add('col.' + id)
    keys.add('col.' + id + '.hint')
  }
  for (const note of Object.keys(ES)) if (note.startsWith('note.')) keys.add(note)
  for (const kind of ['timeout', 'network', 'http', 'invalid', 'unknown']) keys.add('error.detail.' + kind)

  const missing = Array.from(keys).filter((key) => !(key in ES) || !(key in EN))
  assert.deepEqual(missing, [])
})

test('placeholders match between Spanish and English for every key', () => {
  for (const key of Object.keys(ES)) {
    assert.equal(placeholders(ES[key]), placeholders(EN[key]), 'placeholders for ' + key)
  }
})
