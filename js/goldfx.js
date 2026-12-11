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

export function drawGoldWrite(ctx, lines, cx, y, size, lineH, seg, font, unit) {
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
    gr.addColorStop(0, 'rgba(255,214,150,0.10)'); gr.addColorStop(1, 'rgba(255,214,150,0)');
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
    const R = size * 0.72;
    const hg = ctx.createRadialGradient(hd.x + sw.dx, hd.y + sw.dy, 0, hd.x + sw.dx, hd.y + sw.dy, R);
    hg.addColorStop(0, `rgba(255,255,240,${0.95 * fade})`); hg.addColorStop(0.18, `rgba(255,214,110,${0.75 * fade})`); hg.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = hg; ctx.fillRect(hd.x - R, hd.y - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}
