"use client";

import Link from "next/link";
import { useState } from "react";
import { ACTION_LABELS, formatCombo } from "../../lib/shortcuts";
import { useUiStore } from "../../store/uiStore";

/** Floating help: the four-step tour, shortcuts and the privacy promise. */
export default function HelpButton() {
  const lang = useUiStore((s) => s.lang);
  const bindings = useUiStore((s) => s.bindings);
  const te = lang === "te";
  const [open, setOpen] = useState(false);

  const steps = te
    ? [
        "మీడియా ప్యానెల్‌లో “+ వీడియో” నొక్కి క్లిప్‌లు జోడించండి.",
        "క్లిప్‌ను టైమ్‌లైన్‌లో లాగి క్రమం మార్చండి; అంచులను లాగి ట్రిమ్ చేయండి (Alt = రోల్).",
        "✨ టెంప్లేట్స్ లేదా ⚡ మ్యాజిక్ ఎడిట్ తో లుక్, క్యాప్షన్లు ఒక క్లిక్‌లో.",
        "Export నొక్కి 9:16 / 1:1 / 4K ఫైల్ డౌన్‌లోడ్ చేయండి.",
      ]
    : [
        "Press “+ Video” in the media panel and pick your clips.",
        "Drag clips on the timeline to reorder, drag their edges to trim (hold Alt to roll the edit).",
        "Style it fast with ✨ Templates or ⚡ Magic edit — look, captions and audio in one pass.",
        "Hit Export, choose 9:16 / 1:1 / 4K and the file is saved on your device.",
      ];

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={te ? "సహాయం" : "Help"}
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
                {te ? "కట్‌రూమ్ సహాయం" : "Cutroom help"}
              </h2>
              <button
                onClick={() => setOpen(false)}
                className="text-neutral-500 hover:text-neutral-200"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-cyan-300">
              {te ? "మొదటి 4 స్టెప్స్" : "Four steps"}
            </h3>
            <ol className="mt-1 list-decimal space-y-1 pl-4 text-neutral-300">
              {steps.map((s) => (
                <li key={s} className="text-[13px] leading-snug">
                  {s}
                </li>
              ))}
            </ol>

            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-cyan-300">
              {te ? "కొత్త టూల్స్" : "New tools"}
            </h3>
            <ul className="mt-1 space-y-1 text-[12px] leading-snug text-neutral-300">
              {(te
                ? [
                    "🎙 మల్టీక్యామ్: యాంగిల్స్ సింక్ చేసి 1-9 నొక్కి కట్ చేయండి; మాట మారినప్పుడు ⚡ ఆటో కట్.",
                    "🔊 సౌండ్ లాక్: Multicam లో ఒక కెమెరా సంఖ్యను నొక్కితే ఆ ఒకే ట్రాక్ అన్ని కట్‌ల కింద నడుస్తుంది.",
                    "🎚 J / L కట్: Properties లో సౌండ్‌ను ±1.5s జరపండి లేదా ప్రీసెట్ నొక్కండి.",
                    "📈 వాల్యూమ్ లైన్: క్లిప్/మ్యూజిక్ మీద లైన్ గీయండి; “మాట కింద ఆటో-డక్” ఒక క్లిక్.",
                    "✂️ “కట్స్ పాజ్‌లకు” — ఆటో కట్స్ మాటను కత్తిరించకుండా చేస్తుంది.",
                    "🗂️ సీక్వెన్స్: వేరే ప్రాజెక్ట్‌ను లోపలికి చేర్చి, గ్రూప్‌ను ▾ తో మడతపెట్టి, ⤓ తో మళ్లీ ప్రాజెక్ట్‌గా సేవ్ చేయండి.",
                    "🔗 మీడియా లింక్: ఫైల్ కనిపించకపోతే ప్రాజెక్ట్ తనిఖీలో 🔗 నొక్కి ఆ ఫైల్ ఇవ్వండి; కట్ మొత్తం అలాగే ఉంటుంది.",
                    "⛓ లింక్డ్ సీక్వెన్స్: చేర్చిన రన్ మూల ప్రాజెక్ట్‌ను గుర్తుపెట్టుకుంటుంది — ⟳ నొక్కితే అక్కడే నవీకరణ.",
                    "⏩ పాజ్‌ల వేగం: మౌనాన్ని కత్తిరించకుండా 2×/3×/4× వేగంతో దాటించండి — లుక్, ట్రాన్సిషన్, వాల్యూమ్ అలాగే ఉంటాయి.",
                    "📦 టార్గెట్ సైజు: ఎక్స్‌పోర్ట్‌ను 8/16/25/50 MB లోపు కట్టడి చేయండి — బిట్‌రేట్ దానికి తగ్గట్టు లెక్కిస్తుంది.",
                    "⚡ కట్‌లకు పంచ్: ప్రతి కట్‌కు చిన్న జూమ్ — మీ కెమెరా మూవ్‌లు అలాగే ఉంటాయి.",
                    "⇋ మిర్రర్: సెల్ఫీ ఫుటేజీని ఎడమ-కుడి తిప్పండి — Transform లో ⇋ బటన్.",
                    "🎞 ఆటో B-రోల్: మాట లేని పాజ్‌ల మీద మీ ఖాళీ క్లిప్‌లను పై పొరగా వేస్తుంది — ఏదీ కత్తిరించదు.",
                    "∿ కస్టమ్ కర్వ్: కీఫ్రేమ్ దగ్గర “Custom ∿” ఎంచుకుని x1/y1/x2/y2 లేదా ప్రీసెట్ ఇవ్వండి (ఓవర్‌షూట్ కూడా).",
                  ]
                : [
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
              {te ? "షార్ట్‌కట్స్" : "Shortcuts"}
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
                <dt className="text-neutral-400">{te ? "కమాండ్ ప్యాలెట్" : "Command palette"}</dt>
                <dd className="font-mono text-neutral-200">⌘K / Ctrl+K</dd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded bg-neutral-900 px-2 py-1 text-[11px]">
                <dt className="text-neutral-400">{te ? "రోల్ ఎడిట్" : "Roll edit"}</dt>
                <dd className="font-mono text-neutral-200">Alt + drag</dd>
              </div>
            </dl>
            <p className="mt-1 text-[11px] text-neutral-500">
              {te
                ? "మీరు షార్ట్‌కట్స్ మార్చుకోవచ్చు — మీడియా ప్యానెల్‌లో Keyboard తెరవండి."
                : "You can remap them — open “Keyboard” in the media panel."}
            </p>

            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-cyan-300">
              {te ? "మీ డేటా" : "Your data"}
            </h3>
            <p className="mt-1 text-[13px] leading-snug text-neutral-300">
              {te
                ? "వీడియో ఎక్కడికీ అప్‌లోడ్ అవ్వదు. ప్రాజెక్ట్‌లు మీ బ్రౌజర్ IndexedDB లో ఉంటాయి; బ్యాకప్ కోసం Project backup (.json) వాడండి."
                : "Nothing is uploaded. Projects live in this browser's IndexedDB — use Project backup (.json) to keep a copy on disk."}
            </p>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <Link
                href="/projects"
                className="rounded bg-neutral-800 px-3 py-1.5 hover:bg-neutral-700"
              >
                {te ? "ప్రాజెక్ట్‌లు" : "Your projects"}
              </Link>
              <Link href="/" className="rounded bg-neutral-800 px-3 py-1.5 hover:bg-neutral-700">
                {te ? "ముఖ్య పేజీ" : "Home"}
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
