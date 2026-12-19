// 🐜 هوك أول الفيديو: حاجة صغيرة "حقيقية" على الشاشة في أول ٢–٤ ثواني تخلّي اللي بيقلّب يقف ويحط صباعه:
// نمل بيعدّي الشاشة من ركن لركن، نحلة، دعسوقة، دبانة، حلزونة، عنكبوت نازل بخيط، شعرة، نقط مية، إزاز مغبّش بيتكتب عليه، شرخ في الإزاز.
// كله مرسوم بالكود ومتحرك، ومقاسه قريب من الحقيقي على الموبايل (ده اللي بيخدع العين).
// 💡 نملة/نحلة/عنكبوت: ممكن تربطها بسورة النمل/النحل/العنكبوت.

import { ILLUSIONS, ILLUSION_SECS, isIllusion, drawIllusion } from './illusions.js';
import { PSY_HOOKS, PSY_META, isPsy, drawPsyHook } from './psyhooks.js';
export { ILLUSION_SECS, isIllusion, isPsy };
// هوك بياخد الشاشة كلها: بيتحط قبل الكلام كمقدمة ساكتة بطوله
export const hookIsLead = k => isIllusion(k) || !!(isPsy(k) && PSY_META[k].lead);
// المدة المناسبة لكل هوك (بتتحط لوحدها لما تختاره)
export const hookDefaultSecs = k => (isIllusion(k) ? ILLUSION_SECS[k] : isPsy(k) ? PSY_META[k].secs : 3);

export const HOOKS = {
  '': 'من غير هوك',
  ants: '🐜 نمل بيعدّي الشاشة (من تحت يمين لفوق شمال)',
  ant1: '🐜 نملة واحدة بتعدّي الشاشة',
  bee: '🐝 نحلة ماشية وبتهز جناحاتها',
  ladybug: '🐞 دعسوقة',
  spider: '🕷️ عنكبوت نازل بخيط',
  hair: '〰️ شعرة على الشاشة',
  drops: '💧 نقط مية على الإزاز',
  fog: '🌫️ إزاز مغبّش وصباع بيكتب «الله»',
  fly: '🪰 دبانة بتنزل وتفرك إيديها وتطير',
  snail: '🐌 حلزونة ماشية وسايبة أثر لامع',
  crack: '💥 شرخ في الشاشة',
  ...ILLUSIONS, // 👁️ خدع بصرية (الشاشة كلها، قبل الكلام)
  ...PSY_HOOKS, // 🧠 هوكات نفسية (إشعار، بحث، رسالة بتتكتب…)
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

// 🌫️ الإزاز مغبّش (كأن حد نفخ على الشاشة) وصباع بيكتب «الله» من اليمين للشمال، والفيديو بيبان صافي من مكان الكتابة
let fogCv = null;
function fog(g, W, H, t, secs, u) {
  const fw = Math.max(2, Math.round(W / 2)), fh = Math.max(2, Math.round(H / 2));
  if (!fogCv || fogCv.width !== fw || fogCv.height !== fh) {
    fogCv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(fw, fh) : Object.assign(document.createElement('canvas'), { width: fw, height: fh });
  }
  const c = fogCv.getContext('2d'), k = fw / W, uu = u * k;
  c.save(); c.clearRect(0, 0, fw, fh);
  // نسخة مغبّشة من الكادر نفسه + طبقة بخار
  c.filter = `blur(${Math.max(2, uu * 0.022)}px)`; c.drawImage(g.canvas, 0, 0, fw, fh); c.filter = 'none';
  const haze = c.createLinearGradient(0, 0, 0, fh);
  haze.addColorStop(0, 'rgba(222,229,235,.78)'); haze.addColorStop(0.5, 'rgba(210,218,226,.72)'); haze.addColorStop(1, 'rgba(222,229,235,.8)');
  c.fillStyle = haze; c.fillRect(0, 0, fw, fh);
  const r = rng(5);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${0.18 + r() * 0.3})`; c.beginPath(); c.arc(r() * fw, r() * fh, uu * (0.0015 + r() * 0.004), 0, Math.PI * 2); c.fill(); }
  // الكتابة: بتمسح البخار
  const size = uu * 0.5, cx = fw / 2, cy = fh * 0.42;
  c.font = `700 ${size}px 'Amiri', 'Noto Naskh Arabic', serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
  const WORD = 'ال\u200dله'; // ZWJ: من غير رباط «الله» المزخرف — شكله زي كتابة صباع بسيطة
  const tw = c.measureText(WORD).width, x1 = cx + tw / 2 + size * 0.15, x0 = cx - tw / 2 - size * 0.15;
  const w = ease(clamp((t - 0.3) / Math.max(0.6, secs * 0.45)));
  if (w > 0) {
    c.save(); c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.rect(x1 - (x1 - x0) * w, 0, (x1 - x0) * w, fh); c.clip();
    c.lineWidth = size * 0.055; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#000'; c.fillStyle = '#000';
    c.strokeText(WORD, cx, cy); c.fillText(WORD, cx, cy);
    c.restore();
    // نقط مية بتنزل من تحت الحروف بعد ما تتكتب
    const d = rng(31);
    c.save(); c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const dx = x0 + (x1 - x0) * (0.15 + d() * 0.7), passed = (x1 - dx) / (x1 - x0);
      const len = ease(clamp((w - passed) * 3 - d() * 0.3)) * size * (0.3 + d() * 0.5);
      if (len <= 0) continue;
      c.lineWidth = size * (0.035 + d() * 0.03); c.beginPath(); c.moveTo(dx, cy + size * 0.22); c.lineTo(dx + Math.sin(i) * 2, cy + size * 0.22 + len); c.stroke();
    }
    c.restore();
    // طرف الصباع: لمعة صغيرة عند آخر نقطة اتكتبت
    if (w < 1) { const fx = x1 - (x1 - x0) * w; c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(fx, cy + Math.sin(w * 18) * size * 0.18, size * 0.07, 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
  g.drawImage(fogCv, 0, 0, W, H);
}

// 🪰 دبانة: بتيجي طايرة، تنزل، تمشي خطوتين، تفرك إيديها، وتطير فجأة
function flyBug(g, x, y, a, s, t, { flying, rub }) {
  g.save(); g.translate(x, y); g.rotate(a);
  if (flying) { g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = s * 0.25; g.shadowOffsetX = s * 0.5; g.shadowOffsetY = s * 0.6; }
  else shadowOn(g, s);
  if (!flying) legs(g, s, rub ? 0 : t * 26, [-0.02, 0.06], 0.3, '#151515', Math.max(1, s * 0.028));
  // البطن
  const ab = g.createRadialGradient(-0.25 * s, -0.05 * s, s * 0.02, -0.22 * s, 0, s * 0.26);
  ab.addColorStop(0, '#6a6e72'); ab.addColorStop(1, '#1c1e20');
  g.fillStyle = ab; g.beginPath(); g.ellipse(-0.22 * s, 0, 0.24 * s, 0.15 * s, 0, 0, Math.PI * 2); g.fill();
  shadowOff(g);
  g.fillStyle = 'rgba(0,0,0,.35)'; for (const bx of [-0.34, -0.24, -0.14]) g.fillRect((bx - 0.02) * s, -0.14 * s, 0.035 * s, 0.28 * s);
  // الصدر والراس والعيون الحمرا الكبيرة
  g.fillStyle = '#2a2c2e'; g.beginPath(); g.ellipse(0.04 * s, 0, 0.13 * s, 0.12 * s, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(160,160,160,.35)'; g.lineWidth = Math.max(1, s * 0.012);
  for (const sy of [-0.04, 0.04]) { g.beginPath(); g.moveTo(-0.06 * s, sy * s); g.lineTo(0.14 * s, sy * s); g.stroke(); }
  g.fillStyle = '#1b1b1b'; g.beginPath(); g.ellipse(0.2 * s, 0, 0.07 * s, 0.1 * s, 0, 0, Math.PI * 2); g.fill();
  for (const side of [-1, 1]) {
    const eg = g.createRadialGradient(0.22 * s, side * 0.06 * s, s * 0.01, 0.22 * s, side * 0.07 * s, s * 0.08);
    eg.addColorStop(0, '#c0503a'); eg.addColorStop(1, '#5a1408');
    g.fillStyle = eg; g.beginPath(); g.ellipse(0.22 * s, side * 0.075 * s, 0.07 * s, 0.065 * s, 0, 0, Math.PI * 2); g.fill();
  }
  // الإيدين قدام: بتتفرك في بعض
  if (rub && !flying) {
    const m = Math.sin(t * 34) * 0.03 * s, up = Math.sin(t * 17) * 0.02 * s;
    g.strokeStyle = '#151515'; g.lineWidth = Math.max(1, s * 0.028); g.lineCap = 'round';
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(0.12 * s, side * 0.06 * s); g.lineTo(0.3 * s, side * 0.1 * s); g.lineTo(0.36 * s + m * side, side * 0.012 * s + up); g.stroke(); }
  }
  // الجناحات: شفافة ولاممة وهي واقفة، ومروحة مهزوزة وهي طايرة
  for (const side of [-1, 1]) {
    g.save(); g.translate(0.0, side * 0.05 * s);
    if (flying) {
      for (let k = 0; k < 3; k++) { g.save(); g.rotate(side * (1.4 + Math.sin(t * 90 + k * 2) * 0.6)); g.fillStyle = 'rgba(220,228,240,.16)'; g.beginPath(); g.ellipse(0.28 * s, 0, 0.3 * s, 0.09 * s, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    } else {
      g.rotate(side * 2.75);
      g.fillStyle = 'rgba(215,225,240,.42)'; g.strokeStyle = 'rgba(70,75,85,.55)'; g.lineWidth = Math.max(1, s * 0.008);
      g.beginPath(); g.ellipse(0.27 * s, 0, 0.29 * s, 0.1 * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0.02 * s, 0); g.lineTo(0.5 * s, 0.01 * s); g.moveTo(0.1 * s, 0.02 * s); g.lineTo(0.42 * s, 0.07 * s); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(0.22 * s, -0.03 * s, 0.1 * s, 0.025 * s, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  g.restore();
}
function fly(g, W, H, t, secs, u) {
  const s = u * 0.11, L = [W * 0.6, H * 0.43], tIn = secs * 0.22, tWalk = secs * 0.4, tRub = secs * 0.74;
  if (t < tIn) { // طايرة جاية بلفّات سريعة
    const p = ease(t / tIn), x = W * 1.1 + (L[0] - W * 1.1) * p + Math.sin(t * 19) * u * 0.05 * (1 - p), y = -H * 0.06 + (L[1] + H * 0.06) * p + Math.cos(t * 23) * u * 0.05 * (1 - p);
    const p2 = ease(Math.min(1, (t + 0.02) / tIn)), x2 = W * 1.1 + (L[0] - W * 1.1) * p2 + Math.sin((t + 0.02) * 19) * u * 0.05 * (1 - p2), y2 = -H * 0.06 + (L[1] + H * 0.06) * p2 + Math.cos((t + 0.02) * 23) * u * 0.05 * (1 - p2);
    flyBug(g, x, y, Math.atan2(y2 - y, x2 - x), s * (1.25 - 0.25 * p), t, { flying: true });
  } else if (t < tWalk) { // خطوتين قصيرين
    const p = ease((t - tIn) / (tWalk - tIn));
    flyBug(g, L[0] - p * u * 0.06, L[1] + p * u * 0.02, Math.PI * 0.92, s, t, { flying: false });
  } else if (t < tRub) { // واقفة تفرك إيديها
    flyBug(g, L[0] - u * 0.06, L[1] + u * 0.02, Math.PI * 0.92 + Math.sin(t * 3) * 0.08, s, t, { flying: false, rub: true });
  } else { // تطير فجأة لبرّه
    const p = clamp((t - tRub) / (secs * 0.18)), e = p * p;
    const x = L[0] - u * 0.06 - e * W * 0.9 + Math.sin(t * 25) * u * 0.02, y = L[1] + u * 0.02 - e * H * 0.55;
    flyBug(g, x, y, Math.PI * 1.15, s * (1 + p * 0.3), t, { flying: true });
  }
}

// 🐌 حلزونة: ماشية ببطء من اليمين وسايبة وراها أثر لامع
function snailBody(g, x, y, a, s, t) {
  g.save(); g.translate(x, y); g.rotate(a);
  const st = 1 + Math.sin(t * 2.2) * 0.06; // الجسم بيتمطّ ويرجع
  shadowOn(g, s);
  const bg = g.createLinearGradient(0, -0.15 * s, 0, 0.15 * s);
  bg.addColorStop(0, 'rgba(196,180,150,.95)'); bg.addColorStop(1, 'rgba(150,132,104,.95)');
  g.fillStyle = bg; g.beginPath(); g.ellipse(0.05 * s * st, 0, 0.55 * s * st, 0.13 * s, 0, 0, Math.PI * 2); g.fill();
  shadowOff(g);
  // قرون العين
  g.strokeStyle = 'rgba(150,132,104,1)'; g.lineWidth = Math.max(1, s * 0.03); g.lineCap = 'round';
  for (const side of [-1, 1]) {
    const wv = Math.sin(t * 1.7 + side) * 0.05, ex = (0.58 * st + 0.22) * s, ey = side * (0.16 + wv) * s;
    g.beginPath(); g.moveTo(0.52 * s * st, side * 0.04 * s); g.quadraticCurveTo(0.66 * s * st, side * 0.06 * s, ex, ey); g.stroke();
    g.fillStyle = '#3a2e22'; g.beginPath(); g.arc(ex, ey, s * 0.03, 0, Math.PI * 2); g.fill();
  }
  // القوقعة الحلزونية
  g.translate(-0.08 * s, 0);
  shadowOn(g, s);
  const sh = g.createRadialGradient(-0.06 * s, -0.08 * s, s * 0.03, 0, 0, s * 0.32);
  sh.addColorStop(0, '#d9a066'); sh.addColorStop(0.6, '#9c5f2c'); sh.addColorStop(1, '#5c3416');
  g.fillStyle = sh; g.beginPath(); g.arc(0, 0, 0.3 * s, 0, Math.PI * 2); g.fill();
  shadowOff(g);
  g.strokeStyle = 'rgba(60,32,12,.75)'; g.lineWidth = Math.max(1, s * 0.022); g.beginPath();
  for (let i = 0; i <= 80; i++) { const th = i / 80 * Math.PI * 5.2, rr = 0.28 * s * (1 - i / 92); const px = Math.cos(th) * rr, py = Math.sin(th) * rr; i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(-0.1 * s, -0.14 * s, 0.1 * s, 0.04 * s, -0.5, 0, Math.PI * 2); g.fill();
  g.restore();
}
function snail(g, W, H, t, secs, u) {
  const s = u * 0.16, from = [W * 1.1, H * 0.7], to = [W * 0.35, H * 0.55];
  const at = tt => { const p = clamp(tt / secs) * 0.95; return [from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p + Math.sin(p * 5) * u * 0.03]; };
  const [x, y] = at(t), [x2, y2] = at(t + 0.05);
  // الأثر اللامع ورا الحلزونة
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const trail = new Path2D(); for (let i = 0; i <= 40; i++) { const [px, py] = at(t * i / 40); i ? trail.lineTo(px, py) : trail.moveTo(px, py); }
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = s * 0.24; g.stroke(trail);
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = s * 0.04; g.stroke(trail);
  g.restore();
  snailBody(g, x, y, Math.atan2(y2 - y, x2 - x), s, t);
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
export function hookSecs(style) { const il = isIllusion(style?.hook); return Math.max(1, Math.min(il ? 15 : 8, Number(style?.hookSecs) || hookDefaultSecs(style?.hook))); }

export function drawHook(g, W, H, style, t) {
  const kind = style?.hook === 'burn' ? 'fog' : style?.hook; // «ركن بيتحرق» اتشال: اللي كان مختاره بياخد الإزاز المغبّش
  if (!kind || !HOOKS[kind] || t == null || t < 0) return;
  const secs = hookSecs(style);
  if (t > secs) return;
  // 🔍 حجم الهوك (٪): النملة أكبر أو أصغر، والحرق/الشرخ أوسع
  const u = Math.min(W, H) * clamp((Number(style.hookScale) || 100) / 100, 0.4, 3);
  const keep = kind === 'fog' || kind === 'crack';
  const alpha = keep ? 1 - ease(clamp((t - secs + 0.35) / 0.35)) : 1 - ease(clamp((t - secs + 0.5) / 0.5));
  // 👁️ خدعة بصرية: بتملا الشاشة (ظهور ربع ثانية واختفاء نص ثانية)
  if (isPsy(kind)) {
    g.save(); g.globalAlpha = Math.min(ease(clamp(t / 0.2)), 1 - ease(clamp((t - secs + 0.4) / 0.4)));
    drawPsyHook(g, W, H, kind, t, secs, style.hookText);
    g.restore(); return;
  }
  if (isIllusion(kind)) {
    g.save(); g.globalAlpha = Math.min(ease(clamp(t / 0.25)), 1 - ease(clamp((t - secs + 0.5) / 0.5)));
    drawIllusion(g, W, H, kind, t, secs);
    g.restore(); return;
  }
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
  else if (kind === 'fog') fog(g, W, H, t, secs, u);
  else if (kind === 'fly') fly(g, W, H, t, secs, u);
  else if (kind === 'snail') snail(g, W, H, t, secs, u);
  else if (kind === 'crack') crack(g, W, H, t, u);
  g.restore();
}

// 🖼️ للبوست/الصورة المصغّرة: لقطة ثابتة من الهوك في أحلى لحظة (النمل في نص الطريق، الحرق كامل، الشرخ ظاهر)
const STILL_T = { psy_volume: 1.2, psy_notify: 1.5, psy_timer: 1.5, psy_loading: 2.2, psy_typing: 3.2, psy_search: 3.5, psy_heart: 1.5, psy_stop: 1.8, ill_lilac: 2, ill_spiral: 2, ill_grid: 2, ill_drift: 1, ill_circles: 1.5, ill_lines: 1.5, ill_cafe: 1.5, ill_after: 2, ants: 1.5, ant1: 1.3, bee: 2.2, ladybug: 2.2, spider: 2.0, hair: 1, drops: 1.6, fog: 2.4, fly: 1.6, snail: 2.2, crack: 1.2 };
export function drawHookStill(g, W, H, kind, scale = 100) {
  if (kind === 'burn') kind = 'fog';
  if (!kind || !HOOKS[kind]) return;
  drawHook(g, W, H, { hook: kind, hookSecs: hookDefaultSecs(kind), hookScale: scale }, STILL_T[kind] ?? 1.5);
}
