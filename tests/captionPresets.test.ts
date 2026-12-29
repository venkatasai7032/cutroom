import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CAPTION_PRESETS,
  captionYForAspect,
  presetPatch,
} from "../src/lib/captionPresets.ts";

describe("captionYForAspect", () => {
  it("stays clear of portrait platform UI", () => {
    assert.ok(captionYForAspect(9, 16) < captionYForAspect(16, 9));
    assert.equal(captionYForAspect(9, 16), 70);
    assert.equal(captionYForAspect(1, 1), 78);
    assert.equal(captionYForAspect(16, 9), 82);
  });
});

describe("CAPTION_PRESETS", () => {
  it("every preset is centred with a safe-zone Y", () => {
    for (const p of CAPTION_PRESETS) {
      const patch = presetPatch(p, 9, 16);
      assert.equal(patch.x, 50);
      assert.equal(patch.y, 70);
      assert.equal(patch.align, "center");
    }
  });

  it("viral-pop enables karaoke pop animation", () => {
    const p = CAPTION_PRESETS.find((x) => x.id === "viral-pop")!;
    assert.equal(p.patch.karaoke, true);
    assert.equal(p.patch.karaokeStyle, "pop");
    assert.equal(p.patch.animIn, "pop");
  });
});
