export type PlanId = "free" | "premium";

export const PLAN_LIMITS: Record<
  PlanId,
  { maxExportShortSide: number; autoCaptions: boolean }
> = {
  free: { maxExportShortSide: 1080, autoCaptions: false },
  premium: { maxExportShortSide: 2160, autoCaptions: true },
};

export const PRICING = { monthly: 149, yearly: 999 };

export const PREMIUM_FEATURES = [
  "4K and 2K export",
  "AI auto captions with karaoke word timing",
  "Early access to new features",
  "Support independent development",
];