// dsh-notification-sound — Client half (browser).
// Registers a "Sounds" page in Settings, plays notification sounds through Web
// Audio, polls the Host for notification events once a second, and plays a UI
// click sound on interactive elements. Data and sounds come from the Host
// half's routes (see index.js).
const CSS = `
.dshsnd-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:16px;container-type:inline-size}
.dshsnd-card{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:12px;padding:16px;list-style:none}
.dshsnd-cardTitle{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:22px;margin-bottom:12px}
.dshsnd-fieldList{margin:0;padding:0;list-style:none}
.dshsnd-field{display:flex;flex-direction:column;gap:8px;padding:12px 0}
.dshsnd-field+.dshsnd-field{border-top:1px solid var(--dsw-alias-border-l2)}
.dshsnd-fieldHead{display:flex;align-items:center;justify-content:space-between;gap:12px}
.dshsnd-headActions{display:flex;align-items:center;gap:10px}
.dshsnd-label{color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;min-width:0}
.dshsnd-fieldControls{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.dshsnd-presetRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px}
.dshsnd-mini{display:inline-flex;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.dshsnd-volumeLabel{color:var(--dsw-alias-label-secondary);font-size:12px;font-variant-numeric:tabular-nums}
.dshsnd-field[data-off="1"] .dshsnd-fieldControls{opacity:.55}
.dshsnd-select{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);height:34px;border-radius:8px;padding:0 8px;font:inherit;font-size:13px;max-width:200px}
.dshsnd-select:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
.dshsnd-range{appearance:none;-webkit-appearance:none;background:transparent;width:130px;height:18px;cursor:pointer}
.dshsnd-range::-webkit-slider-runnable-track{background:linear-gradient(to right,var(--dsw-alias-brand-primary) var(--range-fill,0%),color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent) var(--range-fill,0%));border-radius:999px;height:4px}
.dshsnd-range::-moz-range-track{background:linear-gradient(to right,var(--dsw-alias-brand-primary) var(--range-fill,0%),color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent) var(--range-fill,0%));border-radius:999px;height:4px}
.dshsnd-range::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;background:#fff;border:0;border-radius:50%;width:14px;height:14px;margin-top:-5px;box-shadow:0 0 0 1px #0000001f,0 1px 3px #00000040}
.dshsnd-range::-moz-range-thumb{background:#fff;border:0;border-radius:50%;width:14px;height:14px;box-shadow:0 0 0 1px #0000001f,0 1px 3px #00000040}
.dshsnd-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}
.dshsnd-range:disabled{cursor:not-allowed}
.dshsnd-button{appearance:none;font:inherit;font-size:12px;line-height:1.4;color:var(--dsw-alias-label-primary);cursor:pointer;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:5px 12px;transition:background-color .12s,border-color .12s}
.dshsnd-button:hover:not(:disabled){border-color:var(--dsw-alias-label-dimmed);background:var(--dsw-alias-interactive-bg-hover)}
.dshsnd-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshsnd-button:disabled{cursor:default;opacity:.5}
.dshsnd-button.dshsnd-primary{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-label-primary));border-color:transparent;color:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-layer-3));font-weight:600}
.dshsnd-button.dshsnd-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-label-primary));filter:brightness(1.08);border-color:transparent}
.dshsnd-input{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);height:34px;border-radius:8px;padding:0 10px;font:inherit;font-size:13px;width:140px}
.dshsnd-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
.dshsnd-importRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.dshsnd-file{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden}
.dshsnd-fileLabel{display:inline-flex;align-items:center;gap:8px;cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:12px;border:1px dashed var(--dsw-alias-border-l2);border-radius:8px;padding:6px 10px;max-width:220px}
.dshsnd-fileLabel:focus-within{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dshsnd-fileName{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshsnd-customList{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
.dshsnd-customRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.dshsnd-customName{color:var(--dsw-alias-label-primary);font-size:13px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}
.dshsnd-customMeta{color:var(--dsw-alias-label-tertiary);font-size:11px}
.dshsnd-hint{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px;margin:12px 0 0}
.dshsnd-error{color:var(--dsw-alias-state-error-primary,#b42318);font-size:12px;line-height:18px;margin:8px 0 0}
.dshsnd-toggle{appearance:none;background:0 0;border:0;border-radius:999px;padding:0;margin:0;cursor:pointer;display:inline-flex;position:relative;width:36px;height:20px}
.dshsnd-toggle:before{content:"";position:absolute;inset:0;border-radius:999px;background:var(--dsw-alias-label-dimmed);transition:background-color .18s}
.dshsnd-toggle:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-bg-layer-3);box-shadow:0 1px 2px #1414132e;transition:translate .18s}
.dshsnd-toggle[aria-checked="true"]:before{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-label-primary))}
.dshsnd-toggle[aria-checked="true"]:after{translate:16px 0;background:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-layer-3))}
.dshsnd-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.dshsnd-toggle:before,.dshsnd-toggle:after,.dshsnd-button{transition:none}}
@container (width<=520px){.dshsnd-fieldControls{gap:10px}.dshsnd-range{width:110px}}
`

window.__ModuleLoader__.load({
  id: 'dsh-notification-sound',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'dsh-notification-sound'
    const API = '/api/dsh-notification-sound'
    const FILE_URL = id => API + '/file?id=' + encodeURIComponent(id)
    const POLL_MS = 1000
    const AUDIO_IDLE_MS = 60000
    const CLICK_MIN_INTERVAL_MS = 90
    const SAVE_DEBOUNCE_MS = 500
    const IMPORT_MAX_BYTES = 4 * 1024 * 1024
    const IMPORT_EXT = new Set(['wav', 'mp3', 'ogg', 'opus', 'm4a', 'aac', 'flac', 'webm'])

    // ------------------------------------------------------------------ locale
    const dicts = {
      zh: {
        'settings.title': '提示音',
        'master.enable': '启用提示音',
        'master.volume': '主音量',
        'events.turn_end': '回答完成',
        'events.approval': '请求权限',
        'events.question': '提出问题',
        'events.error': '发生错误',
        'events.agent': '智能体完成',
        'events.click': '界面点击',
        'field.enable': '启用',
        'field.sound': '音效',
        'field.volume': '音量',
        'field.preview': '试听',
        'pack.deepsea': '深海原创 · DeepSea',
        'deepsea.tide-chime': '潮汐风铃',
        'deepsea.sonar-ping': '声呐回响',
        'deepsea.whale-song': '鲸歌问答',
        'deepsea.abyss-fall': '深渊下潜',
        'deepsea.bubble-rise': '气泡上浮',
        'deepsea.drop-tick': '水滴轻点',
        'restore.button': '还原默认',
        'restore.confirm': '把所有事件恢复为「默认预设」的音效、音量和开关？已导入的自定义音效不会被删除。',
        'restore.failed': '还原或应用预设失败，请重试。',
        'preset.label': '预设',
        'preset.default': '默认预设',
        'preset.opencode': 'Opencode预设',
        'preset.confirm': '应用「{name}」预设？会覆盖当前所有事件的音效、音量与开关；已导入的自定义音效不会被删除。',
        'preset.done': '已应用「{name}」预设。',
        'import.title': '导入自定义音效',
        'import.name': '名称',
        'import.file': '选择文件',
        'import.button': '导入',
        'import.importing': '导入中…',
        'import.hint': '支持 WAV / MP3 / OGG / M4A / AAC / FLAC / WEBM，单个文件不超过 4 MB。导入后可在上方每个事件的音效下拉框中选择。',
        'import.error.name-required': '请先填写名称。',
        'import.error.unsupported-format': '不支持的音频格式。',
        'import.error.file-too-large': '文件超过 4 MB 上限。',
        'import.error.empty-file': '文件内容无效。',
        'import.error.http': '导入失败，请重试。',
        'import.error.read-failed': '读取文件失败，请重试。',
        'custom.title': '自定义音效',
        'custom.empty': '还没有导入自定义音效。',
        'custom.remove': '删除',
        'loading': '加载中…',
        'load-failed': '提示音设置加载失败，稍后将自动重试。',
        'save-failed': '保存失败，请重试。',
        'remove-failed': '删除失败，请重试。',
        'play-failed': '该音效无法播放（文件可能已损坏）。',
        'autoplay.hint': '受浏览器自动播放策略限制，提示音会在你与本页面的第一次点击 / 按键之后开始工作。',
        'volume.percent': '{p}%',
      },
      en: {
        'settings.title': 'Sounds',
        'master.enable': 'Enable sounds',
        'master.volume': 'Master volume',
        'events.turn_end': 'Answer complete',
        'events.approval': 'Permission request',
        'events.question': 'Question asked',
        'events.error': 'Error',
        'events.agent': 'Subagent finished',
        'events.click': 'UI click',
        'field.enable': 'Enabled',
        'field.sound': 'Sound',
        'field.volume': 'Volume',
        'field.preview': 'Preview',
        'pack.deepsea': 'Deep-sea originals',
        'deepsea.tide-chime': 'Tide chime',
        'deepsea.sonar-ping': 'Sonar ping',
        'deepsea.whale-song': 'Whale song',
        'deepsea.abyss-fall': 'Abyss fall',
        'deepsea.bubble-rise': 'Bubble bloom',
        'deepsea.drop-tick': 'Water drop',
        'restore.button': 'Restore defaults',
        'restore.confirm': 'Restore every event to the Default preset sounds, volumes and switches? Imported custom sounds are kept.',
        'restore.failed': 'Could not apply the preset, try again.',
        'preset.label': 'Preset',
        'preset.default': 'Default preset',
        'preset.opencode': 'Opencode preset',
        'preset.confirm': 'Apply the "{name}" preset? This overwrites every event\'s sound, volume and switch; imported custom sounds are kept.',
        'preset.done': '"{name}" preset applied.',
        'import.title': 'Import custom sound',
        'import.name': 'Name',
        'import.file': 'Choose file',
        'import.button': 'Import',
        'import.importing': 'Importing…',
        'import.hint': 'WAV / MP3 / OGG / M4A / AAC / FLAC / WEBM up to 4 MB each. After importing, pick it in any event\'s sound list above.',
        'import.error.name-required': 'Enter a name first.',
        'import.error.unsupported-format': 'Unsupported audio format.',
        'import.error.file-too-large': 'File exceeds the 4 MB limit.',
        'import.error.empty-file': 'Invalid file content.',
        'import.error.http': 'Import failed, try again.',
        'import.error.read-failed': 'Could not read the file, try again.',
        'custom.title': 'Custom sounds',
        'custom.empty': 'No custom sounds imported yet.',
        'custom.remove': 'Remove',
        'loading': 'Loading…',
        'load-failed': 'Failed to load sound settings; retrying automatically.',
        'save-failed': 'Failed to save, try again.',
        'remove-failed': 'Failed to remove, try again.',
        'play-failed': 'This sound cannot be played (the file may be corrupt).',
        'autoplay.hint': 'Browser autoplay policy: sounds start working after your first click or key press in this page.',
        'volume.percent': '{p}%',
      },
    }

    // ------------------------------------------------------------------ store
    function createStore(initial) {
      let state = initial
      const listeners = new Set()
      return {
        get: () => state,
        set(next) { state = next; for (const fn of listeners) { try { fn(state) } catch { /* render errors surface in React */ } } },
        notify() { state = { ...state }; for (const fn of listeners) { try { fn(state) } catch { /* render errors surface in React */ } } },
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
      }
    }

    function useStore(store) {
      const [state, setState] = React.useState(store.get())
      React.useEffect(() => store.subscribe(setState), [store])
      return state
    }

    // ------------------------------------------------------------------ audio
    const decoded = {} // soundId -> { promise, buffer? }
    let audioCtx = null
    let idleTimer = 0

    function contextOf() {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return null
        audioCtx = new AC({ latencyHint: 'interactive' })
      }
      if (audioCtx.state === 'suspended') { try { audioCtx.resume().catch(() => {}) } catch { /* ignore */ } }
      // Suspend after silence so a running context does not keep the system awake (macOS sleep).
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => { idleTimer = 0; try { if (audioCtx && audioCtx.state === 'running') audioCtx.suspend().catch(() => {}) } catch { /* ignore */ } }, AUDIO_IDLE_MS)
      return audioCtx
    }

    function bufferOf(id) {
      if (!decoded[id]) {
        const entry = { promise: null }
        entry.promise = fetch(FILE_URL(id), { cache: 'no-store' })
          .then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer() })
          .then(raw => new Promise((resolve, reject) => contextOf().decodeAudioData(raw, resolve, reject)))
          .then(buf => { entry.buffer = buf; return buf })
        entry.promise.catch(() => { delete decoded[id] })
        decoded[id] = entry
      }
      return decoded[id]
    }

    function playSound(id, volume) {
      try {
        const entry = bufferOf(id)
        const begin = () => {
          const c = contextOf()
          if (!c || !entry.buffer) return
          store.set({ ...store.get(), playError: '' })
          const src = c.createBufferSource()
          const gain = c.createGain()
          gain.gain.value = Math.max(0, Math.min(2, volume))
          src.buffer = entry.buffer
          src.connect(gain)
          gain.connect(c.destination)
          src.start(0)
        }
        if (entry.buffer) begin()
        else entry.promise.then(begin).catch(() => {
          // Undecodable or unfetchable sound: tell the user instead of a dead click.
          store.set({ ...store.get(), playError: id })
        })
      } catch { store.set({ ...store.get(), playError: id }) }
    }

    function warmSound(id) { try { bufferOf(id).promise.catch(() => {}) } catch { /* ignore */ } }

    // ------------------------------------------------------------------ host api
    async function api(path, body) {
      const res = await fetch(path, body === undefined
        ? { cache: 'no-store' }
        : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) || ('http ' + res.status))
      return data
    }

    // ------------------------------------------------------------------ plugin
    const EVENT_ORDER = ['turn_end', 'approval', 'question', 'error', 'agent', 'click']
    const PRESET_ORDER = ['default', 'opencode']
    const DEFAULT_SOUND_OF = {
      turn_end: 'tide-chime', approval: 'whale-song', question: 'bubble-rise',
      error: 'abyss-fall', agent: 'sonar-ping', click: 'drop-tick',
    }

    const store = createStore({ ready: false, failed: false, settings: null, presets: {}, library: [], importBusy: false, importError: '', saveError: false, removeError: '', playError: '', appliedPreset: '', restoreError: false })
    let cursor = null // null = align to latest without replaying history

    function sameSettings(a, b) {
      if (!a || !b || a.enabled !== b.enabled || a.volume !== b.volume) return false
      for (const kind of EVENT_ORDER) {
        const x = a.events && a.events[kind]
        const y = b.events && b.events[kind]
        if (!x || !y || x.enabled !== y.enabled || x.sound !== y.sound || x.volume !== y.volume) return false
      }
      return true
    }

    function soundUrlFor(kind) {
      const s = store.get().settings
      if (!s) return null
      const ev = s.events[kind]
      if (!ev || !ev.enabled) return null
      const exists = store.get().library.some(lib => lib.id === ev.sound)
      const id = exists ? ev.sound : DEFAULT_SOUND_OF[kind]
      return { id, volume: ev.volume * s.volume }
    }

    function emit(kind) {
      const s = store.get().settings
      if (!s || !s.enabled) return
      const target = soundUrlFor(kind)
      if (target) playSound(target.id, target.volume)
    }

    async function loadState() {
      try {
        const data = await api(API + '/state')
        // Align to the latest event only on the first load; later refreshes
        // (visibility) must not skip events that have not been polled yet.
        if (cursor === null) cursor = data.cursor
        store.set({ ready: true, failed: false, settings: data.settings, presets: data.presets || {}, library: data.library, importBusy: false, importError: '', saveError: false })
        for (const kind of EVENT_ORDER) { const target = soundUrlFor(kind); if (target) warmSound(target.id) }
      } catch {
        store.set({ ...store.get(), failed: true })
      }
    }

    let pollBusy = false
    async function pollEvents() {
      if (pollBusy || cursor === null) return
      pollBusy = true
      try {
        const data = await api(API + '/events?since=' + cursor)
        cursor = data.cursor
        for (const ev of data.events || []) emit(ev.kind)
      } catch { /* next tick retries */ }
      finally { pollBusy = false }
    }

    // Retry a failed save on the next tick, not only on the next manual edit.
    function retrySave() { if (store.get().saveError) persistSettings() }

    let saveTimer = 0
    function persistSettings() {
      clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        saveTimer = 0
        const settings = store.get().settings
        if (!settings) return
        api(API + '/settings', { settings }).then(
          () => store.set({ ...store.get(), saveError: false }),
          () => store.set({ ...store.get(), saveError: true }),
        )
      }, SAVE_DEBOUNCE_MS)
    }

    function updateSettings(mutate) {
      const s = store.get().settings
      if (!s) return
      const next = JSON.parse(JSON.stringify(s))
      mutate(next)
      store.set({ ...store.get(), settings: next, saveError: false, appliedPreset: '' })
      persistSettings()
      for (const kind of EVENT_ORDER) { const target = soundUrlFor(kind); if (target) warmSound(target.id) }
    }

    function applyPreset(t, name, isRestore) {
      const message = t(isRestore ? 'restore.confirm' : 'preset.confirm').replace('{name}', t('preset.' + name))
      if (typeof window.confirm === 'function' && !window.confirm(message)) return
      api(API + '/presets', { preset: name }).then(result => {
        store.set({ ...store.get(), settings: result.settings, appliedPreset: name, restoreError: false, saveError: false })
        for (const kind of EVENT_ORDER) { const target = soundUrlFor(kind); if (target) warmSound(target.id) }
      }, () => store.set({ ...store.get(), restoreError: true, appliedPreset: '' }))
    }

    function restoreDefaults(t) { applyPreset(t, 'default', true) }

    function readAsBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
        reader.onerror = () => reject(new Error('read-failed'))
        reader.readAsDataURL(file)
      })
    }

    function importSound(name, file) {
      if (!file) return Promise.resolve(false)
      const ext = (file.name.split('.').pop() || '').toLowerCase()
      // Cheap client-side pre-validation: skip reading oversized or unsupported files.
      if (!IMPORT_EXT.has(ext)) { store.set({ ...store.get(), importError: 'unsupported-format' }); return Promise.resolve(false) }
      if (file.size > IMPORT_MAX_BYTES) { store.set({ ...store.get(), importError: 'file-too-large' }); return Promise.resolve(false) }
      store.set({ ...store.get(), importBusy: true, importError: '' })
      return readAsBase64(file).then(data =>
        api(API + '/import', { name, ext, data })).then(result => {
        store.set({ ...store.get(), library: result.library, importBusy: false, importError: '' })
        warmSound(result.sound.id)
        return true
      }, error => {
        store.set({ ...store.get(), importBusy: false, importError: String(error && error.message || 'http') })
        return false
      })
    }

    function removeSound(id) {
      api(API + '/remove', { id }).then(result => {
        store.set({ ...store.get(), library: result.library, settings: result.settings, removeError: '' })
      }, () => {
        store.set({ ...store.get(), removeError: 'http' })
      })
    }

    // ------------------------------------------------------------------ ui
    const INTERACTIVE_SELECTOR = 'button, a, summary, select, input:not([type="text"]):not([type="password"]):not([type="number"]):not([type="email"]), [role="button"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"], [role="checkbox"]'
    let lastClickAt = 0

    function onPointerDown(e) {
      // Unlock audio on the first user gesture (browser autoplay policy).
      if (audioCtx === null) contextOf()
      const s = store.get().settings
      if (!s || !s.enabled) return
      const ev = s.events.click
      if (!ev || !ev.enabled) return
      const target = e.target
      if (!(target instanceof Element) || !target.closest(INTERACTIVE_SELECTOR)) return
      // No click chime over this plugin's own controls (previews would double up).
      if (target.closest('.dshsnd-list')) return
      const now = Date.now()
      if (now - lastClickAt < CLICK_MIN_INTERVAL_MS) return
      lastClickAt = now
      playSound(ev.sound, ev.volume * s.volume)
    }

    function startTicker(fn) {
      // A dedicated worker's timer is not throttled when the tab is hidden,
      // so background notifications keep arriving at ~1 s.
      try {
        const src = 'setInterval(function(){postMessage(0)},' + POLL_MS + ')'
        const worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))
        worker.onmessage = fn
        return () => worker.terminate()
      } catch {
        const timer = setInterval(fn, POLL_MS)
        return () => clearInterval(timer)
      }
    }

    const Toggle = props => h('button', {
      type: 'button',
      role: 'switch',
      className: 'dshsnd-toggle',
      'aria-checked': props.checked ? 'true' : 'false',
      'aria-label': props.label,
      onClick: props.onChange,
    })

    function SoundOption(props) {
      return h('option', { value: props.id }, props.label)
    }

    /** Built-in sound options: original deep-sea pack first, then OpenCode clips grouped by pack. */
    function builtinOptions(t, library) {
      const out = []
      const byPack = new Map()
      for (const lib of library) {
        if (!lib.builtin) continue
        const pack = lib.pack || lib.id.replace(/-\d+$/, '')
        if (!byPack.has(pack)) byPack.set(pack, [])
        byPack.get(pack).push(lib)
      }
      for (const [pack, libs] of byPack) {
        const deepsea = pack === 'deepsea'
        out.push(h('optgroup', { key: 'pack-' + pack, label: deepsea ? t('pack.deepsea') : 'OpenCode · ' + pack },
          libs.map(lib => h(SoundOption, { key: lib.id, id: lib.id, label: deepsea ? t('deepsea.' + lib.id) : lib.name }))))
      }
      return out
    }

    function EventRow(props) {
      const { t, kind, settings, library, onChange } = props
      const ev = settings.events[kind] || { enabled: false, sound: DEFAULT_SOUND_OF[kind], volume: 0.8 }
      const exists = library.some(lib => lib.id === ev.sound)
      const soundId = exists ? ev.sound : DEFAULT_SOUND_OF[kind]
      return h('li', { className: 'dshsnd-field', 'data-off': ev.enabled ? undefined : '1' },
        h('div', { className: 'dshsnd-fieldHead' },
          h('span', { className: 'dshsnd-label' }, t('events.' + kind)),
          h(Toggle, {
            checked: ev.enabled,
            label: t('events.' + kind),
            onChange: () => onChange(kind, { ...ev, enabled: !ev.enabled }),
          }),
        ),
        h('div', { className: 'dshsnd-fieldControls' },
          h('label', { className: 'dshsnd-mini' }, t('field.sound'),
            h('select', {
              className: 'dshsnd-select',
              value: soundId,
              onChange: e => { onChange(kind, { ...ev, sound: e.target.value }); playSound(e.target.value, ev.volume * settings.volume) },
            },
              builtinOptions(t, library),
              library.some(lib => !lib.builtin) ? h('optgroup', { label: t('custom.title') },
                library.filter(lib => !lib.builtin).map(lib => h(SoundOption, { key: lib.id, id: lib.id, label: lib.name }))) : null,
            )),
          h('label', { className: 'dshsnd-mini' }, t('field.volume'),
            h('input', {
              type: 'range', min: 0, max: 1, step: 0.05, className: 'dshsnd-range',
              value: ev.volume,
              style: { '--range-fill': Math.round(ev.volume * 100) + '%' },
              'aria-label': t('events.' + kind) + ' ' + t('field.volume'),
              onChange: e => onChange(kind, { ...ev, volume: Number(e.target.value) }),
            })),
          h('button', {
            type: 'button', className: 'dshsnd-button',
            onClick: () => playSound(soundId, ev.volume * settings.volume),
          }, t('field.preview')),
        ),
      )
    }

    function ImportCard(props) {
      const { t, state } = props
      const [name, setName] = React.useState('')
      const [file, setFile] = React.useState(null)
      const [fileName, setFileName] = React.useState('')
      const busy = state.importBusy
      const error = state.importError
      return h('li', { className: 'dshsnd-card' },
        h('div', { className: 'dshsnd-cardTitle' }, t('import.title')),
        h('div', { className: 'dshsnd-importRow' },
          h('label', { className: 'dshsnd-mini' }, t('import.name'),
            h('input', {
              className: 'dshsnd-input', value: name, maxLength: 40,
              onChange: e => setName(e.target.value),
              'aria-label': t('import.name'),
            })),
          h('label', { className: 'dshsnd-fileLabel' },
            h('input', {
              type: 'file', className: 'dshsnd-file',
              accept: '.wav,.mp3,.ogg,.opus,.m4a,.aac,.flac,.webm',
              'aria-label': t('import.file'),
              onChange: e => {
                const f = e.target.files && e.target.files[0]
                setFile(f || null)
                setFileName(f ? f.name : '')
                // Allow re-selecting the same file after an import.
                e.target.value = ''
              },
            }),
            h('span', { className: 'dshsnd-fileName' }, fileName || t('import.file'))),
          h('button', {
            type: 'button', className: 'dshsnd-button dshsnd-primary',
            disabled: busy || !file,
            onClick: () => {
              importSound(name, file).then(success => {
                if (success) { setName(''); setFile(null); setFileName('') }
              })
            },
          }, busy ? t('import.importing') : t('import.button')),
        ),
        error ? h('p', { className: 'dshsnd-error' }, t('import.error.' + String(error).split(':')[0]) || error) : null,
        h('p', { className: 'dshsnd-hint' }, t('import.hint')),
      )
    }

    function CustomCard(props) {
      const { t, state } = props
      const custom = state.library.filter(lib => !lib.builtin)
      return h('li', { className: 'dshsnd-card' },
        h('div', { className: 'dshsnd-cardTitle' }, t('custom.title')),
        custom.length ? h('ul', { className: 'dshsnd-customList' },
          custom.map(lib => h('li', { key: lib.id, className: 'dshsnd-customRow' },
            h('span', { className: 'dshsnd-customName', title: lib.name }, lib.name),
            h('span', { className: 'dshsnd-customMeta' }, Math.max(1, Math.round((lib.bytes || 0) / 1024)) + ' KB · ' + String(lib.ext || '').toUpperCase()),
            h('button', {
              type: 'button', className: 'dshsnd-button',
              onClick: () => playSound(lib.id, 0.8),
            }, t('field.preview')),
            h('button', {
              type: 'button', className: 'dshsnd-button',
              onClick: () => removeSound(lib.id),
            }, t('custom.remove')),
          ))) : h('p', { className: 'dshsnd-hint' }, t('custom.empty')),
        state.removeError ? h('p', { className: 'dshsnd-error' }, t('remove-failed')) : null,
      )
    }

    function SoundSettingsSection(props) {
      const { t, store: theStore } = props
      const state = useStore(theStore)
      const actions = {
        setEvent: (kind, value) => updateSettings(next => { next.events[kind] = value }),
      }
      if (!state.ready) {
        return h('ul', { className: 'dshsnd-list' },
          h('li', { className: 'dshsnd-card' }, state.failed ? t('load-failed') : t('loading')))
      }
      const settings = state.settings
      return h('ul', { className: 'dshsnd-list', 'data-dsh-plugin': 'dsh-notification-sound' },
        h('li', { className: 'dshsnd-card' },
          h('div', { className: 'dshsnd-fieldHead' },
            h('span', { className: 'dshsnd-label' }, t('master.enable')),
            h('div', { className: 'dshsnd-headActions' },
              h('button', {
                type: 'button', className: 'dshsnd-button',
                onClick: () => restoreDefaults(t),
              }, t('restore.button')),
              h(Toggle, {
                checked: settings.enabled,
                label: t('master.enable'),
                onChange: () => updateSettings(next => { next.enabled = !next.enabled }),
              }),
            ),
          ),
          h('div', { className: 'dshsnd-fieldControls' },
            h('label', { className: 'dshsnd-mini' }, t('master.volume'),
              h('input', {
                type: 'range', min: 0, max: 1, step: 0.05, className: 'dshsnd-range',
                value: settings.volume,
                style: { '--range-fill': Math.round(settings.volume * 100) + '%' },
                'aria-label': t('master.volume'),
                onChange: e => updateSettings(next => { next.volume = Number(e.target.value) }),
              })),
            h('span', { className: 'dshsnd-volumeLabel' }, t('volume.percent').replace('{p}', String(Math.round(settings.volume * 100)))),
          ),
          h('div', { className: 'dshsnd-presetRow' },
            h('span', { className: 'dshsnd-mini' }, t('preset.label')),
            PRESET_ORDER.map(name => {
              const active = sameSettings(settings, state.presets && state.presets[name])
              return h('button', {
                key: name, type: 'button',
                className: 'dshsnd-button' + (active ? ' dshsnd-primary' : ''),
                'aria-pressed': active ? 'true' : 'false',
                onClick: () => applyPreset(t, name, false),
              }, t('preset.' + name))
            }),
          ),
          state.saveError ? h('p', { className: 'dshsnd-error' }, t('save-failed')) : null,
          state.restoreError ? h('p', { className: 'dshsnd-error' }, t('restore.failed')) : null,
          state.appliedPreset ? h('p', { className: 'dshsnd-hint' }, t('preset.done').replace('{name}', t('preset.' + state.appliedPreset))) : null,
        ),
        h('li', { className: 'dshsnd-card' },
          h('ul', { className: 'dshsnd-fieldList' },
            EVENT_ORDER.map(kind => h(EventRow, {
              key: kind, t, kind, settings, library: state.library, onChange: actions.setEvent,
            }))),
          state.playError ? h('p', { className: 'dshsnd-error' }, t('play-failed')) : null),
        h(ImportCard, { t, state }),
        h(CustomCard, { t, state }),
        state.saveError ? h('li', { className: 'dshsnd-card' },
          h('p', { className: 'dshsnd-error' }, t('save-failed'))) : null,
        h('li', { className: 'dshsnd-card' },
          h('p', { className: 'dshsnd-hint' }, t('autoplay.hint'))),
      )
    }


    // ------------------------------------------------------------------ apply
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, dicts))
        // Re-render UI text when the active locale changes.
        ctx.effect(() => ctx.locale.subscribe(() => store.notify()))

      ctx.effect(() => {
        loadState()
        const stopTicker = startTicker(() => {
          if (cursor === null) loadState()
          else { pollEvents(); retrySave() }
        })
        // Refresh settings/library when the page becomes visible (another
        // window may have imported or removed sounds) without losing events.
        const onVisible = () => { if (!document.hidden) { loadState(); pollEvents() } }
        document.addEventListener('visibilitychange', onVisible)
        const onDown = e => onPointerDown(e)
        document.addEventListener('pointerdown', onDown, true)
        const onKey = () => { if (audioCtx === null) contextOf() }
        document.addEventListener('keydown', onKey, true)
        return () => {
          stopTicker()
          document.removeEventListener('visibilitychange', onVisible)
          document.removeEventListener('pointerdown', onDown, true)
          document.removeEventListener('keydown', onKey, true)
          clearTimeout(saveTimer)
          if (idleTimer) clearTimeout(idleTimer)
          try { if (audioCtx) audioCtx.close() } catch { /* ignore */ }
          audioCtx = null
        }
      }, 'dsh-notification-sound: client lifecycle')

      ctx.slots.inject('settings.section', () => ctx.slots.register(
        { name: 'settings.section', id: 'dsh-notification-sound', order: 140, label: () => t('settings.title'), locale: NS, inject: () => ({ t, store }) },
        SoundSettingsSection,
      ))
      }
    }
  },
  meta: () => ({ stylesheets: { 'dsh-notification-sound.css': { text: () => CSS } } }),
})
