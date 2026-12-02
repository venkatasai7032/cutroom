/**
 * Auto B-roll: cover the quiet moments of a talking video with the editor's own
 * unused media, as full-frame cutaways on the overlay track. Nothing is cut and
 * the speaker's audio keeps playing — a silence is just the safest place to look
 * at something else for a moment.
 *
 * The placement maths is pure so it can be checked outside the browser.
 */
import type { OverlayItem } from "../store/editorStore";

export type BrollGap = { start: number; end: number };

export type BrollAsset = {
  id: string;
  kind: "video" | "image";
  /** Source length; 0 for stills. */
  duration: number;
};

export type BrollOptions = {
  /** Candidate moments, in timeline seconds. */
  gaps: BrollGap[];
  assets: BrollAsset[];
  /** Ranges an overlay already covers. */
  busy?: BrollGap[];
  /** Shortest gap worth covering. */
  minGap?: number;
  /** Longest a single cutaway may run. */
  maxLen?: number;
  /** Cap on cutaways placed in one go. */
  maxItems?: number;
  row?: number;
  makeId: () => string;
};

export type BrollPlan = {
  items: OverlayItem[];
  /** Gaps that were too short, already covered, or ran out of media. */
  skipped: number;
  /** Gaps looked at. */
  considered: number;
  /** Asset ids that were used, in order. */
  usedAssets: string[];
};

const EPS = 0.02;
/** A cutaway shorter than this is a flash, not a shot. */
const MIN_SHOT = 0.5;

/** Sorted, non-overlapping gaps — two detectors can report the same silence. */
export function mergeGaps(gaps: BrollGap[]): BrollGap[] {
  const sorted = gaps
    .filter((g) => g.end - g.start > EPS)
    .map((g) => ({ start: Math.max(0, g.start), end: Math.max(0, g.end) }))
    .sort((a, b) => a.start - b.start);
  const out: BrollGap[] = [];
  for (const g of sorted) {
    const last = out[out.length - 1];
    if (last && g.start <= last.end + EPS) {
      last.end = Math.max(last.end, g.end);
    } else {
      out.push({ ...g });
    }
  }
  return out;
}

const overlaps = (a: BrollGap, b: BrollGap) =>
  a.start < b.end - EPS && b.start < a.end - EPS;

/** Gaps that no existing overlay sits on. */
export function uncovered(gaps: BrollGap[], busy: BrollGap[]): BrollGap[] {
  if (busy.length === 0) return gaps;
  return gaps.filter((g) => !busy.some((b) => overlaps(g, b)));
}

export function planBroll(opts: BrollOptions): BrollPlan {
  const minGap = Math.max(0.2, opts.minGap ?? 1);
  const maxLen = Math.max(0.6, opts.maxLen ?? 3);
  const maxItems = Math.max(1, opts.maxItems ?? 24);
  const row = Math.max(0, Math.min(7, opts.row ?? 0));
  const assets = opts.assets.filter((a) => a.kind === "image" || a.duration > 0.1);
  const gaps = uncovered(mergeGaps(opts.gaps), mergeGaps(opts.busy ?? []));

  const items: OverlayItem[] = [];
  const usedAssets: string[] = [];
  let skipped = 0;
  let turn = 0;

  for (const gap of gaps) {
    if (items.length >= maxItems) {
      skipped++;
      continue;
    }
    const room = gap.end - gap.start;
    if (room < minGap) {
      skipped++;
      continue;
    }
    // Pick the next asset that can actually fill a shot.
    let picked: BrollAsset | null = null;
    for (let n = 0; n < assets.length; n++) {
      const asset = assets[(turn + n) % assets.length];
      const can = asset.kind === "image" ? true : asset.duration >= MIN_SHOT;
      if (can) {
        picked = asset;
        turn = (turn + n + 1) % assets.length;
        break;
      }
    }
    if (!picked) {
      skipped++;
      continue;
    }

    let duration = Math.min(room, maxLen);
    if (picked.kind === "video") duration = Math.min(duration, picked.duration);
    if (duration < Math.min(MIN_SHOT, room)) {
      skipped++;
      continue;
    }

    items.push({
      id: opts.makeId(),
      assetId: picked.id,
      start: Math.round(gap.start * 1000) / 1000,
      offset: 0,
      duration: Math.round(duration * 1000) / 1000,
      x: 50,
      y: 50,
      scale: 1,
      rotation: 0,
      opacity: 1,
      row,
      fit: "cover",
      // The cutaway is silent: the speaker (or the music) keeps the sound.
      volume: 0,
    });
    if (!usedAssets.includes(picked.id)) usedAssets.push(picked.id);
  }

  return { items, skipped, considered: gaps.length, usedAssets };
}
