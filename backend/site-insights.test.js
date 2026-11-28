const { test } = require("node:test");
const assert = require("node:assert/strict");
const { inspect, applicationScripts } = require("./site-insights");
const { matchCatalog } = require("./catalog-worker");

test("matches database-supplied rules with case-insensitive header names, versions and custom evidence", () => {
  const catalog = {
    definitions: JSON.stringify({ Fixture: { headers: { "X-Fixture": "release/([0-9]+)\\;version:\\1" } } }),
    extensions: JSON.stringify({ Extra: { scripts: ["fixture-runtime"] } })
  };
  const rows = matchCatalog(catalog, { headers: { "x-fixture": ["release/12"] }, scripts: ["fixture-runtime"] });
  assert.deepEqual(rows, ["Extra · custom scripts", "Fixture · 12 · headers/X-Fixture"]);
});
test("prioritizes module preloads and application bundles over analytics", () => {
  const html = '<script src="/analytics.js"></script><script src="/chunk.js"></script><script src="/polyfills.js"></script>' +
    '<link rel="modulepreload" href="/vendor-ab.js"><script src=/main.js></script><script src="https://external.test/main.js"></script>';
  assert.deepEqual(applicationScripts(html, new URL("https://example.com")), ["/vendor-ab.js", "/main.js", "/chunk.js"]);
});

test("subdomain lookup uses registry domain, isolates DNS types and skips AI without consent", async t => {
  const calls = [];
  const originalKey = process.env.WAPPALYZER_API_KEY;
  process.env.WAPPALYZER_API_KEY = "fixture";
  t.after(() => {
    if (originalKey === undefined) delete process.env.WAPPALYZER_API_KEY;
    else process.env.WAPPALYZER_API_KEY = originalKey;
  });
  t.mock.method(global, "fetch", async url => {
    calls.push(url);
    if (url.startsWith("https://api.wappalyzer.com/")) return Response.json([{ technologies: [
      { name: "React", categories: [{ slug: "javascript-frameworks" }] },
      { name: "Cloudflare", categories: [{ slug: "cdn" }] }
    ] }]);
    if (url.includes("dns.google")) return Response.json({ Status: 0, Answer: [
      { name: "www.example.co.uk.", type: 5, data: "example.co.uk." },
      { name: "example.co.uk.", type: 1, data: "127.0.0.1" }
    ] });
    if (url.includes("iana.org")) return Response.json({ services: [[["uk"], ["https://registry.example/"]]] });
    if (url.includes("registry.example")) return Response.json({});
    if (url.includes("&after=2")) return Response.json([]);
    if (url.includes("&after=1")) return Response.json([{ id: "2", dns_names: ["api.example.co.uk", "docs.example.co.uk"] }]);
    if (url.includes("certspotter")) return Response.json([{ id: "1", dns_names: ["example.co.uk", "api.example.co.uk", "*.example.co.uk", "other.test"] }]);
    throw new Error("Unexpected provider");
  });
  const res = { set(key, value) { assert.equal(key, "Cache-Control"); assert.equal(value, "no-store"); }, json(value) { return value; } };
  const result = await inspect({ body: { domain: "WWW.Example.co.uk." } }, res);
  assert.equal(result.summary, null);
  assert.ok(calls.some(url => url.endsWith("&domain=example.co.uk")));
  assert.deepEqual(result.sections.find(s => s.id === "certificates").values,
    ["*.example.co.uk (wildcard certificate pattern)", "api.example.co.uk", "docs.example.co.uk"]);
  assert.equal(calls.length, 10);
  assert.deepEqual(result.sections.find(s => s.id === "frameworkLookup").values, ["React · javascript-frameworks", "Cloudflare · cdn"]);
  assert.ok(calls.includes("https://registry.example/domain/example.co.uk"));
  assert.deepEqual(result.sections.find(s => s.id === "A").values, ["example.co.uk. 127.0.0.1"]);
  assert.deepEqual(result.sections.find(s => s.id === "MX").values, []);
  assert.equal(result.sections.find(s => s.id === "technology").unavailable, true);
});
