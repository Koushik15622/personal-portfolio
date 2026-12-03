const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const { once } = require("node:events");

test("Foundry screens input and resolves each prediction against its own note", async t => {
  process.env.FOUNDRY_AI_KEY = "test-only";
  process.env.FOUNDRY_AI_MODEL = "fixture";
  process.env.FOUNDRY_AI_BASE_URL = "https://example.invalid";
  const app = express();
  app.use(express.json(), require("./foundry"));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const send = global.fetch;
  let output = [
    { index: 1, codes: [{ code: "I10", sentence: 0 }], review: "" },
    { index: 0, codes: [{ code: "Z88.0", sentence: 1 }], review: "" }
  ];
  const provider = t.mock.method(global, "fetch", async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ results: output }) } }]
  }));
  async function code(notes) {
    return send("http://127.0.0.1:" + server.address().port + "/code", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "fixture", notes })
    });
  }
  assert.equal((await code(["Contact test@example.org"])).status, 400);
  assert.equal(provider.mock.callCount(), 0);
  const notes = ["Follow-up. Allergic to PCN.", "Essential hypertension."];
  const response = await code(notes);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const { results } = await response.json();
  assert.equal(results[0].codes[0].evidence, "Allergic to PCN.");
  assert.equal(results[1].codes[0].evidence, notes[1]);
  output[0].codes[0].sentence = 1;
  assert.equal((await code(notes)).status, 502);
  output = [output[1], output[1]];
  assert.equal((await code(notes)).status, 502);
});
