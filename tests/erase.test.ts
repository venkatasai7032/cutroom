import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  dilateMask,
  eraseBounds,
  inpaint,
  percentPolygon,
  polygonMask,
} from "../src/lib/erase";
import { useEditorStore } from "../src/store/editorStore";

describe("polygonMask", () => {
  it("marks the inside of a square and leaves corners free", () => {
    const poly = [
      { x: 4, y: 4 },
      { x: 16, y: 4 },
      { x: 16, y: 16 },
      { x: 4, y: 16 },
    ];
    const m = polygonMask(20, 20, poly);
    assert.equal(m[10 * 20 + 10], 1);
    assert.equal(m[0], 0);
    assert.equal(m[19 * 20 + 19], 0);
    const count = m.reduce((a, b) => a + b, 0);
    assert.ok(count > 100 && count < 170, `mask pixels ${count}`);
  });

  it("empty/tiny polygons produce an empty mask", () => {
    assert.equal(polygonMask(10, 10, []).reduce((a, b) => a + b, 0), 0);
    assert.equal(
      polygonMask(10, 10, [{ x: 1, y: 1 }, { x: 2, y: 2 }]).reduce((a, b) => a + b, 0),
      0,
    );
  });

  it("dilate grows the mask by one pixel ring", () => {
    const poly = percentPolygon(
      [
        { x: 40, y: 40 },
        { x: 60, y: 40 },
        { x: 60, y: 60 },
        { x: 40, y: 60 },
      ],
      100,
      100,
    );
    const m = polygonMask(100, 100, poly);
    const d = dilateMask(m, 100, 100, 1);
    const before = m.reduce((a, b) => a + b, 0);
    const after = d.reduce((a, b) => a + b, 0);
    assert.ok(after > before);
    // A pixel just outside the square is only covered after dilation.
    assert.equal(m[50 * 100 + 39], 0);
    assert.equal(d[50 * 100 + 39], 1);
  });
});

describe("inpaint", () => {
  function frame(w: number, h: number, fill: (x: number, y: number) => number) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const v = fill(x, y);
        data[o] = v;
        data[o + 1] = v;
        data[o + 2] = v;
        data[o + 3] = 255;
      }
    }
    return data;
  }

  it("fills a black square on white with white", () => {
    const w = 20;
    const h = 20;
    const data = frame(w, h, (x, y) =>
      x >= 7 && x <= 12 && y >= 7 && y <= 12 ? 0 : 255,
    );
    const mask = polygonMask(w, h, [
      { x: 7, y: 7 },
      { x: 13, y: 7 },
      { x: 13, y: 13 },
      { x: 7, y: 13 },
    ]);
    inpaint(data, w, h, mask);
    const center = data[(10 * w + 10) * 4];
    assert.ok(center > 250, `center filled to ${center}, expected ~255`);
  });

  it("diffuses a gradient smoothly across the hole", () => {
    const w = 30;
    const h = 10;
    const data = frame(w, h, (x) => x * 8);
    const mask = polygonMask(w, h, [
      { x: 10, y: 2 },
      { x: 20, y: 2 },
      { x: 20, y: 8 },
      { x: 10, y: 8 },
    ]);
    // Corrupt the hole so only inpainting can fix it.
    for (let y = 2; y < 8; y++) {
      for (let x = 10; x < 20; x++) data[(y * w + x) * 4] = 255;
    }
    inpaint(data, w, h, mask);
    const mid = data[(5 * w + 15) * 4];
    // Gradient at x=15 is 120; the fill must land near it, not at 255.
    assert.ok(mid > 90 && mid < 150, `mid=${mid}`);
    const left = data[(5 * w + 11) * 4];
    const right = data[(5 * w + 19) * 4];
    assert.ok(left < right, "fill keeps the gradient direction");
  });

  it("leaves the frame untouched when everything is masked", () => {
    const w = 4;
    const h = 4;
    const data = frame(w, h, () => 77);
    const mask = new Uint8Array(w * h).fill(1);
    inpaint(data, w, h, mask);
    assert.equal(data[0], 77);
  });
});

describe("eraseBounds", () => {
  it("pads and clamps to the frame", () => {
    const b = eraseBounds(
      [
        { x: 10, y: 10 },
        { x: 20, y: 10 },
        { x: 20, y: 20 },
      ],
      200,
      100,
      4,
    );
    assert.ok(b);
    assert.equal(b.x, 16);
    assert.equal(b.y, 6);
    assert.equal(b.w, 28);
    assert.equal(b.h, 18);
  });

  it("returns null for unclosed regions", () => {
    assert.equal(eraseBounds([{ x: 1, y: 1 }], 100, 100), null);
  });
});

describe("store erase actions", () => {
  it("adds points, then clears with one undo step", () => {
    useEditorStore.setState({
      timeline: [
        {
          id: "s1",
          clipId: "c1",
          start: 0,
          end: 5,
          volume: 1,
        },
      ],
      past: [],
      future: [],
      eraseEditId: null,
    } as never);
    const st = useEditorStore.getState();
    st.setEraseEdit("s1");
    st.addErasePoint("s1", { x: 10, y: 10 });
    st.addErasePoint("s1", { x: 120, y: -5 }); // clamped by normalizePoint
    st.addErasePoint("s1", { x: 20, y: 30 });
    let seg = useEditorStore.getState().timeline[0];
    assert.equal(seg.erase?.length, 3);
    assert.equal(seg.erase?.[1].x, 100);
    assert.equal(seg.erase?.[1].y, 0);
    st.undoErasePoint("s1");
    seg = useEditorStore.getState().timeline[0];
    assert.equal(seg.erase?.length, 2);
    st.clearErase("s1");
    seg = useEditorStore.getState().timeline[0];
    assert.equal(seg.erase, undefined);
    assert.equal(useEditorStore.getState().eraseEditId, null);
    assert.equal(useEditorStore.getState().past.length, 1);
  });
});
