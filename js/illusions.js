// 👁️ خدع بصرية مشهورة عالميًا كهوك لأول الفيديو: الشاشة كلها خدعة + جملة قصيرة تشد («بُص على النقطة…»، «أنهي دايرة أكبر؟»)
// بتتعرض قبل الكلام (مقدمة ساكتة بطول الهوك) وبعدين الفيديو يبدأ. كله مرسوم بالكود — من غير صور ولا كريدت.
// الخدع نفسها أفكار علمية معروفة (Lilac chaser، Hermann grid، Ebbinghaus، Müller-Lyer، Café wall، الصورة اللي بتفضل في العين…)، والرسم بتاعنا.

export const ILLUSIONS = {
  ill_lilac: '👁️ نقط بتختفي ونقطة خضرا بتلف (بُص على العلامة)',
  ill_spiral: '🌀 دوامة: بُص فيها وبعدين على الكلام هيتحرك',
  ill_grid: '⚫ عِدّ النقط السودا (مش موجودة!)',
  ill_drift: '🔄 دواير واقفة بس العين شايفاها بتلف',
  ill_circles: '🟠 أنهي دايرة أكبر؟ (الاتنين زي بعض)',
  ill_lines: '📏 أنهي خط أطول؟ (كلهم نفس الطول)',
  ill_cafe: '🧱 خطوط مايلة؟ (كلها مستقيمة)',
  ill_after: '🎨 بُص على النقطة… والصورة الأبيض وأسود تتلوّن',
};
// المدة اللي الخدعة محتاجاها علشان تشتغل (بتتحط لوحدها لما تختارها)
export const ILLUSION_SECS = { ill_lilac: 8, ill_spiral: 10, ill_grid: 5, ill_drift: 5, ill_circles: 6, ill_lines: 6, ill_cafe: 6, ill_after: 12 };
export const isIllusion = k => !!ILLUSIONS[k];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => x * x * (3 - 2 * x);
const TAU = Math.PI * 2;

// الجملة اللي فوق: خط عريض بحواف غامقة عشان تتقري على أي حاجة
function caption(g, W, H, text, y = 0.1, alpha = 1) {
  if (!text || alpha <= 0) return;
  const u = Math.min(W, H), size = Math.round(u * 0.058);
  g.save(); g.globalAlpha *= alpha;
  g.font = `bold ${size}px "Cairo", "Tajawal", "Noto Naskh Arabic", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  // سطرين لو طويلة
  const words = text.split(' '), lines = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > W * 0.88 && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  lines.forEach((ln, i) => {
    const yy = H * y + i * size * 1.25;
    g.lineWidth = size * 0.16; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineJoin = 'round'; g.strokeText(ln, W / 2, yy);
    g.fillStyle = '#ffffff'; g.fillText(ln, W / 2, yy);
  });
  g.restore();
}
// كلام قبل/بعد الكشف: آخر ٣٥٪ من المدة بيتقلب للإجابة
const phase = (t, secs, at = 0.62) => clamp((t / secs - at) / 0.12);

function lilac(g, W, H, t) {
  g.fillStyle = '#bdbdbd'; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H), cx = W / 2, cy = H / 2, R = u * 0.32, r = u * 0.05, gone = Math.floor(t * 8) % 12;
  for (let i = 0; i < 12; i++) {
    if (i === gone) continue;
    const a = i / 12 * TAU - Math.PI / 2, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    const grd = g.createRadialGradient(x, y, 0, x, y, r * 1.6);
    grd.addColorStop(0, 'rgba(214,72,214,0.95)'); grd.addColorStop(0.55, 'rgba(214,72,214,0.55)'); grd.addColorStop(1, 'rgba(214,72,214,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r * 1.6, 0, TAU); g.fill();
  }
  g.strokeStyle = '#000'; g.lineWidth = Math.max(2, u * 0.007);
  g.beginPath(); g.moveTo(cx - u * 0.025, cy); g.lineTo(cx + u * 0.025, cy); g.moveTo(cx, cy - u * 0.025); g.lineTo(cx, cy + u * 0.025); g.stroke();
  caption(g, W, H, 'ثبّت عينك على العلامة ➕ وماتحرّكهاش… النقط البمبي هتختفي ونقطة خضرا هتلف 👀', H > W ? 0.12 : 0.09);
}

function spiral(g, W, H, t, secs) {
  const u = Math.max(W, H), cx = W / 2, cy = H / 2, rot = t * 2.4, arms = 12, Rm = u * 0.75;
  g.fillStyle = '#111'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f4f4f4';
  for (let k = 0; k < arms; k += 2) {
    g.beginPath();
    const a0 = k / arms * TAU, a1 = (k + 1) / arms * TAU;
    for (let i = 0; i <= 40; i++) { const r = Rm * i / 40, tw = r / Rm * 5; const a = a0 + tw + rot; i ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx, cy); }
    for (let i = 40; i >= 0; i--) { const r = Rm * i / 40, tw = r / Rm * 5; const a = a1 + tw + rot; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.closePath(); g.fill();
  }
  g.fillStyle = '#e0352b'; g.beginPath(); g.arc(cx, cy, Math.min(W, H) * 0.018, 0, TAU); g.fill();
  const left = Math.max(0, Math.ceil(secs - t));
  caption(g, W, H, t < secs - 1.2 ? `بُص على النقطة الحمرا لحد ما الدوامة تقف (${left})… وبعدها بُص على الكلام 😵‍💫` : 'دلوقتي بُص على الكلام 👇', 0.1);
}

function grid(g, W, H, t) {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H), step = u * 0.11 * (1 + t * 0.015), lw = step * 0.17, ox = (W % step) / 2, oy = (H % step) / 2;
  g.fillStyle = '#808080';
  for (let x = ox; x < W; x += step) g.fillRect(x - lw / 2, 0, lw, H);
  for (let y = oy; y < H; y += step) g.fillRect(0, y - lw / 2, W, lw);
  g.fillStyle = '#fff';
  for (let x = ox; x < W; x += step) for (let y = oy; y < H; y += step) { g.beginPath(); g.arc(x, y, lw * 0.75, 0, TAU); g.fill(); }
  caption(g, W, H, 'عِدّ النقط السودا اللي بتشوفها 🤔', 0.08);
}

// دواير بحلقات متكررة (أسود ← غامق ← أبيض ← فاتح): العين شايفاها بتلف وهي واقفة
function drift(g, W, H, t) {
  g.fillStyle = '#1f6f6a'; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H), R = u * 0.17, cols = Math.max(2, Math.round(W / (R * 2.3))), rows = Math.max(2, Math.round(H / (R * 2.3)));
  const seq = ['#000000', '#2a6fc9', '#ffffff', '#f2c230'];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const cx = (i + 0.5) * W / cols, cy = (j + 0.5) * H / rows, dir = (i + j) % 2 ? 1 : -1;
    for (let ring = 4; ring >= 1; ring--) {
      const rr = R * ring / 4, n = 10 + ring * 4;
      for (let s = 0; s < n; s++) {
        const a0 = s / n * TAU, a1 = (s + 1) / n * TAU;
        g.fillStyle = seq[(dir > 0 ? s : n - s) % 4];
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, rr, a0, a1); g.closePath(); g.fill();
      }
      g.fillStyle = ring % 2 ? '#1f6f6a' : '#e8e2d0';
      g.beginPath(); g.arc(cx, cy, rr * 0.86, 0, TAU); g.fill();
    }
  }
  caption(g, W, H, 'الصورة دي واقفة… مش بتتحرك خالص 😳 حرّك عينك عليها', 0.07);
}

function circles(g, W, H, t, secs) {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H), wide = W > H, c1 = wide ? [W * 0.3, H * 0.55] : [W * 0.5, H * 0.33], c2 = wide ? [W * 0.7, H * 0.55] : [W * 0.5, H * 0.72];
  const r = u * 0.06, rev = phase(t, secs), slide = ease(clamp((t / secs - 0.72) / 0.18));
  g.save(); g.globalAlpha = 1 - rev * 0.85; g.fillStyle = '#8a8f99';
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.beginPath(); g.arc(c1[0] + Math.cos(a) * r * 3.2, c1[1] + Math.sin(a) * r * 3.2, r * 1.4, 0, TAU); g.fill(); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.arc(c2[0] + Math.cos(a) * r * 1.55, c2[1] + Math.sin(a) * r * 1.55, r * 0.42, 0, TAU); g.fill(); }
  g.restore();
  // في الكشف: الدايرتين بيقربوا من بعض لحد ما يبانوا نفس المقاس
  const mx = (c1[0] + c2[0]) / 2, my = (c1[1] + c2[1]) / 2;
  const p1 = [c1[0] + (mx - r * 1.1 - c1[0]) * slide * (wide ? 1 : 0), c1[1] + (my - r * 1.1 - c1[1]) * slide * (wide ? 0 : 1)];
  const p2 = [c2[0] + (mx + r * 1.1 - c2[0]) * slide * (wide ? 1 : 0), c2[1] + (my + r * 1.1 - c2[1]) * slide * (wide ? 0 : 1)];
  g.fillStyle = '#f07c1b';
  for (const [x, y] of [p1, p2]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  caption(g, W, H, 'أنهي دايرة برتقاني أكبر؟ 🤔', 0.1, 1 - rev);
  caption(g, W, H, 'الاتنين نفس المقاس بالظبط 🤯', 0.1, rev);
}

function lines(g, W, H, t, secs) {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H), L = Math.min(W * 0.6, u * 0.7), x0 = (W - L) / 2, x1 = x0 + L, fin = u * 0.07, rev = phase(t, secs);
  const ys = [0.36, 0.56, 0.76].map(k => H * k);
  g.strokeStyle = '#1d1b18'; g.lineWidth = Math.max(3, u * 0.012); g.lineCap = 'round';
  ys.forEach((y, i) => {
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    const d = i === 0 ? 1 : i === 1 ? -1 : 0; // أسهم لبرّه / لجوّه / من غير
    if (!d) return;
    for (const [x, s] of [[x0, -1], [x1, 1]]) { g.beginPath(); g.moveTo(x - s * fin * d, y - fin); g.lineTo(x, y); g.lineTo(x - s * fin * d, y + fin); g.stroke(); }
  });
  if (rev > 0) { g.save(); g.globalAlpha = rev; g.strokeStyle = '#e0352b'; g.lineWidth = Math.max(2, u * 0.006); g.setLineDash([u * 0.02, u * 0.015]); for (const x of [x0, x1]) { g.beginPath(); g.moveTo(x, ys[0] - fin * 1.6); g.lineTo(x, ys[2] + fin * 1.6); g.stroke(); } g.restore(); }
  caption(g, W, H, 'أنهي خط أطول؟ 👀', 0.14, 1 - rev);
  caption(g, W, H, 'التلاتة نفس الطول بالظبط 📏', 0.14, rev);
}

function cafe(g, W, H, t, secs) {
  g.fillStyle = '#7d7d7d'; g.fillRect(0, 0, W, H);
  const u = Math.min(W, H), tile = u * 0.12, mort = Math.max(3, tile * 0.09), rows = Math.ceil(H / tile) + 1, rev = phase(t, secs);
  const shifts = [0, 0.25, 0.5, 0.25];
  for (let r = 0; r < rows; r++) {
    const y = r * tile, off = shifts[r % 4] * tile * 2;
    for (let x = -tile * 2 + off, i = 0; x < W + tile; x += tile, i++) { g.fillStyle = i % 2 ? '#ffffff' : '#000000'; g.fillRect(x, y + mort / 2, tile, tile - mort); }
  }
  if (rev > 0) { g.save(); g.globalAlpha = rev; g.strokeStyle = '#e0352b'; g.lineWidth = Math.max(2, mort * 0.9); for (let r = 1; r < rows; r++) { g.beginPath(); g.moveTo(0, r * tile); g.lineTo(W, r * tile); g.stroke(); } g.restore(); }
  caption(g, W, H, 'الخطوط الرمادي دي مايلة؟ 🤔', 0.1, 1 - rev);
  caption(g, W, H, 'كلها مستقيمة ومتوازية 📏🤯', 0.1, rev);
}

// الصورة السالبة: بُص على النقطة، وبعدها الصورة الأبيض وأسود بتبان ملوّنة في عينك
function after(g, W, H, t, secs) {
  const cv = g.canvas, flip = t >= secs - 2.2;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.filter = flip ? 'grayscale(1)' : 'invert(1) saturate(1.8) contrast(1.1)';
  try { g.drawImage(cv, 0, 0); } catch { /* مفيش */ }
  g.filter = 'none'; g.restore();
  const u = Math.min(W, H);
  g.fillStyle = flip ? '#000' : '#e0352b'; g.beginPath(); g.arc(W / 2, H / 2, u * 0.014, 0, TAU); g.fill();
  const left = Math.max(0, Math.ceil(secs - 2.2 - t));
  caption(g, W, H, flip ? 'الصورة دلوقتي أبيض وأسود… شايفها ملوّنة؟ 😮' : `ثبّت عينك على النقطة الحمرا وماتحرّكهاش (${left}) 👁️`, 0.1);
}

export function drawIllusion(g, W, H, kind, t, secs) {
  if (kind === 'ill_lilac') lilac(g, W, H, t);
  else if (kind === 'ill_spiral') spiral(g, W, H, t, secs);
  else if (kind === 'ill_grid') grid(g, W, H, t);
  else if (kind === 'ill_drift') drift(g, W, H, t);
  else if (kind === 'ill_circles') circles(g, W, H, t, secs);
  else if (kind === 'ill_lines') lines(g, W, H, t, secs);
  else if (kind === 'ill_cafe') cafe(g, W, H, t, secs);
  else if (kind === 'ill_after') after(g, W, H, t, secs);
}
