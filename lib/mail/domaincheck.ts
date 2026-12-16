// Does the e-mail address's domain exist and take e-mail? Looked up in DNS (MX, else an A/AAAA record, as mail servers do).
// Only a clear "this name does not exist" counts as bad: a slow or failing lookup is always treated as OK, so a
// customer is never stopped because of our side. Answers are kept 6 h in memory.
import { promises as dns } from "node:dns";

const cache = new Map<string, { ok: boolean; at: number }>();
const TTL = 6 * 3600_000;
const GONE = new Set(["ENOTFOUND", "ENODATA", "ENONAME"]);

/** "anna@hotmial.se" → "hotmial.se" (lower case), or "" when it is not an address. */
export function domainOf(email: string): string {
  const m = /^[^\s@]+@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(String(email || "").trim());
  return m ? m[1].toLowerCase() : "";
}

async function gone(p: Promise<unknown[]>): Promise<boolean | null> {
  try { const r = await p; return r.length === 0; }
  catch (e) { return GONE.has((e as { code?: string }).code || "") ? true : null; }
}

const within = <T>(p: Promise<T>, ms: number, dflt: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(dflt), ms))]);

/** true when DNS clearly says the name has no mail server (MX) and no address (A/AAAA). */
async function missing(d: string): Promise<boolean> {
  const mx = await gone(dns.resolveMx(d));
  if (mx !== true) return false;                      // has MX, or the lookup failed → not missing
  const a = await gone(dns.resolve4(d));
  if (a !== true) return false;
  return (await gone(dns.resolve6(d))) === true;
}

/** false only when DNS says the domain has no mail server and no address at all. */
export async function domainTakesMail(domain: string): Promise<boolean> {
  const d = domain.toLowerCase();
  if (!d) return true;
  const hit = cache.get(d);
  if (hit && Date.now() - hit.at < TTL) return hit.ok;
  const ok = await within((async () => {
    if (!(await missing(d))) return true;
    // Sanity check: if even gmail.com "does not exist", DNS itself is broken here – then nobody is stopped.
    return d === "gmail.com" || await missing("gmail.com");
  })(), 3500, true);
  if (cache.size > 2000) cache.clear();
  cache.set(d, { ok, at: Date.now() });
  return ok;
}

/** Same for a whole address; "" or a malformed address counts as OK (other checks handle those). */
export async function emailTakesMail(email: string): Promise<boolean> {
  return domainTakesMail(domainOf(email));
}
