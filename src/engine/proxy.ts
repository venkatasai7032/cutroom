"use client";

/**
 * Editing proxies: a 480p copy of each clip, transcoded on the device with
 * WebCodecs through mediabunny. The preview plays the proxy so trimming and
 * scrubbing stay smooth on phones; every export still reads the original file.
 */
export type ProxyProgress = (fraction: number, phase: string) => void;

export const PROXY_SHORT_SIDE = 480;

export async function buildProxy(
  url: string,
  onProgress?: ProxyProgress
): Promise<Blob> {
  const mb = await import("mediabunny");
  onProgress?.(0, "Reading clip");
  const input = new mb.Input({ source: new mb.UrlSource(url), formats: mb.ALL_FORMATS });
  const output = new mb.Output({
    format: new mb.Mp4OutputFormat(),
    target: new mb.BufferTarget(),
  });

  const conversion = await mb.Conversion.init({
    input,
    output,
    video: {
      width: PROXY_SHORT_SIDE,
      fit: "contain",
      codec: "avc",
      quality: mb.QUALITY_LOW,
      forceTranscode: true,
    },
    audio: { codec: "aac", quality: mb.QUALITY_LOW, forceTranscode: true },
    copy: false,
  });
  if (!conversion.isValid) {
    throw new Error("This clip cannot be converted to a proxy in this browser.");
  }
  conversion.onProgress = (p) =>
    onProgress?.(Math.max(0, Math.min(1, p)), "Transcoding proxy");
  await conversion.execute();
  const buffer = output.target.buffer;
  if (!buffer) throw new Error("The proxy came out empty.");
  return new Blob([buffer], { type: "video/mp4" });
}

/** Proxies are only worth it when the clip is bigger than the proxy. */
export function proxyWorthwhile(width: number, height: number): boolean {
  return Math.max(width, height) > PROXY_SHORT_SIDE * 1.5;
}
