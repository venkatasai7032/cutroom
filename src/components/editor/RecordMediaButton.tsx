"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatClock, pickMimeType } from "../../lib/recorder";
import { useEditorStore } from "../../store/editorStore";
import { styleLatestSegment } from "../../engine/recipes";
import { useUiStore } from "../../store/uiStore";

type Mode = "camera" | "screen";

/** Records from the camera or the screen straight into the media panel. */
export default function RecordMediaButton() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const liveRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const elapsed = useRef(0);
  const lastTick = useRef(0);
  const pausedRef = useRef(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [script, setScript] = useState("");
  const [speed, setSpeed] = useState(3);
  const [size, setSize] = useState(18);

  // The script is loaded the first time the panel opens (no SSR mismatch).
  const [hydrated, setHydrated] = useState(false);
  function hydrateScript() {
    if (hydrated) return;
    setHydrated(true);
    try {
      const raw = localStorage.getItem("cutroom-teleprompter");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { script?: string; speed?: number; size?: number };
      if (typeof parsed.script === "string") setScript(parsed.script);
      if (typeof parsed.speed === "number") setSpeed(parsed.speed);
      if (typeof parsed.size === "number") setSize(parsed.size);
    } catch {
      // storage is optional
    }
  }

  useEffect(() => {
    try {
      localStorage.setItem("cutroom-teleprompter", JSON.stringify({ script, speed, size }));
    } catch {
      // storage is optional
    }
  }, [script, speed, size]);

  const scrollOffset = useMemo(() => seconds * speed * 12, [seconds, speed]);

  useEffect(() => {
    if (!mode) return;
    lastTick.current = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (!pausedRef.current) {
        elapsed.current += (now - lastTick.current) / 1000;
        setSeconds(elapsed.current);
      }
      lastTick.current = now;
    }, 200);
    return () => window.clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    };
  }, []);

  function cleanup() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
    chunksRef.current = [];
    setMode(null);
    setSeconds(0);
    setCountdown(0);
    setPaused(false);
    pausedRef.current = false;
    elapsed.current = 0;
  }

  async function start(kind: Mode) {
    if (busy || mode) return;
    setBusy(true);
    setMsg("");
    try {
      const mimeType = pickMimeType();
      if (!mimeType) throw new Error("This browser cannot record video.");
      if (!navigator.mediaDevices) throw new Error("Recording is not available here.");

      const stream =
        kind === "camera"
          ? await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
              audio: true,
            })
          : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });

      streamRef.current = stream;
      if (liveRef.current) {
        liveRef.current.srcObject = stream;
        liveRef.current.muted = true;
        void liveRef.current.play().catch(() => undefined);
      }

      const rec = new MediaRecorder(stream, { mimeType });
      recorderRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType.split(";")[0] });
        const url = URL.createObjectURL(blob);
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => {
          const duration = Number.isFinite(v.duration) ? v.duration : 0;
          if (duration > 0.1) {
            useEditorStore.getState().addClip({
              id: crypto.randomUUID(),
              name: `${kind === "camera" ? "Camera" : "Screen"} ${new Date()
                .toISOString()
                .slice(11, 19)}.${mimeType.includes("mp4") ? "mp4" : "webm"}`,
              url,
              width: v.videoWidth || 1280,
              height: v.videoHeight || 720,
              duration,
            });
            styleLatestSegment();
            setMsg(
              te
                ? `రికార్డింగ్ ${formatClock(duration)} జోడించబడింది.`
                : `Recorded ${formatClock(duration)} and added to the timeline.`
            );
          } else {
            setMsg(te ? "చాలా చిన్న రికార్డింగ్." : "That recording was too short to use.");
          }
        };
        v.onerror = () => setMsg(te ? "రికార్డింగ్ చదవలేకపోయాం." : "Could not read the recording.");
        v.src = url;
        cleanup();
      };

      // Stop automatically when the user ends a screen share from the browser.
      for (const track of stream.getVideoTracks()) {
        track.onended = () => {
          if (recorderRef.current?.state === "recording") recorderRef.current.stop();
        };
      }

      // Count the user in so the first line is never clipped.
      for (let i = 3; i > 0; i--) {
        setCountdown(i);
        await new Promise((r) => window.setTimeout(r, 800));
      }
      setCountdown(0);
      elapsed.current = 0;
      setSeconds(0);
      rec.start(1000);
      setMode(kind);
    } catch (e) {
      cleanup();
      setMsg(
        e instanceof Error
          ? e.message
          : te
            ? "రికార్డింగ్ ప్రారంభం కాలేదు."
            : "Could not start recording."
      );
    } finally {
      setBusy(false);
    }
  }

  function stop() {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    else cleanup();
  }

  function togglePause() {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === "recording") {
      rec.pause();
      pausedRef.current = true;
      setPaused(true);
    } else if (rec.state === "paused") {
      rec.resume();
      pausedRef.current = false;
      setPaused(false);
    }
  }

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "🎥 రికార్డ్ చేయండి" : "🎥 Record"}
      </summary>
      <div className="mt-2 space-y-1.5">
        {mode ? (
          <>
            <div className="relative overflow-hidden rounded bg-black">
              <video
                ref={liveRef}
                playsInline
                muted
                className="h-32 w-full object-contain"
              />
              {countdown > 0 && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40 text-4xl font-black text-white">
                  {countdown}
                </span>
              )}
              {script.trim() && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div
                    className="absolute inset-x-0 px-2 text-center font-semibold leading-snug text-white"
                    style={{
                      fontSize: `${size}px`,
                      textShadow: "0 2px 6px rgba(0,0,0,0.9)",
                      transform: `translateY(calc(100% - ${scrollOffset}px))`,
                      transition: "transform 200ms linear",
                    }}
                  >
                    {script}
                  </div>
                </div>
              )}
            </div>
            <p className="text-center text-[11px] text-red-300">
              {paused ? "❚❚" : "●"} {formatClock(seconds)} —{" "}
              {paused
                ? te
                  ? "పాజ్ అయింది"
                  : "paused"
                : te
                  ? "రికార్డ్ అవుతోంది"
                  : "recording"}
            </p>
            <div className="flex gap-1">
              <button
                onClick={togglePause}
                className="flex-1 rounded bg-neutral-800 px-2 py-1.5 text-[11px] font-semibold hover:bg-neutral-700"
              >
                {paused ? (te ? "కొనసాగించు" : "Resume") : te ? "పాజ్" : "Pause"}
              </button>
              <button
                onClick={stop}
                className="flex-1 rounded bg-red-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-red-500"
              >
                {te ? "ఆపి జోడించండి" : "Stop and add"}
              </button>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => void start("camera")}
              disabled={busy}
              className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
            >
              {te ? "కెమెరా" : "Camera"}
            </button>
            <button
              onClick={() => void start("screen")}
              disabled={busy}
              className="rounded bg-neutral-800 px-2 py-1.5 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
            >
              {te ? "స్క్రీన్" : "Screen"}
            </button>
          </div>
        )}
        {!mode && (
          <details
            className="rounded border border-neutral-800 p-1.5"
            onToggle={hydrateScript}
          >
            <summary className="cursor-pointer text-[11px] font-semibold">
              {te ? "📜 టెలిప్రాంప్టర్" : "📜 Teleprompter"}
            </summary>
            <textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              rows={4}
              placeholder={
                te
                  ? "ఇక్కడ స్క్రిప్ట్ పేస్ట్ చేయండి — రికార్డింగ్‌లో స్క్రాల్ అవుతుంది."
                  : "Paste your script — it scrolls while you record."
              }
              className="mt-1 w-full resize-none rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-[11px] leading-snug"
            />
            <div className="mt-1 flex items-center gap-2 text-[10px] text-neutral-500">
              <label className="flex-1">
                {te ? "వేగం" : "Speed"}
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
              <label className="flex-1">
                {te ? "పరిమాణం" : "Size"}
                <input
                  type="range"
                  min={12}
                  max={30}
                  step={1}
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
            </div>
          </details>
        )}
        <p className="text-[11px] leading-snug text-neutral-500">
          {msg ||
            (te
              ? "నేరుగా కెమెరా/స్క్రీన్ నుంచి రికార్డ్ చేసి టైమ్‌లైన్‌లో జోడించండి."
              : "Capture from the camera or the screen and drop it on the timeline.")}
        </p>
      </div>
    </details>
  );
}
