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

  it("has exactly 13 SFX entries", () => {
    assert.equal(LIB.sfx.length, 13);
  });

  it("every SFX has required fields", () => {
    const required = [
      "id", "title", "url", "mood", "duration", "license", "source", "author",
    ] as const;
    for (const sfx of LIB.sfx as Sfx[]) {
      for (const k of required) {
        assert.ok(k in sfx, `${(sfx as Record<string, unknown>).id}: missing ${k}`);
      }
      const title = sfx.title as { en: string };
      assert.ok(typeof title.en === "string" && title.en.length > 0);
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

  it("bundled music loops are all CC0 with required fields", () => {
    assert.equal(Array.isArray(LIB.music), true);
    assert.ok(LIB.music.length >= 6, `only ${LIB.music.length} music loops`);
    const required = [
      "id", "title", "url", "mood", "duration", "license", "source", "author",
    ] as const;
    for (const m of LIB.music as Array<Record<string, unknown>>) {
      for (const k of required) {
        assert.ok(k in m, `${String(m.id)}: missing ${k}`);
      }
      assert.equal(m.license, "CC0");
      assert.ok(typeof m.url === "string" && m.url.startsWith("/audio/music/"));
      assert.ok(typeof m.url === "string" && m.url.endsWith(".wav"));
      assert.ok(typeof m.duration === "number" && m.duration > 0);
    }
  });

  it("expected SFX ids are present", () => {
    const expected = [
      "whoosh", "pop", "click", "ding", "riser", "swoosh",
      "bass-drop", "notification", "typing", "applause",
      "camera-shutter", "glitch", "censor-beep",
    ];
    const ids = (LIB.sfx as Sfx[]).map((s) => s.id as string);
    for (const id of expected) {
      assert.ok(ids.includes(id), `missing SFX: ${id}`);
    }
  });
});
