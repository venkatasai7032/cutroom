"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { detectBeats } from "../../engine/beats";
import {
  outputLocalAtSource,
  segDur,
  totalDuration,
} from "../../lib/timeline";
import { TRANSITIONS } from "../../lib/transition";
import type { TransitionType } from "../../store/editorStore";

export default function BeatTools() {
  const [open, setOpen] = useState(false);
  const [sourceId, setSourceId] = useState("");
  const [sensitivity, setSensitivity] = useState(55);
  const [stride, setStride] = useState(2);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [addTransition, setAddTransition] = useState(true);
  const [transitionType, setTransitionType] = useState<TransitionType>("zoom-in");

  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const audio = useEditorStore((s) => s.audio);
  const audioClips = useEditorStore((s) => s.audioClips);
  const cutAtTimes = useEditorStore((s) => s.cutAtTimes);
  const setTransition = useEditorStore((s) => s.setTransition);
  const beats = useProjectStore((s) => s.beats);
  const bpm = useProjectStore((s) => s.bpm);
  const beatSnap = useProjectStore((s) => s.beatSnap);
  const setBeats = useProjectStore((s) => s.setBeats);
  const clearBeats = useProjectStore((s) => s.clearBeats);
  const setBeatSnap = useProjectStore((s) => s.setBeatSnap);

  const total = totalDuration(timeline);

  const musicOptions = audio
    .map((a) => {
      const clip = audioClips.find((c) => c.id === a.audioId);
      if (!clip) return null;
      return {
        id: `a:${a.id}`,
        label: `♪ ${clip.name}`,
        url: clip.url,
        kind: "audio" as const,
        item: a,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const videoOptions = clips
    .filter((c) => timeline.some((s) => s.clipId === c.id))
    .map((c) => ({
      id: `v:${c.id}`,
      label: `Video · ${c.name}`,
      url: c.url,
      kind: "video" as const,
      clipId: c.id,
    }));

  const options = [...musicOptions, ...videoOptions];
  const source = options.find((o) => o.id === sourceId) ?? options[0];

  async function run() {
    if (!source) return;
    setBusy(true);
    setError("");
    setStatus("");
    useEditorStore.getState().setPlaying(false);
    try {
      const res = await detectBeats(source.url, {
        sensitivity,
        onStatus: setStatus,
      });
      let times: number[] = [];
      if (source.kind === "audio") {
        const item = source.item;
        times = res.beats
          .filter(
            (b) => b >= item.offset - 0.01 && b <= item.offset + item.duration + 0.01
          )
          .map((b) => item.start + Math.max(0, b - item.offset))
          .filter((t) => t >= 0 && t <= total + 0.05);
      } else {
        let acc = 0;
        for (const seg of timeline) {
          const dur = segDur(seg);
          if (seg.clipId === source.clipId) {
            for (const b of res.beats) {
              if (b >= seg.start && b <= seg.end) {
                times.push(acc + outputLocalAtSource(seg, b));
              }
            }
          }
          acc += dur;
        }
      }
      times = [...new Set(times.map((t) => Math.round(t * 100) / 100))].sort(
        (a, b) => a - b
      );
      if (times.length < 2) {
        setError(
          "No clear rhythm found. Try a louder music track or raise the sensitivity."
        );
        return;
      }
      setBeats(times, res.bpm);
      setStatus(
        `${times.length} beats detected${res.bpm ? ` · ${res.bpm} BPM` : ""}`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function cutToBeat() {
    if (beats.length < 2) return;
    const chosen = beats.filter((_, i) => i % stride === 0);
    cutAtTimes(chosen);
    if (addTransition) {
      // Every piece after the first gets the chosen transition into it.
      useEditorStore.getState().timeline.forEach((seg, i) => {
        if (i > 0) setTransition(seg.id, { type: transitionType, duration: 0.3 });
      });
    }
    setStatus(
      `Cut the timeline into ${chosen.length + 1} beat sized pieces` +
        (addTransition ? ` with ${transitionType} on each cut` : ""),
    );
  }

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:text-amber-300"
      >
        <span>Beat sync</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-neutral-800 p-3 text-sm">
          {options.length === 0 ? (
            <p className="text-xs text-neutral-500">
              Add music (or import a video with sound) to detect a rhythm.
            </p>
          ) : (
            <>
              <div>
                <p className="mb-1 text-neutral-500">Listen to</p>
                <select
                  value={source?.id ?? ""}
                  disabled={busy}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm"
                >
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <p className="mb-1 flex justify-between text-neutral-500">
                  <span>Sensitivity</span>
                  <span>{sensitivity}%</span>
                </p>
                <input
                  type="range"
                  min={10}
                  max={90}
                  step={1}
                  value={sensitivity}
                  disabled={busy}
                  onChange={(e) => setSensitivity(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
              <button
                onClick={run}
                disabled={busy}
                className={`w-full rounded px-3 py-1.5 font-semibold ${
                  busy
                    ? "bg-neutral-800 text-neutral-500"
                    : "bg-amber-400 text-black hover:bg-amber-300"
                }`}
              >
                {busy ? "Listening..." : "Detect beats"}
              </button>
              {status && <p className="text-xs text-amber-300">{status}</p>}
              {error && <p className="text-xs text-red-400">{error}</p>}
            </>
          )}

          {beats.length > 0 && (
            <>
              <div className="flex items-center justify-between rounded bg-neutral-900 px-2 py-1.5 text-xs">
                <span className="text-neutral-400">
                  {beats.length} markers{bpm > 0 ? ` · ${bpm} BPM` : ""}
                </span>
                <button
                  onClick={clearBeats}
                  className="text-neutral-400 hover:text-red-400"
                >
                  Clear
                </button>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={beatSnap}
                  onChange={(e) => setBeatSnap(e.target.checked)}
                  className="accent-amber-400"
                />
                <span>Snap edits to beats</span>
              </label>
              <div>
                <p className="mb-1 flex justify-between text-neutral-500">
                  <span>Cut video to beat</span>
                  <span>every {stride}</span>
                </p>
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 4, 8].map((n) => (
                    <button
                      key={n}
                      onClick={() => setStride(n)}
                      className={`rounded px-1 py-1 text-xs ${
                        stride === n
                          ? "bg-amber-400 text-black"
                          : "bg-white/[0.06] hover:bg-white/[0.1]"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={addTransition}
                      onChange={(e) => setAddTransition(e.target.checked)}
                      className="accent-amber-400"
                    />
                    <span>Transition on each cut</span>
                  </label>
                  <select
                    value={transitionType}
                    disabled={!addTransition}
                    onChange={(e) => setTransitionType(e.target.value as TransitionType)}
                    className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-1.5 py-1 disabled:opacity-40"
                  >
                    {TRANSITIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={cutToBeat}
                  className="mt-2 w-full rounded bg-neutral-800 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-700"
                >
                  Cut timeline at beats
                </button>
                <p className="mt-1 text-[11px] leading-snug text-neutral-500">
                  Splits your video on every beat so cuts land on the music. Use
                  Undo to go back.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
