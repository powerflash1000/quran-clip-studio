// ===== 📰 ستايل الشرح بالكولاج =====
// مشهد كولاج زي فيديوهات الشرح: ورق بملمس + صورتك مقصوصة بحواف بيضا (أبيض وأسود / نقط طباعة / لونين)
// + قصاصات جرايد (خطوط رمادي من غير كلام حقيقي) + شريط لزق + ورقة مقطوعة الكلام بيتكتب عليها + دواير وأسهم بالقلم.
// كله مرسوم بالكود (من غير ذكاء اصطناعي ولا كريدت). الحاجات الثابتة متخزّنة، والصورة بتتحرك ببطء والخطوط «بتترعش» زي الرسم باليد.

export const C_PAPERS = { cream: '📜 ورق كريمي', news: '📰 ورق جرايد رمادي', kraft: '📦 ورق كرافت بني', white: '📄 ورق أبيض', dark: '⬛ كرتون غامق' };
export const C_LAYOUTS = { top: '🖼️ صورتك فوق والكلام تحت', bottom: '🖼️ الكلام فوق وصورتك تحت', back: '🌫️ صورتك ورا (باهتة) والكلام في النص', none: '✂️ من غير صورة — قصاصات بس' };
export const C_PHOTO_FX = { bw: '⚫ أبيض وأسود', halftone: '🔵 نقط طباعة (هافتون)', duo: '🎨 لونين (دوتون)', color: '🌈 ألوان عادية' };
export const C_MARKS = { both: '⭕➡️ دايرة وسهم', circle: '⭕ دايرة بالقلم', arrow: '➡️ سهم بالقلم', none: 'من غير' };
export const C_INKS = { red: '🔴 أحمر', yellow: '🟡 أصفر', teal: '🟢 تركواز', orange: '🟠 برتقالي', blue: '🔵 أزرق' };
const INK = { red: '#e0352b', yellow: '#f6c90e', teal: '#14a39a', orange: '#f07c1b', blue: '#2563eb' };
// [الورق، حبيبات، ورقة الكلام]
const PAPER = { cream: ['#efe6d4', '#8a7a5c', '#fbf8f1'], news: ['#dcdad3', '#5f5f5a', '#f6f5f0'], kraft: ['#c9a77c', '#5b4127', '#f4ecdd'], white: ['#f5f4f0', '#9a978e', '#ffffff'], dark: ['#2b2d31', '#000000', '#f3efe6'] };

const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const newCv = (w, h) => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) }) : new OffscreenCanvas(Math.max(1, w), Math.max(1, h)));
const hexRgb = h => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const lum = h => { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

export const collageOn = st => !!st?.collage;
export const collageMoving = st => collageOn(st) && ((st.cMotion ?? 0.5) > 0 || (st.cMarks || 'both') !== 'none');
export const collageCardLum = st => lum((PAPER[st.cPaper] || PAPER.cream)[2]);
export const collageInk = () => ({ textColor: '#1d1b18', subColor: '#3d3832', accent: '#b3261e' });

// 📐 الأماكن (نسب من العرض/الطول)
export function collageGeom(W, H, st) {
  const lay = st.cLayout || 'top', s = st.cSeed || 1, tall = H > W * 1.2;
  const rot = (hash(s * 3.1) - 0.5) * 0.05;
  let photo = null, card;
  if (lay === 'back') { card = { x: W * 0.1, y: H * (tall ? 0.34 : 0.26), w: W * 0.8, h: H * (tall ? 0.32 : 0.48) }; photo = { x: W * 0.06, y: H * 0.05, w: W * 0.88, h: H * 0.9, rot: rot * 0.4 }; }
  else if (lay === 'none') card = { x: W * 0.1, y: H * (tall ? 0.3 : 0.22), w: W * 0.8, h: H * (tall ? 0.4 : 0.56) };
  else {
    const ph = tall ? 0.36 : 0.44, ch = tall ? 0.34 : 0.36, top = lay === 'top';
    photo = { x: W * 0.09, y: H * (top ? (tall ? 0.09 : 0.06) : (tall ? 0.53 : 0.5)), w: W * 0.82, h: H * ph, rot };
    card = { x: W * 0.08, y: H * (top ? (tall ? 0.5 : 0.56) : (tall ? 0.12 : 0.08)), w: W * 0.84, h: H * ch };
  }
  card.rot = -rot * 0.6;
  // الكلام جوه الورقة بهامش، والصندوق مستقيم (الورقة مايلة سنة صغيرة بس)
  const m = Math.min(card.w, card.h) * 0.1;
  return { photo, card, text: { x: card.x + m, y: card.y + m, w: card.w - 2 * m, h: card.h - 2 * m } };
}
export function collageZone(W, H, st) { const { text: b } = collageGeom(W, H, st); return { x0: b.x / W, y0: b.y / H, x1: (b.x + b.w) / W, y1: (b.y + b.h) / H }; }

// حرف مقطوع: نقط على الضلع بتعرّج عشوائي
function tornRect(x, y, w, h, amp, seed, edges = 'tblr') {
  const pts = [], step = Math.max(6, amp * 1.6), j = (i, k) => (hash(seed + i * 7.31 + k) - 0.5) * 2 * amp;
  const side = (x0, y0, x1, y1, torn, k) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / step)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    for (let i = 0; i < n; i++) { const t = i / n, d = torn ? j(i, k) : 0; pts.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]); }
  };
  side(x, y, x + w, y, edges.includes('t'), 1); side(x + w, y, x + w, y + h, edges.includes('r'), 2);
  side(x + w, y + h, x, y + h, edges.includes('b'), 3); side(x, y + h, x, y, edges.includes('l'), 4);
  const p = new Path2D(); pts.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); p.closePath(); return p;
}
function withRot(ctx, b, rot, fn) {
  ctx.save(); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.rotate(rot || 0); ctx.translate(-b.w / 2, -b.h / 2); fn(); ctx.restore();
}
function paperTexture(ctx, W, H, st) {
  const [base, grain] = PAPER[st.cPaper] || PAPER.cream, s = st.cSeed || 1;
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  // حبيبات وألياف
  const n = Math.round(W * H / 220);
  ctx.fillStyle = grain;
  for (let i = 0; i < n; i++) { ctx.globalAlpha = 0.03 + hash(s + i * 1.7) * 0.06; const r = 0.6 + hash(i * 3.3) * 1.4; ctx.fillRect(hash(i * 5.1 + s) * W, hash(i * 9.7 + s) * H, r, r); }
  ctx.strokeStyle = grain; ctx.lineWidth = 0.8;
  for (let i = 0; i < Math.round(W * H / 9000); i++) {
    const x = hash(i * 2.9 + s) * W, y = hash(i * 4.3 + s) * H, a = hash(i * 6.1) * Math.PI, L = 6 + hash(i * 8.3) * 18;
    ctx.globalAlpha = 0.05; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + 3, y + Math.sin(a) * L * 0.5 - 3, x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, st.cPaper === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(60,40,10,0.18)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
// قصاصة جرنال: عنوان تقيل وعواميد خطوط رمادي (مش كلام حقيقي)
function clipping(ctx, b, rot, seed, u) {
  withRot(ctx, b, rot, () => {
    const p = tornRect(0, 0, b.w, b.h, 5 * u, seed);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = 14 * u; ctx.shadowOffsetY = 5 * u;
    ctx.fillStyle = hash(seed) > 0.5 ? '#eeece4' : '#e6e1d2'; ctx.fill(p); ctx.restore();
    ctx.save(); ctx.clip(p);
    const pad = b.w * 0.07, colGap = b.w * 0.05, cols = b.w > 260 * u ? 2 : 1, cw = (b.w - 2 * pad - colGap * (cols - 1)) / cols;
    ctx.fillStyle = '#3b3935'; ctx.globalAlpha = 0.8;
    ctx.fillRect(pad, pad, (b.w - 2 * pad) * (0.55 + hash(seed * 2) * 0.4), 14 * u);
    ctx.fillRect(pad, pad + 20 * u, (b.w - 2 * pad) * (0.35 + hash(seed * 3) * 0.3), 14 * u);
    ctx.globalAlpha = 0.38;
    for (let c = 0; c < cols; c++) for (let y = pad + 48 * u, i = 0; y < b.h - pad; y += 11 * u, i++) {
      const w = i % 7 === 6 ? cw * (0.3 + hash(seed + i + c * 50) * 0.4) : cw * (0.86 + hash(seed + i * 1.3 + c) * 0.14);
      ctx.fillRect(pad + c * (cw + colGap) + (cw - w), y, w, 4 * u);
    }
    ctx.restore();
  });
}
function tape(ctx, cx, cy, w, rot, seed, u) {
  const h = 26 * u;
  withRot(ctx, { x: cx - w / 2, y: cy - h / 2, w, h }, rot, () => {
    const p = tornRect(0, 0, w, h, 2.5 * u, seed, 'lr');
    ctx.fillStyle = 'rgba(236,226,196,0.78)'; ctx.fill(p);
    ctx.strokeStyle = 'rgba(120,100,60,0.18)'; ctx.lineWidth = 1; ctx.stroke(p);
  });
}

// ===== الطبقات الثابتة (متخزّنة) =====
const KEYS = ['cPaper', 'cLayout', 'cBits', 'cSeed', 'cInk'];
const cache = new Map();
function cached(kind, W, H, st, draw) {
  const key = [kind, W, H, ...KEYS.map(k => st[k])].join('|');
  let c = cache.get(key);
  if (c) return c;
  c = newCv(W, H); draw(c.getContext('2d'));
  if (cache.size > 12) cache.delete(cache.keys().next().value);
  cache.set(key, c); return c;
}
function backLayer(W, H, st) {
  return cached('back', W, H, st, g => {
    const u = Math.min(W, H) / 1080, s = st.cSeed || 1;
    paperTexture(g, W, H, st);
    if (st.cBits === false) return;
    // ٣–٤ قصاصات على الأطراف (جزء منها برّه الكادر)
    const spots = [[-0.12, 0.02], [0.62, -0.04], [0.7, 0.72], [-0.1, 0.66], [0.55, 0.36]];
    const n = 3 + Math.floor(hash(s * 1.9) * 2);
    for (let i = 0; i < n; i++) {
      const [fx, fy] = spots[(i + Math.floor(hash(s) * 5)) % spots.length];
      const w = W * (0.42 + hash(s + i * 2.2) * 0.14), h = w * (0.7 + hash(s + i * 3.4) * 0.5);
      clipping(g, { x: fx * W, y: fy * H, w, h }, (hash(s + i * 4.4) - 0.5) * 0.5, s * 10 + i, u);
    }
  });
}
function cardLayer(W, H, st) {
  return cached('card', W, H, st, g => {
    const u = Math.min(W, H) / 1080, s = st.cSeed || 1, { card } = collageGeom(W, H, st);
    withRot(g, card, card.rot, () => {
      const p = tornRect(0, 0, card.w, card.h, 6 * u, s * 7 + 3, 'tb');
      g.save(); g.shadowColor = 'rgba(0,0,0,0.32)'; g.shadowBlur = 22 * u; g.shadowOffsetY = 8 * u;
      g.fillStyle = (PAPER[st.cPaper] || PAPER.cream)[2]; g.fill(p); g.restore();
      // خطوط كراسة باهتة جدًا
      g.save(); g.clip(p); g.strokeStyle = 'rgba(70,110,170,0.08)'; g.lineWidth = 1.5 * u;
      for (let y = card.h * 0.12; y < card.h; y += 44 * u) { g.beginPath(); g.moveTo(0, y); g.lineTo(card.w, y); g.stroke(); }
      g.restore();
    });
    if (st.cBits !== false) {
      tape(g, card.x + card.w * 0.5, card.y + 4 * u, card.w * 0.26, (hash(s * 5) - 0.5) * 0.12, s * 3, u);
    }
  });
}

// ===== الصورة المقصوصة (متخزّنة لكل صورة + مقاس + تأثير) =====
const photoCache = new WeakMap();
function processedPhoto(el, w, h, st, u) {
  const fx = st.cFx || 'bw', key = [w, h, fx, st.cInk].join('|');
  let m = photoCache.get(el); if (!m) { m = new Map(); photoCache.set(el, m); }
  if (m.has(key)) return m.get(key);
  const iw = el.naturalWidth || el.videoWidth || el.width, ih = el.naturalHeight || el.videoHeight || el.height;
  const border = 16 * u, c = newCv(w, h), g = c.getContext('2d');
  // cover crop
  const k = Math.max((w - 2 * border) / iw, (h - 2 * border) / ih), sw = (w - 2 * border) / k, sh = (h - 2 * border) / k;
  const img = newCv(Math.round(w - 2 * border), Math.round(h - 2 * border)), ig = img.getContext('2d');
  ig.drawImage(el, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, img.width, img.height);
  if (fx !== 'color') {
    const d = ig.getImageData(0, 0, img.width, img.height), p = d.data;
    const ink = hexRgb(INK[st.cInk] || INK.red), dark = [24, 22, 30];
    if (fx === 'halftone') {
      const lumAt = (x, y) => { const i = (y * img.width + x) * 4; return (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255; };
      ig.fillStyle = '#efe9dc'; ig.fillRect(0, 0, img.width, img.height);
      const cell = Math.max(5, Math.round(7 * u)); ig.fillStyle = '#1e1d22';
      for (let y = 0; y < img.height; y += cell) for (let x = (y / cell) % 2 ? cell / 2 : 0; x < img.width; x += cell) {
        const L = lumAt(Math.min(img.width - 1, Math.round(x)), Math.min(img.height - 1, y)), r = cell * 0.62 * Math.sqrt(1 - L);
        if (r > 0.4) { ig.beginPath(); ig.arc(x, y, r, 0, Math.PI * 2); ig.fill(); }
      }
    } else {
      for (let i = 0; i < p.length; i += 4) {
        let L = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
        L = Math.min(1, Math.max(0, (L - 0.5) * 1.18 + 0.5));
        if (fx === 'bw') { p[i] = p[i + 1] = p[i + 2] = L * 242 + 8; }
        else { for (let ch = 0; ch < 3; ch++) p[i + ch] = dark[ch] + (ink[ch] + (255 - ink[ch]) * Math.max(0, L - 0.6) * 1.6 - dark[ch]) * L; }
      }
      ig.putImageData(d, 0, 0);
    }
  }
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h);
  g.drawImage(img, border, border);
  m.set(key, c);
  if (m.size > 6) m.delete(m.keys().next().value);
  return c;
}
function drawPhoto(ctx, W, H, st, el, t) {
  const { photo } = collageGeom(W, H, st); if (!photo || !el) return;
  const u = Math.min(W, H) / 1080, amt = st.cMotion ?? 0.5, back = st.cLayout === 'back';
  // حركة بطيئة: انزلاق + زوم + ميلة خفيفة (دورة ١٢ ثانية)
  const ph = (t || 0) * Math.PI * 2 / 12, dx = Math.sin(ph) * 10 * u * amt, dy = Math.cos(ph * 0.8) * 7 * u * amt, z = 1 + 0.025 * amt * (0.5 + 0.5 * Math.sin(ph * 0.6));
  const w = Math.round(photo.w), h = Math.round(photo.h);
  const isVid = !!el.videoWidth;
  const pic = isVid ? null : processedPhoto(el, w, h, st, u);
  ctx.save();
  ctx.translate(photo.x + w / 2 + dx, photo.y + h / 2 + dy); ctx.rotate(photo.rot + Math.sin(ph * 0.7) * 0.006 * amt); ctx.scale(z, z);
  if (back) ctx.globalAlpha = 0.45;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24 * u; ctx.shadowOffsetY = 10 * u;
  if (pic) ctx.drawImage(pic, -w / 2, -h / 2);
  else {
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.shadowColor = 'transparent';
    const b = 16 * u, iw = el.videoWidth, ih = el.videoHeight, k = Math.max((w - 2 * b) / iw, (h - 2 * b) / ih), sw = (w - 2 * b) / k, sh = (h - 2 * b) / k;
    if ((st.cFx || 'bw') !== 'color') ctx.filter = 'grayscale(1) contrast(1.15)';
    ctx.drawImage(el, (iw - sw) / 2, (ih - sh) / 2, sw, sh, -w / 2 + b, -h / 2 + b, w - 2 * b, h - 2 * b);
    ctx.filter = 'none';
  }
  ctx.restore();
  if (!back && st.cBits !== false) {
    const s = st.cSeed || 1;
    tape(ctx, photo.x + 30 * u + dx, photo.y + 14 * u + dy, 120 * u, -0.6 + hash(s * 8) * 0.2, s * 5, u);
    tape(ctx, photo.x + w - 30 * u + dx, photo.y + 14 * u + dy, 120 * u, 0.6 - hash(s * 9) * 0.2, s * 6, u);
  }
}

// ===== الدواير والأسهم بالقلم: بتترعش ٨ مرات في الثانية زي الرسم باليد =====
function rough(ctx, pts, jit, seed) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => { const a = x + (hash(seed + i * 1.3) - 0.5) * jit, b = y + (hash(seed + i * 2.7) - 0.5) * jit; i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
  ctx.stroke();
}
function drawMarks(ctx, W, H, st, t) {
  const kind = st.cMarks || 'both'; if (kind === 'none') return;
  const u = Math.min(W, H) / 1080, boil = Math.floor((t || 0) * 8) % 4, s = (st.cSeed || 1) * 13 + boil * 101;
  const { photo, card } = collageGeom(W, H, st);
  ctx.save(); ctx.strokeStyle = INK[st.cInk] || INK.red; ctx.lineWidth = 7 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = 0.9;
  const target = photo && st.cLayout !== 'back' ? photo : null;
  const arrow = (x0, y0, x1, y1, bend, sd) => {
    const pts = []; for (let i = 0; i <= 20; i++) { const k = i / 20, nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1; pts.push([x0 + (x1 - x0) * k + nx / L * Math.sin(k * Math.PI) * bend, y0 + (y1 - y0) * k + ny / L * Math.sin(k * Math.PI) * bend]); }
    rough(ctx, pts, 4 * u, sd);
    const [px, py] = pts[pts.length - 3], ang = Math.atan2(y1 - py, x1 - px), hl = 34 * u;
    rough(ctx, [[x1 - Math.cos(ang - 0.45) * hl, y1 - Math.sin(ang - 0.45) * hl], [x1, y1], [x1 - Math.cos(ang + 0.45) * hl, y1 - Math.sin(ang + 0.45) * hl]], 3 * u, sd + 3);
  };
  if (target) {
    // دايرة على حتة من صورتك، والسهم جاي عليها من الركن
    const cx = target.x + target.w * (0.55 + hash(st.cSeed * 1.1) * 0.15), cy = target.y + target.h * (0.4 + hash(st.cSeed * 1.7) * 0.15);
    const rx = target.w * 0.15, ry = target.h * 0.17;
    if (kind !== 'arrow') for (let pass = 0; pass < 2; pass++) {
      const pts = []; for (let i = 0; i <= 40; i++) { const a = -0.4 + i / 40 * (Math.PI * 2 + 0.5); pts.push([cx + Math.cos(a) * rx * (1 + pass * 0.05), cy + Math.sin(a) * ry * (1 - pass * 0.05)]); }
      rough(ctx, pts, 5 * u, s + pass * 50);
    }
    if (kind !== 'circle') {
      const ex = kind === 'arrow' ? cx : cx - rx * 0.95, ey = kind === 'arrow' ? cy : cy + ry * 0.55;
      arrow(target.x + target.w * 0.12, target.y + target.h * 0.9, ex - 6 * u, ey + 6 * u, -38 * u, s + 7);
    }
  } else {
    // من غير صورة: خطين تحت الورقة بالقلم + سهم من الطرف عليها
    if (kind !== 'arrow') for (let pass = 0; pass < 2; pass++) {
      const y = card.y + card.h + (14 + pass * 14) * u, pts = []; for (let i = 0; i <= 14; i++) pts.push([card.x + card.w * (0.18 + 0.64 * i / 14), y + Math.sin(i * 0.9 + pass) * 3 * u]);
      rough(ctx, pts, 4 * u, s + pass * 30);
    }
    if (kind !== 'circle') arrow(W * 0.95, card.y - H * 0.09, card.x + card.w * 0.9, card.y + 6 * u, 40 * u, s + 7);
  }
  ctx.restore();
}

// من غير صورة خلفية: المشهد بيبقى «قصاصات بس» والورقة في النص (بدل مكان فاضي للصورة)
export const collageLayout = (st, hasPhoto) => (hasPhoto || (st.cLayout || 'top') === 'none' ? st : { ...st, cLayout: 'none' });
export function drawCollage(ctx, W, H, st, el = null, clock = null) {
  W = Math.round(W); H = Math.round(H);
  st = collageLayout(st, !!el);
  const t = clock?.t ?? 0;
  ctx.drawImage(backLayer(W, H, st), 0, 0);
  if ((st.cLayout || 'top') !== 'none') drawPhoto(ctx, W, H, st, el, t);
  ctx.drawImage(cardLayer(W, H, st), 0, 0);
  drawMarks(ctx, W, H, st, t);
}

// 🎲 تركيبة عشوائية
export function randomCollage(seed) {
  const r = i => hash(seed * 7.77 + i * 2.1), pick = (o, i) => { const k = Object.keys(o); return k[Math.floor(r(i) * k.length)]; };
  return { cPaper: pick({ cream: 1, news: 1, kraft: 1, white: 1, cream2: 1 }, 1).replace('2', ''), cFx: pick(C_PHOTO_FX, 2), cMarks: pick({ both: 1, circle: 1, arrow: 1, both2: 1 }, 3).replace('2', ''), cInk: pick(C_INKS, 4), cSeed: 1 + Math.floor(r(5) * 999) };
}
