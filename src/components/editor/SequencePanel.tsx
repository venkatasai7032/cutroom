"use client";

import { useState } from "react";
import {
  currentProject,
  insertProjectSequence,
  listProjects,
  refreshSequence,
  saveSelectionAsProject,
} from "../../engine/persist";
import { useEditorStore } from "../../store/editorStore";
import { formatDuration } from "../../lib/projects";
import { seqGroups } from "../../lib/sequenceLink";
import { useUiStore } from "../../store/uiStore";

/**
 * Reuse a finished project as a sequence: drop another project's timeline into
 * this one as a single named group, which can be moved or removed in one step.
 */
export default function SequencePanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<{ id: string; name: string; duration: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const timeline = useEditorStore((s) => s.timeline);

  // Groups already on this timeline: linked ones can be re-read from source.
  const groups = seqGroups(timeline);

  const saveGroup = async (g: { name: string; segmentIds: string[] }) => {
    setBusy(true);
    try {
      const res = await saveSelectionAsProject(g.segmentIds, g.name);
      setMsg(
        res.ok
          ? te
            ? `“${res.name}” ప్రాజెక్ట్‌గా సేవ్ అయింది — లైబ్రరీలో చూడండి.`
            : `Saved “${res.name}” to the library.`
          : te
            ? `సేవ్ కాలేదు: ${res.error ?? "?"}`
            : `Could not save: ${res.error ?? "?"}`
      );
    } finally {
      setBusy(false);
    }
  };

  const refresh = async (g: { id: string; name: string }) => {
    setBusy(true);
    setMsg(te ? "మూలం నుంచి చదువుతోంది…" : "Reading the source again…");
    try {
      const res = await refreshSequence(g.id);
      setMsg(
        res.ok
          ? te
            ? `“${res.name}” నవీకరించాం — ${res.added} కట్‌లు, ${formatDuration(res.duration ?? 0)}.`
            : `Refreshed “${res.name}” — ${res.added} cut${res.added === 1 ? "" : "s"}, ${formatDuration(res.duration ?? 0)}.`
          : te
            ? `నవీకరించలేకపోయాం: ${res.error ?? "?"}`
            : `Could not refresh: ${res.error ?? "?"}`
      );
    } finally {
      setBusy(false);
    }
  };

  const load = async () => {
    try {
      const all = await listProjects();
      const me = currentProject().id;
      setRows(
        all
          .filter((p) => p.id !== me && p.clips > 0)
          .map((p) => ({ id: p.id, name: p.name, duration: p.duration }))
      );
    } catch {
      setRows([]);
    }
  };

  const insert = async (id: string) => {
    setBusy(true);
    setMsg(te ? "ఇన్సర్ట్ అవుతోంది…" : "Inserting…");
    try {
      const res = await insertProjectSequence(id);
      setMsg(
        res.ok
          ? te
            ? `“${res.name}” — ${res.clips} క్లిప్‌లు, ${formatDuration(res.duration)} చేర్చాం (⛓ లింక్ అయింది).`
            : `Added “${res.name}” — ${res.clips} clips, ${formatDuration(res.duration)}, ⛓ linked.`
          : te
            ? `కుదరలేదు: ${res.error ?? "unknown"}`
            : `Could not insert: ${res.error ?? "unknown"}`
      );
      if (res.ok) await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <details
      open={open}
      onToggle={(e) => {
        const el = e.currentTarget;
        setOpen(el.open);
        if (el.open) void load();
      }}
      className="rounded border border-neutral-800 px-2 py-1.5"
    >
      <summary className="cursor-pointer text-xs font-semibold">
        {te ? "సీక్వెన్స్‌గా ప్రాజెక్ట్ చేర్చు" : "Insert a project as a sequence"}
      </summary>
      <div className="mt-1.5 space-y-1">
        {rows.length === 0 ? (
          <p className="text-[11px] text-neutral-500">
            {te
              ? "ఇంకా వేరే ప్రాజెక్ట్‌లు లేవు. ఒక ప్రాజెక్ట్ సేవ్ చేసి మళ్లీ ప్రయత్నించండి."
              : "No other projects yet. Save one first, then try again."}
          </p>
        ) : (
          rows.map((r) => (
            <button
              key={r.id}
              disabled={busy}
              onClick={() => void insert(r.id)}
              className="flex w-full items-center gap-2 rounded border border-neutral-800 px-2 py-1 text-left text-[11px] hover:border-cyan-400 disabled:opacity-50"
            >
              <span className="truncate">{r.name}</span>
              <span className="ml-auto shrink-0 font-mono text-[10px] text-neutral-500">
                {formatDuration(r.duration)}
              </span>
              <span className="shrink-0 text-cyan-300">＋</span>
            </button>
          ))
        )}
        {groups.length > 0 && (
          <div className="space-y-1 border-t border-neutral-800 pt-1">
            <p className="text-[10px] font-semibold text-neutral-300">
              {te ? "ఈ టైమ్‌లైన్ సీక్వెన్స్‌లు" : "Sequences in this timeline"}
            </p>
            {groups.map((g) => (
              <div
                key={g.id}
                className="flex items-center gap-1 rounded border border-neutral-800 px-2 py-1 text-[11px]"
              >
                <button
                  disabled={busy}
                  onClick={() => void saveGroup(g)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-cyan-300 disabled:opacity-50"
                  title="Save this run as a project of its own"
                >
                  <span className="truncate">
                    {g.seqFrom ? "⛓ " : "▦ "}
                    {g.name}
                  </span>
                  <span className="ml-auto shrink-0 font-mono text-[10px] text-neutral-500">
                    {formatDuration(g.duration)}
                  </span>
                  <span className="shrink-0 text-cyan-300">⤓</span>
                </button>
                {g.seqFrom && (
                  <button
                    disabled={busy}
                    onClick={() => void refresh(g)}
                    className="shrink-0 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
                    title={
                      te
                        ? "మూల ప్రాజెక్ట్ మారిందా? ఇక్కడే నవీకరించండి"
                        : "Re-read the source project in place"
                    }
                  >
                    ⟳
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="text-[10px] leading-snug text-neutral-500">
          {te
            ? "ప్రాజెక్ట్ ఒక పేరున్న గ్రూప్‌గా చేరుతుంది. ⛓ గ్రూప్‌లను ⟳ తో మూలం నుంచి ఇక్కడే నవీకరించవచ్చు."
            : "It arrives as one named group. Linked (⛓) runs can be refreshed in place with ⟳."}
        </p>
        {msg && <p className="text-[11px] text-cyan-300">{msg}</p>}
      </div>
    </details>
  );
}
