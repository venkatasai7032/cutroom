import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { chunkWindows, type ChunkWindow } from "../src/lib/chunkedAudio.ts";

function windowsEqual(
  a: ChunkWindow[],
  b: ChunkWindow[],
  msg?: string
): void {
  assert.equal(a.length, b.length, msg);
  for (let i = 0; i < a.length; i++) {
    assert.equal(a[i].start, b[i].start, `window ${i} start`);
    assert.equal(a[i].end, b[i].end, `window ${i} end`);
  }
}

describe("chunkWindows", () => {
  it("returns empty for zero-length timeline", () => {
    assert.deepEqual(chunkWindows(0, 30), []);
  });

  it("returns empty for negative timeline", () => {
    assert.deepEqual(chunkWindows(-5, 30), []);
  });

  it("throws on non-positive chunk size", () => {
    assert.throws(() => chunkWindows(10, 0));
    assert.throws(() => chunkWindows(10, -5));
  });

  it("single chunk when total <= chunk size", () => {
    windowsEqual(chunkWindows(10, 30), [{ start: 0, end: 10 }]);
    windowsEqual(chunkWindows(30, 30), [{ start: 0, end: 30 }]);
  });

  it("covers timeline exactly with no overlap or gap", () => {
    const ws = chunkWindows(100, 30);
    // 100 / 30 = 3 full chunks + 10 remainder => 4 chunks
    assert.equal(ws.length, 4);
    windowsEqual(ws, [
      { start: 0, end: 30 },
      { start: 30, end: 60 },
      { start: 60, end: 90 },
      { start: 90, end: 100 },
    ]);
    // Contiguity: end of window i === start of window i+1
    for (let i = 0; i < ws.length - 1; i++) {
      assert.equal(ws[i].end, ws[i + 1].start);
    }
    // Starts at 0, ends at total
    assert.equal(ws[0].start, 0);
    assert.equal(ws[ws.length - 1].end, 100);
  });

  it("exact multiple of chunk size", () => {
    windowsEqual(chunkWindows(60, 30), [
      { start: 0, end: 30 },
      { start: 30, end: 60 },
    ]);
  });

  it("small chunk size produces many windows", () => {
    const ws = chunkWindows(10, 3);
    assert.equal(ws.length, 4);
    windowsEqual(ws, [
      { start: 0, end: 3 },
      { start: 3, end: 6 },
      { start: 6, end: 9 },
      { start: 9, end: 10 },
    ]);
  });

  it("fractional totals and chunk sizes", () => {
    windowsEqual(chunkWindows(5.5, 2), [
      { start: 0, end: 2 },
      { start: 2, end: 4 },
      { start: 4, end: 5.5 },
    ]);
  });
});
