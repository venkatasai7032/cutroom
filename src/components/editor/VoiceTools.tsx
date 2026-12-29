"use client";

import { useEffect, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { LANG_ORDER, LANGS, canSpeak } from "../../lib/langs";
import { splitSentences, joinWithGap } from "../../lib/textChunks";
import { synthesize } from "../../engine/tts";
import { float32ToWav } from "../../lib/wav";
import { useModelConsent } from "../../lib/useModelConsent";
import { ModelDownloadDialog } from "./ModelDownloadDialog";

let ctx: AudioContext | null = null;

export default function VoiceTools() {
  const [text, setText] = useState("");
  const [lang, setLang] = useState("te");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [previewing, setPreviewing] = useState(false);

  // Stop any browser voice when the panel goes away.
  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // speechSynthesis unavailable — nothing to stop.
      }
    };
  }, []);

  /**
   * Instant preview with the browser's built-in voices — no model download.
   * Preview only: use "Narrate" to render audio onto the timeline.
   */
  function previewBrowserVoice() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("This browser has no built-in voice preview.");
      return;
    }
    if (previewing) {
      window.speechSynthesis.cancel();
      setPreviewing(false);
      return;
    }
    if (!text.trim()) {
      setError("Type something to hear it first.");
      return;
    }
    setError("");
    window.speechSynthesis.cancel();
    const regions: Record<string, string> = {
      te: "te-IN",
      hi: "hi-IN",
      ta: "ta-IN",
      kn: "kn-IN",
      ml: "ml-IN",
      en: "en-IN",
    };
    const u = new SpeechSynthesisUtterance(text);
    u.lang = regions[lang] ?? lang;
    const voice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(lang));
    if (voice) u.voice = voice;
    u.onend = () => setPreviewing(false);
    u.onerror = () => setPreviewing(false);
    setPreviewing(true);
    window.speechSynthesis.speak(u);
  }
  const { model, ready, dialogOpen, request, onConfirm, onCancel } =
    useModelConsent("tts");

  async function generate() {
    if (busy) return;
    const consented = await request();
    if (!consented) return; // user cancelled — abort cleanly
    const chunks = splitSentences(text);
    if (chunks.length === 0) {
      setError("Type the narration first.");
      return;
    }
    if (!canSpeak(lang)) {
      setError("No offline voice for that language yet.");
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    setProgress(0);
    useEditorStore.getState().setPlaying(false);
    try {
      const parts: Float32Array[] = [];
      let rate = 16000;
      for (let i = 0; i < chunks.length; i++) {
        setStatus(`Speaking ${i + 1}/${chunks.length}`);
        const res = await synthesize(chunks[i], {
          lang,
          onStatus: (m, p) => {
            setStatus(m);
            if (typeof p === "number") {
              setProgress((i + p) / chunks.length);
            }
          },
        });
        // Decode the WAV we just encoded so every chunk shares one sample rate.
        ctx ??= new AudioContext();
        const decoded = await ctx.decodeAudioData(await res.blob.arrayBuffer());
        rate = decoded.sampleRate;
        parts.push(decoded.getChannelData(0).slice());
        setProgress((i + 1) / chunks.length);
      }
      const joined = joinWithGap(parts, rate);
      const blob = float32ToWav(joined, rate);
      const url = URL.createObjectURL(blob);
      const duration = joined.length / rate;
      useEditorStore.getState().addAudio(
        {
          id: `tts-${Date.now()}`,
          name: `Narration · ${LANGS[lang]?.label ?? lang}`,
          url,
          duration,
        },
        { start: useEditorStore.getState().playhead }
      );
      setMsg(`Added ${duration.toFixed(1)}s of narration at the playhead.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate speech.");
    } finally {
      setBusy(false);
      setStatus("");
      setProgress(null);
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Voice</p>
        <span className="text-[10px] uppercase text-neutral-500">on-device</span>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Type a script — it is spoken by a local voice model and dropped at the playhead."
        className="mt-2 w-full resize-y rounded bg-neutral-800 px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-cyan-500/50"
      />
      <div className="mt-1 flex gap-1">
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          className="min-w-0 flex-1 rounded bg-neutral-800 px-1.5 py-1 text-xs"
        >
          {LANG_ORDER.filter((c) => canSpeak(c)).map((c) => (
            <option key={c} value={c}>
              {LANGS[c].label}
            </option>
          ))}
        </select>
        <button
          onClick={generate}
          disabled={busy}
          className="rounded bg-cyan-500/15 px-2 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40"
        >
          {busy ? "Speaking…" : "Narrate"}
          {ready && (
            <span className="ml-1 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
              • Ready offline
            </span>
          )}
        </button>
        <button
          onClick={previewBrowserVoice}
          title="Hear the script instantly with your browser's voice (nothing is added to the timeline)"
          className="rounded bg-neutral-800 px-2 py-1 text-xs font-semibold text-neutral-200 hover:bg-neutral-700"
        >
          {previewing ? "■ Stop" : "▶ Browser voice"}
        </button>
      </div>
      {busy && (
        <div className="mt-2 h-1 overflow-hidden rounded bg-neutral-800">
          <div
            className="h-full bg-cyan-400 transition-all"
            style={{ width: `${Math.max(4, Math.round((progress ?? 0) * 100))}%` }}
          />
        </div>
      )}
      {status && <p className="mt-1 text-[11px] text-neutral-500">{status}</p>}
      {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
      {msg && <p className="mt-1 text-[11px] text-neutral-500">{msg}</p>}
      <p className="mt-1 text-[10px] leading-snug text-neutral-600">
        MMS voices run in your browser — the model downloads once per language and
        then works offline. Long scripts are split into sentences.
      </p>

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
