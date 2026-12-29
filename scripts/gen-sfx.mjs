import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "audio", "sfx");
mkdirSync(OUT, { recursive: true });

/** Write a mono 16-bit PCM WAV file. */
function writeWav(path, sampleRate, samples) {
  const len = samples.length;
  const bytes = len * 2;
  const buf = Buffer.alloc(44 + bytes);
  // RIFF
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + bytes, 4);
  buf.write("WAVE", 8);
  // fmt
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buf.writeUInt16LE(2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  // data
  buf.write("data", 36);
  buf.writeUInt32LE(bytes, 40);
  let off = 44;
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), off);
    off += 2;
  }
  writeFileSync(path, buf);
  return { path, duration: len / sampleRate };
}

const SR = 44100;
function t(dur) {
  return Math.floor(SR * dur);
}
function sin(freq, tSec) {
  return Math.sin(2 * Math.PI * freq * tSec);
}
function noise() {
  return Math.random() * 2 - 1;
}
function envAttackDecay(tSec, attack, decay) {
  if (tSec < attack) return tSec / attack;
  return Math.max(0, 1 - (tSec - attack) / decay);
}

/** Low-pass filter (one-pole). */
function lowPass(samples, cutoff) {
  const rc = 1 / (2 * Math.PI * cutoff);
  const dt = 1 / SR;
  const alpha = dt / (rc + dt);
  const out = new Float32Array(samples.length);
  let prev = 0;
  for (let i = 0; i < samples.length; i++) {
    prev += alpha * (samples[i] - prev);
    out[i] = prev;
  }
  return out;
}

const results = [];

// 1. whoosh — rising filtered noise burst
{
  const n = t(0.6);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 300 + (tt / 0.6) * 1800; // 300 → 2100 Hz
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    const nz = noise();
    buf[i] = Math.sin(phase) * 0.3 + nz * 0.5;
  }
  const filtered = lowPass(buf, 2500);
  for (let i = 0; i < n; i++) {
    filtered[i] *= envAttackDecay(i / SR, 0.05, 0.5);
  }
  results.push(writeWav(join(OUT, "whoosh.wav"), SR, filtered));
}

// 2. pop — quick sine with fast envelope
{
  const n = t(0.15);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(900, tt) * envAttackDecay(tt, 0.01, 0.14);
  }
  results.push(writeWav(join(OUT, "pop.wav"), SR, buf));
}

// 3. click — ultra-short impulse
{
  const n = t(0.04);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(2000, tt) * Math.exp(-tt * 60);
  }
  results.push(writeWav(join(OUT, "click.wav"), SR, buf));
}

// 4. ding — resonant sine decay
{
  const n = t(0.8);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(880, tt) * Math.exp(-tt * 2.5) * 0.6;
  }
  results.push(writeWav(join(OUT, "ding.wav"), SR, buf));
}

// 5. riser — exponentially rising sine
{
  const n = t(1.0);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 150 * Math.pow(4, tt); // 150 → 2400 Hz
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * envAttackDecay(tt, 0, 1);
  }
  results.push(writeWav(join(OUT, "riser.wav"), SR, buf));
}

// 6. swoosh — longer filtered noise whoosh
{
  const n = t(1.0);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 200 + (tt / 1.0) * 1200;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * 0.25 + noise() * 0.45;
  }
  const filtered = lowPass(buf, 3000);
  for (let i = 0; i < n; i++) {
    filtered[i] *= envAttackDecay(i / SR, 0.1, 0.9);
  }
  results.push(writeWav(join(OUT, "swoosh.wav"), SR, filtered));
}

// 7. bass drop — low sine with fast decay
{
  const n = t(0.7);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(60, tt) * Math.exp(-tt * 4) * 0.8;
  }
  results.push(writeWav(join(OUT, "bass-drop.wav"), SR, buf));
}

// 8. notification — two-tone beep
{
  const n = t(0.4);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = tt < 0.2 ? 1000 : 1400;
    buf[i] = sin(f, tt) * envAttackDecay(tt, 0.02, 0.38) * 0.5;
  }
  results.push(writeWav(join(OUT, "notification.wav"), SR, buf));
}

// 9. typing — short mechanical click
{
  const n = t(0.06);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = (noise() + sin(3000, tt) * 0.5) * Math.exp(-tt * 80) * 0.4;
  }
  results.push(writeWav(join(OUT, "typing.wav"), SR, buf));
}

// 10. applause — noise burst, laugh-free
{
  const n = t(1.5);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const e = envAttackDecay(tt, 0.1, 1.4);
    buf[i] = noise() * e * 0.3;
  }
  results.push(writeWav(join(OUT, "applause.wav"), SR, buf));
}

// 11. camera shutter — quick click + mechanical snap
{
  const n = t(0.25);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const click = sin(2500, tt) * Math.exp(-tt * 100);
    const snap = noise() * Math.exp(-tt * 80) * 0.3;
    buf[i] = (click + snap) * envAttackDecay(tt, 0.005, 0.245);
  }
  results.push(writeWav(join(OUT, "camera-shutter.wav"), SR, buf));
}

// 12. glitch — bit-crushed noise with random jumps
{
  const n = t(0.4);
  const buf = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    if (Math.random() < 0.05) last = noise();
    buf[i] = last * Math.exp(-tt * 8) * 0.5;
  }
  results.push(writeWav(join(OUT, "glitch.wav"), SR, buf));
}

// 13. censor beep — flat 1 kHz tone with short attack/release
{
  const n = t(0.5);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const atk = Math.min(1, tt / 0.01);
    const rel = Math.min(1, Math.max(0, (0.5 - tt) / 0.06));
    buf[i] = sin(1000, tt) * Math.min(atk, rel) * 0.5;
  }
  results.push(writeWav(join(OUT, "censor-beep.wav"), SR, buf));
}

for (const r of results) {
  console.log(`generated ${r.path} (${r.duration.toFixed(2)}s)`);
}
