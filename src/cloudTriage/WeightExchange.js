import { Fragment, useState } from "react";
import { Bank, Hospital, Cloud, Diagram3, ArrowUpShort } from "react-bootstrap-icons";
import { rounds, teams, weightLabel } from "./federation";

const icons = [Bank, Hospital, Cloud];
const count = value => value.toLocaleString("en-US");
const fixed = value => value.toFixed(6);
const weightId = index => "W" + String(index).padStart(2, "0");

function change(value) {
  if (value === 0) return "Unchanged";
  return (value > 0 ? "+" : "−") + Math.abs(value).toFixed(6);
}

function Heatmap({ weights, before, changes, selected, onSelect, name }) {
  return <div className="fl-map" role="group" aria-label={name + " weights"}>
    {Array.from(weights, (value, index) => {
      const delta = value - before[index];
      const tile = changes ? delta : value;
      const label = [weightId(index), weightLabel(index), fixed(value), change(delta)].join(" · ");
      return <button key={index} type="button" tabIndex={-1}
        title={label} aria-label={name + " " + label} aria-pressed={selected === index}
        style={{ "--tile": tile < 0 ? "var(--negative)" : "var(--positive)",
          "--strength": tile === 0 ? 0 : .12 + .88 * Math.tanh(Math.abs(tile) * (changes ? 24 : 2)) }}
        onClick={() => onSelect(index)} />;
    })}
  </div>;
}

function WeightTable({ frame, selected, onSelect }) {
  const [expanded, setExpanded] = useState(false);
  return <details className="fl-weights" onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>Inspect all {frame.global.length} weights</summary>
    {expanded && <div className="fl-scroll">
      <table>
        <thead><tr>
          <th>Weight</th><th>Start</th>
          {teams.map(name => <th key={name}>{name}</th>)}
          <th>Global</th>
        </tr></thead>
        <tbody>{Array.from(frame.global, (value, index) =>
          <tr key={index} data-selected={selected === index}>
            <th scope="row"><button onClick={() => onSelect(index)}>
              {weightId(index)} · {weightLabel(index)}
            </button></th>
            <td>{frame.before[index].toFixed(9)}</td>
            {frame.updates.map((weights, i) => <td key={i}>{weights[index].toFixed(9)}</td>)}
            <td>{value.toFixed(9)}</td>
          </tr>
        )}</tbody>
      </table>
    </div>}
  </details>;
}

export function WeightExchange({ engine, frame, round, selected, onSelect }) {
  const [changes, setChanges] = useState(false);
  const { sizes } = engine.config;
  const start = frame.before[selected];
  const result = frame.global[selected];
  return <>
    <div className="fl-trace">
      <label>Trace a weight
        <select value={selected} onChange={event => onSelect(Number(event.target.value))}>
          {Array.from(frame.global, (_, i) =>
            <option key={i} value={i}>{weightId(i)} · {weightLabel(i)}</option>
          )}
        </select>
      </label>
      <div>Shared starting value <strong>{fixed(start)}</strong></div>
    </div>
    <div className="fl-nodes">
      {teams.map((name, i) => {
        const Icon = icons[i];
        const weights = frame.updates[i];
        return <section className="fl-node" key={name} aria-label={name + " update"}>
          <div className="fl-line">
            <h3><Icon aria-hidden="true" /> {name}</h3>
            <span>{(100 * sizes[i] / engine.total).toFixed(2)}% share</span>
          </div>
          <small>{count(sizes[i])} cases · {count(engine.counts[i][0])} IAM</small>
          <div className="fl-local-value">
            <strong>{fixed(weights[selected])}</strong>
            <span>{change(weights[selected] - start)}</span>
          </div>
          <Heatmap weights={weights} before={frame.before} changes={changes} selected={selected} onSelect={onSelect} name={name} />
        </section>;
      })}
    </div>
    <div className="fl-branches" aria-hidden="true">
      {teams.map(name => <span key={name}><i /></span>)}
    </div>
    <div className="fl-average">
      <div className="fl-line">
        <h3><Diagram3 aria-hidden="true" /> FedAvg · {weightId(selected)}</h3>
        <span>Multiply each weight by its case count, then divide the sum by all {count(engine.total)} cases.</span>
      </div>
      <div className="fl-equation">
        <div className="fl-fraction">
          <div>{frame.updates.map((weights, i) => (
            <Fragment key={i}>
              {i > 0 && <span> + </span>}
              <b><small>{teams[i]}</small>{count(sizes[i])} × {weights[selected] < 0 ? "(" + fixed(weights[selected]) + ")" : fixed(weights[selected])}</b>
            </Fragment>
          ))}</div>
          <div>{count(engine.total)}</div>
        </div>
        <div className="fl-answer"><small>New global weight</small>≈ <strong>{fixed(result)}</strong></div>
      </div>
      <div className="fl-return">
        <ArrowUpShort aria-hidden="true" /> Global change {change(result - start)}.{" "}
        {round < rounds ? "All three teams start round " + (round + 1) + " with these 85 averaged weights." :
          "These 85 averaged weights form the final global model."}
      </div>
    </div>
    <div className="fl-legend">
      <label><input type="checkbox" checked={changes} onChange={event => setChanges(event.target.checked)} /> Colour tiles by local change</label>
      <span><i /> {changes ? "Decrease" : "Negative"} <i /> {changes ? "Increase" : "Positive"} · Select any tile to trace it</span>
    </div>
    <WeightTable frame={frame} selected={selected} onSelect={onSelect} />
  </>;
}
