"use client";

import { useEditorStore } from "../../store/editorStore";

const DRIFTS: [number, number][] = [
  [9, -6],
  [-9, -6],
  [9, 6],
  [-9, 6],
];

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * One-click Ken Burns motion for still images: slow zoom + directional
 * drift via keyframes (undoable, editable afterwards in KeyframeControls).
 */
export default function KenBurnsButton({ overlayId }: { overlayId: string }) {
  const o = useEditorStore((s) => s.overlays.find((x) => x.id === overlayId));
  const asset = useEditorStore((s) =>
    s.overlayAssets.find((a) => a.id === o?.assetId)
  );
  const setKeyframes = useEditorStore((s) => s.setKeyframes);

  if (!o || asset?.kind !== "image") return null;

  const drift = DRIFTS[hashId(o.id) % DRIFTS.length];
  const d = Math.max(0.5, o.duration);
  const base = {
    x: o.x,
    y: o.y,
    scale: o.scale,
    rotation: o.rotation,
    opacity: o.opacity,
  };

  return (
    <button
      onClick={() =>
        setKeyframes(o.id, [
          { t: 0, ...base, ease: "ease" },
          {
            t: d / 2,
            ...base,
            scale: o.scale * 1.09,
            x: o.x + drift[0] / 2,
            y: o.y + drift[1] / 2,
            ease: "ease",
          },
          {
            t: d,
            ...base,
            scale: o.scale * 1.18,
            x: o.x + drift[0],
            y: o.y + drift[1],
            ease: "ease",
          },
        ])
      }
      className="mt-2 w-full rounded border border-purple-500/50 px-3 py-1.5 text-purple-300 hover:bg-purple-500/10"
      title="Add slow zoom + drift (Ken Burns) with editable keyframes"
    >
      Ken Burns motion (auto zoom + drift)
    </button>
  );
}
