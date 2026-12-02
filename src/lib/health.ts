/**
 * A quick project check: is every clip still backed by media in the database,
 * and how much room would a clean-up give back? Read-only maths so the answer
 * can be trusted before anything is deleted.
 */
export type MediaRef = { id: string; name: string };

export type Health = {
  /** Media the edit needs but cannot find. */
  missing: MediaRef[];
  /** Media in the browser that no clip points at. */
  orphans: number;
  /** True when nothing is missing. */
  ok: boolean;
};

export function summariseHealth(
  refs: MediaRef[],
  presentIds: Iterable<string>,
  allBlobIds: Iterable<string>
): Health {
  const present = new Set(presentIds);
  const needed = new Set(refs.map((r) => r.id));
  const missing = refs.filter((r) => !present.has(r.id));
  let orphans = 0;
  for (const id of allBlobIds) if (!needed.has(id)) orphans++;
  // Duplicate references to the same clip are reported once.
  const seen = new Set<string>();
  const unique = missing.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
  return { missing: unique, orphans, ok: unique.length === 0 };
}
