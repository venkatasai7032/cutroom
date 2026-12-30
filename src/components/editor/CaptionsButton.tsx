"use client";

import { useState } from "react";
import { generateCaptions } from "../../engine/captions";
import { useEditorStore } from "../../store/editorStore";
import { useModelConsent } from "../../lib/useModelConsent";
import { usePremiumStore } from "../../store/premiumStore";
import { toTenglish } from "../../lib/tenglish";
import { ModelDownloadDialog } from "./ModelDownloadDialog";


export default function CaptionsButton() {
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState<"fast" | "better">("fast");
  const [language, setLanguage] = useState("auto");
  const [karaoke, setKaraoke] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const { model: aiModel, ready, dialogOpen, request, onConfirm, onCancel } =
    useModelConsent("whisper");
  function openDialog() {
    setError("");
    setStatus("");
    setProgress(null);
    setOpen(true);
  }

  async function start() {
    if (!usePremiumStore.getState().requirePremium("captions")) return;
    const consented = await request();
    if (!consented) return; // user cancelled — abort cleanly, no error toast
    setBusy(true);
    setError("");
    setProgress(null);
    setStatus("");
    useEditorStore.getState().setPlaying(false);
    try {
      const engineLang = language === "tenglish" ? "telugu" : language;
      const rawItems = await generateCaptions({
        model,
        language: engineLang,
        karaoke,
        onStatus: (m, p) => {
          setStatus(m);
          setProgress(p ?? null);
        },
      });
      const items =
        language === "tenglish"
          ? rawItems.map((it) => ({
              ...it,
              text: toTenglish(it.text),
              words: it.words?.map((w) => ({ ...w, text: toTenglish(w.text) })),
            }))
          : rawItems;
      useEditorStore.getState().addCaptions(items);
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
        onClick={async () => {
          if (!usePremiumStore.getState().requirePremium("captions")) return;
          const consented = await request();
          if (!consented) return;
          openDialog();
        }}
        className="rounded bg-neutral-800 px-3 py-2 text-sm font-semibold hover:bg-neutral-700"
      >
        Auto captions ⭐PRO
        {ready && (
          <span className="ml-2 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
            • Ready offline
          </span>
        )}
      </button>

      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
          {toast}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-lg border border-neutral-700 bg-neutral-950 p-5 text-sm text-neutral-100">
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
                    <option value="tenglish">Tenglish (Telugu in English letters)</option>
                    <option value="tamil">Tamil</option>
                    <option value="kannada">Kannada</option>
                    <option value="malayalam">Malayalam</option>
                    <option value="bengali">Bengali</option>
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
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={karaoke}
                    disabled={busy}
                    onChange={(e) => setKaraoke(e.target.checked)}
                    className="mt-0.5 accent-cyan-400"
                  />
                  <span>
                    Karaoke captions (word by word highlight)
                    <span className="block text-xs text-neutral-500">
                      Uses word level timestamps from Whisper. Turn off for
                      plain sentence captions.
                    </span>
                  </span>
                </label>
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

      {dialogOpen && (
        <ModelDownloadDialog
          model={aiModel}
          onConfirm={async () => {
            onConfirm();
            openDialog();
          }}
          onCancel={onCancel}
        />
      )}
    </>
  );
}