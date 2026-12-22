"use strict";
/* Herramientas de la toma: filtros, máscaras, animaciones, recorte, voz, revertir, seguimiento y sustituir. */
const FILT = { none: ["Original"], manana: ["Mañana", { br: .12, co: .08, sa: .12, te: .12 }, [0, 0, .02], [.05, .03, -.02], .02], atardecer: ["Atardecer", { co: .1, sa: .15, te: .45 }, [.05, 0, .04], [.08, .03, -.05], 0], hielo: ["Hielo", { co: .1, sa: -.12, te: -.4 }, [-.02, .02, .07], [-.02, .01, .04], .02], cine: ["Cine", { co: .22, sa: -.05 }, [-.05, .02, .06], [.07, .03, -.04], .02], mate: ["Mate", { co: -.15, sa: -.18 }, [.03, .02, .03], [0, 0, 0], .1], lavanda: ["Lavanda", { br: .06, sa: -.05 }, [.05, 0, .1], [.03, 0, .04], .05], rosa: ["Rosa", { br: .1, sa: .05, te: .1 }, [.07, 0, .04], [.05, -.01, .02], .04], cafe: ["Café", { co: .08, sa: -.35, te: .5 }, [.05, .02, -.02], [.05, .03, -.03], .04], vivo: ["Vivo", { co: .15, sa: .5 }, [0, 0, 0], [0, 0, 0], 0], noche: ["Noche", { br: -.18, co: .2, sa: -.2, te: -.25 }, [-.02, 0, .08], [0, 0, .02], 0], bn: ["Blanco y negro", { sa: -1, co: .15 }, [0, 0, 0], [0, 0, 0], .02], periodico: ["Periódico", { sa: -1, co: .55, br: .06 }, [.02, .01, 0], [.03, .02, -.02], 0] };
const filterLook = c => { const f = FILT[c.fl]; if (!f || !f[1]) return c; const q = c.fi ?? .8, o = { ...c }; for (const k in f[1]) o[k] = clamp((c[k] || 0) + f[1][k] * q, -1, 1); o.t1 = f[2].map(x => x * q); o.t2 = f[3].map(x => x * q); o.lf = f[4] * q; return o; };
const CAN = { none: "Ninguna", fade: "Aparece", zoom: "Desde cerca", grow: "Crece", left: "Izquierda", right: "Derecha", up: "Desde abajo", down: "Desde arriba", spin: "Giro", flip: "Voltereta", bounce: "Rebote" };
const bounceO = x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; };
function clipAnim(c, p, D) {
  const o = { a: 1, s: 1, sx: 1, dx: 0, dy: 0, r: 0 }, d = Math.min(c.ad ?? .5, D / 2);
  const ap = (k, x) => { if (!k || k === "none" || x >= 1) return; x = clamp(x, 0, 1); const e = 1 - (1 - x) ** 3, q = 1 - e;
    if (k === "fade") o.a *= x; if (k === "zoom") { o.s *= 1 + q * .9; o.a *= Math.min(1, x * 2); } if (k === "grow") { o.s *= Math.max(.01, e); } if (k === "left") o.dx -= q * 1.05; if (k === "right") o.dx += q * 1.05; if (k === "up") o.dy += q * 1.05; if (k === "down") o.dy -= q * 1.05;
    if (k === "spin") { o.r -= q * Math.PI; o.s *= Math.max(.01, e); } if (k === "flip") o.sx *= Math.max(.01, Math.sin(e * Math.PI / 2)); if (k === "bounce") o.dy -= 1 - bounceO(x); };
  ap(c.ani, p / d); ap(c.ano, (D - p) / d); return o;
}
const MK = { none: "Ninguna", circle: "Círculo", round: "Tarjeta", heart: "Corazón", star: "Estrella", hex: "Hexágono", band: "Franja", half: "Mitad", tear: "Papel rasgado" };
function shapePath(k, w, h) {
  const P = new Path2D(), m = Math.min(w, h); if (k === "circle") P.arc(0, 0, m / 2, 0, PI2); else if (k === "heart" || k === "star") P.addPath(new Path2D(k === "heart" ? heart : starD(50, 53, 46, 5, .55)), new DOMMatrix([m / 78, 0, 0, m / 78, -50 * m / 78, -52 * m / 78]));
  else if (k === "hex") { for (let i = 0; i < 6; i++) P.lineTo(Math.cos(i * Math.PI / 3) * m / 2, Math.sin(i * Math.PI / 3) * m / 2); P.closePath(); } else if (k === "band") P.rect(-w * 2, -h / 4, w * 4, h / 2); else if (k === "half") P.rect(-w * 4, -h * 4, w * 4, h * 8);
  else if (k === "tear") { const n = 26; P.moveTo(-w / 2, -h / 2); for (let i = 1; i <= n; i++) P.lineTo(-w / 2 + i * w / n, -h / 2 + (hash(i) - .5) * h * .035); for (let i = 1; i <= n; i++) P.lineTo(w / 2 + (hash(i + 40) - .5) * w * .035, -h / 2 + i * h / n); for (let i = 1; i <= n; i++) P.lineTo(w / 2 - i * w / n, h / 2 + (hash(i + 80) - .5) * h * .035); for (let i = 1; i <= n; i++) P.lineTo(-w / 2 + (hash(i + 120) - .5) * w * .035, h / 2 - i * h / n); P.closePath(); }
  else P.roundRect(-w / 2, -h / 2, w, h, k === "round" ? m * .09 : 0); return P;
}
const layM = document.createElement("canvas"), layS = document.createElement("canvas");
function maskLayer(c, W, H) {                       // borra de layM lo que queda fuera de la figura
  const q = 1 + (c.mf || 0) * 45, s = c.ms ?? .8, G = layM.getContext("2d"); layS.width = Math.max(8, Math.round(W / q)); layS.height = Math.max(8, Math.round(H / q)); const g = layS.getContext("2d");
  g.scale(layS.width / W, layS.height / H); g.translate(W * (.5 + (c.mx || 0)), H * (.5 + (c.my || 0))); g.fill(shapePath(c.mk, W * s, ["round", "tear"].includes(c.mk) ? H * s : W * s));
  G.globalCompositeOperation = c.mi ? "destination-out" : "destination-in"; G.imageSmoothingQuality = "high"; G.drawImage(layS, 0, 0, W, H); G.globalCompositeOperation = "source-over";
}
/* Punto de la cabeza en un instante de la fuente, para mantenerla centrada. */
function trackAt(c, st) { const q = c.tp; if (!q) return null; const f = clamp((st - q.t) / q.d, 0, q.x.length - 1), i = Math.floor(f), j = Math.min(i + 1, q.x.length - 1), k = f - i; return [q.x[i] + (q.x[j] - q.x[i]) * k, q.y[i] + (q.y[j] - q.y[i]) * k]; }

/* ---------- Voz ---------- */
let rnn; const loadRnn = () => rnn ||= import(new URL("rnnoise-sync.js", document.baseURI).href).then(async m => { const M = m.default(); await M.ready; return M; });
const vkey = c => (c.nz ? "n" : "") + (c.vx ? "v" : "");
async function voiceBuf(m, k, say = () => {}) {
  m.vb ||= {}; if (m.vb[k]) return m.vb[k]; let b = await decode(m);
  if (k.includes("n")) {
    const M = await loadRnn(), st = M._rnnoise_create(0), pt = M._malloc(480 * 4), L = b.getChannelData(0), Rr = b.numberOfChannels > 1 ? b.getChannelData(1) : L, n = b.length, out = new Float32Array(n);
    for (let i = 0, k2 = 0; i < n + 480; i += 480, k2++) { const H = M.HEAPF32, o = pt >> 2; for (let j = 0; j < 480; j++) H[o + j] = i + j < n ? (L[i + j] + Rr[i + j]) * 16384 : 0; M._rnnoise_process_frame(st, pt, pt); const H2 = M.HEAPF32; for (let j = 0; j < 480; j++) { const q = i + j - 480; if (q >= 0 && q < n) out[q] = H2[o + j] / 32768; } if (k2 % 1500 === 0) { say(i / n); await new Promise(r => setTimeout(r)); } }
    M._rnnoise_destroy(st); M._free(pt); b = new AudioBuffer({ length: n, sampleRate: 48000, numberOfChannels: 1 }); b.copyToChannel(out, 0);
  }
  if (k.includes("v")) {                             // quita retumbe, aclara, empareja el volumen
    const x = new OfflineAudioContext(1, b.length, 48000), s = x.createBufferSource(); s.buffer = b; let n = s; const eq = (type, frequency, gain = 0, Q = .8) => { const f = x.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.gain.value = gain; f.Q.value = Q; n = n.connect(f); };
    eq("highpass", 85); eq("peaking", 260, -2.5); eq("peaking", 3400, 3.5); eq("highshelf", 9000, 2); const c = x.createDynamicsCompressor(); c.threshold.value = -26; c.ratio.value = 3.2; c.attack.value = .006; c.release.value = .16; c.knee.value = 12; n.connect(c).connect(x.destination); s.start(); b = await x.startRendering();
    const d = b.getChannelData(0), W = 4800, e = []; for (let i = 0; i + W < d.length; i += W) { let q = 0; for (let j = 0; j < W; j += 4) q += d[i + j] ** 2; e.push(Math.sqrt(q / W * 4)); } e.sort((p, q) => q - p); const lv = e[Math.floor(e.length * .15)] || .05, g = clamp(.16 / Math.max(lv, .004), .3, 9); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * g * 1.05) * .95;
  }
  const u = URL.createObjectURL(new Blob([wav(b.getChannelData(0), 48000)], { type: "audio/wav" })); return m.vb[k] = { buf: b, url: u };
}
/* Voz procesada que debe sonar en este instante de la vista previa. */
const voices = (T, L) => L.filter(o => T >= o.t0 && T < o.t1 && vkey(o.c) && media.get(o.c.m)?.vb?.[vkey(o.c)]).map(o => { const u = media.get(o.c.m).vb[vkey(o.c)].url; return { id: "v" + o.c.m + vkey(o.c) + o.i % 2, m: u, url: u, t0: o.t0, a: o.c.a, b: o.c.a + o.t1 - o.t0, rate: o.c.speed, vol: o.c.vol, fade: false }; });

/* ---------- Trabajos largos ---------- */
async function work(title, fn) {
  if (playing) stop(); const D = $("dlg"); let off = false; D.innerHTML = `<h2>${title}</h2><progress id="pr" max="1"></progress><p id="ps">Un momento…</p><div class="row"><button id="xno">Cancelar</button></div>`; $("xno").onclick = () => off = true; D.oncancel = e => { e.preventDefault(); off = true; }; D.showModal();
  try { return await fn((p, s) => { if (p != null) $("pr").value = p; if (s) $("ps").textContent = s; if (off) throw new Error("cancel"); }); } catch (e) { if (e.message !== "cancel") { console.error(e); toast("No se pudo completar en este navegador. Prueba en Chrome con un pedazo más corto.", 6000); } return null; } finally { D.oncancel = null; D.close(); }
}
async function reverseClip(c, say) {
  const m = media.get(c.m), M = Mediabunny, fps = 30, dur = c.b - c.a, N = Math.max(1, Math.round(dur * fps)), inp = new M.Input({ source: new M.BlobSource(m.file), formats: M.ALL_FORMATS }), tr = await inp.getPrimaryVideoTrack(); if (!tr || !await tr.canDecode()) throw new Error("decode");
  const k = Math.min(1, 1080 / Math.min(m.w, m.h)), W = Math.round(m.w * k / 2) * 2, H = Math.round(m.h * k / 2) * 2, sink = new M.CanvasSink(tr, { width: W, height: H, fit: "fill" }), out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() });
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"), vs = new M.CanvasSource(cv, { codec: "avc", bitrate: Math.round(W * H * fps * .16), keyFrameInterval: 1 }); out.addVideoTrack(vs, { frameRate: fps });
  let ab = null, as; try { const b = await decode(m), s0 = Math.floor(c.a * 48000), n = Math.min(b.length - s0, Math.floor(dur * 48000)); ab = new AudioBuffer({ length: n, sampleRate: 48000, numberOfChannels: b.numberOfChannels }); for (let q = 0; q < b.numberOfChannels; q++) ab.copyToChannel(b.getChannelData(q).slice(s0, s0 + n).reverse(), q); } catch { ab = null; }
  if (ab) { as = new M.AudioBufferSource({ codec: await M.canEncodeAudio("aac", { numberOfChannels: ab.numberOfChannels, sampleRate: 48000, bitrate: 160000 }) ? "aac" : "opus", bitrate: 160000 }); out.addAudioTrack(as); }
  await out.start(); let i = 0;
  try { for (let end = N; end > 0; end -= 16) { const st = Math.max(0, end - 16), ts = []; for (let f = st; f < end; f++) ts.push(clamp(c.a + (f + .5) / fps, c.a, c.b)); const fr = []; for await (const r of sink.canvasesAtTimestamps(ts)) fr.push(r?.canvas || fr.at(-1)); for (const f of fr.reverse()) { if (f) g.drawImage(f, 0, 0, W, H); await vs.add(i / fps, 1 / fps); i++; } say(i / N, `Invirtiendo: ${Math.round(i / N * 100)} %`); }
    vs.close(); if (as) { await as.add(ab); as.close(); } await out.finalize(); } catch (e) { try { await out.cancel(); } catch {} throw e; }
  return new File([out.target.buffer], "Al revés " + m.name.replace(/\.\w+$/, "") + ".mp4", { type: "video/mp4" });
}
async function trackClip(c, say) {
  const m = media.get(c.m), v = document.createElement("video"), step = .25; v.muted = true; v.playsInline = true; v.src = m.url; await new Promise((r, n) => { v.onloadeddata = r; v.onerror = n; }); await Seg.load(); const X = [], Y = [], old = Seg.mode, n = Math.max(2, Math.ceil((c.b - c.a) / step) + 1);
  try { for (let i = 0; i < n; i++) { await seekTo(v, clamp(c.a + i * step, c.a, c.b)); Seg.mode = "fast"; const k = await Seg.mask(v, m.w, m.h, "seguir" + i, i * 9); let x = X.at(-1) ?? .5, y = Y.at(-1) ?? .35;
      if (k) { const w = k.w, h = k.h, d = k.cv.getContext("2d").getImageData(0, 0, w, h).data; let top = -1; for (let r = 0; r < h && top < 0; r++) { let s = 0; for (let q = 0; q < w; q++) s += d[(r * w + q) * 4 + 3] > 140; if (s > w * .04) top = r; } if (top >= 0) { let sx = 0, s = 0; for (let r = top; r < Math.min(h, top + h * .16); r++) for (let q = 0; q < w; q++) if (d[(r * w + q) * 4 + 3] > 140) { sx += q; s++; } if (s) { x = sx / s / w; y = Math.min(.95, top / h + .13); } } }
      X.push(x); Y.push(y); say((i + 1) / n, "Buscando dónde estás en cada momento…"); } } finally { Seg.mode = old; v.removeAttribute("src"); v.load(); }
  const sm = A => A.map((_, i) => { let s = 0, w = 0; for (let j = -4; j <= 4; j++) if (A[i + j] != null) { const g = Math.exp(-j * j / 6); s += A[i + j] * g; w += g; } return +(s / w).toFixed(4); });
  return { t: c.a, d: step, x: sm(X), y: sm(Y) };
}
/* Cambia el archivo y conserva tamaño, fondo, efectos, textos y duración cuando alcanza. */
function swapTo(m) {
  const c = clipSel(), i = itemSel(), a = audSel();
  if (c && m.kind !== "audio") { const d = c.b - c.a; Object.assign(c, { m: m.id, a: 0, b: m.kind === "image" ? d : Math.min(d, m.dur), tp: null, trk: false }); if (m.kind === "video" && m.dur < d - .1) toast("El video nuevo es más corto, así que la toma quedó más corta."); else toast("Listo: se cambió el video y se conservaron los ajustes."); }
  else if (i?.k === "img" && m.kind !== "audio") { Object.assign(i, { m: m.id, url: undefined, off: 0, n: m.name }); if (m.kind === "video") i.t1 = Math.min(i.t1, i.t0 + m.dur); toast("Imagen o video sustituido."); }
  else if (a && m.kind === "audio") { const d = a.b - a.a; Object.assign(a, { m: m.id, a: 0, b: Math.min(Math.max(d, 1), m.dur) }); toast("Audio sustituido."); } else toast("Ese tipo de archivo no sirve para reemplazar lo que elegiste.");
}
const swapPick = () => { if (clipSel() || itemSel()?.k === "img") pick("video/*,image/*", "swap"); else if (audSel()) pick("audio/*,.mp3,.wav,.m4a,.opus,.ogg", "swap"); else toast("Toca primero la toma, la capa o la música que quieres sustituir."); };

/* ---------- Estilos de texto de un toque ---------- */
const LOOKT = {
  Hada: { font: "Fraunces", st: "box", c1: "#ffffff", c2: "#3d2e5c" }, Titular: { font: "Anton", st: "strip", c1: "#ffffff", c2: "#d8588c" }, Relieve: { font: "Anton", st: "ext", c1: "#ffd3e2", c2: "#8c3b5e" }, Doble: { font: "Nunito", st: "dbl", c1: "#ffffff", c2: "#8e7cc3" },
  Degradado: { font: "Montserrat", st: "grad", c1: "#ffd3e2", c2: "#a37be0" }, Hueco: { font: "Anton", st: "hollow", c1: "#ffffff", c2: "#ffffff" }, Elegante: { font: "Cormorant Garamond", st: "plain", c1: "#ffffff", c2: "#e8c27a" }, Subtítulo: { font: "Nunito", st: "word", c1: "#ffffff", c2: "#ffb3d1" },
  Resaltado: { font: "Montserrat", st: "strip", c1: "#3d2e52", c2: "#f6b3cb" }, Salvia: { font: "Fraunces", st: "dbl", c1: "#3b5a38", c2: "#dfeadc" }, Cómic: { font: "Anton", st: "line", c1: "#d3bff0", c2: "#3d2e52" }, Océano: { font: "Montserrat", st: "grad", c1: "#ffffff", c2: "#35b0ab" } };
function lookThumbs() { for (const e of document.querySelectorAll("canvas[data-lt]")) { const g = e.getContext("2d"), old = [...boxes]; g.fillStyle = "#6b6470"; g.fillRect(0, 0, e.width, e.height); drawText(g, { id: "mini", k: "text", text: "Aa Bb", x: .5, y: .5, size: 430, an: "none", t0: 0, t1: 9, ...LOOKT[e.dataset.lt] }, e.width, e.height, 1); boxes.clear(); old.forEach(o => boxes.set(...o)); } }
