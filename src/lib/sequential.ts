"use client";

import type { Segment } from "../store/editorStore";
import type { WrappedCanvas } from "mediabunny";
import { normalizeKeys } from "./speed.ts";
import { seekSourceTime } from "./timeline.ts";

/** Epsilon (seconds) for frame-timestamp comparisons. */
export const SEQ_EPSILON = 1e-4;

/** Time mapping for sequential decode: identical to the seek fallback. */
export function seqSourceTime(seg: Segment, sourceTime: number): number {
  return seekSourceTime(seg, sourceTime);
}

/** Clip ids eligible for sequential decoding: each used by exactly one
 *  forward-playing, non-reversed, non-frozen segment with a monotonic
 *  source-time mapping. Clips used by multiple segments or by reversed /
 *  frozen / non-monotonic segments are excluded. */
export function eligibleSequentialClipIds(timeline: Segment[]): string[] {
  const counts = new Map<string, number>();
  for (const seg of timeline) {
    counts.set(seg.clipId, (counts.get(seg.clipId) ?? 0) + 1);
  }
  const eligible = new Set<string>();
  for (const seg of timeline) {
    if (counts.get(seg.clipId) !== 1) continue; // not a single segment for this clip
    if (seg.reverse) continue; // reversed: plays backwards, cannot decode forward
    if (seg.speed !== undefined && seg.speed <= 0) continue; // frozen / still
    const keys = normalizeKeys(seg.speedKeys);
    if (keys && keys.some((k) => k.v <= 0)) continue; // non-monotonic speed ramp
    eligible.add(seg.clipId);
  }
  return [...eligible];
}

/** Decodes one clip's video sequentially via mediabunny `Input` +
 *  `CanvasSink`, yielding the latest frame at-or-before a requested source
 *  time. Frames are decoded once in presentation order and cached; the
 *  stream can only move forward, so going backward yields null.
 *
 *  `UrlSource` is used for the input. `blob:` URLs are fetchable through the
 *  Fetch API, so `UrlSource` handles them just like `http(s)` URLs — no
 *  `BlobSource` round-trip is needed. */
export class SequentialFrameSource {
  private iter: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  private readonly input: { dispose(): void };
  private cached: WrappedCanvas | null = null; // last frame returned
  private peek: WrappedCanvas | null = null; // next frame not yet returned
  private exhausted = false;

  constructor(
    input: { dispose(): void },
    iter: AsyncGenerator<WrappedCanvas, void, unknown>
  ) {
    this.input = input;
    this.iter = iter;
  }

  /** Pull frames from the iterator until we have covered `t`. */
  private async ensureCovered(t: number): Promise<void> {
    let iter = this.iter;
    if (!this.peek && !this.exhausted && iter) {
      const r = await iter.next();
      if (r.done) {
        this.exhausted = true;
        iter.return?.();
        this.iter = null;
        iter = null;
        return;
      }
      this.peek = r.value;
    }
    let peek = this.peek;
    while (peek && peek.timestamp <= t + SEQ_EPSILON && iter && !this.exhausted) {
      this.cached = peek;
      const r = await iter.next();
      if (r.done) {
        this.exhausted = true;
        iter.return?.();
        this.iter = null;
        this.peek = null;
        iter = null;
        peek = null;
        break;
      }
      peek = r.value;
    }
    this.iter = iter;
    this.peek = peek;
  }

  /** Latest decoded frame at-or-before `t`, or `null` when the stream is
   *  truly exhausted or `t` is before the already-consumed frame (rewind). */
  async frameAtOrBefore(
    t: number
  ): Promise<HTMLCanvasElement | OffscreenCanvas | null> {
    await this.ensureCovered(t);
    const cached = this.cached;
    if (cached && cached.timestamp <= t + SEQ_EPSILON) {
      return cached.canvas;
    }
    return null;
  }

  dispose() {
    if (this.iter) {
      this.iter.return?.();
      this.iter = null;
    }
    this.peek = null;
    this.cached = null;
    this.exhausted = true;
    try {
      this.input.dispose();
    } catch {}
  }
}

/** Create a sequential decoder for a clip URL. Returns null when the input
 *  has no video track or cannot be opened. */
export async function createSequentialDecoder(
  url: string
): Promise<SequentialFrameSource | null> {
  // `mediabunny` is imported lazily so the module loads in environments that
  // do not bundle it at module-init time.
  const mb = await import("mediabunny");
  let input: InstanceType<typeof mb.Input> | undefined = undefined;
  try {
    // blob: URLs are fetchable via the Fetch API, so UrlSource handles them
    // just like http(s) URLs; no BlobSource round-trip is needed.
    input = new mb.Input({
      formats: mb.ALL_FORMATS,
      source: new mb.UrlSource(url),
    });
    const track = await input.getPrimaryVideoTrack();
    if (!track) {
      input.dispose();
      return null;
    }
    const sink = new mb.CanvasSink(track);
    const iter = sink.canvases(0);
    return new SequentialFrameSource(input, iter);
  } catch {
    try {
      input?.dispose();
    } catch {}
    return null;
  }
}
