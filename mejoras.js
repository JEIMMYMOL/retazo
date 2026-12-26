"use strict";
/* Mejoras de un toque: luz y nitidez medidas en cada toma, encuadre por la cara y zonas que tapan las redes. Nada inventa detalle ni cambia los rasgos. */
const RECETA = {
  fiel: ["Fiel y nítida", l => ({ sk: 0, lu: l, sh: .28, te: 0, br: l * .25, co: .05, sa: .03, nr: .35, gr: 0, fl: "none" })],
  rostro: ["Rostro natural", l => ({ sk: .28, lu: Math.min(.9, l + .12), sh: .16, te: .06, br: l * .25, co: .02, sa: .03, nr: .3, gr: 0, fl: "none" })],
  cine: ["Cine suave", l => ({ sk: .15, lu: l, sh: .2, te: 0, br: l * .25, co: .03, sa: .04, nr: .25, gr: .18, fl: "cine", fi: .4 })] };
const SINR = { sk: 0, lu: 0, sh: 0, te: 0, br: 0, co: 0, sa: 0, nr: 0, gr: 0, fl: "none", rec: "" };
const hermanas = c => [...S.clips, ...ocs().map(o => o.c)].filter(q => q.m === c.m);
/* Recorre unos pocos cuadros de la toma en un <video> aparte, para no mover la vista previa. */
async function cuadros(c, n, fn) {
  const m = media.get(c.m); if (m.kind === "image") { const im = image(m.url); await im.ready; return fn(im, 0); }
  const v = document.createElement("video"); v.muted = v.playsInline = true; v.preload = "auto"; v.src = m.url; await new Promise((r, no) => { v.onloadeddata = r; v.onerror = no; setTimeout(no, 15000); });
  try { for (let i = 0; i < n; i++) { await seekTo(v, c.a + (i + .5) / n * (c.b - c.a)); await fn(v, i); } } finally { v.removeAttribute("src"); v.load(); }
}
/* Cuánta luz le falta: brillo medio del centro de arriba, donde suele estar la cara. */
async function luzDe(c) {
  const m = media.get(c.m); if (m.luz != null) return m.luz; const q = document.createElement("canvas"), g = q.getContext("2d", { willReadFrequently: true }), L = []; q.width = q.height = 32;
  await cuadros(c, 5, v => { g.drawImage(v, m.w * .22, m.h * .12, m.w * .56, m.h * .5, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; L.push(s / 1024 / 255); });
  L.sort((a, b) => a - b); return m.luz = +clamp((.5 - L[L.length >> 1]) * 2.6, 0, .8).toFixed(2);
}
async function receta(k) {
  const c = clipSel(); if (!c) return; if (k === "no") { for (const q of hermanas(c)) Object.assign(q, SINR); commit(); return; } toast("Midiendo la luz de tu toma…", 0); let l = 0; try { l = await luzDe(c); } catch (e) { console.warn(e); }
  for (const q of hermanas(c)) Object.assign(q, RECETA[k][1](l), { rec: k }); $("msg").hidden = true; commit(); toast(l > .03 ? "Listo. Le subí un poco la luz porque la toma está oscura." : "Listo. La luz ya estaba bien, no la toqué.", 3500);
}
const recUi = c => `<h2>Mejorar con un toque</h2><div class="ch">${Object.entries(RECETA).map(([k, r]) => `<button data-rec="${k}" aria-pressed="${c.rec === k}">${r[0]}</button>`).join("")}<button data-rec="no">Quitar</button></div>${c.rec ? `<button data-antes>Mantén oprimido para ver el antes</button>` : ""}`;
let verAntes = false; $("panel").addEventListener("pointerdown", e => { if (!e.target.closest("[data-antes]")) return; verAntes = true; redraw(); const up = () => { verAntes = false; redraw(); for (const t of ["pointerup", "pointercancel"]) removeEventListener(t, up); }; for (const t of ["pointerup", "pointercancel"]) addEventListener(t, up); });
$("panel").addEventListener("contextmenu", e => { if (e.target.closest("[data-antes]")) e.preventDefault(); });
/* Grano fino, igual en la vista previa y en el video final. */
let granoC; function grano(g, W, H, p, q) {
  if (!granoC) { granoC = document.createElement("canvas"); granoC.width = granoC.height = 256; const x = granoC.getContext("2d"), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }
  const k = Math.floor(p * 24), s = Math.min(W, H) / 1080 * 1.6, P = g.createPattern(granoC, "repeat"); g.save(); g.globalCompositeOperation = "soft-light"; g.globalAlpha = q; g.scale(s, s); g.translate(-hash(k) * 256, -hash(k + 9) * 256); g.fillStyle = P; g.fillRect(0, 0, W / s + 256, H / s + 256); g.restore();
}
/* ---------- Encuadre por la cara ---------- */
async function caraDe(c) {
  const m = media.get(c.m), X = [], Y = [], old = Seg.mode; await Seg.load();
  await cuadros(c, 5, async (v, i) => { let k; Seg.mode = "fast"; try { k = await Seg.mask(v, m.w, m.h, "cara" + c.id + i, i * 9); } finally { Seg.mode = old; } if (!k?.cv) return; const w = k.w, h = k.h, d = k.cv.getContext("2d").getImageData(0, 0, w, h).data; let top = -1; for (let r = 0; r < h && top < 0; r++) { let s = 0; for (let q = 0; q < w; q++) s += d[(r * w + q) * 4 + 3] > 140; if (s > w * .04) top = r; } if (top < 0) return; let sx = 0, s = 0; for (let r = top; r < Math.min(h, top + h * .16); r++) for (let q = 0; q < w; q++) if (d[(r * w + q) * 4 + 3] > 140) { sx += q; s++; } if (s) { X.push(sx / s / w); Y.push(Math.min(.95, top / h + .13)); } });
  if (X.length < 2 && m.kind !== "image" || !X.length) return null; const md = A => A.sort((a, b) => a - b)[A.length >> 1]; return [md(X), md(Y)];
}
/* Solo corre la imagen: no estira, no acerca y no deja huecos. */
function centrar(c, [fx, fy]) {
  const m = media.get(c.m), [W, H] = SIZES[S.fmt], R = c.fit === "frame" ? holeOf(clipBg(c), W, H) : [0, 0, W, H], cl = c.crl || 0, ct = c.crt || 0, iw = m.w * Math.max(.05, 1 - cl - (c.crr || 0)), ih = m.h * Math.max(.05, 1 - ct - (c.crb || 0)), k = Math.max(R[2] / iw, R[3] / ih) * c.scale, lx = Math.max(0, (iw * k - R[2]) / 2), ly = Math.max(0, (ih * k - R[3]) / 2);
  const x = clamp(-((fx * m.w - m.w * cl) / iw - .5) * iw * k * (c.flip ? -1 : 1), -lx, lx) / W, y = clamp(R[3] * -.12 - ((fy * m.h - m.h * ct) / ih - .5) * ih * k, -ly, ly) / H, igual = Math.abs(c.x - x) < .01 && Math.abs(c.y - y) < .01; for (const q of hermanas(c)) if (!q.pp) { q.x = x; q.y = y; } return { igual, libre: lx + ly > 4 };
}
async function centrarme() {
  const c = clipSel(); if (!c) return; if (c.fit === "contain") return toast("En Completa ya se ve todo el video. Para centrarte, elige Llenar.", 4000); toast("Buscando tu cara…", 0); let f; try { f = await caraDe(c); } catch (e) { console.error(e); $("msg").hidden = true; return window.segError(); }
  if (!f) return toast("No encontré una persona en esta toma.", 4000); const r = centrar(c, f); commit(); toast(!r.libre ? "El video ya ocupa justo la pantalla, no hay de dónde correrlo." : r.igual ? "Ya estabas centrada." : "Listo, quedaste centrada.", 4000);
}
/* Un video horizontal en un formato vertical pierde los lados: al subirlo, se corre hacia donde está la persona. */
async function alSubir(c) {
  const m = media.get(c.m), [W, H] = SIZES[S.fmt]; if (m.kind !== "video" || c.pp || c.rm !== "none" || c.fit === "contain" || m.w / m.h < W / H * 1.25) return; try { const f = await caraDe(c), q = S.clips.find(q => q.id === c.id); if (!f || !q || q.x || q.y || q.scale !== 1 || q.fit === "contain") return; const r = centrar(q, f); if (!r.libre || r.igual || !(q.x || q.y)) return; commit(); toast("Tu video es más ancho que el formato, así que lo corrí para que quedes centrada. Con Deshacer vuelve a como estaba.", 6000); } catch (e) { console.warn(e); }
}
/* ---------- Zonas que tapan TikTok, Reels y Shorts (parte del alto y del ancho) ---------- */
const ZONA = { top: .1, bot: .2, der: .14, desde: .4 }, zonaC = document.createElement("canvas");
function cajaDe(it) {
  const W = 540, H = 960, w = it.size * W; if (it.k === "text" || it.k === "stk" && !STKF[it.s]) { zonaC.width = W; zonaC.height = H; const g = zonaC.getContext("2d"), old = [...boxes]; if (it.k === "text") drawText(g, { ...it, an: "none", ex: "none", lp: "none" }, W, H, (it.t0 + it.t1) / 2); else { g.translate(it.x * W, it.y * H); const h = drawTag(g, it, w); boxes.set(it.id, [it.x * W - w / 2, it.y * H - h / 2, w, h]); } const b = boxes.get(it.id); boxes.clear(); old.forEach(o => boxes.set(...o)); return b && [b[0] / W, b[1] / H, b[2] / W, b[3] / H]; }
  const m = media.get(it.m), im = !m && it.url ? image(it.url) : null, r = it.k === "stk" || ["circle", "heart", "star", "hex"].includes(it.shp) ? 1 : m ? m.h / m.w : im?.naturalWidth ? im.naturalHeight / im.naturalWidth : 1; return [it.x - it.size / 2, it.y - w * r / H / 2, it.size, w * r / H];
}
const pisa = b => b && (b[1] < ZONA.top - .012 || b[1] + b[3] > 1 - ZONA.bot + .012 || b[0] + b[2] > 1 - ZONA.der + .012 && b[1] + b[3] > ZONA.desde);
const tapados = () => S.fmt !== "9:16" ? [] : S.items.filter(i => i.k !== "gra" && !i.ay && !i.full && !i.his && (i.k !== "img" || i.size < .9) && pisa(cajaDe(i)));
function acomodar() {
  const T0 = tapados(), subs = S.items.filter(i => i.sub), G = T0.filter(i => !i.sub).map(i => [i]); if (T0.some(i => i.sub)) G.unshift(subs);      // los subtítulos se mueven todos juntos para que no salten
  const falta = new Set(G.flat()), alto = 1 - ZONA.top - ZONA.bot;
  for (const g of G) {
    let w, h, a = g[0]; const ancho = y => 1 - .03 - (y + h / 2 > ZONA.desde ? ZONA.der : .03), mide = () => { const B = g.map(cajaDe); w = Math.max(...B.map(b => b[2])); h = Math.max(...B.map(b => b[3])); };
    const otros = S.items.filter(i => i.k !== "gra" && !i.full && !falta.has(i) && !g.includes(i) && g.some(q => q.t0 < i.t1 && i.t0 < q.t1)).map(cajaDe).filter(Boolean), equis = y => clamp(a.x, .03 + w / 2, Math.max(.03 + w / 2, .03 + ancho(y) - w / 2)), lado = y => clamp(y, ZONA.top + h / 2, 1 - ZONA.bot - h / 2);
    mide(); for (let n = 0; n < 13 && (w > ancho(lado(a.y)) || h > alto); n++) { for (const i of g) i.size *= .94; mide(); }
    const y0 = lado(a.y), choca = y => { const x = equis(y); return w > ancho(y) || otros.some(b => x - w / 2 < b[0] + b[2] && x + w / 2 > b[0] && y - h / 2 < b[1] + b[3] + .008 && y + h / 2 > b[1] - .008); }; let y = y0;
    if (choca(y0)) for (let d = .01; d < .8; d += .01) { const k = [y0 - d, y0 + d].find(v => v === lado(v) && !choca(v)); if (k != null) { y = k; break; } }      // busca el lugar libre más cercano para no encimar textos
    const x = equis(y); for (const i of g) { i.x = x; i.y = y; i.ay = 0; falta.delete(i); }
  }
  return T0.length;
}
const avisoZona = () => { const n = tapados().length; return n ? `<div class="aviso"><span>${n > 1 ? `${n} textos o imágenes quedan` : "Un texto o imagen queda"} donde TikTok y Reels ponen sus botones.</span><button id="xzona">Acomodar</button></div>` : ""; };
