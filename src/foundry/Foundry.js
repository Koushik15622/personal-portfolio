import { useEffect, useRef, useState } from "react";
import { Activity, BarChart, Braces, Clipboard, People, Sliders } from "react-bootstrap-icons";
import { backendUrl } from "../backendUrl";
import { defaults, generate, localCodes, rowsFor } from "./patients";
import { Explorer, Factory, Inspector } from "./Workspace";
import { baseline, Controls, Evaluation, Studio } from "./Coding";
import "./foundry.css";

const pages = { Factory: Sliders, Patients: People, Coding: Clipboard, Evaluation: BarChart, Export: Braces };
const timestamp = message => new Date().toLocaleTimeString() + " · " + message;

async function codeBatch(model, rows, signal) {
  if (model === baseline) return rows.map(row => localCodes(row.note));
  const response = await fetch(backendUrl("/api/foundry/code"), {
    method: "POST", signal, cache: "no-store", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, notes: rows.map(row => row.note) })
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Coding failed. Retry this batch.");
  if (data.results?.length !== rows.length) throw Error("Incomplete batch. Please retry.");
  return data.results;
}

export function Foundry() {
  const [patients, setPatients] = useState(() => generate(defaults));
  const [page, setPage] = useState("Patients");
  const [patientIndex, setPatientIndex] = useState(0);
  const [visitIndex, setVisitIndex] = useState(0);
  const [service, setService] = useState({ models: [], provider: "" });
  const [model, setModel] = useState(baseline);
  const [consent, setConsent] = useState(false);
  const [runs, setRuns] = useState({});
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  const patient = patients[patientIndex];
  const visit = patient.visits[visitIndex];
  const rows = rowsFor(patients);
  const batch = page === "Evaluation";
  const targets = batch ? rows.filter(row => !runs[model]?.[row.id]) : [visit];

  useEffect(() => {
    const controller = new AbortController();
    fetch(backendUrl("/api/foundry/models"), { signal: controller.signal, cache: "no-store" })
      .then(response => response.json())
      .then(data => {
        if (!Array.isArray(data.models)) throw Error();
        setService(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setService({ models: [], provider: "", offline: true });
      });
    return () => {
      controller.abort();
      request.current?.abort();
    };
  }, []);

  function log(message) {
    const entry = timestamp(message);
    setHistory(previous => [entry, ...previous]);
  }

  function create(config) {
    setPatients(generate(config));
    setPatientIndex(0);
    setVisitIndex(0);
    setRuns({});
    setHistory([timestamp("Generated " + config.count + " synthetic patients")]);
    setStatus("");
    setConsent(false);
    setPage("Patients");
  }

  function edit(note) {
    if (visit.note === visit.original) log("Edited " + visit.id);
    if (note === visit.original) log("Restored " + visit.id);
    setPatients(patients.map(item => item !== patient ? item : {
      ...item, visits: item.visits.map(entry => entry === visit ? { ...entry, note } : entry)
    }));
    setRuns(previous => Object.fromEntries(Object.entries(previous).map(([name, results]) => {
      const next = { ...results };
      delete next[visit.id];
      return [name, next];
    })));
    setStatus("");
  }

  async function run() {
    if (request.current) return;
    if (targets.some(row => !row.note.trim())) {
      setStatus("Fill or restore empty notes before coding.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    const size = model === baseline ? targets.length : 4;
    try {
      for (let offset = 0; offset < targets.length; offset += size) {
        const group = targets.slice(offset, offset + size);
        setStatus(model + " · Coding visits " + (offset + 1) + "–" + (offset + group.length) + " of " + targets.length);
        const start = performance.now();
        const output = await codeBatch(model, group, controller.signal);
        if (controller.signal.aborted) throw Error("Stopped");
        const ms = (performance.now() - start) / group.length;
        const completed = Object.fromEntries(group.map((row, index) => [row.id, { ...output[index], ms }]));
        setRuns(previous => ({ ...previous, [model]: { ...previous[model], ...completed } }));
        log(model + " · Coded " + group[0].id + " through " + group[group.length - 1].id);
      }
      setStatus(model + " · Completed " + targets.length + " visit(s).");
    } catch (error) {
      const message = controller.signal.aborted ? "Stopped. Completed batches are available." : error.message;
      setStatus(message);
      log(model + " · " + message);
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  function inspect(name, row) {
    const index = patients.findIndex(item => item.id === row.patient);
    setPatientIndex(index);
    setVisitIndex(patients[index].visits.findIndex(item => item.id === row.id));
    setModel(name);
    setPage("Coding");
    setStatus("");
  }

  const controls = <>
    {service.offline && <p className="ff-warning">AI backend unavailable. Local coding works offline. Reload after reconnecting.</p>}
    {service.provider && !service.models.length && <p>Configure an AI model on the backend to enable live coding.</p>}
    <Controls {...{ ...service, model, setModel, consent, setConsent, busy, run, batch }}
      count={targets.length} stop={() => request.current?.abort()} />
    <p role="status">{status}</p>
  </>;

  return <main className="foundry container">
    <a href="/#projects">← All projects</a>
    <header>
      <div>
        <small><Activity /> Interactive demo · Synthetic health records</small>
        <h1>FHIR Foundry</h1>
        <p>Try AI medical coding on synthetic patient histories. This demo supports six ICD-10-CM codes, including one allergy, and keeps results in your browser until you refresh.</p>
        <a className="ff-enquiry" href="#full-product">Contact me about the full product ↓</a>
      </div>
      <div className="ff-stats">
        <span><b>{patients.length}</b>Patients</span>
        <span><b>{rows.length}</b>Visits</span>
        <span><b>{new Set(patients.flatMap(item => item.codes)).size}</b>Chart codes</span>
      </div>
    </header>
    <nav aria-label="Foundry workspace">
      {Object.entries(pages).map(([name, Icon]) => <button key={name} aria-pressed={page === name}
        onClick={() => { setPage(name); if (!busy) setStatus(""); }}><Icon /> {name}</button>)}
    </nav>
    {["Patients","Coding","Export"].includes(page) && <div className="ff-picker">
      <label>Patient<select value={patientIndex} onChange={event => {
        setPatientIndex(Number(event.target.value));
        setVisitIndex(0);
        setStatus("");
      }}>{patients.map((item, index) => <option value={index} key={item.id}>{item.id} · {item.name}</option>)}</select></label>
      {page === "Coding" && <label>Visit<select value={visitIndex} onChange={event => {
        setVisitIndex(Number(event.target.value));
        setStatus("");
      }}>{patient.visits.map((item, index) => <option value={index} key={item.id}>{item.date}</option>)}</select></label>}
      {page === "Patients" && <button onClick={() => setPage("Factory")}>Generate new patients</button>}
    </div>}
    {page === "Factory" && <Factory onCreate={create} busy={busy} />}
    {page === "Patients" && <Explorer {...{ patient, visit }} selectVisit={setVisitIndex} openStudio={() => setPage("Coding")} />}
    {page === "Coding" && <Studio key={visit.id + model} {...{ visit, edit, busy, controls }}
      expected={patient.codes} result={runs[model]?.[visit.id]} evaluate={() => setPage("Evaluation")} />}
    {batch && <Evaluation {...{ rows, runs, controls, inspect, history }} />}
    {page === "Export" && <Inspector {...{ patients, patient }} />}
    <section id="full-product" className="ff-card">
      <h2>Want FHIR Foundry for your team?</h2>
      <p>I can build a complete version around your workflow, with AI-generated patient scenarios, a searchable ICD-10-CM catalog and broader coverage of drug, food and environmental allergies.</p>
      <p>The full product can save datasets and evaluation history, flag unresolved medical terms, validate FHIR records against your profiles and score predictions against independently reviewed reference codes.</p>
      <a className="ff-enquiry" href="https://www.linkedin.com/in/koushik-pln-0b84911a4/" target="_blank" rel="noopener noreferrer">Contact me on LinkedIn ↗</a>
    </section>
    <p className="ff-foot">Use fictional data only. Codes are for evaluation. Export before refreshing to keep your work.</p>
  </main>;
}
