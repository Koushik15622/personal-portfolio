export const researchPosts = [
  {
    _id: "cloud-security-triage",
    demo: "/projects/cloud-triage",
    title: "Can security teams learn from each other without sharing cloud logs?",
    author: "Koushik PLN",
    minutes: 3,
    excerpt: "A healthcare team has never triaged an IAM finding. I tested whether learning from two partners helps it catch urgent cases, then changed who gets paged.",
    content: <>
      <p>Imagine a hospital that has spent months reviewing storage alerts. Tonight an identity alert lands in its queue. A financial services partner has reviewed hundreds of similar cases, but its logs contain account identifiers and details of internal permissions. Can the hospital benefit from that history while the records stay with the partner?</p>
      <h2>Give one team a blind spot</h2>
      <p>I simulated three teams. FinTech mostly sees identity and access management (IAM) findings, Healthcare sees storage issues, and SaaS sees network exposure. In the default run, Healthcare has 120 past decisions and no IAM examples. Each partner has 1,200 decisions. I tested each team on 300 fresh findings split equally across the three categories.</p>
      <p>The task is deciding whether to page someone now. A synthetic policy combines exposure, impact, production status and verified exceptions. The network sees these signals in separate inputs for each family. That design makes a missing category especially hard to learn locally. The policy supplies the answer for scoring, so a team with this exact rule could simply apply it directly.</p>
      <h2>What does sharing buy?</h2>
      <p>I trained the same small neural network four ways. Local training uses one team’s history. Centralised training pools all three histories as a benchmark. In federated training each team starts with the same weights and trains privately for four passes. A coordinator averages the resulting weights by sample count. After 20 rounds I also tested a personalised copy with eight extra passes on each team’s data. <a href="https://proceedings.mlr.press/v54/mcmahan17a.html">Federated averaging paper</a></p>
      <p>In sample 42, Healthcare had 22 urgent IAM findings. Its local model missed all 22. Both the pooled and federated models missed one and raised one false alarm. Personalisation caught all 22 at the cost of three false alarms. In the demo, choose Healthcare and IAM to inspect the individual disagreements.</p>
      <h2>What if the hospital pages earlier?</h2>
      <p>Reset the demo and change Healthcare’s escalation setting to Earlier. This lowers its threshold from 0.61 to 0.49 while keeping the evidence fixed. Now 140 of its 300 findings require a page. The local model missed 53, the pooled model missed 57 and the federated model missed 67. The partners account for 95% of the training examples, so their standard dominates the shared model.</p>
      <p>Personalisation cut those 67 misses to 16, with three false alarms instead of zero. That trade-off matters to the analyst who answers the phone. Try increasing Healthcare’s history or drawing a new sample to see whether the result holds.</p>
      <h2>What stays private?</h2>
      <p>All three teams run inside one browser. The federated coordinator averages model weights, while the pooled comparison deliberately combines synthetic examples. Real model updates can reveal information about training data. This experiment provides no formal privacy guarantee. <a href="https://papers.neurips.cc/paper/2019/hash/60a6c4002cc7b29142def8871531281a-Abstract.html">Deep Leakage from Gradients</a></p>
      <p>These counts describe one synthetic sample. Before using a shared model for real paging decisions, I’d test each team separately on later analyst-reviewed cases, including rare categories and policy changes.</p>
    </>
  }
];
