/** Pure pieces of app push (lib/native-push.ts): message shapes and JWT signing. */
import { createPrivateKey, createSign } from "node:crypto";

export type NativeMessage = { title: string; body?: string; href?: string; tag?: string };

/** Only a path inside the app ("/calendar"), never another site ("//x.com", "/\\x.com"). */
export const safeHref = (href?: string) => (href && /^\/(?![\/\\])/.test(href) ? href : "/");

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

/** A signed JWT (ES256 for Apple, RS256 for Google). Pure apart from the clock. */
export function signJwt(header: Record<string, string>, claims: Record<string, unknown>, pem: string, alg: "ES256" | "RS256") {
  const input = `${b64url(JSON.stringify({ alg, typ: "JWT", ...header }))}.${b64url(JSON.stringify(claims))}`;
  const key = createPrivateKey(pem.replace(/\\n/g, "\n"));
  const sig = createSign("SHA256").update(input).sign(alg === "ES256" ? { key, dsaEncoding: "ieee-p1363" } : key);
  return `${input}.${b64url(sig)}`;
}

/** What each platform receives (kept small; tap opens `href` in the app). */
export function apnsPayload(m: NativeMessage) {
  return { aps: { alert: { title: m.title.slice(0, 120), ...(m.body ? { body: m.body.slice(0, 300) } : {}) }, sound: "default", ...(m.tag ? { "thread-id": m.tag } : {}) }, href: safeHref(m.href) };
}
export function fcmMessage(token: string, m: NativeMessage) {
  return {
    message: {
      token,
      notification: { title: m.title.slice(0, 120), ...(m.body ? { body: m.body.slice(0, 300) } : {}) },
      data: { href: safeHref(m.href) },
      android: { priority: "high", notification: { ...(m.tag ? { tag: m.tag } : {}), sound: "default" } },
    },
  };
}

