"use client";

import { dbGet } from "../lib/db";
import { projectKey } from "../lib/projects";
import { makeThumb } from "./thumbs";

/**
 * Poster for a project card: the first clip's first frame, read straight from
 * IndexedDB so the library looks like a real gallery.
 */
export async function projectPoster(id: string, width = 480): Promise<string | null> {
  try {
    const rec = await dbGet<{ clips?: { id: string }[] }>(projectKey(id));
    const clipId = rec?.clips?.[0]?.id;
    if (!clipId) return null;
    const blob = await dbGet<Blob>(`blob:${clipId}`);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    try {
      return await makeThumb(url, 0.15, width);
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } catch {
    return null;
  }
}
