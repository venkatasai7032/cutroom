"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { BLEND_MODES } from "../../lib/blend";
import { fmtTime, segDur, totalDuration } from "../../lib/timeline";
import FxControls from "./FxControls";
import AdjustmentControls from "./AdjustmentControls";
import MaskControls from "./MaskControls";
import AudioFxControls from "./AudioFxControls";
import TransitionControls from "./TransitionControls";
import ClipTransformControls from "./ClipTransformControls";
import OverlayVideoControls from "./OverlayVideoControls";
import KenBurnsButton from "./KenBurnsButton";
import KeyframeControls from "./KeyframeControls";
import TextAnimControls from "./TextAnimControls";
import { resolveOverlay } from "../../lib/animation";
import { monoFromUrl, findSilences } from "../../lib/silence";
import { SPEED_RAMPS, type SpeedRamp } from "../../lib/speedramp";

// Curated offline font library — all stacks resolve from system fonts, no
// downloads, no licensing issues. "Display / Meme" faces suit captions;
// language groups cover Telugu, Hindi/Devanagari and Latin scripts.
const FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Helvetica / System", value: "Helvetica, Arial, sans-serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Tahoma", value: "Tahoma, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', serif" },
  { label: "Palatino", value: "'Palatino Linotype', 'Book Antiqua', serif" },
  { label: "Garamond", value: "Garamond, 'Times New Roman', serif" },
  { label: "Impact", value: "Impact, 'Arial Black', sans-serif" },
  { label: "Arial Black", value: "'Arial Black', Arial, sans-serif" },
  { label: "Franklin Gothic", value: "'Franklin Gothic Medium', 'Arial Narrow', sans-serif" },
  { label: "Comic Sans MS", value: "'Comic Sans MS', 'Comic Neue', cursive" },
  { label: "Copperplate", value: "Copperplate, 'Copperplate Gothic Light', serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Consolas", value: "Consolas, 'Courier New', monospace" },
  { label: "Lucida Console", value: "'Lucida Console', Monaco, monospace" },
  { label: "Brush Script MT", value: "'Brush Script MT', cursive" },
  { label: "Segoe Script", value: "'Segoe Script', 'Brush Script MT', cursive" },
  { label: "Lucida Handwriting", value: "'Lucida Handwriting', 'Comic Sans MS', cursive" },
  { label: "Nirmala UI (Telugu)", value: "'Nirmala UI', sans-serif" },
  { label: "Gautami (Telugu)", value: "Gautami, 'Nirmala UI', sans-serif" },
  { label: "Noto Sans Devanagari (Hindi)", value: "'Noto Sans Devanagari', 'Nirmala UI', sans-serif" },
  { label: "Kohinoor Devanagari (Hindi)", value: "'Kohinoor Devanagari', 'Nirmala UI', sans-serif" },
];

function FadeSlider({
  labelText,
  value,
  onChange,
  onBegin,
  max = 3,
}: {
  labelText: string;
  value: number;
  onChange: (v: number) => void;
  onBegin: () => void;
  max?: number;
}) {
  return (
    <div>
      <p className="mb-1 flex justify-between text-neutral-500">
        <span>{labelText}</span>
        <span>{value.toFixed(1)}s</span>
      </p>
      <input
        type="range"
        min={0}
        max={max}
        step={0.1}
        value={value}
        onPointerDown={onBegin}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-cyan-400"
        aria-label={labelText}
      />
    </div>
  );
}

export default function PropertiesPanel() {
  const seg = useEditorStore((s) =>
    s.timeline.find((x) => x.id === s.selectedSegmentId)
  );
  const textItem = useEditorStore((s) =>
    s.texts.find((x) => x.id === s.selectedTextId)
  );
  const timeline = useEditorStore((s) => s.timeline);
  const clips = useEditorStore((s) => s.clips);
  const setVolume = useEditorStore((s) => s.setVolume);
  const setSpeed = useEditorStore((s) => s.setSpeed);
  const updateText = useEditorStore((s) => s.updateText);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const deleteSelected = useEditorStore((s) => s.deleteSelected);
  const clip = clips.find((c) => c.id === seg?.clipId);
  const total = totalDuration(timeline);
  const audioItem = useEditorStore((s) =>
    s.audio.find((x) => x.id === s.selectedAudioId)
  );
  const audioClip = useEditorStore((s) =>
    s.audioClips.find((c) => c.id === audioItem?.audioId)
  );
  const updateAudio = useEditorStore((s) => s.updateAudio);
  const [normBusy, setNormBusy] = useState(false);
  const [normNote, setNormNote] = useState("");
  const removeSilences = useEditorStore((s) => s.removeSilences);
  const [silenceBusy, setSilenceBusy] = useState(false);
  const setSegFade = useEditorStore((s) => s.setSegFade);
  const setMask = useEditorStore((s) => s.setMask);
  const setAudioFx = useEditorStore((s) => s.setAudioFx);
  const setSlomo = useEditorStore((s) => s.setSlomo);
  const setSpeedRamp = useEditorStore((s) => s.setSpeedRamp);
  const setGainKeys = useEditorStore((s) => s.setGainKeys);
  const overlayItem = useEditorStore((s) =>
    s.overlays.find((x) => x.id === s.selectedOverlayId)
  );
  const overlayAsset = useEditorStore((s) =>
    s.overlayAssets.find((a) => a.id === overlayItem?.assetId)
  );
  const updateOverlay = useEditorStore((s) => s.updateOverlay);
  const playhead = useEditorStore((s) => s.playhead);

  async function normalizeAudioPeak() {
    if (!audioItem || !audioClip || normBusy) return;
    setNormBusy(true);
    setNormNote("");
    try {
      const res = await fetch(audioClip.url);
      if (!res.ok) throw new Error("Could not read audio source");
      const bytes = await res.arrayBuffer();
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new Ctor();
      const buf = await ctx.decodeAudioData(bytes.slice(0));
      void ctx.close();
      let peak = 0;
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const d = buf.getChannelData(ch);
        const stride = Math.max(1, Math.floor(d.length / 400_000));
        for (let i = 0; i < d.length; i += stride) {
          const v = Math.abs(d[i]);
          if (v > peak) peak = v;
        }
      }
      if (peak < 1e-4) {
        setNormNote("Source is silent — nothing to normalize.");
        return;
      }
      // Target −1 dBFS peak, volume capped at 100% (the slider range).
      const target = Math.pow(10, -1 / 20) / peak;
      const volume = Math.max(0, Math.min(1, target));
      beginEdit();
      updateAudio(audioItem.id, { volume });
      setNormNote(
        target > 1
          ? `Peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS → pushed to 100% (max gain).`
          : `Peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS → normalized to −1 dBFS.`
      );
    } catch (err) {
      setNormNote(
        err instanceof Error ? err.message : "Could not decode the audio."
      );
    } finally {
      setNormBusy(false);
    }
  }

  const label = "mb-1 flex justify-between text-neutral-500";
  const field =
    "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm";

  if (overlayItem) {
    const o = overlayItem;
    const r = resolveOverlay(o, playhead - o.start);
    const spanEnd = Math.max(total, o.start + o.duration);
    if (o.fx) {
      // Adjustment layer — grades the base video, renders nothing itself.
      return (
        <div className="space-y-4 text-sm">
          <h2 className="font-semibold">Adjustment layer</h2>
          <AdjustmentControls overlayId={o.id} />
          <div>
            <p className={label}>
              <span>Start</span>
              <span>{fmtTime(o.start)}</span>
            </p>
            <input
              type="range"
              min={0}
              max={Math.max(0.2, spanEnd)}
              step={0.1}
              value={Math.min(o.start, Math.max(0.2, spanEnd))}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateOverlay(o.id, { start: Number(e.target.value) })
              }
              className="w-full accent-violet-400"
            />
          </div>
          <div>
            <p className={label}>
              <span>Duration</span>
              <span>{fmtTime(o.duration)}</span>
            </p>
            <input
              type="range"
              min={0.2}
              max={Math.max(0.2, total)}
              step={0.1}
              value={Math.min(o.duration, Math.max(0.2, total))}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateOverlay(o.id, { duration: Number(e.target.value) })
              }
              className="w-full accent-violet-400"
            />
          </div>
          <button
            onClick={deleteSelected}
            className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
          >
            Delete adjustment layer
          </button>
        </div>
      );
    }
    return (
      <div className="space-y-4 text-sm">
        <h2 className="font-semibold">Overlay</h2>
        <div>
          <p className="text-neutral-500">File</p>
          <p className="truncate">{overlayAsset?.name}</p>
          <OverlayVideoControls overlayId={o.id} />
          <KenBurnsButton overlayId={o.id} />
          <KeyframeControls overlayId={o.id} />
        </div>
        <div>
          <p className={label}>
            <span>Blend mode</span>
            <span>V2-layer style</span>
          </p>
          <select
            value={o.blend ?? "normal"}
            onChange={(e) => {
              beginEdit();
              updateOverlay(o.id, {
                blend: e.target.value === "normal" ? undefined : e.target.value,
              });
            }}
            className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs"
            aria-label="Overlay blend mode"
          >
            {BLEND_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[10px] text-neutral-500">
            Screen/Add = light leaks & glows · Multiply/Darken = grain
          </p>
        </div>
        <MaskControls
          mask={o.mask}
          onBegin={beginEdit}
          onChange={(m) => updateOverlay(o.id, { mask: m })}
          onClear={() => {
            beginEdit();
            updateOverlay(o.id, { mask: undefined });
          }}
        />
        <div>
          <p className={label}>
            <span>Size</span>
            <span>{Math.round(r.scale * 100)}%</span>
          </p>
          <input
            type="range"
            min={5}
            max={300}
            step={1}
            value={Math.round(r.scale * 100)}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { scale: Number(e.target.value) / 100 })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Rotation</span>
            <span>{Math.round(r.rotation)} deg</span>
          </p>
          <input
            type="range"
            min={-180}
            max={180}
            step={1}
            value={r.rotation}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { rotation: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Opacity</span>
            <span>{Math.round(r.opacity * 100)}%</span>
          </p>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(r.opacity * 100)}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { opacity: Number(e.target.value) / 100 })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Start</span>
            <span>{fmtTime(o.start)}</span>
          </p>
          <input
            type="range"
            min={0}
            max={Math.max(0.2, spanEnd)}
            step={0.1}
            value={Math.min(o.start, Math.max(0.2, spanEnd))}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { start: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Duration</span>
            <span>{fmtTime(o.duration)}</span>
          </p>
          <input
            type="range"
            min={0.2}
            max={Math.max(0.2, total)}
            step={0.1}
            value={Math.min(o.duration, Math.max(0.2, total))}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateOverlay(o.id, { duration: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete overlay
        </button>
        <p className="text-xs text-neutral-500">
          Tip: drag the image in the preview to move it, and drag the cyan corner handle to resize it.
        </p>
      </div>
    );
  }

  if (audioItem) {
    const a = audioItem;
    return (
      <div className="space-y-4 text-sm">
        <h2 className="font-semibold">Audio</h2>
        <AudioFxControls
          fx={a.fx}
          onBegin={beginEdit}
          onChange={(fx) => updateAudio(a.id, { fx })}
          onReset={() => {
            beginEdit();
            updateAudio(a.id, { fx: undefined });
          }}
        />
        <div>
          <p className="text-neutral-500">Track</p>
          <p className="truncate">{audioClip?.name}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div>
            <p className="text-neutral-500">Start</p>
            <p>{fmtTime(a.start)}</p>
          </div>
          <div>
            <p className="text-neutral-500">Length</p>
            <p>{fmtTime(a.duration)}</p>
          </div>
        </div>
        <div>
          <p className={label}>
            <span>Volume</span>
            <span>{Math.round(a.volume * 100)}%</span>
          </p>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={a.volume}
            onPointerDown={beginEdit}
            onChange={(e) => updateAudio(a.id, { volume: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>
        <button
          onClick={normalizeAudioPeak}
          disabled={normBusy || !audioClip}
          className="w-full rounded border border-neutral-700 py-1.5 text-xs text-neutral-300 hover:border-cyan-500 hover:text-cyan-300 disabled:opacity-40"
          title="Decode the source and set gain so its loudest peak sits at −1 dBFS (capped at 100%)"
        >
          {normBusy ? "Analyzing peak…" : "Normalize peak → −1 dBFS"}
        </button>
        {normNote && (
          <p className="text-[11px] leading-snug text-neutral-400">{normNote}</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <FadeSlider
            labelText="Fade in"
            value={a.fadeIn ?? 0}
            onBegin={beginEdit}
            onChange={(v) => updateAudio(a.id, { fadeIn: v })}
          />
          <FadeSlider
            labelText="Fade out"
            value={a.fadeOut ?? 0}
            onBegin={beginEdit}
            onChange={(v) => updateAudio(a.id, { fadeOut: v })}
          />
        </div>
        <div>
          <p className={label}>
            <span>Volume automation</span>
            <span>
              {a.volumeKeys?.length
                ? `${a.volumeKeys.length} key(s)`
                : "off"}
            </span>
          </p>
          <div className="mb-1 flex flex-wrap gap-1">
            <button
              className="rounded bg-neutral-800 px-2 py-1 text-xs hover:bg-neutral-700"
              onClick={() => {
                const local = Math.min(
                  Math.max(0, playhead - a.start),
                  Math.max(0.01, a.duration - 0.01)
                );
                setGainKeys(a.id, [
                  ...(a.volumeKeys ?? []),
                  { t: local, gain: 1 },
                ]);
              }}
            >
              + Key at playhead
            </button>
            <button
              className="rounded bg-neutral-800 px-2 py-1 text-xs hover:bg-neutral-700"
              onClick={() =>
                setGainKeys(a.id, [
                  { t: 0, gain: 0.3 },
                  { t: a.duration / 2, gain: 1.3 },
                  { t: a.duration, gain: 0.3 },
                ])
              }
            >
              Swell
            </button>
            <button
              className="rounded bg-neutral-800 px-2 py-1 text-xs hover:bg-neutral-700"
              onClick={() =>
                setGainKeys(a.id, [
                  { t: 0, gain: 1 },
                  { t: a.duration / 2, gain: 0.25 },
                  { t: a.duration, gain: 1 },
                ])
              }
            >
              Dip mid
            </button>
            {a.volumeKeys && a.volumeKeys.length > 0 && (
              <button
                className="rounded bg-neutral-800 px-2 py-1 text-xs text-red-300 hover:bg-neutral-700"
                onClick={() => setGainKeys(a.id, [])}
              >
                Clear
              </button>
            )}
          </div>
          {a.volumeKeys && a.volumeKeys.length > 0 && (
            <ul className="max-h-40 space-y-1 overflow-y-auto">
              {a.volumeKeys.map((k, i) => (
                <li
                  key={i}
                  className="flex items-center gap-2 text-xs text-neutral-400"
                >
                  <input
                    type="number"
                    min={0}
                    max={a.duration}
                    step={0.1}
                    value={Number(k.t.toFixed(1))}
                    onChange={(e) => {
                      const t = Math.min(
                        a.duration,
                        Math.max(0, Number(e.target.value))
                      );
                      const keys = [...a.volumeKeys!];
                      keys[i] = { ...keys[i], t };
                      setGainKeys(a.id, keys);
                    }}
                    className="w-16 rounded border border-neutral-700 bg-neutral-900 px-1 py-0.5"
                    aria-label="Key time (seconds)"
                  />
                  <input
                    type="range"
                    min={0}
                    max={150}
                    step={5}
                    value={Math.round(k.gain * 100)}
                    onChange={(e) => {
                      const keys = [...a.volumeKeys!];
                      keys[i] = { ...keys[i], gain: Number(e.target.value) / 100 };
                      setGainKeys(a.id, keys);
                    }}
                    className="h-1.5 flex-1 accent-emerald-400"
                    aria-label="Key gain"
                  />
                  <span className="w-9 text-right">{Math.round(k.gain * 100)}%</span>
                  <button
                    onClick={() =>
                      setGainKeys(
                        a.id,
                        a.volumeKeys!.filter((_, j) => j !== i)
                      )
                    }
                    className="hover:text-red-400"
                    aria-label="Remove key"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          disabled={silenceBusy}
          onClick={async () => {
            const clip = audioClip;
            if (!clip) return;
            setSilenceBusy(true);
            try {
              const mono = await monoFromUrl(clip.url);
              if (!mono) {
                alert("Could not decode this audio.");
                return;
              }
              const all = findSilences(mono.samples, mono.sampleRate);
              const itemStart = a.offset;
              const itemEnd = a.offset + a.duration;
              const rel = all.filter(
                (c) => c.end > itemStart && c.start < itemEnd
              );
              if (rel.length === 0) {
                alert("No silences found in this range.");
                return;
              }
              const removed = rel.reduce(
                (acc, c) =>
                  acc +
                  Math.min(c.end, itemEnd) -
                  Math.max(c.start, itemStart),
                0
              );
              removeSilences(a.id, rel);
              alert(
                `Silence removed: ${rel.length} gap(s), ${removed.toFixed(
                  1
                )}s shorter. Undo to bring it back.`
              );
            } finally {
              setSilenceBusy(false);
            }
          }}
          className="w-full rounded border border-emerald-600 px-3 py-1.5 text-emerald-400 hover:bg-emerald-600/10 disabled:opacity-50"
        >
          {silenceBusy ? "Analyzing..." : "Remove silences (AI)"}
        </button>
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete audio
        </button>
        <p className="text-xs text-neutral-500">
          Tip: drag the green block on the timeline to move it, and drag its right edge to trim it.
        </p>
      </div>
    );
  }

  if (textItem) {
    const t = textItem;
    return (
      <div className="space-y-4 text-sm">
        <h2 className="font-semibold">Text</h2>
        <TextAnimControls textId={t.id} />
        <div>
          <p className={label}>Content</p>
          <textarea
            rows={3}
            value={t.text}
            onFocus={beginEdit}
            onChange={(e) => updateText(t.id, { text: e.target.value })}
            className={field}
          />
        </div>
        <div>
          <p className={label}>Font</p>
          <select
            value={t.font}
            onChange={(e) => {
              beginEdit();
              updateText(t.id, { font: e.target.value });
            }}
            className={field}
          >
            {FONTS.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p className={label}>
            <span>Size</span>
            <span>{t.size}</span>
          </p>
          <input
            type="range"
            min={2}
            max={20}
            step={0.5}
            value={t.size}
            onPointerDown={beginEdit}
            onChange={(e) => updateText(t.id, { size: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2">
            <span className="text-neutral-500">Colour</span>
            <input
              type="color"
              value={t.color}
              onFocus={beginEdit}
              onChange={(e) => updateText(t.id, { color: e.target.value })}
              className="h-7 w-10 cursor-pointer bg-transparent"
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={t.bold}
              onChange={(e) => {
                beginEdit();
                updateText(t.id, { bold: e.target.checked });
              }}
              className="accent-cyan-400"
            />
            <span>Bold</span>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className={label}>
              <span>Outline</span>
              <span>{(t.strokeWidth ?? 0).toFixed(1)}px</span>
            </p>
            <input
              type="range"
              min={0}
              max={8}
              step={0.5}
              value={t.strokeWidth ?? 0}
              onPointerDown={beginEdit}
              onChange={(e) =>
                updateText(t.id, { strokeWidth: Number(e.target.value) })
              }
              className="w-full accent-cyan-400"
              aria-label="Text outline width"
            />
          </div>
          <div>
            <p className="mb-1 text-neutral-500">Outline colour</p>
            <input
              type="color"
              value={t.strokeColor ?? "#000000"}
              onFocus={beginEdit}
              onChange={(e) => updateText(t.id, { strokeColor: e.target.value })}
              className="h-7 w-10 cursor-pointer bg-transparent"
              aria-label="Outline colour"
            />
          </div>
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2">
            <span className="text-neutral-500">Caption card</span>
            <input
              type="checkbox"
              checked={!!t.bg}
              onChange={(e) =>
                updateText(t.id, { bg: e.target.checked ? "#111111" : undefined })
              }
              className="accent-cyan-400"
            />
          </label>
          {t.bg && (
            <input
              type="color"
              value={typeof t.bg === "string" ? t.bg : "#111111"}
              onChange={(e) => updateText(t.id, { bg: e.target.value })}
              className="h-7 w-10 cursor-pointer bg-transparent"
              aria-label="Caption card colour"
            />
          )}
        </div>
        {t.words && t.words.length > 0 && (
          <label className="flex items-center justify-between">
            <span className="text-neutral-500">Karaoke highlight</span>
            <input
              type="checkbox"
              checked={t.karaoke ?? false}
              onChange={(e) =>
                updateText(t.id, { karaoke: e.target.checked })
              }
              className="accent-cyan-400"
            />
          </label>
        )}
        <div>
          <p className={label}>
            <span>Start</span>
            <span>{fmtTime(t.start)}</span>
          </p>
          <input
            type="range"
            min={0}
            max={Math.max(0, total - 0.2)}
            step={0.1}
            value={Math.min(t.start, Math.max(0, total - 0.2))}
            onPointerDown={beginEdit}
            onChange={(e) => updateText(t.id, { start: Number(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>
        <div>
          <p className={label}>
            <span>Duration</span>
            <span>{fmtTime(t.duration)}</span>
          </p>
          <input
            type="range"
            min={0.2}
            max={Math.max(0.2, total)}
            step={0.1}
            value={Math.min(t.duration, Math.max(0.2, total))}
            onPointerDown={beginEdit}
            onChange={(e) =>
              updateText(t.id, { duration: Number(e.target.value) })
            }
            className="w-full accent-cyan-400"
          />
        </div>
        <button
          onClick={deleteSelected}
          className="w-full rounded bg-neutral-800 px-3 py-1.5 hover:text-red-400"
        >
          Delete text
        </button>
        <p className="text-xs text-neutral-500">
          Tip: drag the text in the preview to change its position.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm">
      <h2 className="font-semibold">Properties</h2>
      {!seg ? (
        <p className="text-neutral-500">
          Select a clip, text or audio on the timeline
        </p>
      ) : (
        <>
          <div>
            <p className="text-neutral-500">Clip</p>
            <p className="truncate">{clip?.name}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-xs">
            <div>
              <p className="text-neutral-500">In</p>
              <p>{fmtTime(seg.start)}</p>
            </div>
            <div>
              <p className="text-neutral-500">Out</p>
              <p>{fmtTime(seg.end)}</p>
            </div>
            <div>
              <p className="text-neutral-500">Length</p>
              <p>{fmtTime(segDur(seg))}</p>
            </div>
          </div>
          <div>
            <p className={label}>
              <span>Volume</span>
              <span>{Math.round(seg.volume * 100)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={seg.volume}
              onPointerDown={beginEdit}
              onChange={(e) => setVolume(seg.id, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        <div>
            <p className={label}>
              <span>Speed</span>
              <span>{(seg.speed ?? 1).toFixed(2)}x</span>
            </p>
            <div className="mb-2 grid grid-cols-5 gap-1">
              {[0.5, 1, 1.5, 2, 3].map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    beginEdit();
                    setSpeed(seg.id, v);
                  }}
                  className={`rounded px-1 py-1 text-xs ${
                    (seg.speed ?? 1) === v
                      ? "bg-cyan-400 text-black"
                      : "bg-neutral-800 hover:bg-neutral-700"
                  }`}
                >
                  {v}x
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0.25}
              max={4}
              step={0.05}
              value={seg.speed ?? 1}
              onPointerDown={beginEdit}
              onChange={(e) => setSpeed(seg.id, Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <p className={label}>
              <span>Interpolation</span>
              <span className="text-neutral-500">
                {seg.slomo === "blend"
                  ? "frame blend"
                  : seg.slomo === "flow"
                    ? "optical flow"
                    : "frame"}
              </span>
            </p>
            <select
              value={seg.slomo ?? "frame"}
              onChange={(e) => {
                beginEdit();
                const v = e.target.value;
                setSlomo(
                  seg.id,
                  v === "blend" ? "blend" : v === "flow" ? "flow" : undefined
                );
              }}
              className={field}
              aria-label="Slow motion interpolation"
            >
              <option value="frame">Frame (nearest)</option>
              <option value="blend">Frame blend (crossfade, export)</option>
              <option value="flow">Optical flow (motion-compensated, export)</option>
            </select>
            <p className="mt-1 text-[10px] text-neutral-500">
              Optical flow estimates block motion between bracketing frames and
              warps them toward the midpoint — real motion compensation, not a
              crossfade. Not neural (RIFE-class) quality: disocclusions can
              artifact, assumes 30 fps source, CPU-heavy on long clips.
              Applied on export; preview plays the base clip normally.
            </p>
          </div>
          <div>
            <p className={label}>
              <span>Speed ramp</span>
              <span className="text-neutral-500">{seg.speedRamp ?? "none"}</span>
            </p>
            <select
              value={seg.speedRamp ?? "none"}
              onChange={(e) => {
                beginEdit();
                const v = e.target.value;
                setSpeedRamp(
                  seg.id,
                  v === "none" ? undefined : (v as SpeedRamp)
                );
              }}
              className={field}
              aria-label="Speed ramp curve"
            >
              <option value="none">None</option>
              {SPEED_RAMPS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FadeSlider
              labelText="Fade in"
              value={seg.fadeIn ?? 0}
              onBegin={beginEdit}
              onChange={(v) => setSegFade(seg.id, { fadeIn: v })}
            />
            <FadeSlider
              labelText="Fade out"
              value={seg.fadeOut ?? 0}
              onBegin={beginEdit}
              onChange={(v) => setSegFade(seg.id, { fadeOut: v })}
            />
          </div>
          <ClipTransformControls segId={seg.id} />
          <TransitionControls segId={seg.id} />
          <FxControls segId={seg.id} />
          <AudioFxControls
            fx={seg.audioFx}
            onBegin={beginEdit}
            onChange={(fx) => setAudioFx(seg.id, fx)}
            onReset={() => {
              beginEdit();
              setAudioFx(seg.id, undefined);
            }}
          />
          <MaskControls
            mask={seg.mask}
            onBegin={beginEdit}
            onChange={(m) => setMask(seg.id, m)}
            onClear={() => {
              beginEdit();
              setMask(seg.id, undefined);
            }}
          />
        </>
      )}
    </div>
  );
}