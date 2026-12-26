"use strict";
/* Presentación de fondo: láminas que se pasan mientras grabas y tú en una burbuja.
   Una toma con presentación guarda en c.pp las láminas, el segundo de la grabación en que entra cada una (pp.s) y la burbuja; así los cortes, las pausas y los subtítulos siguen cuadrando. */
const SHB = { circle: "Círculo", square: "Cuadrada", tall: "Vertical", wide: "Horizontal" }, burC = document.createElement("canvas");
const lamAt = (pp, st) => { let r = pp.s[0]; for (const s of pp.s) if (s.t <= st + .002) r = s; return r; };
/* Cuadro de una lámina. t son los segundos desde que entró: los videos y los GIF empiezan de cero. */
const lamCorre = () => $("rec").open ? !take || !$("rplay").paused : playing; let lamUlt = null;
let lamVid = async (m, t, c) => {
  let v = bgv.get(m.id); if (!v) { v = document.createElement("video"); v.muted = v.loop = v.playsInline = true; v.preload = "auto"; v.src = m.url; bgv.set(m.id, v); }
  if (lamUlt && lamUlt !== v) lamUlt.pause(); lamUlt = v; const run = lamCorre(), want = t % m.dur; if (v.readyState < 2) await new Promise(r => { v.addEventListener("loadeddata", r, { once: true }); setTimeout(r, run ? 80 : 2000); });
  if (run) { const d = Math.abs(v.currentTime - want), q = Math.min(d, m.dur - d); if (v.playbackRate !== c.speed) v.playbackRate = c.speed; if (!v.seeking && q > (v.paused ? .15 : .6)) v.currentTime = want; if (v.paused) v.play().catch(() => {}); } else { v.pause(); await seekTo(v, want); }
  return v.readyState >= 2 ? { img: v, w: v.videoWidth, h: v.videoHeight } : null;
};
async function lamFrame(m, t, c) { if (!m) return null; if (m.kind === "video") return lamVid(m, t, c); const q = gifEn(m, t); if (q) return { img: q, w: q.width, h: q.height }; const im = image(m.url); return im.naturalWidth ? { img: im, w: im.naturalWidth, h: im.naturalHeight } : null; }
async function drawPres(g, c, frame, W, H, t, o) {
  const pp = c.pp, st = c.a + (t - o.t0) * c.speed, s = lamAt(pp, st), f = s ? await lamFrame(media.get(s.m), Math.max(0, st - s.t), c) : null, b = pp.bg || { k: "blur" };
  drawBg(g, b, W, H, f, b.k === "vid" ? await bgGet(b, t) : null);
  if (f) { const ho = bgDef(b)?.hole ? holeOf(b, W, H) : [0, 0, W, H, 0], [x, y, w, h] = ho, k = (pp.fit === "cover" ? Math.max : Math.min)(w / f.w, h / f.h), a = f.w * k, e = f.h * k, libre = h - e;
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, ho[4]); g.clip(); g.imageSmoothingQuality = "high"; g.drawImage(f.img, x + (w - a) / 2, y + libre * (libre > h * .2 ? .32 : .5), a, e); g.restore(); }
  if (!frame) return;
  const d = pp.w * Math.min(W, H), bw = Math.round(pp.sh === "tall" ? d * .8 : pp.sh === "wide" ? d * 1.25 : d), bh = Math.round(pp.sh === "tall" ? d * 1.1 : pp.sh === "wide" ? d * .8 : d), B = burC, mg = Math.min(W, H) * .015, x = clamp(pp.x * W - bw / 2, Math.min(mg, W - bw - mg), Math.max(mg, W - bw - mg)), y = clamp(pp.y * H - bh / 2, Math.min(mg, H - bh - mg), Math.max(mg, H - bh - mg)), r = pp.sh === "circle" ? d / 2 : d * .1;
  if (B.width !== bw || B.height !== bh) { B.width = bw; B.height = bh; }
  await drawClip(B.getContext("2d"), { ...c, pp: null, fit: "cover", bg: c.bg || { k: "blur" } }, frame, bw, bh, t, o);
  g.save(); const P = new Path2D(), e = pp.bd ? Math.max(2, d * .022) : 0; P.roundRect(x - e, y - e, bw + 2 * e, bh + 2 * e, r + e); g.shadowColor = "#0006"; g.shadowBlur = d * .06; g.shadowOffsetY = d * .015; g.fillStyle = pp.bd ? pp.bc : "#000"; g.fill(P); g.shadowColor = "transparent";
  g.beginPath(); g.roundRect(x, y, bw, bh, r); g.clip(); g.drawImage(B, x, y); g.restore();
}

/* ---------- Láminas: imágenes, GIF, videos o un PDF exportado de Canva o PowerPoint ---------- */
let pdfP; const loadPdf = () => pdfP ||= import(new URL("pdf-lector.js", document.baseURI).href).then(m => { m.GlobalWorkerOptions.workerSrc = new URL("pdf-obrero.js", document.baseURI).href; return m; }).catch(e => { pdfP = null; throw e; });
async function pdfLam(f, say) {
  const L = await loadPdf(), doc = await L.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise, n = Math.min(doc.numPages, 100), out = [], base = f.name.replace(/\.pdf$/i, "");
  try { for (let i = 1; i <= n; i++) { say(`Abriendo lámina ${i} de ${n}…`); const p = await doc.getPage(i), v = p.getViewport({ scale: 1 }), vp = p.getViewport({ scale: 1920 / Math.max(v.width, v.height) }), c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height); await p.render({ canvasContext: c.getContext("2d"), viewport: vp, background: "#fff" }).promise; const b = await new Promise(r => c.toBlob(r, "image/jpeg", .93)); out.push(new File([b], `${base} ${i}.jpg`, { type: "image/jpeg" })); c.width = c.height = 0; p.cleanup(); } } finally { doc.loadingTask.destroy(); }
  if (doc.numPages > n) toast(`Usé las primeras ${n} páginas.`, 5000); return out;
}
const PP0 = { on: false, s: [], i: 0, x: .5, y: .71, w: .55, sh: "circle", fit: "contain", bg: null, bd: true, bc: "#ffffff", zs: 1, zy: 0 }; let PP = { ...PP0 }, marcas = [], lamT0 = 0, i0 = 0;
try { PP = { ...PP0, ...JSON.parse(localStorage.getItem("retazo-presenta") || "{}") }; } catch {}
const ppSave = () => { try { localStorage.setItem("retazo-presenta", JSON.stringify(PP)); } catch {} }, pOn = () => PP.on && PP.s.length > 0;
function ppFit() { const f = media.get(PP.s[PP.i]), [W, H] = SIZES[S.fmt], m = Math.min(W, H); if (!f) return; const alto = H - W * f.h / f.w > H * .35; Object.assign(PP, alto && PP.fit === "contain" ? { x: .5, y: H > W * 1.5 ? .71 : .76, w: H > W * 1.5 ? .55 : .42 } : { w: .34, x: 1 - .21 * m / W, y: H > W * 1.5 ? .74 : 1 - .22 * m / H }); }
async function ppAdd(files) {
  const L = [], say = s => toast(s, 0), nuevo = !PP.s.length; files = files.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true })); let mal = 0;
  for (const f of files) {
    const e = f.name.split(".").pop().toLowerCase(); if (["ppt", "pptx", "key", "odp"].includes(e)) { toast("Ese archivo no se puede abrir directo. En PowerPoint elige Guardar como, PDF, y sube el PDF.", 9000); mal = 1; continue; }
    if (e === "pdf" || f.type === "application/pdf") try { L.push(...await pdfLam(f, say)); } catch (x) { console.error(x); mal = 1; toast(x?.name === "PasswordException" ? "Ese PDF tiene contraseña. Guárdalo sin contraseña y súbelo otra vez." : `No pude abrir "${f.name}".`, 7000); } else if (/^(image|video)\//.test(f.type) || ["mp4", "mov", "webm", "m4v", "gif"].includes(e)) L.push(f); else { mal = 1; toast(`"${f.name}" no sirve como lámina.`, 5000); }
  }
  const ids = []; for (const f of L) { const m = { id: uid(), name: f.name, kind: f.type.startsWith("image") || /\.gif$/i.test(f.name) ? "image" : "video", file: f, lam: true }; try { await prep(m); } catch { mal = 1; toast(`Este navegador no puede abrir "${f.name}".`, 6000); continue; } media.set(m.id, m); if (!await idb("media", s => s.put({ id: m.id, name: m.name, kind: m.kind, file: f, lam: true }))) m.unsaved = true; ids.push(m.id); }
  if (ids.length) { PP.s.push(...ids); PP.on = true; if (nuevo) { PP.i = 0; ppFit(); } ppSave(); if (!mal) toast(ids.length > 1 ? `${ids.length} láminas listas.` : "Lámina lista.", 2500); } rpanel(); bar(); if (L.some(f => f.type.startsWith("video"))) setTimeout(ppPanel, 2500);
}
/* ---------- Al grabar ---------- */
function ppGo(i) { i = clamp(i, 0, PP.s.length - 1); if (i === PP.i) return; PP.i = i; lamT0 = performance.now() / 1000; if (recd) { const t = recSecs(); marcas = marcas.filter(q => q.t < t - .05); marcas.push({ m: PP.s[i], t: marcas.length ? t : 0 }); } if (take) { const v = $("rplay"), q = marcas.find(q => q.m === PP.s[i]); if (q) v.currentTime = q.t + .02; } ppSave(); ppNav(); if (rtab === "pres") for (const b of $("rp-pres").querySelectorAll("[data-lam]")) b.classList.toggle("on", +b.dataset.lam === i); }
function ppStart() { lamT0 = performance.now() / 1000; i0 = PP.i; marcas = pOn() ? [{ m: PP.s[PP.i], t: 0 }] : []; }
const ppClip = () => ({ scale: PP.zs, x: 0, y: PP.zy, fit: "cover", flip: false, bg: RL.bg && !bgDef(RL.bg)?.hole ? RL.bg : { k: "blur" }, rm: RL.bg ? RL.rm : "none", sk: RL.sk, lu: RL.lu, sh: RL.sh, te: RL.te, pp: { s: take && marcas.length ? marcas : [{ m: PP.s[PP.i], t: take ? 0 : lamT0 }], d: [...PP.s], x: PP.x, y: PP.y, w: PP.w, sh: PP.sh, fit: PP.fit, bg: PP.bg, bd: PP.bd, bc: PP.bc } });
function burbuja(w, dx = 0, dy = 0) { PP.w = clamp(w, .15, 1); PP.x = clamp(PP.x + dx, 0, 1); PP.y = clamp(PP.y + dy, 0, 1); for (const k of ["x", "y"]) if (dx || dy) PP[k] = clamp(PP[k], .04, .96); $("rz0").textContent = Math.round(PP.w * 100) + " %"; const r = $("r-ppw"); if (r) { r.value = PP.w; $("rp-pres").querySelector('[data-v="ppw"]').textContent = show(PP.w, "%"); } ppSave(); }
function ppNav() { const N = $("pnav"); N.hidden = !pOn() || !!take || PP.s.length < 2; N.innerHTML = `<button data-pn="-1" ${PP.i ? "" : "disabled"}>Anterior</button><b>Lámina ${PP.i + 1} de ${PP.s.length}</b><button class="go" data-pn="1" ${PP.i < PP.s.length - 1 ? "" : "disabled"}>Siguiente</button>`; }
const lamThumb = m => m.kind === "video" ? m.thumbs[0] || "" : m.url;
const lamBtn = (id, i, at, on) => { const m = media.get(id); return m ? `<button data-${at}="${i}" class="${on ? "on" : ""}" aria-label="Lámina ${i + 1}" style="background-image:url(${lamThumb(m)})"><span>${i + 1}${m.kind === "video" ? " video" : ""}</span></button>` : ""; };
const detras = (b, at) => `<div class="hbg">${[["", "Borrosa"]].map(() => `<button data-${at}="" class="${b ? "" : "on"}" style="width:auto;padding:0 9px;font-size:13px">Lámina borrosa</button>`).join("")}${COLORS.map(x => `<button data-${at}="${x}" class="${b?.v === x ? "on" : ""}" aria-label="Color ${x}" style="background:${x}"></button>`).join("")}${BGS.map(x => `<button data-${at}="${x.id}" class="${b?.v === x.id ? "on" : ""}" aria-label="Fondo ${x.n}" title="${x.n}" style="background-image:url(${x.id}.jpg)"></button>`).join("")}</div>`;
const bgDe = v => !v ? null : v[0] === "#" ? { k: "color", v } : { k: "img", v };
const si = (at, v, o) => `<div class="row" role="group">${Object.entries(o).map(([k, n]) => `<button data-${at}="${k}" aria-pressed="${k === String(v)}">${n}</button>`).join("")}</div>`;
function ppPanel() {
  const E = $("rp-pres"); if (!E || rtab !== "pres") return; const act = document.activeElement; if (act?.type === "range" && E.contains(act)) return;
  E.innerHTML = `${PP.s.length ? "" : `<p>Sube tus láminas y pásalas mientras hablas. Tú sales en una burbuja.</p>`}<button class="${PP.s.length ? "" : "go"}" data-pq="up" ${recd ? "disabled" : ""}>${PP.s.length ? "Agregar más láminas" : "Subir mi presentación"}</button>${PP.s.length ? "" : `<p style="color:var(--soft)">Sirve un PDF, imágenes, GIF o videos. En Canva o PowerPoint, guarda la presentación como PDF. Si tiene animaciones, descárgala como video MP4.</p>`}` + (!PP.s.length ? "" : `<div class="row"><button data-pq="on" aria-pressed="${PP.on}">Con presentación</button><button data-pq="off" aria-pressed="${!PP.on}">Sin presentación</button></div>` + (!PP.on ? "" : `<div class="lam">${PP.s.map((id, i) => lamBtn(id, i, "lam", i === PP.i)).join("")}</div>${recd ? "" : `<div class="row"><button data-pq="antes">Mover antes</button><button data-pq="desp">Mover después</button><button data-pq="quita">Quitar</button></div>`}
<h2>Tu burbuja</h2>${rng("ppw", "Tamaño", PP.w, .15, 1, .01, "%")}${si("psh", PP.sh, SHB)}${rng("ppz", "Acercar mi cara", PP.zs, 1, 2.5, .02, "x")}${rng("ppy", "Subir o bajar mi cara", PP.zy, -.5, .5, .01, "%")}<div class="row"><button data-pq="bd" aria-pressed="${PP.bd}">Borde</button>${PP.bd ? `<input type="color" id="ppbc" value="${PP.bc}" aria-label="Color del borde" style="flex:none">` : ""}</div><p style="color:var(--soft)">Arrástrala con un dedo para ponerla donde quieras. Con dos dedos la agrandas o la achicas.</p>
<h2>Las láminas</h2>${si("pfit", PP.fit, { contain: "Completa", cover: "Llenar la pantalla" })}${S.clips.length ? "" : `<label><span>Formato del video</span><select id="ppfmt">${Object.entries({ "9:16": "Vertical, para TikTok y Reels", "16:9": "Horizontal, para YouTube", "1:1": "Cuadrado", "4:5": "4:5" }).map(([k, n]) => `<option value="${k}" ${k === S.fmt ? "selected" : ""}>${n}</option>`).join("")}</select></label>`}${PP.fit === "contain" ? `<span>Detrás de la lámina</span>${detras(PP.bg, "pbg")}` : ""}<button data-pq="todas" ${recd ? "disabled" : ""}>Quitar toda la presentación</button>`));
}
$("rp-pres").addEventListener("click", e => { const b = e.target.closest("button"), d = b?.dataset; if (!d) return; e.stopPropagation(); const k = d.pq, i = PP.i, mv = n => { if (!PP.s[i + n]) return; [PP.s[i], PP.s[i + n]] = [PP.s[i + n], PP.s[i]]; PP.i = i + n; };
  if (d.lam) return ppGo(+d.lam); if (k === "up") return pick("application/pdf,.pdf,image/*,video/*,.ppt,.pptx", ppAdd);
  if (recd && (k === "on" || k === "off")) return toast("Eso se cambia antes de grabar.", 2500);
  if (k === "on" || k === "off") PP.on = k === "on"; else if (k === "antes") mv(-1); else if (k === "desp") mv(1); else if (k === "quita") { PP.s.splice(i, 1); PP.i = clamp(i, 0, Math.max(0, PP.s.length - 1)); } else if (k === "bd") PP.bd = !PP.bd; else if (k === "todas") { if (!d.ok) { d.ok = 1; b.textContent = "Toca otra vez para confirmar"; return; } PP.s = []; PP.i = 0; PP.on = false; } else if (d.psh) PP.sh = d.psh; else if (d.pfit) { PP.fit = d.pfit; ppFit(); } else if ("pbg" in d) PP.bg = bgDe(d.pbg); else return;
  ppSave(); rpanel(); bar(); });
$("rp-pres").oninput = e => { const x = e.target, v = +x.value; if (x.id === "ppbc") PP.bc = x.value; else if (x.dataset.k === "ppw") return burbuja(v); else if (x.dataset.k === "ppz") PP.zs = v; else if (x.dataset.k === "ppy") PP.zy = v; else return; if (x.dataset.k) $("rp-pres").querySelector(`[data-v="${x.dataset.k}"]`).textContent = show(v, x.dataset.u); ppSave(); };
$("rp-pres").onchange = e => { if (e.target.id === "ppfmt") { S.fmt = e.target.value; commit(); ppFit(); ppSave(); fitRec(); rpanel(); bar(); } e.target.blur(); };
$("pnav").onclick = e => { const b = e.target.closest("[data-pn]"); if (b) { b.blur(); ppGo(PP.i + +b.dataset.pn); } };
addEventListener("keydown", e => { if (!R.open || !pOn() || e.target.matches("textarea,input,select")) return; const n = ["ArrowRight", "PageDown"].includes(e.key) ? 1 : ["ArrowLeft", "PageUp"].includes(e.key) ? -1 : 0; if (n) { e.preventDefault(); ppGo(PP.i + n); } });
/* ---------- En el editor ---------- */
const ppTodas = (c, fn) => { for (const q of [...S.clips, ...ocs().map(o => o.c)]) if (q.pp && q.m === c.m) fn(q); };      // los pedazos de una misma grabación cambian juntos
const ppSeg = c => { const o = layout().find(o => o.c.id === c.id); return c.a + (clamp(T, o.t0, o.t1 - .001) - o.t0) * c.speed; };
function ppUi(c) {
  const p = c.pp, st = ppSeg(c), s = lamAt(p, st), k = p.s.indexOf(s), d = p.d.map((id, i) => lamBtn(id, i, "plam", s?.m === id)).join("");
  return `<h2>Tu burbuja</h2>${rng("p_w", "Tamaño", p.w, .15, 1, .01, "%")}${si("pset", "sh:" + p.sh, Object.fromEntries(Object.entries(SHB).map(([k, n]) => ["sh:" + k, n])))}${rng("p_zs", "Acercar mi cara", c.scale, 1, 2.5, .02, "x")}${rng("p_zy", "Subir o bajar mi cara", c.y, -.5, .5, .01, "%")}<div class="row"><button data-pset="bd:" aria-pressed="${p.bd}">Borde</button>${p.bd ? `<input type="color" data-k="p_bc" value="${p.bc}" aria-label="Color del borde" style="flex:none">` : ""}</div><p>Arrástrala sobre el video para cambiarla de lugar.</p><h2>Láminas</h2><p>Lleva el hilo rosa al momento que quieras y toca la lámina que debe entrar ahí.</p><div class="lam">${d}</div>${k > 0 ? `<div class="nd" style="grid-template-columns:1fr 1fr"><button data-pset="mv:-.2">Que entre antes</button><button data-pset="mv:.2">Que entre después</button></div><button data-pset="no:">Quitar este cambio de lámina</button>` : ""}${si("pset", "fit:" + p.fit, { "fit:contain": "Completa", "fit:cover": "Llenar la pantalla" })}${p.fit === "contain" ? `<span>Detrás de la lámina</span>${detras(p.bg, "pdet")}` : ""}`;
}
function ppClick(d) {
  const c = clipSel(); if (!c?.pp) return false; const st = ppSeg(c), k = c.pp.s.indexOf(lamAt(c.pp, st)); let v0 = null;
  if (d.plam) { const m = c.pp.d[+d.plam]; ppTodas(c, q => { const L = q.pp.s, cur = lamAt(q.pp, st); if (cur.m === m) return; const n = L.filter(s => Math.abs(s.t - st) > .15 || s === L[0] && st > .15); n.push({ m, t: st < .15 ? 0 : st }); n.sort((a, b) => a.t - b.t); q.pp.s = n.filter((s, i) => !i || s.m !== n[i - 1].m); }); }
  else if ("pdet" in d) ppTodas(c, q => q.pp.bg = bgDe(d.pdet));
  else if (d.pset) { const [a, v] = d.pset.split(":"); if (a === "mv") { const L = c.pp.s, t = clamp(L[k].t + +v, (L[k - 1]?.t ?? 0) + .1, (L[k + 1]?.t ?? 1e9) - .1); ppTodas(c, q => q.pp.s[k].t = t); v0 = t; } else if (a === "no") ppTodas(c, q => { q.pp.s.splice(k, 1); q.pp.s = q.pp.s.filter((s, i, L) => !i || s.m !== L[i - 1].m); }); else ppTodas(c, q => q.pp[a] = a === "bd" ? !q.pp.bd : v); }
  else return false; commit(); if (v0 != null) { const o = layout().find(o => o.c.id === c.id); seek(clamp(o.t0 + (v0 - c.a) / c.speed + .02, o.t0, o.t1 - .04)); } return true;
}
function ppK(o, k, v) { ppTodas(o, q => { if (k === "zs") q.scale = v; else if (k === "zy") q.y = v; else q.pp[k] = v; }); }
