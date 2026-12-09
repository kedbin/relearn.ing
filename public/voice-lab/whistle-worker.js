/*
 * Runs Cactus Whistle (speech to text, 16.9 MB) inside this browser tab, off the main thread.
 * The engine (cactus.js + cactus.wasm, Apache-2.0, Cactus runtime 4.0.0) is served from this site.
 * The weights are fetched from Hugging Face at a pinned revision only after the reader asks.
 * Audio never leaves the tab: the page posts 16 kHz mono Float32 PCM and gets JSON back.
 */
/* global createCactus */
importScripts('./cactus.js');

let engine = null;
const MAX_SAMPLES = 16000 * 30; // Whistle transcribes up to 30 s in one pass.

function cstr(M, s) {
  const bytes = new TextEncoder().encode(String(s ?? '') + '\0');
  const ptr = M._malloc(bytes.length);
  M.HEAPU8.set(bytes, ptr);
  return ptr;
}

function readCString(M, ptr) {
  let end = ptr;
  while (M.HEAPU8[end]) end++;
  return new TextDecoder().decode(M.HEAPU8.slice(ptr, end));
}

async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url, { credentials: 'omit' });
  if (!res.ok || !res.body) throw new Error(`Weights download failed (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(got, total);
  }
  const out = new Uint8Array(got);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

async function load(modelUrl) {
  if (engine) return { cached: true };
  const t0 = performance.now();
  const weights = await fetchWithProgress(modelUrl, (got, total) => postMessage({ type: 'progress', got, total }));
  const tDownload = performance.now() - t0;
  const M = await createCactus({ locateFile: (p) => new URL(p, self.location.href).href });
  const ptr = M._malloc(weights.length);
  M.HEAPU8.set(weights, ptr);
  const t1 = performance.now();
  const rc = M._cactus_load(ptr, BigInt(weights.length));
  if (rc !== 0) throw new Error(readCString(M, M._cactus_last_error()) || `cactus_load returned ${rc}`);
  // The runtime exports no free(), so allocate fixed buffers once and reuse them.
  engine = { M, out: M._malloc(1 << 18), cap: 1 << 18, pcm: M._malloc(MAX_SAMPLES * 4), lang: cstr(M, 'en') };
  return { cached: false, bytes: weights.length, downloadMs: tDownload, loadMs: performance.now() - t1 };
}

function transcribe(pcm, keywords) {
  const { M, out, cap, lang } = engine;
  const samples = Math.min(pcm.length, MAX_SAMPLES);
  new Float32Array(M.HEAPU8.buffer, engine.pcm, samples).set(pcm.subarray(0, samples));
  const kw = cstr(M, String(keywords || '').slice(0, 200)); // a few bytes per call
  M.HEAPU8[out] = 0;
  const t0 = performance.now();
  const rc = M._cactus_transcribe(engine.pcm, samples, lang, kw, 1, out, cap);
  const ms = performance.now() - t0;
  if (rc < 0) throw new Error(readCString(M, M._cactus_last_error()) || `cactus_transcribe returned ${rc}`);
  return { json: readCString(M, out), ms };
}

self.onmessage = async (event) => {
  const msg = event.data || {};
  try {
    if (msg.type === 'load') postMessage({ type: 'loaded', ...(await load(msg.modelUrl)) });
    else if (msg.type === 'transcribe') postMessage({ type: 'result', id: msg.id, ...transcribe(msg.pcm, msg.keywords) });
  } catch (error) {
    postMessage({ type: 'error', id: msg.id, message: error && error.message ? error.message : String(error) });
  }
};
