"use client";

import { useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { getSpeechEnvelope } from "../../engine/ducking";
import { speechSpans } from "../../lib/highlight";
import { analyzeHook, planAccents, type HookReport } from "../../lib/retention";
import { sfxById, sfxUrl } from "../../lib/sfx";
import { punchPlan } from "../../lib/punchPlan";
import { fmtTime, segDur, totalDuration } from "../../lib/timeline";

/**
 * Retention pass: the short-form editing checklist in one panel —
 * trim a dead intro before the first word, accent cuts and text pops
 * with SFX pattern interrupts, and punch-zoom every cut.
 */
export default function RetentionPanel() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<HookReport | null>(null);
  const [sfxId, setSfxId] = useState("whoosh-short");
  const [msg, setMsg] = useState("");
  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);

  async function analyze() {
    if (busy) return;
    setBusy(true);
    setMsg("Listening for the first word…");
    try {
      const st = useEditorStore.getState();
      const total = totalDuration(st.timeline);
      let speech: { start: number; end: number }[] = [];
      try {
        const env = await getSpeechEnvelope();
        if (env) speech = speechSpans(env.values, env.hop);
      } catch {
        speech = [];
      }
      const r = analyzeHook(speech, total);
      setReport(r);
      setMsg(
        !r.hasSpeech
          ? "No speech detected — the hook is purely visual here."
          : r.introSilence >= 1
            ? `First word at ${fmtTime(r.firstSpeechAt ?? 0)} — that's ${r.introSilence.toFixed(1)}s of dead intro viewers swipe past.`
            : `Hook starts fast (${r.introSilence.toFixed(1)}s to first word). Nice.`,
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function trimIntro() {
    const st = useEditorStore.getState();
    if (!report?.hasSpeech || report.firstSpeechAt === null) return;
    const end = Math.max(0, report.firstSpeechAt - 0.05);
    if (end < 0.8) {
      setMsg("Intro is already tight.");
      return;
    }
    st.deleteRanges([{ start: 0, end }]);
    setMsg(`Trimmed ${end.toFixed(1)}s of dead intro. Undo brings it back.`);
    setReport(null);
  }

  function addAccents() {
    const st = useEditorStore.getState();
    const entry = sfxById(sfxId);
    if (!entry) return;
    const total = totalDuration(st.timeline);
    const times: number[] = [];
    let acc = 0;
    for (const seg of st.timeline) {
      acc += segDur(seg);
      times.push(acc);
    }
    for (const t of st.texts) times.push(t.start);
    const accents = planAccents(times, { max: 24, minGap: 1.2, total });
    if (!accents.length) {
      setMsg("No cuts or text pops to accent yet.");
      return;
    }
    for (const t of accents) {
      st.addAudio(
        {
          id: crypto.randomUUID(),
          name: `SFX ${entry.name}`,
          url: sfxUrl(entry),
          duration: entry.duration,
        },
        { start: t, fit: false },
      );
    }
    setMsg(
      `Placed ${accents.length} “${entry.name}” accent${accents.length === 1 ? "" : "s"} on cuts and text pops.`,
    );
  }

  function punchZooms() {
    const st = useEditorStore.getState();
    const plan = punchPlan(st.timeline, { amount: 0.1, style: "alternate" });
    if (!plan.pieces.length) {
      setMsg(
        plan.skipped > 0
          ? "These cuts already have a camera move."
          : "Add at least two cuts first.",
      );
      return;
    }
    st.applyXfPlan(plan.pieces);
    setMsg(`Punch-zoomed ${plan.pieces.length} cuts.`);
  }

  const btn =
    "min-h-[40px] rounded bg-white/[0.07] px-2.5 py-1.5 text-xs font-semibold hover:bg-white/[0.12] disabled:opacity-40";

  return (
    <div className="rounded-xl border border-white/10">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:bg-white/[0.05]"
      >
        <span>🎯 Retention pass</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/[0.07] p-3">
          <p className="text-[11px] leading-snug text-neutral-500">
            Short-form viewers decide in ~1.5 seconds. This pass checks
            your hook, trims dead air before the first word, and sprinkles
            pattern interrupts (SFX + punch zooms) so attention never
            drifts.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={analyze} disabled={busy || !hasTimeline} className={btn}>
              {busy ? "Checking…" : "Check my hook"}
            </button>
            <button
              onClick={trimIntro}
              disabled={busy || !report?.hasSpeech || report.introSilence < 1}
              className="min-h-[40px] rounded bg-cyan-400 px-2.5 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-cyan-300 disabled:bg-neutral-800 disabled:text-neutral-500"
            >
              Trim dead intro
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={sfxId}
              onChange={(e) => setSfxId(e.target.value)}
              className="min-h-[40px] rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs"
              aria-label="Accent sound"
            >
              {["whoosh-short", "pop", "ding", "riser-short", "whoosh", "blip"].map(
                (id) => (
                  <option key={id} value={id}>
                    {sfxById(id)?.name ?? id}
                  </option>
                ),
              )}
            </select>
            <button onClick={addAccents} disabled={busy || !hasTimeline} className={btn}>
              Accent cuts & text
            </button>
            <button onClick={punchZooms} disabled={busy || !hasTimeline} className={btn}>
              Punch-zoom cuts
            </button>
          </div>
          {msg && <p className="text-xs text-cyan-300">{msg}</p>}
        </div>
      )}
    </div>
  );
}
