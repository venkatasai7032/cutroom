import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { autoEnhanceLevels } from "../src/lib/autoEnhance.ts";

/** Build an RGBA buffer from a per-pixel function. */
function frame(
  w: number,
  h: number,
  px: (x: number, y: number) => [number, number, number],
): { data: Uint8ClampedArray; n: number } {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const [r, g, b] = px(x, y);
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
  }
  return { data, n: w * h };
}

describe("autoEnhanceLevels", () => {
  it("lifts a dark, flat frame", () => {
    const { data, n } = frame(32, 32, () => [30, 30, 30]);
    const lv = autoEnhanceLevels(data, n);
    assert.ok(lv.brightness > 1.3, `brightness ${lv.brightness}`);
    assert.ok(lv.contrast > 1.4, `contrast ${lv.contrast}`);
    // Grey has no saturation to measure — gentle boost applies.
    assert.ok(lv.saturation >= 1.12 && lv.saturation <= 1.2);
  });

  it("darkens and punches up a washed-out bright frame", () => {
    const { data, n } = frame(32, 32, (x) => {
      const v = 185 + (x % 8) * 4; // 185-213, mean ~199, narrow spread
      return [v, v, v];
    });
    const lv = autoEnhanceLevels(data, n);
    assert.ok(lv.brightness < 0.85, `brightness ${lv.brightness}`);
    assert.ok(lv.contrast > 1.15, `contrast ${lv.contrast}`);
  });

  it("leaves a well-exposed, full-range frame near neutral", () => {
    const { data, n } = frame(64, 64, (x, y) => {
      const v = Math.round(((x + y) / 126) * 255);
      return [v, v, v];
    });
    const lv = autoEnhanceLevels(data, n);
    assert.ok(Math.abs(lv.brightness - 1) < 0.12, `brightness ${lv.brightness}`);
    assert.ok(Math.abs(lv.contrast - 1) < 0.18, `contrast ${lv.contrast}`);
  });

  it("desaturates an oversaturated frame", () => {
    const { data, n } = frame(32, 32, (x, y) =>
      x % 2 === 0 ? [255, 30, 30] : [30, 30 + (y % 5) * 20, 255],
    );
    const lv = autoEnhanceLevels(data, n);
    assert.ok(lv.saturation < 1, `saturation ${lv.saturation}`);
    assert.ok(lv.saturation >= 0.85);
  });

  it("returns neutral for an empty/transparent frame", () => {
    const data = new Uint8ClampedArray(16 * 4); // alpha 0 everywhere
    assert.deepEqual(autoEnhanceLevels(data, 16), {
      brightness: 1,
      contrast: 1,
      saturation: 1,
    });
  });
});
