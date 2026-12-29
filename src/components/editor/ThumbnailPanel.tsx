"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { locate, sourceTimeAt } from "../../lib/timeline";
import { ASPECTS, type AspectId } from "../../lib/aspect";

/**
 * Thumbnail maker: grabs the current frame (at the playhead), blows
 * it up to a platform-ready size and stamps a big 2–4 word headline
 * over it — the exact formula top creators use. Downloads as PNG.
 * Pick the frame first (scrub the playhead), then export.
 */
const SIZES: Record<string, { w: number; h: number }> = {
  "16:9": { w: 1280, h: 720 },
  "9:16": { w: 1080, h: 1920 },
  "1:1": { w: 1080, h: 1080 },
};

function waitSeek(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      cleanup();
      resolve();
    };
    const cleanup = () => {
      v.removeEventListener("seeked", done);
      v.removeEventListener("error", fail);
    };
    const fail = () => {
      cleanup();
      reject(new Error("Could not read this frame."));
    };
    v.addEventListener("seeked", done);
    v.addEventListener("error", fail);
    v.currentTime = t;
    // Some browsers fire seeked before we attach only if cached; guard:
    if (Math.abs(v.currentTime - t) < 0.01 && v.readyState >= 2) {
      // already there — seeked may not fire again
      setTimeout(done, 60);
    }
  });
}

export default function ThumbnailPanel() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [headline, setHeadline] = useState("WATCH THIS");
  const [sizeId, setSizeId] = useState<AspectId>("16:9");
  const [color, setColor] = useState("#ffd400");
  const [msg, setMsg] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  async function capture() {
    if (busy) return;
    setBusy(true);
    setMsg("Grabbing the frame at the playhead…");
    try {
      const st = useEditorStore.getState();
      const loc = locate(st.timeline, st.playhead);
      if (!loc) throw new Error("Move the playhead over a clip first.");
      const seg = st.timeline[loc.index];
      if (!seg) throw new Error("Move the playhead over a clip first.");
      const clip = st.clips.find((c) => c.id === seg.clipId);
      if (!clip) throw new Error("Clip not found.");
      const srcT = Math.max(
        0,
        Math.min(clip.duration - 0.05, seg.start + sourceTimeAt(seg, loc.offset)),
      );
      const { w: W, h: H } = SIZES[sizeId] ?? SIZES["16:9"]!;

      const v = document.createElement("video");
      v.src = clip.url;
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        v.addEventListener("loadedmetadata", () => resolve(), { once: true });
        v.addEventListener("error", () => reject(new Error("Could not load the clip.")), { once: true });
      });
      await waitSeek(v, srcT);

      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      // Cover-fit the frame.
      const vw = v.videoWidth || W;
      const vh = v.videoHeight || H;
      const scale = Math.max(W / vw, H / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
      v.removeAttribute("src");
      v.load();

      // Bottom gradient for text legibility.
      const grad = ctx.createLinearGradient(0, H * 0.45, 0, H);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0,0.65)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, H * 0.45, W, H * 0.55);

      const text = headline.trim().toUpperCase();
      if (text) {
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        let fontPx = Math.round(W * 0.11);
        ctx.font = `900 ${fontPx}px Impact, "Arial Black", sans-serif`;
        // Shrink to fit width.
        while (ctx.measureText(text).width > W * 0.9 && fontPx > 20) {
          fontPx -= 6;
          ctx.font = `900 ${fontPx}px Impact, "Arial Black", sans-serif`;
        }
        ctx.lineWidth = Math.max(6, fontPx * 0.16);
        ctx.strokeStyle = "#000000";
        ctx.strokeText(text, W / 2, H * 0.94);
        ctx.fillStyle = color;
        ctx.fillText(text, W / 2, H * 0.94);
      }

      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `thumbnail-${sizeId.replace(":", "x")}.png`;
      a.click();
      setMsg(`Thumbnail saved (${W}×${H}). Tip: faces + 3 words win clicks.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>🖼️ Thumbnail maker</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/[0.07] p-3">
          <p className="text-[11px] leading-snug text-neutral-500">
            Scrub to your best frame, write 2–4 punchy words, export.
            Faces + huge text + high contrast is what gets clicked.
          </p>
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value.slice(0, 40))}
            placeholder="WATCH THIS"
            className="min-h-[44px] w-full rounded border border-neutral-700 bg-neutral-900 px-2.5 py-2 text-sm font-bold uppercase"
            aria-label="Thumbnail headline"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={sizeId}
              onChange={(e) => setSizeId(e.target.value as AspectId)}
              className="min-h-[40px] rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs"
              aria-label="Thumbnail size"
            >
              {ASPECTS.filter((a) => SIZES[a.id]).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} ({SIZES[a.id]!.w}×{SIZES[a.id]!.h})
                </option>
              ))}
            </select>
            <label className="flex min-h-[40px] items-center gap-1.5 rounded bg-white/[0.06] px-2 py-1 text-xs">
              Text
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-7 w-9 cursor-pointer bg-transparent"
                aria-label="Headline colour"
              />
            </label>
          </div>
          <button
            onClick={capture}
            disabled={busy || !hasTimeline}
            className="min-h-[44px] w-full rounded bg-cyan-400 px-3 py-2 text-sm font-bold text-neutral-950 hover:bg-cyan-300 disabled:bg-neutral-800 disabled:text-neutral-500"
          >
            {busy ? "Capturing…" : "📸 Capture frame + headline"}
          </button>
          {msg && <p className="text-xs text-cyan-300">{msg}</p>}
        </div>
      )}
    </div>
  );
}
