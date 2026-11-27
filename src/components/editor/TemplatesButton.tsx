"use client";

import { useEffect, useState } from "react";
import { TEMPLATES } from "../../lib/templates";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";

export default function TemplatesButton() {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function apply(id: string) {
    const t = TEMPLATES.find((x) => x.id === id);
    if (!t) return;
    const st = useEditorStore.getState();
    st.setPlaying(false);
    useProjectStore.getState().setAspect(t.aspect);
    st.applyTemplate(t);
    setOpen(false);
    setToast(`Template "${t.name}" applied.`);
    setTimeout(() => setToast(""), 3000);
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700"
      >
        Templates
      </button>

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
          {toast}
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose a template"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-lg border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100"
          >
            <h2 className="text-base font-semibold">Templates</h2>
            {!hasTimeline && (
              <p className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-amber-400">
                Import a video first — the template styles every clip on the
                timeline and adds its texts.
              </p>
            )}
            <ul className="space-y-2">
              {TEMPLATES.map((t) => (
                <li
                  key={t.id}
                  className="rounded-lg border border-neutral-800 p-3 hover:border-cyan-500/60"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{t.name}</p>
                      <p className="text-xs text-neutral-400">{t.tagline}</p>
                    </div>
                    <button
                      disabled={!hasTimeline}
                      onClick={() => apply(t.id)}
                      className="shrink-0 rounded bg-cyan-400 px-3 py-1.5 font-semibold text-black hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Apply
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <button
              onClick={() => setOpen(false)}
              className="w-full rounded bg-neutral-800 py-2 hover:bg-neutral-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
