"use client";

import { ASPECTS, type AspectId } from "../../lib/aspect";
import { useProjectStore } from "../../store/projectStore";

export default function AspectSelect() {
  const aspect = useProjectStore((s) => s.aspect);
  const setAspect = useProjectStore((s) => s.setAspect);
  const bgFill = useProjectStore((s) => s.bgFill);
  const setBgFill = useProjectStore((s) => s.setBgFill);

  return (
    <div className="flex items-center gap-2">
      <select
        value={aspect}
        onChange={(e) => setAspect(e.target.value as AspectId)}
        className="max-w-[5.5rem] rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm md:max-w-none"
        aria-label="Aspect ratio"
      >
        {ASPECTS.map((a) => (
          <option key={a.id} value={a.id}>
            {a.label}
          </option>
        ))}
      </select>
      {aspect !== "original" && (
        <button
          onClick={() => setBgFill(bgFill === "blur" ? "black" : "blur")}
          className={`rounded border px-2 py-1.5 text-xs ${
            bgFill === "blur"
              ? "border-cyan-400 bg-cyan-400/10 text-cyan-300"
              : "border-neutral-700 text-neutral-400 hover:text-neutral-200"
          }`}
          title="Fill the empty bars with a blurred copy of the video (CapCut style) instead of black bars"
          aria-pressed={bgFill === "blur"}
        >
          Blur fill
        </button>
      )}
    </div>
  );
}
