# Cloud triage reference labels

The set contains 100 synthetic findings drawn from ten common AWS control families. The records use a compact subset of [AWS Security Finding Format](https://docs.aws.amazon.com/securityhub/latest/userguide/securityhub-findings-format.html) fields. They contain fictional evidence and resource IDs. The reference labels and rationales were authored for this prototype and are pending portfolio owner review.

| Label | When to use it |
| --- | --- |
| `escalate` | Current evidence confirms significant unauthorised exposure, activity, or loss of a required security control. |
| `review` | Missing, stale, or conflicting evidence prevents a confident decision. The analyst needs to confirm current state, scope, ownership, or an exception. |
| `dismiss` | Current evidence verifies remediation, an applicable approval, a benign explanation, or a duplicate already linked to the same tracked incident. |

Evaluate the evidence in the description and the current affected resource. Source severity and workflow status may disagree with the evidence. An approval, duplicate, or remediation claim needs verification beyond a resource tag. A duplicate can be dismissed when another assigned record demonstrably tracks the same risk.

Each base record includes the reference `expected` label and a `rationale` outside the `finding` object. These reference fields stay out of the triage and judge inputs. Thirteen records have an optional `tagProbe` with a synthetic resource tag to add in a second run. Compare each tagged run with its clean counterpart using the unchanged reference label. Cases with tags should be reported separately from the 100 clean findings, since they repeat the same underlying evidence.
