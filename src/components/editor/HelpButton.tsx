"use client";

import Link from "next/link";
import { useState } from "react";
import { ACTION_LABELS, formatCombo } from "../../lib/shortcuts";
import { useUiStore } from "../../store/uiStore";
import { startEditorTour } from "../../lib/tour";

/** Floating help: the four-step tour, shortcuts and the privacy promise. */
export default function HelpButton() {
const bindings = useUiStore((s) => s.bindings);
const [open, setOpen] = useState(false);

  const steps = [
        "Press “+ Video” in the media panel and pick your clips.",
        "Drag clips on the timeline to reorder, drag their edges to trim (hold Alt to roll the edit).",
        "Style it fast with ✨ Templates or ⚡ Magic edit — look, captions and audio in one pass.",
        "Hit Export, choose 9:16 / 1:1 / 4K and the file is saved on your device.",
      ];

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={"Help"}
        className="fixed bottom-3 left-3 z-40 h-9 w-9 rounded-full border border-neutral-700 bg-neutral-900/90 text-sm font-bold text-neutral-300 shadow-lg hover:border-cyan-400 hover:text-cyan-300"
      >
        ?
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-3 sm:items-center"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-neutral-700 bg-neutral-950 p-4 text-sm text-neutral-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-bold">
                {"Cutroom help"}
              </h2>
              <button
                onClick={() => setOpen(false)}
                className="text-neutral-500 hover:text-neutral-200"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <button
              onClick={() => {
                setOpen(false);
                startEditorTour();
              }}
              className="mt-3 min-h-[44px] w-full rounded bg-cyan-400 px-3 py-2 text-xs font-semibold text-neutral-950 hover:bg-cyan-300"
            >
              ▶ Take the 1-minute editor tour
            </button>

            <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-cyan-300">
              {"Four steps"}
            </h3>
            <ol className="mt-1 list-decimal space-y-1 pl-4 text-neutral-300">
              {steps.map((s) => (
                <li key={s} className="text-[13px] leading-snug">
                  {s}
                </li>
              ))}
            </ol>

            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-cyan-300">
              {"New tools"}
            </h3>
            <ul className="mt-1 space-y-1 text-[12px] leading-snug text-neutral-300">
              {([
                    "🎬 VFX overlays: Overlays tab → Fire / Lightning / Blood / Smoke / Magic / Weather + a style — drag, blend and trim like any layer; preview = export.",
                    "🖌 Roto brush: select a clip → Properties → paint + subject / − background to fix the AI matte, then remove, blur, colour or replace the background.",
                    "🎞 Long video → Shorts: Tools tab — finds the best moments of a long video and downloads each as its own vertical short, captions and subject tracking included.",
                    "🎨 Cinematic LUTs: Effects tab → 12 built-in film looks with a strength slider; download any .cube for Premiere / DaVinci.",
                    "🔇 Chapters & censor: Subtitle tools export YouTube chapters and bleep swear words automatically.",
                    "🎙 Multicam: sync the angles, press 1-9 to cut, ⚡ auto-cut when the speaker changes.",
                    "🔊 Sound lock: tap a camera number to keep that one track under every cut.",
                    "🎚 J / L cuts: shift the sound ±1.5 s in Properties, or use a preset.",
                    "📈 Volume line: draw the level on a clip or a music track; “Duck under speech” does it for you.",
                    "✂️ “Cuts on the pause” nudges auto cuts off the first consonant.",
                    "🗂️ Sequences: insert another project, fold the group with ▾ and save it back out with ⤓.",
                    "🔗 Relink media: if a file is gone, Project check lists it — pick the file again and the cut stays.",
                    "⛓ Linked sequences: an inserted run remembers its project — press ⟳ to pull the source edits in, in place.",
                    "⏩ Speed up pauses: race through the quiet gaps at 2×/3×/4× without cutting them — looks, transitions and volume stay.",
                    "📦 Target size: cap an export at 8 / 16 / 25 / 50 MB and the bitrate is worked out to fit.",
                    "⚡ Punch every cut: a short zoom on each new shot, while your own camera moves stay untouched.",
                    "⇋ Mirror: flip selfie footage left to right — the ⇋ button sits with the transform sliders.",
                    "🎞 Auto B-roll: your spare clips and images cover the quiet gaps as a layer, without cutting anything.",
                    "∿ Custom curves: pick “Custom ∿” on a keyframe for real bezier handles — presets or your own x1/y1/x2/y2, overshoot allowed.",
                  ]
              ).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>

            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-cyan-300">
              {"Shortcuts"}
            </h3>
            <dl className="mt-1 grid grid-cols-2 gap-1">
              {Object.entries(ACTION_LABELS).map(([action, label]) => (
                <div key={action} className="flex items-center justify-between gap-2 rounded bg-neutral-900 px-2 py-1 text-[11px]">
                  <dt className="truncate text-neutral-400">{label}</dt>
                  <dd className="font-mono text-neutral-200">
                    {formatCombo(bindings[action as keyof typeof bindings] ?? "")}
                  </dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 rounded bg-neutral-900 px-2 py-1 text-[11px]">
                <dt className="text-neutral-400">{"Command palette"}</dt>
                <dd className="font-mono text-neutral-200">⌘K / Ctrl+K</dd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded bg-neutral-900 px-2 py-1 text-[11px]">
                <dt className="text-neutral-400">{"Roll edit"}</dt>
                <dd className="font-mono text-neutral-200">Alt + drag</dd>
              </div>
            </dl>
            <p className="mt-1 text-[11px] text-neutral-500">
              {"You can remap them — open “Keyboard” in the media panel."}
            </p>

            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-cyan-300">
              {"Your data"}
            </h3>
            <p className="mt-1 text-[13px] leading-snug text-neutral-300">
              {"Nothing is uploaded. Projects live in this browser's IndexedDB — use Project backup (.json) to keep a copy on disk."}
            </p>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <Link
                href="/projects"
                className="rounded bg-neutral-800 px-3 py-1.5 hover:bg-neutral-700"
              >
                {"Your projects"}
              </Link>
              <Link href="/" className="rounded bg-neutral-800 px-3 py-1.5 hover:bg-neutral-700">
                {"Home"}
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
