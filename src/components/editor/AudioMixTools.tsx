"use client";

import { useState } from "react";
import { useProjectStore } from "../../store/projectStore";
import { getSpeechEnvelope } from "../../engine/ducking";

export default function AudioMixTools() {
  const duck = useProjectStore((s) => s.duckMusic);
  const setDuck = useProjectStore((s) => s.setDuckMusic);
  const voice = useProjectStore((s) => s.voiceEnhance);
  const setVoice = useProjectStore((s) => s.setVoiceEnhance);
  const [msg, setMsg] = useState("");

  return (
    <div className="rounded border border-neutral-800 p-2">
      <label className="flex items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={duck}
          onChange={(e) => {
            const on = e.target.checked;
            setDuck(on);
            if (!on) {
              setMsg("");
              return;
            }
            setMsg("Analysing the main track…");
            getSpeechEnvelope()
              .then((env) =>
                setMsg(
                  env
                    ? "Music will duck under speech in the preview and the export."
                    : "The main track has no audio to analyse."
                )
              )
              .catch(() => setMsg("Could not analyse the main audio."));
          }}
          className="mt-0.5 accent-cyan-400"
        />
        <span>
          <span className="font-semibold">Duck music under speech</span>
          <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500">
            Lowers every music track automatically while the main track has
            dialogue. Runs on your device.
          </span>
        </span>
      </label>
      {msg && <p className="mt-1 text-[11px] text-neutral-500">{msg}</p>}
      <label className="mt-2 flex items-start gap-2 border-t border-neutral-800 pt-2 text-xs">
        <input
          type="checkbox"
          checked={voice}
          onChange={(e) => setVoice(e.target.checked)}
          className="mt-0.5 accent-cyan-400"
        />
        <span>
          <span className="font-semibold">Enhance voice</span>
          <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500">
            Cuts rumble and mud, lifts presence and air, then levels the dialogue
            on clips and video overlays. Same chain in preview and export.
          </span>
        </span>
      </label>
    </div>
  );
}
