"use strict";
/* Biblioteca de stickers de la abogada: una sola hoja (pegatinas.webp) y dos GIF, más los que ella vaya subiendo.
   Cada entrada: clave, nombre, grupo, y su recorte en la hoja (x, y, ancho, alto). */
const PEG = [
  ["abogada","Abogada trabajando","La abogada",277,0,253,249],
  ["duda","Abogada con duda","La abogada",197,262,246,216],
  ["idea","Abogada con una idea","La abogada",447,262,243,216],
  ["grado","Abogada graduada","La abogada",1061,0,245,231],
  ["temis","Justicia","Derecho",0,0,273,258],
  ["mazo","Mazo","Derecho",934,262,234,212],
  ["balanza","Balanza","Derecho",437,491,222,206],
  ["balanzalib","Balanza con libros","Derecho",534,0,250,248],
  ["ley","Ley","Derecho",694,262,236,214],
  ["rama","Rama Judicial","Derecho",0,491,232,210],
  ["proceso","Proceso","Derecho",1080,705,221,182],
  ["audiencia","Audiencia","Derecho",191,705,229,193],
  ["tutela","Tutela","Derecho",236,491,197,207],
  ["contrato","Contrato","Derecho",601,705,214,189],
  ["peticion","Derecho de petición","Derecho",0,262,193,225],
  ["codigos","Códigos","Libros",788,0,269,240],
  ["probatorio","Derecho Probatorio","Libros",859,491,202,199],
  ["procesal","Derecho Procesal","Libros",0,705,187,195],
  ["constitucional","Derecho Constitucional","Libros",1065,491,197,199],
  ["familia","Derecho de Familia","Libros",663,491,192,205],
  ["librosgafas","Libros y gafas","Libros",964,904,215,163],
  ["cafe","Café","Oficina",819,705,131,186],
  ["portatil","Portátil","Oficina",753,904,207,167],
  ["maletin","Maletín","Oficina",398,904,212,175],
  ["reloj","Reloj de arena","Oficina",954,705,122,183],
  ["carpetas","Carpetas","Oficina",0,904,209,181],
  ["lista","Lista","Oficina",424,705,173,190],
  ["resaltador","Resaltador","Oficina",614,904,135,168],
  ["nota","Nota con clip","Oficina",1183,904,171,158],
  ["planta","Planta","Oficina",213,904,181,176],
  ["corazon","Corazón","Señales y números",282,1089,136,134],
  ["flecha","Flecha","Señales y números",422,1089,158,108],
  ["bien","Bien","Señales y números",141,1089,137,137],
  ["mal","Mal","Señales y números",0,1089,137,138],
  ["n1","1","Señales y números",0,1231,85,81],
  ["n2","2","Señales y números",1290,1089,84,84],
  ["n3","3","Señales y números",1116,1089,84,85],
  ["n4","4","Señales y números",673,1089,83,87],
  ["n5","5","Señales y números",584,1089,85,91],
  ["n6","6","Señales y números",760,1089,88,86],
  ["n7","7","Señales y números",852,1089,84,86],
  ["n8","8","Señales y números",1204,1089,82,85],
  ["n9","9","Señales y números",940,1089,81,86],
  ["n0","0","Señales y números",1025,1089,87,86]];
const PEGIF = [["escritorio", "Abogada en su escritorio", "abogada-escritorio.gif"], ["celebra", "Abogada celebrando", "abogada-celebra.gif"]];
const MIPEG = [];      // { id, n, f: File, url }
const pegHoja = () => image("pegatinas.webp"), pegMini = new Map();
function pegLienzo([, , , x, y, w, h], k = 1) { const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(pegHoja(), x, y, w, h, 0, 0, c.width, c.height); return c; }
const pegThumb = p => { if (!pegHoja().naturalWidth) return ""; if (!pegMini.has(p[0])) pegMini.set(p[0], pegLienzo(p, .6).toDataURL("image/png")); return pegMini.get(p[0]); };
pegHoja().ready.then(() => { if (tab === "stk" || tab === "gra") panel(); }).catch(() => {});
/* Pasa un sticker de la biblioteca a los medios del proyecto; así se guarda y se exporta como cualquier imagen. */
async function pegMedio(k) {
  const id = "pg-" + k; if (media.has(id)) return media.get(id); const p = PEG.find(p => p[0] === k), q = PEGIF.find(q => q[0] === k), mi = MIPEG.find(q => q.id === k); let f, n;
  if (mi) { f = mi.f; n = mi.n; } else if (q) { const r = await fetch(q[2]); if (!r.ok) throw new Error("no llegó " + q[2]); f = new File([await r.blob()], q[2], { type: "image/gif" }); n = q[1]; } else { await pegHoja().ready; if (!pegHoja().naturalWidth) throw new Error("sin hoja"); f = new File([await new Promise(r => pegLienzo(p, 2).toBlob(r, "image/png"))], k + ".png", { type: "image/png" }); n = p[1]; }
  const kind = mi?.v ? "video" : "image", m = { id, name: n + (f.type === "image/gif" ? ".gif" : ""), kind, file: f, lam: true, peg: true }; await prep(m); media.set(id, m); if (!await idb("media", s => s.put({ id, name: m.name, kind, file: f, lam: true, peg: true }))) m.unsaved = true; return m;
}
const pegFalla = e => { console.error(e); toast("No pude abrir ese sticker. Revisa tu conexión e intenta otra vez.", 5000); };
async function pegPon(k) {
  let m; try { m = await pegMedio(k); } catch (e) { return pegFalla(e); } const n = PEG.find(p => p[0] === k)?.[1] || m.name.replace(/\.gif$/, ""), t0 = Math.min(T, Math.max(0, total() - .5)), d = m.kind === "video" ? m.dur : m.gif ? 4 : 3, num = /^n\d$/.test(k);
  addImg({ m: m.id, n, x: .5, y: .3, size: m.gif || m.kind === "video" ? .55 : num ? .18 : .34, an: "pop", snd: "pop", ...(m.kind === "video" ? { vol: 0 } : {}), t0, t1: total() ? Math.min(t0 + d, Math.max(total(), t0 + 1)) : t0 + d }); T = Math.min(t0 + .4, itemSel().t1 - .05); $("panel").scrollTop = 0; commit();
}
async function pegIdea(k) { const i = itemSel(); let m; try { m = await pegMedio(k); } catch (e) { return pegFalla(e); } if (i?.k !== "gra") return; i.m = m.id; if (i.tipo === "titulo") i.tipo = "icono"; commit(); }
/* ---------- Los que ella sube: quedan solos en la biblioteca, para todos sus videos ---------- */
const pegGuarda = () => { navigator.storage?.persist?.().catch(() => {}); return idb("kv", s => s.put(MIPEG.map(({ id, n, f, v }) => ({ id, n, f, v })), "mispegas")); };
const pegLista = idb("kv", s => s.get("mispegas"), "readonly").then(L => { for (const q of L || []) if (q?.f) MIPEG.push({ ...q, url: URL.createObjectURL(q.f) }); if (MIPEG.length && tab === "stk") panel(); }).catch(e => console.error(e));
const pegEsImg = f => f.type.startsWith("image") || /\.(gif|webp|png|jpe?g|avif)$/i.test(f.name), pegNom = f => f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 40) || "Mi sticker";
async function pegHuella(f) { const b = new Uint8Array(await f.arrayBuffer()); let h = 2166136261; for (let i = 0, p = Math.max(1, b.length >> 14); i < b.length; i += p) h = Math.imul(h ^ b[i], 16777619); return b.length + "-" + (h >>> 0); }
/* Agrega un archivo a Mis stickers. Si ya estaba, devuelve el que había en vez de repetirlo. */
async function pegAgrega(f) {
  await pegLista; const h = await pegHuella(f); for (const q of MIPEG) { q.h ||= await pegHuella(q.f); if (q.h === h) return { q, ya: true }; }
  const c = new File([await f.arrayBuffer()], f.name, { type: f.type || (/gif$/i.test(f.name) ? "image/gif" : /webp$/i.test(f.name) ? "image/webp" : "image/png") });      // copia propia: el archivo del celular puede moverse o borrarse
  const q = { id: "mi" + uid(), n: pegNom(f), f: c, v: !pegEsImg(f), h, url: URL.createObjectURL(c) }; MIPEG.unshift(q); const ok = await pegGuarda(); return { q, ok: !!ok };
}
/* Un sticker es un GIF o una imagen con partes transparentes; las fotos normales no entran a la biblioteca. */
function pegEs(m) { if (m.kind !== "image" || m.hole) return false; if (m.gif || /gif$/i.test(m.file?.type || m.name)) return true; if (/jpe?g$/i.test(m.file?.type || m.name)) return false; try { const c = document.createElement("canvas"); c.width = c.height = 48; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(image(m.url), 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] < 40; return n > 60; } catch { return false; } }
/* Se llama desde cualquier otra parte por donde entre una imagen (Encimar, Videos, la foto de una idea). */
async function pegRecuerda(m) { if (m.lam && m.peg || !pegEs(m)) return; try { const r = await pegAgrega(m.file); if (r.ok) { toast("También quedó guardado en Stickers, Mis stickers.", 3500); if (tab === "stk") panel(); } } catch (e) { console.warn("No se pudo guardar el sticker", e); } }
async function pegSube(files) {
  let ult = null, mal = 0, nuevos = 0; toast(files.length > 1 ? "Guardando tus stickers…" : "Guardando tu sticker…", 0);
  for (const f of files) {
    const im = pegEsImg(f); if (!im && !(f.type.startsWith("video") || /\.(mp4|mov|webm|m4v)$/i.test(f.name))) { toast(`"${f.name}" no es una imagen, un GIF ni un video.`, 5000); return; }
    if (!im && f.size > 3e7) { await addFiles([f], "stk"); toast("Ese video pesa mucho para la biblioteca. Lo puse en tu video, pero no quedó en Mis stickers.", 6000); continue; }
    let r; try { r = await pegAgrega(f); await pegMedio(r.q.id); } catch (e) { console.error(e); if (r && !r.ya) { MIPEG.splice(MIPEG.indexOf(r.q), 1); pegGuarda(); } toast(`Este navegador no puede abrir "${f.name}".`, 6000); return; } ult = r; if (!r.ya) { nuevos++; if (!r.ok) mal++; }
  }
  if (!ult) return; if (files.length === 1) await pegPon(ult.q.id); else panel(); toast(mal ? "Lo puedes usar ahora, pero este navegador no lo pudo guardar. Revisa si estás en modo incógnito o si el celular está sin espacio." : files.length > 1 ? `Listo, ${nuevos === 1 ? "quedó 1 nuevo" : `quedaron ${nuevos} nuevos`} en Mis stickers.` : ult.ya ? "Ese ya lo tenías guardado, no lo repetí." : "Quedó guardado en Mis stickers. La próxima vez solo lo tocas.", mal ? 8000 : 4500);
}
let pegBorra = false;
const pegBtn = (at, k, n, src, v) => `<button data-${at}="${k}" title="${esc(n)}" aria-label="${esc(n)}">${v ? `<video muted playsinline preload="metadata" src="${src}#t=.1"></video>` : `<img alt="" loading="lazy" src="${src}">`}</button>`;
function pegUi(at = "pg", elegido) {      // at: "pg" lo pone sobre el video; "fp" lo usa como dibujo de una idea
  const G = [...new Set(PEG.map(p => p[2]))], mio = at === "pg" && pegBorra; let h = "";
  const L = at === "pg" ? MIPEG : MIPEG.filter(q => !q.v); if (!L.length && at === "pg") h += `<h2>Mis stickers</h2><p>Los que subas quedan guardados aquí solos, para todos tus videos.</p>`; if (L.length) h += `<h2>Mis stickers</h2><div class="stks peg">${L.map(q => pegBtn(mio ? "px" : at, q.id, mio ? "Borrar " + q.n : q.n, q.url, q.v)).join("")}</div>${at === "pg" ? `<button data-pb="1" aria-pressed="${pegBorra}">${pegBorra ? "Terminar" : "Borrar alguno"}</button>${pegBorra ? "<p>Toca el que quieras sacar de la biblioteca. En los videos donde ya lo usaste se queda.</p>" : ""}` : ""}`;
  h += `<h2>Abogada animada</h2><div class="stks peg gifs">${PEGIF.map(q => pegBtn(at, q[0], q[1], q[2])).join("")}</div>`; for (const g of G) h += `<h2>${g}</h2><div class="stks peg">${PEG.filter(p => p[2] === g).map(p => pegBtn(at, p[0], p[1], pegThumb(p))).join("")}</div>`;
  return elegido ? h.replace(`data-${at}="${elegido}"`, `data-${at}="${elegido}" aria-pressed="true"`) : h;
}
function pegClick(d) { if (d.pg) pegPon(d.pg); else if (d.pb) { pegBorra = !pegBorra; panel(); } else if (d.px) { const i = MIPEG.findIndex(q => q.id === d.px); if (i >= 0) MIPEG.splice(i, 1); if (!MIPEG.length) pegBorra = false; pegGuarda(); panel(); } else return false; return true; }
