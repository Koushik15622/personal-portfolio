import { useEffect, useState } from "react";
import { ArrowRight, Pencil } from "react-bootstrap-icons";
import { researchPosts } from "./researchPosts";
import { backendUrl } from "../backendUrl";
import "./blogs.css";

async function request(path, options) {
  const response = await fetch(backendUrl("/api/blogs" + path), options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "Could not load the blog. Please try again.");
  return data;
}

function Byline({ post }) {
  return <p className="blog-meta">{post.author} · {post.publishedAt ? <time dateTime={post.publishedAt}>
    {new Date(post.publishedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
  </time> : "Research"} · {post.minutes} min read</p>;
}

function Body({ text }) {
  // Render only text nodes, including inside fenced code blocks.
  return text.split(/^`{3}[^\n]*$/m).map((block, i) => i % 2
    ? <pre key={i}><code>{block.replace(/^\r?\n/, "")}</code></pre>
    : block.split(/^(## .+)$/m).map((part, j) => j % 2
      ? <h2 key={j}>{part.slice(3)}</h2>
      : part.trim() && <div className="blog-prose" key={j}>{part.trim()}</div>));
}

function Editor() {
  const [draft, setDraft] = useState({ title: "", author: "", body: "" });
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = name => ({
    required: true, value: draft[name],
    onChange: e => setDraft({ ...draft, [name]: e.target.value })
  });

  async function publish(event) {
    event.preventDefault();
    const key = event.currentTarget.elements.publishKey.value.trim();
    setBusy(true);
    setError("");
    try {
      const result = await request("", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
        body: JSON.stringify(draft)
      });
      window.location.assign(result.path);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return <form onSubmit={publish}>
    <div className="blog-row">
      <h1>{preview ? "Preview" : "Write a post"}</h1>
      <button type="button" disabled={busy} onClick={() => setPreview(!preview)}>{preview ? "Keep writing" : "Preview"}</button>
    </div>
    {preview && <article><h2>{draft.title}</h2><p>{draft.author}</p><Body text={draft.body} /></article>}
    <fieldset disabled={busy || preview} hidden={preview}>
      <label>Title<input {...field("title")} maxLength={160} /></label>
      <label>Author name<input {...field("author")} maxLength={80} /></label>
      <label>Post<textarea {...field("body")} maxLength={40000} rows={12} aria-describedby="format" /></label>
      <small id="format">Use ## for section headings. Surround code with lines of three backticks.</small>
      <label>Publishing key<input type="password" name="publishKey" required autoComplete="off" /></label>
      <small>Ask the portfolio owner for a contributor key. Publishing makes your post public immediately.</small>
      {error && <p role="alert">{error}</p>}
      <button className="blog-action">{busy ? "Publishing…" : "Publish post"}</button>
    </fieldset>
  </form>;
}

function Entries({ posts }) {
  return posts.map(post => <article className="blog-entry" key={post._id}>
      <Byline post={post} />
      <h2><a href={"/blogs/" + post._id}>{post.title} <ArrowRight aria-hidden="true" /></a></h2>
      <p>{post.excerpt}</p>
    </article>);
}

function Archive({ data, page }) {
  return <>
    {page > 1 && !data.posts.length && <p>No more posts</p>}
    <Entries posts={data.posts} />
    <div className="blog-row">
      {page > 1 && <a href={"?page=" + (page - 1)}>Newer posts</a>}
      {data.more && <a href={"?page=" + (page + 1)}>Older posts</a>}
    </div>
  </>;
}

export function Blogs() {
  const slug = window.location.pathname.replace(/^\/blogs\/?/, "").replace(/\/$/, "");
  const page = Number(new URLSearchParams(window.location.search).get("page")) || 1;
  const research = researchPosts.find(post => post._id === slug);
  const [data, setData] = useState(research || null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (slug === "write" || research) return;
    const controller = new AbortController();
    request(slug ? "/" + encodeURIComponent(slug) : "?page=" + page, { signal: controller.signal })
      .then(setData).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [slug, page, research]);

  useEffect(() => {
    document.title = (data?.title || (slug === "write" ? "Write a post" : "Blogs")) + " | Koushik";
  }, [data, slug]);

  return <main className="blogs">
    {slug ? <a href="/blogs">← All posts</a> : <header className="blog-row">
      <div><span className="blog-kicker">Research &amp; writing</span><h1>Blogs</h1></div>
      <a className="blog-action" href="/blogs/write"><Pencil aria-hidden="true" /> Write a post</a>
    </header>}
    {!slug && page === 1 && <Entries posts={researchPosts} />}
    {slug === "write" ? <Editor /> : error ? <p role="alert">{slug ? error : "Additional posts are unavailable. Please try again later."}</p>
      : !data ? <p role="status">Loading…</p>
      : slug ? <article><h1>{data.title}</h1><Byline post={data} />
        {research?.demo && <a className="blog-action" href={research.demo}>Open the demo</a>}
        {research ? <div className="research-copy">{research.content}</div> : <Body text={data.body} />}
      </article>
      : <Archive data={data} page={page} />}
  </main>;
}
