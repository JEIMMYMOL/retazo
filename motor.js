"use strict";
/* Motor: modelo del proyecto, dibujo de cada cuadro, recorte de persona, audio y exportación. */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => Math.random().toString(36).slice(2, 9);
const SIZES = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080], "16:9": [1920, 1080] };

// Fondos de la usuaria. "hole" es el espacio libre del marco: x, y, ancho, alto, radio sobre 1080 x 1920.
const BGS = [
  { id: "hada-varita", n: "La Varita" }, { id: "hada-diferencia", n: "¿Sabías la diferencia?" },
  { id: "hada-prueba", n: "¿Y eso cómo se prueba?" }, { id: "hada-mito", n: "Mito o realidad" },
  { id: "hada-ia", n: "Derecho e IA" },
  { id: "dse-blanco", n: "Blanco con marco", hole: [92, 262, 896, 1402, 0] },
  { id: "dse-fiestas", n: "Fiestas", hole: [75, 355, 930, 1302, 26] },
  { id: "dse-profesional", n: "Profesional", hole: [72, 298, 936, 1366, 20] }];
const DEFHOLE = [90, 330, 900, 1300, 36];
const COLORS = ["#ffffff", "#faf7f2", "#e6e0f3", "#8ba888", "#3d2e5c", "#22304a", "#f2402f", "#111111"];

const newState = () => ({ fmt: "9:16", bg: { k: "img", v: "hada-varita" }, clips: [], items: [], audio: [] });
let S = newState();
const media = new Map();                 // id -> {id,name,kind,file,url,dur,w,h,thumbs,rms}
const imgs = new Map();                  // imágenes cargadas por url
const newClip = (m, a = 0, b = m.dur) => ({ id: uid(), m: m.id, a, b, speed: 1, vol: 1, scale: 1, x: 0, y: 0, flip: false,
  fit: "cover", rm: "none", key: "#00d000", keyT: .3, soft: .3, br: 0, co: 0, sa: 0, te: 0, sk: 0, lu: 0, sh: 0, tr: "none", trd: .4, bg: null });

const clipDur = c => (c.b - c.a) / c.speed;
/* Cada transición solapa el final de una toma con el comienzo de la siguiente. */
function layout() {
  let t = 0;
  return S.clips.map((c, i) => {
    const d = clipDur(c), n = S.clips[i + 1];
    const ov = n && c.tr !== "none" ? Math.min(c.trd, d * .45, clipDur(n) * .45) : 0;
    const o = { c, i, t0: t, t1: t + d, ov }; t += d - ov; return o;
  });
}
function total() {
  const l = layout(); if (l.length) return l[l.length - 1].t1;
  return Math.max(0, ...S.items.map(i => i.t1), ...S.audio.map(a => a.t0 + a.b - a.a));
}

function image(url) {
  let im = imgs.get(url);
  if (!im) { im = new Image(); im.ready = new Promise(r => { im.onload = () => { r(); window.redraw?.(); }; im.onerror = r; }); im.src = url; imgs.set(url, im); }
  return im;
}
const bgUrl = b => b.k === "img" ? (media.get(b.v)?.url || `fondos/${b.v}.jpg`) : null;
const bgDef = b => b?.k === "img" ? BGS.find(x => x.id === b.v) : null;

/* ---------- WebGL: color, pantalla verde y máscara en una sola pasada ---------- */
const GL = (() => {
  const cv = document.createElement("canvas"); let gl, u = {}, tex = [];
  const init = () => {
    gl = cv.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) return false;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}"));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D s,m;uniform vec3 q;uniform vec2 px;uniform vec4 c;uniform int mode;uniform vec3 k;uniform float th,so;
      vec2 cc(vec3 r){return vec2(-.169*r.r-.331*r.g+.5*r.b,.5*r.r-.419*r.g-.081*r.b);}
      void main(){vec3 r=texture2D(s,v).rgb;float a=1.;
      if(mode==1){float q=texture2D(m,v).a;a=smoothstep(.5-.08-so*.35,.5+.08+so*.3,q);}
      if(mode==2){float d=distance(cc(r),cc(k));a=smoothstep(th*.45,th*.45+.02+so*.2,d);
        if(k.g>k.r&&k.g>k.b)r.g=min(r.g,max(r.r,r.b)+.02);else if(k.b>k.r)r.b=min(r.b,max(r.r,r.g)+.02);}
      /* Retoque: promedia solo tonos parecidos dentro del color de la piel; ojos, cejas y labios conservan el borde. */
      if(q.x+q.y+q.z>0.){vec3 o=texture2D(s,v).rgb,sum=o,near=vec3(0.);float ws=1.;vec2 k2=cc(o);
        float skin=smoothstep(.008,.035,k2.y)*(1.-smoothstep(.2,.27,k2.y))*(1.-smoothstep(.0,.03,k2.x));
        for(int i=0;i<24;i++){float f=float(i),ring=floor(f/8.)+1.,an=f*.7854+ring*.39;vec3 z=texture2D(s,v+vec2(cos(an),sin(an))*px*ring).rgb;vec3 d=z-o;float w=exp(-dot(d,d)*70.);sum+=z*w;ws+=w;if(i<8)near+=z*.125;}
        r+=(sum/ws-o)*q.x*skin*.92;r+=(o-near)*q.y*(1.-skin*q.x*.8)*1.1;r=clamp(r,0.,1.);
        r=pow(r,vec3(1.-.34*q.z));r+=skin*q.z*.025;float g=dot(r,vec3(.299,.587,.114));r=mix(vec3(g),r,1.+q.z*.1);}
      r+=c.x*.35;r=(r-.5)*(1.+c.y*.7)+.5;float l=dot(r,vec3(.299,.587,.114));r=mix(vec3(l),r,1.+c.z);
      r.r+=c.w*.1;r.b-=c.w*.1;r=clamp(r,0.,1.);gl_FragColor=vec4(r*a,a);}`));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, "p");
    gl.vertexAttribPointer(gl.getAttribLocation(p, "p"), 2, gl.FLOAT, false, 0, 0);
    for (const n of ["s", "m", "c", "mode", "k", "th", "so", "q", "px"]) u[n] = gl.getUniformLocation(p, n);
    for (let i = 0; i < 2; i++) {
      tex[i] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    }
    gl.uniform1i(u.s, 0); gl.uniform1i(u.m, 1); return true;
  };
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; });
  return (src, w, h, c, mask) => {
    if (!gl && !init()) return src;
    const k = Math.min(1, 1920 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H);
    const up = (i, s) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); };
    up(0, src); if (mask) up(1, mask);
    const rr = Math.max(W, H) * .0019; gl.uniform2f(u.px, rr / W, rr / H); gl.uniform3f(u.q, c.sk || 0, c.sh || 0, c.lu || 0); gl.uniform4f(u.c, c.br, c.co, c.sa, c.te);
    gl.uniform1i(u.mode, mask ? 1 : c.rm === "key" ? 2 : 0);
    const n = parseInt(c.key.slice(1), 16);
    gl.uniform3f(u.k, (n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255);
    gl.uniform1f(u.th, c.keyT); gl.uniform1f(u.so, c.soft);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  };
})();

/* ---------- Recorte automático de persona (MediaPipe, corre en el equipo) ---------- */
const Seg = (() => {
  let model, loading, result; const small = document.createElement("canvas"), prev = new Map();
  const files = window.SEGFILES || {};
  const load = () => loading ||= (async () => {
    await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/persona/selfie_segmentation.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
    model = new SelfieSegmentation({ locateFile: f => "vendor/persona/" + (files[f] || f) });
    model.setOptions({ modelSelection: 0, selfieMode: false });
    model.onResults(r => { result = r.segmentationMask; });
    await model.initialize();
  })().catch(e => { loading = null; throw e; });
  let q = Promise.resolve();
  const run = async (src, w, h, key, t) => {
    await load();
    const k = 320 / Math.max(w, h); small.width = Math.round(w * k); small.height = Math.round(h * k);
    small.getContext("2d").drawImage(src, 0, 0, small.width, small.height);
    result = null; await model.send({ image: small }); if (!result) return null;
    let p = prev.get(key);
    const cv = document.createElement("canvas"); cv.width = small.width; cv.height = small.height;
    const g = cv.getContext("2d");
    if (p && Math.abs(t - p.t) < .15 && p.cv.width === cv.width && p.cv.height === cv.height) {   // suaviza el parpadeo entre cuadros
      g.globalAlpha = .3; g.drawImage(p.cv, 0, 0); g.globalAlpha = .7; g.globalCompositeOperation = "lighter";
    }
    g.drawImage(result, 0, 0, cv.width, cv.height);
    prev.clear(); prev.set(key, { cv, t }); return cv;
  };
  return { load, mask: (...a) => q = q.catch(() => {}).then(() => run(...a)) };
})();

/* ---------- Dibujo ---------- */
function cover(iw, ih, x, y, w, h) { const k = Math.max(w / iw, h / ih); return [x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k]; }
let bgGet = async () => null;                 // entrega el cuadro del fondo en video: la vista previa y la exportación ponen el suyo
function drawBg(g, b, W, H, frame, bf) {
  g.fillStyle = b.k === "color" ? b.v : "#000"; g.fillRect(0, 0, W, H);
  if (b.k === "img") { const im = image(bgUrl(b)); if (im.naturalWidth) g.drawImage(im, ...cover(im.naturalWidth, im.naturalHeight, 0, 0, W, H)); }
  if (b.k === "vid" && bf) g.drawImage(bf.img, ...cover(bf.w, bf.h, 0, 0, W, H));
  if (b.k === "blur" && frame) {                       // desenfoque por reducción: funciona en todos los navegadores
    const s = drawBg.s ||= document.createElement("canvas"); s.width = 24; s.height = Math.round(24 * H / W);
    const q = s.getContext("2d"); q.drawImage(frame.img, ...cover(frame.w, frame.h, 0, 0, s.width, s.height));
    g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, W, H); g.fillStyle = "#0005"; g.fillRect(0, 0, W, H);
  }
}
const clipBg = c => c.bg || S.bg;
function holeOf(b, W, H) {
  const h = bgDef(b)?.hole || DEFHOLE, [x, y, w] = cover(1080, 1920, 0, 0, W, H), k = w / 1080;
  if (bgDef(b)?.hole || W / H < .7) return [x + h[0] * k, y + h[1] * k, h[2] * k, h[3] * k, h[4] * k];
  return [W * .08, H * .1, W * .84, H * .8, Math.min(W, H) * .03];
}
async function drawClip(g, c0, frame, W, H, t, o) {
  const c = clipLook(c0), p = t - o.t0, [zoom, mx, my] = clipMove(c, p, o.t1 - o.t0);
  const b = clipBg(c); drawBg(g, b, W, H, frame, b.k === "vid" ? await bgGet(b, t) : null); if (!frame) return;
  let img = frame.img; const { w, h } = frame;
  if (c.rm !== "none" || c.br || c.co || c.sa || c.te || c.sk || c.lu || c.sh) {
    let mask = null;
    if (c.rm === "auto") try { mask = await Seg.mask(img, w, h, c.id, t); } catch (e) { window.segError?.(e); }
    img = GL(img, w, h, c, mask);
  }
  g.save();
  let R = [0, 0, W, H];
  if (c.fit === "frame") { const [x, y, ww, hh, r] = holeOf(b, W, H); R = [x, y, ww, hh]; g.beginPath(); g.roundRect(x, y, ww, hh, r); g.clip(); }
  const k = (c.fit === "contain" ? Math.min : Math.max)(R[2] / w, R[3] / h) * c.scale * zoom;
  g.translate(R[0] + R[2] / 2 + (c.x + mx) * W, R[1] + R[3] / 2 + (c.y + my) * H); g.scale(c.flip ? -k : k, k);
  g.drawImage(img, -w / 2, -h / 2, w, h); g.restore(); clipOver(g, c, W, H, p);
}
const FONTS = { Nunito: "800", Fraunces: "700", Montserrat: "700", "Cormorant Garamond": "600", Anton: "400", Figtree: "800" };
const boxes = new Map();
function drawImgItem(g, it, W, H, t) {
  const m = media.get(it.m), im = image(m ? m.url : it.url); if (!im.naturalWidth) return;
  const w = it.size * W, h = w * im.naturalHeight / im.naturalWidth, x = it.x * W - w / 2, y = it.y * H - h / 2;
  boxes.set(it.id, [x, y, w, h]); g.save();
  const e = clamp((t - it.t0) / .22, 0, 1); if (it.an !== "none") g.globalAlpha = Math.min(e, clamp((it.t1 - t) / .2, 0, 1));
  if (it.plate) { const p = w * .06; g.fillStyle = "#fbfaf7"; g.beginPath(); g.roundRect(x - p, y - p, w + 2 * p, h + 2 * p, p * 1.3); g.fill(); }
  g.drawImage(im, x, y, w, h); g.restore();
}
const layA = document.createElement("canvas"), layB = document.createElement("canvas");
/* getFrame(clip, tiempoFuente, tiempoProyecto) entrega {img,w,h} o null. */
async function drawAt(g, W, H, t, getFrame) {
  const act = layout().filter((o, i, L) => t >= o.t0 && (t < o.t1 || i === L.length - 1)).slice(0, 2);
  const one = async (gg, o) => { const st = clamp(o.c.a + (t - o.t0) * o.c.speed, o.c.a, o.c.b); return drawClip(gg, o.c, await getFrame(o.c, st, t), W, H, t, o); };
  if (!act.length) drawBg(g, S.bg, W, H, null, S.bg.k === "vid" ? await bgGet(S.bg, t) : null);
  else if (act.length === 1) await one(g, act[0]);
  else {
    const [A, B] = act, p = clamp((t - B.t0) / A.ov, 0, 1); 
    for (const l of [layA, layB]) if (l.width !== W || l.height !== H) { l.width = W; l.height = H; }
    await one(layA.getContext("2d"), A); await one(layB.getContext("2d"), B);
    transition(g, A.c.tr, layA, layB, p, W, H, t);
  }
  boxes.clear();
  for (const k of ["img", "text"]) for (const it of S.items) if (it.k === k && t >= it.t0 && t < it.t1) k === "img" ? drawImgItem(g, it, W, H, t) : drawText(g, it, W, H, t);
}

/* ---------- Audio ---------- */
const STEP = .02;
async function decode(m) {
  const ctx = new OfflineAudioContext(2, 1, 48000);
  return ctx.decodeAudioData(await m.file.arrayBuffer());
}
/* Volumen cada 20 ms: sirve para la onda, las pausas y para bajar la música. */
async function analyse(m) {
  if (m.rms || m.kind === "image") return m.rms;
  return m.rmsP ||= (async () => {
    try {
      const b = await decode(m), d = b.getChannelData(0), n = Math.round(b.sampleRate * STEP), r = new Float32Array(Math.ceil(d.length / n));
      for (let i = 0; i < r.length; i++) { let s = 0; const e = Math.min(d.length, (i + 1) * n); for (let j = i * n; j < e; j++) s += d[j] * d[j]; r[i] = Math.sqrt(s / n); }
      m.hasAudio = true; return m.rms = r;
    } catch { m.hasAudio = false; return m.rms = new Float32Array(0); }
  })();
}
/* Tramos con voz dentro de una toma, en segundos de la fuente. */
function speech(m, a, b, minGap, sens) {
  const r = m.rms; if (!r || !r.length) return [[a, b]];
  const v = Array.from(r).sort((x, y) => x - y), lo = v[Math.floor(v.length * .08)], hi = v[Math.floor(v.length * .92)];
  if (hi < 1e-4) return [[a, b]];
  const th = Math.max(lo * 1.6, lo + (hi - lo) * sens), out = []; let s = -1, last = -1;
  for (let i = Math.floor(a / STEP); i < Math.min(r.length, b / STEP); i++) if (r[i] > th) {
    const t = i * STEP; if (s < 0) s = t; else if (t - last > minGap) { out.push([s, last + STEP]); s = t; } last = t;
  }
  if (s >= 0) out.push([s, last + STEP]);
  return out.filter(x => x[1] - x[0] > .06).map(([x, y]) => [Math.max(a, x - .09), Math.min(b, y + .14)]);
}
function voiceAt(t, L = layout()) {
  for (const o of L) if (t >= o.t0 && t < o.t1) { const m = media.get(o.c.m), r = m?.rms; if (r?.length) { const i = Math.round((o.c.a + (t - o.t0) * o.c.speed) / STEP); let x = 0; for (let j = i - 12; j < i + 12; j++) x = Math.max(x, r[j] || 0); return x * o.c.vol > .02; } }
  return false;
}
function audioGain(a, t) {
  const d = a.b - a.a, p = t - a.t0; if (p < 0 || p >= d) return 0;
  return a.vol * (a.fade ? Math.min(1, p / .6, (Math.min(d, total() - a.t0) - p) / 1.2) : 1);
}
/* Cambia la velocidad sin cambiar el tono (solapamiento con búsqueda de coincidencia). */
function stretch(x, sp, sr) {
  const N = Math.round(sr * .04), hop = N >> 1, S0 = Math.round(sr * .01), out = new Float32Array(Math.ceil(x.length / sp) + N), w = new Float32Array(N);
  for (let i = 0; i < N; i++) w[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N);
  let prev = 0;
  for (let o = 0; o + N < out.length; o += hop) {
    let pos = Math.round(o * sp), best = pos, bs = -1e9;
    if (o) for (let k = -S0; k <= S0; k += 8) { const q = pos + k; if (q < 0) continue; let s = 0; for (let i = 0; i < hop; i += 8) s += (x[q + i] || 0) * (x[prev + hop + i] || 0); if (s > bs) { bs = s; best = q; } }
    for (let i = 0; i < N; i++) out[o + i] += (x[best + i] || 0) * w[i]; prev = best;
  }
  return out;
}
async function mixAudio(T, say) {
  const sr = 48000, ctx = new OfflineAudioContext(2, Math.ceil(T * sr), sr), cache = new Map(), L = layout(); let any = false;
  const get = async id => { if (!cache.has(id)) { let b = null; try { b = await decode(media.get(id)); } catch {} cache.set(id, b); } return cache.get(id); };
  for (const o of L) {
    const c = o.c, m = media.get(c.m); if (!m || m.kind !== "video" || !c.vol) continue; say("Preparando el sonido…");
    const b = await get(c.m); if (!b) continue;
    const s0 = Math.floor(c.a * b.sampleRate), s1 = Math.min(b.length, Math.floor(c.b * b.sampleRate)); if (s1 <= s0) continue;
    let ch = []; for (let k = 0; k < b.numberOfChannels && k < 2; k++) { const p = b.getChannelData(k).subarray(s0, s1); ch.push(c.speed === 1 ? p : stretch(p, c.speed, b.sampleRate)); }
    const nb = ctx.createBuffer(ch.length, ch[0].length, b.sampleRate); ch.forEach((d, k) => nb.copyToChannel(d, k));
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = nb; n.connect(g).connect(ctx.destination);
    const fi = Math.max(.008, L[o.i - 1]?.ov || 0), fo = Math.max(.008, o.ov);
    g.gain.setValueAtTime(0, o.t0); g.gain.linearRampToValueAtTime(c.vol, o.t0 + fi);
    g.gain.setValueAtTime(c.vol, Math.max(o.t0 + fi, o.t1 - fo)); g.gain.linearRampToValueAtTime(0, o.t1);
    n.start(o.t0); n.stop(o.t1); any = true;
  }
  for (const a of sounds()) {
    const b = await get(a.m); if (!b || a.t0 >= T) continue;
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; n.connect(g).connect(ctx.destination);
    const end = Math.min(T, a.t0 + a.b - a.a), cv = new Float32Array(Math.max(2, Math.ceil((end - a.t0) * 20))); let d = 1;
    for (let i = 0; i < cv.length; i++) { const t = a.t0 + i / (cv.length - 1) * (end - a.t0) * .9999; d += ((a.duck && voiceAt(t, L) ? .28 : 1) - d) * .3; cv[i] = Math.max(0, audioGain(a, t)) * d; }
    g.gain.setValueCurveAtTime(cv, a.t0, end - a.t0); n.start(a.t0, a.a, end - a.t0); any = true;
  }
  if (!any) return null;
  const r = await ctx.startRendering(); let pk = 0;                   // evita que la mezcla se sature
  for (let k = 0; k < 2; k++) for (const v of r.getChannelData(k)) { const q = Math.abs(v); if (q > pk) pk = q; }
  if (pk > .97) for (let k = 0; k < 2; k++) { const d = r.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] *= .97 / pk; }
  return r;
}

/* ---------- Exportar a MP4, cuadro por cuadro ---------- */
async function exportVideo(short, fps, say, stop) {
  const M = window.Mediabunny; if (!M || !window.VideoEncoder) throw new Error("webcodecs");
  const [bw, bh] = SIZES[S.fmt], k = short / Math.min(bw, bh), W = Math.round(bw * k / 2) * 2, H = Math.round(bh * k / 2) * 2, T = total();
  const br = Math.round(W * H * fps * .13);
  if (!await M.canEncodeVideo("avc", { width: W, height: H, bitrate: br })) throw new Error("h264");
  await Promise.all(S.items.filter(i => i.k === "text").map(i => document.fonts.load(`${FONTS[i.font]} 40px "${i.font}"`, i.text).catch(() => {})));
  for (const b of [S.bg, ...S.clips.map(c => c.bg)]) if (b?.k === "img") await image(bgUrl(b)).ready;
  for (const i of S.items) if (i.k === "img") await image(media.get(i.m)?.url || i.url).ready;
  if (S.audio.some(a => a.duck)) for (const c of S.clips) await analyse(media.get(c.m));
  const sound = await mixAudio(T, say);
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() });
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
  const vs = new M.CanvasSource(cv, { codec: "avc", bitrate: br, keyFrameInterval: 2 }); out.addVideoTrack(vs, { frameRate: fps });
  let as = null, codec = null;
  if (sound) { codec = await M.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, bitrate: 160000 }) ? "aac" : "opus"; as = new M.AudioBufferSource({ codec, bitrate: 160000 }); out.addAudioTrack(as); }
  await out.start();
  const N = Math.max(1, Math.round(T * fps)), L = layout(), rd = new Map();
  const reader = async (m, ts) => {                                    // lector secuencial de un video
    try {
      const inp = new M.Input({ source: new M.BlobSource(m.file), formats: M.ALL_FORMATS }), tr = await inp.getPrimaryVideoTrack();
      if (!tr || !await tr.canDecode()) throw 0;
      const it = new M.CanvasSink(tr, { poolSize: 3 }).canvasesAtTimestamps(ts); let last = null;
      const f = async () => { const r = await it.next(); if (r.value) last = { img: r.value.canvas, w: r.value.canvas.width, h: r.value.canvas.height }; return last; };
      f.end = () => { it.return?.(); inp.dispose?.(); }; return f;
    } catch {                                                          // si no se puede leer directo, busca cada cuadro en un <video>
      const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = m.url; await new Promise(r => { v.onloadeddata = v.onerror = r; });
      const f = async st => { await seekTo(v, st); return { img: v, w: v.videoWidth, h: v.videoHeight }; }; f.end = () => { v.removeAttribute("src"); v.load(); }; return f;
    }
  };
  const active = (o, t) => t >= o.t0 && (t < o.t1 || o === L[L.length - 1]);
  const open = async o => {
    const m = media.get(o.c.m); if (m.kind === "image") { const im = image(m.url); await im.ready; return async () => ({ img: im, w: im.naturalWidth, h: im.naturalHeight }); }
    const ts = []; for (let i = 0; i < N; i++) { const t = i / fps; if (active(o, t)) ts.push(clamp(o.c.a + (t - o.t0) * o.c.speed, o.c.a, o.c.b)); }
    return reader(m, ts);
  };
  const bgr = new Map(), oldGet = bgGet;                               // fondos en video, repetidos hasta que termine la toma
  bgGet = async (b, t) => {
    const m = media.get(b.v); if (!m) return null; let e = bgr.get(b.v);
    if (!e) { const ts = []; for (let i = 0; i < N; i++) { const q = i / fps, A = L.filter(o => active(o, q)).slice(0, 2); if (A.length ? A.some(o => clipBg(o.c).v === b.v) : S.bg.v === b.v) ts.push(q % m.dur); } bgr.set(b.v, e = { f: await reader(m, ts), t: -1 }); }
    if (e.t !== t) { e.t = t; e.last = await e.f(t % m.dur); } return e.last;
  };
  try {
    const t0 = performance.now(); let y = t0;
    for (let i = 0; i < N; i++) {
      if (stop()) throw new Error("cancel");
      const t = i / fps;
      await drawAt(g, W, H, t, async (c, st) => { if (!rd.has(c.id)) rd.set(c.id, await open(L.find(o => o.c.id === c.id))); return rd.get(c.id)(st); });
      await vs.add(t, 1 / fps);
      for (const [id, f] of rd) if (L.find(o => o.c.id === id).t1 < t - .1) { f.end?.(); rd.delete(id); }
      if (performance.now() - y > 100) { y = performance.now(); const el = (y - t0) / 1000, lf = el / (i + 1) * (N - i - 1); say(`Uniendo cuadros: ${Math.round((i + 1) / N * 100)} %` + (el > 3 ? `, faltan unos ${lf > 90 ? Math.round(lf / 60) + " min" : Math.ceil(lf) + " s"}` : ""), (i + 1) / N); await new Promise(r => setTimeout(r)); }
    }
    vs.close(); if (as) { await as.add(sound); as.close(); }
    await out.finalize();
  } catch (e) { try { await out.cancel(); } catch {} throw e; } finally { bgGet = oldGet; for (const f of rd.values()) f.end?.(); for (const e of bgr.values()) e.f.end?.(); }
  return { blob: new Blob([out.target.buffer], { type: "video/mp4" }), codec, W, H };
}
function seekTo(v, t) {
  if (Math.abs(v.currentTime - t) < .004 && v.readyState >= 2) return Promise.resolve();
  return new Promise(r => { const k = setTimeout(r, 1500); v.addEventListener("seeked", () => { clearTimeout(k); r(); }, { once: true }); v.currentTime = t; });
}
