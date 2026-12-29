// Preview the static frontend with the same deep links as the deployed site.
const express = require("express");
const { existsSync } = require("node:fs");
const { resolve } = require("node:path");
const { rewrites } = require("../vercel.json");

const build = resolve(__dirname, "../build");
if (!existsSync(resolve(build, "index.html"))) {
  throw new Error("Run npm run build before starting the preview.");
}

const app = express();
app.use(express.static(build));
for (const { source, destination } of rewrites) {
  // Vercel's named wildcard also matches the section root, e.g. /blogs.
  const wildcard = /\/:\w+\*$/;
  const paths = wildcard.test(source)
    ? [source.replace(wildcard, ""), source.replace(wildcard, "/*")]
    : source;
  app.get(paths, (req, res) => res.sendFile(destination, { root: build }));
}

if (require.main === module) {
  const ports = process.argv.slice(2);
  for (const port of ports.length ? ports : ["58067"]) {
    app.listen(Number(port), "127.0.0.1", () => {
      console.log(`Portfolio preview at http://127.0.0.1:${port}/#projects`);
    });
  }
}

module.exports = app;
