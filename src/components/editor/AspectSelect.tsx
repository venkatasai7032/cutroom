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
      className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm"
    >
      {ASPECTS.map((a) => (
        <option key={a.id} value={a.id}>
          {a.label}
        </option>
      ))}
    </select>
  );
}