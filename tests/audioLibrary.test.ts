import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const LIB = JSON.parse(
  readFileSync(join(process.cwd(), "public", "audio", "library.json"), "utf8"),
) as { version: number; sfx: Array<Record<string, unknown>>; music: unknown[] };

type Sfx = (typeof LIB.sfx)[number];

describe("audio library", () => {
  it("has version 1", () => {
    assert.equal(LIB.version, 1);
  });

  it("has exactly 12 SFX entries", () => {
    assert.equal(LIB.sfx.length, 12);
  });

  it("every SFX has required fields", () => {
    const required = [
      "id", "title", "url", "mood", "duration", "license", "source", "author",
    ] as const;
    for (const sfx of LIB.sfx as Sfx[]) {
      for (const k of required) {
        assert.ok(k in sfx, `${(sfx as Record<string, unknown>).id}: missing ${k}`);
      }
      const title = sfx.title as { en: string; te: string };
      assert.ok(typeof title.en === "string" && title.en.length > 0);
      assert.ok(typeof title.te === "string" && title.te.length > 0);
      assert.ok(typeof sfx.duration === "number" && sfx.duration > 0);
      assert.equal(sfx.license, "CC0");
      assert.ok(typeof sfx.url === "string" && sfx.url.startsWith("/audio/sfx/"));
      assert.ok(typeof sfx.url === "string" && sfx.url.endsWith(".wav"));
    }
  });

  it("every SFX id is unique", () => {
    const ids = (LIB.sfx as Sfx[]).map((s) => s.id as string);
    assert.equal(new Set(ids).size, ids.length);
  });

  it("music array is empty (no music bundled)", () => {
    assert.equal(Array.isArray(LIB.music), true);
    assert.equal(LIB.music.length, 0);
  });

  it("expected SFX ids are present", () => {
    const expected = [
      "whoosh", "pop", "click", "ding", "riser", "swoosh",
      "bass-drop", "notification", "typing", "applause",
      "camera-shutter", "glitch",
    ];
    const ids = (LIB.sfx as Sfx[]).map((s) => s.id as string);
    for (const id of expected) {
      assert.ok(ids.includes(id), `missing SFX: ${id}`);
    }
  });
});
