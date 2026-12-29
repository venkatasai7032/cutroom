/**
 * Guided editor tour plumbing: a "seen" flag in localStorage plus a
 * window event any component (OnboardingCard, HelpButton) can fire to
 * (re)start the tour rendered by EditorTour.
 */

export const TOUR_SEEN_KEY = "cutroom:tour-seen";
export const TOUR_START_EVENT = "cutroom:start-tour";

export type TourStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function defaultStorage(): TourStorage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function hasSeenTour(
  storage: TourStorage | null = defaultStorage(),
): boolean {
  try {
    return !!storage?.getItem(TOUR_SEEN_KEY);
  } catch {
    return false;
  }
}

export function markTourSeen(
  storage: TourStorage | null = defaultStorage(),
): void {
  try {
    storage?.setItem(TOUR_SEEN_KEY, "1");
  } catch {
    // storage unavailable (private mode) — the tour just shows again
  }
}

/** Ask the mounted EditorTour to start (no-op outside the editor). */
export function startEditorTour(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(TOUR_START_EVENT));
  }
}
