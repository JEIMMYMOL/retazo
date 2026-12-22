"use strict";
/* Grabación con cámara y teleprompter. El texto va encima de la vista previa y nunca entra al video. */
let cam = null, facing = "user", recd = null, take = null, takeUrl = null, pos = 0, pos0 = 0, liveAt = 0, scrolling = false, meter = null, hush = 0, wake = null, wasRaf = 0;
const R = $("rec"), camErr = { NotFoundError: "No encontré una cámara o un micrófono conectados.", NotReadableError: "Otra aplicación está usando la cámara. Ciérrala e inténtalo de nuevo." };
const rprefs = () => { try { localStorage.setItem("retazo-prompter", JSON.stringify({ rs: $("rs").value, rf: $("rf").value, rv: $("rv").checked, rm: $("rm").checked })); } catch {} };
try { const p = JSON.parse(localStorage.getItem("retazo-prompter") || "{}"); for (const k of ["rs", "rf"]) if (p[k]) $(k).value = p[k]; for (const k of ["rv", "rm"]) if (k in p) $(k).checked = p[k]; } catch {}
function openRec() { if (playing) stop(); $("rtxt").value = script; pos = 0; goneBg(); R.showModal(); info(); rpanel(); if (RL.rm === "auto") Seg.load().then(Seg.loadFine).catch(() => {}); fitRec(); prompter(); bar(); }
function closeRec() { if (recd) return; camOff(); dropTake(); R.close(); bgv.forEach(v => v.pause()); refresh(); }
function camOff() { cam?.getTracks().forEach(t => t.stop()); cam = null; $("rcam").srcObject = null; meter?.ctx.close(); meter = null; wake?.release?.().catch(() => {}); wake = null; }
function dropTake() { if (takeUrl) URL.revokeObjectURL(takeUrl); take = takeUrl = null; const v = $("rplay"); v.pause(); v.removeAttribute("src"); v.hidden = true; $("rpp").hidden = true; $("rcam").hidden = false; $("ptext").hidden = false; }
function info(t) { const E = $("rinfo"); E.hidden = !!cam; E.innerHTML = `<p style="margin:0;max-width:300px">${t || "Enciende la cámara para encuadrarte. Nada se graba hasta que toques el botón rojo."}</p><button class="go" id="ron">Encender cámara</button>${t ? '<button id="rnat">Usar la cámara del celular, sin teleprompter</button>' : ""}`; $("ron").onclick = camOn; if (t) $("rnat").onclick = () => { const f = $("file"); f.setAttribute("capture", "user"); pick("video/*"); f.removeAttribute("capture"); closeRec(); }; }
async function camOn() {
  camOff(); const [w, h] = SIZES[S.fmt];
  if (!navigator.mediaDevices?.getUserMedia) return info("Este navegador no permite grabar desde la página. Abre Retazo en Chrome.");
  try { cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: Math.max(w, h) }, height: { ideal: Math.min(w, h) }, frameRate: { ideal: 30 } }, audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { return info(camErr[e.name] || "La cámara no está disponible aquí. Si acabas de dar permiso, la página se recarga: vuelve a abrir Grabar. Si no, dale permiso en el navegador; dentro de la aplicación de Claude del celular no se puede."); }
  if (!R.open) return camOff();
  const v = $("rcam"); v.srcObject = cam; v.play().catch(() => {}); mirror(); $("rinfo").hidden = true;
  cam.getVideoTracks()[0].onended = () => { if (recd) recStop(); camOff(); info("La cámara se desconectó."); bar(); };
  try { const c = new AudioContext(), a = c.createAnalyser(); a.fftSize = 1024; c.createMediaStreamSource(cam).connect(a); c.resume(); meter = { ctx: c, a, d: new Float32Array(1024), lo: .004, v: 0 }; } catch {}
  try { wake = await navigator.wakeLock.request("screen"); } catch {}
  bar(); cancelAnimationFrame(wasRaf); let t0 = performance.now(); const loop = n => { if (!R.open || !cam) return; roll(Math.min(.1, (n - t0) / 1000)); t0 = n; paintRec(n); wasRaf = requestAnimationFrame(loop); }; wasRaf = requestAnimationFrame(loop);
}
/* Fondo y retoque: se ven en vivo y quedan como ajustes de la toma; la grabación original no se altera. */
const RL0 = { rm: "none", fit: "cover", bg: null, sk: 0, lu: 0, sh: 0, te: 0 }; let RL = { ...RL0 }, rtab = "guion", drawing = false, drawn = 0;
try { RL = { ...RL0, ...JSON.parse(localStorage.getItem("retazo-retoque") || "{}") }; } catch {}
const looking = () => RL.bg || RL.sk || RL.lu || RL.sh || RL.te;
const goneBg = () => { if (RL.bg && ["img", "vid"].includes(RL.bg.k) && !bgDef(RL.bg) && !media.has(RL.bg.v)) Object.assign(RL, { bg: null, rm: "none", fit: "cover" }); };
function look(o) { Object.assign(RL, o); try { localStorage.setItem("retazo-retoque", JSON.stringify(RL)); } catch {} }
function recBg(b) {
  look(b ? { bg: b, ...(RL.bg ? {} : { rm: "auto", fit: "cover" }) } : { bg: null, rm: "none", fit: "cover" }); if (b?.k === "blur") look({ rm: "auto", fit: "cover" });
  if (RL.rm === "auto") { toast("Cargando el recorte. La primera vez tarda un poco…", 0); Seg.load().then(() => { $("msg").hidden = true; Seg.loadFine(); }).catch(() => { look({ rm: "none", fit: "frame" }); toast("El recorte no funciona en este navegador. Te puse en marco.", 6000); rpanel(); }); } rpanel();
}
function rpanel() {
  for (const b of $("rtabs").children) b.setAttribute("aria-pressed", b.dataset.r === rtab); for (const k of ["guion", "fondo", "look"]) $("rp-" + k).hidden = k !== rtab; const b = RL.bg || {};
  $("ptext").style.visibility = rtab === "guion" || R.classList.contains("live") ? "" : "hidden";      // deja ver la cara mientras elige fondo o retoque
  if (rtab === "fondo") $("rp-fondo").innerHTML = `<div class="row"><button data-rb="none" aria-pressed="${!RL.bg}">Mi fondo real</button><button data-rb="blur" aria-pressed="${b.k === "blur"}">Desenfocar</button></div><button class="go" data-rb="up">Subir imagen o video</button>${RL.bg && b.k !== "blur" ? `<div class="row"><button data-rm="auto" aria-pressed="${RL.rm === "auto"}">Recortarme</button><button data-rm="frame" aria-pressed="${RL.fit === "frame"}">En marco</button></div>` : ""}<div class="grid">${myBgs(b, "rbg")}${BGS.map(x => `<button data-rbg="${x.id}" class="${b.v === x.id ? "on" : ""}" title="${x.n}" aria-label="Fondo ${x.n}" style="background-image:url(${x.id}.jpg)"></button>`).join("")}</div><div class="grid c">${COLORS.map(x => `<button data-rcol="${x}" class="${b.v === x ? "on" : ""}" aria-label="Color ${x}" style="background:${x}"></button>`).join("")}</div>`;
  if (rtab === "look") $("rp-look").innerHTML = `<div class="ch">${Object.keys(LOOKS).map(n => `<button data-rlook="${n}" aria-pressed="${n !== "Quitar" && Object.entries(LOOKS[n]).every(([k, v]) => RL[k] === v)}">${n}</button>`).join("")}</div>${rng("sk", "Piel suave", RL.sk, 0, 1, .02, "%")}${rng("lu", "Luz", RL.lu, 0, 1, .02, "%")}${rng("sh", "Nitidez", RL.sh, 0, 1, .02, "%")}${rng("te", "Calidez", RL.te, -1, 1, .02, "%")}`;
}
$("rset").onclick = e => { const b = e.target.closest("button"), d = b?.dataset; if (!d) return;
  if (d.r) { rtab = d.r; $("rset").scrollTop = 0; } else if (d.rb === "up") return pick("image/*,video/*", "recbg"); else if (d.rb) return recBg(d.rb === "blur" ? { k: "blur" } : null); else if (d.rbg) return recBg(media.has(d.rbg) ? bgOf(d.rbg) : { k: "img", v: d.rbg }); else if (d.rcol) return recBg({ k: "color", v: d.rcol });
  else if (d.rm) { look(d.rm === "auto" ? { rm: "auto", fit: "cover" } : { rm: "none", fit: "frame" }); if (d.rm === "auto") return recBg(RL.bg); } else if (d.rlook) look(LOOKS[d.rlook]); else return; rpanel(); };
$("rp-look").oninput = e => { const x = e.target; look({ [x.dataset.k]: +x.value }); $("rp-look").querySelector(`[data-v="${x.dataset.k}"]`).textContent = show(+x.value, "%"); };
async function paintRec(now) {
  const C = $("rcv"), on = !!looking(); C.hidden = !on || !cam && !take; if (C.hidden || drawing || recd && now - drawn < 60) return; drawing = true; drawn = now;   // mientras graba dibuja menos, para no quitarle fuerza a la grabación
  try { const v = take ? $("rplay") : $("rcam"), [w, h] = SIZES[S.fmt], k = 540 / Math.min(w, h); if (C.width !== w * k || C.height !== h * k) { C.width = w * k; C.height = h * k; }
    if (v.readyState >= 2 && v.videoWidth) { Seg.mode = "live"; back.width = C.width; back.height = C.height; await drawClip(back.getContext("2d"), { ...newClip({ id: "cam", dur: 1 }), ...RL, bg: RL.bg || { k: "color", v: "#000000" }, id: "cam", flip: !take && $("rm").checked && facing === "user" }, { img: v, w: v.videoWidth, h: v.videoHeight }, C.width, C.height, now / 1000, { t0: 0, t1: 1e9 }); C.getContext("2d").drawImage(back, 0, 0); } } catch (e) { console.error(e); } finally { drawing = false; }
}
const mirror = () => $("rcam").classList.toggle("mir", $("rm").checked && facing === "user");
function fitRec() { const V = $("rview"), [w, h] = SIZES[S.fmt], a = Math.min((V.clientWidth - 16) / w, (V.clientHeight - 16) / h); $("rbox").style.width = w * a + "px"; $("rbox").style.height = h * a + "px"; place(); }
function prompter() { $("pin").textContent = script || "Aquí verás tu guion mientras grabas."; $("pin").style.fontSize = $("rf").value + "px"; $("v-rs").textContent = $("rs").value + " palabras/min"; $("v-rf").textContent = $("rf").value; place(); }
function place() { const h = $("pin").offsetHeight; pos = clamp(pos, 0, h); $("pin").style.transform = `translateY(${$("ptext").clientHeight * .3 - pos}px)`; }
function roll(dt) {
  if (meter) { meter.a.getFloatTimeDomainData(meter.d); let s = 0; for (const x of meter.d) s += x * x; const v = Math.sqrt(s / 1024); meter.lo += (v - meter.lo) * (v < meter.lo ? .2 : .002); hush = v > Math.max(.008, meter.lo * 2.2) ? 0 : hush + dt; }
  if (recd) $("rlive").textContent = "Grabando " + fmtT((performance.now() - liveAt) / 1000);
  if (!scrolling || $("rv").checked && meter && hush > .45) return;      // espera si haces una pausa
  const n = script.trim().split(/\s+/).length; pos += dt * $("pin").offsetHeight / (n / $("rs").value * 60); place();
}
function bar() {
  const B = $("rbar");
  if (take) { B.innerHTML = `<button id="b1">Repetir</button><button id="b2">Usar y grabar otra</button><button class="go" id="b3">Usar esta toma</button>`; $("b1").onclick = () => { dropTake(); pos = pos0; place(); bar(); }; $("b2").onclick = async () => { await useTake(); place(); bar(); }; $("b3").onclick = async () => { await useTake(); closeRec(); }; return; }
  B.innerHTML = recd ? `<button id="rgo" class="live" aria-label="Terminar de grabar"></button>` : `<button id="b1">Guion al inicio</button><button id="rgo" aria-label="Grabar" ${cam ? "" : "disabled"}></button><button id="b2" ${cam ? "" : "disabled"}>Cambiar cámara</button>`;
  $("rgo").onclick = recd ? recStop : recStart; if (!recd) { $("b1").onclick = () => { pos = 0; place(); }; $("b2").onclick = () => { facing = facing === "user" ? "environment" : "user"; camOn(); }; }
}
async function useTake() { const f = take; dropTake(); if (!f) return; const { bg, ...q } = RL, l = looking() ? { ...q } : {}; if (looking() && bg && JSON.stringify(bg) !== JSON.stringify(S.bg)) { if (S.clips.length) l.bg = bg; else S.bg = bg; } await addFiles([f], null, l); }
async function recStart() {
  $("rgo").disabled = true; R.classList.add("live"); rpanel(); fitRec(); $("rcount").hidden = false;
  for (const n of [3, 2, 1]) { $("rcount").textContent = n; await new Promise(r => setTimeout(r, 800)); if (!cam || !R.open) { $("rcount").hidden = true; R.classList.remove("live"); return; } }
  $("rcount").hidden = true; const type = ["video/mp4;codecs=avc1.42E028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"].find(t => window.MediaRecorder?.isTypeSupported(t)), parts = [];
  try { recd = new MediaRecorder(cam, { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 16e4 }); recd.ondataavailable = e => e.data.size && parts.push(e.data); recd.onstop = () => done(parts, type); recd.start(1000); }
  catch { recd = null; R.classList.remove("live"); toast("Este navegador no pudo grabar."); camOff(); info("Este navegador no pudo grabar. Prueba en Chrome."); return bar(); }
  pos0 = pos; liveAt = performance.now(); scrolling = !!script.trim(); hush = 0; $("rlive").hidden = false; bar();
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
R.addEventListener("keydown", e => { if (e.key === " " && !e.target.matches("textarea,button,input")) { e.preventDefault(); $("rgo")?.click(); } });
const rob = new ResizeObserver(() => R.open && fitRec()); rob.observe($("rview"));
