"use client";

import { useEffect, useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { usePremiumStore } from "../../store/premiumStore";
import {
  VFX_CATEGORIES,
  VFX_VARIANTS,
  drawVfxFrame,
  type VfxVariant,
} from "../../lib/vfx";

/** Static preview frame for one variant card. */
function VfxThumb({ variant }: { variant: VfxVariant }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    drawVfxFrame(ctx, c.width, c.height, variant, 7, 1.15);
  }, [variant]);
  return (
    <canvas
      ref={ref}
      width={260}
      height={130}
      className="h-[64px] w-full rounded-lg bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.07),rgba(0,0,0,0.35))]"
      aria-hidden="true"
    />
  );
}

/**
 * Film VFX library: pick a category (Fire, Lightning, Smoke…), then a
 * style. Each variant is a procedural, animated overlay rendered live
 * in preview and export — drag/resize/trim it like any other layer.
 */
export default function VfxPanel() {
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState("fire");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const variants = VFX_VARIANTS.filter((v) => v.category === cat);

  function add(variant: VfxVariant) {
    if (!hasTimeline) return;
    if (!usePremiumStore.getState().requirePremium("effects")) return;
    const st = useEditorStore.getState();
    st.setPlaying(false);
    const assetId = crypto.randomUUID();
    st.addOverlay({
      id: assetId,
      name: `VFX ${variant.name}`,
      url: "",
      kind: "image",
      width: 640,
      height: 360,
      duration: 0,
      vfx: variant.id,
      vfxSeed: crypto.getRandomValues(new Uint32Array(1))[0],
    });
    const item = useEditorStore
      .getState()
      .overlays.find((o) => o.assetId === assetId);
    if (item) {
      st.updateOverlay(item.id, {
        scale: variant.scale,
        duration: variant.duration,
        blend: variant.blend,
        ...(variant.fit ? { fit: variant.fit } : {}),
      });
    }
  }

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={!hasTimeline}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05] disabled:opacity-40"
      >
        <span>VFX overlays</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-white/[0.07] p-3">
          <div className="flex flex-wrap gap-1.5">
            {VFX_CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                aria-pressed={cat === c.id}
                className={`min-h-[44px] rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  cat === c.id
                    ? "bg-cyan-400 text-neutral-950"
                    : "bg-white/[0.06] text-neutral-300 hover:bg-white/[0.1]"
                }`}
              >
                {c.icon} {c.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {variants.map((v) => (
              <button
                key={v.id}
                onClick={() => add(v)}
                disabled={!hasTimeline}
                className="group rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-left transition hover:border-cyan-300/40 hover:bg-white/[0.05] disabled:opacity-40"
                title={`Add ${v.name} at the playhead`}
              >
                <VfxThumb variant={v} />
                <span className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-bold text-neutral-100">
                    {v.name}
                  </span>
                  {v.blend === "screen" && (
                    <span className="shrink-0 rounded bg-white/[0.08] px-1 py-px text-[9px] font-semibold text-neutral-400">
                      Screen
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-[10px] leading-snug text-neutral-500">
                  {v.blurb}
                </span>
              </button>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-neutral-500">
            Tap a style to drop it at the playhead. Drag, resize, change
            blend or trim it like any layer — preview and export render it
            frame-by-frame.
          </p>
        </div>
      )}
    </div>
  );
}
