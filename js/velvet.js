// ===== 🧸 استوديو القطيفة =====
// مشهد قطيفة كامل مرسوم بالكود: خلفية قماش + كارت قطيفة منفوخ بأي شكل (الآية بتتكتب جوّاه) + أشكال قطيفة صغيرة حواليه + غُرَز.
// كل حاجة بتتغيّر: نوع الوبر، الألوان، شكل الكارت، الزينة، الغُرَز، الخلفية. و«🎲» بيطلّع تركيبات جديدة.
// ثابت (من غير عشوائية بين الفريمات) ومتخزّن، فمابيتقّلش التصدير.

export const V_PILES = {
  velvet: '🪶 قطيفة ناعمة بلمعة',
  fur: '🧸 فرو منفوش',
  teddy: '🐑 تيدي كيرلي (بوكليه)',
  cord: '〰️ قطيفة مضلّعة (كوردروي)',
  towel: '🧺 فوطة (حلقات)',
  felt: '🧶 لبّاد',
};
// [الأساسي، الغامق، الفاتح]
export const V_COLORS = {
  cream: ['#f3ebdf', '#d6c6b0', '#fffaf2'], white: ['#fbfaf7', '#dcd8d2', '#ffffff'], blush: ['#f6dde3', '#dfb1bd', '#fff1f4'],
  rose: ['#e9a9b6', '#c77788', '#f8cfd8'], peach: ['#f7d2bd', '#e0a587', '#ffe8db'], butter: ['#f6e7b0', '#dbc57a', '#fff6d6'],
  mint: ['#d4efe3', '#9fd0ba', '#ecfbf4'], sage: ['#dbe5d3', '#a9bb9b', '#eef4ea'], sky: ['#d8e7f6', '#a4c0e0', '#eef5fd'],
  lavender: ['#e3dcf3', '#b5a6d8', '#f3effc'], lilac: ['#d9c2e6', '#a98abf', '#eee1f5'], mocha: ['#b89a84', '#8a6b57', '#d4bba8'],
  navy: ['#2f3e63', '#1d2742', '#4a5b85'], burgundy: ['#7a2a3a', '#521825', '#9c4556'], emerald: ['#1f6b55', '#12473a', '#358a72'],
  charcoal: ['#3a3a3f', '#232327', '#55555c'],
};
export const V_COLOR_NAMES = {
  cream: 'كريمي', white: 'أبيض', blush: 'بينك فاتح', rose: 'وردي', peach: 'خوخي', butter: 'زبدة', mint: 'نعناعي', sage: 'زيتي فاتح',
  sky: 'سماوي', lavender: 'لافندر', lilac: 'ليلكي', mocha: 'موكا', navy: 'كحلي', burgundy: 'نبيتي', emerald: 'زمردي', charcoal: 'فحمي',
};
export const V_SHAPES = {
  rect: '▭ مستطيل مدوّر', pill: '💊 كبسولة', scallop: '🌸 مستطيل بحواف موج', circle: '⚪ دايرة', oval: '🥚 بيضاوي',
  heart: '🤍 قلب', cloud: '☁️ سحابة', arch: '🕌 قوس محراب', star8: '✴️ نجمة ثمانية', hex: '⬡ مسدّس', bubble: '💬 فقاعة كلام',
};
export const V_DECOS = {
  none: 'من غير', hearts: '🤍 قلوب', stars: '⭐ نجوم', moon: '🌙 هلال ونجوم', flowers: '🌼 ورد', clouds: '☁️ سحاب',
  lanterns: '🏮 فوانيس', bows: '🎀 فيونكات', dots: '⚪ بولكا دوتس', mix: '🎁 مكس',
};
export const V_STITCH = { none: 'من غير', dashed: '┅ غُرز متقطّعة', double: '═ غُرزتين', blanket: '⫶ غُرزة بطانية', cross: '✕ غُرز إكس', pearls: '⚬ خرز' };
export const V_BGS = {
  fabric: '🧶 قماش قطيفة', quilted: '🛋️ تنجيد مكبّس (كابيتونيه)', stripes: '▥ مقلّم', gingham: '▦ كاروهات', plain: '◻️ لون سادة ناعم', photo: '🖼️ خلفيتي (صورة أو فيديو)',
};

// ===== أدوات =====
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lum = hex => { const v = parseInt(hex.slice(1), 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; };
const rgba = (hex, a) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
const pal = k => V_COLORS[k] || V_COLORS.cream;
const newCv = (w, h) => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));

// ===== الأشكال (نقط حوالين المحيط، جوه مستطيل x,y,w,h) =====
const SHAPE_ASPECT = { rect: 0.62, pill: 0.34, scallop: 0.66, circle: 1, oval: 0.74, heart: 0.9, cloud: 0.66, arch: 1.25, star8: 1, hex: 0.88, bubble: 0.64 };
// مكان الكلام جوه الشكل (نسب من المستطيل)
const SHAPE_TEXT = {
  rect: [0.09, 0.13, 0.91, 0.87], pill: [0.11, 0.16, 0.89, 0.84], scallop: [0.12, 0.17, 0.88, 0.83], circle: [0.17, 0.24, 0.83, 0.76],
  oval: [0.14, 0.22, 0.86, 0.78], heart: [0.2, 0.17, 0.8, 0.6], cloud: [0.15, 0.3, 0.85, 0.8], arch: [0.12, 0.32, 0.88, 0.9],
  star8: [0.24, 0.27, 0.76, 0.73], hex: [0.18, 0.2, 0.82, 0.8], bubble: [0.09, 0.12, 0.91, 0.76],
};
function rrectPts(x, y, w, h, r, n = 200) {
  r = Math.min(r, w / 2, h / 2);
  const per = 2 * (w - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r, pts = [];
  for (let i = 0; i < n; i++) {
    let d = i / n * per;
    const L1 = w - 2 * r, L2 = h - 2 * r, A = Math.PI * r / 2;
    if (d < L1) { pts.push([x + r + d, y]); continue; } d -= L1;
    if (d < A) { const a = -Math.PI / 2 + d / r; pts.push([x + w - r + Math.cos(a) * r, y + r + Math.sin(a) * r]); continue; } d -= A;
    if (d < L2) { pts.push([x + w, y + r + d]); continue; } d -= L2;
    if (d < A) { const a = d / r; pts.push([x + w - r + Math.cos(a) * r, y + h - r + Math.sin(a) * r]); continue; } d -= A;
    if (d < L1) { pts.push([x + w - r - d, y + h]); continue; } d -= L1;
    if (d < A) { const a = Math.PI / 2 + d / r; pts.push([x + r + Math.cos(a) * r, y + h - r + Math.sin(a) * r]); continue; } d -= A;
    if (d < L2) { pts.push([x, y + h - r - d]); continue; } d -= L2;
    const a = Math.PI + d / r; pts.push([x + r + Math.cos(a) * r, y + r + Math.sin(a) * r]);
  }
  return pts;
}
const polar = (x, y, w, h, f, n = 240) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, r = f(t); return [x + w / 2 + Math.cos(t) * r * w / 2, y + h / 2 + Math.sin(t) * r * h / 2]; });
export function shapePts(kind, x, y, w, h) {
  const m = Math.min(w, h);
  switch (kind) {
    case 'pill': return rrectPts(x, y, w, h, h / 2);
    case 'circle': case 'oval': return polar(x, y, w, h, () => 1);
    case 'heart': return Array.from({ length: 240 }, (_, i) => { const t = i / 240 * Math.PI * 2;
      const hx = 16 * Math.sin(t) ** 3, hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      return [x + w / 2 + hx / 34 * w, y + h * 0.42 + hy / 31 * h]; });
    case 'cloud': return polar(x, y, w, h, t => { const top = Math.sin(t) < 0.15; return 0.88 + (top ? 0.12 * Math.abs(Math.sin(t * 3.5)) : 0.04 * Math.abs(Math.sin(t * 6))); });
    case 'scallop': { const base = rrectPts(x + m * 0.04, y + m * 0.04, w - m * 0.08, h - m * 0.08, m * 0.1, 320), n = base.length, k = Math.round((2 * (w + h)) / (m * 0.16));
      return base.map(([px, py], i) => { const [ax, ay] = base[(i + n - 1) % n], [bx, by] = base[(i + 1) % n], tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty) || 1, b = Math.abs(Math.sin(i / n * Math.PI * k)) * m * 0.04;
        return [px + ty / l * b, py - tx / l * b]; }); }
    case 'arch': { // قوس محراب: جوانب مستقيمة وراس مدبّبة سنة
      const r = w / 2, spring = y + Math.min(h * 0.45, r * 1.15), rb = m * 0.06, pts = [], n = 120, seg = 40;
      for (let i = 0; i <= n; i++) { const a = Math.PI + i / n * Math.PI, sa = Math.max(0, -Math.sin(a)); pts.push([x + r + Math.cos(a) * r, spring - (spring - y) * Math.pow(sa, 0.8)]); }
      for (let i = 1; i <= seg; i++) pts.push([x + w, spring + (y + h - rb - spring) * i / seg]);
      for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push([x + w - rb + Math.cos(a) * rb, y + h - rb + Math.sin(a) * rb]); }
      for (let i = 1; i <= seg; i++) pts.push([x + w - rb - (w - 2 * rb) * i / seg, y + h]);
      for (let i = 1; i <= 10; i++) { const a = Math.PI / 2 + i / 10 * Math.PI / 2; pts.push([x + rb + Math.cos(a) * rb, y + h - rb + Math.sin(a) * rb]); }
      for (let i = 1; i < seg; i++) pts.push([x, y + h - rb - (y + h - rb - spring) * i / seg]);
      return pts; }
    case 'star8': { // نجمة ثمانية (زي ربع الحزب) بأطراف مدوّرة
      let q = Array.from({ length: 16 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 0.8 : 1; return [x + w / 2 + Math.cos(t) * r * w / 2, y + h / 2 + Math.sin(t) * r * h / 2]; });
      for (let it = 0; it < 4; it++) q = q.flatMap(([ax, ay], i) => { const [bx, by] = q[(i + 1) % q.length]; return [[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]]; });
      return q; }
    case 'hex': return polar(x, y, w, h, t => { const s = Math.PI / 3, a = ((t + Math.PI / 6) % s + s) % s - s / 2; return Math.cos(Math.PI / 6) / Math.cos(a) * 0.95; }, 240);
    case 'bubble': { // فقاعة كلام بديل مثلث تحت على الشمال
      const bh = h * 0.84, body = rrectPts(x, y, w, bh, m * 0.16, 240), L = x + w * 0.16, R = x + w * 0.34, out = [];
      let put = false;
      for (const p of body) {
        const onTail = p[1] >= y + bh - 0.5 && p[0] > L && p[0] < R;
        if (onTail) { if (!put) { out.push([R, y + bh], [x + w * 0.14, y + h], [L, y + bh]); put = true; } continue; }
        out.push(p);
      }
      return out; }
    default: return rrectPts(x, y, w, h, m * 0.14);
  }
}
const toPath = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
const bbox = pts => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
// العمود الخارجي لكل نقطة
function normals(pts) {
  let area = 0; for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length]; area += a * d - c * b; }
  const s = area > 0 ? 1 : -1, n = pts.length;
  return pts.map((_, i) => { const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n], tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty) || 1; return [s * ty / l, -s * tx / l]; });
}
const PILE_EDGE = { velvet: 0.35, fur: 1.25, teddy: 0.7, cord: 0.4, towel: 0.55, felt: 0.45 };

// ===== ملمس الوبر جوه منطقة =====
function pileTexture(ctx, b, P, pile, u, seed, density = 1) {
  const [base, deep, light] = P, A = b.w * b.h, cap = 16000;
  ctx.save(); ctx.lineCap = 'round';
  if (pile === 'velvet') {
    // لمعة القطيفة: بقع نور وضل كبيرة ناعمة (crushed velvet)
    for (let i = 0; i < 7; i++) {
      const cx = b.x + hash(seed + i) * b.w, cy = b.y + hash(seed + i * 1.7) * b.h, r = (0.25 + hash(seed + i * 2.3) * 0.45) * Math.max(b.w, b.h);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r), light_ = i % 2 === 0;
      g.addColorStop(0, light_ ? rgba(light, 0.45) : rgba(deep, 0.3)); g.addColorStop(1, light_ ? rgba(light, 0) : rgba(deep, 0));
      ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    const n = Math.min(cap, A / (14 * u * u) * density);
    ctx.fillStyle = rgba(deep, 0.16); for (let i = 0; i < n; i++) ctx.fillRect(b.x + hash(seed + i * 0.37) * b.w, b.y + hash(seed + i * 0.91) * b.h, u, u);
  } else if (pile === 'cord') {
    const step = 10 * u;
    for (let x = b.x - step; x < b.x + b.w + step; x += step) {
      const g = ctx.createLinearGradient(x, 0, x + step, 0);
      g.addColorStop(0, rgba(deep, 0.35)); g.addColorStop(0.45, rgba(light, 0.4)); g.addColorStop(1, rgba(deep, 0.35));
      ctx.fillStyle = g; ctx.fillRect(x, b.y, step, b.h);
    }
    const n = Math.min(cap, A / (40 * u * u) * density);
    ctx.strokeStyle = rgba(light, 0.35); ctx.lineWidth = u; ctx.beginPath();
    for (let i = 0; i < n; i++) { const px = b.x + hash(seed + i * 0.5) * b.w, py = b.y + hash(seed + i * 1.3) * b.h; ctx.moveTo(px, py); ctx.lineTo(px + (hash(i) - 0.5) * 2 * u, py + 3 * u); }
    ctx.stroke();
  } else if (pile === 'teddy' || pile === 'towel') {
    const n = Math.min(cap, A / ((pile === 'teddy' ? 34 : 26) * u * u) * density);
    for (const [col, al, k] of [[deep, 0.45, 0], [light, 0.7, 0.5]]) {
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = (pile === 'teddy' ? 1.6 : 1.2) * u; ctx.beginPath();
      for (let i = 0; i < n / 2; i++) {
        const s = seed + i * 2 + k, px = b.x + hash(s) * b.w, py = b.y + hash(s + 0.3) * b.h, r = (pile === 'teddy' ? 2 + hash(s + 0.6) * 2.6 : 1.6 + hash(s + 0.6)) * u, a0 = hash(s + 0.9) * 6.28;
        ctx.moveTo(px + Math.cos(a0) * r, py + Math.sin(a0) * r); ctx.arc(px, py, r, a0, a0 + (pile === 'teddy' ? 4.2 : 6.28));
      }
      ctx.stroke();
    }
  } else { // fur + felt
    const fur = pile === 'fur', n = Math.min(cap, A / ((fur ? 30 : 22) * u * u) * density);
    for (const [col, al, k] of [[deep, fur ? 0.4 : 0.25, 0], [light, fur ? 0.6 : 0.35, 0.5]]) {
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = (fur ? 1.15 : 0.9) * u; ctx.beginPath();
      for (let i = 0; i < n / 2; i++) {
        const s = seed + i * 2 + k, px = b.x + hash(s) * b.w, py = b.y + hash(s + 0.31) * b.h, a = hash(s + 0.77) * 6.28, l = (fur ? 2.5 + hash(s + 0.9) * 5 : 1 + hash(s + 0.9) * 2) * u;
        ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ===== شكل قطيفة منفوخ =====
function plushShape(ctx, pts, P, pile, u, { seed = 1, stitch = 'none', shadow = 1, edge = 1 } = {}) {
  const path = toPath(pts), b = bbox(pts), m = Math.min(b.w, b.h), [base, deep, light] = P;
  ctx.save();
  // ضل تحت الشكل
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = m * 0.09 * shadow; ctx.shadowOffsetY = m * 0.035 * shadow; }
  ctx.fillStyle = base; ctx.fill(path);
  ctx.shadowColor = 'transparent';
  ctx.save(); ctx.clip(path);
  const lg = ctx.createLinearGradient(b.x, b.y, b.x + b.w * 0.4, b.y + b.h);
  lg.addColorStop(0, rgba(light, 0.75)); lg.addColorStop(0.5, rgba(base, 0)); lg.addColorStop(1, rgba(deep, 0.45));
  ctx.fillStyle = lg; ctx.fillRect(b.x, b.y, b.w, b.h);
  pileTexture(ctx, b, P, pile, u, seed);
  // نفخة: ضل جوه الأطراف (تحت ويمين) ونور (فوق وشمال)
  const outer = new Path2D(); outer.rect(b.x - m, b.y - m, b.w + 2 * m, b.h + 2 * m); outer.addPath(path);
  for (const [col, ox, oy] of [[rgba(deep, 0.85), -0.05, -0.06], [rgba(light, 0.9), 0.04, 0.05]]) {
    ctx.shadowColor = col; ctx.shadowBlur = m * 0.12; ctx.shadowOffsetX = ox * m; ctx.shadowOffsetY = oy * m;
    ctx.fillStyle = '#000'; ctx.fill(outer, 'evenodd');
  }
  ctx.restore();
  // شعيرات الأطراف طالعة لبرّه
  const N = normals(pts), fl = PILE_EDGE[pile] * edge * 10 * u;
  if (fl > 0.5) {
    ctx.lineCap = 'round';
    for (const [col, al, k] of [[deep, 0.5, 0], [base, 0.95, 1], [light, 0.6, 2]]) {
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = 1.2 * u; ctx.beginPath();
      const step = Math.max(1, Math.round(pts.length / (b.w + b.h) / (2 / (2.4 * u)) )) || 1;
      for (let i = 0; i < pts.length; i += 1) {
        if (hash(seed + i * 3.1 + k) > 0.85) continue;
        const [px, py] = pts[i], [nx, ny] = N[i], a = Math.atan2(ny, nx) + (hash(seed + i + k * 7) - 0.5) * 1.2, l = fl * (0.35 + hash(seed + i * 1.9 + k) * 0.9);
        for (let j = 0; j < 2; j++) { const tj = j * 0.5, qx = px + (pts[(i + 1) % pts.length][0] - px) * tj, qy = py + (pts[(i + 1) % pts.length][1] - py) * tj;
          const sx = qx - nx * 2.5 * u, sy = qy - ny * 2.5 * u, aj = a + (hash(i * 9 + j + k) - 0.5) * 0.5; ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(aj) * l, sy + Math.sin(aj) * l); }
      }
      void step; ctx.stroke();
    }
  }
  // الغُرَز
  if (stitch && stitch !== 'none') {
    const inset = Math.max(6 * u, m * 0.055), thread = lum(base) > 0.6 ? rgba(deep, 0.95) : rgba(light, 0.9);
    const ip = pts.map(([x, y], i) => [x - N[i][0] * inset, y - N[i][1] * inset]);
    ctx.save(); ctx.clip(path); ctx.strokeStyle = thread; ctx.fillStyle = thread; ctx.lineWidth = Math.max(1.5, 2.3 * u); ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 1.5 * u; ctx.shadowOffsetY = u;
    const line = q => { ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke(); };
    if (stitch === 'dashed' || stitch === 'double') {
      ctx.setLineDash([7 * u, 5 * u]); line(ip);
      if (stitch === 'double') line(pts.map(([x, y], i) => [x - N[i][0] * inset * 1.8, y - N[i][1] * inset * 1.8]));
      ctx.setLineDash([]);
    } else {
      let acc = 0, last = ip[0]; const gap = stitch === 'pearls' ? 12 * u : 11 * u;
      for (let i = 1; i <= ip.length; i++) {
        const p = ip[i % ip.length]; acc += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p;
        if (acc < gap) continue; acc = 0;
        const [nx, ny] = N[i % ip.length], s = 4 * u;
        if (stitch === 'blanket') { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + nx * inset * 1.05, p[1] + ny * inset * 1.05); ctx.stroke(); }
        else if (stitch === 'cross') { ctx.beginPath(); ctx.moveTo(p[0] - s, p[1] - s); ctx.lineTo(p[0] + s, p[1] + s); ctx.moveTo(p[0] + s, p[1] - s); ctx.lineTo(p[0] - s, p[1] + s); ctx.stroke(); }
        else { const g = ctx.createRadialGradient(p[0] - s * 0.4, p[1] - s * 0.4, 0, p[0], p[1], s * 1.1); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9d2c7'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], s * 0.9, 0, 6.28); ctx.fill(); }
      }
      if (stitch === 'blanket') line(ip);
    }
    ctx.restore();
  }
  ctx.restore();
}

// ===== الزينة (أشكال قطيفة صغيرة) =====
function decoPts(kind, cx, cy, s, rot) {
  let pts;
  const R = (px, py) => { const dx = px - cx, dy = py - cy; return [cx + dx * Math.cos(rot) - dy * Math.sin(rot), cy + dx * Math.sin(rot) + dy * Math.cos(rot)]; };
  if (kind === 'heart') pts = shapePts('heart', cx - s / 2, cy - s * 0.48, s, s * 0.9);
  else if (kind === 'star') { // نجمة خماسية تخينة بأطراف مدوّرة (Chaikin)
    let q = Array.from({ length: 10 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / 5, r = s / 2 * (i % 2 ? 0.5 : 1); return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
    for (let it = 0; it < 4; it++) q = q.flatMap(([ax, ay], i) => { const [bx, by] = q[(i + 1) % q.length]; return [[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]]; });
    pts = q; }
  else if (kind === 'moon') { pts = []; const r = s / 2; for (let i = 0; i <= 90; i++) { const a = Math.PI * 0.32 + i / 90 * Math.PI * 1.36; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    for (let i = 90; i >= 0; i--) { const a = Math.PI * 0.42 + i / 90 * Math.PI * 1.16; pts.push([cx + r * 0.38 + Math.cos(a) * r * 0.78, cy - r * 0.05 + Math.sin(a) * r * 0.78]); } }
  else if (kind === 'flower') pts = Array.from({ length: 220 }, (_, i) => { const t = i / 220 * Math.PI * 2, r = s / 2 * (0.62 + 0.38 * Math.abs(Math.cos(2.5 * t))); return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
  else if (kind === 'cloud') pts = Array.from({ length: 220 }, (_, i) => { const t = i / 220 * Math.PI * 2, top = Math.sin(t) < 0.2, r = 0.78 + (top ? 0.24 * Math.abs(Math.sin(t * 2.5)) : 0.02); return [cx + Math.cos(t) * r * s * 0.6, cy + Math.sin(t) * r * s * 0.42]; });
  else if (kind === 'lantern') { pts = rrectPts(cx - s * 0.3, cy - s * 0.36, s * 0.6, s * 0.78, s * 0.22, 140); }
  else if (kind === 'bow') pts = Array.from({ length: 220 }, (_, i) => { const t = i / 220 * Math.PI * 2, r = s / 2 * (0.25 + 0.75 * Math.pow(Math.abs(Math.cos(t)), 0.7)); return [cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.75]; });
  else pts = polar(cx - s / 2, cy - s / 2, s, s, () => 1, 120); // dot
  return rot ? pts.map(([x, y]) => R(x, y)) : pts;
}
const DECO_KINDS = { hearts: ['heart'], stars: ['star'], moon: ['moon', 'star', 'star'], flowers: ['flower'], clouds: ['cloud'], lanterns: ['lantern', 'star'], bows: ['bow', 'heart'], dots: ['dot'], mix: ['heart', 'star', 'moon', 'flower', 'cloud', 'bow'] };
function drawDecos(ctx, W, H, card, st, u) {
  const kinds = DECO_KINDS[st.vDeco]; if (!kinds) return;
  const P = pal(st.vDecoColor || 'rose'), pile = st.vPile === 'cord' ? 'velvet' : st.vPile || 'fur', seed = (Number(st.vSeed) || 1) * 13.7;
  const spots = [], tries = 160, want = st.vDeco === 'dots' ? 16 : 9, m = Math.min(W, H);
  for (let i = 0; i < tries && spots.length < want; i++) {
    const s = m * (st.vDeco === 'dots' ? 0.045 + hash(seed + i) * 0.04 : 0.09 + hash(seed + i) * 0.08);
    const x = s * 0.6 + hash(seed + i * 2.1) * (W - s * 1.2), y = s * 0.6 + hash(seed + i * 3.7) * (H - s * 1.2);
    const pad = s * 0.65;
    if (x > card.x - pad && x < card.x + card.w + pad && y > card.y - pad && y < card.y + card.h + pad) continue;
    if (spots.some(p => Math.hypot(p.x - x, p.y - y) < (p.s + s) * 0.62)) continue;
    spots.push({ x, y, s, k: kinds[i % kinds.length], rot: (hash(seed + i * 5.3) - 0.5) * 0.7 });
  }
  for (const [i, p] of spots.entries()) {
    const cP = p.k === 'star' && st.vDeco === 'moon' ? pal('butter') : p.k === 'lantern' && i % 2 ? pal('butter') : P;
    if (p.k === 'lantern') { ctx.save(); ctx.strokeStyle = rgba(cP[1], 0.8); ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(p.x, 0); ctx.lineTo(p.x, p.y - p.s * 0.5); ctx.stroke(); ctx.restore();
      plushShape(ctx, rrectPts(p.x - p.s * 0.22, p.y - p.s * 0.52, p.s * 0.44, p.s * 0.16, p.s * 0.05, 80), pal('mocha'), 'velvet', u, { seed: i, shadow: 0.6, edge: 0.4 }); }
    plushShape(ctx, decoPts(p.k, p.x, p.y, p.s, p.rot), cP, pile, u * 0.8, { seed: seed + i * 31, shadow: 0.8, edge: 0.8, stitch: p.s > m * 0.12 && st.vStitch !== 'none' ? 'dashed' : 'none' });
  }
}

// ===== الخلفية =====
function drawBg(ctx, W, H, st, u) {
  const P = pal(st.vBgColor || 'blush'), [base, deep, light] = P, kind = st.vBg || 'fabric', seed = 7 + (Number(st.vSeed) || 1);
  ctx.save();
  const g = ctx.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.45, Math.hypot(W, H) * 0.7);
  g.addColorStop(0, light); g.addColorStop(0.55, base); g.addColorStop(1, deep);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const all = { x: 0, y: 0, w: W, h: H };
  if (kind === 'quilted') {
    const s = Math.min(W, H) * 0.2;
    for (let yy = -s; yy < H + s; yy += s / 2) for (let xx = -s + ((Math.round(yy / (s / 2)) % 2) ? s / 2 : 0); xx < W + s; xx += s) {
      const rg = ctx.createRadialGradient(xx - s * 0.1, yy - s * 0.12, 0, xx, yy, s * 0.62);
      rg.addColorStop(0, rgba(light, 0.75)); rg.addColorStop(0.6, rgba(base, 0)); rg.addColorStop(1, rgba(deep, 0.6));
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(xx, yy - s / 2); ctx.lineTo(xx + s / 2, yy); ctx.lineTo(xx, yy + s / 2); ctx.lineTo(xx - s / 2, yy); ctx.closePath(); ctx.fill();
    }
    pileTexture(ctx, all, P, 'velvet', u, seed, 0.6);
    ctx.strokeStyle = rgba(deep, 0.35); ctx.lineWidth = 2 * u;
    for (let yy = -s; yy < H + s; yy += s / 2) for (let xx = -s + ((Math.round(yy / (s / 2)) % 2) ? s / 2 : 0); xx < W + s; xx += s) {
      const bg2 = ctx.createRadialGradient(xx - 2 * u, yy - 2 * u, 0, xx, yy, s * 0.06); bg2.addColorStop(0, light); bg2.addColorStop(1, deep);
      ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(xx, yy + s / 2, s * 0.045, 0, 6.28); ctx.fill();
    }
  } else if (kind === 'stripes' || kind === 'gingham') {
    const s = Math.min(W, H) * 0.09;
    ctx.fillStyle = rgba(light, kind === 'gingham' ? 0.45 : 0.55);
    for (let x = 0; x < W; x += s * 2) ctx.fillRect(x, 0, s, H);
    if (kind === 'gingham') for (let y = 0; y < H; y += s * 2) ctx.fillRect(0, y, W, s);
    pileTexture(ctx, all, P, st.vPile === 'cord' ? 'cord' : 'felt', u, seed, 0.7);
  } else if (kind === 'fabric') pileTexture(ctx, all, P, st.vPile || 'velvet', u, seed, 0.8);
  // فينيت خفيف
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.18)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ===== الهندسة: مكان الكارت ومكان الكلام =====
export function velvetGeom(W, H, st) {
  const shape = st.vShape || 'rect', asp = SHAPE_ASPECT[shape] || 0.62, m = Math.min(W, H);
  const k = Math.max(0.4, Math.min(0.98, (Number(st.vSize) || 84) / 100));
  let w = W * k, h = w * asp;
  if (h > H * 0.78) { h = H * 0.78; w = h / asp; }
  if (shape === 'circle' || shape === 'star8') { w = h = Math.min(W * k, H * 0.7); }
  const cy = H * Math.max(0.25, Math.min(0.75, (Number(st.vY) || 50) / 100));
  const x = (W - w) / 2, y = Math.max(m * 0.04, Math.min(H - h - m * 0.04, cy - h / 2));
  const t = SHAPE_TEXT[shape] || SHAPE_TEXT.rect;
  return { card: { x, y, w, h }, text: { x: x + w * t[0], y: y + h * t[1], w: w * (t[2] - t[0]), h: h * (t[3] - t[1]) } };
}
// صندوق الكلام كنِسَب (للـ textZone 'box')
export function velvetZone(W, H, st) { const { text: b } = velvetGeom(W, H, st); return { x0: b.x / W, y0: b.y / H, x1: (b.x + b.w) / W, y1: (b.y + b.h) / H }; }
export const velvetCardLum = st => lum(pal(st.vColor || 'cream')[0]);
export const velvetInk = st => (lum(pal(st.vColor || 'cream')[0]) > 0.55 ? { textColor: '#3a2a22', subColor: '#5a463b', accent: '#8a5a4a' } : { textColor: '#fff7ec', subColor: '#f2e6d8', accent: '#f3d9a4' });

// ===== الرسم =====
const KEYS = ['vPile', 'vColor', 'vBg', 'vBgColor', 'vShape', 'vDeco', 'vDecoColor', 'vStitch', 'vSize', 'vY', 'vSeed'];
const cache = new Map();
function layer(W, H, st, withBg) {
  const key = [W, H, withBg ? 1 : 0, ...KEYS.map(k => st[k])].join('|');
  let c = cache.get(key);
  if (c) return c;
  c = newCv(W, H);
  const g = c.getContext('2d'), u = Math.min(W, H) / 1080;
  if (withBg) drawBg(g, W, H, st, u);
  const { card } = velvetGeom(W, H, st);
  drawDecos(g, W, H, card, st, u);
  plushShape(g, shapePts(st.vShape || 'rect', card.x, card.y, card.w, card.h), pal(st.vColor || 'cream'), st.vPile || 'velvet', u, { seed: 3 + (Number(st.vSeed) || 1), stitch: st.vStitch || 'dashed', shadow: 1.2 });
  cache.set(key, c);
  if (cache.size > 8) cache.delete(cache.keys().next().value);
  return c;
}
// photo: الخلفية الأصلية اترسمت قبلها، وإحنا بنحط الكارت والزينة فوقها
export function drawVelvet(ctx, W, H, st) {
  W = Math.round(W); H = Math.round(H);
  ctx.drawImage(layer(W, H, st, st.vBg !== 'photo'), 0, 0);
}
export const velvetOn = st => !!st?.velvet;

// 🎲 تركيبة عشوائية متناسقة (ألوان متقاربة أو متكاملة)
const PAIRS = [['cream', 'blush'], ['white', 'sage'], ['blush', 'rose'], ['cream', 'mocha'], ['white', 'sky'], ['lavender', 'lilac'], ['butter', 'mint'], ['peach', 'cream'], ['mint', 'sage'], ['cream', 'navy'], ['blush', 'burgundy'], ['white', 'emerald'], ['sky', 'navy'], ['cream', 'charcoal'], ['peach', 'rose'], ['white', 'lavender']];
export function randomVelvet(seed) {
  const r = i => hash(seed * 9.17 + i * 3.3), pick = (o, i) => { const k = Object.keys(o); return k[Math.floor(r(i) * k.length)]; };
  const [card, bg] = PAIRS[Math.floor(r(1) * PAIRS.length)];
  const deco = pick(V_DECOS, 5);
  return {
    vPile: pick(V_PILES, 2), vColor: card, vBgColor: bg, vBg: ['fabric', 'quilted', 'stripes', 'gingham', 'plain', 'fabric'][Math.floor(r(3) * 6)],
    vShape: pick(V_SHAPES, 4), vDeco: deco === 'none' ? 'hearts' : deco, vDecoColor: ['rose', 'butter', 'sky', 'mint', 'lavender', 'peach', 'white'][Math.floor(r(6) * 7)],
    vStitch: pick(V_STITCH, 7), vSize: 78 + Math.round(r(8) * 14), vY: 46 + Math.round(r(9) * 8), vSeed: 1 + Math.floor(r(10) * 999),
  };
}
