"use strict";
/* Historia: de una idea a un video por escenas. Guion, imagen, voz propia y subtítulos; al armar, todo queda como tomas normales de Retazo. */
const HB = {
  caso: ["Caso de la vida real", "hada-varita", [["Gancho", "alerta", "Una frase que haga parar el dedo: qué le pasó a la persona"], ["El problema", "casa", "Quién es, qué quería y qué salió mal"], ["Lo que dice el derecho", "codigo", "La regla, en palabras de todos los días"], ["Cómo se resuelve", "balanza", "Qué puede hacer la persona, paso a paso"], ["Tarea", "idea", "Una pregunta o reto para que respondan en comentarios"]]],
  dif: ["¿Sabías la diferencia?", "hada-diferencia", [["Gancho", "pregunta", "Las dos palabras que la gente confunde"], ["La primera", "documento", "Qué es, con un ejemplo de la casa"], ["La segunda", "codigo", "Qué es, con el mismo ejemplo cambiado"], ["El truco para no olvidarlo", "idea", "Una frase corta que las separe"], ["Tarea", "telefono", "Un caso corto para que digan cuál de las dos es"]]],
  mito: ["Mito o realidad", "hada-mito", [["El mito", "equis", "La frase que todo el mundo repite"], ["Por qué la gente lo cree", "pregunta", "De dónde sale la confusión"], ["La realidad", "check", "Qué es lo cierto"], ["Un ejemplo", "casa", "Cómo se ve en la vida diaria"], ["Tarea", "telefono", "Que cuenten otro mito que hayan oído"]]],
  prueba: ["¿Y eso cómo se prueba?", "hada-prueba", [["El caso", "alerta", "Lo que pasó y lo que hay que demostrar"], ["Lo que la gente cree que sirve", "telefono", "El error típico"], ["Lo que sí sirve", "prueba", "Qué prueba usar y por qué"], ["Cómo guardarla bien", "escudo", "Qué hacer desde hoy para no perderla"], ["Tarea", "idea", "Que digan qué prueba llevarían"]]],
  ia: ["Derecho e IA", "hada-ia", [["Gancho", "alerta", "La situación con inteligencia artificial"], ["Qué pasa en realidad", "idea", "Cómo funciona, sin palabras raras"], ["Qué dice el derecho", "balanza", "La regla o la duda que sigue abierta"], ["Qué hacer", "check", "Un consejo práctico"], ["Tarea", "telefono", "Una pregunta para debatir"]]],
  libre: ["Libre", "hada-varita", [["Inicio", "estrella", "Cómo empieza"], ["Desarrollo", "idea", "Qué pasa"], ["Cierre", "corazon", "Con qué se queda la gente"]]] };
const HMOV = { slow: "Acercar", out: "Alejar", pan: "Pasear", none: "Quieta" };
const HKEY = [[/juez|sentencia|fall[oó]|juzgad/i, "mazo"], [/prueba|demostr|evidenc|testigo/i, "prueba"], [/contrato|firm|documento|escritura|papel/i, "documento"], [/ley|c[oó]digo|norma|art[ií]culo/i, "codigo"], [/casa|arriendo|vivienda|apartamento|inmueble/i, "casa"], [/plata|dinero|pag[oa]|cuota|deuda|alimentos/i, "dinero"], [/plazo|t[eé]rmino|d[ií]as|tiempo|venc/i, "reloj"], [/derecho|justicia|igual/i, "balanza"], [/proteg|tutela|cuid/i, "escudo"], [/pareja|matrimonio|hij|familia/i, "corazon"], [/comenta|cu[eé]nta|escr[ií]be/i, "telefono"], [/ojo|cuidado|error|nunca/i, "alerta"], [/\?/, "pregunta"]];
const HD = $("his"), hNew = (o = {}) => ({ id: uid(), voz: "", txt: "", idea: "", guia: "", img: "", stk: "auto", mov: "", rec: "", auto: "", lug: "", per: null, ...o });
const story = () => { const q = S.story ||= { tema: "", est: "caso", dur: 45, guion: "", pers: "", tr: "mix", subs: true, esc: [] }; if (!q.v) Object.assign(q, { v: 2, bg: "dib", vos: "auto", vel: 1 }); return q; };
/* Cada escena sin imagen propia es un dibujo animado, salvo que se elija un fondo de marca. */
const hDib = s => { const E = S.story.esc, i = E.indexOf(s), g = s.per && s.lug ? null : adivina(s, i, E.length, i > 0 && !E[i - 1].lug ? null : E[i - 1]), k = hStk(s); return { lug: s.lug || g.lug, per: s.per || g.per, obj: k === "none" ? "" : k }; }, hEs = s => !media.has(s.img) && S.story.bg === "dib";
const hWords = s => clean(s).split(/\s+/).filter(Boolean), clean = s => s.replace(/\s*\[\s*verificar[^\]]*\]/gi, "").trim(), hCheck = s => /\[\s*verificar/i.test(s.voz + s.txt);
const hSec = s => media.get(s.rec)?.dur ?? Math.max(2.5, hWords(s.voz).length / 2.5 + .5);
const hStk = s => s.stk !== "auto" ? s.stk : s.img ? "none" : (HKEY.find(([r]) => r.test(s.txt + " " + s.voz)) || [0, S.story.bg === "dib" ? "none" : "varita"])[1];
let hStep = 0, hRec = null, hTo = null, hPlay = null, hAsk = null, hBusy = false;

function openHis() { if (playing) stop(); story(); hStep = S.story.esc.length ? 1 : 0; HD.showModal(); his(true); }
function closeHis() { if (hRec) return toast("Primero termina la grabación."); hPlay?.pause(); hBusy?.abort?.(); HD.close(); commit(); }

/* ---------- Guion ---------- */
function hPrompt() {
  const q = story(), [n, , p] = HB[q.est], w = Math.round(q.dur * 2.4);
  return `Escribe el guion de un video vertical corto para redes sobre este tema de derecho colombiano:\n"${q.tema.trim() || "(escribe aquí el tema)"}"\n\nQuién lo cuenta: una abogada que enseña derecho desde cero, cercana, con gracia y ritmo de narradora. Público: cualquier persona, sin formación jurídica.\nFormato: ${n}. Usa estas ${p.length} escenas, en este orden:\n${p.map(([a, , b], i) => `${i + 1}. ${a}: ${b}.`).join("\n")}\n\nReglas:\n- En total, unas ${w} palabras de voz (${q.dur} segundos). Frases cortas, de las que se dicen en voz alta.\n- Explica cada término jurídico con un ejemplo cotidiano.\n- No inventes normas, artículos ni sentencias. Si citas algo o das un plazo del que no estés completamente seguro, escribe [verificar] justo al lado.\n- TEXTO es la palabra o frase clave que sale en pantalla: máximo 5 palabras.\n- LUGAR es uno de estos: ${Object.values(LUG).join(", ")}.\n- PERSONAJES: uno o dos por escena, así: Nombre (tipo, emoción, acción). Tipos: ${Object.values(PER).join(", ")}. Emociones: ${Object.values(EMO).join(", ")}. Acciones: ${Object.values(ACC).join(", ")}. Usa el mismo nombre y tipo cuando la persona vuelva a salir. La Aboga-Hada es la narradora: úsala en la escena final.${(L => L.length ? ` Estos personajes ya existen; úsalos con su nombre exacto si sirven para la historia: ${L.map(p => p.nom).join(", ")}.` : "")(BIB.pers.filter(p => p.id !== BIB.narr))}\n- OBJETO es uno de estos, o Ninguno: ${Object.values(STKF).map(x => x[0]).join(", ")}.\n\nResponde solo con este formato, sin nada antes ni después:\nESCENA 1\nVOZ: ...\nTEXTO: ...\nLUGAR: ...\nPERSONAJES: ...\nOBJETO: ...`;
}
function hParse(t) {
  t = t.replace(/\r/g, "").trim(); const lab = /^[\s*#_>-]*(VOZ|TEXTO|IMAGEN|LUGAR|PERSONAJES?|OBJETO)[\s*_]*:[\s*_]*/i, cut = t.split(/^[\s*#_>-]*ESCENA\s*\d+.*$/gim).map(x => x.trim());
  if (cut.length > 1 || /^[\s*#_>-]*VOZ[\s*_]*:/im.test(t)) {
    const out = []; for (const b of cut.length > 1 ? cut : [t]) { const e = { VOZ: "", TEXTO: "", IMAGEN: "", LUGAR: "", PERSONAJES: "", OBJETO: "" }; let k = null; for (const l of b.split("\n")) { const m = l.match(lab); if (m) { let z = m[1].toUpperCase(); if (z === "PERSONAJE") z = "PERSONAJES"; if (cut.length < 2 && z === "VOZ" && e.VOZ) { out.push({ ...e }); for (const w in e) e[w] = ""; } k = z; e[k] = l.slice(m[0].length); } else if (k) e[k] += " " + l; }
      if (e.VOZ.trim() || e.TEXTO.trim()) out.push(e); }
    const f = s => s.replace(/\*\*|__/g, "").replace(/\s+/g, " ").trim().replace(/^["“](.*)["”]$/, "$1"); return out.map(e => ({ voz: f(e.VOZ), txt: f(e.TEXTO), idea: f(e.IMAGEN), lug: busca(LUG, f(e.LUGAR)) || "", per: (p => p.length ? p : null)(leePer(f(e.PERSONAJES))), stk: !e.OBJETO.trim() ? "auto" : /ningun/i.test(e.OBJETO) ? "none" : busca(Object.fromEntries(Object.entries(STKF).map(([k, x]) => [k, x[0]])), f(e.OBJETO)) || "auto" }));
  }
  let P = t.split(/\n\s*\n/).map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean);                       // guion corrido: un párrafo por escena, o frases hasta unas 26 palabras
  if (P.length < 2) { P = []; for (const f of t.replace(/\s+/g, " ").match(/[^.!?…]+[.!?…]*\s*/g) || []) { const z = P.at(-1); if (z && (z + f).split(/\s+/).length <= 26) P[P.length - 1] = z + f; else P.push(f); } }
  return P.map(x => ({ voz: x.trim() })).filter(x => x.voz);
}
function hSplit() {
  const q = story(), L = hParse(q.guion), p = HB[q.est][2]; if (!L.length) return toast("Primero pega o escribe el guion.");
  const old = q.esc; q.esc = L.map((e, i) => { const same = old.find(o => o.voz === e.voz), o = same || old[i]; return hNew({ ...(o ? { img: o.img, mov: o.mov } : {}), ...e, rec: same?.rec || "", auto: same?.auto || "", guia: p[i]?.[2] || "" }); });   // conserva imágenes; la voz solo si el texto no cambió
  hStep = 1; commit(); his(true); return true;
}
async function hWrite() {
  const q = story(); if (!q.tema.trim()) return toast("Cuéntame primero el tema."); const ac = hBusy = new AbortController(); his();
  try { const r = await hAsk(hPrompt(), { signal: ac.signal, onText: ({ text }) => { q.guion = text; const t = $("h-guion"); if (t) t.value = text; } }); q.guion = q.gw = r.text; q.gt = hKeyT(q); hBusy = false; if (r.truncated) { toast("El guion quedó cortado. Baja la duración o inténtalo otra vez."); his(); } else return hSplit(); }
  catch (e) { hBusy = false; if (HD.open) { his(); if (!ac.signal.aborted) toast(e?.code === "rate_limited" ? "Llegaste al límite de uso de Claude por ahora. Copia el pedido y úsalo en otra IA." : "No se pudo escribir desde aquí. Usa Copiar el pedido.", 6000); } }
}
const hKeyT = q => [q.tema.trim(), q.est, q.dur].join("|");
/* Un solo botón: escribe si hace falta, reparte, pone la voz y arma. */
async function hTodo() {
  const q = story(); if (hRec) return toast("Primero termina la grabación."); if (hAsk && q.tema.trim() && (!q.guion.trim() || q.guion === q.gw && q.gt !== hKeyT(q))) { if (!await hWrite()) return; } else if (!hSplit()) return; if (HD.open) hBuild();
}
/* ---------- Voz automática ---------- */
let hW = null, hWait = new Map(), hPct = 0, hSay = null;
function hSpeak(text, speed) {
  if (!hW) { hW = new Worker("voz-obrero.js"); const fail = m => { for (const [, n] of hWait.values()) n(new Error(m)); hWait.clear(); hW?.terminate(); hW = null; }; hW.onerror = e => fail(e.message || "voz"); hW.onmessage = ({ data: d }) => { if (d.pct) { hPct = d.pct; return hSay?.(); } const [ok, no] = hWait.get(d.id) || []; hWait.delete(d.id); if (d.err) { no?.(new Error(d.err)); fail(d.err); } else ok?.(d); }; }
  return new Promise((ok, no) => { const id = uid(); hWait.set(id, [ok, no]); hW.postMessage({ id, text, speed }); });
}
const hVkey = s => clean(s.voz) + "|" + (S.story.vel || 1), hNeed = s => S.story.vos === "auto" && clean(s.voz) && (!media.has(s.rec) || s.auto && s.auto !== hVkey(s));
async function hVoces() {
  const L = S.story.esc.filter(hNeed); if (!L.length) return true;
  return work("Creando tu video", async say => { for (const [i, s] of L.entries()) { const tell = () => { say(hPct < 1 ? hPct * .3 : .3 + .7 * i / L.length, hPct < 1 ? `Preparando la voz, solo la primera vez: ${Math.round(hPct * 100)} %` : `Poniendo la voz: escena ${i + 1} de ${L.length}`); }; hSay = () => { try { tell(); } catch {} }; tell(); const tk = setInterval(hSay, 400);
      try { const r = await Promise.race([hSpeak(clean(s.voz), S.story.vel || 1), new Promise((_, n) => { const z = setInterval(() => { try { say(); } catch (e) { clearInterval(z); n(e); } if (!$("dlg").open) clearInterval(z); }, 200); })]); await hKeep(s.id, new File([wav(r.s, r.sr)], "voz.wav", { type: "audio/wav" }), hVkey(s)); } finally { clearInterval(tk); hSay = null; } } return true; });
}
async function hCopy(t, ok) { try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement("textarea"); a.value = t; HD.append(a); a.select(); const y = document.execCommand("copy"); a.remove(); if (!y) return toast("El navegador no dejó copiar."); } toast(ok); }

/* ---------- Voz ---------- */
async function hVoice(id) {
  if (hRec) return hRec.id === id ? hRec.r.state !== "inactive" && hRec.r.stop() : toast("Termina la otra grabación primero."); hPlay?.pause();
  let st; hRec = { id, r: { state: "inactive" } };
  try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); const r = new MediaRecorder(st), parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data);
    r.onstop = async () => { clearInterval(hRec?.t); st.getTracks().forEach(t => t.stop()); hRec = null; const f = new File(parts, "voz", { type: r.mimeType }); await (id === "todo" ? hReparte(f) : hKeep(id, f)); his(); };
    r.start(); const t0 = performance.now(); hRec = { id, r, t: setInterval(() => { const b = HD.querySelector(`[data-voz="${id}"]`); if (b) b.textContent = "Terminar " + fmtT((performance.now() - t0) / 1000); }, 100) }; his();
  } catch { st?.getTracks().forEach(t => t.stop()); hRec = null; his(); toast("No pude usar el micrófono. Dale permiso en el navegador.", 6000); }
}
/* Recorta el silencio de las puntas, nivela el volumen y guarda en WAV, que siempre tiene duración exacta. */
async function hKeep(id, file, auto = "") {
  const s = story().esc.find(s => s.id === id); if (!s) return;
  try { const b = await decode({ file }), n = b.length, x = new Float32Array(n); for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; }
    const w = Math.round(b.sampleRate * STEP), rms = new Float32Array(Math.ceil(n / w)); let pk = 0; for (let i = 0; i < n; i++) { rms[Math.floor(i / w)] += x[i] * x[i] / w; pk = Math.max(pk, Math.abs(x[i])); } for (let i = 0; i < rms.length; i++) rms[i] = Math.sqrt(rms[i]);
    if (n < b.sampleRate * .3 || pk < .003) return toast("No se oyó nada. Revisa el micrófono y graba otra vez."); const L = speech({ rms }, 0, n / b.sampleRate, .5, .1), a = Math.floor((L[0]?.[0] || 0) * b.sampleRate), z = Math.min(n, Math.ceil((L.at(-1)?.[1] || n / b.sampleRate) * b.sampleRate)), y = x.slice(a, z), g = Math.min(8, .85 / pk); for (let i = 0; i < y.length; i++) y[i] *= g;
    const f = new File([wav(y, b.sampleRate)], "Voz de escena.wav", { type: "audio/wav" }), m = { id: uid(), name: f.name, kind: "audio", file: f }; await prep(m); media.set(m.id, m); if (!await idb("media", q => q.put({ id: m.id, name: m.name, kind: "audio", file: f }))) toast("La voz quedó, pero este navegador no la guarda si cierras.", 6000); await analyse(m); s.rec = m.id; s.auto = auto; if (!auto) commit();
  } catch (e) { console.error(e); toast("No pude leer ese audio. Prueba con un MP3 o un WAV."); }
}
async function hisMedia(m) { const s = story().esc.find(s => s.id === hTo); if (s) s.img = m.id; his(); }

/* ---------- Armar ---------- */
async function hBase(v) {                             // la portada de marca se vuelve una imagen del proyecto, una sola vez
  const id = "base-" + v; if (media.has(id)) return media.get(id); const im = image(v + ".jpg"); await im.ready; if (!im.naturalWidth) throw new Error("fondo"); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0);
  const f = new File([await new Promise(r => c.toBlob(r, "image/jpeg", .93))], v + ".jpg", { type: "image/jpeg" }), m = { id, name: "Fondo " + (BGS.find(b => b.id === v)?.n || ""), kind: "image", file: f }; await prep(m); media.set(id, m); await idb("media", q => q.put({ id, name: m.name, kind: "image", file: f })); return m;
}
function hSubs(text, segs, style) {
  const ch = []; let cur = []; for (const w of hWords(text)) { cur.push(w); if (cur.length >= perLine || /[.!?…:;]$/.test(w) || /,$/.test(w) && cur.length > perLine / 2) { ch.push(cur.join(" ")); cur = []; } } if (cur.length) ch.push(cur.join(" ")); if (!ch.length) return [];
  const len = segs.reduce((s, x) => s + x[1] - x[0], 0), at = p => { let k = p * len; for (const [a, b] of segs) { if (k <= b - a + 1e-6) return a + k; k -= b - a; } return segs.at(-1)[1]; }, wt = ch.map(c => c.length + 3), sum = wt.reduce((a, b) => a + b); let acc = 0;
  return ch.map((c, i) => { const t0 = at(acc / sum + 1e-7); acc += wt[i]; return newText({ size: 72, st: "word", c2: "#ffb3d1", an: "none", ...style, id: uid(), sub: true, his: 1, text: c, t0, t1: at(acc / sum) }); }).filter(i => i.t1 - i.t0 > .03);
}
async function hBuild() {
  const q = story(), E = q.esc; if (hRec) return toast("Primero termina la grabación."); if (!E.length) return toast("Agrega al menos una escena."); if (!await hVoces()) { commit(); return his(); } toast("Armando tu historia…", 0);
  try {
    const base = q.bg !== "dib" && E.some(s => !media.has(s.img)) ? await hBase(q.bg) : null, first = S.clips.findIndex(c => c.his), keep = S.items.find(i => i.sub), style = keep ? { ...keep } : { y: base ? .235 : .15 };
    for (const k of ["clips", "items", "audio"]) S[k] = S[k].filter(x => !x.his); const L = [], trd = q.tr === "none" ? 0 : .4, mv = ["slow", "pan", "out"];
    E.forEach((s, i) => { const an = hEs(s), m = an ? animM : media.get(s.img) || base, need = hSec(s) + .3 + (i ? trd : 0) + (i < E.length - 1 ? trd : 0), cs = [];
      if (m.kind === "video") { let left = need; while (left > .05 && cs.length < 40) { const d = Math.min(m.dur, left); cs.push(Object.assign(newClip(m, 0, d), { vol: 0 })); left -= d; } if (cs.length > 1 && cs.at(-1).b < .6) { cs.at(-1).speed = Math.max(.5, cs.at(-1).b / .6); } }
      else cs.push(Object.assign(newClip(m, 0, need), { fx: m === base ? "none" : s.mov || (an ? ["slow", "none", "out"][i % 3] : mv[i % 3]) })); if (an) cs[0].dib = { ...hDib(s), rec: s.rec, v0: (i ? trd : 0) + .1, vd: hSec(s), txt: +!!s.voz.trim() };
      cs.forEach(c => { c.his = 1; }); if (i < E.length - 1) Object.assign(cs.at(-1), { tr: q.tr, trd: .4 }); L.push(cs); });
    S.clips.splice(first < 0 ? S.clips.length : Math.min(first, S.clips.length), 0, ...L.flat());
    const at = layout(); L.forEach((cs, i) => {
      const s = E[i], a = at.find(o => o.c === cs[0]), z = at.find(o => o.c === cs.at(-1)), t0 = a.t0 + (i ? trd : 0) + .1, t1 = z.t1 - z.ov, v = media.get(s.rec), k = hStk(s), pic = media.has(s.img), an = hEs(s), solo = an && hDib(s).per.length < 2;
      if (v) S.audio.push({ id: uid(), m: v.id, t0, a: 0, b: v.dur, vol: 1, duck: false, fade: false, voz: 1, his: 1 });
      if (k !== "none") S.items.push({ id: uid(), k: "stk", s: k, c1: STKF[k][1], x: an ? solo ? .79 : .5 : pic ? .78 : .5, y: an ? solo ? .43 : .4 : pic ? .66 : .47, size: an ? solo ? .3 : .22 : pic ? .26 : .52, rot: 0, t0: Math.max(0, t0 - .1), t1, an: "pop", lp: "float", snd: "pop", sv: .35, his: 1 });
      if (s.txt.trim()) S.items.push(newText({ text: clean(s.txt), y: an ? .245 : pic ? .74 : .7, size: an ? 76 : 88, c1: "#3d2e52", c2: "#f6cfe0", an: "pop", ex: "fade", t0: t0 + .25, t1, his: 1 }));
      if (q.subs && s.voz.trim()) S.items.push(...hSubs(s.voz, (v ? speech(v, 0, v.dur, .3, .12) : [[0, hSec(s) - .3]]).map(([a, b]) => [t0 + a, t0 + b]), style)); });
    sel = null; T = at.find(o => o.c === L[0][0]).t0; tab = "media"; HD.close(); $("msg").hidden = true; commit(); const n = E.filter(s => !media.has(s.rec)).length; toast(n ? `Lista. ${n === 1 ? "Falta la voz de una escena" : `Falta la voz de ${n} escenas`}; por ahora ves los subtítulos.` : E.some(hCheck) ? "Tu video está listo, pero hay datos marcados para verificar. Revísalos antes de publicar." : "Tu video está listo. Dale reproducir.", 8000);
  } catch (e) { console.error(e); go(0); toast("No se pudo armar. Revisa las imágenes e inténtalo otra vez.", 6000); }
}

/* ---------- Pantalla ---------- */
function his(top) {
  const q = story(), B = $("hbody"), y = B.scrollTop, a = document.activeElement; if (!top && a && B.contains(a) && a.matches("textarea,input[type=text]")) a.blur();
  for (const b of $("hsteps").children) b.setAttribute("aria-pressed", +b.dataset.hs === hStep); const E = q.esc, tot = E.reduce((s, e) => s + hSec(e) + .3, 0);
  if (!hStep) B.innerHTML = `<div class="hcol"><label><span>¿De qué va el video?</span><textarea id="h-tema" data-h="tema" rows="2" placeholder="Por ejemplo: qué pasa si el papá no paga la cuota de alimentos">${esc(q.tema)}</textarea></label>
<div><h2>Tipo de historia</h2><div class="ch hch">${Object.entries(HB).map(([k, v]) => `<button data-est="${k}" aria-pressed="${k === q.est}">${v[0]}</button>`).join("")}</div><p>${HB[q.est][2].map(x => x[0]).join(" · ")}</p></div>
<label><span>Duración<b id="h-durv">${q.dur} s</b></span><input type="range" id="h-dur" min="20" max="120" step="5" value="${q.dur}"></label>
${hAsk ? hBusy ? `<div class="row"><span>Escribiendo el guion…</span><button data-h2="stop">Detener</button></div>` : `<button class="go big" data-h2="todo">Crear el video completo</button>` : ""}<div class="row">${hAsk && !hBusy ? `<button data-h2="write">Solo escribir el guion</button>` : ""}<button class="${hAsk ? "" : "go"}" data-h2="copy">Copiar el pedido para una IA</button></div>
<p>${hAsk ? "El botón rosado escribe, dibuja, pone la voz y arma. Si prefieres otra IA, copia el pedido." : "Pégalo en Claude o en la IA que uses, copia la respuesta y tráela aquí."} O escribe tu propio guion, con un párrafo por escena.</p>
<label><span>Guion</span><textarea id="h-guion" data-h="guion" rows="9" placeholder="Pega o escribe aquí el guion">${esc(q.guion)}</textarea></label>
${hAsk ? "" : `<button class="go big" data-h2="todo">Crear el video completo</button>`}<div class="row"><button data-h2="split" ${hBusy ? "disabled" : ""}>Repartir en escenas</button><button data-h2="blank" ${hBusy ? "disabled" : ""}>Empezar con escenas en blanco</button></div></div>`;
  else if (hStep === 2) B.innerHTML = `<div class="hcol wide2">${bibUi()}</div>`;
  else B.innerHTML = `<div class="hopt"><div><h2>Lo que se ve</h2><div class="hbg"><button data-hbg="dib" class="${q.bg === "dib" ? "on" : ""}" title="Dibujos animados" aria-label="Dibujos animados" style="background-image:url(${dibThumb({ lug: "cielo", obj: "", per: [{ nom: "", tipo: "hada", emo: "feliz", acc: "saluda" }] })})"></button>${BGS.slice(0, 5).map(b => `<button data-hbg="${b.id}" class="${b.id === q.bg ? "on" : ""}" title="${b.n}" aria-label="Fondo ${b.n}" style="background-image:url(${b.id}.jpg)"></button>`).join("")}</div></div>
<div><h2>Voz</h2><div class="seg" style="grid-template-columns:1fr 1fr"><button data-hvos="auto" aria-pressed="${q.vos === "auto"}">Automática</button><button data-hvos="mia" aria-pressed="${q.vos !== "auto"}">Mía o de otra IA</button></div></div><label><span>Ritmo de la voz automática</span><select data-hq="vel">${[[.9, "Pausada"], [1, "Normal"], [1.12, "Ágil"]].map(([a, z]) => `<option value="${a}" ${a === +(q.vel || 1) ? "selected" : ""}>${z}</option>`).join("")}</select></label><label><span>Entre escenas</span><select data-hq="tr">${["none", "mix", "magic", "slide", "circle", "cut"].map(k => `<option value="${k}" ${k === q.tr ? "selected" : ""}>${TR[k]}</option>`).join("")}</select></label><label class="ck"><input type="checkbox" data-hq="subs" ${q.subs ? "checked" : ""}>Poner subtítulos</label>${vozUi(q)}
<label class="wd"><span>Personajes y estilo, para que las imágenes se parezcan</span><input type="text" data-h="pers" id="h-pers" value="${esc(q.pers)}" placeholder="Por ejemplo: Rosa, 40 años, pelo corto, saco verde; acuarela suave"></label></div>
${hRec?.id === "todo" ? leer(q) : ""}<div id="hlist" ${hRec?.id === "todo" ? "hidden" : ""}>${E.map((s, i) => hCard(s, i)).join("") || "<p>Todavía no hay escenas.</p>"}</div><button data-h2="add">Agregar escena</button>`;
  $("hfoot").innerHTML = hStep === 1 ? `<span>${E.length} escena${E.length === 1 ? "" : "s"}, unos ${Math.round(tot)} s${E.some(hCheck) ? ". <b>Hay datos por verificar</b>" : ""}</span><button class="go" data-h2="build" ${E.length ? "" : "disabled"}>${S.clips.some(c => c.his) ? "Volver a crear el video" : "Crear el video"}</button>` : ""; $("hfoot").hidden = hStep !== 1; B.scrollTop = top ? 0 : y;
}
const hOp = (o, v) => Object.entries(o).map(([a, z]) => `<option value="${a}" ${a === v ? "selected" : ""}>${z}</option>`).join("");
function hCard(s, i) {
  const m = media.get(s.img), v = media.get(s.rec), k = hStk(s), on = hRec?.id === s.id, an = hEs(s), D = an && hDib(s), th = m ? m.kind === "video" ? m.thumbs[0] || "" : m.url : an ? dibThumb(D) : S.story.bg + ".jpg", n = S.story.esc.length;
  return `<article class="hc" data-sc="${s.id}"><div class="hh"><b>Escena ${i + 1}</b><span>${hSec(s).toFixed(1)} s</span><button class="ic" data-hm="-1" aria-label="Subir escena ${i + 1}" ${i ? "" : "disabled"}><svg class="i"><path d="m5 12 5-5 5 5"/></svg></button><button class="ic" data-hm="1" aria-label="Bajar escena ${i + 1}" ${i < n - 1 ? "" : "disabled"}><svg class="i"><path d="m5 8 5 5 5-5"/></svg></button><button class="ic" data-h3="del" aria-label="Borrar escena ${i + 1}"><svg class="i"><path d="M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11"/></svg></button></div>
<div class="hth" style="background-image:url('${th}')">${k !== "none" ? `<img alt="" src="${stkUri(k)}" class="${an ? "an" : m ? "sm" : ""}">` : ""}</div>
<div class="hf"><label><span>Lo que dices${hCheck(s) ? "<em>Verificar</em>" : ""}</span><textarea data-hk="voz" id="hv-${s.id}" rows="3" placeholder="${esc(s.guia || "Lo que se oye en esta escena")}">${esc(s.voz)}</textarea></label>
<div class="row"><button data-voz="${s.id}" class="${on ? "live" : ""}">${on ? "Terminar" : v && !s.auto ? "Grabar otra vez" : "Grabar mi voz"}</button>${v ? `<button data-h3="oir">Oír</button><button data-h3="novoz">Quitar voz</button>` : `<button data-h3="audio">Subir audio</button>`}</div>
<label><span>Texto en pantalla</span><input type="text" data-hk="txt" id="ht-${s.id}" value="${esc(s.txt)}" placeholder="Palabra o frase clave"></label>
${an ? `<details><summary>Cambiar el dibujo</summary><label><span>Lugar</span><select data-hd="lug">${hOp(LUG, D.lug)}</select></label>${[0, 1].map(j => { const p = D.per[j]; return `<div class="row"><label><span>${j ? "Otro personaje" : "Personaje"}</span><select data-hd="tipo" data-j="${j}"><option value="">Ninguno</option>${perOp(p?.tipo)}</select></label>${p ? `<label><span>Emoción</span><select data-hd="emo" data-j="${j}">${hOp(EMO, p.emo)}</select></label><label><span>Acción</span><select data-hd="acc" data-j="${j}">${hOp(ACC, p.acc)}</select></label>` : ""}</div>`; }).join("")}</details>` : ""}
<details><summary>Usar una imagen mía</summary><label><span>Idea de imagen</span><input type="text" data-hk="idea" id="hi-${s.id}" value="${esc(s.idea)}" placeholder="Qué se ve en la escena"></label>
<div class="row"><button data-h3="img">${m ? "Cambiar imagen" : "Subir imagen o video"}</button>${m ? `<button data-h3="noimg">Quitar imagen</button>` : `<button data-h3="pimg">Copiar pedido de imagen</button>`}</div></details>
<div class="row"><label><span>Sticker</span><select data-hk="stk"><option value="auto">Automático</option><option value="none" ${s.stk === "none" ? "selected" : ""}>Ninguno</option>${Object.entries(STKF).map(([a, z]) => `<option value="${a}" ${a === s.stk ? "selected" : ""}>${z[0]}</option>`).join("")}</select></label>${m && m.kind === "image" ? `<label><span>Movimiento</span><select data-hk="mov"><option value="">Automático</option>${Object.entries(HMOV).map(([a, z]) => `<option value="${a}" ${a === s.mov ? "selected" : ""}>${z}</option>`).join("")}</select></label>` : ""}</div></div></article>`;
}
HD.onclick = e => {
  if (hStep === 2 && e.target.closest("#hbody") && bibClick(e)) return;
  const b = e.target.closest("button"); if (!b || b.id === "hx") return; const d = b.dataset, q = story(), s = q.esc.find(s => s.id === b.closest("[data-sc]")?.dataset.sc);
  if (d.vz) { if (hRec) return toast("Primero termina la grabación."); return d.vz === "sube" ? pick("audio/*,.mp3,.wav,.m4a,.opus,.ogg", hAudios) : hCopy(q.esc.map(s => clean(s.voz)).filter(Boolean).join("\n\n"), "Texto copiado, con un párrafo por escena."); }
  if (d.hs) { if (hRec) return toast("Primero termina la grabación."); if (hBusy) return toast("Espera a que termine el guion."); hStep = +d.hs; return his(true); }
  if (d.est) { q.est = d.est; if (q.bg !== "dib") q.bg = HB[d.est][1]; commit(); return his(); } if (d.hvos) { q.vos = d.hvos; commit(); return his(); } if (d.hbg) { q.bg = d.hbg; commit(); return his(); } if (d.voz) return hVoice(d.voz);
  if (d.hm) { const i = q.esc.indexOf(s); q.esc.splice(i, 1); q.esc.splice(i + +d.hm, 0, s); commit(); return his(); }
  if (d.h2) return { copy: () => q.tema.trim() ? hCopy(hPrompt(), "Pedido copiado. Pégalo en tu IA y trae la respuesta.") : toast("Cuéntame primero el tema."), write: hWrite, todo: hTodo, stop: () => hBusy?.abort?.(), split: hSplit, build: hBuild,
    blank: () => { if (q.esc.some(s => s.voz || s.img || s.rec) && !d.ok) { d.ok = 1; b.textContent = "Se borran las escenas actuales. Toca otra vez"; return; } q.esc = HB[q.est][2].map(([, k, g]) => hNew({ guia: g, stk: k })); hStep = 1; commit(); his(true); }, add: () => { q.esc.push(hNew()); commit(); his(); $("hlist").lastElementChild.scrollIntoView({ block: "center" }); } }[d.h2]();
  if (d.h3 && s) ({ del: () => { if (hRec?.id === s.id) return toast("Primero termina la grabación."); q.esc = q.esc.filter(x => x !== s); commit(); his(); toast("Escena borrada. Puedes recuperarla con Deshacer."); }, img: () => { hTo = s.id; pick("image/*,video/*", "his"); }, audio: () => { hTo = s.id; pick("audio/*,.mp3,.wav,.m4a,.opus,.ogg", "hisvoz"); }, noimg: () => { s.img = ""; commit(); his(); }, novoz: () => { hPlay?.pause(); s.rec = ""; commit(); his(); },
    oir: () => { const p = hPlay; if (p && !p.paused) { p.pause(); if (p.sc === s.id) return; } hPlay = new Audio(media.get(s.rec).url); hPlay.sc = s.id; hPlay.play().catch(() => {}); },
    pimg: () => s.idea.trim() ? hCopy(`Crea una ilustración vertical 9:16. Escena: ${s.idea.trim()}. ${q.pers.trim() ? `Personajes y estilo: ${q.pers.trim()}. ` : "Estilo: ilustración suave, tipo cuento. "}Colores: lavanda, rosa pastel y verde salvia. Deja libre el tercio de arriba para los subtítulos. Sin letras, sin logos y sin personas reales ni personajes conocidos.`, "Pedido de imagen copiado.") : toast("Escribe primero la idea de imagen.") })[d.h3]();
};
HD.oninput = e => { const x = e.target, q = story(); if (x.id === "h-dur") { q.dur = +x.value; $("h-durv").textContent = q.dur + " s"; } else if (x.dataset.h) q[x.dataset.h] = x.value; else if (x.dataset.hk && x.tagName !== "SELECT") q.esc.find(s => s.id === x.closest("[data-sc]").dataset.sc)[x.dataset.hk] = x.value; else return; save(); };
HD.onchange = e => { const x = e.target, q = story(); if (x.dataset.bk) return bibChange(x); if (x.dataset.hd) { const s = q.esc.find(s => s.id === x.closest("[data-sc]").dataset.sc), D = hDib(s), j = +x.dataset.j, k = x.dataset.hd; s.lug = D.lug; s.per = structuredClone(D.per); if (k === "lug") s.lug = x.value; else if (k === "tipo") { if (!x.value) s.per.splice(j, 1); else s.per[Math.min(j, s.per.length)] = { nom: s.per[j]?.tipo === x.value ? s.per[j].nom : "", emo: "tranquila", acc: j ? "escucha" : "habla", ...(s.per[j] || {}), tipo: x.value }; } else s.per[j][k] = x.value; commit(); his(); HD.querySelector(`[data-sc="${s.id}"] details`).open = true; return; } if (x.dataset.hq) q[x.dataset.hq] = x.type === "checkbox" ? x.checked : x.value; if (x.dataset.hk) { const c = x.closest("[data-sc]"), i = q.esc.findIndex(s => s.id === c.dataset.sc); if (i < 0) return; q.esc[i][x.dataset.hk] = x.value; const s = q.esc[i], t = c.querySelector(".hth"), k = hStk(s), an = hEs(s); if (an) t.style.backgroundImage = `url(${dibThumb(hDib(s))})`; t.innerHTML = k !== "none" ? `<img alt="" src="${stkUri(k)}" class="${an ? "an" : media.has(s.img) ? "sm" : ""}">` : ""; c.querySelector(".hh span").textContent = hSec(s).toFixed(1) + " s"; } commit(); };
HD.oncancel = e => { e.preventDefault(); closeHis(); }; $("hx").onclick = closeHis; $("first3").onclick = openHis; DO.his = openHis;
if (window.claude?.use) claude.use("sample").then(s => { hAsk = s; if (HD.open && !hStep) his(); }).catch(() => {});
