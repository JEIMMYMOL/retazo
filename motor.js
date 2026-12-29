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
  { id: "dse-profesional", n: "Profesional", hole: [72, 298, 936, 1366, 20] },
  { id: "hada-marco-lavanda", n: "Marco lavanda", hole: [75, 403, 930, 1194, 32] },
  { id: "hada-marco-navidad", n: "Marco Navidad", hole: [75, 403, 930, 1194, 32] },
  { id: "hada-marco-salvia", n: "Marco salvia", hole: [75, 403, 930, 1194, 32] },
  { id: "hada-t1-cap0", n: "Empieza aquí · Soy Tu Aboga-Hada", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap1", n: "Cap 1 · El derecho no son solo leyes", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap2", n: "Cap 2 · El derecho vs. mi derecho", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap3", n: "Cap 3 · ¿Ojo por ojo era pura venganza?", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap4", n: "Cap 4 · Dracón y Solón", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap5", n: "Cap 5 · Costumbre vs. ley escrita", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap6", n: "Cap 6 · Las Doce Tablas", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap7", n: "Cap 7 · Ius civile vs. ius gentium", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap8", n: "Cap 8 · ¿Cómo se probaba un contrato en Roma?", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap9", n: "Cap 9 · Persona vs. cosa en Roma", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap10", n: "Cap 10 · Justiniano y el Corpus Iuris Civilis", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap11", n: "Cap 11 · ¿El derecho romano ya no sirve?", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap12", n: "Cap 12 · De Bolonia a Napoleón", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap13", n: "Cap 13 · De Roma a América: las Leyes de Indias", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap14", n: "Cap 14 · Derecho continental vs. common law", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-cap15", n: "Cap 15 · ¿Quién escribió nuestro Código Civil?", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-especial", n: "Especial · ¿La IA ya tiene reglas en Colombia?", hole: [63, 719, 954, 1080, 43], sub: .302 },
  { id: "hada-t1-repaso", n: "Repaso · La línea del tiempo del derecho antiguo", hole: [63, 719, 954, 1080, 43], sub: .302 }];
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
const bgUrl = b => b.k === "img" ? (media.get(b.v)?.url || `${b.v}.jpg`) : null;
const bgDef = b => b?.k === "img" ? BGS.find(x => x.id === b.v) || (media.get(b.v)?.hole ? media.get(b.v) : null) : null;
/* Busca el recuadro libre de un marco subido por la usuaria: una zona transparente, o lisa, casi rectangular y rodeada de dibujo. */
function buscaHueco(im) {
  if (Math.abs(im.naturalWidth / im.naturalHeight - 9 / 16) > .03) return null;
  const w = 270, h = 480, q = document.createElement("canvas"); q.width = w; q.height = h;
  const g = q.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data;
  let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 128) clear++;
  const usaAlfa = clear > w * h * .1;
  for (const sy of [.68, .5, .8]) {
    const s = Math.round(h * sy) * w + (w >> 1), o = s * 4, igual = usaAlfa ? i => d[i * 4 + 3] < 128 : i => Math.abs(d[i * 4] - d[o]) + Math.abs(d[i * 4 + 1] - d[o + 1]) + Math.abs(d[i * 4 + 2] - d[o + 2]) < 9;
    if (!igual(s)) continue;
    const v = new Uint8Array(w * h), pila = [s]; v[s] = 1; let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (pila.length) { const i = pila.pop(), x = i % w, y = i / w | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !v[j] && igual(j)) { v[j] = 1; pila.push(j); } }
    const a = (x1 - x0 + 1) * (y1 - y0 + 1); if (x0 < 2 || y0 < 2 || x1 > w - 3 || y1 > h - 3 || a < w * h * .12 || n < a * .93) continue;
    let r = 0; while (r < 20 && !v[(y0 + r) * w + x0 + r]) r++;
    return [x0 * 4, y0 * 4, (x1 - x0 + 1) * 4, (y1 - y0 + 1) * 4, Math.round(r * 4 * 3.4)];
  }
  return null;
}

/* ---------- WebGL: color, pantalla verde y máscara en una sola pasada ---------- */
const GL = (() => {
  const cv = document.createElement("canvas"); let gl, u = {}, tex = [];
  const init = () => {
    gl = cv.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) return false;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}"));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D s,m;uniform vec3 q;uniform vec2 px;uniform vec4 c;uniform int mode;uniform float ch;uniform vec3 k;uniform float th,so,lf,nr;uniform vec3 t1,t2;
      vec2 cc(vec3 r){return vec2(-.169*r.r-.331*r.g+.5*r.b,.5*r.r-.419*r.g-.081*r.b);}
      void main(){vec3 r=texture2D(s,v).rgb;float a=1.;
      vec3 o=r;
      if(mode==1){float c0=0.,w0=0.;for(int i=0;i<25;i++){float f=float(i),ring=ceil(f/8.),an=f*.7854+ring*.39;vec2 u=v+vec2(cos(an),sin(an))*px*ring*2.2;vec3 d=texture2D(s,u).rgb-r;float w=exp(-dot(d,d)*55.);c0+=texture2D(m,u).a*w;w0+=w;}
        float q=c0/w0;a=smoothstep(.5-.06-so*.3+ch*.3,.5+.1+so*.25+ch*.3,q);}        /* pega el borde al contorno real de la imagen */
      if(mode==3){vec4 q=texture2D(m,v);a=clamp((q.a-ch*.55)/max(.05,1.-ch*.55-(1.-so)*.12),0.,1.);r=mix(q.rgb,r,smoothstep(.75,1.,q.a));}   /* en el borde usa el color de la persona sin la pared */
      if(mode==2){float d=distance(cc(r),cc(k));a=smoothstep(th*.45,th*.45+.02+so*.2,d);
        if(k.g>k.r&&k.g>k.b)r.g=min(r.g,max(r.r,r.b)+.02);else if(k.b>k.r)r.b=min(r.b,max(r.r,r.g)+.02);}
      /* Retoque: promedia solo tonos parecidos dentro del color de la piel; ojos, cejas y labios conservan el borde. */
      if(q.x+q.y+q.z+nr>0.){vec3 o=texture2D(s,v).rgb,sum=o,near=vec3(0.),s2=o;float ws=1.,w2=1.;vec2 k2=cc(o);
        float skin=smoothstep(.008,.035,k2.y)*(1.-smoothstep(.2,.27,k2.y))*(1.-smoothstep(.0,.03,k2.x));
        for(int i=0;i<24;i++){float f=float(i),ring=floor(f/8.)+1.,an=f*.7854+ring*.39;vec3 z=texture2D(s,v+vec2(cos(an),sin(an))*px*ring).rgb;vec3 d=z-o;float w=exp(-dot(d,d)*70.);sum+=z*w;ws+=w;float w3=exp(-dot(d,d)*420.);s2+=z*w3;w2+=w3;if(i<8)near+=z*.125;}
        r+=(s2/w2-o)*nr*.85*(1.-skin*q.x);r+=(sum/ws-o)*q.x*skin*.92;vec3 e=o-near;e=sign(e)*max(abs(e)-.006*step(.001,nr),0.);r+=clamp(e*q.y*(1.-skin*q.x*.8)*1.1,-.1,.1);   /* el tope evita bordes blancos y el umbral no realza el ruido */
        r=clamp(r,0.,1.);
        r=pow(r,vec3(1.-.34*q.z));r+=skin*q.z*.025;float g=dot(r,vec3(.299,.587,.114));r=mix(vec3(g),r,1.+q.z*.1);}
      r+=c.x*.35;r=(r-.5)*(1.+c.y*.7)+.5;float l=dot(r,vec3(.299,.587,.114));r=mix(vec3(l),r,1.+c.z);r+=t1*(1.-l)+t2*l;r=r*(1.-lf)+lf;
      r.r+=c.w*.1;r.b-=c.w*.1;r=clamp(r,0.,1.);gl_FragColor=vec4(r*a,a);}`));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, "p");
    gl.vertexAttribPointer(gl.getAttribLocation(p, "p"), 2, gl.FLOAT, false, 0, 0);
    for (const n of ["s", "m", "c", "mode", "k", "th", "so", "q", "px", "ch", "lf", "nr", "t1", "t2"]) u[n] = gl.getUniformLocation(p, n);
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
    up(0, src); if (mask?.cv) up(1, mask.cv); else if (mask) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mask.w, mask.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask.data); } gl.uniform1f(u.ch, c.ch ?? .15); gl.uniform1f(u.lf, c.lf || 0); gl.uniform1f(u.nr, c.nr || 0); gl.uniform3f(u.t1, ...(c.t1 || [0, 0, 0])); gl.uniform3f(u.t2, ...(c.t2 || [0, 0, 0]));
    const rr = Math.max(W, H) * .0019; gl.uniform2f(u.px, rr / W, rr / H); gl.uniform3f(u.q, c.sk || 0, c.sh || 0, c.lu || 0); gl.uniform4f(u.c, c.br, c.co, c.sa, c.te);
    gl.uniform1i(u.mode, mask ? mask.fine ? 3 : 1 : c.rm === "key" ? 2 : 0);
    const n = parseInt(c.key.slice(1), 16);
    gl.uniform3f(u.k, (n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255);
    gl.uniform1f(u.th, c.keyT); gl.uniform1f(u.so, c.soft);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  };
})();

/* ---------- Recorte automático de persona, en el equipo ----------
   Rápido (MediaPipe): para la vista en vivo. Fino (Robust Video Matting, GPL-3.0): cabello y bordes suaves; se usa en pausa, al exportar y en vivo si el equipo alcanza. */
const Seg = (() => {
  let model, loading, result, net, netP, ms = 0, live = 0, cap = 0;      // cap: tamaño que el equipo aguanta (1024, 512 o 0)
  const small = document.createElement("canvas"), prev = new Map(), mem = new Map();
  const script = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const load = () => loading ||= (async () => {
    await script("selfie_segmentation.js");
    model = new SelfieSegmentation({ locateFile: f => "" + f });
    model.setOptions({ modelSelection: 0, selfieMode: false }); model.onResults(r => { result = r.segmentationMask; }); await model.initialize();
  })().catch(e => { loading = null; throw e; });
  const loadFine = () => netP ||= (async () => { await script("tf.min.js"); await tf.setBackend("webgl"); await tf.ready(); if (tf.getBackend() !== "webgl") throw 0; net = await tf.loadGraphModel(new URL("persona-fina.json", document.baseURI).href); const c = document.createElement("canvas"); c.width = 576; c.height = 1024; c.getContext("2d").fillRect(0, 0, 576, 1024); for (const [m, r, lim] of [[1024, .5, 450], [512, 1, 900]]) { let d = 0; for (let i = 0; i < 2; i++) { const a = performance.now(); await fine(c, 576, 1024, "prueba", i / 30, m, r); d = performance.now() - a; } if (d < lim || window.segForce) { cap = m; break; } } return cap > 0; })().catch(e => { console.warn("Recorte fino no disponible", e); return false; });
  const put = (src, w, h, max) => { const k = Math.min(1, max / Math.max(w, h)); small.width = Math.round(w * k / 16) * 16; small.height = Math.round(h * k / 16) * 16; const g = small.getContext("2d", { willReadFrequently: false }); g.drawImage(src, 0, 0, small.width, small.height); };
  /* La red recuerda los cuadros anteriores; al saltar en el tiempo se reinicia y repasa el mismo cuadro. */
  const fine = async (src, w, h, key, t, max, ratio) => {
    put(src, w, h, max); const W = small.width, H = small.height; let q = mem.get(key);
    if (q && (Math.abs(t - q.t) > .2 || q.W !== W || q.H !== H)) { q.r.forEach(x => x.dispose()); q = null; mem.delete(key); }
    let r = q ? q.r : [0, 0, 0, 0].map(() => tf.tensor(0)); const img = tf.tidy(() => tf.browser.fromPixels(small).div(255).expandDims(0)), dr = tf.tensor(ratio); let out;
    for (let i = q ? 1 : 3; i; i--) { const y = await net.executeAsync({ src: img, r1i: r[0], r2i: r[1], r3i: r[2], r4i: r[3], downsample_ratio: dr }, ["fgr", "pha", "r1o", "r2o", "r3o", "r4o"]); r.forEach(x => x.dispose()); r = y.slice(2); out?.forEach(x => x.dispose()); out = y.slice(0, 2); }
    const px = tf.tidy(() => tf.concat([out[0].clipByValue(0, 1), out[1].clipByValue(0, 1)], 3).mul(255).round().cast("int32")), data = new Uint8Array(await px.data()); [img, dr, px, ...out].forEach(x => x.dispose());
    mem.set(key, { r, t, W, H }); while (mem.size > 3) { const k = mem.keys().next().value; mem.get(k).r.forEach(x => x.dispose()); mem.delete(k); }
    return { data, w: W, h: H, fine: true };
  };
  const quick = async (src, w, h, key, t) => {
    await load(); const k = 320 / Math.max(w, h); small.width = Math.round(w * k); small.height = Math.round(h * k); small.getContext("2d").drawImage(src, 0, 0, small.width, small.height);
    result = null; await model.send({ image: small }); if (!result) return null; const p = prev.get(key), cv = document.createElement("canvas"); cv.width = small.width; cv.height = small.height; const g = cv.getContext("2d");
    if (p && Math.abs(t - p.t) < .15 && p.cv.width === cv.width && p.cv.height === cv.height) { g.globalAlpha = .3; g.drawImage(p.cv, 0, 0); g.globalAlpha = .7; g.globalCompositeOperation = "lighter"; }   // suaviza el parpadeo
    g.drawImage(result, 0, 0, cv.width, cv.height); if (prev.size > 4) prev.clear(); prev.set(key, { cv, t }); return { cv, w: cv.width, h: cv.height };
  };
  const run = async (src, w, h, key, t) => {
    const M = Seg.mode; if (M === "fast") return quick(src, w, h, key, t);
    if (M === "export" && await loadFine()) return fine(src, w, h, key, t, cap, cap > 512 ? .5 : 1);
    if (netP && !cap) return quick(src, w, h, key, t);
    if (!cap) { loadFine().then(ok => ok && window.redraw?.()); return quick(src, w, h, key, t); }
    if (M === "still") return fine(src, w, h, key, t, cap, cap > 512 ? .5 : 1);
    if (live < 6 || ms < 55) { const a = performance.now(), m = await fine(src, w, h, key + "v", t, 512, 1), d = performance.now() - a; live++; if (live > 2) ms = ms ? ms * .8 + d * .2 : d; return m; }   // mide si el equipo alcanza en vivo
    return quick(src, w, h, key, t);
  };
  let q = Promise.resolve();
  return { mode: "still", load, loadFine, get ready() { return cap > 0; }, get ms() { return ms; }, mask: (...a) => q = q.catch(() => {}).then(() => run(...a)) };
})();

/* ---------- Dibujo ---------- */
function cover(iw, ih, x, y, w, h) { const k = Math.max(w / iw, h / ih); return [x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k]; }
let bgGet = async () => null;                 // entrega el cuadro del fondo en video: la vista previa y la exportación ponen el suyo
function drawBg(g, b, W, H, frame, bf) {
  if (b.k === "none") return g.clearRect(0, 0, W, H);
  g.fillStyle = b.k === "color" ? b.v : "#000"; g.fillRect(0, 0, W, H);
  if (b.k === "img") { const im = image(bgUrl(b)); if (im.naturalWidth) g.drawImage(im, ...cover(im.naturalWidth, im.naturalHeight, 0, 0, W, H)); }
  if (b.k === "vid" && bf) g.drawImage(bf.img, ...cover(bf.w, bf.h, 0, 0, W, H));
  if (b.k === "blur" && frame) {                       // desenfoque por reducción: funciona en todos los navegadores
    const s = drawBg.s ||= document.createElement("canvas"); s.width = 24; s.height = Math.round(24 * H / W);
    const q = s.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(frame.img, ...cover(frame.w, frame.h, 0, 0, s.width, s.height));
    g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, W, H); g.fillStyle = "#0005"; g.fillRect(0, 0, W, H);
  }
}
const clipBg = c => c.bg || S.bg;
function holeOf(b, W, H) {
  const h = bgDef(b)?.hole || DEFHOLE, [x, y, w] = cover(1080, 1920, 0, 0, W, H), k = w / 1080;
  if (bgDef(b)?.hole || W / H < .7) return [x + h[0] * k, y + h[1] * k, h[2] * k, h[3] * k, h[4] * k];
  return [W * .08, H * .1, W * .84, H * .8, Math.min(W, H) * .03];
}
/* Si la persona recortada quedó más angosta que el video, difumina los lados donde la cámara la cortó. */
const ladoC = document.createElement("canvas");
function ladosSuaves(img, w, h, c, W, H, zoom) {
  const an = w * Math.max(W / w, H / h) * c.scale * zoom, iz = (W - an) / 2 + c.x * W, de = iz + an, q = .13; if (iz < 1 && de > W - 1) return img; const a = img.width, b = img.height; if (ladoC.width !== a || ladoC.height !== b) { ladoC.width = a; ladoC.height = b; } const g = ladoC.getContext("2d"); g.globalCompositeOperation = "copy"; g.drawImage(img, 0, 0); g.globalCompositeOperation = "destination-in"; const r = g.createLinearGradient(0, 0, a, 0), A = c.flip ? de < W - 1 : iz > 1, B = c.flip ? iz > 1 : de < W - 1; r.addColorStop(0, A ? "#0000" : "#000"); r.addColorStop(q * .45, A ? "#0008" : "#000"); r.addColorStop(q, "#000"); r.addColorStop(1 - q, "#000"); r.addColorStop(1 - q * .45, B ? "#0008" : "#000"); r.addColorStop(1, B ? "#0000" : "#000"); g.fillStyle = r; g.fillRect(0, 0, a, b); return ladoC;
}
async function drawClip(g, c0, frame, W, H, t, o) {
  if (c0.pp) return drawPres(g, c0, frame, W, H, t, o);
  if (!c0._l && c0.id !== "cam") { const e = graEn(t); if (e) return drawLay(g, c0, frame, W, H, t, o, e); }
  const c = clipLook(filterLook(verAntes ? { ...c0, ...SINR } : c0)), p = t - o.t0, [zoom, mx, my] = clipMove(c, p, o.t1 - o.t0);
  const b = clipBg(c); drawBg(g, b, W, H, frame, b.k === "vid" ? await bgGet(b, t) : null); if (!frame) return;
  let img = frame.img; const { w, h } = frame;
  if (c.rm !== "none" || c.br || c.co || c.sa || c.te || c.sk || c.lu || c.sh || c.nr || c.t1) {
    let mask = null;
    if (c.rm === "auto") try { mask = await Seg.mask(img, w, h, c.id, t); } catch (e) { Seg.falla = true; window.segError?.(e); }
    img = GL(img, w, h, c, mask);
    if (c.rm === "auto" && c.fit === "cover") img = ladosSuaves(img, w, h, c, W, H, zoom);
  }
  const D = o.t1 - o.t0, A = clipAnim(c, p, D), msk = c.mk && c.mk !== "none", G = msk ? layM.getContext("2d") : g;
  if (msk) { if (layM.width !== W || layM.height !== H) { layM.width = W; layM.height = H; } else G.clearRect(0, 0, W, H); }
  const cl = c.crl || 0, ct = c.crt || 0, iw = w * Math.max(.05, 1 - cl - (c.crr || 0)), ih = h * Math.max(.05, 1 - ct - (c.crb || 0)), kx = img.width && img !== frame.img ? img.width / w : 1;      // GL puede entregar la imagen a otro tamaño
  const move = q => { q.globalAlpha = A.a; q.translate(W / 2 + A.dx * W, H / 2 + A.dy * H); q.rotate(A.r); q.scale(A.s * A.sx, A.s); q.translate(-W / 2, -H / 2); };
  G.save(); if (!msk) move(G);
  let R = [0, 0, W, H];
  if (c.fit === "frame") { const [x, y, ww, hh, r] = holeOf(b, W, H); R = [x, y, ww, hh]; G.beginPath(); G.roundRect(x, y, ww, hh, r); G.clip(); }
  const fol = c.trk && trackAt(c, c.a + p * c.speed), k = (c.fit === "contain" ? Math.min : Math.max)(R[2] / iw, R[3] / ih) * c.scale * zoom * (fol ? 1.22 : 1); let X = R[0] + R[2] / 2 + (c.x + mx) * W, Y = R[1] + R[3] / 2 + (c.y + my) * H;
  if (fol) { const lx = Math.max(0, (iw * k - R[2]) / 2), ly = Math.max(0, (ih * k - R[3]) / 2), fx = ((fol[0] * w - w * cl) / iw - .5) * (c.flip ? -1 : 1), fy = (fol[1] * h - h * ct) / ih - .5; X += clamp(-fx * iw * k, -lx, lx); Y += clamp(-fy * ih * k - R[3] * .1, -ly, ly); }
  G.translate(X, Y); G.scale(c.flip ? -k : k, k); G.drawImage(img, w * cl * kx, h * ct * kx, iw * kx, ih * kx, -iw / 2, -ih / 2, iw, ih); G.restore();
  if (msk) { maskLayer(c, W, H); g.save(); move(g); g.drawImage(layM, 0, 0); g.restore(); }
  if (c.gr) grano(g, W, H, p, c.gr);
  clipOver(g, c, W, H, p);
}
const FONTS = { Nunito: "800", Poppins: "800", Fraunces: "700", Montserrat: "700", "Cormorant Garamond": "600", Anton: "400", Figtree: "800" };
const boxes = new Map();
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
  for (const tx of [false, true]) for (const it of S.items) if ((it.k === "text") === tx && t >= it.t0 && t < it.t1) tx ? drawText(g, it, W, H, t) : await drawImgItem(g, it, W, H, t, getFrame);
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
  for (const a of S.audio) if (a.voz && t >= a.t0 && t < a.t0 + a.b - a.a) { const r = media.get(a.m)?.rms, i = Math.round((a.a + t - a.t0) / STEP); let x = 0; if (r) for (let j = i - 12; j < i + 12; j++) x = Math.max(x, r[j] || 0); if (x * a.vol > .02) return true; }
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
    let b; if (vkey(c)) { say("Limpiando la voz…"); try { b = (await voiceBuf(m, vkey(c))).buf; } catch (e) { console.error(e); } } b ||= await get(c.m); if (!b) continue;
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
async function exportVideo(short, fps, say, stop, best = true, peso = .13) {
  const M = window.Mediabunny; if (!M || !window.VideoEncoder) throw new Error("webcodecs");
  const [bw, bh] = SIZES[S.fmt], k = short / Math.min(bw, bh), W = Math.round(bw * k / 2) * 2, H = Math.round(bh * k / 2) * 2, T = total();
  const br = Math.round(W * H * fps * peso);
  if (!await M.canEncodeVideo("avc", { width: W, height: H, bitrate: br })) throw new Error("h264");
  await Promise.all(S.items.filter(i => i.k === "text").map(i => document.fonts.load(`${FONTS[i.font]} 40px "${i.font}"`, i.text).catch(() => {})));
  for (const b of [S.bg, ...S.clips.flatMap(c => [c.bg, c.pp?.bg])]) if (b?.k === "img") await image(bgUrl(b)).ready;
  for (const i of S.items) if (i.k === "img" && !isVid(i)) await image(media.get(i.m)?.url || i.url).ready; else if (STKF[i.s]) await image(stkUri(i.s, i.c1)).ready;
  document.fonts.load('800 40px "Nunito"').catch(() => {}); if (S.items.some(i => i.k === "gra")) { await letrasF(); for (const i of S.items) if (i.k === "gra") await image(icUri(IC[i.ico] ? i.ico : "idea")).ready; }
  const oldMode = Seg.mode; Seg.mode = best ? "export" : "fast"; if (best && ([...S.clips, ...S.items].some(c => c.rm === "auto") || gras().some(e => acomodo(e) === "recorte"))) { say("Preparando el recorte fino…"); await Seg.loadFine(); }
  if (S.audio.some(a => a.duck)) for (const c of [...S.clips, ...S.audio.filter(a => a.voz)]) await analyse(media.get(c.m));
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
  const active = (o, t) => t >= o.t0 && (t < o.t1 || o === L[L.length - 1]), OV = S.items.filter(isVid).map(i => ({ c: overClip(i), t0: i.t0, t1: i.t1 })), who = id => L.find(o => o.c.id === id) || OV.find(o => o.c.id === id);
  const open = async o => {
    const m = media.get(o.c.m); if (o.c.dib) return async st => dibFrame(o.c, st, k); if (m.kind === "image") { const im = image(m.url); await im.ready; return async st => { const q = gifEn(m, st); return q ? { img: q, w: q.width, h: q.height } : { img: im, w: im.naturalWidth, h: im.naturalHeight }; }; }
    const ts = []; for (let i = 0; i < N; i++) { const t = i / fps; if (active(o, t)) ts.push(clamp(o.c.a + (t - o.t0) * o.c.speed, o.c.a, o.c.b - (o.i == null ? .03 : 0))); }
    return reader(m, ts);
  };
  const bgr = new Map(), oldGet = bgGet, oldLam = lamVid;                               // fondos en video, repetidos hasta que termine la toma
  bgGet = async (b, t) => {
    const m = media.get(b.v); if (!m) return null; let e = bgr.get(b.v);
    if (!e) { const ts = []; for (let i = 0; i < N; i++) { const q = i / fps, A = L.filter(o => active(o, q)).slice(0, 2); if (A.length ? A.some(o => clipBg(o.c).v === b.v) : S.bg.v === b.v) ts.push(q % m.dur); } bgr.set(b.v, e = { f: await reader(m, ts), t: -1 }); }
    if (e.t !== t) { e.t = t; e.last = await e.f(t % m.dur); } return e.last;
  };
  lamVid = async (m, t, c) => {                                       // láminas en video: cada toma lee las suyas en orden
    const id = c.id + "|" + m.id; let e = bgr.get(id);
    if (!e) { const o = L.find(o => o.c.id === c.id), ts = []; for (let i = 0; i < N; i++) { const q = i / fps; if (!active(o, q)) continue; const st = o.c.a + (q - o.t0) * o.c.speed, s = lamAt(o.c.pp, st); if (s.m === m.id) ts.push(Math.max(0, st - s.t) % m.dur); } bgr.set(id, e = { f: await reader(m, ts) }); }
    return e.f(t % m.dur);
  };
  try {
    const t0 = performance.now(); let y = t0;
    for (let i = 0; i < N; i++) {
      if (stop()) throw new Error("cancel");
      const t = i / fps;
      await drawAt(g, W, H, t, async (c, st) => { if (!rd.has(c.id)) rd.set(c.id, await open(who(c.id))); return rd.get(c.id)(st); });
      await vs.add(t, 1 / fps);
      for (const [id, f] of rd) if (who(id).t1 < t - .1) { f.end?.(); rd.delete(id); }
      if (performance.now() - y > 100) { y = performance.now(); const el = (y - t0) / 1000, lf = el / (i + 1) * (N - i - 1); say(`Uniendo cuadros: ${Math.round((i + 1) / N * 100)} %` + (el > 3 ? `, faltan unos ${lf > 90 ? Math.round(lf / 60) + " min" : Math.ceil(lf) + " s"}` : ""), (i + 1) / N); await new Promise(r => setTimeout(r)); }
    }
    vs.close(); if (as) { await as.add(sound); as.close(); }
    await out.finalize();
  } catch (e) { try { await out.cancel(); } catch {} throw e; } finally { bgGet = oldGet; lamVid = oldLam; Seg.mode = oldMode; for (const f of rd.values()) f.end?.(); for (const e of bgr.values()) e.f.end?.(); }
  return { blob: new Blob([out.target.buffer], { type: "video/mp4" }), codec, W, H };
}
function seekTo(v, t) {
  if (Math.abs(v.currentTime - t) < .004 && v.readyState >= 2) return Promise.resolve();
  return new Promise(r => { const k = setTimeout(r, 1500); v.addEventListener("seeked", () => { clearTimeout(k); r(); }, { once: true }); v.currentTime = t; });
}
