import { useState } from "react";
import { backendUrl } from "../backendUrl";

function SourceSection({ section }) {
  const isStack = section.id === "technology";
  const isHeader = value => /^(server|x-powered-by) header:/i.test(value);
  const headers = isStack ? section.values.filter(isHeader) : [];
  const values = isStack ? section.values.filter(value => !isHeader(value)) : section.values;
  return <article id={"source-" + section.id}>
    <h3>{section.label}</h3>
    {section.id === "certificates" && <p>{section.coverage} Wildcards describe certificate patterns. Host availability is unverified.</p>}
    {isStack && <p>{section.coverage || "Catalog matches from homepage markup, DNS, headers, cookie names and linked JavaScript."}</p>}
    {values.length ? <><ul>{values.map((value, index) => <li key={index}>{value}</li>)}</ul>
      {section.count > section.values.length && <p>Showing {section.values.length} of {section.count} records.</p>}</>
      : <p>{section.unavailable ? "Source unavailable for this lookup." : isStack ? "Frontend framework could not be identified from the inspected assets." : "No matching evidence returned."}</p>}
    {headers.length > 0 && <details open={values.length === 0}><summary>Server and delivery headers</summary><ul>{headers.map(header => <li key={header}>{header}</li>)}</ul></details>}
  </article>;
}

export function SiteInsights() {
  const [domain, setDomain] = useState("");
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setReport(null);
    setError("");
    try {
      const response = await fetch(backendUrl("/api/site-insights"), {
        method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain, ai })
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Lookup failed. Please try again.");
        return;
      }
      if (!Array.isArray(data.sections)) throw new Error("Invalid report");
      setReport(data);
    } catch {
      setError("Could not retrieve the report. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="shortener insights">
    <a href="/#projects">Back to projects</a>
    <h1>Website OSINT</h1>
    <p>Explore a domain’s public DNS, registration, certificate names and homepage technology signals.</p>
    <form onSubmit={submit}>
      <div className="short-field">
        <label htmlFor="insights-domain">Domain or website URL</label>
        <div className="insights-lookup">
          <input id="insights-domain" required maxLength={2048} autoComplete="off" autoCapitalize="none" spellCheck={false}
            placeholder="example.com" value={domain} onChange={e => setDomain(e.target.value)} disabled={busy} />
          <button className="vvd" disabled={busy}>{busy ? "Looking up…" : "Look up"}</button>
        </div>
      </div>
      <label className="insights-option"><input type="checkbox" checked={ai} disabled={busy}
        onChange={e => setAi(e.target.checked)} /> Send findings to the AI provider for a summary</label>
    </form>
    <small>Lookups contact external data providers. This app keeps the report only in this tab’s memory.</small>
    <p role="status">{busy ? "Requesting public records…" : error}</p>
    {report && <section aria-label="Website report">
      <div className="insights-heading">
        <h2>{report.domain}</h2>
        <button type="button" onClick={() => { setReport(null); setDomain(""); }}>Clear report</button>
      </div>
      {report.summary && <article><h3>AI summary</h3>
        {report.summary.status || <ul>{report.summary.findings.map((f, i) => <li key={i}>{f.text} <a href={"#source-" + f.source}>View evidence</a></li>)}</ul>}
      </article>}
      {report.sections.filter(s => ["certificates", "technology", "frameworkLookup", "linkedHosts"].includes(s.id)).map(s => <SourceSection key={s.id} section={s} />)}
      <details><summary>Registration and DNS records</summary>
        {report.sections.filter(s => !["certificates", "technology", "frameworkLookup", "linkedHosts"].includes(s.id)).map(s => <SourceSection key={s.id} section={s} />)}
      </details>
    </section>}
  </main>;
}
