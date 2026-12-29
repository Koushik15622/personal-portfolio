import { defaults, experiment, measure } from "./federation";

test("each round starts from the previous case-weighted average of all 85 parameters", () => {
  const engine = experiment({ ...defaults, sizes: [120, 60, 600] });
  engine.step();
  const first = engine.history[0];
  const saved = first.global.slice();
  engine.step();
  expect(first.global).toEqual(saved);
  expect(engine.history[1].before).toEqual(saved);

  for (const frame of engine.history) {
    const [fintech, healthcare, saas] = frame.updates;
    expect(frame.global).toHaveLength(85);
    frame.global.forEach((weight, index) => {
      const average = (120 * fintech[index] + 60 * healthcare[index] + 600 * saas[index]) / 780;
      expect(weight).toBeCloseTo(average, 12);
    });
    // Without IAM examples, Healthcare carries the shared IAM exposure weight forward.
    expect(healthcare[2]).toBe(frame.before[2]);
    expect(frame.global[2]).not.toBe(frame.before[2]);
  }
});

test("global chart scores agree with the federated decisions for each checkpoint", () => {
  const engine = experiment(defaults);
  engine.step();
  engine.step();
  for (const { data, metrics } of engine.history) {
    const federated = measure(data.flat())[2];
    expect(metrics).toMatchObject({
      count: 900,
      misses: federated.misses,
      falseAlarms: federated.falseAlarms,
      accuracy: federated.accuracy
    });
    expect(Number.isFinite(metrics.loss)).toBe(true);
  }
});

test("the common-input control learns locally and changing the policy keeps evidence fixed", () => {
  const original = experiment(defaults);
  const changedPartners = experiment({ ...defaults, sizes: [60, 120, 60], policies: [.12, 0, -.12] });
  const earlier = experiment({ ...defaults, policies: [0, -.12, 0] });
  for (let round = 0; round < 2; round++) {
    const healthcare = original.step()[1];
    const control = row => row.commonDecision;
    expect(changedPartners.step()[1].map(control)).toEqual(healthcare.map(control));
    const shifted = earlier.step()[1];
    expect(shifted.map(row => row.inputs)).toEqual(healthcare.map(row => row.inputs));
    expect(shifted.filter(row => row.urgent).length).toBeGreaterThan(healthcare.filter(row => row.urgent).length);
  }
});
