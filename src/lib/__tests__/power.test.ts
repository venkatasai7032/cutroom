import { describe, expect, it } from "vitest";
import { activeWordIndex } from "../karaoke";
import { findSilences } from "../silence";
import { detectBeats } from "../beats";

describe("activeWordIndex", () => {
  const words = [
    { text: "hello", offset: 0, duration: 0.4 },
    { text: "world", offset: 0.5, duration: 0.4 },
    { text: "again", offset: 1.0, duration: 0.5 },
  ];
  it("returns -1 before the first word", () => {
    expect(activeWordIndex(words, -0.1)).toBe(-1);
  });
  it("returns the spoken word index", () => {
    expect(activeWordIndex(words, 0.1)).toBe(0);
    expect(activeWordIndex(words, 0.6)).toBe(1);
    expect(activeWordIndex(words, 1.2)).toBe(2);
  });
  it("returns -1 after the last word", () => {
    expect(activeWordIndex(words, 9)).toBe(-1);
  });
  it("handles a gap between words", () => {
    expect(activeWordIndex(words, 0.45)).toBe(-1);
  });
});

describe("findSilences", () => {
  const rate = 16000;
  const make = () => {
    const s = new Float32Array(rate * 3);
    for (let i = 0; i < rate; i++) s[i] = Math.sin(i * 0.1) * 0.5; // loud 1s
    for (let i = rate * 2; i < rate * 3; i++) s[i] = Math.sin(i * 0.1) * 0.5; // loud 1s
    return s; // 1s silence in the middle
  };
  it("finds the silent middle", () => {
    const cuts = findSilences(make(), rate);
    expect(cuts.length).toBe(1);
    expect(cuts[0].start).toBeGreaterThan(0.8);
    expect(cuts[0].start).toBeLessThan(1.2);
    expect(cuts[0].end).toBeGreaterThan(1.8);
    expect(cuts[0].end).toBeLessThan(2.15);
  });
  it("returns [] for pure noise with no quiet region", () => {
    const s = new Float32Array(rate * 2);
    for (let i = 0; i < s.length; i++) s[i] = (Math.random() - 0.5) * 0.8;
    expect(findSilences(s, rate)).toEqual([]);
  });
});

describe("detectBeats", () => {
  const rate = 8000;
  it("detects regular kick pulses", () => {
    // 8 beats at 0.5s apart, impulse + decay
    const s = new Float32Array(rate * 5);
    for (const beatT of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0]) {
      const c = Math.floor(beatT * rate);
      for (let j = 0; j < 400; j++) {
        if (c + j < s.length) {
          s[c + j] = Math.sin(j * 0.4) * Math.exp(-j / 120) * 0.9;
        }
      }
    }
    const beats = detectBeats(s, rate, { minInterval: 0.3, sensitivity: 1.3 });
    expect(beats.length).toBeGreaterThanOrEqual(6);
    // Beats should land near the impulse times.
    const expectNear = [1.0, 2.0, 3.0, 4.0];
    for (const t of expectNear) {
      expect(
        beats.some((b) => Math.abs(b - t) < 0.15),
        `expected a beat near ${t}`
      ).toBe(true);
    }
  });
  it("returns [] for silence", () => {
    expect(detectBeats(new Float32Array(rate * 2), rate)).toEqual([]);
  });
});
