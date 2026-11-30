/**
 * Offline Pro licence.
 *
 * A licence is a signed string — `CR1.<payload>.<signature>` — that the app can
 * verify with an embedded public key, so buying Pro needs no account and no
 * server: the key works forever on any device that can check the signature.
 *
 * Signing happens with the private key in `scripts/license-key.sample.json`
 * (run `node scripts/license.mjs sign`). Replace that pair with your own
 * `keygen` output — and the embedded `PUBLIC_KEY_JWK` — before selling keys,
 * because anyone holding the sample private key can mint licences.
 */

export const LICENSE_PREFIX = "CR1";

export type LicensePayload = {
  v: 1;
  id: string;
  plan: "premium";
  email?: string;
  /** Issue time, ms since epoch. */
  issued: number;
  /** Expiry, ms since epoch; omitted means lifetime. */
  expires?: number;
};

export type LicenseCheck =
  | { ok: true; payload: LicensePayload }
  | { ok: false; reason: string };

/** Replace with the public half of your own key (`node scripts/license.mjs keygen`). */
export const PUBLIC_KEY_JWK: JsonWebKey = {
  kty: "EC",
  crv: "P-256",
  // Sample keypair — run `node scripts/license.mjs keygen` and replace both.
  x: "oHucnh8fZAg9TjwylapMPwpEvhr10GAfbB2a2uicPr4",
  y: "n-kjcd3CN4mwCKA14cNlFYajyF-U9hVyx-myZWwoSlM",
};

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function toBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? "" : B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? "" : B64[c & 63];
  }
  return out.replace(/\+/g, "-").replace(/\//g, "_");
}

export function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  const pad = (4 - (padded.length % 4)) % 4;
  const chars = padded + "=".repeat(pad);
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of chars) {
    if (ch === "=") break;
    const value = B64.indexOf(ch);
    if (value < 0) return null;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function encodeLicenseBody(payload: LicensePayload): string {
  return `${LICENSE_PREFIX}.${toBase64Url(encoder.encode(JSON.stringify(payload)))}`;
}

export function splitLicense(key: string): { body: string; signature: Uint8Array } | null {
  const clean = key.trim().replace(/\s+/g, "");
  const parts = clean.split(".");
  if (parts.length !== 3 || parts[0] !== LICENSE_PREFIX) return null;
  const signature = fromBase64Url(parts[2] ?? "");
  if (!signature || signature.length < 8) return null;
  return { body: `${parts[0]}.${parts[1]}`, signature };
}

/** Structural + date checks that do not need the signature. */
export function readLicensePayload(key: string, now = Date.now()): LicenseCheck {
  const split = splitLicense(key);
  if (!split) return { ok: false, reason: "That does not look like a Cutroom licence key." };
  const raw = fromBase64Url(split.body.slice(LICENSE_PREFIX.length + 1));
  if (!raw) return { ok: false, reason: "The licence key is damaged." };
  let payload: LicensePayload;
  try {
    payload = JSON.parse(decoder.decode(raw)) as LicensePayload;
  } catch {
    return { ok: false, reason: "The licence key is damaged." };
  }
  if (!payload || payload.v !== 1) return { ok: false, reason: "Unsupported licence version." };
  if (payload.plan !== "premium") return { ok: false, reason: "Unknown plan in the licence." };
  if (typeof payload.issued !== "number" || !Number.isFinite(payload.issued)) {
    return { ok: false, reason: "The licence has no issue date." };
  }
  if (payload.expires !== undefined && payload.expires <= now) {
    return { ok: false, reason: "This licence has expired." };
  }
  return { ok: true, payload };
}

/** Verifies the signature with the embedded (or supplied) public key. */
export async function verifyLicense(
  key: string,
  publicKey: JsonWebKey = PUBLIC_KEY_JWK,
  now = Date.now()
): Promise<LicenseCheck> {
  const structural = readLicensePayload(key, now);
  if (!structural.ok) return structural;
  const split = splitLicense(key);
  if (!split) return { ok: false, reason: "That does not look like a Cutroom licence key." };
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return { ok: false, reason: "This browser cannot check licence keys." };
  }
  try {
    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      publicKey,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      cryptoKey,
      split.signature as unknown as BufferSource,
      encoder.encode(split.body) as unknown as BufferSource
    );
    if (!ok) return { ok: false, reason: "This licence key is not valid for this app." };
    return { ok: true, payload: structural.payload };
  } catch {
    return { ok: false, reason: "Could not check the licence key." };
  }
}

/** Short human label: “Pro · you@example.com · lifetime”. */
export function describeLicense(payload: LicensePayload): string {
  const who = payload.email ? ` · ${payload.email}` : "";
  const until = payload.expires
    ? ` · until ${new Date(payload.expires).toLocaleDateString()}`
    : " · lifetime";
  return `Pro${who}${until}`;
}
