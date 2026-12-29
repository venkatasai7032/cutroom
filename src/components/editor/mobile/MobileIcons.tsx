"use client";

/** Inline SVG icons for the mobile editor. Own simple artwork — no third-party marks.
 * All icons use viewBox="0 0 24 24", render at 24px by default, stroke 1.75px currentColor.
 */

type IconName =
  | "close"
  | "export"
  | "play"
  | "pause"
  | "undo"
  | "redo"
  | "fullscreen"
  | "back"
  | "chevron"
  | "edit"
  | "audio"
  | "text"
  | "effects"
  | "overlay"
  | "captions"
  | "filters"
  | "adjust"
  | "stickers"
  | "aspect"
  | "background"
  | "split"
  | "volume"
  | "speed"
  | "animations"
  | "delete"
  | "duplicate"
  | "replace"
  | "crop"
  | "reverse"
  | "opacity"
  | "removebg"
  | "eraser"
  | "freeze"
  | "stabilize"
  | "mask"
  | "transition"
  | "autoreframe"
  | "beauty"
  | "add"
  | "mute"
  | "unmute";

const PATHS: Record<IconName, string> = {
  close: "M18 6l-12 12M6 6l12 12",
  export: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9",
  play: "M7 5l12 7-12 7z",
  pause: "M7 5h4v14H7zM13 5h4v14h-4z",
  undo: "M3 12h12M3 12l4-4 4 4",
  redo: "M21 12H9M21 12l-4-4-4 4",
  fullscreen: "M5 5h10a1 1 0 0 1 1 1v10M19 19H9a1 1 0 0 1-1-1V9",
  // Back = clear left chevron
  back: "M17 7l-5 5 5 5",
  chevron: "M7 11l5 5M12 11l-5 5M5 21h14",
  edit: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7",
  audio: "M9 18V5l12-2v13M9 18c0 1.657 2.045 3 5 3s5-1.343 5-3",
  text: "M14 12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1z",
  effects: "M12 6.253v13m0-13C10.832 8.088 9.246 9 7 9s-3.832-0.912-5-2.753M12 6.253v13m0-13C13.168 8.088 14.754 9 17 9s3.832-0.912 5-2.753",
  overlay: "M3 3h2v2H3V3zm0 18h2v2H3V21zm18-2h2v2h-2V19zM3 11h2v2H3V11zm18 0h2v2h-2V11z",
  captions: "M4 4h6a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm0 6h6v2H4zM14 4h6a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm0 6h6v2h-6z",
  filters: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  adjust: "M4 10h1M4 4h1M4 16h1M4 22h1M12 10h1M12 4h1M12 16h1M12 22h1M20 10h1M20 4h1M20 16h1M20 22h1",
  stickers: "M9.75 17C9.75 17.832 10.583 18.5 11.5 18.5s1.75-.668 1.75-1.5S12.417 15.5 11.5 15.5 9.75 16.168 9.75 17ZM2 17.25A2.25 2.25 0 0 1 4.25 15H20a4.25 4.25 0 0 1 4.25 4.25v6.5A2.25 2.25 0 0 1 22.5 22H2.25A2.25 2.25 0 0 1 2 19.75V17.25Z",
  aspect: "M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5z",
  background: "M19.428 15.428a2 2 0 0 0-1.828 1.828A8 8 0 1 1 3.414 3.414a2 2 0 0 0-1.828 1.828A12 12 0 1 0 19.428 15.428ZM18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0z",
  // Split = vertical line with two small brackets (one on each side pointing inward)
  split: "M5 7h14M5 17h14M19 5v14M5 5v14",
  // Volume = speaker body + two arcs (not a circle)
  volume: "M11 5L6 9l2 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0z",
  // Speed = gauge (semicircle arc with a needle)
  speed: "M4 4a8 8 0 1 1 8 8 8 8 0 0 1-8-8zM12 12l-3-4",
  // Animations = play-triangle inside a rounded square with two motion lines
  animations: "M3 3h18v18H3zM9 7l3 4 3-4M7 12h10M7 16h10",
  // Delete = trash can
  delete: "M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16",
  // Mute = speaker with diagonal slash
  mute: "M11 5L6 9l2 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19 12a7 7 0 1 1-7-7 7 7 0 0 1 7 7zM15 9l6 6",
  duplicate: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
  replace: "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15",
  crop: "M6 2v20H4V2h20v2h-2V4H6z",
  reverse: "M5 2v20M19 2v20M7 12l5-5-5-5M17 12l-5-5 5-5",
  opacity: "M12 3c1.712 0 3.212 0.395 4.574 1.061a10 10 0 0 1 4.425 4.424A10.002 10.002 0 0 1 21 12c0 1.712 0 3.212-1.061 4.574a10 10 0 0 1-4.424 4.425A10 10 0 0 1 12 21c-1.712 0-3.212 0-4.574-1.061a10 10 0 0 1 4.424-4.425A10 10 0 0 1 3 12c0-1.712 0-3.212 1.061-4.574a10 10 0 0 1 4.424-4.425A10 10 0 0 1 12 3z",
  removebg: "M20 12H4m16 0h.01M12 20h.01M12 2h.01M10.01 10.01L11 11M20.01 20.01L21 21M10 20l-2-2m2 2l3-3m4.343-4.343L20 15m-2 2l-2-2m2 2l3 3",
  // Eraser = tilted block with a base line
  eraser: "M16.5 3.5l4 4L11 17H6.5L3 13.5zM8 21h13M13.5 12.5l4 4",
  // Freeze = snowflake asterisk; Stabilize = smoothed wave between rails;
  // Mask = half-tone circle; Transition = overlapping frames.
  freeze: "M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9",
  stabilize: "M4 12c2.5-3.5 5-3.5 8 0s5.5 3.5 8 0M4 5h16M4 19h16",
  mask: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v16",
  transition: "M3 9h10v10H3zM11 5h10v10H11z",
  autoreframe: "M11 15l-3-3m0 0l3-3m-3 3v3m6-6l3 3m0 0-3 3m3-3v-3",
  beauty: "M9.663 17h4.673M12 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7 17a4 4 0 1 1 8 0 4 4 0 0 1-8 0z",
  add: "M12 4v16m8-8H4",
  unmute: "M11 5L6 9l2 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19 12a7 7 0 1 1-7-7 7 7 0 0 1 7 7z",
};

export function MobileIcon({
  name,
  size = 24,
  stroke = "currentColor",
  className = "",
}: {
  name: IconName;
  size?: number;
  stroke?: string;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      fill="none"
      stroke={stroke}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
