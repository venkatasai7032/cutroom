"use client";

import { useRef, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { useProjectStore } from "../../store/projectStore";
import { TEMPLATES } from "../../lib/templates";
import { SOCIAL_LUFS } from "../../lib/loudnessPresets";
import { resolveRatio } from "../../lib/aspect";
import { reframeFromSamples } from "../../lib/reframe";
import { outputLocalAtSource, segDur } from "../../lib/timeline";
import { removeSilences } from "../../engine/silence";
import { trackFace, trackSubject } from "../../engine/reframe";
import { generateCaptions } from "../../engine/captions";
import { useModelConsent } from "../../lib/useModelConsent";
import { ModelDownloadDialog } from "./ModelDownloadDialog";

/**
 * One-click Short/Reel maker: applies a template (shape + look + captions
 * style), optionally cuts silences, cuts on the beat, tracks the subject
 * into the tall frame, adds Whisper captions and sets social loudness.
 * Every step is on-device and undoable.
 */
export default function MakeShortPanel() {
  const [open, setOpen] = useState(false);
  const [templateId, setTemplateId] = useState("reels-beat");
  const [doSilences, setDoSilences] = useState(true);
  const [doBeats, setDoBeats] = useState(false);
  const [doReframe, setDoReframe] = useState(true);
  const [reframeMode, setReframeMode] = useState<"subject" | "face">("subject");
  const [doCaptions, setDoCaptions] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const cancelRef = useRef(false);

  const hasTimeline = useEditorStore((s) => s.timeline.length > 0);
  const beats = useProjectStore((s) => s.beats);
  const {
    model: whisperModel,
    ready: captionsReady,
    dialogOpen,
    request,
    onConfirm,
    onCancel,
  } = useModelConsent("whisper");

  async function run() {
    if (busy) return;
    const ed = useEditorStore.getState();
    if (ed.timeline.length === 0) return;
    if (doCaptions) {
      const ok = await request();
      if (!ok) return; // user cancelled the model download dialog
    }
    setBusy(true);
    setError("");
    cancelRef.current = false;
    ed.setPlaying(false);
    const notes: string[] = [];
    try {
      // 1) Shape + look + caption style + transitions in one undo step.
      setStatus("Applying template…");
      ed.applyTemplate(templateId);
      useProjectStore.getState().setNormalizeAudio(true);
      useProjectStore.getState().setTargetLufs(SOCIAL_LUFS);

      // 2) Optional: cut the quiet gaps out.
      if (doSilences && !cancelRef.current) {
        try {
          const r = await removeSilences({
            thresholdDb: -36,
            minSilence: 0.4,
            padding: 0.08,
            onStatus: setStatus,
          });
          notes.push(`removed ${r.removed.toFixed(1)}s of silence`);
        } catch (e) {
          notes.push(
            `silence step skipped (${e instanceof Error ? e.message : "no audio"})`,
          );
        }
      }

      // 3) Optional: cut on every second beat with a zoom transition.
      if (doBeats && beats.length > 1 && !cancelRef.current) {
        const st = useEditorStore.getState();
        st.cutAtTimes(beats.filter((_, i) => i % 2 === 0));
        const after = useEditorStore.getState();
        after.timeline.forEach((seg, i) => {
          if (i > 0) after.setTransition(seg.id, { type: "zoom-in", duration: 0.3 });
        });
        notes.push("cut on the beat");
      }

      // 4) Optional: track the subject into the template's frame shape.
      if (doReframe && !cancelRef.current) {
        const st = useEditorStore.getState();
        const firstClip = st.clips.find((c) => c.id === st.timeline[0]?.clipId) ?? null;
        // Read the aspect AFTER the template step (it may have changed it).
        const stageAR = resolveRatio(useProjectStore.getState().aspect, firstClip);
        const plans: { id: string; xf: import("../../store/editorStore").Segment["xf"] }[] = [];
        let tracked = 0;
        for (let i = 0; i < st.timeline.length; i++) {
          if (cancelRef.current) break;
          const seg = st.timeline[i];
          const clip = st.clips.find((c) => c.id === seg.clipId);
          if (!clip) continue;
          setStatus(
            `Tracking ${reframeMode === "face" ? "face" : "subject"} ${i + 1}/${st.timeline.length}…`,
          );
          try {
            const trackOpts = {
              url: clip.url,
              start: seg.start,
              end: seg.end,
              isCancelled: () => cancelRef.current,
            };
            const samples =
              reframeMode === "face"
                ? await trackFace(trackOpts)
                : await trackSubject(trackOpts);
            const res = reframeFromSamples(samples, {
              clipAR: clip.width / clip.height,
              stageAR,
              duration: segDur(seg),
              localOf: (t) => outputLocalAtSource(seg, t),
            });
            if (res.scale > 1.001) {
              plans.push({
                id: seg.id,
                xf: { scale: res.scale, x: res.x, y: res.y, rotation: seg.xf?.rotation ?? 0, keys: res.keys },
              });
              tracked++;
            }
          } catch {
            // One unreadable clip should not sink the whole wizard.
          }
        }
        if (plans.length > 0) {
          const now = useEditorStore.getState();
          now.beginEdit();
          for (const p of plans) now.updateSegment(p.id, { xf: p.xf });
          notes.push(
            `${reframeMode === "face" ? "face tracked" : "subject tracked"} in ${tracked} clip${tracked === 1 ? "" : "s"}`,
          );
        } else if (reframeMode === "face") {
          notes.push("no faces found to track — template crop kept");
        }
      }

      // 5) Optional: on-device Whisper captions.
      if (doCaptions && !cancelRef.current) {
        try {
          const items = await generateCaptions({
            model: "fast",
            language: "auto",
            karaoke: true,
            onStatus: setStatus,
          });
          useEditorStore.getState().addCaptions(items);
          notes.push(`${items.length} captions added`);
        } catch (e) {
          notes.push(
            `captions skipped (${e instanceof Error ? e.message : "failed"})`,
          );
        }
      }

      setStatus(
        cancelRef.current
          ? "Stopped — finished steps are kept. Undo returns further."
          : `Short ready: loudness set to ${SOCIAL_LUFS} LUFS${notes.length ? ` · ${notes.join(" · ")}` : ""}. Export when happy.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const check = "flex items-center gap-2 text-xs text-neutral-300";
  const box = "h-3.5 w-3.5 accent-cyan-400";

  return (
    <div className="rounded border border-cyan-900/60 bg-cyan-950/20">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold hover:text-cyan-400"
      >
        <span>⚡ Make Short (one-click)</span>
        <span className="text-neutral-500">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-neutral-800 p-3 text-sm">
          <p className="text-xs leading-snug text-neutral-500">
            Turns the timeline into a ready Short/Reel: template shape and
            look, silent gaps cut, subject tracked into frame, captions
            added, loudness set for social. Everything runs on your device
            and every step can be undone.
          </p>
          <div>
            <p className="mb-1 text-neutral-500">Template</p>
            <select
              value={templateId}
              disabled={busy}
              onChange={(e) => setTemplateId(e.target.value)}
              className="w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm"
            >
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.aspect})
                </option>
              ))}
            </select>
          </div>
          <label className={check}>
            <input type="checkbox" checked={doSilences} disabled={busy} onChange={(e) => setDoSilences(e.target.checked)} className={box} />
            Remove silences
          </label>
          <label className={check}>
            <input
              type="checkbox"
              checked={doBeats}
              disabled={busy || beats.length < 2}
              onChange={(e) => setDoBeats(e.target.checked)}
              className={box}
            />
            Cut on the beat (every 2nd)
            {beats.length < 2 && (
              <span className="text-neutral-500">— detect beats in Beat sync first</span>
            )}
          </label>
          <label className={check}>
            <input type="checkbox" checked={doReframe} disabled={busy} onChange={(e) => setDoReframe(e.target.checked)} className={box} />
            Auto-reframe into shape
            <select
              value={reframeMode}
              disabled={busy || !doReframe}
              onChange={(e) => setReframeMode(e.target.value as "subject" | "face")}
              className="ml-auto rounded border border-neutral-700 bg-neutral-900 px-1.5 py-0.5 text-xs disabled:opacity-40"
              aria-label="Track subject or face"
            >
              <option value="subject">Subject</option>
              <option value="face">Face</option>
            </select>
          </label>
          <label className={check}>
            <input type="checkbox" checked={doCaptions} disabled={busy} onChange={(e) => setDoCaptions(e.target.checked)} className={box} />
            Add auto captions (Whisper, on-device)
            {captionsReady && <span className="text-cyan-300">• ready offline</span>}
          </label>
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={run}
              disabled={busy || !hasTimeline}
              className={`rounded px-3 py-2 font-semibold ${
                busy || !hasTimeline
                  ? "bg-neutral-800 text-neutral-500"
                  : "bg-cyan-400 text-black hover:bg-cyan-300"
              }`}
            >
              {busy ? "Working…" : "Make my Short"}
            </button>
            <button
              onClick={() => {
                cancelRef.current = true;
              }}
              disabled={!busy}
              className="rounded bg-neutral-800 px-3 py-2 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-40"
            >
              Stop after current step
            </button>
          </div>
          {!hasTimeline && (
            <p className="text-xs text-neutral-500">
              Import a video and add it to the timeline first.
            </p>
          )}
          {status && <p className="text-xs text-cyan-300">{status}</p>}
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}
      {dialogOpen && (
        <ModelDownloadDialog
          model={whisperModel}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}
