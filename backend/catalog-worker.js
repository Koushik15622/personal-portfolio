const { parentPort, workerData } = require("node:worker_threads");

function matchCatalog({ definitions, extensions }, items) {
  const matches = new Map();
  const technologies = JSON.parse(definitions);
  function inspect(name, rule, custom) {
    for (const field of Object.keys(items)) {
      const patterns = rule[field];
      if (!patterns) continue;
      const inputs = items[field];
      const keyed = !Array.isArray(inputs);
      for (const key of keyed ? Object.keys(patterns) : [""]) {
        const list = keyed ? inputs[key.toLowerCase()] : inputs;
        if (!Array.isArray(list) || !list.length) continue;
        const candidates = keyed ? patterns[key] : patterns;
        if (candidates == null) continue;
        for (const raw of [].concat(candidates)) {
          if (typeof raw !== "string") continue;
          const [source, ...attrs] = raw.split("\\;");
          if (attrs.some(x => x.startsWith("confidence:") && Number(x.slice(11)) < 50)) continue;
          let regex;
          try { regex = new RegExp(source, "i"); } catch { continue; }
          for (const value of list) {
            const match = regex.exec(value);
            if (!match) continue;
            const version = attrs.find(x => /^version:\\\d+$/.test(x));
            const number = version && match[Number(version.slice("version:\\".length))];
            const row = matches.get(name) || { signals: new Set(), version: "" };
            row.signals.add((custom ? "custom " : "") + field + (key ? "/" + key : ""));
            if (number && /^[\w.-]{1,24}$/.test(number)) row.version = number;
            matches.set(name, row);
            break;
          }
        }
      }
    }
  }
  for (const [name, rule] of Object.entries(JSON.parse(extensions))) inspect(name, rule, true);
  // The custom signatures see the full bounded samples. Limit input to general
  // upstream regexes so a minified application does not monopolize the worker.
  items.html = (items.html || []).map(html => html.slice(0, 12288));
  items.scripts = (items.scripts || []).map(script => script.slice(0, 8192));
  for (const [name, rule] of Object.entries(technologies)) {
    if (!rule.requires && !rule.requiresCategory) inspect(name, rule, false);
  }
  const pending = new Map(Object.entries(technologies).filter(([, rule]) => rule.requires || rule.requiresCategory));
  let previousSize;
  do {
    previousSize = matches.size;
    const categories = new Set([...matches.keys()].flatMap(name => technologies[name]?.cats || []));
    for (const [name, rule] of pending) {
      if (rule.requires && ![].concat(rule.requires).some(parent => matches.has(parent))) continue;
      if (rule.requiresCategory && ![].concat(rule.requiresCategory).some(id => categories.has(Number(id)))) continue;
      inspect(name, rule, false);
      pending.delete(name);
    }
  } while (matches.size > previousSize);
  return [...matches].map(([name, row]) => [name, row.version, [...row.signals].join(", ")].filter(Boolean).join(" · "));
}
if (parentPort) parentPort.postMessage(matchCatalog(workerData.catalog, workerData.items));
module.exports = { matchCatalog };
