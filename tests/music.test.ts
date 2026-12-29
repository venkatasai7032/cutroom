import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

type Entry = {
  id: string;
  url: string;
  duration: number;
  license: string;
} | null;

const lib = JSON.parse(
  readFileSync(join(process.cwd(), "public", "audio", "library.json"), "utf8"),
) as { music: NonNullable<Entry>[] };

/** Minimal WAV reader: returns metadata + int16 samples. */
function readWav(path: string) {
  const buf = readFileSync(path);
  assert.equal(buf.toString("ascii", 0, 4), "RIFF");
  assert.equal(buf.toString("ascii", 8, 12), "WAVE");
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bits = buf.readUInt16LE(34);
  // Find the data chunk (fmt is 24 bytes after "data" marker offset 36 in
  // canonical files, but scan properly anyway).
  let off = 12;
  let dataStart = -1;
  let dataBytes = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === "data") {
      dataStart = off + 8;
      dataBytes = size;
      break;
    }
    off += 8 + size + (size % 2);
  }
  assert.ok(dataStart > 0, "no data chunk");
  const n = Math.floor(dataBytes / (2 * channels));
  const samples: number[] = [];
  for (let i = 0; i < n; i++) samples.push(buf.readInt16LE(dataStart + i * 2));
  return { channels, sampleRate, bits, samples, duration: n / sampleRate };
}

describe("bundled music loops", () => {
  it("library.json lists at least six CC0 loops with unique ids", () => {
    assert.ok(lib.music.length >= 6, `only ${lib.music.length} loops`);
    const ids = lib.music.map((m) => m.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const m of lib.music) assert.equal(m.license, "CC0", m.id);
  });

  it("each loop file exists, is audible, and matches its listed duration", () => {
    for (const m of lib.music) {
      const path = join(process.cwd(), "public", m.url.replace(/^\//, ""));
      const wav = readWav(path);
      assert.equal(wav.channels, 1, `${m.id}: expected mono`);
      assert.equal(wav.bits, 16, `${m.id}: expected 16-bit`);
      assert.ok(
        Math.abs(wav.duration - m.duration) < 0.06,
        `${m.id}: file ${wav.duration.toFixed(2)}s vs listed ${m.duration}s`,
      );
      let peakRaw = 0;
      for (const v of wav.samples) peakRaw = Math.max(peakRaw, Math.abs(v));
      const peak = peakRaw / 32767;
      assert.ok(peak > 0.2 && peak <= 1, `${m.id}: peak ${peak} (silent or clipping)`);
    }
  });

  it("loops are seamless at the boundary (first vs last sample)", () => {
    for (const m of lib.music) {
      const path = join(process.cwd(), "public", m.url.replace(/^\//, ""));
      const { samples } = readWav(path);
      const jump = Math.abs(samples[0] - samples[samples.length - 1]) / 32767;
      assert.ok(jump < 0.12, `${m.id}: loop jump ${jump.toFixed(3)}`);
    }
  });
});
