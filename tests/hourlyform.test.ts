import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// "Flytt per timme" in the quote form: the customer chooses movers and hours (before: always 3 hours, whatever they wanted).
test("offertformuläret har antal flyttare och timmar för Flytt per timme", () => {
  for (const f of ["public/index.html", "public/offert.html", "site-src/index.html", "site-src/offert.html"]) {
    const s = readFileSync(f, "utf-8");
    assert.match(s, /<select id="f-crew" name="Antal flyttare">/, f);
    assert.match(s, /<select id="f-h" name="Antal timmar">/, f);
    assert.doesNotMatch(s, /fsvc\.value==='hourly\|'\)\{ \$\('c-h'\)\.value='3'; \}/, f);   // no reset to 3 hours
    assert.match(s, /\$\('c-crew'\)\.value=\$\('f-crew'\)\.value; \$\('c-h'\)\.value=\$\('f-h'\)\.value;/, f);
  }
});
