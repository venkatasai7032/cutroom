"use client";

import { useState } from "react";
import { getSpeechEnvelope } from "../../engine/ducking";
import { duckLine } from "../../lib/duckLine";
import type { VolumeKey } from "../../lib/volumeCurve";
import { useUiStore } from "../../store/uiStore";

/**
 * Writes a ducking line onto a music track from the main track's speech: full
 * level in the gaps, dipped under the voice, with a soft attack and release.
 * The line is ordinary automation afterwards, so it can be edited by hand.
 */
export default function AutoDuckButton({
  start,
  duration,
  onKeys,
}: {
  start: number;
  duration: number;
  onKeys: (keys: VolumeKey[] | undefined) => void;
}) {
  const te = useUiStore((s) => s.lang) === "te";
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const run = async () => {
    setBusy(true);
    setMsg(te ? "మాట ఎక్కడ ఉందో చూస్తోంది…" : "Listening for the voice…");
    try {
      const env = await getSpeechEnvelope();
      if (!env) {
        setMsg(te ? "మాట ట్రాక్‌లో ఆడియో లేదు." : "The main track has no audio.");
        return;
      }
      const keys = duckLine(env.values, env.hop, start, duration);
      if (keys.length === 0) {
        setMsg(te ? "డక్ చేయడానికి మాట కనిపించలేదు." : "No speech found to duck under.");
        return;
      }
      onKeys(keys);
      setMsg(
        te
          ? `లైన్ తయారైంది — ${keys.length} పాయింట్లు, ఇప్పుడు చేతితో సరిచేసుకోవచ్చు.`
          : `Line ready — ${keys.length} points, edit them by hand any time.`
      );
    } catch {
      setMsg(te ? "ఆడియో చదవలేకపోయాం." : "Could not read the audio.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button
        onClick={() => void run()}
        disabled={busy || duration <= 0.2}
        className="w-full rounded bg-neutral-800 px-2 py-1 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
      >
        {busy
          ? te
            ? "చూస్తోంది…"
            : "Working…"
          : te
            ? "🎚 మాట కింద ఆటో-డక్"
            : "🎚 Duck under speech"}
      </button>
      {msg && <p className="mt-0.5 text-[10px] text-cyan-300">{msg}</p>}
    </div>
  );
}
