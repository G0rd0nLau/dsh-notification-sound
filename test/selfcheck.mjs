// One runnable check: validates the manifest, the plugin files the bundle
// declares, and every built-in WAV header. Run: node test/selfcheck.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let failed = 0
const ok = (cond, label) => { console.log((cond ? 'OK  ' : 'FAIL') + ' ' + label); if (!cond) failed++ }

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
ok(pkg.name === 'dsh-notification-sound', 'package name')
ok(typeof pkg.engines?.dsh === 'string' && pkg.engines.dsh.length > 0, 'engines.dsh declared')
ok(pkg.dsh?.bundle?.patch === './cordis.patch.yml' && fs.existsSync(path.join(ROOT, 'cordis.patch.yml')), 'bundle patch present')
ok(pkg.dsh?.client?.platform === 'web', 'client platform declared')
for (const key of ['.', './client', './locale/*.json', './icon']) {
  ok(pkg.exports?.[key] != null, 'export ' + key)
}
for (const file of pkg.files) {
  const hits = file.includes('*')
    ? (fs.existsSync(path.join(ROOT, path.dirname(file))) ? true : false)
    : fs.existsSync(path.join(ROOT, file))
  ok(hits, 'files entry exists: ' + file)
}

const patch = fs.readFileSync(path.join(ROOT, 'cordis.patch.yml'), 'utf8')
ok(/id:\s*dsh-notification-sound/.test(patch) && /name:\s*dsh-notification-sound/.test(patch), 'patch inserts dsh-notification-sound row')

const host = fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8')
ok(/export const inject = \['webServer'\]/.test(host), 'host injects webServer')
ok(host.includes('turn/end') && host.includes('approval/asked') && host.includes('ask_user_question'), 'host detects the five events')

const client = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')
ok(client.includes("window.__ModuleLoader__.load({") && client.includes("id: 'dsh-notification-sound'"), 'client module loader id')
ok(client.includes("'settings.section'") && client.includes("id: 'dsh-notification-sound'"), 'client registers settings section')

for (const locale of ['en', 'zh']) {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale', locale + '.json'), 'utf8'))
  ok(meta.meta?.title && meta.meta?.description, 'locale meta ' + locale)
  const detail = path.join(ROOT, meta.meta.detail || '')
  ok(fs.existsSync(detail), 'locale ' + locale + ' detail document exists')
}

// OpenCode library: 45 mp3 clips in five packs.
const ocDir = path.join(ROOT, 'assets', 'opencode')
const ocFiles = fs.readdirSync(ocDir).filter(f => f.endsWith('.mp3'))
ok(ocFiles.length === 45, 'opencode library has 45 clips (got ' + ocFiles.length + ')')
for (const f of ocFiles) {
  const st = fs.statSync(path.join(ocDir, f))
  ok(st.size > 1000, 'opencode clip non-empty: ' + f)
}
// Original deep-sea pack: six synthesized WAVs with valid headers.
const deepDir = path.join(ROOT, 'assets', 'deepsea')
const deepNames = ['abyss-fall', 'bubble-rise', 'drop-tick', 'sonar-ping', 'tide-chime', 'whale-song']
for (const name of deepNames) {
  const file = path.join(deepDir, name + '.wav')
  ok(fs.existsSync(file), 'deepsea sound ' + name)
  if (fs.existsSync(file)) {
    const b = fs.readFileSync(file)
    ok(b.length > 44 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WAVE'
      && b.readUInt32LE(4) === b.length - 8 && b.readUInt32LE(40) === b.length - 44
      && b.readUInt16LE(34) === 16, 'deepsea WAV header ' + name)
  }
}
ok(fs.readdirSync(deepDir).filter(f => f.endsWith('.wav')).length === deepNames.length, 'deepsea pack has exactly ' + deepNames.length + ' wavs')
ok(fs.existsSync(path.join(ocDir, 'LICENSE')), 'opencode LICENSE retained')
ok(fs.existsSync(path.join(ROOT, 'THIRD_PARTY_NOTICES.md')), 'third-party notice present')
const defaultsExpect = { turn_end: 'tide-chime', approval: 'whale-song', question: 'bubble-rise', error: 'abyss-fall', agent: 'sonar-ping', click: 'drop-tick' }
for (const [event, id] of Object.entries(defaultsExpect)) {
  const file = deepNames.includes(id) ? path.join(deepDir, id + '.wav') : path.join(ocDir, id + '.mp3')
  ok(fs.existsSync(file), 'default preset mapping ' + event + ' -> ' + id)
}
for (const [event, id] of Object.entries({ turn_end: 'bip-bop-01', approval: 'staplebops-06', question: 'bip-bop-03', error: 'nope-03', agent: 'yup-01', click: 'drop-tick' })) {
  ok(host.includes(`'${id}'`), 'opencode preset keeps ' + event + ' -> ' + id)
}
ok(host.includes("API + '/presets'"), 'host serves preset route')
ok(host.includes("API + '/defaults'"), 'host serves restore-defaults route')
ok(client.includes('function restoreDefaults') && client.includes("t('restore.button')"), 'client has restore-defaults button')
ok(client.includes("'preset.opencode': 'Opencode预设'") && client.includes("'preset.default': '默认预设'"), 'preset names localized')

const icon = fs.readFileSync(path.join(ROOT, 'icon.svg'), 'utf8')
ok(icon.startsWith('<svg') && /viewBox="0 0 64 64"/.test(icon), 'icon.svg valid 64x64')
const preview = fs.readFileSync(path.join(ROOT, 'docs', 'preview.svg'), 'utf8')
ok(preview.startsWith('<svg') && /viewBox="0 0 640 300"/.test(preview) && !/<text/i.test(preview), 'preview.svg 640x300 text-free')

if (failed) { console.error(failed + ' check(s) failed'); process.exit(1) }
console.log('all checks passed')
