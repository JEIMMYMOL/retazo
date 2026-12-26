"use strict";
/* Grabación con cámara y teleprompter. El texto va encima de la vista previa y nunca entra al video. */
let cam = null, facing = "user", recd = null, take = null, takeUrl = null, pos = 0, pos0 = 0, liveAt = 0, scrolling = false, meter = null, hush = 0, wake = null, wasRaf = 0;
const R = $("rec"), camErr = { NotFoundError: "No encontré una cámara o un micrófono conectados.", NotReadableError: "Otra aplicación está usando la cámara. Ciérrala e inténtalo de nuevo." };
const rprefs = () => { try { localStorage.setItem("retazo-prompter", JSON.stringify({ rs: $("rs").value, rf: $("rf").value, rv: $("rv").checked, rm: $("rm").checked })); } catch {} };
try { const p = JSON.parse(localStorage.getItem("retazo-prompter") || "{}"); for (const k of ["rs", "rf"]) if (p[k]) $(k).value = p[k]; for (const k of ["rv", "rm"]) if (k in p) $(k).checked = p[k]; } catch {}
function openRec() { if (playing) stop(); $("rtxt").value = script; pos = 0; goneBg(); PP.s = PP.s.filter(id => media.has(id)); PP.i = clamp(PP.i, 0, Math.max(0, PP.s.length - 1)); R.showModal(); info(); rpanel(); if (RL.rm === "auto") Seg.load().then(Seg.loadFine).catch(() => {}); fitRec(); prompter(); bar(); }
function closeRec() { if (recd) return; camOff(); dropTake(); R.close(); bgv.forEach(v => v.pause()); refresh(); }
function camOff() { cam?.getTracks().forEach(t => t.stop()); cam = null; $("rcam").srcObject = null; meter?.ctx.close(); meter = null; wake?.release?.().catch(() => {}); wake = null; }
function dropTake() { if (takeUrl) URL.revokeObjectURL(takeUrl); take = takeUrl = null; const v = $("rplay"); v.pause(); v.removeAttribute("src"); v.hidden = true; $("rpp").hidden = true; $("rcam").hidden = false; $("ptext").hidden = false; }
function info(t) { const E = $("rinfo"); E.hidden = !!cam; E.innerHTML = `<p style="margin:0;max-width:300px">${t || "Enciende la cámara para encuadrarte. Nada se graba hasta que toques el botón rojo."}</p><button class="go" id="ron">Encender cámara</button>${t ? '<button id="rnat">Usar la cámara del celular, sin teleprompter</button>' : ""}`; $("ron").onclick = camOn; if (t) $("rnat").onclick = () => { const f = $("file"); f.setAttribute("capture", "user"); pick("video/*"); f.removeAttribute("capture"); closeRec(); }; }
async function camOn() {
  camOff(); const [w, h] = SIZES[S.fmt], ancho = h > w && matchMedia("(pointer:coarse)").matches;      // en el celular, 4:3 usa todo el ancho del lente; el 16:9 vertical recorta los lados
  if (!navigator.mediaDevices?.getUserMedia) return info("Este navegador no permite grabar desde la página. Abre Retazo en Chrome.");
  try { cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: ancho ? 1600 : Math.max(w, h) }, height: { ideal: ancho ? 1200 : Math.min(w, h) }, frameRate: { ideal: 30 } }, audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { return info(camErr[e.name] || "La cámara no está disponible aquí. Si acabas de dar permiso, la página se recarga: vuelve a abrir Grabar. Si no, dale permiso en el navegador; dentro de la aplicación de Claude del celular no se puede."); }
  if (!R.open) return camOff();
  try { const q = cam.getVideoTracks()[0], z = q.getCapabilities?.().zoom; if (z && q.getSettings().zoom > z.min) await q.applyConstraints({ advanced: [{ zoom: z.min }] }); } catch {}
  const v = $("rcam"); v.srcObject = cam; v.play().catch(() => {}); mirror(); $("rinfo").hidden = true;
  cam.getVideoTracks()[0].onended = () => { if (recd) recStop(); camOff(); info("La cámara se desconectó."); bar(); };
  try { const c = new AudioContext(), a = c.createAnalyser(); a.fftSize = 1024; c.createMediaStreamSource(cam).connect(a); c.resume(); meter = { ctx: c, a, d: new Float32Array(1024), lo: .004, v: 0 }; } catch {}
  try { wake = await navigator.wakeLock.request("screen"); } catch {}
  bar(); cancelAnimationFrame(wasRaf); let t0 = performance.now(); const loop = n => { if (!R.open || !cam) return; roll(Math.min(.1, (n - t0) / 1000)); t0 = n; paintRec(n); wasRaf = requestAnimationFrame(loop); }; wasRaf = requestAnimationFrame(loop);
}
/* Fondo y retoque: se ven en vivo y quedan como ajustes de la toma; la grabación original no se altera. */
const RL0 = { rm: "none", fit: "cover", bg: null, sk: 0, lu: 0, sh: 0, te: 0, scale: 1, x: 0, y: 0 }; let RL = { ...RL0 }, rtab = "guion", drawing = false, drawn = 0;
try { RL = { ...RL0, ...JSON.parse(localStorage.getItem("retazo-retoque") || "{}") }; } catch {}
const moved = () => RL.scale !== 1 || RL.x || RL.y, looking = () => moved() || RL.fit === "frame" || RL.bg || RL.sk || RL.lu || RL.sh || RL.te;
const goneBg = () => { if (RL.bg && ["img", "vid"].includes(RL.bg.k) && !bgDef(RL.bg) && !media.has(RL.bg.v)) Object.assign(RL, { bg: null, rm: "none", fit: "cover" }); };
function look(o) { Object.assign(RL, o); try { localStorage.setItem("retazo-retoque", JSON.stringify(RL)); } catch {} }
function recBg(b) {
  look(b ? { bg: b, ...(RL.bg ? {} : { rm: "auto", fit: "cover" }) } : { bg: null, rm: "none", fit: "cover" }); if (b?.k === "blur") look({ rm: "auto", fit: "cover" }); if (bgDef(b)?.hole) look({ rm: "none", fit: "frame", scale: 1, x: 0, y: 0 });
  if (RL.rm === "auto") { toast("Cargando el recorte. La primera vez tarda un poco…", 0); Seg.load().then(() => { $("msg").hidden = true; Seg.loadFine(); }).catch(() => { look({ rm: "none", fit: "frame" }); toast("El recorte no funciona en este navegador. Te puse en marco.", 6000); rpanel(); }); } rpanel();
}
function rpanel() {
  R.classList.toggle("pp", !!pOn()); R.classList.toggle("hz", SIZES[S.fmt][0] >= SIZES[S.fmt][1]); if (pOn()) { if ($("ptext").parentNode !== $("rview")) $("rview").prepend($("ptext")); } else if ($("ptext").parentNode === $("rview")) $("rcount").before($("ptext")); const Z = pOn() ? $("rview") : $("rbox"); if ($("rz").parentNode !== Z) Z.append($("rz"));
  planoUi(); ppPanel(); for (const b of $("rtabs").children) b.setAttribute("aria-pressed", b.dataset.r === rtab); for (const k of ["guion", "pres", "fondo", "look"]) $("rp-" + k).hidden = k !== rtab; const b = RL.bg || {};
  $("ptext").style.visibility = rtab === "guion" || R.classList.contains("live") ? "" : "hidden";      // deja ver la cara mientras elige fondo o retoque
  if (rtab === "fondo") $("rp-fondo").innerHTML = `<div class="row"><button data-rb="none" aria-pressed="${!RL.bg}">Mi fondo real</button><button data-rb="blur" aria-pressed="${b.k === "blur"}">Desenfocar</button></div><button class="go" data-rb="up">Subir imagen o video</button>${pOn() ? "<p>Con presentación, este es el fondo que se ve detrás de ti, dentro de la burbuja.</p>" : ""}${RL.bg && b.k !== "blur" && !pOn() ? `<div class="row"><button data-rm="auto" aria-pressed="${RL.rm === "auto"}">Recortarme</button><button data-rm="frame" aria-pressed="${RL.fit === "frame"}">En marco</button></div>` : ""}<div class="grid">${myBgs(b, "rbg")}${BGS.filter(x => !pOn() || !x.hole).map(x => `<button data-rbg="${x.id}" class="${b.v === x.id ? "on" : ""}" title="${x.n}" aria-label="Fondo ${x.n}" style="background-image:url(${x.id}.jpg)"></button>`).join("")}</div><div class="grid c">${COLORS.map(x => `<button data-rcol="${x}" class="${b.v === x ? "on" : ""}" aria-label="Color ${x}" style="background:${x}"></button>`).join("")}</div>`;
  if (rtab === "look") $("rp-look").innerHTML = `<div class="ch">${Object.keys(LOOKS).map(n => `<button data-rlook="${n}" aria-pressed="${n !== "Quitar" && Object.entries(LOOKS[n]).every(([k, v]) => RL[k] === v)}">${n}</button>`).join("")}</div>${rng("sk", "Piel suave", RL.sk, 0, 1, .02, "%")}${rng("lu", "Luz", RL.lu, 0, 1, .02, "%")}${rng("sh", "Nitidez", RL.sh, 0, 1, .02, "%")}${rng("te", "Calidez", RL.te, -1, 1, .02, "%")}`;
  fitRec();
}
$("rset").onclick = e => { const b = e.target.closest("button"), d = b?.dataset; if (!d) return;
  if (d.r) { rtab = d.r; $("rset").scrollTop = 0; } else if (d.rb === "up") return pick("image/*,video/*", "recbg"); else if (d.rb) return recBg(d.rb === "blur" ? { k: "blur" } : null); else if (d.rbg) return recBg(media.has(d.rbg) ? bgOf(d.rbg) : { k: "img", v: d.rbg }); else if (d.rcol) return recBg({ k: "color", v: d.rcol });
  else if (d.rm) { look(d.rm === "auto" ? { rm: "auto", fit: "cover" } : { rm: "none", fit: "frame" }); if (d.rm === "auto") return recBg(RL.bg); } else if (d.rlook) look(LOOKS[d.rlook]); else return; rpanel(); };
$("rp-look").oninput = e => { const x = e.target; look({ [x.dataset.k]: +x.value }); $("rp-look").querySelector(`[data-v="${x.dataset.k}"]`).textContent = show(+x.value, "%"); };
/* Tamaño y lugar dentro del video: dos dedos, rueda o botones. La cámara se ve en espejo, así que al usar la toma se corrige el lado. */
const isMir = () => $("rm").checked && facing === "user"; let takeMir = false;
const encuadre = () => takeMir && RL.x ? RL.rm === "auto" && RL.bg ? { flip: true } : { flip: false, x: -RL.x } : { flip: false };
const tam = () => pOn() ? PP.w : RL.scale;
function zoomRec(s, dx = 0, dy = 0) { if (pOn()) return burbuja(s, dx, dy); s = clamp(s, .3, 3); if (Math.abs(s - 1) < .015) s = 1; const y = RL.y + dy + (RL.rm === "auto" && RL.bg ? (Math.min(RL.scale, 1) - Math.min(s, 1)) / 2 : 0); look({ scale: s, x: clamp(RL.x + dx, -.8, .8), y: clamp(y, -.8, .8) }); $("rz0").textContent = Math.round(s * 100) + " %"; planoUi(); }   // recortada, los pies o el torso siguen pegados abajo
/* Planos listos. "Medio" usa todo el ancho que entrega la cámara, así los hombros no se cortan. */
const PLANO = { cerca: "Cerca", medio: "Medio", lejos: "Lejos", marco: "En marco" };
const planoEs = () => RL.fit === "frame" ? "marco" : RL.scale > .9 ? "cerca" : RL.scale > .66 ? "medio" : "lejos";
function plano(k) {
  const v = take ? $("rplay") : $("rcam"), [W, H] = SIZES[S.fmt], a = v.videoWidth || 3, b = v.videoHeight || 4, todo = W / (a * Math.max(W / a, H / b)); if (k === "marco") look({ fit: "frame", rm: "none", scale: 1, x: 0, y: 0 }); else { if (RL.fit === "frame") look({ fit: "cover", rm: RL.bg && RL.bg.k !== "blur" ? "auto" : RL.rm }); look({ scale: 1, x: 0, y: 0 }); zoomRec(k === "cerca" ? 1 : k === "medio" ? clamp(todo, .7, .8) : .58); if (RL.rm === "auto") Seg.load().then(Seg.loadFine).catch(() => {}); } $("rz0").textContent = Math.round(RL.scale * 100) + " %"; planoUi();
}
const planoUi = () => { $("rplan").innerHTML = Object.entries(PLANO).map(([k, n]) => `<button data-pl="${k}" aria-pressed="${k === planoEs()}">${n}</button>`).join(""); $("rplan").hidden = zLock() || pOn(); };
$("rplan").onclick = e => { const b = e.target.closest("[data-pl]"); if (b) plano(b.dataset.pl); };
const zLock = () => !!recd || !cam && !take, fing = new Map(); let gst = null;
const gest = () => { const P = [...fing.values()], c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); return { n: P.length, c, d: P.length > 1 ? Math.hypot(P[0][0] - P[1][0], P[0][1] - P[1][1]) : 0 }; };
$("rview").addEventListener("pointerdown", e => { if (e.target.closest("button") || !$("rinfo").hidden) return; fing.set(e.pointerId, [e.clientX, e.clientY]); if (fing.size === 2) { if (recd) toast("El tamaño se cambia antes de grabar o al terminar.", 2500); $("ptext").onpointermove = null; e.stopPropagation(); } gst = gest(); if (fing.size === 1 && !e.target.closest("#ptext")) try { $("rview").setPointerCapture(e.pointerId); } catch {} }, true);
$("rview").addEventListener("pointermove", e => { if (!fing.has(e.pointerId)) return; fing.set(e.pointerId, [e.clientX, e.clientY]); if (zLock() || fing.size > 2 || fing.size === 1 && (e.target.closest("#ptext") || gst.multi)) return; const q = gest(), b = $("rbox").getBoundingClientRect(); if (q.n !== gst.n) { gst = q; return; } zoomRec(q.n > 1 && gst.d > 10 ? tam() * q.d / gst.d : tam(), (q.c[0] - gst.c[0]) / b.width, (q.c[1] - gst.c[1]) / b.height); gst = q; }, true);
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, e => { if (!fing.delete(e.pointerId)) return; gst = { ...gest(), multi: fing.size > 0 }; }, true);
$("rview").addEventListener("wheel", e => { if (zLock()) return; e.preventDefault(); zoomRec(tam() * Math.exp(-e.deltaY * .0012)); }, { passive: false });
$("rzm").onclick = () => zoomRec(tam() - (pOn() ? .04 : .1)); $("rzp").onclick = () => zoomRec(tam() + (pOn() ? .04 : .1)); $("rz0").onclick = () => { if (pOn()) { ppFit(); return burbuja(PP.w); } look({ scale: 1, x: 0, y: 0 }); zoomRec(1); };
async function paintRec(now) {
  const C = $("rcv"), on = !!(pOn() || looking()); C.hidden = !on || !cam && !take; if (C.hidden || drawing || recd && now - drawn < 60) return; drawing = true; drawn = now;   // mientras graba dibuja menos, para no quitarle fuerza a la grabación
  try { const v = take ? $("rplay") : $("rcam"), [w, h] = SIZES[S.fmt], k = 540 / Math.min(w, h); if (C.width !== w * k || C.height !== h * k) { C.width = w * k; C.height = h * k; }
    if (v.readyState >= 2 && v.videoWidth) { Seg.mode = "live"; back.width = C.width; back.height = C.height; await drawClip(back.getContext("2d"), { ...newClip({ id: "cam", dur: 1 }), ...RL, bg: RL.bg || { k: "blur" }, id: "cam", ...(pOn() ? { ...ppClip(), flip: !take && isMir() } : take ? encuadre() : { flip: isMir() }) }, { img: v, w: v.videoWidth, h: v.videoHeight }, C.width, C.height, pOn() && take ? v.currentTime : now / 1000, { t0: 0, t1: 1e9 }); C.getContext("2d").drawImage(back, 0, 0); } } catch (e) { console.error(e); } finally { drawing = false; }
}
const mirror = () => $("rcam").classList.toggle("mir", $("rm").checked && facing === "user");
function fitRec() { const V = $("rview"), [w, h] = SIZES[S.fmt], a = Math.max(20, Math.min((V.clientWidth - 16) / w, (V.clientHeight - 16 - (pOn() ? $("ptext").offsetHeight + 8 + (R.classList.contains("hz") ? 60 : 0) : 0)) / h) * w) / w; $("rbox").style.width = w * a + "px"; $("rbox").style.height = h * a + "px"; place(); }
function prompter() { $("pin").textContent = script || "Aquí verás tu guion mientras grabas."; $("pin").style.fontSize = $("rf").value + "px"; $("v-rs").textContent = $("rs").value + " palabras/min"; $("v-rf").textContent = $("rf").value; place(); }
function place() { const h = $("pin").offsetHeight; pos = clamp(pos, 0, h); $("pin").style.transform = `translateY(${$("ptext").clientHeight * .3 - pos}px)`; }
function roll(dt) {
  if (meter) { meter.a.getFloatTimeDomainData(meter.d); let s = 0; for (const x of meter.d) s += x * x; const v = Math.sqrt(s / 1024); meter.lo += (v - meter.lo) * (v < meter.lo ? .2 : .002); hush = v > Math.max(.008, meter.lo * 2.2) ? 0 : hush + dt; }
  if (recd) $("rlive").textContent = (recd.state === "paused" ? "En pausa " : "Grabando ") + fmtT(recSecs());
  if (!scrolling || $("rv").checked && meter && hush > .45) return;      // espera si haces una pausa
  const n = script.trim().split(/\s+/).length; pos += dt * $("pin").offsetHeight / (n / $("rs").value * 60); place();
}
function bar() {
  planoUi();
  $("rz").hidden = zLock(); $("rz0").textContent = Math.round(tam() * 100) + " %"; ppNav();
  const B = $("rbar");
  if (take) { B.innerHTML = `<button id="b1">Repetir</button><button id="b2">Usar y grabar otra</button><button class="go" id="b3">Usar esta toma</button>`; $("b1").onclick = () => { dropTake(); pos = pos0; if (pOn()) { PP.i = i0; lamT0 = performance.now() / 1000; } rpanel(); place(); bar(); }; $("b2").onclick = async () => { await useTake(); rpanel(); place(); bar(); }; $("b3").onclick = async () => { await useTake(); closeRec(); }; return; }
  const pz = recd?.state === "paused"; B.innerHTML = recd ? `<button id="rgo" class="${pz ? "" : "paus"}" aria-label="${pz ? "Seguir grabando" : "Pausar"}" title="${pz ? "Seguir grabando" : "Pausar"}" ${going ? "disabled" : ""}></button><button class="go" id="rend">Terminar</button><span id="rtip">${pz ? "Toca el botón rojo para seguir" : "Toca el botón rojo para pausar"}</span>` : `<button id="b1">Guion al inicio</button><button id="rgo" aria-label="Grabar" ${cam ? "" : "disabled"}></button><button id="b2" ${cam ? "" : "disabled"}>Cambiar cámara</button>`;
  $("rgo").onclick = recd ? pz ? recMore : recPause : recStart; if (recd) $("rend").onclick = recStop; if (!recd) { $("b1").onclick = () => { pos = 0; place(); }; $("b2").onclick = () => { facing = facing === "user" ? "environment" : "user"; camOn(); }; }
}
async function useTake() { const f = take; let p = null; if (f && pOn()) { p = structuredClone(ppClip()); cutSeg = "Burbuja"; } dropTake(); if (!f) return; if (p) { if (!S.clips.length && PP.bg) S.bg = PP.bg; return addFiles([f], null, p); } const { bg, ...q } = RL, l = looking() ? { ...q, ...encuadre() } : {}; if (!bg && (moved() || RL.fit === "frame")) l.bg = { k: "blur" }; if (looking() && bg && JSON.stringify(bg) !== JSON.stringify(S.bg)) { if (S.clips.length) l.bg = bg; else S.bg = bg; } await addFiles([f], null, l); }
/* Pausar y seguir: el tiempo en pausa no entra al video y todo queda en una sola toma. */
let held = 0, going = false; const recSecs = () => (held + (recd?.state === "recording" ? performance.now() - liveAt : 0)) / 1000;
function recPause() { if (recd?.state !== "recording") return; held += performance.now() - liveAt; recd.pause(); scrolling = false; bar(); }
async function recMore() {
  if (recd?.state !== "paused" || going) return; const r = recd; going = true; bar(); $("rcount").hidden = false;
  for (const n of [3, 2, 1]) { $("rcount").textContent = n; await new Promise(q => setTimeout(q, 700)); if (recd !== r || r.state !== "paused") break; }
  $("rcount").hidden = true; going = false; if (recd !== r || r.state !== "paused") return; r.resume(); liveAt = performance.now(); hush = 0; scrolling = !!script.trim(); bar();
}
async function recStart() {
  $("rgo").disabled = true; R.classList.add("live"); rpanel(); fitRec(); $("rcount").hidden = false;
  for (const n of [3, 2, 1]) { $("rcount").textContent = n; await new Promise(r => setTimeout(r, 800)); if (!cam || !R.open) { $("rcount").hidden = true; R.classList.remove("live"); return; } }
  $("rcount").hidden = true; const type = ["video/mp4;codecs=avc1.42E028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"].find(t => window.MediaRecorder?.isTypeSupported(t)), parts = [];
  try { recd = new MediaRecorder(cam, { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 16e4 }); recd.ondataavailable = e => e.data.size && parts.push(e.data); recd.onstop = () => done(parts, type); recd.start(1000); }
  catch { recd = null; R.classList.remove("live"); toast("Este navegador no pudo grabar."); camOff(); info("Este navegador no pudo grabar. Prueba en Chrome."); return bar(); }
  pos0 = pos; takeMir = isMir(); ppStart(); held = 0; going = false; liveAt = performance.now(); scrolling = !!script.trim(); hush = 0; $("rlive").hidden = false; bar();
}
function recStop() { scrolling = false; if (recd?.state !== "inactive") recd?.stop(); }
function done(parts, type) {
  recd = null; scrolling = false; R.classList.remove("live"); $("rlive").hidden = true; rpanel(); fitRec(); if (!parts.length) return bar(); const mp4 = type.startsWith("video/mp4"), n = [...media.values()].filter(m => m.name.startsWith("Grabación")).length + 1;
  take = new File(parts, `Grabación ${n}.${mp4 ? "mp4" : "webm"}`, { type: mp4 ? "video/mp4" : "video/webm" }); takeUrl = URL.createObjectURL(take);
  const v = $("rplay"); v.src = takeUrl; v.hidden = false; $("rpp").hidden = false; $("rpp").textContent = "Reproducir"; $("rcam").hidden = true; $("ptext").hidden = true; bar();
}
$("rpp").onclick = () => { const v = $("rplay"); v.paused ? v.play() : v.pause(); }; $("rplay").onplay = () => $("rpp").textContent = "Pausar"; $("rplay").onpause = () => $("rpp").textContent = "Reproducir";
$("rx").onclick = closeRec; R.oncancel = e => { e.preventDefault(); if (!recd) closeRec(); };
$("rtxt").oninput = e => { setScript(e.target.value); prompter(); }; $("rs").oninput = $("rf").oninput = () => { prompter(); rprefs(); }; $("rm").onchange = () => { mirror(); rprefs(); }; $("rv").onchange = rprefs;
$("ptext").onpointerdown = e => { const y = e.clientY, p = pos, s = scrolling; scrolling = false; $("ptext").setPointerCapture(e.pointerId); $("ptext").onpointermove = q => { pos = p + y - q.clientY; place(); }; $("ptext").onpointerup = $("ptext").onpointercancel = () => { $("ptext").onpointermove = null; scrolling = s && !!recd; }; };
addEventListener("keydown", e => { if (R.open && e.key === " " && !e.target.matches("textarea,button,input")) { e.preventDefault(); $("rgo")?.click(); } });
const rob = new ResizeObserver(() => R.open && fitRec()); rob.observe($("rview"));
