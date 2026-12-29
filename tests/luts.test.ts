import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parseCube, lookupLut } from "../src/lib/cube.ts";
import { useLutStore } from "../src/store/lutStore.ts";

const root = process.cwd();
const manifest = JSON.parse(
  readFileSync(join(root, "public", "luts", "index.json"), "utf8"),
) as { id: string; name: string; file: string; blurb?: string }[];

const loadBuiltins = (id: string) => {
  const entry = manifest.find((m) => m.id === id);
  assert.ok(entry, `manifest entry ${id}`);
  const text = readFileSync(join(root, "public", entry!.file.replace(/^\//, "")), "utf8");
  return parseCube(text);
};

describe("cinematic LUT pack", () => {
  it("manifest lists at least 10 unique builtins with existing files", () => {
    assert.ok(manifest.length >= 10, `only ${manifest.length}`);
    assert.equal(new Set(manifest.map((m) => m.id)).size, manifest.length);
    for (const m of manifest) {
      assert.ok(m.id.startsWith("builtin-"), m.id);
      assert.ok(m.name.length > 0, m.id);
      assert.ok(existsSync(join(root, "public", m.file.replace(/^\//, ""))), m.file);
    }
  });

  it("every cube file is a complete 21³ LUT", () => {
    for (const m of manifest) {
      const text = readFileSync(join(root, "public", m.file.replace(/^\//, "")), "utf8");
      const rows = text
        .split("\n")
        .filter((l) => /^\d/.test(l.trim()))
        .length;
      assert.equal(rows, 21 * 21 * 21, `${m.id}: ${rows} rows`);
      const parsed = parseCube(text);
      assert.equal(parsed.kind, "3d", m.id);
      assert.equal(parsed.size, 21, m.id);
      assert.equal(parsed.data.length, 21 * 21 * 21 * 3, m.id);
    }
  });

  it("Teal & Orange cools shadows and keeps skin warm", () => {
    const lut = loadBuiltins("builtin-teal-orange");
    const shadow = lookupLut(lut, 0.05, 0.1, 0.15);
    assert.ok(shadow[2] > shadow[0], `shadow ${shadow} should lean blue/teal`);
    const skin = lookupLut(lut, 0.85, 0.62, 0.45);
    assert.ok(skin[0] >= skin[1] && skin[1] >= skin[2], `skin ${skin} should stay warm`);
    assert.ok(skin[2] < 0.45, `skin blue ${skin[2]} should be pulled down`);
  });

  it("Noir collapses colour to near-monochrome", () => {
    const lut = loadBuiltins("builtin-noir");
    const [r, g, b] = lookupLut(lut, 0.8, 0.3, 0.5);
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    assert.ok(spread < 0.03, `spread ${spread}`);
  });

  it("Bleach Bypass desaturates strongly", () => {
    const lut = loadBuiltins("builtin-bleach-bypass");
    const [r, g, b] = lookupLut(lut, 0.9, 0.3, 0.3);
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    assert.ok(spread < 0.6 * 0.75, `spread ${spread} (input 0.6)`);
  });

  it("each look is measurably different from identity and from each other", () => {
    const probe: [number, number, number] = [0.7, 0.45, 0.3];
    const outs = manifest.map((m) => {
      const lut = loadBuiltins(m.id);
      return lookupLut(lut, ...probe).map((v) => v.toFixed(3)).join(",");
    });
    assert.equal(new Set(outs).size, outs.length, "duplicate look detected");
    for (const o of outs) assert.notEqual(o, "0.700,0.450,0.300");
  });

  it("store refuses to delete builtin LUTs", async () => {
    useLutStore.setState({
      luts: [
        {
          id: "builtin-noir",
          name: "Noir",
          kind: "3d",
          size: 21,
          data: new Float32Array(3),
          builtin: true,
        },
      ],
      ready: true,
    });
    await useLutStore.getState().remove("builtin-noir");
    assert.equal(useLutStore.getState().luts.length, 1);
  });
});
