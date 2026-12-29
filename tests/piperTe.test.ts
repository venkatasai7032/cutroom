import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PIPER_TE_DEFAULT_SPEAKER,
  PIPER_TE_SPEAKERS,
  piperTeSpeakerLabel,
} from "../src/lib/piperTe.ts";

describe("PIPER_TE_SPEAKERS", () => {
  it("covers the 39 google speakers with contiguous ids 0-38", () => {
    assert.equal(PIPER_TE_SPEAKERS.length, 39);
    const ids = PIPER_TE_SPEAKERS.map((s) => s.id).sort((a, b) => a - b);
    assert.deepEqual(ids, Array.from({ length: 39 }, (_, i) => i));
  });

  it("splits 24 female (0-23) and 15 male (24-38) like the config", () => {
    const female = PIPER_TE_SPEAKERS.filter((s) => s.group === "Female");
    const male = PIPER_TE_SPEAKERS.filter((s) => s.group === "Male");
    assert.equal(female.length, 24);
    assert.equal(male.length, 15);
    assert.ok(female.every((s) => s.id <= 23));
    assert.ok(male.every((s) => s.id >= 24));
  });

  it("labels unique; default speaker valid", () => {
    assert.equal(new Set(PIPER_TE_SPEAKERS.map((s) => s.label)).size, 39);
    assert.equal(piperTeSpeakerLabel(PIPER_TE_DEFAULT_SPEAKER), "Female 1");
    assert.equal(piperTeSpeakerLabel(24), "Male 1");
    assert.equal(piperTeSpeakerLabel(38), "Male 15");
    assert.equal(piperTeSpeakerLabel(999), "Voice 1000");
  });
});
