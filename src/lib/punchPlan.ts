/**
 * Punch every cut: a short zoom on each new shot is the cheapest way to make a
 * reel feel edited. The plan alternates the shot size (normal → tighter →
 * normal) and settles into each size quickly, so the eye reads a cut rather
 * than a slow zoom. Camera moves the user already made are never touched.
 */
import type { Easing, SegXf, SpeedKey, XfKey } from "../store/editorStore";
import { durationOf, normalizeKeys } from "./speed";

export type PunchStyle = "alternate" | "in";

export type PunchOptions = {
  /** Extra size of the tight shot, as a fraction (0.1 = 10%). */
  amount?: number;
  /** Seconds the new size takes to settle. */
  settle?: number;
  /** `alternate` = normal / tight / normal; `in` = every shot tightens. */
  style?: PunchStyle;
};

export type PunchSegment = {
  id: string;
  start: number;
  end: number;
  speed?: number;
  speedKeys?: SpeedKey[];
  xf?: SegXf;
};

export type PunchPiece = { id: string; keys: XfKey[] };
export type PunchPlan = { pieces: PunchPiece[]; skipped: number };

export const MIN_PUNCH = 0.02;
export const MAX_PUNCH = 0.4;
const MIN_SEGMENT = 0.08;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function punchPlan(
  timeline: PunchSegment[],
  opts: PunchOptions = {}
): PunchPlan {
  const amount = clamp(opts.amount ?? 0.1, MIN_PUNCH, MAX_PUNCH);
  const style: PunchStyle = opts.style ?? "alternate";
  const pieces: PunchPiece[] = [];
  let skipped = 0;
  let prev = 1;

  timeline.forEach((seg, i) => {
    // A shot that already has a camera move keeps it.
    if (seg.xf?.keys?.length) {
      skipped++;
      return;
    }
    const dur = durationOf(
      Math.max(0, seg.end - seg.start),
      normalizeKeys(seg.speedKeys),
      seg.speed ?? 1
    );
    if (!(dur > MIN_SEGMENT)) {
      skipped++;
      return;
    }
    const base = {
      scale: seg.xf?.scale ?? 1,
      x: seg.xf?.x ?? 0,
      y: seg.xf?.y ?? 0,
      rotation: seg.xf?.rotation ?? 0,
    };
    const settle = Math.min(opts.settle ?? 0.18, dur * 0.6);
    const level = style === "in" ? 1 + amount : i % 2 === 0 ? 1 : 1 + amount;
    const to = base.scale * level;

    if (style === "in") {
      pieces.push({
        id: seg.id,
        keys: [
          { t: 0, ...base },
          { t: settle, scale: to, x: base.x, y: base.y, rotation: base.rotation, ease: "ease-out" },
        ],
      });
      prev = level;
      return;
    }

    const from = base.scale * (i === 0 ? level : prev);
    prev = level;
    if (Math.abs(from - to) < 1e-4) return; // both shots the same size
    const ease: Easing = "ease-out";
    pieces.push({
      id: seg.id,
      keys: [
        { t: 0, scale: from, x: base.x, y: base.y, rotation: base.rotation },
        { t: settle, scale: to, x: base.x, y: base.y, rotation: base.rotation, ease },
      ],
    });
  });

  return { pieces, skipped };
}
