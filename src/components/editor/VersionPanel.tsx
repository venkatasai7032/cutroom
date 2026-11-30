"use client";

import { useCallback, useEffect, useState } from "react";
import {
  clearVersions,
  deleteVersion,
  listVersions,
  restoreVersion,
  saveVersion,
} from "../../engine/versions";
import { formatVersionTime, type VersionEntry } from "../../lib/versions";

export default function VersionPanel() {
  const [items, setItems] = useState<VersionEntry[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setItems(await listVersions());
  }, []);

  useEffect(() => {
    let alive = true;
    listVersions().then((list) => {
      if (alive) setItems(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function save() {
    setBusy(true);
    try {
      const entry = await saveVersion(false);
      await refresh();
      setMsg(`Saved version · ${entry.summary}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded border border-neutral-800 p-2">
      <summary className="cursor-pointer text-xs font-semibold">
        Version history
      </summary>
      <button
        onClick={save}
        disabled={busy}
        className="mt-2 w-full rounded bg-neutral-800 px-2 py-1.5 text-xs font-semibold hover:bg-neutral-700 disabled:opacity-40"
      >
        Save a version now
      </button>
      <ul className="mt-2 space-y-1">
        {items.length === 0 && (
          <li className="text-[11px] text-neutral-500">
            Versions appear here automatically while you edit.
          </li>
        )}
        {items.map((v) => (
          <li
            key={v.id}
            className="flex items-start justify-between gap-2 rounded border border-neutral-800 px-1.5 py-1 text-[11px]"
          >
            <span className="min-w-0">
              <span className="block truncate text-neutral-300">{v.summary}</span>
              <span className="text-neutral-500">
                {formatVersionTime(v.at)}
                {v.auto ? " · auto" : ""}
              </span>
            </span>
            <span className="flex shrink-0 gap-1">
              <button
                onClick={async () => {
                  const ok = await restoreVersion(v.id);
                  setMsg(ok ? "Restored that version." : "Could not restore that version.");
                }}
                className="rounded bg-neutral-800 px-1.5 py-0.5 hover:bg-neutral-700"
              >
                Restore
              </button>
              <button
                onClick={async () => {
                  await deleteVersion(v.id);
                  await refresh();
                }}
                className="text-neutral-500 hover:text-red-400"
                title="Delete version"
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ul>
      {items.length > 1 && (
        <button
          onClick={async () => {
            await clearVersions();
            await refresh();
            setMsg("Cleared the history.");
          }}
          className="mt-1 text-[10px] text-neutral-500 underline hover:text-red-400"
        >
          Clear all versions
        </button>
      )}
      {msg && <p className="mt-1 text-[11px] leading-snug text-neutral-500">{msg}</p>}
    </details>
  );
}
