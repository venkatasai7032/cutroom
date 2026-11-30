"use client";

import { useEffect, useRef, useState } from "react";
import { formatClock, pickMimeType } from "../../lib/recorder";
import { useEditorStore } from "../../store/editorStore";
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
  const startedAt = useRef(0);
  const [mode, setMode] = useState<Mode | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!mode) return;
    const timer = window.setInterval(
      () => setSeconds((performance.now() - startedAt.current) / 1000),
      250
    );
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

      startedAt.current = performance.now();
      rec.start(1000);
      setMode(kind);
      setSeconds(0);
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

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "🎥 రికార్డ్ చేయండి" : "🎥 Record"}
      </summary>
      <div className="mt-2 space-y-1.5">
        {mode ? (
          <>
            <video
              ref={liveRef}
              playsInline
              muted
              className="h-28 w-full rounded bg-black object-contain"
            />
            <p className="text-center text-[11px] text-red-300">
              ● {formatClock(seconds)} — {te ? "రికార్డ్ అవుతోంది" : "recording"}
            </p>
            <button
              onClick={stop}
              className="w-full rounded bg-red-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-red-500"
            >
              {te ? "ఆపి జోడించండి" : "Stop and add"}
            </button>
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
