// ✏️ صلّح كلمة في صوت متولّد (ElevenLabs أو Gemini) من غير ما تولّد الكلام كله تاني:
// بتدوس على الكلمة (أو كذا كلمة ورا بعض) ← البرنامج بيحدد مكانها في الصوت (وتقدر تظبطه بالسحب وتسمع)
// ← تكتب النطق اللي عايزه (بتشكيل مثلًا) وتختار المولّد ← بيتولّد الحتة دي بس (كام حرف)
// ← بتسمعها جوه الجملة وتعتمدها، وتقدر تجرّب كذا نسخة وتختار. الكود ده مستقل (نفس الملف في برنامج الريلز).

const FADE = 0.012;
const strip = s => s.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ«»"“”()[\]{}]/g, '');
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`; };

// ===== مكان كل كلمة في الصوت (تقدير) =====
// الوقت بيتوزّع على الكلام الفعلي بس (السكتات مش محسوبة) حسب طول كل كلمة، وبعد علامات الوقف
// (، . ؟ ! : …) حدود الكلمة بتلزق على أقرب سكتة. التقدير بيتظبط بإيدك لو محتاج.
// كتابات تانية لنفس النطق — بعض المولّدات (ElevenLabs خصوصًا) بتتجاهل الضمة على الألف وبتقرا «أَدخل».
// الكتابة دي للصوت بس، والنص اللي في الفيديو مابيتغيّرش.
const M = /[\u064B-\u0652]/g;
// 🔤 النطق بحروف إنجليزي (للصوت بس): «الزُّطِّ» ← «az-zutt». لام الشمسية بتتدغم، وآخر كلمة بتتقري بالسكون (وقف)
const SUN = 'تثدذرزسشصضطظلن';
export function latinSay(text) {
  const tr = globalThis.__qcsTranslit;
  if (!tr) return '';
  const ws = String(text || '').split(/\s+/).filter(Boolean);
  return ws.map((w, k) => {
    let b = w.replace(/[^\u0621-\u0652]/g, '').replace(/([\u064B-\u0650\u0652])\u0651/g, '\u0651$1');
    if (!b) return w;
    let pre = '';
    const pm = /^([وفب])\u064E?(?=ال)/.exec(b);
    if (pm) { pre = { و: 'wa', ف: 'fa', ب: 'bi' }[pm[1]]; b = b.slice(pm[0].length); }
    if (b.startsWith('ال')) {
      let rest = b.slice(2).replace(/^\u0652/, '');
      const first = rest[0] || '';
      if (SUN.includes(first)) { const T = tr(first); pre = (pre || 'a') + T + '-'; rest = first + rest.slice(1).replace(/^\u0651/, ''); }
      else pre = (pre ? pre + 'l-' : 'al-');
      b = rest;
    } else if (pm) pre = pre.replace(/a$|i$/, m => m); // و/ف/ب من غير «ال»
    let lat = pre + tr(b);
    if (k === ws.length - 1) lat = lat.replace(/(un|an|in|[aiu])$/, ''); // الوقف على آخر كلمة
    return lat || w;
  }).join(' ');
}

export function sayVariants(text) {
  const t = String(text || '').trim();
  if (!t) return [];
  const map = f => t.split(/\s+/).map(f).join(' ');
  const out = [['زي ما هي', t]];
  const hamzaU = /(^|[وفب]\u064E?)أ\u064F/;
  if (t.split(/\s+/).some(w => hamzaU.test(w))) {
    out.push(['مد بواو (أُو)', map(w => w.replace(hamzaU, '$1أُو'))]);
    out.push(['همزة لوحدها (ءُ)', map(w => w.replace(hamzaU, '$1ءُ'))]);
    out.push(['ألف بضمة (اُ)', map(w => w.replace(hamzaU, '$1اُ'))]);
  }
  // ElevenLabs كتير بيتجاهل الضمة/الكسرة في الكلمات النادرة (الزُّطّ ← «الزَّط»): نمدّ الحركة بحرف (و / ي) فيضطر ينطقها
  // (الكتابة دي للصوت بس — والمدّ بيبقى أطول شوية من الضمة العادية)
  // أول ضمة بس في الكلمة، ومش في آخرها (كانت بتتحط في كل ضمة فتطلع «يُوسْرَهُو» وكلام غريب)
  const longV = (w, mark, ch) => {
    const i = w.indexOf(mark); if (i < 1) return w;
    let j = i + 1; if (w[j] === '\u0651') j++;
    const nx = w[j] || '';
    if (!nx || !/[\u0621-\u064A]/.test(nx) || /[\u0648\u064A\u0627]/.test(nx)) return w; // آخر الكلمة أو بعدها مد أصلًا
    return w.slice(0, j) + ch + w.slice(j);
  };
  const uLong = map(w => longV(w, '\u064F', 'و'));
  if (uLong !== t) out.push(['مدّ أول ضمة بواو', uLong]);
  const lat = /[\u064B-\u0652]/.test(t) ? latinSay(t) : '';
  if (lat && lat !== t) out.push([`بالإنجليزي (${lat})`, lat]);
  // الضمة على أول حرف بس (من غير باقي التشكيل) — ساعات التشكيل الكامل بيلخبط الموديل
  const firstOnly = map(w => { const b = w.replace(M, ''); const m = /^([وفب]?)(.)([\u064F\u0650])/.exec(w.replace(/^([وفب])\u064E/, '$1')); return m ? b.replace(/^([وفب]?)(.)/, `$1$2${m[3]}`) : b; });
  if (firstOnly !== t) out.push(['حركة أول حرف بس', firstOnly]);
  // بنقفل الجملة بنقطة عشان النطق يبقى كامل ومايتقطعش في الآخر
  if (!/[.،!؟]$/.test(t)) out.push(['بنقطة في الآخر', t + '.']);
  return out.filter((v, i, a) => a.findIndex(x => x[1] === v[1]) === i);
}

export function estimateWords(buffer, text) {
  const words = String(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const d = buffer.getChannelData(0), sr = buffer.sampleRate, hop = Math.round(sr * 0.01);
  const env = [];
  for (let i = 0; i + hop <= d.length; i += hop) { let s = 0; for (let j = i; j < i + hop; j += 2) s += d[j] * d[j]; env.push(Math.sqrt(s / (hop / 2))); }
  let pk = 1e-6; for (const v of env) if (v > pk) pk = v;
  const voiced = env.map(v => v > pk * 0.06);
  let s0 = voiced.indexOf(true), e0 = voiced.lastIndexOf(true) + 1;
  if (s0 < 0) { s0 = 0; e0 = env.length; }
  // السكتات جوه الكلام: الطويلة (١٥٠ ملّي) بعد علامات الوقف، والقصيرة (٦٠ ملّي) بين الكلمات
  const gaps = [];
  for (let i = s0, st = -1; i <= e0; i++) {
    const v = i < e0 ? voiced[i] : true;
    if (!v && st < 0) st = i;
    if (v && st >= 0) { if (i - st >= 6) gaps.push([st / 100, i / 100, (i - st) / 100]); st = -1; }
  }
  // لو السكتات الواضحة (٨٠ ملّي أو أكتر) عددها = عدد الفواصل بين الكلمات بالظبط: كل سكتة هي حد كلمة — ده أدق تقسيم ممكن
  const clear = gaps.filter(g => g[2] >= 0.08);
  if (words.length > 1 && clear.length === words.length - 1) {
    return words.map((x, i) => ({ text: x, start: i ? clear[i - 1][1] : s0 / 100, end: i < clear.length ? clear[i][0] : e0 / 100 }));
  }
  // الوقت المنطوق التراكمي (من غير السكتات)
  const cum = [0]; for (let i = 0; i < env.length; i++) cum.push(cum[i] + (voiced[i] ? 0.01 : 0));
  const vAt = t => cum[Math.max(0, Math.min(env.length, Math.round(t * 100)))];
  const tAt = v => { let lo = s0, hi = e0; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < v) lo = m + 1; else hi = m; } return lo / 100; };
  const w = words.map(x => strip(x).length + 1);
  // نقط ثابتة: أول الكلام وآخره، وكل علامة وقف لازقة على أقرب سكتة طويلة
  const anchors = [[0, s0 / 100], [words.length, e0 / 100]];
  const totW = w.reduce((a, b) => a + b, 0), totV = vAt(e0 / 100) - vAt(s0 / 100);
  let c = 0;
  words.forEach((x, i) => {
    c += w[i];
    if (i === words.length - 1 || !/[،,.؟?!:؛…]$/.test(x)) return;
    const guess = tAt(vAt(s0 / 100) + totV * c / totW);
    let best = null, bd = 1.2;
    for (const g of gaps) if (g[2] >= 0.15) { const dd = Math.abs((g[0] + g[1]) / 2 - guess); if (dd < bd) { bd = dd; best = g; } }
    if (best) anchors.push([i + 1, best[1], best[0]]);
  });
  anchors.sort((a, b) => a[0] - b[0]);
  const out = words.map(x => ({ text: x, start: 0, end: 0 }));
  for (let k = 0; k < anchors.length - 1; k++) {
    const [i0, t0] = anchors[k], [i1, t1b, t1e] = anchors[k + 1];
    const t1 = t1e ?? t1b; // نهاية الجزء = أول السكتة
    const v0 = vAt(t0), v1 = vAt(t1), ww = w.slice(i0, i1), tw = ww.reduce((a, b) => a + b, 0) || 1;
    let cc = 0;
    for (let i = i0; i < i1; i++) { out[i].start = tAt(v0 + (v1 - v0) * cc / tw); cc += w[i]; out[i].end = tAt(v0 + (v1 - v0) * cc / tw); }
    if (i0 < i1) { out[i0].start = t0; out[i1 - 1].end = t1; }
  }
  // حدود الكلمات بتلزق على السكتات القصيرة القريبة (لو فيه)
  for (let i = 0; i < out.length - 1; i++) {
    const bnd = out[i].end; let best = null, bd = 0.22;
    for (const g of gaps) { const dd = Math.abs((g[0] + g[1]) / 2 - bnd); if (dd < bd) { bd = dd; best = g; } }
    if (best && best[0] > out[i].start + 0.05 && best[1] < out[i + 1].end - 0.05) { out[i].end = best[0]; out[i + 1].start = best[1]; }
  }
  for (let i = 1; i < out.length; i++) { if (out[i].start < out[i - 1].end) out[i].start = out[i - 1].end; if (out[i].end < out[i].start + 0.05) out[i].end = out[i].start + 0.05; }
  return out;
}

// ===== أدوات صوت =====
function toWav(b) { // WAV 16-bit mono (مستقل عن باقي البرنامج)
  const d = b.getChannelData(0), n = d.length, v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 0x7fff, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
function copyBuf(b) {
  const o = new AudioBuffer({ length: b.length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
  for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c), c);
  return o;
}
function slice(b, t0, t1) {
  const a = Math.max(0, Math.floor(t0 * b.sampleRate)), z = Math.min(b.length, Math.ceil(t1 * b.sampleRate));
  const o = new AudioBuffer({ length: Math.max(1, z - a), numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
  for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c).subarray(a, z), c);
  return o;
}
async function conform(snip, like) {
  // نفس معدّل العيّنات وعدد القنوات بتوع الصوت الأصلي
  const len = Math.ceil(snip.duration * like.sampleRate);
  const oc = new OfflineAudioContext(like.numberOfChannels, Math.max(1, len), like.sampleRate);
  const src = oc.createBufferSource(); src.buffer = snip; src.connect(oc.destination); src.start();
  return oc.startRendering();
}
function trimEdges(b, pad = 0.03) {
  const d = b.getChannelData(0); let pk = 0;
  for (let i = 0; i < d.length; i += 4) pk = Math.max(pk, Math.abs(d[i]));
  const thr = Math.max(0.004, pk * 0.05);
  let s = 0, e = d.length - 1;
  while (s < e && Math.abs(d[s]) < thr) s++;
  while (e > s && Math.abs(d[e]) < thr) e--;
  const p = Math.round(pad * b.sampleRate);
  return slice(b, Math.max(0, s - p) / b.sampleRate, Math.min(d.length, e + p) / b.sampleRate);
}
// أهدى لحظة (أقل طاقة في ١٠ ملّي) بين t0 و t1
function quietest(b, t0, t1, fallback) {
  const d = b.getChannelData(0), sr = b.sampleRate, hop = Math.round(sr * 0.01);
  const a = Math.max(0, Math.floor(t0 * sr)), z = Math.min(d.length - hop, Math.floor(t1 * sr));
  let best = fallback, bv = Infinity;
  for (let i = a; i <= z; i += Math.round(hop / 2)) { let e = 0; for (let j = i; j < i + hop; j += 2) e += d[j] * d[j]; if (e < bv) { bv = e; best = (i + hop / 2) / sr; } }
  return Math.max(0, Math.min(b.duration, best));
}

// ===== 🎚️ مطابقة النسخة الجديدة بالكلام اللي حواليها: الطبقة (Pitch) + اللون (باس/وسط/حدة) + صدى خفيف =====
// طبقة الصوت الأساسية (F0) بالـ autocorrelation على الأجزاء اللي فيها كلام — بيرجّع الوسيط بالهرتز أو 0
export function medianF0(b, t0 = 0, t1 = b.duration) {
  const d = b.getChannelData(0), sr = b.sampleRate, win = Math.round(sr * 0.04), hop = Math.round(sr * 0.02);
  const minL = Math.floor(sr / 400), maxL = Math.ceil(sr / 70);
  const a = Math.max(0, Math.floor(t0 * sr)), z = Math.min(d.length - win - maxL, Math.floor(t1 * sr));
  const out = [];
  for (let i = a; i < z; i += hop) {
    let e = 0; for (let j = 0; j < win; j++) e += d[i + j] * d[i + j];
    if (e / win < 1e-4) continue;
    let best = 0, bl = 0;
    for (let L = minL; L <= maxL; L += 1) { let c = 0; for (let j = 0; j < win; j += 2) c += d[i + j] * d[i + j + L]; if (c > best) { best = c; bl = L; } }
    if (bl && best / e > 0.35) out.push(sr / bl);
  }
  if (out.length < 3) return 0;
  out.sort((x, y) => x - y);
  return out[Math.floor(out.length / 2)];
}
// طاقة ٣ نطاقات (تحت ٣٠٠ / ٣٠٠–٣٠٠٠ / فوق ٣٠٠٠) عن طريق فلاتر
async function bands(b, t0 = 0, t1 = b.duration) {
  const seg = slice(b, Math.max(0, t0), Math.min(b.duration, t1));
  const res = [];
  for (const [type, f] of [['lowpass', 300], ['bandpass', 1000], ['highpass', 3000]]) {
    const oc = new OfflineAudioContext(1, seg.length, seg.sampleRate);
    const src = oc.createBufferSource(); src.buffer = seg;
    const fl = oc.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (type === 'bandpass') fl.Q.value = 0.5;
    src.connect(fl).connect(oc.destination); src.start();
    const r = await oc.startRendering(); const x = r.getChannelData(0);
    let e = 0; for (let i = 0; i < x.length; i += 2) e += x[i] * x[i];
    res.push(Math.sqrt(e / (x.length / 2)) + 1e-6);
  }
  return res;
}
// صدى قصير متولّد (أوضة/مسجد صغير)
function impulse(ctx, secs = 0.9, decay = 3) {
  const n = Math.round(ctx.sampleRate * secs), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
  return ir;
}
export async function matchTone(take, orig, a, b, { pitch = true, eq = true, reverb = 0 } = {}) {
  const c0 = Math.max(0, a - 2), c1 = Math.min(orig.duration, b + 2);
  // الطبقة: نقرّب الـ F0 بتاع النسخة للكلام اللي حواليها (من غير ما نغيّر أكتر من ±٢٥٪)
  let rate = 1;
  if (pitch) {
    const fo = medianF0(orig, c0, a) || medianF0(orig, b, c1), ft = medianF0(take);
    if (fo && ft) rate = Math.min(1.25, Math.max(0.8, fo / ft));
    if (Math.abs(rate - 1) < 0.03) rate = 1;
  }
  let g = [0, 0, 0];
  if (eq) {
    const [bo, bt] = await Promise.all([bands(orig, c0, c1), bands(take)]);
    const ro = bo.map(x => x / bo[1]), rt = bt.map(x => x / bt[1]);
    g = [0, 1, 2].map(i => i === 1 ? 0 : Math.max(-4, Math.min(4, 20 * Math.log10(ro[i] / rt[i]))));
  }
  if (rate === 1 && !eq && !reverb) return take;
  const len = Math.ceil(take.length / rate) + (reverb ? Math.round(take.sampleRate * 0.4) : 0);
  const oc = new OfflineAudioContext(take.numberOfChannels, len, take.sampleRate);
  const src = oc.createBufferSource(); src.buffer = take; src.playbackRate.value = rate;
  const lo = oc.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 300; lo.gain.value = g[0];
  const hi = oc.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 3000; hi.gain.value = g[2];
  src.connect(lo).connect(hi);
  hi.connect(oc.destination);
  if (reverb > 0) {
    const cv = oc.createConvolver(); cv.buffer = impulse(oc, 0.6 + reverb * 1.4, 3);
    const wet = oc.createGain(); wet.gain.value = reverb * 0.5;
    hi.connect(cv).connect(wet).connect(oc.destination);
  }
  src.start();
  return oc.startRendering();
}

const rms = (b, t0 = 0, t1 = b.duration) => {
  const d = b.getChannelData(0), a = Math.floor(t0 * b.sampleRate), z = Math.min(d.length, Math.floor(t1 * b.sampleRate));
  let s = 0, n = 0; for (let i = a; i < z; i += 2) { if (Math.abs(d[i]) > 0.003) { s += d[i] * d[i]; n++; } }
  return n ? Math.sqrt(s / n) : 0;
};
// ===== 🏛️ صدى المكان ودوشته: بنقيسهم من الصوت الأصلي ونحطّهم على النسخة الجديدة (تسجيلك/المولّد بيطلع ناشف) =====
// منحنى العلو بالديسيبل (نافذة ٢٠ م.ث كل ١٠ م.ث)
function envDb(b, t0 = 0, t1 = b.duration) {
  const d = b.getChannelData(0), sr = b.sampleRate, hop = Math.round(sr * 0.01), win = hop * 2;
  const a = Math.max(0, Math.floor(t0 * sr)), z = Math.min(d.length - win, Math.floor(t1 * sr)), out = [];
  for (let i = a; i < z; i += hop) { let e = 0; for (let j = i; j < i + win; j += 2) e += d[j] * d[j]; out.push(10 * Math.log10(e / (win / 2) + 1e-12)); }
  return out.map((v, i) => (v + (out[i - 1] ?? v) + (out[i + 1] ?? v)) / 3);
}
// زمن الصدى (RT60 تقريبي بالثواني) من نهايات الكلام: الصوت بيقع ٥→٢٥ ديسيبل في قد إيه
export function decayTime(b, t0 = 0, t1 = b.duration) {
  const db = envDb(b, t0, t1); if (db.length < 20) return 0;
  const top = Math.max(...db), rts = [];
  for (let i = 1; i < db.length - 1; i++) {
    if (db[i] < top - 30 || db[i] < db[i - 1] || db[i] < db[i + 1]) continue;
    let k5 = -1, k25 = -1;
    for (let j = i + 1; j < Math.min(db.length, i + 150); j++) {
      if (db[j] > db[i] + 1) break;
      if (k5 < 0 && db[j] < db[i] - 5) k5 = j;
      if (db[j] < db[i] - 25) { k25 = j; break; }
    }
    if (k5 > 0 && k25 > k5) rts.push(3 * (k25 - k5) * 0.01);
  }
  if (!rts.length) return 0;
  rts.sort((x, y) => x - y);
  return rts[Math.floor(rts.length * 0.6)];
}
// قياس المكان حوالين الحتة: الصدى + دوشة الخلفية (أهدى حتة) ونسبتها للكلام
export function roomOf(orig, a, b) {
  const t0 = Math.max(0, a - 5), t1 = Math.min(orig.duration, b + 5);
  const rt = Math.max(0, Math.min(3, decayTime(orig, t0, t1)));
  const db = envDb(orig, t0, t1); let bi = 0, bv = Infinity;
  for (let i = 0; i + 30 <= db.length; i += 5) { const m = Math.max(...db.slice(i, i + 30)); if (m < bv) { bv = m; bi = i; } }
  const q0 = t0 + bi * 0.01, tone = slice(orig, q0, Math.min(orig.duration, q0 + 0.3));
  const sp = rms(orig, t0, t1), tr = rmsAll(tone);
  // المقياس بيطلّع أقل من الـ RT الحقيقي (الصوت المباشر بيغطي) — فالـ IR أطول، والكمية بتتظبط بـ calibrateWet
  return { rt, rtIR: Math.max(0.3, Math.min(3.5, rt * 2.3)), tone, ratio: sp && tr ? Math.min(0.3, tr / sp) : 0, wet: rt < 0.12 ? 0 : Math.min(1, rt / 1.6) };
}
const rmsAll = b => { const d = b.getChannelData(0); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return d.length ? Math.sqrt(s / d.length) : 0; };
function roomIR(ctx, rt) {
  const sr = ctx.sampleRate, len = Math.max(0.2, Math.min(3.5, rt * 1.1)), n = Math.round(sr * len), pre = Math.round(sr * 0.012);
  const ir = ctx.createBuffer(2, n + pre, sr);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < n; i++) x[pre + i] = (Math.random() * 2 - 1) * Math.exp(-6.91 * i / (sr * Math.max(0.15, rt))); }
  return ir;
}
// بيحط الصدى (wet 0–1) والدوشة على نسخة ناشفة — والذيل (tail ث) بيتركّب فوق الكلام اللي بعدها مش بيطوّل الجملة
export async function addRoom(dry, room, wet = room.wet) {
  const sr = dry.sampleRate, rt = Math.max(0.3, room.rtIR || room.rt || 0.8), tail = wet > 0.01 ? Math.min(0.9, rt * 0.6) : 0;
  const n = dry.length + Math.round(tail * sr);
  const oc = new OfflineAudioContext(dry.numberOfChannels, n, sr);
  const src = oc.createBufferSource(); src.buffer = dry; src.connect(oc.destination);
  if (wet > 0.01) {
    const cv = oc.createConvolver(); cv.buffer = roomIR(oc, rt);
    const g = oc.createGain(); g.gain.value = wet * 0.9;
    src.connect(cv).connect(g).connect(oc.destination);
  }
  src.start();
  const out = await oc.startRendering();
  // دوشة المكان (room tone) بنفس نسبتها للكلام في الأصل — ping-pong علشان مفيش تكّة في اللفّة
  if (room.ratio > 0 && room.tone && room.tone.length > 200) {
    const t = room.tone.getChannelData(0), tr = rmsAll(room.tone), sp = rms(out) || rmsAll(out);
    const k = tr ? room.ratio * sp / tr : 0, L = t.length, F = Math.round(sr * FADE * 2);
    for (let c = 0; c < out.numberOfChannels; c++) {
      const d = out.getChannelData(c);
      for (let i = 0; i < d.length; i++) { const p = i % (2 * L), j = p < L ? p : 2 * L - 1 - p; d[i] += t[j] * k * Math.min(1, i / F, (d.length - 1 - i) / F); }
    }
  }
  return { buf: out, tail };
}
// كمية الصدى اللي تخلّي النسخة الجديدة تتقاس زي الأصل بالظبط (بنفس المقياس، فغلطه بيلغي نفسه)
export async function calibrateWet(dry, room) {
  const goal = room.rt, base = decayTime(dry);
  if (!goal || goal <= base + 0.02) return 0;
  let lo = 0, hi = 1, best = room.wet, err = Infinity;
  for (let k = 0; k < 7; k++) {
    const mid = (lo + hi) / 2, m = decayTime((await addRoom(dry, room, mid)).buf);
    if (!m) break;
    if (Math.abs(m - goal) < err) { err = Math.abs(m - goal); best = mid; }
    if (m < goal) lo = mid; else hi = mid;
  }
  return Math.round(best * 20) / 20;
}
// بيحط الحتة الجديدة مكان [a,b] بفيد صغير في الطرفين وبعلو قريب من الأصل
export function splice(orig, snip, a, b, gainMul = 1, tail = 0) {
  const sr = orig.sampleRate, A = Math.round(a * sr), Bz = Math.round(b * sr), F = Math.round(FADE * sr);
  // العلو: زي الكلام اللي حوالين الحتة (ثانية قبلها وثانية بعدها) — مش بس الكلمة الغلط نفسها
  const g = (() => {
    const r0 = rms(orig, Math.max(0, a - 1.2), Math.min(orig.duration, b + 1.2)) || rms(orig, a, b), r1 = rms(snip);
    return (r0 && r1 ? Math.min(3, Math.max(0.3, r0 / r1)) : 1) * gainMul;
  })();
  // الذيل (صدى بعد آخر الكلمة) بيتجمع فوق اللي بعدها، فطول الجملة بيزيد بطول الكلمة بس
  const T = Math.min(snip.length - 1, Math.round(tail * sr)), core = snip.length - T;
  const len = A + core + (orig.length - Bz);
  const out = new AudioBuffer({ length: len, numberOfChannels: orig.numberOfChannels, sampleRate: sr });
  for (let c = 0; c < orig.numberOfChannels; c++) {
    const o = orig.getChannelData(c), s = snip.getChannelData(Math.min(c, snip.numberOfChannels - 1)), d = out.getChannelData(c);
    d.set(o.subarray(0, A), 0);
    d.set(o.subarray(Bz), A + core);
    for (let i = 0; i < F && A - 1 - i >= 0; i++) d[A - 1 - i] *= i / F;               // الكلام اللي قبلها بيخفت
    for (let i = 0; i < F && A + core + i < len; i++) d[A + core + i] *= i / F; // واللي بعدها بيعلى
    for (let i = 0; i < snip.length && A + i < len; i++) d[A + i] += s[i] * g * Math.min(1, i / F, (snip.length - 1 - i) / F);
  }
  return out;
}

// ✂️ بيشيل [a,b] من الصوت: اللي قبلها بيخفت واللي بعدها بيعلى (من غير تكّة) — ولو لآخر الصوت: خفوت هادي وخلاص
export function cutOut(orig, a, b) {
  const sr = orig.sampleRate, A = Math.max(0, Math.round(a * sr)), Bz = Math.min(orig.length, Math.round(b * sr));
  const toEnd = Bz >= orig.length - Math.round(0.02 * sr), F = Math.round((toEnd ? 0.06 : FADE) * sr);
  const len = Math.max(1, A + (toEnd ? 0 : orig.length - Bz));
  const out = new AudioBuffer({ length: len, numberOfChannels: orig.numberOfChannels, sampleRate: sr });
  for (let c = 0; c < orig.numberOfChannels; c++) {
    const o = orig.getChannelData(c), d = out.getChannelData(c);
    d.set(o.subarray(0, A), 0);
    if (!toEnd) d.set(o.subarray(Bz), A);
    for (let i = 0; i < F && A - 1 - i >= 0; i++) d[A - 1 - i] *= i / F;
    if (!toEnd) for (let i = 0; i < F && A + i < len; i++) d[A + i] *= i / F;
  }
  return out;
}

// ===== الواجهة =====
let css = false;
function injectCss() {
  if (css) return; css = true;
  const st = document.createElement('style');
  st.textContent = `
  .wf-dlg{max-width:920px;width:calc(100vw - 32px)}
  .wf-words{display:flex;flex-wrap:wrap;gap:.3rem;direction:rtl;line-height:1.9;padding:.6rem;border:1px solid var(--line,#ccc);border-radius:10px;max-height:30vh;overflow:auto}
  .wf-w{padding:.1rem .45rem;border-radius:7px;cursor:pointer;border:1px solid transparent;font-size:1.05rem;user-select:none}
  .wf-w:hover{border-color:var(--line,#bbb)}
  .wf-w.sel{background:var(--accent,#1f6f5c);color:#fff}
  .wf-w.done{box-shadow:inset 0 -3px 0 #d98b00}
  .wf-w.cut{text-decoration:line-through;opacity:.45}
  .wf-cv{display:block;width:100%;height:110px;direction:ltr;border-radius:8px;margin-top:.6rem;cursor:ew-resize;touch-action:none}
  .wf-row{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin-top:.55rem}
  .wf-row input[type=text]{flex:1;min-width:200px;font-size:1.1rem}
  .wf-takes{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.4rem}
  .wf-takes .btn.on{background:var(--accent,#1f6f5c);color:#fff}
  .wf-t{direction:ltr;font-variant-numeric:tabular-nums;font-weight:700}
  .wf-hint{font-size:.85rem;opacity:.8;margin:.4rem 0 0}`;
  document.head.appendChild(st);
}

// opts: { buffer, text, words?:[{text,start,end}] (توقيت جاهز زي ElevenLabs with-timestamps), providers:[{id,name,speak:async text=>Blob, note?}], provider, decode:async ab=>AudioBuffer, onApply:(buffer, words)=>void|Promise }
export function openWordFix(opts) {
  injectCss();
  const { text, providers, decode, onApply } = opts;
  let work = copyBuf(opts.buffer);
  let words = opts.words?.length ? opts.words.map(w => ({ text: w.text, start: w.start, end: w.end })) : estimateWords(work, text);
  let selA = -1, selB = -1, A = 0, B = 0, takes = [], take = -1, changed = 0, drag = null, actx = null, playing = null;
  const dlg = document.createElement('dialog');
  dlg.className = 'wf-dlg';
  dlg.innerHTML = `<div class="dlg">
    <div class="row"><h2 class="grow" style="margin:0">✏️ صلّح كلمة في الصوت</h2><button class="btn icon" data-x="close" type="button" title="اقفل">✕</button></div>
    <p class="wf-hint">١) دوس على الكلمة اللي اتنطقت غلط (ولو أكتر من كلمة: دوس على الأولى وبعدين Shift + الأخيرة). ٢) اسمع واتأكد إن الحتة المعلّمة هي الكلمة بالظبط (اسحب الطرفين لو محتاج). ٣) اكتب النطق الصح — والتشكيل بيفرق جدًا — واختار المولّد ودوس «🔁 ولّد الحتة دي بس».</p>
    <div class="wf-words" data-x="words"></div>
    <canvas class="wf-cv" data-x="cv" height="110"></canvas>
    <div class="wf-row">
      <button class="btn" data-x="playCtx" type="button" title="الصوت الأصلي قبل أي تعديل">▶ الأصلي في الجملة</button>
      <button class="btn" data-x="playSel" type="button" title="الكلمة الأصلية قبل أي تعديل">▶ الأصلي لوحده</button>
      <span>من <span class="wf-t" data-x="ta"></span> لـ <span class="wf-t" data-x="tb"></span></span>
      <span>البداية <button class="btn icon" data-n="A,-0.05" type="button" title="البداية لورا شوية">−</button><button class="btn icon" data-n="A,0.05" type="button" title="البداية لقدام شوية">+</button></span>
      <span>النهاية <button class="btn icon" data-n="B,-0.05" type="button" title="النهاية لورا شوية">−</button><button class="btn icon" data-n="B,0.05" type="button" title="النهاية لقدام شوية">+</button></span>
    </div>
    <div class="wf-row">
      <input type="text" data-x="say" placeholder="النطق الصح للحتة دي (بتشكيل) — أو بحروف إنجليزي زي az-zutt" dir="auto">
      <button class="btn" data-x="latin" type="button" title="يكتب نطق الكلمة بحروف إنجليزي (تقدر تعدّله بإيدك): المولّد بيقرا الصوت زي ما هو مكتوب">🔤 بالإنجليزي</button>
      <select data-x="prov">${providers.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select>
      <button class="btn primary" data-x="gen" type="button">🔁 ولّد الحتة دي بس</button>
      <button class="btn" data-x="rec" type="button" title="لو المولّد مصمم يقولها غلط: سجّل الكلمة بصوتك من المايك وتتركّب مكانها">🎙️ سجّلها بصوتك</button>
      ${providers.some(p => p.convert) ? '<label class="check" title="بيبعت تسجيلك لـ ElevenLabs ويرجّعه بنفس نطقك ونبرتك بس بصوت الـ voice بتاعك هناك — فمايبانش فرق في الصوت"><input type="checkbox" data-x="recConv"> 🔄 حوّل تسجيلي لصوت ElevenLabs</label>' : ''}
    </div>
    <div class="wf-row wf-vars" data-x="vars"></div>
    <div class="wf-row"><label class="check" title="بيقرّب طبقة الصوت ولونه (الباس والحدة) للكلام اللي حواليها — مهم مع التسجيل بصوتك"><input type="checkbox" data-x="tone" checked> 🎚️ طابق الطبقة واللون مع الكلام اللي حواليها</label>
      <label class="check" title="بيقيس صدى المكان (مسجد/قاعة) ودوشة الخلفية من الصوت الأصلي حوالين الكلمة ويحطّهم على النسخة الجديدة — علشان تسجيلك مايطلعش ناشف"><input type="checkbox" data-x="room" checked> 🏛️ طابق صدى المكان ودوشته</label>
      <label title="كمية الصدى: بتتظبط لوحدها من الأصل، وتقدر تزوّدها أو تقلّلها">صدى <input type="range" data-x="verb" min="0" max="1" step="0.05" value="0" style="width:90px"></label> <span class="wf-hint" data-x="roomLbl"></span></div>
    <div class="wf-row"><label class="check"><input type="checkbox" data-x="ctx"> 🔗 ابعت للمولّد الكلام اللي حواليها كسياق (للمولّد بس — مابيتنطقش ومابيتركّبش)</label>
      <label class="check" title="لما تسمع النسخة الجديدة: من غير العلامة بتسمع الحتة المعلّمة بس، وبالعلامة بتسمع ثانية ونص قبلها وبعدها علشان تحكم على الانتقال"><input type="checkbox" data-x="around"> 👂 اسمع قبلها وبعدها</label>
      <span>علو النسخة: <button class="btn icon" data-x="vDown" type="button" title="أوطى">🔉</button><button class="btn icon" data-x="vUp" type="button" title="أعلى">🔊</button> <span data-x="vPct"></span></span>
      <span>طبقة الصوت: <button class="btn icon" data-x="pDown" type="button" title="أتخن / أوطى طبقة (نص درجة)">⬇️</button><button class="btn icon" data-x="pUp" type="button" title="أرفع / أعلى طبقة (نص درجة)">⬆️</button> <span data-x="pVal"></span></span>
      <label class="check" title="بيهدّي الكلمة لو طالعة بحماس أو بقوة: بيقلّل الفرق بين الأعلى والأوطى فيها ويهدّي أولها"><input type="checkbox" data-x="soft"> 🪶 هدّيها</label></div>
    <p class="wf-hint" data-x="provNote"></p>
    <div class="wf-takes" data-x="takes"></div>
    <div class="wf-row">
      <button class="btn primary" data-x="playNew" type="button" disabled>▶ اسمع بعد التعديل</button>
      <button class="btn" data-x="playNewSel" type="button" disabled>▶ الكلمة بعد التعديل لوحدها</button>
      <button class="btn primary" data-x="accept" type="button" disabled>✅ اعتمد التصليح ده</button>
      <button class="btn" data-x="del" type="button" disabled title="بيشيل الكلمة/الكلمات المعلّمة من الصوت خالص (لو آخر الكلام: بيقفل بخفوت هادي). النص المكتوب على الكارت مابيتغيّرش">✂️ احذف الحتة دي</button>
      <button class="btn" data-x="undoDel" type="button" hidden>↩️ رجّع اللي اتحذف</button>
      ${providers.some(p => p.convert) ? '<button class="btn" data-x="convTake" type="button" disabled title="مثلًا: ولّدت الكلمة بـ Gemini علشان التشكيل الصح ← دي بتحوّلها لصوتك في ElevenLabs بنفس النطق">🔄 حوّل النسخة دي لصوتي (ElevenLabs)</button>' : ''}
    </div>
    <p class="wf-hint" data-x="status"></p>
    <div class="wf-row" style="border-top:1px solid var(--line,#ddd);padding-top:.6rem">
      <button class="btn primary" data-x="save" type="button" disabled>💾 احفظ الصوت المصلّح في الكارت</button>
      <button class="btn ghost" data-x="close2" type="button">اقفل من غير حفظ</button>
    </div>
  </div>`;
  document.body.appendChild(dlg);
  const q = k => dlg.querySelector(`[data-x=${k}]`);
  const status = t => { q('status').textContent = t; };
  q('prov').value = opts.provider && providers.some(p => p.id === opts.provider) ? opts.provider : providers[0]?.id;
  const provNote = () => { q('provNote').textContent = providers.find(p => p.id === q('prov').value)?.note || ''; };
  q('prov').onchange = provNote; provNote();

  const renderWords = () => {
    q('words').innerHTML = words.map((w, i) => `<span class="wf-w${i >= selA && i <= selB ? ' sel' : ''}${w.fixed ? ' done' : ''}${w.cut ? ' cut' : ''}" data-i="${i}">${w.text}</span>`).join('');
  };
  q('words').onclick = e => {
    const i = Number(e.target.dataset?.i);
    if (!Number.isFinite(i) || words[i]?.cut) return;
    if (e.shiftKey && selA >= 0) { selA = Math.min(selA, i); selB = Math.max(selB, i); } else { selA = selB = i; }
    A = words[selA].start; B = words[selB].end;
    // 🎯 الحدود على أهدى نقطة قريبة (السكتة بين الكلمتين) عشان مايفضلش حتة من الكلمة القديمة جنب الجديدة
    A = quietest(work, A - 0.15, A + 0.04, A); B = quietest(work, B - 0.04, B + 0.15, B);
    q('say').value = words.slice(selA, selB + 1).map(w => w.text).join(' ');
    takes = []; take = -1;
    renderWords(); renderTakes(); ui(); renderVars();
    play(Math.max(0, A - 1.2), Math.min(work.duration, B + 1), work);
  };

  // الموجة: حتة حوالين الكلمة، والطرفين بيتسحبوا
  const view = () => { const pad = Math.max(1.2, (B - A) * 0.6); return [Math.max(0, A - pad), Math.min(work.duration, B + pad)]; };
  let vw = [0, 1];
  const draw = () => {
    const cv = q('cv'), dpr = devicePixelRatio || 1, w = cv.clientWidth || 600, h = 110;
    cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(127,127,127,.15)'; g.fillRect(0, 0, w, h);
    if (selA < 0) { g.fillStyle = '#888'; g.font = '14px system-ui'; g.textAlign = 'center'; g.fillText('دوس على كلمة من فوق', w / 2, h / 2); return; }
    if (!drag) vw = view();
    const [v0, v1] = vw, x = t => (t - v0) / (v1 - v0) * w, dd = work.getChannelData(0), sr = work.sampleRate;
    g.fillStyle = 'rgba(31,111,92,.18)'; g.fillRect(x(A), 0, x(B) - x(A), h);
    for (let i = 0; i < w; i++) {
      const t0 = v0 + i / w * (v1 - v0), t1 = v0 + (i + 1) / w * (v1 - v0);
      let m = 0; for (let j = Math.floor(t0 * sr); j < Math.min(dd.length, t1 * sr); j += 4) m = Math.max(m, Math.abs(dd[j]));
      const v = Math.min(1, m * 1.6) * (h / 2 - 8);
      g.fillStyle = t0 >= A && t0 <= B ? '#1f6f5c' : '#999'; g.fillRect(i, h / 2 - v, 1, Math.max(1, v * 2));
    }
    g.font = '12px system-ui'; g.textAlign = 'center';
    for (const wd of words) if (wd.start > v0 && wd.start < v1) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x(wd.start), 0, 1, 10); }
    for (const t of [A, B]) { g.fillStyle = '#1f6f5c'; g.fillRect(x(t) - 1.5, 0, 3, h); }
    if (playing && actx) { const t = playing.t0 + (actx.currentTime - playing.at); if (t >= v0 && t <= v1 && playing.buf === work) { g.fillStyle = '#e33'; g.fillRect(x(t) - 1, 0, 2, h); } }
  };
  const ui = () => {
    q('ta').textContent = fmt(A); q('tb').textContent = fmt(B);
    const on = selA >= 0;
    for (const k of ['playCtx', 'playSel', 'gen', 'del']) q(k).disabled = !on;
    q('playNew').disabled = q('playNewSel').disabled = q('accept').disabled = take < 0;
    if (q('convTake')) q('convTake').disabled = take < 0;
    q('save').disabled = !changed;
    const p = providers.find(x => x.id === q('prov').value);
    q('gen').textContent = `🔁 ولّد الحتة دي بس${on && p ? ` (${q('say').value.length} حرف)` : ''}`;
    draw();
  };
  // 💡 كتابات تانية للنطق + «جرّبهم كلهم» (كل نسخة بتتحفظ وتختار أحسن واحدة بودنك)
  const renderVars = () => {
    const v = selA >= 0 ? sayVariants(q('say').value) : [];
    q('vars').innerHTML = v.length > 1 ? `<span class="wf-hint" style="margin:0">💡 لو المولّد بيقرا غلط، جرّب كتابة تانية (للصوت بس):</span>${v.map((x, i) => `<button class="btn ghost" data-v="${i}" type="button" title="${x[0]}"><small>${x[0]}:</small> <b dir="auto">${x[1]}</b></button>`).join('')}<button class="btn" data-x="genAll" type="button">🎲 ولّدهم كلهم (${v.length} نسخ)</button>` : '';
    q('vars').querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { q('say').value = v[+b.dataset.v][1]; ui(); }; });
    const all = q('genAll');
    if (all) all.onclick = async () => {
      const p = providers.find(x => x.id === q('prov').value); if (!p) return;
      const chars = v.reduce((n, x) => n + x[1].length, 0);
      if (p.id === 'ai' && !confirm(`هيتولّد ${v.length} نسخ بـ ElevenLabs (حوالي ${chars} حرف من رصيدك). تكمل؟`)) return;
      all.disabled = true;
      for (const [name, say] of v) {
        status(`⏳ بيولّد «${say}» (${name})…`);
        try {
          await makeTake(p, say, name); renderTakes();
        } catch (e) { status('❌ ' + (e.message || e)); break; }
      }
      all.disabled = false; ui();
      if (takes.length) status('اسمع كل نسخة في الجملة (دوس عليها) واختار اللي نطقها صح، وبعدين «✅ اعتمد التصليح ده».');
    };
  };
  q('say').oninput = () => { ui(); renderVars(); };
  const tOf = e => { const r = q('cv').getBoundingClientRect(); return vw[0] + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (vw[1] - vw[0]); };
  q('cv').onpointerdown = e => {
    if (selA < 0) return;
    const t = tOf(e), tol = (vw[1] - vw[0]) / q('cv').clientWidth * 10;
    if (Math.abs(t - A) < tol) drag = 'A'; else if (Math.abs(t - B) < tol) drag = 'B';
    else { play(t, Math.min(work.duration, t + 2), work); return; }
    q('cv').setPointerCapture(e.pointerId);
  };
  q('cv').onpointermove = e => { if (!drag) return; const t = tOf(e); if (drag === 'A') A = Math.min(t, B - 0.05); else B = Math.max(t, A + 0.05); takes = []; take = -1; renderTakes(); ui(); };
  q('cv').onpointerup = q('cv').onpointercancel = () => { if (drag) { drag = null; play(A, B, work); ui(); } };
  dlg.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { const [k, d] = b.dataset.n.split(','); if (k === 'A') A = Math.max(0, Math.min(B - 0.05, A + +d)); else B = Math.min(work.duration, Math.max(A + 0.05, B + +d)); takes = []; take = -1; renderTakes(); ui(); play(A, B, work); }; });

  // تشغيل
  const stop = () => { try { playing?.src.stop(); } catch {} playing = null; };
  const play = (t0, t1, buf) => {
    actx = actx || new AudioContext(); stop();
    const src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination);
    src.start(0, Math.max(0, t0), Math.max(0.05, t1 - t0));
    playing = { src, t0, at: actx.currentTime, buf };
    src.onended = () => { if (playing?.src === src) playing = null; draw(); };
    const loop = () => { if (!playing) return; draw(); requestAnimationFrame(loop); }; loop();
  };
  q('playCtx').onclick = () => play(Math.max(0, A - 1.5), Math.min(work.duration, B + 1.2), work);
  q('playSel').onclick = () => play(A, B, work);

  // التوليد: الحتة بس، وكل نسخة بتتحفظ تختار منها
  const renderTakes = () => {
    q('vPct').textContent = takes[take] ? `${Math.round((takes[take].gain || 1) * 100)}٪` : '';
    q('pVal').textContent = takes[take] ? `${(takes[take].semi || 0) > 0 ? '+' : ''}${(takes[take].semi || 0)}` : '';
    q('takes').innerHTML = takes.map((t, i) => `<button class="btn${i === take ? ' on' : ''}" data-t="${i}" type="button">▶ نسخة ${i + 1} — ${t.prov}</button>`).join('');
    q('takes').querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { take = +b.dataset.t; roomLbl(takes[take]); renderTakes(); ui(); playPatched(); }; });
  };

  // 🔗 السياق: ٣ كلمات قبل و٣ بعد — بيتبعتوا للمولّد كمعلومة عن الجملة (ElevenLabs previous_text/next_text)، مش بيتنطقوا
  const ctxWords = () => ({ prev: words.slice(Math.max(0, selA - 3), selA).map(w => w.text).join(' '), next: words.slice(selB + 1, selB + 4).map(w => w.text).join(' ') });
  // mic = تسجيلك بصوتك: مابنغيّرش طبقته أبدًا (تغيير الطبقة بالسرعة كان بيطلّع صوت عيّل) — لون الصوت والصدى بس
  // same = نفس المولّد ونفس الصوت اللي اتعمل بيه الأصل: مابنلمسش الطبقة ولا اللون (أي تعديل بيبعّده عن الأصل) — العلو بس
  const fitTone = async (b, mic = false, same = false) => {
    if (!q('tone').checked || same) return b;
    try { return await matchTone(b, work, A, B, { pitch: !mic, eq: true, reverb: 0 }); } catch { return b; }
  };
  const makeTake = async (p, say, label) => {
    // بيتنطق النص اللي في الخانة بس (مفيش قص من جملة أطول — ده اللي كان بيطلّع حروف زيادة ومكررة)،
    // والسياق بيتبعت معلومة للمولّد لو العلامة متعلّمة
    const c = q('ctx').checked ? ctxWords() : null;
    const raw = await conform(await decode(await (await p.speak(say, c)).arrayBuffer()), work);
    await addTake(await fitTone(trimEdges(raw), false, p.id === opts.provider), label);
  };
  // 🏛️ المكان بيتقاس مرة لكل حتة معلّمة
  let roomKey = '', roomCache = null;
  const getRoom = () => {
    const k = `${A.toFixed(3)},${B.toFixed(3)},${changed}`;
    if (k !== roomKey) { roomKey = k; roomCache = roomOf(work, A, B); }
    return roomCache;
  };
  const roomLbl = t => {
    const r = q('room').checked && t && !t.orig ? getRoom() : null;
    q('roomLbl').textContent = r ? (r.rt >= 0.3 ? `🏛️ صدى الأصل ≈ ${r.rt.toFixed(1)} ث` : '🏛️ الأصل تقريبًا من غير صدى') : '';
    if (t && t.wet != null) q('verb').value = t.wet;
  };
  const addTake = async (dry, prov, gain = 1) => {
    const t = { base: dry, buf: dry, prov, gain, tail: 0 };
    takes.push(t); take = takes.length - 1;
    await reshape(t); roomLbl(t); return t;
  };
  const patched = () => takes[take] && splice(work, takes[take].buf, A, B, takes[take].gain || 1, takes[take].tail || 0);
  const playPatched = () => { const p = patched(); if (!p) return; const len = takes[take].buf.duration, ar = q('around').checked; play(ar ? Math.max(0, A - 1.5) : A, Math.min(p.duration, A + len + (ar ? 1.2 : 0)), p); };
  q('gen').onclick = async () => {
    const p = providers.find(x => x.id === q('prov').value), say = q('say').value.trim();
    if (!p || !say) return;
    const btn = q('gen'); btn.disabled = true; status(`⏳ بيولّد «${say}» بـ ${p.name}…`);
    try {
      await makeTake(p, say, p.name.split(' ')[0]);
      renderTakes(); ui(); playPatched();
      status('اسمعها في الجملة. لو مش مظبوطة: عدّل التشكيل أو جرّب المولّد التاني ودوس «🔁» تاني — كل نسخة بتفضل هنا تختار منها.');
    } catch (e) { status('❌ ' + (e.message || e)); } finally { btn.disabled = false; ui(); }
  };
  // الاختيارات دي بتتفتكر (وأول مرة كلها مقفولة)
  for (const k of ['ctx', 'around', 'recConv', 'room']) {
    const el = q(k); if (!el) continue;
    try { const v = localStorage.getItem('qcs:wf:' + k); if (v !== null) el.checked = v === '1'; } catch {}
    el.addEventListener('change', () => { try { localStorage.setItem('qcs:wf:' + k, el.checked ? '1' : '0'); } catch {} });
  }
  q('playNew').onclick = playPatched;
  // 🏛️ الصدى: السلايدر والعلامة بيعيدوا تركيب النسخة المختارة
  const reRoom = async () => { const t = takes[take]; if (!t || t.orig) return; await reshape(t); roomLbl(t); renderTakes(); ui(); playPatched(); };
  q('verb').onchange = () => { const t = takes[take]; if (t && !t.orig) { t.wet = Number(q('verb').value) || 0; reRoom(); } };
  q('room').addEventListener('change', reRoom);
  q('playNewSel').onclick = () => { const t = takes[take]; if (!t) return; const p = patched(); play(A, A + t.buf.duration, p); };
  // 🔤 النطق بحروف إنجليزي: تكتب الصوت زي ما إنت عايز تسمعه (az-zutt، ruh-maa'…) والمولّد بيقراه كده
  q('latin').onclick = () => {
    const cur = q('say').value.trim(); if (!cur) return;
    const lat = /[\u0621-\u064A]/.test(cur) ? latinSay(cur) : cur;
    if (lat) q('say').value = lat;
    q('say').focus(); ui(); renderVars();
    status('🔤 ده النطق بحروف إنجليزي — عدّله بإيدك لو حابب (مثلًا zutt أو zoott) ودوس «🔁 ولّد الحتة دي بس». الكتابة دي للصوت بس، والنص في الفيديو مابيتغيّرش.');
  };
  // 🎙️ تسجيل الكلمة بصوتك (أضمن حل لما المولّد يتجاهل التشكيل) — بيتظبط علوها على الكلام اللي حواليها زي أي نسخة
  let rec = null;
  q('rec').onclick = async () => {
    if (rec) { rec.stop(); return; }
    if (selA < 0) { status('دوس على الكلمة الأول.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      const chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop()); rec = null; q('rec').textContent = '🎙️ سجّلها بصوتك';
        try {
          let blob = new Blob(chunks, { type: chunks[0]?.type || 'audio/webm' }), label = 'صوتك 🎙️';
          const conv = q('recConv')?.checked && providers.find(p => p.convert);
          if (conv) {
            status('🔄 بيحوّل تسجيلك لصوت ElevenLabs…');
            try { blob = await conv.convert(blob); label = 'صوتك ← ElevenLabs 🔄'; }
            catch (e) { status('⚠️ التحويل مانفعش (' + (e.message || e) + ') — حطيت تسجيلك زي ما هو.'); }
          }
          const raw = await conform(await decode(await blob.arrayBuffer()), work);
          await addTake(await fitTone(trimEdges(raw), true), label);
          renderTakes(); ui(); playPatched();
          status('اسمعها (عايز تسمع قبلها وبعدها؟ علّم «👂»). لو علوها مختلف ظبّطه بـ 🔉/🔊، ولو عجبتك «✅ اعتمد التصليح ده».');
        } catch (e) { status('❌ ' + (e.message || e)); }
      };
      rec.start(); q('rec').textContent = '⏹ وقّف التسجيل';
      status(`🔴 بيسجّل… قول «${q('say').value.trim() || words[selA]?.text}» بنفس نبرتك العادية، ودوس «⏹ وقّف التسجيل».`);
    } catch (e) { status('❌ مقدرتش أفتح المايك: ' + (e.message || e)); }
  };
  // 🎵 الطبقة يدوي: نص درجة كل دوسة (الكلمة بتطول/تقصر سنة صغيرة معاها) — بتتحسب من النسخة الأصلية كل مرة
  const reshape = async t => {
    const base = t.base || (t.base = t.buf);
    const rate = Math.pow(2, (t.semi || 0) / 12), soft = q('soft').checked;
    let shaped = base;
    if (rate !== 1 || soft) {
    const oc = new OfflineAudioContext(base.numberOfChannels, Math.ceil(base.length / rate) + 64, base.sampleRate);
    const src = oc.createBufferSource(); src.buffer = base; src.playbackRate.value = rate;
    let node = src;
    if (soft) {
      const comp = oc.createDynamicsCompressor(); comp.threshold.value = -34; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.12; comp.knee.value = 10;
      const lp = oc.createBiquadFilter(); lp.type = 'highshelf'; lp.frequency.value = 3000; lp.gain.value = -5;
      const ease = oc.createGain(); const d = base.duration / rate;
      ease.gain.setValueAtTime(0.5, 0); ease.gain.linearRampToValueAtTime(1, Math.min(0.12, d * 0.3)); // أولها أهدى
      node.connect(comp); comp.connect(lp); lp.connect(ease); node = ease;
    }
    node.connect(oc.destination); src.start();
    shaped = trimEdges(await oc.startRendering());
    }
    if (!t.orig && q('room').checked) {
      const r = getRoom(); if (t.wet == null) t.wet = await calibrateWet(shaped, r);
      const o = await addRoom(shaped, r, t.wet); t.buf = o.buf; t.tail = o.tail;
    } else { t.buf = shaped; t.tail = 0; }
  };
  // لو مفيش نسخة متولّدة: التعديل (العلو/الطبقة/هدّيها) بيشتغل على الكلمة الأصلية نفسها
  const ensureTake = () => {
    if (takes[take]) return takes[take];
    if (selA < 0) { status('دوس على الكلمة الأول.'); return null; }
    takes.push({ buf: slice(work, A, B), prov: 'الأصلية 🎛️', gain: 1, orig: true }); take = takes.length - 1;
    status('🎛️ بتعدّل الكلمة الأصلية نفسها (من غير توليد). اللي بتسمعه دلوقتي هو بعد التعديل — ولو عجبك دوس «✅ اعتمد التصليح ده». «▶ الأصلي» بيسمّعك قبل التعديل للمقارنة.');
    return takes[take];
  };
  const pitch = async d => { const t = ensureTake(); if (!t) return; t.semi = Math.max(-6, Math.min(6, (t.semi || 0) + d)); await reshape(t); renderTakes(); ui(); playPatched(); };
  q('pDown').onclick = () => pitch(-0.5); q('pUp').onclick = () => pitch(0.5);
  q('soft').onchange = async () => { const t = ensureTake(); if (!t) return; await reshape(t); renderTakes(); ui(); playPatched(); };
  const vol = d => { const t = ensureTake(); if (!t) return; t.gain = Math.min(2.5, Math.max(0.3, (t.gain || 1) * d)); renderTakes(); ui(); playPatched(); };
  q('vDown').onclick = () => vol(0.85); q('vUp').onclick = () => vol(1.18);
  // 🔄 النسخة المختارة (Gemini أو تسجيل أو الأصلية) ← صوتك في ElevenLabs (speech-to-speech: النطق زي ما هو، الصوت بس اللي بيتغيّر)
  if (q('convTake')) q('convTake').onclick = async () => {
    const t = takes[take], conv = providers.find(p => p.convert); if (!t || !conv) return;
    const btn = q('convTake'); btn.disabled = true; status('🔄 بيحوّل النسخة لصوتك في ElevenLabs…');
    try {
      const blob = await conv.convert(toWav(t.base || t.buf));
      const raw = await conform(await decode(await blob.arrayBuffer()), work);
      await addTake(await fitTone(trimEdges(raw), false, opts.provider === 'ai'), `${t.prov} ← صوتك 🔄`, t.gain || 1);
      renderTakes(); ui(); playPatched();
      status('✅ اتحوّلت لصوتك. اسمعها في الجملة، ولو تمام دوس «✅ اعتمد التصليح ده».');
    } catch (e) { status('❌ ' + (e.message || e)); } finally { ui(); }
  };
  q('accept').onclick = () => {
    const p = patched(); if (!p) return;
    const len = takes[take].buf.duration - (takes[take].tail || 0), delta = len - (B - A);
    work = p; changed++;
    // الكلمات اللي بعد الحتة بتتزق بفرق الطول، والحتة نفسها بتاخد طولها الجديد
    words.forEach((w, i) => { if (i > selB) { w.start += delta; w.end += delta; } });
    const n = selB - selA + 1;
    for (let i = selA; i <= selB; i++) { words[i].start = A + (i - selA) * len / n; words[i].end = A + (i - selA + 1) * len / n; words[i].fixed = true; }
    B = A + len; takes = []; take = -1;
    undoDel = null; q('undoDel').hidden = true;
    renderWords(); renderTakes(); ui();
    status(`✅ اتصلّحت. تقدر تصلّح كلمة تانية، وفي الآخر دوس «💾 احفظ الصوت المصلّح في الكارت». (اتصلّح ${changed})`);
  };
  // ✂️ حذف الحتة المعلّمة (والكلمات بتفضل في القايمة متشطّبة بطول صفر — علشان عددها يفضل زي نص الكارت)
  let undoDel = null;
  q('del').onclick = () => {
    if (selA < 0) return;
    const last = words.slice(selB + 1).every(w => w.cut), a = A, b = last ? work.duration : B;
    undoDel = { work, words: words.map(w => ({ ...w })), changed };
    work = cutOut(work, a, b); changed++;
    const delta = b - a;
    words.forEach((w, i) => {
      if (i >= selA && i <= selB) { w.start = w.end = a; w.cut = true; }
      else if (i > selB) { w.start = Math.max(a, w.start - delta); w.end = Math.max(a, w.end - delta); }
    });
    const n = selB - selA + 1;
    selA = selB = -1; takes = []; take = -1; A = B = 0;
    q('undoDel').hidden = false;
    renderWords(); renderTakes(); ui();
    if (!last) play(Math.max(0, a - 1.5), Math.min(work.duration, a + 1.5), work); else play(Math.max(0, a - 2), work.duration, work);
    status(`✂️ اتحذف${n > 1 ? `ت ${n} كلمات` : 'ت الكلمة'} من الصوت. لو مكتوبين على الكارت شيلهم من النص كمان. وفي الآخر «💾 احفظ».`);
  };
  q('undoDel').onclick = () => {
    if (!undoDel) return;
    work = undoDel.work; words = undoDel.words; changed = undoDel.changed; undoDel = null;
    q('undoDel').hidden = true; selA = selB = -1; takes = []; take = -1;
    renderWords(); renderTakes(); ui(); status('↩️ رجع زي ما كان.');
  };
  const close = () => { stop(); dlg.close(); dlg.remove(); };
  q('close').onclick = q('close2').onclick = () => { if (!changed || confirm('فيه تصليحات مش محفوظة — تقفل من غير حفظ؟')) close(); };
  q('save').onclick = async () => {
    q('save').disabled = true; status('⏳ بيحفظ…');
    try { await onApply(work, words.map(w => ({ text: w.text, start: w.start, end: w.end }))); close(); } catch (e) { status('❌ ' + (e.message || e)); q('save').disabled = false; }
  };
  dlg.addEventListener('cancel', e => { e.preventDefault(); q('close').onclick(); });
  renderWords(); ui();
  dlg.showModal();
  new ResizeObserver(draw).observe(q('cv'));
}
