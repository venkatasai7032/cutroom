"use client";

import { useEffect, useState } from "react";
import { autoCutMulticam, buildAngles, switchAngle } from "../../engine/multicam";
import { useEditorStore } from "../../store/editorStore";
import { useMulticamStore } from "../../store/multicamStore";
import { useUiStore } from "../../store/uiStore";
import { useProjectStore } from "../../store/projectStore";
import { cleanMaster } from "../../lib/masterAudio";

/** Sync two or more angles once, then cut between them at the playhead. */
export default function MulticamPanel() {
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const clips = useEditorStore((s) => s.clips);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const angles = useMulticamStore((s) => s.angles);
  const active = useMulticamStore((s) => s.active);
  const setAngles = useMulticamStore((s) => s.setAngles);
  const clear = useMulticamStore((s) => s.clear);
  const [master, setMaster] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const masterAudio = useProjectStore((s) => s.masterAudio);
  const setMasterAudio = useProjectStore((s) => s.setMasterAudio);
  const [minShot, setMinShot] = useState(1.6);
  const [autoBusy, setAutoBusy] = useState(false);

  // Number keys cut between angles while the panel has a multicam session.
  useEffect(() => {
    if (angles.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /input|textarea|select/i.test(target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (!Number.isFinite(n) || n < 1 || n > angles.length) return;
      e.preventDefault();
      const res = switchAngle(n - 1);
      setMsg(res.message);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [angles.length]);

  async function build() {
    if (busy) return;
    const first = master || picked[0] || clips[0]?.id;
    if (!first) return;
    setBusy(true);
    setMsg("");
    try {
      const list = await buildAngles(first, picked, (m) => setMsg(m));
      setAngles(list);
      const unmatched = list.filter((a, i) => i > 0 && a.score < 0.35);
      setMsg(
        te
          ? `${list.length} యాంగిల్స్ సిద్ధం${unmatched.length ? ` · ${unmatched.length} ఆటో-సింక్ కాలేదు` : ""}. ప్లే చేస్తూ 1-${list.length} నొక్కండి.`
          : `${list.length} angles ready${unmatched.length ? ` · ${unmatched.length} could not be auto-synced` : ""}. Press 1-${list.length} while playing.`
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not build the angles.");
    } finally {
      setBusy(false);
    }
  }

  function cut(i: number) {
    const res = switchAngle(i);
    setMsg(res.message);
  }

  if (clips.length < 2) {
    return (
      <details className="rounded border border-neutral-800 p-2">
        <summary className="cursor-pointer font-semibold">
          {te ? "🎬 మల్టీక్యామ్" : "🎬 Multicam"}
        </summary>
        <p className="mt-1 text-[11px] leading-snug text-neutral-500">
          {te
            ? "రెండు కెమెరాల ఫుటేజ్ ఇంపోర్ట్ చేయండి — తర్వాత ఇక్కడ ఆటోమేటిక్‌గా సింక్ చేసి కట్ చేయవచ్చు."
            : "Import footage from two cameras — it gets audio-synced here and you can cut between them."}
        </p>
      </details>
    );
  }

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer font-semibold">
        {te ? "🎬 మల్టీక్యామ్" : "🎬 Multicam"}
        {angles.length > 0 && (
          <span className="ml-1 text-[11px] font-normal text-cyan-300">{angles.length}</span>
        )}
      </summary>

      {angles.length === 0 ? (
        <div className="mt-2 space-y-1.5">
          <label className="block text-[11px] text-neutral-500">
            {te ? "మాస్టర్ కెమెరా (ఆడియో రిఫరెన్స్)" : "Master camera (audio reference)"}
            <select
              value={master || clips[0]?.id || ""}
              onChange={(e) => setMaster(e.target.value)}
              className="mt-0.5 w-full rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[11px] text-neutral-200"
            >
              {clips.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="max-h-28 space-y-0.5 overflow-y-auto">
            {clips.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={picked.includes(c.id)}
                  onChange={() =>
                    setPicked((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))
                  }
                  className="accent-cyan-400"
                />
                <span className="truncate">{c.name}</span>
              </label>
            ))}
          </div>
          <button
            onClick={() => void build()}
            disabled={busy}
            className="w-full rounded bg-cyan-400 px-2 py-1.5 text-[11px] font-semibold text-black hover:bg-cyan-300 disabled:opacity-50"
          >
            {busy
              ? te
                ? "సింక్ చేస్తోంది…"
                : "Syncing…"
              : te
                ? "యాంగిల్స్ సింక్ చేయండి"
                : "Sync angles"}
          </button>
        </div>
      ) : (
        <div className="mt-2 space-y-1">
          <div className="grid grid-cols-2 gap-1">
            {angles.map((a, i) => (
              <button
                key={a.clipId}
                onClick={() => cut(i)}
                className={`truncate rounded px-1.5 py-1.5 text-[11px] font-semibold ${
                  active === i
                    ? "bg-cyan-400 text-black"
                    : "bg-neutral-800 text-neutral-200 hover:bg-neutral-700"
                }`}
                title={`${a.label}${a.offset ? ` · ${a.offset.toFixed(2)}s offset` :
                  ""}`}
              >
                {i + 1}. {a.label}
                {i > 0 && a.score < 0.35 && <span className="ml-1 text-amber-300">⚠</span>}
              </button>
            ))}
          </div>
          <div className="rounded border border-neutral-800 p-1.5">
            <p className="text-[10px] font-semibold text-neutral-300">
              {te ? "🎙 సౌండ్ ఎవరి నుంచి?" : "🎙 Sound from which camera?"}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {angles.map((a, i) => {
                const locked = masterAudio?.clipId === a.clipId;
                return (
                  <button
                    key={a.clipId}
                    onClick={() => {
                      const next = locked ? null : cleanMaster({ clipId: a.clipId, offset: a.offset });
                      setMasterAudio(next);
                      setMsg(
                        !next
                          ? te
                            ? "సౌండ్ లాక్ ఆఫ్."
                            : "Audio lock off — each cut plays its own camera."
                          : te
                            ? `సౌండ్ ${a.label} నుంచే — పిక్చర్ మారినా ఆడియో కంటిన్యూగా ఉంటుంది.`
                            : `Sound locked to ${a.label} — one clean track under every cut.`
                      );
                    }}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      locked ? "bg-emerald-400 text-black" : "bg-neutral-800 hover:bg-neutral-700"
                    }`}
                  >
                    {locked ? "🔊 " : ""}
                    {i + 1}
                  </button>
                );
              })}
              {masterAudio && (
                <button
                  onClick={() => {
                    setMasterAudio(null);
                    setMsg(te ? "సౌండ్ లాక్ ఆఫ్." : "Audio lock off.");
                  }}
                  className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] hover:bg-neutral-700"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
          <p className="text-[10px] leading-snug text-neutral-500">
            {isPlaying
              ? te
                ? "ప్లే అవుతోంది — సంఖ్యలు నొక్కి యాంగిల్ మార్చండి."
                : "Playing — press a number to cut angle."
              : te
                ? "ప్లే నొక్కి, తర్వాత 1-9 నొక్కుతూ కట్ చేయండి."
                : "Hit play, then press 1-9 to cut between angles."}
          </p>
          <div className="flex items-center gap-1">
            <select
              value={minShot}
              onChange={(e) => setMinShot(Number(e.target.value))}
              className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-[10px]"
              aria-label="Shortest shot"
            >
              <option value={1}>{te ? "వేగమైన కట్స్" : "Fast cuts · 1s"}</option>
              <option value={1.6}>{te ? "సాధారణం · 1.6s" : "Normal · 1.6s"}</option>
              <option value={2.5}>{te ? "నెమ్మది · 2.5s" : "Calm · 2.5s"}</option>
            </select>
            <button
              onClick={() => {
                if (autoBusy) return;
                setAutoBusy(true);
                setMsg("");
                autoCutMulticam({ minShot, onStatus: setMsg })
                  .then((r) => setMsg(r.message))
                  .catch((e) =>
                    setMsg(e instanceof Error ? e.message : "Auto cut failed.")
                  )
                  .finally(() => setAutoBusy(false));
              }}
              disabled={autoBusy}
              className="rounded bg-violet-500 px-2 py-1 text-[10px] font-semibold text-white hover:bg-violet-400 disabled:opacity-50"
            >
              {autoBusy
                ? te
                  ? "కట్ చేస్తోంది…"
                  : "Cutting…"
                : te
                  ? "⚡ స్పీకర్ ప్రకారం ఆటో కట్"
                  : "⚡ Auto cut on speaker"}
            </button>
          </div>
          <button
            onClick={() => {
              clear();
              setMsg("");
            }}
            className="w-full rounded bg-neutral-800 px-2 py-1 text-[10px] hover:bg-neutral-700"
          >
            {te ? "యాంగిల్స్ రీసెట్" : "Reset angles"}
          </button>
        </div>
      )}
      {msg && <p className="mt-1 text-[10px] leading-snug text-cyan-300">{msg}</p>}
    </details>
  );
}
