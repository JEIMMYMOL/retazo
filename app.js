"use strict";
/* Interfaz: vista previa, línea de tiempo, paneles, guardado automático. */
const cv = $("cv"), ctx = cv.getContext("2d");
let fxSeg = "title", stopAt = null, T = 0, playing = false, sel = null, tab = "media", pps = 40, bgFor = "all", exporting = false;
const mob = () => innerWidth < 900;
const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clipSel = () => S.clips.find(c => c.id === sel), itemSel = () => S.items.find(i => i.id === sel), audSel = () => S.audio.find(a => a.id === sel);
let msgT; const toast = (s, ms = 3500) => { const m = $("msg"); ($("rec").open ? $("rview") : $("stage")).append(m); m.textContent = s; m.hidden = false; clearTimeout(msgT); if (ms) msgT = setTimeout(() => m.hidden = true, ms); };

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
  $("drop").hidden = S.clips.length + S.items.length > 0; sizeCanvas(); timeline(); panel(); redraw();
}

/* ---------- Medios ---------- */
async function addFiles(files, onto, look) {
  for (const f of files) {
    const ext = f.name.split(".").pop().toLowerCase();
    const kind = f.type.startsWith("video") || ["mov", "mp4", "webm", "m4v"].includes(ext) && !f.type.startsWith("audio") ? "video" : f.type.startsWith("audio") || ["mp3", "wav", "m4a", "ogg", "opus"].includes(ext) ? "audio" : f.type.startsWith("image") ? "image" : null;
    if (!kind) { toast(`No reconozco "${f.name}".`); continue; }
    if ((onto === "bg" || onto === "recbg") && kind === "audio") { toast("Para el fondo elige una imagen o un video."); continue; }
    const m = { id: uid(), name: f.name, kind, file: f, bg: onto === "bg" || onto === "recbg" }; toast(`Abriendo ${f.name}…`, 0);
    try { await prep(m); } catch { toast(`Este navegador no puede abrir "${f.name}". Prueba en Chrome o conviértelo a MP4.`, 7000); continue; }
    media.set(m.id, m); if (!await idb("media", s => s.put({ id: m.id, name: m.name, kind, file: f, bg: m.bg }))) m.unsaved = true;
    if (onto === "bg") setBg(bgOf(m.id)); else if (onto === "recbg") recBg(bgOf(m.id));
    else if (onto === "img" && kind === "image") addImg({ m: m.id });
    else if (kind === "audio") { const a = { id: uid(), m: m.id, t0: 0, a: 0, b: m.dur, vol: .5, duck: true, fade: true }; S.audio.push(a); sel = a.id; tab = "music"; for (const c of S.clips) analyse(media.get(c.m)); }
    else { const c = Object.assign(newClip(m), structuredClone(look || {})); if (kind === "video" || kind === "image") { S.clips.push(c); sel = c.id; tab = "cut"; } }
    $("msg").hidden = true; commit(); analyse(m).then(() => { timeline(); if (tab === "cut") panel(); });
  }
}
async function prep(m) {
  m.url = URL.createObjectURL(m.file); m.thumbs = [];
  if (m.kind === "image") { const im = image(m.url); await im.ready; if (!im.naturalWidth) throw 0; m.w = im.naturalWidth; m.h = im.naturalHeight; m.dur = 4; m.thumbs = [m.url]; return; }
  const v = document.createElement(m.kind === "audio" ? "audio" : "video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = m.url;
  await new Promise((r, n) => { v.onloadedmetadata = r; v.onerror = n; setTimeout(n, 20000); });
  if (!isFinite(v.duration)) { v.currentTime = 1e7; await new Promise(r => { v.ondurationchange = () => isFinite(v.duration) && r(); setTimeout(r, 4000); }); }
  m.dur = v.duration; if (m.kind === "audio") return; if (!v.videoWidth) throw 0; m.w = v.videoWidth; m.h = v.videoHeight;
  (async () => { const n = clamp(Math.ceil(m.dur / 2), 1, 24), c = document.createElement("canvas"); c.width = 60; c.height = 75; const g = c.getContext("2d");
    for (let i = 0; i < n; i++) { await seekTo(v, (i + .3) * m.dur / n); g.drawImage(v, ...cover(m.w, m.h, 0, 0, 60, 75)); m.thumbs.push(c.toDataURL("image/jpeg", .6)); } v.removeAttribute("src"); v.load(); timeline(); panel(); })();
}
const bgOf = id => ({ k: media.get(id)?.kind === "video" ? "vid" : "img", v: id });
let pickTo = null; function pick(accept, onto) { const f = $("file"); f.accept = accept; f.value = ""; pickTo = onto; f.click(); }
$("file").onchange = e => addFiles([...e.target.files], pickTo);

/* ---------- Vista previa ---------- */
const pool = []; let ac;                         // pocos <video>, reutilizados: los celulares limitan cuántos se abren
function player(c, make = true) {
  let p = pool.find(p => p.clip === c.id && p.m === c.m); if (p || !make) { if (p) p.used = performance.now(); return p; }
  p = pool.length < 4 ? null : pool.filter(p => !p.lock).sort((a, b) => (b.m === c.m) - (a.m === c.m) || a.used - b.used)[0];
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
  const m = media.get(c.m); if (!m) return null;
  if (m.kind === "image") { const im = image(m.url); return im.naturalWidth ? { img: im, w: m.w, h: m.h } : null; }
  const p = player(c), v = p.v; p.lock = true;
  try {
    if (v.readyState < 1) await new Promise(r => { v.addEventListener("loadedmetadata", r, { once: true }); setTimeout(r, 3000); });
    if (playing) {
      if (v.playbackRate !== c.speed) v.playbackRate = c.speed;
      if (p.g) p.g.gain.value = c.vol; else v.volume = Math.min(1, c.vol);
      if (v.paused) { if (Math.abs(v.currentTime - st) > .06) v.currentTime = st; v.play().catch(() => {}); } else if (Math.abs(v.currentTime - st) > .25) v.currentTime = st;
    } else { v.pause(); await seekTo(v, st); }
    if (v.readyState < 2) await new Promise(r => { v.addEventListener("loadeddata", r, { once: true }); setTimeout(r, playing ? 60 : 1500); });
    return v.readyState >= 2 ? { img: v, w: v.videoWidth, h: v.videoHeight } : null;
  } finally { p.lock = false; }
}
const back = document.createElement("canvas");
let busy = false, dirty = false;
async function redraw() {
  if (exporting || $("rec").open) return; if (busy) { dirty = true; return; } busy = true;
  try { do { dirty = false; back.width = cv.width; back.height = cv.height; await drawAt(back.getContext("2d"), cv.width, cv.height, T, frameOf); ctx.drawImage(back, 0, 0); marks(); } while (dirty && !playing); } catch (e) { console.error(e); } finally { busy = false; }
}
window.redraw = redraw;
window.segError = () => { if (!segError.said) { segError.said = 1; toast("No se pudo cargar el recorte automático en este navegador. Prueba con pantalla verde o abre Retazo en Chrome.", 8000); } };
let guides = false;
function marks() {
  const W = cv.width, H = cv.height;
  if (guides) { ctx.save(); ctx.fillStyle = "#f2402f38"; if (S.fmt === "9:16") { ctx.fillRect(0, 0, W, H * .08); ctx.fillRect(0, H * .8, W, H * .2); ctx.fillRect(W * .86, H * .4, W * .14, H * .4); } ctx.restore(); }
  const b = !playing && sel && boxes.get(sel); if (b) { ctx.save(); ctx.strokeStyle = "#ffd21f"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(...b); ctx.restore(); }
}
function sizeCanvas() {
  const [w, h] = SIZES[S.fmt], k = 540 / Math.min(w, h); if (cv.width !== w * k || cv.height !== h * k) { cv.width = w * k; cv.height = h * k; }
  const st = $("stage"), a = Math.min((st.clientWidth - 16) / w, (st.clientHeight - 16) / h); cv.style.width = w * a + "px"; cv.style.height = h * a + "px";
}
let last = 0;
function tick(now) {
  if (!playing) return; const L = layout(), dt = Math.min(.2, (now - last) / 1000); last = now; T += dt;
  if (T >= total() || stopAt && T >= stopAt) { T = Math.min(T, total()); stop(); return; }
  for (const p of pool) { const o = L.find(o => o.c.id === p.clip); if (!o || T < o.t0 - .001 || T >= o.t1) p.v.pause(); }
  const nx = L.find(o => o.t0 > T); if (nx && nx.t0 - T < 1.5 && media.get(nx.c.m)?.kind === "video" && !player(nx.c, false)) { const p = player(nx.c); p.v.currentTime = nx.c.a; }
  const vo = S.audio.some(a => a.duck) && voiceAt(T, L);
  for (const a of sounds()) { let e = tunes.get(a.id); if (e && e.m !== a.m) { e.pause(); e = null; } if (!e) { e = new Audio(media.get(a.m).url); e.d = 1; e.m = a.m; tunes.set(a.id, e); }
    e.d += ((a.duck && vo ? .28 : 1) - e.d) * .12; const g = audioGain(a, T), st = a.a + T - a.t0; e.volume = clamp(g * e.d, 0, 1);
    if (T >= a.t0 && T < a.t0 + a.b - a.a) { if (e.paused && (e.ended || a.b - a.a < 3) && e.currentTime > st - .05 && e.currentTime > .01) continue; if (e.paused) { e.currentTime = st; e.play().catch(() => {}); } else if (Math.abs(e.currentTime - st) > .3 && a.b > 3) e.currentTime = st; } else e.pause(); }
  redraw(); headAt(true); requestAnimationFrame(tick);
}
const ICON = { p: '<svg class="i"><path fill="currentColor" d="M6 4v12l10-6z"/></svg>', s: '<svg class="i"><path stroke-width="4" d="M7 5v10M13 5v10"/></svg>' };
function play() { if (!total()) return; ac ||= window.AudioContext ? new AudioContext() : null; ac?.resume(); pool.forEach(gain); if (T >= total() - .05) T = 0; playing = true; last = performance.now(); $("play").innerHTML = ICON.s; $("play").ariaLabel = "Pausar"; requestAnimationFrame(tick); }
function stop() { playing = false; stopAt = null; pool.forEach(p => p.v.pause()); bgv.forEach(v => v.pause()); tunes.forEach(e => { e.pause(); if (e.duration < 3) e.currentTime = 0; }); $("play").innerHTML = ICON.p; $("play").ariaLabel = "Reproducir"; headAt(); setTimeout(redraw, 30); }
/* Reproduce solo un pedazo, para ver el efecto recién elegido. */
const demo = (a, b) => { if (playing) stop(); T = clamp(a, 0, total()); if (T >= total() - .06) T = Math.max(0, total() - .1); play(); stopAt = Math.min(b, total()); };
const seek = t => { if (playing) stop(); T = clamp(t, 0, total()); headAt(); redraw(); };

/* Arrastrar sobre la imagen: mueve el texto, el logo o la toma */
cv.onpointerdown = e => {
  if (playing) stop(); const r = cv.getBoundingClientRect(), X = (e.clientX - r.left) / r.width * cv.width, Y = (e.clientY - r.top) / r.height * cv.height;
  const hit = [...boxes].reverse().find(([, b]) => X >= b[0] && X <= b[0] + b[2] && Y >= b[1] && Y <= b[1] + b[3]);
  const o = hit ? S.items.find(i => i.id === hit[0]) : layout().find(o => T >= o.t0 && T <= o.t1)?.c; if (!o) return;
  select(o.id); const x0 = o.x, y0 = o.y; let mv = false; cv.setPointerCapture(e.pointerId);
  cv.onpointermove = q => { const dx = (q.clientX - e.clientX) / r.width, dy = (q.clientY - e.clientY) / r.height; if (!mv && Math.hypot(dx, dy) < .012) return; mv = true;
    o.x = x0 + dx; o.y = y0 + dy; if (hit && Math.abs(o.x - .5) < .02) o.x = .5; if (o.sub) for (const s of S.items) if (s.sub) { s.x = o.x; s.y = o.y; } redraw(); };
  cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = cv.onpointerup = cv.onpointercancel = null; if (mv) commit(); };
};

/* ---------- Línea de tiempo ---------- */
function headAt(follow) { const x = T * pps, s = $("scroll"); $("head").style.left = 12 + x + "px"; $("clock").textContent = `${fmtT(T)} / ${fmtT(total())}`; if (follow && (x > s.scrollLeft + s.clientWidth - 60 || x < s.scrollLeft)) s.scrollLeft = x - 40; }
function timeline() {
  const L = layout(), W = Math.max($("scroll").clientWidth, total() * pps + 220); $("tl").style.width = W + "px";
  const box = (id, k, x, w, html) => `<div class="b ${k}${id === sel ? " sel" : ""}" data-id="${id}" style="left:${12 + x}px;width:${Math.max(8, w)}px">${html}<i class="l"></i><i class="r"></i></div>`;
  let h = '<div class="lane v">' + L.map(o => { const m = media.get(o.c.m), w = (o.t1 - o.t0) * pps; if (!m) return ""; const n = m.thumbs.length ? Math.min(60, Math.ceil(w / 34)) : 0; let s = "";
    for (let i = 0; i < n; i++) s += `<img alt="" src="${m.thumbs[clamp(Math.floor((o.c.a + (i + .5) / n * (o.c.b - o.c.a)) / m.dur * m.thumbs.length), 0, m.thumbs.length - 1)]}">`;
    return box(o.c.id, "v", o.t0 * pps, w, s + (m.rms?.length ? "<canvas></canvas>" : "")); }).join("") + L.slice(0, -1).filter(o => o.ov || (o.t1 - o.t0) * pps > 34).map(o => `<button class="x${o.ov ? " on" : ""}" data-un="${o.c.id}" title="Transición" aria-label="Transición después de la toma ${o.i + 1}" style="left:${12 + (o.t1 - o.ov / 2) * pps}px"></button>`).join("") + "</div>";
  const lanes = (arr, a, b, f) => { const rows = []; for (const o of [...arr].sort((p, q) => a(p) - a(q))) { let r = rows.find(r => r.end <= a(o) + .001); if (!r) rows.push(r = { end: 0, h: "" }); r.end = b(o); r.h += f(o); } return rows.map(r => `<div class="lane">${r.h}</div>`).join(""); };
  h += lanes(S.items, i => i.t0, i => i.t1, i => box(i.id, i.k === "text" ? "t" : "g", i.t0 * pps, (i.t1 - i.t0) * pps, esc(i.k === "text" ? i.text : i.n || "Imagen")));
  h += lanes(S.audio, a => a.t0, a => a.t0 + a.b - a.a, a => box(a.id, "a", a.t0 * pps, (a.b - a.a) * pps, esc(media.get(a.m)?.name || "Música")));
  $("lanes").innerHTML = h;
  for (const e of document.querySelectorAll(".b.v canvas")) { const c = S.clips.find(c => c.id === e.parentNode.dataset.id), r = media.get(c.m).rms, w = e.width = Math.min(1500, Math.max(8, e.clientWidth)), g = e.getContext("2d"); e.height = 24; g.fillStyle = "#fff"; let mx = .02; for (const v of r) if (v > mx) mx = v;
    for (let x = 0; x < w; x += 3) { const q = r[Math.floor((c.a + x / w * (c.b - c.a)) / STEP)] || 0, y = Math.max(1, q / mx * 22); g.fillRect(x, 24 - y, 2, y); } }
  const R = $("ruler"), dpr = Math.min(2, devicePixelRatio || 1), rw = Math.min(W, 15000 / dpr); R.width = rw * dpr; R.height = 30 * dpr; R.style.width = rw + "px"; R.style.height = "30px"; const g = R.getContext("2d"); g.scale(dpr, dpr); g.fillStyle = g.strokeStyle = "#1b1a1a"; g.font = "600 13px Figtree,sans-serif";
  const st = [1, 2, 5, 10, 30, 60].find(s => s * pps > 50) || 120;
  for (let i = 0; i * st / 5 * pps < rw; i++) { const x = 12.5 + i * st / 5 * pps, big = i % 5 === 0; g.fillRect(x, 30 - (big ? 15 : 7), 1, 15); if (big) g.fillText(st >= 60 || i * st / 5 >= 60 ? `${Math.floor(i * st / 300)}:${String(i * st / 5 % 60).padStart(2, "0")}` : i * st / 5 + "", x + 4, 14); }
  headAt(); const c = clipSel(), i = c ? S.clips.indexOf(c) : -1; $("mvl").disabled = i < 1; $("mvr").disabled = i < 0 || i === S.clips.length - 1; $("del").disabled = $("dup").disabled = !sel; $("split").disabled = !total();
}
function select(id, show = true) { sel = id; if (show && tab === "fx" && !audSel()) fxSeg = itemSel()?.k === "text" ? "title" : clipSel() && fxSeg !== "clip" ? "trans" : fxSeg; else if (show) tab = itemSel() ? (itemSel().k === "img" ? "img" : "text") : audSel() ? "music" : clipSel() ? (["bg", "cut"].includes(tab) ? tab : "cut") : tab; document.querySelectorAll(".b").forEach(b => b.classList.toggle("sel", b.dataset.id === id)); timeline(); panel(); redraw(); }
$("ruler").onpointerdown = e => { const R = $("ruler"); R.setPointerCapture(e.pointerId); const f = q => seek((q.clientX - $("tl").getBoundingClientRect().left - 12) / pps); f(e); R.onpointermove = f; R.onpointerup = R.onpointercancel = () => R.onpointermove = null; };
$("lanes").onpointerdown = e => {
  const un = e.target.closest("[data-un]"); if (un) { tab = "fx"; fxSeg = "trans"; select(un.dataset.un, false); return; }
  const b = e.target.closest(".b"); if (!b) { if (e.pointerType === "mouse") seek((e.clientX - $("tl").getBoundingClientRect().left - 12) / pps); return; }
  const id = b.dataset.id, was = id === sel, edge = e.target.matches("i.l") ? "l" : e.target.matches("i.r") ? "r" : null, X = e.clientX, start = JSON.stringify(S); if (playing) stop();
  if (!was && e.pointerType !== "mouse") { const up = q => { if (Math.abs(q.clientX - X) < 8) select(id); removeEventListener("pointerup", up); }; addEventListener("pointerup", up); return; }
  if (!was) select(id); const L0 = layout(); let mv = false;
  const move = q => {
    const d = (q.clientX - X) / pps; if (!mv && Math.abs(q.clientX - X) < 4) return; mv = true; S = JSON.parse(start); const c = clipSel(), o = itemSel(), a = audSel();
    const snap = t => { for (const s of [T, 0, ...L0.flatMap(l => [l.t0, l.t1])]) if (Math.abs(s - t) * pps < 7) return s; return t; };
    if (c) { const m = media.get(c.m), max = m.kind === "image" ? 60 : m.dur; if (edge === "l") c.a = clamp(c.a + d * c.speed, 0, c.b - .1); else if (edge === "r") c.b = clamp(c.b + d * c.speed, c.a + .1, max); else { const n = document.querySelector(`.b[data-id="${id}"]`); n.classList.add("drag"); n.style.transform = `translateX(${q.clientX - X}px)`; return; } }
    if (o) { if (edge === "l") o.t0 = clamp(snap(o.t0 + d), 0, o.t1 - .1); else if (edge === "r") o.t1 = Math.max(o.t0 + .1, snap(o.t1 + d)); else { const w = o.t1 - o.t0; o.t0 = Math.max(0, snap(o.t0 + d)); o.t1 = o.t0 + w; } }
    if (a) { if (edge === "l") { const k = clamp(d, -Math.min(a.a, a.t0), a.b - a.a - .2); a.a += k; a.t0 += k; } else if (edge === "r") a.b = clamp(a.b + d, a.a + .2, media.get(a.m).dur); else a.t0 = Math.max(0, snap(a.t0 + d)); }
    timeline(); redraw();
  };
  const up = q => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); if (!mv) return;
    const c = clipSel(); if (c && !edge) { const o = L0.find(o => o.c.id === id), mid = (o.t0 + o.t1) / 2 + (q.clientX - X) / pps; const rest = L0.filter(o => o.c.id !== id), at = rest.filter(o => (o.t0 + o.t1) / 2 < mid).length; S.clips.splice(S.clips.indexOf(c), 1); S.clips.splice(at, 0, c); } commit(); };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
};
function split() {
  const a = audSel(); if (a) { const k = T - a.t0; if (k > .1 && k < a.b - a.a - .1) { const n = { ...a, id: uid(), t0: T, a: a.a + k }; a.b = a.a + k; S.audio.push(n); return commit(); } }
  const i = itemSel(); if (i && T > i.t0 + .1 && T < i.t1 - .1) { S.items.push({ ...i, id: uid(), t0: T, snd: "" }); i.t1 = T; return commit(); }
  const o = layout().find(o => T > o.t0 + .05 && T < o.t1 - .05); if (!o) return toast("Pon el hilo rojo en medio de una toma para cortarla.");
  const k = o.c.a + (T - o.t0) * o.c.speed, n = { ...structuredClone(o.c), id: uid(), a: k }; o.c.b = k; o.c.tr = "none"; o.c.trs = ""; S.clips.splice(o.i + 1, 0, n); sel = n.id; commit();
}
function del() { for (const k of ["clips", "items", "audio"]) S[k] = S[k].filter(x => x.id !== sel); sel = null; commit(); }
function dup() { const c = clipSel(), i = itemSel(), a = audSel(); let n; if (c) S.clips.splice(S.clips.indexOf(c) + 1, 0, n = { ...structuredClone(c), id: uid() }); if (i) { const d = i.t1 - i.t0; S.items.push(n = { ...i, id: uid(), t0: i.t1, t1: i.t1 + d }); } if (a) S.audio.push(n = { ...a, id: uid(), t0: a.t0 + a.b - a.a }); if (n) sel = n.id; commit(); }
function shift(d) { const c = clipSel(), i = S.clips.indexOf(c); if (i < 0 || !S.clips[i + d]) return; S.clips.splice(i, 1); S.clips.splice(i + d, 0, c); commit(); }

/* ---------- Paneles ---------- */
const TABS = { media: ["Tomas", "M3 5h14v10H3zM8 8l4 2-4 2z"], cut: ["Ajustes", "M4 6h12M4 14h12M8 4v4M13 12v4"], bg: ["Fondos", "M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4"], text: ["Textos", "M4 5h12M10 5v11"], fx: ["Efectos", "M4 16 13 7M11 5l4 4M5 3v4M3 5h4M15 13v4M13 15h4"], img: ["Logo", "M10 3l2 4.500 5 .5-4 3.300 1.200 4.700-4.200-2.500-4.200 2.500L7 11.300 3 8l5-.5z"], music: ["Música", "M8 14V4l8-1v10M8 14a2 2 0 1 1-2-2h2M16 13a2 2 0 1 1-2-2h2"] };
$("tabs").innerHTML = Object.entries(TABS).map(([k, [n, d]]) => `<button data-tab="${k}"><svg class="i"><path d="${d}"/></svg>${n}</button>`).join("");
$("tabs").onclick = e => { const b = e.target.closest("[data-tab]"); if (b) { tab = b.dataset.tab; panel(true); } };
const rng = (k, l, v, a, b, s, u = "") => `<label><span>${l}<b data-v="${k}">${show(v, u)}</b></span><input type="range" id="r-${k}" data-k="${k}" data-u="${u}" min="${a}" max="${b}" step="${s}" value="${v}"></label>`;
const show = (v, u) => u === "%" ? Math.round(v * 100) + " %" : u === "x" ? (+v).toFixed(2) + "x" : u === "s" ? (+v).toFixed(1) + " s" : v;
const opts = (k, v, o) => `<div class="row" role="group">${Object.entries(o).map(([a, n]) => `<button data-set="${k}" data-val="${a}" aria-pressed="${a === String(v)}">${n}</button>`).join("")}</div>`;
let sil = { gap: .5, sens: .12 }, script = (() => { try { return localStorage.getItem("retazo-guion") || ""; } catch { return ""; } })(), perLine = 4, all = false;
const setScript = v => { script = v; try { localStorage.setItem("retazo-guion", v); } catch {} };
const silences = () => { const L = all ? S.clips : [clipSel()]; let n = 0, s = 0; for (const c of L) { const m = media.get(c.m); if (!m.rms?.length) continue; const p = speech(m, c.a, c.b, sil.gap, sil.sens); if (!p.length) continue; const keep = p.reduce((q, x) => q + x[1] - x[0], 0); if (c.b - c.a - keep > .15) { n += p.length - 1 + (p[0][0] - c.a > .1) + (c.b - p.at(-1)[1] > .1); s += (c.b - c.a - keep) / c.speed; } } return [n, s]; };
function panel(top) {
  const P = $("panel"), a = document.activeElement; if (!top && a && P.contains(a) && a.matches("textarea,input[type=range],input[type=color]")) return;
  for (const b of $("tabs").children) b.classList.toggle("on", b.dataset.tab === tab); const y = P.scrollTop; let h = ""; const c = clipSel(), i = itemSel(), au = audSel();
  if (tab === "media") {
    h = `<div class="row"><button class="go" data-do="add">Subir videos o fotos</button><button class="go" data-do="rec">Grabar con teleprompter</button></div>`;
    const v = [...media.values()].filter(m => m.kind !== "audio");
    h += v.length ? `<p>Toca + para volver a usar una toma al final.</p>` + v.map(m => `<div class="med"><b>${esc(m.name)}</b><span>${m.kind === "image" ? "foto" : fmtT(m.dur)}</span><button class="ic" data-reuse="${m.id}" aria-label="Agregar ${esc(m.name)}">+</button></div>`).join("") : `<p>Puedes subir varias tomas a la vez: quedan una detrás de otra, sin huecos.</p>`;
    h += `<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="guides" ${guides ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--tape)">Ver zonas que tapan TikTok e Instagram</label><p>El proyecto se guarda solo en este navegador.</p><div class="row"><button data-do="new">Empezar un proyecto nuevo</button></div>`;
  }
  if (tab === "cut") {
    if (!c) h = `<h2>Ajustes de la toma</h2><p>Toca una toma en la línea de tiempo para cambiarle el tamaño, la velocidad, el volumen o el color.</p>`;
    else { const m = media.get(c.m), vid = m?.kind === "video", ix = S.clips.indexOf(c);
      h = `<h2>Tamaño</h2>${opts("fit", c.fit, { cover: "Llenar", contain: "Completa", frame: "En marco" })}${rng("scale", "Acercar", c.scale, .3, 3, .01, "x")}<div class="row"><button data-do="flip" aria-pressed="${c.flip}">Voltear espejo</button><button data-do="center">Centrar</button></div>`;
      if (vid) { h += `${rng("speed", "Velocidad", c.speed, .5, 2, .05, "x")}${rng("vol", "Volumen", c.vol, 0, 2, .05, "%")}`;
        const ready = S.clips.every(c => media.get(c.m).rms || media.get(c.m).kind === "image"), [n, s] = ready ? silences() : [0, 0];
        h += `<h2>Quitar pausas</h2><p>Corta los silencios entre frase y frase.</p>${rng("gap", "Pausa mínima", sil.gap, .2, 1.5, .1, "s")}${rng("sens", "Ruido que cuenta como silencio", sil.sens, .03, .4, .01, "%")}${S.clips.length > 1 ? `<div class="row"><button data-do="all0" aria-pressed="${!all}">Esta toma</button><button data-do="all1" aria-pressed="${all}">Todas</button></div>` : ""}<button class="go" id="silb" data-do="sil" ${n ? "" : "disabled"}>${ready ? n ? `Quitar ${n} pausa${n > 1 ? "s" : ""} (${s.toFixed(1)} s)` : "No hay pausas para quitar" : "Escuchando el audio…"}</button>`; }
      if (S.clips.length > 1) h += `<button data-seg="trans">Elegir transición y efectos</button>`;
      h += `<h2>Retoque</h2><div class="ch">${Object.keys(LOOKS).map(n => `<button data-look="${n}">${n}</button>`).join("")}</div>${rng("sk", "Piel suave", c.sk || 0, 0, 1, .02, "%")}${rng("lu", "Luz", c.lu || 0, 0, 1, .02, "%")}${rng("sh", "Nitidez", c.sh || 0, 0, 1, .02, "%")}<h2>Color</h2>${rng("br", "Brillo", c.br, -1, 1, .02, "%")}${rng("co", "Contraste", c.co, -1, 1, .02, "%")}${rng("sa", "Saturación", c.sa, -1, 1, .02, "%")}${rng("te", "Calidez", c.te, -1, 1, .02, "%")}<div class="row"><button data-do="color0">Quitar retoque y color</button><button data-do="colorall">Aplicar a todas</button></div>`; }
  }
  if (tab === "bg") {
    const b = bgFor === "one" && c ? clipBg(c) : S.bg, cc = c || S.clips[0];
    if (cc) h += `<h2>Tu video sobre el fondo</h2>${opts("mode", cc.rm !== "none" ? cc.rm : cc.fit === "frame" ? "frame" : "none", { none: "Original", auto: "Recortarme", key: "Pantalla verde", frame: "En marco" })}`;
    if (cc && cc.rm !== "none") { h += rng("soft", "Suavidad del borde", cc.soft, 0, 1, .02, "%"); if (cc.rm === "key") h += rng("keyT", "Cuánto quitar", cc.keyT, .05, .9, .01, "%") + `<label style="display:flex;gap:10px;align-items:center"><input type="color" id="key" data-k="key" value="${cc.key}">Color de la tela</label>`; }
    if (S.clips.length > 1) h += `<div class="row"><button data-do="bgall" aria-pressed="${bgFor === "all"}">Todo el video</button><button data-do="bgone" aria-pressed="${bgFor === "one"}" ${c ? "" : "disabled"}>Solo esta toma</button></div>`;
    const g = l => l.map(x => `<button data-bg="${x.id}" class="${b.v === x.id ? "on" : ""}" title="${x.n}" aria-label="Fondo ${x.n}" style="background-image:url(fondos/${x.id}.jpg)"></button>`).join("");
    h += `<h2>Tu Aboga-Hada</h2><div class="grid">${g(BGS.slice(0, 5))}</div><h2>Derecho sin enredos</h2><div class="grid">${g(BGS.slice(5))}</div><h2>Tus imágenes y colores</h2><div class="grid"><button data-do="bgup" style="background-color:var(--up)">Subir foto o video</button><button data-do="blur" class="${b.k === "blur" ? "on" : ""}" style="background-color:var(--denim)">Video borroso</button>${myBgs(b, "bg")}</div><div class="grid c">${COLORS.map(x => `<button data-color="${x}" class="${b.v === x ? "on" : ""}" aria-label="Color ${x}" style="background:${x}"></button>`).join("")}</div>`;
  }
  if (tab === "text") {
    h = `<div class="row"><button class="go" data-do="title">Agregar título</button></div>`;
    if (i?.k === "text") h += `<label><span>Texto</span><textarea id="txt" rows="2">${esc(i.text)}</textarea></label>${i.sub ? "<p>El estilo se aplica a todos los subtítulos.</p>" : ""}${opts("st", i.st, { plain: "Sombra", line: "Borde", box: "Caja", word: "Palabra activa" })}<label><span>Letra</span><select id="font">${Object.keys(FONTS).map(f => `<option ${f === i.font ? "selected" : ""}>${f}</option>`).join("")}</select></label>${rng("size", "Tamaño", i.size, 28, 220, 2)}<div class="row"><label>Letra<input type="color" id="c1" data-k="c1" value="${i.c1}"></label><label>${i.st === "word" ? "Palabra activa" : i.st === "line" ? "Borde" : i.st === "box" ? "Caja" : "Color del efecto"}<input type="color" id="c2" data-k="c2" value="${i.c2}"></label></div><button data-seg="title">Elegir efecto y sonido</button>`;
    h += `<h2>Subtítulos desde tu guion</h2><p>Pega lo que dices en el video. Se reparte sobre los tramos donde hablas; después ajustas lo que haga falta.</p><textarea id="script" rows="4" placeholder="Pega aquí tu guion">${esc(script)}</textarea>${rng("per", "Palabras por subtítulo", perLine, 1, 8, 1)}<div class="row"><button data-do="subs" ${S.clips.length ? "" : "disabled"}>Crear subtítulos</button>${S.items.some(i => i.sub) ? '<button data-do="subs0">Borrar subtítulos</button>' : ""}</div>`;
  }
  if (tab === "fx") {
    const ch = (k, v, o, cls = "ch") => `<div class="${cls}" role="group">${Object.entries(o).map(([a, n]) => `<button data-set="${k}" data-val="${a}" aria-pressed="${a === (v || "none")}">${n}</button>`).join("")}</div>`;
    const sn = (k, v, vk, vv) => `<label><span>Sonido</span><select id="s-${k}" data-snd="${k}"><option value="">Sin sonido</option>${Object.entries(SND).map(([a, n]) => `<option value="${a}" ${a === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>${v ? rng(vk, "Volumen del sonido", vv ?? .7, 0, 1, .02, "%") : ""}`;
    h = `<div class="seg">${Object.entries({ title: "Títulos", trans: "Transición", sound: "Sonidos", clip: "Tomas" }).map(([a, n]) => `<button data-seg="${a}" aria-pressed="${a === fxSeg}">${n}</button>`).join("")}</div>`;
    if (fxSeg === "title") h += i?.k === "text" ? `<h2>Efectos listos, con sonido</h2><div class="ch">${Object.keys(PRESETS).map(n => `<button data-pre="${n}">${n}</button>`).join("")}</div>${i.sub ? "<p>Se aplica a todos los subtítulos.</p>" : sn("snd", i.snd, "sv", i.sv)}<button data-do="seeT">Ver el efecto</button><h2>Cómo entra</h2>${ch("an", i.an, AN)}<h2>Mientras está</h2>${ch("lp", i.lp, LP)}<h2>Cómo sale</h2>${ch("ex", i.ex, EX)}<h2>Adorno</h2>${ch("fx", i.fx, FX)}` : `<p>Toca un título en la línea de tiempo o crea uno para ponerle efectos.</p><button class="go" data-do="title">Agregar título</button>`;
    if (fxSeg === "trans") { const n = S.clips.length - 1, ix = S.clips.indexOf(c);
      if (n < 1) h += `<p>Las transiciones van entre dos tomas. Sube otra o corta la que tienes.</p>`;
      else { h += `<div class="ch">${S.clips.slice(0, -1).map((q, k) => `<button data-uni="${q.id}" aria-pressed="${k === ix}">${k + 1} a ${k + 2}</button>`).join("")}</div>`;
        h += ix >= 0 && ix < n ? `${ch("tr", c.tr, TR)}${c.tr !== "none" ? rng("trd", "Duración", c.trd, .1, 1.5, .1, "s") : ""}${sn("trs", c.trs, "trv", c.trv)}<div class="row"><button data-do="seeU">Ver la transición</button><button data-do="trall">Usar en todas</button></div>` : `<p>Elige arriba la unión que quieres cambiar.</p>`; h += `<button data-do="alt">Disimular saltos con zoom alterno</button>`; } }
    if (fxSeg === "sound") h += `<p>Toca un nombre para oírlo. Con + lo pones donde está el hilo rojo.</p><div class="sn">${Object.entries(SND).map(([a, n]) => `<div class="med"><button data-hear="${a}">${n}</button><button class="ic" data-addsnd="${a}" aria-label="Poner ${n}">+</button></div>`).join("")}</div>`;
    if (fxSeg === "clip") h += c ? `${ch("fx", c.fx, CFX)}<div class="row"><button data-do="seeC">Ver el efecto</button><button data-do="fxall">Usar en todas las tomas</button></div>` : `<p>Toca una toma en la línea de tiempo para ponerle un efecto.</p>`;
  }
  if (tab === "img") {
    h = `<div class="row"><button class="go" data-do="imgup">Subir logo o imagen</button><button data-do="logo">Logo Derecho sin enredos</button></div>`;
    if (i?.k === "img") h += `${rng("size", "Tamaño", i.size, .05, 1.2, .01, "%")}<div class="row"><button data-do="plate" aria-pressed="${!!i.plate}">Tarjeta clara detrás</button><button data-do="whole">Durante todo el video</button></div>${opts("an", i.an, { none: "Fija", fade: "Aparece" })}`;
    h += `<p>Arrástralo sobre la imagen para ubicarlo. Un PNG sin fondo queda mejor.</p>`;
  }
  if (tab === "music") {
    h = `<div class="row"><button class="go" data-do="mus">Subir música o voz</button></div>`;
    h += au ? `<h2>${esc(media.get(au.m)?.name || "")}</h2>${rng("vol", "Volumen", au.vol, 0, 1, .02, "%")}<div class="row"><button data-do="duck" aria-pressed="${au.duck}">Bajar cuando hablo</button><button data-do="fade" aria-pressed="${au.fade}">Entrar y salir suave</button></div>` : `<p>${S.audio.length ? "Toca la pista en la línea de tiempo para ajustarla." : "Sube un MP3 o una nota de voz. La música puede bajar sola cuando hablas."}</p>`;
  }
  P.innerHTML = h; P.scrollTop = top ? 0 : y;
}
const myBgs = (b, at) => [...media.values()].filter(m => m.kind === "image" || m.bg && m.kind === "video").map(m => `<button data-${at}="${m.id}" class="${b.v === m.id ? "on" : ""}" title="${esc(m.name)}" aria-label="Fondo ${esc(m.name)}" style="background-color:var(--denim);background-image:url(${m.kind === "video" ? m.thumbs[0] || "" : m.url})">${m.kind === "video" ? "Video" : ""}</button>`).join("");
const LOOKS = { Natural: { sk: .45, lu: .25, sh: .15, te: 0 }, Estudio: { sk: .6, lu: .5, sh: .25, te: .05 }, Cálido: { sk: .5, lu: .35, sh: .15, te: .3 }, Quitar: { sk: 0, lu: 0, sh: 0, te: 0 } };
const target = () => tab === "fx" ? fxSeg === "title" ? itemSel() : clipSel() : tab === "cut" ? clipSel() : tab === "bg" ? clipSel() || S.clips[0] : tab === "music" ? audSel() : itemSel();
function setK(k, v) {
  if (k === "gap" || k === "sens") { sil[k] = v; const [n, s] = silences(), b = $("silb"); b.disabled = !n; b.textContent = n ? `Quitar ${n} pausa${n > 1 ? "s" : ""} (${s.toFixed(1)} s)` : "No hay pausas para quitar"; return; }
  if (k === "per") { perLine = v; return; } const o = target(); if (!o) return;
  if (k === "mode") { const L = bgFor === "all" ? S.clips : [o]; for (const c of L) { c.rm = v === "auto" || v === "key" ? v : "none"; if (v === "frame") { c.fit = "frame"; c.x = c.y = 0; } else if (c.fit === "frame") c.fit = "cover"; } if (v === "auto") { toast("Cargando el recorte. La primera vez tarda un poco…", 0); Seg.load().then(() => { $("msg").hidden = true; redraw(); }).catch(window.segError); } return; }
  if (tab === "bg" && bgFor === "all") return S.clips.forEach(c => c[k] = v);
  if (o.sub && k !== "text") return S.items.forEach(s => { if (s.sub) s[k] = v; }); o[k] = v;
}
const seeT = () => { const i = itemSel(); if (i) demo(i.t0, Math.min(i.t1, i.t0 + 2)); }, seeU = () => { const o = layout().find(o => o.c.id === sel); if (o) demo(o.t1 - o.ov - .5, o.t1 + .5); }, seeC = () => { const o = layout().find(o => o.c.id === sel); if (o) demo(o.t0, Math.min(o.t1, o.t0 + 2)); };
const afterFx = () => { if (tab !== "fx") return; if (fxSeg === "title") seeT(); if (fxSeg === "trans") seeU(); if (fxSeg === "clip") seeC(); };
let heard; const hear = k => { heard?.pause(); heard = new Audio(media.get("sfx-" + k).url); heard.volume = .8; heard.play().catch(() => {}); };
function setBg(b) { const c = clipSel(); if (bgFor === "one" && c) c.bg = b; else { S.bg = b; S.clips.forEach(c => c.bg = null); } const x = c || S.clips[0]; if (x && x.rm === "none" && x.fit === "cover" && b.k !== "blur") toast("Para ver el fondo, elige Recortarme o En marco."); }
function addImg(o) { const i = { id: uid(), k: "img", x: .2, y: .07, size: .3, t0: 0, t1: total() || 5, an: "fade", n: "Logo", ...o }; S.items.push(i); sel = i.id; tab = "img"; }
const newText = o => ({ id: uid(), k: "text", text: "Escribe tu título", x: .5, y: .2, size: 84, st: "box", font: "Nunito", c1: "#ffffff", c2: "#3d2e5c", an: "pop", ...o });
async function makeSubs() {
  const words = script.trim().split(/\s+/).filter(Boolean); if (!words.length) return toast("Primero pega tu guion en el cuadro."); toast("Buscando dónde hablas…", 0);
  for (const c of S.clips) await analyse(media.get(c.m));
  const chunks = []; let cur = []; for (const w of words) { cur.push(w); if (cur.length >= perLine || /[.!?…:;]$/.test(w) || /,$/.test(w) && cur.length > perLine / 2) { chunks.push(cur.join(" ")); cur = []; } } if (cur.length) chunks.push(cur.join(" "));
  const seg = layout().flatMap(o => { const m = media.get(o.c.m); return m.kind === "video" ? speech(m, o.c.a, o.c.b, .3, sil.sens).map(([a, b]) => [o.t0 + (a - o.c.a) / o.c.speed, o.t0 + (b - o.c.a) / o.c.speed]) : []; }); if (!seg.length) seg.push([0, total()]);
  const len = seg.reduce((s, x) => s + x[1] - x[0], 0), at = p => { let k = p * len; for (const [a, b] of seg) { if (k <= b - a + 1e-6) return a + k; k -= b - a; } return seg.at(-1)[1]; };
  const wt = chunks.map(c => c.length + 3 + (/[.!?…]$/.test(c) ? 3 : 0)), sum = wt.reduce((a, b) => a + b); let acc = 0; const style = S.items.find(i => i.sub);
  S.items = S.items.filter(i => !i.sub); chunks.forEach((c, i) => { const t0 = at(acc / sum + 1e-7); acc += wt[i]; const t1 = at(acc / sum); if (t1 - t0 > .03) S.items.push(newText({ size: 72, st: "word", c2: "#ffd21f", an: "none", y: .16, ...(style || {}), id: uid(), sub: true, text: c, t0, t1 })); });
  $("msg").hidden = true; sel = S.items.find(i => i.sub)?.id; T = itemSel()?.t0 || 0; commit(); toast(`${S.items.filter(i => i.sub).length} subtítulos creados. Revisa los tiempos.`);
}
const DO = {
  add: () => pick("video/*,image/*"), bgup: () => pick("image/*,video/*", "bg"), imgup: () => pick("image/*", "img"), mus: () => pick("audio/*,.mp3,.wav,.m4a,.opus,.ogg"),
  new: b => { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = "Se borra lo actual. Toca otra vez para confirmar"; b.classList.add("go"); return; } S = newState(); sel = null; T = 0; tunes.forEach(e => e.pause()); tunes.clear(); pool.forEach(p => { p.v.removeAttribute("src"); p.m = p.clip = null; }); media.clear(); loadSfx(); bgv.clear(); idb("media", s => s.clear()); hist = [JSON.stringify(S)]; hp = 0; save(); refresh(); },
  flip: () => { const c = clipSel(); c.flip = !c.flip; }, center: () => Object.assign(clipSel(), { x: 0, y: 0, scale: 1 }),
  all0: () => { all = false; }, all1: () => { all = true; },
  sil: () => { const L = all ? [...S.clips] : [clipSel()]; for (const c of L) { const m = media.get(c.m); if (!m.rms?.length) continue; const p = speech(m, c.a, c.b, sil.gap, sil.sens); if (!p.length) continue; const n = p.map(([a, b], i) => ({ ...structuredClone(c), id: uid(), a, b, tr: i === p.length - 1 ? c.tr : "none", trs: i === p.length - 1 ? c.trs : "" })); S.clips.splice(S.clips.indexOf(c), 1, ...n); sel = n[0].id; } toast("Pausas quitadas. Si algo quedó mal, usa Deshacer."); },
  trall: () => { const { tr, trd, trs, trv } = clipSel(); S.clips.forEach(c => Object.assign(c, { tr, trd, trs, trv })); toast("Transición aplicada a todas las uniones."); }, seeT: () => seeT(), seeU: () => seeU(), seeC: () => seeC(), fxall: () => { const { fx } = clipSel(); S.clips.forEach(c => c.fx = fx); toast("Efecto aplicado a todas las tomas."); }, rec: () => openRec(), alt: () => { S.clips.forEach((c, i) => c.scale = i % 2 ? 1.14 : 1); toast("Las tomas alternan entre 1.00x y 1.14x."); },
  color0: () => Object.assign(clipSel(), { br: 0, co: 0, sa: 0, te: 0, sk: 0, lu: 0, sh: 0 }), colorall: () => { const { br, co, sa, te, sk, lu, sh } = clipSel(); S.clips.forEach(c => Object.assign(c, { br, co, sa, te, sk, lu, sh })); toast("Retoque y color aplicados a todas las tomas."); },
  bgall: () => { bgFor = "all"; }, bgone: () => { bgFor = "one"; }, blur: () => { setBg({ k: "blur" }); for (const c of bgFor === "one" && clipSel() ? [clipSel()] : S.clips) if (c.rm === "none") c.fit = "contain"; },
  title: () => { const t0 = Math.min(T, Math.max(0, total() - .5)), i = newText({ t0, t1: t0 + 3 }); if (total()) i.t1 = Math.min(i.t1, Math.max(total(), t0 + 1)); S.items.push(i); sel = i.id; T = Math.min(t0 + .4, i.t1 - .05); },
  subs: makeSubs, subs0: () => { S.items = S.items.filter(i => !i.sub); }, logo: () => addImg({ url: "fondos/logo-dse.png", n: "Logo Derecho sin enredos", plate: true }),
  plate: () => { const i = itemSel(); i.plate = !i.plate; }, whole: () => { const i = itemSel(); i.t0 = 0; i.t1 = total(); }, duck: () => { const a = audSel(); a.duck = !a.duck; }, fade: () => { const a = audSel(); a.fade = !a.fade; }
};
const NOCOMMIT = ["add", "bgup", "imgup", "mus", "new", "subs", "rec", "seeT", "seeU", "seeC"];
$("panel").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset; b.blur();
  if (d.look) { Object.assign(clipSel(), LOOKS[d.look]); commit(); }
  else if (d.seg) { tab = "fx"; fxSeg = d.seg; panel(true); }
  else if (d.uni) { select(d.uni, false); const o = layout().find(o => o.c.id === d.uni); seek(o.t1 - o.ov / 2); }
  else if (d.hear) hear(d.hear);
  else if (d.addsnd) { const m = media.get("sfx-" + d.addsnd); hear(d.addsnd); S.audio.push({ id: uid(), m: m.id, t0: T, a: 0, b: m.dur, vol: .7, duck: false, fade: false }); commit(); }
  else if (d.pre) { const { snd, ...q } = PRESETS[d.pre], i = itemSel(); for (const x of i.sub ? S.items.filter(x => x.sub) : [i]) Object.assign(x, q); if (!i.sub) i.snd = snd; if (q.st === "plain" && i.c1 === i.c2) i.c2 = "#ffd21f"; commit(); seeT(); }
  else if (d.set) { setK(d.set, d.val); if (d.set === "tr") clipSel().trs = TRSND[d.val] || ""; commit(); afterFx(); } else if (d.bg) { setBg(media.has(d.bg) ? bgOf(d.bg) : { k: "img", v: d.bg }); commit(); } else if (d.color) { setBg({ k: "color", v: d.color }); commit(); }
  else if (d.reuse) { const c = newClip(media.get(d.reuse)); S.clips.push(c); sel = c.id; commit(); } else if (d.do) { DO[d.do](b); if (!NOCOMMIT.includes(d.do)) commit(); }
};
$("panel").oninput = e => {
  const x = e.target; if (x.id === "txt") { itemSel().text = x.value; const n = document.querySelector(`.b[data-id="${sel}"]`); if (n?.firstChild?.nodeType === 3) n.firstChild.data = x.value; redraw(); } if (x.id === "script") setScript(x.value);
  if (x.dataset.k) { const v = x.type === "range" ? +x.value : x.value; setK(x.dataset.k, v); const l = $("panel").querySelector(`[data-v="${x.dataset.k}"]`); if (l) l.textContent = show(v, x.dataset.u); if (["speed", "trd"].includes(x.dataset.k)) timeline(); redraw(); }
};
$("panel").onchange = e => { const x = e.target; if (x.id === "guides") { guides = x.checked; return redraw(); } if (x.dataset.snd) { setK(x.dataset.snd, x.value); if (x.value) hear(x.value); }
  if (x.id === "font") { setK("font", x.value); document.fonts.load(`${FONTS[x.value]} 40px "${x.value}"`).then(redraw); } if (x.id !== "script") { if (x.type !== "text") x.blur(); commit(); } };

/* ---------- Exportar ---------- */
let saver = null; if (window.claude?.use) claude.use("downloads").then(d => saver = d);
$("export").onclick = () => {
  stop(); const D = $("dlg"); let cancel = false;
  D.innerHTML = `<h2>Exportar video</h2><p>Dura ${fmtT(total())}. Se arma en tu equipo, sin marca de agua.</p><label>Calidad<select id="q"><option value="1080">1080p, para publicar</option><option value="720">720p, más liviano para WhatsApp</option></select></label><p>Deja esta pestaña abierta mientras termina.</p><div class="row"><button id="xno">Cancelar</button><button class="go" id="xgo">Crear MP4</button></div>`;
  D.showModal(); $("xno").onclick = () => D.close();
  $("xgo").onclick = async () => {
    const q = +$("q").value; exporting = true; D.innerHTML = `<h2>Creando tu video</h2><progress id="pr" max="1" value="0"></progress><p id="ps">Empezando…</p><div class="row"><button id="xno">Cancelar</button></div>`; $("xno").onclick = () => cancel = true; D.oncancel = e => { e.preventDefault(); };
    while (busy) await new Promise(r => setTimeout(r, 20));
    try {
      const r = await exportVideo(q, 30, (s, p) => { $("ps").textContent = s; if (p != null) $("pr").value = p; }, () => cancel), url = URL.createObjectURL(r.blob), d = new Date(), name = `Retazo ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${d.getHours()}h${String(d.getMinutes()).padStart(2, "0")}.mp4`;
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
$("play").innerHTML = ICON.p; $("play").onclick = () => playing ? stop() : play(); $("split").onclick = split; $("del").onclick = del; $("dup").onclick = dup; $("mvl").onclick = () => shift(-1); $("mvr").onclick = () => shift(1);
$("undo").onclick = () => go(-1); $("redo").onclick = () => go(1); $("first").onclick = DO.add; $("first2").onclick = DO.rec; $("fmt").onchange = e => { S.fmt = e.target.value; commit(); };
$("zoom").oninput = e => { pps = +e.target.value; timeline(); };
addEventListener("keydown", e => {
  if (e.target.matches("textarea,input,select") || $("dlg").open || $("rec").open) return; const k = e.key.toLowerCase();
  if (k === " " && !e.target.matches("button")) { e.preventDefault(); playing ? stop() : play(); } else if (k === "s" && !e.ctrlKey && !e.metaKey) split(); else if ((k === "delete" || k === "backspace") && sel) del();
  else if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); go(e.shiftKey ? 1 : -1); } else if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); go(1); } else if (k === "arrowleft") seek(T - 1 / 30); else if (k === "arrowright") seek(T + 1 / 30);
});
addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); addFiles([...e.dataTransfer.files]); });
const ro = new ResizeObserver(() => { sizeCanvas(); timeline(); }); ro.observe($("stage"));
(async () => {
  refresh(); for (const f in FONTS) document.fonts.load(`${FONTS[f]} 40px "${f}"`).then(redraw).catch(() => {});
  const j = await idb("kv", s => s.get("proyecto"), "readonly"), files = await idb("media", s => s.getAll(), "readonly"); if (!j || S.clips.length + S.items.length) return;
  for (const m of files || []) try { await prep(m); media.set(m.id, m); } catch {}
  const p = JSON.parse(j); p.clips = p.clips.filter(c => media.has(c.m)); p.audio = p.audio.filter(a => media.has(a.m)); p.items = p.items.filter(i => i.k === "text" || i.url || media.has(i.m)); const lost = b => b && ["img", "vid"].includes(b.k) && !bgDef(b) && !media.has(b.v); if (lost(p.bg)) p.bg = newState().bg; for (const c of p.clips) if (lost(c.bg)) c.bg = null;
  S = p; hist = [JSON.stringify(S)]; hp = 0; refresh(); for (const m of media.values()) analyse(m).then(timeline);
})();
