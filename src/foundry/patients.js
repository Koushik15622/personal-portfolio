// Reference labels are chosen before rendering the narrative. Coders see only text.
export const catalog = {
  "E11.9": { label: "Type 2 diabetes without complications", snomed: "44054006", drug: "Metformin", short: "Uncomplicated T2DM" },
  I10: { label: "Essential hypertension", snomed: "59621000", drug: "Amlodipine", short: "Primary HTN" },
  "Z88.0": { label: "Penicillin allergy status", snomed: "91936005", short: "Allergic to PCN" },
  "E78.5": { label: "Hyperlipidemia, unspecified", snomed: "55822004", drug: "Atorvastatin", short: "Hyperlipidemia" },
  "E03.9": { label: "Hypothyroidism, unspecified", snomed: "40930008", drug: "Levothyroxine", short: "Hypothyroidism" },
  "K21.9": { label: "Gastroesophageal reflux without esophagitis", snomed: "235595009", drug: "Omeprazole", short: "GERD without esophagitis" }
};

export const defaults = {
  count: 1, min: 52, max: 52, gender: "female", visits: 3, months: 6,
  codes: ["E11.9", "I10", "Z88.0"], vary: false
};

// A local shortcut for the supported template fields. The form shows every
// interpreted value for review before generating any records.
export function scenarioFields(description) {
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const text = description.toLowerCase().replace(/\b[a-z]+\b/g, word =>
    words.includes(word) ? String(words.indexOf(word)) : word);
  const ages = text.match(/\baged?\s+(\d+)(?:\s*(?:-|–|to)\s*(\d+))?/) ||
    text.match(/\b(\d+)[ -]year[ -]old/);
  const terms = {
    "E11.9": /diabet|t2dm/, I10: /hypertension|\bhtn\b/, "Z88.0": /penicillin|pcn/,
    "E78.5": /hyperlipidemia/, "E03.9": /hypothyroid/, "K21.9": /reflux|gerd/
  };
  return {
    count: Number(text.match(/\b(\d+)\s+(?:diabetic\s+)?patients?\b/)?.[1] || 1),
    min: Number(ages?.[1] || defaults.min),
    max: Number(ages?.[2] || ages?.[1] || defaults.max),
    gender: text.match(/\b(female|male|mixed)\b/)?.[1] || "mixed",
    visits: Number(text.match(/(\d+)\s+(?:hospital\s+)?visits?/)?.[1] || defaults.visits),
    months: Number(text.match(/(\d+)\s+months?/)?.[1] || defaults.months),
    codes: Object.keys(terms).filter(code => terms[code].test(text)),
    vary: /\b(?:vary|varied|different)\b/.test(text)
  };
}

const first = { female: ["Maya", "Elena", "Ada", "Nina", "Iris"], male: ["Leo", "Omar", "Sam", "Dev", "Noah"] };
const last = ["Rivera", "Shah", "Chen", "Brooks", "Silva", "Park", "Okafor"];
const choose = items => items[Math.floor(Math.random() * items.length)];
const isoDate = date => date.toISOString().slice(0, 10);

function monthsAgo(today, months) {
  const date = new Date(today);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - months);
  const end = new Date(date);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(today.getUTCDate(), end.getUTCDate()));
  return isoDate(date);
}

export function generate(config) {
  const today = new Date();
  return Array.from({ length: config.count }, (_, index) => {
    const age = Number(config.min) + Math.floor(Math.random() * (config.max - config.min + 1));
    const gender = config.gender === "mixed" ? choose(["female", "male"]) : config.gender;
    const name = choose(first[gender]) + " " + choose(last);
    const birthDate = monthsAgo(today, age * 12);
    const selected = config.vary ? config.codes.filter(() => Math.random() > 0.4) : config.codes;
    const codes = selected.length ? selected : [choose(config.codes)];
    const id = "P" + String(index + 1).padStart(3, "0");
    const visits = Array.from({ length: config.visits }, (_, number) => {
      const offset = config.visits === 1 ? 0 : Math.round(config.months * (config.visits - 1 - number) / (config.visits - 1));
      const date = monthsAgo(today, offset);
      const brief = (number + index) % 2 === 1;
      const history = codes.map(code => brief ? catalog[code].short : catalog[code].label).join(". ");
      const meds = codes.map(code => catalog[code].drug).filter(Boolean);
      const glucose = 80 + Math.floor(Math.random() * 40) + (codes.includes("E11.9") ? 32 : 0);
      const original = [
        number ? "Outpatient follow-up." : "Initial outpatient visit.",
        "Active history: " + history + ".",
        meds.length ? "Medication list: " + meds.join(", ") + "." : "",
        "Serum glucose " + glucose + " mg/dL."
      ].filter(Boolean).join("\n");
      return { id: id + "-V" + (number + 1), date, glucose, original, note: original };
    });
    return { id, name, gender, age, birthDate, codes, visits };
  });
}

export function rowsFor(patients) {
  return patients.flatMap(patient => patient.visits.map(visit => ({
    ...visit, patient: patient.id, expected: patient.codes
  })));
}

const patterns = {
  "E11.9": /\b(?:type 2 diabetes(?: without complications)?|T2DM)\b/i,
  I10: /\b(?:essential hypertension|primary hypertension|HTN)\b/i,
  "Z88.0": /\b(?:penicillin allergy(?: status)?|allergic to penicillin)\b/i,
  "E78.5": /\bhyperlipidemia\b/i,
  "E03.9": /\bhypothyroidism\b/i,
  "K21.9": /\b(?:gastroesophageal reflux without esophagitis|GERD)\b/i
};

export function localCodes(note) {
  const codes = [];
  for (const [code, pattern] of Object.entries(patterns)) {
    const evidence = note.match(pattern)?.[0];
    if (evidence) codes.push({ code, evidence });
  }
  return { codes, review: "Keyword baseline. Check negation, specificity and family history manually." };
}

export function compare(expected, predictions) {
  const actual = new Set(predictions.map(item => item.code));
  return {
    correct: expected.filter(code => actual.has(code)),
    missed: expected.filter(code => !actual.has(code)),
    extra: [...actual].filter(code => !expected.includes(code))
  };
}

export function metrics(rows, results) {
  let correct = 0, missed = 0, extra = 0;
  for (const row of rows) {
    const diff = compare(row.expected, results[row.id].codes);
    correct += diff.correct.length;
    missed += diff.missed.length;
    extra += diff.extra.length;
  }
  const ratio = (n, d) => d ? n / d : null;
  return {
    correct, missed, extra,
    precision: ratio(correct, correct + extra),
    recall: ratio(correct, correct + missed),
    f1: ratio(2 * correct, 2 * correct + missed + extra)
  };
}
