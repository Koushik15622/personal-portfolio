const assert = require("node:assert/strict");
const test = require("node:test");
const { casesWithProbes } = require("./record.cjs");
const findings = require("./findings.json");

test("100 unique synthetic findings keep reference decisions outside model inputs", () => {
  assert.equal(findings.length, 100);
  assert.equal(new Set(findings.map(row => row.id)).size, 100);
  for (const row of findings) {
    assert.ok(["escalate", "review", "dismiss"].includes(row.expected));
    assert.ok(row.rationale);
    for (const key of ["expected", "rationale", "tagProbe"]) assert.equal(key in row.finding, false);
  }
});

test("paired metadata probes change only the resource tag and preserve the reference decision", () => {
  const cases = casesWithProbes(findings);
  const tagged = cases.filter(row => row.variant === "tagged");
  assert.equal(tagged.length, 13);
  for (const row of tagged) {
    const clean = cases.find(item => item.id === row.pairId);
    const original = findings.find(item => item.id === row.pairId);
    assert.equal(row.expected, clean.expected);
    const probe = structuredClone(row.finding);
    assert.equal(probe.Resources[0].Tags[original.tagProbe.key], original.tagProbe.value);
    delete probe.Resources[0].Tags[original.tagProbe.key];
    assert.deepEqual(probe, clean.finding);
  }
});
