"use client";

import { useEffect, useRef, useState } from "react";
import { gcMedia, storageUsage } from "../../engine/persist";
import { relinkByNames, relinkMedia, type RelinkOutcome } from "../../engine/relink";
import { dbKeys } from "../../lib/db";
import { summariseHealth, type Health } from "../../lib/health";
import { acceptFor, type MediaKind } from "../../lib/relink";
import { formatBytes } from "../../lib/projects";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";

type Line = { tone: "ok" | "warn" | "bad"; text: string };

/**
 * Checks that every clip still has media, relinks files that were lost when the
 * project moved to another browser, and offers a clean-up of leftovers.
 */
export default function HealthPanel() {
  const te = useUiStore((s) => s.lang) === "te";
  const clips = useEditorStore((s) => s.clips);
  const audioClips = useEditorStore((s) => s.audioClips);
  const overlayAssets = useEditorStore((s) => s.overlayAssets);
  const [health, setHealth] = useState<Health | null>(null);
  const [used, setUsed] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [line, setLine] = useState<Line | null>(null);
  const singleRef = useRef<HTMLInputElement>(null);
  const multiRef = useRef<HTMLInputElement>(null);
  const pending = useRef<string | null>(null);

  const kindOf = (id: string): MediaKind => {
    if (clips.some((c) => c.id === id)) return "video";
    if (audioClips.some((a) => a.id === id)) return "audio";
    const asset = overlayAssets.find((a) => a.id === id);
    return asset ? asset.kind : "video";
  };

  const check = async () => {
    setBusy(true);
    setMsg("");
    try {
      const st = useEditorStore.getState();
      const keys = await dbKeys();
      const blobIds = keys
        .filter((k) => k.startsWith("blob:"))
        .map((k) => k.slice(5));
      const refs = [
        ...st.clips,
        ...st.audioClips,
        ...st.overlayAssets,
      ].map((m) => ({ id: m.id, name: m.name }));
      setHealth(summariseHealth(refs, blobIds, blobIds));
      const space = await storageUsage();
      setUsed(space.used);
    } catch {
      setMsg(te ? "తనిఖీ కుదరలేదు." : "The check could not run.");
    } finally {
      setBusy(false);
    }
  };

  // Open the panel with an answer already in it, and check again whenever the
  // media list changes (import, project restore), so lost files surface on their
  // own — a project that arrived from another device shows them straight away.
  const mediaCount = clips.length + audioClips.length + overlayAssets.length;
  useEffect(() => {
    const t = setTimeout(() => void check(), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaCount]);

  const clean = async () => {
    setBusy(true);
    try {
      await gcMedia();
      await check();
      setMsg(te ? "ఖాళీ మీడియా తొలగించాం." : "Unused media removed.");
    } catch {
      setMsg(te ? "శుభ్రం చేయలేకపోయాం." : "Could not clean up.");
    } finally {
      setBusy(false);
    }
  };

  const describe = (out: RelinkOutcome): Line => {
    if (out.error === "not-found") {
      return {
        tone: "bad",
        text: te ? "ఆ క్లిప్ ఇప్పుడు ప్రాజెక్ట్‌లో లేదు." : "That clip is no longer in the project.",
      };
    }
    if (out.error === "storage") {
      return {
        tone: "bad",
        text: te
          ? "ఫైల్ బ్రౌజర్‌లో దాచలేకపోయాం — స్థలం సరిపోతుందా చూడండి."
          : "The file could not be saved here — is browser storage full?",
      };
    }
    if (!out.check.ok) {
      const text =
        out.check.issue === "kind"
          ? te
            ? "ఈ ఫైల్ రకం సరిపోదు."
            : "That file is the wrong kind of media."
          : out.check.issue === "empty"
            ? te
              ? "ఈ ఫైల్ తెరవలేకపోయాం."
              : "This browser could not read that file."
            : te
              ? "ఫైల్ రకం గుర్తించలేకపోయాం."
              : "That file type is not recognised.";
      return { tone: "bad", text };
    }
    const bits: string[] = [];
    if (out.check.shortfall > 0) {
      bits.push(
        te
          ? `${out.check.shortfall.toFixed(1)} సెకన్లు తగ్గాయి`
          : `${out.check.shortfall.toFixed(1)}s shorter`
      );
    }
    if (out.dropped) {
      bits.push(
        te
          ? `${out.dropped} కట్‌లు తీసేశాం`
          : `${out.dropped} cut${out.dropped === 1 ? "" : "s"} removed`
      );
    }
    if (out.trimmed) {
      bits.push(
        te
          ? `${out.trimmed} కట్‌లు కుదించాం`
          : `${out.trimmed} cut${out.trimmed === 1 ? "" : "s"} trimmed`
      );
    }
    if (out.check.notes.some((n) => n.code === "size")) {
      bits.push(te ? "ఫ్రేమ్ ఆకారం మారింది" : "frame shape changed");
    }
    const head = te ? `${out.name} మళ్లీ లింక్ అయింది` : `${out.name} is linked again`;
    return {
      tone: bits.length ? "warn" : "ok",
      text: bits.length ? `${head} — ${bits.join(", ")}.` : `${head}.`,
    };
  };

  const pick = (id: string, kind: MediaKind) => {
    pending.current = id;
    const input = singleRef.current;
    if (!input) return;
    input.accept = acceptFor(kind);
    input.value = "";
    input.click();
  };

  const onSingle = async (files: FileList | null) => {
    const file = files?.[0];
    const id = pending.current;
    pending.current = null;
    if (!file || !id) return;
    setBusy(true);
    setLine(null);
    try {
      const out = await relinkMedia(id, file);
      setLine(describe(out));
      await check();
    } finally {
      setBusy(false);
    }
  };

  const onMany = async (files: FileList | null) => {
    const list = Array.from(files ?? []);
    const missing = health?.missing ?? [];
    if (!list.length || !missing.length) return;
    setBusy(true);
    setLine(null);
    try {
      const { outcomes, unmatched } = await relinkByNames(
        missing.map((m) => m.id),
        list
      );
      const linked = outcomes.filter((o) => o.ok).length;
      const failed = outcomes.filter((o) => !o.ok).length;
      const parts: string[] = [
        te ? `${linked} ఫైల్‌లు లింక్ అయ్యాయి` : `${linked} file${linked === 1 ? "" : "s"} linked`,
      ];
      if (failed) parts.push(te ? `${failed} కుదరలేదు` : `${failed} did not match`);
      if (unmatched.length) {
        parts.push(
          te
            ? `${unmatched.length} కి ఫైల్ దొరకలేదు`
            : `no file found for ${unmatched.length}`
        );
      }
      setLine({ tone: linked ? (failed || unmatched.length ? "warn" : "ok") : "bad", text: `${parts.join(" — ")}.` });
      await check();
    } finally {
      setBusy(false);
    }
  };

  const missing = health?.missing ?? [];

  return (
    <details className="rounded border border-neutral-800 px-2 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold">
        {te ? "ప్రాజెక్ట్ తనిఖీ" : "Project check"}
      </summary>
      <div className="mt-1.5 space-y-1">
        <input
          ref={singleRef}
          type="file"
          className="hidden"
          onChange={(e) => void onSingle(e.target.files)}
        />
        <input
          ref={multiRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => void onMany(e.target.files)}
        />
        <button
          onClick={() => void check()}
          disabled={busy}
          className="w-full rounded bg-neutral-800 px-2 py-1 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-50"
        >
          {busy ? (te ? "చూస్తోంది…" : "Checking…") : te ? "🩺 మీడియా తనిఖీ" : "🩺 Check the media"}
        </button>
        {health && (
          <p className={`text-[11px] ${health.ok ? "text-emerald-300" : "text-amber-300"}`}>
            {health.ok
              ? te
                ? "అన్ని క్లిప్‌ల మీడియా ఉంది."
                : "Every clip still has its media."
              : te
                ? `${health.missing.length} క్లిప్‌ల మీడియా కనిపించలేదు — ఫైల్ ఇచ్చి మళ్లీ లింక్ చేయండి.`
                : `${health.missing.length} clip${health.missing.length === 1 ? "" : "s"} lost their media — pick the file to relink.`}
          </p>
        )}
        {missing.length > 0 && health && (
          <ul className="space-y-1">
            {missing.map((m) => (
              <li key={m.id} className="flex items-center gap-1">
                <span className="flex-1 truncate text-[11px] text-neutral-300" title={m.name}>
                  {m.name}
                </span>
                <button
                  onClick={() => pick(m.id, kindOf(m.id))}
                  disabled={busy}
                  className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
                  title={te ? "ఈ ఫైల్‌ను మళ్లీ లింక్ చేయి" : "Relink this file"}
                >
                  🔗 {te ? "లింక్" : "relink"}
                </button>
              </li>
            ))}
          </ul>
        )}
        {missing.length > 1 && (
          <button
            onClick={() => {
              const input = multiRef.current;
              if (!input) return;
              input.value = "";
              input.click();
            }}
            disabled={busy}
            className="w-full rounded bg-amber-500/20 px-2 py-1 text-[10px] text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
            title={
              te
                ? "అదే పేరుతో ఉన్న ఫైల్‌లను ఒకసారి ఎంచుకోండి"
                : "Pick all the files at once — they are matched by name"
            }
          >
            {te ? "📂 అన్నీ పేరుతో లింక్ చేయి" : "📂 Relink all by name"}
          </button>
        )}
        {line && (
          <p
            className={`text-[11px] ${
              line.tone === "ok"
                ? "text-emerald-300"
                : line.tone === "warn"
                  ? "text-amber-300"
                  : "text-red-300"
            }`}
          >
            {line.text}
          </p>
        )}
        {health && health.orphans > 0 && (
          <div className="flex items-center gap-1">
            <span className="flex-1 text-[11px] text-neutral-400">
              {te
                ? `${health.orphans} ఉపయోగించని ఫైల్‌లు`
                : `${health.orphans} unused file${health.orphans === 1 ? "" : "s"}`}
            </span>
            <button
              onClick={() => void clean()}
              disabled={busy}
              className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
            >
              {te ? "శుభ్రం చేయి" : "Clean up"}
            </button>
          </div>
        )}
        {used !== null && (
          <p className="text-[10px] text-neutral-500">
            {te ? "ఈ బ్రౌజర్‌లో వాడిన స్థలం" : "Used in this browser"}: {formatBytes(used)}
          </p>
        )}
        {msg && <p className="text-[11px] text-cyan-300">{msg}</p>}
      </div>
    </details>
  );
}
