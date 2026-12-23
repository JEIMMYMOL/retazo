"use strict";
/* Escucha la voz y la convierte en texto con tiempos, en el equipo. Se cierra al terminar para liberar memoria. */
const P0 = { isAbsolute: p => p[0] === "/", normalize: p => { const abs = p[0] === "/", o = []; for (const x of p.split("/")) if (x === "..") o.pop(); else if (x && x !== ".") o.push(x); return (abs ? "/" : "") + o.join("/") || (abs ? "/" : "."); }, dirname: p => { const i = p.replace(/\/+$/, "").lastIndexOf("/"); return i < 0 ? "." : p.slice(0, i) || "/"; }, basename: p => p.replace(/\/+$/, "").split("/").pop(), join: (...a) => P0.normalize(a.filter(Boolean).join("/")) };
P0.resolve = (...a) => { let r = ""; for (const x of a) r = x[0] === "/" ? x : r + "/" + x; return P0.normalize("/" + r); }; P0.posix = P0; self.require = () => P0;      // el motor pide estas funciones de rutas
importScripts("voz-motor.js", "oido-asr.js");
const TOTAL = 131652445, HUELLA = "9539b206ba7cb46231e24eb1f1d7269370bfd45209c549d70e2bfd0e9f3b021a", CAJA = "retazo-oido-3", CLAVE = new URL("oido-modelo", self.location.href).href;
const FUERA = "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-fast-conformer-ctc-es-1424-int8/resolve/main/model.int8.onnx";
/* Copia lo que llega dentro de un solo bloque de memoria y avisa cuánto va. */
async function vierte(r, all, o, saved) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) return o; if (o + value.length > TOTAL) throw new Error("tamaño"); all.set(value, o); o += value.length; postMessage({ pct: Math.min(1, o / TOTAL), saved }); } }
const igual = async x => { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", x)); return [...h].map(b => b.toString(16).padStart(2, "0")).join("") === HUELLA; };
/* Orden: lo ya guardado en el navegador, las piezas junto a la app si existen y, si no, el archivo público original. Siempre se comprueba que sea el mismo. */
async function modelo() {
  const all = new Uint8Array(TOTAL); let box = null; try { box = await caches.open(CAJA); const r = await box.match(CLAVE); if (r && await vierte(r, all, 0, true) === TOTAL && await igual(all)) return all; } catch {}
  let bien = false; try { const p = await fetch("oido-1.bin"); if (p.ok) { let o = await vierte(p, all, 0, false); for (let i = 2; o < TOTAL && i < 20; i++) { const r = await fetch(`oido-${i}.bin`); if (!r.ok) throw new Error("pieza"); o = await vierte(r, all, o, false); } bien = o === TOTAL && await igual(all); } } catch {}
  if (!bien) { const r = await fetch(FUERA, { credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error("descarga"); if (await vierte(r, all, 0, false) !== TOTAL || !await igual(all)) throw new Error("incompleto"); }
  if (box) try { await box.put(CLAVE, new Response(new Blob([all]))); for (const k of await caches.keys()) if (k.startsWith("retazo-oido-") && k !== CAJA) await caches.delete(k); } catch {} return all;
}
const ready = (async () => {
  const M = {}; M.locateFile = () => new URL("voz-motor.wasm", self.location.href).href; await Module(M); let all = await modelo();
  M.FS_createDataFile("/", "oido.onnx", all, true, true, true); all = null; const t = await fetch("oido-letras.txt"); if (!t.ok) throw new Error("descarga"); M.FS_createDataFile("/", "letras.txt", new Uint8Array(await t.arrayBuffer()), true, true, true);
  const R = new OfflineRecognizer({ modelConfig: { nemoCtc: { model: "/oido.onnx" }, tokens: "/letras.txt", numThreads: 1, provider: "cpu", debug: 0 } }, M); try { M.FS_unlink("/oido.onnx"); } catch {} return R;
})();
ready.then(() => postMessage({ listo: true }), e => postMessage({ err: String(e?.message || e) }));
onmessage = async e => { const { id, x } = e.data; try { const R = await ready, s = R.createStream(); s.acceptWaveform(16000, x); R.decode(s); const q = R.getResult(s); s.free?.(); postMessage({ id, tokens: q.tokens || [], times: q.timestamps || [] }); } catch (x) { postMessage({ id, err: String(x?.message || x) }); } };
