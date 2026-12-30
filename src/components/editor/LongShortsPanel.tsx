"use client";

import { useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { analyzeShorts, buildAndExportShorts } from "../../engine/shorts";
import { usePremiumStore } from "../../store/premiumStore";
import { fmtTime } from "../../lib/timeline";
import type { ShortCandidate } from "../../lib/shorts";
import { useModelConsent } from "../../lib/useModelConsent";
import { ModelDownloadDialog } from "./ModelDownloadDialog";

/**
 * Long video → Shorts wizard: analyzes scenes + speech to find the
 * strongest moments of a long video, then builds each moment into a
 * vertical short (template + subject tracking + captions) and downloads
 * it as its own MP4. The original timeline is restored afterwards.
 */
export default function LongShortsPanel() {
  const [open, setOpen] = useState(false);
  const [length, setLength] = useState(45);
  const [count, setCount] = useState(5);
  const [candidates, setCandidates] = useState<ShortCandidate[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [reframe, setReframe] = useState<"subject" | "face" | "off">("subject");
  const [captions, setCaptions] = useState(true);
  const [leaveInPlace, setLeaveInPlace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const cancelRef = useRef(false);

  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const {
    model: whisperModel,
    ready: captionsReady,
    dialogOpen,
    request,
    onConfirm,
    onCancel,
  } = useModelConsent("whisper");

  async function analyze() {
    if (busy) return;
    if (!usePremiumStore.getState().requirePremium("longs-shorts")) return;
    setBusy(true);
    setError("");
    setStatus("Analyzing your video…");
    setProgress(0);
    cancelRef.current = false;
    try {
      const res = await analyzeShorts({
        length,
        count,
        onStatus: (m, p) => {
          setStatus(m);
          if (p !== undefined) setProgress(p);
        },
      });
      setCandidates(res.candidates);
      setSelected(new Set(res.candidates.map((_, i) => i)));
      setStatus(
        `Found ${res.candidates.length} strong moment${res.candidates.length === 1 ? "" : "s"} in ${fmtTime(res.total)}. Pick the ones you want, then make the shorts.`,
      );
      setProgress(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setProgress(0);
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    if (busy || !candidates) return;
    const windows = candidates
      .filter((_, i) => selected.has(i))
      .map((c) => ({ start: c.start, end: c.end }));
    if (!windows.length) {
      setError("Select at least one moment first.");
      return;
    }
    if (captions) {
      const ok = await request();
      if (!ok) return; // user cancelled the model download dialog
    }
    setBusy(true);
    setError("");
    setProgress(0);
    cancelRef.current = false;
    try {
      const res = await buildAndExportShorts({
        windows,
        reframe,
        captions,
        leaveInPlace,
        onStatus: setStatus,
        onProgress: setProgress,
        isCancelled: () => cancelRef.current,
      });
      setProgress(1);
      setStatus(
        res.files.length
          ? `Done — downloaded ${res.files.length} short${res.files.length === 1 ? "" : "s"} (${res.files.join(", ")})` +
              (res.failures ? ` · ${res.failures} failed` : "") +
              (leaveInPlace
                ? ". The shorts timeline is now in your editor."
                : ". Your original timeline is untouched.")
          : "No shorts were exported (cancelled or failed). Your timeline is untouched.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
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

  const premiumActive = usePremiumStore((s) => s.isActive());
  const check = "flex items-center gap-2 text-xs text-neutral-300";
  const box = "h-3.5 w-3.5 accent-cyan-400";
  const select =
    "rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm";

  return (
    <div className="rounded border border-fuchsia-900/60 bg-fuchsia-950/20">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:text-fuchsia-400"
      >
        <span>🎬 Long video → Shorts{!premiumActive ? <span className="ml-1 rounded bg-amber-300 px-1 py-0.5 text-[9px] font-bold text-neutral-950">PRO</span> : null}</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-neutral-800 p-3 text-sm">
          <p className="text-xs leading-snug text-neutral-500">
            Uploaded a long video? This finds its strongest moments (speech
            + scene changes, on your device), turns each into a vertical
            Short/Reel with the subject tracked into frame and captions,
            and downloads every short as its own MP4. Your original edit
            stays untouched.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-neutral-500">Short length</span>
              <select
                value={length}
                disabled={busy}
                onChange={(e) => setLength(Number(e.target.value))}
                className={`${select} w-full`}
              >
                <option value={30}>30 seconds</option>
                <option value={45}>45 seconds</option>
                <option value={60}>60 seconds</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-neutral-500">How many</span>
              <select
                value={count}
                disabled={busy}
                onChange={(e) => setCount(Number(e.target.value))}
                className={`${select} w-full`}
              >
                <option value={3}>Top 3</option>
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
              </select>
            </label>
          </div>

          <button
            onClick={analyze}
            disabled={busy || !hasTimeline}
            className="min-h-[44px] w-full rounded bg-fuchsia-400 px-3 py-2 font-semibold text-neutral-950 hover:bg-fuchsia-300 disabled:bg-neutral-800 disabled:text-neutral-500"
          >
            {busy && !candidates ? "Analyzing…" : candidates ? "Analyze again" : "Find the best moments"}
          </button>
          {!hasTimeline && (
            <p className="text-xs text-neutral-500">
              Add your long video to the timeline first.
            </p>
          )}

          {candidates && (
            <div className="space-y-2">
              <p className="flex items-center justify-between text-xs text-neutral-400">
                <span>
                  Moments found — untick any you don&apos;t want:
                </span>
                <span className="flex gap-2">
                  <button
                    onClick={() =>
                      setSelected(new Set(candidates.map((_, i) => i)))
                    }
                    className="text-cyan-300 hover:underline"
                  >
                    All
                  </button>
                  <button
                    onClick={() => setSelected(new Set())}
                    className="text-neutral-400 hover:underline"
                  >
                    None
                  </button>
                </span>
              </p>
              <ol className="space-y-1.5">
                {candidates.map((c, i) => (
                  <li key={i}>
                    <label
                      className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 transition ${
                        selected.has(i)
                          ? "border-fuchsia-400/40 bg-white/[0.04]"
                          : "border-white/[0.08] bg-white/[0.02] opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(i)}
                        disabled={busy}
                        onChange={() => toggle(i)}
                        className={`${box} mt-0.5`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-neutral-100">
                          #{i + 1} · {fmtTime(c.start)} – {fmtTime(c.end)}
                          <span className="ml-1 font-normal text-neutral-500">
                            ({Math.round(c.end - c.start)}s)
                          </span>
                        </span>
                        <span className="mt-1 block h-1.5 overflow-hidden rounded bg-neutral-800">
                          <span
                            className="block h-full bg-fuchsia-400"
                            style={{
                              width: `${Math.round(c.score * 100)}%`,
                            }}
                          />
                        </span>
                        <span className="mt-1 block text-[10px] text-neutral-500">
                          Score {Math.round(c.score * 100)}% · speech{" "}
                          {Math.round(c.speech * 100)}% · {c.scenes} scene
                          {c.scenes === 1 ? "" : "s"}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ol>

              <label className={check}>
                <input
                  type="checkbox"
                  checked={captions}
                  disabled={busy}
                  onChange={(e) => setCaptions(e.target.checked)}
                  className={box}
                />
                Add captions to each short
                {captionsReady && (
                  <span className="text-cyan-300">• ready offline</span>
                )}
              </label>
              <label className={check}>
                <span>Track into frame:</span>
                <select
                  value={reframe}
                  disabled={busy}
                  onChange={(e) =>
                    setReframe(e.target.value as "subject" | "face" | "off")
                  }
                  className={`${select} ml-auto`}
                  aria-label="Track subject, face, or off"
                >
                  <option value="subject">Subject</option>
                  <option value="face">Face</option>
                  <option value="off">Off (template crop)</option>
                </select>
              </label>
              <label className={check}>
                <input
                  type="checkbox"
                  checked={leaveInPlace}
                  disabled={busy}
                  onChange={(e) => setLeaveInPlace(e.target.checked)}
                  className={box}
                />
                Leave shorts timeline in editor afterwards
                <span className="text-neutral-500">(replaces current edit)</span>
              </label>

              <div className="grid grid-cols-[1fr_auto] gap-1">
                <button
                  onClick={run}
                  disabled={busy || selected.size === 0}
                  className="min-h-[44px] rounded bg-cyan-400 px-3 py-2 font-semibold text-neutral-950 hover:bg-cyan-300 disabled:bg-neutral-800 disabled:text-neutral-500"
                >
                  {busy
                    ? "Working…"
                    : `Make & download ${selected.size} short${selected.size === 1 ? "" : "s"}`}
                </button>
                <button
                  onClick={() => {
                    cancelRef.current = true;
                  }}
                  disabled={!busy}
                  className="min-h-[44px] rounded bg-neutral-800 px-3 py-2 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-40"
                >
                  Stop
                </button>
              </div>
            </div>
          )}

          {busy && progress > 0 && progress < 1 && (
            <div className="h-1.5 overflow-hidden rounded bg-neutral-800">
              <div
                className="h-full bg-fuchsia-400 transition-all"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          )}
          {status && <p className="text-xs text-cyan-300">{status}</p>}
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}
      {dialogOpen && (
        <ModelDownloadDialog
          model={whisperModel}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}
