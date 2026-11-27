"use client";

import { newProject } from "../../engine/persist";
import { useEditorStore } from "../../store/editorStore";

export default function NewProjectButton() {
  const hasContent = useEditorStore(
    (s) => s.clips.length > 0 || s.audioClips.length > 0
  );
  if (!hasContent) return null;
  return (
    <button
      onClick={() => {
        if (
          window.confirm(
            "Start a new project? The current project will be removed from this browser."
          )
        ) {
          newProject().catch((err) =>
            window.alert(
              `Could not clear the saved project: ${
                err instanceof Error ? err.message : String(err)
              }`
            )
          );
        }
      }}
      className="rounded border border-neutral-700 px-3 py-2 text-sm text-neutral-300 hover:border-red-400 hover:text-red-400"
    >
      New project
    </button>
  );
}