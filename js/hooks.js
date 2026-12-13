// 🐜 هوك أول الفيديو: حاجة صغيرة "حقيقية" على الشاشة في أول ٢–٤ ثواني تخلّي اللي بيقلّب يقف ويحط صباعه:
// نمل بيعدّي الشاشة من ركن لركن، نحلة، دعسوقة، عنكبوت نازل بخيط، شعرة على الشاشة، نقط مية، ركن بيتحرق، شرخ في الإزاز.
// كله مرسوم بالكود ومتحرك، ومقاسه قريب من الحقيقي على الموبايل (ده اللي بيخدع العين).
// 💡 نملة/نحلة/عنكبوت: ممكن تربطها بسورة النمل/النحل/العنكبوت.

export const HOOKS = {
  '': 'من غير هوك',
  ants: '🐜 نمل بيعدّي الشاشة (من تحت يمين لفوق شمال)',
  ant1: '🐜 نملة واحدة بتعدّي الشاشة',
  bee: '🐝 نحلة ماشية وبتهز جناحاتها',
  ladybug: '🐞 دعسوقة',
  spider: '🕷️ عنكبوت نازل بخيط',
  hair: '〰️ شعرة على الشاشة',
  drops: '💧 نقط مية على الإزاز',
  burn: '🔥 ركن الشاشة بيتحرق',
  crack: '💥 شرخ في الشاشة',
};

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => x * x * (3 - 2 * x);
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// ضوضاء ناعمة (عشان المشي يبقى طبيعي مش خط مستقيم)
const wob = (t, k) => Math.sin(t * 1.3 + k) * 0.6 + Math.sin(t * 2.7 + k * 2.1) * 0.3 + Math.sin(t * 5.1 + k * 0.7) * 0.1;

// ===== الحشرات (متجهة ناحية +x) =====
function legs(g, s, ph, pairs, len, col, lw) {
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  pairs.forEach((px, i) => {
    for (const side of [-1, 1]) {
      // مشية ثلاثية: الرجل الأولى والتالتة من جنب + التانية من الجنب التاني بيتحركوا مع بعض
      const sw = Math.sin(ph + (i % 2 ? Math.PI : 0) + (side > 0 ? Math.PI : 0)) * 0.42;
      const base = (i - 1) * 0.65 + sw;
      const kx = px * s + Math.sin(base) * len * 0.5 * s, ky = side * len * 0.55 * s;
      const fx = kx + Math.sin(base + (i - 1) * 0.3) * len * 0.55 * s, fy = side * len * s * 1.05;
      g.beginPath(); g.moveTo(px * s, side * 0.03 * s); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    }
  });
}
// على الخلفيات الغامقة الحشرة السودا بتختفي: بنحط هالة فاتحة خفيفة وراها (زي لمعة إزاز الشاشة)
let LIGHT_HALO = false;
function halo(g, s) { if (!LIGHT_HALO) return; g.save(); const r = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.75); r.addColorStop(0, 'rgba(255,255,255,.38)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, s * 0.75, 0, Math.PI * 2); g.fill(); g.restore(); }
function shadowOn(g, s) { halo(g, s); g.shadowColor = LIGHT_HALO ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.45)'; g.shadowBlur = s * 0.1; g.shadowOffsetX = s * 0.06; g.shadowOffsetY = s * 0.08; }
function shadowOff(g) { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = g.shadowOffsetY = 0; }

function ant(g, x, y, a, s, ph) {
  g.save(); g.translate(x, y); g.rotate(a);
  shadowOn(g, s);
  legs(g, s, ph, [-0.06, 0.02, 0.1], 0.32, '#1b0f07', Math.max(1, s * 0.035));
  const body = (cx, rx, ry) => { g.beginPath(); g.ellipse(cx * s, 0, rx * s, ry * s, 0, 0, Math.PI * 2); g.fill(); };
  g.fillStyle = '#160b05';
  body(-0.33, 0.24, 0.16); body(-0.12, 0.05, 0.04); body(0.03, 0.13, 0.07); body(0.25, 0.11, 0.1);
  shadowOff(g);
  // لمعة
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(-0.36 * s, -0.06 * s, 0.09 * s, 0.035 * s, -0.2, 0, Math.PI * 2); g.fill();
  // قرون الاستشعار
  g.strokeStyle = '#1b0f07'; g.lineWidth = Math.max(1, s * 0.025);
  for (const side of [-1, 1]) { const w = Math.sin(ph * 1.7 + side) * 0.08; g.beginPath(); g.moveTo(0.32 * s, side * 0.04 * s); g.lineTo(0.45 * s, side * (0.14 + w) * s); g.lineTo(0.6 * s, side * (0.1 + w * 1.5) * s); g.stroke(); }
  g.restore();
}

function bee(g, x, y, a, s, ph, buzz) {
  g.save(); g.translate(x, y); g.rotate(a);
  shadowOn(g, s);
  legs(g, s, ph, [-0.08, 0.02, 0.1], 0.26, '#2a1a08', Math.max(1, s * 0.03));
  // البطن بخطوط
  g.fillStyle = '#e8a91c'; g.beginPath(); g.ellipse(-0.22 * s, 0, 0.3 * s, 0.19 * s, 0, 0, Math.PI * 2); g.fill();
  shadowOff(g);
  g.save(); g.beginPath(); g.ellipse(-0.22 * s, 0, 0.3 * s, 0.19 * s, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#1a1206'; for (const cx of [-0.42, -0.26, -0.1]) g.fillRect((cx - 0.04) * s, -0.2 * s, 0.07 * s, 0.4 * s);
  g.restore();
  g.fillStyle = '#3a2a10'; g.beginPath(); g.ellipse(0.1 * s, 0, 0.13 * s, 0.12 * s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c8901a'; g.beginPath(); g.ellipse(0.1 * s, 0, 0.1 * s, 0.09 * s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#140d05'; g.beginPath(); g.ellipse(0.29 * s, 0, 0.09 * s, 0.1 * s, 0, 0, Math.PI * 2); g.fill();
  // الجناحات: بتترعش لما بتطير/بتزن
  const f = buzz ? Math.sin(ph * 9) * 0.35 : 0.05;
  for (const side of [-1, 1]) {
    g.save(); g.translate(0.05 * s, side * 0.05 * s); g.rotate(side * (2.5 + f));
    g.fillStyle = buzz ? 'rgba(230,240,255,.35)' : 'rgba(230,240,255,.55)'; g.strokeStyle = 'rgba(80,90,110,.5)'; g.lineWidth = Math.max(1, s * 0.01);
    g.beginPath(); g.ellipse(0.22 * s, 0, 0.24 * s, 0.1 * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
  g.strokeStyle = '#140d05'; g.lineWidth = Math.max(1, s * 0.02);
  for (const side of [-1, 1]) { g.beginPath(); g.moveTo(0.35 * s, side * 0.04 * s); g.quadraticCurveTo(0.45 * s, side * 0.1 * s, 0.5 * s, side * 0.16 * s); g.stroke(); }
  g.restore();
}

function ladybug(g, x, y, a, s, ph) {
  g.save(); g.translate(x, y); g.rotate(a);
  shadowOn(g, s);
  legs(g, s, ph, [-0.08, 0.02, 0.12], 0.3, '#111', Math.max(1, s * 0.03));
  g.fillStyle = '#111'; g.beginPath(); g.ellipse(0.27 * s, 0, 0.12 * s, 0.15 * s, 0, 0, Math.PI * 2); g.fill();
  const gr = g.createRadialGradient(-0.1 * s, -0.1 * s, s * 0.02, 0, 0, s * 0.36);
  gr.addColorStop(0, '#ff5a3c'); gr.addColorStop(1, '#a8100a');
  g.fillStyle = gr; g.beginPath(); g.ellipse(-0.03 * s, 0, 0.32 * s, 0.28 * s, 0, 0, Math.PI * 2); g.fill();
  shadowOff(g);
  g.strokeStyle = '#111'; g.lineWidth = Math.max(1, s * 0.02); g.beginPath(); g.moveTo(0.28 * s, 0); g.lineTo(-0.35 * s, 0); g.stroke();
  g.fillStyle = '#111';
  for (const [px, py, r] of [[0.08, 0.13, 0.06], [0.08, -0.13, 0.06], [-0.12, 0.17, 0.05], [-0.12, -0.17, 0.05], [-0.22, 0.06, 0.045], [-0.22, -0.06, 0.045]]) { g.beginPath(); g.arc(px * s, py * s, r * s, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-0.05 * s, -0.12 * s, 0.1 * s, 0.04 * s, -0.4, 0, Math.PI * 2); g.fill();
  g.restore();
}

function spider(g, x, y, s, ph) {
  g.save(); g.translate(x, y);
  g.strokeStyle = 'rgba(240,240,240,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s * 0.2); g.lineTo(0, -y); g.stroke();
  shadowOn(g, s);
  g.strokeStyle = '#120d0a'; g.lineWidth = Math.max(1, s * 0.03); g.lineCap = 'round';
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
    const w = Math.sin(ph * 2 + i + side) * 0.12, a = (-0.9 + i * 0.55 + w) * side;
    const kx = side * Math.cos(a * side) * 0.32 * s, ky = Math.sin(a * side) * 0.32 * s - 0.08 * s;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(kx, ky); g.lineTo(kx * 1.55, ky + 0.25 * s); g.stroke();
  }
  g.fillStyle = '#140e0b'; g.beginPath(); g.ellipse(0, 0.12 * s, 0.17 * s, 0.2 * s, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(0, -0.08 * s, 0.1 * s, 0, Math.PI * 2); g.fill();
  shadowOff(g);
  g.restore();
}

// ===== باقي الهوكات =====
function hair(g, W, H, t, u) {
  const r = rng(3), pts = [];
  let x = W * 0.3, y = H * 0.3, a = 0.9;
  for (let i = 0; i < 70; i++) { a += Math.sin(i * 0.31 + 1) * 0.22 + (r() - 0.5) * 0.15; x += Math.cos(a) * u * 0.009; y += Math.sin(a) * u * 0.009; pts.push([x, y]); }
  const br = Math.sin(t * 2.2) * u * 0.002;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = u * 0.004; g.beginPath();
  pts.forEach(([px, py], i) => (i ? g.lineTo(px + 3, py + 4 + br) : g.moveTo(px + 3, py + 4))); g.stroke();
  g.strokeStyle = '#1d140e'; g.lineWidth = u * 0.0026; g.beginPath();
  pts.forEach(([px, py], i) => { const w = Math.sin(i * 0.4 + t * 3) * br * (i / 70); i ? g.lineTo(px + w, py + w) : g.moveTo(px, py); }); g.stroke();
  // ذرات تراب صغيرة
  const d = rng(9); g.fillStyle = 'rgba(30,25,20,.55)';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(W * (0.15 + d() * 0.7), H * (0.2 + d() * 0.6), u * (0.002 + d() * 0.003), 0, Math.PI * 2); g.fill(); }
  g.restore();
}

function drops(g, W, H, t, u) {
  const r = rng(21);
  for (let i = 0; i < 9; i++) {
    const x = W * (0.1 + r() * 0.8), y0 = H * (0.08 + r() * 0.6), rad = u * (0.012 + r() * 0.03);
    const slide = r() < 0.4 ? ease(clamp((t - r() * 1.2) / 2.5)) * H * (0.08 + r() * 0.15) : 0;
    const y = y0 + slide;
    if (slide > 2) { // أثر المية وهي بتنزل
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = rad * 0.7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x + Math.sin(i) * 2, y - rad * 0.5); g.stroke();
    }
    const gr = g.createRadialGradient(x - rad * 0.3, y - rad * 0.35, rad * 0.1, x, y, rad);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,.08)'); gr.addColorStop(0.85, 'rgba(0,0,0,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.3)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 1.08, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x - rad * 0.35, y - rad * 0.4, rad * 0.2, rad * 0.12, -0.6, 0, Math.PI * 2); g.fill();
  }
}

function burn(g, W, H, t, secs, u) {
  const grow = ease(clamp(t / (secs * 0.75)));
  const R = u * 0.62 * grow + u * 0.02, cx = W, cy = 0;
  const edge = (a, k) => R * (1 + 0.16 * Math.sin(a * 7 + 1.3) + 0.08 * Math.sin(a * 17 + t * 1.5) + 0.05 * Math.sin(a * 31 - t * 2)) * k;
  const path = k => { const p = new Path2D(); p.moveTo(cx, cy); for (let i = 0; i <= 60; i++) { const a = Math.PI / 2 + (i / 60) * Math.PI / 2; const r = edge(a, k); p.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } p.closePath(); return p; };
  g.save();
  g.fillStyle = 'rgba(70,35,8,.55)'; g.fill(path(1.16)); // اسمرار حوالين الحرق
  g.fillStyle = 'rgba(40,18,4,.6)'; g.fill(path(1.07));
  g.fillStyle = '#070504'; g.fill(path(1));
  // الحافة المولعة
  g.strokeStyle = `rgba(255,${140 + Math.sin(t * 20) * 40 | 0},30,.95)`; g.lineWidth = u * 0.008;
  g.shadowColor = 'rgba(255,120,20,1)'; g.shadowBlur = u * 0.03;
  const rim = new Path2D(); for (let i = 0; i <= 60; i++) { const a = Math.PI / 2 + (i / 60) * Math.PI / 2, r = edge(a, 1); i ? rim.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : rim.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  g.stroke(rim);
  // لهب صغير وشرار
  const r = rng(Math.floor(t * 12));
  for (let i = 0; i < 14; i++) {
    const a = Math.PI / 2 + r() * Math.PI / 2, rr = edge(a, 1), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr, h = u * (0.015 + r() * 0.03);
    g.fillStyle = `rgba(255,${120 + r() * 100 | 0},20,${0.5 + r() * 0.4})`;
    g.beginPath(); g.moveTo(x - h * 0.3, y); g.quadraticCurveTo(x, y - h * 1.6, x + h * 0.3, y); g.fill();
  }
  g.shadowBlur = 0;
  const e = rng(77);
  for (let i = 0; i < 24; i++) {
    const a = Math.PI / 2 + e() * Math.PI / 2, life = (t * (0.6 + e()) + e()) % 1, rr = edge(a, 1) + life * u * 0.12;
    g.fillStyle = `rgba(255,${170 + e() * 60 | 0},60,${(1 - life) * 0.9})`;
    g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr - life * u * 0.05, u * 0.003 * (1 - life * 0.5), 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function crack(g, W, H, t, u) {
  if (t < 0.25) return;
  const k = ease(clamp((t - 0.25) / 0.18)), x0 = W * 0.64, y0 = H * 0.38, r = rng(13);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const rays = [];
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2 + r() * 0.4, len = u * (0.25 + r() * 0.55) * k, pts = [[x0, y0]];
    let x = x0, y = y0, aa = a;
    for (let j = 0; j < 8; j++) { aa += (r() - 0.5) * 0.5; x += Math.cos(aa) * len / 8; y += Math.sin(aa) * len / 8; pts.push([x, y]); }
    rays.push(pts);
  }
  const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  for (const pts of rays) { line(pts.map(([x, y]) => [x + 1.5, y + 1.5]), u * 0.003, 'rgba(0,0,0,.45)'); line(pts, u * 0.0022, 'rgba(255,255,255,.85)'); }
  // حلقات بين الشروخ
  for (const ring of [0.25, 0.5]) {
    const pts = rays.map(rp => rp[Math.round(ring * 8)]); pts.push(pts[0]);
    line(pts, u * 0.0016, 'rgba(255,255,255,.55)');
  }
  // لمعة عند نقطة الخبطة
  g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x0, y0, u * 0.012, 0, Math.PI * 2); g.fill();
  if (t < 0.45) { g.fillStyle = `rgba(255,255,255,${(0.45 - t) * 2})`; g.fillRect(0, 0, W, H); }
  g.restore();
}

// ===== الرسم =====
// مسار الحشرة: من برّه الشاشة لحد قرب النص (مكان زرار التشغيل)، بلفّات طبيعية وبيوقف شوية ويكمّل
function walk(W, H, t, k, from, to, speed) {
  const pace = t2 => t2 - 0.18 * Math.max(0, Math.sin(t2 * 1.4 + k)); // وقفات صغيرة
  const p = clamp(pace(t) * speed);
  const x = from[0] + (to[0] - from[0]) * p + wob(p * 6, k) * W * 0.04;
  const y = from[1] + (to[1] - from[1]) * p + wob(p * 6, k + 3) * H * 0.02;
  return [x, y, p];
}
let lumMemo = { t: 0, v: false };
function darkBehind(g, W, H) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (now - lumMemo.t < 500) return lumMemo.v;
  let v = false;
  try {
    const d = g.getImageData(Math.round(W * 0.35), Math.round(H * 0.45), Math.max(1, Math.round(W * 0.5)), Math.max(1, Math.round(H * 0.4))).data;
    let sum = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 97) { sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
    v = sum / n < 70;
  } catch { v = false; }
  lumMemo = { t: now, v };
  return v;
}
export function hookSecs(style) { return Math.max(1, Math.min(8, Number(style?.hookSecs) || 3)); }

export function drawHook(g, W, H, style, t) {
  const kind = style?.hook;
  if (!kind || !HOOKS[kind] || t == null || t < 0) return;
  const secs = hookSecs(style);
  if (t > secs) return;
  // 🔍 حجم الهوك (٪): النملة أكبر أو أصغر، والحرق/الشرخ أوسع
  const u = Math.min(W, H) * clamp((Number(style.hookScale) || 100) / 100, 0.4, 3);
  const keep = kind === 'burn' || kind === 'crack';
  const alpha = keep ? 1 - ease(clamp((t - secs + 0.35) / 0.35)) : 1 - ease(clamp((t - secs + 0.5) / 0.5));
  g.save(); g.globalAlpha = alpha;
  // الخلفية غامقة؟ (بناخد عينة صغيرة من نص الشاشة)
  LIGHT_HALO = darkBehind(g, W, H);
  const crawl = (fn, n, size, speed) => {
    for (let i = 0; i < n; i++) {
      const from = [W * (1.02 - i * 0.1), H * (0.82 - i * 0.04)], to = [W * (0.5 + (i - 1) * 0.08), H * (0.5 + i * 0.04)];
      const tt = Math.max(0, t - i * 0.35), d = 0.02;
      const [x, y] = walk(W, H, tt, i * 2.3, from, to, speed), [x2, y2] = walk(W, H, tt + d, i * 2.3, from, to, speed);
      const a = Math.atan2(y2 - y, x2 - x), moving = Math.hypot(x2 - x, y2 - y) > 0.3;
      fn(x, y, a, size, moving ? tt * 22 : 0);
    }
  };
  // 🐜 النمل بيعدّي الشاشة كلها: يدخل من الركن اللي تحت يمين ويخرج من الركن اللي فوق شمال، ويخلص قبل آخر مدة الهوك
  const cross = (n, size) => {
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 0.07; // كل نملة على خط موازي جنب التانية
      const from = [W * (1.06 + off), H * (1.03 - off * 0.6)], to = [W * (-0.08 + off), H * (-0.04 - off * 0.6)];
      const delay = i * 0.3, tt = Math.max(0, t - delay), speed = 1 / Math.max(0.6, (secs - delay) * 0.92), d = 0.02;
      const [x, y] = walk(W, H, tt, i * 2.3, from, to, speed), [x2, y2] = walk(W, H, tt + d, i * 2.3, from, to, speed);
      const a = Math.atan2(y2 - y, x2 - x), moving = Math.hypot(x2 - x, y2 - y) > 0.3;
      ant(g, x, y, a, size, moving ? tt * 22 : 0);
    }
  };
  if (kind === 'ants') cross(3, u * 0.075);
  else if (kind === 'ant1') cross(1, u * 0.085);
  else if (kind === 'bee') crawl((x, y, a, s, ph) => bee(g, x, y, a, s, ph || t * 22, ph === 0 || Math.sin(t * 3) > 0.6), 1, u * 0.13, 0.38);
  else if (kind === 'ladybug') crawl((x, y, a, s, ph) => ladybug(g, x, y, a, s, ph), 1, u * 0.09, 0.38);
  else if (kind === 'spider') { const p = ease(clamp(t / (secs * 0.7))); spider(g, W * 0.62, H * (0.02 + 0.36 * p) + Math.sin(t * 2) * u * 0.006, u * 0.09, t * 6); }
  else if (kind === 'hair') hair(g, W, H, t, u);
  else if (kind === 'drops') drops(g, W, H, t, u);
  else if (kind === 'burn') burn(g, W, H, t, secs, u);
  else if (kind === 'crack') crack(g, W, H, t, u);
  g.restore();
}

// 🖼️ للبوست/الصورة المصغّرة: لقطة ثابتة من الهوك في أحلى لحظة (النمل في نص الطريق، الحرق كامل، الشرخ ظاهر)
const STILL_T = { ants: 1.5, ant1: 1.3, bee: 2.2, ladybug: 2.2, spider: 2.0, hair: 1, drops: 1.6, burn: 2.3, crack: 1.2 };
export function drawHookStill(g, W, H, kind, scale = 100) {
  if (!kind || !HOOKS[kind]) return;
  drawHook(g, W, H, { hook: kind, hookSecs: 3, hookScale: scale }, STILL_T[kind] ?? 1.5);
}
