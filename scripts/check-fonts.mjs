#!/usr/bin/env node
/** Check public/fonts/ woff2 files: existence, size, magic number.
 * Optionally uses fonttools (if installed) to report glyph counts.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";

const FONTS_DIR = join(process.cwd(), "public", "fonts");

const FONTS = [
  "NotoSansTelugu-Regular.woff2",
  "NotoSansTelugu-Bold.woff2",
  "NotoSansDevanagari-Regular.woff2",
  "NotoSansDevanagari-Bold.woff2",
];

const WOFF2_MAGIC = 0x774f4632; // 'wOF2' big-endian
let failures = 0;

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  failures++;
}

function ok(msg) {
  console.log(`ok: ${msg}`);
}

for (const f of FONTS) {
  const path = join(FONTS_DIR, f);
  let exists = true;
  try {
    readFileSync(path);
  } catch {
    exists = false;
  }
  if (!exists) {
    fail(`${f} missing`);
    continue;
  }

  const buf = readFileSync(path);
  if (buf.length <= 20_000) {
    fail(`${f} is ${buf.length} bytes — too small (likely a broken subset)`);
  } else {
    ok(`${f} size ${buf.length} bytes (>20 KB)`);
  }

  const magic = buf.readUInt32BE(0);
  if (magic !== WOFF2_MAGIC) {
    fail(
      `${f} bad magic 0x${magic.toString(16)} (expected 0x${WOFF2_MAGIC.toString(16)} = 'wOF2')`
    );
  } else {
    ok(`${f} woff2 magic valid`);
  }
}

// Optional: report glyph counts via fonttools (pyftsubset / fontTools)
try {
  execSync("python3 -c 'from fontTools.ttLib import TTFont; print(\"fonttools available\")'", {
    stdio: "pipe",
  });
  for (const f of FONTS) {
    const path = join(FONTS_DIR, f);
    try {
      const out = execSync(
        `python3 -c "from fontTools.ttLib import TTFont; t=TTFont('${path}'); print(t['maxp'].numGlyphs)"`,
        { stdio: "pipe" }
      ).toString().trim();
      ok(`${f}: ${out} glyphs`);
    } catch {
      fail(`${f}: fonttools could not read glyph count`);
    }
  }
} catch {
  console.log("(fonttools not installed — skipping glyph count report)");
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll font checks passed.");
