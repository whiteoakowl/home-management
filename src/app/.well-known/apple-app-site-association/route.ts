/**
 * Lets links to this site open in the iPhone app (universal links) and lets
 * iOS offer saved passwords in it. Needs APPLE_TEAM_ID (Apple Developer →
 * Membership) and APNS_BUNDLE_ID or APP_ID (e.g. com.familybubble.app).
 */
export const dynamic = "force-dynamic";

export function GET() {
  const team = process.env.APPLE_TEAM_ID?.trim();
  const bundle = (process.env.APP_ID || process.env.APNS_BUNDLE_ID)?.trim();
  if (!team || !bundle) return new Response("Not set up", { status: 404 });
  const app = `${team}.${bundle}`;
  // Pages that should stay in the browser (payments, email links that finish there).
  const body = {
    applinks: { details: [{ appIDs: [app], components: [{ "/": "/api/*", exclude: true }, { "/": "/*" }] }] },
    webcredentials: { apps: [app] },
  };
  return Response.json(body, { headers: { "cache-control": "public, max-age=3600" } });
}
