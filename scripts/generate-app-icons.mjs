/**
 * Icons and launch screens for the iPhone and Android apps, drawn from the
 * same brand mark as the web icons (scripts/generate-icons.mjs).
 * Run after `npx cap add`:  node scripts/generate-app-icons.mjs
 * Also writes the store listing icons to mobile/store/.
 */
import sharp from "sharp";
import { readdir, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const BG = "#2d0f26";
const mark = (scale = 1) => {
  const t = `translate(20 20) scale(${scale}) translate(-20 -20)`;
  return `<g transform="${t}">
    <path d="M10 20.5 20 12l10 8.5V29a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 10 29z" fill="#fffdfb"/>
    <path d="M20 30.5v-7c0-2.6 2-4.6 4.8-4.8-.1 2.7-2.2 4.8-4.8 4.8" fill="none" stroke="#8e4e7b" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M20 30.5v-5c0-1.9-1.5-3.4-3.6-3.6.1 2 1.6 3.6 3.6 3.6" fill="none" stroke="#6d6a3c" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="29.5" cy="11" r="2.5" fill="#c991c4"/>
  </g>`;
};
/** full: edge-to-edge square (iOS and the stores round it). round: circle. fg: transparent foreground for Android adaptive icons. */
const svg = (variant, scale) => {
  const bg = variant === "full" ? `<rect width="40" height="40" fill="${BG}"/>` : variant === "round" ? `<circle cx="20" cy="20" r="20" fill="${BG}"/>` : variant === "rounded" ? `<rect width="40" height="40" rx="9" fill="${BG}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${bg}${mark(scale)}</svg>`;
};
const png = (variant, scale, size, file) => sharp(Buffer.from(svg(variant, scale)), { density: 1200 }).resize(size, size).png().toFile(file);
/** Launch screen: the mark centred on the brand colour. */
const splash = async (w, h, file) => {
  const s = Math.round(Math.min(w, h) * 0.28);
  const icon = await sharp(Buffer.from(svg("none", 1.15)), { density: 1200 }).resize(s, s).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 4, background: BG } }).composite([{ input: icon, gravity: "center" }]).png().toFile(file);
};

// iOS (Apple asks for one 1024 icon with no transparency; it rounds the corners itself).
if (existsSync("ios/App/App/Assets.xcassets")) {
  await sharp(Buffer.from(svg("full", 1.05)), { density: 1200 }).resize(1024, 1024).flatten({ background: BG }).png().toFile("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png");
  for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) await splash(2732, 2732, `ios/App/App/Assets.xcassets/Splash.imageset/${f}`);
  console.log("wrote iOS app icon and launch screens");
}

// Android launcher icons (legacy square + round) and adaptive-icon foregrounds.
const RES = "android/app/src/main/res";
if (existsSync(RES)) {
  const dpi = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dpi)) {
    const dir = `${RES}/mipmap-${d}`;
    await mkdir(dir, { recursive: true });
    await png("rounded", 1.15, 48 * k, `${dir}/ic_launcher.png`);
    await png("round", 1.1, 48 * k, `${dir}/ic_launcher_round.png`);
    // Adaptive icons: 108dp canvas, only the middle 66dp is always visible.
    await png("none", 0.62 * 1.15, 108 * k, `${dir}/ic_launcher_foreground.png`);
  }
  await writeFile(`${RES}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);
  // Launch screens (every splash.png Capacitor created, at its own size).
  const dirs = (await readdir(RES)).filter((d) => d.startsWith("drawable"));
  for (const d of dirs) {
    const f = path.join(RES, d, "splash.png");
    if (!existsSync(f)) continue;
    const { width, height } = await sharp(await readFile(f)).metadata();
    await splash(width, height, f);
  }
  console.log("wrote Android launcher icons and launch screens");
}

// Store listing icons.
await mkdir("mobile/store", { recursive: true });
await sharp(Buffer.from(svg("full", 1.05)), { density: 1200 }).resize(1024, 1024).flatten({ background: BG }).png().toFile("mobile/store/app-store-icon-1024.png");
await png("full", 1.05, 512, "mobile/store/play-store-icon-512.png");
console.log("wrote mobile/store icons");
