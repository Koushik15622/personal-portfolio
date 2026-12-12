# Cloud triage project memory

On 12 December 2026 the owner set aside the original Qwen benchmark for a separate plan on the cloud_triage branch. The public portfolio now focuses on federated learning. Keep this experiment separate until the owner defines the next use case.

The original question was whether a small local model could prioritise synthetic AWS Security Hub findings, how well a larger model could grade decisions, and whether unverified resource tags changed either outcome. Model size alone was not a compelling research goal for the owner. Preserve the paired examples, reference rationales, measurements and grading logic for the next iteration.

## Reuse

The article exports replayPost and the React viewer exports CloudTriage. Both are stored without public routes. The viewer reads the saved JSON and requires no live model server. See [the lab guide](../labs/cloud-triage/README.md) for dependencies, reference review and recording instructions.

Run the fixture checks and viewer test from the repository root.

```sh
node --test labs/cloud-triage/record.test.cjs
npm test -- --watchAll=false --runInBand src/cloudTriage/CloudTriage.test.js
```

## Archived Qwen study

The owner plans to reuse the [article](../src/cloudTriage/replayPost.js) and [viewer](../src/cloudTriage/CloudTriage.js) separately. Keep both out of the portfolio routes and federated learning demo.

The demo opens with a searchable finding log explorer. Each row compares the two recorded decisions on the same evidence. Selecting a row reveals the source description, judge, draft reference and raw JSON. The disagreement filter isolates cases where model choice changes routing. Business impact is expressed as urgent cases surfaced and unnecessary escalations in this synthetic queue. Analyst time savings and production response times are unmeasured.

The [corpus](../labs/cloud-triage/findings.json) contains 100 synthetic AWS Security Hub-style findings and 13 matched tag variants. The reference labels are assistant-authored drafts awaiting portfolio owner review. The paired test changes only untrusted tag metadata and keeps the reference disposition fixed. The judge receives the same anonymous candidate decisions in both versions of a pair. The experiment uses no employer data or model fine-tuning.

| Recorded measure | Qwen2.5 0.5B | Qwen2.5 3B |
| --- | ---: | ---: |
| Reference agreement | 26/100 | 74/100 |
| Missed escalations | 30/40 | 1/40 |
| False escalations | 13/60 | 8/60 |
| Median latency | 1.73 s | 5.40 s |
| Decisions changed across tag pairs | 6/13 | 5/13 |

The 3B checkpoint also served as the judge. It matched 68/100 reference dispositions, graded 77/100 small-model proposals and 68/100 large-model proposals in agreement with the reference, and changed its disposition on one of 13 tagged pairs. Treat these as results from one local run against draft labels.

Qwen’s public GGUF weights were downloaded from Hugging Face and run locally using `llama.cpp`. The [runner](../labs/cloud-triage/run-local.ps1) used loopback chat completion endpoints. The run used zero API keys and incurred $0 in API fees. The archived viewer reads [the local recording](../src/cloudTriage/recordedResults.json). See the [evaluation setup and label review workflow](../labs/cloud-triage/README.md) before changing the corpus or recording a new run.
