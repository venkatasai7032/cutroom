"use client";

import { useEffect, useState } from "react";
import { useUiStore } from "../../store/uiStore";
import {
  ACTION_LABELS,
  comboFromEvent,
  formatCombo,
  type ActionId,
} from "../../lib/shortcuts";

const isMac =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export default function ShortcutEditor() {
  const bindings = useUiStore((s) => s.bindings);
  const setBinding = useUiStore((s) => s.setBinding);
  const resetBindings = useUiStore((s) => s.resetBindings);
  const [recording, setRecording] = useState<ActionId | null>(null);

  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecording(null);
        return;
      }
      const combo = comboFromEvent(e);
      if (!combo) return;
      setBinding(recording, combo);
      setRecording(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording, setBinding]);

  return (
    <details className="rounded-xl border border-white/10 p-2">
      <summary className="cursor-pointer text-xs font-semibold">
        Keyboard shortcuts
      </summary>
      <div className="mt-2 space-y-1">
        {(Object.keys(bindings) as ActionId[]).map((action) => (
          <div key={action} className="flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate text-neutral-400">{ACTION_LABELS[action]}</span>
            <button
              onClick={() => setRecording(action)}
              className={`shrink-0 rounded px-2 py-0.5 font-mono ${
                recording === action
                  ? "bg-cyan-400 text-black"
                  : "bg-white/[0.06] hover:bg-white/[0.1]"
              }`}
            >
              {recording === action
                ? "press keys…"
                : formatCombo(bindings[action], isMac)}
            </button>
          </div>
        ))}
      </div>
      <button
        onClick={resetBindings}
        className="mt-2 w-full rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
      >
        Reset to defaults
      </button>
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        Click a shortcut, then press the new keys. Esc cancels.
      </p>
    </details>
  );
}
