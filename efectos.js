"use strict";
/* Efectos: animaciones de títulos, efectos de toma, transiciones y sonidos generados por código (originales, sin licencias de terceros). */
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const AN = { none: "Fija", fade: "Aparece", pop: "Salta", up: "Sube", down: "Cae", left: "Entra de lado", zoom: "Se acerca", spin: "Gira", stamp: "Sello", shake: "Tiembla", neon: "Neón", type: "Por palabras", letters: "Por letras", cursor: "Máquina con cursor", drop: "Letras que caen", roll: "Letras que ruedan", popl: "Letras que saltan", one: "Una palabra a la vez", glitch: "Interferencia", swing: "Columpio", unfold: "Se despliega" };
const LP = { none: "Quieto", pulse: "Late", float: "Flota", wave: "Ola", tremble: "Vibra" };
const EX = { none: "Corte", fade: "Se desvanece", up: "Sube", zoom: "Se encoge", left: "Sale de lado" };
const FX = { none: "Nada", spark: "Destellos", confetti: "Confeti", mark: "Marcador", under: "Subrayado" };
const TR = { none: "Corte", mix: "Mezcla", black: "A negro", flash: "Destello", slide: "Deslizar", push: "Hacia arriba", zoom: "Zoom", spin: "Giro", circle: "Círculo", blinds: "Persianas", glitch: "Interferencia", cut: "Tijera", magic: "Varita" };
const TRSND = { flash: "flash", slide: "fiu", push: "fiu", zoom: "fiu", spin: "rafaga", circle: "pop", blinds: "papel", glitch: "error", cut: "tijera", magic: "varita" };
const CFX = { none: "Ninguno", slow: "Acercar lento", out: "Alejar lento", pan: "Pasear", punch: "Golpe de zoom", shake: "Temblor", flash: "Destello", spark: "Destellos", vig: "Bordes oscuros", bw: "Blanco y negro", old: "Película antigua" };
const SND = { varita: "Varita mágica", mazo: "Mazo de juez", pop: "Pop", clic: "Clic", campana: "Campanita", exito: "Éxito", error: "Error", golpe: "Golpe grave", fiu: "Fiu", rafaga: "Ráfaga", flash: "Destello", suspenso: "Suspenso", teclas: "Teclas", tijera: "Tijera", papel: "Papel" };
const PRESETS = {
  Varita: { an: "letters", lp: "none", ex: "fade", fx: "spark", snd: "varita" }, Veredicto: { an: "stamp", lp: "none", ex: "fade", fx: "none", snd: "mazo" },
  Pop: { an: "pop", lp: "none", ex: "zoom", fx: "none", snd: "pop" }, Resaltador: { an: "fade", lp: "none", ex: "fade", fx: "mark", st: "plain", snd: "papel" },
  Celebrar: { an: "pop", lp: "pulse", ex: "fade", fx: "confetti", snd: "exito" }, Alerta: { an: "shake", lp: "none", ex: "none", fx: "none", snd: "error" },
  Máquina: { an: "letters", lp: "none", ex: "none", fx: "none", snd: "teclas" }, Impacto: { an: "zoom", lp: "none", ex: "fade", fx: "none", snd: "golpe" },
  Neón: { an: "neon", lp: "none", ex: "fade", fx: "none", st: "plain", snd: "flash" }, Barrido: { an: "left", lp: "none", ex: "left", fx: "under", snd: "fiu" } };

/* ---------- Sonidos ---------- */
const SR = 44100, PI2 = Math.PI * 2;
function synth(d, f) { const x = new Float32Array(Math.round(d * SR)); let mx = 1e-6; for (let i = 0; i < x.length; i++) { x[i] = f(i / SR, i); mx = Math.max(mx, Math.abs(x[i])); } for (let i = 0; i < x.length; i++) x[i] *= .8 / mx * Math.min(1, (x.length - i) / 400); return x; }
const noise = i => hash(i) * 2 - 1;
const band = () => { let l = 0, b = 0; return (x, fc, q = .5) => { const f = 2 * Math.sin(Math.PI * Math.min(fc, 7000) / SR); l += f * b; b += f * (x - l - q * b); return b; }; };
const tone = (t, f, k) => t < 0 ? 0 : Math.sin(PI2 * f * t) * Math.exp(-t * k);
const MAKE = {
  varita: () => synth(1.5, t => { let s = 0; [1047, 1319, 1568, 1976, 2349, 2637, 3136, 3951].forEach((f, k) => { const u = t - k * .065; s += tone(u, f, 6) + .35 * tone(u, f * 2.01, 9); }); return s; }),
  mazo: () => { const b = band(); return synth(.75, (t, i) => { let s = 0; for (const o of [0, .27]) { const u = t - o; if (u >= 0) s += tone(u, 175, 26) + .7 * tone(u, 410, 40) + .5 * tone(u, 930, 70) + (u < .02 ? noise(i) * .8 : 0); } return s + b(noise(i), 300) * .01; }); },
  pop: () => synth(.16, t => Math.sin(PI2 * (300 * t + 2600 * t * t)) * Math.exp(-t * 26)),
  clic: () => synth(.07, (t, i) => tone(t, 2100, 90) + noise(i) * Math.exp(-t * 400) * .6),
  campana: () => synth(1.4, t => tone(t, 1568, 4) + .5 * tone(t, 3140, 6) + .25 * tone(t, 4710, 9)),
  exito: () => synth(1.3, t => [523, 659, 784, 1047].reduce((s, f, k) => s + tone(t - k * .09, f, 3.6) + .3 * tone(t - k * .09, f * 2, 6), 0)),
  error: () => synth(.5, t => (t < .2 || t > .26) ? Math.sign(Math.sin(PI2 * (t < .2 ? 170 : 125) * t)) * .5 + Math.sin(PI2 * 85 * t) * .5 : 0),
  golpe: () => synth(1.1, (t, i) => Math.sin(PI2 * (42 * t + 9 * (1 - Math.exp(-t * 14)))) * Math.exp(-t * 4) + (t < .03 ? noise(i) * .3 : 0)),
  fiu: () => { const b = band(); return synth(.5, (t, i) => b(noise(i), 500 + 4200 * Math.sin(Math.PI * t / .5), .35) * Math.sin(Math.PI * t / .5) ** 2); },
  rafaga: () => { const b = band(); return synth(.9, (t, i) => b(noise(i), 250 + 1700 * Math.sin(Math.PI * t / .9), .5) * Math.sin(Math.PI * t / .9) ** 2); },
  flash: () => { const b = band(); return synth(.7, (t, i) => b(noise(i), 6500 * Math.exp(-t * 4) + 500, .6) * Math.exp(-t * 6) + tone(t, 2800, 9) * .2); },
  suspenso: () => { const b = band(); return synth(2, (t, i) => (Math.sin(PI2 * (90 * t + 70 * t * t)) * .5 + b(noise(i), 300 + 1900 * t, .4) * .5) * (t / 2) ** 2); },
  teclas: () => synth(1.1, (t, i) => { let s = 0; for (let k = 0; k < 10; k++) { const u = t - k * .105 - hash(k) * .03; if (u >= 0 && u < .06) s += noise(i) * Math.exp(-u * 160) + tone(u, 900 + 500 * hash(k + 9), 90); } return s; }),
  tijera: () => { const b = band(); return synth(.36, (t, i) => { const u = t < .17 ? t / .17 : (t - .19) / .15; return u < 0 || u > 1 ? 0 : b(noise(i), 3500 + 3000 * u, .3) * u * u + (u > .93 ? noise(i) : 0) * .5; }); },
  papel: () => { const b = band(); return synth(.45, (t, i) => b(noise(i), 2600 + 1800 * t, .9) * Math.sin(Math.PI * t / .45) * (.5 + .5 * hash(Math.floor(t * 140)))); }
};
function wav(x, SR = 44100) {
  const b = new DataView(new ArrayBuffer(44 + x.length * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); b.setUint32(4, 36 + x.length * 2, true); s(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, SR, true); b.setUint32(28, SR * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, "data"); b.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) b.setInt16(44 + i * 2, x[i] * 32767, true); return b.buffer;
}
const sfxLib = Object.keys(SND).map(k => { const x = MAKE[k](), file = new File([wav(x)], k + ".wav", { type: "audio/wav" }); return { id: "sfx-" + k, name: SND[k], kind: "audio", sfx: true, file, url: URL.createObjectURL(file), dur: x.length / SR, thumbs: [], rms: new Float32Array(0) }; });
const loadSfx = () => sfxLib.forEach(m => media.set(m.id, m)); loadSfx();
/* Pistas de audio más los sonidos pegados a títulos y uniones, que se mueven con ellos. */
function sounds() {
  const v = (id, k, t0, vol) => { const m = media.get("sfx-" + k); return { id, m: m.id, t0: Math.max(0, t0), a: 0, b: m.dur, vol, duck: false, fade: false }; };
  return [...S.audio, ...S.items.filter(i => isVid(i) && i.vol).map(i => ({ id: "o" + i.id, m: i.m, t0: i.t0, a: i.off || 0, b: Math.min(media.get(i.m).dur, (i.off || 0) + i.t1 - i.t0), vol: i.vol, duck: false, fade: false })), ...S.items.filter(i => SND[i.snd]).map(i => v("t" + i.id, i.snd, i.t0, i.sv ?? .7)),
    ...layout().filter(o => SND[o.c.trs] && S.clips[o.i + 1]).map(o => v("u" + o.c.id, o.c.trs, o.ov ? o.t1 - o.ov : o.t1 - .08, o.c.trv ?? .7))];
}

/* ---------- Adornos ---------- */
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * .28 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
function sparks(g, w, h, r, t, col, n = 16) { for (let i = 0; i < n; i++) { const c = t * (.7 + hash(i) * .6) + hash(i + 50), k = Math.floor(c), f = c - k, a = hash(i * 7 + k) * PI2, d = .85 + hash(i * 3 + k) * .35; g.fillStyle = i % 3 ? col : "#fff"; star(g, Math.cos(a) * w * d, Math.sin(a) * h * d, r * Math.sin(f * Math.PI) * (.5 + hash(i + 9))); } }
function confetti(g, u, p, col) { if (p > 2.4) return; const C = [col, "#f6b3cb", "#d3bff0", "#8ba888", "#8e7cc3", "#fff"]; for (let i = 0; i < 60; i++) { const a = -Math.PI / 2 + (hash(i) - .5) * 2.6, v = (700 + 900 * hash(i + 80)) * u; g.save(); g.globalAlpha *= clamp((2.4 - p) / .6, 0, 1); g.translate(Math.cos(a) * v * p, Math.sin(a) * v * p + 900 * u * p * p); g.rotate(p * (hash(i + 5) * 14 - 7)); g.fillStyle = C[i % 6]; g.fillRect(-9 * u, -5 * u, 18 * u, 10 * u * Math.cos(p * 9 + i)); g.restore(); } }

/* ---------- Títulos ---------- */
function drawText(g, it, W, H, t) {
  if (it.sf) return drawSubF(g, it, W, H, t);
  const u = Math.min(W, H) / 1080, fs = it.size * u, p = t - it.t0, left = it.t1 - t, c2 = it.c2, lp = it.lp || "none", ex = it.ex || "none", fx = it.fx || "none";
  g.save(); g.font = `${FONTS[it.font] || 700} ${fs}px "${it.font}",sans-serif`; g.textBaseline = "middle"; g.textAlign = "left";
  const lines = [], max = W * .86, sp = g.measureText(" ").width;
  for (const raw of it.text.split("\n")) { let cur = [], cw = 0; for (const word of raw.split(/\s+/).filter(Boolean)) { const ww = g.measureText(word).width; if (cur.length && cw + sp + ww > max) { lines.push({ cur, cw }); cur = []; cw = 0; } const x = cur.length ? cw + sp : 0; cur.push({ word, x }); cw = x + ww; } lines.push({ cur, cw }); }
  const lh = fs * 1.18, bw = Math.max(1, ...lines.map(l => l.cw)), bh = lines.length * lh, pad = fs * .36, cx = it.x * W, cy = it.y * H;
  boxes.set(it.id, [cx - bw / 2 - pad, cy - bh / 2 - pad, bw + 2 * pad, bh + 2 * pad]);
  if (it.an === "one") { const ws = it.text.split(/\s+/).filter(Boolean), dd = it.t1 - it.t0, q = ws.map(w => w.length + 2), T2 = q.reduce((x, y) => x + y, 0); let z = 0, k = 0; while (k < ws.length - 1 && p >= (z + q[k]) / T2 * dd) z += q[k++]; const u0 = p - z / T2 * dd, id = it.id, f0 = Math.min(fs * 1.5, fs * max / Math.max(1, g.measureText(ws[k] || "").width)); g.restore(); if (ws[k]) drawText(g, { ...it, id, text: ws[k], an: "pop", ex: "none", size: f0 / u, t0: t - u0, t1: t + 1 }, W, H, t); return; }
  const D = { swing: .9, unfold: .3, stamp: .16, spin: .4, zoom: .3, left: .35, down: .35 }[it.an] || .22, e = clamp(p / D, 0, 1), o = 1 - (1 - e) ** 3; let a = 1, s = 1, dx = 0, dy = 0, r = 0, sy = 1, gl = 0;
  switch (it.an) {
    case "fade": a = Math.min(e, clamp(left / .2, 0, 1)); break; case "pop": s = e < 1 ? .6 + .4 * o + Math.sin(e * Math.PI) * .12 : 1; a = Math.min(1, e * 2); break;
    case "up": dy = (1 - o) * fs; a = e; break; case "down": dy = -(1 - o) * fs * 3; a = e; break; case "left": dx = -(1 - o) * W * .7; a = e; break;
    case "zoom": s = 1 + (1 - o) * 1.8; a = e; break; case "spin": r = -(1 - o) * Math.PI; s = Math.max(.01, o); a = e; break;
    case "swing": r = Math.sin(p * 9) * .22 * Math.exp(-p * 2.6); a = Math.min(1, e * 5); break; case "unfold": sy = Math.max(.01, o); break; case "glitch": if (p < .5) { dx = (hash(Math.floor(p * 30)) - .5) * fs * .5; gl = fs * .09 * (1 - p / .5); } break;
    case "stamp": s = 2.6 - 1.6 * e * e; a = e; r = -.06; if (e === 1) { const k = Math.max(0, 1 - (p - D) / .22); dx = Math.sin(p * 95) * fs * .07 * k; dy = Math.cos(p * 80) * fs * .05 * k; } break;
    case "shake": dx = Math.sin(p * 70) * fs * .1 * Math.max(0, 1 - p / .55); break; case "neon": a = p < .65 && Math.sin(p * 75) + Math.sin(p * 31) < 0 ? .15 : 1; }
  if (lp === "pulse") s *= 1 + .045 * Math.sin(p * 6); if (lp === "float") dy += Math.sin(p * 2.6) * fs * .12; if (lp === "tremble") { dx += (hash(Math.floor(t * 24)) - .5) * fs * .06; dy += (hash(Math.floor(t * 24) + 40) - .5) * fs * .06; }
  if (ex !== "none") { const q = clamp(1 - left / .28, 0, 1), k = q * q; a *= 1 - k; if (ex === "up") dy -= k * fs * 1.5; if (ex === "zoom") s *= 1 - k * .8; if (ex === "left") dx += k * W * .7; }
  g.globalAlpha = a; g.translate(cx + dx, cy + dy); g.rotate(r); g.scale(s, s * sy);
  if (it.st === "strip") lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * lh, w = l.cw + fs * .5, q = fs * .1; g.fillStyle = c2; g.beginPath(); g.moveTo(-w / 2 + q, y - lh * .5); g.lineTo(w / 2 + q, y - lh * .5); g.lineTo(w / 2 - q, y + lh * .5); g.lineTo(-w / 2 - q, y + lh * .5); g.closePath(); g.fill(); });
  if (it.st === "box") { g.fillStyle = c2; g.beginPath(); g.roundRect(-bw / 2 - pad, -bh / 2 - pad * .6, bw + 2 * pad, bh + pad * 1.2, fs * .28); g.fill(); }
  if (fx === "mark" || fx === "under") lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * lh, k = clamp((p - .15 - i * .18) / .35, 0, 1), w = (l.cw + fs * .4) * (1 - (1 - k) ** 2); if (!k) return; g.fillStyle = it.st === "box" ? it.c1 : c2; if (fx === "mark" && it.st !== "box") g.fillRect(-l.cw / 2 - fs * .2, y - fs * .5, w, fs * 1.02); else { g.beginPath(); g.roundRect(-l.cw / 2 - fs * .1, y + fs * .5, w * .94, fs * .1, fs * .05); g.fill(); } });
  const len = it.text.length || 1, dur = it.t1 - it.t0, cps = Math.max(len / (dur * .55), 1 / .07); let acc = 0;
  const paint = (s, x, y, hot) => {
    if (gl) { g.save(); g.globalAlpha *= .7; g.fillStyle = "#ff2d6b"; g.fillText(s, x - gl, y); g.fillStyle = "#26e0e0"; g.fillText(s, x + gl, y); g.restore(); }
    if (it.st === "hollow") { g.lineJoin = "round"; g.lineWidth = fs * .05; g.strokeStyle = it.c1; return g.strokeText(s, x, y); }
    if (it.st === "ext") { g.fillStyle = c2; for (let q = 9; q; q--) g.fillText(s, x + q * fs * .016, y + q * fs * .016); }
    if (it.st === "dbl") { g.lineJoin = "round"; g.strokeStyle = "#ffffff"; g.lineWidth = fs * .4; g.strokeText(s, x, y); g.strokeStyle = c2; g.lineWidth = fs * .22; g.strokeText(s, x, y); }
    if (it.st === "grad") { g.lineJoin = "round"; g.lineWidth = fs * .12; g.strokeStyle = "#1b1a1acc"; g.strokeText(s, x, y); const q = g.createLinearGradient(0, y - fs * .42, 0, y + fs * .42); q.addColorStop(0, it.c1); q.addColorStop(1, c2); g.fillStyle = q; return g.fillText(s, x, y); }
    if (it.st === "line" || it.st === "word") { g.lineJoin = "round"; g.lineWidth = fs * .2; g.strokeStyle = it.st === "word" ? "#141014" : c2; g.strokeText(s, x, y); }
    if (it.an === "neon") { g.shadowColor = c2; g.shadowBlur = fs * .5; } else if (it.st === "plain" && fx !== "mark") { g.shadowColor = "#000a"; g.shadowBlur = fs * .22; g.shadowOffsetY = fs * .04; }
    g.fillStyle = hot ? c2 : it.c1; g.fillText(s, x, y); if (it.an === "neon") g.fillText(s, x, y);
  };
  lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * lh; for (const w of l.cur) {
    const n0 = acc, from = acc / len * dur; acc += w.word.length + 1; const to = acc / len * dur; if (it.an === "type" && p < from * .6) continue;
    const hot = it.st === "word" && p >= from && p < to, x = w.x - l.cw / 2;
    if (["drop", "roll", "popl"].includes(it.an)) { let pre = ""; [...w.word].forEach((ch, k) => { const q = clamp((p * Math.max(cps, 14) - n0 - k) / 5, 0, 1), cw = g.measureText(ch).width; if (q > 0) { g.save(); g.translate(x + g.measureText(pre).width + cw / 2, y); if (it.an === "drop") g.translate(0, -(1 - bounceO(q)) * fs * 1.6); if (it.an === "roll") { g.rotate(-(1 - q) * Math.PI * 1.2); g.globalAlpha *= q; } if (it.an === "popl") { const z = Math.max(.01, 1 - (1 - q) ** 3 + Math.sin(q * Math.PI) * .35); g.scale(z, z); } paint(ch, -cw / 2, 0, hot); g.restore(); } pre += ch; }); }
    else if (it.an === "letters" || it.an === "cursor" || lp === "wave") { let pre = ""; [...w.word].forEach((ch, k) => { if (!["letters", "cursor"].includes(it.an) || p * cps >= n0 + k) paint(ch, x + g.measureText(pre).width, y + (lp === "wave" ? Math.sin(p * 6 - (n0 + k) * .55) * fs * .12 : 0), hot); pre += ch; if (it.an === "cursor" && Math.floor(p * cps) === n0 + k && p * 3 % 1 < .7) { g.fillStyle = it.c1; g.fillRect(x + g.measureText(pre).width + fs * .05, y - fs * .42, fs * .07, fs * .84); } }); } else paint(w.word, x, y, hot);
  } });
  g.shadowColor = "transparent"; if (fx === "spark") sparks(g, bw / 2 + pad * 1.6, bh / 2 + pad * 1.8, fs * .3, p, it.st === "box" ? "#ffd3e2" : c2); if (fx === "confetti") confetti(g, u, p, c2); g.restore();
}

/* ---------- Efectos sobre la toma ---------- */
const clipLook = c => c.fx === "bw" ? { ...c, sa: -1, co: c.co + .15 } : c.fx === "old" ? { ...c, sa: -.75, te: c.te + .9, co: c.co + .1 } : c;
function clipMove(c, p, d) { if (c.fx === "slow") return [1 + .16 * p / Math.max(d, .1), 0, 0]; const q = p / Math.max(d, .1); if (c.fx === "out") return [1.16 - .16 * q, 0, 0]; if (c.fx === "pan") return [1.16, .06 - .12 * q, 0]; if (c.fx === "punch") return [1 + .28 * Math.exp(-p * 7), 0, 0]; if (c.fx === "shake") { const k = Math.floor(p * 24); return [1.05, (hash(k) - .5) * .022, (hash(k + 60) - .5) * .016]; } return [1, 0, 0]; }
function clipOver(g, c, W, H, p) {
  if (c.fx === "flash" && p < .4) { g.fillStyle = `rgba(255,255,255,${(1 - p / .4) ** 2})`; g.fillRect(0, 0, W, H); }
  if (c.fx === "vig" || c.fx === "old") { const q = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .55); q.addColorStop(0, "#0000"); q.addColorStop(1, "#000c"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  if (c.fx === "old") { const k = Math.floor(p * 16); g.fillStyle = "#fff5"; g.fillRect(hash(k) * W, 0, W * .002, H); for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(hash(k * 9 + i) * W, hash(k * 5 + i + 30) * H, W * .004 * hash(k + i), 0, PI2); g.fill(); } }
  if (c.fx === "spark") { g.save(); g.translate(W / 2, H / 2); sparks(g, W * .42, H * .42, W * .035, p, "#ffc9dd", 22); g.restore(); }
}

/* ---------- Transiciones ---------- */
function transition(g, k, A, B, p, W, H, t) {
  const e = p * p * (3 - 2 * p); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const z = (l, q, a) => { g.globalAlpha = a; g.drawImage(l, W * (1 - q) / 2, H * (1 - q) / 2, W * q, H * q); g.globalAlpha = 1; };
  const clip = f => { z(A, 1, 1); g.save(); g.beginPath(); f(); g.clip(); g.drawImage(B, 0, 0); g.restore(); };
  if (k === "black") return p < .5 ? z(A, 1, 1 - p * 2) : z(B, 1, p * 2 - 1);
  if (k === "flash") { z(p < .5 ? A : B, 1, 1); g.fillStyle = `rgba(255,255,255,${1 - Math.abs(p * 2 - 1)})`; return g.fillRect(0, 0, W, H); }
  if (k === "slide") { g.drawImage(A, -W * e, 0); return g.drawImage(B, W * (1 - e), 0); }
  if (k === "push") { g.drawImage(A, 0, -H * e); return g.drawImage(B, 0, H * (1 - e)); }
  if (k === "zoom") { z(A, 1 + e * .5, 1); return z(B, 1.5 - e * .5, e); }
  if (k === "spin") { const l = p < .5 ? A : B, q = p < .5 ? e : e - 1; g.save(); g.translate(W / 2, H / 2); g.rotate(q * Math.PI * .9); const s = 1 + Math.sin(p * Math.PI) * 1.1; g.scale(s, s); g.drawImage(l, -W / 2, -H / 2); return g.restore(); }
  if (k === "circle") return clip(() => g.arc(W / 2, H * .45, Math.hypot(W, H) * .62 * e, 0, PI2));
  if (k === "blinds") return clip(() => { for (let i = 0; i < 9; i++) g.rect(0, i * H / 9, W, H / 9 * e); });
  if (k === "glitch") { const l = p + (hash(Math.floor(t * 30)) - .5) * .5 < .5 ? A : B, a = Math.sin(p * Math.PI); for (let i = 0; i < 18; i++) { const y = Math.floor(i * H / 18), h = Math.ceil(H / 18), d = hash(i + Math.floor(t * 20) * 31) > .5 ? (hash(i * 5 + Math.floor(t * 20)) - .5) * W * .35 * a : 0; g.drawImage(l, 0, y, W, h, d, y, W, h); } g.globalCompositeOperation = "screen"; g.fillStyle = `rgba(255,0,90,${a * .18})`; g.fillRect(0, H * hash(Math.floor(t * 20)), W, H * .12); g.globalCompositeOperation = "source-over"; return; }
  if (k === "cut") { const s = W / 14, x = W * 1.1 * e - s; return clip(() => { g.moveTo(-s, 0); for (let y = 0, i = 0; y <= H + s; y += s, i++) g.lineTo(x + (i % 2) * s, y); g.lineTo(-s, H + s); g.closePath(); }); }
  if (k === "magic") { const m = W + H * .3, x = e * m * 1.1 - W * .05; clip(() => { g.moveTo(-9, 0); g.lineTo(x, 0); g.lineTo(x - H * .3, H); g.lineTo(-9 - H * .3, H); g.closePath(); }); const f = Math.sin(p * Math.PI); for (let i = 0; i < 46; i++) { const y = hash(i) * H; g.fillStyle = i % 3 ? "#ffc9dd" : "#fff"; star(g, x - y * .3 + (hash(i + 70) - .6) * W * .22, y, W * .045 * f * hash(i * 3 + Math.floor(t * 12))); } return; }
  z(A, 1, 1); z(B, 1, e);
}
