"use client";

import { useEditorStore } from "../../store/editorStore";
import { TRANSITIONS } from "../../lib/transition";

const cls = (active: boolean) =>
  `rounded px-2 py-1.5 text-xs ${
    active ? "bg-cyan-400 text-black" : "bg-white/[0.06] hover:bg-white/[0.1]"
  }`;

export default function TransitionControls({ segId }: { segId: string }) {
  const index = useEditorStore((s) =>
    s.timeline.findIndex((x) => x.id === segId)
  );
  const tr = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.transition
  );
  const setTransition = useEditorStore((s) => s.setTransition);
  const beginEdit = useEditorStore((s) => s.beginEdit);

  if (index < 1) {
    return (
      <div className="space-y-1 border-t border-neutral-800 pt-3">
        <p className="font-semibold">Transition</p>
        <p className="text-xs text-neutral-500">
          Select the second (or a later) clip on the timeline to add a
          transition between it and the previous clip.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3">
      <p className="font-semibold">Transition</p>
      <p className="text-xs text-neutral-500">
        Between the previous clip and this one
      </p>
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => {
            beginEdit();
            setTransition(segId, undefined);
          }}
          className={cls(!tr)}
        >
          None
        </button>
        {TRANSITIONS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              beginEdit();
              setTransition(segId, {
                type: t.id,
                duration: tr?.duration ?? 0.8,
              });
            }}
            className={cls(tr?.type === t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tr && (
        <div>
          <p className="mb-1 flex justify-between text-neutral-500">
            <span>Duration</span>
            <span>{tr.duration.toFixed(1)}s</span>
          </p>
          <input
            type="range"
            min={0.2}
            max={2}
            step={0.1}
            value={tr.duration}
            onPointerDown={beginEdit}
            onChange={(e) =>
              setTransition(segId, { ...tr, duration: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
      )}
    </div>
  );
}