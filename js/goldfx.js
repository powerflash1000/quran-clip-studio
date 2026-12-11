// ✨ كتابة دهب: «نور» (راس منوّرة بتكتب الكلام) أو «دخان» (شريط دخان دهبي بيطير ويتشكّل كلام).
// كله محسوب من الوقت (ثابت بين المعاينة والتصدير). مكتوب علشان يبقى خفيف: من غير shadowBlur ولا filter في كل فريم،
// الدخان صور صغيرة جاهزة (sprite)، والتركيب على مساحة الكلام بس مش الشاشة كلها.
export const GOLD_MODES = { '': 'من غير', light: '✨ نور دهبي بيكتب الكلام', smoke: '💨 دخان دهبي بيطير ويتشكّل كلام' };
const rr = n => { const x = Math.sin(n * 91.345 + 3.1) * 43758.5453; return x - Math.floor(x); };
const mk = (w, h) => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));
const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
let L1 = null, L2 = null, key1 = '', PUFF = null, GLOW = null, FX = null;
const sprite = (stops) => { const c = mk(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; };
const puff = () => PUFF || (PUFF = sprite([[0, 'rgba(255,196,96,1)'], [0.5, 'rgba(255,180,80,0.35)'], [1, 'rgba(255,170,60,0)']]));
const glow = () => GLOW || (GLOW = sprite([[0, 'rgba(255,255,238,1)'], [0.2, 'rgba(255,214,110,0.75)'], [1, 'rgba(255,170,40,0)']]));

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

// خط متدرّج العرض: بنقسمه ٥ حتت وكل حتة path واحد (بدل stroke لكل نقطة)
function taper(ctx, pts, wMax, wMin, color, alpha) {
  const B = 4, n = pts.length - 1; if (n < 1) return;
  for (let b = 0; b < B; b++) {
    const i0 = Math.floor(b * n / B), i1 = Math.floor((b + 1) * n / B); if (i1 <= i0) continue;
    const k = 1 - (b + 0.5) / B;
    ctx.globalAlpha = alpha * k; ctx.lineWidth = wMin + (wMax - wMin) * k; ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(pts[i0].x, pts[i0].y); for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function setup(ctx, lines, cx, y, size, lineH, font, unit) {
  const W = ctx.canvas.width, H = ctx.canvas.height, m = ctx.getTransform();
  ctx.font = font(size); ctx.direction = 'rtl';
  const ws = lines.map(l => ctx.measureText(l).width), total = ws.reduce((a, b) => a + b, 0) || 1, maxW = Math.max(...ws);
  const ly = i => y + size * lineH * (i + 0.5);
  const k = `${W}x${H}|${lines.join('|')}|${size}|${cx}|${y}|${m.a},${m.e},${m.f}`;
  if (!L1 || L1.width !== W || L1.height !== H) { L1 = mk(W, H); L2 = mk(W, H); key1 = ''; }
  if (k !== key1) {
    const g = L1.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(m);
    g.font = font(size); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const gr = g.createLinearGradient(0, ly(i) - size * 0.55, 0, ly(i) + size * 0.55);
      gr.addColorStop(0, '#fff6cf'); gr.addColorStop(0.45, '#f2cf6b'); gr.addColorStop(0.75, '#d9a63a'); gr.addColorStop(1, '#a8741c');
      g.shadowColor = 'rgba(255,170,40,0.9)'; g.shadowBlur = 26 * unit; g.fillStyle = gr; g.fillText(l, cx, ly(i)); // الضل مرة واحدة وقت الكاش
      g.shadowBlur = 0; g.lineWidth = Math.max(1, size * 0.016); g.strokeStyle = 'rgba(255,248,220,0.5)'; g.strokeText(l, cx, ly(i));
    });
    key1 = k;
  }
  // مساحة الكلام على الشاشة (بالبكسل الحقيقي)
  const p0 = m.transformPoint({ x: cx - maxW / 2 - size, y: y - size * 0.8 }), p1 = m.transformPoint({ x: cx + maxW / 2 + size, y: ly(lines.length - 1) + size * lineH * 0.8 });
  const bx = Math.max(0, Math.floor(Math.min(p0.x, p1.x))), by = Math.max(0, Math.floor(Math.min(p0.y, p1.y)));
  const box = { x: bx, y: by, w: Math.min(W - bx, Math.ceil(Math.abs(p1.x - p0.x))), h: Math.min(H - by, Math.ceil(Math.abs(p1.y - p0.y))) };
  const onText = q => { let r = q * total; for (let i = 0; i < lines.length; i++) { if (r <= ws[i] || i === lines.length - 1) return { x: cx + ws[i] / 2 - Math.min(ws[i], r), y: ly(i) }; r -= ws[i]; } return { x: cx, y: ly(0) }; };
  // يرسم من الكلام الحتة [from..to] (بالعرض على السطور) بشفافية وتكبير بسيط
  const reveal = (from, to, alpha = 1, grow = 0) => {
    if (to <= from || box.w < 2 || box.h < 2) return;
    const g2 = L2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(box.x, box.y, box.w, box.h);
    g2.save(); g2.setTransform(m); g2.beginPath(); let r = 0;
    lines.forEach((l, i) => { const a = Math.max(0, Math.min(ws[i], from - r)), b = Math.max(0, Math.min(ws[i], to - r)); r += ws[i]; if (b > a) { const xr = cx + ws[i] / 2; const ext = (a <= 0 ? size * 0.4 : 0), ext2 = (b >= ws[i] ? size * 0.4 : 0); g2.rect(xr - b - ext2, ly(i) - size * lineH * 0.6, b - a + ext + ext2, size * lineH * 1.2); } });
    g2.clip(); g2.setTransform(1, 0, 0, 1, 0, 0); g2.drawImage(L1, box.x, box.y, box.w, box.h, box.x, box.y, box.w, box.h); g2.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha;
    if (grow) { const gx = box.w * grow, gy = box.h * grow; ctx.drawImage(L2, box.x, box.y, box.w, box.h, box.x - gx / 2, box.y - gy / 2, box.w + gx, box.h + gy); }
    else ctx.drawImage(L2, box.x, box.y, box.w, box.h, box.x, box.y, box.w, box.h);
    ctx.restore();
  };
  return { W, H, m, ws, total, maxW, ly, onText, reveal, box };
}

export function drawGoldWrite(ctx, lines, cx, y, size, lineH, seg, font, unit, mode = 'light') {
  const age = seg.age ?? 1e3;
  const nWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const dur = seg.end != null && seg.start != null ? seg.end - seg.start : 6;
  ctx.save();
  const S = setup(ctx, lines, cx, y, size, lineH, font, unit);
  const pAt = t => progAt(seg, t, nWords);
  let tEnd; { let lo = 0, hi = dur + 2; for (let n = 0; n < 16; n++) { const md = (lo + hi) / 2; if (pAt(md) >= 1) hi = md; else lo = md; } tEnd = hi; }
  const smoke = mode === 'smoke';
  const t0 = seg.wordTimes?.length ? seg.wordTimes[0] : 0.4, bottomY = S.ly(lines.length - 1);
  // مكان الراس في أي وقت
  const head = smoke ? t => {
    const wx = cx + Math.sin(t * 0.9 + 1.3) * S.maxW * 0.55 + Math.sin(t * 2.3) * S.maxW * 0.12;
    const wy = (y + bottomY) / 2 + Math.cos(t * 0.7) * size * 3 + Math.sin(t * 1.9 + 0.7) * size;
    const pull = sm((t - (t0 - 0.5)) / 0.5) * (1 - sm((t - tEnd) / 1.2));
    const w = pull * (0.55 + 0.45 * Math.cos(t * 2.1));
    const tp = S.onText(pAt(t));
    const lx = tp.x + Math.sin(t * 5.3) * 40 * unit, lyy = tp.y - size * 0.2 + Math.cos(t * 4.1) * 30 * unit;
    const birth = sm(t / 0.5), bx = cx + S.maxW * 0.35, by = bottomY + size * 2.5;
    const x = wx * (1 - w) + lx * w, yy = wy * (1 - w) + lyy * w;
    return { x: bx + (x - bx) * birth, y: by + (yy - by) * birth };
  } : t => { const h = S.onText(pAt(t)); return { x: h.x + Math.sin(t * 6.1) * 0.0, y: h.y }; };
  const fadeAll = smoke ? 1 - sm((age - tEnd - 1.6) / 1.2) : 1 - sm((age - tEnd) / 0.9);
  const P = puff(), G = glow();
  // الدخان والشريط والشرار بيترسموا في طبقة بنص الدقة (أخف ٤ مرات) وبعدين بتتكبّر — النور الناعم مش محتاج دقة كاملة
  const HW = Math.ceil(S.W / 2), HH = Math.ceil(S.H / 2);
  if (!FX || FX.width !== HW || FX.height !== HH) FX = mk(HW, HH);
  const fx = FX.getContext('2d'); fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, HW, HH);
  fx.setTransform(S.m.a / 2, S.m.b / 2, S.m.c / 2, S.m.d / 2, S.m.e / 2, S.m.f / 2);
  const main = ctx; ctx = fx; let fxUsed = false;
  // الشريط اللي بيتلزق: حوالين الكلام بس (مش الشاشة كلها)
  const q0 = S.m.transformPoint({ x: 0, y: y - size * 5 }), q1 = S.m.transformPoint({ x: 0, y: bottomY + size * 6 });
  const BY0 = Math.max(0, Math.floor(Math.min(q0.y, q1.y) / 2)), BY1 = Math.min(HH, Math.ceil(Math.max(q0.y, q1.y) / 2));
  const paste = op => { if (BY1 <= BY0) return; main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.globalCompositeOperation = op; main.drawImage(FX, 0, BY0, HW, BY1 - BY0, 0, BY0 * 2, S.W, (BY1 - BY0) * 2); main.restore(); };
  // 🌫️ دخان (صور جاهزة)
  if (fadeAll > 0 && age > 0) { fxUsed = true;
    ctx.globalCompositeOperation = 'screen';
    const N = smoke ? 26 : 10;
    for (let s = 0; s < N; s++) {
      const dt = s * (smoke ? 0.1 : 0.12) + 0.03, tb = age - dt; if (tb < 0 || (!smoke && tb > tEnd)) continue;
      const h = head(tb), R = (smoke ? 10 + dt * 40 : 8 + dt * 22) * unit;
      const px = h.x + (rr(s + 1) - 0.5) * dt * 50 * unit, py = h.y - dt * 25 * unit;
      ctx.globalAlpha = (smoke ? 0.16 : 0.1) * (1 - dt / (N * 0.11)) * fadeAll; if (ctx.globalAlpha <= 0) continue;
      ctx.drawImage(P, px - R, py - R, R * 2, R * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // الدخان (تحت الكلام) يتلزق على الشاشة
  ctx = main;
  if (fxUsed) { paste('screen'); fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, BY0, HW, BY1 - BY0); fx.setTransform(S.m.a / 2, S.m.b / 2, S.m.c / 2, S.m.d / 2, S.m.e / 2, S.m.f / 2); fxUsed = false; }
  // الكلام: اللي اتكتب واضح، وآخر حتة طالعة (شفافة ومكبّرة سنة = إحساس إنها بتتشكّل)
  const p = pAt(age - (smoke ? 0.12 : 0)), rev = p * S.total, soft = size * (smoke ? 1.6 : 0.8);
  S.reveal(0, Math.max(0, rev - soft));
  if (rev > 0) { S.reveal(Math.max(0, rev - soft), rev, 0.55); if (smoke) S.reveal(Math.max(0, rev - soft * 0.5), rev, 0.35, 0.03); }
  // لمعة بعد ما يكمل (على مساحة الكلام بس)
  if (p >= 1 && age > tEnd + 0.4) {
    const T = ((age - tEnd) % 4.5) / 4.5, b = S.box, bx = b.x + b.w * (1.2 - T * 1.4);
    const g2 = L2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(b.x, b.y, b.w, b.h);
    g2.drawImage(L1, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
    g2.globalCompositeOperation = 'source-in';
    const sg = g2.createLinearGradient(bx - b.h, b.y, bx + b.h * 0.3, b.y + b.h);
    sg.addColorStop(0, 'rgba(255,255,240,0)'); sg.addColorStop(0.5, 'rgba(255,255,240,0.8)'); sg.addColorStop(1, 'rgba(255,255,240,0)');
    g2.fillStyle = sg; g2.fillRect(b.x, b.y, b.w, b.h); g2.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(L2, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h); ctx.restore();
  }
  // 💫 الذيل/الشريط + شرار + راس (في الطبقة الخفيفة)
  if (fadeAll > 0 && age > 0) { ctx = fx; fxUsed = true;
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const tl = Math.min(age, smoke ? age : tEnd);
    const strands = smoke ? 3 : 1, L = smoke ? 1.1 : 0.5, NP = smoke ? 36 : 18;
    for (let j = 0; j < strands; j++) {
      const pts = [];
      for (let n = 0; n <= NP; n++) { const lag = n / NP * L, t = Math.max(0, tl - lag), h = head(t); const o = smoke ? Math.sin(lag * 9 + j * 2.1 + t * 3) * (4 + lag * 26) * unit : Math.sin(t * 7) * 14 * unit * (n / NP); pts.push({ x: h.x + o * 0.8, y: h.y + o - (smoke ? 0 : (n / NP) * 18 * unit) }); }
      const mainS = j === 0;
      if (j === 0) taper(ctx, pts, 18 * unit, 3 * unit, 'rgb(255,170,60)', 0.14 * fadeAll);   // هالة
      taper(ctx, pts, (mainS ? 10 : 4) * unit, 1.5 * unit, 'rgb(255,206,120)', (mainS ? 0.8 : 0.45) * fadeAll);
      if (mainS) taper(ctx, pts.slice(0, Math.ceil(NP * 0.55)), 3.5 * unit, 1 * unit, 'rgb(255,255,240)', 0.9 * fadeAll); // قلب أبيض
    }
    // شرار
    const NS = smoke ? 50 : 60;
    for (let s = 0; s < NS; s++) {
      const dt = (s / NS) * 1.3, tb = age - dt; if (tb < 0 || (!smoke && tb > tEnd)) continue;
      const h = head(tb), a = smoke ? rr(s) * Math.PI * 2 : -Math.PI / 2 + (rr(s) - 0.5) * 2.6, v = (25 + rr(s + 1) * 80) * unit;
      const px = h.x + Math.cos(a) * v * dt, py = h.y + Math.sin(a) * v * dt + 18 * unit * dt * dt;
      const al = Math.max(0, 1 - dt / 1.3) * fadeAll, rad = (1.2 + rr(s + 2) * 2.4) * unit;
      ctx.fillStyle = rr(s + 4) > 0.6 ? `rgba(255,255,235,${al})` : `rgba(255,196,80,${al})`;
      ctx.fillRect(px - rad / 2, py - rad / 2, rad, rad);
    }
    const hd = head(tl), R = size * (smoke ? 0.5 : 0.55);
    ctx.globalAlpha = fadeAll; ctx.drawImage(G, hd.x - R, hd.y - R, R * 2, R * 2); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx = main;
  }
  if (fxUsed) paste('lighter');
  ctx.restore();
}
