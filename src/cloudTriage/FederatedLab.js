import { useEffect, useState } from "react";
import { ArrowRepeat, ChevronLeft, ChevronRight, PauseFill, PlayFill, Sliders } from "react-bootstrap-icons";
import { defaults, experiment, families, measure, measureControl, methods, rounds, teams } from "./federation";
import { WeightExchange } from "./WeightExchange";
import { LearningHistory } from "./LearningHistory";
import "./federated.css";

const percent = value => Math.round(value * 100) + "%";
const evidence = ["Excess privilege", "Public access", "Network reach"];

function Results({ data, config, round, initialFamily }) {
  const [team, setTeam] = useState(1);
  const [family, setFamily] = useState(initialFamily);
  const [index, setIndex] = useState(0);
  const rows = data[team].filter(row => family === -1 || row.family === family);
  const urgent = rows.filter(row => row.urgent).length;
  const scores = measure(rows);
  const difference = scores[0].misses - scores[2].misses;
  const cases = rows.filter(row => row.decisions.some(decision => decision !== row.decisions[0]));
  const selected = cases.length > 0 && cases[index % cases.length];
  return <section className="fl-results" id="results">
    <div className="fl-line">
      <h2>Who benefits?</h2>
      <div className="fl-filters">
        <select aria-label="Results for organisation" value={team} onChange={event => {
          setTeam(Number(event.target.value));
          setIndex(0);
        }}>{teams.map((name, i) => <option key={name} value={i}>{name}</option>)}</select>
        <select aria-label="Finding family" value={family} onChange={event => {
          setFamily(Number(event.target.value));
          setIndex(0);
        }}><option value="-1">All findings</option>
          {families.map((name, i) => <option key={name} value={i}>{name}</option>)}
        </select>
      </div>
    </div>
    <p>Sample {config.seed} · Round {round} of {rounds} · {teams[team]} pages at {rows[0].threshold.toFixed(2)} · {urgent} urgent and {rows.length - urgent} routine findings</p>
    <table aria-label="Triage on unseen findings">
      <thead><tr><th>Training</th><th>Accuracy</th><th>Missed urgent</th><th>False alarms</th></tr></thead>
      <tbody>{[...scores, measureControl(rows)].map(score => <tr key={score.method}>
        <th scope="row">{score.method}</th>
        <td><span className="fl-track"><span style={{ width: percent(score.accuracy) }} /></span>{percent(score.accuracy)}</td>
        <td>{score.misses}</td><td>{score.falseAlarms}</td>
      </tr>)}</tbody>
    </table>
    <p className="fl-summary">For {teams[team]}, federation missed {difference === 0 ? "the same number of urgent findings as local training" :
      Math.abs(difference) + (difference > 0 ? " fewer" : " more") + " urgent findings than local training"} with separate inputs. False alarms went from {scores[0].falseAlarms} to {scores[2].falseAlarms}.</p>
    <p className="fl-control-note"><strong>Could one team do this alone?</strong> The first four models learn separate weights for IAM, storage and network evidence. The last row trains locally with the same four inputs across categories. That works here because one rule labels every category. If you know the rule, applying it directly gives zero errors.</p>
    <div className="fl-line"><h2>Where the first four models differ</h2>
      {selected && <button onClick={() => setIndex((index + 1) % cases.length)}>Next case →</button>}</div>
    {selected ? <>
      <p>Case {index % cases.length + 1} of {cases.length} disagreements · {families[selected.family]} · {selected.production ? "Production" : "Development"} · {selected.exception ? "Verified exception" : "No exception"}</p>
      <p>{evidence[selected.family]} {percent(selected.exposure)} · Impact {percent(selected.impact)}. Policy says <strong>{selected.urgent ? "escalate" : "routine"}</strong> because risk {selected.risk.toFixed(4)} is {selected.urgent ? "at or above" : "below"} the {selected.threshold.toFixed(2)} threshold.</p>
      <div className="fl-decisions">{methods.map((name, i) => <div key={name}>{name}
        <strong>{selected.decisions[i] ? "Escalate" : "Routine"}</strong></div>)}</div>
    </> : <p>All four models agree on this selection.</p>}
  </section>;
}

function showRound(engine, round, playing = false) {
  // Seeking back only changes the view. Seeking ahead trains any missing rounds in order.
  while (engine.history.length < round) engine.step();
  return { engine, round, playing: playing && round < rounds };
}

function Settings({ engine, restart }) {
  const { config } = engine;
  function updateTeam(field, team, value) {
    const values = config[field].map((old, i) => i === team ? value : old);
    restart({ ...config, [field]: values });
  }

  return <div className="fl-settings">
    <div className="fl-line fl-controls">
      <label><input type="checkbox" checked={config.rare}
        onChange={event => restart({ ...config, rare: event.target.checked })} /> Exclude IAM from Healthcare history</label>
      <div>
        <button onClick={() => restart({ ...config, seed: config.seed + 1 })}>New sample · #{config.seed}</button>
        <button onClick={() => restart(defaults)}>Reset</button>
      </div>
    </div>
    <div className="fl-setup">
      {teams.map((name, i) => <fieldset key={name}>
        <legend>{name}</legend>
        <div className="fl-fields">
          <label>History<select aria-label={name + " history"} value={config.sizes[i]}
            onChange={event => updateTeam("sizes", i, Number(event.target.value))}>
            {[60, 120, 600, 1200, 2400].map(size => <option key={size} value={size}>{size} cases</option>)}
          </select></label>
          <label>Escalation<select aria-label={name + " escalation"} value={config.policies[i]}
            onChange={event => updateTeam("policies", i, Number(event.target.value))}>
            <option value="0">Standard</option><option value="-0.12">Earlier</option><option value="0.12">Later</option>
          </select></label>
        </div>
        <small>{engine.counts[i].map((count, j) => count + " " + families[j]).join(" · ")}</small>
      </fieldset>)}
    </div>
    <p>Changes restart training. Try setting Healthcare to Earlier to see what happens when its escalation policy differs from its partners’.</p>
  </div>;
}

export function FederatedLab() {
  const scenario = new URLSearchParams(window.location.search).get("scenario");
  const showResultsFirst = scenario === "iam" || scenario === "earlier";
  const [run, setRun] = useState(() => {
    const config = scenario === "earlier" ? { ...defaults, policies: [0, -.12, 0] } : defaults;
    return showRound(experiment(config), showResultsFirst ? rounds : 1, !showResultsFirst);
  });
  const [selected, setSelected] = useState(2);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { engine, round, playing } = run;
  const frame = engine.history[round - 1];
  const results = <Results data={frame.data} config={engine.config} round={round}
    initialFamily={scenario === "iam" ? 0 : -1} />;

  useEffect(() => {
    document.title = "Federated cloud security triage | Koushik";
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setRun(showRound(engine, round + 1, true)), 1100);
    return () => clearTimeout(timer);
  }, [engine, round, playing]);

  function restart(config) {
    setRun(showRound(experiment(config), 1, true));
  }

  function seek(target) {
    setRun(showRound(engine, target));
  }

  function togglePlayback() {
    if (round === rounds) restart(engine.config);
    else setRun({ ...run, playing: !playing });
  }

  return <main className="fl">
    <div className="fl-line fl-links"><a href="/#projects">← Projects</a><a href="/blogs/cloud-security-triage">Read the study ↗</a></div>
    <h1>Federated cloud security triage</h1>
    <p className="fl-intro">When should a cloud alert wake the on-call analyst? Three simulated teams learn from synthetic decisions in this browser. Compare missed pages and false alarms before trusting a shared model.</p>
    <nav className="fl-examples" aria-label="Explore the experiment">
      <a href="/projects/cloud-triage?scenario=iam">No IAM history</a>
      <a href="/projects/cloud-triage?scenario=earlier">Healthcare pages earlier</a>
      {showResultsFirst ? <a href="#training">Inspect training ↓</a> : <a href="#results">Live results ↓</a>}
    </nav>
    {showResultsFirst && results}
    <section id="training" className="fl-network" data-running={playing} aria-label="Training network">
      <div className="fl-playback">
        <h2>Round {round} <span>/ {rounds}</span></h2>
        <input aria-label="Training round" type="range" min="1" max={rounds} value={round}
          onChange={event => seek(Number(event.target.value))} />
        <div>
          <button aria-label="Previous round" disabled={round === 1} onClick={() => seek(round - 1)}><ChevronLeft /></button>
          <button className="fl-primary" onClick={togglePlayback}>
            {round === rounds ? <><ArrowRepeat /> Run again</> : playing ? <><PauseFill /> Pause</> : <><PlayFill /> Resume</>}
          </button>
          <button aria-label="Next round" disabled={round === rounds} onClick={() => seek(round + 1)}><ChevronRight /></button>
          <button aria-expanded={settingsOpen} aria-controls="fl-configuration" onClick={() => setSettingsOpen(!settingsOpen)}>
            <Sliders /> Settings
          </button>
        </div>
      </div>
      <div id="fl-configuration" hidden={!settingsOpen}><Settings engine={engine} restart={restart} /></div>
      <WeightExchange engine={engine} frame={frame} round={round} selected={selected} onSelect={setSelected} />
    </section>
    <LearningHistory engine={engine} selected={selected} round={round} onSeek={seek} />
    {!showResultsFirst && results}
    <details><summary>How training and scoring work</summary>
      <p>All three teams run in this browser. Local models see one team’s history. The centralised baseline pools the synthetic histories. In each federated round teams train on their own examples for four epochs, then the coordinator averages their 85 parameters in proportion to history size. Personalisation adds eight local epochs to a copy of the shared model.</p>
      <p>W00 is the output bias. Each of six hidden units has a bias, twelve inputs and a connection to the output. If a team has no IAM history, its IAM inputs stay at zero. Its IAM input weights keep their starting values until the next shared model arrives. Displayed weights are rounded after training.</p>
      <p>Each team gets 100 new examples per family. The policy score is 0.55 × exposure + 0.35 × impact + 0.15 for production − 0.42 for a verified exception. Escalation starts at 0.49, 0.61 or 0.73. Models see family-specific evidence and predict escalation at 50%. Labels and policy thresholds stay out of their inputs.</p>
      <p>The balanced test set gives each category equal weight. It cannot estimate how often a real team would be paged. This browser can inspect every team’s update. Keeping the raw history local alone gives no privacy guarantee.</p>
    </details>
  </main>;
}
