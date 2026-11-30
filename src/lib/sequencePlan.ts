/**
 * Inserting one project inside another: every clip of the source project is
 * copied under a fresh id (so the same project can be dropped in twice), the
 * segments are repointed at the copies and the whole run is marked as one
 * named group — a reusable sequence on the timeline.
 */
import type { Clip, Segment } from "../store/editorStore";

export type SequencePlan = {
  /** Old clip id → freshly made id, in the order the clips are used. */
  clipMap: { from: string; to: string }[];
  segments: Segment[];
  groupId: string;
  duration: number;
};

export function planSequence(opts: {
  timeline: Segment[];
  clips: Pick<Clip, "id" | "duration">[];
  takenClipIds: string[];
  makeId: () => string;
  name: string;
  groupId?: string;
}): SequencePlan | null {
  const { timeline, clips } = opts;
  const used = new Set(timeline.map((s) => s.clipId));
  const known = new Map(clips.map((c) => [c.id, c]));
  if (timeline.length === 0) return null;
  // The source lost a clip file: a partial sequence would silently change time.
  const missing = [...used].filter((id) => !known.has(id));
  if (missing.length > 0) return null;

  const taken = new Set(opts.takenClipIds);
  const fresh = () => {
    for (let i = 0; i < 50; i++) {
      const id = opts.makeId();
      if (!taken.has(id)) {
        taken.add(id);
        return id;
      }
    }
    return `${opts.makeId()}-${taken.size}`;
  };

  const clipMap: { from: string; to: string }[] = [];
  const byOld = new Map<string, string>();
  const seenSegIds = new Set<string>();
  for (const seg of timeline) {
    let to = byOld.get(seg.clipId);
    if (!to) {
      to = fresh();
      byOld.set(seg.clipId, to);
      clipMap.push({ from: seg.clipId, to });
    }
    seenSegIds.add(seg.id);
  }

  const groupId = opts.groupId ?? `seq-${fresh()}`;
  const groupName = (opts.name.trim() || "Sequence").slice(0, 40);
  const segments = timeline.map((seg) => ({
    ...seg,
    id: fresh(),
    clipId: byOld.get(seg.clipId) ?? seg.clipId,
    groupId,
    groupName,
  }));
  const duration = timeline.reduce(
    (a, seg) => a + Math.max(0, (seg.end - seg.start) / (seg.speed ?? 1)),
    0
  );
  return { clipMap, segments, groupId, duration };
}

export type Extraction = {
  segments: Segment[];
  clipIds: string[];
  duration: number;
};

/**
 * Pulls a run of clips out of the timeline as a project of its own: the group
 * markings are dropped (there is nothing to group inside a fresh project) and
 * the clips are listed once, in the order they are used.
 */
export function extractSequence(
  timeline: Segment[],
  ids: string[]
): Extraction | null {
  const want = new Set(ids);
  const segments = timeline
    .filter((seg) => want.has(seg.id))
    .map((seg) => {
      const copy = { ...seg } as Segment;
      delete copy.groupId;
      delete copy.groupName;
      delete copy.seqFrom;
      return copy;
    });
  if (segments.length === 0) return null;
  const clipIds: string[] = [];
  for (const seg of segments) {
    if (!clipIds.includes(seg.clipId)) clipIds.push(seg.clipId);
  }
  const duration = segments.reduce(
    (a, seg) => a + Math.max(0, (seg.end - seg.start) / (seg.speed ?? 1)),
    0
  );
  return { segments, clipIds, duration };
}
