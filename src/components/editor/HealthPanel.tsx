"use client";

import { useState } from "react";
import { gcMedia, storageUsage } from "../../engine/persist";
import { dbKeys } from "../../lib/db";
import { summariseHealth, type Health } from "../../lib/health";
import { formatBytes } from "../../lib/projects";
import { useEditorStore } from "../../store/editorStore";
import { useUiStore } from "../../store/uiStore";

/** Checks that every clip still has media, and offers a clean-up of leftovers. */
export default function HealthPanel() {
  const te = useUiStore((s) => s.lang) === "te";
  const [health, setHealth] = useState<Health | null>(null);
  const [used, setUsed] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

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

  return (
    <details className="rounded border border-neutral-800 px-2 py-1.5">
      <summary className="cursor-pointer text-xs font-semibold">
        {te ? "ప్రాజెక్ట్ తనిఖీ" : "Project check"}
      </summary>
      <div className="mt-1.5 space-y-1">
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
                ? `${health.missing.length} క్లిప్‌ల మీడియా కనిపించలేదు: ${health.missing
                    .slice(0, 3)
                    .map((m) => m.name)
                    .join(", ")}`
                : `${health.missing.length} clip${health.missing.length === 1 ? "" : "s"} lost their media: ${health.missing
                    .slice(0, 3)
                    .map((m) => m.name)
                    .join(", ")}`}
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
