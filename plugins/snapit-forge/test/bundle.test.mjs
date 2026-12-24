import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8')

test('bundle manifest declares the DSH host, web client and local icon', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.name, 'snapit-forge')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.deepEqual(pkg.dsh.client, { platform: 'web', immediately: true })
  assert.ok(pkg.files.includes('client.js'))
  assert.ok(pkg.files.includes('index.js'))
  assert.ok(pkg.files.includes('locale/*.json'))
  for (const file of ['index.js', 'client.js', 'icon.svg', 'cordis.patch.yml', 'README.md', 'PLAN.md', 'locale/es.json', 'locale/en.json']) {
    assert.ok(fs.existsSync(path.join(root, file)), file)
  }
})

test('cordis patch inserts one configured SnapIt Forge plugin', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /insert:/)
  assert.match(patch, /id: snapit-forge/)
  assert.match(patch, /name: snapit-forge/)
  assert.match(patch, /forgeHome/)
})

test('both locales label the plugin and describe the pipeline', () => {
  for (const lang of ['es', 'en']) {
    const locale = JSON.parse(read('locale/' + lang + '.json'))
    assert.equal(locale.meta.title, 'SnapIt Forge')
    assert.ok(locale.meta.description.length > 80)
    assert.ok(locale['panel.label'].length > 0)
  }
  assert.equal(JSON.parse(read('locale/es.json'))['panel.label'], 'Arsenal SnapIt')
})

test('icon is an original local SVG, not a remote image', () => {
  const icon = read('icon.svg')
  assert.match(icon, /^<svg /)
  assert.match(icon, /viewBox="0 0 64 64"/)
  // An SVG namespace is metadata, not a fetch. External links/images are not allowed.
  assert.doesNotMatch(icon, /<script|<image|href=["']https?:/i)
})

test('client registers through the classic loader without a top-level side effect', () => {
  const source = read('client.js')
  let definition
  const registry = []
  const fakeWindow = { __ModuleLoader__: { load(value) { definition = value } } }
  assert.doesNotThrow(() => new Function('window', source)(fakeWindow))
  assert.equal(definition.id, 'snapit-forge')
  assert.equal(typeof definition.factory, 'function')
  const React = {
    createElement() {}, Fragment: Symbol('Fragment'), Component: class {},
    useCallback(fn) { return fn }, useEffect() {}, useMemo(fn) { return fn() }, useRef(value) { return { current: value } }, useState(value) { return [value, function () {}] },
  }
  const plugin = definition.factory(function require(name) { assert.equal(name, 'react'); return React })
  assert.deepEqual(plugin.inject, ['slots', 'layout', 'locale'])
  assert.equal(typeof plugin.apply, 'function')
  const labels = []
  const ctx = {
    locale: { register(ns, lang, values) { labels.push([ns, lang, values['panel.label']]); return function () {} }, bind() { return (key) => labels.map(x => x[2])[0] || key } },
    effect(fn) { return fn() },
    slots: {
      inject(name, fn) { return fn() },
      register(meta, component) { registry.push([meta, component]); return function () {} },
    },
  }
  plugin.apply(ctx)
  assert.deepEqual(labels, [['snapit-forge', 'es', 'Arsenal SnapIt'], ['snapit-forge', 'en', 'SnapIt arsenal']])
  const sidebar = registry.find(([meta]) => meta.name === 'sidebar.panellist')
  const main = registry.find(([meta]) => meta.name === 'main')
  assert.ok(sidebar && main)
  assert.equal(sidebar[0].id, 'snapit-forge')
  assert.equal(sidebar[0].order, 34)
  assert.equal(typeof sidebar[0].label(), 'string')
  assert.equal(main[0].key, 'snapit-forge')
  assert.equal(typeof sidebar[1], 'function')
  assert.equal(typeof main[1], 'function')
})

test('gallery uses local assets and exposes an in-app plan plus pending copy', () => {
  const source = read('client.js')
  assert.doesNotMatch(source, /<iframe|https?:\/\/[^'"` ]+\.(png|jpg|woff|css)/i)
  assert.match(source, /PLAN DE OPERACIÓN/)
  assert.match(source, /root \+ '\/\<owner\>--\<repo\>'/)
  assert.match(source, /AUTO-FORGE/)
  assert.match(source, /PENDING NO ES INSTALADO/)
})

test('gallery card and drawer buttons route domain actions through the repo adapter', () => {
  // Regression: a shipped build passed 'prepare' as a URL and the live UI got HTTP 405.
  const source = read('client.js')
  assert.ok(source.includes("return runAction(key + ':' + action, '/repo', { repo: key, action: action })"))
  assert.equal((source.match(/onAction: runRepoAction/g) || []).length, 2)
  assert.equal((source.match(/onAction: runAction/g) || []).length, 0)
})

test('gallery compacts from its own width, keeps all five nodes and raises tiny type', () => {
  const source = read('client.js')
  assert.match(source, /container-type: inline-size; container-name: sf-shell/)
  assert.match(source, /@container sf-shell \(max-width: 860px\)/)
  assert.match(source, /@container sf-shell \(max-width: 620px\)/)
  assert.match(source, /\.sf-pipe \{ grid-template-columns: repeat\(5, minmax\(0, 1fr\)\); min-width: 0; \}/)
  assert.match(source, /\.sf-hero-hint \{ display: none; \}/)
  assert.match(source, /\.sf-telemetry \.sf-titem:nth-child\(3\) \{ display: flex; \}/)
  assert.doesNotMatch(source, /abre una oreja/i)
  assert.match(source, /className: typeof item === 'object' \? 'sf-plan-sub' : undefined/)
})

test('overlays use inert siblings, trap Tab, lock scroll and restore the opener', () => {
  const source = read('client.js')
  assert.match(source, /function useOverlayAccessibility\(onClose, restoreFocusRef\)/)
  assert.match(source, /sibling\.inert = true/)
  assert.match(source, /root\.style\.overflowY = 'hidden'/)
  assert.match(source, /if \(event\.key === 'Escape'\) \{ event\.preventDefault\(\); event\.stopPropagation\(\); onClose\(\); return \}/)
  assert.match(source, /if \(event\.key !== 'Tab'\) return/)
  assert.match(source, /returnTo\.focus\(\{ preventScroll: true \}\)/)
  assert.equal((source.match(/const overlayRef = useOverlayAccessibility\(onClose, restoreFocusRef\)/g) || []).length, 2)
  assert.equal((source.match(/restoreFocusRef: (drawerTrigger|planTrigger)/g) || []).length, 2)
  assert.doesNotMatch(source, /window\.addEventListener\('keydown', onKey\)/)
  assert.match(source, /const accessibleName = compact \? ' — ' \+ entry\.key : undefined/)
  assert.match(source, /'aria-label': accessibleName \? label \+ accessibleName : undefined/)
})
