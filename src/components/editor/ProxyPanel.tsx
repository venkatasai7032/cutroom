"use client";

import { useEffect, useState } from "react";
import { useEditorStore } from "../../store/editorStore";
import { makeProxyFor, useProxyStore } from "../../store/proxyStore";
import { proxyWorthwhile } from "../../engine/proxy";

/**
 * Builds 480p editing proxies on the device (WebCodecs). The preview switches
 * to them automatically; exports keep using the originals.
 */
export default function ProxyPanel() {
  const clips = useEditorStore((s) => s.clips);
  const urls = useProxyStore((s) => s.urls);
  const progress = useProxyStore((s) => s.progress);
  const status = useProxyStore((s) => s.status);
  const hydrate = useProxyStore((s) => s.hydrate);
  const clear = useProxyStore((s) => s.clear);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const ready = clips.filter((c) => urls[c.id]).length;
  const working = clips.find((c) => status[c.id] === "working");

  async function buildAll() {
    setBusy(true);
    setMsg("");
    try {
      for (const clip of clips) {
        if (urls[clip.id] || !proxyWorthwhile(clip.width, clip.height)) continue;
        await makeProxyFor(clip);
      }
      const live = useProxyStore.getState().status;
      const failed = clips.filter((c) => live[c.id] === "error").length;
      setMsg(
        failed
          ? `${failed} clip(s) could not be converted in this browser.`
          : "Proxies are ready — the preview uses them now."
      );
    } finally {
      setBusy(false);
    }
  }

  if (clips.length === 0) return null;

  return (
    <div className="rounded border border-neutral-800 p-2 text-xs">
      <p className="flex justify-between font-semibold">
        <span>Editing proxies</span>
        <span className="text-neutral-500">
          {ready}/{clips.length}
        </span>
      </p>
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        480p copies transcoded with WebCodecs, so scrubbing stays smooth on
        phones. Exports always use the originals.
      </p>
      {working && (
        <div className="mt-2">
          <p className="text-[11px] text-neutral-400">
            {working.name} · {Math.round((progress[working.id] ?? 0) * 100)}%
          </p>
          <div className="mt-1 h-1 overflow-hidden rounded bg-neutral-800">
            <div
              className="h-full bg-cyan-400"
              style={{ width: `${Math.max(3, Math.round((progress[working.id] ?? 0) * 100))}%` }}
            />
          </div>
        </div>
      )}
      <div className="mt-2 flex gap-1">
        <button
          onClick={() => void buildAll()}
          disabled={busy || !!working}
          className="flex-1 rounded bg-neutral-800 px-2 py-1 text-[11px] font-semibold hover:bg-neutral-700 disabled:opacity-40"
        >
          {busy || working ? "Building…" : "Build proxies"}
        </button>
        {ready > 0 && (
          <button
            onClick={() => {
              for (const clip of clips) clear(clip.id);
              setMsg("Proxies removed.");
            }}
            className="rounded bg-neutral-800 px-2 py-1 text-[11px] hover:bg-neutral-700"
          >
            Clear
          </button>
        )}
      </div>
      {msg && <p className="mt-1 text-[11px] text-cyan-300">{msg}</p>}
    </div>
  );
}
