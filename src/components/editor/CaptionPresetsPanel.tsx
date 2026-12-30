"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { CAPTION_PRESETS, presetPatch } from "../../lib/captionPresets";
import { usePremiumStore } from "../../store/premiumStore";
import { hasTeluguScript, toTenglish } from "../../lib/tenglish";
import { resolveRatio } from "../../lib/aspect";

/**
 * One-tap trending caption looks: restyles every caption overlay
 * (keeping its words/timings) and parks the text in the safe zone
 * for the current aspect ratio.
 */
export default function CaptionPresetsPanel() {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const captionCount = useEditorStore(
    (s) => s.texts.filter((t) => (t.words?.length ?? 0) > 0).length,
  );

  const premiumActive = usePremiumStore((s) => s.isActive());

  function apply(presetId: string) {
    const st = useEditorStore.getState();
    const preset = CAPTION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    if (preset.premium && !usePremiumStore.getState().requirePremium("caption-styles")) {
      return;
    }
    const r = resolveRatio(useProjectStore.getState().aspect, null);
    const aw = Math.max(r, 1);
    const ah = Math.max(1 / Math.max(r, 0.01), 1);
    const patch = presetPatch(preset, aw, ah);
    let n = 0;
    for (const t of st.texts) {
      if ((t.words?.length ?? 0) > 0) {
        st.updateText(t.id, patch);
        n++;
      }
    }
    setMsg(
      n
        ? `Applied “${preset.name}” to ${n} caption${n === 1 ? "" : "s"} — moved into the safe zone.`
        : "No captions yet — run Auto captions first, then pick a look.",
    );
  }

  function convertTenglish() {
    if (!usePremiumStore.getState().requirePremium("captions")) return;
    const st = useEditorStore.getState();
    let n = 0;
    for (const tx of st.texts) {
      const isCap = (tx.words?.length ?? 0) > 0;
      if (!isCap && !hasTeluguScript(tx.text)) continue;
      st.updateText(tx.id, {
        text: toTenglish(tx.text),
        words: tx.words?.map((w) => ({ ...w, text: toTenglish(w.text) })),
      });
      n++;
    }
    setMsg(
      n
        ? `Converted ${n} caption${n === 1 ? "" : "s"} to Tenglish (Roman letters).`
        : "No Telugu-script captions found — generate Telugu captions first.",
    );
  }

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>💬 Caption styles {captionCount ? `(${captionCount})` : ""}</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/[0.07] p-3">
          <p className="text-[11px] leading-snug text-neutral-500">
            Trending looks from Shorts/Reels. One tap restyles all your
            captions and keeps them clear of the app&apos;s buttons.
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {CAPTION_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => apply(p.id)}
                className="min-h-[44px] rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1.5 text-left hover:border-cyan-400/50 hover:bg-white/[0.08]"
                title={p.blurb}
              >
                <span className="block text-xs font-bold text-neutral-100">
                  {p.name}
                  {p.premium && !premiumActive ? (
                    <span className="ml-1 rounded bg-amber-300 px-1 py-0.5 text-[9px] font-bold text-neutral-950">
                      PRO
                    </span>
                  ) : null}
                </span>
                <span className="block truncate text-[10px] text-neutral-500">
                  {p.blurb}
                </span>
              </button>
            ))}
          </div>
          <button
            onClick={convertTenglish}
            disabled={!premiumActive && captionCount === 0}
            className="min-h-[40px] w-full rounded bg-fuchsia-400/15 px-2.5 py-1.5 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-400/25 disabled:opacity-40"
          >
            Convert captions to Tenglish (Roman Telugu)
          </button>
          {msg && <p className="text-xs text-cyan-300">{msg}</p>}
        </div>
      )}
    </div>
  );
}
