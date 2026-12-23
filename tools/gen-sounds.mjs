// Generates the original deep-sea themed sound pack (assets/deepsea/*.wav).
// Everything here is synthesized from scratch (sine partials, filtered noise,
// comb reverb) — no samples from any other project. Usage: node tools/gen-sounds.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SR = 44100
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'assets', 'deepsea')
const TAU = Math.PI * 2

function rng(seed) {
  let s = seed >>> 0
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
}

/** Mix `src` into `dst` at `startSec` with `gain`, growing `dst` when needed. */
function add(dst, src, startSec, gain = 1) {
  const off = Math.round(startSec * SR)
  const need = off + src.length
  if (dst.length < need) { const n = new Float64Array(need); n.set(dst); dst = n }
  for (let i = 0; i < src.length; i++) dst[off + i] += src[i] * gain
  return dst
}

/** Small feedback-comb reverb: cheap, diffuse underwater tail. */
function reverb(dry, { mix = 0.3, decay = 0.82, damp = 0.28, tailSec = 1.6 } = {}) {
  const len = dry.length + Math.round(tailSec * SR)
  const out = new Float64Array(len)
  for (let i = 0; i < dry.length; i++) out[i] = dry[i] * (1 - mix * 0.5)
  const wet = new Float64Array(len)
  for (const dSec of [0.0297, 0.0371, 0.0411, 0.0437]) {
    const D = Math.round(dSec * SR)
    const buf = new Float64Array(D)
    let idx = 0, lp = 0
    for (let n = 0; n < len; n++) {
      const x = n < dry.length ? dry[n] : 0
      const delayed = buf[idx]
      lp = delayed * (1 - damp) + lp * damp
      buf[idx] = x + lp * decay
      wet[n] += delayed * 0.25
      idx++; if (idx === D) idx = 0
    }
  }
  for (let n = 0; n < len; n++) out[n] += wet[n] * mix
  return out
}

function trimFade(buf, maxSec) {
  const len = Math.min(buf.length, Math.round(maxSec * SR))
  const out = buf.slice(0, len)
  const fade = Math.min(len, Math.round(0.04 * SR))
  for (let i = 0; i < fade; i++) out[len - 1 - i] *= i / fade
  return out
}

function normalize(buf, peak = 0.92) {
  let max = 0
  for (let i = 0; i < buf.length; i++) max = Math.max(max, Math.abs(buf[i]))
  if (max > 0) for (let i = 0; i < buf.length; i++) buf[i] *= peak / max
  return buf
}

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2)
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]))
    data.writeInt16LE(Math.round(v * 32767), i * 2)
  }
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4)
  h.write('WAVE', 8); h.write('fmt ', 12)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

// ---------------------------------------------------------------------------
// Voices
// ---------------------------------------------------------------------------

/** Glassy bell: inharmonic partials, each with its own decay rate. */
function bell(freq, dur, gain) {
  const n = Math.round(dur * SR)
  const b = new Float64Array(n)
  const partials = [[1, 1, 1.3], [2.0, 0.42, 2.0], [2.99, 0.2, 3.2], [4.2, 0.12, 4.8], [5.43, 0.07, 6.5]]
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const att = 1 - Math.exp(-t / 0.004)
    let s = 0
    for (const [r, a, d] of partials) s += a * Math.sin(TAU * freq * r * t) * Math.exp(-t * d)
    b[i] = s * att * gain * 0.5
  }
  return b
}

/** Sonar ping: slightly falling sine with a few harmonics. */
function ping(freq, dur, gain) {
  const n = Math.round(dur * SR)
  const b = new Float64Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const f = freq * (1 - 0.04 * Math.min(1, t / 0.6))
    phase += TAU * f / SR
    const env = (1 - Math.exp(-t / 0.002)) * Math.exp(-t * 7.5)
    b[i] = (Math.sin(phase) + 0.2 * Math.sin(2 * phase) + 0.08 * Math.sin(3 * phase)) * env * gain
  }
  return b
}

/** Humpback-like call: smooth pitch arch with vibrato and a soft formant. */
function whaleCall(startF, midF, endF, dur, gain, vibRate = 4.6) {
  const n = Math.round(dur * SR)
  const b = new Float64Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const u = i / n
    let f
    if (u < 0.45) f = startF + (midF - startF) * (0.5 - 0.5 * Math.cos(Math.PI * u / 0.45))
    else f = midF + (endF - midF) * (0.5 - 0.5 * Math.cos(Math.PI * (u - 0.45) / 0.55))
    f *= 1 + 0.014 * Math.sin(TAU * vibRate * t) * Math.min(1, u * 3)
    phase += TAU * f / SR
    const env = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.7)
    let s = 0
    for (let h = 1; h <= 5; h++) s += Math.pow(0.52, h - 1) * Math.sin(h * phase + 0.3 * h)
    b[i] = s * env * gain * 0.34
  }
  return b
}

/** Deep descending pressure sweep with sub-octave and slow tremolo. */
function abyssSweep(f0, f1, dur, gain, decay) {
  const n = Math.round(dur * SR)
  const b = new Float64Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const u = i / n
    const f = f0 * Math.pow(f1 / f0, u)
    phase += TAU * f / SR
    const env = (1 - Math.exp(-t / 0.02)) * Math.exp(-t * decay)
    const trem = 1 + 0.12 * Math.sin(TAU * 5.2 * t)
    const s = Math.sin(phase) + 0.3 * Math.sin(2 * phase) + 0.12 * Math.sin(3 * phase) + 0.28 * Math.sin(0.5 * phase)
    b[i] = s * env * trem * gain * 0.4
  }
  return b
}

/** One bubble: a short sine chirp that rises as it pops. */
function bubble(f0, dur, gain) {
  const n = Math.round(dur * SR)
  const b = new Float64Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const u = i / n
    const f = f0 * (1 + 1.8 * u)
    phase += TAU * f / SR
    const env = (1 - Math.exp(-t / 0.0015)) * Math.exp(-t * (5.5 / dur))
    b[i] = (Math.sin(phase) + 0.2 * Math.sin(2 * phase)) * env * gain
  }
  return b
}

/** Water drop tick: fast rising chirp plus a breath of noise. */
function dropTick() {
  const n = Math.round(0.09 * SR)
  const b = new Float64Array(n)
  let phase = 0
  const r = rng(7)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const u = i / n
    const f = 1400 * (1 + 0.9 * Math.pow(u, 0.6))
    phase += TAU * f / SR
    const env = (1 - Math.exp(-t / 0.0015)) * Math.exp(-t * 62)
    b[i] = (Math.sin(phase) + 0.15 * Math.sin(2 * phase)) * env + (r() * 2 - 1) * 0.25 * Math.exp(-t * 180)
  }
  return b
}

// ---------------------------------------------------------------------------
// Pack
// ---------------------------------------------------------------------------

const SOUNDS = {
  // Answer complete — calm glassy tide chimes: C5 E5 G5 C6 with a shimmer tail.
  'tide-chime': () => {
    let dry = new Float64Array(0)
    const notes = [[523.25, 0, 2.3, 0.5], [659.25, 0.14, 2.2, 0.42], [783.99, 0.28, 2.4, 0.42], [1046.5, 0.44, 2.6, 0.3]]
    for (const [f, t, d, g] of notes) {
      dry = add(dry, bell(f, d, g), t)
      dry = add(dry, bell(f * 1.003, d, g * 0.32), t + 0.016) // gentle detuned shimmer
    }
    return trimFade(normalize(reverb(dry, { mix: 0.36, decay: 0.83, damp: 0.25, tailSec: 1.5 })), 3.9)
  },

  // Permission request — a sonar ping with two fading echoes.
  'sonar-ping': () => {
    let dry = new Float64Array(0)
    dry = add(dry, ping(987.77, 1.0, 0.62), 0)
    dry = add(dry, ping(983.5, 0.9, 0.3), 0.42)
    dry = add(dry, ping(979.2, 0.8, 0.15), 0.84)
    return trimFade(normalize(reverb(dry, { mix: 0.3, decay: 0.8, damp: 0.3, tailSec: 1.2 })), 2.4)
  },

  // Question asked — two humpback phrases arching up and settling back down.
  'whale-song': () => {
    let dry = new Float64Array(0)
    dry = add(dry, whaleCall(174.61, 392.0, 233.08, 1.45, 1.0, 4.6), 0)
    dry = add(dry, whaleCall(146.83, 329.63, 196.0, 1.55, 0.55, 5.1), 0.5)
    // A breath of filtered noise gives the calls an "open water" airiness.
    const r = rng(11)
    const breath = new Float64Array(dry.length)
    let lp = 0
    for (let i = 0; i < breath.length; i++) {
      const t = i / SR
      lp = lp * 0.985 + (r() * 2 - 1) * 0.015
      const env = Math.sin(Math.PI * Math.min(1, t / 2.0)) ** 0.8
      breath[i] = lp * env * 0.35
    }
    dry = add(dry, breath, 0.05)
    return trimFade(normalize(reverb(dry, { mix: 0.42, decay: 0.85, damp: 0.35, tailSec: 1.6 })), 3.1)
  },

  // Error — a dark pressure drop into the abyss with an undertow of noise.
  'abyss-fall': () => {
    let dry = new Float64Array(0)
    dry = add(dry, abyssSweep(196.0, 48.0, 1.25, 0.62, 2.0), 0)
    dry = add(dry, abyssSweep(392.0, 96.0, 0.9, 0.12, 2.8), 0.02)
    const r = rng(23)
    const n = Math.round(1.6 * SR)
    const undertow = new Float64Array(n)
    let lp = 0
    for (let i = 0; i < n; i++) {
      const t = i / SR
      lp = lp * 0.97 + (r() * 2 - 1) * 0.03
      undertow[i] = lp * (1 - Math.exp(-t / 0.15)) * Math.exp(-t * 2.1) * 0.5
    }
    dry = add(dry, undertow, 0)
    return trimFade(normalize(reverb(dry, { mix: 0.24, decay: 0.8, damp: 0.4, tailSec: 1.2 })), 2.1)
  },

  // Subagent finished — a rising stream of bubbles.
  'bubble-rise': () => {
    let dry = new Float64Array(0)
    const r = rng(42)
    for (let k = 0; k < 18; k++) {
      const u = k / 17
      const at = 0.72 * Math.pow(u, 1.15) + r() * 0.03
      const f0 = 480 * Math.pow(3.0, u) * (0.9 + r() * 0.25)
      const dur = 0.035 + 0.05 * r()
      const gain = (0.12 + 0.16 * r()) * (1 - 0.3 * u)
      dry = add(dry, bubble(f0, dur, gain), at)
    }
    return trimFade(normalize(reverb(dry, { mix: 0.38, decay: 0.8, damp: 0.3, tailSec: 1.0 }), 0.8), 1.7)
  },

  // UI click — a tiny water-drop tick.
  'drop-tick': () => {
    let dry = new Float64Array(0)
    dry = add(dry, dropTick(), 0, 0.9)
    return trimFade(normalize(reverb(dry, { mix: 0.12, decay: 0.6, damp: 0.4, tailSec: 0.12 }), 0.72), 0.16)
  },
}

fs.mkdirSync(OUT, { recursive: true })
for (const [name, gen] of Object.entries(SOUNDS)) {
  const samples = gen()
  fs.writeFileSync(path.join(OUT, name + '.wav'), wav(samples))
  let peak = 0, sum = 0
  for (let i = 0; i < samples.length; i++) { peak = Math.max(peak, Math.abs(samples[i])); sum += samples[i] * samples[i] }
  console.log('OK', name.padEnd(12), (samples.length / SR).toFixed(2) + 's', String(fs.statSync(path.join(OUT, name + '.wav')).size).padStart(7) + 'B', 'peak', peak.toFixed(2), 'rms', Math.sqrt(sum / samples.length).toFixed(3))
}
