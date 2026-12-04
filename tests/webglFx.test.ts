import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderWebglFx, hasWebglFx } from "../src/lib/webglFx";
import type { EffectKind } from "../src/lib/webglFx";
import type { Fx } from "../src/store/editorStore";

const KINDS: EffectKind[] = [
  "glitch",
  "rgb-split",
  "vhs",
  "film-grain",
  "pixelate",
  "mirror",
  "zoom-punch",
  "shake",
  "light-leak",
  "vignette",
  "blur-zoom",
];

describe("webglFx", () => {
  it("has exactly 11 effect kinds", () => {
    assert.equal(KINDS.length, 11);
  });

  it("every kind is a valid EffectKind", () => {
    const valid: EffectKind[] = [
      "glitch", "rgb-split", "vhs", "film-grain", "pixelate",
      "mirror", "zoom-punch", "shake", "light-leak", "vignette", "blur-zoom",
    ];
    for (const k of KINDS) {
      assert.ok(valid.includes(k), `${k} is not a valid EffectKind`);
    }
  });

  it("renderWebglFx returns null without WebGL (Node.js)", () => {
    // In Node.js there is no WebGL2 context, so renderWebglFx returns null.
    const result = renderWebglFx(null as unknown as TexImageSource, "glitch", 50, 100, 100);
    assert.equal(result, null);
  });

  it("renderWebglFx returns null for zero intensity", () => {
    const result = renderWebglFx(null as unknown as TexImageSource, "glitch", 0, 100, 100);
    assert.equal(result, null);
  });
});

describe("hasWebglFx", () => {
  const baseFx: Fx = {
    brightness: 1,
    contrast: 1,
    saturation: 1,
    blur: 0,
  };

  it("returns false for undefined fx", () => {
    assert.equal(hasWebglFx(undefined), false);
  });

  it("returns false when no webgl effects are set", () => {
    assert.equal(hasWebglFx({ ...baseFx }), false);
    assert.equal(hasWebglFx({ ...baseFx, vignette: 0 }), false);
  });

  it("returns true when glitch is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, glitch: 50 }), true);
  });

  it("returns true when vhs is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, vhs: 30 }), true);
  });

  it("returns true when film-grain is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, filmGrain: 70 }), true);
  });

  it("returns true when pixelate is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, pixelate: 50 }), true);
  });

  it("returns true when mirror is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, mirror: 100 }), true);
  });

  it("returns true when zoom-punch is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, zoomPunch: 40 }), true);
  });

  it("returns true when shake is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, shake: 50 }), true);
  });

  it("returns true when light-leak is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, lightLeak: 60 }), true);
  });

  it("returns true when blur-zoom is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, blurZoom: 45 }), true);
  });

  it("returns true when rgb-split is set", () => {
    assert.equal(hasWebglFx({ ...baseFx, rgbSplit: 40 }), true);
  });

  it("returns true when multiple webgl effects are set", () => {
    assert.equal(
      hasWebglFx({ ...baseFx, glitch: 0, vhs: 0, rgbSplit: 30 }),
      true
    );
  });

  it("returns false when all webgl effects are zero", () => {
    assert.equal(
      hasWebglFx({
        ...baseFx,
        glitch: 0,
        rgbSplit: 0,
        vhs: 0,
        filmGrain: 0,
        pixelate: 0,
        mirror: 0,
        zoomPunch: 0,
        shake: 0,
        lightLeak: 0,
        blurZoom: 0,
      }),
      false
    );
  });
});
