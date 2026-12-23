import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

let definition = null
globalThis.window = {
  __ModuleLoader__: {
    load(input) {
      definition = input
    },
  },
}
await import(`../client.js?smoke=${Date.now()}`)
assert.ok(definition, 'client entry registered a lazy module factory')
assert.equal(definition.id, manifest.name)
assert.equal(typeof definition.factory, 'function')

const fakeReact = {
  createElement() { return {} },
  useState() {},
  useEffect() {},
  useRef() {},
  useMemo() {},
}
const plugin = definition.factory((name) => {
  assert.equal(name, 'react')
  return fakeReact
})
assert.deepEqual(plugin.inject, ['slots', 'layout', 'locale'])
assert.equal(typeof plugin.apply, 'function')

// ── Apply-time registrations and teardown ───────────────────────────────────
const localeState = { ns: null, dicts: null }
const registered = []
const effectDisposers = []
const slotInjections = []
let selectedPanel = null
let selectPanelCalls = []

const t = (key, params) => {
  let value = localeState.dicts.zh[key]
  if (value === undefined) return key
  if (params) value = value.replace(/\{(\w+)\}/g, (m, name) => name in params ? String(params[name]) : m)
  return value
}
const locale = {
  register(ns, dicts) {
    localeState.ns = ns
    localeState.dicts = dicts
    return () => { localeState.ns = null; localeState.dicts = null }
  },
  bind(ns) { assert.equal(ns, 'epubCharacterSearch'); return t },
}
const layout = {
  panelInfo: { getSnapshot: () => ({ activePanelId: selectedPanel }) },
  selectPanel(panelId) { selectPanelCalls.push(panelId); selectedPanel = panelId },
}
const slots = {
  inject(key, callback) {
    const disposer = callback()
    slotInjections.push({ key, disposer })
    return () => { disposer() }
  },
  register(options, component) {
    registered.push({ options, component })
    return () => {
      const index = registered.findIndex((item) => item.options === options)
      if (index >= 0) registered.splice(index, 1)
    }
  },
}
const ctx = {
  locale,
  layout,
  slots,
  get(name) {
    if (name === 'layout') return layout
    if (name === 'uiWorkspace') return { pickDirectory: async () => '/tmp/picked' }
    return undefined
  },
  effect(fn, label) {
    const dispose = fn()
    effectDisposers.push({ label, dispose })
    return dispose
  },
}
plugin.apply(ctx)

assert.equal(localeState.ns, 'epubCharacterSearch')
assert.deepEqual(Object.keys(localeState.dicts).sort(), ['en', 'zh'])
const zhKeys = Object.keys(localeState.dicts.zh).sort()
const enKeys = Object.keys(localeState.dicts.en).sort()
assert.deepEqual(enKeys, zhKeys, 'zh and en dictionaries expose the same keys')
for (const [localeId, dict] of Object.entries(localeState.dicts)) {
  for (const [key, value] of Object.entries(dict)) {
    assert.equal(typeof value, 'string', `${localeId}:${key} is a string`)
    assert.ok(value.length > 0, `${localeId}:${key} is not empty`)
  }
}

const main = registered.find((item) => item.options.name === 'main')
const side = registered.find((item) => item.options.name === 'sidebar.panellist')
const toolView = registered.find((item) => item.options.name === 'tool.call.toolview' && item.options.key === 'epub_lookup')
const readToolView = registered.find((item) => item.options.name === 'tool.call.toolview' && item.options.key === 'epub_read_context')
assert.ok(main, 'main slot registered')
assert.ok(side, 'sidebar.panellist slot registered')
assert.ok(toolView, 'chat tool view registered')
assert.ok(readToolView, 'context-read tool view registered')
assert.equal(main.options.key, 'epub-character-search')
assert.equal(main.options.locale, 'epubCharacterSearch')
assert.equal(typeof main.component, 'function')
assert.equal(side.options.id, main.options.key, 'sidebar launcher id addresses the main panel key')
assert.equal(typeof side.options.label, 'function')
assert.equal(side.options.label(), 'EPUB 人物检索')
assert.equal(side.options.order, 20)
assert.equal(typeof main.options.inject, 'function')
const injected = main.options.inject()
assert.equal(typeof injected.pickDirectory, 'function')
assert.equal(await injected.pickDirectory(), '/tmp/picked')
assert.equal(typeof side.component, 'function')
assert.equal(toolView.options.key, 'epub_lookup', 'chat card binds only the local lookup tool name')
assert.equal(readToolView.options.key, 'epub_read_context')
assert.equal(readToolView.options.locale, 'epubCharacterSearch')
assert.equal(typeof readToolView.component, 'function')
assert.equal(toolView.options.locale, 'epubCharacterSearch')
assert.equal(typeof toolView.component, 'function')
assert.equal(typeof toolView.options.inject, 'function')
const toolInjected = toolView.options.inject()
assert.equal(typeof toolInjected.openSearchPanel, 'function', 'chat card can open the plugin page')
selectedPanel = 'plugins'
selectPanelCalls = []
toolInjected.openSearchPanel({ kind: 'character', bookId: 'book-1', query: '哈利' })
assert.deepEqual(selectPanelCalls, ['epub-character-search'], 'chat card selects this plugin main panel')
assert.deepEqual(registered.map((item) => item.options.name).sort(), ['main', 'sidebar.panellist', 'tool.call.toolview', 'tool.call.toolview'], 'only this plugin’s page, launcher and two chat tool cards are registered')

// Dispose: unrelated selected panels stay untouched.
selectedPanel = 'plugins'
selectPanelCalls = []
for (const entry of [...effectDisposers].reverse()) {
  if (entry.label.includes('panel ownership')) entry.dispose()
}
assert.deepEqual(selectPanelCalls, [], 'unload never navigates away from another plugin’s panel')
selectedPanel = 'epub-character-search'
for (const entry of [...effectDisposers].reverse()) {
  if (entry.label.includes('panel ownership')) entry.dispose()
}
assert.deepEqual(selectPanelCalls, [null], 'unload leaves this plugin’s own selected panel for the Conversation')

// Locale registration is removed when its effect disposes.
const localeEffect = effectDisposers.find((entry) => entry.label.includes('locale'))
assert.ok(localeEffect)
localeEffect.dispose()
assert.equal(localeState.ns, null)

console.log('client module smoke tests passed:', {
  bytes: (await readFile(path.join(root, 'client.js'))).length,
  localeKeys: zhKeys.length,
  registrations: registered.map((item) => item.options.name),
})
