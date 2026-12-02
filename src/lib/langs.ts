/** Language table shared by caption translation and on-device speech. */
export type LangDef = {
  /** BCP-47-ish code used by Whisper. */
  asr: string;
  /** NLLB-200 code for translation. */
  nllb: string;
  /** Facebook MMS code for the on-device TTS voices, when one exists. */
  mms?: string;
  label: string;
};

export const LANGS: Record<string, LangDef> = {
  en: { asr: "en", nllb: "eng_Latn", mms: "eng", label: "English" },
  te: { asr: "te", nllb: "tel_Telu", mms: "tel", label: "తెలుగు (Telugu)" },
  hi: { asr: "hi", nllb: "hin_Deva", mms: "hin", label: "हिन्दी (Hindi)" },
  ta: { asr: "ta", nllb: "tam_Taml", mms: "tam", label: "தமிழ் (Tamil)" },
  kn: { asr: "kn", nllb: "kan_Knda", mms: "kan", label: "ಕನ್ನಡ (Kannada)" },
  ml: { asr: "ml", nllb: "mal_Mlym", mms: "mal", label: "മലയാളം (Malayalam)" },
  bn: { asr: "bn", nllb: "ben_Beng", mms: "ben", label: "বাংলা (Bengali)" },
  mr: { asr: "mr", nllb: "mar_Deva", mms: "mar", label: "मराठी (Marathi)" },
  gu: { asr: "gu", nllb: "guj_Gujr", mms: "guj", label: "ગુજરાતી (Gujarati)" },
  pa: { asr: "pa", nllb: "pan_Guru", mms: "pan", label: "ਪੰਜਾਬੀ (Punjabi)" },
  ur: { asr: "ur", nllb: "urd_Arab", mms: "urd", label: "اردو (Urdu)" },
  es: { asr: "es", nllb: "spa_Latn", mms: "spa", label: "Español" },
  fr: { asr: "fr", nllb: "fra_Latn", mms: "fra", label: "Français" },
  de: { asr: "de", nllb: "deu_Latn", mms: "deu", label: "Deutsch" },
  pt: { asr: "pt", nllb: "por_Latn", mms: "por", label: "Português" },
  it: { asr: "it", nllb: "ita_Latn", mms: "ita", label: "Italiano" },
  ar: { asr: "ar", nllb: "arb_Arab", mms: "ara", label: "العربية (Arabic)" },
  ja: { asr: "ja", nllb: "jpn_Jpan", mms: "jpn", label: "日本語" },
  ko: { asr: "ko", nllb: "kor_Hang", mms: "kor", label: "한국어" },
  zh: { asr: "zh", nllb: "zho_Hans", mms: "cmn", label: "中文" },
  ru: { asr: "ru", nllb: "rus_Cyrl", mms: "rus", label: "Русский" },
};

/** Language keys ordered for a picker: Indian languages first. */
export const LANG_ORDER = [
  "te", "hi", "en", "ta", "kn", "ml", "bn", "mr", "gu", "pa", "ur",
  "es", "fr", "de", "pt", "it", "ar", "ja", "ko", "zh", "ru",
];

export function langDef(code: string): LangDef {
  return LANGS[code] ?? LANGS.en;
}

/** Model id for a language's MMS voice, or null when none is published. */
export function ttsModel(code: string): string | null {
  const def = LANGS[code];
  return def?.mms ? `Xenova/mms-tts-${def.mms}` : null;
}

export function canSpeak(code: string): boolean {
  return ttsModel(code) !== null;
}
