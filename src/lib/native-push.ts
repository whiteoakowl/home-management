import "server-only";
import http2 from "node:http2";

/**
 * Push to the iPhone and Android apps (the store apps; the website uses web
 * push in lib/push.ts). Each side is off until its settings exist:
 *
 * iPhone (Apple Push Notification service), from an APNs key (.p8) made in
 * Apple Developer → Keys:
 *   APNS_KEY_ID, APNS_TEAM_ID, APNS_KEY (the .p8 file's text), APNS_BUNDLE_ID
 *   (e.g. com.familybubble.app), and APNS_SANDBOX=1 only for Xcode test builds.
 *
 * Android (Firebase Cloud Messaging), from Firebase → Project settings →
 * Service accounts → Generate new private key:
 *   FIREBASE_SERVICE_ACCOUNT (the whole JSON file's text).
 */
import { apnsPayload, fcmMessage, signJwt, type NativeMessage } from "./native-push-format";

export type NativeTarget = { id: string; platform: "ios" | "android"; token: string };

// ─── Apple ──────────────────────────────────────────────────────────────────
const apnsOn = () => !!(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && process.env.APNS_KEY && process.env.APNS_BUNDLE_ID);
let apnsJwt: { token: string; at: number } | null = null;
function apnsToken() {
  // Apple wants a fresh token at most every 20–60 minutes.
  if (apnsJwt && Date.now() - apnsJwt.at < 40 * 60_000) return apnsJwt.token;
  const token = signJwt({ kid: process.env.APNS_KEY_ID!.trim() }, { iss: process.env.APNS_TEAM_ID!.trim(), iat: Math.floor(Date.now() / 1000) }, process.env.APNS_KEY!, "ES256");
  apnsJwt = { token, at: Date.now() };
  return token;
}

async function sendApns(targets: NativeTarget[], m: NativeMessage, dead: string[]) {
  if (!targets.length || !apnsOn()) return 0;
  const host = process.env.APNS_SANDBOX === "1" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  const client = http2.connect(host);
  client.on("error", (e) => console.error("APNs connection failed:", e.message));
  const body = JSON.stringify(apnsPayload(m));
  let sent = 0;
  try {
    await Promise.all(
      targets.map(
        (t) =>
          new Promise<void>((resolve) => {
            const req = client.request({
              ":method": "POST",
              ":path": `/3/device/${t.token}`,
              authorization: `bearer ${apnsToken()}`,
              "apns-topic": process.env.APNS_BUNDLE_ID!.trim(),
              "apns-push-type": "alert",
              "apns-priority": "10",
              "apns-expiration": String(Math.floor(Date.now() / 1000) + 12 * 3600),
              ...(m.tag ? { "apns-collapse-id": m.tag.slice(0, 64) } : {}),
            });
            let status = 0;
            let reply = "";
            req.setTimeout(8000, () => req.close());
            req.on("response", (h) => (status = Number(h[":status"])));
            req.on("data", (c) => (reply += c));
            req.on("close", () => {
              if (status === 200) sent++;
              else if (status === 410 || /BadDeviceToken|Unregistered|DeviceTokenNotForTopic/.test(reply)) dead.push(t.id);
              else console.error("APNs push failed:", status, reply.slice(0, 120));
              resolve();
            });
            req.on("error", () => resolve());
            req.end(body);
          }),
      ),
    );
  } finally {
    client.close();
  }
  return sent;
}

// ─── Google ─────────────────────────────────────────────────────────────────
type ServiceAccount = { project_id: string; client_email: string; private_key: string };
function serviceAccount(): ServiceAccount | null {
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) return null;
    const sa = JSON.parse(raw) as ServiceAccount;
    return sa.project_id && sa.client_email && sa.private_key ? sa : null;
  } catch {
    console.error("FIREBASE_SERVICE_ACCOUNT isn't valid JSON.");
    return null;
  }
}
let googleToken: { token: string; until: number } | null = null;
async function fcmAccessToken(sa: ServiceAccount) {
  if (googleToken && Date.now() < googleToken.until) return googleToken.token;
  const now = Math.floor(Date.now() / 1000);
  const assertion = signJwt({}, { iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }, sa.private_key, "RS256");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Google sign-in for push failed (${r.status})`);
  const j = (await r.json()) as { access_token: string; expires_in: number };
  googleToken = { token: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 };
  return j.access_token;
}

async function sendFcm(targets: NativeTarget[], m: NativeMessage, dead: string[]) {
  const sa = serviceAccount();
  if (!targets.length || !sa) return 0;
  const access = await fcmAccessToken(sa);
  let sent = 0;
  await Promise.all(
    targets.map(async (t) => {
      try {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, { method: "POST", headers: { authorization: `Bearer ${access}`, "content-type": "application/json" }, body: JSON.stringify(fcmMessage(t.token, m)), signal: AbortSignal.timeout(8000) });
        if (r.ok) sent++;
        else {
          const text = await r.text();
          if (r.status === 404 || /UNREGISTERED|registration token is not a valid/i.test(text)) dead.push(t.id);
          else console.error("FCM push failed:", r.status, text.slice(0, 120));
        }
      } catch (e) {
        console.error("FCM push failed:", (e as Error).message);
      }
    }),
  );
  return sent;
}

export const nativePushConfigured = () => apnsOn() || !!serviceAccount();

/** Send to app devices. Returns how many were sent and which tokens are dead (to remove). Never throws. */
export async function sendNative(targets: NativeTarget[], m: NativeMessage) {
  const dead: string[] = [];
  try {
    const [a, g] = await Promise.all([sendApns(targets.filter((t) => t.platform === "ios"), m, dead), sendFcm(targets.filter((t) => t.platform === "android"), m, dead)]);
    return { sent: a + g, dead };
  } catch (e) {
    console.error("App push failed:", (e as Error).message);
    return { sent: 0, dead };
  }
}
