const express = require("express");
const { randomBytes, timingSafeEqual } = require("node:crypto");
const { MongoClient } = require("mongodb");

let client;
function posts() {
  client ??= new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  return client.db(process.env.MONGODB_DB || "portfolio").collection("blog_posts");
}

module.exports = function blogs(collection = posts, key = process.env.BLOG_PUBLISH_KEY) {
  const router = express.Router();
  const handle = fn => (req, res, next) => fn(req, res).catch(next);

  router.get("/", handle(async (req, res) => {
    const page = Number(req.query.page || 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) {
      return res.status(400).json({ error: "Invalid page." });
    }
    const rows = await collection().find({}, { projection: { body: 0 } })
      .sort({ publishedAt: -1, _id: -1 }).skip((page - 1) * 12).limit(13).toArray();
    res.json({ posts: rows.slice(0, 12), more: rows.length > 12 });
  }));

  router.get("/:slug", handle(async (req, res) => {
    const post = await collection().findOne({ _id: req.params.slug });
    if (!post) return res.status(404).json({ error: "Post not found." });
    res.json(post);
  }));

  router.post("/", handle(async (req, res) => {
    if (!key) return res.status(503).json({ error: "Publishing is not configured yet." });
    const expected = Buffer.from("Bearer " + key);
    const supplied = Buffer.from(req.get("authorization") || "");
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      return res.status(401).json({ error: "Check your publishing key." });
    }
    const post = {};
    for (const [field, limit] of Object.entries({ title: 160, author: 80, body: 40000 })) {
      const value = req.body?.[field];
      if (typeof value !== "string" || !value.trim() || value.length > limit) {
        return res.status(400).json({ error: "Enter a " + field + " of up to " + limit + " characters." });
      }
      post[field] = value.trim();
    }
    const slug = post.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 70).replace(/^-|-$/g, "");
    post._id = (slug || "post") + "-" + randomBytes(5).toString("hex");
    post.publishedAt = new Date();
    post.excerpt = post.body.length > 220 ? post.body.slice(0, 220) + "…" : post.body;
    post.minutes = Math.ceil(post.body.split(/\s+/).length / 200);
    await collection().insertOne(post);
    res.status(201).json({ path: "/blogs/" + post._id });
  }));

  router.use((error, req, res, next) => {
    res.locals.diagnostic = { component: "blogs", errorType: error.name };
    res.status(503).json({ error: "Blog storage is unavailable. Please try again later." });
  });
  return router;
};
