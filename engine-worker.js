"use strict";
/* The engine of the in-browser version: Python compiled to WebAssembly (Pyodide) running the same
   Python code as the local site, on a snapshot of its statistics (engine/snapshot.bin, made by
   build_web.py). web-shim.js sends it the page's /api/... requests. */
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
const V = new URL(self.location.href).searchParams.get("v") || "";   // this build's stamp (see web-shim.js)
const say = (progress) => postMessage({ progress });
let py = null, handle = null;

async function bytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

// the engine's code and statistics start downloading first, before Python's loader (importScripts below waits
// for it), so both downloads run side by side (a first visit is seconds quicker)
const files = Promise.all([bytes(`engine/acp.zip?v=${V}`), bytes(`engine/snapshot.bin?v=${V}`)]);
files.catch(() => {});   // (a failure is reported below, once Python is there to wait for it)
let loaderError = null;
try { importScripts(PYODIDE + "pyodide.js"); } catch (e) { loaderError = e; }   // (reported below as a fatal message)

const started = (async () => {
  say("Loading Python…");
  if (loaderError) throw new Error(`couldn't load Python from ${new URL(PYODIDE).host} (${loaderError.message || loaderError})`);
  py = await loadPyodide({ indexURL: PYODIDE });
  say("Loading the engine…");
  const [code, snap] = await files;
  py.unpackArchive(code, "zip", { extractDir: "/app" });
  py.FS.writeFile("/app/snapshot.bin", snap);
  say("Reading the pro statistics…");
  py.runPython("import sys\nsys.path.insert(0, '/app')\nfrom acp import webapi\nwebapi.load('/app/snapshot.bin')");
  handle = py.globals.get("webapi").handle;
  postMessage({ ready: true });
})().catch((e) => postMessage({ fatal: String((e && e.message) || e).split("\n").slice(-3).join(" ") }));

// solo queue: each rank's statistics are a file of their own (engine/solo-<rank>.bin), fetched the first time
// the page asks for that rank (the engine answers 409 {need_solo}), then the question is asked again
const soloLoading = {};
async function loadSolo(key) {
  if (!soloLoading[key]) {
    soloLoading[key] = (async () => {
      const data = await bytes(`engine/solo-${encodeURIComponent(key)}.bin?v=${V}`);
      const path = `/app/solo-${key}.bin`;
      py.FS.writeFile(path, data);
      py.globals.get("webapi").load_solo(key, path);
    })();
    soloLoading[key].catch(() => { delete soloLoading[key]; });   // (a failed download is tried again next time)
  }
  return soloLoading[key];
}

self.onmessage = async (e) => {
  const { id, method, path, query, body } = e.data || {};
  try {
    await started;
    let out = handle(method, path, query || "", body || "");
    // (webapi.handle's answer always starts with its status: only a 409 is read here, not every big answer)
    for (let i = 0; i < 2 && out.startsWith('{"status": 409'); i++) {
      const r = JSON.parse(out);
      if (!r.body?.need_solo) break;
      await loadSolo(r.body.need_solo);
      out = handle(method, path, query || "", body || "");
    }
    postMessage({ id, out });
  } catch (err) {
    const msg = String((err && err.message) || err);
    // Pyodide itself broke (a fatal error, out of memory): every later question would fail too, so the page
    // is told to start a fresh engine (web-shim.js). A Python error is only that answer's (err.type is set).
    const crashed = !!py && !(err && err.type) && /fatal|out of memory|unreachable/i.test(msg);
    postMessage({ id, out: JSON.stringify({ status: 500, body: { error: msg } }), crashed });
  }
};
