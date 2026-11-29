"use client";

import { useMemo, useState } from "react";
import {
  transcribeTimeline,
  type TranscriptWord,
} from "../../engine/captions";
import { useEditorStore } from "../../store/editorStore";
import {
  mergeRanges,
  mapTime,
  totalRemoved,
} from "../../lib/ranges";

const FILLERS = new Set([
  "um",
  "uh",
  "umm",
  "uhh",
  "erm",
  "hmm",
  "mm",
  "like",
  "you know",
  "actually",
  "basically",
]);

export default function TextEditButton() {
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState<"fast" | "better">("fast");
  const [language, setLanguage] = useState("auto");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [words, setWords] = useState<TranscriptWord[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [msg, setMsg] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const deleteRanges = useEditorStore((s) => s.deleteRanges);

  const ranges = useMemo(
    () =>
      mergeRanges(
        words
          .filter((_, i) => selected.has(i))
          .map((w) => ({ start: w.start, end: w.end }))
      ),
    [words, selected]
  );
  const removed = totalRemoved(ranges);

  async function transcribe() {
    setBusy(true);
    setError("");
    setMsg("");
    setWords([]);
    setSelected(new Set());
    setProgress(null);
    useEditorStore.getState().setPlaying(false);
    try {
      const list = await transcribeTimeline({
        model,
        language,
        onStatus: (message, p) => {
          setStatus(message);
          setProgress(typeof p === "number" ? p : null);
        },
      });
      setWords(list);
      setStatus("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function toggle(i: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function selectFillers() {
    const next = new Set<number>();
    words.forEach((w, i) => {
      if (FILLERS.has(w.text.toLowerCase().replace(/[^\w\s]/g, ""))) {
        next.add(i);
      }
    });
    setSelected(next);
    if (next.size === 0) setMsg("No filler words found in this transcript.");
  }

  function apply() {
    if (ranges.length === 0) return;
    const cut = totalRemoved(ranges);
    deleteRanges(ranges);
    const kept = words.filter((_, i) => !selected.has(i));
    setWords(
      kept.map((w) => ({
        ...w,
        start: Math.max(0, mapTime(ranges, w.start)),
        end: Math.max(0.01, mapTime(ranges, w.end)),
      }))
    );
    setSelected(new Set());
    setMsg(`Removed ${cut.toFixed(2)}s from the timeline.`);
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={!hasTimeline}
        title={hasTimeline ? "" : "Import a video first"}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-40"
      >
        Text edit
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[92dvh] w-full max-w-lg space-y-3 overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Edit by transcript</h2>
              <button
                onClick={() => setOpen(false)}
                className="text-neutral-400 hover:text-neutral-100"
              >
                ✕
              </button>
            </div>
            <p className="text-xs leading-snug text-neutral-500">
              Click words to cut them — the video, audio, captions and layers
              close the gap. Runs on your device; the first run downloads the
              speech model.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs">
                <span className="mb-1 block text-neutral-500">Model</span>
                <select
                  value={model}
                  disabled={busy}
                  onChange={(e) => setModel(e.target.value as "fast" | "better")}
                  className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5"
                >
                  <option value="fast">Fast</option>
                  <option value="better">Better (slower)</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="mb-1 block text-neutral-500">Language</span>
                <select
                  value={language}
                  disabled={busy}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5"
                >
                  <option value="auto">Auto</option>
                  <option value="english">English</option>
                  <option value="telugu">Telugu</option>
                  <option value="hindi">Hindi</option>
                  <option value="tamil">Tamil</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={transcribe}
                disabled={busy}
                className="rounded bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-black hover:bg-cyan-300 disabled:opacity-50"
              >
                {busy ? "Transcribing…" : words.length ? "Transcribe again" : "Transcribe"}
              </button>
              {words.length > 0 && (
                <>
                  <button
                    onClick={selectFillers}
                    disabled={busy}
                    className="rounded bg-neutral-800 px-3 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-50"
                  >
                    Select fillers
                  </button>
                  <button
                    onClick={() => setSelected(new Set())}
                    disabled={busy || selected.size === 0}
                    className="rounded bg-neutral-800 px-3 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-50"
                  >
                    Clear selection
                  </button>
                </>
              )}
            </div>

            {busy && (
              <div>
                <div className="h-1.5 overflow-hidden rounded bg-neutral-800">
                  <div
                    className="h-full bg-cyan-400 transition-all"
                    style={{
                      width: `${Math.round((progress ?? 0.08) * 100)}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {status || "Working…"}
                </p>
              </div>
            )}
            {error && <p className="text-xs text-red-400">{error}</p>}

            {words.length > 0 && (
              <>
                <div className="max-h-64 overflow-y-auto rounded border border-neutral-800 bg-neutral-900/50 p-2 leading-relaxed">
                  {words.map((w, i) => (
                    <button
                      key={`${w.start}-${i}`}
                      onClick={() => toggle(i)}
                      title={`${w.start.toFixed(2)}s – ${w.end.toFixed(2)}s`}
                      className={`mr-1 mb-1 rounded px-1 py-0.5 text-[13px] ${
                        selected.has(i)
                          ? "bg-red-500/80 text-white line-through"
                          : "hover:bg-neutral-700"
                      }`}
                    >
                      {w.text}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-neutral-500">
                    {selected.size} word{selected.size === 1 ? "" : "s"} ·{" "}
                    {removed.toFixed(2)}s
                  </p>
                  <button
                    onClick={apply}
                    disabled={ranges.length === 0}
                    className="rounded bg-red-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-400 disabled:opacity-40"
                  >
                    Cut selected
                  </button>
                </div>
              </>
            )}

            {msg && <p className="text-[11px] text-neutral-400">{msg}</p>}
            <p className="text-[10px] leading-snug text-neutral-600">
              Cuts are undoable (Ctrl / Cmd + Z). Speech model files stay on your
              device after the first download.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
