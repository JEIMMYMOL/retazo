"use strict";
/* Stickers originales, dibujados por código. Cada uno es una lista de figuras sobre un lienzo de 100 x 100; el borde blanco se genera solo. */
const p_ = (d, f, s = 0, k = "#2a2030") => ({ t: `path d="${d}"`, f, s, k }), c_ = (x, y, r, f, s = 0, k = "#2a2030") => ({ t: `circle cx="${x}" cy="${y}" r="${r}"`, f, s, k }), r_ = (x, y, w, h, q, f, s = 0, k = "#2a2030", tr = "") => ({ t: `rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}"${tr ? ` transform="${tr}"` : ""}`, f, s, k });
const ink = "#2a2030", ST = 3, l_ = (d, k = ink, s = 5) => p_(d, "none", s, k);
const starD = (cx, cy, r, n = 5, q = .45, a0 = -Math.PI / 2) => { let d = ""; for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, z = i % 2 ? r * q : r; d += (i ? "L" : "M") + (cx + Math.cos(a) * z).toFixed(1) + " " + (cy + Math.sin(a) * z).toFixed(1); } return d + "Z"; };
const heart = "M50 84C18 60 12 44 14 32C17 16 38 12 50 30C62 12 83 16 86 32C88 44 82 60 50 84Z";
// c = color principal que la persona puede cambiar
const STK = {
  Derecho: {
    mazo: ["Mazo", "#a8622f", c => [r_(16, 78, 46, 11, 4, "#6f3d1c", ST), r_(38, 41, 50, 9, 4, "#c98a4b", ST, ink, "rotate(38 38 41)"), r_(20, 18, 32, 34, 5, c, ST, ink, "rotate(38 36 35)"), r_(15, 18, 8, 34, 3, "#ffd21f", ST, ink, "rotate(38 36 35)"), r_(49, 18, 8, 34, 3, "#ffd21f", ST, ink, "rotate(38 36 35)")]],
    balanza: ["Balanza", "#e0a526", c => [l_("M50 20V80", ink, 9), l_("M50 20V80", c, 5), r_(30, 78, 40, 9, 4, c, ST), l_("M18 32Q50 20 82 32", ink, 9), l_("M18 32Q50 20 82 32", c, 5), l_("M18 32L8 58M18 32L28 58M82 32L72 58M82 32L92 58", ink, 2.5), p_("M5 57H31Q28 70 18 70Q8 70 5 57Z", c, ST), p_("M69 57H95Q92 70 82 70Q72 70 69 57Z", c, ST), c_(50, 18, 6, c, ST)]],
    codigo: ["Código", "#b3324b", c => [r_(20, 12, 60, 76, 6, c, ST), p_("M26 76H80V88H26Q20 88 20 82Q20 76 26 76Z", "#fff6e3", ST), r_(33, 24, 34, 20, 3, "#ffd21f", 2), l_("M40 31H60M40 37H54", ink, 3)]],
    documento: ["Documento", "#5b8def", c => [p_("M22 10H62L80 28V90H22Z", "#ffffff", ST), p_("M62 10V28H80Z", "#d7e3fb", ST), l_("M32 40H68M32 51H68M32 62H54", c, 4.5), c_(66, 74, 11, "#e5484d", ST), p_("M60 82L57 95L66 90L75 95L72 82Z", "#e5484d", ST), p_(starD(66, 74, 6), "#ffd98a")]],
    escudo: ["Escudo", "#3b7f6b", c => [p_("M50 8L84 20V46Q84 76 50 92Q16 76 16 46V20Z", c, ST), p_("M50 18L74 27V46Q74 68 50 81Z", "#ffffff33"), l_("M34 48L46 61L68 36", "#fff", 8)]],
    prueba: ["Prueba", "#4aa3c7", c => [l_("M60 60L84 84", ink, 15), l_("M62 62L83 83", "#e0a526", 9), c_(40, 40, 28, "#dff3fa", 8, ink), c_(40, 40, 28, "none", 4, c), l_("M30 33Q35 25 45 26", "#fff", 5), l_("M31 45L38 52L51 38", c, 6)]],
    varita: ["Varita", "#8e7cc3", c => [l_("M18 86L58 44", ink, 11), l_("M18 86L58 44", c, 6), l_("M50 53L58 44", "#fff", 6), p_(starD(66, 34, 24), "#ffd21f", ST), p_(starD(22, 30, 10, 4, .3), "#ffd98a", 2), p_(starD(84, 72, 11, 4, .3), "#ffd98a", 2)]],
    casa: ["Vivienda", "#e5735a", c => [r_(24, 44, 52, 42, 3, "#fff6e3", ST), p_("M12 48L50 14L88 48L80 54L50 28L20 54Z", c, ST), r_(43, 60, 15, 26, 2, "#7a4a2a", ST), r_(30, 54, 10, 10, 1, "#9fd3ea", 2), r_(62, 54, 10, 10, 1, "#9fd3ea", 2)]] },
  Señalar: {
    flecha: ["Flecha", "#f2402f", c => [p_("M10 40H54V20L92 50L54 80V60H10Z", c, ST)]],
    flechac: ["Flecha curva", "#f2402f", c => [l_("M18 20Q22 72 70 70", ink, 16), l_("M18 20Q22 72 68 70", c, 10), p_("M62 48L92 72L58 90Z", c, ST)]],
    circulo: ["Círculo", "#f2402f", c => [l_("M70 16C38 4 8 24 9 52C10 82 42 92 66 86C94 78 98 44 80 26C70 16 52 12 38 18", c, 7)]],
    subraya: ["Subrayado", "#ffd21f", c => [l_("M8 48Q50 36 92 44Q52 48 20 62Q54 54 80 58", c, 9)]],
    check: ["Correcto", "#2f9e5b", c => [c_(50, 50, 40, c, ST), l_("M30 51L45 66L72 36", "#fff", 11)]],
    equis: ["Incorrecto", "#e5342b", c => [c_(50, 50, 40, c, ST), l_("M35 35L65 65M65 35L35 65", "#fff", 11)]],
    pregunta: ["Pregunta", "#5b8def", c => [p_("M50 10C78 10 92 26 92 44C92 64 74 77 50 77L30 92L33 74C16 69 8 58 8 44C8 26 22 10 50 10Z", c, ST), l_("M38 35Q39 24 50 24Q62 24 62 35Q62 43 50 48V54", "#fff", 7), c_(50, 65, 4.5, "#fff")]],
    alerta: ["Alerta", "#ffc21f", c => [p_("M50 10Q54 10 57 15L93 78Q97 88 86 89H14Q3 88 7 78L43 15Q46 10 50 10Z", c, ST), l_("M50 36V60", ink, 9), c_(50, 74, 5.5, ink)]] },
  Expresión: {
    idea: ["Idea", "#ffd21f", c => [p_("M50 14C70 14 80 28 80 42C80 56 66 60 64 72H36C34 60 20 56 20 42C20 28 30 14 50 14Z", c, ST), r_(36, 72, 28, 8, 3, "#cfd3da", ST), r_(39, 80, 22, 8, 3, "#cfd3da", ST), l_("M42 48L50 56L58 48M50 56V70", ink, 3), l_("M31 38Q33 26 44 24", "#fff", 4)]],
    corazon: ["Corazón", "#e5484d", c => [p_(heart, c, ST), l_("M25 36Q27 26 36 25", "#fff", 5)]],
    estrella: ["Estrella", "#ffd21f", c => [p_(starD(50, 53, 42, 5, .5), c, ST), l_("M38 48V54M62 48V54", ink, 5), l_("M41 62Q50 70 59 62", ink, 4)]],
    megafono: ["Megáfono", "#f2402f", c => [p_("M30 62L38 86H50L44 62Z", "#8b919c", ST), p_("M16 38H42L74 18V80L42 62H16Q10 62 10 50Q10 38 16 38Z", c, ST), p_("M74 18Q82 48 74 80Z", "#fff6e3", ST), l_("M86 34L94 28M88 50H97M86 66L94 72", ink, 5)]],
    campana: ["Campana", "#ffc21f", c => [c_(50, 82, 8, "#c98a1b", ST), p_("M50 12Q74 16 75 44Q75 64 86 74H14Q25 64 25 44Q26 16 50 12Z", c, ST), c_(50, 13, 5, c, ST), l_("M36 42Q37 28 46 24", "#fff", 5)]],
    reloj: ["Reloj", "#35b0ab", c => [c_(50, 52, 38, c, ST), c_(50, 52, 28, "#fff", 2), l_("M50 34V53L63 60", ink, 5.5), c_(50, 53, 3, ink)]],
    dinero: ["Dinero", "#2f9e5b", c => [r_(6, 26, 88, 50, 6, c, ST), r_(13, 33, 74, 36, 3, "none", 2, "#ffffff99"), c_(50, 51, 14, "#ffffff", 0), l_("M56 45Q50 40 45 44Q43 50 50 51Q57 53 55 58Q50 62 44 57M50 39V63", c, 3.5)]],
    telefono: ["Escríbeme", "#6a5acd", c => [p_("M18 14H82Q92 14 92 24V60Q92 70 82 70H50L28 88V70H18Q8 70 8 60V24Q8 14 18 14Z", c, ST), c_(31, 42, 6, "#fff"), c_(50, 42, 6, "#fff"), c_(69, 42, 6, "#fff")]] },
  Fiestas: {
    vela: ["Vela", "#e5484d", c => [p_("M50 6Q64 22 58 32Q50 40 42 32Q36 22 50 6Z", "#ffb02e", ST), p_("M50 18Q56 26 53 31Q50 34 47 31Q44 26 50 18Z", "#fff3b0"), l_("M50 34V44", ink, 3.5), r_(32, 43, 36, 42, 5, c, ST), p_("M32 48Q32 43 37 43H63Q68 43 68 48V58Q63 64 60 56Q55 50 52 60Q46 68 43 57Q38 52 36 60Q32 60 32 55Z", "#ffffffcc"), r_(22, 83, 56, 8, 4, "#e0a526", ST)]],
    arbol: ["Árbol", "#2f8f5b", c => [r_(43, 78, 14, 14, 2, "#7a4a2a", ST), p_("M50 14L72 40H62L80 62H68L88 82H12L32 62H20L38 40H28Z", c, ST), p_(starD(50, 13, 11), "#ffd21f", 2), c_(44, 44, 4, "#e5484d"), c_(58, 56, 4, "#ffd21f"), c_(38, 68, 4, "#9fd3ea"), c_(64, 73, 4, "#e5484d")]],
    regalo: ["Regalo", "#e5484d", c => [r_(16, 44, 68, 44, 4, c, ST), r_(10, 30, 80, 17, 4, c, ST), r_(43, 30, 14, 58, 0, "#ffd21f", ST), p_("M50 30Q24 28 28 14Q38 6 50 30Z", "#ffd21f", ST), p_("M50 30Q76 28 72 14Q62 6 50 30Z", "#ffd21f", ST)]],
    copo: ["Copo", "#58b7e6", c => [l_([0, 60, 120].map(a => { const q = (r, b) => `${(50 + r * Math.cos((a + b) * Math.PI / 180)).toFixed(1)} ${(50 + r * Math.sin((a + b) * Math.PI / 180)).toFixed(1)}`; return `M${q(40, 0)}L${q(40, 180)}M${q(36, 22)}L${q(22, 0)}L${q(36, -22)}M${q(36, 202)}L${q(22, 180)}L${q(36, 158)}`; }).join(""), c, 6)]] } };
const STKF = Object.assign({}, ...Object.values(STK));
/* Letreros: figura más texto editable. */
const TAGS = { ojo: ["¡Ojo!", "burst", "#f6b3cb", "#3d2e52"], dato: ["Dato clave", "ribbon", "#d3bff0", "#3d2e52"], sabias: ["¿Sabías que…?", "bubble", "#8e7cc3", "#ffffff"], guarda: ["Guárdalo", "pill", "#b9d0f2", "#3d2e52"], comenta: ["Te leo en comentarios", "bubble", "#cfe2c9", "#3d2e52"], sigue: ["Sígueme", "pill", "#f39ab9", "#3d2e52"], mito: ["Mito", "burst", "#e5342b", "#ffffff"], real: ["Realidad", "burst", "#2f9e5b", "#ffffff"], parte: ["Parte 1", "ribbon", "#3d2e5c", "#ffffff"], tarea: ["Tu tarea", "paper", "#fde3ec", "#3d2e52"] };
const svgUri = (w, h, body) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 6}" height="${h * 6}" viewBox="${-7} ${-7} ${w + 14} ${h + 14}" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`);
const shapes = L => L.map(o => `<${o.t} fill="#fff" ${o.f === "none" ? 'fill-opacity="0"' : ""} stroke="#fff" stroke-width="${o.s + 9}"/>`).join("") + L.map(o => `<${o.t} fill="${o.f}" stroke="${o.k}" stroke-width="${o.s}"/>`).join("");
const uris = new Map();
function stkUri(k, col) { const id = k + col; if (!uris.has(id)) uris.set(id, svgUri(100, 100, shapes(STKF[k][2](col || STKF[k][1])))); return uris.get(id); }
function drawTag(g, it, w) {                        // devuelve el alto; dibuja centrado en 0,0
  const kind = TAGS[it.s][1], lines = it.text.split("\n"); let fs = w * .2; const f = n => g.font = `800 ${n}px "Nunito",sans-serif`; f(fs);
  const mw = Math.max(...lines.map(l => g.measureText(l).width), 1); fs = Math.min(fs, fs * w * .72 / mw); f(fs); const th = lines.length * fs * 1.1, h = th + w * (kind === "burst" ? .4 : .17), P = new Path2D(), W2 = w / 2, H2 = h / 2;
  if (kind === "burst") { const n = 18; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? .8 : 1; P.lineTo(Math.cos(a) * W2 * q, Math.sin(a) * H2 * q); } P.closePath(); }
  if (kind === "pill") P.roundRect(-W2, -H2, w, h, H2); if (kind === "ribbon") { P.moveTo(-W2, -H2); P.lineTo(W2, -H2); P.lineTo(W2 - h * .28, 0); P.lineTo(W2, H2); P.lineTo(-W2, H2); P.lineTo(-W2 + h * .28, 0); P.closePath(); }
  if (kind === "paper") P.rect(-W2, -H2, w, h); if (kind === "bubble") { P.roundRect(-W2, -H2, w, h, Math.min(H2, w * .09)); P.moveTo(-W2 * .5, H2 - 1); P.lineTo(-W2 * .62, H2 + h * .3); P.lineTo(-W2 * .15, H2 - 1); }
  g.lineJoin = "round"; g.strokeStyle = "#fff"; g.lineWidth = w * .045; g.stroke(P); g.fillStyle = it.c1; g.fill(P); if (kind === "paper") { g.fillStyle = "#ffffff90"; g.fillRect(-w * .14, -H2 - h * .1, w * .28, h * .2); }
  g.fillStyle = it.c2; g.textAlign = "center"; g.textBaseline = "middle"; lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.1 + fs * .04)); return h;
}

/* ---------- Capas: foto, video o sticker encima del video ---------- */
const LAN = { none: "Fija", fade: "Aparece", pop: "Salta", up: "Sube", left: "Entra de lado", spin: "Gira" }, LLP = { none: "Quieto", pulse: "Late", float: "Flota", wobble: "Se mece", turn: "Da vueltas", tremble: "Vibra" };
const isVid = it => it.k === "img" && media.get(it.m)?.kind === "video", overClip = it => ({ id: it.id, m: it.m, a: it.off || 0, b: media.get(it.m).dur, speed: 1, vol: 0 });
async function drawImgItem(g, it, W, H, t, getFrame) {
  if (it.k === "gra") return drawGra(g, it, W, H, t);
  let im, iw, ih; const cl = { rm: "none", key: "#00d000", keyT: .3, soft: .3, br: 0, co: 0, sa: 0, te: 0, ...it };
  if (it.k === "stk") { if (STKF[it.s]) { im = image(stkUri(it.s, it.c1)); iw = ih = 100; if (!im.naturalWidth) return; } }
  else { const m = media.get(it.m); if (isVid(it)) { const f = await getFrame(overClip(it), clamp((it.off || 0) + t - it.t0, 0, m.dur - .03), t); if (!f) return; im = f.img; iw = f.w; ih = f.h; } else { im = image(m ? m.url : it.url); iw = im.naturalWidth; ih = im.naturalHeight; if (!iw) return; const q = gifEn(m, t - it.t0); if (q) { im = q; iw = q.width; ih = q.height; } }
    if (cl.rm !== "none") { let mask = null; if (cl.rm === "auto") try { mask = await Seg.mask(im, iw, ih, it.id, t); } catch (e) { window.segError?.(e); } if (cl.rm === "key" || mask) im = GL(im, iw, ih, cl, mask); } }
  const p = t - it.t0, left = it.t1 - t, e = clamp(p / .28, 0, 1), o = 1 - (1 - e) ** 3; let a = it.op ?? 1, s = 1, dx = 0, dy = 0, r = (it.rot || 0) * Math.PI / 180, w = it.size * W;
  if (it.an && it.an !== "none") a *= Math.min(e, clamp(left / .2, 0, 1)); if (it.an === "pop") s = e < 1 ? .4 + .6 * o + Math.sin(e * Math.PI) * .2 : 1; if (it.an === "up") dy = (1 - o) * H * .12; if (it.an === "left") dx = -(1 - o) * W * .6; if (it.an === "spin") { s = Math.max(.01, o); r -= (1 - o) * Math.PI * 1.5; }
  if (it.lp === "pulse") s *= 1 + .07 * Math.sin(p * 6); if (it.lp === "float") dy += Math.sin(p * 2.6) * H * .008; if (it.lp === "wobble") r += Math.sin(p * 4) * .13; if (it.lp === "turn") r += p * 1.6; if (it.lp === "tremble") { dx += (hash(Math.floor(t * 24)) - .5) * w * .05; dy += (hash(Math.floor(t * 24) + 40) - .5) * w * .05; }
  g.save(); g.globalAlpha = a;
  if (it.k === "stk") { g.translate(it.x * W + dx, it.y * H + dy); g.rotate(r); g.scale(s, s); let h = w; if (im) g.drawImage(im, -w / 2, -w / 2, w, w); else h = drawTag(g, it, w); boxes.set(it.id, [it.x * W - w / 2, it.y * H - h / 2, w, h]); return g.restore(); }
  if (it.full) { const R = cover(iw, ih, 0, 0, W, H); g.translate(W / 2 + dx, H / 2 + dy); g.scale(it.flip ? -s : s, s); g.drawImage(im, R[0] - W / 2, R[1] - H / 2, R[2], R[3]); boxes.set(it.id, [0, 0, W, H]); return g.restore(); }
  const sq = ["circle", "heart", "star", "hex"].includes(it.shp), h = sq ? w : w * ih / iw, P = shapePath(it.shp || "none", w, h);
  boxes.set(it.id, [it.x * W - w / 2, it.y * H - h / 2, w, h]); g.translate(it.x * W + dx, it.y * H + dy); g.rotate(r); g.scale(s, s);
  if (it.plate) { const q = w * .06; g.fillStyle = "#fbfaf7"; g.beginPath(); g.roundRect(-w / 2 - q, -h / 2 - q, w + 2 * q, h + 2 * q, q * 1.3); g.fill(); }
  if (it.bd) { g.strokeStyle = it.bc || "#ffffff"; g.lineWidth = Math.min(W, H) * .018; g.stroke(P); }
  g.save(); if (it.shp && it.shp !== "none") g.clip(P); if (it.flip) g.scale(-1, 1); g.drawImage(im, ...cover(iw, ih, -w / 2, -h / 2, w, h)); g.restore(); g.restore();
}
