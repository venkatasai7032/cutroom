/**
 * Timeline trim maths.
 *
 * The timeline is a sequence: clip positions are implied by the durations
 * before them, so trimming one clip already ripples everything after it. A roll
 * edit is the other half — it moves the shared edge between two clips without
 * changing the length of the sequence.
 */
export type RollSegment = {
  id: string;
  start: number;
  end: number;
  speed?: number;
};

const outDur = (s: RollSegment) =>
  (s.end - s.start) / Math.max(0.0625, s.speed ?? 1);

/** Output length of the whole sequence. */
export function sequenceDuration<T extends RollSegment>(timeline: T[]): number {
  return timeline.reduce((sum, s) => sum + outDur(s), 0);
}

/**
 * Moves the edit point between `id` and its neighbour.
 *
 * `edge: "end"` rolls this clip's out point with the next clip's in point;
 * `edge: "start"` rolls with the previous clip. `value` is the new source time
 * for the edge being dragged. Returns a new array; unchanged when there is no
 * neighbour or the roll would break the minimum duration.
 */
export function rollEdit<T extends RollSegment>(
  timeline: T[],
  id: string,
  edge: "start" | "end",
  value: number,
  minDur = 0.2
): T[] {
  const i = timeline.findIndex((s) => s.id === id);
  if (i < 0) return timeline;
  const seg = timeline[i]!;
  const next = timeline[i + 1];
  const prev = timeline[i - 1];
  const speed = Math.max(0.0625, seg.speed ?? 1);
  const minSource = minDur * speed;

  if (edge === "end") {
    if (!next) return timeline;
    const nextSpeed = Math.max(0.0625, next.speed ?? 1);
    const delta = value - seg.end;
    if (Math.abs(delta) < 1e-4) return timeline;
    const newEnd = seg.end + delta;
    const newNextStart = next.start + delta;
    const nextDurAfter = (next.end - newNextStart) / nextSpeed;
    if (newEnd - seg.start < minSource) return timeline;
    if (nextDurAfter < minDur) return timeline;
    if (newNextStart < 0) return timeline;
    return timeline.map((s, k) =>
      k === i
        ? { ...s, end: newEnd }
        : k === i + 1
          ? { ...s, start: newNextStart }
          : s
    );
  }

  if (!prev) return timeline;
  const prevSpeed = Math.max(0.0625, prev.speed ?? 1);
  const delta = value - seg.start;
  if (Math.abs(delta) < 1e-4) return timeline;
  const newStart = seg.start + delta;
  const newPrevEnd = prev.end + delta;
  if (seg.end - newStart < minSource) return timeline;
  if ((newPrevEnd - prev.start) / prevSpeed < minDur) return timeline;
  if (newStart < 0) return timeline;
  return timeline.map((s, k) =>
    k === i
      ? { ...s, start: newStart }
      : k === i - 1
        ? { ...s, end: newPrevEnd }
        : s
  );
}

/**
 * Ripple delete: removes a range of output time and keeps the rest glued
 * together. Returns the ids that were fully swallowed and the surviving list
 * with its source in/out points adjusted.
 */
export function rippleGap<T extends RollSegment & { id: string }>(
  timeline: T[],
  from: number,
  to: number,
  minDur = 0.2
): T[] {
  const a = Math.max(0, Math.min(from, to));
  const b = Math.max(from, to);
  if (b - a < 1e-4) return timeline;
  const out: T[] = [];
  let at = 0;
  for (const seg of timeline) {
    const dur = outDur(seg);
    const segStart = at;
    const segEnd = at + dur;
    at = segEnd;
    if (segEnd <= a || segStart >= b) {
      out.push(seg);
      continue;
    }
    const speed = Math.max(0.0625, seg.speed ?? 1);
    // Trim the head that falls inside the gap.
    if (segStart < a) {
      const keep = (a - segStart) * speed;
      const head = { ...seg, end: seg.start + keep };
      if (outDur(head) >= minDur) out.push(head);
    } else {
      const head = { ...seg, end: seg.start + (a - segStart) * speed };
      if (outDur(head) >= minDur) out.push(head);
    }
    // Trim the tail that falls inside the gap.
    const tailStart = b;
    if (tailStart < segEnd) {
      const cut = (tailStart - segStart) * speed;
      const tail = { ...seg, start: seg.start + cut };
      if (outDur(tail) >= minDur) out.push(tail);
    }
  }
  return out;
}
