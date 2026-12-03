import type { EditorState, Segment, TextOverlay } from "./types";
import { DEFAULT_FX } from "./types";
import type { StateCreator } from "zustand";
import { useProjectStore } from "../projectStore";
import { uid, withHistory, noSel, total } from "./helpers";
import { TEMPLATES, type Template } from "../../lib/templates";

type Set = Parameters<StateCreator<EditorState>>[0];

/** Build the text overlays a template adds (title + optional end card). */
function templateTexts(
  template: Template,
  timelineTotal: number,
): TextOverlay[] {
  const texts: TextOverlay[] = [];
  if (timelineTotal === 0) return texts;

  const { caption, titleAnim, endCard } = template;

  // Title card overlay at the start of the timeline.
  texts.push({
    id: uid(),
    text: "",
    start: 0,
    duration: Math.min(2, timelineTotal),
    x: 50,
    y: 80,
    size: caption.size,
    color: caption.color,
    bold: caption.bold,
    font: caption.font,
    animIn: titleAnim,
    animOut: caption.animOut,
    animDur: 0.6,
    karaoke: caption.karaoke,
  });

  // End card at the end of the timeline.
  if (endCard) {
    const endStart = Math.max(0, timelineTotal - 1.5);
    texts.push({
      id: uid(),
      text: "Cutroom",
      start: endStart,
      duration: Math.min(1.5, timelineTotal - endStart),
      x: 50,
      y: 85,
      size: caption.size,
      color: caption.color,
      bold: caption.bold,
      font: caption.font,
      animIn: caption.animIn,
      animOut: caption.animOut,
      karaoke: caption.karaoke,
    });
  }

  return texts;
}

export function templateActions(set: Set) {
  return {
    /** Apply a built-in template in ONE undo step. */
    applyTemplate: (templateId: string) => {
      const template = TEMPLATES.find((t) => t.id === templateId);
      if (!template) return {};

      set((s) => {
        const timelineTotal = total(s.timeline);

        // Apply colour look + transition to every segment.
        const nextTimeline: Segment[] = s.timeline.map((seg) => {
          const n: Segment = { ...seg };
          n.fx = { ...DEFAULT_FX, ...seg.fx, ...template.colourLook };
          n.volume = Math.max(0, Math.min(1, n.volume));
          if (template.transition) {
            n.transition = { type: template.transition, duration: 0.3 };
          }
          return n;
        });

        // Apply aspect ratio to the project (same undo step).
        useProjectStore.getState().setAspect(template.aspect);

        // Build text overlays.
        const nextTexts = [
          ...s.texts,
          ...templateTexts(template, timelineTotal),
        ];

        return {
          ...withHistory(s),
          timeline: nextTimeline,
          texts: nextTexts,
          ...noSel,
        };
      });

      return {};
    },
  };
}
