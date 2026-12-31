// 📥 قرّاء أكتر من mp3quran.net — الواجهة الرسمية المفتوحة (v3): ٢٤٤ قارئ، السورة كاملة في ملف واحد،
// وعند كتير منهم توقيت بداية ونهاية كل آية جاهز (فالآيات بتتقسم بالظبط من غير تحليل).
// الحقوق حسب الموقع: «جميع الحقوق متاحة للجميع ويحق لأي زائر أو مطور استخدام أي مادة أو رابط».
// surahquran.com مش مصدر: بيجمّع لينكات من archive.org وmp3quran، وشروطه بتمنع الاستخدام التجاري.
import { getSettings, kvGet, kvSet } from './storage.js';
import { RECITERS, setMqReciters, findReciter, isMq } from './reciters.js';
import { SCHEMES, decode, bufferToWavBlob, loadAudio } from './audio.js';
import { autoMarks, findPauses } from './automark.js';
import * as Q from './quran.js';

const API = 'https://www.mp3quran.net/api/v3';
const DAY = 864e5;
const pad3 = n => String(n).padStart(3, '0');

// JSON من الواجهة: مباشرة (بتبعت CORS *) وإلا عن طريق الوسيط، ومتخزّن يوم
async function api(path) {
  const key = 'mp3q:' + path;
  try {
    const c = JSON.parse(localStorage.getItem(key) || 'null');
    if (c && Date.now() - c.t < DAY) return c.v;
  } catch {}
  const url = API + path;
  const v = await getJson(url);
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch {}
  return v;
}

async function getJson(url) {
  const { proxyUrl } = getSettings();
  const tries = [url];
  if (proxyUrl) tries.push(`${proxyUrl.replace(/\/+$/, '')}/?url=${encodeURIComponent(url)}`);
  let err;
  for (const u of tries) {
    try { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch (e) { err = e; }
  }
  throw new Error('مش قادر أوصل لـ mp3quran.net (' + (err?.message || 'network') + ') — لو فاتح VPN اقفله وجرّب تاني.');
}

// تطبيع الأسماء عشان نعرف القارئ موجود في قايمة البرنامج ولا جديد
const norm = s => s.replace(/\(.*?\)/g, '').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/عبد\s+/g, 'عبد').replace(/\s+/g, ' ').trim();
const KNOWN = RECITERS.map(r => norm(r.name).split(' '));
export function isKnown(name) {
  const w = norm(name).split(' ');
  return KNOWN.some(k => k[0] === w[0] && k[k.length - 1] === w[w.length - 1]);
}

// كل المصاحف (قارئ × رواية) اللي فيها السورة دي، بالحروف
export async function moshafsFor(surah) {
  const [{ reciters }, timed] = await Promise.all([api('/reciters?language=ar'), timedReads()]);
  const out = [];
  for (const r of reciters || []) {
    for (const m of r.moshaf || []) {
      const list = String(m.surah_list || '').split(',').map(Number);
      if (!list.includes(surah)) continue;
      out.push({
        reciter: r.name, moshafId: m.id, moshaf: m.name, server: m.server,
        url: m.server + pad3(surah) + '.mp3', timed: timed.has(m.id), known: isKnown(r.name),
        hafs: /حفص/.test(m.name), multi: r.moshaf.length > 1,
      });
    }
  }
  return out.sort((a, b) => a.reciter.localeCompare(b.reciter, 'ar') || (b.hafs - a.hafs));
}

// المصاحف اللي ليها توقيت آيات (رقم «read» هو رقم المصحف مش القارئ)
async function timedReads() {
  try {
    const j = await api('/ayat_timing/reads');
    return new Set((Array.isArray(j) ? j : j?.reads || []).map(x => x.id));
  } catch { return new Set(); }
}

// توقيت كل آية بالثواني: [{ayah, start, end}] — أو null لو مش موجود
export async function ayahTiming(moshafId, surah, count) {
  try {
    const j = await api(`/ayat_timing?surah=${surah}&read=${moshafId}`);
    const rows = (Array.isArray(j) ? j : []).filter(x => x.ayah >= 1 && x.ayah <= count)
      .map(x => ({ ayah: x.ayah, start: x.start_time / 1000, end: x.end_time / 1000 })).sort((a, b) => a.ayah - b.ayah);
    if (rows.length !== count || rows.some((x, i) => x.ayah !== i + 1 || !(x.end > x.start))) return null;
    return rows;
  } catch { return null; }
}

// تحميل ملف السورة بنسبة تقدّم: مباشرة، وإلا عن طريق الوسيط
export async function downloadSurah(url, onProgress) {
  const { proxyUrl } = getSettings();
  const tries = [url];
  if (proxyUrl) tries.push(`${proxyUrl.replace(/\/+$/, '')}/?url=${encodeURIComponent(url)}`);
  let err;
  for (const u of tries) {
    try {
      const res = await fetch(u);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const total = Number(res.headers.get('content-length')) || 0;
      if (!res.body?.getReader) return await res.blob();
      const reader = res.body.getReader(), parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value); got += value.length;
        onProgress?.(got, total);
      }
      return new Blob(parts, { type: 'audio/mpeg' });
    } catch (e) { err = e; }
  }
  const e = new Error(proxyUrl
    ? 'مش قادر أحمّل الملف — حدّث كود الوسيط من tools/cors-proxy-worker.js (فيه دومين mp3quran) أو جرّب تاني.'
    : 'المتصفح منع التحميل المباشر — اعمل «الوسيط» من ⚙️ الإعدادات، أو نزّل الملف (⬇️) وارفعه من «🎧 كلام من ملف صوت».');
  e.cause = err;
  throw e;
}

// ===== القرّاء دول جوه قايمة القارئ الأساسية (id = «mq:<رقم المصحف>») =====
// الآية بتتقص من ملف السورة لوحدها: بنحمّل الحتة بتاعتها بس (Range) لو الملف ثابت الجودة، وإلا السورة كاملة.
// المكان من توقيت الموقع، ولو مش موجود بندوّر على الآيات في الصوت (autoMarks) وبنحفظ النتيجة.
const mqErr = m => Object.assign(new Error(m), { mq: true });
const tidy = (name, hafs) => {
  const x = name.split(/\s*-+\s*/).map(s => s.trim()).filter(s => s && s !== 'مرتل' && !(hafs && /^حفص عن عاصم$/.test(s)))
    .map(s => s.replace('المصحف المجود', 'مجود').replace('المصحف المعلم', 'المعلم').replace(/\s+/g, ' '));
  if (!hafs && x.length && !/رواي/.test(x[0])) x[0] = 'رواية ' + x[0];
  return x.join('، ');
};
function buildList(d) {
  setMqReciters(d.map(([id, r, m, server, surahs, timed]) => {
    const hafs = /حفص/.test(m), k = tidy(m, hafs);
    return { id: 'mq:' + id, name: r + (k ? ` (${k})` : ''), mq: { id, server, surahs, hafs, timed: !!timed } };
  }));
  return d.length;
}
const LIST = 'qcs:mqList';
let listP = null;
// آخر قايمة محفوظة بتظهر على طول (من غير نت)، وبتتجدد من الموقع مرة في اليوم
export function savedList() {
  try { return buildList(JSON.parse(localStorage.getItem(LIST) || '[]')); } catch { return 0; }
}
export function loadList() {
  listP ||= (async () => {
    const [{ reciters }, timed] = await Promise.all([api('/reciters?language=ar'), timedReads()]);
    const d = (reciters || []).flatMap(r => (r.moshaf || []).map(m => {
      const l = String(m.surah_list || '').split(',').map(Number).filter(n => n > 0 && n < 115);
      return [m.id, r.name.trim().replace(/\s+/g, ' '), m.name, m.server.replace(/\/?$/, '/'), l.length === 114 ? 0 : l, timed.has(m.id) ? 1 : 0];
    })).sort((a, b) => a[1].localeCompare(b[1], 'ar') || /حفص/.test(b[2]) - /حفص/.test(a[2]));
    if (!d.length) throw mqErr('قايمة قرّاء mp3quran رجعت فاضية — جرّب تاني.');
    try { localStorage.setItem(LIST, JSON.stringify(d)); } catch { /* المساحة مليانة */ }
    return buildList(d);
  })().catch(e => { listP = null; throw e; });
  return listP;
}
export const hasSurah = (r, s) => !r.mq?.surahs || r.mq.surahs.includes(s);

async function getMq(id) {
  let r = findReciter('mq:' + id);
  if (!r.mq.server) { await loadList(); r = findReciter('mq:' + id); }
  if (!r.mq.server) throw mqErr('القارئ ده مابقاش موجود على mp3quran.net — اختار قارئ تاني.');
  return r;
}

// ----- قراية ملف MP3 بالإطارات -----
const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const SR = [44100, 48000, 32000];
export function frameAt(b, p) {
  if (p + 4 > b.length || b[p] !== 0xff || (b[p + 1] & 0xe0) !== 0xe0 || ((b[p + 1] >> 1) & 3) !== 1) return null;
  const v = (b[p + 1] >> 3) & 3, bi = b[p + 2] >> 4, si = (b[p + 2] >> 2) & 3;
  if (v === 1 || !bi || bi === 15 || si === 3) return null;
  const br = (v === 3 ? BR1 : BR2)[bi], sr = SR[si] / (v === 3 ? 1 : v === 2 ? 2 : 4), spf = v === 3 ? 1152 : 576;
  return { br, sr, spf, len: Math.floor(spf / 8 * br * 1000 / sr) + ((b[p + 2] >> 1) & 1) };
}
// أول إطار حقيقي من بعد p (لازم اللي بعده يبقى إطار برضه)
const sync = (b, p, sr) => {
  for (; p < b.length - 4; p++) {
    const f = frameAt(b, p);
    if (f && (!sr || f.sr === sr)) { const n = frameAt(b, p + f.len); if (n ? n.sr === f.sr : p + f.len >= b.length - 4) return p; }
  }
  return -1;
};
const id3Len = b => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 ? 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]) : 0);

async function getBytes(url, a, b) {
  const { proxyUrl } = getSettings();
  const tries = [url, ...(proxyUrl ? [`${proxyUrl.replace(/\/+$/, '')}/?url=${encodeURIComponent(url)}`] : [])];
  let err;
  for (const u of tries) {
    try {
      const r = await fetch(u, { headers: { Range: `bytes=${a}-${b}` } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const total = Number((r.headers.get('content-range') || '').split('/')[1]) || 0;
      if (r.status === 206 && total) return { data: new Uint8Array(await r.arrayBuffer()), total };
      r.body?.cancel?.().catch(() => {});
      return null; // السيرفر مابيدّيش حتت: هنحمّل السورة كلها
    } catch (e) { err = e; }
  }
  throw err;
}

// الملف: ثابت الجودة (بنجيب حتت) ولا متغيّر (لازم كله)
const files = new Map();
async function openFile(url) {
  let h = await getBytes(url, 0, 65535);
  if (!h) return { url };
  let off = id3Len(h.data);
  if (off > h.data.length - 8192) { const start = off; h = await getBytes(url, start, start + 65535); if (!h) return { url }; const p = sync(h.data, 0); return p < 0 ? { url } : head(url, h, p, start); }
  const p = sync(h.data, off);
  return p < 0 ? { url } : head(url, h, p, 0);
}
function head(url, h, p, base) {
  const f = frameAt(h.data, p), tag = String.fromCharCode(...h.data.subarray(p, p + 120));
  if (/Xing|VBRI/.test(tag)) return { url };
  if (/Info/.test(tag)) p += f.len; // إطار بيانات مش صوت
  for (let q = p, i = 0; i < 60; i++) { const x = frameAt(h.data, q); if (!x) break; if (x.br !== f.br) return { url }; q += x.len; }
  return { url, cbr: { base: base + p, total: h.total, avg: f.spf / 8 * f.br * 1000 / f.sr, br: f.br, sr: f.sr, spf: f.spf, dur: (h.total - base - p) * 8 / (f.br * 1000) } };
}
const file = url => { if (!files.has(url)) files.set(url, openFile(url).catch(e => { files.delete(url); throw e; })); return files.get(url); };

// السورة كاملة في الذاكرة (آخر ٢ بس)
const wholes = new Map();
function whole(url) {
  if (!wholes.has(url)) {
    wholes.set(url, downloadSurah(url).then(async bl => {
      const data = new Uint8Array(await bl.arrayBuffer());
      let p = sync(data, id3Len(data));
      if (p < 0) throw mqErr('ملف السورة عند القارئ ده مش مقري — جرّب قارئ تاني.');
      const f0 = frameAt(data, p);
      if (/Xing|Info|VBRI/.test(String.fromCharCode(...data.subarray(p, p + 120)))) p += f0.len;
      const at = [];
      while (p < data.length - 4) {
        const f = frameAt(data, p);
        if (f && f.sr === f0.sr) { at.push(p); p += f.len; } else { p = sync(data, p + 1, f0.sr); if (p < 0) break; }
      }
      return { data, at, sr: f0.sr, spf: f0.spf, dur: at.length * f0.spf / f0.sr };
    }).catch(e => { wholes.delete(url); throw e; }));
    while (wholes.size > 2) wholes.delete(wholes.keys().next().value);
  }
  return wholes.get(url);
}

const LEAD = 12; // إطارات زيادة قبل البداية (فك MP3 بيحتاج اللي قبله) وبتتقص بعد الفك
// بيقص من وقت t0 لـ t1 (بالثواني من أول السورة)
function cutBuffer(buf, from, dur) {
  const sr = buf.sampleRate, a = Math.max(0, Math.round(from * sr)), n = Math.min(buf.length - a, Math.round(dur * sr));
  if (n < sr * 0.1) throw mqErr('حتة الآية طلعت فاضية في ملف القارئ ده.');
  const out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: n, sampleRate: sr });
  const fade = Math.round(sr * 0.012);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c).slice(a, a + n);
    for (let i = 0; i < fade; i++) { d[i] *= i / fade; d[n - 1 - i] *= i / fade; } // من غير تكّة عند القص
    out.copyToChannel(d, c);
  }
  return out;
}
export async function cutFile(url, t0, t1, lastEnd = 0) {
  const { cbr } = await file(url);
  if (cbr && !(lastEnd && (cbr.dur < lastEnd - 1.5 || cbr.dur > lastEnd * 1.15 + 20))) {
    const spd = cbr.spf / cbr.sr, k0 = Math.max(0, Math.floor(t0 / spd) - LEAD), k1 = Math.ceil(t1 / spd) + 3;
    const a = Math.floor(cbr.base + k0 * cbr.avg), b = Math.min(cbr.total - 1, Math.ceil(cbr.base + k1 * cbr.avg) + 8);
    const got = await getBytes(url, a, b);
    if (got) {
      const p = sync(got.data, 0, cbr.sr);
      let same = p >= 0;
      for (let q = p; same && q < got.data.length - 4;) { const f = frameAt(got.data, q); if (!f) break; if (f.br !== cbr.br) same = false; q += f.len; }
      if (same) {
        const k = Math.round((a + p - cbr.base) / cbr.avg);
        return cutBuffer(await decode(got.data.slice(p).buffer), t0 - k * spd, t1 - t0);
      }
    }
  }
  const w = await whole(url), spd = w.spf / w.sr;
  const k0 = Math.min(w.at.length - 1, Math.max(0, Math.floor(t0 / spd) - LEAD)), k1 = Math.min(w.at.length - 1, Math.ceil(t1 / spd) + 3);
  return cutBuffer(await decode(w.data.slice(w.at[k0], w.at[k1]).buffer), t0 - k0 * spd, t1 - t0);
}

// السورة بصوت خفيف (٨ كيلو، قناة واحدة) للبحث عن الوقفات: بتتفك على حتت عشان السورة الطويلة ماتملاش الرامات
async function lightBuffer(url) {
  const w = await whole(url), R = 8000, spd = w.spf / w.sr, step = Math.round(180 / spd);
  const out = new AudioBuffer({ numberOfChannels: 1, length: Math.ceil(w.dur * R), sampleRate: R }), d = out.getChannelData(0);
  for (let k = 0; k < w.at.length; k += step) {
    const s = Math.max(0, k - LEAD), e = Math.min(w.at.length, k + step + 2);
    const buf = await new OfflineAudioContext(1, 1, R).decodeAudioData(w.data.slice(w.at[s], w.at[e] ?? w.data.length).buffer);
    const skip = Math.round((k - s) * spd * R), at = Math.round(k * spd * R), n = Math.min(buf.length - skip, d.length - at, Math.round(step * spd * R) + 1), C = buf.numberOfChannels;
    for (let c = 0; c < C; c++) { const x = buf.getChannelData(c); for (let i = 0; i < n; i++) d[at + i] = (c ? d[at + i] : 0) + x[skip + i] / C; }
  }
  return out;
}

const bare = t => t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\s]/g, '').length;
const marks = new Map();
// أماكن كل آيات السورة: { rows: [{start,end}] (الآية ١ = rows[0])، lead: {start,end} قبل الآية ١، exact }
function surahMarks(r, s) {
  const key = `${r.mq.id}/${s}`;
  if (!marks.has(key)) marks.set(key, (async () => {
    const n = Q.surah(s).count, url = r.mq.server + pad3(s) + '.mp3';
    // برواية تانية عدّ الآيات ممكن يختلف، فتوقيت الموقع مابنستخدموش غير لو العدد هو هو (ayahTiming بيتأكد)
    const t = r.mq.timed ? await ayahTiming(r.mq.id, s, n) : null;
    if (t) return { url, exact: true, rows: t, lead: { start: 0, end: t[0].start }, last: t[n - 1].end };
    const kv = 'mqMarks:' + key, old = await kvGet(kv);
    if (old?.rows?.length === n) return { url, ...old };
    const buf = await lightBuffer(url), lead = s !== 1 && s !== 9;
    const w = [lead ? bare(Q.BASMALA) + 30 : 1];
    for (let a = 1; a <= n; a++) w.push(bare(Q.ayahText(s, a)) + 6);
    const m = autoMarks(buf, 0, buf.duration, w, { leadFree: true });
    if (!m.marks) throw mqErr(`${r.name}: مالوش توقيت جاهز لسورة ${Q.surah(s).ar}، والبرنامج مقدرش يفصل الآيات لوحده.\nافتح «📥 قرّاء أكتر (mp3quran)» في الكارت واختاره، وحدد الحتة بإيدك من التايم لاين.`);
    const v = { exact: false, rows: m.marks.map((x, i) => ({ start: x, end: m.ends[i + 1] ?? buf.duration })), lead: { start: 0, end: m.ends[0] } };
    kvSet(kv, v);
    return { url, ...v };
  })().catch(e => { marks.delete(key); throw e; }));
  return marks.get(key);
}

// «mp3q:<رقم المصحف>/<السورة>/<الآية>» ← صوت الآية لوحدها (٠ = البسملة قبل السورة)
async function loadAyah(url) {
  const [id, s, a] = url.slice(5).split('/').map(Number), r = await getMq(id);
  if (!hasSurah(r, s)) throw mqErr(`${r.name} مالوش تسجيل لسورة ${Q.surah(s).ar} على mp3quran — اختار قارئ تاني.`);
  if (a === 0) {
    // أول آية في الفاتحة = البسملة لوحدها (برواية حفص)؛ ولو مش متاحة: أول ملف السورة لحد الآية ١
    if (r.mq.hafs && r.mq.timed && hasSurah(r, 1)) { try { return onlyBasmala(await loadAudio([`mp3q:${id}/1/1`])); } catch { /* نكمّل */ } }
    const m = await surahMarks(r, s);
    if (m.lead.end < 1.2) throw mqErr(`${r.name}: مفيش بسملة منفصلة في تسجيل سورة ${Q.surah(s).ar} — شيل علامة «البسملة» من الكارت.`);
    return onlyBasmala(await cutFile(m.url, 0, m.lead.end + 0.1, m.last));
  }
  const m = await surahMarks(r, s), x = m.rows[a - 1], nx = m.rows[a];
  if (!x) throw mqErr(`الآية ${a} مش موجودة في سورة ${Q.surah(s).ar}.`);
  // توقيت الموقع ساعات بييجي والصوت شغال، فبناخد حتة أوسع شوية ونقص عند أهدى نقطة جنب كل حد (عشان أول حرف مايتاكلش)
  const t0 = Math.max(0, x.start - 0.4), t1 = x.end + 0.45;
  const buf = await cutFile(m.url, t0, t1, m.last), at = v => v - t0;
  const A = x.start < 0.05 ? 0 : quietest(buf, at(x.start) - 0.35, at(x.start) + 0.06, at(x.start) - 0.04);
  const B = nx ? quietest(buf, at(x.end) - 0.06, Math.min(at(x.end) + 0.4, Math.max(at(nx.start) + 0.06, at(x.end))), at(x.end) + 0.1) : buf.duration;
  return cutBuffer(buf, A, Math.max(0.2, B - A));
}
// قبل البسملة ساعات فيه استعاذة في نفس الحتة: بنقص عند الوقفة اللي بينهم (البسملة حوالي ٤٣٪ من كلام الاتنين)
function onlyBasmala(buf) {
  const D = buf.duration;
  if (D < 5) return buf;
  let best = null;
  for (const p of findPauses(buf, 0, D, 0.2)) {
    const left = D - p.to, k = left / (p.from + left);
    if (left < 1.8 || k < 0.28 || k > 0.62) continue;
    const v = Math.min(p.len, 1.2) - 2 * Math.abs(k - 0.43);
    if (!best || v > best.v) best = { v, at: Math.max(p.from, p.to - 0.08) };
  }
  return best ? cutBuffer(buf, best.at, D - best.at) : buf;
}
// أهدى ٢٠ مللي في المدى [lo, hi]، والأقرب للمكان المتوقع لو الهدوء متساوي
function quietest(buf, lo, hi, want) {
  const sr = buf.sampleRate, d = buf.getChannelData(0), w = Math.round(sr * 0.02), h = w >> 1;
  let sum = 0, best = Math.max(0, want), bv = Infinity;
  for (let i = 0; i < d.length; i += 8) sum += d[i] * d[i];
  const mean = Math.sqrt(sum / (d.length / 8)) || 1e-6;
  for (let c = Math.max(h, Math.round(lo * sr)); c <= Math.min(d.length - h, hi * sr); c += h) {
    let x = 0;
    for (let i = c - h; i < c + h; i += 2) x += d[i] * d[i];
    const v = Math.max(0.05, Math.sqrt(x / h) / mean) + 0.35 * Math.abs(c / sr - want);
    if (v < bv) { bv = v; best = c / sr; }
  }
  return best;
}
SCHEMES.mp3q = loadAyah;

// للمشغّل العادي (new Audio): رابط mp3q: بيتحوّل لملف صوت مؤقت، والباقي زي ما هو
const blobs = new Map();
export async function playable(urls) {
  if (!urls[0]?.startsWith('mp3q:')) return urls;
  if (!blobs.has(urls[0])) blobs.set(urls[0], URL.createObjectURL(bufferToWavBlob(await loadAudio(urls))));
  return [blobs.get(urls[0])];
}
export { isMq };
