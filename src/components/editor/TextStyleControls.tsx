"use client";

import { useMemo } from "react";
import { useEditorStore, type KaraokeStyle, type TextAlign } from "../../store/editorStore";
import { resolveTextStyle, TEXT_PRESETS } from "../../lib/textStyles";
import { CAPTION_PRESETS } from "../../lib/subtitles";

const ALIGNS: { id: TextAlign; label: string }[] = [
  { id: "left", label: "Left" },
  { id: "center", label: "Center" },
  { id: "right", label: "Right" },
];

const KARAOKE: { id: KaraokeStyle; label: string }[] = [
  { id: "color", label: "Colour" },
  { id: "box", label: "Plate" },
  { id: "pop", label: "Pop" },
  { id: "underline", label: "Underline" },
];

export default function TextStyleControls({ textId }: { textId: string }) {
  const t = useEditorStore((s) => s.texts.find((x) => x.id === textId));
  const updateText = useEditorStore((s) => s.updateText);
  const updateAllText = useEditorStore((s) => s.updateAllText);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const texts = useEditorStore((s) => s.texts);
  const captionIds = useMemo(
    () => texts.filter((x) => x.words && x.words.length > 0).map((x) => x.id),
    [texts]
  );

  if (!t) return null;
  const st = resolveTextStyle(t);
  const label = "mb-1 flex justify-between text-neutral-500";

  const slider = (
    key:
      | "strokeWidth"
      | "bgOpacity"
      | "lineHeight"
      | "letterSpacing"
      | "shadow",
    title: string,
    min: number,
    max: number,
    step: number,
    suffix = ""
  ) => {
    const value = st[key];
    return (
      <div>
        <p className={label}>
          <span>{title}</span>
          <span>
            {value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}
            {suffix}
          </span>
        </p>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onPointerDown={beginEdit}
          onChange={(e) =>
            updateText(t.id, { [key]: Number(e.target.value) })
          }
          className="w-full accent-cyan-400"
        />
      </div>
    );
  };

  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3">
      <div>
        <p className="mb-2 font-semibold">Style presets</p>
        <div className="grid grid-cols-2 gap-1.5">
          {TEXT_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                beginEdit();
                updateText(t.id, p.patch);
              }}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-1.5 py-1 text-left text-[11px] hover:border-cyan-400"
            >
              <span
                className="flex h-7 w-9 shrink-0 items-center justify-center rounded text-[11px] font-bold"
                style={{
                  background: p.swatch.bg,
                  color: p.swatch.fg,
                  WebkitTextStroke: p.swatch.stroke
                    ? `0.6px ${p.swatch.stroke}`
                    : undefined,
                }}
              >
                Aa
              </span>
              <span className="truncate">{p.label}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            beginEdit();
            updateAllText({
              strokeColor: st.strokeColor,
              strokeWidth: st.strokeWidth,
              bgColor: st.bgColor,
              bgOpacity: st.bgOpacity,
              align: st.align,
              lineHeight: st.lineHeight,
              letterSpacing: st.letterSpacing,
              shadow: st.shadow,
              uppercase: st.uppercase,
              color: t.color,
              bold: t.bold,
              font: t.font,
              karaoke: st.karaoke,
              karaokeColor: st.karaokeColor,
              karaokeStyle: st.karaokeStyle,
            });
          }}
          className="mt-2 w-full rounded bg-neutral-800 px-3 py-1.5 text-xs hover:bg-neutral-700"
        >
          Apply this style to all text
        </button>
      </div>

      <div>
        <p className="mb-2 font-semibold">Caption presets</p>
        <div className="grid grid-cols-2 gap-1.5">
          {CAPTION_PRESETS.map((p) => (
            <button
              key={p.id}
              disabled={captionIds.length === 0}
              onClick={() => {
                if (!captionIds.length) return;
                beginEdit();
                for (const id of captionIds) updateText(id, p.patch);
              }}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-1.5 py-1 text-left text-[11px] hover:border-cyan-400 disabled:opacity-40"
            >
              <span
                className="flex h-7 w-9 shrink-0 items-center justify-center rounded text-[11px] font-bold"
                style={{
                  background: p.swatch.bg,
                  color: p.swatch.fg,
                  WebkitTextStroke: p.swatch.stroke
                    ? `0.6px ${p.swatch.stroke}`
                    : undefined,
                }}
              >
                Aa
              </span>
              <span className="truncate">{p.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-neutral-500">
          {captionIds.length === 0
            ? "Run auto captions to use these styles."
            : `Applies to all ${captionIds.length} captions.`}
        </p>
      </div>

      <div>
        <p className={label}>
          <span>Outline</span>
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={st.strokeColor}
              onFocus={beginEdit}
              onChange={(e) => updateText(t.id, { strokeColor: e.target.value })}
              className="h-5 w-7 cursor-pointer bg-transparent"
            />
            {st.strokeWidth.toFixed(1)}
          </span>
        </p>
        <input
          type="range"
          min={0}
          max={20}
          step={0.5}
          value={st.strokeWidth}
          onPointerDown={beginEdit}
          onChange={(e) =>
            updateText(t.id, { strokeWidth: Number(e.target.value) })
          }
          className="w-full accent-cyan-400"
        />
      </div>

      <div>
        <p className={label}>
          <span>Background plate</span>
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={st.bgColor}
              onFocus={beginEdit}
              onChange={(e) => updateText(t.id, { bgColor: e.target.value })}
              className="h-5 w-7 cursor-pointer bg-transparent"
            />
            {Math.round(st.bgOpacity)}%
          </span>
        </p>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={st.bgOpacity}
          onPointerDown={beginEdit}
          onChange={(e) =>
            updateText(t.id, { bgOpacity: Number(e.target.value) })
          }
          className="w-full accent-cyan-400"
        />
      </div>

      <div>
        <p className="mb-1 text-neutral-500">Alignment</p>
        <div className="grid grid-cols-3 gap-1">
          {ALIGNS.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                beginEdit();
                updateText(t.id, { align: a.id });
              }}
              className={`rounded px-1 py-1 text-xs ${
                st.align === a.id
                  ? "bg-cyan-400 text-black"
                  : "bg-white/[0.06] hover:bg-white/[0.1]"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>

      {slider("lineHeight", "Line height", 0.8, 2, 0.05)}
      {slider("letterSpacing", "Letter spacing", 0, 30, 1, "%")}
      {slider("shadow", "Shadow / glow", 0, 100, 1)}

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={st.uppercase}
          onChange={(e) => {
            beginEdit();
            updateText(t.id, { uppercase: e.target.checked });
          }}
          className="accent-cyan-400"
        />
        <span>UPPERCASE</span>
      </label>

      <div className="rounded-xl border border-white/10 p-2">
        <label className="flex items-center justify-between">
          <span className="font-semibold">Karaoke highlight</span>
          <input
            type="checkbox"
            checked={st.karaoke}
            onChange={(e) => {
              beginEdit();
              updateText(t.id, { karaoke: e.target.checked });
            }}
            className="accent-cyan-400"
          />
        </label>
        <p className="mt-1 text-[11px] leading-snug text-neutral-500">
          Lights up word by word. Uses the real word timings when the caption
          came from AI auto captions, otherwise spreads the words evenly.
        </p>
        {st.karaoke && (
          <div className="mt-2 space-y-2">
            <div className="grid grid-cols-4 gap-1">
              {KARAOKE.map((k) => (
                <button
                  key={k.id}
                  onClick={() => {
                    beginEdit();
                    updateText(t.id, { karaokeStyle: k.id });
                  }}
                  className={`rounded px-1 py-1 text-[11px] ${
                    st.karaokeStyle === k.id
                      ? "bg-cyan-400 text-black"
                      : "bg-white/[0.06] hover:bg-white/[0.1]"
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between">
              <span className="text-neutral-500">Highlight colour</span>
              <input
                type="color"
                value={st.karaokeColor}
                onFocus={beginEdit}
                onChange={(e) =>
                  updateText(t.id, { karaokeColor: e.target.value })
                }
                className="h-6 w-9 cursor-pointer bg-transparent"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
