"use strict";
/* Interfaz: vista previa, línea de tiempo, paneles, guardado automático. */
const cv = $("cv"), ctx = cv.getContext("2d");
let fxSeg = "title", stopAt = null, T = 0, playing = false, sel = null, tab = "media", pps = 40, bgFor = "all", exporting = false;
const mob = () => innerWidth < 900;
const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clipSel = () => S.clips.find(c => c.id === sel), itemSel = () => S.items.find(i => i.id === sel), audSel = () => S.audio.find(a => a.id === sel);
let msgT; const toast = (s, ms = 3500) => { const m = $("msg"); ($("his").open ? $("his") : $("rec").open ? $("rview") : $("stage")).append(m); m.textContent = s; m.hidden = false; clearTimeout(msgT); if (ms) msgT = setTimeout(() => m.hidden = true, ms); };

/* ---------- Guardado en este navegador y deshacer ---------- */
const DB = new Promise(r => { try { const q = indexedDB.open("retazo", 1); q.onupgradeneeded = () => { q.result.createObjectStore("media", { keyPath: "id" }); q.result.createObjectStore("kv"); }; q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
async function idb(store, fn, mode = "readwrite") { const d = await DB; if (!d) return null; return new Promise(r => { try { const x = d.transaction(store, mode), q = fn(x.objectStore(store)); x.oncomplete = () => r(q?.result); x.onerror = x.onabort = () => r(null); } catch { r(null); } }); }
let hist = [JSON.stringify(S)], hp = 0, saveT;
function commit() { const j = JSON.stringify(S); if (j !== hist[hp]) { hist = hist.slice(Math.max(0, hp - 60), hp + 1); hist.push(j); hp = hist.length - 1; } save(); refresh(); }
function save() { clearTimeout(saveT); saveT = setTimeout(() => idb("kv", s => s.put(JSON.stringify(S), "proyecto")), 300); }
function go(d) { if (!hist[hp + d]) return; hp += d; S = JSON.parse(hist[hp]); save(); refresh(); }
function refresh() {
  T = clamp(T, 0, total()); if (!clipSel() && !itemSel() && !audSel()) sel = null;
  $("undo").disabled = hp < 1; $("redo").disabled = hp >= hist.length - 1; $("fmt").value = S.fmt; $("export").disabled = !total();
  const none = !(S.clips.length + S.items.length + S.audio.length); $("drop").hidden = S.clips.length + S.items.length > 0; document.body.classList.toggle("empty", none && tab === "media"); sizeCanvas(); timeline(); panel(); redraw();
}

/* ---------- Medios ---------- */
async function addFiles(files, onto, look) {
  for (const f of files) {
    const ext = f.name.split(".").pop().toLowerCase();
    const kind = f.type.startsWith("video") || ["mov", "mp4", "webm", "m4v"].includes(ext) && !f.type.startsWith("audio") ? "video" : f.type.startsWith("audio") || ["mp3", "wav", "m4a", "ogg", "opus"].includes(ext) ? "audio" : f.type.startsWith("image") ? "image" : null;
    if (!kind) { toast(`No reconozco "${f.name}".`); continue; }
    if (onto === "hisvoz") { await hKeep(hTo, f); $("msg").hidden = true; his(); continue; }
    if (["bg", "recbg", "img", "his", "stk"].includes(onto) && kind === "audio") { toast("Aquí elige una imagen o un video."); continue; }
    const m = { id: uid(), name: f.name, kind, file: f, bg: onto === "bg" || onto === "recbg" }; toast(`Abriendo ${f.name}…`, 0);
    try { await prep(m); } catch { toast(`Este navegador no puede abrir "${f.name}". Prueba en Chrome o conviértelo a MP4.`, 7000); continue; }
    media.set(m.id, m); if (!await idb("media", s => s.put({ id: m.id, name: m.name, kind, file: f, bg: m.bg }))) m.unsaved = true;
    if (kind === "image" && m.hole && (!onto || onto === "img") && !look) { bgFor = "all"; setBg(bgOf(m.id)); commit(); toast("Lo puse como marco. Tu video entra solo en el recuadro.", 5000); continue; }
    if (onto === "bg") setBg(bgOf(m.id)); else if (onto === "recbg") recBg(bgOf(m.id));
    else if (onto === "swap") swapTo(m); else if (onto === "his") hisMedia(m);
    else if (onto === "stk") { const t0 = Math.min(T, Math.max(0, total() - .5)), d = kind === "video" ? m.dur : Math.max(3, Math.min(8, m.gif?.dur || 0)); addImg({ m: m.id, n: m.name, x: .5, y: .35, size: .4, an: "pop", t0, t1: total() ? Math.min(t0 + d, Math.max(total(), t0 + 1)) : t0 + d, ...(kind === "video" ? { vol: 0 } : {}) }); T = Math.min(t0 + .4, itemSel().t1 - .05); }
    else if (onto === "img") addImg({ m: m.id, n: m.name, x: .5, y: .5, size: .55, shp: "round", ...(kind === "video" ? { t0: Math.min(T, Math.max(0, total() - .5)), t1: Math.min(total() || m.dur, Math.min(T, Math.max(0, total() - .5)) + m.dur), vol: 0 } : {}) });
    else if (kind === "audio") { const a = { id: uid(), m: m.id, t0: 0, a: 0, b: m.dur, vol: .5, duck: true, fade: true }; S.audio.push(a); sel = a.id; tab = "music"; for (const c of S.clips) analyse(media.get(c.m)); }
    else { const c = Object.assign(newClip(m), bgDef(S.bg)?.hole && !look?.fit ? { fit: "frame" } : {}, structuredClone(look || {})); if (kind === "video" || kind === "image") { S.clips.push(c); sel = c.id; tab = "cut"; } }
    $("msg").hidden = true; commit(); if (kind === "image" && ["img", "stk", "swap", undefined, null].includes(onto) && !look) pegRecuerda(m); if (!onto && !look && clipSel()?.m === m.id) alSubir(clipSel()); analyse(m).then(() => { timeline(); if (tab === "cut") panel(); });
  }
}
async function prep(m) {
  m.url = URL.createObjectURL(m.file); m.thumbs = [];
  if (m.kind === "image") { const im = image(m.url); await im.ready; if (!im.naturalWidth) throw 0; m.w = im.naturalWidth; m.h = im.naturalHeight; m.dur = 4; m.thumbs = [m.url]; try { m.hole = buscaHueco(im); } catch { m.hole = null; } try { m.gif = await gifCarga(m); } catch (e) { console.warn("No se pudo animar", e); } return; }
  const v = document.createElement(m.kind === "audio" ? "audio" : "video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = m.url;
  await new Promise((r, n) => { v.onloadedmetadata = r; v.onerror = n; setTimeout(n, 20000); });
  if (!isFinite(v.duration)) { v.currentTime = 1e7; await new Promise(r => { v.ondurationchange = () => isFinite(v.duration) && r(); setTimeout(r, 4000); }); }
  m.dur = v.duration; if (m.kind === "audio") return; if (!v.videoWidth) throw 0; m.w = v.videoWidth; m.h = v.videoHeight;
  (async () => { const n = clamp(Math.ceil(m.dur / 2), 1, 24), c = document.createElement("canvas"); c.width = 60; c.height = 75; const g = c.getContext("2d");
    for (let i = 0; i < n; i++) { await seekTo(v, (i + .3) * m.dur / n); g.drawImage(v, ...cover(m.w, m.h, 0, 0, 60, 75)); m.thumbs.push(c.toDataURL("image/jpeg", .6)); } v.removeAttribute("src"); v.load(); timeline(); panel(); })();
}
const bgOf = id => ({ k: media.get(id)?.kind === "video" ? "vid" : "img", v: id });
let pickTo = null; function pick(accept, onto) { const f = $("file"); f.accept = accept; f.value = ""; pickTo = onto; f.click(); }
$("file").onchange = e => typeof pickTo === "function" ? pickTo([...e.target.files]) : addFiles([...e.target.files], pickTo);

/* ---------- Vista previa ---------- */
const pool = []; let ac;                         // pocos <video>, reutilizados: los celulares limitan cuántos se abren
function player(c, make = true) {
  let p = pool.find(p => p.clip === c.id && p.m === c.m); if (p || !make) { if (p) p.used = performance.now(); return p; }
  p = pool.length < 6 ? null : pool.filter(p => !p.lock).sort((a, b) => (b.m === c.m) - (a.m === c.m) || a.used - b.used)[0];
  if (!p) { const v = document.createElement("video"); v.playsInline = true; v.preload = "auto"; p = { v }; pool.push(p); }
  if (p.m !== c.m) { p.v.src = media.get(c.m).url; p.m = c.m; } else p.v.pause();
  p.clip = c.id; p.used = performance.now(); p.v.preservesPitch = true; gain(p); return p;
}
function gain(p) { if (ac && !p.g) try { p.g = ac.createGain(); ac.createMediaElementSource(p.v).connect(p.g).connect(ac.destination); } catch {} }
const tunes = new Map(), bgv = new Map();
bgGet = async (b, t) => {
  const m = media.get(b.v); if (!m) return null; let v = bgv.get(b.v); const live = playing || $("rec").open, want = t % m.dur;
  if (!v) { v = document.createElement("video"); v.muted = v.loop = v.playsInline = true; v.preload = "auto"; v.src = m.url; bgv.set(b.v, v); }
  if (v.readyState < 2) await new Promise(r => { v.addEventListener("loadeddata", r, { once: true }); setTimeout(r, live ? 60 : 2000); });
  if (live) { const d = Math.abs(v.currentTime - want); if (v.paused) { if (d > .2) v.currentTime = want; v.play().catch(() => {}); } else if (playing && Math.min(d, m.dur - d) > .4) v.currentTime = want; } else { v.pause(); await seekTo(v, want); }
  return v.readyState >= 2 ? { img: v, w: v.videoWidth, h: v.videoHeight } : null;
};
async function frameOf(c, st) {
  const m = media.get(c.m); if (!m) return null; if (c.dib) return dibFrame(c, st);
  if (m.kind === "image") { const q = gifEn(m, st); if (q) return { img: q, w: q.width, h: q.height }; const im = image(m.url); return im.naturalWidth ? { img: im, w: m.w, h: m.h } : null; }
  const p = player(c), v = p.v; p.lock = true;
  try {
    if (v.readyState < 1) await new Promise(r => { v.addEventListener("loadedmetadata", r, { once: true }); setTimeout(r, 3000); });
    if (playing) {
      if (v.playbackRate !== c.speed) v.playbackRate = c.speed;
      const cv0 = vkey(c) && m.vb?.[vkey(c)] ? 0 : c.vol; if (p.g) p.g.gain.value = cv0; else v.volume = Math.min(1, cv0);
      const fin = v.ended || st > m.dur - .06; if (v.paused) { if (!fin) { if (!v.seeking && Math.abs(v.currentTime - st) > .12) v.currentTime = st; v.play().catch(() => {}); } } else if (!v.seeking && !fin && Math.abs(v.currentTime - st) > (p.guia ? 1.5 : .6)) v.currentTime = st;
    } else { v.pause(); await seekTo(v, st); }
    if (v.readyState < 2) await new Promise(r => { v.addEventListener("loadeddata", r, { once: true }); setTimeout(r, playing ? 60 : 1500); });
    if (v.readyState < 2) { falta = true; return null; } return { img: v, w: v.videoWidth, h: v.videoHeight };
  } finally { p.lock = false; }
}
const back = document.createElement("canvas");
let busy = false, dirty = false, falta = false, reint = 0;      // falta: el video aún no entrega el cuadro; se deja en pantalla el anterior en vez de un hueco
async function redraw() {
  if (exporting || $("rec").open) return; if (busy) { dirty = true; return; } busy = true;
  try { do { dirty = false; falta = false; Seg.mode = playing ? "live" : "still"; back.width = cv.width; back.height = cv.height; await drawAt(back.getContext("2d"), cv.width, cv.height, T, frameOf); if (!falta) { reint = 0; ctx.drawImage(back, 0, 0); marks(); } else if (!playing && reint++ < 25) setTimeout(redraw, 150); } while (dirty && !playing); } catch (e) { console.error(e); } finally { busy = false; }
}
window.redraw = redraw;
window.segError = () => { if (!segError.said) { segError.said = 1; toast("No se pudo cargar el recorte automático en este navegador. Prueba con pantalla verde o abre Retazo en Chrome.", 8000); } };
const grip = b => { const i = itemSel(); if (!i || i.full) return null; const a = i.k === "text" ? 0 : (i.rot || 0) * Math.PI / 180, x = b[2] / 2, y = b[3] / 2; return [clamp(b[0] + x + x * Math.cos(a) - y * Math.sin(a), 14, cv.width - 14), clamp(b[1] + y + x * Math.sin(a) + y * Math.cos(a), 14, cv.height - 14)]; };
let guides = false;
function marks() {
  const W = cv.width, H = cv.height;
  if (guides) { ctx.save(); ctx.fillStyle = "#d8588c40"; if (S.fmt === "9:16") { const z = ZONA; ctx.fillRect(0, 0, W, H * z.top); ctx.fillRect(0, H * (1 - z.bot), W, H * z.bot); ctx.fillRect(W * (1 - z.der), H * z.desde, W * z.der, H * (1 - z.bot - z.desde)); } ctx.restore(); }
  const b = !playing && sel && boxes.get(sel); if (b) { ctx.save(); ctx.strokeStyle = "#d8588c"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(...b); const h = grip(b); if (h) { ctx.setLineDash([]); ctx.fillStyle = "#f6b3cb"; ctx.strokeStyle = "#3d2e52"; ctx.beginPath(); ctx.arc(...h, 13, 0, 7); ctx.fill(); ctx.stroke(); } ctx.restore(); }
}
function sizeCanvas() {
  const [w, h] = SIZES[S.fmt], k = 540 / Math.min(w, h); if (cv.width !== w * k || cv.height !== h * k) { cv.width = w * k; cv.height = h * k; }
  const st = $("stage"), a = Math.min((st.clientWidth - 16) / w, (st.clientHeight - 16) / h); cv.style.width = w * a + "px"; cv.style.height = h * a + "px";
}
let last = 0, quieto = 0;
/* El video de la toma marca el paso: si se demora en cargar, el hilo lo espera; si va un poco corrido, el hilo se acomoda sin saltos. */
function guiar(L, dt) {
  const o = L.find(o => T >= o.t0 && T < o.t1); for (const p of pool) p.guia = false; if (!o || media.get(o.c.m)?.kind !== "video") return dt; const p = player(o.c, false), st = o.c.a + (T - o.t0) * o.c.speed; if (st > media.get(o.c.m).dur - .1) return dt; if (!p) { quieto += dt; return quieto > 4 ? dt : 0; } p.guia = true;
  const v = p.v; if (v.ended) return dt; if (v.seeking || v.paused || v.readyState < 3) { quieto += dt; return quieto > 4 ? dt : 0; } quieto = 0; const d = (v.currentTime - st) / o.c.speed - dt; return Math.abs(d) > 1.5 ? dt : Math.max(0, dt + clamp(d * .25, -dt, dt));
}
function tick(now) {
  if (!playing) return; const L = layout(), dt = Math.min(.2, (now - last) / 1000); last = now; T += guiar(L, dt);
  if (T >= total() || stopAt && T >= stopAt) { T = Math.min(T, total()); stop(); return; }
  for (const p of pool) { const o = L.find(o => o.c.id === p.clip) || S.items.find(i => i.id === p.clip); if (!o || T < o.t0 - .001 || T >= o.t1) p.v.pause(); }
  const nx = L.find(o => o.t0 > T); if (nx && nx.t0 - T < 1.5 && media.get(nx.c.m)?.kind === "video" && !player(nx.c, false)) { const p = player(nx.c); p.v.currentTime = nx.c.a; }
  const vo = S.audio.some(a => a.duck) && voiceAt(T, L);
  const vv = voices(T, L); for (const [id, e] of tunes) if (id[0] === "v" && !vv.some(a => a.id === id)) e.pause();
  for (const a of [...sounds(), ...vv]) { let e = tunes.get(a.id); if (e && e.m !== a.m) { e.pause(); e = null; } if (!e) { e = new Audio(a.url || media.get(a.m).url); e.d = 1; e.m = a.m; tunes.set(a.id, e); }
    e.d += ((a.duck && vo ? .28 : 1) - e.d) * .12; const g = audioGain(a, T), st = a.a + (T - a.t0) * (a.rate || 1); if (a.rate) e.playbackRate = a.rate; e.volume = clamp(g * e.d, 0, 1);
    if (T >= a.t0 && T < a.t0 + a.b - a.a) { if (!a.rate && e.paused && (e.ended || a.b - a.a < 3) && e.currentTime > st - .05 && e.currentTime > .01) continue; if (e.paused) { e.currentTime = st; e.play().catch(() => {}); } else if (Math.abs(e.currentTime - st) > .3 && a.b > 3) e.currentTime = st; } else e.pause(); }
  redraw(); headAt(true); requestAnimationFrame(tick);
}
const ICON = { p: '<svg class="i"><path fill="currentColor" d="M6 4v12l10-6z"/></svg>', s: '<svg class="i"><path stroke-width="4" d="M7 5v10M13 5v10"/></svg>' };
function play() { if (!total()) return; ac ||= window.AudioContext ? new AudioContext() : null; ac?.resume(); pool.forEach(gain); if (T >= total() - .05) T = 0; playing = true; quieto = 0; last = performance.now(); $("play").innerHTML = ICON.s; $("play").ariaLabel = "Pausar"; requestAnimationFrame(tick); }
function stop() { playing = false; stopAt = null; pool.forEach(p => p.v.pause()); bgv.forEach(v => v.pause()); tunes.forEach(e => { e.pause(); if (e.duration < 3) e.currentTime = 0; }); $("play").innerHTML = ICON.p; $("play").ariaLabel = "Reproducir"; headAt(); setTimeout(redraw, 30); }
/* Reproduce solo un pedazo, para ver el efecto recién elegido. */
const demo = (a, b) => { if (playing) stop(); T = clamp(a, 0, total()); if (T >= total() - .06) T = Math.max(0, total() - .1); play(); stopAt = Math.min(b, total()); };
const seek = t => { if (playing) stop(); T = clamp(t, 0, total()); headAt(); redraw(); };

/* Arrastrar sobre la imagen: mueve el texto, el logo o la toma */
cv.onpointerdown = e => {
  if (playing) stop(); const r = cv.getBoundingClientRect(), X = (e.clientX - r.left) / r.width * cv.width, Y = (e.clientY - r.top) / r.height * cv.height;
  const sb = sel && boxes.get(sel), gp = sb && grip(sb);
  if (gp && Math.hypot(X - gp[0], Y - gp[1]) < 30) {                // esquina rosa: tamaño y giro
    const i = itemSel(), cx = i.x * cv.width, cy = i.y * cv.height, d0 = Math.hypot(gp[0] - cx, gp[1] - cy), a0 = Math.atan2(gp[1] - cy, gp[0] - cx), s0 = i.size, r0 = i.rot || 0, tx = i.k === "text"; cv.setPointerCapture(e.pointerId);
    cv.onpointermove = q => { const x = (q.clientX - r.left) / r.width * cv.width - cx, y = (q.clientY - r.top) / r.height * cv.height - cy, z = s0 * Math.hypot(x, y) / d0; const v = tx ? clamp(z, 28, 220) : clamp(z, .05, 1.6); for (const o of i.sub ? S.items.filter(o => o.sub) : [i]) o.size = v; if (!tx) { let a = r0 + (Math.atan2(y, x) - a0) * 180 / Math.PI; a = ((a + 540) % 360) - 180; i.rot = Math.abs(a) < 5 ? 0 : Math.round(a); } redraw(); };
    cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = cv.onpointerup = cv.onpointercancel = null; commit(); }; return;
  }
  const hit = [...boxes].reverse().find(([, b]) => X >= b[0] && X <= b[0] + b[2] && Y >= b[1] && Y <= b[1] + b[3]);
  const o = hit ? S.items.find(i => i.id === hit[0]) : layout().find(o => T >= o.t0 && T <= o.t1)?.c; if (!o) return;
  select(o.id); if (o.ay) for (const s of S.items) if (s.ay) { s.y = s === o ? subAlto(o, T) : s.y; } const u = o.pp || o, x0 = u.x, y0 = u.y; let mv = false; cv.setPointerCapture(e.pointerId);
  cv.onpointermove = q => { const dx = (q.clientX - e.clientX) / r.width, dy = (q.clientY - e.clientY) / r.height; if (!mv && Math.hypot(dx, dy) < .012) return; mv = true;
    if (o.pp) { ppTodas(o, q => { q.pp.x = clamp(x0 + dx, .04, .96); q.pp.y = clamp(y0 + dy, .04, .96); }); return redraw(); } o.x = x0 + dx; o.y = y0 + dy; if (hit && Math.abs(o.x - .5) < .02) o.x = .5; if (o.sub) for (const s of S.items) if (s.sub) { s.x = o.x; s.y = o.y; s.ay = 0; } redraw(); };
  cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = cv.onpointerup = cv.onpointercancel = null; if (mv) commit(); };
};

/* ---------- Línea de tiempo ---------- */
function headAt(follow) { const x = T * pps, s = $("scroll"); $("head").style.left = 12 + x + "px"; $("clock").textContent = `${fmtT(T)} / ${fmtT(total())}`; if (follow && (x > s.scrollLeft + s.clientWidth - 60 || x < s.scrollLeft)) s.scrollLeft = x - 40; }
function timeline() {
  const L = layout(), W = Math.max($("scroll").clientWidth, total() * pps + 220); $("tl").style.width = W + "px";
  const box = (id, k, x, w, html) => `<div class="b ${k}${id === sel ? " sel" : ""}" data-id="${id}" style="left:${12 + x}px;width:${Math.max(8, w)}px">${html}<i class="l"></i><i class="r"></i></div>`;
  let h = '<div class="lane v">' + L.map(o => { const m = media.get(o.c.m), w = (o.t1 - o.t0) * pps; if (!m) return ""; const n = m.thumbs.length ? Math.min(240, Math.ceil(w / 34)) : 0, iw = w / 34 > 240 ? ` style="width:${(w / n).toFixed(1)}px"` : ""; let s = "";
    for (let i = 0; i < n; i++) s += `<img alt=""${iw} src="${o.c.dib ? dibThumb(o.c.dib) : m.thumbs[clamp(Math.floor((o.c.a + (i + .5) / n * (o.c.b - o.c.a)) / m.dur * m.thumbs.length), 0, m.thumbs.length - 1)]}">`;
    return box(o.c.id, "v", o.t0 * pps, w, s + (m.rms?.length ? "<canvas></canvas>" : "")); }).join("") + L.slice(0, -1).filter(o => o.ov || (o.t1 - o.t0) * pps > 34).map(o => `<button class="x${o.ov ? " on" : ""}" data-un="${o.c.id}" title="Transición" aria-label="Transición después de la toma ${o.i + 1}" style="left:${12 + (o.t1 - o.ov / 2) * pps}px"></button>`).join("") + ["", ...L.map(o => o.c.id)].map(id => { const n = ocs().filter(o => ocAt(o) === id).length, o = L.find(o => o.c.id === id); return n ? `<button class="oj" data-oj="${id}" title="Mostrar lo oculto" aria-label="Mostrar ${n} pedazo${n > 1 ? "s" : ""} oculto${n > 1 ? "s" : ""}" style="left:${12 + (o ? o.t1 : 0) * pps}px"><svg class="i"><path d="M2 10Q10 2 18 10Q10 18 2 10Z"/><circle cx="10" cy="10" r="2.500"/></svg>${n > 1 ? n : ""}</button>` : ""; }).join("") + "</div>";
  const lanes = (arr, a, b, f) => { const rows = []; for (const o of [...arr].sort((p, q) => a(p) - a(q))) { let r = rows.find(r => r.end <= a(o) + .001); if (!r) rows.push(r = { end: 0, h: "" }); r.end = b(o); r.h += f(o); } return rows.map(r => `<div class="lane">${r.h}</div>`).join(""); };
  h += lanes(S.items, i => i.t0, i => i.t1, i => box(i.id, i.k === "text" ? "t" : "g", i.t0 * pps, (i.t1 - i.t0) * pps, esc(i.k === "gra" ? nomIdea(i) : i.k === "text" ? i.text : i.k === "stk" ? i.text || STKF[i.s][0] : i.n || "Imagen")));
  h += lanes(S.audio, a => a.t0, a => a.t0 + a.b - a.a, a => box(a.id, "a", a.t0 * pps, (a.b - a.a) * pps, esc(media.get(a.m)?.name || "Música")));
  $("lanes").innerHTML = h;
  for (const e of document.querySelectorAll(".b.v canvas")) { const c = S.clips.find(c => c.id === e.parentNode.dataset.id), r = media.get(c.m).rms, w = e.width = Math.min(1500, Math.max(8, e.clientWidth)), g = e.getContext("2d"); e.height = 24; g.fillStyle = "#6f86b8"; let mx = .02; for (const v of r) if (v > mx) mx = v;
    for (let x = 0; x < w; x += 3) { const q = r[Math.floor((c.a + x / w * (c.b - c.a)) / STEP)] || 0, y = Math.max(1, q / mx * 22); g.fillRect(x, 24 - y, 2, y); } }
  const R = $("ruler"), dpr = Math.min(2, devicePixelRatio || 1), rw = Math.min(W, 15000 / dpr); R.width = rw * dpr; R.height = 30 * dpr; R.style.width = rw + "px"; R.style.height = "30px"; const g = R.getContext("2d"); g.scale(dpr, dpr); g.fillStyle = g.strokeStyle = "#3d2e52"; g.font = "600 13px Figtree,sans-serif";
  const st = [1, 2, 5, 10, 30, 60].find(s => s * pps > 50) || 120;
  for (let i = 0; i * st / 5 * pps < rw; i++) { const x = 12.5 + i * st / 5 * pps, big = i % 5 === 0; g.fillRect(x, 30 - (big ? 15 : 7), 1, 15); if (big) g.fillText(st >= 60 || i * st / 5 >= 60 ? `${Math.floor(i * st / 300)}:${String(i * st / 5 % 60).padStart(2, "0")}` : i * st / 5 + "", x + 4, 14); }
  headAt(); const c = clipSel(), i = c ? S.clips.indexOf(c) : -1; $("mvl").disabled = i < 1; $("mvr").disabled = i < 0 || i === S.clips.length - 1; $("del").disabled = $("dup").disabled = !sel; $("split").disabled = !total(); $("swp").disabled = !sel;
}
function select(id, show = true) { sel = id; if (show && tab === "fx" && !audSel() && !["img", "stk"].includes(itemSel()?.k)) fxSeg = itemSel()?.k === "text" ? "title" : clipSel() && fxSeg !== "clip" ? "trans" : fxSeg; else if (show) tab = itemSel() ? itemSel().k : audSel() ? "music" : clipSel() ? (["bg", "cut"].includes(tab) ? tab : "cut") : tab; document.querySelectorAll(".b").forEach(b => b.classList.toggle("sel", b.dataset.id === id)); timeline(); panel(); redraw(); }
$("ruler").onpointerdown = e => { const R = $("ruler"); R.setPointerCapture(e.pointerId); const f = q => seek((q.clientX - $("tl").getBoundingClientRect().left - 12) / pps); f(e); R.onpointermove = f; R.onpointerup = R.onpointercancel = () => R.onpointermove = null; };
$("lanes").onpointerdown = e => {
  const oj = e.target.closest("[data-oj]"); if (oj) { oj.onclick = () => unhide(oj.dataset.oj); return; }
  const un = e.target.closest("[data-un]"); if (un) { tab = "fx"; fxSeg = "trans"; select(un.dataset.un, false); return; }
  const b = e.target.closest(".b"); if (!b) { if (e.pointerType === "mouse") seek((e.clientX - $("tl").getBoundingClientRect().left - 12) / pps); return; }
  const id = b.dataset.id, was = id === sel, edge = e.target.matches("i.l") ? "l" : e.target.matches("i.r") ? "r" : null, X = e.clientX, start = JSON.stringify(S); if (playing) stop();
  if (!was && e.pointerType !== "mouse") { const up = q => { if (Math.abs(q.clientX - X) < 8) select(id); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); return; }
  if (!was) select(id); try { $("lanes").setPointerCapture(e.pointerId); } catch {} const L0 = layout(); let mv = false;
  const move = q => {
    const d = (q.clientX - X) / pps; if (!mv && Math.abs(q.clientX - X) < 4) return; mv = true; S = JSON.parse(start); const c = clipSel(), o = itemSel(), a = audSel();
    const snap = t => { for (const s of [T, 0, ...L0.flatMap(l => [l.t0, l.t1])]) if (Math.abs(s - t) * pps < 7) return s; return t; };
    if (c) { const m = media.get(c.m), max = m.kind === "image" ? 60 : m.dur; if (edge === "l") c.a = clamp(c.a + d * c.speed, 0, c.b - .1); else if (edge === "r") c.b = clamp(c.b + d * c.speed, c.a + .1, max); else { const n = document.querySelector(`.b[data-id="${id}"]`); n.classList.add("drag"); n.style.transform = `translateX(${q.clientX - X}px)`; return; } }
    if (o) { if (edge === "l") { const t = clamp(snap(o.t0 + d), isVid(o) ? Math.max(0, o.t0 - (o.off || 0)) : 0, o.t1 - .1); if (isVid(o)) o.off = (o.off || 0) + t - o.t0; o.t0 = t; } else if (edge === "r") o.t1 = Math.max(o.t0 + .1, snap(o.t1 + d)); else { const w = o.t1 - o.t0; o.t0 = Math.max(0, snap(o.t0 + d)); o.t1 = o.t0 + w; } }
    if (a) { if (edge === "l") { const k = clamp(d, -Math.min(a.a, a.t0), a.b - a.a - .2); a.a += k; a.t0 += k; } else if (edge === "r") a.b = clamp(a.b + d, a.a + .2, media.get(a.m).dur); else a.t0 = Math.max(0, snap(a.t0 + d)); }
    timeline(); if (c && edge) { const o = layout().find(o => o.c.id === id), o0 = L0.find(o => o.c.id === id), dx = edge === "l" ? (o0.t1 - o.t1) * pps : 0; if (dx) { let on = false; for (const n of $("lanes").querySelectorAll(".lane.v > *")) { if (n.dataset.id === id) on = true; if (on) n.style.transform = `translateX(${dx}px)${n.classList.contains("x") ? " rotate(45deg)" : n.classList.contains("oj") ? " translateX(-50%)" : ""}`; } } T = clamp(edge === "l" ? o.t0 : o.t1 - .04, 0, total()); headAt(); }      // el lado contrario al dedo se queda quieto y se ve el cuadro donde queda el corte
    redraw();
  };
  const up = q => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (!mv) return;
    const c = clipSel(); if (c && !edge) { const o = L0.find(o => o.c.id === id), mid = (o.t0 + o.t1) / 2 + (q.clientX - X) / pps; const rest = L0.filter(o => o.c.id !== id), at = rest.filter(o => (o.t0 + o.t1) / 2 < mid).length; S.clips.splice(S.clips.indexOf(c), 1); S.clips.splice(at, 0, c); } commit(); };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
};
function split() {
  const a = audSel(); if (a) { const k = T - a.t0; if (k > .1 && k < a.b - a.a - .1) { const n = { ...a, id: uid(), t0: T, a: a.a + k }; a.b = a.a + k; S.audio.push(n); return commit(); } }
  const i = itemSel(); if (i && T > i.t0 + .1 && T < i.t1 - .1) { S.items.push({ ...i, id: uid(), t0: T, snd: "", ...(isVid(i) ? { off: (i.off || 0) + T - i.t0 } : {}) }); i.t1 = T; return commit(); }
  const o = layout().find(o => T > o.t0 + .05 && T < o.t1 - .05); if (!o) return toast("Pon el hilo rosa en medio de una toma para cortarla.");
  const k = o.c.a + (T - o.t0) * o.c.speed, n = { ...structuredClone(o.c), id: uid(), a: k }; o.c.b = k; o.c.tr = "none"; o.c.trs = ""; S.clips.splice(o.i + 1, 0, n); for (const h of ocs()) if (h.tras === o.c.id) h.tras = n.id; sel = n.id; commit();
}
/* Ocultar: el pedazo sale del video, pero queda guardado detrás de un ojito en la tira. */
const ocs = () => S.oc ||= [];
/* Pregunta qué ocultar: todo el pedazo, o lo que está a un lado del hilo rosa. */
function hideAsk() {
  if (playing) stop(); const L = layout(), at = o => o && T > o.t0 + .1 && T < o.t1 - .1; let o = L.find(o => o.c.id === sel); if (!at(o)) { const q = L.find(at); if (q && !o) o = q; } if (!o) return toast("Toca primero el pedazo que quieres arreglar."); const ok = at(o), D = $("dlg"), b = (id, t, n, on) => `<button id="${id}" class="hq" ${on ? "" : "disabled"}><b>${t}</b><span>${n}</span></button>`; if (sel !== o.c.id) select(o.c.id, false);
  D.innerHTML = `<h2>¿Qué quieres ocultar?</h2>${b("hqr", "Lo de la derecha del hilo rosa", ok ? `Se esconden ${(o.t1 - T).toFixed(1)} s del final de esta toma` : "Pon primero el hilo rosa dentro de esta toma", ok)}${b("hql", "Lo de la izquierda del hilo rosa", ok ? `Se esconden ${(T - o.t0).toFixed(1)} s del comienzo de esta toma` : "Pon primero el hilo rosa dentro de esta toma", ok)}${b("hqa", "Este pedazo completo", S.clips.length > 1 ? "Queda guardado detrás de un ojito" : "Es tu única toma: divídela primero", S.clips.length > 1)}<div class="row"><button id="xno">Cancelar</button></div>`;
  const side = k => () => { D.close(); const c = clipSel(), p = c.a + (T - o.t0) * c.speed; c[k] = p; tab = "cut"; if (k === "a") T = o.t0; commit(); if (k === "b") seek(layout().find(x => x.c.id === c.id).t1 - .04); toast("Oculto, no borrado. Para recuperarlo, arrastra ese borde hacia afuera o usa Deshacer."); };
  $("hqr").onclick = side("b"); $("hql").onclick = side("a"); $("hqa").onclick = () => { D.close(); hide(); }; $("xno").onclick = () => D.close(); D.showModal();
}
function hide() {
  const c = clipSel(); if (!c) return toast("Toca primero el pedazo que quieres ocultar."); if (S.clips.length < 2) return toast("Es la única toma. Divídela primero y oculta solo un pedazo."); const i = S.clips.indexOf(c), prev = S.clips[i - 1]?.id || "";
  for (const o of ocs()) if (o.tras === c.id) o.tras = prev; const at = S.oc.findIndex(o => o.tras === prev); S.oc.splice(at < 0 ? S.oc.length : at + S.oc.filter(o => o.tras === prev && o.i <= i).length, 0, { c, tras: prev, i }); S.clips.splice(i, 1); sel = null; T = clamp(layout()[i]?.t0 ?? total(), 0, total()); commit(); toast("Oculto. Toca el ojito en la tira para volver a mostrarlo.");
}
function unhide(tras) {
  const L = ocs().filter(o => ocAt(o) === tras); if (!L.length) return; const p = S.clips.findIndex(c => c.id === tras); S.clips.splice(p + 1, 0, ...L.map(o => o.c)); S.oc = S.oc.filter(o => !L.includes(o)); sel = L[0].c.id; T = layout().find(o => o.c.id === sel).t0; tab = "cut"; commit(); toast(L.length > 1 ? `Volvieron ${L.length} pedazos.` : "El pedazo volvió a su lugar.");
}
const ocAt = o => !o.tras || S.clips.some(c => c.id === o.tras) ? o.tras : S.clips[Math.min(o.i, S.clips.length) - 1]?.id || "";
/* Corre el comienzo o el final de una toma de a poquitos. */
function nudge(k, d) { const c = clipSel(), m = media.get(c.m), max = m.kind === "image" ? 60 : m.dur, v = c[k]; c[k] = k === "a" ? clamp(c.a + d, 0, c.b - .1) : clamp(c.b + d, c.a + .1, max); if (c[k] === v) return toast(d < 0 === (k === "a") ? "Ya no hay más video hacia ese lado." : "Ya no se puede recortar más."); commit(); const o = layout().find(o => o.c.id === c.id); seek(k === "a" ? o.t0 + .01 : o.t1 - .04); }
function del() { const x = clipSel(); if (x) { const prev = S.clips[S.clips.indexOf(x) - 1]?.id || ""; for (const o of ocs()) if (o.tras === x.id) o.tras = prev; } for (const k of ["clips", "items", "audio"]) S[k] = S[k].filter(x => x.id !== sel); sel = null; commit(); }
function dup() { const c = clipSel(), i = itemSel(), a = audSel(); let n; if (c) S.clips.splice(S.clips.indexOf(c) + 1, 0, n = { ...structuredClone(c), id: uid() }); if (i) { const d = i.t1 - i.t0; S.items.push(n = { ...i, id: uid(), t0: i.t1, t1: i.t1 + d }); } if (a) S.audio.push(n = { ...a, id: uid(), t0: a.t0 + a.b - a.a }); if (n) sel = n.id; commit(); }
function shift(d) { const c = clipSel(), i = S.clips.indexOf(c); if (i < 0 || !S.clips[i + d]) return; S.clips.splice(i, 1); S.clips.splice(i + d, 0, c); commit(); }

/* ---------- Paneles ---------- */
const chips = (k, v, o) => `<div class="ch" role="group">${Object.entries(o).map(([a, n]) => `<button data-set="${k}" data-val="${a}" aria-pressed="${a === (v || "none")}">${n}</button>`).join("")}</div>`;
const sndPick = i => `<label><span>Sonido al aparecer</span><select id="s-snd" data-snd="snd"><option value="">Sin sonido</option>${Object.entries(SND).map(([a, n]) => `<option value="${a}" ${a === i.snd ? "selected" : ""}>${n}</option>`).join("")}</select></label>${i.snd ? rng("sv", "Volumen del sonido", i.sv ?? .7, 0, 1, .02, "%") : ""}`;
const layerUi = i => `<h2>Cómo entra</h2>${chips("an", i.an, LAN)}<h2>Mientras está</h2>${chips("lp", i.lp, LLP)}${sndPick(i)}<div class="row"><button data-do="seeT">Ver el efecto</button><button data-do="whole">Durante todo el video</button></div><div class="row"><button data-do="front">Traer al frente</button><button data-do="behind">Enviar atrás</button></div>`;
const TABS = { media: ["Tomas", "M3 5h14v10H3zM8 8l4 2-4 2z"], cut: ["Ajustes", "M4 6h12M4 14h12M8 4v4M13 12v4"], bg: ["Fondos", "M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4"], text: ["Textos", "M4 5h12M10 5v11"], fx: ["Efectos", "M4 16 13 7M11 5l4 4M5 3v4M3 5h4M15 13v4M13 15h4"], img: ["Capas", "M10 3 3 7l7 4 7-4zM3 11l7 4 7-4"], stk: ["Stickers", "M17 10a7 7 0 1 0-7 7zM10 17c0-4 3-7 7-7M7.500 8v.5M12 8v.5"], music: ["Música", "M8 14V4l8-1v10M8 14a2 2 0 1 1-2-2h2M16 13a2 2 0 1 1-2-2h2"] };
/* Cuatro pasos en vez de una lista larga: cada uno abre solo sus herramientas. */
const NAV = { v: ["Videos", ["media"], TABS.media[1]], a: ["Arreglar", ["cut", "bg"], "M4 6h12M4 14h12M8 4v4M13 12v4"], d: ["Decorar", ["gra", "sub", "text", "stk", "fx", "img"], "M10 16C4 12 3 9 3.400 6.800 4 4 8 3.400 10 6.600 12 3.400 16 4 16.600 6.800 17 9 16 12 10 16z"], m: ["Música", ["music"], TABS.music[1]] };
const SUBN = { cut: "Mi toma", bg: "Fondo", gra: "Formatos", sub: "Subtítulos", text: "Textos", stk: "Stickers", fx: "Efectos", img: "Encimar" }, groupOf = t => Object.keys(NAV).find(k => NAV[k][1].includes(t)), lastTab = {};
const goTab = t => { tab = t; if (document.body.classList.contains("empty") && t !== "media") { document.body.classList.remove("empty"); timeline(); } lastTab[groupOf(t)] = t; panel(true); };
$("tabs").innerHTML = Object.entries(NAV).map(([k, [n, , d]]) => `<button data-nav="${k}"><svg class="i"><path d="${d}"/></svg>${n}</button>`).join("");
$("tabs").onclick = e => { const b = e.target.closest("[data-nav]"); if (b) goTab(lastTab[b.dataset.nav] || NAV[b.dataset.nav][1][0]); };
$("sub").onclick = e => { const b = e.target.closest("[data-tab]"); if (b) goTab(b.dataset.tab); };
/* "Mi toma" se reparte en secciones cortas a partir de sus títulos. */
let cutSeg = "Básico"; const CUTS = { "Básico": ["", "Mejorar con un toque", "Tamaño"], Burbuja: ["Tu burbuja", "Láminas"], Voz: ["Voz", "Quitar pausas"], Filtros: ["Filtros", "Color"], Belleza: ["Retoque"], "Máscara": ["Máscara"] };
function cutParts(h) { const P = h.split(/(?=<h2>)/).map(x => [(x.match(/^<h2>(.*?)<\/h2>/) || [, ""])[1], x]), has = k => P.some(([t]) => CUTS[k].includes(t) && t); if (!has(cutSeg)) cutSeg = "Básico"; return `<div class="pill" role="group">${Object.keys(CUTS).filter(has).map(k => `<button data-cs="${k}" aria-pressed="${k === cutSeg}">${k}</button>`).join("")}</div>` + CUTS[cutSeg].map(t => P.filter(x => x[0] === t).map(x => x[1]).join("")).join(""); }
const rng = (k, l, v, a, b, s, u = "") => `<label><span>${l}<b data-v="${k}">${show(v, u)}</b></span><input type="range" id="r-${k}" data-k="${k}" data-u="${u}" min="${a}" max="${b}" step="${s}" value="${v}"></label>`;
const show = (v, u) => u === "%" ? Math.round(v * 100) + " %" : u === "x" ? (+v).toFixed(2) + "x" : u === "s" ? (+v).toFixed(1) + " s" : v;
const opts = (k, v, o) => `<div class="row" role="group">${Object.entries(o).map(([a, n]) => `<button data-set="${k}" data-val="${a}" aria-pressed="${a === String(v)}">${n}</button>`).join("")}</div>`;
let sil = { gap: .5, sens: .12 }, script = (() => { try { return localStorage.getItem("retazo-guion") || ""; } catch { return ""; } })(), perLine = 4, all = false;
const setScript = v => { script = v; try { localStorage.setItem("retazo-guion", v); } catch {} };
const silences = () => { const L = all ? S.clips : [clipSel()]; let n = 0, s = 0; for (const c of L) { const m = media.get(c.m); if (!m.rms?.length) continue; const p = speech(m, c.a, c.b, sil.gap, sil.sens); if (!p.length) continue; const keep = p.reduce((q, x) => q + x[1] - x[0], 0); if (c.b - c.a - keep > .15) { n += p.length - 1 + (p[0][0] - c.a > .1) + (c.b - p.at(-1)[1] > .1); s += (c.b - c.a - keep) / c.speed; } } return [n, s]; };
function panel(top) {
  const P = $("panel"), a = document.activeElement; if (!top && a && P.contains(a) && a.matches("textarea,input[type=range],input[type=color]")) return;
  const grp = groupOf(tab); lastTab[grp] = tab; for (const b of $("tabs").children) b.classList.toggle("on", b.dataset.nav === grp); const L2 = NAV[grp][1]; $("sub").innerHTML = L2.length > 1 ? L2.map(t => `<button data-tab="${t}" aria-pressed="${t === tab}">${SUBN[t]}</button>`).join("") : ""; const y = P.scrollTop; let h = ""; const c = clipSel(), i = itemSel(), au = audSel();
  if (tab === "media") {
    h = `<div class="row"><button class="go" data-do="add">Subir videos o fotos</button><button class="go" data-do="rec">Grabar con teleprompter</button></div><button data-do="pres">Grabar con presentación de fondo</button>${S.clips.length ? `<button class="go" data-tab2="gra">Editar con un formato</button>` : ""}<button data-do="his">${S.story?.esc.length ? "Abrir mi historia" : "Crear una historia por escenas"}</button>`;
    const v = [...media.values()].filter(m => m.kind !== "audio" && propia(m));
    h += v.length ? `<p>Toca + para volver a usar una toma al final.</p>` + v.map(m => `<div class="med"><b>${esc(m.name)}</b><span>${m.kind === "image" ? "foto" : fmtT(m.dur)}</span><button class="ic" data-reuse="${m.id}" aria-label="Agregar ${esc(m.name)}">+</button></div>`).join("") : `<p>Puedes subir varias tomas a la vez: quedan una detrás de otra, sin huecos.</p>`;
    h += `<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="guides" ${guides ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--tape)">Ver zonas que tapan TikTok e Instagram</label><button data-do="zona">Acomodar textos fuera de esas zonas</button><p>El proyecto se guarda solo en este navegador.</p><div class="row"><button data-do="new">Empezar un proyecto nuevo</button></div>`;
  }
  if (tab === "cut") {
    if (!c) h = `<h2>Toca una toma para arreglarla</h2><p>Está abajo, en la tira de tu video. Aquí te aparecen tamaño, velocidad, voz, filtros, belleza y máscaras.</p>`;
    else { const m = media.get(c.m), vid = m?.kind === "video", ix = S.clips.indexOf(c);
      h = `<div class="row"><button data-do="swap">Sustituir</button>${m?.kind === "video" ? `<button data-do="rev">Revertir</button>` : ""}</div>${recUi(c)}<h2>Tamaño</h2><details open><summary>Correr los bordes de este pedazo</summary><p>Ocultas un poquito sin borrar nada. Si te pasas, lo devuelves.</p><div class="nd"><span>Comienzo</span><button data-nd="a" data-d="-.1">Mostrar más</button><button data-nd="a" data-d=".1">Ocultar</button><span>Final</span><button data-nd="b" data-d=".1">Mostrar más</button><button data-nd="b" data-d="-.1">Ocultar</button></div></details>${c.pp ? "" : opts("fit", c.fit, { cover: "Llenar", contain: "Completa", frame: "En marco" }) + rng("scale", "Acercar", c.scale, .3, 3, .01, "x")}<div class="row"><button data-do="flip" aria-pressed="${c.flip}">Voltear espejo</button><button data-do="center">Volver al centro</button></div>${c.pp ? "" : `<button data-do="cara">Centrar mi cara</button>`}${vid ? `<button data-do="trk" aria-pressed="${!!c.trk}">Seguimiento de cámara: mantenerme centrada</button>` : ""}<details ${c.crl || c.crt || c.crr || c.crb ? "open" : ""}><summary>Recortar los bordes</summary>${rng("crl", "Izquierda", c.crl || 0, 0, .45, .01, "%")}${rng("crr", "Derecha", c.crr || 0, 0, .45, .01, "%")}${rng("crt", "Arriba", c.crt || 0, 0, .45, .01, "%")}${rng("crb", "Abajo", c.crb || 0, 0, .45, .01, "%")}</details>`;
      if (vid) { h += `${rng("speed", "Velocidad", c.speed, .5, 2, .05, "x")}${rng("vol", "Volumen", c.vol, 0, 2, .05, "%")}<h2>Voz</h2><div class="row"><button data-do="nz" aria-pressed="${!!c.nz}">Aislar voz</button><button data-do="vx" aria-pressed="${!!c.vx}">Mejorar voz</button></div>`;
        const ready = S.clips.every(c => media.get(c.m).rms || media.get(c.m).kind === "image"), [n, s] = ready ? silences() : [0, 0];
        h += `<h2>Quitar pausas</h2><p>Corta los silencios entre frase y frase.</p>${rng("gap", "Pausa mínima", sil.gap, .2, 1.5, .1, "s")}${rng("sens", "Ruido que cuenta como silencio", sil.sens, .03, .4, .01, "%")}${S.clips.length > 1 ? `<div class="row"><button data-do="all0" aria-pressed="${!all}">Esta toma</button><button data-do="all1" aria-pressed="${all}">Todas</button></div>` : ""}<button class="go" id="silb" data-do="sil" ${n ? "" : "disabled"}>${ready ? n ? `Quitar ${n} pausa${n > 1 ? "s" : ""} (${s.toFixed(1)} s)` : "No hay pausas para quitar" : "Escuchando el audio…"}</button>`; }
      h += `<h2>Filtros</h2><div class="ch">${Object.entries(FILT).map(([k, f]) => `<button data-set="fl" data-val="${k}" aria-pressed="${k === (c.fl || "none")}">${f[0]}</button>`).join("")}</div>${FILT[c.fl]?.[1] ? rng("fi", "Intensidad", c.fi ?? .8, 0, 1.2, .02, "%") : ""}`;
      h += `<h2>Máscara</h2>${chips("mk", c.mk, MK)}${c.mk && c.mk !== "none" ? rng("ms", "Tamaño", c.ms ?? .8, .1, 1.6, .01, "%") + rng("mx", "Izquierda o derecha", c.mx || 0, -.5, .5, .01, "%") + rng("my", "Arriba o abajo", c.my || 0, -.5, .5, .01, "%") + rng("mf", "Borde difuminado", c.mf || 0, 0, 1, .02, "%") + `<button data-do="mi" aria-pressed="${!!c.mi}">Invertir la máscara</button><p>Alrededor se ve el fondo que elijas en Fondos.</p>` : ""}`;
      h += `<h2>Retoque</h2><div class="ch">${Object.keys(LOOKS).map(n => `<button data-look="${n}">${n}</button>`).join("")}</div>${rng("sk", "Piel suave", c.sk || 0, 0, 1, .02, "%")}${rng("lu", "Luz", c.lu || 0, 0, 1, .02, "%")}${rng("sh", "Nitidez", c.sh || 0, 0, 1, .02, "%")}${rng("nr", "Limpiar el grano de la cámara", c.nr || 0, 0, 1, .02, "%")}<h2>Color</h2>${rng("br", "Brillo", c.br, -1, 1, .02, "%")}${rng("co", "Contraste", c.co, -1, 1, .02, "%")}${rng("sa", "Saturación", c.sa, -1, 1, .02, "%")}${rng("te", "Calidez", c.te, -1, 1, .02, "%")}<div class="row"><button data-do="color0">Quitar retoque y color</button><button data-do="colorall">Aplicar a todas</button></div>`; }
  }
  if (tab === "bg") {
    const cc = c || S.clips[0], b = cc?.pp ? cc.pp.bg || { k: "blur" } : bgFor === "one" && c ? clipBg(c) : S.bg;
    if (cc?.pp) h += "<p>Este fondo va detrás de tu presentación. Las láminas y la burbuja se cambian en Mi toma, Burbuja.</p>"; else if (cc) h += `<h2>Tu video sobre el fondo</h2>${opts("mode", cc.rm !== "none" ? cc.rm : cc.fit === "frame" ? "frame" : "none", { none: "Original", auto: "Recortarme", key: "Pantalla verde", frame: "En marco" })}`;
    if (cc && cc.rm !== "none") { h += rng("ch", "Cerrar el borde", cc.ch ?? .15, 0, 1, .02, "%") + rng("soft", "Suavidad del borde", cc.soft, 0, 1, .02, "%") + (cc.rm === "auto" ? "<p>Si se ve pared alrededor, súbele a Cerrar el borde. En pausa ves el recorte fino, igual al del video final.</p>" : ""); if (cc.rm === "key") h += rng("keyT", "Cuánto quitar", cc.keyT, .05, .9, .01, "%") + `<label style="display:flex;gap:10px;align-items:center"><input type="color" id="key" data-k="key" value="${cc.key}">Color de la tela</label>`; }
    if (S.clips.length > 1) h += `<div class="row"><button data-do="bgall" aria-pressed="${bgFor === "all"}">Todo el video</button><button data-do="bgone" aria-pressed="${bgFor === "one"}" ${c ? "" : "disabled"}>Solo esta toma</button></div>`;
    const g = l => l.map(x => `<button data-bg="${x.id}" class="${b.v === x.id ? "on" : ""}" title="${x.n}" aria-label="Fondo ${x.n}" style="background-image:url(${x.id}.jpg)"></button>`).join("");
    h += `<h2>Tu Aboga-Hada</h2><div class="grid">${g(BGS.filter(x => x.id.startsWith("hada-") && !x.hole))}</div><h2>Tu Aboga-Hada, con marco</h2><p>Elige uno y sube tu video: entra solo en el recuadro.</p><div class="grid">${g(BGS.filter(x => x.id.startsWith("hada-marco") && x.hole))}</div><h2>Temporada 1, por capítulos</h2><p>Con el número y el título ya puestos, y una franja libre para los subtítulos.</p><div class="grid">${g(BGS.filter(x => x.id.startsWith("hada-t1-")))}</div><h2>Derecho sin enredos</h2><div class="grid">${g(BGS.filter(x => x.id.startsWith("dse-")))}</div><h2>Tus imágenes y colores</h2><div class="grid"><button data-do="bgup" style="background-color:var(--up)">Subir foto o video</button><button data-do="blur" class="${b.k === "blur" ? "on" : ""}" style="background-color:var(--denim)">Video borroso</button>${myBgs(b, "bg")}</div><div class="grid c">${COLORS.map(x => `<button data-color="${x}" class="${b.v === x ? "on" : ""}" aria-label="Color ${x}" style="background:${x}"></button>`).join("")}</div>`;
  }
  if (tab === "text") {
    h = `<div class="row"><button class="go" data-do="title">Agregar título</button></div>`;
    if (i?.k === "text") h += `<label><span>Texto</span><textarea id="txt" rows="2">${esc(i.text)}</textarea></label>${i.sub ? "<p>El estilo se aplica a todos los subtítulos.</p>" : ""}<h2>Estilos listos</h2><div class="lts">${Object.keys(LOOKT).map(n => `<button data-lt0="${n}" title="${n}" aria-label="Estilo ${n}"><canvas data-lt="${n}" width="176" height="96"></canvas></button>`).join("")}</div>${opts("st", i.st, { plain: "Sombra", line: "Borde", box: "Caja", word: "Palabra activa", strip: "Cinta", ext: "Relieve", dbl: "Doble borde", grad: "Degradado", hollow: "Hueco" })}<label><span>Letra</span><select id="font">${Object.keys(FONTS).map(f => `<option ${f === i.font ? "selected" : ""}>${f}</option>`).join("")}</select></label>${rng("size", "Tamaño", i.size, 28, 220, 2)}<div class="row"><label>Letra<input type="color" id="c1" data-k="c1" value="${i.c1}"></label><label>${i.st === "word" ? "Palabra activa" : i.st === "line" ? "Borde" : ["box", "strip"].includes(i.st) ? "Caja" : i.st === "grad" ? "Segundo color" : i.st === "ext" ? "Relieve" : "Color del efecto"}<input type="color" id="c2" data-k="c2" value="${i.c2}"></label></div><button data-seg="title">Elegir efecto y sonido</button>`;
    h += `<button data-tab2="sub">Ir a los subtítulos</button>`;
  }
  if (tab === "sub") h = subUi(); if (tab === "gra") h = fmtUi(i);
  if (tab === "fx") {
    const ch = (k, v, o, cls = "ch") => `<div class="${cls}" role="group">${Object.entries(o).map(([a, n]) => `<button data-set="${k}" data-val="${a}" aria-pressed="${a === (v || "none")}">${n}</button>`).join("")}</div>`;
    const sn = (k, v, vk, vv) => `<label><span>Sonido</span><select id="s-${k}" data-snd="${k}"><option value="">Sin sonido</option>${Object.entries(SND).map(([a, n]) => `<option value="${a}" ${a === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>${v ? rng(vk, "Volumen del sonido", vv ?? .7, 0, 1, .02, "%") : ""}`;
    h = `<div class="seg">${Object.entries({ title: "Títulos", trans: "Transición", sound: "Sonidos", clip: "Tomas" }).map(([a, n]) => `<button data-seg="${a}" aria-pressed="${a === fxSeg}">${n}</button>`).join("")}</div>`;
    if (fxSeg === "title") h += i?.k === "text" ? `<h2>Efectos listos, con sonido</h2><div class="ch">${Object.keys(PRESETS).map(n => `<button data-pre="${n}">${n}</button>`).join("")}</div>${i.sub ? "<p>Se aplica a todos los subtítulos.</p>" : sn("snd", i.snd, "sv", i.sv)}<button data-do="seeT">Ver el efecto</button><h2>Cómo entra</h2>${ch("an", i.an, AN)}<h2>Mientras está</h2>${ch("lp", i.lp, LP)}<h2>Cómo sale</h2>${ch("ex", i.ex, EX)}<h2>Adorno</h2>${ch("fx", i.fx, FX)}` : `<p>Toca un título en la línea de tiempo o crea uno para ponerle efectos.</p><button class="go" data-do="title">Agregar título</button>`;
    if (fxSeg === "trans") { const n = S.clips.length - 1, ix = S.clips.indexOf(c);
      if (n < 1) h += `<p>Las transiciones van entre dos tomas. Sube otra o corta la que tienes.</p>`;
      else { h += `<div class="ch">${S.clips.slice(0, -1).map((q, k) => `<button data-uni="${q.id}" aria-pressed="${k === ix}">${k + 1} a ${k + 2}</button>`).join("")}</div>`;
        h += ix >= 0 && ix < n ? `${ch("tr", c.tr, TR)}${c.tr !== "none" ? rng("trd", "Duración", c.trd, .1, 1.5, .1, "s") : ""}${sn("trs", c.trs, "trv", c.trv)}<div class="row"><button data-do="seeU">Ver la transición</button><button data-do="trall">Usar en todas</button></div>` : `<p>Elige arriba la unión que quieres cambiar.</p>`; h += `<button data-do="alt">Disimular saltos con zoom alterno</button>`; } }
    if (fxSeg === "sound") h += `<p>Toca un nombre para oírlo. Con + lo pones donde está el hilo rosa.</p><div class="sn">${Object.entries(SND).map(([a, n]) => `<div class="med"><button data-hear="${a}">${n}</button><button class="ic" data-addsnd="${a}" aria-label="Poner ${n}">+</button></div>`).join("")}</div>`;
    if (fxSeg === "clip") h += c ? `<h2>Animación de entrada</h2>${chips("ani", c.ani, CAN)}<h2>Animación de salida</h2>${chips("ano", c.ano, CAN)}${rng("ad", "Duración", c.ad ?? .5, .1, 2, .1, "s")}<h2>Efecto</h2>${ch("fx", c.fx, CFX)}<div class="row"><button data-do="seeC">Ver el efecto</button><button data-do="fxall">Usar en todas las tomas</button></div>` : `<p>Toca una toma en la línea de tiempo para ponerle un efecto.</p>`;
  }
  if (tab === "img") {
    h = `<div class="row"><button class="go" data-do="imgup">Superponer foto o video</button><button data-do="logo">Logo Derecho sin enredos</button></div>`;
    if (i?.k === "img") { const v = isVid(i);
      h += `<div class="row"><button data-do="full" aria-pressed="${!!i.full}">Cubrir la pantalla</button><button data-do="swap">Sustituir</button><button data-do="iflip" aria-pressed="${!!i.flip}">Voltear</button></div>`;
      if (!i.full) h += `${chips("shp", i.shp, { none: "Recta", round: "Redondeada", circle: "Círculo", heart: "Corazón", star: "Estrella", hex: "Hexágono", tear: "Rasgada" })}<div class="row"><button data-do="bd" aria-pressed="${!!i.bd}">Borde</button><button data-do="plate" aria-pressed="${!!i.plate}">Tarjeta detrás</button>${i.bd ? `<input type="color" id="bc" data-k="bc" value="${i.bc || "#ffffff"}" aria-label="Color del borde" style="flex:none">` : ""}</div>${rng("size", "Tamaño", i.size, .05, 1.6, .01, "%")}${rng("rot", "Giro", i.rot || 0, -180, 180, 1)}`;
      h += rng("op", "Opacidad", i.op ?? 1, .05, 1, .01, "%"); if (v) h += rng("vol", "Volumen del video", i.vol || 0, 0, 1, .02, "%");
      h += `<h2>Quitarle el fondo</h2>${chips("rm", i.rm, { none: "No", auto: "Persona", key: "Pantalla verde" })}${i.rm && i.rm !== "none" ? rng("ch", "Cerrar el borde", i.ch ?? .15, 0, 1, .02, "%") : ""}${i.rm === "key" ? rng("keyT", "Cuánto quitar", i.keyT ?? .3, .05, .9, .01, "%") + `<label style="display:flex;gap:10px;align-items:center"><input type="color" id="key" data-k="key" value="${i.key || "#00d000"}">Color de la tela</label>` : ""}${layerUi(i)}`; }
    else h += `<p>Pon una foto, un video o tu logo encima. Tu voz sigue sonando debajo.</p>`;
    h += `<p>Arrástralo para moverlo. Con el punto rosa de la esquina cambias el tamaño y lo giras.</p>`;
  }
  if (tab === "stk") {
    if (i?.k === "stk") h = `<h2>${esc(STKF[i.s]?.[0] || "Letrero")}</h2>${i.text != null ? `<label><span>Texto</span><textarea id="txt" rows="2">${esc(i.text)}</textarea></label>` : ""}<div class="row"><label>Color<input type="color" id="c1" data-k="c1" value="${i.c1}"></label>${i.text != null ? `<label>Letra<input type="color" id="c2" data-k="c2" value="${i.c2}"></label>` : ""}</div>${rng("size", "Tamaño", i.size, .05, 1.6, .01, "%")}${rng("rot", "Giro", i.rot || 0, -180, 180, 1)}${layerUi(i)}<h2>Agregar otro</h2>`;
    else h = `<p>Toca uno para ponerlo donde está el hilo rosa. Luego lo arrastras, lo agrandas y le cambias el color.</p>`;
    h += `<button class="go" data-do="stkup">Subir mis stickers o GIF</button>${pegUi()}<h2>Letreros</h2><div class="ch">${Object.entries(TAGS).map(([k, [n, , a, b]]) => `<button data-tag="${k}" style="background:${a};color:${b}">${n}</button>`).join("")}</div>`;
    for (const [n, L] of Object.entries(STK)) h += `<h2>${n}</h2><div class="stks">${Object.entries(L).map(([k, [m, c]]) => `<button data-stk="${k}" title="${m}" aria-label="${m}"><img alt="" src="${stkUri(k, c)}"></button>`).join("")}</div>`;
  }
  if (tab === "music") {
    h = `<div class="row"><button class="go" data-do="mus">Subir música o voz</button></div>`;
    h += au ? `<h2>${esc(media.get(au.m)?.name || "")}</h2>${rng("vol", "Volumen", au.vol, 0, 1, .02, "%")}<div class="row"><button data-do="duck" aria-pressed="${au.duck}">Bajar cuando hablo</button><button data-do="fade" aria-pressed="${au.fade}">Entrar y salir suave</button><button data-do="swap">Sustituir</button></div>` : `<p>${S.audio.length ? "Toca la pista en la línea de tiempo para ajustarla." : "Sube un MP3 o una nota de voz. La música puede bajar sola cuando hablas."}</p>`;
  }
  if (tab === "cut" && c?.pp) h += ppUi(c); if (tab === "cut" && c) h = cutParts(h); P.innerHTML = h; if (tab === "text") lookThumbs(); if (tab === "gra" && i?.k !== "gra") miniF(); P.scrollTop = top ? 0 : y;
}
const myBgs = (b, at) => [...media.values()].filter(m => m.kind === "image" && propia(m) || m.bg && m.kind === "video").map(m => `<button data-${at}="${m.id}" class="${b.v === m.id ? "on" : ""}" title="${esc(m.name)}" aria-label="Fondo ${esc(m.name)}" style="background-color:var(--denim);background-image:url(${m.kind === "video" ? m.thumbs[0] || "" : m.url})">${m.kind === "video" ? "Video" : ""}</button>`).join("");
const LOOKS = { Natural: { sk: .45, lu: .25, sh: .15, te: 0 }, Estudio: { sk: .6, lu: .5, sh: .25, te: .05 }, Cálido: { sk: .5, lu: .35, sh: .15, te: .3 }, Quitar: { sk: 0, lu: 0, sh: 0, te: 0 } };
const warmSeg = () => { toast("Cargando el recorte. La primera vez tarda un poco…", 0); Seg.load().then(() => { redraw(); return Seg.loadFine(); }).then(ok => { $("msg").hidden = true; if (!ok) toast("Este equipo usa el recorte sencillo: el fino no está disponible aquí.", 5000); redraw(); }).catch(window.segError); };
const target = () => tab === "fx" ? fxSeg === "title" ? itemSel() : clipSel() : tab === "cut" ? clipSel() : tab === "bg" ? clipSel() || S.clips[0] : tab === "music" ? audSel() : itemSel();
function setK(k, v) {
  if (k === "gap" || k === "sens") { sil[k] = v; const [n, s] = silences(), b = $("silb"); b.disabled = !n; b.textContent = n ? `Quitar ${n} pausa${n > 1 ? "s" : ""} (${s.toFixed(1)} s)` : "No hay pausas para quitar"; return; }
  if (k === "per") { perLine = v; return; } const o = target(); if (!o) return; if (k.startsWith("p_")) return ppK(o, k.slice(2), v);
  if (k === "mode") { const L = bgFor === "all" ? S.clips : [o]; for (const c of L) { c.rm = v === "auto" || v === "key" ? v : "none"; if (v === "frame") { c.fit = "frame"; c.x = c.y = 0; } else if (c.fit === "frame") c.fit = "cover"; } if (v === "auto") warmSeg(); return; }
  if (tab === "bg" && bgFor === "all") return S.clips.forEach(c => c[k] = v);
  if (k === "scale" && o.rm === "auto" && tab === "cut") o.y += (Math.min(o.scale, 1) - Math.min(v, 1)) / 2;      // recortada, sigue apoyada abajo
  if (o.sub && k !== "text") return S.items.forEach(s => { if (s.sub) { s[k] = v; if (k === "st") s.sf = ""; } }); o[k] = v;
}
const seeT = () => { const i = itemSel(); if (i) demo(i.t0, Math.min(i.t1, i.t0 + 2)); }, seeU = () => { const o = layout().find(o => o.c.id === sel); if (o) demo(o.t1 - o.ov - .5, o.t1 + .5); }, seeC = () => { const o = layout().find(o => o.c.id === sel); if (o) demo(o.t0, Math.min(o.t1, o.t0 + 2)); };
const afterFx = () => { if (tab !== "fx") return; if (fxSeg === "title") seeT(); if (fxSeg === "trans") seeU(); if (fxSeg === "clip") seeC(); };
let heard; const hear = k => { heard?.pause(); heard = new Audio(media.get("sfx-" + k).url); heard.volume = .8; heard.play().catch(() => {}); };
function setBg(b) { const c = clipSel(), con = (bgFor === "one" && c ? [c] : S.clips).filter(q => q.pp); if (con.length) { for (const q of con) q.pp.bg = b.k === "blur" ? null : b; if (bgFor === "one" || con.length === S.clips.length) { S.bg = bgFor === "one" ? S.bg : b; return; } } if (bgFor === "one" && c) c.bg = b; else { S.bg = b; S.clips.forEach(c => { if (!c.pp) c.bg = null; }); } if (bgDef(b)?.hole) for (const q of bgFor === "one" && c ? [c] : S.clips) if (!q.pp && q.rm === "none" && q.fit !== "frame") Object.assign(q, { fit: "frame", x: 0, y: 0, scale: 1 }); subsAlMarco(); const x = c || S.clips[0]; if (x && x.rm === "none" && x.fit === "cover" && b.k !== "blur") toast("Para ver el fondo, elige Recortarme o En marco."); }
function addImg(o) { const i = { id: uid(), k: "img", x: .2, y: .07, size: .3, t0: 0, t1: total() || 5, an: "fade", n: "Logo", ...o }; S.items.push(i); sel = i.id; tab = "img"; }
const newText = o => ({ id: uid(), k: "text", text: "Escribe tu título", x: .5, y: .2, size: 84, st: "box", font: "Nunito", c1: "#ffffff", c2: "#3d2e5c", an: "pop", ...o });
async function makeSubs() {
  const words = script.trim().split(/\s+/).filter(Boolean); if (!words.length) return toast("Primero pega tu guion en el cuadro."); toast("Buscando dónde hablas…", 0);
  for (const c of S.clips) await analyse(media.get(c.m));
  const chunks = []; let cur = []; for (const w of words) { cur.push(w); if (cur.length >= perLine || /[.!?…:;]$/.test(w) || /,$/.test(w) && cur.length > perLine / 2) { chunks.push(cur.join(" ")); cur = []; } } if (cur.length) chunks.push(cur.join(" "));
  const seg = layout().flatMap(o => { const m = media.get(o.c.m); return m.kind === "video" ? speech(m, o.c.a, o.c.b, .3, sil.sens).map(([a, b]) => [o.t0 + (a - o.c.a) / o.c.speed, o.t0 + (b - o.c.a) / o.c.speed]) : []; }); if (!seg.length) seg.push([0, total()]);
  const len = seg.reduce((s, x) => s + x[1] - x[0], 0), at = p => { let k = p * len; for (const [a, b] of seg) { if (k <= b - a + 1e-6) return a + k; k -= b - a; } return seg.at(-1)[1]; };
  const wt = chunks.map(c => c.length + 3 + (/[.!?…]$/.test(c) ? 3 : 0)), sum = wt.reduce((a, b) => a + b); let acc = 0; const style = S.items.find(i => i.sub);
  S.items = S.items.filter(i => !i.sub); chunks.forEach((c, i) => { const t0 = at(acc / sum + 1e-7); acc += wt[i]; const t1 = at(acc / sum); if (t1 - t0 > .03) S.items.push(newText({ size: 72, st: "word", c2: "#ffb3d1", an: "none", y: subY(), ...(style || {}), id: uid(), sub: true, text: c, t0, t1 })); });
  $("msg").hidden = true; sel = S.items.find(i => i.sub)?.id; T = itemSel()?.t0 || 0; commit(); toast(`${S.items.filter(i => i.sub).length} subtítulos creados. Revisa los tiempos.`);
}
async function voiceDo(k) { const c = clipSel(), v = !c[k]; c[k] = v; const key = vkey(c); if (key && !media.get(c.m).vb?.[key]) { const ok = await work("Trabajando en tu voz", say => voiceBuf(media.get(c.m), key, p => say(p, "Quitando el ruido de fondo…"))); if (!ok) c[k] = !v; } commit(); if (vkey(c)) toast("Dale reproducir para oírla."); }
const DO = {
  add: () => pick("video/*,image/*"), bgup: () => pick("image/*,video/*", "bg"), imgup: () => pick("image/*,video/*", "img"), stkup: () => pick("image/*,.gif,.webp,video/*", pegSube), mus: () => pick("audio/*,.mp3,.wav,.m4a,.opus,.ogg"),
  new: b => { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = "Se borra lo actual. Toca otra vez para confirmar"; b.classList.add("go"); return; } S = newState(); sel = null; T = 0; tunes.forEach(e => e.pause()); tunes.clear(); pool.forEach(p => { p.v.removeAttribute("src"); p.m = p.clip = null; }); media.clear(); loadSfx(); media.set("anim", animM); bgv.clear(); idb("media", s => s.clear()); idb("kv", s => s.delete(IDBKeyRange.bound("oido-", "oido-\uffff"))); hist = [JSON.stringify(S)]; hp = 0; save(); refresh(); },
  flip: () => { const c = clipSel(); c.flip = !c.flip; }, center: () => Object.assign(clipSel(), { x: 0, y: 0, scale: 1 }),
  all0: () => { all = false; }, all1: () => { all = true; },
  sil: () => { const L = all ? [...S.clips] : [clipSel()]; for (const c of L) { const m = media.get(c.m); if (!m.rms?.length) continue; const p = speech(m, c.a, c.b, sil.gap, sil.sens); if (!p.length) continue; const n = p.map(([a, b], i) => ({ ...structuredClone(c), id: uid(), a, b, tr: i === p.length - 1 ? c.tr : "none", trs: i === p.length - 1 ? c.trs : "" })); S.clips.splice(S.clips.indexOf(c), 1, ...n); sel = n[0].id; } toast("Pausas quitadas. Si algo quedó mal, usa Deshacer."); },
  trall: () => { const { tr, trd, trs, trv } = clipSel(); S.clips.forEach(c => Object.assign(c, { tr, trd, trs, trv })); toast("Transición aplicada a todas las uniones."); }, seeT: () => seeT(), seeU: () => seeU(), seeC: () => seeC(), fxall: () => { const { fx, ani, ano, ad } = clipSel(); S.clips.forEach(c => Object.assign(c, { fx, ani, ano, ad })); toast("Efecto aplicado a todas las tomas."); }, rec: () => openRec(), pres: () => { rtab = "pres"; openRec(); }, alt: () => { const b = S.clips[0].scale; S.clips.forEach((c, i) => c.scale = i % 2 ? b * 1.12 : b); toast("Listo: cada toma alterna un poco el tamaño para que no se note el corte."); },
  color0: () => Object.assign(clipSel(), { br: 0, co: 0, sa: 0, te: 0, sk: 0, lu: 0, sh: 0, nr: 0, gr: 0, rec: "" }), cara: centrarme, zona: () => { const n = acomodar(); toast(n ? "Listo, ya nada queda debajo de los botones." : "Todo está bien ubicado."); }, colorall: () => { const { br, co, sa, te, sk, lu, sh, nr = 0, gr = 0, fl = "none", fi = .8, rec = "" } = clipSel(); S.clips.forEach(c => Object.assign(c, { br, co, sa, te, sk, lu, sh, nr, gr, fl, fi, rec })); toast("Retoque y color aplicados a todas las tomas."); },
  bgall: () => { bgFor = "all"; }, bgone: () => { bgFor = "one"; }, blur: () => { setBg({ k: "blur" }); for (const c of bgFor === "one" && clipSel() ? [clipSel()] : S.clips) if (c.rm === "none") c.fit = "contain"; },
  title: () => { const t0 = Math.min(T, Math.max(0, total() - .5)), i = newText({ t0, t1: t0 + 3 }); if (total()) i.t1 = Math.min(i.t1, Math.max(total(), t0 + 1)); S.items.push(i); sel = i.id; T = Math.min(t0 + .4, i.t1 - .05); },
  subA: subsAuto, subE: () => { const i = S.items.find(i => i.sub); sel = i.id; T = clamp(T, i.t0 + .02, i.t1 - .02); tab = "text"; panel(true); }, subs: makeSubs, subs0: () => { S.items = S.items.filter(i => !i.sub); }, logo: () => addImg({ url: "logo-dse.png", n: "Logo Derecho sin enredos", plate: true }),
  swap: swapPick, mi: () => { const c = clipSel(); c.mi = !c.mi; },
  nz: () => voiceDo("nz"), vx: () => voiceDo("vx"),
  rev: async () => { const c = clipSel(); if (!window.VideoEncoder) return toast("Revertir necesita Chrome o Edge."); const f = await work("Revirtiendo la toma", say => reverseClip(c, say)); if (!f) return; const m = { id: uid(), name: f.name, kind: "video", file: f }; await prep(m); media.set(m.id, m); await idb("media", s => s.put({ id: m.id, name: m.name, kind: "video", file: f })); Object.assign(c, { m: m.id, a: 0, b: m.dur, tp: null, trk: false }); analyse(m).then(timeline); commit(); toast("La toma va al revés. Con Deshacer vuelve a la normal."); },
  trk: async () => { const c = clipSel(); if (c.trk) c.trk = false; else { const q = c.tp && c.tp.t <= c.a + .01 && c.tp.t + c.tp.d * (c.tp.x.length - 1) >= c.b - .3 ? c.tp : await work("Seguimiento de cámara", say => trackClip(c, say)); if (!q) return; c.tp = q; c.trk = true; } commit(); },
  full: () => { const i = itemSel(); i.full = !i.full; }, iflip: () => { const i = itemSel(); i.flip = !i.flip; }, bd: () => { const i = itemSel(); i.bd = !i.bd; },
  front: () => { const i = itemSel(); S.items = [...S.items.filter(x => x !== i), i]; }, behind: () => { const i = itemSel(); S.items = [i, ...S.items.filter(x => x !== i)]; },
  plate: () => { const i = itemSel(); i.plate = !i.plate; }, whole: () => { const i = itemSel(); i.t0 = 0; i.t1 = total(); }, duck: () => { const a = audSel(); a.duck = !a.duck; }, fade: () => { const a = audSel(); a.fade = !a.fade; }
};
const NOCOMMIT = ["add", "bgup", "imgup", "stkup", "mus", "new", "subs", "subA", "subE", "rec", "pres", "his", "seeT", "seeU", "seeC", "cara", "swap", "nz", "vx", "rev", "trk"];
$("panel").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset; b.blur();
  if (Object.keys(d).some(k => /^f[a-z]$/.test(k)) && fmtClick(d)) return;
  if (pegClick(d)) return;
  if (d.rec) receta(d.rec);
  else if (d.plam || "pdet" in d || d.pset) ppClick(d);
  else if (d.cs) { cutSeg = d.cs; panel(true); }
  else if (d.tab2) goTab(d.tab2);
  else if (d.sv) { const i = S.items.find(i => i.id === d.sv); if (i) demo(i.t0, i.t1 + .2); }
  else if (d.nd) nudge(d.nd, +d.d);
  else if (d.lt0) { const i = itemSel(); for (const x of i.sub ? S.items.filter(x => x.sub) : [i]) Object.assign(x, LOOKT[d.lt0], { sf: "" }); commit(); }
  else if (d.stk || d.tag) { const t0 = Math.min(T, Math.max(0, total() - .5)), q = d.tag ? { s: d.tag, text: TAGS[d.tag][0], c1: TAGS[d.tag][2], c2: TAGS[d.tag][3], size: .5 } : { s: d.stk, c1: STKF[d.stk][1], size: .28 }, i = { id: uid(), k: "stk", x: .5, y: .3, rot: 0, t0, t1: Math.min(t0 + 3, Math.max(total(), t0 + 1)), an: "pop", lp: "none", snd: "pop", ...q }; if (!total()) i.t1 = t0 + 3; S.items.push(i); sel = i.id; T = Math.min(t0 + .4, i.t1 - .05); $("panel").scrollTop = 0; commit(); }
  else if (d.look) { Object.assign(clipSel(), LOOKS[d.look]); commit(); }
  else if (d.seg) { tab = "fx"; fxSeg = d.seg; panel(true); }
  else if (d.uni) { select(d.uni, false); const o = layout().find(o => o.c.id === d.uni); seek(o.t1 - o.ov / 2); }
  else if (d.hear) hear(d.hear);
  else if (d.addsnd) { const m = media.get("sfx-" + d.addsnd); hear(d.addsnd); S.audio.push({ id: uid(), m: m.id, t0: T, a: 0, b: m.dur, vol: .7, duck: false, fade: false }); commit(); }
  else if (d.pre) { const { snd, ...q } = PRESETS[d.pre], i = itemSel(); for (const x of i.sub ? S.items.filter(x => x.sub) : [i]) Object.assign(x, q); if (!i.sub) i.snd = snd; if (q.st === "plain" && i.c1 === i.c2) i.c2 = "#f6a5c4"; commit(); seeT(); }
  else if (d.set) { setK(d.set, d.val); if (d.set === "rm" && d.val === "auto") warmSeg(); if (d.set === "tr") clipSel().trs = TRSND[d.val] || ""; commit(); if (d.set === "ano") { const o = layout().find(o => o.c.id === sel); if (o) demo(o.t1 - Math.min(2, o.t1 - o.t0), o.t1); } else afterFx(); if (["img", "stk"].includes(tab) && ["an", "lp"].includes(d.set)) seeT(); } else if (d.bg) { setBg(media.has(d.bg) ? bgOf(d.bg) : { k: "img", v: d.bg }); commit(); } else if (d.color) { setBg({ k: "color", v: d.color }); commit(); }
  else if (d.reuse) { const c = Object.assign(newClip(media.get(d.reuse)), bgDef(S.bg)?.hole ? { fit: "frame" } : {}); S.clips.push(c); sel = c.id; commit(); } else if (d.do) { DO[d.do](b); if (!NOCOMMIT.includes(d.do)) commit(); }
};
$("panel").oninput = e => {
  const x = e.target; if (x.id === "txt") { itemSel().text = x.value; const n = document.querySelector(`.b[data-id="${sel}"]`); if (n?.firstChild?.nodeType === 3) n.firstChild.data = x.value; redraw(); } if (x.dataset.si) { const i = S.items.find(i => i.id === x.dataset.si); if (i) i.text = x.value; redraw(); } if (x.id === "script") setScript(x.value);
  if (x.dataset.k) { const v = x.type === "range" ? +x.value : x.value; setK(x.dataset.k, v); const l = $("panel").querySelector(`[data-v="${x.dataset.k}"]`); if (l) l.textContent = show(v, x.dataset.u); if (["speed", "trd"].includes(x.dataset.k)) timeline(); redraw(); }
};
$("panel").onchange = e => { const x = e.target; if (x.id === "guides") { guides = x.checked; return redraw(); } if (x.dataset.snd) { setK(x.dataset.snd, x.value); if (x.value) hear(x.value); }
  if (x.id === "font") { setK("font", x.value); document.fonts.load(`${FONTS[x.value]} 40px "${x.value}"`).then(redraw); } if (x.dataset.si && !x.value.trim()) S.items = S.items.filter(i => i.id !== x.dataset.si); if (x.id !== "script") { if (x.type !== "text") x.blur(); commit(); } };

/* ---------- Exportar ---------- */
let saver = null; if (window.claude?.use) claude.use("downloads").then(d => saver = d);
$("export").onclick = () => {
  stop(); const D = $("dlg"); let cancel = false;
  D.innerHTML = `<h2>Guardar mi video</h2><p>Dura ${fmtT(total())}. Se arma en tu equipo, sin marca de agua.</p><label>Calidad<select id="q"><option value="1080">1080p, para publicar</option><option value="1080+">1080p, máxima calidad (pesa casi el doble)</option><option value="720">720p, más liviano para WhatsApp</option></select></label>${[...S.clips, ...S.items].some(c => c.rm === "auto") || gras().some(e => acomodo(e) === "recorte") ? `<label style="display:flex;gap:10px;align-items:center;margin:12px 0"><input type="checkbox" id="fino" checked style="width:20px;height:20px;accent-color:var(--tape)">Recorte fino: mejor borde, tarda más</label>` : ""}${avisoZona()}<p>Deja esta pestaña abierta mientras termina.</p><div class="row"><button id="xno">Cancelar</button><button class="go" id="xgo">Crear video</button></div>`;
  D.showModal(); $("xno").onclick = () => D.close(); if ($("xzona")) $("xzona").onclick = e => { acomodar(); commit(); e.target.parentNode.innerHTML = "<span>Listo, ya nada queda debajo de los botones.</span>"; };
  $("xgo").onclick = async () => {
    const q = parseInt($("q").value), peso = $("q").value.endsWith("+") ? .23 : .13, best = $("fino")?.checked ?? true; exporting = true; D.innerHTML = `<h2>Creando tu video</h2><progress id="pr" max="1" value="0"></progress><p id="ps">Empezando…</p><div class="row"><button id="xno">Cancelar</button></div>`; $("xno").onclick = () => cancel = true; D.oncancel = e => { e.preventDefault(); };
    while (busy) await new Promise(r => setTimeout(r, 20));
    try {
      const r = await exportVideo(q, 30, (s, p) => { $("ps").textContent = s; if (p != null) $("pr").value = p; }, () => cancel, best, peso), url = URL.createObjectURL(r.blob), d = new Date(), name = `Retazo ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${d.getHours()}h${String(d.getMinutes()).padStart(2, "0")}.mp4`;
      window.lastExport = r;
      D.innerHTML = `<h2>Tu video está listo</h2><video controls playsinline></video><p>${r.W} x ${r.H}, ${(r.blob.size / 1e6).toFixed(1)} MB.${r.codec === "opus" ? " Este navegador guardó el sonido en formato Opus, que WhatsApp y algunas redes no leen. En Chrome o Edge para Windows, Mac o Android sale en el formato común (AAC)." : ""}</p><p id="ps" hidden></p><div class="row"><button id="xno">Seguir editando</button><button class="go" id="xsv">Guardar MP4</button></div>`; D.querySelector("video").src = url;
      $("xno").onclick = () => { D.close(); URL.revokeObjectURL(url); };
      $("xsv").onclick = async () => { if (saver) try { await saver.save({ filename: name, data: r.blob }); } catch (e) { $("ps").hidden = false; $("ps").textContent = e.code === "declined" ? "No se guardó. Toca Guardar MP4 cuando quieras." : "No se pudo guardar desde aquí. Abre Retazo en el navegador del computador e inténtalo otra vez."; } else if (window.claude?.use) { $("ps").hidden = false; $("ps").textContent = "La opción de guardar no está disponible en esta vista. Abre Retazo en claude.ai desde el navegador."; } else { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); } };
    } catch (e) {
      if (e.message === "cancel") D.close(); else { console.error(e); D.innerHTML = `<h2>No se pudo exportar</h2><p>${e.message === "webcodecs" || e.message === "h264" ? "Este navegador no puede crear MP4. Abre Retazo en Chrome o Edge actualizado; tus tomas se suben de nuevo allá." : "Algo falló al unir los cuadros. Prueba en 720p o cierra otras pestañas para liberar memoria."}</p><div class="row"><button id="xno">Cerrar</button></div>`; $("xno").onclick = () => D.close(); }
    } finally { exporting = false; D.oncancel = null; redraw(); }
  };
};

/* ---------- Botones y arranque ---------- */
$("play").innerHTML = ICON.p; $("play").onclick = () => playing ? stop() : play(); $("split").onclick = split; $("hid").onclick = hideAsk; $("swp").onclick = swapPick; $("del").onclick = del; $("dup").onclick = dup; $("mvl").onclick = () => shift(-1); $("mvr").onclick = () => shift(1);
$("undo").onclick = () => go(-1); $("redo").onclick = () => go(1); $("first").onclick = DO.add; $("first2").onclick = DO.rec; $("first4").onclick = () => pick("video/*", async F => { await addFiles(F); if (S.clips.length) goTab("gra"); }); $("fmt").onchange = e => { S.fmt = e.target.value; commit(); };
$("zoom").oninput = e => { pps = +e.target.value; timeline(); };
addEventListener("keydown", e => {
  if (e.target.matches("textarea,input,select") || $("dlg").open || $("rec").open || $("his").open) return; const k = e.key.toLowerCase();
  if (k === " " && !e.target.matches("button")) { e.preventDefault(); playing ? stop() : play(); } else if (k === "s" && !e.ctrlKey && !e.metaKey) split(); else if ((k === "delete" || k === "backspace") && sel) del();
  else if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); go(e.shiftKey ? 1 : -1); } else if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); go(1); } else if (k === "arrowleft") seek(T - 1 / 30); else if (k === "arrowright") seek(T + 1 / 30);
});
addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); addFiles([...e.dataTransfer.files]); });
const ro = new ResizeObserver(() => { sizeCanvas(); timeline(); }); ro.observe($("stage"));
(async () => {
  bibCarga(); refresh(); for (const f in FONTS) document.fonts.load(`${FONTS[f]} 40px "${f}"`).then(redraw).catch(() => {});
  const j = await idb("kv", s => s.get("proyecto"), "readonly"), files = await idb("media", s => s.getAll(), "readonly"); if (!j || S.clips.length + S.items.length) return;
  for (const m of files || []) try { await prep(m); media.set(m.id, m); } catch {}
  const p = JSON.parse(j); p.clips = p.clips.filter(c => media.has(c.m)); p.oc = (p.oc || []).filter(o => media.has(o.c.m)); p.audio = p.audio.filter(a => media.has(a.m)); p.items = p.items.filter(i => i.k !== "img" || i.url || media.has(i.m)); for (const i of p.items) if (i.k === "gra" && i.m && !media.has(i.m)) i.m = null; const lost = b => b && ["img", "vid"].includes(b.k) && !bgDef(b) && !media.has(b.v); if (lost(p.bg)) p.bg = newState().bg; for (const c of p.clips) { if (lost(c.bg)) c.bg = null; if (lost(c.pp?.bg)) c.pp.bg = null; }
  for (const s of p.story?.esc || []) { if (!media.has(s.img)) s.img = ""; if (!media.has(s.rec)) s.rec = ""; } S = p; hist = [JSON.stringify(S)]; hp = 0; refresh(); for (const m of media.values()) analyse(m).then(timeline); for (const c of S.clips) if (vkey(c)) voiceBuf(media.get(c.m), vkey(c)).catch(() => {});
})();
