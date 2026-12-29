import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  TOUR_SEEN_KEY,
  hasSeenTour,
  markTourSeen,
  startEditorTour,
  type TourStorage,
} from "../src/lib/tour.ts";

function fakeStorage(): TourStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe("tour seen flag", () => {
  it("starts unseen, then remembers", () => {
    const storage = fakeStorage();
    assert.equal(hasSeenTour(storage), false);
    markTourSeen(storage);
    assert.equal(storage.map.get(TOUR_SEEN_KEY), "1");
    assert.equal(hasSeenTour(storage), true);
  });

  it("tolerates missing or throwing storage", () => {
    assert.equal(hasSeenTour(null), false);
    assert.doesNotThrow(() => markTourSeen(null));
    const broken: TourStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    assert.equal(hasSeenTour(broken), false);
    assert.doesNotThrow(() => markTourSeen(broken));
  });

  it("startEditorTour is safe without a window", () => {
    assert.doesNotThrow(() => startEditorTour());
  });
});
