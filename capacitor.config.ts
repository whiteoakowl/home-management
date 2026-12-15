import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The iPhone and Android apps. They open the live site (APP_URL) inside a
 * native shell, so every update to the website reaches the store apps
 * without a new store review. Native features (push notifications, the
 * Android back button, links opening in the browser) come from Capacitor
 * plugins; see MOBILE.md.
 *
 * Set APP_URL to the live address before `npx cap sync` (for example
 * APP_URL=https://app.familybubble.com npx cap sync).
 */
const appUrl = (process.env.APP_URL || "https://app.familybubble.com").replace(/\/$/, "");

const config: CapacitorConfig = {
  appId: process.env.APP_ID || "com.familybubble.app",
  appName: process.env.APP_NAME || "Family Bubble",
  // Shown only if the site can't be reached (no signal): a friendly retry page.
  webDir: "mobile/www",
  server: {
    url: appUrl,
    // Keep sign-in, payments and the site on one origin inside the app.
    allowNavigation: [new URL(appUrl).hostname],
    errorPath: "index.html",
  },
  ios: {
    contentInset: "never",
    limitsNavigationsToAppBoundDomains: true,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: { launchShowDuration: 1200, backgroundColor: "#2d0f26", showSpinner: false },
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
};

export default config;
