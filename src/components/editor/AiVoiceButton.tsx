"use client";

import { useEffect, useRef, useState } from "react";
import { synthesizeVoiceover, VOICES } from "../../engine/tts";
import { useEditorStore } from "../../store/editorStore";

/** Generate an on-device Kokoro TTS voiceover and insert it at the playhead. */
export default function AiVoiceButton() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [voice, setVoice] = useState("af_heart");
  const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [toast, setToast] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const captionText = useEditorStore((s) =>
    s.texts
      .slice()
      .sort((a, b) => a.start - b.start)
      .map((t) => t.text.trim())
      .filter(Boolean)
      .join(" ")
  );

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

  async function generate() {
    setBusy(true);
    setStatus("");
    try {
      const res = await synthesizeVoiceover({
        text,
        voice,
        speed,
        onStatus: (m, p) => setStatus(p != null ? `${m} ${p}%` : m),
      });
      const s = useEditorStore.getState();
      s.addAudio(
        {
          id: crypto.randomUUID(),
          name: "AI Voiceover",
          url: res.url,
          duration: res.duration,
        },
        { start: s.playhead, fit: false }
      );
      setToast("AI voiceover added at the playhead (name starts with “AI Voiceover” — ducking/denoise apply).");
      setTimeout(() => setToast(""), 4000);
      setOpen(false);
      setText("");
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
        disabled={!hasTimeline}
        title="AI voiceover (Kokoro, on-device) — text to speech straight onto the timeline"
        className="shrink-0 rounded bg-neutral-800 px-3 py-1 whitespace-nowrap hover:bg-neutral-700 disabled:opacity-40"
      >
        AI Voice
      </button>

      {open && (
        <div
          ref={menuRef}
          role="dialog"
          aria-label="AI voiceover"
          className="absolute z-40 mt-1 w-80 rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-sm shadow-xl"
        >
          <label className="mb-1 block text-xs font-semibold text-neutral-300">
            Script
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            autoFocus
            placeholder="Type what the AI voice should say..."
            className="w-full resize-y rounded border border-neutral-700 bg-neutral-950 p-2 text-xs text-neutral-100 outline-none focus:border-emerald-500"
          />
          <button
            className="mt-1 text-[10px] text-emerald-400 hover:underline disabled:opacity-40"
            disabled={!captionText}
            onClick={() => setText(captionText)}
          >
            Fill from captions
          </button>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="text-xs text-neutral-300">
              Voice
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="mt-1 w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} · {v.gender === "F" ? "F" : "M"}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-neutral-300">
              Speed {speed.toFixed(2)}x
              <input
                type="range"
                min={0.7}
                max={1.4}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-400"
              />
            </label>
          </div>

          <button
            onClick={generate}
            disabled={busy || !text.trim()}
            className="mt-2 w-full rounded bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            {busy ? status || "Generating..." : "Generate & add at playhead"}
          </button>
          <p className="mt-1 text-[10px] text-neutral-500">
            On-device Kokoro-82M · first run downloads the model (~80–300 MB) ·
            English voices only · name starts with “AI Voiceover” so ducking &
            denoise treat it as voice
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
