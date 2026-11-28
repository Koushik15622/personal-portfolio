const { MongoClient } = require("mongodb");
const { readFile } = require("node:fs/promises");
const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const revision = "471c2fb0b093973c098bd1855b89c8cde4997479";
let client;
let cached;
let expires = 0;

function collection() {
  if (!process.env.MONGODB_URI) throw new Error("Database not configured");
  client ??= new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  return client.db(process.env.MONGODB_DB || "portfolio").collection("technology_catalog");
}

async function loadCatalog() {
  if (!cached || Date.now() >= expires) {
    expires = Date.now() + 60000;
    const catalog = collection();
    cached = catalog.findOne({ _id: "active" }, { projection: { catalogVersion: 1, technologyCount: 1, extensions: 1 } }).then(async doc => {
      if (!doc) throw new Error("Catalog has not been imported");
      let definitions;
      if (doc.catalogVersion) {
        const rows = await catalog.find({ catalogVersion: doc.catalogVersion, kind: "technology" },
          { projection: { name: 1, definition: 1, _id: 0 } }).toArray();
        if (rows.length !== doc.technologyCount) throw new Error("Incomplete catalog");
        definitions = JSON.stringify(Object.fromEntries(rows.map(row => [row.name, row.definition])));
      } else {
        definitions = (await catalog.findOne({ _id: "active" }, { projection: { definitions: 1 } })).definitions;
      }
      return { definitions, extensions: doc.extensions || "{}" };
    }).catch(error => { cached = undefined; throw error; });
  }
  return cached;
}

async function download(path) {
  const response = await fetch("https://raw.githubusercontent.com/ahrefs/Wappalyzer/" + revision + "/" + path,
    { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error("Download failed for " + path);
  return response.text();
}

async function importCatalog() {
  require("dotenv").config({ path: require("node:path").join(__dirname, ".env") });
  if (process.env.BACKEND_DNS_SERVERS) require("node:dns").setServers(process.env.BACKEND_DNS_SERVERS.split(",").map(s => s.trim()));
  const definitions = {};
  const letters = "_abcdefghijklmnopqrstuvwxyz";
  for (let i = 0; i < letters.length; i += 4) {
    const shards = await Promise.all([...letters.slice(i, i + 4)].map(letter => download("src/technologies/" + letter + ".json")));
    for (const shard of shards) Object.assign(definitions, JSON.parse(shard));
  }
  if (Object.keys(definitions).length !== 3931) throw new Error("Incomplete pinned catalog");
  const [categories, license] = await Promise.all([download("src/categories.json"), download("LICENSE")]);
  const update = { revision, source: "https://github.com/ahrefs/Wappalyzer", license, categories,
    definitions: JSON.stringify(definitions) };
  update.catalogVersion = createHash("sha256").update(update.definitions).digest("hex");
  update.technologyCount = Object.keys(definitions).length;
  if (process.argv[2]) {
    const extensions = JSON.parse(await readFile(process.argv[2], "utf8"));
    for (const [name, signals] of Object.entries(extensions)) {
      if (!name || !signals || typeof signals !== "object") throw new Error("Invalid extension");
      for (const patterns of Object.values(signals)) {
        for (const pattern of [].concat(patterns)) new RegExp(pattern, "i");
      }
    }
    update.extensions = JSON.stringify(extensions);
  }
  const catalog = collection();
  const entries = Object.entries(definitions);
  for (let i = 0; i < entries.length; i += 500) {
    await catalog.bulkWrite(entries.slice(i, i + 500).map(([name, definition]) => ({
      replaceOne: {
        filter: { _id: update.catalogVersion + ":" + name },
        replacement: { kind: "technology", catalogVersion: update.catalogVersion, name, definition },
        upsert: true
      }
    })), { ordered: false });
  }
  const stored = await catalog.find({ kind: "technology", catalogVersion: update.catalogVersion }).toArray();
  if (stored.length !== entries.length || stored.some(row => !isDeepStrictEqual(row.definition, definitions[row.name]))) {
    throw new Error("Stored definitions differ from upstream");
  }
  // Publish after verification. Keep the serialized snapshot readable by older deployments.
  await catalog.updateOne({ _id: "active" }, { $set: update }, { upsert: true });
  const saved = await loadCatalog();
  console.log("Verified technologies:", Object.keys(JSON.parse(saved.definitions)).length,
    "customized technologies:", Object.keys(JSON.parse(saved.extensions)).length);
}
if (require.main === module) importCatalog().catch(error => {
  console.error("Catalog import failed:", error.name, error.code || "");
  process.exitCode = 1;
}).finally(() => client?.close());
module.exports = { loadCatalog };
