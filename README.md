# dsh-notification-sound

English | [中文](README.zh.md)

Notification sounds for **DeepSeek Harness** — configure what plays when the assistant finishes an answer, requests permission, asks a question, hits an error, or a subagent settles, plus a UI click effect. Ships an original deep-sea themed sound pack and OpenCode's 45-clip sound library, two switchable presets (**Default preset** and **Opencode preset**), custom sound import, and a one-click **Restore defaults**.

![Settings page with per-event sounds, volume and import](docs/preview.svg)

## Events

| Event | Fires when |
| --- | --- |
| Answer complete | a turn ends normally (or hits the output-token ceiling) |
| Permission request | the agent asks for approval (`approval/asked`) |
| Question asked | the agent calls `ask_user_question` |
| Error | an agent step or turn errors (burst-coalesced) |
| Subagent finished | a child subagent run settles |
| UI click | you click an interactive element in the app |

Each event has its own enable switch, sound choice and volume, on top of a master switch and master volume. Subagent sessions are tracked, so their internal turn-ends don't trigger the "answer complete" sound — only the subagent-finished sound.

### Presets

The settings page offers two presets; the active one is highlighted. Applying a preset overwrites every event's sound, volume and switch but never deletes imported custom sounds.

**Default preset** (默认预设) — the deep-sea originals:

| Event | Sound |
| --- | --- |
| Answer complete | `tide-chime` 潮汐风铃 |
| Permission request | `sonar-ping` 声呐回响 |
| Question asked | `bubble-rise` 气泡上浮 |
| Error | `abyss-fall` 深渊下潜 |
| Subagent finished | `tide-chime` 潮汐风铃 |
| UI click | `drop-tick` 水滴轻点 |

**Opencode preset** (Opencode预设) — OpenCode's built-in attention mapping (MIT, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)):

| Event | Sound | OpenCode pack |
| --- | --- | --- |
| Answer complete | `bip-bop-01` | bip-bop |
| Permission request | `staplebops-06` | staplebops |
| Question asked | `bip-bop-03` | bip-bop |
| Error | `nope-03` | nope |
| Subagent finished | `yup-01` | yup |
| UI click | `drop-tick` (deep-sea original) | deepsea |

Every event's dropdown lists the deep-sea originals, all 45 OpenCode clips (grouped by pack: `alert`, `bip-bop`, `nope`, `staplebops`, `yup`), and your imported sounds.

### Original deep-sea pack

Inspired by the DeepSeek ocean theme, all six clips are synthesized from scratch for this plugin (`tools/gen-sounds.mjs`) — no samples from other projects:

| Sound | Character | Suggested for |
| --- | --- | --- |
| `tide-chime` 潮汐风铃 | Glassy C-major bell arpeggio with a shimmering tail | Answer complete and Subagent finished (Default preset) |
| `sonar-ping` 声呐回响 | Clear sonar ping with two fading echoes | Permission request (Default preset) |
| `whale-song` 鲸歌问答 | Humpback-style rising and falling call in two voices | Optional alternative for any event |
| `abyss-fall` 深渊下潜 | Deep descending pressure sweep with a dark undertow | Error (Default preset) |
| `bubble-rise` 气泡上浮 | A rising stream of soft bubbles | Question asked (Default preset) |
| `drop-tick` 水滴轻点 | Tiny water-drop tick | UI click (both presets) |

### Restore defaults

The **Restore defaults** button at the top of the settings page puts every event back to the **Default preset** (master on at 70%; every event at 30% volume; UI click switched off). It asks for confirmation first and never deletes imported custom sounds.

## Install

Requires DeepSeek Harness ≥ 0.3.0-rc.4 with the Web GUI.

```sh
dsh plugin --profile <name> add dsh-notification-sound          # from npm
dsh plugin --profile <name> add link:/path/to/dsh-notification-sound   # local checkout
```

Or in the app: **Plugins → Add plugin**, then point it at this directory. Toggle the bundle on, open **Settings → Sounds**, and configure.

## Custom sounds

**Settings → Sounds → Import custom sound**: pick a name and a file (WAV / MP3 / OGG / M4A / AAC / FLAC / WEBM, up to 4 MB). The sound is stored under `~/.dsh/dsh-notification-sound/` and becomes selectable in every event's sound list. Remove it from the "Custom sounds" card.

The 45 OpenCode clips are **taken unchanged from OpenCode** (MIT licensed): upstream path `packages/ui/src/assets/audio/`, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `assets/opencode/LICENSE`. The six deep-sea clips are original to this project (synthesized by `tools/gen-sounds.mjs`).

## How it works

- **Host half** (`index.js`) listens to Harness events (`session/event`, `agent/error`, `subagent/start|end`), keeps a small notification ring, persists settings, and serves `/api/dsh-notification-sound/*` routes (guarded like other plugin routes: loopback or admitted peers only).
- **Client half** (`client.js`) registers the Settings page, polls notifications once per second (through a Web Worker timer so background tabs are not throttled), and plays sounds with Web Audio (decoded-buffer cache, gain per event, idle suspend).
- Sounds play inside the open DSH web page. The browser autoplay policy means they start after your first click or key press in that page; the settings page notes this too.

## Known limitations

- Notification latency is up to ~1 s (polling interval). Sub-second latency would need a push channel.
- With several DSH windows open, each page plays sounds independently.
- Invalid audio files only surface at preview time (the browser's decoder is the validator).

## Development

```sh
node tools/gen-sounds.mjs    # regenerate the deep-sea pack (assets/deepsea/*.wav)
node test/selfcheck.mjs      # manifest + WAV sanity checks
node test/host-smoke.mjs     # executes the host plugin with stub routes
node test/client-smoke.mjs   # executes client.js with browser stubs
```

No build step; `index.js` and `client.js` are plain ESM/browser modules.

## Publishing

How to push to GitHub, publish to npm, and submit this plugin to the dsh-market directory (awesome-dsh-plugin) is documented in [PUBLISHING.zh.md](PUBLISHING.zh.md) (Chinese).

## License

[MIT](LICENSE)
