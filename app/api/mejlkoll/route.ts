// GET /api/mejlkoll?e=anna@hotmial.se – used by the website forms (/mejlkoll.js) while the visitor types:
// { ok: false } when the address's domain does not exist (the e-mail would bounce), else { ok: true }.
import { domainOf, domainTakesMail } from "@/lib/mail/domaincheck.ts";
import { clientIp, rateLimited } from "@/lib/rateLimit.ts";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const d = domainOf(new URL(req.url).searchParams.get("e") || "");
  if (!d) return Response.json({ ok: true });
  if (await rateLimited("mejlkoll:" + clientIp(req), 40, 10 * 60_000)) return Response.json({ ok: true });
  return Response.json({ ok: await domainTakesMail(d) }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
