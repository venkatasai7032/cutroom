export type PlanId = "free" | "premium";

export const PLAN_LIMITS: Record<
  PlanId,
  { maxExportShortSide: number; autoCaptions: boolean }
> = {
  free: { maxExportShortSide: 720, autoCaptions: false },
  premium: { maxExportShortSide: 1080, autoCaptions: true },
};

export const PRICING = { monthly: 149, yearly: 999 };

export const PREMIUM_FEATURES = [
  "1080p HD export",
  "AI auto captions (Whisper)",
  "No ads",
  "Early access to new features",
];