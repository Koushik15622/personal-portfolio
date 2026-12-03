import { useState } from "react";
import { ArrowRight, Download, PlayFill } from "react-bootstrap-icons";
import { catalog, compare, metrics } from "./patients";
import { csv, download } from "./records";

export const baseline = "Keyword rules";
const percent = value => value === null ? "—" : (100 * value).toFixed(1) + "%";

export function Controls({ models, provider, model, setModel, consent, setConsent, busy, run, count, batch, stop }) {
  return <div className="ff-controls">
    <label>Coding engine<select value={model} disabled={busy} onChange={event => setModel(event.target.value)}>
      <option>{baseline}</option>
      {models.map(name => <option key={name}>{name}</option>)}
    </select></label>
    {model === baseline
      ? <p>Local keyword matching. Select a configured model for AI coding.</p>
      : <label className="ff-check"><input type="checkbox" checked={consent} disabled={busy}
        onChange={event => setConsent(event.target.checked)} />Send fictional note text to {provider} for AI coding. Use synthetic data only.</label>}
    <button className="primary" disabled={busy || !count || (model !== baseline && !consent)} onClick={run}>
      <PlayFill />{batch ? (count ? "Code " + count + " remaining visits" : "All visits coded") : "Run coding"}
    </button>
    {busy && <button onClick={stop}>Stop</button>}
  </div>;
}

function Evidence({ note, quote }) {
  const start = quote ? note.indexOf(quote) : -1;
  if (start < 0) return <p className="ff-note">{note}</p>;
  return <p className="ff-note">{note.slice(0, start)}<mark>{quote}</mark>{note.slice(start + quote.length)}</p>;
}

export function Studio({ visit, expected, result, edit, busy, controls, evaluate }) {
  const [selected, setSelected] = useState("");
  const diff = result && compare(expected, result.codes);
  const active = result?.codes.find(item => item.code === selected) || result?.codes[0];
  return <div className="ff-grid">
    <section className="ff-card">
      <small>{visit.date} · {visit.id}</small>
      <h2>Clinical note</h2>
      <label>Fictional text only
        <textarea rows={8} maxLength={1600} value={visit.note} disabled={busy}
          onChange={event => edit(event.target.value)} />
      </label>
      <div className="ff-line"><span>{visit.note.length}/1,600 characters</span>
        <button disabled={busy || visit.note === visit.original} onClick={() => edit(visit.original)}>Restore note</button>
      </div>
      <p>Try removing a diagnosis or changing it to family history. Edits clear this visit’s predictions. The original chart stays fixed for comparison.</p>
      {controls}
    </section>
    <section className="ff-card">
      <small>ICD-10-CM · Six supported codes</small>
      <h2>Coding review</h2>
      {!result ? <p>Run coding to see suggested codes, supporting phrases and differences from the original chart.</p> : <>
        <p>{diff.correct.length} matched · {diff.missed.length} missed · {diff.extra.length} outside reference</p>
        {result.codes.map(item => <button key={item.code} className="ff-prediction" aria-pressed={active === item}
          onClick={() => setSelected(item.code)}>
          <code>{item.code}</code> {catalog[item.code].label}
          <span>{expected.includes(item.code) ? "Reference match" : "Outside reference · Review"}</span>
        </button>)}
        {!result.codes.length && <p>No supported codes returned.</p>}
        {diff.missed.map(code => <p className="ff-warning" key={code}>Missed · {code} {catalog[code].label}</p>)}
        {active && <><h3>Evidence for {active.code}</h3><Evidence note={visit.note} quote={active.evidence} /></>}
        {result.review && <p>Review note — {result.review}</p>}
        <button onClick={evaluate}>Compare scores <ArrowRight /></button>
      </>}
      <details><summary>Original reference labels</summary>
        {expected.map(code => <p key={code}>{code} · {catalog[code].label}</p>)}
      </details>
    </section>
  </div>;
}

export function Evaluation({ rows, runs, controls, inspect, history }) {
  const names = Object.keys(runs).filter(name => rows.some(row => runs[name][row.id]));
  const common = rows.filter(row => names.length && names.every(name => runs[name][row.id]));
  const reports = names.map(name => ({
    name, ...metrics(common, runs[name]),
    seconds: common.reduce((sum, row) => sum + runs[name][row.id].ms, 0) / 1000
  }));
  const details = names.flatMap(name => rows.filter(row => runs[name][row.id]).map(row => ({
    name, row, result: runs[name][row.id], ...compare(row.expected, runs[name][row.id].codes)
  })));
  function exportScores() {
    download("coding-review.csv", csv([
      ["engine","visit","matched","missed","outside_reference","predictions_and_evidence","review","edited","in_comparison","allocated_ms"],
      ...details.map(item => [item.name,item.row.id,item.correct.join("|"),item.missed.join("|"),item.extra.join("|"),
        JSON.stringify(item.result.codes),item.result.review,item.row.note !== item.row.original,common.includes(item.row),item.result.ms])
    ]), "text/csv");
  }
  return <>
    <section className="ff-card">
      <h2>Evaluation lab</h2>
      <p>Run one engine across the cohort, then switch engines and run again. Completed visits are skipped when you resume.</p>
      {controls}
      <h3>Comparison · {common.length} of {rows.length} visits shared by all tested engines</h3>
      <p>Scores pool code matches across those same visits. Edited notes keep their original chart labels, so a mismatch may reflect missing documentation. Batch time is divided evenly across visits.</p>
      {reports.length > 0 && <div className="ff-scroll"><table>
        <thead><tr>{["Engine","Coded","Precision","Recall","F1","Matched","Missed","Extra","Time"].map(title => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{reports.map(report => <tr key={report.name}>
          <th>{report.name}</th><td>{Object.keys(runs[report.name]).length}/{rows.length}</td>
          <td>{percent(report.precision)}</td><td>{percent(report.recall)}</td><td>{percent(report.f1)}</td>
          <td>{report.correct}</td><td>{report.missed}</td><td>{report.extra}</td><td>{report.seconds.toFixed(2)}s</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
    <section className="ff-card">
      <div className="ff-line"><h2>Visit results</h2>
        <button disabled={!details.length} onClick={exportScores}><Download /> Scores CSV</button>
      </div>
      <div className="ff-scroll">
        {!details.length && <p>Run an engine to populate the comparison.</p>}
        {details.map(item => <button className="ff-visit" key={item.name + item.row.id} onClick={() => inspect(item.name, item.row)}>
          {item.row.id} · {item.name} · {item.correct.length} matched · {item.missed.length} missed · {item.extra.length} extra →
        </button>)}
      </div>
      <details><summary>Session activity ({history.length})</summary>
        <ol>{history.map((event, index) => <li key={index}>{event}</li>)}</ol>
      </details>
    </section>
  </>;
}
