// Executes client.js in Node with browser stubs: loads the module, runs the
// factory, applies the plugin to a stub Cordis context, renders the settings
// section, and asserts the registration contract. Run: node test/client-smoke.mjs
import assert from 'node:assert/strict'

// --- browser stubs (set before the dynamic import so module top-level code sees them)
const captured = []
globalThis.window = globalThis
globalThis.__ModuleLoader__ = { load: entry => captured.push(entry) }
globalThis.document = {
  hidden: false,
  listeners: [],
  addEventListener(name, fn) { this.listeners.push([name, fn]) },
  removeEventListener() { /* noop */ },
}
let fetchCalls = 0
const calls = []
const DEEPSEA_PRESET = {
  enabled: true, volume: 0.7,
  events: {
    turn_end: { enabled: true, sound: 'tide-chime', volume: 0.3 },
    approval: { enabled: true, sound: 'sonar-ping', volume: 0.3 },
    question: { enabled: true, sound: 'bubble-rise', volume: 0.3 },
    error: { enabled: true, sound: 'abyss-fall', volume: 0.3 },
    agent: { enabled: true, sound: 'tide-chime', volume: 0.3 },
    click: { enabled: false, sound: 'drop-tick', volume: 0.3 },
  },
}
const OPENCODE_PRESET = {
  enabled: true, volume: 0.7,
  events: {
    turn_end: { enabled: true, sound: 'bip-bop-01', volume: 0.8 },
    approval: { enabled: true, sound: 'staplebops-06', volume: 0.8 },
    question: { enabled: true, sound: 'bip-bop-03', volume: 0.8 },
    error: { enabled: true, sound: 'nope-03', volume: 0.8 },
    agent: { enabled: true, sound: 'yup-01', volume: 0.8 },
    click: { enabled: true, sound: 'drop-tick', volume: 0.35 },
  },
}
let serverSettings = JSON.parse(JSON.stringify(DEEPSEA_PRESET))
const LIBRARY = [
  { id: 'abyss-fall', name: 'abyss-fall', pack: 'deepsea', ext: 'wav', builtin: true, bytes: 185264 },
  { id: 'bubble-rise', name: 'bubble-rise', pack: 'deepsea', ext: 'wav', builtin: true, bytes: 149984 },
  { id: 'drop-tick', name: 'drop-tick', pack: 'deepsea', ext: 'wav', builtin: true, bytes: 14156 },
  { id: 'sonar-ping', name: 'sonar-ping', pack: 'deepsea', ext: 'wav', builtin: true, bytes: 211724 },
  { id: 'tide-chime', name: 'tide-chime', pack: 'deepsea', ext: 'wav', builtin: true, bytes: 344024 },
  { id: 'whale-song', name: 'whale-song', pack: 'deepsea', ext: 'wav', builtin: true, bytes: 273464 },
  { id: 'alert-01', name: 'alert-01', pack: 'alert', ext: 'mp3', builtin: true, bytes: 11436 },
  { id: 'bip-bop-01', name: 'bip-bop-01', pack: 'bip-bop', ext: 'mp3', builtin: true, bytes: 4574 },
  { id: 'bip-bop-03', name: 'bip-bop-03', pack: 'bip-bop', ext: 'mp3', builtin: true, bytes: 4186 },
  { id: 'nope-03', name: 'nope-03', pack: 'nope', ext: 'mp3', builtin: true, bytes: 5100 },
  { id: 'staplebops-06', name: 'staplebops-06', pack: 'staplebops', ext: 'mp3', builtin: true, bytes: 4971 },
  { id: 'yup-01', name: 'yup-01', pack: 'yup', ext: 'mp3', builtin: true, bytes: 4418 },
]
globalThis.fetch = async (url, opts = {}) => {
  fetchCalls += 1
  const href = String(url)
  calls.push({ url: href, method: opts.method || 'GET', body: opts.body })
  return {
    ok: true,
    status: 200,
    json: async () => {
      if (href.includes('/presets') || href.includes('/defaults')) {
        let preset = 'default'
        if (href.includes('/presets')) { try { preset = JSON.parse(opts.body).preset } catch { /* default */ } }
        serverSettings = JSON.parse(JSON.stringify(preset === 'opencode' ? OPENCODE_PRESET : DEEPSEA_PRESET))
        return { ok: true, preset, settings: serverSettings, library: LIBRARY }
      }
      if (href.includes('/events')) return { ok: true, events: [], cursor: 0 }
      return { ok: true, cursor: 0, settings: serverSettings, presets: { default: DEEPSEA_PRESET, opencode: OPENCODE_PRESET }, library: LIBRARY }
    },
    arrayBuffer: async () => new ArrayBuffer(0),
  }
}

// --- minimal React
const cleanups = []
function createElement(type, props, ...children) {
  return { type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }
}
const React = {
  createElement,
  useState(init) { return [typeof init === 'function' ? init() : init, () => {}] },
  useEffect(fn) { const c = fn(); if (typeof c === 'function') cleanups.push(c); return undefined },
}
const requireStub = name => { if (name === 'react') return React; throw new Error('unexpected require: ' + name) }

await import('../client.js')

assert.equal(captured.length, 1, 'module registered once')
const entry = captured[0]
assert.equal(entry.id, 'dsh-notification-sound', 'module loader id')

const css = entry.meta().stylesheets['dsh-notification-sound.css'].text()
assert.ok(css.includes('.dshsnd-list') && css.includes('--dsw-alias-'), 'stylesheet text with theme tokens')
assert.ok(!css.includes('--dsh-alias-'), 'no dsh-alias token typos')

const plugin = entry.factory(requireStub)
assert.deepEqual(plugin.inject, ['slots', 'locale'], 'plugin inject list')
assert.equal(typeof plugin.apply, 'function', 'plugin exports apply')

// --- apply to a stub context
const sections = []
const effects = []
const stubCtx = {
  locale: {
    bind: () => key => key,
    register: () => () => {},
    subscribe: () => () => {},
  },
  effect(fn) { const cleanup = fn(); effects.push(cleanup); return () => { if (cleanup) cleanup() } },
  slots: {
    inject(ownerKey, cb) { return cb() },
    register(options, component) { sections.push({ ownerKey: undefined, options, component }); return () => {} },
  },
}
plugin.apply(stubCtx)

assert.equal(sections.length, 1, 'one settings section registered')
const { options, component } = sections[0]
assert.equal(options.name, 'settings.section', 'slot key')
assert.equal(options.id, 'dsh-notification-sound', 'section id')
assert.equal(typeof options.order, 'number', 'section order')
assert.equal(typeof options.label, 'function', 'section label thunk')
assert.equal(typeof options.inject, 'function', 'section inject face')
assert.equal(typeof component, 'function', 'section component')
assert.equal(document.listeners.filter(l => l[0] === 'pointerdown').length, 1, 'global click listener installed')

const face = options.inject()
assert.equal(typeof face.t, 'function', 'inject face carries t')
assert.ok(face.store && typeof face.store.get === 'function', 'inject face carries store')

// wait for the initial loadState() fetch, then render the section
await new Promise(resolve => setTimeout(resolve, 50))
assert.ok(fetchCalls >= 1, 'initial state fetched')
assert.ok(face.store.get().ready, 'state loaded into store')

const tree = component(face)
assert.equal(tree.type, 'ul', 'section renders a list')
assert.ok(tree.props.children.length >= 3, 'section renders master, events, import cards')

// Walk the tree: restore + preset buttons exist, and the built-in groups are the deep-sea pack + OpenCode packs.
function walk(node, fn) {
  if (node == null || typeof node !== 'object') return
  if (Array.isArray(node)) { node.forEach(n => walk(n, fn)); return }
  if (typeof node.type === 'function') { walk(node.type(node.props || {}), fn); return }
  fn(node)
  if (node.props) walk(node.props.children, fn)
}
const groups = []
let restoreButton = null
let defaultPresetButton = null
let opencodePresetButton = null
let activePresetLabels = []
walk(tree, n => {
  if (n.type === 'optgroup') groups.push(n.props.label)
  if (n.type === 'button' && n.props.children === 'restore.button') restoreButton = n
  if (n.type === 'button' && n.props.children === 'preset.default') defaultPresetButton = n
  if (n.type === 'button' && n.props.children === 'preset.opencode') opencodePresetButton = n
  if (n.type === 'button' && typeof n.props['aria-pressed'] === 'string') {
    if (n.props['aria-pressed'] === 'true') activePresetLabels.push(n.props.children)
  }
})
assert.ok(groups.includes('pack.deepsea'), 'deep-sea pack optgroup rendered')
assert.ok(groups.includes('OpenCode · bip-bop') && groups.includes('OpenCode · alert'), 'opencode packs rendered')
assert.ok(restoreButton && typeof restoreButton.props.onClick === 'function', 'restore-defaults button rendered')
assert.ok(defaultPresetButton && opencodePresetButton, 'both preset buttons rendered')
assert.deepEqual(activePresetLabels, ['preset.default'], 'Default preset is active for fresh settings')
assert.equal(face.store.get().settings.events.turn_end.sound, 'tide-chime', 'fresh settings are the Default preset')

// Clicking restore (confirmed) applies the Default preset through the presets route.
let confirmed = 0
globalThis.confirm = () => { confirmed += 1; return true }
restoreButton.props.onClick()
await new Promise(resolve => setTimeout(resolve, 30))
assert.equal(confirmed, 1, 'restore asks for confirmation')
const restoreCall = calls.find(c => c.method === 'POST' && c.url === '/api/dsh-notification-sound/presets' && c.body && JSON.parse(c.body).preset === 'default')
assert.ok(restoreCall, 'restore applies preset "default"')
assert.equal(face.store.get().appliedPreset, 'default', 'restore marks the Default preset applied')
assert.equal(face.store.get().settings.events.turn_end.sound, 'tide-chime', 'restored settings applied to store')

// Clicking the Opencode preset button applies the OpenCode mapping.
opencodePresetButton.props.onClick()
await new Promise(resolve => setTimeout(resolve, 30))
const opencodeCall = calls.find(c => c.method === 'POST' && c.url === '/api/dsh-notification-sound/presets' && c.body && JSON.parse(c.body).preset === 'opencode')
assert.ok(opencodeCall, 'Opencode preset button applies preset "opencode"')
assert.equal(face.store.get().appliedPreset, 'opencode', 'applied preset recorded')
assert.deepEqual(
  Object.fromEntries(Object.entries(face.store.get().settings.events).map(([k, v]) => [k, v.sound])),
  { turn_end: 'bip-bop-01', approval: 'staplebops-06', question: 'bip-bop-03', error: 'nope-03', agent: 'yup-01', click: 'drop-tick' },
  'Opencode preset sounds applied to store',
)
// Re-render: the Opencode preset is now the highlighted one.
const tree2 = component(face)
const activeAfter = []
walk(tree2, n => { if (n.type === 'button' && n.props['aria-pressed'] === 'true') activeAfter.push(n.props.children) })
assert.deepEqual(activeAfter, ['preset.opencode'], 'Opencode preset highlighted when active')

// Cancelling the confirmation must not call the host.
globalThis.confirm = () => false
const before = calls.length
restoreButton.props.onClick()
opencodePresetButton.props.onClick()
await new Promise(resolve => setTimeout(resolve, 10))
assert.equal(calls.length, before, 'cancelled restore sends no request')

// dispose: run every effect cleanup; must not throw
for (const dispose of effects) { if (dispose) dispose() }
for (const dispose of cleanups) dispose()

console.log('client smoke test passed (' + fetchCalls + ' fetches)')
