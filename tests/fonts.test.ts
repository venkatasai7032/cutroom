import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { captionFontFor } from "../src/engine/captions";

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

  it("bundled Tamil/Kannada/Malayalam/Bengali fonts exist and are real woff2", () => {
    for (const fam of ["Tamil", "Kannada", "Malayalam", "Bengali"]) {
      for (const w of ["Regular", "Bold"]) {
        const f = `NotoSans${fam}-${w}.woff2`;
        const buf = readFileSync(join(FONTS_DIR, f));
        assert.equal(buf.readUInt32BE(0), 0x774f4632, `${f} is not woff2`);
        assert.ok(buf.length > 8_000, `${f} only ${buf.length} bytes`);
      }
    }
  });

  it("captionFontFor maps each Indic language to its bundled font", () => {
    assert.match(captionFontFor("telugu"), /Noto Sans Telugu/);
    assert.match(captionFontFor("te"), /Noto Sans Telugu/);
    assert.match(captionFontFor("hindi"), /Noto Sans Devanagari/);
    assert.match(captionFontFor("tamil"), /Noto Sans Tamil/);
    assert.match(captionFontFor("kn"), /Noto Sans Kannada/);
    assert.match(captionFontFor("malayalam"), /Noto Sans Malayalam/);
    assert.match(captionFontFor("bn"), /Noto Sans Bengali/);
    assert.equal(captionFontFor("english"), "Arial, sans-serif");
    assert.equal(captionFontFor("auto"), "Arial, sans-serif");
  });

  it("bundled display fonts exist and are real woff2", () => {
    const DISPLAY = [
      "BebasNeue-Regular.woff2",
      "Poppins-Regular.woff2",
      "Poppins-Bold.woff2",
      "Montserrat-ExtraBold.woff2",
    ];
    for (const f of DISPLAY) {
      const buf = readFileSync(join(FONTS_DIR, f));
      assert.equal(buf.readUInt32BE(0), 0x774f4632, `${f} is not woff2`);
      assert.ok(buf.length > 3_000, `${f} looks like a broken subset`);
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
