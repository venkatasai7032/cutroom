"use client";

import { useRef, useState } from "react";
import { exportProjectFile, importProjectFile } from "../../engine/persist";

/** Save / restore the whole project (edit list + media) as one JSON file. */
export default function ProjectBackup() {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function backup() {
    if (busy) return;
    setBusy(true);
    setMsg("Packing project…");
    try {
      const blob = await exportProjectFile();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cutroom-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setMsg(`Backup saved (${(blob.size / 1_000_000).toFixed(1)} MB).`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Backup failed.");
    } finally {
      setBusy(false);
    }
  }

  async function restore(file: File) {
    if (busy) return;
    setBusy(true);
    setMsg("Restoring…");
    try {
      setMsg(await importProjectFile(file));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Restore failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded border border-neutral-800 p-2">
      <p className="font-semibold">Project backup</p>
      <div className="mt-2 grid grid-cols-2 gap-1">
        <button
          onClick={backup}
          disabled={busy}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-50"
        >
          Save .json
        </button>
        <button
          onClick={() => ref.current?.click()}
          disabled={busy}
          className="rounded bg-neutral-800 px-2 py-1.5 text-xs hover:bg-neutral-700 disabled:opacity-50"
        >
          Restore
        </button>
      </div>
      <input
        ref={ref}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void restore(f);
          e.target.value = "";
        }}
      />
      <p className="mt-1 text-[11px] leading-snug text-neutral-500">
        {msg ||
          "One file with the edit and the media. Keep it as a portable backup."}
      </p>
    </div>
  );
}
