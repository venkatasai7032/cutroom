"use client";

import { useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { VOLUME_PRESETS, presetKeys } from "../../lib/volumePresets";
import { useUiStore } from "../../store/uiStore";
import {
  addVolumeKey,
  curvePath,
  gainAt,
  moveVolumeKey,
  nearestKey,
  normalizeVolumeKeys,
  removeVolumeKey,
  type VolumeKey,
} from "../../lib/volumeCurve";

/**
 * Draw the level straight onto the clip: drag anywhere to add a point, drag a
 * point to move it, double-click it to delete. Works with the same values the
 * preview and the export use, so what you draw is what you hear.
 */
export default function VolumeCurveEditor({ segId }: { segId: string }) {
  const seg = useEditorStore((s) => s.timeline.find((x) => x.id === segId));
  const setVolumeKeys = useEditorStore((s) => s.setVolumeKeys);
  const setVolumeKeysAll = useEditorStore((s) => s.setVolumeKeysAll);
  const te = useUiStore((s) => s.lang) === "te";
  const box = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<number | null>(null);

  if (!seg) return null;
  const keys = normalizeVolumeKeys(seg.volumeKeys);
  const level = seg.volume ?? 1;

  const point = (e: { clientX: number; clientY: number }) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return { u: 0, gain: 1 };
    return {
      u: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      gain: Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)),
    };
  };

  return (
    <div>
      <p className="mb-1 flex items-center justify-between text-[11px] text-neutral-500">
        <span>Volume line</span>
        <span className="flex items-center gap-1">
          <span className="font-mono text-[10px]">
            {keys?.length ? `${keys.length} points` : "flat"}
          </span>
          {keys && (
            <button
              onClick={() => setVolumeKeys(segId, undefined)}
              className="rounded bg-neutral-800 px-1 text-[10px] hover:bg-neutral-700"
              title="Back to a flat level"
            >
              ✕
            </button>
          )}
        </span>
      </p>
      <svg
        ref={box}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-16 w-full cursor-crosshair touch-none rounded border border-neutral-800 bg-neutral-950"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const { u, gain } = point(e);
          const hit = nearestKey(keys, u);
          if (hit >= 0 && keys && Math.abs(keys[hit].u - u) < 0.06) {
            setDrag(hit);
          } else {
            const next = addVolumeKey(keys, u, gain);
            setVolumeKeys(segId, next);
            setDrag(nearestKey(next, u));
          }
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag === null) return;
          const { u, gain } = point(e);
          const next = moveVolumeKey(keys, drag, u, gain);
          setVolumeKeys(segId, next);
          setDrag(nearestKey(next, u));
        }}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onDoubleClick={(e) => {
          const { u } = point(e);
          const hit = nearestKey(keys, u);
          if (hit >= 0) setVolumeKeys(segId, removeVolumeKey(keys, hit));
        }}
      >
        <line x1="0" y1="50" x2="100" y2="50" stroke="#27272a" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path
          d={curvePath(keys, level)}
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        {(keys ?? []).map((k: VolumeKey, i) => (
          <circle
            key={`${k.u}-${i}`}
            cx={k.u * 100}
            cy={(1 - k.gain) * 100}
            r={drag === i ? 3.5 : 2.5}
            fill={drag === i ? "#f0abfc" : "#22d3ee"}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap gap-1">
        {VOLUME_PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => setVolumeKeys(segId, presetKeys(p.id))}
            className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] hover:bg-neutral-700"
          >
            {te ? p.labelTe : p.label}
          </button>
        ))}
        <button
          onClick={() => setVolumeKeysAll(keys)}
          className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/30"
          title="Put this shape on every clip"
        >
          {te ? "⇄ అన్ని క్లిప్‌లకి" : "⇄ All clips"}
        </button>
      </div>
      <p className="mt-0.5 text-[10px] leading-snug text-neutral-500">
        Drag to add · double-click a point to remove · level{" "}
        {Math.round(gainAt(keys, 0, level) * 100)}%
      </p>
    </div>
  );
}
