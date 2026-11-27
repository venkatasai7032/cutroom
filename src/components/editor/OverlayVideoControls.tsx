"use client";

import { useEditorStore } from "../../store/editorStore";
import { DEFAULT_CHROMA } from "../../lib/chroma";

type EyeDropperCtor = new () => {
  open: () => Promise<{ sRGBHex: string }>;
};

export default function OverlayVideoControls({
  overlayId,
}: {
  overlayId: string;
}) {
  const o = useEditorStore((s) => s.overlays.find((x) => x.id === overlayId));
  const asset = useEditorStore((s) =>
    s.overlayAssets.find((a) => a.id === o?.assetId)
  );
  const updateOverlay = useEditorStore((s) => s.updateOverlay);
  const beginEdit = useEditorStore((s) => s.beginEdit);

  if (!o || asset?.kind !== "video") return null;

  const chroma = { ...DEFAULT_CHROMA, ...o.chroma };
  const setChroma = (patch: Partial<typeof chroma>) =>
    updateOverlay(o.id, { chroma: { ...chroma, ...patch } });
  const hasEyeDropper =
    typeof window !== "undefined" && "EyeDropper" in window;
  const label = "mb-1 flex justify-between text-neutral-500";

  async function pick() {
    const ED = (window as unknown as { EyeDropper?: EyeDropperCtor })
      .EyeDropper;
    if (!ED) return;
    try {
      const res = await new ED().open();
      beginEdit();
      setChroma({ color: res.sRGBHex });
    } catch {
      // cancelled
    }
  }

  return (
    <div className="mt-3 space-y-3 border-t border-neutral-800 pt-3">
      <div>
        <p className={label}>
          <span>Overlay volume</span>
          <span>{Math.round((o.volume ?? 1) * 100)}%</span>
        </p>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round((o.volume ?? 1) * 100)}
          onPointerDown={beginEdit}
          onChange={(e) =>
            updateOverlay(o.id, { volume: Number(e.target.value) / 100 })
          }
          className="w-full accent-cyan-400"
        />
      </div>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={o.muted ?? false}
          onChange={(e) => {
            beginEdit();
            updateOverlay(o.id, { muted: e.target.checked });
          }}
          className="accent-cyan-400"
        />
        <span>Mute overlay audio</span>
      </label>

      <p className="font-semibold">Green screen</p>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={chroma.color}
          onFocus={beginEdit}
          onChange={(e) => setChroma({ color: e.target.value })}
          className="h-8 w-10 cursor-pointer bg-transparent"
        />
        {hasEyeDropper && (
          <button
            onClick={pick}
            className="rounded bg-neutral-800 px-3 py-1.5 text-xs hover:bg-neutral-700"
          >
            Pick colour from screen
          </button>
        )}
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={chroma.enabled}
          onChange={(e) => {
            beginEdit();
            setChroma({ enabled: e.target.checked });
          }}
          className="accent-cyan-400"
        />
        <span>Remove this colour (chroma key)</span>
      </label>
      {chroma.enabled && (
        <>
          <div>
            <p className={label}>
              <span>Similarity</span>
              <span>{Math.round(chroma.similarity * 100)}</span>
            </p>
            <input
              type="range"
              min={0}
              max={60}
              step={1}
              value={Math.round(chroma.similarity * 100)}
              onPointerDown={beginEdit}
              onChange={(e) =>
                setChroma({ similarity: Number(e.target.value) / 100 })
              }
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <p className={label}>
              <span>Smoothness</span>
              <span>{Math.round(chroma.smoothness * 100)}</span>
            </p>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={Math.round(chroma.smoothness * 100)}
              onPointerDown={beginEdit}
              onChange={(e) =>
                setChroma({ smoothness: Number(e.target.value) / 100 })
              }
              className="w-full accent-cyan-400"
            />
          </div>
        </>
      )}

      <p className="font-semibold">AI cutout (person)</p>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={o.bgRemove?.enabled ?? false}
          onChange={(e) => {
            beginEdit();
            updateOverlay(o.id, {
              bgRemove: { enabled: e.target.checked },
            });
          }}
          className="accent-emerald-400"
        />
        <span>Remove background (keeps the person)</span>
      </label>
      {o.bgRemove?.enabled && (
        <p className="text-[10px] text-neutral-500">
          On-device MediaPipe person segmentation · assets in
          /mediapipe/selfie_segmentation/ · best on people, not objects ·
          preview processes at reduced scale
        </p>
      )}
    </div>
  );
}