/**
 * Undo history labels.
 *
 * The store keeps 50 anonymous snapshots. Rather than threading a label
 * through every action, the panel compares neighbouring snapshots and names
 * what changed — “Trimmed a clip”, “Changed the look”, “Added text”.
 */

type Seg = {
  id: string;
  clipId: string;
  start: number;
  end: number;
  speed?: number;
  speedKeys?: unknown;
  fx?: unknown;
  transition?: unknown;
  volume?: number;
  clipXf?: unknown;
  xf?: unknown;
};

type Text = { id: string; text: string };
type Overlay = { id: string; x: number; y: number; scale?: number; opacity?: number };
type Audio = { id: string; start: number; volume?: number; audioId?: string };

export type HistoryDoc = {
  timeline: Seg[];
  texts: Text[];
  overlays: Overlay[];
  audio: Audio[];
  adjustments?: { id: string }[];
};

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));

export function describeChange(a: HistoryDoc, b: HistoryDoc): string {
  const ta = a.timeline ?? [];
  const tb = b.timeline ?? [];
  const ma = byId(ta);

  if (tb.length > ta.length) {
    const added = tb.filter((s) => !ma.has(s.id));
    const sameClip = added.some((s) => ta.some((x) => x.clipId === s.clipId));
    if (added.length === 1 && sameClip) return "Split a clip";
    return added.length === 1 ? "Added a clip" : `Added ${added.length} clips`;
  }
  if (tb.length < ta.length) {
    const gone = ta.length - tb.length;
    return gone === 1 ? "Removed a clip" : `Removed ${gone} clips`;
  }
  if (ta.map((s) => s.id).join() !== tb.map((s) => s.id).join()) return "Reordered clips";

  for (const seg of tb) {
    const old = ma.get(seg.id);
    if (!old) continue;
    if (old.clipId !== seg.clipId) return "Replaced a clip";
    if (!eq(old.speedKeys, seg.speedKeys) || (old.speed ?? 1) !== (seg.speed ?? 1)) {
      return old.speedKeys || seg.speedKeys ? "Changed the speed ramp" : "Changed the speed";
    }
    if (!eq(old.fx, seg.fx)) return "Changed the look";
    if (!eq(old.transition, seg.transition)) return "Changed a transition";
    if (!eq(old.xf ?? old.clipXf, seg.xf ?? seg.clipXf)) return "Moved a clip";
    if ((old.volume ?? 1) !== (seg.volume ?? 1)) return "Changed clip volume";
    if (old.start !== seg.start || old.end !== seg.end) return "Trimmed a clip";
  }

  const txtA = a.texts ?? [];
  const txtB = b.texts ?? [];
  if (txtB.length > txtA.length) return "Added text";
  if (txtB.length < txtA.length) return "Removed text";
  const txtMap = byId(txtA);
  for (const t of txtB) {
    const old = txtMap.get(t.id);
    if (!old) continue;
    if (old.text !== t.text) return "Edited text";
  }
  if (txtB.length > 0) return "Text style";

  const ovA = a.overlays ?? [];
  const ovB = b.overlays ?? [];
  if (ovB.length > ovA.length) return "Added a layer";
  if (ovB.length < ovA.length) return "Removed a layer";
  const ovMap = byId(ovA);
  for (const o of ovB) {
    const old = ovMap.get(o.id);
    if (!old) continue;
    if (old.x !== o.x || old.y !== o.y || old.scale !== o.scale) return "Moved a layer";
    if (old.opacity !== o.opacity) return "Changed layer opacity";
  }

  const auA = a.audio ?? [];
  const auB = b.audio ?? [];
  if (auB.length !== auA.length) return auB.length > auA.length ? "Added audio" : "Removed audio";
  const auMap = byId(auA);
  for (const x of auB) {
    const old = auMap.get(x.id);
    if (!old) continue;
    if (old.start !== x.start) return "Moved audio";
    if ((old.volume ?? 1) !== (x.volume ?? 1)) return "Changed audio volume";
  }
  if (auB.length > 0) return "Audio edit";

  const adjA = a.adjustments ?? [];
  const adjB = b.adjustments ?? [];
  if (adjB.length !== adjA.length) return adjB.length > adjA.length ? "Added an adjustment" : "Removed an adjustment";
  if (adjB.length > 0) return "Adjusted the grade";

  return "Edit";
}

export type HistoryStep = { index: number; label: string };

/**
 * Names every step in the past stack: `index` is how many undos it takes to
 * reach that state (0 = the oldest step), matching `past.length` semantics.
 */
export function labelHistory(past: HistoryDoc[], current: HistoryDoc): HistoryStep[] {
  return past.map((doc, i) => {
    const next = past[i + 1] ?? current;
    return { index: i, label: describeChange(doc, next) };
  });
}
