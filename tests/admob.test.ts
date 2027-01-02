import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ADMOB_TEST_APP_ID_ANDROID,
  ADMOB_TEST_BANNER_ANDROID,
  adMobConfigured,
  admobAppId,
  admobBannerUnitId,
  isValidAdMobAppId,
  isValidAdMobBannerUnitId,
} from "../src/lib/admob.ts";

describe("AdMob id validation", () => {
  it("accepts well-formed app and banner ids", () => {
    assert.equal(isValidAdMobAppId("ca-app-pub-1234567890123456~1234567890"), true);
    assert.equal(isValidAdMobBannerUnitId("ca-app-pub-1234567890123456/1234567890"), true);
    assert.equal(isValidAdMobAppId(ADMOB_TEST_APP_ID_ANDROID), true);
    assert.equal(isValidAdMobBannerUnitId(ADMOB_TEST_BANNER_ANDROID), true);
  });
  it("rejects swapped or junk ids", () => {
    assert.equal(isValidAdMobAppId("ca-app-pub-1234567890123456/1234567890"), false);
    assert.equal(isValidAdMobBannerUnitId("ca-app-pub-1234567890123456~1234567890"), false);
    assert.equal(isValidAdMobAppId(""), false);
    assert.equal(isValidAdMobBannerUnitId(undefined), false);
    assert.equal(isValidAdMobBannerUnitId(null), false);
  });
});

describe("admob env helpers", () => {
  it("passes through valid ids, blanks invalid ones", () => {
    assert.equal(admobAppId({ appId: "ca-app-pub-1234567890~1234567890" }), "ca-app-pub-1234567890~1234567890");
    assert.equal(admobAppId({ appId: "nope" }), "");
    assert.equal(admobBannerUnitId({ bannerUnitId: "ca-app-pub-1234567890/1234567890" }), "ca-app-pub-1234567890/1234567890");
    assert.equal(admobBannerUnitId({}), "");
    assert.equal(adMobConfigured({ bannerUnitId: "ca-app-pub-1234567890/1234567890" }), true);
    assert.equal(adMobConfigured({ bannerUnitId: "" }), false);
  });
});
