"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { parseSrt, toSrt } from "../../lib/srt";
import { useEditorStore } from "../../store/editorStore";

/** Import/export SubRip (.srt) subtitle files — the interchange every NLE reads. */
export default function SrtButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const texts = useEditorStore((s) => s.texts);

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

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  }

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const content = await file.text();
      const cues = parseSrt(content);
      if (cues.length === 0) {
        showToast("No cues found — is this a valid .srt file?");
        return;
      }
      useEditorStore.getState().addCaptions(
        cues.map((c) => ({
          text: c.text,
          start: c.start,
          duration: Math.max(0.2, c.end - c.start),
          x: 50,
          y: 85,
          size: 6,
          color: "#ffffff",
          bold: true,
          font: "Arial, sans-serif",
          karaoke: false,
        }))
      );
      showToast(`Imported ${cues.length} subtitle cue(s) from ${file.name}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    }
  }

  function exportSrt() {
    if (texts.length === 0) return;
    const srt = toSrt(
      texts.map((t) => ({
        start: t.start,
        end: t.start + t.duration,
        text: t.text,
      }))
    );
    const url = URL.createObjectURL(new Blob([srt], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "captions.srt";
    a.click();
    URL.revokeObjectURL(url);
    showToast("captions.srt downloaded — import it into Premiere, Resolve or YouTube.");
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".srt,text/plain"
        className="hidden"
        onChange={importFile}
      />
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={!hasTimeline}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40"
        title="Subtitle interchange — import or export SubRip (.srt)"
      >
        SRT
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          className="absolute z-40 mt-1 w-48 overflow-hidden rounded-lg border border-neutral-700 bg-neutral-900 py-1 text-sm shadow-xl"
        >
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              inputRef.current?.click();
            }}
            className="block w-full px-4 py-2 text-left hover:bg-neutral-800"
          >
            Import .srt…
          </button>
          <button
            role="menuitem"
            disabled={texts.length === 0}
            onClick={() => {
              setOpen(false);
              exportSrt();
            }}
            className="block w-full px-4 py-2 text-left hover:bg-neutral-800 disabled:opacity-40"
          >
            Export .srt ({texts.length})
          </button>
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
