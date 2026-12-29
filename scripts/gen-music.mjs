/**
 * Procedural royalty-free music loops (CC0) for the library panel.
 * Fully deterministic (seeded PRNG, no Date/Math.random) so the build
 * regenerates byte-identical files. Every loop crossfades its tail into
 * its head, so it repeats seamlessly when placed back-to-back.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "audio", "music");
mkdirSync(OUT, { recursive: true });
const SR = 22050;

/** Write a mono 16-bit PCM WAV file. */
function writeWav(path, samples) {
  const len = samples.length;
  const bytes = len * 2;
  const buf = Buffer.alloc(44 + bytes);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + bytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(bytes, 40);
  let off = 44;
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), off);
    off += 2;
  }
  writeFileSync(path, buf);
  return len / SR;
}

/** Deterministic PRNG (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const TAU = Math.PI * 2;

function makeTrack(seed, totalSec) {
  const n = Math.round(totalSec * SR);
  const buf = new Float32Array(n);
  const rand = rng(seed);
  const noise = new Float32Array(n);
  for (let i = 0; i < n; i++) noise[i] = rand() * 2 - 1;
  return { buf, noise, n };
}

function eachSample(buf, startSec, durSec, fn) {
  const s0 = Math.max(0, Math.floor(startSec * SR));
  const s1 = Math.ceil((startSec + durSec) * SR);
  // Wrap past the loop end back to the start, so note tails/decays that
  // cross the boundary continue seamlessly into the loop head.
  for (let i = s0; i < s1; i++) fn(i % buf.length, (i - s0) / SR);
}

/** Piano/pluck tone: harmonic stack with fast attack + exponential decay. */
function pluck(tr, t0, dur, midiNote, amp = 0.25, bright = 1) {
  const f = midi(midiNote);
  eachSample(tr.buf, t0, dur, (i, tt) => {
    const atk = Math.min(1, tt * 220);
    const env = atk * Math.exp(-tt * 3.0);
    const ph = TAU * f * tt;
    const v =
      Math.sin(ph) + 0.35 * bright * Math.sin(ph * 2) + 0.12 * bright * Math.sin(ph * 3);
    tr.buf[i] += (amp * env * v) / 1.4;
  });
}

/** Soft chord pad with a slow swell in/out and gentle detune shimmer. */
function padChord(tr, t0, dur, notes, amp = 0.09, swell = 0.35) {
  for (const m of notes) {
    const f = midi(m);
    eachSample(tr.buf, t0, dur + swell, (i, tt) => {
      const aIn = Math.min(1, tt / swell);
      const aOut = Math.min(1, Math.max(0, (dur + swell - tt) / swell));
      const env = aIn * aOut;
      const ph = TAU * f * tt;
      const v = Math.sin(ph) + 0.5 * Math.sin(TAU * f * 1.004 * tt) + 0.25 * Math.sin(ph * 2);
      tr.buf[i] += (amp * env * v) / 1.75;
    });
  }
}

/** Round bass tone with a plucky attack settling into sustain. */
function bass(tr, t0, dur, midiNote, amp = 0.3) {
  const f = midi(midiNote);
  eachSample(tr.buf, t0, dur, (i, tt) => {
    const atk = Math.min(1, tt * 120);
    const rel = Math.min(1, Math.max(0, (dur - tt) / 0.04));
    const env = atk * rel * (0.55 + 0.45 * Math.exp(-tt * 4));
    const ph = TAU * f * tt;
    tr.buf[i] += amp * env * (Math.sin(ph) + 0.25 * Math.sin(ph * 2)) / 1.25;
  });
}

/** 808-style bass with a pitch glide dropping onto the target note. */
function glideBass(tr, t0, dur, midiNote, amp = 0.42) {
  const f = midi(midiNote);
  let phase = 0;
  eachSample(tr.buf, t0, dur, (i, tt) => {
    const inst = f * (1 + 0.45 * Math.exp(-tt * 13));
    phase += (TAU * inst) / SR;
    const atk = Math.min(1, tt * 160);
    const rel = Math.min(1, Math.max(0, (dur - tt) / 0.05));
    tr.buf[i] += amp * atk * rel * Math.sin(phase) * Math.exp(-tt * 1.2);
  });
}

function kick(tr, t0, amp = 0.5) {
  let phase = 0;
  eachSample(tr.buf, t0, 0.28, (i, tt) => {
    const inst = 43 + 95 * Math.exp(-tt * 10);
    phase += (TAU * inst) / SR;
    tr.buf[i] += amp * Math.sin(phase) * Math.exp(-tt * 11);
  });
}

/** Bright noise burst (differentiated white noise ≈ high-passed). */
function hat(tr, t0, dur, amp) {
  eachSample(tr.buf, t0, dur, (i, tt) => {
    const prev = i > 0 ? tr.noise[i - 1] : 0;
    tr.buf[i] += amp * (tr.noise[i] - prev) * Math.exp(-tt * (dur < 0.09 ? 95 : 16));
  });
}

/** Hand-clap: three quick noise bursts plus a short tail. */
function clap(tr, t0, amp = 0.22) {
  eachSample(tr.buf, t0, 0.3, (i, tt) => {
    const prev = i > 0 ? tr.noise[i - 1] : 0;
    let env = 0;
    for (const b of [0, 0.014, 0.028]) {
      if (tt >= b) env += Math.exp(-(tt - b) * 42);
    }
    tr.buf[i] += amp * (tr.noise[i] - prev) * env * 0.6;
  });
}

function finish(tr) {
  // Loop seamlessness comes from eachSample wrapping tails past the end
  // back into the head — no crossfade needed.
  let peak = 0;
  for (const v of tr.buf) peak = Math.max(peak, Math.abs(v));
  const g = peak > 1e-6 ? 0.82 / peak : 1;
  for (let i = 0; i < tr.buf.length; i++) {
    const v = tr.buf[i] * g;
    tr.buf[i] = v > 1 ? 1 : v < -1 ? -1 : v;
  }
  return tr.buf;
}

const results = [];
function emit(file, buf) {
  const dur = writeWav(join(OUT, file), buf);
  results.push({ file, dur });
  console.log(`generated ${file} (${dur.toFixed(2)}s)`);
}

// 1. Calm piano — gentle melody over Am F C G pads/bass.
{
  const bpm = 74;
  const bar = (60 / bpm) * 4;
  const tr = makeTrack(101, bar * 4);
  const chords = [
    { root: 45, notes: [57, 60, 64] }, // Am
    { root: 41, notes: [53, 57, 60] }, // F
    { root: 48, notes: [55, 60, 64] }, // C
    { root: 43, notes: [55, 59, 62] }, // G
  ];
  const melodies = [
    [[0, 69], [1, 72], [2, 76], [3, 79]],
    [[0, 77], [1.5, 76], [2, 72], [3.5, 69]],
    [[0, 72], [1, 76], [2, 79], [3, 76]],
    [[0, 74], [1, 79], [2, 83], [3.5, 79]],
  ];
  chords.forEach((c, b) => {
    const t0 = b * bar;
    padChord(tr, t0, bar, c.notes, 0.11, 0.4);
    bass(tr, t0, bar * 0.9, c.root, 0.24);
    for (const [beat, m] of melodies[b]) pluck(tr, t0 + beat * (bar / 4), 1.1, m, 0.26, 0.9);
  });
  emit("calm-piano-loop.wav", finish(tr));
}

// 2. Lofi chill — detuned 7th pads, soft kick/hat/snare, sparse keys.
{
  const bpm = 76;
  const bar = (60 / bpm) * 4;
  const beat = bar / 4;
  const tr = makeTrack(202, bar * 4);
  const chords = [
    { root: 45, notes: [57, 60, 64, 67] }, // Am7
    { root: 41, notes: [53, 57, 60, 64] }, // Fmaj7
    { root: 48, notes: [55, 59, 62, 65] }, // Cmaj7 (G B D F…)
    { root: 43, notes: [55, 59, 62, 65] }, // G7
  ];
  const keys = [
    [[2, 69], [3.5, 72]],
    [[1, 72], [3, 69]],
    [[0.5, 72], [2.5, 76]],
    [[1.5, 74], [3, 71]],
  ];
  chords.forEach((c, b) => {
    const t0 = b * bar;
    padChord(tr, t0, bar, c.notes, 0.1, 0.5);
    bass(tr, t0, beat * 1.8, c.root, 0.3);
    bass(tr, t0 + beat * 2.5, beat * 1.2, c.root, 0.24);
    kick(tr, t0, 0.34);
    kick(tr, t0 + beat * 2, 0.3);
    clap(tr, t0 + beat, 0.13);
    clap(tr, t0 + beat * 3, 0.13);
    for (let s = 0; s < 8; s++) hat(tr, t0 + s * beat * 0.5, 0.05, s % 2 ? 0.05 : 0.1);
    for (const [bt, m] of keys[b]) pluck(tr, t0 + bt * beat, 1.2, m, 0.2, 0.6);
  });
  emit("lofi-chill-loop.wav", finish(tr));
}

// 3. Upbeat pop — four-on-the-floor kick, claps, bouncy bass + bright melody.
{
  const bpm = 102;
  const bar = (60 / bpm) * 4;
  const beat = bar / 4;
  const tr = makeTrack(303, bar * 4);
  const chords = [
    { root: 36, notes: [60, 64, 67] }, // C
    { root: 43, notes: [59, 62, 67] }, // G
    { root: 45, notes: [57, 60, 64] }, // Am
    { root: 41, notes: [53, 57, 60] }, // F
  ];
  const melodies = [
    [[0, 72], [0.5, 76], [1, 79], [2, 76], [3, 72]],
    [[0, 74], [0.5, 79], [1, 83], [2, 79], [3, 74]],
    [[0, 76], [0.5, 81], [1, 79], [2, 76], [3, 72]],
    [[0, 77], [0.5, 81], [1, 84], [2, 81], [3.5, 79]],
  ];
  chords.forEach((c, b) => {
    const t0 = b * bar;
    padChord(tr, t0, bar, c.notes, 0.07, 0.15);
    for (let s = 0; s < 8; s++) {
      const note = s % 4 === 2 ? c.root + 12 : c.root;
      bass(tr, t0 + s * beat * 0.5, beat * 0.42, note, 0.3);
      if (s % 2 === 0) kick(tr, t0 + s * beat * 0.5, 0.42);
      else hat(tr, t0 + s * beat * 0.5, 0.05, 0.12);
    }
    clap(tr, t0 + beat, 0.18);
    clap(tr, t0 + beat * 3, 0.18);
    for (const [bt, m] of melodies[b]) pluck(tr, t0 + bt * beat, 0.5, m, 0.24, 1.2);
  });
  emit("upbeat-pop-loop.wav", finish(tr));
}

// 4. Punch beat — driving 808 glides, rolling hats, sparse minor plucks.
{
  const bpm = 128;
  const bar = (60 / bpm) * 4;
  const beat = bar / 4;
  const tr = makeTrack(404, bar * 4);
  const bassLine = [
    { root: 38, notes: [[0, 38], [1.5, 38], [2.5, 41], [3.5, 36]] }, // Dm
    { root: 34, notes: [[0, 34], [1.5, 34], [2.5, 38], [3.5, 34]] }, // Bb
    { root: 41, notes: [[0, 41], [1.5, 41], [2.5, 45], [3.5, 41]] }, // F
    { root: 36, notes: [[0, 36], [1.5, 36], [2.5, 43], [3.5, 41]] }, // C
  ];
  const plucks = [
    [[0, 74], [2, 77]],
    [[1, 75], [3, 74]],
    [[0, 81], [2, 77]],
    [[1.5, 79], [3, 76]],
  ];
  bassLine.forEach((c, b) => {
    const t0 = b * bar;
    for (const [bt, m] of c.notes) glideBass(tr, t0 + bt * beat, beat * 0.9, m, 0.44);
    for (let s = 0; s < 4; s++) kick(tr, t0 + s * beat, 0.4);
    clap(tr, t0 + beat, 0.16);
    clap(tr, t0 + beat * 3, 0.16);
    for (let s = 0; s < 16; s++) {
      hat(tr, t0 + s * beat * 0.25, s % 4 === 0 ? 0.16 : 0.045, s % 4 === 0 ? 0.1 : 0.055);
    }
    for (const [bt, m] of plucks[b]) pluck(tr, t0 + bt * beat, 0.6, m, 0.2, 1.1);
  });
  emit("punch-beat-loop.wav", finish(tr));
}

// 5. Cinematic rise — swelling pads + slow piano arpeggio, no drums.
{
  const bpm = 66;
  const bar = (60 / bpm) * 4;
  const beat = bar / 4;
  const tr = makeTrack(505, bar * 4);
  const chords = [
    { root: 38, notes: [50, 53, 57, 62] }, // Dm
    { root: 34, notes: [46, 50, 53, 58] }, // Bb
    { root: 41, notes: [53, 57, 60, 65] }, // F
    { root: 36, notes: [48, 52, 55, 60] }, // C
  ];
  chords.forEach((c, b) => {
    const t0 = b * bar;
    padChord(tr, t0, bar, c.notes, 0.12, bar * 0.45);
    bass(tr, t0, bar * 0.95, c.root, 0.16);
    const arp = [0, 1, 2, 3, 2, 1, 2, 3];
    arp.forEach((idx, s) => {
      pluck(tr, t0 + s * beat * 0.5, 1.6, c.notes[idx] + 12, 0.15, 0.7);
    });
  });
  emit("cinematic-rise-loop.wav", finish(tr));
}

// 6. Wedding soft — harp-like arpeggios over a quiet pad.
{
  const bpm = 70;
  const bar = (60 / bpm) * 4;
  const beat = bar / 4;
  const tr = makeTrack(606, bar * 4);
  const chords = [
    { root: 38, notes: [50, 54, 57, 62] }, // D
    { root: 33, notes: [45, 49, 52, 57] }, // A
    { root: 35, notes: [47, 50, 54, 59] }, // Bm
    { root: 31, notes: [43, 47, 50, 55] }, // G
  ];
  chords.forEach((c, b) => {
    const t0 = b * bar;
    padChord(tr, t0, bar, c.notes, 0.06, 0.6);
    bass(tr, t0, bar * 0.9, c.root + 12, 0.15);
    const arp = [0, 1, 2, 3, 2, 1, 2, 3];
    arp.forEach((idx, s) => {
      pluck(tr, t0 + s * beat * 0.5, 1.3, c.notes[idx] + 12, 0.2, 0.8);
    });
    pluck(tr, t0 + bar * 0.5, 1.8, c.notes[3] + 24, 0.08, 0.5);
  });
  emit("wedding-soft-loop.wav", finish(tr));
}

console.log(`done: ${results.length} music loops`);
