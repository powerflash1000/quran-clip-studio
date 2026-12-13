// ✍️ كتابة بخط اليد + 📜 ورق: الآية بتتكتب قدامك (من اليمين للشمال) بقلم بيمشي مع التلاوة كلمة بكلمة،
// على ورق مرسوم جوه البرنامج (مسطّر، قديم، مكرمش، مكوي، جورنال، ذكرى، كرافت، نقط، ورود).
// الكتابة = كشف تدريجي للحروف بقناع بيمشي ورا سن القلم (الخطوط مش مسارات قلم حقيقية، بس الإحساس واحد).
// النص نفسه زي ما هو بالظبط — بيتغيّر الخط والشكل بس.

// خطوط بشكل خط الإيد (Google Fonts — في index.html)
export const HAND_FONTS = {
  'Aref Ruqaa': 'رقعة (خط إيد عربي)',
  'Scheherazade New': 'نسخ (زي كتابة المصحف بالإيد)',
  Amiri: 'أميري (نسخ كلاسيكي)',
  'Noto Nastaliq Urdu': 'نستعليق (فارسي مايل)',
  Lateef: 'لطيف (نسخ خفيف)',
  Mirza: 'ميرزا (نسخ دافي)',
};
export const PENS = { reed: 'قلم بوص خشب (قلم الخطاط)', dip: 'ريشة بحبر (دواية)', fountain: 'قلم حبر', none: 'من غير قلم (الكتابة بس)' };
export const INK_COLORS = { '#1b1714': 'حبر أسود', '#3b2412': 'حبر بني (سيبيا)', '#14264f': 'حبر كحلي', '#7a1416': 'حبر أحمر غامق', '#8a6418': 'حبر دهبي' };
export const PAPERS = {
  lined: 'ورق مسطّر أبيض',
  dotted: 'ورق نقط (جورنال)',
  white: 'ورق أبيض ناعم',
  old: 'ورق قديم (رَق)',
  crumpled: 'ورق مكرمش',
  ironed: 'ورق مكرمش ومكوي (متطبّق)',
  newspaper: 'ورقة جورنال',
  memory: 'ورقة ذكرى (لزق وورد)',
  floral: 'ورق برسومات ورد',
  kraft: 'ورق كرافت بني',
};

// ===== عشوائي ثابت (نفس الورقة كل مرة) =====
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const cache = new Map();

// حبيبات وألياف الورق
function grain(ctx, W, H, R, amt, tint = [0, 0, 0]) {
  const cw = Math.ceil(W / 2), ch = Math.ceil(H / 2);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d'), im = g.createImageData(cw, ch), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const v = (R() - 0.5) * 2; d[i] = tint[0]; d[i + 1] = tint[1]; d[i + 2] = tint[2]; d[i + 3] = Math.abs(v) * 255 * amt; }
  g.putImageData(im, 0, 0);
  ctx.save(); ctx.globalAlpha = 1; ctx.drawImage(c, 0, 0, W, H); ctx.restore();
}
function fibers(ctx, W, H, R, n, color) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.6, W / 1400);
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = R() * H, a = R() * Math.PI, l = (4 + R() * 18) * W / 1080;
    ctx.globalAlpha = 0.05 + R() * 0.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (R() - 0.5) * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  ctx.restore();
}
function vignette(ctx, W, H, color, a) {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, color.replace('A', a));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
// كرمشة: خريطة ارتفاعات ناعمة (ضوضاء بطبقتين، بشكل «حواف» زي الثنيات) وبعدين إضاءة من فوق شمال.
// بتتحسب على نسخة صغيرة وتتكبّر بنعومة. (للشكل الواقعي جدًا: صور الورق الجاهزة)
function heightLayer(w, h, gw, R) {
  const s = document.createElement('canvas'); s.width = gw; s.height = Math.max(2, Math.round(gw * h / w));
  const sg = s.getContext('2d'), im = sg.createImageData(s.width, s.height);
  for (let i = 0; i < im.data.length; i += 4) { const v = R() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  sg.putImageData(im, 0, 0);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(s, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] / 255;
  return out;
}
function crumple(ctx, W, H, R, cells, strength, folds = false) {
  const w = Math.max(160, Math.round(W / 3)), h = Math.round(w * H / W);
  const A = heightLayer(w, h, Math.round(cells / 2), R), B = heightLayer(w, h, cells, R), C = heightLayer(w, h, cells * 3, R);
  const Hm = new Float32Array(w * h);
  for (let i = 0; i < Hm.length; i++) Hm[i] = (1 - Math.abs(A[i] - 0.5) * 2) * 0.55 + (1 - Math.abs(B[i] - 0.5) * 2) * 0.32 + C[i] * 0.13; // حواف = ثنيات
  if (folds) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(Math.abs(x - w / 2), Math.abs(y - h / 2), Math.abs(y - h / 4));
    if (e < 1.5) Hm[y * w + x] += (1.5 - e) * 0.09;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const dx = Hm[i + 1] - Hm[i - 1], dy = Hm[i + w] - Hm[i - w];
    const v = (-dx * 0.55 - dy * 0.75) * 9 * strength; // نور من فوق شمال
    const k = i * 4;
    if (v >= 0) { d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.min(200, v * 150); } else { d[k] = 75; d[k + 1] = 65; d[k + 2] = 50; d[k + 3] = Math.min(200, -v * 140); }
  }
  g.putImageData(im, 0, 0);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.filter = `blur(${Math.max(0.6, W / 1100)}px)`;
  ctx.drawImage(c, 0, 0, W, H); ctx.restore();
}
function tape(ctx, x, y, w, h, a, R) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(236,226,190,0.72)'; ctx.shadowColor = 'rgba(0,0,0,0.12)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2);
  for (let i = 0; i <= 6; i++) ctx.lineTo(-w / 2 + w * i / 6, -h / 2 + (i % 2 ? 3 : 0));
  for (let i = 6; i >= 0; i--) ctx.lineTo(-w / 2 + w * i / 6, h / 2 - (i % 2 ? 3 : 0));
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function flower(ctx, x, y, r, petal, center, R) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(R() * Math.PI);
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) { ctx.rotate(Math.PI * 2 / 5); ctx.globalAlpha = 0.55 + R() * 0.3; ctx.beginPath(); ctx.ellipse(r * 0.55, 0, r * 0.55, r * 0.32, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 0.9; ctx.fillStyle = center; ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function leaf(ctx, x, y, l, a, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = color; ctx.globalAlpha = 0.75;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * 0.5, -l * 0.35, l, 0); ctx.quadraticCurveTo(l * 0.5, l * 0.35, 0, 0); ctx.fill(); ctx.restore();
}
function vine(ctx, pts, W, R, colors) {
  ctx.save(); ctx.strokeStyle = colors.stem; ctx.lineWidth = 4 * W / 1080; ctx.globalAlpha = 0.7;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore();
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    for (let k = 0; k < 3; k++) { const t = R(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; leaf(ctx, x, y, (34 + R() * 30) * W / 1080, R() * Math.PI * 2, colors.leaf); }
    if (R() < 0.85) flower(ctx, x1, y1, (34 + R() * 26) * W / 1080, colors.petal[Math.floor(R() * colors.petal.length)], colors.center, R);
  }
}

// يرسم الورقة كلها (بيتحفظ لكل مقاس ونوع)
export function drawPaper(ctx, W, H, kind = 'lined', seed = 7) {
  const key = `${W}x${H}|${kind}|${seed}`;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = W; c.height = H;
    paintPaper(c.getContext('2d'), W, H, kind, rng(seed * 9973 + kind.length * 131));
    cache.set(key, c);
    if (cache.size > 6) cache.delete(cache.keys().next().value);
  }
  ctx.drawImage(c, 0, 0);
}
function paintPaper(ctx, W, H, kind, R) {
  const u = W / 1080;
  const base = { lined: '#fbf9f3', dotted: '#fbfaf6', white: '#fdfcf8', old: '#e9d7ad', crumpled: '#f3efe6', ironed: '#f4f0e6', newspaper: '#e6e2d6', memory: '#f6efe0', floral: '#fdfaf4', kraft: '#b8946a' }[kind] || '#fbf9f3';
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  // إضاءة ناعمة من فوق
  const lg = ctx.createLinearGradient(0, 0, W * 0.3, H);
  lg.addColorStop(0, 'rgba(255,255,255,0.35)'); lg.addColorStop(1, 'rgba(0,0,0,0.05)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);

  if (kind === 'lined') {
    const gap = 64 * u;
    ctx.strokeStyle = 'rgba(70,120,190,0.35)'; ctx.lineWidth = 1.5 * u;
    for (let y = 220 * u; y < H - 60 * u; y += gap) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(210,60,60,0.45)'; ctx.lineWidth = 2 * u; // الهامش على اليمين (كشكول عربي)
    ctx.beginPath(); ctx.moveTo(W - 110 * u, 0); ctx.lineTo(W - 110 * u, H); ctx.stroke();
  } else if (kind === 'dotted') {
    ctx.fillStyle = 'rgba(90,90,90,0.28)';
    for (let y = 60 * u; y < H; y += 48 * u) for (let x = 40 * u; x < W; x += 48 * u) { ctx.beginPath(); ctx.arc(x, y, 2.2 * u, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === 'old') {
    for (let i = 0; i < 14; i++) { // بقع
      const x = R() * W, y = R() * H, r = (80 + R() * 260) * u, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(120,80,30,${0.05 + R() * 0.08})`); g.addColorStop(1, 'rgba(120,80,30,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    vignette(ctx, W, H, 'rgba(90,55,20,A)', 0.55);
  } else if (kind === 'crumpled') {
    crumple(ctx, W, H, R, 14, 0.8);
  } else if (kind === 'ironed') {
    crumple(ctx, W, H, R, 8, 0.6, true);
  } else if (kind === 'newspaper') {
    // أعمدة كلام باهتة (خطوط رمادي مش كلام حقيقي) ومساحة فاضية في النص للآية
    const cols = 3, mx = 50 * u, cw = (W - mx * 2 - 30 * u * (cols - 1)) / cols;
    ctx.fillStyle = 'rgba(40,40,40,0.55)'; ctx.fillRect(mx, 70 * u, W - mx * 2, 70 * u); // شريط العنوان
    ctx.fillStyle = 'rgba(40,40,40,0.18)';
    for (let c = 0; c < cols; c++) for (let y = 190 * u; y < H - 60 * u; y += 22 * u) {
      if (y > H * 0.25 && y < H * 0.72) continue;
      const w = cw * (0.6 + R() * 0.4);
      ctx.fillRect(mx + c * (cw + 30 * u) + (cw - w), y, w, 9 * u);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(mx, H * 0.27, W - mx * 2, H * 0.43);
    vignette(ctx, W, H, 'rgba(70,60,40,A)', 0.3);
  } else if (kind === 'memory') {
    tape(ctx, W * 0.2, 70 * u, 230 * u, 60 * u, -0.35, R); tape(ctx, W * 0.82, 80 * u, 230 * u, 60 * u, 0.3, R);
    tape(ctx, W * 0.15, H - 90 * u, 230 * u, 60 * u, 0.25, R);
    const colors = { stem: '#6d8b5a', leaf: '#7fa36b', petal: ['#e7a4b0', '#f3c6a5', '#c9a6d9'], center: '#d8a84a' };
    vine(ctx, [[W, H * 0.78], [W * 0.88, H * 0.86], [W * 0.78, H * 0.93], [W * 0.62, H]], W, R, colors);
    vine(ctx, [[0, H * 0.18], [W * 0.1, H * 0.12], [W * 0.2, H * 0.06]], W, R, colors);
    vignette(ctx, W, H, 'rgba(120,90,40,A)', 0.25);
  } else if (kind === 'floral') {
    const colors = { stem: '#5f7f52', leaf: '#86ad74', petal: ['#f0b6c0', '#f7d3b5', '#b9cfe8', '#e9c7f0'], center: '#e0b552' };
    vine(ctx, [[0, 0], [W * 0.12, H * 0.06], [W * 0.3, H * 0.04], [W * 0.45, 0]], W, R, colors);
    vine(ctx, [[W, 0], [W * 0.9, H * 0.08], [W * 0.95, H * 0.2]], W, R, colors);
    vine(ctx, [[0, H], [W * 0.1, H * 0.92], [W * 0.05, H * 0.8]], W, R, colors);
    vine(ctx, [[W, H], [W * 0.85, H * 0.95], [W * 0.68, H * 0.97], [W * 0.55, H]], W, R, colors);
  } else if (kind === 'kraft') {
    fibers(ctx, W, H, R, 2500, '#5a3d1e');
    vignette(ctx, W, H, 'rgba(60,35,10,A)', 0.35);
  }
  fibers(ctx, W, H, R, kind === 'kraft' ? 0 : 500, '#b3a27a');
  grain(ctx, W, H, R, kind === 'kraft' ? 0.14 : kind === 'old' ? 0.08 : 0.03, kind === 'kraft' ? [40, 20, 0] : [120, 100, 70]);
}

// ===== القلم =====
// ضل القلم: مستطيل متغبّش بيترسم مرة واحدة لكل مقاس ويتحفظ، وبعدين بيتلزق كل إطار.
// ctx.filter = blur في كل إطار كان بيوقّف التصدير (في 4K: إطار واحد في الثانية بدل ٧).
const penShadows = new Map();
function penShadow(size) {
  let s = penShadows.get(size);
  if (!s) {
    const L = size * 5.2, h = size * 0.24, blur = size * 0.08, pad = Math.ceil(blur * 3) + 2;
    const c = document.createElement('canvas');
    c.width = Math.ceil(L + pad * 2); c.height = Math.ceil(h + pad * 2);
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.filter = `blur(${blur}px)`;
    g.fillRect(pad, pad, L, h);
    s = { c, pad };
    penShadows.set(size, s);
    if (penShadows.size > 8) penShadows.delete(penShadows.keys().next().value);
  }
  return s;
}
// x,y = سن القلم. القلم مايل ٣٥ درجة وجسمه ناحية اليمين لتحت (إيد يمين بتكتب من اليمين للشمال)
export function drawPen(ctx, x, y, size, kind, ink, t) {
  if (!kind || kind === 'none') return;
  const L = size * 5.2, ang = -Math.PI * 0.80 + Math.sin(t * 1.7) * 0.03; // اتجاه من السن لضهر القلم
  ctx.save();
  ctx.translate(x, y);
  // ضل القلم على الورقة (من الصورة المحفوظة — نفس الشكل من غير تغبيش كل إطار)
  ctx.save(); ctx.translate(size * 0.35, size * 0.3); ctx.rotate(ang + Math.PI); ctx.globalAlpha = 0.18;
  const sh = penShadow(size);
  ctx.drawImage(sh.c, size * 0.2 - sh.pad, -size * 0.12 - sh.pad); ctx.restore();
  ctx.rotate(ang + Math.PI); // دلوقتي +x = ناحية ضهر القلم
  if (kind === 'reed') {
    // قلم بوص: عود بني بعُقد، وسن مبري مايل غرقان حبر
    const w = size * 0.2;
    const g = ctx.createLinearGradient(0, -w, 0, w); g.addColorStop(0, '#d9b27a'); g.addColorStop(0.5, '#a77a43'); g.addColorStop(1, '#6e4a22');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(size * 0.45, -w); ctx.lineTo(L, -w); ctx.lineTo(L, w); ctx.lineTo(size * 0.45, w); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,40,15,0.5)'; ctx.lineWidth = size * 0.02;
    for (const k of [0.35, 0.7]) { ctx.beginPath(); ctx.moveTo(L * k, -w); ctx.lineTo(L * k, w); ctx.stroke(); }
    ctx.globalAlpha = 0.25; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(size * 0.6, -w * 0.45); ctx.lineTo(L, -w * 0.45); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#c99a5e'; ctx.beginPath(); ctx.moveTo(0, w * 0.15); ctx.lineTo(size * 0.45, -w); ctx.lineTo(size * 0.45, w); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(0, w * 0.15); ctx.lineTo(size * 0.2, -w * 0.45); ctx.lineTo(size * 0.22, w * 0.6); ctx.closePath(); ctx.fill();
  } else if (kind === 'dip') {
    // ريشة معدن بشق + مسكة خشب سودا
    const w = size * 0.16;
    ctx.fillStyle = '#c9cdd3'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.3, -w * 1.2, size * 0.7, -w); ctx.lineTo(size * 0.7, w); ctx.quadraticCurveTo(size * 0.3, w * 1.2, 0, 0); ctx.fill();
    ctx.strokeStyle = '#555'; ctx.lineWidth = size * 0.015; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size * 0.42, 0); ctx.stroke();
    ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(size * 0.45, 0, size * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.12, -w * 0.5, size * 0.22, -w * 0.4); ctx.lineTo(size * 0.22, w * 0.4); ctx.quadraticCurveTo(size * 0.12, w * 0.5, 0, 0); ctx.fill(); ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, -w * 1.3, 0, w * 1.3); g.addColorStop(0, '#5a3a22'); g.addColorStop(0.5, '#2c1a0e'); g.addColorStop(1, '#120a05');
    ctx.fillStyle = '#b8923c'; ctx.fillRect(size * 0.7, -w * 1.15, size * 0.3, w * 2.3);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(size, -w * 1.25); ctx.lineTo(L, -w * 0.9); ctx.lineTo(L, w * 0.9); ctx.lineTo(size, w * 1.25); ctx.closePath(); ctx.fill();
  } else {
    // قلم حبر: سن دهبي وجسم أسود لامع بحلقات دهب
    const w = size * 0.2;
    ctx.fillStyle = '#e0b84f'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(size * 0.25, -w, size * 0.55, -w * 0.9); ctx.lineTo(size * 0.55, w * 0.9); ctx.quadraticCurveTo(size * 0.25, w, 0, 0); ctx.fill();
    ctx.strokeStyle = '#6b4f12'; ctx.lineWidth = size * 0.015; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size * 0.35, 0); ctx.stroke();
    const g = ctx.createLinearGradient(0, -w * 1.4, 0, w * 1.4); g.addColorStop(0, '#4a4a4a'); g.addColorStop(0.35, '#1a1a1a'); g.addColorStop(1, '#050505');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(size * 0.55, -w * 1.05); ctx.lineTo(size * 1.3, -w * 1.35); ctx.lineTo(L, -w * 1.25); ctx.lineTo(L, w * 1.25); ctx.lineTo(size * 1.3, w * 1.35); ctx.lineTo(size * 0.55, w * 1.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9ad45'; ctx.fillRect(size * 1.25, -w * 1.36, size * 0.12, w * 2.72); ctx.fillRect(L * 0.62, -w * 1.27, size * 0.1, w * 2.54);
    ctx.globalAlpha = 0.35; ctx.strokeStyle = '#fff'; ctx.lineWidth = size * 0.03; ctx.beginPath(); ctx.moveTo(size * 1.4, -w * 0.7); ctx.lineTo(L, -w * 0.7); ctx.stroke();
  }
  ctx.restore();
}

// دواية حبر في الركن (زينة)
export function drawInkwell(ctx, W, H, ink) {
  const u = W / 1080, x = W * 0.12, y = H * 0.9, r = 70 * u;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x + 12 * u, y + r * 0.95, r * 1.15, r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, 'rgba(30,30,40,0.95)'); g.addColorStop(0.35, 'rgba(90,100,120,0.9)'); g.addColorStop(1, 'rgba(20,20,25,0.95)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - r, y - r * 0.2); ctx.quadraticCurveTo(x - r * 1.05, y + r * 0.9, x, y + r * 0.95); ctx.quadraticCurveTo(x + r * 1.05, y + r * 0.9, x + r, y - r * 0.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = ink; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.ellipse(x, y - r * 0.2, r, r * 0.22, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#b8923c'; ctx.fillRect(x - r * 0.45, y - r * 0.55, r * 0.9, r * 0.3);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(x - r * 0.5, y + r * 0.25, r * 0.12, r * 0.35, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
