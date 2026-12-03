// 🪶 الماسكات: الخلفية (صورة/فيديو) بتظهر جوه شكل (ريشة، قلب، هلال، قبة، محراب…) والباقي لون سادة أو نفس الخلفية مغبّشة.
// كل الأشكال مرسومة بالكود (Path2D)، فبتطلع حادة في أي مقاس ومن غير ما نصرف كريديت.
// الطبقة اللي برّه الشكل بتترسم مرة واحدة وتتخزن، وكل فريم بيتلزق جاهز (التصدير مايبطأش).

export const MASKS = {
  '': 'من غير ماسك',
  feather: '🪶 ريشة',
  heart: '🤍 قلب',
  crescent: '🌙 هلال',
  arch: '🕌 محراب (قوس مدبب)',
  moroccan: '🚪 باب مغربي (حدوة)',
  mosque: '🕌 قبة ومآذن',
  lantern: '🏮 فانوس',
  drop: '💧 نقطة مية',
  flame: '🕯️ شعلة شمعة',
  leaf: '🍃 ورقة شجر',
  book: '📖 مصحف مفتوح',
  cloud: '☁️ سحابة',
  star8: '✴️ نجمة ثمانية',
  circle: '⚪ دايرة',
  hexagon: '⬡ مسدس',
  brush: '🖌️ ضربة فرشة',
  torn: '📜 ورق مقطوع',
};
export const MASK_BGS = {
  white: 'أبيض', cream: 'كريمي (ورق)', black: 'أسود', navy: 'كحلي', blur: 'نفس الخلفية مغبّشة ✨', color: 'لون الخلفية الأول',
};
export const MASK_EDGES = {
  soft: 'حافة ناعمة', sharp: 'حافة حادة', line: 'خط دهبي حوالين الشكل', glow: 'نور حوالين الشكل', tint: 'لون خفيف على الحواف (زي الريشة)',
};

// ===== الأشكال في مربع [-1,1] — a = نسبة العرض للطول =====
const A = { feather: 0.52, heart: 1.05, crescent: 1, arch: 0.6, moroccan: 0.62, mosque: 0.8, lantern: 0.5, drop: 0.68, flame: 0.5, leaf: 0.56, book: 1.35, cloud: 1.45, star8: 1, circle: 1, hexagon: 0.87, brush: 0.72, torn: 0.78 };

// رقم عشوائي ثابت (نفس الشكل في كل فريم)
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const poly = (p, pts) => { p.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]); p.closePath(); };
const mirror = half => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];

// الريشة: ساق مايلة، والريش على الجنبين بشقوق صغيرة زي الريشة الحقيقية
function featherGeom() {
  const N = 120, cx = s => -0.14 + 0.2 * s + 0.1 * Math.sin(Math.PI * s), cy = s => -1 + 1.88 * s;
  const hw = (s, side) => {
    if (s > 0.86) return 0.015;
    const k = Math.pow(Math.sin(Math.PI * Math.min(1, s / 0.9)), 0.62);
    return (side < 0 ? 0.86 : 0.7) * k * (s < 0.08 ? s / 0.08 : 1);
  };
  const splitsL = [0.24, 0.47, 0.63, 0.74], splitsR = [0.33, 0.55, 0.69];
  const notch = (s, list) => list.reduce((m, c) => Math.max(m, 1 - Math.abs(s - c) / 0.035), 0) * 0.2;
  const L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const wl = hw(s, -1) * (1 - Math.max(0, notch(s, splitsL))), wr = hw(s, 1) * (1 - Math.max(0, notch(s, splitsR)));
    // الشعيرات طالعة لفوق ناحية السن، فالحافة متزحلقة لفوق شوية
    L.push([cx(s) - wl, cy(s) - 0.22 * wl]);
    R.push([cx(s) + wr, cy(s) - 0.18 * wr]);
  }
  return { L, R, cx, cy, hw };
}

function unitPath(key, seed = 7) {
  const p = new Path2D();
  switch (key) {
    case 'circle': p.arc(0, 0, 1, 0, Math.PI * 2); break;
    case 'heart':
      p.moveTo(0, -0.5);
      p.bezierCurveTo(0.2, -1.05, 1.05, -0.95, 0.98, -0.3);
      p.bezierCurveTo(0.93, 0.18, 0.4, 0.55, 0, 1);
      p.bezierCurveTo(-0.4, 0.55, -0.93, 0.18, -0.98, -0.3);
      p.bezierCurveTo(-1.05, -0.95, -0.2, -1.05, 0, -0.5);
      p.closePath(); break;
    case 'crescent': {
      const m = new Path2D();
      m.arc(0, 0, 1, 0.9147, -0.9147, false); // الدايرة الكبيرة
      m.arc(0.4, 0, 0.82, -1.3125, 1.3125, true); // وراجعين على الدايرة الصغيرة
      m.closePath();
      p.addPath(m, new DOMMatrix().rotate(-28).scale(0.96));
      break;
    }
    case 'arch':
      p.moveTo(-1, 1); p.lineTo(-1, -0.22);
      p.bezierCurveTo(-1, -0.66, -0.4, -0.84, 0, -1);
      p.bezierCurveTo(0.4, -0.84, 1, -0.66, 1, -0.22);
      p.lineTo(1, 1); p.closePath(); break;
    case 'moroccan':
      p.moveTo(-0.62, 1); p.lineTo(-0.62, 0.3055);
      p.arc(0, -0.2, 0.8, 2.457, 0.684, false);
      p.lineTo(0.62, 1); p.closePath(); break;
    case 'drop':
      p.moveTo(0, -1);
      p.bezierCurveTo(0.18, -0.62, 1, -0.1, 1, 0.36);
      p.bezierCurveTo(1, 0.78, 0.55, 1, 0, 1);
      p.bezierCurveTo(-0.55, 1, -1, 0.78, -1, 0.36);
      p.bezierCurveTo(-1, -0.1, -0.18, -0.62, 0, -1);
      p.closePath(); break;
    case 'flame':
      p.moveTo(0.05, -1);
      p.bezierCurveTo(0.35, -0.55, 1, -0.2, 0.95, 0.38);
      p.bezierCurveTo(0.9, 0.8, 0.5, 1, 0, 1);
      p.bezierCurveTo(-0.5, 1, -0.95, 0.75, -0.95, 0.3);
      p.bezierCurveTo(-0.95, -0.15, -0.35, -0.3, -0.2, -0.62);
      p.bezierCurveTo(-0.1, -0.82, 0, -0.9, 0.05, -1);
      p.closePath(); break;
    case 'leaf': {
      const m = new Path2D();
      m.moveTo(0, -1);
      m.bezierCurveTo(0.95, -0.55, 0.9, 0.5, 0, 0.92);
      m.bezierCurveTo(-0.9, 0.5, -0.95, -0.55, 0, -1);
      m.closePath();
      p.addPath(m, new DOMMatrix().rotate(10)); break;
    }
    case 'book':
      p.moveTo(0, -0.72);
      p.bezierCurveTo(-0.35, -0.95, -0.7, -0.95, -1, -0.82);
      p.lineTo(-1, 0.86);
      p.bezierCurveTo(-0.7, 0.74, -0.35, 0.76, 0, 0.98);
      p.bezierCurveTo(0.35, 0.76, 0.7, 0.74, 1, 0.86);
      p.lineTo(1, -0.82);
      p.bezierCurveTo(0.7, -0.95, 0.35, -0.95, 0, -0.72);
      p.closePath(); break;
    case 'cloud':
      for (const [x, y, r] of [[-0.62, 0.22, 0.38], [-0.22, -0.12, 0.52], [0.3, -0.3, 0.6], [0.7, 0.12, 0.34], [0.05, 0.3, 0.42]]) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); }
      p.rect(-0.62, 0.15, 1.32, 0.45); break;
    case 'star8': {
      const pts = [];
      for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 0.74 : 1; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      poly(p, pts); break;
    }
    case 'hexagon': {
      const pts = []; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; pts.push([Math.cos(a) * 1.15, Math.sin(a)]); }
      poly(p, pts); break;
    }
    case 'lantern':
      poly(p, mirror([[0, -1], [0.07, -0.95], [0.07, -0.88], [0.5, -0.62], [0.62, -0.52], [0.44, -0.47], [0.44, -0.4], [0.62, -0.1], [0.62, 0.42], [0.42, 0.6], [0.52, 0.68], [0.3, 0.84], [0.1, 0.92], [0.04, 1]]));
      break;
    case 'mosque':
      p.rect(-0.95, 0.15, 1.9, 0.85);
      // القبة (بصلية) والهلال اللي فوقها
      poly(p, mirror([[0, -0.82], [0.05, -0.62], [0.2, -0.52], [0.45, -0.32], [0.55, -0.1], [0.5, 0.06], [0.42, 0.16]]));
      // المآذن
      for (const x of [-0.8, 0.8]) { poly(p, [[x, -1], [x + 0.08, -0.82], [x + 0.08, 0.2], [x - 0.08, 0.2], [x - 0.08, -0.82]]); p.rect(x - 0.11, -0.55, 0.22, 0.05); }
      // قباب صغيرة
      for (const x of [-0.45, 0.45]) { p.moveTo(x + 0.22, 0.17); p.ellipse(x, 0.17, 0.22, 0.2, 0, 0, Math.PI, true); }
      break;
    case 'brush': {
      const r = rng(seed), L = [], R = [];
      for (let i = 0; i <= 60; i++) { const y = -1 + i / 30; L.push([-0.86 - r() * 0.12 + 0.06 * Math.sin(i * 0.7), y]); R.push([0.86 + r() * 0.12 + 0.05 * Math.sin(i * 0.5 + 1), y]); }
      // أطراف الفرشة: شعيرات
      const top = [], bot = [];
      for (let i = 0; i <= 24; i++) { const x = -0.9 + i * 0.075; top.push([x, -1 - (i % 3 ? r() * 0.06 : 0.1 + r() * 0.08)]); bot.push([x, 1 + (i % 2 ? r() * 0.05 : 0.08 + r() * 0.1)]); }
      poly(p, [...top, ...R, ...bot.reverse(), ...L.reverse()]); break;
    }
    case 'torn': {
      const r = rng(seed), pts = [], jag = (n, f) => { for (let i = 0; i <= n; i++) pts.push(f(i / n, (r() - 0.5) * 0.05)); };
      jag(40, (t, j) => [-0.96 + 1.92 * t, -0.97 + j]);
      jag(50, (t, j) => [0.97 + j, -0.96 + 1.92 * t]);
      jag(40, (t, j) => [0.96 - 1.92 * t, 0.97 + j]);
      jag(50, (t, j) => [-0.97 + j, 0.96 - 1.92 * t]);
      poly(p, pts); break;
    }
    case 'feather': {
      const g = featherGeom();
      poly(p, [...g.L, ...g.R.slice().reverse()]);
      break;
    }
    default: p.rect(-1, -1, 2, 2);
  }
  return p;
}

// مكان الشكل على الشاشة (بالبكسل)
export function maskBox(W, H, style) {
  const a = A[style.mask] || 1, sz = (style.maskSize || 92) / 100;
  const maxW = W * 0.94 * sz, maxH = H * (H > W ? 0.84 : 0.9) * sz;
  let w = maxW, h = w / a;
  if (h > maxH) { h = maxH; w = h * a; }
  return { cx: W / 2, cy: H * (H > W ? 0.47 : 0.5), w, h };
}
function pixelPath(W, H, style) {
  const b = maskBox(W, H, style), p = new Path2D();
  const m = new DOMMatrix().translate(b.cx, b.cy).scale(b.w / 2, b.h / 2);
  p.addPath(unitPath(style.mask, style.maskSeed || 7), m);
  return { p, m, b };
}

// مسار الشكل بالبكسل (عشان التعتيم يبقى جوه الشكل بس، واللي برّه يفضل بلونه)
export function maskPath(W, H, style) { return style?.mask && A[style.mask] ? pixelPath(W, H, style).p : null; }

const BG_COL = { white: '#ffffff', cream: '#f4ecdc', black: '#050505', navy: '#0b1830' };
const layers = new Map();
function newC(W, H) {
  try { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(W, H); } catch { /* */ }
  return typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : null;
}

// الطبقة اللي برّه الشكل + الزخرفة (بتتحسب مرة لكل مقاس/اختيار)
function build(W, H, style) {
  const bg = style.maskBg || 'white', edge = style.maskEdge || 'soft';
  const key = [W, H, style.mask, bg, edge, style.maskSize, style.maskSeed, bg === 'color' ? style.color1 : '', style.accent].join('|');
  if (layers.has(key)) return layers.get(key);
  const out = newC(W, H), deco = newC(W, H);
  if (!out || !deco) return null;
  const { p, m, b } = pixelPath(W, H, style), u = Math.min(W, H);
  const g = out.getContext('2d');
  g.fillStyle = bg === 'blur' ? '#000' : bg === 'color' ? (style.color1 || '#111') : BG_COL[bg] || '#fff';
  g.fillRect(0, 0, W, H);
  if (bg === 'cream') { // حبيبات ورق خفيفة
    const r = rng(11);
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(120,90,50,${0.03 + r() * 0.04})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  }
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  if (edge === 'soft' || style.mask === 'feather') g.filter = `blur(${Math.round(u * (style.mask === 'feather' ? 0.004 : 0.012))}px)`;
  g.fill(p);
  g.filter = 'none'; g.globalCompositeOperation = 'source-over';

  const d = deco.getContext('2d');
  const acc = style.accent || '#d4af37';
  if (edge === 'line') { d.strokeStyle = acc; d.lineWidth = Math.max(2, u * 0.006); d.lineJoin = 'round'; d.shadowColor = 'rgba(0,0,0,.25)'; d.shadowBlur = u * 0.01; d.stroke(p); }
  if (edge === 'glow') { d.save(); d.strokeStyle = 'rgba(255,248,225,.9)'; d.lineWidth = u * 0.004; d.shadowColor = 'rgba(255,230,170,.95)'; d.shadowBlur = u * 0.045; d.stroke(p); d.stroke(p); d.restore(); }
  if (edge === 'tint' || style.mask === 'feather') { // لون خفيف من جوه على الحواف
    d.save(); d.clip(p); d.strokeStyle = style.mask === 'feather' ? 'rgba(70,120,200,.38)' : hexA(acc, 0.35); d.lineWidth = u * 0.07; d.filter = `blur(${Math.round(u * 0.02)}px)`; d.stroke(p); d.restore();
  }
  if (style.mask === 'feather') drawFeatherDetail(d, m, b, u);
  if (style.mask === 'crescent' && edge !== 'line') { d.save(); d.clip(p); d.strokeStyle = 'rgba(255,255,255,.35)'; d.lineWidth = u * 0.01; d.filter = `blur(${Math.round(u * 0.006)}px)`; d.stroke(p); d.restore(); }
  const L = { out, deco };
  if (layers.size > 4) layers.clear();
  layers.set(key, L);
  return L;
}
function hexA(h, a) { const n = parseInt(String(h).slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

// شعيرات الريشة + الساق + الزغب اللي تحت
function drawFeatherDetail(d, m, b, u) {
  const g = featherGeom(), P = (x, y) => { const q = m.transformPoint(new DOMPoint(x, y)); return [q.x, q.y]; };
  const shape = new Path2D(); shape.addPath(unitPath('feather'), m);
  d.save(); d.clip(shape);
  d.lineCap = 'round';
  for (let i = 4; i < 112; i++) {
    const s = i / 120, [x0, y0] = P(g.cx(s), g.cy(s));
    for (const side of [-1, 1]) {
      const w = g.hw(s, side) * 1.1;
      const [x1, y1] = P(g.cx(s) + side * w, g.cy(s) - 0.24 * w);
      d.strokeStyle = `rgba(255,255,255,${i % 7 === 0 ? 0.3 : 0.12})`; d.lineWidth = Math.max(1, u * 0.0016);
      d.beginPath(); d.moveTo(x0, y0); d.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 - u * 0.004, x1, y1); d.stroke();
    }
  }
  d.restore();
  // الساق
  d.save(); d.lineCap = 'round';
  for (let i = 0; i < 100; i++) {
    const s0 = i / 100, s1 = (i + 1) / 100, [x0, y0] = P(g.cx(s0), g.cy(s0)), [x1, y1] = P(g.cx(s1), g.cy(s1));
    d.strokeStyle = 'rgba(235,242,255,.85)'; d.lineWidth = Math.max(1.5, u * (0.002 + 0.009 * s0));
    d.beginPath(); d.moveTo(x0, y0); d.lineTo(x1, y1); d.stroke();
  }
  // الزغب الناعم عند القاعدة
  const r = rng(5);
  for (let i = 0; i < 90; i++) {
    const s = 0.8 + r() * 0.1, side = r() < 0.5 ? -1 : 1, [x0, y0] = P(g.cx(s), g.cy(s));
    const len = u * (0.06 + r() * 0.12), ang = (side < 0 ? Math.PI : 0) + side * (-0.5 + r() * 0.9);
    d.strokeStyle = `rgba(${150 + r() * 60 | 0},${175 + r() * 50 | 0},230,${0.25 + r() * 0.35})`; d.lineWidth = Math.max(1, u * 0.0012);
    d.beginPath(); d.moveTo(x0, y0);
    d.quadraticCurveTo(x0 + Math.cos(ang) * len * 0.5, y0 + Math.sin(ang) * len * 0.5 + len * 0.15, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len + len * 0.35);
    d.stroke();
  }
  d.restore();
}

// بيترسم بعد الخلفية مباشرة (slides.js drawBackground)
let blurC = null, smallC = null;
export function drawMask(ctx, W, H, style) {
  if (!style?.mask || !A[style.mask]) return;
  const L = build(W, H, style);
  if (!L) return;
  if ((style.maskBg || 'white') === 'blur' && ctx.canvas) {
    // تغبيش رخيص: نصغّر الخلفية ونكبّرها تاني، وبعدين ناخد اللي برّه الشكل بس
    const sw = Math.max(16, Math.round(W / 18)), sh = Math.max(16, Math.round(H / 18));
    if (!smallC || smallC.width !== sw || smallC.height !== sh) smallC = newC(sw, sh);
    if (!blurC || blurC.width !== W || blurC.height !== H) blurC = newC(W, H);
    const s = smallC.getContext('2d'), bctx = blurC.getContext('2d');
    s.imageSmoothingQuality = 'high'; s.drawImage(ctx.canvas, 0, 0, sw, sh);
    bctx.globalCompositeOperation = 'source-over'; bctx.clearRect(0, 0, W, H);
    bctx.imageSmoothingQuality = 'high'; bctx.drawImage(smallC, 0, 0, W, H);
    bctx.fillStyle = 'rgba(255,255,255,.12)'; bctx.fillRect(0, 0, W, H);
    bctx.globalCompositeOperation = 'destination-in'; bctx.drawImage(L.out, 0, 0);
    bctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(blurC, 0, 0);
  } else ctx.drawImage(L.out, 0, 0);
  ctx.drawImage(L.deco, 0, 0);
}

// ⬇️ الماسك لوحده PNG (الشكل شفاف) — تحطه على أي صورة أو فيديو في أي برنامج
export function maskPng(W, H, style) {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const L = build(W, H, { ...style, maskBg: style.maskBg === 'blur' ? 'white' : style.maskBg });
  const g = c.getContext('2d'); g.drawImage(L.out, 0, 0); g.drawImage(L.deco, 0, 0);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
