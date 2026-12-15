"use client";

import { Capacitor } from "@capacitor/core";

/**
 * Helpers for when the site runs inside the iPhone or Android app (Capacitor).
 * In a normal browser every helper is a no-op, so pages can call them freely.
 */
export const isNativeApp = () => typeof window !== "undefined" && Capacitor.isNativePlatform();
export const nativePlatform = () => (isNativeApp() ? (Capacitor.getPlatform() as "ios" | "android") : null);

const OFF_KEY = "hearth.nativePushOff";
const TOKEN_KEY = "hearth.nativePushToken";
const store = {
  get: (k: string) => {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) window.localStorage.removeItem(k);
      else window.localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};
/** The token this phone last saved (to remove it when push is turned off here). */
export const savedNativeToken = () => store.get(TOKEN_KEY);
/** "Turn off" in the app: stop re-registering this phone until it's turned on again. */
export const markNativePushOff = (off: boolean) => store.set(OFF_KEY, off ? "1" : null);
export const nativePushOff = () => store.get(OFF_KEY) === "1";

/**
 * Ask for notification permission (when `ask`), register with Apple/Google,
 * and hand the token to `save`. Resolves to the permission state. Without
 * `ask` it only refreshes an existing permission, and not after "Turn off".
 */
/** Current permission without asking. */
export async function nativePushPermission(): Promise<"granted" | "denied" | "prompt"> {
  if (!isNativeApp()) return "denied";
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const p = (await PushNotifications.checkPermissions()).receive;
  return p === "granted" ? "granted" : p === "denied" ? "denied" : "prompt";
}

export async function setupNativePush(save: (token: string, platform: "ios" | "android") => Promise<unknown>, ask: boolean): Promise<"granted" | "denied" | "prompt"> {
  const platform = nativePlatform();
  if (!platform) return "denied";
  if (!ask && nativePushOff()) return "prompt";
  if (ask) markNativePushOff(false);
  const { PushNotifications } = await import("@capacitor/push-notifications");
  let perm = (await PushNotifications.checkPermissions()).receive;
  if (perm !== "granted" && ask) perm = (await PushNotifications.requestPermissions()).receive;
  if (perm !== "granted") return perm === "denied" ? "denied" : "prompt";
  await PushNotifications.removeAllListeners();
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    PushNotifications.addListener("registration", async (t) => {
      try {
        store.set(TOKEN_KEY, t.value);
        await save(t.value, platform);
      } finally {
        finish();
      }
    });
    PushNotifications.addListener("registrationError", finish);
    // Tapping a notification opens the page it points to.
    PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
      const href = (a.notification.data as { href?: string } | undefined)?.href;
      if (href && /^\/(?![\/\\])/.test(href)) window.location.assign(href);
    });
    PushNotifications.register();
    setTimeout(finish, 10000);
  });
  return "granted";
}
