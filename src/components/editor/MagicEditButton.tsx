"use client";

import { useState } from "react";
import { runMagicEdit, type MagicGoal, type MagicResult } from "../../engine/magicEdit";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";

const GOALS: { id: MagicGoal; en: string; te: string; icon: string }[] = [
  { id: "reel", en: "Reel / Short", te: "రీల్ / షార్ట్", icon: "📱" },
  { id: "podcast", en: "Podcast clip", te: "పాడ్‌కాస్ట్", icon: "🎙️" },
  { id: "vlog", en: "Vlog", te: "వ్లాగ్", icon: "🌄" },
];

/** One tap: cut silence, caption, and apply the matching template. */
export default function MagicEditButton() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const [goal, setGoal] = useState<MagicGoal>("reel");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<MagicResult | null>(null);
  const [error, setError] = useState("");

  async function run() {
    if (busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    setStatus("");
    useEditorStore.getState().setPlaying(false);
    try {
      setResult(await runMagicEdit(goal, setStatus));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Magic edit failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-violet-400/30 bg-violet-400/5 p-2">
      <p className="text-xs font-semibold text-violet-200">
        {te ? "⚡ మ్యాజిక్ ఎడిట్" : "⚡ Magic edit"}
      </p>
      <p className="mt-0.5 text-[11px] leading-snug text-neutral-400">
        {te
          ? "సైలెన్స్ కట్ + క్యాప్షన్లు + టెంప్లేట్ — ఒక క్లిక్‌లో."
          : "Silence cut + captions + template, in one pass — on your device."}
      </p>
      <div className="mt-1.5 flex gap-1">
        {GOALS.map((g) => (
          <button
            key={g.id}
            onClick={() => setGoal(g.id)}
            disabled={busy}
            className={`flex-1 rounded px-1 py-1 text-[10px] font-semibold disabled:opacity-50 ${
              goal === g.id
                ? "bg-violet-400 text-black"
                : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
            }`}
            title={te ? g.te : g.en}
          >
            <span aria-hidden>{g.icon}</span> {te ? g.te : g.en}
          </button>
        ))}
      </div>
      <button
        onClick={() => void run()}
        disabled={busy || !hasTimeline}
        className="mt-1.5 w-full rounded bg-violet-500 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-400 disabled:opacity-50"
      >
        {busy
          ? te
            ? "పని జరుగుతోంది…"
            : "Working…"
          : te
            ? "మ్యాజిక్ ఎడిట్ చేయండి"
            : "Do the magic edit"}
      </button>
      {!hasTimeline && (
        <p className="mt-1 text-[10px] text-neutral-500">
          {te ? "మొదట ఒక వీడియో జోడించండి." : "Add a video first."}
        </p>
      )}
      {status && <p className="mt-1 text-[10px] text-neutral-400">{status}</p>}
      {error && <p className="mt-1 text-[10px] text-red-300">{error}</p>}
      {result && (
        <p className="mt-1 text-[10px] leading-snug text-violet-200">
          {te ? "పూర్తయింది" : "Done"}
          {result.removedSilence !== null
            ? ` · ${result.removedSilence.toFixed(1)}s ${te ? "సైలెన్స్ తొలగించారు" : "silence cut"}`
            : ""}
          {result.captions > 0 ? ` · ${result.captions} ${te ? "క్యాప్షన్లు" : "captions"}` : ""}
          {result.notes.length > 0 ? ` — ${result.notes.join(" ")}` : ""}
        </p>
      )}
    </div>
  );
}
