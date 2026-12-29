const assert = require("node:assert/strict");
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const test = require("node:test");
const app = require("./preview.cjs");

test("production preview serves research deep links and leaves missing assets as 404s", async t => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const index = readFileSync(resolve(__dirname, "../build/index.html"), "utf8");
  for (const path of [
    "/", "/blogs", "/blogs/write", "/blogs/cloud-security-triage", "/projects/cloud-triage",
    "/projects/cloud-triage?scenario=iam", "/projects/cloud-triage?scenario=earlier",
    "/blogs/cloud-security-triage?view=replay", "/projects/cloud-triage?view=replay"
  ]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), index, path);
  }
  assert.equal((await fetch(base + "/static/missing.js")).status, 404);
});
