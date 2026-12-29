import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_KOKORO_VOICE,
  KOKORO_VOICES,
  kokoroVoiceLabel,
} from "../src/lib/kokoroVoices.ts";

describe("KOKORO_VOICES", () => {
  it("ships the full 28-voice English catalogue with unique ids", () => {
    assert.equal(KOKORO_VOICES.length, 28);
    assert.equal(new Set(KOKORO_VOICES.map((v) => v.id)).size, 28);
    for (const v of KOKORO_VOICES) {
      assert.match(v.id, /^[ab][fm]_[a-z]+$/);
      assert.ok(v.name.length > 0);
      assert.ok(v.grade.length > 0);
    }
  });

  it("covers all four accent/gender groups", () => {
    const groups = new Set(KOKORO_VOICES.map((v) => v.group));
    assert.deepEqual(
      [...groups].sort(),
      ["American Female", "American Male", "British Female", "British Male"],
    );
  });

  it("default voice exists and labels read well", () => {
    const def = KOKORO_VOICES.find((v) => v.id === DEFAULT_KOKORO_VOICE);
    assert.ok(def);
    assert.equal(kokoroVoiceLabel(def!), "Heart · A");
  });
});
