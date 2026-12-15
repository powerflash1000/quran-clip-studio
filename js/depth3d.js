// ===== 🌀 3D خادع =====
// 1) عمق 2.5D: موديل Depth Anything (جوه المتصفح، ببلاش ومن غير مفتاح) بيطلّع «خريطة عمق» من الصورة،
//    وبعدين WebGL بيحرّك الكاميرا: القريب بيتحرك أكتر من البعيد، فالعين تحس إنها 3D.
// 2) خارج الإطار (Pop-out): شريطين أو برواز بلون سادة، والعنصر القريب (من خريطة العمق نفسها) بيطلع فوقهم.
// بيشتغل على خلفية «صورة» بس. الآية بتترسم فوق كل ده زي ما هي.

export const DEPTH_MOVES = {
  '': 'من غير',
  drift: '🌀 عمق بيتمايل (يمين وشمال)',
  dolly: '🔭 الكاميرا داخلة لجوه المشهد',
  orbit: '🎠 لفّة حوالين المشهد',
  still: '🧊 ثابت (للإطار بس)',
};
export const POPOUTS = {
  '': 'من غير',
  bars: '🎞️ شريطين والعنصر طالع برّه',
  frame: '🖼️ برواز والعنصر طالع برّه',
};

const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
const MODELS = ['onnx-community/depth-anything-v2-small', 'Xenova/depth-anything-small-hf'];
const MAX_SIDE = 640; // العمق بيتحسب على نسخة صغيرة (أسرع بكتير، والحركة ناعمة أصلًا)

export const D3 = { state: 'idle', msg: '', onChange: null };
const setState = (state, msg = '') => { D3.state = state; D3.msg = msg; D3.onChange?.(state, msg); };

let estimator = null;
async function getEstimator() {
  if (estimator) return estimator;
  estimator = (async () => {
    setState('loading', 'بيحمّل موديل العمق (أول مرة بس، حوالي 25 ميجا)…');
    const tf = await import(/* @vite-ignore */ TF_URL);
    // كارت الشاشة (WebGPU): بنجرّبه بس لو المتصفح فعلًا ادّانا adapter. لو فشل مرة، الـ onnxruntime بيفضل
    // «مسمّم» ومابيرضاش يشتغل على المعالج كمان — فبنفتكر الفشل ونستخدم المعالج (WASM) على طول من المرة الجاية.
    const NO_GPU = 'qcs:depthNoGpu';
    let noGpu = false; try { noGpu = localStorage.getItem(NO_GPU) === '1'; } catch { /* */ }
    let gpu = false;
    if (!noGpu && typeof navigator !== 'undefined' && navigator.gpu) { try { gpu = !!(await navigator.gpu.requestAdapter()); } catch { gpu = false; } }
    try { const w = tf.env.backends.onnx.wasm; w.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; w.proxy = false; } catch { /* */ }
    let lastErr;
    for (const id of MODELS) {
      for (const dev of gpu ? ['webgpu', 'wasm'] : ['wasm']) {
        try { return { tf, pipe: await tf.pipeline('depth-estimation', id, { device: dev, ...(dev === 'wasm' ? { dtype: 'q8' } : {}) }) }; }
        catch (e) { lastErr = e; if (dev === 'webgpu') { gpu = false; try { localStorage.setItem(NO_GPU, '1'); } catch { /* */ } } }
      }
    }
    if (/webgpu/i.test(String(lastErr?.message || lastErr))) throw new Error('كارت الشاشة رفض يشتغل، واتحفظ إننا نستخدم المعالج بداله. اعمل تحديث للصفحة (Ctrl+F5) وجرّب تاني.');
    throw lastErr || new Error('ماقدرتش أحمّل موديل العمق');
  })();
  try { return await estimator; } catch (e) { estimator = null; throw e; }
}

// خريطة العمق لكل صورة (فاتح = قريب)
const depthOf = new WeakMap(), pending = new WeakMap();
export const depthReady = el => !!(el && depthOf.get(el));

export function prepareDepth(el) {
  if (!el || !(el.naturalWidth || el.width)) return Promise.resolve(null);
  if (depthOf.get(el)) return Promise.resolve(depthOf.get(el));
  if (pending.get(el)) return pending.get(el);
  const job = (async () => {
    try {
      const { tf, pipe } = await getEstimator();
      setState('working', 'بيحسب عمق الصورة…');
      const w0 = el.naturalWidth || el.width, h0 = el.naturalHeight || el.height, k = Math.min(1, MAX_SIDE / Math.max(w0, h0));
      const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
      c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
      const out = await pipe(tf.RawImage.fromCanvas(c));
      const d = out.depth; // RawImage رمادي
      const dc = document.createElement('canvas'); dc.width = d.width; dc.height = d.height;
      const id = dc.getContext('2d').createImageData(d.width, d.height), ch = d.channels || 1;
      for (let i = 0, n = d.width * d.height; i < n; i++) { const v = d.data[i * ch]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
      dc.getContext('2d').putImageData(id, 0, 0);
      setDepthMap(el, dc);
      setState('ready', '✅ العمق جاهز');
      return dc;
    } catch (e) {
      setState('error', `ماقدرتش أحسب العمق: ${e?.message || e}`);
      throw e;
    } finally { pending.delete(el); }
  })();
  pending.set(el, job);
  job.catch(() => {});
  return job;
}
// للاختبار أو لو المستخدم رفع خريطة عمق جاهزة
export function setDepthMap(el, canvas) { depthOf.set(el, canvas); glCache.key = null; }
export const getDepthMap = el => (el && depthOf.get(el)) || null;

// ===== WebGL =====
const VS = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision highp float;
varying vec2 v; uniform sampler2D img, dep; uniform vec4 crop; uniform vec2 cam; uniform float zoom, focus, amt, push, cut; uniform int mode;
float D(vec2 q){ return texture2D(dep, crop.xy + q * crop.zw).r; }
void main(){
  vec2 uv = (v - .5) / zoom + .5, q = uv;
  for (int i = 0; i < 5; i++) { float d = D(q) - focus; q = uv - cam * d * amt - (uv - .5) * d * push; }
  vec2 s = crop.xy + clamp(q, 0., 1.) * crop.zw;
  vec4 c = texture2D(img, s);
  if (mode == 1) { float a = smoothstep(cut - .05, cut + .05, texture2D(dep, s).r); gl_FragColor = vec4(c.rgb * a, a); }
  else gl_FragColor = vec4(c.rgb, 1.);
}`;
const glCache = { cv: null, gl: null, prog: null, tex: null, key: null, u: {} };
function initGL(W, H) {
  if (!glCache.gl) {
    const cv = document.createElement('canvas');
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = [0, 1].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; });
    gl.uniform1i(gl.getUniformLocation(prog, 'img'), 0); gl.uniform1i(gl.getUniformLocation(prog, 'dep'), 1);
    for (const n of ['crop', 'cam', 'zoom', 'focus', 'amt', 'push', 'cut', 'mode']) glCache.u[n] = gl.getUniformLocation(prog, n);
    Object.assign(glCache, { cv, gl, prog, tex });
  }
  if (glCache.cv.width !== W || glCache.cv.height !== H) { glCache.cv.width = W; glCache.cv.height = H; glCache.gl.viewport(0, 0, W, H); }
  return glCache;
}
// نسخة من الصورة بمقاس معقول للـ GPU (الصور الضخمة بتتقل الرفع كل مرة)
const texSrc = new WeakMap();
function texImage(el) {
  let c = texSrc.get(el); if (c) return c;
  const w0 = el.naturalWidth || el.width, h0 = el.naturalHeight || el.height, k = Math.min(1, 2400 / Math.max(w0, h0));
  if (k === 1) return el;
  c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
  texSrc.set(el, c); return c;
}

// حركة الكاميرا في اللحظة t — بتلف دورة كاملة وترجع لأولها (زي Ken Burns) فالـ Loop مابيبانش
const PERIOD = 9;
function camAt(style, clock) {
  const amt = Math.max(0.2, Math.min(3, Number(style.depthAmt) || 1));
  const t = clock?.t ?? 1.2, dur = clock?.dur || 0;
  const P = dur > 0 ? dur / Math.max(1, Math.round(dur / PERIOD)) : PERIOD, ph = 2 * Math.PI * t / P;
  const m = style.depth3d || 'still';
  // الحركة لازم تبان بالعين: إزاحة ~10% من الشاشة للقريب، والزوم بيغطي الحواف
  if (m === 'drift') return { cam: [0.085 * Math.sin(ph), 0.03 * Math.sin(ph * 2)], push: 0, zoom: 1.12 + 0.05 * amt, amt };
  if (m === 'dolly') { const k = (1 - Math.cos(ph)) / 2; return { cam: [0.012 * Math.sin(ph), 0], push: 0.38 * k, zoom: 1.08 + 0.12 * k + 0.04 * amt, amt }; }
  if (m === 'orbit') return { cam: [0.1 * Math.sin(ph), 0.04 * Math.cos(ph)], push: 0.08, zoom: 1.16 + 0.06 * amt, amt };
  return { cam: [0, 0], push: 0, zoom: 1, amt: 0 };
}

const fgCv = { c: null };
// بترجع false لو العمق لسه مش جاهز (والمستدعي يرسم الخلفية العادية)
export function drawDepth(ctx, W, H, style, el, clock) {
  const dmap = depthOf.get(el);
  if (!dmap) { if (typeof document !== 'undefined') prepareDepth(el).catch(() => {}); return false; }
  const g = initGL(W, H); if (!g) return false;
  const { gl, u } = g;
  const key = [el.src || '', dmap.width, dmap.height, W, H].join('|');
  if (g.key !== key) {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.tex[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texImage(el));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.tex[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dmap);
    g.key = key;
  }
  // cover: نفس قصّة الصورة على الشاشة
  const iw = el.naturalWidth || el.width, ih = el.naturalHeight || el.height, s = Math.max(W / iw, H / ih);
  const cw = W / s / iw, ch = H / s / ih;
  gl.uniform4f(u.crop, (1 - cw) / 2, (1 - ch) / 2, cw, ch);
  const c = camAt(style, clock);
  gl.uniform2f(u.cam, c.cam[0], c.cam[1]); gl.uniform1f(u.zoom, c.zoom); gl.uniform1f(u.focus, 0.45); gl.uniform1f(u.amt, c.amt); gl.uniform1f(u.push, c.push);
  const cut = Math.max(0.3, Math.min(0.95, Number(style.popCut) || 0.7));
  gl.uniform1f(u.cut, cut);
  gl.uniform1i(u.mode, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.drawImage(g.cv, 0, 0, W, H);
  if (!style.popout) return true;
  // 🎞️ الإطار: لون سادة برّه مساحة الصورة، وبعدين العنصر القريب فوقه بضل خفيف
  const inner = style.popout === 'frame' ? { x: W * 0.08, y: H * 0.14, w: W * 0.84, h: H * 0.72 } : { x: 0, y: H * 0.17, w: W, h: H * 0.66 };
  ctx.save();
  ctx.fillStyle = style.popColor || '#ffffff';
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(inner.x, inner.y, inner.w, inner.h); ctx.fill('evenodd');
  ctx.restore();
  gl.uniform1i(u.mode, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (!fgCv.c || fgCv.c.width !== W || fgCv.c.height !== H) { fgCv.c = document.createElement('canvas'); fgCv.c.width = W; fgCv.c.height = H; }
  const f = fgCv.c.getContext('2d');
  f.clearRect(0, 0, W, H); f.drawImage(g.cv, 0, 0, W, H);
  // جوه مساحة الصورة العنصر أصلًا باين: بنرسمه برّه بس (عشان الضل مايوسّخش الصورة)
  f.save(); f.globalCompositeOperation = 'destination-out'; f.fillRect(inner.x, inner.y, inner.w, inner.h); f.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = Math.min(W, H) * 0.025; ctx.shadowOffsetY = Math.min(W, H) * 0.01;
  ctx.drawImage(fgCv.c, 0, 0);
  ctx.restore();
  return true;
}
export const usesDepth = style => !!(style?.depth3d || style?.popout);
export const depthMoving = style => !!style?.depth3d && style.depth3d !== 'still';
