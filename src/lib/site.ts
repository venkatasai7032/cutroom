/** Canonical site URL. Set NEXT_PUBLIC_SITE_URL for production deployments. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://cutroom.example"
).replace(/\/$/, "");
