"use client";

import { useState } from "react";
import { currentProject, renameProject } from "../../engine/persist";
import { useUiStore } from "../../store/uiStore";

/** Inline, editable project name in the editor header. */
export default function ProjectTitle() {
  const name = useUiStore((s) => s.projectName);
  const setProjectName = useUiStore((s) => s.setProjectName);
  const [draft, setDraft] = useState(name);
  const [lastName, setLastName] = useState(name);
  const [editing, setEditing] = useState(false);

  // Follow the store when it changes underneath us (open / rename elsewhere).
  if (!editing && name !== lastName) {
    setLastName(name);
    setDraft(name);
  }

  async function commit() {
    setEditing(false);
    const clean = draft.trim();
    if (!clean || clean === name) {
      setDraft(name);
      return;
    }
    const id = currentProject().id;
    if (!id) return;
    if (await renameProject(id, clean)) setProjectName(clean);
  }

  if (!name) return null;

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") void commit();
          if (e.key === "Escape") {
            setDraft(name);
            setEditing(false);
          }
        }}
        className="w-40 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs"
        aria-label="Project name"
      />
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      title="Rename this project"
      className="max-w-[180px] truncate rounded px-1 py-1 text-xs text-neutral-300 hover:bg-neutral-800"
    >
      {name} <span className="text-neutral-600">✎</span>
    </button>
  );
}
