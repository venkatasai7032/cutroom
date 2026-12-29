"use client";

import { useEditorStore } from "../../store/editorStore";
import { rectPen } from "../../lib/pen";

export default function PenMaskControls({ segId }: { segId: string }) {
  const pen = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.pen
  );
  const editing = useEditorStore((s) => s.penEditId === segId);
  const setPenEdit = useEditorStore((s) => s.setPenEdit);
  const undoPenPoint = useEditorStore((s) => s.undoPenPoint);
  const clearPen = useEditorStore((s) => s.clearPen);
  const setPen = (points: { x: number; y: number }[]) =>
    useEditorStore.setState((s) => ({
      timeline: s.timeline.map((x) => (x.id === segId ? { ...x, pen: points } : x)),
    }));

  return (
    <div className="rounded-xl border border-white/10 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Pen mask</p>
        <span className="text-[10px] uppercase text-neutral-500">
          freeform
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={() => setPenEdit(editing ? null : segId)}
          className={`rounded px-2 py-1.5 text-xs font-semibold ${
            editing
              ? "bg-cyan-500/30 text-cyan-100"
              : "bg-white/[0.06] hover:bg-white/[0.1]"
          }`}
        >
          {editing ? "Done drawing" : pen?.length ? "Edit points" : "Draw mask"}
        </button>
        <button
          onClick={() => setPen(rectPen(20, 20, 60, 60))}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
        >
          Box preset
        </button>
        <button
          onClick={() => undoPenPoint(segId)}
          disabled={!pen?.length}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-40"
        >
          Undo point
        </button>
        <button
          onClick={() => clearPen(segId)}
          disabled={!pen?.length}
          className="rounded bg-red-500/10 px-2 py-1.5 text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-40"
        >
          Clear
        </button>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {pen?.length
          ? `${pen.length} points${pen.length >= 3 ? " · masking" : " · add more points"}`
          : "Click points in the preview to cut a freeform shape. Export uses the same path."}
      </p>
    </div>
  );
}
