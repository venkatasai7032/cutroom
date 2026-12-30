"use client";

import { useEffect, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { usePremiumStore } from "../../store/premiumStore";
import { LANG_ORDER, LANGS, canSpeak } from "../../lib/langs";
import { splitSentences, joinWithGap } from "../../lib/textChunks";
import { synthesize } from "../../engine/tts";
import { synthesizeKokoro } from "../../engine/kokoro";
import { synthesizePiperTe } from "../../engine/piper";
import {
  PIPER_TE_DEFAULT_SPEAKER,
  PIPER_TE_SAMPLE_RATE,
  PIPER_TE_SPEAKERS,
  piperTeSpeakerLabel,
} from "../../lib/piperTe";
import {
  DEFAULT_KOKORO_VOICE,
  KOKORO_CHUNK_CHARS,
  KOKORO_VOICES,
  kokoroVoiceLabel,
} from "../../lib/kokoroVoices";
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
  const [engine, setEngine] = useState<"mms" | "kokoro" | "piper-te">("mms");
  const [kVoice, setKVoice] = useState(DEFAULT_KOKORO_VOICE);
  const [kSpeed, setKSpeed] = useState(1);
  const [pSpeaker, setPSpeaker] = useState(PIPER_TE_DEFAULT_SPEAKER);
  const [pSpeed, setPSpeed] = useState(1);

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
  const kokoroConsent = useModelConsent("kokoro");
  const piperConsent = useModelConsent("piper-te");

  function pickEngine(next: "mms" | "kokoro" | "piper-te") {
    setEngine(next);
    // The browser-voice preview follows the language of the engine.
    if (next === "kokoro") setLang("en");
    if (next === "piper-te") setLang("te");
  }

  async function generatePiper() {
    const consented = await piperConsent.request();
    if (!consented) return; // user cancelled — abort cleanly
    const chunks = splitSentences(text, 220);
    if (chunks.length === 0) {
      setError("Type the narration first.");
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    setProgress(0);
    useEditorStore.getState().setPlaying(false);
    try {
      const parts: Float32Array[] = [];
      for (let i = 0; i < chunks.length; i++) {
        setStatus(`Speaking ${i + 1}/${chunks.length}`);
        const res = await synthesizePiperTe(chunks[i]!, {
          speaker: pSpeaker,
          speed: pSpeed,
          onStatus: (m, p) => {
            setStatus(m);
            if (typeof p === "number") setProgress((i + p) / chunks.length);
          },
        });
        parts.push(res.audio);
        setProgress((i + 1) / chunks.length);
      }
      const joined = joinWithGap(parts, PIPER_TE_SAMPLE_RATE);
      const blob = float32ToWav(joined, PIPER_TE_SAMPLE_RATE);
      const url = URL.createObjectURL(blob);
      const duration = joined.length / PIPER_TE_SAMPLE_RATE;
      useEditorStore.getState().addAudio(
        {
          id: `piper-te-${Date.now()}`,
          name: `Narration · Telugu Piper (${piperTeSpeakerLabel(pSpeaker)})`,
          url,
          duration,
        },
        { start: useEditorStore.getState().playhead },
      );
      setMsg(`Added ${duration.toFixed(1)}s of Telugu narration at the playhead.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate speech.");
    } finally {
      setBusy(false);
      setStatus("");
      setProgress(null);
    }
  }

  async function generateKokoro() {
    const consented = await kokoroConsent.request();
    if (!consented) return; // user cancelled — abort cleanly
    const chunks = splitSentences(text, KOKORO_CHUNK_CHARS);
    if (chunks.length === 0) {
      setError("Type the narration first.");
      return;
    }
    setBusy(true);
    setError("");
    setMsg("");
    setProgress(0);
    useEditorStore.getState().setPlaying(false);
    try {
      const parts: Float32Array[] = [];
      for (let i = 0; i < chunks.length; i++) {
        setStatus(`Speaking ${i + 1}/${chunks.length}`);
        const res = await synthesizeKokoro(chunks[i]!, {
          voice: kVoice,
          speed: kSpeed,
          onStatus: (m, p) => {
            setStatus(m);
            if (typeof p === "number") setProgress((i + p) / chunks.length);
          },
        });
        parts.push(res.audio);
        setProgress((i + 1) / chunks.length);
      }
      const voiceName =
        KOKORO_VOICES.find((v) => v.id === kVoice)?.name ?? kVoice;
      const joined = joinWithGap(parts, 24000);
      const blob = float32ToWav(joined, 24000);
      const url = URL.createObjectURL(blob);
      const duration = joined.length / 24000;
      useEditorStore.getState().addAudio(
        {
          id: `kokoro-${Date.now()}`,
          name: `Narration · ${voiceName} (Kokoro)`,
          url,
          duration,
        },
        { start: useEditorStore.getState().playhead },
      );
      setMsg(`Added ${duration.toFixed(1)}s of neural narration at the playhead.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate speech.");
    } finally {
      setBusy(false);
      setStatus("");
      setProgress(null);
    }
  }

  async function generate() {
    if (busy) return;
    if (!usePremiumStore.getState().requirePremium("voice")) return;
    if (engine === "kokoro") return generateKokoro();
    if (engine === "piper-te") return generatePiper();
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
    <div className="rounded-xl border border-white/10 p-2">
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
      <div className="mt-1.5 flex gap-1" role="tablist" aria-label="Voice engine">
        <button
          role="tab"
          aria-selected={engine === "mms"}
          onClick={() => pickEngine("mms")}
          disabled={busy}
          className={`min-h-[36px] flex-1 rounded px-1.5 py-1 text-[11px] font-semibold ${
            engine === "mms"
              ? "bg-cyan-500/20 text-cyan-200"
              : "bg-neutral-800 text-neutral-400 hover:text-neutral-200"
          } disabled:opacity-40`}
        >
          Regional voices
        </button>
        <button
          role="tab"
          aria-selected={engine === "kokoro"}
          onClick={() => pickEngine("kokoro")}
          disabled={busy}
          className={`min-h-[36px] flex-1 rounded px-1.5 py-1 text-[11px] font-semibold ${
            engine === "kokoro"
              ? "bg-cyan-500/20 text-cyan-200"
              : "bg-neutral-800 text-neutral-400 hover:text-neutral-200"
          } disabled:opacity-40`}
        >
          ✨ Neural Kokoro (EN)
          {kokoroConsent.ready && <span className="ml-1 text-cyan-300">•</span>}
        </button>
        <button
          role="tab"
          aria-selected={engine === "piper-te"}
          onClick={() => pickEngine("piper-te")}
          disabled={busy}
          className={`min-h-[36px] flex-1 rounded px-1.5 py-1 text-[11px] font-semibold ${
            engine === "piper-te"
              ? "bg-cyan-500/20 text-cyan-200"
              : "bg-neutral-800 text-neutral-400 hover:text-neutral-200"
          } disabled:opacity-40`}
        >
          తెలుగు Piper
          {piperConsent.ready && <span className="ml-1 text-cyan-300">•</span>}
        </button>
      </div>
      {engine === "kokoro" ? (
        <div className="mt-1 flex items-center gap-1">
          <select
            value={kVoice}
            onChange={(e) => setKVoice(e.target.value)}
            className="min-h-[36px] min-w-0 flex-1 rounded bg-neutral-800 px-1.5 py-1 text-xs"
            aria-label="Kokoro voice"
          >
            {(["American Female", "American Male", "British Female", "British Male"] as const).map(
              (group) => (
                <optgroup key={group} label={group}>
                  {KOKORO_VOICES.filter((v) => v.group === group).map((v) => (
                    <option key={v.id} value={v.id}>
                      {kokoroVoiceLabel(v)}
                    </option>
                  ))}
                </optgroup>
              ),
            )}
          </select>
          <label className="flex min-w-0 items-center gap-1 text-[10px] text-neutral-400">
            <input
              type="range"
              min={0.8}
              max={1.3}
              step={0.05}
              value={kSpeed}
              onChange={(e) => setKSpeed(Number(e.target.value))}
              className="w-16 accent-cyan-400"
              aria-label="Speaking speed"
            />
            {kSpeed.toFixed(2)}×
          </label>
        </div>
      ) : null}
      {engine === "piper-te" ? (
        <div className="mt-1 flex items-center gap-1">
          <select
            value={pSpeaker}
            onChange={(e) => setPSpeaker(Number(e.target.value))}
            className="min-h-[36px] min-w-0 flex-1 rounded bg-neutral-800 px-1.5 py-1 text-xs"
            aria-label="Telugu Piper voice"
          >
            {(["Female", "Male"] as const).map((group) => (
              <optgroup key={group} label={group}>
                {PIPER_TE_SPEAKERS.filter((s) => s.group === group).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <label className="flex min-w-0 items-center gap-1 text-[10px] text-neutral-400">
            <input
              type="range"
              min={0.85}
              max={1.25}
              step={0.05}
              value={pSpeed}
              onChange={(e) => setPSpeed(Number(e.target.value))}
              className="w-16 accent-cyan-400"
              aria-label="Speaking speed"
            />
            {pSpeed.toFixed(2)}×
          </label>
        </div>
      ) : null}
      <div className="mt-1 flex gap-1">
        {engine === "mms" ? (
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
        ) : null}
        <button
          onClick={generate}
          disabled={busy}
          className="rounded bg-cyan-500/15 px-2 py-1 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40"
        >
          {busy ? "Speaking…" : "Narrate"}
          {engine === "mms" ? ready && (
            <span className="ml-1 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
              • Ready offline
            </span>
          ) : engine === "kokoro" ? kokoroConsent.ready ? (
            <span className="ml-1 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
              • Ready offline
            </span>
          ) : null : piperConsent.ready ? (
            <span className="ml-1 inline-flex items-center gap-1 rounded bg-cyan-900/60 px-1.5 py-0.5 text-[10px] text-cyan-300">
              • Ready offline
            </span>
          ) : null}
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
        {engine === "kokoro"
          ? "Kokoro neural voices (American/British English) run fully on-device — the model downloads once (~95 MB) and then works offline, no internet needed. Long scripts are split into sentences."
          : engine === "piper-te"
            ? "Telugu Piper voices (39 speakers, trained on Google's Telugu dataset) run fully on-device — model + phonemizer download once (~95 MB total) and then work offline. తెలుగు script lo rayandi, English words kuda pani chesthayi."
            : "MMS voices run in your browser — the model downloads once per language and then works offline. Long scripts are split into sentences."}
      </p>

      {dialogOpen && (
        <ModelDownloadDialog
          model={model}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}
      {kokoroConsent.dialogOpen && (
        <ModelDownloadDialog
          model={kokoroConsent.model}
          onConfirm={kokoroConsent.onConfirm}
          onCancel={kokoroConsent.onCancel}
        />
      )}
      {piperConsent.dialogOpen && (
        <ModelDownloadDialog
          model={piperConsent.model}
          onConfirm={piperConsent.onConfirm}
          onCancel={piperConsent.onCancel}
        />
      )}
    </div>
  );
}
