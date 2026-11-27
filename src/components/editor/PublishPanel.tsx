"use client";

import { useState } from "react";
import { uploadToYoutube, youtubeConfigured } from "../../lib/youtube";

type Privacy = "private" | "unlisted" | "public";

/** Shown in the export dialog after the MP4 is ready. */
export default function PublishPanel({
  blob,
  defaultTitle,
}: {
  blob: Blob;
  defaultTitle: string;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState(
    "Edited in Cutroom — free browser video editor."
  );
  const [privacy, setPrivacy] = useState<Privacy>("private");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const configured = youtubeConfigured();

  async function publish() {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const { watchUrl } = await uploadToYoutube({
        blob,
        title: title.trim() || "Untitled",
        description,
        privacyStatus: privacy,
      });
      setDone(watchUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!configured) {
    return (
      <div className="rounded-lg border border-neutral-800 p-3 text-xs text-neutral-400">
        <p className="font-semibold text-neutral-200">Publish to YouTube</p>
        <p className="mt-1">
          One-time setup (no server needed): create a Google OAuth 2.0 Web
          client in Google Cloud Console, enable the YouTube Data API v3, add
          this site&apos;s origin as an authorized JavaScript origin, then set
          <code className="mx-1 rounded bg-neutral-900 px-1">
            NEXT_PUBLIC_GOOGLE_CLIENT_ID
          </code>
          . The downloaded MP4 works with YouTube Studio meanwhile.
        </p>
        <p className="mt-1 text-neutral-600">
          Instagram Reels can&apos;t be published this way: the API requires a
          Business account + Meta app review. Download the MP4 and post it in
          the Instagram app.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-neutral-800 p-3 text-xs">
      <p className="font-semibold text-neutral-200">Publish to YouTube</p>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={100}
        className="mt-2 w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1"
        placeholder="Title"
        aria-label="YouTube title"
      />
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={2}
        maxLength={5000}
        className="mt-1 w-full resize-y rounded border border-neutral-700 bg-neutral-900 px-2 py-1"
        placeholder="Description"
        aria-label="YouTube description"
      />
      <div className="mt-1 flex items-center gap-2">
        <select
          value={privacy}
          onChange={(e) => setPrivacy(e.target.value as Privacy)}
          className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1"
          aria-label="Privacy"
        >
          <option value="private">Private (recommended)</option>
          <option value="unlisted">Unlisted</option>
          <option value="public">Public</option>
        </select>
        <button
          disabled={busy || !title.trim()}
          onClick={publish}
          className="rounded bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-500 disabled:opacity-40"
        >
          {busy ? "Uploading…" : "Upload to YouTube"}
        </button>
      </div>
      {done && (
        <p className="mt-2 text-emerald-400">
          Uploaded —{" "}
          <a
            href={done}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            {done}
          </a>
        </p>
      )}
      {error && <p className="mt-2 text-red-400">{error}</p>}
      <p className="mt-1 text-[10px] text-neutral-600">
        Sign-in happens via Google Identity Services on this device. Upload is
        a multipart request — very large files may fail; use the downloaded MP4
        or YouTube Studio instead. Quota: ~6 uploads/day default.
      </p>
    </div>
  );
}
