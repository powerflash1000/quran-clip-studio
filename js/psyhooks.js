// 🧠 هوكات مبنية على نفسية اللي بيقلّب:
// • اللي بيقلّب وهو فاضي/زهقان: حاجة "مش في مكانها" تكسر الإيقاع (إشعار، شريط تحميل، رسالة بتتكتب) + سؤال يخصه هو.
// • اللي بيدوّر على قرآن: يعرف على طول إن ده اللي بيدور عليه (بحث «آيات تريّح القلب»، «٣٠ ثانية بس»).
// • اللي جاي من ريلز أغاني وتفاهة: كلام مباشر ليه («استنى… دي ليك»)، إحساس بيعيشه («لو قلبك تعبان»)، «ارفع الصوت».
// كله مرسوم بالكود. الجملة تتغيّر من «نص الهوك» (style.hookText) — والآية نفسها مابتتكتبش هنا أبدًا.

export const PSY_HOOKS = {
  psy_volume: '🔊 «ارفع الصوت واسمعها للآخر» (سماعة بتنبض)',
  psy_notify: '💌 إشعار رسالة نازل من فوق «الآية دي علشانك»',
  psy_timer: '⏳ «٣٠ ثانية بس من وقتك» (عداد بيلف)',
  psy_loading: '📶 «جاري تحميل راحة البال… ٩٩٪»',
  psy_typing: '💬 رسالة بتتكتب «…» وبعدين سؤال ليك',
  psy_search: '🔍 بحث بيتكتب «آيات تريّح القلب»',
  psy_heart: '💓 رسم قلب بيهدى «لو قلبك تعبان…»',
  psy_stop: '✋ «استنى… دي ليك انت»',
};
// المدة، وهل بياخد الشاشة كلها (مقدمة قبل الكلام) ولا فوق الفيديو من أوله
export const PSY_META = {
  psy_volume: { secs: 3, lead: false, text: 'ارفع الصوت 🔊 واسمعها للآخر' },
  psy_notify: { secs: 3.5, lead: false, text: 'الآية اللي جاية دي مكتوبة علشانك 🤍' },
  psy_timer: { secs: 3, lead: false, text: '٣٠ ثانية بس من وقتك ⏳' },
  psy_loading: { secs: 3.5, lead: false, text: 'جاري تحميل راحة البال…' },
  psy_typing: { secs: 4, lead: true, text: 'إمتى آخر مرة سمعت القرآن بقلبك؟' },
  psy_search: { secs: 4, lead: true, text: 'آيات تريّح القلب 🤍' },
  psy_heart: { secs: 4, lead: true, text: 'لو قلبك تعبان… اسمع دي' },
  psy_stop: { secs: 2.5, lead: true, text: 'استنى… دي ليك انت' },
};
export const isPsy = k => !!PSY_HOOKS[k];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => x * x * (3 - 2 * x);
const back = x => { const c = 1.7; x = clamp(x); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const TAU = Math.PI * 2;
const FONT = '"Cairo", "Tajawal", "Noto Naskh Arabic", sans-serif';
const toAr = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function txt(g, s, x, y, size, { color = '#fff', stroke = 'rgba(0,0,0,.8)', align = 'center', weight = 'bold', maxW = 0 } = {}) {
  g.font = `${weight} ${Math.round(size)}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.direction = 'rtl';
  if (maxW) while (g.measureText(s).width > maxW && size > 10) { size *= 0.92; g.font = `${weight} ${Math.round(size)}px ${FONT}`; }
  if (stroke) { g.lineWidth = size * 0.16; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
}

// 🔊 سماعة + موجات بتطلع + الجملة (فوق الفيديو، تحت شوية)
function volume(g, W, H, t, s, text) {
  const u = Math.min(W, H), cx = W / 2, cy = H * 0.3, k = back(t / 0.5);
  g.save(); g.translate(cx, cy); g.scale(k, k);
  g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(0, 0, u * 0.13, 0, TAU); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(-u * 0.06, -u * 0.025); g.lineTo(-u * 0.03, -u * 0.025); g.lineTo(u * 0.01, -u * 0.06); g.lineTo(u * 0.01, u * 0.06); g.lineTo(-u * 0.03, u * 0.025); g.lineTo(-u * 0.06, u * 0.025); g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = u * 0.012; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const p = (t * 1.6 - i * 0.25) % 1; if (p < 0) continue; g.globalAlpha = 1 - p; g.beginPath(); g.arc(u * 0.01, 0, u * (0.04 + i * 0.025 + p * 0.02), -0.8, 0.8); g.stroke(); }
  g.restore();
  txt(g, text, cx, cy + u * 0.2, u * 0.065, { maxW: W * 0.9 });
}

// 💌 إشعار نازل من فوق (شكل عام — مش تطبيق معيّن)
function notify(g, W, H, t, s, text) {
  const u = Math.min(W, H), w = Math.min(W * 0.92, u * 1.1), h = u * 0.17, x = (W - w) / 2;
  const inP = back(t / 0.45), outP = ease(clamp((t - s + 0.5) / 0.4)), y = -h + (H * 0.04 + h) * inP - (H * 0.04 + h) * outP;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = u * 0.04; g.shadowOffsetY = u * 0.01;
  g.fillStyle = 'rgba(245,245,247,.96)'; rrect(g, x, y, w, h, h * 0.28); g.fill();
  g.shadowColor = 'transparent';
  const ic = h * 0.52, ix = x + w - h * 0.2 - ic, iy = y + (h - ic) / 2;
  const grd = g.createLinearGradient(ix, iy, ix, iy + ic); grd.addColorStop(0, '#3fbf8f'); grd.addColorStop(1, '#1f7a5c');
  g.fillStyle = grd; rrect(g, ix, iy, ic, ic, ic * 0.24); g.fill();
  txt(g, '🤍', ix + ic / 2, iy + ic / 2 + ic * 0.04, ic * 0.55, { stroke: null });
  const tx = ix - h * 0.18;
  txt(g, 'رسالة ليك', tx, y + h * 0.33, h * 0.2, { color: '#111', stroke: null, align: 'right' });
  txt(g, 'الآن', x + h * 0.22, y + h * 0.33, h * 0.16, { color: '#777', stroke: null, align: 'left', weight: 'normal' });
  txt(g, text, tx, y + h * 0.66, h * 0.2, { color: '#222', stroke: null, align: 'right', weight: 'normal', maxW: w - ic - h * 0.7 });
  g.restore();
}

// ⏳ عداد بيلف حوالين الجملة
function timer(g, W, H, t, s, text) {
  const u = Math.min(W, H), cx = W / 2, cy = H * 0.28, R = u * 0.11, p = clamp(t / s);
  g.save(); g.globalAlpha *= ease(clamp(t / 0.3));
  g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(cx, cy, R * 1.15, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = R * 0.14; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
  g.strokeStyle = '#f6c90e'; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + TAU * p); g.stroke();
  txt(g, toAr(30), cx, cy + R * 0.05, R * 0.8, { stroke: null });
  g.restore();
  txt(g, text, cx, cy + R * 1.75, u * 0.062, { maxW: W * 0.9 });
}

// 📶 شريط تحميل بيوقف عند ٩٩٪ شوية وبعدين يكمل
function loading(g, W, H, t, s, text) {
  const u = Math.min(W, H), w = Math.min(W * 0.78, u * 0.9), h = u * 0.045, x = (W - w) / 2, y = H * 0.3;
  const p = t < s * 0.45 ? ease(t / (s * 0.45)) * 0.99 : t < s * 0.75 ? 0.99 : 1;
  txt(g, text, W / 2, y - u * 0.07, u * 0.058, { maxW: W * 0.9 });
  g.fillStyle = 'rgba(0,0,0,.5)'; rrect(g, x - h * 0.2, y - h * 0.2, w + h * 0.4, h * 1.4, h * 0.7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.2)'; rrect(g, x, y, w, h, h / 2); g.fill();
  const grd = g.createLinearGradient(x, 0, x + w, 0); grd.addColorStop(0, '#3fbf8f'); grd.addColorStop(1, '#a6f0c6');
  g.fillStyle = grd; rrect(g, x + w * (1 - p), y, Math.max(h, w * p), h, h / 2); g.fill(); // RTL: بيتملا من اليمين
  txt(g, `${toAr(Math.round(p * 100))}٪${p >= 1 ? ' ✅' : ''}`, W / 2, y + h * 2.2, u * 0.05);
}

// 💬 رسالة بتتكتب «…» وبعدين السؤال يظهر (الشاشة كلها غامقة)
function typing(g, W, H, t, s, text) {
  const u = Math.min(W, H);
  g.fillStyle = '#0d1117'; g.fillRect(0, 0, W, H);
  const show = t > s * 0.42, bw = show ? Math.min(W * 0.84, u * 0.95) : u * 0.24, bh = show ? u * 0.24 : u * 0.12, x = W - bw - W * 0.06, y = H * 0.42;
  g.fillStyle = '#2b3240'; rrect(g, x, y, bw, bh, u * 0.05); g.fill();
  g.beginPath(); g.moveTo(x + bw - u * 0.02, y + bh - u * 0.02); g.lineTo(x + bw + u * 0.025, y + bh + u * 0.01); g.lineTo(x + bw - u * 0.06, y + bh - u * 0.005); g.fill();
  if (!show) {
    for (let i = 0; i < 3; i++) { const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - i * 0.9)); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x + bw / 2 + (i - 1) * u * 0.05, y + bh / 2, u * 0.016, 0, TAU); g.fill(); }
  } else {
    // السؤال بيظهر حرف حرف
    const n = Math.round(text.length * clamp((t - s * 0.42) / (s * 0.3)));
    txt(g, text.slice(0, n), x + bw / 2, y + bh / 2, u * 0.058, { stroke: null, maxW: bw * 0.9 });
  }
  txt(g, 'بيكتب…', W - W * 0.08, y - u * 0.05, u * 0.035, { color: 'rgba(255,255,255,.5)', stroke: null, align: 'right', weight: 'normal' });
}

// 🔍 خانة بحث الكلام بيتكتب فيها وبعدين «دوسة»
function search(g, W, H, t, s, text) {
  const u = Math.min(W, H);
  g.fillStyle = '#f4f5f7'; g.fillRect(0, 0, W, H);
  const w = Math.min(W * 0.88, u * 1.05), h = u * 0.12, x = (W - w) / 2, y = H * 0.4;
  g.save(); g.shadowColor = 'rgba(0,0,0,.15)'; g.shadowBlur = u * 0.03; g.fillStyle = '#fff'; rrect(g, x, y, w, h, h / 2); g.fill(); g.restore();
  // عدسة
  const lx = x + w - h * 0.5, ly = y + h / 2; g.strokeStyle = '#555'; g.lineWidth = h * 0.06; g.beginPath(); g.arc(lx, ly - h * 0.04, h * 0.14, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(lx - h * 0.1, ly + h * 0.07); g.lineTo(lx - h * 0.2, ly + h * 0.17); g.stroke();
  const n = Math.round(text.length * clamp((t - 0.3) / (s * 0.5)));
  const shown = text.slice(0, n), caret = Math.floor(t * 3) % 2 && n < text.length ? '|' : '';
  txt(g, shown + caret, x + w - h * 0.9, ly, h * 0.36, { color: '#222', stroke: null, align: 'right', weight: 'normal', maxW: w - h * 1.3 });
  // نتيجة بتظهر تحت
  const r = ease(clamp((t - s * 0.68) / 0.35));
  if (r > 0) {
    g.globalAlpha *= r;
    g.fillStyle = '#fff'; rrect(g, x, y + h * 1.3, w, h * 1.6, u * 0.03); g.fill();
    txt(g, '▶ تلاوة هادية • ١ دقيقة', x + w - h * 0.4, y + h * 1.8, h * 0.3, { color: '#1f7a5c', stroke: null, align: 'right' });
    txt(g, 'اسمعها للآخر 🤍', x + w - h * 0.4, y + h * 2.35, h * 0.26, { color: '#555', stroke: null, align: 'right', weight: 'normal' });
  }
}

// 💓 رسم قلب سريع ومتوتر وبيهدى (الشاشة غامقة)
function heart(g, W, H, t, s, text) {
  const u = Math.min(W, H);
  g.fillStyle = '#0b0f14'; g.fillRect(0, 0, W, H);
  const y0 = H * 0.5, calm = ease(clamp(t / (s * 0.8))), rate = 3.2 - calm * 2.2, amp = u * (0.16 - calm * 0.1);
  g.strokeStyle = calm > 0.8 ? '#7fe0b5' : '#ff5d5d'; g.lineWidth = Math.max(2, u * 0.008); g.lineJoin = 'round';
  g.shadowColor = g.strokeStyle; g.shadowBlur = u * 0.02;
  g.beginPath();
  for (let i = 0; i <= 240; i++) {
    const x = W * i / 240, ph = ((x / W) * rate * 2 - t * rate) % 1, q = ph < 0 ? ph + 1 : ph;
    const beat = q < 0.06 ? -Math.sin(q / 0.06 * Math.PI) * amp : q < 0.1 ? Math.sin((q - 0.06) / 0.04 * Math.PI) * amp * 0.35 : 0;
    const fade = Math.min(1, x / (W * 0.15), (W - x) / (W * 0.15));
    i ? g.lineTo(x, y0 + beat * fade) : g.moveTo(x, y0 + beat * fade);
  }
  g.stroke(); g.shadowBlur = 0;
  txt(g, text, W / 2, H * 0.28, u * 0.065, { maxW: W * 0.9 });
}

// ✋ إيد كبيرة بتقف قدامك + الجملة
function stop(g, W, H, t, s, text) {
  const u = Math.min(W, H);
  g.fillStyle = 'rgba(10,12,16,.92)'; g.fillRect(0, 0, W, H);
  const k = back(t / 0.45), shake = t < 0.6 ? Math.sin(t * 60) * u * 0.006 * (1 - t / 0.6) : 0;
  g.save(); g.translate(W / 2 + shake, H * 0.4); g.scale(k, k);
  txt(g, '✋', 0, 0, u * 0.34, { stroke: null });
  g.restore();
  const w = ease(clamp((t - 0.4) / 0.4));
  g.globalAlpha *= w;
  txt(g, text, W / 2, H * 0.4 + u * 0.32, u * 0.075, { maxW: W * 0.9 });
}

export function drawPsyHook(g, W, H, kind, t, secs, text) {
  const tx = (text && String(text).trim()) || PSY_META[kind]?.text || '';
  const f = { psy_volume: volume, psy_notify: notify, psy_timer: timer, psy_loading: loading, psy_typing: typing, psy_search: search, psy_heart: heart, psy_stop: stop }[kind];
  if (f) f(g, W, H, t, secs, tx);
}
