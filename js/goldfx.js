// ✨ كتابة دهب بالنور: الكلام بيتكتب بنور دهبي — راس منوّرة بتجري على السطر وتسيب وراها ذيل ملفوف وشرار طاير،
// ودخان دافي خفيف بيطلع حوالين الكلام، وبعد ما يكمل بيعدّي عليه لمعة. كله محسوب من الوقت (ثابت بين المعاينة والتصدير).
const rr = n => { const x = Math.sin(n * 91.345 + 3.1) * 43758.5453; return x - Math.floor(x); };
const mk = (w, h) => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));
let L1 = null, L2 = null, key1 = '';

// تقدّم الكتابة (٠..١) في وقت معيّن: من توقيت الكلمات لو موجود، وإلا بالتساوي على مدة الكارت
function progAt(seg, t, nWords) {
  const dur = seg.end != null && seg.start != null ? seg.end - seg.start : 6;
  const wt = seg.wordTimes;
  if (wt?.length === nWords && nWords) {
    if (t <= wt[0]) return 0;
    let k = 0; while (k + 1 < nWords && wt[k + 1] <= t) k++;
    const t1 = k + 1 < nWords ? wt[k + 1] : Math.max(wt[k] + 0.6, dur * 0.95);
    return Math.min(1, (k + Math.min(1, (t - wt[k]) / Math.max(0.05, t1 - wt[k]))) / nWords);
  }
  return Math.min(1, Math.max(0, t / Math.max(0.5, dur * 0.85)));
}

export function drawGoldWrite(ctx, lines, cx, y, size, lineH, seg, font, unit, mode = 'light') {
  if (mode === 'smoke') return drawGoldSmoke(ctx, lines, cx, y, size, lineH, seg, font, unit);
  const W = ctx.canvas.width, H = ctx.canvas.height, age = seg.age ?? 1e3;
  const nWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  ctx.save();
  ctx.font = font(size); ctx.direction = 'rtl';
  const ws = lines.map(l => ctx.measureText(l).width), total = ws.reduce((a, b) => a + b, 0) || 1;
  const ly = i => y + size * lineH * (i + 0.5);
  // طبقة الكلام الدهبي (بتترسم مرة لكل نص/مقاس)
  const k = `${W}x${H}|${lines.join('|')}|${size}|${cx}|${y}`;
  if (!L1 || L1.width !== W || L1.height !== H) { L1 = mk(W, H); L2 = mk(W, H); key1 = ''; }
  if (k !== key1) {
    const g = L1.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(ctx.getTransform());
    g.font = font(size); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const gr = g.createLinearGradient(0, ly(i) - size * 0.55, 0, ly(i) + size * 0.55);
      gr.addColorStop(0, '#fff6cf'); gr.addColorStop(0.45, '#f2cf6b'); gr.addColorStop(0.75, '#d9a63a'); gr.addColorStop(1, '#a8741c');
      g.shadowColor = 'rgba(255,170,40,0.9)'; g.shadowBlur = 30 * unit;
      g.fillStyle = gr; g.fillText(l, cx, ly(i));
      g.shadowBlur = 0; g.lineWidth = Math.max(1, size * 0.018); g.strokeStyle = 'rgba(255,248,220,0.55)'; g.strokeText(l, cx, ly(i));
    });
    key1 = k;
  }
  const p = progAt(seg, age, nWords), rev = p * total;
  // مكان راس النور عند تقدّم معيّن
  const headAt = q => {
    let r = q * total;
    for (let i = 0; i < lines.length; i++) { if (r <= ws[i] || i === lines.length - 1) { const xr = cx + ws[i] / 2; return { x: xr - Math.min(ws[i], r), y: ly(i), i }; } r -= ws[i]; }
    return { x: cx, y: ly(0), i: 0 };
  };
  // 🌫️ دخان دافي خفيف حوالين الكلام
  const top = y - size * 0.4, bot = ly(lines.length - 1) + size * 0.6, maxW = Math.max(...ws);
  ctx.globalCompositeOperation = 'screen';
  for (let s = 0; s < 8; s++) {
    const ph = rr(s), sp = 10 + rr(s + 9) * 14;
    const sx = cx + (rr(s + 3) - 0.5) * maxW * 1.1 + Math.sin(age * 0.4 + s) * 30 * unit;
    const sy = bot - (((age * sp * unit) + ph * (bot - top + 200 * unit)) % (bot - top + 200 * unit)) + 60 * unit;
    const R = (90 + rr(s + 5) * 120) * unit;
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
    gr.addColorStop(0, 'rgba(255,190,100,0.05)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = gr; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  // الكلام لحد مكان النور + لمعة بتعدّي بعد ما يكمل
  const m = ctx.getTransform();
  const g2 = L2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, W, H);
  g2.save(); g2.setTransform(m); g2.beginPath();
  let r = rev;
  lines.forEach((l, i) => { const vis = Math.max(0, Math.min(ws[i], r)); r -= ws[i]; if (vis > 0) { const xr = cx + ws[i] / 2 + size * 0.3; g2.rect(xr - vis - size * 0.3, ly(i) - size * lineH * 0.55, vis + size * 0.3, size * lineH * 1.1); } });
  g2.clip(); g2.setTransform(1, 0, 0, 1, 0, 0); g2.drawImage(L1, 0, 0); g2.restore();
  if (p >= 1) {
    const T = (age % 4.5) / 4.5, bx = cx + maxW * (0.9 - T * 1.8);
    g2.save(); g2.setTransform(m); g2.globalCompositeOperation = 'source-atop';
    const sg = g2.createLinearGradient(bx - size, top, bx + size, bot);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,240,0.75)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = sg; g2.fillRect(bx - size * 1.5, top, size * 3, bot - top); g2.restore();
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L2, 0, 0); ctx.restore();
  // ✨ راس النور + الذيل الملفوف + الشرار (وقت الكتابة وبعدها بشوية)
  const lastT = (() => { // آخر لحظة كان لسه بيكتب
    if (p < 1) return age; let lo = 0, hi = age; for (let n = 0; n < 18; n++) { const md = (lo + hi) / 2; if (progAt(seg, md, nWords) >= 1) hi = md; else lo = md; } return hi;
  })();
  const fade = p < 1 ? 1 : Math.max(0, 1 - (age - lastT) / 0.9);
  if (fade > 0 && age > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const swirl = (t, lag) => ({ dx: Math.sin(t * 6.1) * 70 * unit * lag, dy: Math.cos(t * 4.3) * 55 * unit * lag - 25 * unit * lag });
    // الذيل
    const pts = [];
    for (let j = 0; j <= 40; j++) { const lag = j / 40 * 0.8, t = Math.max(0, Math.min(age, lastT) - lag), h = headAt(progAt(seg, t, nWords)), sw = swirl(t, lag / 0.8); pts.push({ x: h.x + sw.dx, y: h.y + sw.dy, w: (1 - j / 40) }); }
    for (let j = 1; j < pts.length; j++) {
      ctx.strokeStyle = `rgba(255,${200 + Math.round(40 * pts[j].w)},120,${0.75 * pts[j].w * fade})`; ctx.lineWidth = (1.5 + 8 * pts[j].w) * unit; ctx.shadowColor = 'rgba(255,180,60,0.9)'; ctx.shadowBlur = 14 * unit; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pts[j - 1].x, pts[j - 1].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
    }
    // الشرار
    ctx.shadowBlur = 0;
    for (let s = 0; s < 130; s++) {
      const lag = (s / 130) * 1.5, tb = Math.min(age, lastT + 0.9) - lag; if (tb < 0 || tb > lastT) continue;
      const h = headAt(progAt(seg, tb, nWords)), dt = age - tb;
      const a = -Math.PI / 2 + (rr(s) - 0.5) * 2.6, v = (30 + rr(s + 1) * 110) * unit;
      const px = h.x + Math.cos(a) * v * dt, py = h.y + Math.sin(a) * v * dt + 18 * unit * dt * dt;
      const al = Math.max(0, 1 - dt / 1.5) * fade, rad = (1.2 + rr(s + 2) * 3.2) * unit;
      ctx.fillStyle = rr(s + 4) > 0.6 ? `rgba(255,255,235,${al})` : `rgba(255,196,80,${al})`;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
    }
    // الراس
    const hd = headAt(p); const sw = swirl(Math.min(age, lastT), 0);
    const R = size * 0.5;
    const hg = ctx.createRadialGradient(hd.x + sw.dx, hd.y + sw.dy, 0, hd.x + sw.dx, hd.y + sw.dy, R);
    hg.addColorStop(0, `rgba(255,255,240,${0.95 * fade})`); hg.addColorStop(0.18, `rgba(255,214,110,${0.75 * fade})`); hg.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = hg; ctx.fillRect(hd.x - R, hd.y - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

// 💨 دخان دهبي بيتشكّل كلام: شريط دخان/نور بيطير عشوائي في الهوا رايح جاي، ويقرّب من الكلام وهو بيتكتب
// ويلف حواليه ويبعد ويرجع، والكلمة بتطلع من الدخان (مغبّشة وبعدين بتوضح). كله من الوقت = ثابت في التصدير.
export const GOLD_MODES = { '': 'من غير', light: '✨ نور دهبي بيكتب الكلام', smoke: '💨 دخان دهبي بيطير ويتشكّل كلام' };
function drawGoldSmoke(ctx, lines, cx, y, size, lineH, seg, font, unit) {
  const W = ctx.canvas.width, H = ctx.canvas.height, age = seg.age ?? 1e3;
  const m = ctx.getTransform(), sc = Math.abs(m.a || 1), VW = W / sc, VH = H / sc;
  const nWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const dur = seg.end != null && seg.start != null ? seg.end - seg.start : 6;
  ctx.save();
  ctx.font = font(size); ctx.direction = 'rtl';
  const ws = lines.map(l => ctx.measureText(l).width), total = ws.reduce((a, b) => a + b, 0) || 1;
  const ly = i => y + size * lineH * (i + 0.5);
  const k = `${W}x${H}|${lines.join('|')}|${size}|${cx}|${y}`;
  if (!L1 || L1.width !== W || L1.height !== H) { L1 = mk(W, H); L2 = mk(W, H); key1 = ''; }
  if (k !== key1) {
    const g = L1.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(m);
    g.font = font(size); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const gr = g.createLinearGradient(0, ly(i) - size * 0.55, 0, ly(i) + size * 0.55);
      gr.addColorStop(0, '#fff6cf'); gr.addColorStop(0.45, '#f2cf6b'); gr.addColorStop(0.75, '#d9a63a'); gr.addColorStop(1, '#a8741c');
      g.shadowColor = 'rgba(255,170,40,0.9)'; g.shadowBlur = 30 * unit; g.fillStyle = gr; g.fillText(l, cx, ly(i));
    });
    key1 = k;
  }
  const wt = seg.wordTimes, t0 = wt?.length ? wt[0] : 0.4;
  const maxW = Math.max(...ws), bottomY = ly(lines.length - 1);
  const pAt = t => progAt(seg, t, nWords);
  const onText = q => { let r = q * total; for (let i = 0; i < lines.length; i++) { if (r <= ws[i] || i === lines.length - 1) return { x: cx + ws[i] / 2 - Math.min(ws[i], r), y: ly(i) }; r -= ws[i]; } return { x: cx, y: ly(0) }; };
  // آخر لحظة كتابة
  let tEnd = dur; { let lo = 0, hi = dur + 2; for (let n = 0; n < 18; n++) { const md = (lo + hi) / 2; if (pAt(md) >= 1) hi = md; else lo = md; } tEnd = hi; }
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  // مكان راس الدخان في أي وقت: تجوال حر في الهوا + انجذاب للكلمة اللي بتتكتب (بيبعد ويرجع)
  const head = t => {
    const wx = cx + Math.sin(t * 0.9 + 1.3) * VW * 0.24 + Math.sin(t * 2.3) * VW * 0.06;
    const wy = (y + bottomY) / 2 + Math.cos(t * 0.7) * VH * 0.14 + Math.sin(t * 1.9 + 0.7) * VH * 0.05;
    const pull = sm((t - (t0 - 0.5)) / 0.5) * (1 - sm((t - tEnd) / 1.2));
    const swoop = 0.55 + 0.45 * Math.cos(t * 2.1);           // بيقرّب ويبعد
    const w = pull * (0.55 + 0.45 * swoop);
    const tp = onText(pAt(t));
    const lx = tp.x + Math.sin(t * 5.3) * 40 * unit, lyy = tp.y - size * 0.2 + Math.cos(t * 4.1) * 30 * unit;
    // البداية: بيطلع من نقطة تحت النص
    const birth = sm(t / 0.5), bx = cx + maxW * 0.35, by = bottomY + size * 2.5;
    const x = (wx * (1 - w) + lx * w), yy = (wy * (1 - w) + lyy * w);
    return { x: bx + (x - bx) * birth, y: by + (yy - by) * birth };
  };
  const fadeAll = 1 - sm((age - tEnd - 1.6) / 1.2);           // الدخان بيختفي بعد ما الكلام يكمل
  // 🌫️ نفخات دخان بتتساب ورا الراس وتكبر وتتلاشى
  ctx.globalCompositeOperation = 'screen';
  if (fadeAll > 0) for (let s = 0; s < 80; s++) {
    const dt = s * 0.035 + 0.02, tb = age - dt; if (tb < 0) continue;
    const h = head(tb), R = (6 + dt * 38 + rr(s) * 8) * unit;
    const px = h.x + (rr(s + 1) - 0.5) * dt * 60 * unit, py = h.y - dt * 25 * unit + (rr(s + 2) - 0.5) * dt * 30 * unit;
    const al = 0.075 * (1 - dt / 2.8) * fadeAll; if (al <= 0) continue;
    const gr = ctx.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, `rgba(255,196,96,${al})`); gr.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = gr; ctx.fillRect(px - R, py - R, R * 2, R * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  // الكلام: اللي اتكتب واضح، وآخر حتة لسه طالعة من الدخان (مغبّشة وشفافة)
  const p = pAt(age - 0.12), rev = p * total, soft = size * 1.6;
  const reveal = (from, to, blur, alpha) => {
    const g2 = L2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, W, H);
    g2.save(); g2.setTransform(m); g2.beginPath(); let r = 0, any = false;
    lines.forEach((l, i) => { const a = Math.max(0, Math.min(ws[i], from - r)), b = Math.max(0, Math.min(ws[i], to - r)); r += ws[i]; if (b > a) { any = true; const xr = cx + ws[i] / 2 + size * 0.2; g2.rect(xr - b - (b >= ws[i] ? size * 0.3 : 0), ly(i) - size * lineH * 0.55, b - a + (a <= 0 ? size * 0.2 : 0) + (b >= ws[i] ? size * 0.3 : 0), size * lineH * 1.1); } });
    if (!any) { g2.restore(); return; }
    g2.clip(); g2.setTransform(1, 0, 0, 1, 0, 0); g2.drawImage(L1, 0, 0); g2.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; if (blur) ctx.filter = `blur(${blur}px)`; ctx.drawImage(L2, 0, 0); ctx.restore();
  };
  reveal(0, Math.max(0, rev - soft), 0, 1);
  if (rev > 0) { reveal(Math.max(0, rev - soft), rev, 0, 0.55); reveal(Math.max(0, rev - soft * 0.5), rev, 7 * unit * sc, 0.8); }
  // 💫 شريط الدخان المنوّر (٣ خيوط ملفوفة) + راس
  if (fadeAll > 0) {
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let j = 0; j < 3; j++) {
      const N = 46, pts = [];
      for (let n = 0; n <= N; n++) { const lag = n / N * 1.1, t = Math.max(0, age - lag), h = head(t); const o = Math.sin(lag * 9 + j * 2.1 + t * 3) * (4 + lag * 26) * unit; pts.push({ x: h.x + o * 0.8, y: h.y + o, w: 1 - n / N }); }
      ctx.shadowColor = 'rgba(255,170,50,0.95)'; ctx.shadowBlur = 24 * unit;
      for (let n = 1; n < pts.length; n++) {
        const a = pts[n].w * fadeAll * (j ? 0.45 : 0.85);
        ctx.strokeStyle = `rgba(255,${190 + Math.round(55 * pts[n].w)},${110 + Math.round(90 * pts[n].w)},${a})`;
        ctx.lineWidth = (j ? 1.6 : 4) * unit + pts[n].w * (j ? 4 : 14) * unit;
        ctx.beginPath(); ctx.moveTo(pts[n - 1].x, pts[n - 1].y); ctx.lineTo(pts[n].x, pts[n].y); ctx.stroke();
      }
    }
    ctx.shadowBlur = 0;
    { // قلب أبيض منوّر جوه الشريط
      let prev = null;
      for (let n = 0; n <= 30; n++) { const lag = n / 30 * 0.55, t = Math.max(0, age - lag), h = head(t), o = Math.sin(lag * 9 + t * 3) * (4 + lag * 26) * unit, pt = { x: h.x + o * 0.8, y: h.y + o };
        if (prev) { ctx.strokeStyle = `rgba(255,255,240,${(1 - n / 30) * 0.9 * fadeAll})`; ctx.lineWidth = (1 + (1 - n / 30) * 4) * unit; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(pt.x, pt.y); ctx.stroke(); }
        prev = pt; }
    }
    // شرار صغير
    for (let s = 0; s < 60; s++) {
      const dt = (s / 60) * 1.2, tb = age - dt; if (tb < 0) continue;
      const h = head(tb), a = rr(s) * Math.PI * 2, v = (20 + rr(s + 1) * 60) * unit;
      const px = h.x + Math.cos(a) * v * dt, py = h.y + Math.sin(a) * v * dt - 15 * unit * dt;
      ctx.fillStyle = `rgba(255,236,190,${Math.max(0, 1 - dt / 1.2) * fadeAll})`;
      ctx.beginPath(); ctx.arc(px, py, (0.8 + rr(s + 3) * 2) * unit, 0, Math.PI * 2); ctx.fill();
    }
    const h = head(age), R = size * 0.5;
    const hg = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, R);
    hg.addColorStop(0, `rgba(255,255,235,${0.9 * fadeAll})`); hg.addColorStop(0.25, `rgba(255,210,110,${0.6 * fadeAll})`); hg.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = hg; ctx.fillRect(h.x - R, h.y - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}
