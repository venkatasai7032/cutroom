"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { buildProjectFile, loadProjectFile } from "../../engine/projectFile";
import { useEditorStore } from "../../store/editorStore";

/** Export the whole project (media embedded base64) or re-open one. */
export default function ShareProjectButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const hasContent = useEditorStore(
    (s) => s.clips.length > 0 || s.audioClips.length > 0
  );

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 5000);
  }

  async function share() {
    setBusy("Bundling media…");
    try {
      const { blob, name, skipped } = await buildProjectFile(setBusy);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      showToast(
        skipped > 0
          ? `Project file downloaded, but ${skipped} media file(s) could not be embedded and were skipped.`
          : "Project file downloaded — send it via Drive/WhatsApp and open it with Import there."
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (
      !window.confirm(
        "Replace the current project with this file? The current project will be lost (it stays in this tab until you reload)."
      )
    ) {
      return;
    }
    setBusy("Opening project file…");
    try {
      const { skipped } = await loadProjectFile(file);
      showToast(
        skipped > 0
          ? `Project loaded; ${skipped} media file(s) could not be decoded.`
          : "Project loaded — everything restored, including media."
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={importFile}
      />
      <button
        disabled={!hasContent || busy !== ""}
        title="Download the project as one self-contained file (media included)"
        onClick={share}
        className="rounded border border-neutral-700 px-3 py-2 text-sm text-neutral-300 hover:border-cyan-400 hover:text-cyan-300 disabled:opacity-40"
      >
        {busy === "" ? "Share project" : busy}
      </button>
      <button
        disabled={busy !== ""}
        title="Open a previously shared .cutroom.json file (replaces the current project)"
        onClick={() => inputRef.current?.click()}
        className="rounded border border-neutral-700 px-3 py-2 text-sm text-neutral-300 hover:border-cyan-400 hover:text-cyan-300 disabled:opacity-40"
      >
        Import
      </button>
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 text-sm text-neutral-100 shadow-lg">
          {toast}
        </div>
      )}
    </>
  );
}
