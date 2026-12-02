import type { SavedProject } from "../engine/persist.ts";

/** Upgrades a v1 SavedProject to v2, adding the overlays/adjustments arrays. */
export function migrateProject(proj: SavedProject): SavedProject {
  if (proj.version === 2) return proj;
  return {
    ...proj,
    version: 2,
    overlays: proj.overlays ?? [],
    adjustments: proj.adjustments ?? [],
  };
}
