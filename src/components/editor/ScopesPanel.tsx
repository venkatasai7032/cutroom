"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { combineBalance, histograms, waveform } from "../../lib/scopes";
import { useEditorStore } from "../../store/editorStore";

const W = 128;
const H = 72;

function pathFor(values: number[], peak: number, w: number, h: number): string {
  const step = w / Math.max(1, values.length - 1);
  const max = Math.max(1, peak);
  return values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`)
    .join(" ");
}

/**
 * Waveform, RGB histogram and a white-balance eyedropper, sampled straight from
 * the preview video a few times a second.
 */
export default function ScopesPanel({
  videoRef,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  const [openScopes, setOpenScopes] = useState(false);
  const [picking, setPicking] = useState(false);
  const [frame, setFrame] = useState<{
    luma: number[];
    r: number[];
    g: number[];
    b: number[];
    peak: number;
    wave: { avg: number; min: number; max: number }[];
  } | null>(null);
  const [message, setMessage] = useState("");
  const scratch = useRef<HTMLCanvasElement | null>(null);
  // The clip under the playhead, or the selected one.
  const seg = useEditorStore((s) => {
    const selected = s.timeline.find((x) => x.id === s.selectedSegmentIds[0]);
    if (selected) return selected;
    let at = 0;
    for (const x of s.timeline) {
      const out = (x.end - x.start) / Math.max(0.0625, x.speed ?? 1);
      if (s.playhead >= at && s.playhead < at + out) return x;
      at += out;
    }
    return null;
  });
  const setFx = useEditorStore((s) => s.setFx);
  const beginEdit = useEditorStore((s) => s.beginEdit);

  const grab = (): ImageData | null => {
    const v = videoRef.current;
    if (!v || v.readyState < 2 || !v.videoWidth) return null;
    if (!scratch.current) scratch.current = document.createElement("canvas");
    const c = scratch.current;
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    try {
      ctx.drawImage(v, 0, 0, W, H);
      return ctx.getImageData(0, 0, W, H);
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!openScopes) return;
    let alive = true;
    const tick = () => {
      const img = grab();
      if (!img || !alive) return;
      const h = histograms(img.data, 32);
      setFrame({
        luma: h.luma,
        r: h.r,
        g: h.g,
        b: h.b,
        peak: h.peak,
        wave: waveform(img.data, W, H, 32).columns,
      });
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openScopes, videoRef]);

  useEffect(() => {
    if (!picking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPicking(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picking]);

  const pick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!picking) return;
    const v = videoRef.current;
    if (!v) return;
    const rect = v.getBoundingClientRect();
    const scale = Math.min(rect.width / v.videoWidth, rect.height / v.videoHeight);
    const dispW = v.videoWidth * scale;
    const dispH = v.videoHeight * scale;
    const x = (e.clientX - rect.left - (rect.width - dispW) / 2) / scale;
    const y = (e.clientY - rect.top - (rect.height - dispH) / 2) / scale;
    if (x < 0 || y < 0 || x >= v.videoWidth || y >= v.videoHeight) return;
    if (!scratch.current) scratch.current = document.createElement("canvas");
    const c = scratch.current;
    c.width = 1;
    c.height = 1;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    try {
      ctx.drawImage(v, x, y, 1, 1, 0, 0, 1, 1);
      const px = ctx.getImageData(0, 0, 1, 1).data;
      const picked = { r: px[0] ?? 128, g: px[1] ?? 128, b: px[2] ?? 128 };
      if (!seg) {
        setMessage("Select a clip first.");
        setPicking(false);
        return;
      }
      const balance = combineBalance(seg.fx ?? {}, picked);
      beginEdit();
      setFx(seg.id, balance);
      setMessage(
        `White balance temperature ${balance.temperature >= 0 ? "+" : ""}${balance.temperature}, tint ${balance.tint >= 0 ? "+" : ""}${balance.tint}`
      );
    } catch {
      setMessage("Could not read that pixel.");
    }
    setPicking(false);
  };

  const wavePaths = useMemo(() => {
    if (!frame) return null;
    const avg = frame.wave.map((c) => c.avg);
    const max = frame.wave.map((c) => c.max - c.min);
    const w = 128;
    const h = 48;
    return {
      avg: pathFor(avg, 1, w, h),
      spread: pathFor(max, Math.max(...max, 0.01), w, h),
      w,
      h,
    };
  }, [frame]);

  return (
    <>
      <div className="absolute right-1 top-1 z-40 flex gap-1">
        <button
          onClick={() => setOpenScopes((v) => !v)}
          className={`rounded px-1.5 py-0.5 text-[10px] ${
            openScopes ? "bg-cyan-500 text-neutral-950" : "bg-black/60 text-neutral-300"
          }`}
          title="Waveform and histogram"
        >
          Scopes
        </button>
        <button
          onClick={() => {
            setPicking((v) => !v);
            setMessage("");
          }}
          className={`rounded px-1.5 py-0.5 text-[10px] ${
            picking ? "bg-cyan-500 text-neutral-950" : "bg-black/60 text-neutral-300"
          }`}
          title="Click something neutral to fix white balance"
        >
          WB
        </button>
      </div>

      {openScopes && (
        <div className="pointer-events-none absolute bottom-1 left-1 z-30 w-40 rounded bg-black/75 p-1.5 text-[9px] text-neutral-300">
          {frame && wavePaths ? (
            <>
              <svg viewBox={`0 0 ${wavePaths.w} ${wavePaths.h}`} className="w-full">
                <rect width={wavePaths.w} height={wavePaths.h} fill="#0a0a0a" />
                <path d={wavePaths.spread} fill="#22d3ee" opacity="0.25" stroke="none" />
                <path d={wavePaths.avg} fill="none" stroke="#22d3ee" strokeWidth="1" />
              </svg>
              <svg viewBox="0 0 128 32" className="mt-1 w-full">
                <rect width="128" height="32" fill="#0a0a0a" />
                <path d={pathFor(frame.r, frame.peak, 128, 32)} fill="none" stroke="#f87171" strokeWidth="1" />
                <path d={pathFor(frame.g, frame.peak, 128, 32)} fill="none" stroke="#4ade80" strokeWidth="1" />
                <path d={pathFor(frame.b, frame.peak, 128, 32)} fill="none" stroke="#60a5fa" strokeWidth="1" />
              </svg>
            </>
          ) : (
            <p className="py-4 text-center text-neutral-500">Waiting for a frame…</p>
          )}
        </div>
      )}

      {picking && (
        <p className="pointer-events-none absolute left-1/2 top-2 z-40 -translate-x-1/2 rounded bg-cyan-500 px-2 py-0.5 text-[10px] font-semibold text-neutral-950">
          Click a neutral (white/grey) area
        </p>
      )}
      {message && (
        <p className="pointer-events-none absolute bottom-1 right-1 z-40 max-w-[60%] rounded bg-black/80 px-1.5 py-0.5 text-[10px] text-cyan-200">
          {message}
        </p>
      )}

      {picking && (
        <div
          className="absolute inset-0 z-30 cursor-crosshair"
          onMouseDown={pick}
          role="presentation"
        />
      )}
    </>
  );
}
