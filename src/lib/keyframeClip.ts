/** Keyframe clipboard maths: copy an animation and fit it to another clip. */

export type TrackedKey = { t: number; ease?: string } & Record<string, unknown>;

/**
 * Rescales keyframe times from a source duration to a target duration so a
 * copied animation still runs edge to edge on a shorter or longer clip.
 */
export function rescaleKeys<T extends { t: number }>(
  keys: T[],
  fromDur: number,
  toDur: number
): T[] {
  if (keys.length === 0) return [];
  const from = Math.max(0.0001, fromDur);
  const to = Math.max(0.0001, toDur);
  const k = to / from;
  return keys
    .map((key) => ({ ...key, t: Math.max(0, Math.min(to, key.t * k)) }))
    .sort((a, b) => a.t - b.t);
}

/** True when two keyframe lists would animate the player identically. */
export function sameKeys(a: { t: number }[], b: { t: number }[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((k, i) => Math.abs(k.t - b[i].t) < 1e-6 && shallow(k, b[i]));
}

function shallow(a: object, b: object): boolean {
  const ka = Object.keys(a).filter((k) => k !== "t");
  const kb = Object.keys(b).filter((k) => k !== "t");
  if (ka.length !== kb.length) return false;
  return ka.every(
    (k) =>
      JSON.stringify((a as Record<string, unknown>)[k]) ===
      JSON.stringify((b as Record<string, unknown>)[k])
  );
}
