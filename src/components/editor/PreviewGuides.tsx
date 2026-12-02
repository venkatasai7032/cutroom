"use client";

import { useUiStore } from "../../store/uiStore";

const KINDS = [
  { id: "none", label: "Off" },
  { id: "thirds", label: "Thirds" },
  { id: "safe", label: "Safe" },
  { id: "both", label: "Both" },
] as const;

/** Rule-of-thirds and title-safe guides drawn over the preview. */
export function PreviewGuideLines() {
  const guides = useUiStore((s) => s.guides);
  if (guides === "none") return null;
  const thirds = guides === "thirds" || guides === "both";
  const safe = guides === "safe" || guides === "both";
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {thirds && (
        <>
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
        </>
      )}
      {safe && (
        <>
          <div className="absolute inset-[5%] border border-dashed border-cyan-300/40" />
          <div className="absolute inset-[10%] border border-dashed border-amber-300/30" />
          <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40" />
        </>
      )}
    </div>
  );
}

/** Small switcher shown in the preview toolbar. */
export default function PreviewGuides() {
  const guides = useUiStore((s) => s.guides);
  const setGuides = useUiStore((s) => s.setGuides);
  return (
    <label className="flex items-center gap-1 text-[11px] text-neutral-400">
      <span className="hidden sm:inline">Guides</span>
      <select
        value={guides}
        onChange={(e) => setGuides(e.target.value as typeof guides)}
        className="rounded border border-neutral-700 bg-neutral-900 px-1 py-0.5 text-[11px]"
        aria-label="Preview guides"
      >
        {KINDS.map((k) => (
          <option key={k.id} value={k.id}>
            {k.label}
          </option>
        ))}
      </select>
    </label>
  );
}
