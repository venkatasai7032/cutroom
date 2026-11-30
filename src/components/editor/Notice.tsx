"use client";

import { useUiStore } from "../../store/uiStore";

/** Bottom-centre message for refused actions and short hints. */
export default function Notice() {
  const notice = useUiStore((s) => s.notice);
  const clear = useUiStore((s) => s.clearNotice);
  if (!notice) return null;
  return (
    <button
      onClick={clear}
      className="fixed bottom-14 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-amber-300/40 bg-neutral-900/95 px-3 py-1.5 text-xs text-amber-200 shadow-lg"
      role="status"
      aria-live="polite"
    >
      {notice}
    </button>
  );
}
