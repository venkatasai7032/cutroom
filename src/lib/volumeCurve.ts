/**
 * Volume automation inside one clip: points on a line from 0 to 1 across the
 * clip's own length. Straight lines between points, flat before the first and
 * after the last, so a hand-drawn dip under a cough or a slow swell is just a
 * few points.
 */
export type VolumeKey = { u: number; gain: number };

export const MAX_VOLUME_KEYS = 32;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function normalizeVolumeKeys(value: unknown): VolumeKey[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: VolumeKey[] = [];
  for (const raw of value.slice(0, MAX_VOLUME_KEYS)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const u = typeof r.u === "number" && Number.isFinite(r.u) ? clamp01(r.u) : null;
    const gain = typeof r.gain === "number" && Number.isFinite(r.gain) ? clamp01(r.gain) : null;
    if (u === null || gain === null) continue;
    const entry = { u: Math.round(u * 1000) / 1000, gain: Math.round(gain * 1000) / 1000 };
    const same = out.findIndex((k) => Math.abs(k.u - entry.u) < 1e-6);
    if (same >= 0) out[same] = entry;
    else out.push(entry);
  }
  if (out.length === 0) return undefined;
  out.sort((a, b) => a.u - b.u);
  return out;
}

/** Gain at a position across the clip (0 - 1), `fallback` when unautomated. */
export function gainAt(
  keys: VolumeKey[] | undefined,
  u: number,
  fallback = 1
): number {
  if (!keys || keys.length === 0) return clamp01(fallback);
  const x = clamp01(u);
  if (x <= keys[0].u) return clamp01(keys[0].gain);
  const last = keys[keys.length - 1];
  if (x >= last.u) return clamp01(last.gain);
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (x <= b.u) {
      const span = b.u - a.u;
      if (span <= 1e-9) return clamp01(b.gain);
      const t = (x - a.u) / span;
      return clamp01(a.gain + (b.gain - a.gain) * t);
    }
  }
  return clamp01(last.gain);
}

export function addVolumeKey(
  keys: VolumeKey[] | undefined,
  u: number,
  gain: number
): VolumeKey[] {
  const next = normalizeVolumeKeys([...(keys ?? []), { u, gain }]) ?? [];
  return next.slice(0, MAX_VOLUME_KEYS);
}

export function removeVolumeKey(
  keys: VolumeKey[] | undefined,
  index: number
): VolumeKey[] | undefined {
  if (!keys) return undefined;
  return normalizeVolumeKeys(keys.filter((_, i) => i !== index));
}

export function moveVolumeKey(
  keys: VolumeKey[] | undefined,
  index: number,
  u: number,
  gain: number
): VolumeKey[] | undefined {
  if (!keys || !keys[index]) return keys;
  const copy = keys.slice();
  copy[index] = { u: clamp01(u), gain: clamp01(gain) };
  return normalizeVolumeKeys(copy);
}

/** Index of the key nearest to `u`, or -1. */
export function nearestKey(keys: VolumeKey[] | undefined, u: number): number {
  if (!keys || keys.length === 0) return -1;
  let best = 0;
  let bestD = Infinity;
  keys.forEach((k, i) => {
    const d = Math.abs(k.u - clamp01(u));
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** Evenly sampled curve, for Web Audio and the exporter. */
export function curveSamples(
  keys: VolumeKey[] | undefined,
  fallback: number,
  steps = 64
): Float32Array {
  const n = Math.max(2, Math.min(512, Math.round(steps)));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = gainAt(keys, i / (n - 1), fallback);
  }
  return out;
}

/** A short SVG path for the editor, in a 0-100 box (y flipped). */
export function curvePath(keys: VolumeKey[] | undefined, fallback = 1): string {
  if (!keys || keys.length === 0) {
    const y = (1 - clamp01(fallback)) * 100;
    return `M0 ${y.toFixed(1)} L100 ${y.toFixed(1)}`;
  }
  const pts: string[] = [];
  const firstY = (1 - keys[0].gain) * 100;
  pts.push(`M0 ${firstY.toFixed(1)}`);
  for (const k of keys) {
    pts.push(`L${(k.u * 100).toFixed(1)} ${((1 - k.gain) * 100).toFixed(1)}`);
  }
  const last = keys[keys.length - 1];
  pts.push(`L100 ${((1 - last.gain) * 100).toFixed(1)}`);
  return pts.join(" ");
}

/**
 * Splits an automation line at a cut so both halves keep the level that was
 * drawn: the curve is re-based to each clip and pinned at the cut point.
 */
export function splitVolumeKeys(
  keys: VolumeKey[] | undefined,
  ratio: number
): { left?: VolumeKey[]; right?: VolumeKey[] } {
  const clean = normalizeVolumeKeys(keys);
  if (!clean) return { left: undefined, right: undefined };
  const r = Math.max(0.001, Math.min(0.999, ratio));
  const at = gainAt(clean, r, 1);
  const left = clean
    .filter((k) => k.u < r)
    .map((k) => ({ u: k.u / r, gain: k.gain }));
  left.push({ u: 1, gain: at });
  const right = clean
    .filter((k) => k.u > r)
    .map((k) => ({ u: (k.u - r) / (1 - r), gain: k.gain }));
  right.unshift({ u: 0, gain: at });
  return {
    left: normalizeVolumeKeys(left) ?? [{ u: 0, gain: at }],
    right: normalizeVolumeKeys(right) ?? [{ u: 0, gain: at }],
  };
}

/**
 * Keeps a drawn line where it was drawn when a clip is trimmed: the points are
 * re-based onto the new length, boundary points are added at the new edges so
 * the shape does not jump, and points that were trimmed away are dropped.
 */
export function trimVolumeKeys(
  keys: VolumeKey[] | undefined,
  oldDur: number,
  trimStart: number,
  trimEnd: number
): VolumeKey[] | undefined {
  const clean = normalizeVolumeKeys(keys);
  if (!clean || oldDur <= 0.01) return clean;
  const newDur = oldDur - trimStart - trimEnd;
  if (newDur <= 0.02) return undefined;
  const at = (u: number) =>
    gainAt(clean, Math.max(0, Math.min(1, u)), clean[0]?.gain ?? 1);
  const kept: VolumeKey[] = [];
  for (const k of clean) {
    const absolute = k.u * oldDur;
    if (absolute < trimStart - 1e-6) continue;
    if (absolute > oldDur - trimEnd + 1e-6) continue;
    kept.push({
      u: Math.round(((absolute - trimStart) / newDur) * 1000) / 1000,
      gain: k.gain,
    });
  }
  kept.push({ u: 0, gain: at(trimStart / oldDur) });
  kept.push({ u: 1, gain: at((oldDur - trimEnd) / oldDur) });
  return normalizeVolumeKeys(kept);
}
