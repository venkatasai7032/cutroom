"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";
import { getSpeechEnvelope } from "../../engine/ducking";
import { boundaryTimes, planSnaps } from "../../lib/cutSnap";

/**
 * "Cuts on the pause": every boundary is nudged to the quietest nearby moment
 * so auto edits stop clipping the first consonant of a line.
 */
export default function SnapCutsPanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const run = async () => {
    const st = useEditorStore.getState();
    const cuts = boundaryTimes(st.timeline);
    if (cuts.length === 0) {
      setMsg(te ? "కట్ చేయడానికి రెండు క్లిప్‌లు కావాలి." : "Needs at least two clips.");
      return;
    }
    setBusy(true);
    setMsg(te ? "ఆడియో చూస్తోంది…" : "Reading the audio…");
    try {
      const env = await getSpeechEnvelope();
      if (!env) {
        setMsg(te ? "ఈ క్లిప్‌లలో ఆడియో లేదు." : "These clips have no audio.");
        return;
      }
      const moves = planSnaps(cuts, env.values, env.hop);
      const changed = moves.filter((m) => Math.abs(m.to - m.from) > 0.005).length;
      if (changed === 0) {
        setMsg(te ? "అన్ని కట్స్ ఇప్పటికే పాజ్‌ల్లో ఉన్నాయి." : "Every cut already sits in a pause.");
        return;
      }
      useEditorStore.getState().snapCuts(moves);
      setMsg(
        te
          ? `${changed} కట్‌లు పాజ్‌లకు జరిగాయి.`
          : `Nudged ${changed} cut${changed === 1 ? "" : "s"} into a pause.`
      );
    } catch {
      setMsg(te ? "ఆడియో చదవలేకపోయాం." : "Could not read the audio.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="rounded border border-neutral-800 px-2 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold">
        {te ? "కట్స్ పాజ్‌లకు సరిపెట్టు" : "Cuts on the pause"}
      </summary>
      <div className="mt-1.5 space-y-1">
        <button
          onClick={() => void run()}
          disabled={busy}
          className="w-full rounded bg-neutral-800 px-2 py-1 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
        >
          {busy
            ? te
              ? "చూస్తోంది…"
              : "Working…"
            : te
              ? "ప్రతి కట్‌ను పాజ్‌లో పెట్టు"
              : "Nudge every cut into a pause"}
        </button>
        <p className="text-[10px] leading-snug text-neutral-500">
          {te
            ? "ఆటో కట్స్ మాట మొదటి అక్షరాన్ని కత్తిరించకుండా ±0.16s లోపు నిశ్శబ్దానికి జరుగుతాయి."
            : "Moves each cut up to ±0.16 s to the quietest moment, so no word is clipped."}
        </p>
        {msg && <p className="text-[11px] text-cyan-300">{msg}</p>}
      </div>
    </details>
  );
}
