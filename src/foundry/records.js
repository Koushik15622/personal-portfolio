import { catalog } from "./patients";

const base = "https://example.org/fhir/";
const icd = "http://hl7.org/fhir/sid/icd-10-cm";
const terminology = "http://terminology.hl7.org/CodeSystem/";
const concept = (system, code) => ({ coding: [{ system, code }] });
const reference = (type, id) => ({ reference: base + type + "/" + id });

function base64(text) {
  const bytes = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""));
}

function resources(patient) {
  const { id, name, gender, birthDate } = patient;
  const subject = reference("Patient", id);
  const records = [{ resourceType: "Patient", id, name: [{ text: name }], gender, birthDate }];
  for (const code of patient.codes) {
    const item = catalog[code];
    const key = id + "-" + code.replace(".", "-");
    const diagnosis = {
      text: item.label,
      coding: [{ system: icd, code }, { system: "http://snomed.info/sct", code: item.snomed }]
    };
    if (code === "Z88.0") {
      records.push({
        resourceType: "AllergyIntolerance", id: key, patient: subject, code: diagnosis,
        clinicalStatus: concept(terminology + "allergyintolerance-clinical", "active"),
        verificationStatus: concept(terminology + "allergyintolerance-verification", "confirmed")
      });
    } else {
      records.push({
        resourceType: "Condition", id: key, subject, code: diagnosis,
        clinicalStatus: concept(terminology + "condition-clinical", "active")
      });
    }
    if (item.drug) records.push({
      resourceType: "MedicationStatement", id: key, subject, status: "active",
      medicationCodeableConcept: { text: item.drug }
    });
  }
  for (const visit of patient.visits) {
    const encounter = reference("Encounter", visit.id);
    records.push({
      resourceType: "Encounter", id: visit.id, subject, status: "finished",
      class: { system: terminology + "v3-ActCode", code: "AMB" },
      period: { start: visit.date, end: visit.date }
    }, {
      resourceType: "Observation", id: visit.id, subject, encounter, status: "final",
      code: { ...concept("http://loinc.org", "2345-7"), text: "Serum glucose" },
      effectiveDateTime: visit.date,
      valueQuantity: { value: visit.glucose, unit: "mg/dL", system: "http://unitsofmeasure.org", code: "mg/dL" }
    }, {
      resourceType: "DocumentReference", id: visit.id, subject, status: "current",
      description: visit.note === visit.original ? "Synthetic visit note" : "Edited coding exercise. Chart labels are original.",
      context: { encounter: [encounter] },
      content: [{ attachment: { contentType: "text/plain; charset=utf-8", data: base64(visit.note) } }]
    });
  }
  return records;
}

export function bundle(patients) {
  return {
    resourceType: "Bundle", type: "collection",
    meta: { tag: [{ system: "https://example.org/dataset", code: "synthetic" }] },
    entry: patients.flatMap(resources).map(resource => ({
      fullUrl: base + resource.resourceType + "/" + resource.id, resource
    }))
  };
}

// Check the collection produced here. Full profile/terminology validation needs a FHIR validator.
export function checkBundle(data) {
  const errors = [];
  const urls = new Set(data.entry.map(entry => entry.fullUrl));
  if (urls.size !== data.entry.length) errors.push("Duplicate resource URLs");
  function checkLinks(value) {
    if (!value || typeof value !== "object") return;
    if (value.reference && !urls.has(value.reference)) errors.push("Missing target " + value.reference);
    Object.values(value).forEach(checkLinks);
  }
  for (const { resource } of data.entry) {
    if (!resource.id || !resource.resourceType) errors.push("Missing resource identity");
    if (resource.resourceType === "DocumentReference" && !resource.content[0].attachment.data) {
      errors.push("Empty note " + resource.id);
    }
    checkLinks(resource);
  }
  return errors;
}

export function csv(lines) {
  return lines.map(row => row.map(value => {
    const text = String(value);
    const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(",")).join("\r\n");
}

export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
