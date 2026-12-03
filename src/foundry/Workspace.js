import { useState } from "react";
import { ArrowRight, Download, FileEarmarkText, PlusCircle } from "react-bootstrap-icons";
import { catalog, defaults, rowsFor, scenarioFields } from "./patients";
import { bundle, checkBundle, csv, download } from "./records";

export function Factory({ onCreate, busy }) {
  const [form, setForm] = useState(defaults);
  const [scenario, setScenario] = useState("");
  const update = changes => setForm({ ...form, ...changes });
  const invalid = Number(form.min) > Number(form.max) || Number(form.months) < form.visits - 1 || !form.codes.length;
  function number(label, field, min, max) {
    return <label>{label}<input type="number" required min={min} max={max} value={form[field]}
      onChange={event => update({ [field]: event.target.value })} /></label>;
  }
  return <form className="ff-grid" onSubmit={event => {
    event.preventDefault();
    if (invalid) return;
    const config = { ...form };
    for (const key of ["min", "max", "count", "visits", "months"]) config[key] = Number(form[key]);
    onCreate(config);
  }}>
    <section className="ff-card">
      <h2>Patient factory</h2>
      <p>Build fictional outpatient histories from six clinical templates.</p>
      <label>Describe a scenario (optional)
        <textarea rows={3} maxLength={500} value={scenario} onChange={event => setScenario(event.target.value)}
          placeholder="Generate 10 patients aged 40–65 with diabetes and hypertension. Include three visits over six months." />
      </label>
      <button type="button" disabled={!scenario.trim()} onClick={() => setForm(scenarioFields(scenario))}>Fill from description</button>
      <p>This demo matches keywords and numbers locally. It skips conditions and allergies outside the six listed codes. Check the selected facts before generating.</p>
      <div className="ff-fields">
        {number("Patients (1–100)", "count", 1, 100)}
        <label>Gender<select value={form.gender} onChange={event => update({ gender: event.target.value })}>
          <option value="female">Female</option><option value="male">Male</option><option value="mixed">Mixed</option>
        </select></label>
        {number("Minimum age", "min", 18, 95)}
        {number("Maximum age", "max", 18, 95)}
        {number("Visits per patient", "visits", 1, 6)}
        {number("History in months", "months", 1, 24)}
      </div>
      <button type="button" onClick={() => setForm({ ...defaults, count: 20, min: 35, max: 75, gender: "mixed", vary: true, codes: Object.keys(catalog) })}>Try a mixed cohort of 20</button>
    </section>
    <section className="ff-card">
      <h2>Reference chart</h2>
      <p>Choose which conditions and allergies the generator can include.</p>
      {Object.entries(catalog).map(([code, item]) => <label className="ff-check" key={code}>
        <input type="checkbox" checked={form.codes.includes(code)} onChange={event => update({
          codes: event.target.checked ? [...form.codes, code] : form.codes.filter(value => value !== code)
        })} />{item.label} <code>{code}</code>
      </label>)}
      <label className="ff-check"><input type="checkbox" checked={form.vary}
        onChange={event => update({ vary: event.target.checked })} />Vary the selected facts across patients</label>
      {invalid && <p role="alert">Select a fact, order the ages and allow at least one month between visits.</p>}
      <p>Generating replaces this session’s cohort, edits and scores. Export anything you want to keep.</p>
      <button className="primary" disabled={busy || invalid}><PlusCircle /> Generate {form.count * form.visits} visits</button>
    </section>
  </form>;
}

export function Explorer({ patient, visit, selectVisit, openStudio }) {
  return <div className="ff-grid">
    <section className="ff-card">
      <small>Fictional patient · {patient.id}</small>
      <h2>{patient.name}</h2>
      <p>Age {patient.age} · {patient.gender} · Born {patient.birthDate}</p>
      <h3>Chart history</h3>
      {patient.codes.map(code => <div className="ff-line" key={code}>{catalog[code].label}<code>{code}</code></div>)}
      <h3>Medication list</h3>
      <p>{patient.codes.map(code => catalog[code].drug).filter(Boolean).join(", ") || "None recorded"}</p>
    </section>
    <section className="ff-card">
      <h2>Encounter timeline</h2>
      {patient.visits.map((item, index) => <button className="ff-visit" key={item.id} aria-pressed={visit.id === item.id}
        onClick={() => selectVisit(index)}>{item.date} · Glucose {item.glucose} mg/dL</button>)}
      <p className="ff-note">{visit.note}</p>
      <button className="primary" onClick={openStudio}>Code this visit <ArrowRight /></button>
    </section>
  </div>;
}

export function Inspector({ patients, patient }) {
  const [all, setAll] = useState(false);
  const [filter, setFilter] = useState("Patient");
  const selected = all ? patients : [patient];
  const data = bundle(selected);
  const errors = checkBundle(data);
  const rows = rowsFor(selected);
  const types = [...new Set(data.entry.map(entry => entry.resource.resourceType))];
  const name = all ? "cohort" : patient.id;
  const json = value => JSON.stringify(value, null, 2);
  const shown = types.includes(filter) ? filter : "Patient";
  return <div className="ff-grid">
    <section className="ff-card">
      <h2>FHIR R4 inspector</h2>
      <label>Export scope<select value={all ? "all" : "one"} onChange={event => setAll(event.target.value === "all")}>
        <option value="one">{patient.name}</option><option value="all">Entire cohort</option>
      </select></label>
      <h3>{data.entry.length} resources · {rows.length} visits</h3>
      <p>{errors.length ? errors.join(". ") : "Resource identities, unique URLs, note content and internal links passed local checks."}</p>
      <p>These checks cover the generated collection. Full FHIR profile and terminology validation requires an external validator.</p>
      <p>Exports include current note edits and original chart labels. Use fictional data only.</p>
      <div className="ff-actions">
        <button className="primary" disabled={!!errors.length} onClick={() => download(name + ".json", json(data), "application/fhir+json")}><Download /> FHIR JSON</button>
        <button onClick={() => download(name + ".csv", csv([["patient","visit","date","note","reference_codes"],
          ...rows.map(row => [row.patient,row.id,row.date,row.note,row.expected.join("|")])]), "text/csv")}>Visit CSV</button>
        <button onClick={() => download(name + ".txt", rows.map(row => row.id + " · " + row.date + "\n" + row.note).join("\n\n"), "text/plain")}><FileEarmarkText /> Notes</button>
      </div>
    </section>
    <section className="ff-card">
      <label>Resource type<select value={shown} onChange={event => setFilter(event.target.value)}>
        {types.map(type => <option key={type}>{type}</option>)}
      </select></label>
      <pre>{json(data.entry.filter(entry => entry.resource.resourceType === shown).map(entry => entry.resource))}</pre>
    </section>
  </div>;
}
