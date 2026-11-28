const { MongoClient } = require("mongodb");
const { readFile } = require("node:fs/promises");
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
    cached = collection().findOne({ _id: "active" }, { projection: { definitions: 1, extensions: 1 } }).then(doc => {
      if (!doc) throw new Error("Catalog has not been imported");
      return { definitions: doc.definitions, extensions: doc.extensions || "{}" };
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
  await collection().updateOne({ _id: "active" }, { $set: update }, { upsert: true });
  const saved = await loadCatalog();
  console.log("Verified technologies:", Object.keys(JSON.parse(saved.definitions)).length,
    "customized technologies:", Object.keys(JSON.parse(saved.extensions)).length);
}
if (require.main === module) importCatalog().catch(error => {
  console.error("Catalog import failed:", error.name, error.code || "");
  process.exitCode = 1;
}).finally(() => client?.close());
module.exports = { loadCatalog };
