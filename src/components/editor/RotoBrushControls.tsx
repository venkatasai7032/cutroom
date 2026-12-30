"use client";

import { useRef } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useAiStore } from "../../store/aiStore";
import { usePremiumStore } from "../../store/premiumStore";
import { preloadCutout } from "../../engine/cutout";
import { useModelConsent } from "../../lib/useModelConsent";
import { ModelDownloadDialog } from "./ModelDownloadDialog";
import { defaultRoto, type RotoMode } from "../../lib/roto";

const MODES: { id: RotoMode; label: string }[] = [
  { id: "remove", label: "Remove bg" },
  { id: "blur", label: "Blur bg" },
  { id: "color", label: "Color" },
  { id: "image", label: "Image" },
];

/**
 * Roto Brush: paint +/− strokes over the preview to correct the AI
 * subject mask, then choose what happens to the background. The same
 * corrected mask composites in preview and export.
 */
export default function RotoBrushControls({ segId }: { segId: string }) {
  const roto = useEditorStore((s) => s.timeline.find((x) => x.id === segId)?.roto);
  const editing = useEditorStore((s) => s.rotoEditId === segId);
  const rotoSign = useEditorStore((s) => s.rotoSign);
  const rotoSize = useEditorStore((s) => s.rotoSize);
  const rotoView = useEditorStore((s) => s.rotoView);
  const status = useAiStore((s) => s.status);
  const progress = useAiStore((s) => s.progress);
  const error = useAiStore((s) => s.error);
  const { model, dialogOpen, request, onConfirm, onCancel } =
    useModelConsent("modnet");
  const fileRef = useRef<HTMLInputElement>(null);

  const st = useEditorStore.getState;
  const enabled = !!roto?.enabled;
  const strokeCount = roto?.strokes.length ?? 0;

  async function handleToggle() {
    if (!enabled) {
      if (!usePremiumStore.getState().requirePremium("roto-brush")) return;
      const consented = await request();
      if (!consented) return;
      st().setRotoMode(segId, roto ?? defaultRoto());
      preloadCutout();
    } else {
      st().setRotoMode(segId, { enabled: false });
      if (editing) st().setRotoEdit(null);
      st().setRotoView(false);
    }
  }

  async function pickImage(file: File) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
      const scale = Math.min(
        1,
        1280 / Math.max(img.naturalWidth, img.naturalHeight),
      );
      const c = document.createElement("canvas");
      c.width = Math.max(2, Math.round(img.naturalWidth * scale));
      c.height = Math.max(2, Math.round(img.naturalHeight * scale));
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      st().setRotoMode(segId, {
        bgImage: c.toDataURL("image/jpeg", 0.85),
        mode: "image",
      });
    } catch {
      // unreadable image — leave the previous background in place
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const btn =
    "min-h-[44px] rounded px-2 py-1.5 text-xs font-semibold transition";
  const off = "bg-white/[0.06] text-neutral-300 hover:bg-white/[0.1]";

  return (
    <div className="rounded-xl border border-white/10 bg-neutral-900/60 p-2">
      <button
        onClick={handleToggle}
        className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-xs font-semibold ${
          enabled ? "bg-cyan-400 text-neutral-950" : `${off} text-neutral-100`
        }`}
      >
        <span>🖌 Roto brush</span>
        <span className="text-[10px] uppercase opacity-80">
          {enabled ? "on" : "off"}
        </span>
      </button>

      {enabled && status === "loading" && (
        <div className="mt-2">
          <p className="mb-1 text-[11px] text-neutral-400">
            Loading model… {progress > 0 ? `${progress}%` : ""}
          </p>
          <div className="h-1 overflow-hidden rounded bg-neutral-800">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${Math.max(4, progress)}%` }}
            />
          </div>
        </div>
      )}
      {enabled && status === "error" && (
        <p className="mt-2 text-[11px] leading-snug text-red-400">
          Could not load the model: {error || "unknown error"}. Check your
          connection and try again.
        </p>
      )}

      {enabled && (
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-4 gap-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => st().setRotoMode(segId, { mode: m.id })}
                aria-pressed={roto?.mode === m.id}
                className={`${btn} ${
                  roto?.mode === m.id
                    ? "bg-cyan-400 text-neutral-950"
                    : off
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {roto?.mode === "blur" && (
            <label className="block text-[11px] text-neutral-400">
              Background blur · {Math.round(roto.blur)}%
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={roto.blur}
                onChange={(e) =>
                  st().setRotoMode(segId, { blur: Number(e.target.value) })
                }
                className="mt-1 w-full accent-cyan-400"
              />
            </label>
          )}

          {roto?.mode === "color" && (
            <label className="flex items-center gap-2 text-[11px] text-neutral-400">
              <input
                type="color"
                value={roto.color}
                onChange={(e) =>
                  st().setRotoMode(segId, { color: e.target.value })
                }
                className="h-9 w-12 cursor-pointer rounded bg-transparent"
              />
              Background colour
            </label>
          )}

          {roto?.mode === "image" && (
            <div>
              <button
                onClick={() => fileRef.current?.click()}
                className={`${btn} w-full ${off}`}
              >
                {roto.bgImage ? "Change background image" : "Choose background image"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void pickImage(f);
                  e.target.value = "";
                }}
              />
            </div>
          )}

          <label className="block text-[11px] text-neutral-400">
            Edge feather · {Math.round(roto?.feather ?? 0)}%
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={roto?.feather ?? 0}
              onChange={(e) =>
                st().setRotoMode(segId, { feather: Number(e.target.value) })
              }
              className="mt-1 w-full accent-cyan-400"
            />
          </label>

          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => st().setRotoBrush(1, rotoSize)}
              aria-pressed={rotoSign > 0}
              className={`${btn} ${
                rotoSign > 0 ? "bg-cyan-400 text-neutral-950" : off
              }`}
            >
              + Subject (keep)
            </button>
            <button
              onClick={() => st().setRotoBrush(-1, rotoSize)}
              aria-pressed={rotoSign < 0}
              className={`${btn} ${
                rotoSign < 0 ? "bg-rose-400 text-neutral-950" : off
              }`}
            >
              − Background
            </button>
          </div>

          <label className="block text-[11px] text-neutral-400">
            Brush size · {Math.round(rotoSize * 100)}%
            <input
              type="range"
              min={2}
              max={40}
              step={1}
              value={Math.round(rotoSize * 100)}
              onChange={(e) =>
                st().setRotoBrush(rotoSign, Number(e.target.value) / 100)
              }
              className="mt-1 w-full accent-cyan-400"
            />
          </label>

          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => st().setRotoEdit(editing ? null : segId)}
              className={`${btn} ${
                editing ? "bg-amber-300 text-neutral-950" : off
              }`}
            >
              {editing ? "Done painting" : "Paint on preview"}
            </button>
            <button
              onClick={() => st().setRotoView(!rotoView)}
              aria-pressed={rotoView}
              className={`${btn} ${
                rotoView ? "bg-emerald-400 text-neutral-950" : off
              }`}
            >
              Mask view
            </button>
            <button
              onClick={() => st().undoRotoStroke(segId)}
              disabled={!strokeCount}
              className={`${btn} ${off} disabled:opacity-40`}
            >
              Undo stroke
            </button>
            <button
              onClick={() => st().clearRotoStrokes(segId)}
              disabled={!strokeCount}
              className={`${btn} bg-red-500/10 text-red-300 hover:bg-red-500/20 disabled:opacity-40`}
            >
              Clear strokes
            </button>
          </div>

          <p className="text-[11px] leading-snug text-neutral-500">
            {strokeCount
              ? `${strokeCount} stroke${strokeCount === 1 ? "" : "s"} painted. `
              : ""}
            The AI finds the subject; your strokes fix its mistakes. Paint{" "}
            <span className="text-cyan-300">+ on the subject</span> to keep
            missed areas, <span className="text-rose-300">− on the background</span>{" "}
            to cut leftovers. Corrections fade a few seconds from where you
            painted, so paint again later in the clip for moving parts. First
            use downloads a ~25 MB model; export re-runs it per frame.
          </p>
        </div>
      )}

      {dialogOpen && (
        <ModelDownloadDialog
          model={model}
          onConfirm={async () => {
            onConfirm();
            await handleToggle();
          }}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}
