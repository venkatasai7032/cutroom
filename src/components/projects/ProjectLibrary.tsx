"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  createProject,
  deleteProject,
  duplicateProject,
  listProjects,
  openProject,
  renameProject,
  storageUsage,
} from "../../engine/persist";
import {
  formatBytes,
  formatDuration,
  relativeTime,
  type ProjectSummary,
} from "../../lib/projects";
import { useUiStore } from "../../store/uiStore";
import { RECIPES } from "../../lib/recipes";
import { useRecipeStore } from "../../store/recipeStore";
import { applyRecipe } from "../../engine/recipes";
import { projectPoster } from "../../engine/projectThumbs";

/** Deterministic tint so a project keeps the same colour every visit. */
function hueOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
  return h;
}

export default function ProjectLibrary() {
  const router = useRouter();
  const lang = useUiStore((s) => s.lang);
  const te = lang === "te";
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [usage, setUsage] = useState({ used: 0, quota: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());
  const [posters, setPosters] = useState<Record<string, string | null>>({});
  const [query, setQuery] = useState("");
  const customRecipes = useRecipeStore((s) => s.custom);
  const hydrateRecipes = useRecipeStore((s) => s.hydrate);
  const [sort, setSort] = useState<"recent" | "name" | "oldest">("recent");

  const refresh = useCallback(async () => {
    const [list, space] = await Promise.all([listProjects(), storageUsage()]);
    setProjects(list);
    setUsage(space);
    setLoading(false);
  }, []);

  useEffect(() => {
    hydrateRecipes();
  }, [hydrateRecipes]);

  useEffect(() => {
    let alive = true;
    listProjects()
      .then((list) => {
        if (!alive) return;
        setProjects(list);
        // Posters are read one by one so a big library does not stall the page.
        void (async () => {
          for (const p of list.slice(0, 12)) {
            const poster = await projectPoster(p.id);
            if (!alive) return;
            setPosters((prev) => ({ ...prev, [p.id]: poster }));
          }
        })();
      })
      .finally(() => alive && setLoading(false));
    storageUsage().then((space) => alive && setUsage(space));
    return () => {
      alive = false;
    };
  }, []);

  async function guard(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const open = (id: string) =>
    guard(async () => {
      await openProject(id);
      router.push("/editor");
    });

  const create = () =>
    guard(async () => {
      await createProject();
      router.push("/editor");
    });

  const createFromRecipe = (recipeId: string) => {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    guard(async () => {
      await createProject(recipe.label);
      // Sets the aspect, audio defaults and the "style new clips" flag.
      applyRecipe(recipe.id);
      router.push("/editor");
    });
  };

  const duplicate = (id: string) =>
    guard(async () => {
      await duplicateProject(id);
      await refresh();
    });

  const remove = (p: ProjectSummary) =>
    guard(async () => {
      const ok = window.confirm(
        te
          ? `“${p.name}” ప్రాజెక్ట్ మరియు దాని మీడియా తొలగించాలా? ఇది వెనక్కి తీసుకోలేము.`
          : `Delete “${p.name}” and its media? This cannot be undone.`
      );
      if (!ok) return;
      await deleteProject(p.id);
      await refresh();
    });

  const saveName = (id: string) =>
    guard(async () => {
      if (draft.trim()) await renameProject(id, draft);
      setRenaming(null);
      await refresh();
    });

  const usedPct = usage.quota > 0 ? Math.min(100, (usage.used / usage.quota) * 100) : 0;

  const visible = projects
    .filter((p) => (query.trim() ? p.name.toLowerCase().includes(query.trim().toLowerCase()) : true))
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "oldest"
          ? a.updatedAt - b.updatedAt
          : b.updatedAt - a.updatedAt
    );

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.12),transparent_55%)]" />
      <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-300">
              ← Cutroom
            </Link>
            <h1 className="text-2xl font-black sm:text-3xl">
              {te ? "నా ప్రాజెక్ట్‌లు" : "Your projects"}
            </h1>
            <p className="text-sm text-neutral-500">
              {te
                ? "అన్నీ మీ బ్రౌజర్‌లోనే ఉంటాయి — ఖాతా అవసరం లేదు."
                : "Everything stays in this browser — no account, no upload."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={create}
              disabled={busy}
              className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black hover:bg-cyan-300 disabled:opacity-50"
            >
              {te ? "+ కొత్త ప్రాజెక్ట్" : "+ New project"}
            </button>
            <Link
              href="/editor"
              className="rounded-lg border border-neutral-700 px-4 py-2 text-sm text-neutral-300 hover:border-neutral-500"
            >
              {te ? "ఎడిటర్" : "Editor"}
            </Link>
          </div>
        </header>

        {usage.quota > 0 && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-3">
            <div className="flex items-center justify-between text-xs text-neutral-400">
              <span>
                {te ? "బ్రౌజర్ స్టోరేజ్" : "Browser storage"} ·{" "}
                {formatBytes(usage.used)} / {formatBytes(usage.quota)}
              </span>
              <span>{Math.round(usedPct)}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-800">
              <div
                className={`h-full ${usedPct > 85 ? "bg-red-400" : "bg-cyan-400"}`}
                style={{ width: `${Math.max(2, usedPct)}%` }}
              />
            </div>
            {usedPct > 85 && (
              <p className="mt-1 text-[11px] text-amber-300">
                {te
                  ? "స్టోరేజ్ నిండుతోంది — పని కావని ప్రాజెక్ట్‌లను తొలగించండి."
                  : "Storage is nearly full — delete projects you no longer need."}
              </p>
            )}
          </div>
        )}

        {error && (
          <p className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3">
          <h2 className="text-sm font-semibold text-neutral-200">
            {te ? "టెంప్లేట్‌తో ప్రారంభించండి" : "Start from a template"}
          </h2>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {te
              ? "ఎంచుకున్న టెంప్లేట్ తర్వాత ఇంపోర్ట్ చేసే క్లిప్‌లకు ఆటోమేటిక్‌గా అప్లై అవుతుంది."
              : "The template styles every clip you import into the new project."}
          </p>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {[...RECIPES, ...customRecipes].map((r) => (
              <button
                key={r.id}
                onClick={() => createFromRecipe(r.id)}
                disabled={busy}
                className="rounded-lg border border-neutral-800 px-2.5 py-2 text-left hover:border-cyan-400 disabled:opacity-50"
                title={te ? r.blurbTe : r.blurb}
              >
                {r.poster && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.poster} alt="" className="mb-1 h-16 w-full rounded object-cover opacity-90" />
                )}
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <span aria-hidden>{r.icon}</span>
                  {te ? r.labelTe : r.label}
                  <span className="ml-auto rounded bg-neutral-800 px-1 text-[10px] font-normal text-neutral-400">
                    {r.aspect === "original" ? "AUTO" : r.aspect}
                  </span>
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-neutral-500">
                  {te ? r.blurbTe : r.blurb}
                </span>
              </button>
            ))}
          </div>
        </section>

        {projects.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={te ? "ప్రాజెక్ట్‌లను వెతకండి…" : "Search projects…"}
              className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-950 px-2 py-1.5 text-sm"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="rounded border border-neutral-700 bg-neutral-950 px-2 py-1.5 text-sm"
              aria-label="Sort projects"
            >
              <option value="recent">{te ? "కొత్తవి ముందు" : "Recently edited"}</option>
              <option value="oldest">{te ? "పాతవి ముందు" : "Oldest first"}</option>
              <option value="name">{te ? "పేరు వరుసగా" : "Name (A-Z)"}</option>
            </select>
          </div>
        )}

        {loading ? (
          <p className="py-16 text-center text-sm text-neutral-500">
            {te ? "లోడ్ అవుతోంది…" : "Loading…"}
          </p>
        ) : projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-700 py-16 text-center">
            <p className="text-sm text-neutral-400">
              {te ? "ఇంకా ప్రాజెక్ట్‌లు లేవు." : "No projects yet."}
            </p>
            <button
              onClick={create}
              disabled={busy}
              className="mt-3 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black hover:bg-cyan-300"
            >
              {te ? "మొదటి ప్రాజెక్ట్ ప్రారంభించండి" : "Start your first project"}
            </button>
          </div>
        ) : visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-700 py-12 text-center text-sm text-neutral-400">
            {te ? `“${query}” కి ఏమీ దొరకలేదు.` : `No projects match “${query}”.`}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => {
              const hue = hueOf(p.id);
              return (
                <li
                  key={p.id}
                  className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900/60"
                >
                  <button
                    onClick={() => open(p.id)}
                    className="relative block h-32 w-full overflow-hidden text-left"
                    style={{
                      background: `linear-gradient(135deg, hsl(${hue} 70% 22%), hsl(${
                        (hue + 60) % 360
                      } 70% 12%))`,
                    }}
                    aria-label={`Open ${p.name}`}
                  >
                    {posters[p.id] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={posters[p.id] ?? ""}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover opacity-80 transition group-hover:opacity-100"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/80 to-transparent p-2 text-[11px] text-white/80">
                      <span>{p.aspect === "original" ? "AUTO" : p.aspect}</span>
                      <span>
                        {p.clips} {te ? "క్లిప్" : p.clips === 1 ? "clip" : "clips"} ·{" "}
                        {formatDuration(p.duration)}
                      </span>
                    </span>
                  </button>
                  <div className="p-3">
                    {renaming === p.id ? (
                      <div className="flex gap-1">
                        <input
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void saveName(p.id);
                            if (e.key === "Escape") setRenaming(null);
                          }}
                          className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm"
                        />
                        <button
                          onClick={() => void saveName(p.id)}
                          className="rounded bg-cyan-400 px-2 py-1 text-xs font-semibold text-black"
                        >
                          {te ? "సేవ్" : "Save"}
                        </button>
                      </div>
                    ) : (
                      <p className="truncate text-sm font-semibold">{p.name}</p>
                    )}
                    <p className="mt-0.5 text-[11px] text-neutral-500">
                      {te ? "మార్చినది " : "Edited "}
                      {relativeTime(p.updatedAt, now, te ? "te" : "en")}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
                      <button
                        onClick={() => open(p.id)}
                        disabled={busy}
                        className="rounded bg-cyan-400/15 px-2 py-1 font-semibold text-cyan-300 hover:bg-cyan-400/25 disabled:opacity-50"
                      >
                        {te ? "తెరవండి" : "Open"}
                      </button>
                      <button
                        onClick={() => {
                          setRenaming(p.id);
                          setDraft(p.name);
                        }}
                        className="rounded bg-neutral-800 px-2 py-1 hover:bg-neutral-700"
                      >
                        {te ? "పేరు" : "Rename"}
                      </button>
                      <button
                        onClick={() => void duplicate(p.id)}
                        disabled={busy}
                        className="rounded bg-neutral-800 px-2 py-1 hover:bg-neutral-700 disabled:opacity-50"
                      >
                        {te ? "కాపీ" : "Duplicate"}
                      </button>
                      <button
                        onClick={() => void remove(p)}
                        disabled={busy}
                        className="rounded bg-neutral-800 px-2 py-1 text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        {te ? "తొలగించు" : "Delete"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
