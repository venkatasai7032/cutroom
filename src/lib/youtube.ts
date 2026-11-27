/**
 * Minimal browser-only YouTube upload (YouTube Data API v3) for static sites.
 *
 * Honest scope:
 * - Needs NEXT_PUBLIC_GOOGLE_CLIENT_ID of a Google OAuth 2.0 "Web" client
 *   with the YouTube Data API v3 enabled and the app's origin authorized.
 * - Auth uses Google Identity Services token flow (user gesture required,
 *   token stays on-device, ~1 h). No client secret, no server.
 * - Upload uses uploadType=multipart (single request). Very large exports
 *   may fail — download the MP4 and upload via YouTube Studio instead.
 * - Uploads default to private; you can publish from YouTube Studio later.
 */

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export function youtubeConfigured(): boolean {
  return GOOGLE_CLIENT_ID.trim().length > 0;
}

const GIS_SRC = "https://accounts.google.com/gsi/client";
const UPLOAD_URL =
  "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status";

let gisPromise: Promise<void> | null = null;

function loadGis(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("YouTube upload is browser-only."));
  }
  const w = window as unknown as { google?: { accounts?: unknown } };
  if (w.google?.accounts) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = GIS_SRC;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Could not load Google sign-in."));
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

export async function getAccessToken(): Promise<string> {
  await loadGis();
  const google = (
    window as unknown as {
      google: {
        accounts: {
          oauth2: {
            initTokenClient: (cfg: {
              client_id: string;
              scope: string;
              callback: (resp: { access_token?: string; error?: string }) => void;
            }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          };
        };
      };
    }
  ).google;
  return new Promise((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "https://www.googleapis.com/auth/youtube.upload",
      callback: (resp) => {
        if (resp.access_token) resolve(resp.access_token);
        else reject(new Error(resp.error || "Google sign-in was denied."));
      },
    });
    client.requestAccessToken({ prompt: "consent" });
  });
}

/** Upload a video blob. Returns the new YouTube video id. */
export async function uploadToYoutube(opts: {
  blob: Blob;
  title: string;
  description: string;
  privacyStatus: "private" | "unlisted" | "public";
}): Promise<{ videoId: string; watchUrl: string }> {
  const token = await getAccessToken();
  const boundary = "cutroom_" + Math.random().toString(36).slice(2);
  const metadata = {
    snippet: {
      title: opts.title.slice(0, 100),
      description: opts.description.slice(0, 5000),
      categoryId: "22", // People & Blogs
    },
    status: {
      privacyStatus: opts.privacyStatus,
      selfDeclaredMadeForKids: false,
    },
  };
  const pre =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(metadata) +
    `\r\n--${boundary}\r\nContent-Type: video/mp4\r\n\r\n`;
  const post = `\r\n--${boundary}--\r\n`;
  const body = new Blob([pre, opts.blob, post], {
    type: `multipart/related; boundary=${boundary}`,
  });
  const res = await fetch(UPLOAD_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) {
    let detail = "";
    try {
      const j = (await res.json()) as { error?: { message?: string } };
      detail = j.error?.message ?? "";
    } catch {
      // non-JSON error body
    }
    throw new Error(
      `YouTube rejected the upload (${res.status}). ${detail}`.trim()
    );
  }
  const data = (await res.json()) as { id?: string };
  if (!data.id) throw new Error("Upload finished but no video id was returned.");
  return { videoId: data.id, watchUrl: `https://youtu.be/${data.id}` };
}
