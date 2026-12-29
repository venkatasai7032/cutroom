"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useEditorStore, type SpeedKey } from "../../store/editorStore";
import { segDur } from "../../lib/timeline";
import {
  SPEED_PRESETS,
  normalizeKeys,
  speedAt,
  type SpeedEase,
} from "../../lib/speed";
import { beatRampFor } from "../../lib/beatRamp";
import { useProjectStore } from "../../store/projectStore";
import { segStartOf } from "../../lib/xform";

const W = 260;
const H = 96;
const PAD = 8;
const V_MIN = 0.1;
const V_MAX = 8;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const logMin = Math.log(V_MIN);
const logRange = Math.log(V_MAX) - logMin;

const yFor = (v: number) =>
  H - PAD - ((Math.log(clamp(v, V_MIN, V_MAX)) - logMin) / logRange) * (H - PAD * 2);
const vFor = (y: number) =>
  Math.exp(logMin + (1 - clamp(y, 0, H) / H) * logRange);

const GRID = [0.25, 0.5, 1, 2, 4];

export default function SpeedControls({ segId }: { segId: string }) {
  const seg = useEditorStore((s) => s.timeline.find((x) => x.id === segId));
  const setSpeed = useEditorStore((s) => s.setSpeed);
  const setSpeedKeys = useEditorStore((s) => s.setSpeedKeys);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const svgRef = useRef<SVGSVGElement>(null);
  const beats = useProjectStore((s) => s.beats);
  const draftRef = useRef<SpeedKey[] | null>(null);
  const [draft, setDraft] = useState<SpeedKey[] | null>(null);

  if (!seg) return null;
  const keys =
    draft ?? normalizeKeys(seg.speedKeys) ?? [
      { p: 0, v: seg.speed ?? 1 },
      { p: 1, v: seg.speed ?? 1 },
    ];
  const ramped = (draft ?? normalizeKeys(seg.speedKeys)) !== null;
  const duration = segDur(seg);
  const srcDuration = seg.end - seg.start;
  const btn =
    "rounded-lg bg-white/[0.06] px-1 py-1 text-xs hover:bg-white/[0.1]";

  function pointFrom(e: { clientX: number; clientY: number }) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { p: 0, v: 1 };
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
    return { p: clamp(x / W, 0, 1), v: clamp(vFor(y), V_MIN, V_MAX) };
  }

  function commit(next: SpeedKey[]) {
    draftRef.current = next;
    setDraft(next);
    setSpeedKeys(segId, next);
  }

  function startDrag(index: number, e: ReactPointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    beginEdit();
    const start = (draft ?? keys).map((k) => ({ ...k }));
    draftRef.current = start;
    setDraft(start);
    const move = (ev: PointerEvent) => {
      const base = draftRef.current;
      if (!base) return;
      const pt = pointFrom(ev);
      const next = base.map((k) => ({ ...k }));
      const isFirst = index === 0;
      const isLast = index === base.length - 1;
      if (isFirst) {
        next[index] = { p: 0, v: pt.v };
      } else if (isLast) {
        next[index] = { p: 1, v: pt.v };
      } else {
        const lo = base[index - 1].p + 0.02;
        const hi = base[index + 1].p - 0.02;
        next[index] = { p: clamp(pt.p, lo, hi), v: pt.v };
      }
      commit(next);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setDraft(null);
      draftRef.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function addPoint(e: { clientX: number; clientY: number }) {
    if (keys.length >= 8) return;
    const pt = pointFrom(e);
    const next = [...keys, { p: pt.p, v: pt.v }].sort((a, b) => a.p - b.p);
    beginEdit();
    commit(next);
  }

  function removePoint(index: number) {
    if (index === 0 || index === keys.length - 1) return;
    beginEdit();
    const next = keys.filter((_, i) => i !== index);
    setDraft(null);
    setSpeedKeys(segId, next.length >= 2 ? next : undefined);
  }

  const samples = Array.from({ length: 61 }, (_, i) => {
    const p = i / 60;
    return `${(p * W).toFixed(1)},${yFor(speedAt(keys, p)).toFixed(1)}`;
  });

  function matchBeat() {
    if (!seg) return;
    const timeline = useEditorStore.getState().timeline;
    const start = segStartOf(timeline, seg.id);
    const res = beatRampFor(seg.end - seg.start, start, beats);
    if (!res) return;
    beginEdit();
    setDraft(null);
    setSpeedKeys(seg.id, res.keys);
  }

  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3">
      <div>
        <p className="font-semibold">Speed</p>
        {beats.length > 0 && (
          <button
            onClick={matchBeat}
            className="mt-1 w-full rounded bg-amber-400/20 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/30"
            title="Ease the speed so this clip ends exactly on the next beat"
          >
            ⏱ Match next beat ({beats.length} beats)
          </button>
        )}
        <div className="mt-1 grid grid-cols-5 gap-1">
          {[0.5, 1, 1.5, 2, 3].map((v) => (
            <button
              key={v}
              onClick={() => {
                beginEdit();
                setSpeedKeys(seg.id, undefined);
                setSpeed(seg.id, v);
              }}
              className={`rounded px-1 py-1 text-xs ${
                !ramped && (seg.speed ?? 1) === v
                  ? "bg-cyan-400 text-black"
                  : "bg-white/[0.06] hover:bg-white/[0.1]"
              }`}
            >
              {v}x
            </button>
          ))}
        </div>
        {!ramped && (
          <input
            type="range"
            min={0.25}
            max={4}
            step={0.05}
            value={seg.speed ?? 1}
            onPointerDown={beginEdit}
            onChange={(e) => setSpeed(seg.id, Number(e.target.value))}
            className="mt-2 w-full accent-cyan-400"
          />
        )}
      </div>

      <div className="rounded-xl border border-white/10 p-2">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-semibold">Speed ramp</span>
          <span className="font-mono text-[11px] text-neutral-400">
            {duration.toFixed(2)}s / {srcDuration.toFixed(2)}s
          </span>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-24 w-full touch-none rounded bg-neutral-900"
          onDoubleClick={(e) => addPoint(e)}
        >
          {GRID.map((g) => (
            <g key={g}>
              <line
                x1={0}
                x2={W}
                y1={yFor(g)}
                y2={yFor(g)}
                stroke="#262626"
                strokeWidth={1}
              />
              <text
                x={3}
                y={yFor(g) - 2}
                fill="#525252"
                fontSize={7}
                fontFamily="monospace"
              >
                {g}x
              </text>
            </g>
          ))}
          <polygon
            points={`0,${H} ${samples.join(" ")} ${W},${H}`}
            fill="rgba(34,211,238,0.12)"
          />
          <polyline
            points={samples.join(" ")}
            fill="none"
            stroke="#22d3ee"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          {keys.map((k, i) => (
            <g key={i}>
              <circle
                cx={k.p * W}
                cy={yFor(k.v)}
                r={5}
                fill={i === 0 || i === keys.length - 1 ? "#22d3ee" : "#0e7490"}
                stroke="#e5e5e5"
                strokeWidth={1}
                onPointerDown={(e) => startDrag(i, e)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  removePoint(i);
                }}
                style={{ cursor: "grab" }}
              />
            </g>
          ))}
        </svg>
        <div className="mt-1 flex items-center justify-between text-[10px] text-neutral-500">
          <span>Drag points · double-click to add</span>
          <span>{ramped ? "ramp on" : "constant"}</span>
        </div>

        <div className="mt-1 grid grid-cols-4 gap-1">
          {(["linear", "smooth", "in", "out"] as SpeedEase[]).map((e) => {
            const active = ramped && keys[0]?.ease === e;
            return (
              <button
                key={e}
                disabled={!ramped}
                onClick={() => {
                  beginEdit();
                  setSpeedKeys(
                    segId,
                    keys.map((k) => ({ ...k, ease: e }))
                  );
                }}
                className={`rounded px-1 py-1 text-[10px] ${
                  active
                    ? "bg-cyan-400 text-black"
                    : "bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-40"
                }`}
                title="Speed curve between keys"
              >
                {e === "in" ? "ease in" : e === "out" ? "ease out" : e}
              </button>
            );
          })}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1">
          {SPEED_PRESETS.filter((p) => p.keys.length > 0).map((p) => (
            <button
              key={p.id}
              onClick={() => {
                beginEdit();
                setDraft(null);
                setSpeedKeys(
                  seg.id,
                  p.keys.map((k) => ({ ...k }))
                );
              }}
              className={btn}
            >
              {p.label}
            </button>
          ))}
        </div>
        {ramped && (
          <button
            onClick={() => {
              beginEdit();
              setSpeedKeys(seg.id, undefined);
              setDraft(null);
            }}
            className="mt-1 w-full rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-300 hover:border-cyan-400"
          >
            Remove ramp
          </button>
        )}
      </div>
    </div>
  );
}
