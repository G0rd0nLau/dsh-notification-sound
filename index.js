// dsh-notification-sound — Host half.
// Listens to Harness events (turn end, approval, question, error, subagent),
// keeps a small in-memory notification queue for the Client to poll, persists
// settings and imported sounds under $DSH_HOME/dsh-notification-sound, and serves JSON +
// audio routes on the web server. The Client half (client.js) owns the UI and
// audio playback.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const inject = ['webServer']

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)))
const DSH_HOME = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
const DATA_DIR = path.join(DSH_HOME, 'dsh-notification-sound')
const CUSTOM_DIR = path.join(DATA_DIR, 'custom')
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json')
const LIBRARY_FILE = path.join(DATA_DIR, 'library.json')
const API = '/api/dsh-notification-sound'

// One-time migration from the data directory of the previous package name.
const LEGACY_DATA_DIR = path.join(DSH_HOME, 'dsh-sounds')
if (!fs.existsSync(DATA_DIR) && fs.existsSync(LEGACY_DATA_DIR)) {
  try { fs.renameSync(LEGACY_DATA_DIR, DATA_DIR) } catch { /* fall back to fresh defaults */ }
}

/** Notification ring size: the Client polls once a second, so 200 is ~3 minutes of backlog. */
const EVENTS_MAX = 200
/** Minimum spacing between two notifications of one kind, to coalesce bursts (retries). */
const KIND_COALESCE_MS = { error: 2500 }
const IMPORT_MAX_BYTES = 4 * 1024 * 1024
const AUDIO_EXT = new Set(['wav', 'mp3', 'ogg', 'opus', 'm4a', 'aac', 'flac', 'webm'])
const AUDIO_MIME = {
  wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', opus: 'audio/ogg',
  m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', webm: 'audio/webm',
}
const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'referrer-policy': 'no-referrer' }

function writeJson(res, status, body) {
  res.writeHead(status, JSON_HEADERS)
  res.end(JSON.stringify(body))
}

function atomicWrite(file, text) {
  const tmp = file + '.tmp-' + crypto.randomBytes(4).toString('hex')
  fs.writeFileSync(tmp, text)
  fs.renameSync(tmp, file)
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return fallback }
}

function mkdir() { fs.mkdirSync(CUSTOM_DIR, { recursive: true }) }

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const events = []
let seq = 0
const lastOf = {}

function notify(kind) {
  const now = Date.now()
  const coalesce = KIND_COALESCE_MS[kind]
  if (coalesce && lastOf[kind] && now - lastOf[kind] < coalesce) return
  lastOf[kind] = now
  events.push({ seq: ++seq, kind, ts: now })
  if (events.length > EVENTS_MAX) events.splice(0, events.length - EVENTS_MAX)
}

/**
 * Named presets. `default` is the deep-sea original mapping (the shipped
 * default); `opencode` mirrors OpenCode's built-in attention mapping (MIT,
 * see THIRD_PARTY_NOTICES.md): done -> bip-bop-01, permission -> staplebops-06,
 * question -> bip-bop-03, error -> nope-03, subagent_done -> yup-01.
 */
const PRESETS = {
  default: {
    enabled: true,
    volume: 0.7,
    events: {
      // The tuned preset from the settings screenshot: every event at 30%
      // volume, tide-chime reused for answer complete and subagent finished,
      // and the click sound switched off by default.
      turn_end: { enabled: true, sound: 'tide-chime', volume: 0.3 },
      approval: { enabled: true, sound: 'sonar-ping', volume: 0.3 },
      question: { enabled: true, sound: 'bubble-rise', volume: 0.3 },
      error: { enabled: true, sound: 'abyss-fall', volume: 0.3 },
      agent: { enabled: true, sound: 'tide-chime', volume: 0.3 },
      click: { enabled: false, sound: 'drop-tick', volume: 0.3 },
    },
  },
  opencode: {
    enabled: true,
    volume: 0.7,
    events: {
      turn_end: { enabled: true, sound: 'bip-bop-01', volume: 0.8 },
      approval: { enabled: true, sound: 'staplebops-06', volume: 0.8 },
      question: { enabled: true, sound: 'bip-bop-03', volume: 0.8 },
      error: { enabled: true, sound: 'nope-03', volume: 0.8 },
      agent: { enabled: true, sound: 'yup-01', volume: 0.8 },
      click: { enabled: true, sound: 'drop-tick', volume: 0.35 },
    },
  },
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function defaultSettings() {
  return clone(PRESETS.default)
}

function presetSettings(name) {
  if (!Object.hasOwn(PRESETS, name)) throw new Error('unknown-preset')
  return clone(PRESETS[name])
}

function sanitizeSettings(input, fallback) {
  const out = fallback
  if (typeof input.enabled === 'boolean') out.enabled = input.enabled
  if (typeof input.volume === 'number' && Number.isFinite(input.volume)) out.volume = Math.max(0, Math.min(1, input.volume))
  for (const kind of Object.keys(fallback.events)) {
    const src = input.events && input.events[kind]
    if (!src || typeof src !== 'object') continue
    const dst = out.events[kind]
    if (typeof src.enabled === 'boolean') dst.enabled = src.enabled
    if (typeof src.sound === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(src.sound)) dst.sound = src.sound
    if (typeof src.volume === 'number' && Number.isFinite(src.volume)) dst.volume = Math.max(0, Math.min(1, src.volume))
  }
  return out
}

function defaultEventOf(kind) {
  return PRESETS.default.events[kind]
}

/** Display order of the original deep-sea pack; anything not listed falls back to alphabetical. */
const DEEPSEA_ORDER = ['tide-chime', 'sonar-ping', 'whale-song', 'abyss-fall', 'bubble-rise', 'drop-tick']

/** Built-in sounds: original deep-sea pack (assets/deepsea/*.wav) + OpenCode clips (assets/opencode/*.mp3). */
const builtinLibrary = [
  { dir: 'deepsea', ext: 'wav', pack: () => 'deepsea' },
  { dir: 'opencode', ext: 'mp3', pack: id => id.replace(/-\d+$/, '') },
].flatMap(({ dir, ext, pack }) => {
  const abs = path.join(PKG_ROOT, 'assets', dir)
  return fs.readdirSync(abs).filter(f => f.endsWith('.' + ext)).sort().map(f => {
    const id = f.slice(0, -(ext.length + 1))
    const st = fs.statSync(path.join(abs, f))
    return { id, name: id, pack: pack(id), ext, dir, builtin: true, bytes: st.size }
  })
    .sort((a, b) => dir === 'deepsea' ? DEEPSEA_ORDER.indexOf(a.id) - DEEPSEA_ORDER.indexOf(b.id) : 0)
})

let customLibrary = readJson(LIBRARY_FILE, [])
if (!Array.isArray(customLibrary)) customLibrary = []

function saveLibrary() {
  mkdir()
  atomicWrite(LIBRARY_FILE, JSON.stringify(customLibrary, null, 2))
}

function soundFileOf(id) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(id || ''))) return undefined
  const builtin = builtinLibrary.find(s => s.id === id)
  if (builtin) return path.join(PKG_ROOT, 'assets', builtin.dir, id + '.' + builtin.ext)
  const entry = customLibrary.find(s => s.id === id)
  if (entry) return path.join(CUSTOM_DIR, entry.id + '.' + entry.ext)
  return undefined
}

function soundExists(id) {
  return builtinLibrary.some(s => s.id === id) || customLibrary.some(s => s.id === id)
}

/** Reset event sounds that are no longer in the library (removed or stale ids). */
function validateSoundIds(candidate) {
  for (const kind of Object.keys(candidate.events)) {
    if (!soundExists(candidate.events[kind].sound)) {
      candidate.events[kind] = { ...defaultEventOf(kind), volume: candidate.events[kind].volume }
    }
  }
  return candidate
}

let settings = validateSoundIds(sanitizeSettings(readJson(SETTINGS_FILE, null) ?? defaultSettings(), defaultSettings()))

function saveSettings() {
  mkdir()
  atomicWrite(SETTINGS_FILE, JSON.stringify(settings, null, 2))
}

// ---------------------------------------------------------------------------
// Request guard: loopback or admitted by the connection service (dsh-pet pattern)
// ---------------------------------------------------------------------------

function isLoopbackHostname(hn) {
  const h = String(hn || '').toLowerCase().replace(/^\[/, '').replace(/\]$/, '')
  if (!h) return false
  if (h === 'localhost' || h.endsWith('.localhost')) return true
  if (h === '::1') return true
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h)
  if (!m || Number(m[1]) !== 127) return false
  return [m[2], m[3], m[4]].every(x => Number(x) <= 255)
}

function isAllowed(ctx, req) {
  try {
    const host = req.headers.host
    if (typeof host !== 'string' || host.length === 0 || /[\s@/\\?#]/.test(host)) return false
    const hostUrl = new URL('http://' + host)
    if (req.headers['sec-fetch-site'] === 'cross-site') return false
    const origin = req.headers.origin
    if (origin !== undefined) {
      if (typeof origin !== 'string' || origin === '') return false
      try { if (new URL(origin).host !== hostUrl.host) return false } catch { return false }
    }
    if (isLoopbackHostname(hostUrl.hostname)) return true
    const connection = (typeof ctx.get === 'function' ? ctx.get('connection', false) : undefined) || ctx.connection
    if (connection && typeof connection.admit === 'function') {
      const admission = connection.admit(req)
      return admission != null && admission.rejection === undefined && admission.peer !== undefined
    }
    return false
  } catch { return false }
}

function guard(ctx, req, res) {
  if (isAllowed(ctx, req)) return true
  writeJson(res, 403, { ok: false, error: 'forbidden' })
  return false
}

async function readJsonBody(req, maxBytes) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) { req.destroy(); return null }
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return null }
}

function requireMethod(req, res, method) {
  if (req.method === method) return true
  writeJson(res, 405, { ok: false, error: 'method-not-allowed' })
  return false
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

function libraryView() {
  return [...builtinLibrary.map(({ dir, ...s }) => s), ...customLibrary.map(s => ({ ...s, builtin: false }))]
}

function makeRoutes(ctx) {
  const get = (p, run) => ({
    kind: 'exact', path: p, auth: 'anonymous',
    handler: (req, res) => {
      if (!guard(ctx, req, res)) return
      if (!requireMethod(req, res, 'GET')) return
      return Promise.resolve(run(req)).then(v => writeJson(res, 200, v), e => writeJson(res, 500, { ok: false, error: String(e && e.message || e) }))
    },
  })
  const post = (p, run) => ({
    kind: 'exact', path: p, auth: 'anonymous',
    handler: (req, res) => {
      if (!guard(ctx, req, res)) return
      if (!requireMethod(req, res, 'POST')) return
      return readJsonBody(req, IMPORT_MAX_BYTES * 2).then(async body => {
        try {
          const value = await run(body && typeof body === 'object' ? body : {})
          writeJson(res, 200, value)
        } catch (error) {
          writeJson(res, 400, { ok: false, error: String(error && error.message || error) })
        }
      })
    },
  })

  return [
    get(API + '/state', () => ({ ok: true, settings, presets: PRESETS, library: libraryView(), cursor: seq })),
    get(API + '/events', (req) => {
      const since = Number(new URL(req.url || '/', 'http://dsh-notification-sound.local').searchParams.get('since'))
      const from = Number.isFinite(since) ? since : 0
      return { ok: true, events: events.filter(e => e.seq > from), cursor: seq }
    }),
    post(API + '/settings', (body) => {
      const input = body.settings && typeof body.settings === 'object' ? body.settings : body
      settings = validateSoundIds(sanitizeSettings(input, settings))
      saveSettings()
      return { ok: true, settings }
    }),
    post(API + '/presets', (body) => {
      const name = String(body.preset || '')
      if (!Object.hasOwn(PRESETS, name)) throw new Error('unknown-preset')
      settings = presetSettings(name)
      saveSettings()
      return { ok: true, settings, preset: name }
    }),
    post(API + '/defaults', () => {
      settings = presetSettings('default')
      saveSettings()
      return { ok: true, settings }
    }),
    post(API + '/import', (body) => {
      const name = String(body.name || '').trim().slice(0, 40)
      const ext = String(body.ext || '').toLowerCase()
      const data = String(body.data || '')
      if (!name) throw new Error('name-required')
      if (!AUDIO_EXT.has(ext)) throw new Error('unsupported-format:' + ext)
      const bytes = Buffer.from(data, 'base64')
      if (bytes.length < 64) throw new Error('empty-file')
      if (bytes.length > IMPORT_MAX_BYTES) throw new Error('file-too-large')
      mkdir()
      const slug = name.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).toLowerCase() || 'sound'
      let id = slug
      while (soundFileOf(id) !== undefined) id = slug + '-' + crypto.randomBytes(3).toString('hex')
      fs.writeFileSync(path.join(CUSTOM_DIR, id + '.' + ext), bytes)
      const entry = { id, name, ext, builtin: false, bytes: bytes.length, addedAt: Date.now() }
      customLibrary.push(entry)
      saveLibrary()
      return { ok: true, sound: entry, library: libraryView() }
    }),
    post(API + '/remove', (body) => {
      const id = String(body.id || '')
      const idx = customLibrary.findIndex(s => s.id === id)
      if (idx < 0) throw new Error('not-found-or-builtin')
      const [entry] = customLibrary.splice(idx, 1)
      try { fs.unlinkSync(path.join(CUSTOM_DIR, entry.id + '.' + entry.ext)) } catch { /* already gone */ }
      // Reset any event that pointed at the removed sound to its built-in default.
      validateSoundIds(settings)
      saveSettings()
      saveLibrary()
      return { ok: true, settings, library: libraryView() }
    }),
    fileRoute(ctx),
  ]
}

// The file route streams audio bytes, so it bypasses the JSON helpers.
function fileRoute(ctx) {
  return {
    kind: 'exact', path: API + '/file', auth: 'anonymous',
    handler: (req, res) => {
      if (!guard(ctx, req, res)) return
      if (!requireMethod(req, res, 'GET')) return
      const id = new URL(req.url || '/', 'http://dsh-notification-sound.local').searchParams.get('id') || ''
      const file = soundFileOf(id)
      if (file === undefined) { writeJson(res, 404, { ok: false, error: 'sound-not-found' }); return }
      let entry
      try { entry = fs.readFileSync(file) } catch { writeJson(res, 404, { ok: false, error: 'sound-not-found' }); return }
      const ext = path.extname(file).slice(1).toLowerCase()
      res.writeHead(200, { 'content-type': AUDIO_MIME[ext] || 'application/octet-stream', 'content-length': entry.length, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' })
      res.end(entry)
    },
  }
}

// ---------------------------------------------------------------------------
// Event detection
// ---------------------------------------------------------------------------

function eventKindOf(session, event, subagentSessions) {
  const type = String((event && event.type) || '')
  const data = (event && event.data) || {}
  if (type === 'approval/asked') return 'approval'
  if (type === 'tool/call' && String(data.name || data.toolName || '') === 'ask_user_question') return 'question'
  if (type === 'turn/end') {
    if (subagentSessions.has(String(session && session.id))) return null
    const reason = String((data.reason && data.reason.kind) || 'completed')
    // "Answer complete" only when the assistant actually finished; blocked
    // turns are covered by the approval/question sound, errors by agent/error.
    return reason === 'completed' || reason === 'max-tokens' ? 'turn_end' : null
  }
  return null
}

// ---------------------------------------------------------------------------
// Plugin entry
// ---------------------------------------------------------------------------

export function apply(ctx) {
  const disposers = []
  ctx.effect(() => () => { for (const d of disposers) { try { d() } catch { /* best effort */ } } })

  const subagentSessions = new Set()
  disposers.push(ctx.on('subagent/start', info => {
    const id = info && info.id != null ? String(info.id) : ''
    if (!id) return
    if (subagentSessions.size >= 1000) for (const k of subagentSessions) { if (subagentSessions.size <= 500) break; subagentSessions.delete(k) }
    subagentSessions.add(id)
  }))
  disposers.push(ctx.on('subagent/end', info => {
    const id = info && info.id != null ? String(info.id) : ''
    if (id) subagentSessions.delete(id)
    notify('agent')
  }))
  disposers.push(ctx.on('agent/error', () => notify('error')))
  disposers.push(ctx.on('session/event', (session, event) => {
    const kind = eventKindOf(session, event, subagentSessions)
    if (kind) notify(kind)
  }))

  const routes = makeRoutes(ctx)
  for (const route of routes) disposers.push(ctx.webServer.register(route))
}
