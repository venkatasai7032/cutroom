"use client";

import { useState } from "react";
import { useProjectStore } from "../../store/projectStore";

/**
 * "Studio voice" one-click: the export-time audio chain creators
 * otherwise assemble by hand — denoise (spectral), broadcast dialogue
 * EQ/levelling, and loudness normalisation to the platform target.
 * Everything here applies at export; toggles mirror the project
 * settings so other panels stay in sync.
 */
const PRESETS = [
  {
    id: "creator",
    name: "Creator −14 LUFS",
    blurb: "YouTube / Instagram standard. Safe default for voice videos.",
    denoise: "mild" as const,
    lufs: -14,
  },
  {
    id: "podcast",
    name: "Podcast −16 LUFS",
    blurb: "Stronger cleanup for noisy rooms and long talking-head.",
    denoise: "strong" as const,
    lufs: -16,
  },
  {
    id: "broadcast",
    name: "Broadcast −23 LUFS",
    blurb: "TV-style loudness for ads and client deliveries.",
    denoise: "mild" as const,
    lufs: -23,
  },
];

export default function StudioVoicePanel() {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const denoise = useProjectStore((s) => s.denoise);
  const voiceEnhance = useProjectStore((s) => s.voiceEnhance);
  const normalizeAudio = useProjectStore((s) => s.normalizeAudio);
  const targetLufs = useProjectStore((s) => s.targetLufs);

  function applyPreset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    const ps = useProjectStore.getState();
    ps.setDenoise(p.denoise);
    ps.setVoiceEnhance(true);
    ps.setNormalizeAudio(true);
    ps.setTargetLufs(p.lufs);
    setMsg(
      `Studio voice on: denoise ${p.denoise}, dialogue EQ + levelling, loudness ${p.lufs} LUFS at export.`,
    );
  }

  function off() {
    const ps = useProjectStore.getState();
    ps.setDenoise("off");
    ps.setVoiceEnhance(false);
    ps.setNormalizeAudio(false);
    setMsg("Studio voice chain off — original audio passes through.");
  }

  const active =
    voiceEnhance && normalizeAudio
      ? `${denoise} denoise · ${targetLufs} LUFS`
      : "off";

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>🎙️ Studio voice</span>
        <span className="text-xs font-normal text-neutral-500">{active}</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/[0.07] p-3">
          <p className="text-[11px] leading-snug text-neutral-500">
            One click runs the full voice chain at export: noise
            removal, broadcast dialogue EQ, and loudness to platform
            standard — so the voice never sounds quiet next to music.
          </p>
          <div className="space-y-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p.id)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-left hover:border-cyan-400/50 hover:bg-white/[0.08]"
              >
                <span>
                  <span className="block text-xs font-bold text-neutral-100">
                    {p.name}
                  </span>
                  <span className="block text-[10px] text-neutral-500">
                    {p.blurb}
                  </span>
                </span>
                <span className="text-cyan-300">▶</span>
              </button>
            ))}
          </div>
          <button
            onClick={off}
            className="min-h-[40px] rounded bg-white/[0.07] px-2.5 py-1.5 text-xs font-semibold hover:bg-white/[0.12]"
          >
            Turn chain off
          </button>
          {msg && <p className="text-xs text-cyan-300">{msg}</p>}
        </div>
      )}
    </div>
  );
}
