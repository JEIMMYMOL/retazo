"use strict";
/* Voz automática: corre aparte para no congelar la pantalla. El texto no sale del equipo. */
const P0 = { isAbsolute: p => p[0] === "/", normalize: p => { const abs = p[0] === "/", o = []; for (const x of p.split("/")) if (x === "..") o.pop(); else if (x && x !== ".") o.push(x); return (abs ? "/" : "") + o.join("/") || (abs ? "/" : "."); }, dirname: p => { const i = p.replace(/\/+$/, "").lastIndexOf("/"); return i < 0 ? "." : p.slice(0, i) || "/"; }, basename: p => p.replace(/\/+$/, "").split("/").pop(), join: (...a) => P0.normalize(a.filter(Boolean).join("/")) };
P0.resolve = (...a) => { let r = ""; for (const x of a) r = x[0] === "/" ? x : r + "/" + x; return P0.normalize("/" + r); }; P0.posix = P0; self.require = () => P0;      // el motor pide estas funciones de rutas
importScripts("voz-motor.js", "voz-tts.js");
const get = async (u, big) => { const r = await fetch(u); if (!r.ok) throw new Error(u); if (!big) return r; const rd = r.body.getReader(), P = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); n += value.length; postMessage({ pct: Math.min(1, n / big) }); } const x = new Uint8Array(n); let o = 0; for (const p of P) { x.set(p, o); o += p.length; } return x; };
const ready = (async () => {
  const M = {}; M.locateFile = () => new URL("voz-motor.wasm", self.location.href).href; await Module(M); const [d, m] = await Promise.all([get("voz-datos.json").then(r => r.json()), get("voz-modelo.bin", 18304617)]);
  for (const k in d) { const i = k.lastIndexOf("/"); if (i > 0) M.FS_createPath("/", "v/" + k.slice(0, i), true, true); else M.FS_createPath("/", "v", true, true); M.FS_createDataFile("/v/" + k.slice(0, Math.max(0, i)), k.slice(i + 1), Uint8Array.from(atob(d[k]), c => c.charCodeAt(0)), true, true, true); }
  M.FS_createDataFile("/v", "modelo.onnx", m, true, true, true);
  return createOfflineTts(M, { offlineTtsModelConfig: { offlineTtsVitsModelConfig: { model: "/v/modelo.onnx", tokens: "/v/tokens.txt", dataDir: "/v/esp", noiseScale: .667, noiseScaleW: .8, lengthScale: 1 }, numThreads: 1, provider: "cpu", debug: 0 }, maxNumSentences: 1 });
})();
onmessage = async e => { const { id, text, speed } = e.data; try { const a = (await ready).generate({ text, sid: 0, speed }); const s = new Float32Array(a.samples); postMessage({ id, s, sr: a.sampleRate }, [s.buffer]); } catch (x) { postMessage({ id, err: String(x?.message || x) }); } };
