// 🎵 كارت المشغّل: الآية (أو الحديث/الدعاء) جوه كارت شبه مشغّل الأغاني — الكلام ماشي بالعرض مع الصوت،
// وفوقه شريط تقدّم ووقت، وتحته قلب واسم الحساب وأسهم. اختياري (style.player فاضي = مقفول).
export const PLAYER_TONES = {
  '': 'من غير (الشكل العادي)',
  glass: '🤍 زجاج فاتح (زي الصورة)',
  dark: '🖤 زجاج غامق',
  cream: '📜 كريمي دافي',
  gold: '✨ غامق بدهبي',
  felt: '🧶 ورقة قطيفة ممزّعة + أيقونات (لايك/تعليق/شير/حفظ)',
  plush: '🧸 كارت قطيفة/فرو ناعم (من غير أزرار)',
};
// الوقت الكلي للفيديو (التصدير والمعاينة بيحدّثوه) — لو مش معروف بيتحسب من الكارت نفسه
export const PLAYER_CLOCK = { t: null, dur: null };

const TONE = {
  glass: { card: 'rgba(255,255,255,0.62)', edge: 'rgba(255,255,255,0.9)', ink: '#1d1b18', soft: 'rgba(29,27,24,0.55)', bar: 'rgba(29,27,24,0.22)', fill: '#1d1b18', shadow: 'rgba(0,0,0,0.18)' },
  dark: { card: 'rgba(12,14,18,0.58)', edge: 'rgba(255,255,255,0.18)', ink: '#ffffff', soft: 'rgba(255,255,255,0.6)', bar: 'rgba(255,255,255,0.25)', fill: '#ffffff', shadow: 'rgba(0,0,0,0.4)' },
  cream: { card: 'rgba(250,243,229,0.82)', edge: 'rgba(168,120,30,0.35)', ink: '#2b211a', soft: 'rgba(43,33,26,0.55)', bar: 'rgba(43,33,26,0.2)', fill: '#a8781e', shadow: 'rgba(60,40,10,0.2)' },
  plush: { card: '#f3ece2', edge: 'rgba(0,0,0,0)', ink: '#17130f', soft: 'rgba(23,19,15,0.6)', bar: 'rgba(23,19,15,0.2)', fill: '#17130f', shadow: 'rgba(0,0,0,0.2)' },
  felt: { card: '#f2eee9', edge: 'rgba(0,0,0,0)', ink: '#141414', soft: 'rgba(20,20,20,0.6)', bar: 'rgba(20,20,20,0.2)', fill: '#141414', shadow: 'rgba(0,0,0,0.22)' },
  gold: { card: 'rgba(14,12,8,0.66)', edge: 'rgba(231,194,90,0.55)', ink: '#f6e7b8', soft: 'rgba(246,231,184,0.6)', bar: 'rgba(231,194,90,0.25)', fill: '#e7c25a', shadow: 'rgba(0,0,0,0.45)' },
};
const mmss = s => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let band = null; // كانفس صغير للشريط (عشان الأطراف تتلاشى)

// مكان القراية على الشريط (بالبكسل من أول السطر) عند اللحظة دي — متصل من غير قفزات:
// بيمشي بين بدايات الكلمات حسب توقيتها، ومتوسط على ثانية وشوية فسرعته بتتغيّر بالراحة زي الترس
const SMOOTH = 0.7; // ثانية قبل وبعد
export function tapePos(seg, starts, total) {
  const n = starts.length, age = seg.age, dur = seg.end != null && seg.start != null ? seg.end - seg.start : null;
  const wt = seg.wordTimes?.length === n ? seg.wordTimes : null;
  // من غير وقت (المعاينة واقفة): على أول الكلمة الحالية
  if (age == null) return seg.wordCount ? starts[Math.max(0, Math.min(n, seg.wordCount) - 1)] : 0;
  const end = Math.max(dur ?? (wt ? wt[n - 1] + 0.8 : 1), 0.1);
  const pts = [[0, 0]];
  if (wt) for (let k = 1; k < n; k++) { if (wt[k] > pts[pts.length - 1][0] && wt[k] < end) pts.push([wt[k], starts[k]]); }
  pts.push([end, total]);
  const at = t => {
    t = Math.max(0, Math.min(end, t));
    let k = 1; while (k < pts.length - 1 && pts[k][0] < t) k++;
    const [t0, x0] = pts[k - 1], [t1, x1] = pts[k];
    return x0 + (x1 - x0) * Math.min(1, Math.max(0, (t - t0) / Math.max(0.01, t1 - t0)));
  };
  let sum = 0;
  for (let k = -7; k <= 7; k++) sum += at(age + (k / 7) * SMOOTH);
  return sum / 15;
}

export function drawPlayer(ctx, W, H, seg, style, { R, unit, font, TF, handle }) {
  const T = TONE[style.player] || TONE.glass;
  const portrait = H > W;
  const cw = R.w * (portrait ? 0.88 : 0.62), ch = Math.min(R.h * (portrait ? 0.14 : 0.24), cw * 0.3);
  const cx = R.x + R.w / 2, cy = R.y + R.h * Math.max(0.2, Math.min(0.85, (Number(style.playerY) || 60) / 100));
  const x0 = cx - cw / 2, y0 = cy - ch / 2, rad = ch * 0.12, pad = ch * 0.1;
  ctx.save();
  // الكارت
  ctx.shadowColor = T.shadow; ctx.shadowBlur = 40 * unit; ctx.shadowOffsetY = 10 * unit;
  const plush = style.player === 'plush', felt = style.player === 'felt' || plush;
  if (plush) drawPlushCard(ctx, x0, y0, cw, ch, unit, style.plushColor || 'cream', { rim: style.plushRim ? 'rgba(0,0,0,0.25)' : '' });
  else if (felt) feltCard(ctx, x0, y0, cw, ch, unit, T.card);
  else { ctx.fillStyle = T.card; ctx.beginPath(); ctx.roundRect(x0, y0, cw, ch, rad); ctx.fill(); }
  ctx.shadowColor = 'transparent';
  if (!felt) { ctx.strokeStyle = T.edge; ctx.lineWidth = Math.max(1, 1.5 * unit); ctx.stroke(); }

  if (felt && !plush) { feltIcons(ctx, cx, y0, ch, cw, unit, T); }
  // فوق: ‖ + شريط التقدّم + الوقت
  const topY = y0 + ch * 0.17, small = Math.max(10, ch * 0.085);
  const gt = PLAYER_CLOCK.t, gd = PLAYER_CLOCK.dur;
  const segDur = seg.end != null && seg.start != null ? seg.end - seg.start : null;
  const cur = gt != null && gd ? gt : (seg.age ?? 0), tot = gt != null && gd ? gd : (segDur || 0);
  const prog = tot ? Math.min(1, cur / tot) : 0;
  if (!felt) {
  ctx.fillStyle = T.ink;
  const pw = small * 0.22, ph = small * 0.9, px = x0 + cw - pad - small * 0.6; // ‖ على اليمين
  ctx.fillRect(px - pw * 1.6, topY - ph / 2, pw, ph); ctx.fillRect(px + pw * 0.6, topY - ph / 2, pw, ph);
  ctx.font = `${small}px ${TF}`; ctx.direction = 'ltr'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const tlab = `${mmss(cur)} / ${mmss(tot)}`;
  ctx.fillStyle = T.soft; ctx.fillText(tlab, x0 + pad, topY);
  const bx1 = px - small * 1.4, bx0 = x0 + pad + ctx.measureText(tlab).width + small;
  const bw = Math.max(10, bx1 - bx0), bh = Math.max(2, ch * 0.022);
  ctx.fillStyle = T.bar; ctx.beginPath(); ctx.roundRect(bx0, topY - bh / 2, bw, bh, bh / 2); ctx.fill();
  // التقدّم من اليمين للشمال (عربي)
  ctx.fillStyle = T.fill; ctx.beginPath(); ctx.roundRect(bx1 - bw * prog, topY - bh / 2, bw * prog, bh, bh / 2); ctx.fill();
  ctx.beginPath(); ctx.arc(bx1 - bw * prog, topY, bh * 2.4, 0, Math.PI * 2); ctx.fill();
  }

  // النص: سطر واحد ماشي بالعرض
  // نفس تقسيم WT.words: رقم الآية لازق في آخر كلمة (مسافة غير قابلة للكسر) — لو اتحسب كلمة لوحده التوقيت بيبوظ
  const text = String(seg.text || '').replace(/[ \t\n]+/g, ' ').trim();
  const bandX = x0 + pad * 0.6, bandW = cw - pad * 1.2, bandH = ch * (felt ? 0.62 : 0.5), bandY = y0 + ch * (felt ? 0.19 : 0.27);
  if (text) {
    const size = Math.round(bandH * 0.62);
    const bw2 = Math.ceil(bandW), bh2 = Math.ceil(bandH);
    if (!band || band.width !== bw2 || band.height !== bh2) band = typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: bw2, height: bh2 }) : new OffscreenCanvas(bw2, bh2);
    const g = band.getContext('2d');
    g.clearRect(0, 0, bw2, bh2);
    g.font = font(size); g.textBaseline = 'middle'; g.direction = 'rtl'; g.textAlign = 'right';
    const words = text.split(' '), sp = g.measureText(' ').width;
    const ws = words.map(w => g.measureText(w).width);
    const total = ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1);
    // مكان كل كلمة من اليمين
    const starts = []; let acc = 0; for (const w of ws) { starts.push(acc); acc += w + sp; }
    const focus = tapePos(seg, starts, total);
    // كلام أطول من الشريط: بيتسحب طول الوقت من أوله لآخره مع الصوت (من غير وقفات ولا فراغ)
    const fits = total <= bw2 * 0.92;
    const off = fits ? -(bw2 - total) / 2 : (focus / total) * (total - bw2 * 0.94);
    const right = bw2 - bw2 * 0.03 + off;
    g.fillStyle = T.ink;
    const wt = seg.wordTimes?.length === words.length ? seg.wordTimes : null;
    words.forEach((w, i) => {
      const xr = right - starts[i];
      if (xr < -ws[i] || xr - ws[i] > bw2 + 10) return;
      // الكلمة بتنوّر بالتدريج وهي بتتقال
      const lit = seg.age != null && wt ? (seg.age - wt[i]) / 0.25 + 0.5
        : seg.age == null ? (i < (seg.wordCount || 0) ? 1 : 0) : (focus - starts[i]) / Math.max(1, ws[i] * 0.5) + 0.5;
      g.globalAlpha = 0.55 + 0.45 * Math.max(0, Math.min(1, lit));
      g.fillText(w, xr, bh2 * 0.56);
    });
    g.globalAlpha = 1;
    // الأطراف بتتلاشى
    g.globalCompositeOperation = 'destination-in';
    const lg = g.createLinearGradient(0, 0, bw2, 0);
    lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.06, 'rgba(0,0,0,1)'); lg.addColorStop(0.94, 'rgba(0,0,0,1)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(0, 0, bw2, bh2);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(band, bandX, bandY);
  }

  if (felt) { label(); ctx.restore(); return; }
  // تحت: ❤ عدد + اسم الحساب / المصدر ... ››
  const botY = y0 + ch * 0.86;
  ctx.font = `${small}px ${TF}`; ctx.textBaseline = 'middle';
  const hs = small * 0.95, hx = x0 + cw - pad - hs * 0.5;
  ctx.fillStyle = '#e0245e';
  ctx.beginPath();
  ctx.moveTo(hx, botY + hs * 0.38);
  ctx.bezierCurveTo(hx - hs * 0.9, botY - hs * 0.1, hx - hs * 0.45, botY - hs * 0.62, hx, botY - hs * 0.22);
  ctx.bezierCurveTo(hx + hs * 0.45, botY - hs * 0.62, hx + hs * 0.9, botY - hs * 0.1, hx, botY + hs * 0.38);
  ctx.fill();
  ctx.fillStyle = T.soft; ctx.direction = 'ltr'; ctx.textAlign = 'right';
  const likes = String(style.playerLikes ?? '25');
  if (likes) ctx.fillText(likes, hx - hs * 0.75, botY);
  const who = [seg.footer || '', handle ? `\u2066${handle}\u2069` : ''].filter(Boolean).join('  •  ');
  if (who) {
    ctx.font = `${small * 0.85}px ${TF}`; ctx.direction = 'rtl'; ctx.textAlign = 'center';
    let w = who; while (w.length > 4 && ctx.measureText(w).width > cw * 0.55) w = w.slice(0, -2);
    ctx.fillText(w === who ? w : w + '…', cx, botY);
  }
  // ‹‹ ›› على الشمال
  ctx.strokeStyle = T.ink; ctx.lineWidth = Math.max(1.5, small * 0.12); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ax = x0 + pad + small * 0.2, a = small * 0.32;
  for (const dx of [0, a * 1.3]) { ctx.beginPath(); ctx.moveTo(ax + dx, botY - a); ctx.lineTo(ax + dx + a, botY); ctx.lineTo(ax + dx, botY + a); ctx.stroke(); }
  label();
  ctx.restore();
  // العنوان (اسم السورة/المصدر) صغير فوق الكارت
  function label() {
  if (felt) return;
  if (style.showLabel && seg.label) {
    ctx.font = `bold ${Math.round(small * 1.15)}px ${TF}`; ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    const lightCard = style.player === 'glass' || style.player === 'cream';
    ctx.fillStyle = T.ink;
    ctx.shadowColor = lightCard ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 10 * unit;
    ctx.fillText(seg.label, x0 + cw - pad * 0.4, y0 - small * 0.7);
  }
  }
}

// 🧶 ورقة قطيفة بأطراف ممزّعة (ثابتة — من غير عشوائية بين الفريمات)
const rnd = n => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
function feltCard(ctx, x, y, w, h, unit, color) {
  const pts = [], step = 7 * unit, j = 9 * unit;
  const side = (ax, ay, bx, by, seed) => { const L = Math.hypot(bx - ax, by - ay), n = Math.max(4, Math.round(L / step)); const nx = (by - ay) / L, ny = -(bx - ax) / L;
    for (let i = 0; i < n; i++) { const t = i / n, o = (rnd(seed + i) - 0.5) * j + (rnd(seed + i * 3.1) > 0.85 ? j * 0.8 : 0); pts.push([ax + (bx - ax) * t + nx * o, ay + (by - ay) * t + ny * o]); } };
  side(x, y, x + w, y, 1); side(x + w, y, x + w, y + h, 200); side(x + w, y + h, x, y + h, 400); side(x, y + h, x, y, 600);
  ctx.save();
  ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent';
  // شعيرات على الأطراف + ملمس خفيف
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, 1.2 * unit);
  pts.forEach(([px, py], i) => { if (i % 2) return; const a = rnd(i * 7.7) * Math.PI * 2, l = (3 + rnd(i) * 6) * unit; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); ctx.stroke(); });
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  for (let i = 0; i < 260; i++) { const px = x + rnd(i * 1.37) * w, py = y + rnd(i * 2.91) * h; ctx.fillRect(px, py, 2 * unit, 2 * unit); }
  ctx.restore();
}
// فوق الورقة: ⤓ ⌛ ○ 📖 — وتحتها كبسولة: ♡ 💬 ➤ 🔖 (خطوط بس)
function feltIcons(ctx, cx, y0, ch, cw, unit, T) {
  const s = ch * 0.2, gap = cw * 0.2, y = y0 - s * 1.15;
  ctx.save();
  ctx.strokeStyle = T.ink; ctx.fillStyle = T.ink; ctx.lineWidth = Math.max(1.5, s * 0.08); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const xs = [-1.5, -0.5, 0.5, 1.5].map(k => cx + k * gap);
  // تنزيل
  let x = xs[3]; ctx.beginPath(); ctx.moveTo(x, y - s * 0.5); ctx.lineTo(x, y + s * 0.25); ctx.moveTo(x - s * 0.25, y); ctx.lineTo(x, y + s * 0.25); ctx.lineTo(x + s * 0.25, y); ctx.moveTo(x - s * 0.55, y + s * 0.5); ctx.lineTo(x + s * 0.55, y + s * 0.5); ctx.stroke();
  // ساعة رملية
  x = xs[2]; ctx.beginPath(); ctx.moveTo(x - s * 0.35, y - s * 0.5); ctx.lineTo(x + s * 0.35, y - s * 0.5); ctx.lineTo(x - s * 0.35, y + s * 0.5); ctx.lineTo(x + s * 0.35, y + s * 0.5); ctx.closePath(); ctx.stroke();
  // دايرة
  x = xs[1]; ctx.beginPath(); ctx.arc(x, y, s * 0.45, 0, Math.PI * 2); ctx.stroke();
  // كتاب مفتوح
  x = xs[0]; ctx.beginPath(); ctx.rect(x - s * 0.55, y - s * 0.45, s * 1.1, s * 0.9); ctx.moveTo(x, y - s * 0.45); ctx.lineTo(x, y + s * 0.45); ctx.stroke();
  // الكبسولة تحت
  const pw = cw * 0.42, ph = ch * 0.2, py = y0 + ch + ph * 0.95, px = cx - pw / 2, is = ph * 0.42;
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.roundRect(px, py - ph / 2, pw, ph, ph / 2); ctx.fill(); ctx.stroke();
  const ix = k => px + pw * (0.2 + k * 0.2);
  // قلب
  let hx = ix(0); ctx.beginPath(); ctx.moveTo(hx, py + is * 0.45); ctx.bezierCurveTo(hx - is, py - is * 0.05, hx - is * 0.5, py - is * 0.75, hx, py - is * 0.25); ctx.bezierCurveTo(hx + is * 0.5, py - is * 0.75, hx + is, py - is * 0.05, hx, py + is * 0.45); ctx.stroke();
  // تعليق
  hx = ix(1); ctx.beginPath(); ctx.arc(hx, py - is * 0.05, is * 0.48, 0.65 * Math.PI, 2.55 * Math.PI); ctx.lineTo(hx - is * 0.45, py + is * 0.5); ctx.closePath(); ctx.stroke();
  // إرسال
  hx = ix(2); ctx.beginPath(); ctx.moveTo(hx - is * 0.5, py - is * 0.45); ctx.lineTo(hx + is * 0.5, py - is * 0.45); ctx.lineTo(hx, py + is * 0.5); ctx.closePath(); ctx.moveTo(hx, py + is * 0.5); ctx.lineTo(hx - is * 0.05, py - is * 0.1); ctx.stroke();
  // حفظ
  hx = ix(3); ctx.beginPath(); ctx.moveTo(hx - is * 0.35, py + is * 0.5); ctx.lineTo(hx - is * 0.35, py - is * 0.5); ctx.lineTo(hx + is * 0.35, py - is * 0.5); ctx.lineTo(hx + is * 0.35, py + is * 0.5); ctx.lineTo(hx, py + is * 0.2); ctx.closePath(); ctx.stroke();
  ctx.restore();
}

// 🧸 كارت قطيفة / فرو ناعم (زي البطاقات المطرّزة): أطراف شعيرات طالعة لبرة + ملمس جوه — ثابت من غير عشوائية بين الفريمات
export const PLUSH_COLORS = { cream: ['#f3ece2', '#d9cdbd'], white: ['#fbfaf8', '#dedbd6'], pink: ['#f7e3e8', '#e3b9c4'], blue: ['#e6eef7', '#b9cbe0'], sage: ['#e8eee4', '#c3d0bb'] };
const rr = n => { const x = Math.sin(n * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); };
export function drawPlushCard(ctx, x, y, w, h, unit, color = 'cream', { rim = '' } = {}) {
  const [base, deep] = PLUSH_COLORS[color] || PLUSH_COLORS.cream;
  const r = Math.min(h * 0.22, 40 * unit), f = 13 * unit;
  ctx.save();
  // ضل ناعم تحت الكارت
  ctx.shadowColor = 'rgba(0,0,0,0.22)'; ctx.shadowBlur = 26 * unit; ctx.shadowOffsetY = 10 * unit;
  ctx.fillStyle = base; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.shadowColor = 'transparent';
  // نور من فوق وضل خفيف تحت (إحساس إنها منفوخة)
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  // ملمس الوبر جوه
  ctx.lineCap = 'round';
  const N = Math.min(5000, Math.round(w * h / (60 * unit * unit)));
  for (const [col, lw, k0] of [[deep, 1.1, 0], ['#ffffff', 1, 0.5]]) {
    ctx.strokeStyle = col; ctx.globalAlpha = col === '#ffffff' ? 0.55 : 0.36; ctx.lineWidth = lw * unit; ctx.beginPath();
    for (let i = 0; i < N / 2; i++) {
      const s = i * 2 + k0 * 7, px = x + 6 * unit + rr(s) * (w - 12 * unit), py = y + 6 * unit + rr(s + 0.31) * (h - 12 * unit), a = rr(s + 0.77) * Math.PI * 2, l = (2 + rr(s + 0.9) * 4) * unit;
      ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    }
    ctx.stroke();
  }
  // شعيرات الأطراف طالعة لبرة
  const per = 2 * (w + h), M = Math.round(per / (2.4 * unit));
  const at = t => { // نقطة على المحيط (تقريبي للمستطيل) + اتجاه لبرة
    let d = t * per;
    if (d < w) return [x + d, y, 0, -1]; d -= w;
    if (d < h) return [x + w, y + d, 1, 0]; d -= h;
    if (d < w) return [x + w - d, y + h, 0, 1]; d -= w;
    return [x, y + h - d, -1, 0];
  };
  for (const [col, al] of [[deep, 0.55], [base, 0.95], ['#ffffff', 0.6]]) {
    ctx.strokeStyle = col; ctx.globalAlpha = al; ctx.lineWidth = 1.3 * unit; ctx.beginPath();
    for (let i = 0; i < M; i++) {
      const s = i * 3.1 + al * 11, [px, py, nx, ny] = at(i / M);
      // الأركان مدوّرة: نقرّب النقطة لجوه عند الركن
      const cxp = Math.min(Math.max(px, x + r), x + w - r), cyp = Math.min(Math.max(py, y + r), y + h - r);
      const dx = px - cxp, dy = py - cyp, dd = Math.hypot(dx, dy);
      let qx = px, qy = py, ox = nx, oy = ny;
      if (dd > r) { qx = cxp + dx / dd * r; qy = cyp + dy / dd * r; ox = dx / dd; oy = dy / dd; }
      const a = Math.atan2(oy, ox) + (rr(s) - 0.5) * 1.3, l = f * (0.35 + rr(s + 0.5) * 0.9);
      const sx = qx - ox * 3 * unit, sy = qy - oy * 3 * unit;
      ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // حرف مطرّز (اختياري): خط غُرَز حوالين الكارت
  if (rim) {
    ctx.strokeStyle = rim; ctx.lineWidth = 2.2 * unit; ctx.setLineDash([7 * unit, 5 * unit]);
    ctx.beginPath(); ctx.roundRect(x + 10 * unit, y + 10 * unit, w - 20 * unit, h - 20 * unit, Math.max(4, r - 8 * unit)); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}
// 🧶 برواز كروشيه/تريكو (زي شريط البحث الوردي): حبل مجدول حوالين كبسولة فاتحة
export function drawKnitFrame(ctx, x, y, w, h, unit, color = 'pink') {
  const [base, deep] = PLUSH_COLORS[color] || PLUSH_COLORS.pink;
  const r = h / 2, t = Math.max(6 * unit, h * 0.14);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 16 * unit; ctx.shadowOffsetY = 6 * unit;
  ctx.fillStyle = deep; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = base; ctx.beginPath(); ctx.roundRect(x + t, y + t, w - 2 * t, h - 2 * t, r - t); ctx.fill();
  // غُرَز الحبل: شَرط مايلة على طول البرواز
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4 * unit; ctx.beginPath();
  const per = 2 * (w - 2 * r) + 2 * Math.PI * r, n = Math.round(per / (5 * unit));
  for (let i = 0; i < n; i++) {
    let d = i / n * per, px, py, nx, ny;
    const L = w - 2 * r;
    if (d < L) { px = x + r + d; py = y; nx = 0; ny = -1; }
    else if ((d -= L) < Math.PI * r) { const a = -Math.PI / 2 + d / r; px = x + w - r + Math.cos(a) * r; py = y + r + Math.sin(a) * r; nx = Math.cos(a); ny = Math.sin(a); }
    else if ((d -= Math.PI * r) < L) { px = x + w - r - d; py = y + h; nx = 0; ny = 1; }
    else { d -= L; const a = Math.PI / 2 + d / r; px = x + r + Math.cos(a) * r; py = y + r + Math.sin(a) * r; nx = Math.cos(a); ny = Math.sin(a); }
    const ix = px - nx * t, iy = py - ny * t, tx = -ny, ty = nx;
    ctx.moveTo(ix + tx * 2 * unit, iy + ty * 2 * unit); ctx.lineTo(px - tx * 2 * unit, py - ty * 2 * unit);
  }
  ctx.stroke();
  ctx.restore();
}

// 🧵 حروف مطرّزة/قطيفة: النص بيترسم في طبقة لوحده، وبعدين: ملمس خيط مايل جواه + شعيرات طالعة من أطراف الحروف + بروز (ضل)
let stitchCv = null;
export function stitchLayer(W, H) {
  if (!stitchCv || stitchCv.width !== W || stitchCv.height !== H) stitchCv = typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : new OffscreenCanvas(W, H);
  const c = stitchCv.getContext('2d', { willReadFrequently: true });
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
  return stitchCv;
}
export function stitchText(ctx, off, bx, unit, color) {
  const oc = off.getContext('2d', { willReadFrequently: true });
  const x0 = Math.max(0, Math.floor(bx.x)), y0 = Math.max(0, Math.floor(bx.y));
  const w = Math.min(off.width - x0, Math.ceil(bx.w)), h = Math.min(off.height - y0, Math.ceil(bx.h));
  if (w < 4 || h < 4) return;
  // ملمس الخيط جوه الحروف
  oc.save(); oc.setTransform(1, 0, 0, 1, 0, 0); oc.globalCompositeOperation = 'source-atop';
  const sp = Math.max(2.5, 3.2 * unit);
  for (const [col, sh] of [['rgba(255,255,255,0.2)', 0], ['rgba(0,0,0,0.22)', sp / 2]]) {
    oc.strokeStyle = col; oc.lineWidth = Math.max(0.8, 1.1 * unit); oc.beginPath();
    for (let k = -h; k < w; k += sp) { oc.moveTo(x0 + k + sh, y0 + h); oc.lineTo(x0 + k + sh + h * 0.7, y0); }
    oc.stroke();
  }
  oc.restore();
  const img = oc.getImageData(x0, y0, w, h).data;
  const A = (x, y) => img[(y * w + x) * 4 + 3];
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  // بروز: ضل تحت الحروف
  ctx.shadowColor = 'rgba(0,0,0,0.38)'; ctx.shadowBlur = 5 * unit; ctx.shadowOffsetY = 3 * unit;
  ctx.drawImage(off, x0, y0, w, h, x0, y0, w, h);
  ctx.shadowColor = 'transparent';
  // شعيرات الأطراف
  const st = Math.max(1, Math.round(1.6 * unit)), d = Math.max(1, Math.round(2 * unit));
  const fibers = (col, alpha, seed, maxL) => {
    ctx.strokeStyle = col; ctx.globalAlpha = alpha; ctx.lineWidth = Math.max(0.8, 1.05 * unit); ctx.lineCap = 'round'; ctx.beginPath();
    for (let y = d; y < h - d; y += st) for (let x = d; x < w - d; x += st) {
      if (A(x, y) < 150) continue;
      const gx = A(x + d, y) - A(x - d, y), gy = A(x, y + d) - A(x, y - d), g = Math.hypot(gx, gy);
      if (g < 110) continue;
      const r = rr(x * 12.7 + y * 3.1 + seed); if (r > 0.6) continue;
      const a = Math.atan2(-gy, -gx) + (rr(x + y * 7 + seed) - 0.5) * 1.4, l = (1.5 + r * maxL) * unit;
      ctx.moveTo(x0 + x, y0 + y); ctx.lineTo(x0 + x + Math.cos(a) * l, y0 + y + Math.sin(a) * l);
    }
    ctx.stroke();
  };
  fibers(color, 0.85, 0, 5);
  fibers('rgba(255,255,255,0.6)', 0.35, 91, 3);
  ctx.restore();
}
