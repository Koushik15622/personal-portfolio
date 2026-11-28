const { Worker } = require("node:worker_threads");
const { loadCatalog } = require("./catalog");

let active = 0;
async function matchFingerprints(items) {
  const catalog = await loadCatalog();
  if (active >= 3) throw new Error("Catalog matcher busy");
  const worker = new Worker(require.resolve("./catalog-worker"), { workerData: { catalog, items } });
  active++;
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error("Catalog match timed out")), 5000);
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.once("exit", () => reject(new Error("Matcher exited")));
    });
  } finally {
    clearTimeout(timer);
    await worker.terminate();
    active--;
  }
}
module.exports = { matchFingerprints };
