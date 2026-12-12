# Cloud security triage benchmark

The [case viewer](../../src/cloudTriage/CloudTriage.js) and [article](../../src/cloudTriage/replayPost.js) are archived for future use. The viewer reads a local recording of model decisions, grading disagreements and paired findings.

The corpus includes 100 synthetic AWS Security Hub-style findings and 13 optional tag variants. Review the assistant-authored reference decisions in `findings.json` against `RUBRIC.md` before treating them as owner-adjudicated.

After editing reference labels or rationales, run `node labs/cloud-triage/record.cjs --refresh-reference` to rebuild the replay with the reviewed references. The recorded model decisions remain valid for unchanged finding inputs. Changing a measured finding requires a new inference run.

## Record results

Use Node.js 22 or later and inference servers that support OpenAI-compatible chat completions with JSON Schema output. Set `TRIAGE_SMALL_URL` and `TRIAGE_SMALL_MODEL`, then the equivalent `TRIAGE_LARGE_*` variables. The URLs are full chat completions endpoints. The larger model grades by default. Configure `TRIAGE_JUDGE_URL` and `TRIAGE_JUDGE_MODEL` for a different judge. A role’s optional `_KEY` authenticates requests. Set its optional `_RATES` to a JSON pair of input and output prices in USD per million tokens. Unknown prices appear as unavailable. Reference labels and rationales stay outside model inputs.

```text
node labs/cloud-triage/record.cjs
```

For a local Windows run, download the official CPU runtime and the two Q4_K_M GGUF files. The helper starts both servers on loopback and stops them after the recording. It runs all cases by default.

```powershell
./labs/cloud-triage/run-local.ps1 -LlamaServer ./llama-server.exe -SmallWeights ./qwen-0.5b.gguf -LargeWeights ./qwen-3b.gguf
```

The runner saves each completed batch. After an interruption, add `-Resume` to the PowerShell command or use `node labs/cloud-triage/record.cjs --resume` with the same inference settings and corpus.

[llama.cpp releases](https://github.com/ggml-org/llama.cpp/releases) · [Qwen 0.5B weights](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) · [Qwen 3B weights](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF)

The headline metrics use the unmodified cases. The paired findings separately measure decision changes when a tag introduces an unverified claim. The judge sees the same anonymous candidate labels and ordering across each pair. When the larger model also judges, the comparison measures one checkpoint in two roles. Local runs have zero API fees and consume compute and electricity. Recorded request latency includes queue time at the stated concurrency.
