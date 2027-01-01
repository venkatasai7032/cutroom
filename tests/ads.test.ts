import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  adsEnabled,
  adsenseClientId,
  adsenseScriptUrl,
  isValidAdsenseClient,
} from "../src/lib/ads.ts";

describe("isValidAdsenseClient", () => {
  it("accepts ca-pub-<digits>", () => {
    assert.equal(isValidAdsenseClient("ca-pub-1234567890123456"), true);
    assert.equal(isValidAdsenseClient("  ca-pub-12345678  "), true);
  });
  it("rejects junk", () => {
    assert.equal(isValidAdsenseClient(""), false);
    assert.equal(isValidAdsenseClient(undefined), false);
    assert.equal(isValidAdsenseClient(null), false);
    assert.equal(isValidAdsenseClient("pub-123"), false);
    assert.equal(isValidAdsenseClient("ca-pub-abc"), false);
  });
});

describe("adsenseClientId / adsEnabled", () => {
  it("passes through a valid id, blanks invalid ones", () => {
    assert.equal(
      adsenseClientId({ client: "ca-pub-1234567890123456" }),
      "ca-pub-1234567890123456",
    );
    assert.equal(adsenseClientId({ client: "nope" }), "");
    assert.equal(adsenseClientId({}), "");
    assert.equal(adsEnabled({ client: "ca-pub-12345678" }), true);
    assert.equal(adsEnabled({ client: "" }), false);
  });
});

describe("adsenseScriptUrl", () => {
  it("builds the loader URL", () => {
    assert.equal(
      adsenseScriptUrl("ca-pub-123"),
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-123",
    );
  });
});
