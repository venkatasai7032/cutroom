import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { CSSProperties } from "react";
import { resolveMask, DEFAULT_MASK, splitMask } from "../src/lib/mask.ts";
import { resolveOverlay, OVERLAY_PRESETS, textAnimState } from "../src/lib/animation.ts";
import { resolveXf, DEFAULT_XF, xfScale, cssFlip, xfCss, withXf, segStartOf, splitXf } from "../src/lib/xform.ts";

describe("mask", () => {
  it("DEFAULT_MASK has expected defaults", () => {
    assert.equal(DEFAULT_MASK.enabled, true);
    assert.equal(DEFAULT_MASK.x, 50);
    assert.equal(DEFAULT_MASK.feather, 12);
  });

  it("resolveMask returns base values when no keys", () => {
    const out = resolveMask(DEFAULT_MASK, 10);
    assert.equal(out.x, 50);
    assert.equal(out.feather, 12);
  });

  it("resolveMask clamps to first/last key outside range", () => {
    const mask = {
      ...DEFAULT_MASK,
      keys: [
        { t: 0, x: 0, y: 0, w: 10, h: 10, rotation: 0, feather: 0, angle: 0 },
        { t: 10, x: 100, y: 100, w: 20, h: 20, rotation: 0, feather: 0, angle: 0 },
      ],
    };
    const before = resolveMask(mask, -1);
    assert.equal(before.x, 0);
    const after = resolveMask(mask, 100);
    assert.equal(after.x, 100);
  });

  it("splitMask returns a pair", () => {
    const [left, right] = splitMask(DEFAULT_MASK, 5);
    assert.ok(left);
    assert.ok(right);
  });
});

describe("animation", () => {
  it("resolveOverlay returns a Pose with defaults", () => {
    const o = {
      id: "a",
      assetId: "asset",
      start: 0,
      offset: 0,
      duration: 5,
      x: 0,
      y: 0,
      scale: 1,
      rotation: 0,
      opacity: 1,
      row: 0,
    };
    const p = resolveOverlay(o, 2);
    assert.ok(p);
    assert.equal(p.x, 0);
    assert.equal(p.opacity, 1);
  });

  it("OVERLAY_PRESETS is non-empty", () => {
    assert.ok(OVERLAY_PRESETS.length > 0);
  });

  it("textAnimState returns a state object", () => {
    const state = textAnimState({ start: 0, duration: 5, animDur: 1 } as never, 1);
    assert.ok(state);
    assert.equal(typeof state.opacity, "number");
  });
});

describe("xform", () => {
  it("resolveXf returns DEFAULT_XF when no xf", () => {
    const p = resolveXf(undefined, 0);
    assert.deepEqual(p, DEFAULT_XF);
  });

  it("resolveXf clamps to first/last key", () => {
    const xf = {
      scale: 1,
      x: 0,
      y: 0,
      rotation: 0,
      keys: [
        { t: 0, scale: 1, x: 0, y: 0, rotation: 0, ease: "ease" as const },
        { t: 10, scale: 2, x: 100, y: 0, rotation: 90, ease: "ease" as const },
      ],
    };
    const before = resolveXf(xf, -5);
    assert.equal(before.scale, 1);
    const after = resolveXf(xf, 100);
    assert.equal(after.scale, 2);
    assert.equal(after.rotation, 90);
  });

  it("resolveXf interpolates between keys", () => {
    const xf = {
      scale: 1,
      x: 0,
      y: 0,
      rotation: 0,
      keys: [
        { t: 0, scale: 1, x: 0, y: 0, rotation: 0, ease: "ease" as const },
        { t: 10, scale: 3, x: 0, y: 0, rotation: 0, ease: "ease" as const },
      ],
    };
    const mid = resolveXf(xf, 5);
    assert.equal(mid.scale, 2);
  });

  it("xfScale flips sx when flipX", () => {
    assert.equal(xfScale({ scale: 2 }).sx, 2);
    assert.equal(xfScale({ scale: 2 }, true).sx, -2);
    assert.equal(xfScale({ scale: 2 }).sy, 2);
  });

  it("cssFlip appends scaleX(-1)", () => {
    assert.equal(cssFlip("rotate(10deg)", true), "rotate(10deg) scaleX(-1)");
    assert.equal(cssFlip("rotate(10deg)", false), "rotate(10deg)");
    assert.equal(cssFlip(undefined, true), "scaleX(-1)");
  });

  it("xfCss produces a transform string", () => {
    const css = xfCss({ scale: 1.5, x: 10, y: 20, rotation: 30 });
    assert.ok(css.includes("translate(10%, 20%)"));
    assert.ok(css.includes("rotate(30deg)"));
    assert.ok(css.includes("scale(1.5)"));
  });

  it("withXf returns base unchanged when no xf", () => {
    const base: CSSProperties = {};
    assert.deepEqual(withXf(base, undefined, 0), base);
  });

  it("segStartOf returns 0 when id not found", () => {
    assert.equal(segStartOf([], "nope"), 0);
  });

  it("splitXf returns a pair when no keys", () => {
    const [l, r] = splitXf(undefined, 5);
    assert.equal(l, undefined);
    assert.equal(r, undefined);
  });
});
