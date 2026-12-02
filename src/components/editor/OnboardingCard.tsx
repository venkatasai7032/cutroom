"use client";

import { useState } from "react";
import { createDemoProject } from "../../engine/demo";
import { useEditorStore } from "../../store/editorStore";
import { useExportStore } from "../../store/exportStore";
import { useOnboardingStore } from "../../store/onboardingStore";
import { useUiStore } from "../../store/uiStore";

/** First-run checklist: four steps, a demo project, and a way to hide it. */
export default function OnboardingCard() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const dismissed = useOnboardingStore((s) => s.dismissed);
  const dismiss = useOnboardingStore((s) => s.dismiss);
  const hasClips = useEditorStore((s) => s.clips.length > 0);
  const hasStyle = useEditorStore((s) => s.timeline.some((seg) => !!seg.fx));
  const hasCaptions = useEditorStore((s) => s.texts.some((t) => !!t.words?.length));
  const exported = useExportStore((s) => !!s.url);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (dismissed) return null;

  const steps = [
    { done: hasClips, label: te ? "క్లిప్‌లు జోడించండి" : "Add your clips" },
    { done: hasStyle, label: te ? "టెంప్లేట్ లేదా లుక్ వేయండి" : "Pick a template or look" },
    { done: hasCaptions, label: te ? "ఆటో క్యాప్షన్లు" : "Run Auto captions" },
    { done: exported, label: te ? "ఎక్స్‌పోర్ట్ చేయండి" : "Export once" },
  ];
  const done = steps.filter((s) => s.done).length;

  async function demo() {
    if (busy) return;
    setBusy(true);
    setMsg(te ? "డెమో క్లిప్‌లు తయారవుతున్నాయి…" : "Drawing demo clips…");
    try {
      await createDemoProject((m) => setMsg(m));
      setMsg(te ? "డెమో సిద్ధం — ప్లే నొక్కండి!" : "Demo ready — hit play!");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not build the demo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-cyan-400/30 bg-cyan-400/5 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-cyan-200">
          {te ? "మొదలుపెట్టండి" : "Get started"} · {done}/{steps.length}
        </p>
        <button
          onClick={dismiss}
          className="text-[11px] text-neutral-500 hover:text-neutral-200"
          aria-label="Hide checklist"
        >
          ✕
        </button>
      </div>
      <ul className="mt-1.5 space-y-1">
        {steps.map((s) => (
          <li key={s.label} className="flex items-start gap-1.5 text-[11px]">
            <span className={s.done ? "text-cyan-300" : "text-neutral-600"}>
              {s.done ? "✓" : "○"}
            </span>
            <span className={s.done ? "text-neutral-400 line-through" : "text-neutral-300"}>
              {s.label}
            </span>
          </li>
        ))}
      </ul>
      <button
        onClick={() => void demo()}
        disabled={busy}
        className="mt-2 w-full rounded bg-cyan-400 px-2 py-1.5 text-[11px] font-semibold text-black hover:bg-cyan-300 disabled:opacity-60"
      >
        {busy ? (te ? "తయారవుతోంది…" : "Building…") : te ? "డెమో ప్రాజెక్ట్ చూడండి" : "Try a demo project"}
      </button>
      {msg && <p className="mt-1 text-[10px] leading-snug text-neutral-400">{msg}</p>}
    </div>
  );
}
