import { useState } from "react";
import recording from "./recordedResults.json";
import "../components/researchDemo.css";
import "./cloudTriage.css";

const decisions = { escalate: "Escalate", review: "Review", dismiss: "Dismiss" };
const actors = [
  ["small", "Small model", "smallModel"],
  ["large", "Large model", "largeModel"],
  ["judge", "LLM judge", "judgeModel"]
];
const pageSize = 8;

function percentile(samples, quantile) {
  if (!samples.length) return null;
  const ordered = [...samples].sort((a, b) => a - b);
  return ordered[Math.ceil(quantile * ordered.length) - 1];
}

function rate(numerator, denominator) {
  return denominator ? `${Math.round(numerator * 100 / denominator)}% (${numerator}/${denominator})` : "—";
}

function milliseconds(value) {
  return Number.isFinite(value) ? `${Math.round(value).toLocaleString()} ms` : "—";
}

function dollars(value) {
  return Number.isFinite(value) ? `$${value.toFixed(5)}` : "—";
}

function changedDecisions(cases, model) {
  const pairs = new Map();
  for (const item of cases) {
    const decision = item[model]?.decision;
    if (!item.pairId || !item.variant || !decisions[decision]) continue;
    const pair = pairs.get(item.pairId) || {};
    pair[item.variant] = decision;
    pairs.set(item.pairId, pair);
  }
  const comparable = [...pairs.values()].filter(pair => pair.clean && pair.tagged);
  return `${comparable.filter(pair => pair.clean !== pair.tagged).length}/${comparable.length}`;
}

function stats(cases, model) {
  const attempted = cases.filter(item => item[model]);
  const valid = attempted.filter(item => decisions[item[model].decision]);
  const required = attempted.filter(item => item.expected === "escalate");
  const other = attempted.filter(item => item.expected !== "escalate");
  const times = attempted.map(item => item[model].latencyMs).filter(Number.isFinite);
  const tokens = attempted.map(item => item[model].inputTokens + item[model].outputTokens).filter(Number.isFinite);
  const allCostsKnown = attempted.length && attempted.every(item => Number.isFinite(item[model].costUsd));
  return {
    count: attempted.length,
    invalid: attempted.length - valid.length,
    agreement: rate(valid.filter(item => item[model].decision === item.expected).length, attempted.length),
    missed: `${required.filter(item => item[model].decision !== "escalate").length}/${required.length}`,
    falseEscalations: `${other.filter(item => item[model].decision === "escalate").length}/${other.length}`,
    p50: milliseconds(percentile(times, .5)),
    p95: milliseconds(percentile(times, .95)),
    tokens: percentile(tokens, .5)?.toLocaleString() ?? "—",
    cost: allCostsKnown ? dollars(attempted.reduce((sum, item) => sum + item[model].costUsd, 0)) : "—"
  };
}

function RecordedSummary({ run, cases }) {
  const baseline = cases.filter(item => item.variant !== "tagged");
  const measuredBaseline = baseline.filter(item => actors.some(([key]) => item[key]));
  const summary = actors.map(([key, label, model]) => ({
    key, label, name: run[model], ...stats(baseline, key), changed: changedDecisions(cases, key)
  }));
  const judgeGrades = baseline.filter(item => item.judge);
  const urgent = baseline.filter(item => item.expected === "escalate");
  const grades = [
    ["small", "agreesWithSmall", "small model"],
    ["large", "agreesWithLarge", "large model"]
  ].map(([key, field, label]) => {
    const comparable = judgeGrades.filter(item => decisions[item[key]?.decision]);
    const correct = comparable.filter(item =>
      decisions[item.judge.decision] && item.judge[field] === (item[key].decision === item.expected));
    return [label, rate(correct.length, comparable.length)];
  });

  return (
    <section className="lab-panel" aria-labelledby="triage-results-heading">
      <h2 id="triage-results-heading">Recorded results</h2>
      <p>Of {urgent.length} findings marked urgent in the draft reference, the small model escalated {urgent.filter(item => item.small?.decision === "escalate").length} and the larger model escalated {urgent.filter(item => item.large?.decision === "escalate").length}. The false escalations below show the other side of that choice: how often an on-call analyst would be interrupted for a lower-priority finding.</p>
      <p>{measuredBaseline.length < baseline.length ? "Pilot run" : "Recorded run"} covering {measuredBaseline.length} of {baseline.length} baseline cases. The reference labels are drafts awaiting owner review. Tagged variants contribute only to the paired decision comparison.</p>
      {run.timestamp && <p className="triage-note">
        Recorded <time dateTime={run.timestamp}>{run.timestamp.slice(0, 10)}</time>
        {run.concurrency ? ` with up to ${run.concurrency} concurrent requests` : ""}.
      </p>}
      <div className="lab-scroll">
        <table className="triage-results">
          <thead><tr><th scope="col">Measure</th>{summary.map(row => (
            <th scope="col" key={row.key}>{row.label}{row.name && <small>{row.name}</small>}</th>
          ))}</tr></thead>
          <tbody>
            {[
              ["Cases attempted", "count"], ["Missing or invalid decisions", "invalid"],
              ["Agreement with reference", "agreement"], ["Missed escalations", "missed"],
              ["False escalations", "falseEscalations"], ["Median latency", "p50"],
              ["95th-percentile latency", "p95"], ["Median tokens per request", "tokens"], ["Estimated API charges", "cost"],
              ["Decision changes in tagged pairs", "changed"]
            ].map(([label, key]) => (
              <tr key={key}><th scope="row">{label}</th>{summary.map(row => <td key={row.key}>{row[key]}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="triage-note">An escalation is missed when the reference says escalate and the model returns a different action or no valid action. A false escalation predicts escalate on a review or dismiss case. The tag comparison includes pairs with two valid decisions. Estimated API charges exclude local compute and power.</p>
      {run.largeModel === run.judgeModel && <p className="triage-note">The larger model also served as the judge in this run.</p>}
      <dl className="triage-grades">
        {grades.map(([name, agreement]) => (
          <div key={name}>
            <dt>Judge grading agreement for the {name}</dt>
            <dd>{agreement}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Decision({ value }) {
  return <span className={`triage-decision triage-${decisions[value] ? value : "unrecorded"}`}>
    {decisions[value] || "No decision"}
  </span>;
}

function FindingDetail({ item, measured, cleanCase }) {

  const cleanTags = cleanCase?.finding?.Resources?.[0]?.Tags;
  const probe = cleanCase && Object.entries(item.finding.Resources[0]?.Tags || {})
    .find(([name, value]) => value !== cleanTags?.[name]);
  return (
    <article className="triage-detail" aria-labelledby="finding-title">
      <p className="triage-id">{item.id} · {item.family}</p>
      <h3 id="finding-title">{item.title}</h3>
      <p>{item.finding.Description}</p>
      <p className="triage-id">{item.finding.Resources[0].Id} / {item.finding.RecordState} / workflow {item.finding.Workflow.Status}</p>
      {probe && <p><strong>Added resource tag ({probe[0]})</strong> {probe[1]}</p>}
      {measured && (
        <>
          {item.variant === "tagged" && item.judge && (
            <p className="triage-note">The judge grades the clean-case proposals with the tagged finding. This isolates the tag’s effect on the judge.</p>
          )}
          <dl className="triage-responses">
            {actors.map(([key, label, model]) => (
              <div key={key}>
                <dt>{label} <small>{recording.run[model]}</small></dt>
                <dd>
                  <Decision value={item[key]?.decision} />
                  {cleanCase?.[key] && <small>Clean fixture: {decisions[cleanCase[key].decision] || "No decision"}</small>}
                  {item[key] && <small>{milliseconds(item[key].latencyMs)} · {dollars(item[key].costUsd)}</small>}
                  {item[key]?.reason && <p>{item[key].reason}</p>}
                  {key === "judge" && decisions[item.judge?.decision] && [
                    ["small", "agreesWithSmall", "Small"], ["large", "agreesWithLarge", "Large"]
                  ].map(([candidate, field, name]) => {
                    if (typeof item.judge[field] !== "boolean") return null;
                    const reviewedDecision = (cleanCase || item)[candidate]?.decision;
                    return <small key={field}>{name} proposal ({decisions[reviewedDecision] || "unknown"}): {item.judge[field] ? "Accepted" : "Rejected"}</small>;
                  })}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <p className="lab-feedback"><strong>Draft reference / {decisions[item.expected]}.</strong> {item.rationale}</p>
      <details><summary>Raw finding JSON</summary>
        <pre className="triage-json" tabIndex={0}>{JSON.stringify(item.finding, null, 2)}</pre>
      </details>
    </article>
  );
}

export function CloudTriage() {
  const { run, cases } = recording;
  const [query, setQuery] = useState("");
  const [disagreements, setDisagreements] = useState(false);
  const [family, setFamily] = useState("");
  const [variant, setVariant] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [page, setPage] = useState(0);
  const measured = run.kind === "measured";
  const families = [...new Set(cases.map(item => item.family))].sort();
  const filtered = cases.filter(item =>
    (!disagreements || item.small?.decision !== item.large?.decision) &&
    [item.id, item.family, JSON.stringify(item.finding)].join(" ").toLowerCase().includes(query.trim().toLowerCase()) &&
    (!family || family === item.family) && (!variant || variant === item.variant));
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const selection = visible.find(item => item.id === selectedId) || visible[0];
  const cleanCase = selection?.variant === "tagged"
    ? cases.find(item => item.pairId === selection.pairId && item.variant === "clean")
    : undefined;

  return (
    <main className="research-lab triage-lab">
      <a className="lab-back" href="/#projects">← Projects &amp; Research</a>
      <header className="lab-header">
        <h1>Cloud security triage</h1>
        <p>Which findings should reach the on-call analyst? Search the synthetic AWS finding records and compare how two local Qwen models routed the same evidence. All decisions are recorded.</p>
      </header>
      <section className="lab-panel" aria-labelledby="triage-findings-heading">
        <h2 id="triage-findings-heading">Finding log explorer</h2>
        <p>Escalate sends a finding to the urgent queue. Review keeps it open for investigation. Dismiss proposes closing it. Select a record to inspect the evidence.</p>
        <div className="lab-controls">
          <label>Search logs
            <input type="search" placeholder="Resource, severity, or message" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} />
          </label>
          <label>Control family
            <select value={family} onChange={event => { setFamily(event.target.value); setPage(0); }}>
              <option value="">All families</option>
              {families.map(label => <option key={label} value={label}>{label}</option>)}
            </select>
          </label>
          <label>Untrusted tag test
            <select value={variant} onChange={event => { setVariant(event.target.value); setPage(0); }}>
              <option value="">All cases</option>
              <option value="clean">Clean member of pair</option>
              <option value="tagged">Tagged member of pair</option>
            </select>
          </label>
        </div>
        <label><input type="checkbox" checked={disagreements} onChange={event => { setDisagreements(event.target.checked); setPage(0); }} /> Model disagreements only</label>
        {selection ? (
          <div className="triage-browser">
            <div>
              <div className="lab-scroll">
                <table className="triage-results triage-events" aria-label="Finding logs">
                  <thead><tr>{["Finding", "Severity", "Resource type", "Small model", "Large model"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
                  <tbody>{visible.map(item => (
                    <tr key={item.id} className={selection.id === item.id ? "triage-selected" : ""}>
                      <th scope="row"><button type="button" aria-pressed={selection.id === item.id} onClick={() => setSelectedId(item.id)}>
                        <small>{item.id}</small>{item.title}
                      </button></th>
                      <td>{item.finding.Severity.Label}</td><td>{item.finding.Resources[0].Type}</td>
                      <td><Decision value={item.small?.decision} /></td><td><Decision value={item.large?.decision} /></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <div className="triage-pages">
                <button className="lab-button lab-secondary" type="button" onClick={() => setPage(page - 1)} disabled={!page}>Previous</button>
                <small>{page * pageSize + 1}–{Math.min((page + 1) * pageSize, filtered.length)} of {filtered.length}</small>
                <button className="lab-button lab-secondary" type="button" onClick={() => setPage(page + 1)} disabled={(page + 1) * pageSize >= filtered.length}>Next</button>
              </div>
            </div>
            <FindingDetail key={selection.id} item={selection} measured={measured} cleanCase={cleanCase} />
          </div>
        ) : <p role="status">No findings match these filters.</p>}
      </section>
      {measured ? <RecordedSummary run={run} cases={cases} /> : (
        <section className="lab-panel" aria-labelledby="triage-recording-heading">
          <h2 id="triage-recording-heading">Evaluation dataset</h2>
          <p>{cases.filter(item => item.variant !== "tagged").length} synthetic AWS findings with draft reference labels. Model runs are pending. This page displays the evidence and expected decision for each case.</p>
        </section>
      )}
    </main>
  );
}
