"use client";

import { ASPECTS, type AspectId } from "../../lib/aspect";
import { useProjectStore } from "../../store/projectStore";

export default function AspectSelect() {
  const aspect = useProjectStore((s) => s.aspect);
  const setAspect = useProjectStore((s) => s.setAspect);

  return (
    <select
      value={aspect}
      onChange={(e) => setAspect(e.target.value as AspectId)}
      className="max-w-[8.5rem] rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm md:max-w-none"
    >
      {ASPECTS.map((a) => (
        <option key={a.id} value={a.id}>
          {a.label}
        </option>
      ))}
    </select>
  );
}