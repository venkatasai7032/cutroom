/**
 * Final Cut Pro 7 XML (xmeml v4) export for Premiere Pro / DaVinci Resolve.
 *
 * Honest scope:
 * - Media files are NOT embedded (they live on this device); <pathurl> uses
 *   the bare file name so the NLE can relink by name once you copy the media
 *   next to the project — standard offline-media workflow.
 * - Speed ramps, FX grades, transitions, blend modes and keyframes do NOT
 *   round-trip; constant speed and straight cuts do. Captions/SRT travel via
 *   the separate SRT export.
 * - Markers round-trip as <marker> elements.
 */

import type { AudioItem, Segment, TimelineMarker } from "../store/editorStore";
import { segDur } from "./timeline";

export type XmemlInput = {
  fps: number;
  width: number;
  height: number;
  timeline: Segment[];
  clips: { id: string; name: string; duration: number; width: number; height: number }[];
  audio: AudioItem[];
  audioClips: { id: string; name: string; duration: number }[];
  markers: TimelineMarker[];
};

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const F = (frames: number) => Math.max(0, Math.round(frames));

export function buildXmeml(input: XmemlInput): string {
  const fps = Math.max(1, Math.floor(input.fps));
  const frames = (t: number) => F(t * fps);
  const clipById = new Map(input.clips.map((c) => [c.id, c]));
  const audioClipById = new Map(input.audioClips.map((c) => [c.id, c]));

  let videoItems = "";
  let audioItems = "";
  const emittedFiles = new Set<string>();
  let fileSeq = 0;
  let outFrame = 0;

  const fileXml = (id: string, clip: { name: string; duration: number; width?: number; height?: number }, isVideo: boolean) =>
    `<file id="${id}">
          <name>${esc(clip.name)}</name>
          <pathurl>${esc(clip.name)}</pathurl>
          <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
          <duration>${frames(clip.duration)}</duration>
          <media>${
            isVideo
              ? `<video><width>${clip.width ?? input.width}</width><height>${clip.height ?? input.height}</height></video>`
              : "<audio><channelcount>2</channelcount></audio>"
          }</media>
        </file>`;

  /** First use embeds the full <file> block inline; later uses reference it. */
  const fileRef = (key: string, xml: (id: string) => string) => {
    if (!emittedFiles.has(key)) {
      emittedFiles.add(key);
      fileSeq++;
      return xml(`f${fileSeq}`);
    }
    const id = [...emittedFiles].indexOf(key) + 1;
    return `<file id="f${id}"/>`;
  };

  let item = 0;
  for (const seg of input.timeline) {
    const clip = clipById.get(seg.clipId);
    if (!clip) continue;
    item++;
    const durOut = segDur(seg);
    const startF = outFrame;
    const endF = startF + frames(durOut);
    const fileBlock = fileRef(`v:${clip.id}`, (id) => fileXml(id, clip, true));
    const speed = Math.max(1, Math.round((seg.speed ?? 1) * 100));
    videoItems += `        <clipitem id="cv${item}">
          <name>${esc(clip.name)}</name>
          <duration>${frames(clip.duration)}</duration>
          <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
          <start>${startF}</start>
          <end>${endF}</end>
          <in>${frames(seg.start)}</in>
          <out>${frames(seg.end)}</out>
          <speed>${speed}</speed>
          ${fileBlock}
        </clipitem>\n`;
    outFrame = endF;
  }

  item = 0;
  for (const a of input.audio) {
    const clip = audioClipById.get(a.audioId);
    if (!clip) continue;
    item++;
    const fileBlock = fileRef(`a:${clip.id}`, (id) => fileXml(id, clip, false));
    audioItems += `        <clipitem id="ca${item}">
          <name>${esc(clip.name)}</name>
          <duration>${frames(clip.duration)}</duration>
          <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
          <start>${frames(a.start)}</start>
          <end>${frames(a.start + a.duration)}</end>
          <in>${frames(a.offset)}</in>
          <out>${frames(a.offset + a.duration)}</out>
          ${fileBlock}
        </clipitem>\n`;
  }

  const totalFrames = outFrame;
  const markers = input.markers
    .map(
      (m) => `    <marker>
      <name>${esc(m.label)}</name>
      <comment>${esc(m.label)}</comment>
      <in>${frames(m.t)}</in>
      <out>${frames(m.t) + 1}</out>
    </marker>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="4">
  <sequence>
    <name>Cutroom Sequence</name>
    <duration>${totalFrames}</duration>
    <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
${markers ? markers + "\n" : ""}    <media>
      <video>
        <format>
          <samplecharacteristics>
            <rate><timebase>${fps}</timebase><ntsc>FALSE</ntsc></rate>
            <width>${input.width}</width>
            <height>${input.height}</height>
            <anamorphic>FALSE</anamorphic>
            <pixelaspectratio>square</pixelaspectratio>
            <fielddominance>none</fielddominance>
          </samplecharacteristics>
        </format>
        <track>
${videoItems}        </track>
      </video>
      <audio>
        <format>
          <samplecharacteristics>
            <depth>16</depth>
            <samplerate>48000</samplerate>
          </samplecharacteristics>
        </format>
        <track>
${audioItems}        </track>
      </audio>
    </media>
  </sequence>
</xmeml>
`;
}
