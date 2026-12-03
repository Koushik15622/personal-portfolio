import { TextEncoder } from "util";
import { fireEvent, render, screen } from "@testing-library/react";
import { Foundry } from "./Foundry";
import { defaults, generate, metrics, rowsFor, scenarioFields } from "./patients";
import { bundle, checkBundle, csv } from "./records";

test("interprets the example and exports linked visits with the original reference labels", () => {
  global.TextEncoder = TextEncoder;
  const config = scenarioFields("Generate a 52-year-old female with type 2 diabetes, hypertension and a penicillin allergy. Include three hospital visits over six months.");
  expect(config).toEqual(defaults);
  const patients = generate({ ...config, count: 100 });
  expect(rowsFor(patients)).toHaveLength(300);
  patients[0].visits[0].note = "Edited café note";
  const data = bundle(patients);
  expect(checkBundle(data)).toEqual([]);
  const doc = data.entry.find(entry => entry.resource.resourceType === "DocumentReference").resource;
  expect(Buffer.from(doc.content[0].attachment.data, "base64").toString()).toBe("Edited café note");
  expect(rowsFor(patients)[0].expected).toEqual(defaults.codes);
  doc.subject.reference = "missing";
  expect(checkBundle(data)).toContain("Missing target missing");
  expect(csv([['=1+2', 'a"b']])).toBe(`"'=1+2","a""b"`);
});

test("pools counts across visits and counts duplicate predictions once", () => {
  const rows = [{ id: "a", expected: ["I10", "Z88.0"] }, { id: "b", expected: ["I10"] }];
  const results = { a: { codes: [{ code: "I10" }, { code: "I10" }, { code: "E11.9" }] }, b: { codes: [] } };
  expect(metrics(rows, results)).toEqual({ correct: 1, missed: 2, extra: 1, precision: 0.5, recall: 1 / 3, f1: 0.4 });
});

test("sends only notes after opt-in, traces evidence and clears stale scores on edit", async () => {
  const previous = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ json: async () => ({ provider: "example.org", models: ["test-model"] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [{
      codes: [{ code: "I10", evidence: "Essential hypertension." }], review: ""
    }] }) });
  try {
    render(<Foundry />);
    fireEvent.click(screen.getByText("Code this visit"));
    await screen.findByText("test-model");
    fireEvent.change(screen.getByLabelText(/Coding engine/), { target: { value: "test-model" } });
    const run = screen.getByText("Run coding");
    expect(run).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Send fictional/));
    fireEvent.click(run);
    expect(await screen.findByText("Evidence for I10")).toBeInTheDocument();
    const note = screen.getByRole("textbox");
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({ model: "test-model", notes: [note.value] });
    fireEvent.change(note, { target: { value: "No current diagnoses." } });
    expect(screen.queryByText("Evidence for I10")).toBeNull();
    fireEvent.click(screen.getByText("Evaluation"));
    expect(screen.getByText(/0 of 3 visits shared/)).toBeInTheDocument();
  } finally {
    global.fetch = previous;
  }
});
