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


// 14. whoosh-down — falling filtered noise burst
{
  const n = t(0.55);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 2200 - (tt / 0.55) * 1900;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * 0.3 + noise() * 0.5;
  }
  const filtered = lowPass(buf, 2500);
  for (let i = 0; i < n; i++) filtered[i] *= envAttackDecay(i / SR, 0.04, 0.5);
  results.push(writeWav(join(OUT, "whoosh-down.wav"), SR, filtered));
}

// 15. riser-short — quick half-second riser
{
  const n = t(0.5);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 200 * Math.pow(6, tt / 0.5);
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * envAttackDecay(tt, 0, 0.5);
  }
  results.push(writeWav(join(OUT, "riser-short.wav"), SR, buf));
}

// 16. bubble-pop — sine sweep up, quick decay
{
  const n = t(0.18);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 400 + (tt / 0.18) * 600;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * Math.exp(-tt * 18) * 0.6;
  }
  results.push(writeWav(join(OUT, "bubble-pop.wav"), SR, buf));
}

// 17. sparkle — staggered high blips
{
  const n = t(0.9);
  const buf = new Float32Array(n);
  const notes = [1568, 2093, 2637];
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    let v = 0;
    notes.forEach((f, k) => {
      const lt = tt - k * 0.12;
      if (lt > 0) v += sin(f, lt) * Math.exp(-lt * 6) * 0.3;
    });
    buf[i] = v;
  }
  results.push(writeWav(join(OUT, "sparkle.wav"), SR, buf));
}

// 18. record-scratch — alternating noise bursts
{
  const n = t(0.45);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const block = Math.floor(tt / 0.07);
    const dir = block % 2 === 0 ? 1 : -1;
    buf[i] = noise() * dir * envAttackDecay(tt, 0.02, 0.43) * 0.5;
  }
  const filtered = lowPass(buf, 1800);
  results.push(writeWav(join(OUT, "record-scratch.wav"), SR, filtered));
}

// 19. boom — low thump + noise burst
{
  const n = t(0.9);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(55, tt) * Math.exp(-tt * 3.2) * 0.85 + noise() * Math.exp(-tt * 9) * 0.35;
  }
  const filtered = lowPass(buf, 500);
  results.push(writeWav(join(OUT, "boom.wav"), SR, filtered));
}

// 20. thump — short low sine
{
  const n = t(0.18);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(90, tt) * Math.exp(-tt * 16) * 0.8;
  }
  results.push(writeWav(join(OUT, "thump.wav"), SR, buf));
}

// 21. wind — slow-swell filtered noise
{
  const n = t(1.4);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = noise() * (0.35 + 0.3 * Math.sin(tt * 4.2)) * 0.5;
  }
  const filtered = lowPass(buf, 900);
  results.push(writeWav(join(OUT, "wind.wav"), SR, filtered));
}

// 22. rain — pattering filtered noise with droplets
{
  const n = t(1.5);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const patter = 0.22 + 0.1 * Math.sin(tt * 31) * Math.sin(tt * 7.3);
    buf[i] = noise() * patter + sin(1800 + 600 * Math.sin(tt * 13), tt) * 0.05;
  }
  const filtered = lowPass(buf, 4500);
  results.push(writeWav(join(OUT, "rain.wav"), SR, filtered));
}

// 23. powerup — ascending blip arpeggio
{
  const n = t(0.5);
  const buf = new Float32Array(n);
  const notes = [523, 659, 784, 1046];
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const k = Math.min(3, Math.floor(tt / 0.11));
    const lt = tt - k * 0.11;
    buf[i] = (sin(notes[k], lt) + sin(notes[k] * 2, lt) * 0.3) * Math.exp(-lt * 4) * Math.exp(-tt * 1.2) * 0.5;
  }
  results.push(writeWav(join(OUT, "powerup.wav"), SR, buf));
}

// 24. powerdown — descending blip arpeggio
{
  const n = t(0.5);
  const buf = new Float32Array(n);
  const notes = [1046, 784, 659, 523];
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const k = Math.min(3, Math.floor(tt / 0.11));
    const lt = tt - k * 0.11;
    buf[i] = (sin(notes[k], lt) + sin(notes[k] * 2, lt) * 0.3) * Math.exp(-lt * 4) * Math.exp(-tt * 1.2) * 0.5;
  }
  results.push(writeWav(join(OUT, "powerdown.wav"), SR, buf));
}

// 25. coin — two quick dings
{
  const n = t(0.35);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const a = sin(988, tt) * Math.exp(-tt * 12) * 0.45;
    const b = tt > 0.08 ? sin(1319, tt - 0.08) * Math.exp(-(tt - 0.08) * 8) * 0.45 : 0;
    buf[i] = a + b;
  }
  results.push(writeWav(join(OUT, "coin.wav"), SR, buf));
}

// 26. error-buzz — low square buzz
{
  const n = t(0.5);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const sq = Math.sign(Math.sin(2 * Math.PI * 140 * tt));
    buf[i] = sq * envAttackDecay(tt, 0.01, 0.49) * 0.3;
  }
  results.push(writeWav(join(OUT, "error-buzz.wav"), SR, buf));
}

// 27. success — major arpeggio chime
{
  const n = t(0.7);
  const buf = new Float32Array(n);
  const notes = [523, 659, 784, 1046];
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    let v = 0;
    notes.forEach((f, k) => {
      const lt = tt - k * 0.09;
      if (lt > 0) v += sin(f, lt) * Math.exp(-lt * 3.5) * 0.32;
    });
    buf[i] = v;
  }
  results.push(writeWav(join(OUT, "success.wav"), SR, buf));
}

// 28. whip — fast noise snap
{
  const n = t(0.25);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = noise() * envAttackDecay(tt, 0.005, 0.22) * 0.55;
  }
  const filtered = lowPass(buf, 3200);
  results.push(writeWav(join(OUT, "whip.wav"), SR, filtered));
}

// 29. laser — descending chirp
{
  const n = t(0.35);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 2400 - (tt / 0.35) * 2100;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * Math.exp(-tt * 7) * 0.45;
  }
  results.push(writeWav(join(OUT, "laser.wav"), SR, buf));
}

// 30. heartbeat — two low thumps
{
  const n = t(1.0);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const a = sin(82, tt) * Math.exp(-tt * 14) * 0.8;
    const b = tt > 0.28 ? sin(82, tt - 0.28) * Math.exp(-(tt - 0.28) * 14) * 0.55 : 0;
    buf[i] = a + b;
  }
  results.push(writeWav(join(OUT, "heartbeat.wav"), SR, buf));
}

// 31. thunder — low rumble burst
{
  const n = t(1.5);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const swell = Math.min(1, tt / 0.08) * Math.exp(-tt * 1.6);
    buf[i] = noise() * swell * (0.5 + 0.3 * Math.sin(tt * 6)) * 0.5;
  }
  const filtered = lowPass(buf, 350);
  results.push(writeWav(join(OUT, "thunder.wav"), SR, filtered));
}

// 32. tension-pulse — repeating low pulses
{
  const n = t(1.2);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const gate = Math.max(0, Math.sin(tt * (2 * Math.PI / 0.3)));
    buf[i] = sin(65, tt) * gate * 0.7;
  }
  results.push(writeWav(join(OUT, "tension-pulse.wav"), SR, buf));
}

// 33. shimmer — high quiet gliss
{
  const n = t(1.0);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 3900 + (tt / 1.0) * 2800;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * Math.sin(Math.PI * Math.min(1, tt)) * 0.22;
  }
  results.push(writeWav(join(OUT, "shimmer.wav"), SR, buf));
}

// 34. zap — electric descending buzz
{
  const n = t(0.4);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 1800 - (tt / 0.4) * 1400;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    const sq = Math.sign(Math.sin(phase));
    buf[i] = (sq * 0.6 + noise() * 0.4) * Math.exp(-tt * 5) * 0.4;
  }
  results.push(writeWav(join(OUT, "zap.wav"), SR, buf));
}

// 35. switch-click — two mechanical clicks
{
  const n = t(0.12);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const a = noise() * Math.exp(-tt * 90) * 0.5;
    const b = tt > 0.045 ? noise() * Math.exp(-(tt - 0.045) * 90) * 0.4 : 0;
    buf[i] = a + b + sin(2400, tt) * Math.exp(-tt * 70) * 0.3;
  }
  results.push(writeWav(join(OUT, "switch-click.wav"), SR, buf));
}

// 36. blip — short high ding-pop
{
  const n = t(0.3);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(1200, tt) * Math.exp(-tt * 14) * 0.55;
  }
  results.push(writeWav(join(OUT, "blip.wav"), SR, buf));
}

// 37. swoosh-soft — long gentle whoosh at lower gain
{
  const n = t(1.2);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 200 + (tt / 1.2) * 1000;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * 0.15 + noise() * 0.25;
  }
  const filtered = lowPass(buf, 2800);
  for (let i = 0; i < n; i++) filtered[i] *= envAttackDecay(i / SR, 0.15, 1.1);
  results.push(writeWav(join(OUT, "swoosh-soft.wav"), SR, filtered));
}

// 38. riser-down — falling exponential sweep
{
  const n = t(0.8);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 2000 * Math.pow(0.08, tt / 0.8);
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * envAttackDecay(tt, 0, 0.8) * 0.8;
  }
  results.push(writeWav(join(OUT, "riser-down.wav"), SR, buf));
}

// 39. pop-low — deep short pop
{
  const n = t(0.2);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    buf[i] = sin(500, tt) * envAttackDecay(tt, 0.008, 0.19) * 0.7;
  }
  results.push(writeWav(join(OUT, "pop-low.wav"), SR, buf));
}

// 40. whoosh-short — quick 0.3s whoosh
{
  const n = t(0.3);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 400 + (tt / 0.3) * 1600;
    const phase = (2 * Math.PI * f * tt) % (2 * Math.PI);
    buf[i] = Math.sin(phase) * 0.3 + noise() * 0.5;
  }
  const filtered = lowPass(buf, 2600);
  for (let i = 0; i < n; i++) filtered[i] *= envAttackDecay(i / SR, 0.03, 0.27);
  results.push(writeWav(join(OUT, "whoosh-short.wav"), SR, filtered));
}

for (const r of results) {
  console.log(`generated ${r.path} (${r.duration.toFixed(2)}s)`);
}
