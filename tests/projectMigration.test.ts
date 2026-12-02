import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { migrateProject } from "../src/lib/projectMigration.ts";

const v1 = {
  version: 1 as const,
  aspect: "16:9" as const,
  clips: [],
  audioClips: [],
  timeline: [],
  texts: [],
  audio: [],
};

describe("project migration", () => {
  it("migrateProject leaves v2 unchanged", () => {
    const v2 = { ...v1, version: 2 as const, overlays: [], adjustments: [] };
    const out = migrateProject(v2);
    assert.equal(out.version, 2);
    assert.deepEqual(out.overlays, []);
  });

  it("migrateProject upgrades v1 to v2 with empty overlays/adjustments", () => {
    const out = migrateProject(v1);
    assert.equal(out.version, 2);
    assert.deepEqual(out.overlays, []);
    assert.deepEqual(out.adjustments, []);
    assert.equal(v1.version, 1);
  });

  it("migrateProject preserves existing v1 fields", () => {
    const proj = { ...v1, id: "p1", name: "My Edit", createdAtMs: 1000 };
    const out = migrateProject(proj);
    assert.equal(out.id, "p1");
    assert.equal(out.name, "My Edit");
    assert.equal(out.createdAtMs, 1000);
    assert.equal(out.version, 2);
  });
});
