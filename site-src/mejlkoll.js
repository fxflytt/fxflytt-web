// FX Flytt – e-mail check in the website forms (the quote form #email and "Få priset på mejl" #cm-email).
// 1) Typos in common addresses, at once in the browser: "anna@hotmial.se" → "Menade du anna@hotmail.se?" with a button.
// 2) Domains that do not exist (the e-mail would bounce), asked from the server: /api/mejlkoll.
// The visitor is stopped ONCE with the hint; pressing the button again sends as written (it may be right).
// FXMail.typo is also used by the tests (tests/mejlkoll.test.ts).
(function (g) {
  var KNOWN = ["gmail.com", "googlemail.com", "hotmail.com", "hotmail.se", "outlook.com", "outlook.se", "live.se", "live.com", "msn.com",
    "yahoo.com", "yahoo.se", "ymail.com", "icloud.com", "me.com", "mac.com", "telia.com", "bredband.net", "bredband2.com", "spray.se",
    "tele2.se", "comhem.se", "bahnhof.se", "protonmail.com", "proton.me", "gmx.com", "gmx.se", "aol.com"];
  // Endings that are always typos, and some that are only typos for the big addresses (foo.co is a real address).
  var TLD = { con: "com", cmo: "com", ocm: "com", comm: "com", coom: "com", ccom: "com", vom: "com", xom: "com", cpm: "com", som: "se", ser: "se", sse: "se" };
  var TLD_KNOWN = { co: "com", cm: "com", om: "com", c: "com", s: "se", e: "se", nu: "se" };
  var REAL = /^(se|no|dk|fi|de|uk|nl|fr|es|it|pl|nu|eu|ch|at|be|ie|us|ca|co|is|ee|lv|lt)$/;

  // Edit distance, a swap of two letters counts as one ("hotmial" → "hotmail").
  function dist(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }

  /** The address the visitor probably meant, or null when it looks right. */
  function typo(email) {
    var m = /^([^\s@]+)@([^\s@]+)$/.exec(String(email || "").trim().toLowerCase());
    if (!m) return null;
    var user = m[1], d = m[2].replace(/,/g, ".").replace(/\.\.+/g, ".").replace(/^\.|\.$/g, "");
    var out = function (dom) { return dom === m[2] ? null : user + "@" + dom; };
    if (KNOWN.indexOf(d) >= 0) return out(d);
    if (d === "gmail.se" || d === "gmail.nu" || d === "gmail.co") return out("gmail.com");
    var p = d.lastIndexOf("."), name = p > 0 ? d.slice(0, p) : d, t = p > 0 ? d.slice(p + 1) : "", fixed = false;
    if (TLD[t]) { d = name + "." + TLD[t]; t = TLD[t]; fixed = true; if (KNOWN.indexOf(d) >= 0) return out(d); }
    if (TLD_KNOWN[t] && KNOWN.indexOf(name + "." + TLD_KNOWN[t]) >= 0) return out(name + "." + TLD_KNOWN[t]);
    var best = null, bd = 9;
    if (d.length >= 7) KNOWN.forEach(function (k) {
      var kn = k.slice(0, k.lastIndexOf("."));
      if (kn === name && REAL.test(t)) return;          // hotmail.no is a real address, not a typo of hotmail.se
      var x = dist(d, k); if (x < bd) { bd = x; best = k; }
    });
    if (best && bd <= (d.length >= 10 ? 2 : 1)) return out(best);
    return fixed ? out(d) : null;
  }

  g.FXMail = { typo: typo };
  if (typeof document === "undefined") return;

  var en = function () { return g.FX_LANG === "en"; };
  var dns = {};                // domain → true (exists) / false (does not)
  var warned = {};             // input id → the value we already warned about
  function domain(v) { var i = v.lastIndexOf("@"); return i > 0 ? v.slice(i + 1).trim().toLowerCase() : ""; }
  function hintEl(el) {
    var h = el.parentNode.querySelector(".mk-hint[data-for='" + el.id + "']");
    if (!h) {
      h = document.createElement("div"); h.className = "mk-hint"; h.setAttribute("data-for", el.id); h.setAttribute("role", "alert");
      h.style.cssText = "margin-top:6px;padding:8px 10px;border-radius:10px;background:#fff4e5;color:#8a4b00;font-size:.88rem;font-weight:600;line-height:1.35;text-align:left";
      el.insertAdjacentElement("afterend", h);
    }
    return h;
  }
  function clear(el) { var h = el.parentNode.querySelector(".mk-hint[data-for='" + el.id + "']"); if (h) h.remove(); el.style.borderColor = ""; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // What is wrong with the address now: {fix} a likely typo, {gone} a domain that does not exist, or null.
  function problem(el) {
    var v = el.value.trim();
    if (!v || v.indexOf("@") < 0) return null;
    var f = typo(v); if (f) return { fix: f };
    if (dns[domain(v)] === false) return { gone: domain(v) };
    return null;
  }
  function show(el, pr) {
    if (!pr) { clear(el); return; }
    var h = hintEl(el); el.style.borderColor = "#e8650a";
    if (pr.fix) {
      h.innerHTML = (en() ? "Did you mean " : "Menade du ") + "<b>" + esc(pr.fix) + "</b>? " +
        '<button type="button" class="mk-yes" style="margin-left:4px;border:0;border-radius:999px;background:#e8650a;color:#fff;font:inherit;font-weight:700;padding:4px 12px;cursor:pointer">' + (en() ? "Yes, change it" : "Ja, ändra") + "</button>";
      h.querySelector(".mk-yes").onclick = function () { el.value = pr.fix; clear(el); warned[el.id] = ""; check(el); el.focus(); };
    } else {
      h.textContent = en() ? "The address \"" + pr.gone + "\" does not seem to exist – please check the spelling, otherwise our e-mail will not reach you."
        : "Adressen ”" + pr.gone + "” verkar inte finnas – kontrollera stavningen, annars kommer vårt mejl inte fram.";
    }
  }
  function check(el) {
    var v = el.value.trim(), d = domain(v);
    show(el, problem(el));
    if (!d || d.indexOf(".") < 0 || d in dns || typo(v)) return;
    fetch("/api/mejlkoll?e=" + encodeURIComponent(v)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return;
      dns[d] = j.ok !== false;
      if (domain(el.value) === d) show(el, problem(el));
    }).catch(function () {});
  }
  // Stops the click/submit once when the address looks wrong; the next try goes through.
  function stopOnce(el, e) {
    var pr = problem(el), v = el.value.trim();
    if (!pr || warned[el.id] === v) return false;
    warned[el.id] = v; show(el, pr);
    e.preventDefault(); e.stopImmediatePropagation();
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    return true;
  }

  function init() {
    ["email", "cm-email"].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      var tm;
      el.addEventListener("blur", function () { check(el); });
      el.addEventListener("input", function () { clear(el); clearTimeout(tm); tm = setTimeout(function () { if (el.value.indexOf("@") > 0 && el.value.indexOf(".", el.value.indexOf("@")) > 0) check(el); }, 900); });
    });
    // The quote form sends on "Nästa steg" in the last step (the step with the e-mail field).
    document.addEventListener("click", function (e) {
      var el = document.getElementById("email");
      if (!el || !e.target.closest || !e.target.closest("#next") || !el.offsetParent) return;
      stopOnce(el, e);
    }, true);
    document.addEventListener("submit", function (e) {
      var el = document.getElementById("cm-email");
      if (el && e.target && e.target.id === "c-mail") stopOnce(el, e);
    }, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(typeof window !== "undefined" ? window : globalThis);
