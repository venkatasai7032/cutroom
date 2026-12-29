import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeEraseKeys,
  erasePolygonAt,
  hasErase,
  translatePoints,
  extractTemplate,
  matchTemplate,
  type GrayImage,
} from "../src/lib/erase.ts";
import { useEditorStore } from "../src/store/editorStore.ts";

const tri = [
  { x: 10, y: 10 },
  { x: 30, y: 10 },
  { x: 20, y: 30 },
];
const tri2 = [
  { x: 50, y: 10 },
  { x: 70, y: 10 },
  { x: 60, y: 30 },
];

describe("erasePolygonAt", () => {
  it("falls back to the static polygon without keys", () => {
    assert.deepEqual(erasePolygonAt(undefined, tri, 1.5), tri);
    assert.equal(erasePolygonAt(undefined, undefined, 1.5), undefined);
    assert.equal(erasePolygonAt([], [{ x: 1, y: 1 }], 0), undefined);
  });

  it("holds the nearest key outside the keyed range", () => {
    const keys = [
      { t: 2, points: tri },
      { t: 4, points: tri2 },
    ];
    assert.deepEqual(erasePolygonAt(keys, undefined, 0), tri);
    assert.deepEqual(erasePolygonAt(keys, undefined, 99), tri2);
  });

  it("lerps between matching keyframes", () => {
    const keys = [
      { t: 0, points: tri },
      { t: 2, points: tri2 },
    ];
    const mid = erasePolygonAt(keys, undefined, 1)!;
    assert.equal(mid.length, 3);
    assert.ok(Math.abs(mid[0].x - 30) < 1e-9, `mid x ${mid[0].x}`);
    assert.ok(Math.abs(mid[1].x - 50) < 1e-9);
    assert.ok(Math.abs(mid[2].x - 40) < 1e-9);
    assert.ok(Math.abs(mid[2].y - 30) < 1e-9);
  });

  it("uses the nearer key when vertex counts differ", () => {
    const quad = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    const keys = [
      { t: 0, points: tri },
      { t: 2, points: quad },
    ];
    assert.deepEqual(erasePolygonAt(keys, undefined, 0.4), tri);
    assert.deepEqual(erasePolygonAt(keys, undefined, 1.6), quad);
  });
});

describe("normalizeEraseKeys / hasErase / translatePoints", () => {
  it("sorts, clamps times into the segment and collapses near-duplicates", () => {
    const out = normalizeEraseKeys(
      [
        { t: 8, points: tri2 },
        { t: -1, points: tri },
        { t: 8.02, points: tri },
      ],
      5,
    );
    assert.equal(out.length, 2);
    assert.equal(out[0].t, 0);
    assert.equal(out[1].t, 5);
    assert.deepEqual(out[1].points, tri); // later duplicate wins
  });

  it("drops degenerate keys and clamps points", () => {
    const out = normalizeEraseKeys(
      [
        { t: 1, points: [{ x: 1, y: 1 }] },
        {
          t: 2,
          points: [
            { x: 120, y: -5 },
            { x: 10, y: 10 },
            { x: 20, y: 20 },
          ],
        },
      ],
      5,
    );
    assert.equal(out.length, 1);
    assert.deepEqual(out[0].points[0], { x: 100, y: 0 });
  });

  it("hasErase sees static and tracked regions", () => {
    assert.equal(hasErase(undefined), false);
    assert.equal(hasErase({}), false);
    assert.equal(hasErase({ erase: tri }), true);
    assert.equal(hasErase({ eraseKeys: [{ t: 0, points: tri }] }), true);
    assert.equal(hasErase({ eraseKeys: [{ t: 0, points: [{ x: 1, y: 1 }] }] }), false);
  });

  it("translatePoints shifts and clamps", () => {
    const out = translatePoints(tri, 95, -20);
    assert.deepEqual(out[0], { x: 100, y: 0 });
    assert.deepEqual(out[1], { x: 100, y: 0 });
    assert.deepEqual(out[2], { x: 100, y: 10 });
  });
});

describe("template matcher", () => {
  function frameWithPatch(cx: number, cy: number): GrayImage {
    const w = 96;
    const h = 64;
    const data = new Uint8Array(w * h).fill(120);
    // Distinctive 12x10 patch: gradient so position is unambiguous.
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 12; x++) {
        data[(cy - 5 + y) * w + (cx - 6 + x)] = 30 + x * 16 + (y % 3) * 7;
      }
    }
    return { data, w, h };
  }

  it("extracts a centred patch and refuses tiny/oversized ones", () => {
    const f = frameWithPatch(30, 30);
    const tpl = extractTemplate(f, 30, 30, 12, 10);
    assert.ok(tpl);
    assert.equal(tpl!.w, 12);
    assert.equal(extractTemplate(f, 30, 30, 2, 10), null);
    assert.equal(extractTemplate(f, 30, 30, 200, 10), null);
  });

  it("finds the moved patch near a predicted centre", () => {
    const a = frameWithPatch(30, 30);
    const tpl = extractTemplate(a, 30, 30, 12, 10)!;
    const b = frameWithPatch(52, 41);
    const m = matchTemplate(tpl, b, 33, 32, 30);
    assert.ok(m, "no match returned");
    assert.ok(Math.abs(m!.cx - 52) <= 1, `cx ${m!.cx}`);
    assert.ok(Math.abs(m!.cy - 41) <= 1, `cy ${m!.cy}`);
    assert.ok(m!.score < 5, `score ${m!.score}`);
  });

  it("scores a dissimilar region poorly (lost tracking)", () => {
    const a = frameWithPatch(30, 30);
    const tpl = extractTemplate(a, 30, 30, 12, 10)!;
    const blank: GrayImage = { data: new Uint8Array(96 * 64).fill(240), w: 96, h: 64 };
    const m = matchTemplate(tpl, blank, 30, 30, 6);
    assert.ok(m);
    assert.ok(m!.score > 46, `score ${m!.score} should look lost`);
  });
});

describe("store tracked-erase actions", () => {
  function seed() {
    useEditorStore.setState({
      timeline: [
        { id: "s1", clipId: "c1", start: 0, end: 10, volume: 1, erase: tri },
      ],
      past: [],
      future: [],
      eraseEditId: null,
    } as never);
    return useEditorStore.getState();
  }

  it("setEraseKeys stores normalized keys with one history step", () => {
    const st = seed();
    st.setEraseKeys("s1", [
      { t: 20, points: tri2 },
      { t: 1, points: tri },
      { t: 5, points: tri2 },
    ]);
    const seg = useEditorStore.getState().timeline[0];
    assert.equal(seg.eraseKeys?.length, 3);
    assert.equal(seg.eraseKeys?.[2].t, 10); // clamped to segment duration
    assert.deepEqual(seg.erase, tri); // static anchor kept
    assert.equal(useEditorStore.getState().past.length, 1);
  });

  it("clearEraseKeys removes tracking but keeps the static area", () => {
    const st = seed();
    st.setEraseKeys("s1", [{ t: 1, points: tri2 }]);
    st.clearEraseKeys("s1");
    const seg = useEditorStore.getState().timeline[0];
    assert.equal(seg.eraseKeys, undefined);
    assert.deepEqual(seg.erase, tri);
  });

  it("editing points or clearing drops stale keys", () => {
    const st = seed();
    st.setEraseKeys("s1", [{ t: 1, points: tri2 }]);
    st.addErasePoint("s1", { x: 5, y: 5 });
    let seg = useEditorStore.getState().timeline[0];
    assert.equal(seg.eraseKeys, undefined);
    assert.equal(seg.erase?.length, 4);
    st.setEraseKeys("s1", [{ t: 1, points: tri2 }]);
    st.clearErase("s1");
    seg = useEditorStore.getState().timeline[0];
    assert.equal(seg.erase, undefined);
    assert.equal(seg.eraseKeys, undefined);
  });
});
