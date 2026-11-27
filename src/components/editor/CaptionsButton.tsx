"use client";

import { useEffect, useState } from "react";
import { generateCaptions } from "../../engine/captions";
import { useEditorStore } from "../../store/editorStore";
import { usePlanStore } from "../../store/planStore";
import { PLAN_LIMITS } from "../../lib/plans";

export default function CaptionsButton() {
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState<"fast" | "better">("fast");
  const [language, setLanguage] = useState("auto");
  const [captionStyle, setCaptionStyle] = useState<
    "classic" | "highlight" | "card" | "karaoke"
  >("karaoke");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const plan = usePlanStore((s) => s.plan);
  const openUpgrade = usePlanStore((s) => s.openUpgrade);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const CAPTION_STYLES: Record<
    "classic" | "highlight" | "card" | "karaoke",
    { label: string; patch: Partial<import("../../store/editorStore").TextOverlay> }
  > = {
    classic: { label: "Classic (white, no card)", patch: { karaoke: false } },
    karaoke: {
      label: "Karaoke (spoken word fills yellow)",
      patch: { karaoke: true },
    },
    highlight: {
      label: "Highlight (black text on yellow card)",
      patch: { karaoke: false, bg: "#facc15", color: "#111111", strokeWidth: 0 },
    },
    card: {
      label: "Caption card (white on black card)",
      patch: { karaoke: false, bg: "#111111", color: "#ffffff", strokeWidth: 0 },
    },
  };

  function openDialog() {
    if (!PLAN_LIMITS[plan].autoCaptions) {
      openUpgrade("AI auto captions is a Premium feature.");
      return;
    }
    setError("");
    setStatus("");
    setProgress(null);
    setOpen(true);
  }

  async function start() {
    setBusy(true);
    setError("");
    setProgress(null);
    setStatus("");
    useEditorStore.getState().setPlaying(false);
    try {
      const items = await generateCaptions({
        model,
        language,
        onStatus: (m, p) => {
          setStatus(m);
          setProgress(p ?? null);
        },
      });
      const patch = CAPTION_STYLES[captionStyle].patch;
      useEditorStore
        .getState()
        .addCaptions(items.map((it) => ({ ...it, ...patch })));
      setOpen(false);
      setStatus("");
      setProgress(null);
      setToast(
        `${items.length} captions added. Click a caption on the timeline to edit it.`
      );
      setTimeout(() => setToast(""), 4000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm";

  return (
    <>
      <button
        onClick={openDialog}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700"
      >
        Auto captions{plan === "free" && (<span className="ml-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">PRO</span>)}
      </button>

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
          {toast}
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => !busy && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Auto captions"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-lg border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100"
          >
            <h2 className="text-base font-semibold">Auto captions</h2>

            {!hasTimeline ? (
              <p className="text-neutral-400">
                Import a video with audio first.
              </p>
            ) : (
              <>
                <div>
                  <p className="mb-1 text-neutral-500">Language</p>
                  <select
                    disabled={busy}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className={field}
                  >
                    <option value="auto">Auto detect</option>
                    <option value="english">English</option>
                    <option value="hindi">Hindi</option>
                    <option value="telugu">Telugu</option>
                  </select>
                </div>
                <div>
                  <p className="mb-1 text-neutral-500">Quality</p>
                  <select
                    disabled={busy}
                    value={model}
                    onChange={(e) => setModel(e.target.value as "fast" | "better")}
                    className={field}
                  >
                    <option value="fast">Fast (small model, best for English)</option>
                    <option value="better">
                      Better (larger download, better for Telugu and Hindi)
                    </option>
                  </select>
                </div>
                <div>
                  <p className="mb-1 text-neutral-500">Caption style</p>
                  <select
                    disabled={busy}
                    value={captionStyle}
                    onChange={(e) =>
                      setCaptionStyle(
                        e.target.value as "classic" | "highlight" | "card" | "karaoke"
                      )
                    }
                    className={field}
                  >
                    {Object.entries(CAPTION_STYLES).map(([id, s2]) => (
                      <option key={id} value={id}>
                        {s2.label}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-xs text-neutral-500">
                  The AI model downloads once on first use (internet required) and is
                  cached afterwards. Your audio is processed on your device and is
                  never uploaded.
                </p>

                {busy && (
                  <div>
                    {progress !== null && (
                      <div className="mb-1 h-2 overflow-hidden rounded bg-neutral-800">
                        <div
                          className="h-full bg-cyan-400 transition-all"
                          style={{ width: `${Math.round(progress * 100)}%` }}
                        />
                      </div>
                    )}
                    <p className="text-neutral-400">
                      {status}
                      {progress !== null ? ` ${Math.round(progress * 100)}%` : "..."}
                    </p>
                  </div>
                )}
                {error && <p className="text-red-400">Error: {error}</p>}
              </>
            )}

            <div className="flex justify-end gap-2">
              <button
                disabled={busy}
                onClick={() => setOpen(false)}
                className="rounded bg-neutral-800 px-4 py-1.5 hover:bg-neutral-700 disabled:opacity-40"
              >
                Close
              </button>
              {hasTimeline && (
                <button
                  disabled={busy}
                  onClick={start}
                  className="rounded bg-cyan-400 px-4 py-1.5 font-semibold text-black hover:bg-cyan-300 disabled:opacity-40"
                >
                  {busy ? "Working..." : "Generate"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}