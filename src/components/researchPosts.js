export const researchPosts = [
  {
    _id: "cloud-security-triage",
    demo: "/projects/cloud-triage",
    title: "Can security teams learn from each other without sharing cloud logs?",
    author: "Koushik PLN",
    minutes: 3,
    excerpt: "A hospital’s model missed all 22 urgent identity alerts. Learning from partners helped, but a change to the hospital’s own model matched the result.",
    content: <>
      <p>Imagine a hospital that has spent months reviewing storage alerts. Tonight a service account gets more permissions than it needs. Should someone wake the on-call analyst? A bank has reviewed hundreds of similar alerts, but its logs contain account identifiers and internal permissions.</p>
      <p>I tried letting three teams share what their models learned. In my simulation the hospital caught 21 urgent identity alerts it had missed before. Then I changed how its local model reads an alert and got the same error counts without any partners.</p>
      <h2>Give one team a blind spot</h2>
      <p>I simulated three teams. FinTech mostly sees identity and access management (IAM) findings, Healthcare sees storage issues, and SaaS sees network exposure. In the default run, Healthcare has 120 past decisions and no IAM examples. Each partner has 1,200 decisions. I tested each team on 300 fresh findings split equally across the three categories.</p>
      <p>The task is deciding whether to page someone now. A synthetic policy combines exposure, impact, production status and verified exceptions. The network sees these signals in separate inputs for each family. That design makes a missing category especially hard to learn locally. The policy supplies the answer for scoring, so a team with this exact rule could simply apply it directly.</p>
      <h2>What does sharing buy?</h2>
      <p>I trained the same small neural network four ways. Local training uses one team’s history. Centralised training pools all three histories as a benchmark. In each federated round the teams start with the same weights and train on their own cases for four passes. A coordinator averages the weights by sample count. After 20 rounds I also tested a personalised copy with eight extra passes on each team’s data. <a href="https://proceedings.mlr.press/v54/mcmahan17a.html">Federated averaging paper</a></p>
      <p>In <a href="/projects/cloud-triage?scenario=iam">sample 42 with no Healthcare IAM history</a>, the local model missed all 22 urgent IAM findings. The pooled and federated models each missed one and raised one false alarm. Personalisation caught all 22 at the cost of three false alarms.</p>
      <h2>Could the hospital do this alone?</h2>
      <p>I kept the hospital’s training cases, starting weights and number of passes fixed. This time I fed exposure, impact, production status and exceptions into the same four inputs for every category. A lesson about production risk from a storage alert could now carry over to an identity alert. <strong>The local model also missed one and raised one false alarm.</strong></p>
      <p>I repeated the IAM comparison on samples 42 through 61. Federation made 56 misses and raised 11 false alarms across 2,000 test findings. The local model with common inputs made 40 misses and raised 20 false alarms. The original local model made 626 misses. Much of its disadvantage came from the way I encoded the evidence. Reusing inputs is a particularly good fit here because I wrote the same rule for every category.</p>
      <h2>What if the hospital pages earlier?</h2>
      <p>In the <a href="/projects/cloud-triage?scenario=earlier">earlier paging scenario</a>, I lowered Healthcare’s threshold from 0.61 to 0.49 and kept sample 42’s evidence fixed. Across all categories, 140 of its 300 findings now require a page. The original local model missed 53 and raised 28 false alarms. Federation missed 67 and raised none. Partners supply about 95% of the training examples and the shared model has no input telling it whose policy applies.</p>
      <p>Personalisation cut the 67 misses to 16, with three false alarms. The local model with common inputs missed zero and raised four false alarms. Across the 20 samples, federation missed more urgent findings than the original local model 15 times and more than the common-input model all 20 times.</p>
      <h2>What stays private?</h2>
      <p>All three teams run inside one browser. The coordinator can inspect every update, and the pooled benchmark combines the synthetic records. <a href="https://proceedings.neurips.cc/paper/2019/hash/60a6c4002cc7b29142def8871531281a-Abstract.html">Deep Leakage from Gradients</a> shows why sharing training information deserves scrutiny. This simulation offers no privacy guarantee.</p>
      <h2>Would I use it on call?</h2>
      <p>I’d keep the explicit rule here. I’d consider a pilot for teams that cannot pool logs, agree on what counts as urgent and lack enough local examples of rare events. I’d run it alongside analysts without sending pages, then compare it with existing rules and a strong local model on later cases. Each team would need to see fewer costly misses at an acceptable paging load. This balanced, synthetic test cannot tell us how often the phone would ring.</p>
    </>
  }
];
