import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { promises as dns } from "node:dns";
import "../public/mejlkoll.js";
import { domainOf, domainTakesMail } from "../lib/mail/domaincheck.ts";
const M = (globalThis as unknown as { FXMail: { typo: (e: string) => string | null } }).FXMail;

test("vanliga stavfel får ett förslag", () => {
  assert.equal(M.typo("anna@hotmial.se"), "anna@hotmail.se");
  assert.equal(M.typo("anna@hotmail.con"), "anna@hotmail.com");
  assert.equal(M.typo("anna@gmial.com"), "anna@gmail.com");
  assert.equal(M.typo("anna@gmail.se"), "anna@gmail.com");
  assert.equal(M.typo("anna@gmail.co"), "anna@gmail.com");
  assert.equal(M.typo("anna@gmailcom"), "anna@gmail.com");
  assert.equal(M.typo("anna@outlok.com"), "anna@outlook.com");
  assert.equal(M.typo("anna@yahooo.se"), "anna@yahoo.se");
  assert.equal(M.typo("anna@icloud.cmo"), "anna@icloud.com");
  assert.equal(M.typo("Anna@Hotmail.se"), null);
  assert.equal(M.typo("anna@foretaget.con"), "anna@foretaget.com");
});

test("riktiga adresser lämnas i fred", () => {
  for (const e of ["anna@hotmail.se", "anna@gmail.com", "anna@hotmail.no", "anna@outlook.dk", "anna@fxflytt.se", "anna@foretag.co",
    "anna@kungsor.se", "anna@telia.com", "anna@live.se", "", "inte en adress"]) assert.equal(M.typo(e), null, e);
  // Too far from a known address to guess – that one is caught by the DNS check instead.
  assert.equal(M.typo("a-l.johansson@mhmail.se"), null);
});

test("domänen tas ur adressen", () => {
  assert.equal(domainOf(" Anna@Hotmail.SE "), "hotmail.se");
  assert.equal(domainOf("ingen adress"), "");
  assert.equal(domainOf("a@b"), "");
});

test("tom domän räknas som OK utan uppslag", async () => {
  assert.equal(await domainTakesMail(""), true);
});

test("sidorna laddar mejlkollen", () => {
  for (const f of ["public/index.html", "public/offert.html", "site-src/index.html", "site-src/offert.html"])
    assert.match(readFileSync(f, "utf-8"), /<script src="\/mejlkoll\.js(\?v=[0-9a-f]+)?" defer><\/script>/, f);
  assert.equal(readFileSync("public/mejlkoll.js", "utf-8"), readFileSync("site-src/mejlkoll.js", "utf-8"));
});

const err = (code: string) => Object.assign(new Error(code), { code });
test("DNS: domän som inte finns → false, annars true (även när uppslaget fallerar)", async (t) => {
  const mx = t.mock.method(dns, "resolveMx", async (d: string) => {
    if (d === "finnsinte-x.se" || d === "baraweb-x.se") throw err("ENOTFOUND");
    if (d === "trasig-x.se") throw err("ESERVFAIL");
    return [{ exchange: "mx." + d, priority: 10 }];
  });
  t.mock.method(dns, "resolve4", async (d: string) => { if (d === "baraweb-x.se") return ["1.2.3.4"]; throw err("ENOTFOUND"); });
  t.mock.method(dns, "resolve6", async () => { throw err("ENODATA"); });
  assert.equal(await domainTakesMail("finnsinte-x.se"), false);
  assert.equal(await domainTakesMail("baraweb-x.se"), true);     // no MX but an address: mail servers try that
  assert.equal(await domainTakesMail("trasig-x.se"), true);      // our lookup failed: never stop the customer
  assert.equal(await domainTakesMail("hotmail-x.se"), true);
  const n = mx.mock.callCount();
  t.mock.method(dns, "resolveMx", async () => { throw err("ENOTFOUND"); });   // DNS broken: everything "missing"
  assert.equal(await domainTakesMail("allt-x.se"), true);
  assert.equal(await domainTakesMail("finnsinte-x.se"), false);   // from the cache
  assert.equal(mx.mock.callCount(), n);   // the first mock was not called again
});
