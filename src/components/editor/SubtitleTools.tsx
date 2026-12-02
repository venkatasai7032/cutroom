"use client";

import { useRef, useState } from "react";
import { parseSrt, toSrt } from "../../lib/srt";
import { useEditorStore, type TextOverlay } from "../../store/editorStore";
import { LANG_ORDER, LANGS, canSpeak } from "../../lib/langs";
import { translateLines } from "../../engine/translate";
import { useModelConsent } from "../../lib/useModelConsent";
import { ModelDownloadDialog } from "./ModelDownloadDialog";

function download(text: string, name: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export default function SubtitleTools() {
  const texts = useEditorStore((s) => s.texts);
  const addCaptions = useEditorStore((s) => s.addCaptions);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [source, setSource] = useState("en");
  const [target, setTarget] = useState("te");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const translateOverlayTexts = useEditorStore((s) => s.translateOverlayTexts);
  const { model, ready, dialogOpen, request, onConfirm, onCancel } =
    useModelConsent("translate");

  async function translate() {
    if (busy || texts.length === 0) {
      if (texts.length === 0) setMsg("Add captions or text first.");
      return;
    }
    const consented = await request();
    if (!consented) return; // user cancelled — abort cleanly
    setBusy(true);
    setError("");
    setStatus("");
    setProgress(null);
    setMsg("");
    try {
      const lines = texts.map((t) => t.text);
      const out = await translateLines(lines, {
        from: source,
        to: target,
        onStatus: (m, p) => {
          setStatus(m);
          setProgress(typeof p === "number" ? p : null);
        },
      });
      translateOverlayTexts(out);
      setMsg(
        `Translated ${out.length} lines to ${LANGS[target]?.label ?? target}. The original text is replaced; undo brings it back.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Translation failed.");
    } finally {
      setBusy(false);
      setStatus("");
      setProgress(null);
    }
  }

  async function onFile(file: File) {
    try {
      const raw = await file.text();
      const cues = parseSrt(raw);
      if (cues.length === 0) {
        setMsg("No cues found in that file.");
        return;
      }
      const items: Omit<TextOverlay, "id">[] = cues.map((c) => ({
        text: c.text,
        start: c.start,
        duration: Math.max(0.2, c.end - c.start),
        x: 50,
        y: 84,
        size: 6,
        color: "#ffffff",
        bold: true,
        font: "Arial, sans-serif",
        strokeColor: "#000000",
      }));
      addCaptions(items);
      setMsg(`Imported ${cues.length} cues.`);
    } catch {
      setMsg("Could not read that file.");
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <p className="font-semibold">Subtitles (.srt)</p>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={() => {
            if (texts.length === 0) {
              setMsg("No text or captions to export yet.");
              return;
            }
            download(
              toSrt(texts),
              "cutroom-captions.srt",
              "application/x-subrip"
            );
            setMsg(`Exported ${texts.length} cues.`);
          }}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
        >
          Export .srt
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700"
        >
          Import .srt
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".srt,.vtt,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFile(f);
          e.target.value = "";
        }}
      />
      <div className="mt-2 border-t border-neutral-800 pt-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
          Translate captions
        </p>
        <div className="mt-1 flex items-center gap-1">
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="min-w-0 flex-1 rounded bg-neutral-800 px-1.5 py-1 text-xs"
            title="Source language"
          >
            {LANG_ORDER.map((c) => (
              <option key={c} value={c}>
                {LANGS[c].label}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-neutral-600">→</span>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="min-w-0 flex-1 rounded bg-neutral-800 px-1.5 py-1 text-xs"
            title="Target language"
          >
            {LANG_ORDER.map((c) => (
              <option key={c} value={c}>
                {LANGS[c].label}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-1 flex gap-1">
          <button
            onClick={translate}
            disabled={busy || texts.length === 0}
            className="rounded bg-cyan-500/15 px-2 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40"
          >
            {busy ? "Working…" : "Translate"}
            {ready && (
              <span className="ml-1 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
                • Ready offline
              </span>
            )}
          </button>
        </div>
        {busy && (
          <div className="mt-1 h-1 overflow-hidden rounded bg-neutral-800">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${Math.max(4, Math.round((progress ?? 0) * 100))}%` }}
            />
          </div>
        )}
        {status && <p className="mt-1 text-[11px] text-neutral-500">{status}</p>}
        {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
        <p className="mt-1 text-[10px] leading-snug text-neutral-600">
          NLLB-200 runs in your browser. The English model downloads once, then
          works offline. {canSpeak(target) ? "A matching offline voice is available for narration." : "No offline voice for this language yet."}
        </p>
      </div>
      {msg && (
        <p className="mt-1 text-[11px] leading-snug text-neutral-500">{msg}</p>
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
