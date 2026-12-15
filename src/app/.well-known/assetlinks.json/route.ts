/**
 * Lets links to this site open in the Android app (verified app links) and
 * share saved passwords with it. Needs ANDROID_SHA256_FINGERPRINTS: the
 * app-signing certificate's SHA-256 from Play Console → App integrity
 * (comma-separate several, e.g. the upload key too).
 */
export const dynamic = "force-dynamic";

export function GET() {
  const pkg = (process.env.APP_ID || "com.familybubble.app").trim();
  const prints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  if (!prints.length) return new Response("Not set up", { status: 404 });
  return Response.json(
    [{ relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"], target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: prints } }],
    { headers: { "cache-control": "public, max-age=3600" } },
  );
}
