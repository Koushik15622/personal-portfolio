# Federated cloud triage, one alert and one weight at a time

**The decision is whether to interrupt the on-call analyst.** Imagine a hospital’s reporting service has more permissions than its job requires. How urgent is that finding? A team with lots of storage experience and no identity examples has to make the call. Could a bank and a software company help it learn without sending the hospital their case histories?

In this simulation the answer changes with the hospital’s escalation policy. This guide follows the JavaScript that produces that result on `research-blogs`. It uses the default sample, seed 42, unless a section changes one setting. All cases are synthetic. Values in the text are rounded after calculation.

**If you have 10 minutes**, read sections 1, 3, 7 and 9. **If you want to reproduce it**, start with section 2, then work through the numerical examples with the source open. The line numbers refer to the source used for these runs. Search for the named function if the file moves.

- [1. Runtime and request path](#1-runtime-and-request-path)
- [2. Run the same engine in Node](#2-run-the-same-engine-in-node)
- [3. Alert, label and prediction](#3-alert-label-and-prediction)
- [4. Generate the records](#4-generate-the-records)
- [5. Read the neural network](#5-read-the-neural-network)
- [6. Learn from one mistake](#6-learn-from-one-mistake)
- [7. Share the learning](#7-share-the-learning)
- [8. Measure what happened](#8-measure-what-happened)
- [9. Connect the result to the business](#9-connect-the-result-to-the-business)
- [10. Follow the React code](#10-follow-the-react-code)
- [11. Verify and debug](#11-verify-and-debug)
- [12. Explain the scope](#12-explain-the-scope)

## 1. Runtime and request path

JavaScript is the language. Node.js and the browser are two places it can execute. The [151-line engine](../src/cloudTriage/federation.js) imports nothing. It uses numbers, arrays, closures and the built-in `Math` object. This lets the same training code run in DevTools through the app or in a terminal through Node.

```text
Developer starts the app                       Visitor opens the demo
npm start → react-scripts → dev server   →     browser loads the React bundle
npm run build → static files             →     browser mounts FederatedLab
npm run preview → Express serves build/        └─ experiment(defaults)
                                                   ├─ generates three histories
                                                   ├─ step() trains and scores
                                                   └─ React displays history[round - 1]

Terminal alternative
Node imports federation.js → experiment(defaults) → step() → console.table(...)
```

| Where to look | What runs and why |
| --- | --- |
| [package.json](../package.json) L25–30 | npm invokes the selected script. Node runs the development server, build or test tooling. The preview command invokes a separate CommonJS file. |
| [backend/preview.cjs](../backend/preview.cjs) L1–10, 12–21, 23–32 | Loads Express, checks for the compiled site, serves static files, maps deep links to the React entry page and listens on loopback. The default preview port is 58067. It contains no training endpoint. |
| [vercel.json](../vercel.json) L8 and [src/index.js](../src/index.js) L9–19 | A direct request for `/projects/cloud-triage` resolves to the app shell. The special short-link path does not match, so React mounts `App` in the browser. |
| [App.js](../src/App.js) L15, 17–27, 49 | Imports `FederatedLab`, registers the URL, removes a trailing slash, looks up the component and renders it. |
| [Background.js](../src/components/Background.js) L88–91, [researchPosts.js](../src/components/researchPosts.js) L48–50 and [Blogs.js](../src/components/Blogs.js) L94–108, 118–123 | The tile opens the built-in article. The article has its own demo link. The built-in post is found locally, so the component skips the blog API for this page. |
| [FederatedLab.js](../src/cloudTriage/FederatedLab.js) L101–112 | Creates an engine, executes round 1, and schedules the next round. The browser CPU does the training synchronously. |

### What a Python developer will recognise

| Familiar operation | How this implementation does it |
| --- | --- |
| Numeric vectors, like a NumPy `float64` array | `Float64Array` stores fixed-length double-precision values. `new Float64Array(85)` creates 85 zeros. |
| Feature engineering and train/test preparation | `examples()` builds plain objects, then turns four measurements into a fixed-size input vector. |
| Linear layer, activation, linear layer, sigmoid | `predict()` uses multiply-and-add loops, `Math.tanh` and `Math.exp`. |
| Binary cross-entropy and automatic differentiation | `evaluate()` reports the loss. `train()` implements the derivatives by hand. There is no automatic differentiation library. |
| Optimizer step | A loop subtracts the learning rate times the mean gradient. The full local dataset forms one batch. |
| Federated coordinator | `step()` calls three local functions, then `map` and `reduce` compute the new parameters. |
| Notebook output | React reads stored checkpoints. Node can print the same arrays in the terminal. |

An 85-parameter model is small enough to inspect directly. This design makes it easy to show the actual update, compare four methods, and rewind the experiment without hosting a training service. The trade-off is that the code owns the calculus, numeric stability and scheduling. A larger experiment could block the browser’s UI thread.

### Read these JavaScript idioms once

- `array.map((item, index) => ...)` builds one output per input. The second argument is a zero-based position. `_` means “this argument is unused” by convention.
- `array.reduce((sum, x) => sum + x, 0)` starts at zero and accumulates one value. `flatMap` maps each item to an array and concatenates those arrays by one level.
- `condition ? a : b` picks one value. `Number(true)` is 1 and `Number(false)` is 0. This is why a Boolean can enter a multiplication.
- `const` fixes the variable binding. Its array can still change. `slice()` copies a typed array so editing the copy leaves the original values available.
- A closure is a function that remembers its surrounding variables. Here one closure remembers a random sequence, another remembers a team’s rows, and `step` remembers the models from the previous round.
- `{ ...config, policies: [...] }` creates a shallow copy with one replacement. It lets you vary one experiment setting without mutating the original.

## 2. Run the same engine in Node

From the repository root, paste the entire block into PowerShell. I ran this with Node 24.13.1. It needs only the engine file and Node. The first and last lines pass the intervening JavaScript into Node as an ES module. On this checkout Node may report `MODULE_TYPELESS_PACKAGE_JSON` because the frontend package has no explicit module type. The run still completes.

```powershell
@'
import { defaults, experiment, measure, rounds } from './src/cloudTriage/federation.js';

// Reconstruct the probability from a saved checkpoint. The UI stores decisions.
function probability(weights, row) {
  let logit = weights[0];
  for (let unit = 0; unit < 6; unit++) {
    const offset = 1 + 14 * unit;
    const sum = row.inputs.reduce((total, input, i) => total + input * weights[offset + i], 0);
    logit += Math.tanh(sum) * weights[offset + 13];
  }
  return 1 / (1 + Math.exp(-logit));
}

const run = experiment(defaults);
console.table(run.counts);
const trace = [];
for (let round = 1; round <= rounds; round++) {
  const data = run.step();
  const frame = run.history[round - 1];
  const alert = data[1][51];
  const p = probability(frame.global, alert);
  if ((p >= 0.5) !== alert.decisions[2]) throw Error('Prediction mismatch');
  trace.push({
    round,
    start: frame.before[2].toFixed(6),
    finance: frame.updates[0][2].toFixed(6),
    health: frame.updates[1][2].toFixed(6),
    saas: frame.updates[2][2].toFixed(6),
    average: frame.global[2].toFixed(6),
    alertScore: p.toFixed(4),
    page: alert.decisions[2],
    globalMisses: frame.metrics.misses
  });
}
console.table(trace);
const final = run.history.at(-1);
const healthcare = final.data[1];
console.log(healthcare[51]);
console.table(measure(healthcare.filter(row => row.family === 0)));

const earlier = experiment({ ...defaults, policies: [0, -0.12, 0] });
for (let n = 0; n < rounds; n++) earlier.step();
const changed = earlier.history.at(-1).data[1];
console.table(measure(healthcare));
console.table(measure(changed));
console.log('Row 15 before and after', healthcare[15].urgent, changed[15].urgent);
'@ | node --input-type=module
```

The import, `experiment`, `step` and `measure` use the project’s implementation. The small `probability` helper repeats the forward pass for inspection because the UI saves Boolean decisions for individual rows. The assertion checks that the reconstructed global decision matches the original one on every round. `toFixed` only formats the printed values.

**Read `data[1][51].decisions[2]` from left to right.** Team 1 is Healthcare. Row 51 is its 52nd test record. Method 2 is federated. All three indexes start at zero. In contrast, `frame.global[2]` means the third parameter of the global model. The two uses of 2 are unrelated.

The first table should show `[962, 120, 118]`, `[0, 107, 13]` and `[125, 124, 951]`. The alert’s `page` value changes between rounds 10 and 11. The last line prints `false true` for a different, borderline alert.

## 3. Alert, label and prediction

Keep two records separate while reading the code.

| Record | Role | What the program does with it |
| --- | --- | --- |
| FinTech training row 12 | A simulated analyst already answered this case | Use the error to update weights. We will compute its gradient in section 6. |
| Healthcare test row 51 | A held-out IAM case the model must route | Score it after each round. Its label is only used to check performance. |

The second case is the third disagreement in **Healthcare → IAM** at round 20 with defaults. “Case 3” is a position in the current filtered list. That list can change from round to round. Use the array index for a stable trace within this sample.

```js
// Healthcare test row 51, rounded for reading
{
  family: 0,                  // IAM
  exposure: 0.7833487261,     // excess privilege signal
  impact: 0.7743940072,
  production: true,
  exception: false,
  risk: 0.8518797019,
  threshold: 0.61,
  urgent: true,
  decisions: [false, true, true, true]  // round 20
}
```

**First question — what does the organisation want?** In this fictional policy, exposure contributes 0.430842, impact contributes 0.271038, production adds 0.15 and the absence of an exception subtracts zero. The sum, 0.851880, clears the 0.61 threshold. That gives the reference answer `urgent = true`.

**Second question — what does the model predict?** The model receives only `inputs`. It computes a score between zero and one, then escalates at 0.50. At round 10 its score is 0.495179. At round 11 it is 0.552492. The evidence and the reference stayed fixed. The learned parameters moved.

| Number | Meaning | Code |
| --- | --- | --- |
| 0.851880 | Synthetic risk score for this record | `examples` L27 |
| 0.61 | Standard policy threshold to generate an answer | L28 and L32 |
| 0.913266 | Final global model output for this record | `predict` L60 at round 20 |
| 0.50 | Cutoff applied to model outputs | L94–95 and L135 |
| 92.8% | Fraction of all 900 test decisions the final global model got right | L100 |

The model output estimates whether the synthetic policy would page. It is not a measured probability of a breach. A higher risk score can exceed 1, and the exception discount can push it below zero. Only the sigmoid output is constrained to the probability range.

## 4. Generate the records

The numbered blocks in sections 4–8 reproduce the [engine](../src/cloudTriage/federation.js). Read the numbers as source locations. The runnable block in section 2 omits line numbers.

### Lines 1–5 · Define the experiment

```text
  1  export const teams = ["FinTech", "Healthcare", "SaaS"];
  2  export const families = ["IAM", "Storage", "Network"];
  3  export const methods = ["Local", "Centralised", "Federated", "Personalised"];
  4  export const defaults = { sizes: [1200, 120, 1200], policies: [0, 0, 0], rare: true, seed: 42 };
  5  export const rounds = 20;
```

- **1** fixes the order of the three simulated clients. Index 1 always means Healthcare.
- **2** fixes the three finding families. IAM means identity and access management. The other two model storage exposure and network reach.
- **3** fixes the order of all decision arrays and tables. A change here must match the model list at L132.
- **4** sets training counts, policy offsets, the missing-IAM switch and the reproducible seed. `rare: true` completely removes IAM from Healthcare training.
- **5** sets the UI’s 20-round horizon. The engine’s `step()` advances once per call. The caller controls when to stop.

### Lines 7–13 · Make a repeatable random stream

```text
  7  function randomStream(seed) {
  8    let state = seed;
  9    return () => {
 10      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
 11      return state / 4294967296;
 12    };
 13  }
```

- **7–9** create a private `state` and return a function. Each call resumes from the last state.
- **10** multiplies with 32-bit integer arithmetic, adds a constant, then `>>> 0` interprets the low 32 bits as unsigned. This is a linear congruential generator.
- **11** divides by 2³² to produce a fraction from zero up to, but excluding, one.
- **12–13** close the inner function and the factory. Every call to `randomStream` creates its own sequence.

This lets us change an escalation policy while keeping generated evidence fixed. Changing the seed also changes the initial weights, so “New sample” varies two factors together.

### Lines 15–22 · Decide who sees what

```text
 15  // The label comes from a simulated analyst policy. The learner only sees evidence.
 16  function examples(config, team, test) {
 17    const random = randomStream(config.seed * 17 + team * 2 + Number(test));
 18    return Array.from({ length: test ? 300 : config.sizes[team] }, (_, index) => {
 19      const draw = random();
 20      let family = draw < .8 ? team : (team + (draw < .9 ? 1 : 2)) % 3;
 21      if (team === 1 && config.rare && family === 0) family = 1;
 22      if (test) family = index % 3;
```

- **15–17** choose a separate deterministic sequence for each team and split. With seed 42, `42 × 17 = 714`. FinTech uses 714/715, Healthcare 716/717 and SaaS 718/719 for training/testing. The network initialization uses 42 separately.
- **18** constructs the requested number of records. The array’s initial element is ignored. The index matters when balancing the test set.
- **19–20** give each team roughly 80% of its own specialist family and 10% of each other family. For Healthcare, a draw of 0.65 means Storage, 0.85 means Network, and 0.95 wraps to IAM because `(1 + 2) % 3 = 0`.
- **21** reassigns those Healthcare IAM rows to Storage under the default setting. The number of training cases stays 120.
- **22** overrides the family in the test split. The first four test families are 0, 1, 2, 0. Every team receives exactly 100 cases of each family, even if a family was absent in training.

| Team | IAM | Storage | Network | Training rows |
| --- | ---: | ---: | ---: | ---: |
| FinTech | 962 | 120 | 118 | 1,200 |
| Healthcare | 0 | 107 | 13 | 120 |
| SaaS | 125 | 124 | 951 | 1,200 |

The training populations differ by design. The balanced test is a stress test for transfer. It gives a rare category equal visibility, so the aggregate percentages do not represent a typical production queue.

### Lines 23–34 · Create evidence, assign the reference, encode the input

```text
 23      const exposure = random();
 24      const impact = random();
 25      const production = random() < .6;
 26      const exception = random() < .15;
 27      const risk = .55 * exposure + .35 * impact + .15 * production - .42 * exception;
 28      const threshold = .61 + config.policies[team];
 29      const inputs = Array(13).fill(0);
 30      inputs[0] = 1;
 31      inputs.splice(1 + family * 4, 4, exposure - .5, impact - .5, Number(production), Number(exception));
 32      return { family, inputs, exposure, impact, production, exception, risk, threshold, urgent: risk >= threshold };
 33    });
 34  }
```

- **23–24** sample continuous exposure and impact values. In a real system these might come from a permission review and an asset inventory. The demo draws both synthetically.
- **25–26** independently mark about 60% of cases as production and 15% as having a verified exception. A real exception would need authoritative scope and validity checks.
- **27** computes the synthetic policy. The coefficients 0.55, 0.35, 0.15 and −0.42 are fixed design choices. They are separate from the 85 learned numbers.
- **28** adds a team offset. Earlier uses `0.61 − 0.12 = 0.49`, Standard uses 0.61 and Later uses 0.73.
- **29–30** make 13 slots and set the first to one. The constant lets every hidden unit learn its own starting offset, called a bias.
- **31** replaces exactly four slots with a family’s evidence. The first two are centred around zero. The other two become 1 or 0. `splice` keeps the length at 13 because four values replace four slots.
- **32–34** return the record. `risk >= threshold` includes equality. The object holds both features and the answer, but L56 reads only `row.inputs` for prediction.

```text
Slot          0       1       2      3  4       5 6 7 8       9 10 11 12
Meaning      bias    IAM evidence               Storage        Network
Test row 51   1    0.28335 0.27439   1  0       0 0 0 0       0  0  0  0
```

A storage alert uses slots 5–8. A network alert uses 9–12. A zero in an inactive family means that family contributes nothing to the dot product. For an active family, a centred exposure of zero corresponds to raw exposure 0.5.

**Why a blind spot appears.** A storage case never activates the IAM input slots. Its gradient on those input connections is exactly zero. Biases and output connections still move, so a local model’s IAM prediction can change even though its IAM input weights stay fixed. This is a deliberate feature-design choice. A model sharing exposure features across families could behave differently.

## 5. Read the neural network

### Lines 36–49 · Why exactly 85 parameters?

```text
 36  // Six tanh units and one sigmoid output. Each unit stores 13 inputs and an output weight.
 37  const width = 14;
 38  const units = 6;
 39  const features = ["exposure", "impact", "production", "exception"];
 40
 41  export function weightLabel(index) {
 42    if (index === 0) return "Output bias";
 43    const unit = Math.floor((index - 1) / width) + 1;
 44    const input = (index - 1) % width;
 45    if (input === 0) return `Unit ${unit} bias`;
 46    if (input === width - 1) return `Unit ${unit} → output`;
 47    const family = families[Math.floor((input - 1) / features.length)];
 48    return `${family} ${features[(input - 1) % features.length]} → unit ${unit}`;
 49  }
```

- **36–39** define a network with six hidden units. Each unit consumes 13 numbers and has one outgoing connection. Its flat block therefore takes 14 positions. The four feature names repeat for each family.
- **41–42** reserve index 0 for the output bias, a starting value added once to the final score.
- **43** subtracts one to skip that bias. Integer division by 14 finds the block. Adding one gives a human-readable unit number.
- **44** uses the remainder to find the coordinate inside that block.
- **45–46** recognise the unit’s bias and its outgoing weight.
- **47–49** convert the other 12 positions to a family and a feature. For `W02` the input remainder is 1, giving IAM exposure for unit 1. For `W20` the remainder is 5, giving Storage exposure for unit 2.

| Parameters | Job |
| --- | --- |
| W00 | Output bias |
| W01 | Hidden unit 1 bias, multiplied by the constant input |
| W02–W05 | IAM exposure, impact, production and exception into unit 1 |
| W06–W09 | The same four Storage signals into unit 1 |
| W10–W13 | The same four Network signals into unit 1 |
| W14 | How much unit 1 contributes to the final score |
| W15–W28, W29–W42, W43–W56, W57–W70, W71–W84 | Five more blocks with the same layout |

Counting another way gives 12 evidence inputs × 6 hidden units, plus 6 hidden biases, 6 outgoing links and 1 output bias. That is **72 + 6 + 6 + 1 = 85**. The same IAM exposure feeds six connections — W02, W16, W30, W44, W58 and W72. W02 by itself cannot tell you how the network will classify an alert.

### Lines 51–61 · Forward pass, or how a record becomes a score

```text
 51  function predict(weights, row, hidden) {
 52    let score = weights[0];
 53    for (let unit = 0; unit < hidden.length; unit++) {
 54      const offset = 1 + unit * width;
 55      let sum = 0;
 56      for (let i = 0; i < row.inputs.length; i++) sum += row.inputs[i] * weights[offset + i];
 57      hidden[unit] = Math.tanh(sum);
 58      score += hidden[unit] * weights[offset + 13];
 59    }
 60    return 1 / (1 + Math.exp(-score));
 61  }
```

- **51–52** accept the weights, one record and a reusable six-value scratch array. Start the output at W00.
- **53–54** loop through six units. Their starting offsets are 1, 15, 29, 43, 57 and 71.
- **55–56** zero the running sum for this unit, multiply each input by the matching weight, then add the products. This is a dot product.
- **57** applies the nonlinear `tanh` function. It squashes the sum into the range from −1 to 1. Saving the result in `hidden` lets the training loop reuse it immediately for the derivative.
- **58–59** multiply that activation by the unit’s outgoing weight and add it to `score`. The loop repeats for all six units.
- **60–61** convert the raw score, also called a logit, to a value between 0 and 1 with the sigmoid function. A logit of zero maps to 0.5.

### Work through Healthcare row 51 with the round-20 weights

Only four products contribute to hidden unit 1. The exception flag and the other families are zero.

```text
Input                       Weight        Product
Bias             1.000000 × −0.344435  = −0.344435
IAM exposure     0.283349 ×  1.033011  =  0.292702
IAM impact       0.274394 ×  0.372135  =  0.102112
Production       1.000000 ×  0.419111  =  0.419111
                                          ────────
Sum using full precision                  0.469489
tanh(0.469489)                            0.437786
Unit 1 contribution = 0.437786 × W14      1.002207
```

At this checkpoint W14 is 2.289260. Repeat the same calculation for the other five units.

```text
score = −0.552483      output bias
        +1.002207      unit 1
        +0.111383      unit 2
        +0.792403      unit 3
        +0.036603      unit 4
        −0.046717      unit 5
        +1.010788      unit 6
      ≈  2.354184

p = 1 / (1 + exp(−2.354184)) = 0.913266
p >= 0.50 → escalate
```

**A useful check on causality.** I reran this alert after swapping only W02. Giving the initial model just the final W02 changed its score from 0.4635 to 0.4688. Restoring the initial W02 in the otherwise fully trained model reduced 0.9133 to 0.8583. In both experiments the decision stayed the same as the respective starting model. W02 makes a useful trace through the system, but the full network makes the decision.

## 6. Learn from one mistake

Training asks, “If I nudge this parameter, does the answer get closer to the label?” The gradient measures how sensitive the loss is to each parameter. The code follows those dependencies backwards from the output to the input connections. This is backpropagation.

### Lines 63–70 · Prepare one local training job

```text
 63  function train(start, rows, epochs) {
 64    const weights = start.slice();
 65    const hidden = new Float64Array(units);
 66    const gradient = new Float64Array(weights.length);
 67    for (let epoch = 0; epoch < epochs; epoch++) {
 68      gradient.fill(0);
 69      for (const row of rows) {
 70        const error = predict(weights, row, hidden) - Number(row.urgent);
```

- **63–64** copy the starting model. Every team must start from the same checkpoint. Without the copy, the second team could inadvertently start from the first team’s changes.
- **65–66** allocate six hidden activations and 85 gradient accumulators. Typed arrays start at zero. They are reused across rows.
- **67** starts a complete pass over the local history. That pass is one epoch.
- **68** clears the gradient sums for the new pass. The weights retain the previous pass’s learning.
- **69** visits each training row once.
- **70** runs the forward pass and subtracts the target, 1 for urgent and 0 for routine. This error is the derivative of binary cross-entropy with a sigmoid output with respect to the logit.

For intuition, a model that says 0.20 on an urgent case gives `0.20 − 1 = −0.80`. On a routine case with the same prediction the error is `+0.20`. Subtracting a negative gradient raises the corresponding parameter. The downstream direction for a hidden weight also depends on the feature and outgoing connection.

### Lines 71–82 · Backpropagate and apply the average update

```text
 71        gradient[0] += error;
 72        for (let unit = 0; unit < hidden.length; unit++) {
 73          const offset = 1 + unit * width;
 74          const delta = error * weights[offset + 13] * (1 - hidden[unit] ** 2);
 75          for (let i = 0; i < row.inputs.length; i++) gradient[offset + i] += delta * row.inputs[i];
 76          gradient[offset + 13] += error * hidden[unit];
 77        }
 78      }
 79      for (let i = 0; i < weights.length; i++) weights[i] -= .8 * gradient[i] / rows.length;
 80    }
 81    return weights;
 82  }
```

| Line | Meaning in ordinary language |
| --- | --- |
| 71 | Add the error to the output-bias gradient. Changing that bias by one changes the logit by one. |
| 72–73 | Visit each hidden unit using the same indexing scheme as the forward pass. |
| 74 | Pass the error backwards through the outgoing weight and the slope of `tanh`. Its derivative is `1 − h²`. When a unit is close to ±1 this factor is small. |
| 75 | Multiply this unit’s error signal by each input. A zero input makes that row’s contribution exactly zero for that connection. |
| 76 | The gradient for the outgoing connection is the output error times the unit activation. |
| 77–78 | Finish the unit and record loops. All examples in this pass used the same weights. |
| 79 | Divide each accumulated gradient by the team’s row count, multiply by the learning rate 0.8, and subtract. This is one full-batch gradient descent step. |
| 80–82 | Repeat for the requested epochs, then return the entire updated vector. The temporary gradients stay inside the function. |

### Why `p − y` is enough

For one example, let `y` equal 0 or 1, `z` be the logit, `p` be its sigmoid and `L` be binary cross-entropy. The first two derivative factors cancel when multiplied.

```text
L        = −[y log(p) + (1 − y) log(1 − p)]
dL/dp    = (p − y) / [p(1 − p)]
dp/dz    = p(1 − p)
dL/dz    = p − y
```

For hidden unit 1 the logit includes `W14 × tanh(sum)` and that sum includes `W02 × inputs[1]`. Multiplying the slopes along this path gives the single-row contribution to W02.

```text
dL/dW02 = (p − y) × W14 × (1 − hidden[0]²) × inputs[1]
```

### One real calculation from the synthetic training history

Switch to **FinTech training row 12** at the very first update. This is a production IAM example with exposure 0.756643, impact 0.835111, no exception and reference risk 0.858442. The reference says escalate.

| Quantity | Computed value | Interpretation |
| --- | ---: | --- |
| Prediction `p` | 0.459690 | The initial model would say routine. |
| Error `p − 1` | −0.540310 | The model undershoots the urgent target. |
| Unit 1 output `h` | −0.543674 | Activation computed on L57. |
| Initial W14 | 0.096470 | Outgoing link for this unit. |
| Hidden signal `delta` | −0.036717 | Error × W14 × (1 − h²). |
| Centred IAM exposure | 0.256643 | Raw exposure minus 0.5. |
| Contribution to gradient of W02 | −0.009423 | Hidden signal × centred input. |
| Contribution to gradient of W14 | +0.293753 | Output error × hidden activation. |

I also perturbed W02 by ±0.00001 and computed the change in this record’s loss divided by 0.00002. The resulting numerical derivative was −0.0094231110, matching the manual backpropagation formula.

That one example gets a vote. The actual update uses **all 1,200 FinTech rows**. The first epoch’s summed W02 gradient was −5.8918487531.

```text
W02 after one pass = 0.0772811982 − 0.8 × (−5.8918487531 / 1,200)
                   = 0.0812090974

FinTech W02 during round 1
Start       0.0772811982
Epoch 1     0.0812090974
Epoch 2     0.0873373813
Epoch 3     0.0948274695
Epoch 4     0.1032045044   ← value supplied to the coordinator
```

The step size 0.8 is a chosen hyperparameter. It does not mean the team keeps 80% of its own model. Every new epoch recomputes the predictions and gradients, so the increments differ.

## 7. Share the learning

### Lines 103–113 · Build the three clients

```text
103  export function experiment(config) {
104    const random = randomStream(config.seed);
105    const initial = Float64Array.from({ length: 1 + units * width }, () => random() - .5);
106    const clients = teams.map((name, team) => {
107      const rows = examples(config, team, false);
108      return {
109        rows, test: examples(config, team, true),
110        counts: families.map((_, i) => rows.filter(row => row.family === i).length),
111        update: (weights, epochs) => train(weights, rows, epochs)
112      };
113    });
```

- **103–105** create a new run. With seed 42, 85 initial parameters are drawn from [−0.5, 0.5). All methods begin at that same model.
- **106–107** make one simulated client per team. Each gets a separate training array.
- **108–110** attach training rows, separate test rows and the counts by family used by the interface.
- **111** defines `update(weights, epochs)`. It remembers only its own team’s `rows` for the training call. Passing another checkpoint reuses that same history.
- **112–113** close the client and return the array of three clients. JavaScript executes these calls sequentially in the page.

### Lines 114–123 · Prepare comparisons and the initial checkpoint

```text
114    const pooled = clients.flatMap(client => client.rows);
115    const total = config.sizes.reduce((sum, size) => sum + size, 0);
116    const history = [];
117    let global = initial;
118    let central = initial;
119    let local = clients.map(() => initial);
120    return {
121      config, total, history,
122      baseline: evaluate(initial, clients),
123      counts: clients.map(client => client.counts),
```

- **114** concatenates the histories into a 2,520-row array for the centralised comparison. This is why the complete demo has access to all synthetic records.
- **115** sums just the counts for FedAvg. The averaging step uses that number and the three updated vectors.
- **116** starts an empty timeline. It grows by one frame per call to `step`.
- **117–119** give the global model, central model and three local models the same initial vector. Sharing the initial reference is safe because L64 copies it and L127 allocates a new vector.
- **120–123** expose the experiment configuration, totals, timeline, initial model scores and family counts. The baseline scores describe the untrained network. The first stored frame represents the first trained round.

### Lines 124–128 · The federated algorithm

```text
124      step() {
125        const before = global;
126        const updates = clients.map(client => client.update(global, 4));
127        global = global.map((_, i) => updates.reduce((sum, weights, team) =>
128          sum + weights[i] * config.sizes[team], 0) / total);
```

- **124** starts one communication round.
- **125** saves the incoming global vector for the timeline.
- **126** calls all three clients with the same global vector. Each makes its own copy and runs four local epochs. `updates` has shape 3 × 85. Each entry is the full resulting vector.
- **127** uses typed-array `map` to build another 85-value vector. For each coordinate `i`, `reduce` visits the three returned models. Its accumulator starts at zero.
- **128** multiplies each value by its client’s history size, sums the three products and divides by the total. Reassigning `global` makes this vector the next starting point.

Here is an equivalent expansion of the two nested array operations. The production source uses the shorter version above.

```js
const updates = [];
for (const client of clients) {
  updates.push(client.update(global, 4));
}

const next = new Float64Array(global.length);
for (let i = 0; i < global.length; i++) {
  let sum = 0;
  for (let team = 0; team < updates.length; team++) {
    sum += updates[team][i] * config.sizes[team];
  }
  next[i] = sum / total;
}
global = next;
```

### Round 1, one coordinate

| Client | Cases | Share | W02 after local training | Cases × W02 |
| --- | ---: | ---: | ---: | ---: |
| FinTech | 1,200 | 47.619% | 0.1032045044 | 123.8454053 |
| Healthcare | 120 | 4.762% | 0.0772811982 | 9.2737438 |
| SaaS | 1,200 | 47.619% | 0.0800264755 | 96.0317706 |

```text
New W02 = (123.8454053 + 9.2737438 + 96.0317706) / 2,520
        = 0.0909329046
Change  = 0.0909329046 − 0.0772811982 = +0.0136517064
```

**Why the zero-IAM client still has a share.** The algorithm uses the number of training records for the whole client, including Storage and Network. It does not reweight each coordinate by how often its feature was active. Healthcare contributes its incoming value on W02, which slightly damps its partners’ movement. In round 2, all three start at 0.0909329046. Healthcare can benefit from new IAM weights even though its own IAM input gradients are zero.

### What actually crosses the boundary?

| Direction | What the simulated computation uses | Where it happens |
| --- | --- | --- |
| Coordinator → clients | Same 85-value starting checkpoint, four local passes | L126 calls `client.update(global, 4)` |
| Clients → coordinator | Three complete sets of 85 trained values | L81 returns each vector, L126 collects them |
| Case counts | Three configured sizes known to the coordinator | L115 and L128 |
| Coordinator → next round | 85 averaged values | L127–128, then the next L126 |
| Display only | Before/after differences, model decisions, metrics and team counts | L139 and the React components |

The heatmap can colour **changes**, but the code actually returns **complete weights**. With a shared starting point, averaging deltas and adding the start gives the same mathematical result. No local gradient arrays or raw records are arguments to the averaging expression.

A `Float64Array` uses eight bytes per value, so the raw numeric contents of one vector occupy 680 bytes. Three returned vectors occupy 2,040 bytes per round or 40,800 bytes over 20 rounds. These are array sizes. The simulation makes function calls in one process and measures no network traffic. It implements neither access isolation nor secure aggregation. The same runtime can inspect individual updates, local histories and all test cases.

### Lines 129–143 · Train the other approaches and preserve the round

```text
129        central = train(central, pooled, 4);
130        local = clients.map((client, team) => client.update(local[team], 4));
131        const data = clients.map((client, team) => {
132          const models = [local[team], central, global, client.update(global, 8)];
133          const hidden = new Float64Array(units);
134          return client.test.map(row => ({
135            ...row, decisions: models.map(weights => predict(weights, row, hidden) >= .5)
136          }));
137        });
138        // Training copies its input and FedAvg returns a new vector, so earlier rounds stay intact.
139        history.push({ before, updates, global, metrics: evaluate(global, clients), data });
140        return data;
141      }
142    };
143  }
```

- **129** advances the pooled model four passes using the full concatenated training set.
- **130** advances each independent local model four passes from its own previous checkpoint. This provides a “what if we trained alone?” baseline.
- **131–132** construct the four alternatives for one team. The fourth is a fresh copy of the just-averaged model with eight additional local epochs. Every round recomputes this copy. It never becomes the input to the next aggregation.
- **133–136** allocate temporary hidden values and score the same team-specific test cases with each model. `...row` retains the evidence and label for display. `decisions` has four Booleans.
- **137–140** finish the per-team loop and store the incoming vector, outgoing client vectors, new global vector, global metrics and per-case decisions. The caller receives the decisions and can inspect the richer frame in `history`.
- **141–143** finish the method, object and factory. The closure keeps the latest model state alive between calls.

**Four approaches, eight concrete models at evaluation time.** Three independent locals, one pooled model, one shared model and three personalised copies are evaluated. Each team sees four options. After 20 rounds, each independent local model has had 80 passes. The shared model went through 20 averages of three four-pass updates. The last personalised copy starts from that final average and adds eight passes.

**Why centralised and federated can differ.** With one full-batch step per team from identical weights, case-weighted averaging equals a single pooled gradient step, up to rounding. In the default run I checked W02 both ways and got 0.0793762025. With four local steps the teams evaluate subsequent gradients at different local weights. After the first round centralised W02 is 0.0901541962 and federated W02 is 0.0909329046. Similar final accuracy does not imply identical models.

## 8. Measure what happened

### Lines 84–101 · Global checkpoint metrics

```text
 84  // Evaluate every global checkpoint on the same unseen cases, including the initial model.
 85  function evaluate(weights, clients) {
 86    const hidden = new Float64Array(units);
 87    let misses = 0;
 88    let falseAlarms = 0;
 89    let loss = 0;
 90    let count = 0;
 91    for (const client of clients) {
 92      for (const row of client.test) {
 93        const probability = predict(weights, row, hidden);
 94        if (row.urgent && probability < .5) misses++;
 95        if (!row.urgent && probability >= .5) falseAlarms++;
 96        loss -= Math.log(Math.max(Number.EPSILON, row.urgent ? probability : 1 - probability));
 97        count++;
 98      }
 99    }
100    return { count, misses, falseAlarms, loss: loss / count, accuracy: 1 - (misses + falseAlarms) / count };
101  }
```

- **84–90** allocate a reusable six-value scratch array and zero the counters for this checkpoint.
- **91–93** score all 300 held-out rows for each of three teams, 900 in total. The same test cases are reused each round within the run.
- **94** counts a false negative. The reference requires a page and the model routes it to routine work.
- **95** counts a false positive. The reference says routine and the model would interrupt someone.
- **96** adds the negative natural logarithm of the probability assigned to the correct class. For an urgent case use `p`. For a routine case use `1 − p`. The floor at `Number.EPSILON` prevents taking the log of zero.
- **97–99** count examples and finish the loops.
- **100–101** divide accumulated loss by the record count and compute accuracy as one minus the fraction of wrong decisions. Each test case has equal weight. Each team gets one third of the global evaluation, despite its different training share.

A score of 0.49 and a score of 0.01 both miss an urgent finding. Their respective losses are about 0.713 and 4.605. Lower log loss can indicate progress before any Boolean decision flips.

### Lines 145–151 · The filtered comparison

```text
145  export function measure(rows) {
146    return methods.map((method, index) => {
147      const misses = rows.filter(row => row.urgent && !row.decisions[index]).length;
148      const falseAlarms = rows.filter(row => !row.urgent && row.decisions[index]).length;
149      return { method, misses, falseAlarms, accuracy: 1 - (misses + falseAlarms) / rows.length };
150    });
151  }
```

- **145–146** accept whatever test rows the UI currently shows, then visit the four methods in their original order.
- **147–148** count each kind of error using a method’s Boolean decision.
- **149–151** return one result per method. The UI always selects groups with records. A new caller passing `[]` would divide by zero and get `NaN` for accuracy.

The global charts score the entire shared model. The lower table scores the selected team and family for all four methods. **92.8% global, 93.3% Healthcare overall and 98% Healthcare IAM** all describe the same final global checkpoint with different denominators. The lower table rounds to whole percentages.

### Replay one alert alongside the global measurements

Seed 42, Healthcare test array index 51. The column labelled “Alert score” comes from the forward pass in section 2. It is independent of the aggregate accuracy column.

| Round | Global W02 | Alert score | Route | Accuracy on 900 | Misses | False alarms | Log loss |
| ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| 0 | 0.077281 | 0.4635 | Routine | 66.4% | 272 | 30 | 0.677 |
| 1 | 0.090933 | 0.3565 | Routine | 69.7% | 273 | 0 | 0.626 |
| 2 | 0.110369 | 0.3385 | Routine | 69.7% | 273 | 0 | 0.618 |
| 3 | 0.133477 | 0.3367 | Routine | 69.7% | 273 | 0 | 0.613 |
| 4 | 0.160645 | 0.3398 | Routine | 69.7% | 273 | 0 | 0.607 |
| 5 | 0.192942 | 0.3465 | Routine | 69.7% | 273 | 0 | 0.601 |
| 6 | 0.231713 | 0.3583 | Routine | 69.7% | 273 | 0 | 0.593 |
| 7 | 0.278267 | 0.3773 | Routine | 69.7% | 273 | 0 | 0.581 |
| 8 | 0.333348 | 0.4059 | Routine | 69.7% | 273 | 0 | 0.564 |
| 9 | 0.396456 | 0.4454 | Routine | 69.9% | 271 | 0 | 0.543 |
| 10 | 0.465599 | 0.4952 | Routine | 71.4% | 257 | 0 | 0.517 |
| 11 | 0.537823 | 0.5525 | Escalate | 75.0% | 225 | 0 | 0.487 |
| 12 | 0.610087 | 0.6131 | Escalate | 79.1% | 188 | 0 | 0.455 |
| 13 | 0.679896 | 0.6725 | Escalate | 82.4% | 158 | 0 | 0.423 |
| 14 | 0.745547 | 0.7270 | Escalate | 84.9% | 136 | 0 | 0.393 |
| 15 | 0.806104 | 0.7744 | Escalate | 87.3% | 113 | 1 | 0.364 |
| 16 | 0.861243 | 0.8144 | Escalate | 88.8% | 98 | 3 | 0.338 |
| 17 | 0.911075 | 0.8473 | Escalate | 90.3% | 84 | 3 | 0.314 |
| 18 | 0.955971 | 0.8741 | Escalate | 91.4% | 74 | 3 | 0.293 |
| 19 | 0.996435 | 0.8958 | Escalate | 92.3% | 66 | 3 | 0.275 |
| 20 | 1.033011 | 0.9133 | Escalate | 92.8% | 61 | 4 | 0.258 |

At round 1 the network sends every case to routine review. Its 69.7% accuracy comes from correctly routing the 627 routine cases while missing all 273 urgent cases. This is an example of why a dashboard needs separate error counts. By round 20 the model catches 212 of 273 urgent cases and produces four false alarms. Its recall is 77.7%, even though accuracy is 92.8%.

## 9. Connect the result to the business

### Use case A · A small team encounters an unfamiliar identity alert

In the demo, use **Settings → Reset**, go to round 20, then choose **Healthcare → IAM** under **Who benefits?** There are 22 urgent and 78 routine examples. Follow **Next case** to disagreement 3 for the production example.

| Training method | Score on row 51 | Route | Urgent caught out of 22 | False alarms out of 78 | Accuracy on 100 |
| --- | ---: | --- | ---: | ---: | ---: |
| Local | 0.0813 | Routine | 0 | 0 | 78% |
| Centralised | 0.9094 | Escalate | 21 | 1 | 98% |
| Federated | 0.9133 | Escalate | 21 | 1 | 98% |
| Personalised | 0.9429 | Escalate | 22 | 3 | 97% |

The local model’s 78% accuracy hides zero urgent detections. Personalisation catches one more urgent example than federation while creating two additional false alarms. Which model is preferable depends on the cost of each error. The single-row scores above come from running the same predictor against each trained model. The comparison table in the app displays the decisions.

### Use case B · The hospital has a different paging rule

Choose **All findings** and set **Settings → Healthcare → Earlier**. Keep the same seed and histories. The hospital now pages at 0.49. The other teams continue at 0.61.

Healthcare test row 15 shows exactly what changed. Production is true, exception is false, exposure is 0.530618 and impact is 0.477066. Its risk is 0.608813. Under Standard the correct answer is routine. Under Earlier the same evidence requires escalation. Both runs produce `[false, false, false, true]` on this case. The personalised decision goes from a false alarm to a correct page solely because the reference policy changed. Across all cases, the altered training labels also change the fitted weights.

| Healthcare, all 300 cases | Standard misses / false alarms | Earlier misses / false alarms |
| --- | ---: | ---: |
| Local | 64 / 0 | 53 / 28 |
| Centralised | 18 / 1 | 57 / 2 |
| Federated | 19 / 1 | 67 / 0 |
| Personalised | 16 / 5 | 16 / 3 |

Standard marks 89 cases urgent. Earlier marks 140 urgent. Compare methods **within the same column** to hold the target fixed. Under Earlier the shared model misses 14 more urgent cases than local training and avoids 28 false alarms. The partners supply about 95.24% of training rows, and the model receives no organisation ID or policy threshold. It cannot directly distinguish two identical input vectors governed by different rules.

A simple exercise assigns 10 cost units per miss and 1 per false alarm. On Earlier, local costs `53 × 10 + 28 = 558`, federated costs `67 × 10 = 670` and personalised costs `16 × 10 + 3 = 163`. The local-versus-federated break-even point is two false alarms per miss because `28 / 14 = 2`. These are illustrative costs you can vary. The training loop optimises average cross-entropy, and the demo collects no analyst labour or incident-cost data.

### Use case C · A verified exception changes the evidence

Take the same production IAM alert at index 51 and set just the exception flag to true. The synthetic rule subtracts 0.42, taking risk from 0.851880 to 0.431880. I also set input slot 4 to 1 and rescored the modified row with the same final global weights. The model score fell from 0.913266 to 0.176486. Both the rule and the model now choose routine.

To try this calculation, insert this block at the end of the Node example, before the PowerShell terminator. Updating a display property alone will not affect `predict` because it reads `inputs`.

```js
const original = healthcare[51];
const variant = { ...original, exception: true, inputs: original.inputs.slice() };
variant.inputs[4] = 1;
variant.risk = original.risk - 0.42; // This record started without an exception.
variant.urgent = variant.risk >= variant.threshold;
console.log(variant.risk, variant.urgent, probability(final.global, variant));
```

### How the inputs could map to an analyst’s workflow

| Realistic scenario | Evidence a team might use | Business question |
| --- | --- | --- |
| IAM access review | Permissions beyond a role’s duties, sensitivity of the affected workload, production status, verified exception | Should the on-call identity team investigate immediately? |
| Storage alert | Who can read the data, sensitivity classification and an approved public publishing purpose | Should a public document site and an exposed customer export receive the same priority? |
| Network finding | Scope of reachability, business function of the service and a valid maintenance approval | Is this expected exposure or a case for immediate review? |

These are mappings for discussion. The generator has no AWS connector, resource IDs, actual business context or analyst feedback loop. A Boolean exception in the experiment is assumed verified.

## 10. Follow the React code

### [FederatedLab.js](../src/cloudTriage/FederatedLab.js) · Who owns the state?

Read this component in execution order first. `FederatedLab` mounts, creates an experiment and calls `showRound`. Then the child components receive a checkpoint. Event handlers change what happens next.

```text
FederatedLab
  run = { engine, round, playing }
  selected = 2                       W02
  settingsOpen = false
  frame = engine.history[round - 1]
    ├─ Settings          → restart with a new config
    ├─ WeightExchange    → select one weight or change the colour scale
    ├─ LearningHistory   → inspect a round or select a performance metric
    └─ Results           → filter the saved decisions and inspect disagreements
```

| Lines | What the statements do |
| --- | --- |
| 1–6 | Load React state/effect hooks, icons, the engine, the two display components and CSS. Imports connect files. They do not start training. |
| 8–9 | Round accuracy for display and give each family a readable exposure label. |
| 11–14 | `Results` starts on team 1, all families (−1) and the first disagreement (index 0). |
| 15–17 | Filter the chosen team’s test records, count reference positives, then run `measure`. These operations reuse stored predictions. |
| 18 | Subtract federated misses from local misses. A positive number means federation missed fewer. |
| 19–20 | Keep rows where at least one method differs from the local result. Modulo wraps the selected index. With zero disagreements the lookup yields `undefined` and L55 displays an empty state. |
| 21–36 | Render team and family selectors. Native controls return strings, so `Number` restores numeric indexes. Changing either selector resets the case index. |
| 37–45 | Display actual denominators, a method row, percent bar, misses and false alarms. A 98% bar can coexist with one missed urgent case. |
| 46–47 | Convert the signed miss difference to a sentence, and show both false-alarm counts. |
| 48–55 | Advance with wraparound, show the evidence and policy comparison, then translate each decision Boolean to a label. The displayed percentages are rounded. The rule used full precision. |
| 56–57 | Close the results section and component. |
| 59–63 | `showRound` calls `step()` only while the requested checkpoint is missing. Seeking from round 2 to 10 trains eight rounds if only two exist. Going back to 3 after reaching 10 chooses a saved frame. Playback stops at the round limit. |
| 65–70 | `Settings` receives the engine and a restart callback. `map` replaces just one team’s entry. `[field]` chooses the property name dynamically. |
| 72–80 | The checkbox toggles the missing family. New sample increments the seed. Reset restores defaults. Each action builds a fresh experiment. |
| 81–88 | Render one fieldset per team and choose a training history size. This changes both the amount of evidence and the averaging share. |
| 89–96 | Select the offset 0, −0.12 or +0.12 and show actual training family counts. |
| 97–99 | Explain that changes restart the experiment and close the settings panel’s markup. |
| 101–106 | The lazy `useState` initializer constructs round 1. The other state variables track the selected coordinate and visibility of settings. A human round number is one greater than the array index. |
| 108–112 | When playing, schedule the next step in 1,100 ms. Cleanup cancels the pending timer on dependency changes or unmount. The delay is chosen so you can watch. Actual compute and rendering take additional time. |
| 114–116 | `restart` creates a fresh engine, training data, weights and history. The selected weight is owned separately. |
| 118–120 | `seek` passes no autoplay flag, so a slider change or a point click pauses the display at its target. |
| 122–125 | At round 20, Run again starts with the same configuration. Otherwise toggle play/pause while retaining the engine. |
| 127–135 | Render the title, project links, training status and range control. `data-running` is a CSS animation switch. |
| 136–146 | Previous and Next move one checkpoint within bounds. Pause, Resume and Run again share one handler. Settings toggles its own view. |
| 147–151 | Pass the same frame and selected weight to the displays. This keeps the formula and chart aligned. The results panel receives just the per-case data. |
| 152–159 | Native expandable explanation of the algorithm, policy and limitations. No model changes here. |

If you rewind, the engine still remembers the furthest computed round. Resume replays known frames before training unseen ones. A policy or history change creates a new experiment, so checkpoints from two scenarios never enter the same trend.

### [WeightExchange.js](../src/cloudTriage/WeightExchange.js) · How the screen gets its numbers

| Lines | What to notice |
| --- | --- |
| 1–8 | Match team icons to team order. Format case counts and six decimals, and turn parameter index 2 into W02. |
| 10–13 | Label an exact zero delta as Unchanged. Otherwise format the magnitude with a sign. Small nonzero changes can round to six displayed zeros. |
| 15–20 | `Heatmap` iterates over one client’s 85 returned values. It subtracts the matching incoming value and chooses either that difference or the full value for colour. `Array.from` allows producing React elements from a numeric typed array. |
| 21–25 | Buttons show names and numbers, mark the selected coordinate and call `onSelect(index)`. The colour sign follows the chosen quantity. The strength uses `tanh` for display with a multiplier of 24 for small changes or 2 for full values. This second use of `tanh` only affects brightness. |
| 26–28 | Finish the 85 tiles. The dropdown offers the same selection without navigating hundreds of tiny buttons. |
| 30–34 | Opening the native details control sets `expanded`. The full table is built only while open. |
| 35–49 | One row per parameter shows incoming value, all three outgoing values and the averaged result at nine decimal places. Row buttons select a coordinate. |
| 50–54 | Close the scrollable table and details area. |
| 56–61 | Keep the colour toggle local to the view. Read `frame.before[selected]` and `frame.global[selected]` from the engine. |
| 62–71 | The dropdown lists every labelled coordinate. Changing it selects a different trace without retraining. |
| 72–81 | For each team, get its returned vector. Compute its percentage as `100 × sizes[i] / total` and show the count of IAM training rows. |
| 82–89 | Print the selected weight and its change from the shared starting point. Feed the entire vector to the tile grid. |
| 90–92 | Three animated connectors illustrate exchange. They are decorative, with no sockets or transport code. |
| 93–107 | Print each team’s case count times the selected value, and the total beneath. Negative inputs receive parentheses. |
| 108–115 | Print the engine’s precomputed average, its change and what the next round receives. The UI never recomputes the average from rounded text. |
| 116–122 | Toggle delta colours and open the high-precision table. The underlying arrays are untouched. |

### [LearningHistory.js](../src/cloudTriage/LearningHistory.js) · Why clicking a graph changes everything else

| Lines | What to notice |
| --- | --- |
| 1–9 | Define formatters for accuracy, mean log loss, missed urgent cases and false alarms. |
| 11–16 | Find series extrema. The largest value sits at the top of the SVG because screen y grows downwards. Flat series go to 50%. Round 10 is halfway across a 20-round axis. |
| 17–25 | Print the initial and selected values. A `Set` collapses duplicate min/max axis labels. |
| 26–30 | Draw a faint path for all computed values, a stronger path up to the selected round, and a vertical marker. Going backwards preserves context. |
| 31–38 | A point is a button. Clicking it calls the parent’s `seek`. The initial point is informational because it precedes the first update. |
| 39–43 | Render tick labels and finish the reusable chart. |
| 45–51 | Default to accuracy. Prepend the baseline so chart index 0 is the initial model and chart index 1 is round 1. The weight series starts at `history[0].before[selected]` and appends one global value per frame. |
| 52–68 | Display the global denominator and choose one metric. Changing the selection only selects a different array of y values. |
| 69–76 | Draw the chosen global weight with the same round cursor. Its vertical scale differs from the performance graph. Similar-looking curves do not establish causation. |
| 77–85 | Compare the selected checkpoint to the preceding one for all four metrics. At round 1 the previous point is the untrained baseline. |

### [federated.css](../src/cloudTriage/federated.css) · Which parts are visual?

| Lines | Responsibility |
| --- | --- |
| 1–35 | Scope page colours, number typography, spacing, control styles, focus and panel colour scheme to the lab. |
| 36–56 | Lay out playback, settings and weight selection. |
| 57–94 | Draw team containers and connectors. The `fl-send` keyframes move dots for 1.1 seconds while playing. Their motion is illustrative and independent of network timing. |
| 95–105 | Arrange 85 tiles as 17 columns × 5 rows. CSS consumes `--tile` and `--strength` from React. The white outline marks the selected index. |
| 106–125 | Lay out the weighted fraction, result, legend and scrollable inspection table. |
| 126–155 | Style the two trends, SVG line segments, active point, axis labels and previous/current comparison. |
| 156–169 | Style the lower method table and the four case decisions. |
| 170–225 | Adapt the grid, controls, equation and curves at narrower widths. |
| 226–228 | Suppress moving dots for reduced-motion preferences. Training still runs. |

## 11. Verify and debug

### What the tests check

Run from the repository root after installing the frontend dependencies.

```powershell
npm.cmd test -- --watchAll=false --runInBand src/cloudTriage/federation.test.js src/App.test.js src/components/Blogs.test.js
```

| [federation.test.js](../src/cloudTriage/federation.test.js) | What would fail |
| --- | --- |
| L1–10 | Creates an uneven 120/60/600 setup, captures a copy after step 1 and steps again. It detects accidental mutation or a failure to start from the last average. |
| L12–18 | Recomputes all 85 averages in both frames using literal case counts. An unweighted average, swapped teams or wrong denominator would disagree. |
| L19–23 | Checks the missing IAM example specifically. Healthcare’s W02 stays fixed locally while the aggregate moves. |
| L25–30 | Runs two default rounds and independently recounts the federated column across the flattened test records. |
| L31–39 | Checks the 900 total, accuracy, both error counts and that log loss is finite. |

[App.test.js](../src/App.test.js) L92–114 exercises the project route, pausing, resuming as a control state, opening settings, reincluding IAM, and old bookmarks. [Blogs.test.js](../src/components/Blogs.test.js) L18–35 checks article discovery and demo linking. These tests check specific behaviours. Generalisation to future production data would be a separate study.

### Check a derivative yourself

Add this block after the JavaScript in section 2, inside the same PowerShell input. It uses the rounded evidence from FinTech training row 12. The numerical check asks how much the loss changes when one weight moves a tiny amount, while the analytic calculation follows the code’s chain rule.

```js
const w = run.history[0].before;
const trainingExample = { inputs: [
  1, 0.2566426452, 0.3351109975, 1, 0,
  0, 0, 0, 0, 0, 0, 0, 0
] };
function lossAfterNudge(amount) {
  const trial = w.slice();
  trial[2] += amount;
  return -Math.log(probability(trial, trainingExample)); // urgent, so y = 1
}
const epsilon = 0.00001;
const numeric = (lossAfterNudge(epsilon) - lossAfterNudge(-epsilon)) / (2 * epsilon);
const x = trainingExample.inputs;
const h = Math.tanh(x.reduce((sum, input, i) => sum + input * w[i + 1], 0));
const error = probability(w, trainingExample) - 1;
const analytic = error * w[14] * (1 - h ** 2) * x[1];
console.log({ numeric, analytic, gap: Math.abs(numeric - analytic) });
```

Both gradients should be about −0.009423111. This verifies one connection for one training case. The .js module keeps `predict`, `train` and the generator private. The public API returns inspection data through `history`.

### Where to pause in a debugger

Open the local development demo, open browser developer tools, search Sources for `federation.js` and use the source-mapped file. Set the breakpoints first, then use **Settings → Reset**. In development React Strict Mode may initialise more than once, so identify a frame by its seed and round.

| Breakpoint | Expression to inspect | What to expect |
| --- | --- | --- |
| L114, after clients exist | `clients[0].rows[12]` | The labelled FinTech training case. |
| L114 | `clients[1].test[51]` | The held-out IAM example. |
| L70, before the prediction | `row.inputs` | Only evidence features and the constant input enter the forward pass. |
| L79, first epoch of the first FinTech update | `[weights[2], gradient[2], rows.length]` | Approximately `[0.077281, -5.891849, 1200]`. |
| L127, first round | `updates.map(vector => vector[2])` | Approximately `[0.103205, 0.077281, 0.080026]`. |
| L129, after averaging | `[before[2], global[2]]` | Approximately `[0.077281, 0.090933]`. |
| L139 | `data[1][51].decisions` | Method order is local, centralised, federated, personalised. |
| L140 | `history.at(-1).metrics` | The chart values for the just-completed round. |

L70 and L79 run many times. Use a conditional breakpoint such as `epoch === 0 && rows.length === 1200 && row === rows[12]` on L70, inspect the first hit and disable the breakpoint. At L127 use `history.length === 0` to stop only before the first average of a run.

### Three short experiments

1. **Hold evidence fixed and change the policy.** Inspect team 1, test index 15. Earlier changes the expected label. Its four predicted decisions happen to stay the same at the end of both runs.
2. **Give all three teams 1,200 cases.** Each gets a one-third share. With IAM excluded, Healthcare still contributes its incoming IAM weight, so the averaging rule can dilute movement from the other teams. This also changes Healthcare’s training rows, so it is not a pure weighting experiment.
3. **Turn off the missing-IAM switch.** With the seed fixed, the training family of some Healthcare examples changes back from Storage to IAM. Inspect W02 in the first round, then compare the team’s IAM misses. The held-out records remain fixed. Try another seed before drawing a conclusion.

## 12. Explain the scope

**What this demonstrates.** When one team lacks examples, another team can contribute trained values that help it classify that missing category. When organisations have different policies, a single shared model can fit the larger partners better. Local fine-tuning can recover some of that difference. Those statements describe this simulation.

**Why the obvious rules engine matters.** The code already knows the synthetic labelling formula. Applying it directly would reproduce every reference label. A production team with an exact, authoritative policy and all required inputs could run the rule directly. The experiment deliberately hides the rule from the learner to study what it can infer from past decisions. A more realistic study would compare with a policy baseline using independently reviewed, imperfect historical decisions and a later untouched evaluation period.

**What the browser is simulating.** One process creates all records, runs each client sequentially, computes a centralised benchmark and aggregates test metrics. Nothing is sent between real organisations. Client functions represent separate computations, not separate security boundaries. The activity dots are an animation. The vectors and reported results come from actual training.

**The path to a real pilot.** Each participant would need a shared definition of features, units and label semantics, a local data pipeline and a versioned model checkpoint. A coordinator would need a policy for who can contribute, which round an update belongs to, what counts as a valid result and whether partial participation is acceptable. Individual updates can reveal information. Privacy and secure aggregation need separate design and evaluation. Evaluation could aggregate locally computed counts instead of collecting individual test records.

**What to say in a technical interview**

> I built a browser-based simulation of three organisations doing federated learning. The training engine is plain JavaScript, so I can also run it with Node for repeatable experiments. I implemented a six-unit neural network, the binary cross-entropy gradient and sample-weighted FedAvg explicitly. I withheld IAM examples from one client and compared local, pooled, federated and locally adapted models on the same synthetic cases. In the default IAM test the client’s local model missed all 22 urgent cases. The shared model missed one and raised one false alarm. When I changed the client’s escalation policy, the shared model missed more cases than the local one. That is why I report per-team errors and distinguish the training algorithm from the privacy guarantees a deployed system would need.
