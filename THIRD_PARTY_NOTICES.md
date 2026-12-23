# Third-party notices

## OpenCode sound clip library

The files under `assets/opencode/` (`alert-01.mp3` … `alert-10.mp3`, `bip-bop-01.mp3` … `bip-bop-10.mp3`, `nope-01.mp3` … `nope-12.mp3`, `staplebops-01.mp3` … `staplebops-07.mp3`, `yup-01.mp3` … `yup-06.mp3`; 45 clips) are taken unchanged from the OpenCode repository:

- Upstream: <https://github.com/anomalyco/opencode>
- Upstream path: `packages/ui/src/assets/audio/` (branch `dev`, fetched 2026-12-23)
- Upstream license: MIT (see `assets/opencode/LICENSE`, copied verbatim)

The optional **Opencode preset** follows OpenCode's built-in attention sounds
(`packages/tui/src/attention-sounds.node.ts` and
`packages/cli-rs/crates/tui/src/features/attention/sound.rs`):

| Event | OpenCode sound |
| --- | --- |
| Answer complete (`done` / `default`) | `bip-bop-01.mp3` |
| Permission request (`permission`) | `staplebops-06.mp3` |
| Question asked (`question`) | `bip-bop-03.mp3` |
| Error (`error`) | `nope-03.mp3` |
| Subagent finished (`subagent_done`) | `yup-01.mp3` |

## Original deep-sea sound pack

The six clips under `assets/deepsea/` (`abyss-fall.wav`, `bubble-rise.wav`, `drop-tick.wav`, `sonar-ping.wav`, `tide-chime.wav`, `whale-song.wav`) are original to this project, synthesized from scratch by `tools/gen-sounds.mjs`. No third-party samples are used.
