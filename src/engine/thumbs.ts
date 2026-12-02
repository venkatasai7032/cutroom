"use client";

/**
 * Poster frames for the storyboard. One small JPEG per (clip, second) pair,
 * cached in memory so scrubbing the board does not re-decode the whole video.
 */
const cache = new Map<string, string>();

export function thumbKey(clipId: string, at: number): string {
  return `${clipId}@${Math.round(at * 2) / 2}`;
}

export async function makeThumb(url: string, at: number, width = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    const fail = () => reject(new Error("Could not read that clip."));
    v.onerror = fail;
    v.onloadeddata = () => {
      const height = Math.max(2, Math.round((width * (v.videoHeight || 9)) / (v.videoWidth || 16)));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      const done = () => {
        try {
          const data = ctx ? canvas.toDataURL("image/jpeg", 0.6) : "";
          v.removeAttribute("src");
          v.load();
          if (data) resolve(data);
          else fail();
        } catch {
          fail();
        }
      };
      v.onseeked = done;
      try {
        v.currentTime = Math.max(0, Math.min(at, Math.max(0, (v.duration || 1) - 0.05)));
      } catch {
        done();
      }
    };
  });
}

export async function thumbFor(clipId: string, url: string, at: number): Promise<string | null> {
  const key = thumbKey(clipId, at);
  const hit = cache.get(key);
  if (hit) return hit;
  try {
    const data = await makeThumb(url, at);
    cache.set(key, data);
    return data;
  } catch {
    return null;
  }
}

export function clearThumbCache() {
  cache.clear();
}
