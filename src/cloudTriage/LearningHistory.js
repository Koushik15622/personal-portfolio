import { useState } from "react";
import { rounds, weightLabel } from "./federation";

const metrics = {
  accuracy: { label: "Accuracy", format: value => (value * 100).toFixed(1) + "%" },
  loss: { label: "Log loss", format: value => value.toFixed(3) },
  misses: { label: "Missed urgent", format: String },
  falseAlarms: { label: "False alarms", format: String }
};

function Trend({ title, values, format, tickFormat = format, round, onSeek }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const y = value => max === min ? 50 : 100 * (max - value) / (max - min);
  const x = index => index * 100 / rounds;
  const points = values.map((value, i) => x(i) + "," + y(value));
  return <>
    <div className="fl-trend-value">
      <span>Initial {format(values[0])} → </span>
      <strong>{format(values[round])}</strong>
    </div>
    <div className="fl-plot" role="group" aria-label={title + " by round"}>
      {Array.from(new Set([min, max])).map(value =>
        <span key={value} className="fl-y-label" style={{ top: y(value) + "%" }}>{tickFormat(value)}</span>
      )}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points.join(" ")} opacity=".28" />
        <polyline points={points.slice(0, round + 1).join(" ")} />
      </svg>
      <span className="fl-marker" style={{ left: x(round) + "%" }} />
      {values.map((value, i) => {
        const label = title + " · " + (i ? "Round " + i : "Initial model") + " · " + format(value);
        return <button key={i} title={label} aria-label={label}
          style={{ left: x(i) + "%", top: y(value) + "%", opacity: i > round ? .35 : 1 }}
          aria-current={round === i} tabIndex={-1} disabled={i === 0}
          onClick={() => onSeek(i)} />;
      })}
    </div>
    <div className="fl-axis">
      <span>Start</span><span>5</span><span>10</span><span>15</span><span>{rounds}</span>
    </div>
  </>;
}

export function LearningHistory({ engine, selected, round, onSeek }) {
  const [metric, setMetric] = useState("accuracy");
  const { history, baseline } = engine;
  const scores = [baseline, ...history.map(frame => frame.metrics)];
  const current = scores[round];
  const previous = scores[round - 1];
  const weights = [history[0].before[selected], ...history.map(frame => frame.global[selected])];
  return <section className="fl-learning">
    <div className="fl-line">
      <h2>How the global model learns</h2>
      <span>Round {round} of {rounds}</span>
    </div>
    <p>Each round uses the same {current.count} unseen findings across all three teams. Select a point to inspect that round.</p>
    <div className="fl-charts">
      <div>
        <div className="fl-line">
          <h3>Global model</h3>
          <select aria-label="Global performance metric" value={metric} onChange={event => setMetric(event.target.value)}>
            {Object.entries(metrics).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
        </div>
        <Trend title={metrics[metric].label} values={scores.map(score => score[metric])}
          format={metrics[metric].format} round={round} onSeek={onSeek} />
      </div>
      <div>
        <div className="fl-line">
          <h3>Global W{String(selected).padStart(2, "0")}</h3><span>{weightLabel(selected)}</span>
        </div>
        <Trend title={weightLabel(selected)} values={weights}
          format={value => value.toFixed(6)} tickFormat={value => value.toFixed(3)} round={round} onSeek={onSeek} />
      </div>
    </div>
    <div className="fl-comparison">
      <strong>{round === 1 ? "Initial model" : "Round " + (round - 1)} → Round {round}</strong>
      {Object.entries(metrics).map(([key, item]) =>
        <span key={key}>{item.label} <b>{item.format(previous[key])} → {item.format(current[key])}</b></span>
      )}
    </div>
    <p>Log loss tracks how much probability the model gives the correct answers. It can fall before any decision crosses the 50% escalation threshold.</p>
  </section>;
}
