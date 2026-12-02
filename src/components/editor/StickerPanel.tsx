"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";

const EMOJIS = [
  "😂", "❤️", "🔥", "✨", "🎉", "👍", "😍", "😮",
  "💯", "⭐", "🚀", "🎯", "👉", "✅", "❌", "💡",
  "😎", "🥳", "💪", "🙌", "💥", "🎵", "🎬", "📌",
  "⚡", "🌟", "🍿", "😭", "🤔", "👏", "💎", "👀",
];

const COLORS = [
  "#ffffff", "#111111", "#ff3b30", "#ff9500", "#ffd60a",
  "#34c759", "#00c7be", "#32ade6", "#5856d6", "#af52de", "#ff2d55",
];

type ShapeId = "circle" | "rounded" | "triangle" | "star" | "arrow" | "bubble";

const SHAPES: { id: ShapeId; label: string }[] = [
  { id: "circle", label: "●" },
  { id: "rounded", label: "▢" },
  { id: "triangle", label: "▲" },
  { id: "star", label: "★" },
  { id: "arrow", label: "➜" },
  { id: "bubble", label: "💬" },
];

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: ShapeId,
  color: string,
  size: number
) {
  const c = size / 2;
  const r = size * 0.42;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.04;
  switch (shape) {
    case "circle":
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "rounded": {
      const s = size * 0.78;
      const rad = size * 0.18;
      ctx.beginPath();
      ctx.moveTo(c - s / 2 + rad, c - s / 2);
      ctx.arcTo(c + s / 2, c - s / 2, c + s / 2, c + s / 2, rad);
      ctx.arcTo(c + s / 2, c + s / 2, c - s / 2, c + s / 2, rad);
      ctx.arcTo(c - s / 2, c + s / 2, c - s / 2, c - s / 2, rad);
      ctx.arcTo(c - s / 2, c - s / 2, c + s / 2, c - s / 2, rad);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "triangle":
      ctx.beginPath();
      ctx.moveTo(c, c - r);
      ctx.lineTo(c + r, c + r * 0.9);
      ctx.lineTo(c - r, c + r * 0.9);
      ctx.closePath();
      ctx.fill();
      break;
    case "star":
      starPath(ctx, c, c, r);
      ctx.fill();
      break;
    case "arrow":
      ctx.beginPath();
      ctx.moveTo(size * 0.08, size * 0.38);
      ctx.lineTo(size * 0.58, size * 0.38);
      ctx.lineTo(size * 0.58, size * 0.2);
      ctx.lineTo(size * 0.94, size * 0.5);
      ctx.lineTo(size * 0.58, size * 0.8);
      ctx.lineTo(size * 0.58, size * 0.62);
      ctx.lineTo(size * 0.08, size * 0.62);
      ctx.closePath();
      ctx.fill();
      break;
    case "bubble": {
      const s = size * 0.76;
      const rad = size * 0.16;
      ctx.beginPath();
      ctx.moveTo(c - s / 2 + rad, c - s / 2);
      ctx.arcTo(c + s / 2, c - s / 2, c + s / 2, c + s / 2, rad);
      ctx.arcTo(c + s / 2, c + s / 2, c - s / 2, c + s / 2, rad);
      ctx.arcTo(c - s / 2, c + s / 2, c - s / 2, c - s / 2, rad);
      ctx.arcTo(c - s / 2, c - s / 2, c + s / 2, c - s / 2, rad);
      ctx.closePath();
      ctx.fill();
      // tail
      ctx.beginPath();
      ctx.moveTo(c - s * 0.18, c + s / 2 - 2);
      ctx.lineTo(c - s * 0.05, c + s / 2 + s * 0.18);
      ctx.lineTo(c + s * 0.06, c + s / 2 - 2);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
}

function emojiUrl(emoji: string) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${size * 0.8}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.fillText(emoji, size / 2, size * 0.54);
  return c.toDataURL("image/png");
}

function shapeUrl(shape: ShapeId, color: string) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  drawShape(ctx, shape, color, size);
  return c.toDataURL("image/png");
}

/** Emoji stickers and vector shapes, added as image layers. */
export default function StickerPanel() {
  const [color, setColor] = useState(COLORS[0]);
  const [open, setOpen] = useState(false);
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  function add(url: string, name: string) {
    if (!url || !hasTimeline) return;
    const assetId = crypto.randomUUID();
    useEditorStore.getState().addOverlay({
      id: assetId,
      name,
      url,
      kind: "image",
      width: 256,
      height: 256,
      duration: 0,
    });
    const item = useEditorStore
      .getState()
      .overlays.find((o) => o.assetId === assetId);
    if (item) {
      useEditorStore.getState().updateOverlay(item.id, {
        scale: 0.28,
        duration: Math.max(2, Math.min(5, item.duration)),
      });
    }
  }

  return (
    <div className="rounded border border-neutral-800">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={!hasTimeline}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-neutral-800 disabled:opacity-40"
      >
        <span>Stickers &amp; shapes</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-neutral-800 p-3">
          <div className="grid grid-cols-8 gap-1">
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => add(emojiUrl(e), `Sticker ${e}`)}
                title={`Add ${e}`}
                className="rounded px-1 py-1 text-xl leading-none hover:bg-neutral-800"
              >
                {e}
              </button>
            ))}
          </div>

          <div>
            <p className="mb-1 text-[11px] text-neutral-500">Shape colour</p>
            <div className="flex flex-wrap gap-1">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  title={c}
                  className={`h-6 w-6 rounded-full border ${
                    color === c ? "border-cyan-400 ring-1 ring-cyan-400" : "border-neutral-700"
                  }`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1">
            {SHAPES.map((s) => (
              <button
                key={s.id}
                onClick={() => add(shapeUrl(s.id, color), `Shape ${s.id}`)}
                title={s.id}
                className="rounded bg-neutral-800 py-2 text-lg leading-none hover:bg-neutral-700"
              >
                {s.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-neutral-500">
            Stickers are added as image layers at the playhead. Drag them on the
            preview, then keyframe or mask them like any other layer.
          </p>
        </div>
      )}
    </div>
  );
}
