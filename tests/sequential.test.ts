import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { WrappedCanvas } from "mediabunny";
import {
  SEQ_EPSILON,
  SequentialFrameSource,
  createSequentialDecoder,
  eligibleSequentialClipIds,
  seqSourceTime,
} from "../src/lib/sequential.ts";
import type { Segment } from "../src/store/editorStore";

function seg(clipId: string, overrides: Partial<Segment> = {}): Segment {
  return {
    id: `seg-${clipId}`,
    clipId,
    start: 0,
    end: 5,
    volume: 1,
    ...overrides,
  } as Segment;
}

function frame(timestamp: number): WrappedCanvas {
  return {
    timestamp,
    duration: 1 / 30,
    canvas: { width: 10, height: 10 } as unknown as HTMLCanvasElement,
  };
}

async function* makeIterator(
  frames: WrappedCanvas[],
  errorAt?: number
): AsyncGenerator<WrappedCanvas, void, unknown> {
  for (let i = 0; i < frames.length; i++) {
    if (errorAt === i) throw new Error("decode error");
    yield frames[i];
  }
}

async function sourceFrom(
  frames: WrappedCanvas[],
  errorAt?: number
): Promise<SequentialFrameSource> {
  const iter = makeIterator(frames, errorAt);
  return new SequentialFrameSource(
    { dispose: () => undefined },
    iter as AsyncGenerator<WrappedCanvas, void, unknown>
  );
}

describe("SEQ_EPSILON", () => {
  it("is a small positive epsilon", () => {
    assert.equal(SEQ_EPSILON, 1e-4);
    assert.ok(SEQ_EPSILON > 0);
  });
});

describe("eligibleSequentialClipIds", () => {
  it("returns empty for an empty timeline", () => {
    assert.deepEqual(eligibleSequentialClipIds([]), []);
  });

  it("marks a single forward segment eligible", () => {
    assert.deepEqual(eligibleSequentialClipIds([seg("a")]), ["a"]);
  });

  it("excludes reversed segments", () => {
    assert.deepEqual(
      eligibleSequentialClipIds([seg("a", { reverse: true })]),
      []
    );
  });

  it("excludes frozen (speed 0) segments", () => {
    assert.deepEqual(eligibleSequentialClipIds([seg("a", { speed: 0 })]), []);
  });

  it("excludes clips used by more than one segment (repeated clip)", () => {
    assert.deepEqual(eligibleSequentialClipIds([seg("a"), seg("a")]), []);
  });

  it("mixes eligible and ineligible clips", () => {
    const tl = [
      seg("a"), // eligible
      seg("b", { reverse: true }), // ineligible: reversed
      seg("c"), // eligible
      seg("c"), // ineligible: repeated
    ];
    assert.deepEqual(eligibleSequentialClipIds(tl).sort(), ["a"]);
  });
});

describe("seqSourceTime", () => {
  it("maps source time identically to seekSourceTime (reverse flips)", () => {
    const segRev = seg("a", { reverse: true, start: 2, end: 7 });
    assert.equal(seqSourceTime(segRev, 4), 7 - (4 - 2));
    const segFwd = seg("a", { start: 2, end: 7 });
    assert.equal(seqSourceTime(segFwd, 4), 4);
  });
});

describe("SequentialFrameSource", () => {
  it("returns frames at-or-before the requested time", async () => {
    const f0 = frame(0);
    const f33 = frame(0.033);
    const f66 = frame(0.066);
    const f100 = frame(0.1);
    const src = await sourceFrom([f0, f33, f66, f100]);
    assert.equal(await src.frameAtOrBefore(0), f0.canvas);
    assert.equal(await src.frameAtOrBefore(0.05), f33.canvas);
    assert.equal(await src.frameAtOrBefore(0.033), f33.canvas);
    assert.equal(await src.frameAtOrBefore(0.2), f100.canvas);
    src.dispose();
  });

  it("returns each frame's canvas exactly once in order", async () => {
    const frames = [frame(0), frame(0.033), frame(0.066)];
    const src = await sourceFrom(frames);
    for (const f of frames) {
      assert.equal(await src.frameAtOrBefore(f.timestamp), f.canvas);
    }
    src.dispose();
  });

  it("returns null when t is before the already-consumed frame (rewind)", async () => {
    const frames = [frame(0), frame(0.033), frame(0.066)];
    const src = await sourceFrom(frames);
    await src.frameAtOrBefore(0.066); // consume everything
    // Going backward must yield null (sequential stream cannot rewind).
    assert.equal(await src.frameAtOrBefore(0.033), null);
    assert.equal(await src.frameAtOrBefore(0), null);
    src.dispose();
  });

  it("returns null when t is before the first frame", async () => {
    const src = await sourceFrom([frame(0.1)]);
    // First query is t=0, before the first frame at 0.1.
    assert.equal(await src.frameAtOrBefore(0), null);
    src.dispose();
  });

  it("simulates 60fps frames queried at 30fps", async () => {
    // 60fps frames: 0, 0.0166, 0.033, 0.05, 0.066, ...
    const frames = [0, 0.0166, 0.033, 0.05, 0.066].map(frame);
    const src = await sourceFrom(frames);
    // Query at 30fps intervals.
    assert.equal(await src.frameAtOrBefore(0), frames[0].canvas);
    assert.equal(await src.frameAtOrBefore(0.033), frames[2].canvas);
    assert.equal(await src.frameAtOrBefore(0.066), frames[4].canvas);
    src.dispose();
  });

  it("propagates iterator errors so the caller can fall back", async () => {
    const frames = [frame(0), frame(0.033)];
    const src = await sourceFrom(frames, 1); // error on second frame
    await assert.rejects(src.frameAtOrBefore(0.05), /decode error/);
    // dispose must not throw after an error.
    assert.doesNotThrow(() => src.dispose());
  });

  it("dispose does not throw on a fresh or exhausted source", async () => {
    const src = await sourceFrom([frame(0)]);
    assert.doesNotThrow(() => src.dispose());
    const src2 = await sourceFrom([frame(0), frame(0.033)]);
    await src2.frameAtOrBefore(0.1);
    assert.doesNotThrow(() => src2.dispose());
  });
});

describe("createSequentialDecoder", () => {
  it("is an async function (returns a promise when invoked)", () => {
    assert.equal(typeof createSequentialDecoder, "function");
    assert.equal(createSequentialDecoder.constructor.name, "AsyncFunction");
  });
});
