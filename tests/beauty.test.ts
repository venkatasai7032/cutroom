import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_BEAUTY, type BeautyFx } from "../src/lib/beauty";

describe("beauty defaults", () => {
  it("DEFAULT_BEAUTY has all three controls at zero", () => {
    assert.equal(DEFAULT_BEAUTY.skinSmooth, 0);
    assert.equal(DEFAULT_BEAUTY.brighten, 0);
    assert.equal(DEFAULT_BEAUTY.teethWhiten, 0);
  });

  it("BeautyFx type has exactly three keys", () => {
    const b: BeautyFx = { skinSmooth: 0, brighten: 0, teethWhiten: 0 };
    assert.equal(Object.keys(b).length, 3);
    assert.equal(typeof b.skinSmooth, "number");
    assert.equal(typeof b.brighten, "number");
    assert.equal(typeof b.teethWhiten, "number");
  });
});
