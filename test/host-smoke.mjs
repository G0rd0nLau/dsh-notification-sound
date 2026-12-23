// Executes index.js in Node: applies the plugin to a stub context, feeds it
// session/host events, and calls the served routes with stub requests.
// Run: node test/host-smoke.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-notification-sound-test-'))
process.env.DSH_HOME = TMP

const plugin = await import('../index.js')
assert.deepEqual(plugin.inject, ['webServer'], 'plugin injects webServer')
assert.equal(typeof plugin.apply, 'function', 'plugin exports apply')

const routes = []
const listeners = new Map()
const ctx = {
  on(name, fn) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(fn); return () => {} },
  effect(fn) { fn(); return () => {} },
  webServer: { register(route) { routes.push(route); return () => {} } },
}
plugin.apply(ctx)

const PATHS = routes.map(r => r.path)
for (const p of ['/api/dsh-notification-sound/state', '/api/dsh-notification-sound/events', '/api/dsh-notification-sound/settings', '/api/dsh-notification-sound/import', '/api/dsh-notification-sound/remove', '/api/dsh-notification-sound/file']) {
  assert.ok(PATHS.includes(p), 'route registered: ' + p)
}
for (const name of ['session/event', 'agent/error', 'subagent/start', 'subagent/end']) {
  assert.ok(listeners.has(name), 'listener registered: ' + name)
}

// --- fake request/response plumbing
function makeRes() {
  const res = {
    status: 0, headers: {}, body: '',
    writeHead(status, headers) { res.status = status; res.headers = headers || {} },
    end(body) { res.body = body == null ? '' : String(body) },
  }
  return res
}
const HEADERS = { host: 'localhost:8476' }
async function get(routePath, url = routePath) {
  const route = routes.find(r => r.path === routePath)
  const res = makeRes()
  await route.handler({ method: 'GET', headers: HEADERS, url }, res)
  return res
}
function post(routePath, body) {
  const route = routes.find(r => r.path === routePath)
  const res = makeRes()
  const payload = Buffer.from(JSON.stringify(body))
  const req = {
    method: 'POST', headers: HEADERS, url: routePath,
    async *[Symbol.asyncIterator]() { yield payload },
  }
  return Promise.resolve(route.handler(req, res)).then(() => res)
}

// --- state
let res = await get('/api/dsh-notification-sound/state')
const state = JSON.parse(res.body)
assert.equal(res.status, 200)
assert.equal(state.ok, true)
assert.ok(state.settings.enabled === true, 'default settings served')
assert.equal(state.library.filter(s => s.builtin).length, 51, 'built-in sounds listed (45 opencode + 6 deepsea)')
assert.equal(state.library.filter(s => s.pack === 'deepsea').length, 6, 'deepsea pack listed')
assert.equal(state.settings.events.turn_end.sound, 'tide-chime', 'default preset turn_end')
assert.equal(state.settings.events.approval.sound, 'sonar-ping', 'default preset approval')
assert.equal(state.settings.events.question.sound, 'bubble-rise', 'default preset question')
assert.equal(state.settings.events.error.sound, 'abyss-fall', 'default preset error')
assert.equal(state.settings.events.agent.sound, 'tide-chime', 'default preset agent')
assert.equal(state.settings.events.click.sound, 'drop-tick', 'default click is the deep-sea drop tick')
assert.equal(state.settings.events.click.enabled, false, 'default preset keeps the click sound off')
for (const kind of ['turn_end', 'approval', 'question', 'error', 'agent', 'click']) {
  assert.equal(state.settings.events[kind].volume, 0.3, 'default preset volume 30% for ' + kind)
}
assert.equal(state.presets.default.events.turn_end.sound, 'tide-chime', 'default preset exposed')
assert.equal(state.presets.opencode.events.turn_end.sound, 'bip-bop-01', 'opencode preset turn_end')
assert.equal(state.presets.opencode.events.approval.sound, 'staplebops-06', 'opencode preset approval')
assert.equal(state.presets.opencode.events.question.sound, 'bip-bop-03', 'opencode preset question')
assert.equal(state.presets.opencode.events.error.sound, 'nope-03', 'opencode preset error')
assert.equal(state.presets.opencode.events.agent.sound, 'yup-01', 'opencode preset agent')
assert.equal(typeof state.cursor, 'number')

// --- events fire and are served (main session)
listeners.get('session/event')[0]({ id: 's-main' }, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
listeners.get('session/event')[0]({ id: 's-main' }, { type: 'approval/asked', data: { id: 'a1' } })
listeners.get('session/event')[0]({ id: 's-main' }, { type: 'tool/call', data: { name: 'ask_user_question' } })
listeners.get('agent/error')[0]()
listeners.get('subagent/start')[0]({ id: 's-child' })
// subagent turn/end must NOT raise turn_end
listeners.get('session/event')[0]({ id: 's-child' }, { type: 'turn/end', data: { reason: { kind: 'completed' } } })
listeners.get('subagent/end')[0]({ id: 's-child' })
// blocked turn end must not raise turn_end
listeners.get('session/event')[0]({ id: 's-main' }, { type: 'turn/end', data: { reason: { kind: 'blocked' } } })

res = await get('/api/dsh-notification-sound/events', '/api/dsh-notification-sound/events?since=0')
const events = JSON.parse(res.body).events.map(e => e.kind)
assert.deepEqual(events, ['turn_end', 'approval', 'question', 'error', 'agent'], 'notification kinds: ' + events.join(','))

// --- settings persistence round-trip
res = await post('/api/dsh-notification-sound/settings', { settings: { enabled: false, volume: 2, events: { click: { enabled: false, sound: 'drop-tick', volume: 0.2 } }, junk: 'dropped' } })
assert.equal(JSON.parse(res.body).ok, true)
assert.equal(JSON.parse(res.body).settings.enabled, false)
assert.equal(JSON.parse(res.body).settings.volume, 1, 'volume clamped')
assert.equal(JSON.parse(res.body).settings.events.click.enabled, false)
assert.equal(JSON.parse(res.body).settings.events.junk, undefined, 'unknown keys dropped')
const saved = JSON.parse(fs.readFileSync(path.join(TMP, 'dsh-notification-sound', 'settings.json'), 'utf8'))
assert.equal(saved.enabled, false, 'settings persisted to disk')

// --- stale sound ids are reset to defaults on save
res = await post('/api/dsh-notification-sound/settings', { settings: { events: { error: { enabled: true, sound: 'ghost-sound', volume: 0.5 } } } })
assert.equal(JSON.parse(res.body).settings.events.error.sound, 'abyss-fall', 'stale sound id reset to default')
res = await get('/api/dsh-notification-sound/state')
assert.equal(JSON.parse(res.body).settings.events.error.sound, 'abyss-fall', 'reset persisted')

// --- OpenCode clip is served as audio/mpeg
res = await get('/api/dsh-notification-sound/file', '/api/dsh-notification-sound/file?id=bip-bop-01')
assert.equal(res.status, 200, 'opencode clip served')
assert.equal(res.headers['content-type'], 'audio/mpeg')

// --- deep-sea original clip is served as audio/wav
res = await get('/api/dsh-notification-sound/file', '/api/dsh-notification-sound/file?id=tide-chime')
assert.equal(res.status, 200, 'deepsea clip served')
assert.equal(res.headers['content-type'], 'audio/wav')
assert.ok(res.body.length > 100000, 'deepsea clip bytes served')

// --- import + file serve + remove
const wav = fs.readFileSync(new URL('../assets/deepsea/drop-tick.wav', import.meta.url))
res = await post('/api/dsh-notification-sound/import', { name: 'My Click!', ext: 'wav', data: wav.toString('base64') })
const imported = JSON.parse(res.body)
assert.equal(imported.ok, true, 'import ok: ' + res.body)
const soundId = imported.sound.id
assert.ok(/^[a-z0-9-]+$/.test(soundId), 'slug id')
assert.ok(imported.library.some(s => s.id === soundId && !s.builtin), 'custom sound in library')

res = await get('/api/dsh-notification-sound/file', '/api/dsh-notification-sound/file?id=' + encodeURIComponent(soundId))
assert.equal(res.status, 200, 'custom sound served')
assert.equal(res.headers['content-type'], 'audio/wav')
assert.ok(res.body.length > 100, 'sound bytes served')

res = await get('/api/dsh-notification-sound/file', '/api/dsh-notification-sound/file?id=' + encodeURIComponent('../../secret'))
assert.notEqual(res.status, 200, 'path traversal rejected')

res = await post('/api/dsh-notification-sound/import', { name: 'bad', ext: 'exe', data: 'x' })
assert.equal(JSON.parse(res.body).ok, false, 'bad extension rejected')

res = await post('/api/dsh-notification-sound/remove', { id: soundId })
assert.equal(JSON.parse(res.body).ok, true, 'custom sound removed')
res = await get('/api/dsh-notification-sound/file', '/api/dsh-notification-sound/file?id=' + encodeURIComponent(soundId))
assert.equal(res.status, 404, 'removed sound no longer served')

// --- restore defaults: resets events/volume/switches, keeps custom sounds
const wav2 = fs.readFileSync(new URL('../assets/deepsea/whale-song.wav', import.meta.url))
res = await post('/api/dsh-notification-sound/import', { name: 'Keep me', ext: 'wav', data: wav2.toString('base64') })
const keepId = JSON.parse(res.body).sound.id
res = await post('/api/dsh-notification-sound/settings', { settings: { enabled: false, volume: 0.2, events: { turn_end: { enabled: false, sound: keepId, volume: 0.3 } } } })
assert.equal(JSON.parse(res.body).settings.events.turn_end.sound, keepId)
res = await post('/api/dsh-notification-sound/defaults', {})
const restored = JSON.parse(res.body)
assert.equal(restored.ok, true, 'restore defaults ok')
assert.equal(restored.settings.enabled, true, 'master enabled restored')
assert.equal(restored.settings.volume, 0.7, 'master volume restored')
assert.equal(restored.settings.events.turn_end.sound, 'tide-chime', 'turn_end sound restored to Default preset')
assert.equal(restored.settings.events.turn_end.enabled, true, 'turn_end enabled restored')
assert.equal(restored.settings.events.turn_end.volume, 0.3, 'turn_end volume restored')
assert.equal(restored.settings.events.click.enabled, false, 'click switch restored to off')
assert.equal(restored.settings.events.click.sound, 'drop-tick', 'click sound restored')
assert.equal(restored.settings.events.click.volume, 0.3, 'click volume restored')
res = await get('/api/dsh-notification-sound/state')
const afterRestore = JSON.parse(res.body)
assert.equal(afterRestore.settings.events.agent.sound, 'tide-chime', 'restore persisted')
assert.ok(afterRestore.library.some(s => s.id === keepId), 'custom sound kept after restore')
const onDisk = JSON.parse(fs.readFileSync(path.join(TMP, 'dsh-notification-sound', 'settings.json'), 'utf8'))
assert.equal(onDisk.events.turn_end.sound, 'tide-chime', 'restored settings written to disk')

// --- applying the OpenCode preset: all six mappings, volume and switches reset, custom sounds kept
res = await post('/api/dsh-notification-sound/presets', { preset: 'opencode' })
const oc = JSON.parse(res.body)
assert.equal(oc.ok, true, 'opencode preset applied')
assert.equal(oc.preset, 'opencode')
assert.deepEqual(
  Object.fromEntries(Object.entries(oc.settings.events).map(([k, v]) => [k, v.sound])),
  { turn_end: 'bip-bop-01', approval: 'staplebops-06', question: 'bip-bop-03', error: 'nope-03', agent: 'yup-01', click: 'drop-tick' },
  'opencode preset sounds',
)
assert.equal(oc.settings.events.click.enabled, true, 'opencode preset resets switches')
assert.equal(oc.settings.volume, 0.7, 'opencode preset resets master volume')
const ocDisk = JSON.parse(fs.readFileSync(path.join(TMP, 'dsh-notification-sound', 'settings.json'), 'utf8'))
assert.equal(ocDisk.events.turn_end.sound, 'bip-bop-01', 'opencode preset written to disk')
assert.ok(JSON.parse((await get('/api/dsh-notification-sound/state')).body).library.some(s => s.id === keepId), 'custom sound kept after preset apply')

// unknown preset is rejected and changes nothing
res = await post('/api/dsh-notification-sound/presets', { preset: 'nope' })
assert.equal(JSON.parse(res.body).ok, false, 'unknown preset rejected')
res = await get('/api/dsh-notification-sound/state')
assert.equal(JSON.parse(res.body).settings.events.turn_end.sound, 'bip-bop-01', 'rejected preset leaves settings untouched')

// back to the Default preset through the presets route
res = await post('/api/dsh-notification-sound/presets', { preset: 'default' })
assert.equal(JSON.parse(res.body).settings.events.turn_end.sound, 'tide-chime', 'default preset applied via presets route')

// --- guard: cross-site and non-loopback refused
const guardRes = makeRes()
routes.find(r => r.path === '/api/dsh-notification-sound/state').handler({ method: 'GET', headers: { host: 'evil.example.com' }, url: '/' }, guardRes)
assert.equal(guardRes.status, 403, 'non-loopback refused')

fs.rmSync(TMP, { recursive: true, force: true })
console.log('host smoke test passed')
