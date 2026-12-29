import { fireEvent, render, screen } from "@testing-library/react";
import { Blogs } from "./Blogs";

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  window.history.replaceState({}, "", "/");
});

test("research appears alongside contributor posts and the editor", async () => {
  window.history.replaceState({}, "", "/blogs");
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ posts: [
    { _id: "guest", title: "Guest article", author: "Guest", publishedAt: "2026-12-01", minutes: 1 }
  ] }) });
  render(<Blogs />);
  expect(await screen.findByText("Guest article")).toHaveAttribute("href", "/blogs/guest");
  expect(screen.getByRole("link", { name: /sharing cloud logs/ })).toHaveAttribute("href", "/blogs/cloud-security-triage");
  expect(screen.getByText("Write a post")).toHaveAttribute("href", "/blogs/write");
});

test.each([
  ["cloud-security-triage", /sharing cloud logs/, /Federated averaging paper/, "https://proceedings.mlr.press/v54/mcmahan17a.html"]
])("research permalink %s works without the API and cites the study", (slug, title, source, url) => {
  window.history.replaceState({}, "", "/blogs/" + slug);
  global.fetch = jest.fn();
  render(<Blogs />);
  expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: source })).toHaveAttribute("href", url);
  expect(screen.getByRole("link", { name: "Open the demo" })).toHaveAttribute(
    "href", "/projects/cloud-triage"
  );
  expect(screen.getByRole("link", { name: /no Healthcare IAM history/ })).toHaveAttribute("href", "/projects/cloud-triage?scenario=iam");
  expect(screen.getByRole("link", { name: /earlier paging scenario/ })).toHaveAttribute("href", "/projects/cloud-triage?scenario=earlier");
  expect(global.fetch).not.toHaveBeenCalled();
});

test("preview renders text safely and failed publishing preserves the draft", async () => {
  window.history.replaceState({}, "", "/blogs/write");
  global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "Invalid key" }) });
  render(<Blogs />);
  const enter = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  enter("Title", "Draft");
  enter("Author name", "Writer");
  enter("Post", "## Results\n<img src=x>");
  enter("Publishing key", "wrong");
  fireEvent.click(screen.getByText("Preview"));
  expect(screen.getByRole("heading", { name: "Results" })).toBeInTheDocument();
  expect(screen.getByText("<img src=x>")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Keep writing"));
  fireEvent.click(screen.getByText("Publish post"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid key");
  expect(screen.getByLabelText("Title")).toHaveValue("Draft");
});
