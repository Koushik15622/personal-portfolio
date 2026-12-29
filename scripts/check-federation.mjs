// Run with Node 22.7+ from the repository root. Each seed changes the histories,
// test evidence and initial weights together. The two policies share that draw.
import { defaults, experiment, measure, measureControl, rounds } from "../src/cloudTriage/federation.js";

for (const earlier of [false, true]) {
  const totals = {};
  for (let seed = 42; seed <= 61; seed++) {
    const run = experiment({ ...defaults, seed, policies: [0, earlier ? -.12 : 0, 0] });
    for (let round = 0; round < rounds; round++) run.step();
    const healthcare = run.history.at(-1).data[1];
    const rows = earlier ? healthcare : healthcare.filter(row => row.family === 0);
    const scores = measure(rows);
    const fed = scores.find(score => score.method === "Federated");
    for (const score of [...scores, measureControl(rows)]) {
      const total = totals[score.method] ??= { misses: 0, falseAlarms: 0, fewerMissesThanFed: 0, moreMissesThanFed: 0 };
      total.misses += score.misses;
      total.falseAlarms += score.falseAlarms;
      if (score.misses < fed.misses) total.fewerMissesThanFed++;
      if (score.misses > fed.misses) total.moreMissesThanFed++;
    }
  }
  console.log(earlier ? "Healthcare · Earlier · all findings" : "Healthcare · Standard · IAM");
  console.table(totals);
}
