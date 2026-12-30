import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PREMIUM_DAYS,
  PREMIUM_FEATURES,
  isPremiumActive,
  premiumDaysLeft,
  premiumExpiryFrom,
  premiumRedirectSucceeded,
} from "../src/lib/premium.ts";

const DAY = 24 * 60 * 60 * 1000;

describe("isPremiumActive", () => {
  it("null and past expiries are inactive, future is active", () => {
    const now = 1_700_000_000_000;
    assert.equal(isPremiumActive(null, now), false);
    assert.equal(isPremiumActive(now - 1, now), false);
    assert.equal(isPremiumActive(now, now), false);
    assert.equal(isPremiumActive(now + 1, now), true);
  });
});

describe("premiumExpiryFrom / premiumDaysLeft", () => {
  it("grants a 31-day pass", () => {
    const now = 1_700_000_000_000;
    assert.equal(premiumExpiryFrom(now), now + PREMIUM_DAYS * DAY);
    assert.equal(premiumDaysLeft(premiumExpiryFrom(now), now), PREMIUM_DAYS);
    assert.equal(premiumDaysLeft(premiumExpiryFrom(now) - DAY, now), PREMIUM_DAYS - 1);
    assert.equal(premiumDaysLeft(now - DAY, now), 0);
    assert.equal(premiumDaysLeft(null, now), 0);
  });
});

describe("premiumRedirectSucceeded", () => {
  it("detects the provider return param and rejects others", () => {
    assert.equal(premiumRedirectSucceeded("?premium=success"), true);
    assert.equal(premiumRedirectSucceeded("?foo=1&premium=success"), true);
    assert.equal(premiumRedirectSucceeded("?premium=cancel"), false);
    assert.equal(premiumRedirectSucceeded(""), false);
    assert.equal(premiumRedirectSucceeded("not-a-query"), false);
  });
});

describe("PREMIUM_FEATURES", () => {
  it("lists the three gated power features with unique ids", () => {
    assert.deepEqual(
      PREMIUM_FEATURES.map((f) => f.id),
      ["longs-shorts", "batch-export", "roto-brush", "captions", "voice", "effects", "caption-styles"],
    );
    for (const f of PREMIUM_FEATURES) {
      assert.ok(f.name.length > 0);
      assert.ok(f.blurb.length > 0);
    }
  });
});
