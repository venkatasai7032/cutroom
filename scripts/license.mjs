#!/usr/bin/env node
/**
 * Offline licence tool.
 *
 *   node scripts/license.mjs keygen
 *   node scripts/license.mjs sign --email you@example.com [--days 365] [--id order-123]
 *   node scripts/license.mjs verify "CR1.…"
 *
 * `sign` uses `scripts/license-key.sample.json` unless CUTROOM_KEY points at
 * another private key file. After `keygen`, copy the printed public JWK into
 * `PUBLIC_KEY_JWK` in src/lib/license.ts.
 */
import { webcrypto as crypto } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const KEY_PATH = process.env.CUTROOM_KEY || join(here, "license-key.sample.json");
const PREFIX = "CR1";
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const toB64Url = (bytes) => {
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
};

const args = process.argv.slice(2);
const cmd = args[0];
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

if (cmd === "keygen") {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]);
  const priv = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const pub = await crypto.subtle.exportKey("jwk", kp.publicKey);
  const out = process.env.CUTROOM_KEY || join(here, "license-key.json");
  writeFileSync(out, `${JSON.stringify(priv, null, 2)}\n`, { mode: 0o600 });
  console.log(`Private key written to ${out} (chmod 600). Keep it off the web.`);
  console.log("\nPaste this into PUBLIC_KEY_JWK in src/lib/license.ts:\n");
  console.log(
    `{\n  kty: "EC",\n  crv: "P-256",\n  x: "${pub.x}",\n  y: "${pub.y}",\n}`
  );
  process.exit(0);
}

if (cmd === "sign") {
  const email = flag("email");
  const days = Number(flag("days", "0"));
  const id = flag("id", `cr-${Date.now().toString(36)}`);
  const jwk = JSON.parse(readFileSync(KEY_PATH, "utf8"));
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const payload = { v: 1, id, plan: "premium", issued: Date.now() };
  if (email) payload.email = email;
  if (days > 0) payload.expires = Date.now() + days * 86400_000;
  const body = `${PREFIX}.${toB64Url(new TextEncoder().encode(JSON.stringify(payload)))}`;
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(body)
  );
  const license = `${body}.${toB64Url(new Uint8Array(sig))}`;
  console.log(license);
  if (KEY_PATH.endsWith("sample.json")) {
    console.error("\n⚠ Signed with the SAMPLE key. Run `keygen` before selling licences.");
  }
  process.exit(0);
}

if (cmd === "verify") {
  const license = args[1];
  if (!license) {
    console.error("Usage: node scripts/license.mjs verify \"CR1.…\"");
    process.exit(1);
  }
  const jwk = JSON.parse(readFileSync(KEY_PATH, "utf8"));
  const pub = { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y };
  const key = await crypto.subtle.importKey(
    "jwk",
    pub,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"]
  );
  const [prefix, payloadPart, sigPart] = license.trim().split(".");
  if (prefix !== PREFIX || !payloadPart || !sigPart) {
    console.error("Not a Cutroom licence.");
    process.exit(1);
  }
  const sig = Uint8Array.from(
    Buffer.from(sigPart.replace(/-/g, "+").replace(/_/g, "/"), "base64")
  );
  const ok = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    sig,
    new TextEncoder().encode(`${prefix}.${payloadPart}`)
  );
  const payload = JSON.parse(
    Buffer.from(payloadPart.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()
  );
  console.log(ok ? "VALID" : "INVALID", JSON.stringify(payload));
  process.exit(ok ? 0 : 1);
}

console.log(`Usage:
  node scripts/license.mjs keygen
  node scripts/license.mjs sign --email you@example.com --days 365
  node scripts/license.mjs verify "CR1.…"`);
process.exit(1);
