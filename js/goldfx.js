// كتابة دهب بالنور أو الدخان. التوقيت واحد للمعاينة والتصدير.
export const SMOKE_PALETTES = {
  gold: { name: '🟡 دهبي (الدخان والكتابة دهب)', smoke: ['#ffc460', '#ffe2a0'], core: '#fffbe8', text: ['#fff6cf', '#f2cf6b', '#d9a63a', '#a8741c'], glow: '#ffaa28' },
  blueWhite: { name: '🔵 دخان أزرق + كتابة بيضا', smoke: ['#3d9bff', '#9fdcff'], core: '#eaf6ff', text: ['#ffffff', '#f2f8ff', '#dbeaff', '#bcd6f5'], glow: '#4aa8ff' },
  navyRed: { name: '🔴 دخان كحلي + كتابة حمرا', smoke: ['#1c2a6b', '#3e57b8'], core: '#c9d4ff', text: ['#ff8a8a', '#ff3b3b', '#d61f2c', '#9e0f1a'], glow: '#ff2b3a', dark: true },
  roseWhite: { name: '🌸 دخان وردي + كتابة بيضا', smoke: ['#ff6fae', '#ffc2de'], core: '#fff0f7', text: ['#ffffff', '#fff3f8', '#ffd9ea', '#f5b6d1'], glow: '#ff6fae' },
  emeraldGold: { name: '🟢 دخان زمردي + كتابة دهب', smoke: ['#19d39a', '#a8ffe0'], core: '#eafff7', text: ['#fff6cf', '#f2cf6b', '#d9a63a', '#a8741c'], glow: '#ffbf40' },
  purpleGold: { name: '🟣 دخان بنفسجي ودهبي + كتابة كريمي', smoke: ['#9a5bff', '#ffcf5a'], core: '#fff6e0', text: ['#fffaf0', '#fff0cf', '#f3dca6', '#d8b36a'], glow: '#b47bff' },
  fire: { name: '🔥 دخان نار + كتابة بيضا', smoke: ['#ff4d1a', '#ffb43a'], core: '#fff4dc', text: ['#ffffff', '#fff6e8', '#ffe2b8', '#ffc98a'], glow: '#ff6a1f' },
  silver: { name: '⚪ دخان فضي + كتابة بيضا', smoke: ['#c9d6e3', '#ffffff'], core: '#ffffff', text: ['#ffffff', '#f4f7fa', '#dde4ec', '#b9c4d0'], glow: '#dfe8f2' },
  ink: { name: '⚫ دخان حبر أسود + كتابة غامقة (للخلفيات الفاتحة)', smoke: ['#1a1a1a', '#555555'], core: '#333333', text: ['#3a3a3a', '#1c1c1c', '#111111', '#000000'], glow: '#000000', dark: true },
  rainbow: { name: '🌈 دخان ألوان بيتغيّر + كتابة بيضا', smoke: ['#ff5aa5', '#5ad1ff'], core: '#ffffff', text: ['#ffffff', '#fbfbff', '#eef0ff', '#dfe3ff'], glow: '#b98cff', rainbow: true },
};
export const GOLD_MODES = { '': 'من غير', light: '✨ نور دهبي بيكتب الكلام', smoke: '💨 دخان دهبي بيطير ويتشكّل كلام' };
const rr = n => { const x = Math.sin(n * 91.345 + 3.1) * 43758.5453; return x - Math.floor(x); };
const mk = (w, h) => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));
const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
let L1 = null, L2 = null, key1 = '', FX = null;
const SPR = new Map();
const sprite = (stops) => { const c = mk(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; };
const hexRgb = h => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (h, a) => `rgba(${hexRgb(h).join(',')},${a})`;
const mixHex = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const hueHex = h => { h = ((Math.round(h / 30) * 30) % 360 + 360) % 360; const S = 0.9, L = 0.64, a = S * Math.min(L, 1 - L), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join(''); };
const puff = col => SPR.get('p' + col) || SPR.set('p' + col, sprite([[0, rgba(col, 1)], [0.5, rgba(col, 0.35)], [1, rgba(col, 0)]])).get('p' + col);
const glow = (core, col) => SPR.get('g' + core + col) || SPR.set('g' + core + col, sprite([[0, rgba(core, 1)], [0.2, rgba(col, 0.75)], [1, rgba(col, 0)]])).get('g' + core + col);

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

function setup(ctx, lines, cx, y, size, lineH, font, unit, PAL) {
  const W = ctx.canvas.width, H = ctx.canvas.height, m = ctx.getTransform();
  ctx.font = font(size); ctx.direction = 'rtl';
  const ws = lines.map(l => ctx.measureText(l).width), total = ws.reduce((a, b) => a + b, 0) || 1, maxW = Math.max(...ws);
  const ly = i => y + size * lineH * (i + 0.5);
  const k = JSON.stringify([W,H,lines,ws,ctx.font,size,lineH,unit,cx,y,m.a,m.b,m.c,m.d,m.e,m.f,PAL.text,PAL.glow,PAL.dark]);
  if (!L1 || L1.width !== W || L1.height !== H) { L1 = mk(W, H); L2 = mk(W, H); key1 = ''; }
  if (k !== key1) {
    const g = L1.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(m);
    g.font = font(size); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const gr = g.createLinearGradient(0, ly(i) - size * 0.55, 0, ly(i) + size * 0.55);
      gr.addColorStop(0, PAL.text[0]); gr.addColorStop(0.45, PAL.text[1]); gr.addColorStop(0.75, PAL.text[2]); gr.addColorStop(1, PAL.text[3]);
      g.shadowColor = rgba(PAL.glow, PAL.dark ? 0.35 : 0.9); g.shadowBlur = (PAL.dark ? 10 : 26) * unit; g.fillStyle = gr; g.fillText(l, cx, ly(i));
      g.shadowBlur = 0; g.lineWidth = Math.max(1, size * 0.016); g.strokeStyle = PAL.dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.45)'; g.strokeText(l, cx, ly(i));
    });
    key1 = k;
  }
  const p0 = m.transformPoint({ x: cx - maxW / 2 - size, y: y - size * 0.8 }), p1 = m.transformPoint({ x: cx + maxW / 2 + size, y: ly(lines.length - 1) + size * lineH * 0.8 });
  const bx = Math.max(0, Math.floor(Math.min(p0.x, p1.x))), by = Math.max(0, Math.floor(Math.min(p0.y, p1.y)));
  const box = { x: bx, y: by, w: Math.min(W - bx, Math.ceil(Math.abs(p1.x - p0.x))), h: Math.min(H - by, Math.ceil(Math.abs(p1.y - p0.y))) };
  const onText = q => { let r = q * total; for (let i = 0; i < lines.length; i++) { if (r <= ws[i] || i === lines.length - 1) return { x: cx + ws[i] / 2 - Math.min(ws[i], r), y: ly(i) }; r -= ws[i]; } return { x: cx, y: ly(0) }; };
  // ننسخ الجزء المكشوف بس. التحجيم بيحتفظ بمركز صندوق النص الأصلي.
  const reveal = (from, to, alpha = 1, grow = 0) => {
    if (to <= from || box.w < 2 || box.h < 2) return;
    const direct = !grow && (!ctx.filter || ctx.filter === 'none') && !ctx.shadowBlur && !ctx.shadowOffsetX && !ctx.shadowOffsetY && ctx.shadowColor === 'rgba(0, 0, 0, 0)' && ctx.globalCompositeOperation === 'source-over' && typeof Path2D !== 'undefined';
    const g = direct ? ctx : L2.getContext('2d');
    const path = direct ? new Path2D() : g;
    g.save(); g.setTransform(m); if (!direct) g.beginPath();
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity, r = 0;
    lines.forEach((line, i) => {
      const a = Math.max(0, from - r), b = Math.min(ws[i], to - r); r += ws[i];
      if (b <= a) return;
      const xr = cx + ws[i] / 2, x0 = xr - b - (b >= ws[i] ? size * 0.4 : 0), x1 = xr - a + (a <= 0 ? size * 0.4 : 0);
      const dy = size * lineH * 0.6, y0 = ly(i) - dy, y1 = ly(i) + dy;
      path.rect(x0, y0, x1 - x0, y1 - y0);
      for (const x of [x0,x1]) for (const yy of [y0,y1]) {
        const pt = m.transformPoint({x, y: yy});
        left = Math.min(left,pt.x); right = Math.max(right,pt.x);
        top = Math.min(top,pt.y); bottom = Math.max(bottom,pt.y);
      }
    });
    const x = Math.max(box.x,Math.floor(left)-3), yy = Math.max(box.y,Math.floor(top)-3);
    const w = Math.min(box.x+box.w,Math.ceil(right)+3)-x, h = Math.min(box.y+box.h,Math.ceil(bottom)+3)-yy;
    if (!(w > 0 && h > 0)) { g.restore(); return; }
    if (direct) { g.clip(path); g.globalAlpha = alpha; }
    g.setTransform(1,0,0,1,0,0);
    if (!direct) { g.clearRect(x,yy,w,h); g.clip(); }
    g.drawImage(L1,x,yy,w,h,x,yy,w,h); g.restore();
    if (direct) return;
    ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha = alpha;
    ctx.drawImage(L2,x,yy,w,h,x+(x-box.x-box.w/2)*grow,yy+(yy-box.y-box.h/2)*grow,w*(1+grow),h*(1+grow));
    ctx.restore();
  };
  return { W, H, m, ws, total, maxW, ly, onText, reveal, box };
}

// حدود الدخان والشرار قبل تحويل إحداثياتها لدقة طبقة المؤثرات.
function effectBounds(main, m, W, minY, maxY) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  function include(x,y,r) {
    left = Math.min(left,x-r); right = Math.max(right,x+r);
    top = Math.min(top,y-r); bottom = Math.max(bottom,y+r);
  }
  function paste(op) {
    if (left === Infinity) return;
    const corners = [left,right].flatMap(x => [top,bottom].map(y => m.transformPoint({x,y})));
    const xs = corners.map(p => p.x/2), ys = corners.map(p => p.y/2);
    const x = Math.max(0,Math.floor(Math.min(...xs))-3), y = Math.max(minY,Math.floor(Math.min(...ys))-3);
    const w = Math.min(FX.width,Math.ceil(Math.max(...xs))+3)-x, h = Math.min(maxY,Math.ceil(Math.max(...ys))+3)-y;
    left = top = Infinity; right = bottom = -Infinity;
    if (w <= 0 || h <= 0) return;
    const scale = W / FX.width;
    main.save(); main.setTransform(1,0,0,1,0,0); main.globalCompositeOperation = op;
    main.drawImage(FX,x,y,w,h,x*scale,y*2,w*scale,h*2); main.restore();
    const fx = FX.getContext('2d'); fx.save(); fx.setTransform(1,0,0,1,0,0); fx.clearRect(x,y,w,h); fx.restore();
  }
  return {include,paste};
}

export function drawGoldWrite(ctx, lines, cx, y, size, lineH, seg, font, unit, mode = 'light', opt = {}) {
  const PAL = SMOKE_PALETTES[opt.palette] || SMOKE_PALETTES.gold;
  const SZ = Math.max(0.4, Math.min(2.5, Number(opt.size) || 1)), ROAM = Math.max(0, Math.min(1, opt.roam ?? 0.6));
  const age = seg.age ?? 1e3;
  const nWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const dur = seg.end != null && seg.start != null ? seg.end - seg.start : 6;
  ctx.save();
  const S = setup(ctx, lines, cx, y, size, lineH, font, unit, PAL);
  const pAt = t => progAt(seg, t, nWords);
  let tEnd; { let lo = 0, hi = dur + 2; for (let n = 0; n < 16; n++) { const md = (lo + hi) / 2; if (pAt(md) >= 1) hi = md; else lo = md; } tEnd = hi; }
  const smoke = mode === 'smoke';
  const t0 = seg.wordTimes?.length ? seg.wordTimes[0] : 0.4, bottomY = S.ly(lines.length - 1);
  const head = smoke ? t => {
    const VW = S.W / Math.abs(S.m.a || 1), VH = S.H / Math.abs(S.m.d || 1);
    const ax = S.maxW * 0.55 + (VW * 0.42 - S.maxW * 0.55) * ROAM, ay = size * 3 + (VH * 0.3 - size * 3) * ROAM;
    const wx = cx + Math.sin(t * 0.9 + 1.3) * ax + Math.sin(t * 2.3 + 0.4) * ax * 0.25;
    const wy = (y + bottomY) / 2 + Math.cos(t * 0.7) * ay + Math.sin(t * 1.9 + 0.7) * ay * 0.3;
    const pull = sm((t - (t0 - 0.5)) / 0.5) * (1 - sm((t - tEnd) / 1.2));
    const base = 0.55 - 0.45 * ROAM, swing = 1 - base;
    const w = pull * (base + swing * (0.5 + 0.5 * Math.cos(t * (2.1 - ROAM * 0.9))));
    const tp = S.onText(pAt(t));
    const lx = tp.x + Math.sin(t * 5.3) * 40 * unit, lyy = tp.y - size * 0.2 + Math.cos(t * 4.1) * 30 * unit;
    const birth = sm(t / 0.5), bx = cx + S.maxW * 0.35, by = bottomY + size * 2.5;
    const x = wx * (1 - w) + lx * w, yy = wy * (1 - w) + lyy * w;
    return { x: bx + (x - bx) * birth, y: by + (yy - by) * birth };
  } : t => S.onText(pAt(t));
  const fadeAll = smoke ? 1 - sm((age - tEnd - 1.6) / 1.2) : 1 - sm((age - tEnd) / 0.9);
  const P = puff(PAL.smoke[0]), P2 = puff(PAL.smoke[1]), G = glow(PAL.core, PAL.smoke[0]);
  const LIGHT = PAL.dark ? 'source-over' : 'lighter', SCREEN = PAL.dark ? 'source-over' : 'screen';
  const colAt = (k, t) => PAL.rainbow ? hueHex((t * 60 + k * 120) % 360) : mixHex(PAL.smoke[0], PAL.smoke[1], k);
  const HW = Math.ceil(S.W / 2), HH = Math.ceil(S.H / 2);
  const main = ctx;
  let fx, bounds;
  const active = fadeAll > 0 && age > 0;
  if (active) {
    if (!FX || FX.width !== HW || FX.height !== HH) FX = mk(HW, HH);
    fx = FX.getContext('2d'); fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, HW, HH);
    fx.setTransform(S.m.a / 2, S.m.b / 2, S.m.c / 2, S.m.d / 2, S.m.e / 2, S.m.f / 2);
    const q0 = S.m.transformPoint({ x: 0, y: y - size * (5 + 30 * ROAM) }), q1 = S.m.transformPoint({ x: 0, y: bottomY + size * (6 + 30 * ROAM) });
    const BY0 = Math.max(0, Math.floor(Math.min(q0.y, q1.y) / 2)), BY1 = Math.min(HH, Math.ceil(Math.max(q0.y, q1.y) / 2));
    bounds = effectBounds(main,S.m,S.W,BY0,BY1);
    ctx = fx;
    ctx.globalCompositeOperation = SCREEN;
    const N = smoke ? Math.round(26 + 10 * ROAM) : 10;
    for (let s = 0; s < N; s++) {
      const dt = s * (smoke ? 0.1 : 0.12) + 0.03, tb = age - dt; if (tb < 0 || (!smoke && tb > tEnd)) continue;
      const h = head(tb), R = (smoke ? 10 + dt * 40 : 8 + dt * 22) * unit * SZ;
      const px = h.x + (rr(s + 1) - 0.5) * dt * 50 * unit, py = h.y - dt * 25 * unit;
      ctx.globalAlpha = (smoke ? 0.16 : 0.1) * (PAL.dark ? 1.6 : 1) * (1 - dt / (N * 0.11)) * fadeAll; if (ctx.globalAlpha <= 0) continue;
      bounds.include(px,py,R);
      ctx.drawImage(PAL.rainbow ? puff(hueHex(tb * 60 + s * 40)) : (s % 2 ? P2 : P), px - R, py - R, R * 2, R * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx = main; bounds.paste(SCREEN);
  }
  const p = pAt(age - (smoke ? 0.12 : 0)), rev = p * S.total, soft = size * (smoke ? 1.6 : 0.8);
  S.reveal(0, Math.max(0, rev - soft));
  if (rev > 0) { S.reveal(Math.max(0, rev - soft), rev, 0.55); if (smoke) S.reveal(Math.max(0, rev - soft * 0.5), rev, 0.35, 0.03); }
  if (p >= 1 && age > tEnd + 0.4 && S.box.w > 0 && S.box.h > 0) {
    const T = ((age - tEnd) % 4.5) / 4.5, b = S.box, bx = b.x + b.w * (1.2 - T * 1.4);
    const g2 = L2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(b.x, b.y, b.w, b.h);
    g2.drawImage(L1, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
    g2.globalCompositeOperation = 'source-in';
    const sg = g2.createLinearGradient(bx - b.h, b.y, bx + b.h * 0.3, b.y + b.h);
    sg.addColorStop(0, 'rgba(255,255,240,0)'); sg.addColorStop(0.5, 'rgba(255,255,240,0.8)'); sg.addColorStop(1, 'rgba(255,255,240,0)');
    g2.fillStyle = sg; g2.fillRect(b.x, b.y, b.w, b.h); g2.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(L2, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h); ctx.restore();
  }
  if (active) {
    ctx = fx;
    ctx.globalCompositeOperation = LIGHT; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const tl = Math.min(age, smoke ? age : tEnd);
    const strands = smoke ? 3 : 1, L = smoke ? 1.1 + 0.7 * ROAM : 0.5, NP = smoke ? 40 : 18;
    const path = Array.from({length:NP+1},(_,n) => {
      const lag = n / NP * L, t = Math.max(0,tl-lag);
      return {lag,t,h:head(t)};
    });
    for (let j = 0; j < strands; j++) {
      const pts = path.map(({lag,t,h},n) => {
        const o = smoke ? Math.sin(lag * 9 + j * 2.1 + t * 3) * (4 + lag * 26) * unit * SZ : Math.sin(t * 7) * 14 * unit * (n / NP);
        const x = h.x + o * 0.8, py = h.y + o - (smoke ? 0 : (n / NP) * 18 * unit);
        bounds.include(x,py,Math.max(9*SZ,1.5)*unit);
        return {x,y:py};
      });
      const mainS = j === 0;
      const sc = colAt(j / 2, tl);
      if (j === 0) taper(ctx, pts, 18 * unit * SZ, 3 * unit, colAt(0, tl), 0.14 * fadeAll);
      taper(ctx, pts, (mainS ? 10 : 4) * unit * SZ, 1.5 * unit, sc, (mainS ? 0.8 : 0.45) * fadeAll);
      if (mainS) taper(ctx, pts.slice(0, Math.ceil(NP * 0.55)), 3.5 * unit * SZ, 1 * unit, PAL.core, 0.9 * fadeAll);
    }
    const NS = smoke ? 50 : 60;
    for (let s = 0; s < NS; s++) {
      const dt = (s / NS) * 1.3, tb = age - dt; if (tb < 0 || (!smoke && tb > tEnd)) continue;
      const h = head(tb), a = smoke ? rr(s) * Math.PI * 2 : -Math.PI / 2 + (rr(s) - 0.5) * 2.6, v = (25 + rr(s + 1) * 80) * unit;
      const px = h.x + Math.cos(a) * v * dt, py = h.y + Math.sin(a) * v * dt + 18 * unit * dt * dt;
      const al = Math.max(0, 1 - dt / 1.3) * fadeAll, rad = (1.2 + rr(s + 2) * 2.4) * unit;
      ctx.fillStyle = rr(s + 4) > 0.6 ? rgba(PAL.core, al) : rgba(colAt(rr(s + 5), tb), al);
      bounds.include(px,py,rad/2);
      ctx.fillRect(px - rad / 2, py - rad / 2, rad, rad);
    }
    const hd = head(tl), R = size * (smoke ? 0.5 : 0.55) * Math.sqrt(SZ);
    bounds.include(hd.x,hd.y,R);
    ctx.globalAlpha = fadeAll; ctx.drawImage(G, hd.x - R, hd.y - R, R * 2, R * 2); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx = main; bounds.paste(LIGHT);
  }
  ctx.restore();
}
