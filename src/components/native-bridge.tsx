"use client";

import { useEffect } from "react";
import { saveNativePushToken } from "@/app/actions/notifications";
import { Capacitor } from "@capacitor/core";
import { isNativeApp, nativePlatform, setupNativePush } from "@/lib/native-app";

/**
 * Glue for the iPhone and Android apps; does nothing in a normal browser.
 * - Marks <html> so CSS can adjust (class "native-app" and "native-ios" / "native-android").
 * - Android back button: closes an open sheet, else goes back, else leaves the app.
 * - Links to other websites (and target=_blank) open in the phone's browser.
 */
export function NativeBridge() {
  useEffect(() => {
    if (!isNativeApp()) return;
    const platform = nativePlatform()!;
    document.documentElement.classList.add("native-app", `native-${platform}`);
    const cleanups: (() => void)[] = [];

    (async () => {
      const { App } = await import("@capacitor/app");
      if (!Capacitor.isPluginAvailable("App")) return;
      const back = await App.addListener("backButton", ({ canGoBack }) => {
        const open = document.querySelector<HTMLDialogElement>("dialog[open]");
        if (open) open.close();
        else if (canGoBack && window.location.pathname !== "/") window.history.back();
        else App.exitApp();
      });
      cleanups.push(() => back.remove());
      // Links to the site from outside (universal / app links) open the right page.
      const opened = await App.addListener("appUrlOpen", ({ url }) => {
        try {
          const u = new URL(url);
          if (u.host === window.location.host) window.location.assign(u.pathname + u.search + u.hash);
        } catch {
          /* not a web address */
        }
      });
      cleanups.push(() => opened.remove());
    })();

    const onClick = async (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented) return;
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (!/^https?:$/.test(url.protocol)) return; // tel:, mailto:, sms: are handled by the phone
      if (url.host === window.location.host && a.target !== "_blank") return;
      if (a.hasAttribute("download")) return;
      e.preventDefault();
      try {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url: url.href });
      } catch {
        // No browser plugin: the native shell sends other sites to the phone's browser anyway.
        window.open(url.href, "_blank");
      }
    };
    document.addEventListener("click", onClick, true);
    cleanups.push(() => document.removeEventListener("click", onClick, true));

    return () => cleanups.forEach((c) => c());
  }, []);
  return null;
}

/**
 * On signed-in pages in the app: once notifications are allowed, keep this
 * phone's push token saved for whoever is signed in (it can change, and the
 * same phone may be used by another family member).
 */
export function NativePushRefresh() {
  useEffect(() => {
    if (!isNativeApp()) return;
    setupNativePush((token, p) => saveNativePushToken({ token, platform: p, device: p === "ios" ? "iPhone app" : "Android app" }), false).catch(() => {});
  }, []);
  return null;
}
