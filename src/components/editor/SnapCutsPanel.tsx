"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { getSpeechEnvelope } from "../../engine/ducking";
import { boundaryTimes, planSnaps } from "../../lib/cutSnap";

/**
 * "Cuts on the pause": every boundary is nudged to the quietest nearby moment
 * so auto edits stop clipping the first consonant of a line.
 */
export default function SnapCutsPanel() {
const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const run = async () => {
    const st = useEditorStore.getState();
    const cuts = boundaryTimes(st.timeline);
    if (cuts.length === 0) {
      setMsg("Needs at least two clips.");
      return;
    }
    setBusy(true);
    setMsg("Reading the audio…");
    try {
      const env = await getSpeechEnvelope();
      if (!env) {
        setMsg("These clips have no audio.");
        return;
      }
      const moves = planSnaps(cuts, env.values, env.hop);
      const changed = moves.filter((m) => Math.abs(m.to - m.from) > 0.005).length;
      if (changed === 0) {
        setMsg("Every cut already sits in a pause.");
        return;
      }
      useEditorStore.getState().snapCuts(moves);
      setMsg(
        `Nudged ${changed} cut${changed === 1 ? "" : "s"} into a pause.`
      );
    } catch {
      setMsg("Could not read the audio.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="rounded border border-neutral-800 px-2 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold">
        {"Cuts on the pause"}
      </summary>
      <div className="mt-1.5 space-y-1">
        <button
          onClick={() => void run()}
          disabled={busy}
          className="w-full rounded bg-neutral-800 px-2 py-1 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
        >
          {busy
            ? "Working…"
            : "Nudge every cut into a pause"}
        </button>
        <p className="text-[10px] leading-snug text-neutral-500">
          {"Moves each cut up to ±0.16 s to the quietest moment, so no word is clipped."}
        </p>
        {msg && <p className="text-[11px] text-cyan-300">{msg}</p>}
      </div>
    </details>
  );
}
