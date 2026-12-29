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

// Script-subset fonts are smaller (fewer glyphs); 8 KB floor still catches
// a truncated/empty file without rejecting legit subsets like Tamil (~14 KB).
const SMALL_FONTS = [
  "NotoSansBengali-Regular.woff2",
  "NotoSansBengali-Bold.woff2",
  "NotoSansTamil-Regular.woff2",
  "NotoSansTamil-Bold.woff2",
  "NotoSansKannada-Regular.woff2",
  "NotoSansKannada-Bold.woff2",
  "NotoSansMalayalam-Regular.woff2",
  "NotoSansMalayalam-Bold.woff2",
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

const ALL = [
  ...FONTS.map((f) => ({ f, min: 20_000 })),
  ...SMALL_FONTS.map((f) => ({ f, min: 8_000 })),
];

for (const { f, min } of ALL) {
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
  if (buf.length <= min) {
    fail(`${f} is ${buf.length} bytes — too small (likely a broken subset)`);
  } else {
    ok(`${f} size ${buf.length} bytes (>${min / 1000} KB)`);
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
  for (const { f } of ALL) {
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
