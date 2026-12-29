import type { XfKey } from "../store/editorStore";

export type SubjectSample = {
  /** Source time of the sample, in seconds. */
  t: number;
  /** Subject centre inside the clip frame, 0 – 1. */
  cx: number;
  cy: number;
  /** Fraction of the frame covered by the subject, 0 – 1. */
  coverage: number;
};

export type ReframeResult = {
  scale: number;
  x: number;
  y: number;
  keys?: XfKey[];
  /** Samples where the subject was actually found. */
  used: number;
  total: number;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Scale needed to make a clip of `clipAR` fill a stage of `stageAR`. */
export function coverScale(clipAR: number, stageAR: number): number {
  if (!(clipAR > 0) || !(stageAR > 0)) return 1;
  return Math.max(1, clipAR / stageAR, stageAR / clipAR);
}

function smoothSeries(values: number[], radius = 2): number[] {
  const out = new Array(values.length).fill(0.5);
  for (let i = 0; i < values.length; i++) {
    let sum = 0;
    let n = 0;
    for (let j = i - radius; j <= i + radius; j++) {
      if (j < 0 || j >= values.length) continue;
      sum += values[j];
      n++;
    }
    out[i] = n ? sum / n : 0.5;
  }
  return out;
}

/**
 * Turns subject samples into pan keyframes that keep the subject centred when
 * a wide clip is shown in a tall frame (or the other way round).
 */
export function reframeFromSamples(
  samples: SubjectSample[],
  opts: {
    clipAR: number;
    stageAR: number;
    duration: number;
    /** Map a source time to the clip's local output time. */
    localOf?: (srcTime: number) => number;
  }
): ReframeResult {
  const { clipAR, stageAR, duration } = opts;
  const localOf = opts.localOf ?? ((t: number) => t);
  const scale = coverScale(clipAR, stageAR);
  const wide = clipAR > stageAR;
  const total = samples.length;

  if (scale <= 1.001 || total === 0) {
    return { scale: 1, x: 0, y: 0, keys: undefined, used: 0, total };
  }

  const valid = samples.map((s) => s.coverage > 0.004 && s.coverage < 0.98);
  const used = valid.filter(Boolean).length;
  if (used < Math.max(2, total * 0.2)) {
    return { scale, x: 0, y: 0, keys: undefined, used, total };
  }

  // Hold the last reliable position through samples where the mask failed.
  const filledX: number[] = [];
  const filledY: number[] = [];
  let lastX = 0.5;
  let lastY = 0.5;
  for (let i = 0; i < total; i++) {
    if (valid[i]) {
      lastX = clamp(samples[i].cx, 0, 1);
      lastY = clamp(samples[i].cy, 0, 1);
    }
    filledX.push(lastX);
    filledY.push(lastY);
  }

  const xs = smoothSeries(filledX);
  const ys = smoothSeries(filledY);
  const lim = (scale - 1) * 50;

  const xAt = (i: number) => (wide ? clamp((0.5 - xs[i]) * scale * 100, -lim, lim) : 0);
  const yAt = (i: number) => (wide ? 0 : clamp((0.5 - ys[i]) * scale * 100, -lim, lim));

  const keys: XfKey[] = [];
  const push = (t: number, i: number) => {
    const a = xAt(i);
    const b = yAt(i);
    const prev = keys[keys.length - 1];
    if (prev && Math.abs(prev.t - t) < 0.02) {
      prev.x = a;
      prev.y = b;
      return;
    }
    keys.push({ t, scale, x: a, y: b, rotation: 0, ease: "linear" });
  };

  // Keep at most ~3 keys per second, plus the exact start and end.
  for (let i = 0; i < total; i++) {
    const t = clamp(localOf(samples[i].t), 0, duration);
    const prev = keys[keys.length - 1];
    const last = i === total - 1;
    if (!prev || t - prev.t >= 0.33 || last) push(t, i);
  }
  if (keys.length > 0) {
    keys[0].t = 0;
    const last = keys[keys.length - 1];
    if (Math.abs(last.t - duration) > 0.01) {
      keys.push({
        t: duration,
        scale,
        x: last.x,
        y: last.y,
        rotation: 0,
        ease: "linear",
      });
    }
  }

  return {
    scale,
    x: keys[0]?.x ?? 0,
    y: keys[0]?.y ?? 0,
    keys: keys.length >= 2 ? keys : undefined,
    used,
    total,
  };
}

/**
 * One face-tracking sample for {@link reframeFromSamples}: centre of the
 * landmark bounding box plus its frame coverage. A detected face always
 * counts as a valid sample, even a distant one whose true box area is
 * under the subject-mode validity threshold — coverage is floored at
 * 0.01 (the reframe maths only uses it as a found/not-found gate).
 * Empty landmarks mean "no face in this frame" (coverage 0).
 */
export function faceCentreSample(
  t: number,
  landmarks: readonly { x: number; y: number }[],
): SubjectSample {
  if (!landmarks.length) return { t, cx: 0.5, cy: 0.5, coverage: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of landmarks) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) return { t, cx: 0.5, cy: 0.5, coverage: 0 };
  const w = Math.max(0, Math.min(1, maxX) - Math.max(0, minX));
  const h = Math.max(0, Math.min(1, maxY) - Math.max(0, minY));
  return {
    t,
    cx: clamp((Math.max(0, minX) + Math.min(1, maxX)) / 2, 0, 1),
    cy: clamp((Math.max(0, minY) + Math.min(1, maxY)) / 2, 0, 1),
    coverage: Math.max(0.01, Math.min(1, w * h)),
  };
}
