import { dbReady } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { liveCount } from "@/lib/live";
export async function GET() {
  const v = dbReady ? (await getSettings()).visitors : null;
  if (!v?.publicDisplay) return Response.json({ show: false }, { headers: { "Cache-Control": "no-store" } });
  return Response.json({ show: true, ...(await liveCount(v)), interval: v.interval }, { headers: { "Cache-Control": "no-store" } });
}
