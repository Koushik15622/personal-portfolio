const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const blogs = require("./blogs");

test("only contributors publish, and readers can list and open the post", async t => {
  const rows = [];
  const store = {
    insertOne: post => rows.push(post),
    findOne: filter => rows.find(post => post._id === filter._id),
    find: (_, options) => ({
      sort() { return this; }, skip() { return this; }, limit() { return this; },
      toArray() {
        assert.equal(options.projection.body, 0);
        return rows.map(({ body, ...summary }) => summary);
      }
    })
  };
  const app = express().use(express.json(), blogs(() => store, "secret"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const post = { title: "First article", author: "Writer", body: "Hello world" };
  const publish = (key, value) => fetch(url, {
    method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify(value)
  });
  assert.equal((await publish("wrong", post)).status, 401);
  assert.equal((await publish("secret", { ...post, body: " " })).status, 400);
  assert.deepEqual(await (await fetch(url)).json(), { posts: [], more: false });
  const response = await publish("secret", post);
  assert.equal(response.status, 201);
  const { path } = await response.json();
  const { posts } = await (await fetch(url)).json();
  assert.equal(path, "/blogs/" + posts[0]._id);
  assert.equal(posts[0].author, post.author);
  assert.equal((await (await fetch(url + "/" + posts[0]._id)).json()).body, post.body);
  assert.equal((await fetch(url + "/missing")).status, 404);
});
