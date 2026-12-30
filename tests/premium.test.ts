import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PREMIUM_DAYS,
  PREMIUM_FEATURES,
  PREMIUM_PLANS,
  checkoutUrlFor,
  isPremiumActive,
  nextExpiry,
  parsePremiumPlan,
  premiumDaysLeft,
  premiumExpiryFrom,
  premiumPlan,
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

describe("PREMIUM_PLANS", () => {
  it("monthly $1/31d, halfyear $5/183d, yearly $9/365d", () => {
    assert.deepEqual(
      PREMIUM_PLANS.map((p) => [p.id, p.priceLabel, p.days]),
      [
        ["monthly", "$1", 31],
        ["halfyear", "$5", 183],
        ["yearly", "$9", 365],
      ],
    );
    assert.equal(premiumPlan("yearly").bestValue, true);
    assert.equal(premiumPlan("bogus").id, "monthly");
    assert.equal(premiumPlan(null).id, "monthly");
  });
});

describe("parsePremiumPlan", () => {
  it("reads plan param, defaults monthly", () => {
    assert.equal(parsePremiumPlan("?premium=success&plan=halfyear"), "halfyear");
    assert.equal(parsePremiumPlan("?plan=yearly"), "yearly");
    assert.equal(parsePremiumPlan("?premium=success"), "monthly");
    assert.equal(parsePremiumPlan("?plan=nope"), "monthly");
    assert.equal(parsePremiumPlan(""), "monthly");
  });
});

describe("nextExpiry (stacking renewals)", () => {
  const now = 1_700_000_000_000;
  it("starts fresh when expired or absent", () => {
    assert.equal(nextExpiry(null, now, 31), now + 31 * DAY);
    assert.equal(nextExpiry(now - DAY, now, 31), now + 31 * DAY);
  });
  it("stacks onto remaining time when active", () => {
    const current = now + 10 * DAY;
    assert.equal(nextExpiry(current, now, 365), current + 365 * DAY);
  });
});

describe("checkoutUrlFor", () => {
  it("prefers per-plan URLs, legacy falls back to monthly only", () => {
    const env = {
      monthly: "https://pay.example/m",
      halfyear: "https://pay.example/h",
      yearly: "https://pay.example/y",
      legacy: "https://pay.example/legacy",
    };
    assert.equal(checkoutUrlFor("monthly", env), "https://pay.example/m");
    assert.equal(checkoutUrlFor("halfyear", env), "https://pay.example/h");
    assert.equal(checkoutUrlFor("yearly", env), "https://pay.example/y");
    assert.equal(
      checkoutUrlFor("monthly", { legacy: "https://pay.example/legacy" }),
      "https://pay.example/legacy",
    );
    assert.equal(checkoutUrlFor("yearly", { legacy: "x" }), "");
    assert.equal(checkoutUrlFor("monthly", {}), "");
  });
});
