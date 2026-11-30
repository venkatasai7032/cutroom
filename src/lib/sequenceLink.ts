/**
 * Sequences that stay linked. A run inserted from another project remembers
 * where it came from (`seqFrom`), so the run can be re-read later — in place,
 * as one undoable step — when the source project has moved on.
 *
 * Pure helpers only, so the placement maths can be checked outside the browser.
 */
type Seg = {
  id: string;
  clipId: string;
  groupId?: string;
  groupName?: string;
  /** Project this run was inserted from, when the run is linked. */
  seqFrom?: string;
  start: number;
  end: number;
  speed?: number;
};

export type SeqGroup = {
  id: string;
  name: string;
  /** Project the run came from (undefined when the run is a plain group). */
  seqFrom?: string;
  /** Index of the first segment of the run. */
  index: number;
  segmentIds: string[];
  clipIds: string[];
  /** Output seconds the run covers. */
  duration: number;
};

const outDur = (seg: Seg) =>
  Math.max(0, (seg.end - seg.start) / (seg.speed ?? 1));

/** Every named group on the timeline, in the order they first appear. */
export function seqGroups<T extends Seg>(timeline: T[]): SeqGroup[] {
  const order: string[] = [];
  const byId = new Map<string, SeqGroup>();
  timeline.forEach((seg, i) => {
    if (!seg.groupId) return;
    let g = byId.get(seg.groupId);
    if (!g) {
      g = {
        id: seg.groupId,
        name: seg.groupName?.trim() || "Sequence",
        seqFrom: seg.seqFrom,
        index: i,
        segmentIds: [],
        clipIds: [],
        duration: 0,
      };
      byId.set(seg.groupId, g);
      order.push(seg.groupId);
    }
    g.segmentIds.push(seg.id);
    if (!g.clipIds.includes(seg.clipId)) g.clipIds.push(seg.clipId);
    g.duration += outDur(seg);
    if (seg.groupName?.trim()) g.name = seg.groupName.trim();
    if (seg.seqFrom) g.seqFrom = seg.seqFrom;
  });
  return order.map((id) => byId.get(id)!);
}

/**
 * Puts a new run exactly where the old one was. An empty run simply removes
 * the group; the rest of the edit keeps its order.
 */
export function replaceRun<T extends Seg>(
  timeline: T[],
  groupId: string,
  run: T[]
): { timeline: T[]; removed: string[]; index: number } {
  const index = timeline.findIndex((s) => s.groupId === groupId);
  const removed = timeline.filter((s) => s.groupId === groupId).map((s) => s.id);
  const kept = timeline.filter((s) => s.groupId !== groupId);
  // No member can sit before the first one, so the original index still holds.
  const at = index < 0 ? kept.length : index;
  return {
    timeline: [...kept.slice(0, at), ...run, ...kept.slice(at)],
    removed,
    index: at,
  };
}

/**
 * Drops clips that only existed for the replaced run and that nothing on the
 * new timeline points at any more (`candidates` = the old run's clip ids).
 */
export function pruneClips<T extends { id: string }>(
  clips: T[],
  timeline: { clipId: string }[],
  candidates: Iterable<string>
): { clips: T[]; removed: string[] } {
  const spare = new Set(candidates);
  if (spare.size === 0) return { clips, removed: [] };
  const used = new Set(timeline.map((s) => s.clipId));
  const removed: string[] = [];
  const kept = clips.filter((c) => {
    if (!spare.has(c.id) || used.has(c.id)) return true;
    removed.push(c.id);
    return false;
  });
  return { clips: kept, removed };
}

/** True when this run can be refreshed from its source project. */
export function canRefresh(group: SeqGroup | undefined): boolean {
  return !!group?.seqFrom;
}
