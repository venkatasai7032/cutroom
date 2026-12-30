"use client";

import { DEFAULT_FX, useEditorStore, type Fx } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { usePremiumStore } from "../../store/premiumStore";
import type { BeautyFx } from "../../lib/beauty";
import { useState } from "react";
import { segDur, sourceTimeAt } from "../../lib/timeline";
import { segStartOf } from "../../lib/xform";
import { measureAutoEnhance } from "../../engine/autoEnhance";

const ZERO = {
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  vignette: 0,
  sharpen: 0,
};

const look = (
  brightness: number,
  contrast: number,
  saturation: number,
  extra: Partial<Fx> = {}
): Fx => ({ brightness, contrast, saturation, blur: 0, ...ZERO, ...extra });

const PRESETS: { label: string; fx: Fx }[] = [
  { label: "Normal", fx: look(1, 1, 1) },
  { label: "B&W", fx: look(1, 1.1, 0) },
  { label: "Warm", fx: look(1.05, 1.05, 1.3, { temperature: 25 }) },
  { label: "Cool", fx: look(1, 1.05, 1.1, { temperature: -25 }) },
  { label: "Vivid", fx: look(1.05, 1.2, 1.6) },
  { label: "Fade", fx: look(1.1, 0.85, 0.8, { shadows: 30 }) },
  { label: "Dark", fx: look(0.8, 1.25, 1.1) },
  {
    label: "Cinematic",
    fx: look(1, 1.15, 0.9, {
      temperature: -8,
      shadows: -20,
      highlights: -10,
      vignette: 35,
      sharpen: 15,
    }),
  },
  {
    label: "Golden hour",
    fx: look(1.05, 1.1, 1.2, {
      temperature: 35,
      tint: 5,
      highlights: -10,
      vignette: 20,
    }),
  },
  {
    label: "Moody",
    fx: look(0.9, 1.25, 0.8, {
      temperature: -15,
      shadows: -25,
      vignette: 45,
    }),
  },
  {
    label: "Punchy",
    fx: look(1, 1.15, 1.35, { highlights: -15, shadows: 15, sharpen: 30 }),
  },
  {
    label: "Soft glow",
    fx: look(1.08, 0.9, 1.1, { highlights: 10, vignette: 10 }),
  },
  {
    label: "Teal & orange",
    fx: look(1.02, 1.12, 1.25, {
      temperature: 18,
      tint: -8,
      highlights: -12,
      shadows: 18,
      vignette: 18,
      sharpen: 20,
    }),
  },
  {
    label: "Vintage film",
    fx: look(1.06, 0.92, 0.82, {
      temperature: 28,
      tint: 6,
      highlights: -18,
      shadows: 34,
      vignette: 30,
    }),
  },
  {
    label: "Cyberpunk",
    fx: look(0.95, 1.22, 1.5, {
      temperature: -38,
      tint: 22,
      highlights: 10,
      shadows: -18,
      vignette: 40,
      sharpen: 30,
    }),
  },
  {
    label: "Dreamy",
    fx: look(1.12, 0.9, 1.05, {
      highlights: 18,
      shadows: 24,
      vignette: 8,
      blur: 0.5,
    }),
  },
  {
    label: "Noir",
    fx: look(0.92, 1.45, 0, { vignette: 55, sharpen: 25 }),
  },
  {
    label: "Vlog bright",
    fx: look(1.12, 1.05, 1.15, {
      highlights: -20,
      shadows: 30,
      sharpen: 18,
    }),
  },
  {
    label: "Instagram",
    fx: look(1.04, 1.08, 1.3, {
      temperature: 12,
      tint: -6,
      shadows: 18,
      highlights: -8,
      vignette: 12,
      sharpen: 22,
    }),
  },
  {
    label: "Night owl",
    fx: look(1.16, 1.18, 1.05, {
      temperature: -30,
      shadows: 38,
      highlights: -22,
      vignette: 32,
      sharpen: 26,
    }),
  },
];

/** 15 one-tap WebGL filter presets combining classic FX with WebGL effects. */
export const WEBGL_PRESETS: { label: string; fx: Fx }[] = [
  { label: "Glitch", fx: look(1, 1, 1, { glitch: 60 }) },
  { label: "VHS", fx: look(1, 1, 1, { vhs: 55, vignette: 20 }) },
  { label: "Film Grain", fx: look(1, 1, 1, { filmGrain: 70 }) },
  { label: "Pixelate", fx: look(1, 1, 1, { pixelate: 50 }) },
  { label: "Mirror", fx: look(1, 1, 1, { mirror: 100 }) },
  { label: "Zoom Punch", fx: look(1, 1, 1, { zoomPunch: 40 }) },
  { label: "Shake", fx: look(1, 1, 1, { shake: 50 }) },
  { label: "Light Leak", fx: look(1.05, 1.05, 1.1, { lightLeak: 60 }) },
  { label: "Blur Zoom", fx: look(1, 1, 1, { blur: 1, blurZoom: 45 }) },
  { label: "RGB Split", fx: look(1, 1, 1, { rgbSplit: 40 }) },
  { label: "Retro Cam", fx: look(0.95, 1.1, 0.9, { vhs: 35, filmGrain: 40, vignette: 25 }) },
  { label: "Dream Glitch", fx: look(1.1, 0.9, 1.1, { glitch: 30, lightLeak: 40 }) },
  { label: "Noir Pixel", fx: look(0.9, 1.4, 0, { pixelate: 35, vignette: 50 }) },
  { label: "Cyber Glitch", fx: look(0.95, 1.2, 1.5, { glitch: 50, rgbSplit: 30, vignette: 35 }) },
  { label: "Warm Leak", fx: look(1.08, 1.1, 1.2, { lightLeak: 50, vignette: 15 }) },
];

const WEBGL: SliderDef[] = [
  { key: "glitch", label: "Glitch", min: 0, max: 100, step: 1, digits: 0 },
  { key: "rgbSplit", label: "RGB Split", min: 0, max: 100, step: 1, digits: 0 },
  { key: "vhs", label: "VHS", min: 0, max: 100, step: 1, digits: 0 },
  { key: "filmGrain", label: "Film Grain", min: 0, max: 100, step: 1, digits: 0 },
  { key: "pixelate", label: "Pixelate", min: 0, max: 100, step: 1, digits: 0 },
  { key: "mirror", label: "Mirror", min: 0, max: 100, step: 1, digits: 0 },
  { key: "zoomPunch", label: "Zoom Punch", min: 0, max: 100, step: 1, digits: 0 },
  { key: "shake", label: "Shake", min: 0, max: 100, step: 1, digits: 0 },
  { key: "lightLeak", label: "Light Leak", min: 0, max: 100, step: 1, digits: 0 },
  { key: "blurZoom", label: "Blur Zoom", min: 0, max: 100, step: 1, digits: 0 },
];

const BEAUTY_SLIDERS: { key: keyof BeautyFx; label: string }[] = [
  { key: "skinSmooth", label: "Skin smooth" },
  { key: "brighten", label: "Brighten" },
  { key: "teethWhiten", label: "Teeth whiten" },
];

const SWATCH_BG =
  "linear-gradient(135deg,#f97316 0%,#facc15 28%,#34d399 55%,#38bdf8 78%,#a855f7 100%)";

function swatchFilter(fx: Fx): string {
  const t = (fx.temperature ?? 0) / 100;
  const ti = (fx.tint ?? 0) / 100;
  const hue = -t * 28 + ti * 18;
  const sepia = Math.max(0, t) * 0.5 + Math.max(0, ti) * 0.2;
  return `brightness(${fx.brightness}) contrast(${fx.contrast}) saturate(${
    fx.saturation
  }) hue-rotate(${hue.toFixed(1)}deg) sepia(${sepia.toFixed(2)}) blur(${
    (fx.blur ?? 0) * 0.15
  }px)`;
}

type NumKey =
  | "brightness"
  | "contrast"
  | "saturation"
  | "blur"
  | "temperature"
  | "tint"
  | "highlights"
  | "shadows"
  | "vignette"
  | "sharpen"
  | "glitch"
  | "rgbSplit"
  | "vhs"
  | "filmGrain"
  | "pixelate"
  | "mirror"
  | "zoomPunch"
  | "shake"
  | "lightLeak"
  | "blurZoom";

type SliderDef = {
  key: NumKey;
  label: string;
  min: number;
  max: number;
  step: number;
  digits: number;
};

const BASIC: SliderDef[] = [
  { key: "brightness", label: "Brightness", min: 0.2, max: 2, step: 0.05, digits: 2 },
  { key: "contrast", label: "Contrast", min: 0.2, max: 2, step: 0.05, digits: 2 },
  { key: "saturation", label: "Saturation", min: 0, max: 3, step: 0.05, digits: 2 },
  { key: "blur", label: "Blur", min: 0, max: 10, step: 0.5, digits: 1 },
];

const COLOUR: SliderDef[] = [
  { key: "temperature", label: "Temperature (cool / warm)", min: -100, max: 100, step: 1, digits: 0 },
  { key: "tint", label: "Tint (green / magenta)", min: -100, max: 100, step: 1, digits: 0 },
  { key: "highlights", label: "Highlights", min: -100, max: 100, step: 1, digits: 0 },
  { key: "shadows", label: "Shadows", min: -100, max: 100, step: 1, digits: 0 },
];

const EFFECTS: SliderDef[] = [
  { key: "vignette", label: "Vignette", min: 0, max: 100, step: 1, digits: 0 },
  { key: "sharpen", label: "Sharpen", min: 0, max: 100, step: 1, digits: 0 },
];

export default function FxControls({ segId }: { segId: string }) {
  const stored = useEditorStore(
    (s) => s.timeline.find((x) => x.id === segId)?.fx
  );
  const setFx = useEditorStore((s) => s.setFx);
  const setAllFx = useEditorStore((s) => s.setAllFx);
  const beginEdit = useEditorStore((s) => s.beginEdit);
  const fx: Fx = { ...DEFAULT_FX, ...stored };
  const get = (k: NumKey) => fx[k] ?? DEFAULT_FX[k] ?? 0;
  const [enhBusy, setEnhBusy] = useState(false);
  const [enhMsg, setEnhMsg] = useState("");

  async function autoEnhance() {
    const st = useEditorStore.getState();
    const seg = st.timeline.find((x) => x.id === segId);
    const clip = seg ? st.clips.find((c) => c.id === seg.clipId) : undefined;
    if (!seg || !clip) {
      setEnhMsg("Select a clip first.");
      return;
    }
    setEnhBusy(true);
    setEnhMsg("Reading frame…");
    try {
      const local = Math.min(
        segDur(seg),
        Math.max(0, st.playhead - segStartOf(st.timeline, segId)),
      );
      const lv = await measureAutoEnhance(clip.url, sourceTimeAt(seg, local));
      const clamp = (v: number, hi: number) => Math.min(hi, Math.max(0.2, v));
      beginEdit();
      setFx(segId, {
        brightness: clamp(get("brightness") * lv.brightness, 2),
        contrast: clamp(get("contrast") * lv.contrast, 2),
        saturation: Math.min(3, Math.max(0, get("saturation") * lv.saturation)),
      });
      setEnhMsg("Auto enhance applied — fine-tune with the sliders below.");
    } catch (e) {
      setEnhMsg(e instanceof Error ? e.message : "Auto enhance failed.");
    } finally {
      setEnhBusy(false);
    }
  }

  const beauty = useProjectStore((s) => s.beauty);
  const setBeauty = useProjectStore((s) => s.setBeauty);
  const beautyConsent = useProjectStore((s) => s.beautyConsent);
  const setBeautyConsent = useProjectStore((s) => s.setBeautyConsent);

  const renderSlider = (s: SliderDef) => (
    <div key={s.key}>
      <p className="mb-1 flex justify-between text-neutral-500">
        <span>{s.label}</span>
        <span>{get(s.key).toFixed(s.digits)}</span>
      </p>
      <input
        type="range"
        min={s.min}
        max={s.max}
        step={s.step}
        value={get(s.key)}
        onPointerDown={beginEdit}
        onChange={(e) => setFx(segId, { [s.key]: Number(e.target.value) })}
        className="w-full accent-cyan-400"
      />
    </div>
  );

  const section = (title: string, defs: SliderDef[]) => (
    <details open className="rounded-xl border border-white/10 p-2">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      <div className="mt-3 space-y-3">{defs.map(renderSlider)}</div>
    </details>
  );

  return (
    <div className="space-y-3 border-t border-neutral-800 pt-3">
      <p className="font-semibold">Look</p>
      <div className="grid grid-cols-3 gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => {
              if (!usePremiumStore.getState().requirePremium("effects")) return;
              beginEdit();
              setFx(segId, p.fx);
            }}
            className="group overflow-hidden rounded-xl border border-white/10 text-left hover:border-cyan-400"
          >
            <span
              className="block h-8 w-full"
              style={{
                background: SWATCH_BG,
                filter: swatchFilter(p.fx),
              }}
            />
            <span className="block truncate px-1.5 py-1 text-[10px] text-neutral-300 group-hover:text-cyan-300">
              {p.label}
            </span>
          </button>
        ))}
      </div>
      <p className="font-semibold text-neutral-500 text-xs uppercase tracking-wider mt-2">
        WebGL effects
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {WEBGL_PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => {
              if (!usePremiumStore.getState().requirePremium("effects")) return;
              beginEdit();
              setFx(segId, p.fx);
            }}
            className="group overflow-hidden rounded-xl border border-white/10 text-left hover:border-cyan-400"
          >
            <span className="block h-8 w-full bg-neutral-800" />
            <span className="block truncate px-1.5 py-1 text-[10px] text-neutral-300 group-hover:text-cyan-300">
              {p.label}
            </span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => {
            beginEdit();
            setFx(segId, PRESETS[0].fx);
          }}
          className="rounded border border-neutral-700 px-2 py-1.5 text-xs text-neutral-300 hover:border-cyan-400"
        >
          Reset look
        </button>
        <button
          onClick={() => {
            beginEdit();
            setAllFx({ ...fx });
          }}
          className="rounded border border-neutral-700 px-2 py-1.5 text-xs text-neutral-300 hover:border-cyan-400"
          title="Apply this exact look to every clip on the timeline"
        >
          Apply to all
        </button>
      </div>
      <button
        onClick={autoEnhance}
        disabled={enhBusy}
        className="min-h-[44px] w-full rounded border border-cyan-400/50 px-2 py-1.5 text-xs font-medium text-cyan-200 hover:border-cyan-300 hover:text-cyan-100 disabled:opacity-50"
        title="Reads the frame at the playhead and suggests brightness, contrast and saturation"
      >
        {enhBusy ? "Reading frame…" : "Auto enhance"}
      </button>
      {enhMsg && (
        <p className="text-[11px] leading-snug text-neutral-400" aria-live="polite">
          {enhMsg}
        </p>
      )}
      {section("Basic", BASIC)}
      {section("Colour", COLOUR)}
      {section("Effects", EFFECTS)}
      {section("WebGL", WEBGL)}
      <p className="font-semibold text-neutral-500 text-xs uppercase tracking-wider mt-2">
        Beauty
      </p>
      {!beautyConsent && (
        <div className="rounded-xl border border-white/10 bg-neutral-900/50 p-2">
          <p className="text-[11px] text-neutral-400 mb-2">
            Beauty needs the on-device face model.{" "}
            <button
              onClick={() => setBeautyConsent(true)}
              className="text-cyan-400 underline underline-offset-2 hover:text-cyan-300"
            >
              Download model
            </button>
            . Runs entirely on-device; nothing leaves your browser.
          </p>
        </div>
      )}
      {beautyConsent && (
        <div className="mt-1 space-y-1">
          {BEAUTY_SLIDERS.map((b) => (
            <div key={b.key}>
              <p className="mb-1 flex justify-between text-neutral-500 text-[11px]">
                <span>{b.label}</span>
                <span>{beauty[b.key].toFixed(0)}</span>
              </p>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={beauty[b.key]}
                onChange={(e) =>
                  setBeauty({ [b.key]: Number(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}