import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  VFX_CATEGORIES,
  VFX_VARIANTS,
  drawVfxFrame,
  findVfxVariant,
  type VfxVariant,
} from "../src/lib/vfx.ts";

/** Minimal recording CanvasRenderingContext2D stand-in. */
class MockCtx {
  log: string[] = [];
  globalAlpha = 1;
  fillStyle: unknown = "";
  strokeStyle: unknown = "";
  lineWidth = 1;
  lineJoin = "";
  lineCap = "";
  save() { this.log.push("save"); }
  restore() { this.log.push("restore"); }
  translate(x: number, y: number) { this.log.push(`translate(${x},${y})`); }
  rotate(a: number) { this.log.push(`rotate(${a})`); }
  scale(x: number, y: number) { this.log.push(`scale(${x},${y})`); }
  drawImage(...a: unknown[]) { this.log.push(`drawImage(${a.length})`); }
  beginPath() { this.log.push("beginPath"); }
  arc(x: number, y: number, r: number) { this.log.push(`arc(${x},${y},${r})`); }
  fill() { this.log.push(`fill(${String(this.fillStyle)},${this.globalAlpha})`); }
  stroke() { this.log.push(`stroke(${String(this.strokeStyle)},${this.globalAlpha})`); }
  moveTo(x: number, y: number) { this.log.push(`moveTo(${x},${y})`); }
  lineTo(x: number, y: number) { this.log.push(`lineTo(${x},${y})`); }
  closePath() { this.log.push("closePath"); }
  ellipse(x: number, y: number, rx: number, ry: number) {
    this.log.push(`ellipse(${x},${y},${rx},${ry})`);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.log.push(`fillRect(${x},${y},${w},${h})`);
  }
}

function render(variant: VfxVariant, seed: number, t: number): string[] {
  const ctx = new MockCtx();
  drawVfxFrame(ctx as unknown as CanvasRenderingContext2D, 640, 360, variant, seed, t);
  return ctx.log;
}

describe("VFX catalog", () => {
  it("has the film categories, each with 5-6 styles", () => {
    assert.equal(VFX_CATEGORIES.length, 7);
    const catIds = VFX_CATEGORIES.map((c) => c.id);
    assert.equal(new Set(catIds).size, catIds.length);
    for (const cat of VFX_CATEGORIES) {
      const n = VFX_VARIANTS.filter((v) => v.category === cat.id).length;
      assert.ok(n >= 5 && n <= 6, `${cat.id} has ${n} styles`);
    }
  });

  it("covers fire, lightning, blood, smoke and more", () => {
    const ids = VFX_CATEGORIES.map((c) => c.id);
    for (const required of ["fire", "lightning", "smoke", "explosion", "blood", "magic", "weather"]) {
      assert.ok(ids.includes(required), `missing category ${required}`);
    }
  });

  it("variant ids are unique with sane defaults", () => {
    const ids = VFX_VARIANTS.map((v) => v.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const v of VFX_VARIANTS) {
      assert.ok(v.name.length > 0, `${v.id} name`);
      assert.ok(v.blurb.length > 0, `${v.id} blurb`);
      assert.ok(v.duration > 0, `${v.id} duration`);
      assert.ok(v.scale > 0 && v.scale <= 2, `${v.id} scale`);
      assert.ok(findVfxVariant(v.id) === v, `${v.id} findable`);
    }
    assert.equal(findVfxVariant("does-not-exist"), undefined);
  });
});

describe("drawVfxFrame", () => {
  it("renders every variant without throwing at several times", () => {
    for (const v of VFX_VARIANTS) {
      for (const t of [0, 0.05, 1.15, 3.7]) {
        const log = render(v, 7, t);
        assert.ok(Array.isArray(log), `${v.id}@${t}`);
      }
    }
  });

  it("is deterministic: same seed + time = same picture", () => {
    const campfire = findVfxVariant("campfire")!;
    const a = render(campfire, 42, 1.15);
    const b = render(campfire, 42, 1.15);
    assert.deepEqual(a, b);
    assert.ok(a.length > 50, "particles actually drew");
  });

  it("animates: different time = different picture", () => {
    const campfire = findVfxVariant("campfire")!;
    assert.notDeepEqual(render(campfire, 42, 0.3), render(campfire, 42, 1.7));
    const bolt = findVfxVariant("bolt-strike")!;
    assert.notDeepEqual(render(bolt, 3, 0.1), render(bolt, 3, 2.0));
  });

  it("seed varies splatter/bolt shapes", () => {
    const splatter = findVfxVariant("splatter-hit")!;
    assert.notDeepEqual(render(splatter, 1, 1.0), render(splatter, 2, 1.0));
    const bolt = findVfxVariant("bolt-strike")!;
    assert.notDeepEqual(render(bolt, 1, 0.1), render(bolt, 9, 0.1));
  });

  it("guards zero-size boxes", () => {
    const ctx = new MockCtx();
    drawVfxFrame(
      ctx as unknown as CanvasRenderingContext2D,
      0, 0, findVfxVariant("campfire")!, 1, 1,
    );
    assert.equal(ctx.log.length, 0);
  });
});
