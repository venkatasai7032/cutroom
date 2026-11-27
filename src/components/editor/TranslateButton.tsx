"use client";

import { useEffect, useRef, useState } from "react";
import { translateCaptions, type TranslateTarget } from "../../engine/translate";
import { useEditorStore } from "../../store/editorStore";

const TARGETS: { id: TranslateTarget; label: string }[] = [
  { id: "english", label: "English" },
  { id: "telugu", label: "తెలుగు" },
  { id: "hindi", label: "हिन्दी" },
];

export default function TranslateButton() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [toast, setToast] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const textCount = useEditorStore((s) => s.texts.length);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  async function run(target: TranslateTarget) {
    setOpen(false);
    setBusy(true);
    setStatus("");
    try {
      const n = await translateCaptions(target, (m, p) =>
        setStatus(p != null ? `${m} ${Math.round(p * 100)}%` : m)
      );
      setToast(`${n} caption(s) translated to ${target}.`);
      setTimeout(() => setToast(""), 4000);
    } catch (e) {
      setToast(e instanceof Error ? e.message : String(e));
      setTimeout(() => setToast(""), 5000);
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={busy || textCount === 0}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40"
        title="Translate all captions on-device (NLLB, no upload)"
      >
        {busy ? status || "Translating..." : "Translate"}
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Translate captions to"
          className="absolute z-40 mt-1 w-44 overflow-hidden rounded-lg border border-neutral-700 bg-neutral-900 py-1 text-sm shadow-xl"
        >
          {TARGETS.map((t) => (
            <button
              key={t.id}
              role="menuitem"
              onClick={() => run(t.id)}
              className="block w-full px-4 py-2 text-left hover:bg-neutral-800"
            >
              {t.label}
            </button>
          ))}
          <p className="border-t border-neutral-800 px-4 py-2 text-[10px] text-neutral-500">
            On-device NLLB · first run downloads the model (~250&nbsp;MB) ·
            word timings are dropped on translated captions
          </p>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}
