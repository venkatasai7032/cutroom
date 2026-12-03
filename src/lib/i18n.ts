export type Lang = "en" | "te";

const en = {
  export: "Export",
  media: "Media",
  properties: "Properties",
  play: "Play",
  pause: "Pause",
  split: "Split",
  text: "Text",
  voice: "Voice",
  stopRec: "Stop rec",
  duplicate: "Duplicate",
  del: "Delete",
  undo: "Undo",
  redo: "Redo",
  fit: "Fit",
  importVideo: "Import video",
  addMusic: "Add music",
  addToTimeline: "Add to timeline",
  remove: "Remove",
  selectHint: "Select a clip, text or audio on the timeline",
  importFirst: "Import a video to start editing",
  language: "Language",
  scenes: "Scenes",
  narrate: "Narrate",
  translate: "Translate",
  detectScenes: "Detect scenes",
  cutAtScenes: "Cut at scenes",
  markers: "markers",
  fastPreview: "Fast proxy preview",
  audioNoSound: "Audio could not be encoded on this browser. The file has no sound.",
  library: "Library",
  soundEffects: "Sound effects",
  music: "Music",
  preview: "Preview",
  noMusicYet: "No music yet. Add your own CC0 / public-domain audio files.",
};

const te: typeof en = {
  export: "ఎగుమతి",
  media: "మీడియా",
  properties: "లక్షణాలు",
  play: "ప్లే",
  pause: "ఆపు",
  split: "కత్తిరించు",
  text: "టెక్స్ట్",
  voice: "వాయిస్",
  stopRec: "రికార్డింగ్ ఆపు",
  duplicate: "నకిలీ",
  del: "తొలగించు",
  undo: "వెనక్కి",
  redo: "ముందుకి",
  fit: "సరిపోయేలా",
  importVideo: "వీడియో జోడించు",
  addMusic: "సంగీతం జోడించు",
  addToTimeline: "టైమ్‌లైన్‌కు జోడించు",
  remove: "తీసివేయు",
  selectHint: "టైమ్‌లైన్‌లో క్లిప్, టెక్స్ట్ లేదా ఆడియో ఎంచుకోండి",
  importFirst: "ఎడిటింగ్ ప్రారంభించడానికి వీడియో జోడించండి",
  language: "భాష",
  scenes: "సీన్లు",
  narrate: "వాయిస్ చేయి",
  translate: "అనువదించు",
  detectScenes: "సీన్లు గుర్తించు",
  cutAtScenes: "సీన్ల వద్ద కత్తిరించు",
  markers: "గుర్తులు",
  fastPreview: "వేగవంతమైన ప్రివ్యూ",
  audioNoSound: "ఈ బ్రౌజర్‌లో ఆడియో ఎన్కోడ్ చేయలేదు. ఫైల్‌లో శబ్దం లేదు.",
  library: "లైబ్రరీ",
  soundEffects: "శబ్ధ ప్రభావాలు",
  music: "సంగీతం",
  preview: "ప్రివ్యూ",
  noMusicYet: "ఇంకా సంగీతం లేదు. మీ స్వంత CC0 / పబ్లిక్-డొమైన్ ఆడియో ఫైల్స్ జోడించండి.",
};

export type UiKey = keyof typeof en;

export const DICT: Record<Lang, typeof en> = { en, te };

export function t(lang: Lang, key: UiKey): string {
  return DICT[lang]?.[key] ?? en[key];
}

export const UI_LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "te", label: "తెలుగు" },
];
