"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  TOUR_START_EVENT,
  hasSeenTour,
  markTourSeen,
} from "../../lib/tour";

type Step = { anchor?: string; title: string; body: string };

const STEPS: Step[] = [
  {
    title: "Welcome to Cutroom 👋",
    body: "This 1-minute tour shows where everything lives — including the newest tools: VFX overlays, Roto Brush and the Shorts maker. Skip anytime; reopen it later from the ? help button.",
  },
  {
    anchor: "media",
    title: "Add your media",
    body: "Import videos, photos, music and stickers here. Everything stays on your device — nothing is uploaded.",
  },
  {
    anchor: "preview",
    title: "Preview",
    body: "Play and scrub here. What you see is exactly what exports — effects, masks, captions and VFX included, frame for frame.",
  },
  {
    anchor: "timeline",
    title: "Timeline",
    body: "Drag clips to reorder, pull their edges to trim, Split at the playhead (or press S). Ctrl/⌘ + scroll zooms the timeline.",
  },
  {
    anchor: "media",
    title: "Looks in one click",
    body: "Use the tabs in this panel: Templates and one-click looks, Effects with 12 cinematic LUTs (Teal & Orange, Noir, Bleach Bypass…), transitions and blend modes.",
  },
  {
    anchor: "media",
    title: "🎬 VFX overlays",
    body: "Open the Overlays tab → VFX overlays: pick Fire, Lightning, Blood, Smoke, Magic or Weather, then a style. It drops at the playhead — drag, resize, change blend or trim it like any layer.",
  },
  {
    anchor: "props",
    title: "🖌 Roto Brush",
    body: "Select a clip, then Properties → Roto brush. Paint + on the subject and − on the background to fix the AI matte, then remove, blur, colour or replace the background. (Tip: select a clip first if this panel looks empty.)",
  },
  {
    anchor: "media",
    title: "⚡ Shorts, automatically",
    body: "In the Tools section: Make Short turns your edit into one vertical short with captions and subject tracking. Long video → Shorts finds the best moments of a long video and downloads each as its own MP4.",
  },
  {
    anchor: "export",
    title: "Export & share",
    body: "Export MP4 or GIF in any size, or Batch export for every aspect at once. YouTube chapters, an EDL for Premiere/DaVinci and subtitle files live in the export and Subtitle tools menus.",
  },
  {
    title: "You're ready 🎉",
    body: "Stuck? Press ? (bottom-left) anytime for shortcuts and tips, or replay this tour. In Get started you can also load a demo project and play around safely — Undo is always there.",
  },
];

/**
 * First-run guided tour: spotlights each major editor area in turn.
 * Anchors are `data-tour` attributes on the media panel, preview stage,
 * timeline, properties panel and export button; steps whose anchor is
 * not currently mounted fall back to a centered card.
 */
export default function EditorTour() {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const step = STEPS[idx];
    if (!step?.anchor) {
      setRect(null);
      return;
    }
    const el = document.querySelector(`[data-tour="${step.anchor}"]`);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [idx]);

  const go = useCallback((next: number) => {
    setIdx(Math.max(0, Math.min(STEPS.length - 1, next)));
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    markTourSeen();
  }, []);

  // First visit: open once, shortly after the editor mounts.
  useEffect(() => {
    if (hasSeenTour()) return;
    const t = setTimeout(() => setOpen(true), 800);
    return () => clearTimeout(t);
  }, []);

  // External start (OnboardingCard / HelpButton).
  useEffect(() => {
    const handler = () => {
      setIdx(0);
      setOpen(true);
    };
    window.addEventListener(TOUR_START_EVENT, handler);
    return () => window.removeEventListener(TOUR_START_EVENT, handler);
  }, []);

  // Measure the anchor for the current step; keep it glued on scroll/resize.
  useEffect(() => {
    if (!open) return;
    const step = STEPS[idx];
    if (step?.anchor) {
      document
        .querySelector(`[data-tour="${step.anchor}"]`)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, idx, measure]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(idx + 1);
      else if (e.key === "ArrowLeft") go(idx - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, idx, go, close]);

  if (!open) return null;
  const step = STEPS[idx]!;
  const last = idx === STEPS.length - 1;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(340, vw - 24);
  let cardStyle: CSSProperties;
  if (!rect) {
    cardStyle = {
      left: "50%",
      top: "50%",
      transform: "translate(-50%, -50%)",
      width: cardW,
    };
  } else {
    const below = rect.bottom + 240 < vh;
    const left = Math.max(12, Math.min(rect.left, vw - cardW - 12));
    cardStyle = below
      ? { left, top: rect.bottom + 14, width: cardW }
      : {
          left,
          top: rect.top - 14,
          transform: "translateY(-100%)",
          width: cardW,
        };
  }

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-label="Editor tour">
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-xl ring-2 ring-cyan-300 transition-all duration-200"
          style={{
            left: rect.left - 6,
            top: rect.top - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.72)",
          }}
        />
      ) : (
        <div className="pointer-events-none fixed inset-0 bg-black/70" />
      )}
      <div
        ref={cardRef}
        className="fixed rounded-xl border border-cyan-300/30 bg-neutral-950 p-4 shadow-2xl"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-bold text-neutral-50">{step.title}</h3>
          <button
            onClick={close}
            className="shrink-0 text-neutral-500 hover:text-neutral-200"
            aria-label="Close tour"
          >
            ✕
          </button>
        </div>
        <p className="mt-1.5 text-[13px] leading-snug text-neutral-300">
          {step.body}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[11px] text-neutral-500">
            {idx + 1} / {STEPS.length}
          </span>
          <span className="flex items-center gap-1.5">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 w-1.5 rounded-full ${
                  i === idx ? "bg-cyan-300" : "bg-neutral-700"
                }`}
              />
            ))}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            onClick={close}
            className="min-h-[40px] rounded px-2 text-xs font-semibold text-neutral-400 hover:text-neutral-100"
          >
            Skip tour
          </button>
          <span className="flex gap-1.5">
            <button
              onClick={() => go(idx - 1)}
              disabled={idx === 0}
              className="min-h-[40px] rounded bg-neutral-800 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-40"
            >
              Back
            </button>
            <button
              onClick={() => (last ? close() : go(idx + 1))}
              className="min-h-[40px] rounded bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-cyan-300"
            >
              {last ? "Finish" : "Next"}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
