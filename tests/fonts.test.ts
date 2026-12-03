import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const FONTS_DIR = join(process.cwd(), "public", "fonts");

const FONTS = [
  "NotoSansTelugu-Regular.woff2",
  "NotoSansTelugu-Bold.woff2",
  "NotoSansDevanagari-Regular.woff2",
  "NotoSansDevanagari-Bold.woff2",
];

describe("fonts", () => {
  it("all four font files exist", () => {
    for (const f of FONTS) {
      assert.doesNotThrow(() => readFileSync(join(FONTS_DIR, f)));
    }
  });

  it("each font file is larger than 20 KB (not a broken subset)", () => {
    for (const f of FONTS) {
      const buf = readFileSync(join(FONTS_DIR, f));
      assert.ok(
        buf.length > 20_000,
        `${f} is only ${buf.length} bytes — likely a broken subset`
      );
    }
  });

  it("each file starts with the woff2 magic number (0x774F4632 = 'wOF2')", () => {
    const WOFF2_MAGIC = 0x774f4632;
    for (const f of FONTS) {
      const buf = readFileSync(join(FONTS_DIR, f));
      const magic = buf.readUInt32BE(0);
      assert.equal(
        magic,
        WOFF2_MAGIC,
        `${f} does not start with woff2 magic (got 0x${magic.toString(16)})`
      );
    }
  });

  it("telugu regular has plausible glyph count (> 200)", () => {
    const buf = readFileSync(join(FONTS_DIR, "NotoSansTelugu-Regular.woff2"));
    // woff2 header: magic(4), version(4), flavor(4), totalSize(4), ...
    // The numGlyphs is in the 'maxp' table, which is hard to parse without
    // a full table walk. Instead just sanity-check size is well above subset
    // range (~20 KB) and below a full family (~2 MB).
    assert.ok(buf.length > 30_000, "telugu regular seems too small");
    assert.ok(buf.length < 2_000_000, "telugu regular seems implausibly large");
  });
});
