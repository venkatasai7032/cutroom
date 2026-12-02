"use client";

import { useState } from "react";
import { searchClips } from "../../engine/clipSearch";
import { useEditorStore } from "../../store/editorStore";
import { useModelConsent } from "../../lib/useModelConsent";
import { ModelDownloadDialog } from "./ModelDownloadDialog";

/**
 * Semantic media search. CLIP runs on the device; when the model is not
 * available the same box still filters by filename.
 */
export default function MediaSearch() {
  const clips = useEditorStore((s) => s.clips);
  const addToTimeline = useEditorStore((s) => s.addToTimeline);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState<{ id: string; score: number }[] | null>(
    null
  );
  const [ai, setAi] = useState(true);
  const [message, setMessage] = useState("");
  const { model, ready, dialogOpen, request, onConfirm, onCancel } =
    useModelConsent("clip");

  async function run() {
    const consented = await request();
    if (!consented) return; // user cancelled — abort cleanly
    const q = query.trim();
    if (!q) {
      setResults(null);
      return;
    }
    setBusy(true);
    setMessage("");
    setProgress("");
    try {
      const out = await searchClips(clips, q, (done, total) =>
        setProgress(`Reading ${done}/${total} clips…`)
      );
      setResults(out.results.filter((r) => r.score > 0.02));
      setAi(out.ai);
      if (!out.results.length) setMessage("No clips match that yet.");
    } catch {
      setMessage("Search failed. Try again.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  if (clips.length === 0) return null;

  return (
    <div className="space-y-2 rounded border border-neutral-800 p-2">
      <div className="flex gap-1">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void run();
            if (e.key === "Escape") {
              setQuery("");
              setResults(null);
            }
          }}
          placeholder="Search media: “dog on a beach”"
          className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs"
        />
        <button
          onClick={() => void run()}
          disabled={busy}
          className="rounded bg-neutral-800 px-2 text-xs hover:bg-neutral-700 disabled:opacity-40"
        >
          {busy ? "…" : "Go"}
          {ready && (
            <span className="ml-1 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
              • Ready offline
            </span>
          )}
        </button>
      </div>
      {progress && <p className="text-[11px] text-neutral-500">{progress}</p>}
      {results && (
        <ul className="max-h-48 space-y-1 overflow-y-auto">
          {results.map((r) => {
            const clip = clips.find((c) => c.id === r.id);
            if (!clip) return null;
            return (
              <li
                key={r.id}
                className="flex items-center gap-2 rounded bg-neutral-900/70 px-1.5 py-1 text-[11px]"
              >
                <span className="flex-1 truncate">{clip.name}</span>
                <span
                  className="h-1 w-10 overflow-hidden rounded bg-neutral-800"
                  title={`${Math.round(r.score * 100)}% match`}
                >
                  <span
                    className="block h-full bg-cyan-400"
                    style={{ width: `${Math.round(r.score * 100)}%` }}
                  />
                </span>
                <button
                  onClick={() => addToTimeline(clip.id)}
                  className="rounded bg-neutral-800 px-1.5 hover:text-cyan-400"
                >
                  +
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {results && (
        <p className="text-[10px] text-neutral-500">
          {ai
            ? "Ranked by CLIP on this device."
            : "Model unavailable — matched by filename instead."}
          {message ? ` ${message}` : ""}
        </p>
      )}

      {dialogOpen && (
        <ModelDownloadDialog
          model={model}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}
