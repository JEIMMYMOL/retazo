"use strict";
/* Subtítulos automáticos: Retazo oye la voz de las tomas y escribe el texto en su momento exacto. */
function oidoAbre(say) {
  const w = new Worker("oido-obrero.js"), wait = new Map(); let no; const listo = new Promise((ok, n) => { no = n; w.onmessage = ({ data: d }) => { if (d.pct) { try { say(d.pct * .45, d.saved ? "Preparando el oído de Retazo…" : `Descargando, solo la primera vez: ${Math.round(d.pct * 131)} de 131 MB`); } catch (e) { n(e); } } else if (d.listo) ok(); else if (d.id) { const [a, b] = wait.get(d.id); wait.delete(d.id); d.err ? b(new Error(d.err)) : a(d); } else if (d.err) n(new Error(d.err)); }; w.onerror = e => { const x = new Error(e.message || "oido"); n(x); for (const [, b] of wait.values()) b(x); }; });
  return { listo, oye: x => new Promise((a, b) => { const id = uid(); wait.set(id, [a, b]); w.postMessage({ id, x }, [x.buffer]); }), falla: e => { no(e); for (const [, b] of wait.values()) b(e); wait.clear(); }, fin: () => w.terminate() };
}
/* Une las piezas del modelo en palabras: [texto, comienzo, final] en segundos del audio. */
function palabras(tokens, times, off) {
  const W = []; tokens.forEach((k, i) => { const nueva = /^[\s▁]/.test(k), t = k.replace(/[▁\s]/g, ""), at = times[i] + off; if (!t) return; if (!W.length || nueva && !/^[.,!?;:…]+$/.test(t)) W.push([t, at, at + .3]); else { const z = W.at(-1); z[0] += t; if (!/^[.,!?;:…]+$/.test(t)) z[2] = at + .28; } });
  for (let i = 0; i < W.length - 1; i++) W[i][2] = Math.min(Math.max(W[i][2], W[i][1] + .12), Math.max(W[i][1] + .06, W[i + 1][1])); return W;
}
async function oirMedio(m, O, say, a, b) {
  if (m.pal) return m.pal; await analyse(m); if (!m.rms?.length) return m.pal = []; let hi = 0; for (const v of m.rms) if (v > hi) hi = v; if (hi < .0015) return m.pal = [];
  const B = await decode(m), oc = new OfflineAudioContext(1, Math.max(1, Math.ceil(B.duration * 16000)), 16000), n = oc.createBufferSource(); n.buffer = B; n.connect(oc.destination); n.start(); const x = (await oc.startRendering()).getChannelData(0), D = x.length / 16000;
  const G = []; for (const [p, q] of speech(m, 0, D, .28, .06)) { let s = p; while (q - s > 22) { G.push([s, s + 20]); s += 20; } const z = G.at(-1); if (z && q - z[0] < 18 && s - z[1] < 2.5) z[1] = q; else G.push([s, q]); }
  const W = [], pad = 8000; for (const [i, [p, q]] of G.entries()) { say(a + (b - a) * i / G.length, `Escuchando tu voz: ${fmtT(p)} de ${fmtT(D)}`); const s0 = Math.max(0, Math.floor((p - .12) * 16000)), s1 = Math.min(x.length, Math.ceil((q + .12) * 16000)), y = new Float32Array(s1 - s0 + pad * 2); y.set(x.subarray(s0, s1), pad); let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); if (pk > .001) for (let k = 0, g = Math.min(12, .7 / pk); k < y.length; k++) y[k] *= g; const r = await O.oye(y); for (const w of palabras(r.tokens, r.times, s0 / 16000 - .5)) { w[1] = Math.max(p, w[1]); w[2] = Math.max(w[1] + .1, Math.min(q + .15, w[2])); W.push(w); } }
  m.pal = W; idb("kv", s => s.put(W, "oido-" + m.id)); return W;
}
const conVoz = () => [...layout().filter(o => media.get(o.c.m)?.kind === "video" && o.c.vol > 0).map(o => ({ m: media.get(o.c.m), a: o.c.a, b: o.c.b, t0: o.t0, v: o.c.speed, fin: o.t1 - o.ov })), ...S.audio.filter(a => a.voz).map(a => ({ m: media.get(a.m), a: a.a, b: a.b, t0: a.t0, v: 1, fin: a.t0 + a.b - a.a }))].filter(f => f.m);
/* Altura de los subtítulos en los marcos que dejan una franja libre encima del recuadro. */
const subMarco = () => { if (S.fmt !== "9:16" || !S.clips.some(c => c.fit === "frame")) return null; const d = bgDef(S.bg) || S.clips.map(c => bgDef(c.bg)).find(Boolean); return d?.sub || (d?.hole?.[1] >= 690 && d.file ? (d.hole[1] - 137) / 1920 : null); };
const subsAlMarco = () => { const y = subMarco(); if (y) for (const i of S.items) if (i.sub) { i.y = y; i.ay = 0; } };
const subY = () => { const L = S.clips; if (subMarco()) return subMarco(); return L.some(c => c.fit === "frame") ? .25 : L.some(c => c.rm === "auto") ? .2 : S.items.some(i => i.his) ? .15 : .16; };
function armaSubs(F) {
  const W = []; for (const f of F) for (const [t, p, q] of f.m.pal || []) { const mid = (p + q) / 2; if (mid < f.a || mid > f.b) continue; W.push([t, f.t0 + (Math.max(p, f.a) - f.a) / f.v, Math.min(f.fin, f.t0 + (Math.min(q, f.b) - f.a) / f.v), f]); } W.sort((a, b) => a[1] - b[1]);
  const G = []; let cur = []; const cierra = () => { if (cur.length) G.push(cur); cur = []; }; W.forEach((w, i) => { if (cur.length && (w[3] !== cur[0][3] || w[1] - cur.at(-1)[2] > .55)) cierra(); cur.push(w); if (cur.length >= perLine || /[.!?…]$/.test(w[0]) || /[,;:]$/.test(w[0]) && cur.length > perLine / 2) cierra(); }); cierra();
  const old = S.items.find(i => i.sub), style = old && !old.sf ? { ...old } : { y: subY() }; delete style.his; S.items = S.items.filter(i => !i.sub);
  G.forEach((g, i) => { const t0 = g[0][1], nx = G[i + 1]?.[0][1] ?? total(), t1 = Math.max(t0 + .12, Math.min(nx, g.at(-1)[2] + .35, total())); if (t1 > t0) S.items.push(newText({ size: 72, st: "word", c2: "#ffb3d1", an: "none", ...style, id: uid(), sub: true, text: g.map(w => w[0]).join(" "), t0, t1 })); }); return G.length;
}
/* Escucha todas las tomas con voz. Devuelve false si se cancela o falla. */
async function oirTodo(titulo) {
  const F = conVoz(); if (!F.length) return toast("No hay una toma con sonido. Sube o graba un video primero."), false; const M = [...new Set(F.map(f => f.m))];
  for (const m of M) if (!m.pal) m.pal = await idb("kv", s => s.get("oido-" + m.id), "readonly") || null; const faltan = M.filter(m => !m.pal);
  if (faltan.length) { const ok = await work(titulo, async say => { say(0, "Preparando el oído de Retazo…"); const O = oidoAbre(say), z = setInterval(() => { try { say(); } catch (e) { O.falla(e); } }, 250); try { try { await O.listo; } catch (e) { if (/descarga|incompleto|fetch|network|tamaño/i.test(e.message)) { toast("No pude descargar el reconocimiento de voz. Revisa tu internet e inténtalo otra vez.", 8000); throw new Error("cancel"); } throw e; } for (const [i, m] of faltan.entries()) await oirMedio(m, O, say, .45 + .55 * i / faltan.length, .45 + .55 * (i + 1) / faltan.length); return true; } finally { clearInterval(z); O.fin(); } }); if (!ok) return false; } return true;
}
async function subsAuto() {
  if (!await oirTodo("Creando tus subtítulos")) return; const F = conVoz(), n = armaSubs(F); sel = null; tab = "sub"; if (n) T = S.items.find(i => i.sub).t0 + .05; commit(); panel(true); toast(n ? `${n} subtítulos creados. Revisa los nombres y las palabras jurídicas.` : "No reconocí palabras en el video. Revisa que se oiga tu voz.", 6000);
}
const subLista = () => S.items.filter(i => i.sub).sort((a, b) => a.t0 - b.t0);
function subUi() {
  const L = subLista(), hay = L.length; return `<h2>Subtítulos automáticos</h2><p>Retazo escucha tu video y los escribe solo, cada uno en su momento. Tu voz no sale de tu equipo.</p>${rng("per", "Palabras por subtítulo", perLine, 1, 8, 1)}<button class="go" data-do="subA" ${conVoz().length ? "" : "disabled"}>${hay ? "Volver a crearlos" : "Crear subtítulos automáticos"}</button>${conVoz().length ? "" : "<p>Primero sube o graba un video.</p>"}
${hay ? `<div class="row"><button data-do="subE">Cambiar letra y color</button><button data-do="subs0">Borrar todos</button></div><h2>Corregir</h2><div class="sl">${L.map(i => `<div><button data-sv="${i.id}" aria-label="Ver en ${fmtT(i.t0)}">${fmtT(i.t0)}</button><input type="text" data-si="${i.id}" id="si-${i.id}" value="${esc(i.text)}" aria-label="Subtítulo en ${fmtT(i.t0)}"></div>`).join("")}</div>` : ""}
<details><summary>Hacerlos con mi guion</summary><p>Si leíste un guion, pégalo aquí y Retazo lo reparte donde hablas.</p><textarea id="script" rows="4" placeholder="Pega aquí tu guion">${esc(script)}</textarea><div class="row"><button data-do="subs" ${S.clips.length ? "" : "disabled"}>Crear con mi guion</button></div></details>`;
}
