export const teams = ["FinTech", "Healthcare", "SaaS"];
export const families = ["IAM", "Storage", "Network"];
export const methods = ["Local", "Centralised", "Federated", "Personalised"];
export const defaults = { sizes: [1200, 120, 1200], policies: [0, 0, 0], rare: true, seed: 42 };
export const rounds = 20;

function randomStream(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// The label comes from a simulated analyst policy. The learner only sees evidence.
function examples(config, team, test) {
  const random = randomStream(config.seed * 17 + team * 2 + Number(test));
  return Array.from({ length: test ? 300 : config.sizes[team] }, (_, index) => {
    const draw = random();
    let family = draw < .8 ? team : (team + (draw < .9 ? 1 : 2)) % 3;
    if (team === 1 && config.rare && family === 0) family = 1;
    if (test) family = index % 3;
    const exposure = random();
    const impact = random();
    const production = random() < .6;
    const exception = random() < .15;
    const risk = .55 * exposure + .35 * impact + .15 * production - .42 * exception;
    const threshold = .61 + config.policies[team];
    const inputs = Array(13).fill(0);
    inputs[0] = 1;
    inputs.splice(1 + family * 4, 4, exposure - .5, impact - .5, Number(production), Number(exception));
    return { family, inputs, exposure, impact, production, exception, risk, threshold, urgent: risk >= threshold };
  });
}

// Six tanh units and one sigmoid output. Each unit stores 13 inputs and an output weight.
const width = 14;
const units = 6;
const features = ["exposure", "impact", "production", "exception"];

export function weightLabel(index) {
  if (index === 0) return "Output bias";
  const unit = Math.floor((index - 1) / width) + 1;
  const input = (index - 1) % width;
  if (input === 0) return `Unit ${unit} bias`;
  if (input === width - 1) return `Unit ${unit} → output`;
  const family = families[Math.floor((input - 1) / features.length)];
  return `${family} ${features[(input - 1) % features.length]} → unit ${unit}`;
}

function predict(weights, row, hidden) {
  let score = weights[0];
  for (let unit = 0; unit < hidden.length; unit++) {
    const offset = 1 + unit * width;
    let sum = 0;
    for (let i = 0; i < row.inputs.length; i++) sum += row.inputs[i] * weights[offset + i];
    hidden[unit] = Math.tanh(sum);
    score += hidden[unit] * weights[offset + 13];
  }
  return 1 / (1 + Math.exp(-score));
}

function train(start, rows, epochs) {
  const weights = start.slice();
  const hidden = new Float64Array(units);
  const gradient = new Float64Array(weights.length);
  for (let epoch = 0; epoch < epochs; epoch++) {
    gradient.fill(0);
    for (const row of rows) {
      const error = predict(weights, row, hidden) - Number(row.urgent);
      gradient[0] += error;
      for (let unit = 0; unit < hidden.length; unit++) {
        const offset = 1 + unit * width;
        const delta = error * weights[offset + 13] * (1 - hidden[unit] ** 2);
        for (let i = 0; i < row.inputs.length; i++) gradient[offset + i] += delta * row.inputs[i];
        gradient[offset + 13] += error * hidden[unit];
      }
    }
    for (let i = 0; i < weights.length; i++) weights[i] -= .8 * gradient[i] / rows.length;
  }
  return weights;
}

// Evaluate every global checkpoint on the same unseen cases, including the initial model.
function evaluate(weights, clients) {
  const hidden = new Float64Array(units);
  let misses = 0;
  let falseAlarms = 0;
  let loss = 0;
  let count = 0;
  for (const client of clients) {
    for (const row of client.test) {
      const probability = predict(weights, row, hidden);
      if (row.urgent && probability < .5) misses++;
      if (!row.urgent && probability >= .5) falseAlarms++;
      loss -= Math.log(Math.max(Number.EPSILON, row.urgent ? probability : 1 - probability));
      count++;
    }
  }
  return { count, misses, falseAlarms, loss: loss / count, accuracy: 1 - (misses + falseAlarms) / count };
}

export function experiment(config) {
  const random = randomStream(config.seed);
  const initial = Float64Array.from({ length: 1 + units * width }, () => random() - .5);
  const clients = teams.map((name, team) => {
    const rows = examples(config, team, false);
    return {
      rows, test: examples(config, team, true), control: localControl(initial, rows),
      counts: families.map((_, i) => rows.filter(row => row.family === i).length),
      update: (weights, epochs) => train(weights, rows, epochs)
    };
  });
  const pooled = clients.flatMap(client => client.rows);
  const total = config.sizes.reduce((sum, size) => sum + size, 0);
  const history = [];
  let global = initial;
  let central = initial;
  let local = clients.map(() => initial);
  return {
    config, total, history,
    baseline: evaluate(initial, clients),
    counts: clients.map(client => client.counts),
    step() {
      const before = global;
      const updates = clients.map(client => client.update(global, 4));
      global = global.map((_, i) => updates.reduce((sum, weights, team) =>
        sum + weights[i] * config.sizes[team], 0) / total);
      central = train(central, pooled, 4);
      local = clients.map((client, team) => client.update(local[team], 4));
      const data = clients.map((client, team) => {
        const models = [local[team], central, global, client.update(global, 8)];
        const hidden = new Float64Array(units);
        const commonDecision = client.control(4);
        return client.test.map(row => ({
          ...row, commonDecision: commonDecision(row),
          decisions: models.map(weights => predict(weights, row, hidden) >= .5)
        }));
      });
      // Training copies its input and FedAvg returns a new vector, so earlier rounds stay intact.
      history.push({ before, updates, global, metrics: evaluate(global, clients), data });
      return data;
    }
  };
}

export function measure(rows) {
  return methods.map((method, index) => score(rows, method, row => row.decisions[index]));
}

function score(rows, method, decision) {
  const misses = rows.filter(row => row.urgent && !decision(row)).length;
  const falseAlarms = rows.filter(row => !row.urgent && decision(row)).length;
  return { method, misses, falseAlarms, accuracy: 1 - (misses + falseAlarms) / rows.length };
}

export function measureControl(rows) {
  return score(rows, "Local, common inputs", row => row.commonDecision);
}

// Same initial network, history and training budget as Local. Only the encoding
// changes. Every family uses slots 1–4, so one team's learning can transfer
// between categories without any partner updates.
function localControl(initial, rows) {
  function encode(row) {
    const start = 1 + 4 * row.family;
    const inputs = row.inputs.slice();
    inputs.copyWithin(1, start, start + 4);
    inputs.fill(0, 5);
    return { ...row, inputs };
  }
  const history = rows.map(encode);
  const hidden = new Float64Array(units);
  let weights = initial;
  return epochs => {
    weights = train(weights, history, epochs);
    return row => predict(weights, encode(row), hidden) >= .5;
  };
}
