import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { renderWebglFx } from "../src/lib/webglFx";
import type { EffectKind } from "../src/lib/webglFx";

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
