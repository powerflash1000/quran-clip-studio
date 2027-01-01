import * as Q from './quran.js';
import { RECITERS, MQ_RECITERS, findReciter, customReciter, ayahAudioUrls, basmalaUrls, isMq } from './reciters.js';
import { COLLECTIONS, collection, getHadith, searchHadith, searchHadithAll, findFamous, extractMatn, assessGrade } from './hadith.js';
import { openMic, micMeter, micError, SILENT_PEAK, silentMsg } from './audio.js';
import { loadAudio, decode, buildTimeline, startRecording, trimSilence, bufferToWavBlob, sliceBuffer, enhanceVoice, ENHANCE_PRESETS, REC_FX } from './audio.js';
import { autoMarks } from './automark.js';
import { ASPECTS, TEXT_FONT, TEXT_FONTS, TEXT_FX, TEXT_ANIM, WORD_STYLES, ensureFonts, drawBackground, drawOverlay, drawWave, textFont, WHEEL_THEMES, MOTION_LAYER } from './slides.js';
import * as MO from './motion.js';
import * as SR from './screenrec.js';
import { exportAudio, exportVideo, exportFilmoraPackage, renderStill, makeSrt, download } from './exporter.js';
import { PROVIDERS, downloadStock } from './stock.js';
import * as STOCK from './stock.js';
import * as T from './templates.js';
import { getSettings, setSettings, load, save, kvSet, kvGet } from './storage.js';
import * as EL from './elevenlabs.js';
import * as GT from './geminitts.js';
import * as AL from './audiolib.js';
import { EMOTIONS, emotion } from './emotions.js';
import { THUMB_SIZES, THUMB_STYLES, drawThumb } from './thumbs.js';
import * as BR from './brand.js';
import { PLAYER_CLOCK, PLAYER_TONES } from './player.js';
import { openNanoEdit, elementToBlob } from './nanoedit.js';
import { GOLD_MODES, SMOKE_PALETTES } from './goldfx.js';
import { SOURCES, STATUS } from './sources.js';
import * as STY from './stories.js';
import { pinnedOptions, withSource } from './pinned.js';
import * as CP from './competitors.js';
import * as FX from './livefx.js';
import { OBS } from './obs.js';
import { THEMES, pick as pickOne } from './themes.js';
import * as LLM from './llm.js';
import * as VEL from './velvet.js';
import { DEPTH_MOVES, POPOUTS, D3, prepareDepth, usesDepth, depthMoving, getDepthMap } from './depth3d.js';
import { lockLetters, stripMarks as stripTashkeel, hasMarks as hasTashkeel } from './tashkeel.js';
import * as KW from './keywords.js';
import * as CMP from './compile.js';
import * as HD from './hand.js';
import * as SND from './sounds.js';
import * as WT from './words.js';
import { fetchFirst, imageViaProxy } from './net.js';
import * as SP from './speech.js';
import { bgSchedule, pickBg } from './bglist.js';
import { saveMediaList, loadMediaList, saveLiveVideo, loadLiveVideo, deleteLiveVideo, addSavedBg, listSavedBgs, deleteSavedBg } from './mediastore.js';
import { splitRange, chaptersText, chaptersWarnings } from './series.js';
import { parseRefs, embedFor, surahInText, fbIdFrom, fbEmbedSrc } from './automation.js';
import * as PL from './planner.js';
import * as ST from './stats.js';
import { youtubeChapters } from './chapters.js';
import { ZONES, INKS, ZONE_EVENTS } from './zone.js';
import { FRAMES, KEN_BURNS, PATTERNS } from './frame.js';
import { MASKS, MASK_BGS, MASK_EDGES, maskPng } from './masks.js';
import { HOOKS, drawHook, hookSecs, drawHookStill, isIllusion, isPsy, hookIsLead, hookDefaultSecs } from './hooks.js';
import * as ZS from './zsounds.js';
import * as MQ from './mp3quran.js';
import { openWordFix, estimateWords } from './wordfix.js';
globalThis.__qcsTranslit = w => GT.translit(w); // 🔤 «بالإنجليزي» في صلّح كلمة
import { setupTimeline, rangeAyat, fmtT } from './timeline.js';
import { loopReady, exportLongLoop } from './fastexport.js';
import { PLATFORMS, generate, getPublishSettings, setPublishSettings, canShareFile, shareFile } from './publish.js';

const $ = s => document.querySelector(s);
const MAX_VIDEO_SECONDS = 180;
// يوتيوب بيحجب الشورتس الأطول من دقيقة لو عليها مطالبة Content ID
const SHORTS_SAFE_SECONDS = 60;

// ===== الحالة =====
const state = {
  style: T.lastStyle(),
  blocks: load('blocks', null) || [newQuranBlock(1, 1, 7)],
  media: null,        // { kind, file, el, url } = أول خلفية
  mediaList: [],      // كل الخلفيات بالترتيب
  ambient: null,      // { name, buffer }
  ambientVolume: 0.15,
  favorites: load('favorites', []),
  showAll: false,
  segIndex: 0,
  busy: false,
  activeSeries: null, // { index, total, endSlide, endSeconds }
  series: { surah: 12, from: 1, to: 111, mode: 'duration', max: 58, count: 5, sizes: '5, 7, 6', basmala: true, end: true, endSec: 2.5, ...load('series', {}) },
  parts: [],
};

function uid() { return Math.random().toString(36).slice(2, 9); }
function newQuranBlock(surah = 1, from = 1, to = 1) {
  return { id: uid(), type: 'quran', surah, from, to, repeatAyah: 1, repeatRange: 1, basmala: false };
}
function newHadithBlock() {
  return { id: uid(), type: 'hadith', col: 'bukhari', number: 1, text: '', fullText: '', english: '', grades: [], fetched: false, showEnglish: false, audioMode: 'none', seconds: 8, enhance: 'clean' };
}

// الصوت المسجّل/المرفوع للأحاديث مش بيتحفظ في localStorage
const hadithAudio = new Map(); // blockId -> { buffer, name, url }

let lsWarned = false, kvTimer = null;
function persist() {
  const blocks = state.blocks.map(b => b.type === 'hadith' ? { ...b } : b);
  const t = Date.now();
  const ok = save('blocks', blocks) && save('blocksT', t);
  T.rememberStyle(state.style);
  // نسخة احتياطية في IndexedDB (بتتكتب بعد ثانية من آخر تعديل عشان ماتتقلش)
  clearTimeout(kvTimer);
  const snap = JSON.parse(JSON.stringify(blocks));
  kvTimer = setTimeout(() => kvSet('blocks', { t, blocks: snap }), ok ? 800 : 0);
  scheduleCuts();
  if (!ok && !lsWarned) { lsWarned = true; status('⚠️ مساحة حفظ المتصفح الصغيرة مليانة — كروتك بتتحفظ دلوقتي في النسخة الاحتياطية الكبيرة، فمش هتضيع. (لو عايز تفضّي: امسح قوالب قديمة أو إحصائيات من «📈»).', null, true); }
}
// قبل ما الصفحة تتقفل: اكتب النسخة الاحتياطية فورًا
addEventListener('pagehide', () => { clearTimeout(kvTimer); kvSet('blocks', { t: Date.now(), blocks: JSON.parse(JSON.stringify(state.blocks)) }); });

// ===== شريط الحالة =====
const statusEl = $('#status'), statusText = $('#status-text'), barFill = $('#bar-fill');
function status(msg, p = null, isError = false) {
  statusEl.hidden = !msg;
  statusEl.classList.toggle('error', isError);
  statusText.textContent = msg || '';
  barFill.style.width = p == null ? '0' : `${Math.round(p * 100)}%`;
  barFill.parentElement.hidden = p == null;
}

// ===== بناء المقاطع =====
// withAudio=false: نص بس (للمعاينة السريعة من غير تحميل)
// series: { index, total, endSlide, endSeconds } لو المقطع جزء من سلسلة
// 🔁 مقطع Loop: من غير مقدمة/خاتمة/جملة افتتاحية/كارت اشتراك/حركة دخول — أي حاجة بتحصل «مرة واحدة» بتبان لما المقطع يتكرر
function playStyle(st = state.style) {
  return st.loop ? { ...st, intro: '', bumper: '', subCard: '', textAnim: '', cardTrans: '' } : st;
}

// 📑 جملة جملة: كل سطر في نص الكارت بيبقى شريحة لوحدها وبتظهر في وقتها (الصوت بيتقسم على بداية أول كلمة في كل سطر)
function splitLineSegs(b, audio, base) {
  const lines = String(b.text || '').split('\n').map(x => x.trim()).filter(Boolean);
  if (!b.splitLines || lines.length < 2 || b.audioOnly) return null;
  const out = [];
  if (audio) {
    const counts = lines.map(l => WT.words(l).length), times = audioTimes(lines.join(' '), audio), D = audio.duration;
    let k = 0; const starts = counts.map(c => { const t = times[k] ?? 0; k += c; return t; });
    lines.forEach((ln, j) => {
      const a = j ? Math.max(0, starts[j] - 0.05) : 0, e = j < lines.length - 1 ? Math.max(a + 0.2, starts[j + 1] - 0.05) : D;
      if (e - a < 0.05) return;
      out.push({ ...base, text: ln, audio: sliceBuffer(audio, a, e), silence: e - a, noGap: j < lines.length - 1 ? true : !!base.noGap });
    });
  } else {
    const total = Number(base.silence) || 8, L = lines.reduce((n, l) => n + l.length, 0) || 1;
    for (const ln of lines) out.push({ ...base, text: ln, silence: Math.max(1.5, total * ln.length / L) });
  }
  return out.length > 1 ? out : null;
}
// ✂️ قسّم لجمل: سطر جديد بعد علامات الوقف (، . ؛ ؟ ! :) ولو السطر طوّل (~٩ كلمات) — الكلمات نفسها مابتتغيّرش
function splitSentences(text, max = 11) {
  const ws = String(text || '').replace(/\s*\n\s*/g, ' ').split(/\s+/).filter(Boolean), lines = [];
  let cur = [];
  for (const w of ws) {
    if (cur.length >= 6 && /^و[^ِ]/.test(w)) { lines.push(cur.join(' ')); cur = []; } // جملة طويلة: نقطع قبل «و» أحسن من نص الكلام
    cur.push(w);
    if ((/[.،,؛;؟?!:]["»”)]*$/.test(w) && cur.length >= 3) || cur.length >= max) { lines.push(cur.join(' ')); cur = []; }
  }
  if (cur.length) { if (cur.length <= 2 && lines.length) lines[lines.length - 1] += ' ' + cur.join(' '); else lines.push(cur.join(' ')); }
  return lines.join('\n');
}
function wireSplit(b, f, act) {
  const sl = f('splitLines'); if (!sl) return;
  sl.checked = !!b.splitLines;
  sl.onchange = () => { b.splitLines = sl.checked; persist(); refreshPreview(); };
  act('splitSent').onclick = () => {
    b.text = splitSentences(f('text').value); f('text').value = b.text;
    b.splitLines = true; sl.checked = true; persist(); refreshPreview();
    status('✂️ اتقسّم لجمل — كل سطر هيظهر لوحده في وقته. عدّل مكان أي سطر بإيدك (Enter = جملة جديدة).');
  };
}

async function buildSegments(withAudio, onProgress, blocks = state.blocks, series = state.activeSeries) {
  const st = playStyle();
  if (isMq(st.reciter) && !findReciter(st.reciter).mq.server) { try { await MQ.loadList(); } catch { /* الرسالة هتظهر عند تحميل الصوت */ } }
  const reciter = findReciter(st.reciter);
  // توقيت الكلمات بيتحسب كمان مع «✨ الكلمة المفتاحية» عشان تنوّر في لحظة نطقها بالظبط
  const wordSync = (st.wordMode && st.wordMode !== 'full') || !!st.keyGlow || !!st.handwrite || !!st.player || !!st.goldWrite
    || blocks.some(b => { const o = lookOf(b), x = o?.style; return /^(hand|player)/.test(o?.text || '') || !!(x && (x.keyGlow || x.handwrite || x.player || x.goldWrite || (x.wordMode && x.wordMode !== 'full'))); }); // كارت ليه شكل ماشي مع الصوت
  const segs = [];
  const jobs = [];
  try { await Q.setScript(st.script); } catch { await Q.setScript('uthmani'); }

  for (const [bi, b] of blocks.entries()) {
    // كارت فاضي (نص خاص أو ذكر أو حديث من غير نص): الجملة الإرشادية بتظهر في المعاينة بس، مش في الفيديو ولا البث
    // (إلا «🔊 صوت بس»: كارت فيه صوت من غير نص — ده مقصود)
    if (withAudio && b.type !== 'quran' && !String(b.text || '').trim() && !(b.audioOnly || (b.audioMode !== 'none' && hadithAudio.get(b.id)?.buffer))) continue;
    const n0 = segs.length;
    if (b.type === 'quran') {
      const s = Q.surah(b.surah);
      const from = clamp(b.from, 1, s.count), to = clamp(Math.max(b.to, from), from, s.count);
      // تلاوة مرفوعة من ملف (قارئ مش في القايمة): بنقسم المقطع على الآيات
      const rec = b.rec && hadithAudio.get(b.id);
      if (rec && withAudio && b.rec.pending) throw new Error(`كارت سورة ${s.ar} ${Q.arabicNum(from)}${to > from ? '–' + Q.arabicNum(to) : ''}: لسه مااخترتش الحتة من ملف ${b.rec.name || 'القارئ'}.\nافتح «🎚️ التايم لاين»، حدد من فين لفين، ودوس «✅ طبّق على الكارت ده».`);
      const recName = rec ? (b.rec.name || 'قارئ') : reciter.name;
      const withBasmala = b.basmala && b.surah !== 1 && b.surah !== 9;
      // تلاوتك من «اقرا ورا الشيخ» تسجيل مايك: بننضّفه (من غير صدى — الصدى من «تأثير التلاوة»)
      const recBuf = rec && withAudio ? (b.rec.own && !b.rec.studio ? await enhanceVoice(rec.buffer, 'clean') : rec.buffer) : null;
      const pieces = recBuf ? recPieces(b, recBuf, from, to, withBasmala) : null;
      const footer = `بصوت القارئ ${recName}`;
      for (let r = 0; r < Math.max(1, b.repeatRange); r++) {
        let u = 0;
        if (withBasmala) {
          segs.push(rec
            ? { kind: 'basmala', text: Q.BASMALA, sub: '', label: `سورة ${s.ar}`, footer, audio: pieces?.[0] || null, silence: 3, custom: true, noGap: true, fx: true }
            : { kind: 'basmala', qs: 1, qa: 1, text: Q.BASMALA, sub: '', label: `سورة ${s.ar}`, footer, audioUrls: basmalaUrls(reciter, b.surah), fx: true });
          u++;
        }
        // جزء من آية (كلمات معيّنة): بيتقص من صوت القارئ بتوقيت الكلمات
        // (مع تلاوتك أنت من «اقرا ورا الشيخ» الجزء متسجّل لوحده، فبيفضل شغال)
        const part = (!rec || b.rec.own || b.rec.partAudio) && from === to && ayahPart(b);
        for (let a = from; a <= to; a++, u++) {
          for (let k = 0; k < Math.max(1, b.repeatAyah); k++) {
            const full = `${Q.ayahText(b.surah, a)}\u00A0${Q.arabicNum(a)}`;
            const seg = {
              kind: 'ayah', s: b.surah, a, qs: b.surah, qa: a, fx: true,
              text: part ? WT.words(Q.ayahText(b.surah, a)).slice(part.w1 - 1, part.w2).join(' ') : full,
              sub: '',
              label: part ? `سورة ${s.ar} • من الآية ${Q.arabicNum(a)}` : `سورة ${s.ar} • الآية ${Q.arabicNum(a)}`,
              footer,
            };
            if (part) Object.assign(seg, { part, fullText: full });
            if (rec) Object.assign(seg, { audio: pieces?.[u] || null, silence: 4, custom: true, noGap: a < to || k < b.repeatAyah - 1 });
            else seg.audioUrls = ayahAudioUrls(reciter, b.surah, a, Q.globalAyah(b.surah, a));
            segs.push(seg);
          }
        }
      }
      // «الآيات كلها مرة واحدة»: كل آيات الكارت ظاهرة طول الوقت (للسور القصيرة زي الكوثر والقدر والفلق)
      if (st.ayahLayout && st.ayahLayout !== 'one' && !ayahPart(b) && to > from) {
        const texts = [];
        for (let a = from; a <= to; a++) texts.push(`${Q.ayahText(b.surah, a)}\u00A0${Q.arabicNum(a)}`);
        const scroll = st.ayahLayout === 'scroll'; // 📜 الشاشة طالعة لفوق: بيستحمل مقاطع طويلة
        if (scroll ? to - from < 120 : to - from < 15 && texts.join(' ').length <= 900) {
          for (const sg of segs.slice(n0)) {
            if (sg.kind !== 'ayah') continue;
            sg.group = { texts, idx: sg.a - from, hi: st.ayahLayout === 'allHi', scroll };
            sg.label = st.ayahLayout === 'allHi' || scroll ? `سورة ${s.ar} • الآية ${Q.arabicNum(sg.a)}` : `سورة ${s.ar}${from === 1 && to === s.count ? '' : ` • ${Q.arabicNum(from)}–${Q.arabicNum(to)}`}`;
          }
        }
      }
    } else if (b.type === 'zikr') {
      const au = hadithAudio.get(b.id);
      const useAudio = b.audioMode !== 'none' && au?.buffer;
      const n = Number(b.count) || 1;
      const zAudio = useAudio ? await enhanceVoice(au.buffer, b.enhance) : null;
      // 🧩 كارت مجمّع من «كلام من ملف صوت»: كل سطر بيظهر في وقته (الصوت بيتقسم على بدايات الجمل) — لو عدد السطور اتغيّر بيرجع كارت عادي
      const lines = String(b.text || '').split('\n').map(x => x.trim()).filter(Boolean);
      if (zAudio && b.pieces?.length > 1 && lines.length === b.pieces.length && !b.audioOnly) {
        const k = b.piecesDur ? zAudio.duration / b.piecesDur : 1, D = zAudio.duration;
        const st0 = b.pieces.map(t => Math.min(D, Math.max(0, t * k)));
        lines.forEach((ln, j) => {
          const a = j ? st0[j] : 0, e = j < lines.length - 1 ? st0[j + 1] : D;
          if (e - a < 0.05) return;
          segs.push({ kind: 'zikr', text: ln, sub: '', label: b.label || '', footer: b.ref || '', audio: sliceBuffer(zAudio, a, e), silence: e - a, noGap: j < lines.length - 1 ? true : !!b.noGap });
        });
        for (let j = n0; j < segs.length; j++) { segs[j].bi = bi; if (b.noText) segs[j].noText = true; }
        continue;
      }
      // 📑 جملة جملة (من غير عدّاد)
      const zsplit = !(st.countViz && b.counter) && splitLineSegs(b, zAudio, { kind: 'zikr', sub: '', label: b.custom ? (b.label || '') : (b.cat || 'ذكر'), footer: b.ref || '', silence: Number(b.seconds) || 8, noGap: !!(b.noGap && zAudio) });
      if (zsplit) { segs.push(...zsplit); for (let j = n0; j < segs.length; j++) { segs[j].bi = bi; if (b.noText) segs[j].noText = true; } continue; }
      segs.push({
        kind: 'zikr',
        // كارت فيه صوت ومن غير نص = «صوت بس»: مفيش كتابة على الشاشة (الجملة «اكتب النص» بتظهر بس لو مفيش صوت كمان)
        text: b.text || (b.audioOnly || (b.custom && useAudio) ? '' : b.custom ? '(اكتب النص بتاعك)' : '(اختار الذكر أو اكتب النص)'),
        sub: '',
        label: b.custom ? (b.label || '') : (b.cat || 'ذكر'),
        footer: [b.showCount && n > 1 ? `يُقال ${Q.arabicNum(n)} ${n <= 10 ? 'مرات' : 'مرة'}` : '', b.ref].filter(Boolean).join(' • '),
        audio: zAudio,
        silence: Number(b.seconds) || 8,
        noGap: !!(b.noGap && zAudio),
      });
      // 📿 عدّاد الذكر: المدة بتتقسم على عدد المرات (المرة الحالية بتمشي زي «الكلمات مع التلاوة»)
      // بيشتغل على الكروت اللي متعلّم عليها «📿 عدّاد» بس (كروت «فيديو أذكار بالعدد» بتتعلّم لوحدها) — مش على كل نص
      if (st.countViz && b.counter && !b.audioOnly && String(b.text || '').trim()) {
        const sg = segs[segs.length - 1];
        const dur = zAudio ? zAudio.duration : (Number(b.seconds) || 8);
        sg.counter = { n, viz: st.countViz };
        sg.wordTimes = Array.from({ length: n }, (_, k) => k * dur / n);
        if (!zAudio && st.countTick !== false && withAudio && (st.countSound !== 'none' || (st.countNext && st.countNext !== 'none'))) sg.audio = ZS.counterAudio(n, dur, st.countSound || 'wood', st.countNext || 'whoosh');
      }
    } else {
      const col = collection(b.col);
      const g = assessGrade(b.col, b.grades);
      const au = hadithAudio.get(b.id);
      const useAudio = b.audioMode !== 'none' && au?.buffer;
      const hAudio = useAudio ? await enhanceVoice(au.buffer, b.enhance) : null;
      const hsplit = splitLineSegs(b, hAudio, { kind: 'hadith', sub: '', label: `${col.name} • ${Q.arabicNum(b.number)}`, footer: `${col.cite} • ${g.label}`, silence: Number(b.seconds) || 8, hadithBlock: b });
      if (hsplit) segs.push(...hsplit);
      else segs.push({
        kind: 'hadith',
        text: b.text || '(اكتب نص الحديث أو اضغط «جلب الحديث»)',
        sub: b.showEnglish ? b.english : '',
        label: `${col.name} • ${Q.arabicNum(b.number)}`,
        footer: `${col.cite} • ${g.label}`,
        audio: hAudio,
        silence: Number(b.seconds) || 8,
        hadithBlock: b,
      });
    }
    for (let j = n0; j < segs.length; j++) { segs[j].bi = bi; if (b.noText) segs[j].noText = true; }
  }

  // 📿 العجلة: كل أذكار الفيديو حوالين الدايرة
  if (st.countViz === 'wheel') {
    const zs = segs.filter(x => x.counter);
    const labels = zs.map(x => shortZikr(x.text));
    zs.forEach((x, i) => { x.counter.wheel = { labels, idx: i }; });
  }

  // الافتتاحية (Hook): جملة تشد في أول ثانية ونص
  if (st.intro && st.intro.trim() && segs.length) {
    segs.unshift({ kind: 'title', text: st.intro.trim(), sub: '', label: '', footer: '', silence: Number(st.introSeconds) || 1.6 });
  }
  // 🔔 كارت الاشتراك/المشاركة «بعد ما الآية تخلص»: مساحة هادية في الآخر (الخلفية والعلامة بس، من غير كتابة) والكروت بتظهر فيها
  if (segs.length && (st.subCard === 'end' || st.subCard === 'both') && st.subCardWhen === 'after' && !st.loop) {
    segs.push({ kind: 'title', text: '', sub: '', label: '', footer: '', silence: BR.subTotal(st) + 0.9, noText: true, subTail: true });
  }
  // مقدمة / خاتمة القناة (زي الريلز): لوجو + اسم القناة + الحساب
  if (st.bumper && segs.length) {
    const secs = Math.max(1.5, Math.min(5, Number(st.bumperSecs) || 2.5));
    const name = (st.channelName || '').trim() || 'قرآن يريح القلب 🤍';
    if (st.bumper === 'intro' || st.bumper === 'both') segs.unshift({ kind: 'bumper', which: 'intro', text: name, sub: '', label: '', footer: '', silence: secs, noGap: true });
    if (st.bumper === 'outro' || st.bumper === 'both') segs.push({ kind: 'bumper', which: 'outro', text: (st.outroText || '').trim() || 'تابعنا لمزيد من التلاوات', sub: name, label: '', footer: '', silence: secs });
  }
  // 👁️ هوك خدعة بصرية: بياخد الشاشة كلها، فبنحط قبل الفيديو مقدمة ساكتة بطوله (الكلام والتلاوة بيبدأوا بعدها)
  if (hookIsLead(st.hook) && !st.loop && segs.length) {
    segs.unshift({ kind: 'title', text: '', sub: '', label: '', footer: '', silence: hookSecs(st), noText: true, noGap: true, hookLead: true });
  }

  if (series) {
    const badge = `الجزء ${Q.arabicNum(series.index)} من ${Q.arabicNum(series.total)}`;
    for (const s of segs) s.badge = badge;
    if (series.endSlide) {
      const q = blocks.find(b => b.type === 'quran');
      const last = series.index === series.total;
      segs.push({
        kind: 'title',
        text: last ? 'تمّت السورة بحمد الله 🤍' : 'تابع الجزء التالي ⬅️',
        sub: '',
        label: q ? `سورة ${Q.surah(q.surah).ar}` : '',
        footer: last ? '' : `التالي: الجزء ${Q.arabicNum(series.index + 1)} من ${Q.arabicNum(series.total)}`,
        badge,
        silence: Number(series.endSeconds) || 2.5,
      });
    }
  }

  // الترجمة
  if (st.showTranslation && st.translation) {
    await Promise.all(segs.filter(s => s.kind === 'ayah' && !s.part).map(async s => {
      try { s.sub = await Q.translation(st.translation, s.s, s.a); } catch { s.sub = ''; }
    }));
  }

  if (withAudio) {
    const need = segs.filter(s => s.audioUrls);
    let done = 0;
    const queue = [...need];
    const worker = async () => {
      while (queue.length) {
        const s = queue.shift();
        try {
          // ظهور الكلمات مع التلاوة:
          // ١) توقيت quran-align المحفوظ جوه البرنامج (لنفس ملفات EveryAyah) — أضمن، ومن غير API
          // ٢) توقيت Quran.com (بملف الصوت بتاعهم عشان التوقيت يطابق)
          let qc = null;
          const needTimes = wordSync || s.part;
          const af = needTimes && s.qs ? WT.alignFolder(reciter) : null;
          if (af) {
            try {
              const segments = await WT.alignSegments(af, s.qs, s.qa);
              if (segments) { s.audio = await loadAudio(s.audioUrls); qc = { segments, align: true }; }
            } catch { qc = null; }
          }
          if (!qc && needTimes && reciter.qurancom && s.qs) {
            try {
              qc = (await WT.quranComChapter(reciter.qurancom, s.qs)).get(s.qa) || null;
              if (qc) s.audio = await loadAudio([qc.url]);
            } catch { qc = null; }
          }
          if (!s.audio) s.audio = await loadAudio(s.audioUrls);
          // ملفات التلاوة فيها سكوت في أولها وآخرها؛ بنقصه عشان الآيات تبان متصلة
          if (st.trimSilence && s.kind !== 'title') s.audio = trimSilence(s.audio, { threshold: 0.008, pad: 0.06 });
          if (s.part) {
            // نقص الكلمات المطلوبة: من بداية أول كلمة لبداية الكلمة اللي بعد آخر كلمة
            const n = WT.words(s.fullText).length;
            const exact = qc && WT.timesFromSegments(qc.segments, n, s.audio.trimStart || 0);
            if (!exact) throw new Error(`القارئ ${reciter.name} مالوش توقيت كلمات للآية دي، فمش هقدر أقص «جزء من الآية». اختار قارئ عليه ⏱️.`);
            const t1 = Math.max(0, exact[s.part.w1 - 1] - 0.06);
            const t2 = s.part.w2 < n ? Math.max(t1 + 0.3, exact[s.part.w2] - 0.03) : s.audio.duration;
            s.audio = sliceBuffer(s.audio, t1, t2);
            if (wordSync) {
              s.wordTimes = exact.slice(s.part.w1 - 1, s.part.w2).map(t => Math.max(0, t - t1));
              s.wordExact = true;
              s.wordSource = qc.align ? 'quran-align' : 'Quran.com';
            }
          } else if (wordSync) {
            const n = WT.words(s.text).length;
            const exact = qc && WT.timesFromSegments(qc.segments, n, s.audio.trimStart || 0);
            s.wordTimes = exact || audioTimes(s.text, s.audio);
            s.wordExact = !!exact;
            s.wordSource = exact ? (qc.align ? 'quran-align' : 'Quran.com') : 'من الصوت';
          }
        } catch (e) {
          if (e.mq || (s.part && /توقيت كلمات/.test(e.message))) throw e;
          const err = new Error(`تعذر تحميل تلاوة ${s.label}.\nجرّب قارئ تاني، أو اضبط «رابط الوسيط» من الإعدادات.`);
          err.cause = e;
          throw err;
        }
        done++;
        onProgress?.(done / need.length);
      }
    };
    for (let i = 0; i < 6; i++) jobs.push(worker());
    await Promise.all(jobs);
    // الأحاديث (بصوت أو من غير): تقسيم تقريبي على مدتها
    if (wordSync) {
      for (const s of segs) {
        if ((s.kind !== 'hadith' && s.kind !== 'zikr' && !s.custom) || s.wordTimes) continue;
        s.wordTimes = s.audio ? audioTimes(s.text, s.audio) : WT.approxTimes(s.text, s.silence || 3);
      }
    }
  }
  if (withAudio) applyCardGaps(segs, blocks);
  applyCardLooks(segs, blocks);
  applyScript(segs);
  // ⏱ مزامنة الكلام: تقديم/تأخير الكتابة كلها بجزء من الثانية (موجب = الكتابة تتأخر) — مش على عدّاد الأذكار
  const off = Number(st.wordSync) || 0;
  if (off) for (const s of segs) if (s.wordTimes && !s.counter) s.wordTimes = s.wordTimes.map(t => Math.max(0, t + off));
  return segs;
}

// «إملائي حديث»: بنبدّل نص العرض بعد ما توقيت الكلمات اتحسب على كلمات المصحف،

// توقيت كلمات من الصوت نفسه (بيدوّر على الكلام والسكتات) للقرّاء اللي مالهمش توقيت دقيق — أدق من التقسيم على عدد الحروف
// ⏭️ «الفاصل بعد الكارت»: الرقم اللي اخترته هو اللي بيتسمع فعلًا، فبنقص السكوت اللي في آخر صوت الكارت وأول صوت اللي بعده
function applyCardGaps(segs, blocks) {
  for (let j = 0; j + 1 < segs.length; j++) {
    const cur = segs[j], next = segs[j + 1];
    if (cur.bi == null || next.bi == null || cur.bi === next.bi) continue;
    const all = state.style.cardsAll;
    const g = all ? all.gap : blocks[cur.bi]?.gapAfter;
    if (typeof g !== 'number') continue;
    cur.gapAfter = g;
    cur.noGap = g === 0;
    cutSilence(cur, 'tail');
    cutSilence(next, 'head');
  }
}
function cutSilence(seg, side) {
  const a = seg.audio;
  if (!a || seg.counter) return;
  const t = trimSilence(a, { pad: 0.03 });
  if (t === a) return;
  const head = t.trimStart || 0;
  if (side === 'head') {
    if (head <= 0) return;
    seg.audio = sliceBuffer(a, head, a.duration);
    if (seg.wordTimes) seg.wordTimes = seg.wordTimes.map(x => Math.max(0, x - head));
  } else if (head + t.duration < a.duration) seg.audio = sliceBuffer(a, 0, head + t.duration);
}

// 🎨 شكل كل كارت: خلفيته من القايمة، وشكل كلامه
const mediaKey = m => `${m.file.name}|${m.file.size}`;
const CARD_TEXT = {
  plain: ['عادي', { handwrite: false, player: '', keyGlow: '', goldWrite: '' }],
  hand: ['✍️ كتابة بخط اليد', { handwrite: true, player: '', goldWrite: '', dim: 0 }],
  'player:plush': ['🧸 شريط قطيفة', { player: 'plush', handwrite: false, goldWrite: '' }],
  'player:glass': ['🎵 مشغّل زجاج', { player: 'glass', handwrite: false, goldWrite: '' }],
};
// 🔗 «موحّد لكل الكروت» (style.cardsAll) بيغلب على اختيار كل كارت، من غير ما يمسحه
const lookOf = b => state.style.cardsAll || b?.look;
// ===== 🧩 «بتعدّل شكل إيه؟» في تاب الشكل: كل الفيديو، أو كارت واحد (b.look.style = فرق الكارت عن الفيديو) =====
// إعدادات للفيديو كله مينفعش تختلف من كارت للتاني
const VIDEO_WIDE = new Set(['aspect', 'script', 'gap', 'trimSilence', 'recFx', 'loop', 'bumper', 'bumperSecs', 'channelName', 'outroText', 'intro', 'introSeconds', 'subCard', 'subCardPos', 'subCardWhen', 'subCardLead', 'shareCard', 'hook', 'hookSecs', 'hookScale', 'hookText', 'bgSwitch', 'bgEvery', 'bgFade', 'cardTrans', 'wordSync', 'reciter', 'tplIdx']);
let lookTarget = null; // رقم (id) الكارت اللي بنعدّل شكله، أو null = كل الفيديو
const targetBlock = () => state.blocks.find(b => b.id === lookTarget) || null;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// الخانات بتعرض قيم الكارت المختار (state.style نفسه بيفضل إعدادات الفيديو)
function showLookInputs() {
  const base = state.style, over = targetBlock()?.look?.style;
  state.style = over ? { ...base, ...over } : base;
  applyStyleToInputs();
  state.style = base;
}
// أي تعديل في تاب الشكل وإنت مختار كارت: بنلمّ اللي اتغيّر في الكارت، وإعدادات الفيديو بترجع زي ما كانت
let lookEdit = null;
function beginLookEdit(e) {
  const b = targetBlock();
  if (!b || lookEdit || e.target.closest('#cards-look')) return;
  // دوسة على خانة اختيار: قيمتها بتتقري في input/change اللي بعدها (لو رجّعنا الخانات هنا بتتلغي)
  if (e.type === 'click' && e.target.closest('input, select, textarea, label')) return;
  lookEdit = { b, base: state.style };
  state.style = { ...state.style, ...b.look?.style };
  setTimeout(() => endLookEdit(e.type), 0); // احتياطي لو الحدث وقف قبل ما يوصل للوحة
}
function endLookEdit(type) {
  if (!lookEdit) return;
  const { b, base } = lookEdit, now = state.style;
  lookEdit = null;
  const over = {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(now)])) {
    if (VIDEO_WIDE.has(k)) { if (!same(base[k], now[k])) base[k] = now[k]; continue; }
    if (!same(base[k], now[k])) over[k] = now[k] ?? '';
  }
  state.style = base;
  b.look = { ...b.look, style: over };
  if (!Object.keys(over).length) delete b.look.style;
  if (!Object.values(b.look).some(Boolean)) delete b.look;
  persist(); refreshPreview();
  if (type === 'click') showLookInputs(); // تمبليت أو زرار غيّر كذا خانة مرة واحدة
}
const cardName = (b, i) => `كارت ${Q.arabicNum(i + 1)} — ` + (b.type === 'quran' ? `سورة ${Q.surah(b.surah).ar} ${Q.arabicNum(b.from)}${b.to > b.from ? '–' + Q.arabicNum(b.to) : ''}` : `${b.type === 'hadith' ? 'حديث' : b.label || b.cat || 'نص'}: ${String(b.text || '').replace(/\s+/g, ' ').slice(0, 30)}`);
// المعاينة بتنط للكارت اللي بتعدّل شكله
async function showCard(i) {
  await new Promise(r => setTimeout(r, 450));
  const at = previewSegs.findIndex(s => s.bi === i);
  if (at < 0 || player) return;
  $('#seg-slider').value = at; $('#seg-slider').oninput();
}
function renderCardLooks() {
  const host = $('#cards-look');
  if (!host) return;
  if (!targetBlock()) lookTarget = null;
  const pick = host.querySelector('[data-a=target]');
  pick.innerHTML = '<option value="">🎬 كل الفيديو</option>' + state.blocks.map((b, i) => `<option value="${escapeHtml(b.id)}">${escapeHtml(cardName(b, i))}</option>`).join('');
  pick.value = lookTarget || '';
  const b = targetBlock(), box = host.querySelector('.card-look');
  box.hidden = !b;
  host.classList.toggle('on-card', !!b);
  if (!b) return;
  const list = state.style.bgType === 'media' ? state.mediaList : [];
  const bg = box.querySelector('[data-f=look-bg]');
  bg.innerHTML = '<option value="">المعتاد</option>' + list.map((m, i) => `<option value="${escapeHtml(mediaKey(m))}">${Q.arabicNum(i + 1)}. ${m.kind === 'video' ? '🎞️' : '🖼️'} ${escapeHtml(m.file.name.slice(0, 28))}</option>`).join('');
  bg.value = list.some(m => mediaKey(m) === b.look?.bg) ? b.look.bg : '';
  box.querySelector('[data-f=look-gap]').value = typeof b.gapAfter === 'number' ? String(b.gapAfter) : '';
}
function setupCardLooks() {
  const host = $('#cards-look'), panel = host.parentElement;
  const q = s => host.querySelector(s), here = () => state.blocks.indexOf(targetBlock());
  const saveLook = () => { persist(); refreshPreview(); showCard(here()); };
  const setBg = v => { const b = targetBlock(); b.look = { ...b.look, bg: v }; if (!Object.values(b.look).some(Boolean)) delete b.look; saveLook(); };
  q('[data-a=target]').onchange = e => {
    lookTarget = e.target.value || null;
    delete state.style.cardsAll; // الشكل القديم «موحّد لكل الكروت» بقى هو «كل الفيديو»
    const b = targetBlock(), old = b?.look;
    // اختيارات قديمة (قبل القايمة دي) بتتنقل لنفس شكل الكارت
    if (old && (old.text || old.anim || old.fx)) {
      old.style = { ...(CARD_TEXT[old.text]?.[1] || {}), ...(old.anim ? { textAnim: old.anim } : {}), ...(old.fx ? { textFx: old.fx } : {}), ...old.style };
      delete old.text; delete old.anim; delete old.fx; persist();
    }
    renderCardLooks(); showLookInputs();
    if (b) showCard(here());
  };
  q('[data-f=look-bg]').onchange = e => setBg(e.target.value);
  q('[data-f=look-gap]').onchange = e => { const b = targetBlock(); if (e.target.value === '') delete b.gapAfter; else b.gapAfter = Number(e.target.value); saveLook(); };
  q('[data-a=file]').onchange = e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setMedia(file, true);
    setBg(mediaKey(state.mediaList[state.mediaList.length - 1]));
    renderCardLooks(); showLookInputs();
  };
  q('[data-a=reset]').onclick = () => { const b = targetBlock(); delete b.look; delete b.gapAfter; saveLook(); renderCardLooks(); showLookInputs(); };
  for (const t of ['input', 'change', 'click']) {
    panel.addEventListener(t, beginLookEdit, true);
    panel.addEventListener(t, () => endLookEdit(t));
  }
}
function applyCardLooks(segs, blocks) {
  const keys = state.mediaList.map(mediaKey);
  for (const s of segs) {
    const look = s.bi == null ? null : lookOf(blocks[s.bi]);
    if (!look) continue;
    const k = state.style.bgType === 'media' && look.bg ? keys.indexOf(look.bg) : -1;
    if (k >= 0) s.bgK = k;
    const st = { ...(CARD_TEXT[look.text]?.[1] || {}), ...(look.anim ? { textAnim: look.anim } : {}), ...(look.fx ? { textFx: look.fx } : {}), ...look.style };
    if (Object.keys(st).length) s.st = st;
  }
}

function audioTimes(text, buffer) {
  const ws = WT.words(text);
  try {
    // «ﷺ» مكتوبة كلمة واحدة بس بتتقال ٤ كلمات (صلى الله عليه وسلم) — نحسبها ٤ وناخد وقت أولها، عشان الكلام اللي بعدها مايسبقش الصوت
    const spoken = [], idx = [];
    ws.forEach((w, i) => { const parts = /ﷺ/.test(w) ? ['صلى', 'الله', 'عليه', 'وسلم'] : [w.replace(/\s+/g, '')]; idx.push(spoken.length); spoken.push(...parts); });
    const t = estimateWords(buffer, spoken.join(' '));
    const all = t.map(w => (typeof w === 'number' ? w : w.start));
    const st = idx.map(k => all[k]);
    if (all.length === spoken.length && st.every((x, i) => Number.isFinite(x) && (i === 0 || x >= st[i - 1]))) return st;
  } catch { /* نرجع للتقريبي */ }
  return WT.approxTimes(text, buffer.duration);
}

// وكل كلمة عثمانية بتاخد توقيتها للكلمة (أو الكلمتين) اللي قصادها في الإملائي — فالصوت والتلوين يفضلوا مظبوطين
function applyScript(segs) {
  if (Q.scriptOf() !== 'imlaei') return;
  const full = a => `\u00A0${Q.arabicNum(a)}`;
  for (const sg of segs) {
    if (sg.kind === 'basmala' && sg.text === Q.BASMALA) { sg.text = Q.showBasmala(); continue; }
    if (sg.kind !== 'ayah' || !sg.s || !sg.a) continue;
    const P = Q.showPieces(sg.s, sg.a);
    if (!P) continue;
    const sl = sg.part ? P.slice(sg.part.w1 - 1, sg.part.w2) : P;
    const text = sl.filter(Boolean).join(' ') + (sg.part ? '' : full(sg.a));
    if (sg.wordTimes) {
      if (sg.wordTimes.length === sl.length) {
        const t = [];
        sl.forEach((pc, i) => { for (let k = WT.words(pc).length; k > 0; k--) t.push(sg.wordTimes[i]); });
        sg.wordTimes = t;
      } else sg.wordTimes = WT.approxTimes(text, sg.audio ? sg.audio.duration : (sg.silence || 3));
    }
    sg.text = text;
    if (sg.fullText) sg.fullText = Q.showText(sg.s, sg.a) + full(sg.a);
    if (sg.group && !sg.group.im) {
      const from = sg.a - sg.group.idx;
      sg.group.texts = sg.group.texts.map((_, i) => Q.showText(sg.s, from + i) + full(from + i));
      sg.group.im = true;
    }
  }
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, Number(v) || a));
// اسم قصير للذكر على العجلة: أول ٣ كلمات من غير تشكيل (من غير «أعوذ بالله…» و«بسم الله…» اللي في أول بعض الأذكار)
function shortZikr(t) {
  let lines = String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
  if (lines.length > 1 && /^(أَ?عُوذُ|بِسْمِ)/.test(lines[0])) lines = lines.slice(1);
  const w = String(lines[0] || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[.،,:؛]/g, ' ').split(/\s+/).filter(Boolean);
  return w.slice(0, 3).join(' ') + (w.length > 3 ? '…' : '');
}
// جزء الآية المختار (لو صالح): { w1, w2 } أرقام الكلمات من 1
function ayahPart(b) {
  const p = b.part;
  if (!p || b.from !== b.to) return null;
  const n = WT.words(Q.ayahText(b.surah, b.from)).length;
  const w1 = clamp(p.w1, 1, n), w2 = clamp(p.w2, w1, n);
  return w1 === 1 && w2 === n ? null : { w1, w2 };
}
// القارئ ده عنده توقيت كلمات دقيق؟ (لازم عشان «جزء من الآية»)
const exactWords = r => !!(WT.alignFolder(r) || r?.qurancom);

async function buildProject(blocks = state.blocks, series = state.activeSeries) {
  TL?.guard?.(); // تغيير في التايم لاين لسه ماتحفظش: نسأل قبل ما نعمل معاينة أو تصدير
  status('تحميل التلاوات…', 0);
  await BR.ensureLogo(state.style);
  const segments = await buildSegments(true, p => status('تحميل التلاوات…', p), blocks, series);
  if (!segments.length) throw new Error('ضيف آيات أو حديث الأول');
  const timeline = buildTimeline(segments, {
    gap: Number(state.style.gap) || 0,
    ambient: state.ambient?.buffer,
    ambientVolume: state.ambient ? state.ambientVolume : 0,
    recFx: state.style.recFx || '',
  });
  const { w, h } = ASPECTS[state.style.aspect];
  const isMedia = state.style.bgType === 'media';
  return { segments, timeline, style: playStyle(), media: isMedia ? state.media : null, mediaList: isMedia ? [...state.mediaList] : [], W: w, H: h, quality: $('#quality').value };
}

// ===== المعاينة =====
const canvas = $('#preview');
const ctx = canvas.getContext('2d');
let previewSegs = [];
let player = null; // { ctx, src, analyser, segs, startAt, raf }

// المعاينة بتظهر صغيرة على الشاشة، فبنرسمها بـ 60% من مقاس التصدير (نفس الشكل، وأخف ~3 مرات) — التصدير بيفضل بالمقاس الكامل
const PREVIEW_SCALE = 0.6;
function sizeCanvas() {
  const { w, h } = ASPECTS[state.style.aspect];
  const pw = Math.round(w * PREVIEW_SCALE), ph = Math.round(h * PREVIEW_SCALE);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
}

function bgMedia() {
  return state.style.bgType === 'media' ? state.media : null;
}

// الخلفية اللي المفروض تظهر دلوقتي في المعاينة (لو فيه أكتر من خلفية)
function previewBg(t) {
  const list = state.style.bgType === 'media' ? state.mediaList : [];
  if (list.length <= 1) return { cur: bgMedia(), prev: null, alpha: 1 };
  if (player && t != null) {
    const sched = player.bgSched || (player.bgSched = bgSchedule(player.segs, player.duration, list.length, state.style, list.map(m => m.secs)));
    const p = pickBg(sched, t, state.style.bgFade !== false ? 0.6 : 0);
    return { cur: list[p.cur.k], prev: p.prev && list[p.prev.k], alpha: p.alpha };
  }
  // لو المدة اتحسبت: نستخدم التوقيت الحقيقي لنص المقطع الحالي
  const dc = durCache;
  if (dc && dc.segs.length === previewSegs.length && dc.segs[state.segIndex]) {
    const sg = dc.segs[state.segIndex];
    const sched = bgSchedule(dc.segs, dc.duration, list.length, state.style, list.map(m => m.secs));
    return { cur: list[pickBg(sched, (sg.start + sg.end) / 2).cur.k], prev: null, alpha: 1 };
  }
  const segs = previewSegs.map((s, i) => ({ ...s, start: i }));
  const sched = bgSchedule(segs, segs.length, list.length, state.style.bgSwitch !== 'ayah' ? { bgSwitch: 'ayah' } : state.style);
  return { cur: list[pickBg(sched, state.segIndex + 0.01).cur.k], prev: null, alpha: 1 };
}

function drawFrame(seg, analyser, t = null, idle = false) {
  sizeCanvas();
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const pb = previewBg(t);
  const st = seg?.st ? { ...playStyle(), ...seg.st } : playStyle(); // 🧩 الكارت ليه شكله
  // 🖼️ Ken Burns بيتحرك في المعاينة وقت التشغيل بنفس توقيت التصدير
  const clock = player && t != null ? { t, dur: player.duration } : idle && depthMoving(st) ? { t: performance.now() / 1000, dur: 0 } : null; // 🌀 العمق بيتحرك في المعاينة كمان وانت واقف
  const playing = !!player && t != null;
  PLAYER_CLOCK.t = playing ? t : null; PLAYER_CLOCK.dur = playing ? player.duration : (durCache?.duration || null);
  if (pb.prev) drawBackground(ctx, W, H, st, pb.prev, clock);
  ctx.globalAlpha = pb.alpha;
  drawBackground(ctx, W, H, st, pb.cur, clock);
  ctx.globalAlpha = 1;
  BR.drawLight(ctx, W, H, st, t ?? 2);
  // 🐜 هوك أول الفيديو (تحت الكلام — عمره ما يغطي الآية): وقت التشغيل، أو لما تدوس «▶ جرّب الهوك»
  const ht = hookPrev ? (performance.now() - hookPrev) / 1000 : player && t != null ? t : null;
  const hookTop = seg?.kind === 'bumper' || seg?.hookLead || (hookPrev && hookIsLead(state.style.hook)); // المقدمة/الخدعة البصرية بتغطي الشاشة: الهوك فوقها
  const doHook = () => { if (ht != null && (hookPrev || !st.loop)) drawHook(ctx, W, H, hookPrev ? state.style : st, ht); };
  if (!hookTop) doHook();
  if (idle) {
    const key = `${ovCache.ver}|${W}x${H}|${state.segIndex}`;
    if (ovCache.key !== key || !ovCache.canvas) {
      const c = ovCache.canvas && ovCache.canvas.width === W && ovCache.canvas.height === H ? ovCache.canvas : Object.assign(document.createElement('canvas'), { width: W, height: H });
      const g = c.getContext('2d');
      g.clearRect(0, 0, W, H);
      drawOverlay(g, W, H, seg, st);
      ovCache.canvas = c; ovCache.key = key;
    }
    ctx.drawImage(ovCache.canvas, 0, 0);
  } else {
    ovCache.ver++; // أي رسم عادي (تعديل/تشغيل) بيلغي المحفوظ
    drawOverlay(ctx, W, H, seg, st);
  }
  if (hookTop) doHook();
  // 🔔 كارت الاشتراك: أثناء التشغيل في وقته، أو لما تدوس «شوف الكارت»
  const sa = subPrev ? (performance.now() - subPrev) / 1000 : player && t != null ? BR.subCardAge(st, player.duration, t) : null;
  if (sa != null && sa <= BR.subTotal(state.style)) drawSubCard2(sa);
  if (analyser && state.style.waveform) drawWave(ctx, W, H, analyser, state.style.accent);
}
// 🐜 اختيار الهوك وحجمه جوه التصدير (الفيديو) والبوست والصورة المصغّرة
function hookPickerHTML(where) {
  const opts = Object.entries(HOOKS).map(([k, v]) => `<option value="${k}">${k ? v : 'من غير هوك'}</option>`).join('');
  return `<div class="row wrap" style="margin:.3rem 0;gap:.6rem;align-items:center">
    <label>🐜 الهوك${where === 'export' ? ' في الفيديو' : ''} <select data-k="kind">${opts}</select></label>
    <label>🔍 الحجم <input type="range" data-k="scale" min="50" max="250" step="10"> <span data-k="pct"></span></label>
    ${where === 'export' ? '<button class="btn ghost" data-k="try" type="button">▶ جرّبه</button>' : ''}
  </div>`;
}
const hookBox = where => document.querySelector(`.hook-pick[data-hp="${where}"]`);
function hookVal(where) {
  const b = hookBox(where); if (!b) return { kind: '', scale: 100 };
  return { kind: b.querySelector('[data-k=kind]').value, scale: Number(b.querySelector('[data-k=scale]').value) || 100 };
}
function setHookPicker(where, kind, scale) {
  const b = hookBox(where); if (!b) return;
  b.querySelector('[data-k=kind]').value = kind || '';
  b.querySelector('[data-k=scale]').value = scale || 100;
  b.querySelector('[data-k=pct]').textContent = `${scale || 100}٪`;
}
function setupHookPickers(onPost, onThumb) {
  for (const where of ['export', 'post', 'thumb']) {
    const b = hookBox(where); if (!b) continue;
    b.innerHTML = hookPickerHTML(where);
    setHookPicker(where, state.style.hook, state.style.hookScale);
    b.addEventListener('input', () => {
      const v = hookVal(where);
      b.querySelector('[data-k=pct]').textContent = `${v.scale}٪`;
      if (where === 'export') { // نفس إعداد الهوك اللي في «الشكل»
        state.style.hook = v.kind; state.style.hookScale = v.scale;
        $('#hook').value = v.kind; $('#hookScale').value = v.scale;
        persist();
      } else if (where === 'post') onPost?.(); else onThumb?.();
    });
    if (where === 'export') {
      b.querySelector('[data-k=kind]').addEventListener('change', () => { if (state.style.hook) previewHook(); });
      b.querySelector('[data-k=try]').onclick = previewHook;
    }
  }
  // لو اتغيّر من «الشكل»: نحدّث اللي في التصدير
  for (const id of ['hook', 'hookScale']) $('#' + id).addEventListener('input', () => setHookPicker('export', state.style.hook, state.style.hookScale));
  // 👁️ الخدعة البصرية محتاجة وقت علشان تشتغل: المدة بتتحط لوحدها على المناسب ليها
  $('#hook').addEventListener('input', () => { const k = state.style.hook; state.style.hookSecs = hookDefaultSecs(k); $('#hookSecs').value = state.style.hookSecs; document.querySelectorAll('.when-hooktext').forEach(e => { e.hidden = !isPsy(k); }); persist(); });
}

let subPrev = 0, hookPrev = 0;
function previewHook() {
  if (player) { status('⏹ وقّف التشغيل الأول، وبعدين دوس «▶ جرّب الهوك» — أو شغّل الفيديو من أوله وهتشوفه في أول ثواني.'); return; }
  if (!state.style.hook) { state.style.hook = 'ants'; $('#hook').value = 'ants'; persist(); }
  canvas.scrollIntoView({ behavior: 'smooth', block: 'center' });
  status(state.style.loop
    ? `🐜 بيعرض «${HOOKS[state.style.hook]}» في المعاينة — ⚠️ بس «🔁 مقطع بيلف (Loop)» شغال، فالهوك مش هيطلع في الفيديو المتصدّر لحد ما تقفله.`
    : `🐜 بيعرض «${HOOKS[state.style.hook]}» في المعاينة (${hookSecs(state.style)} ث). في الفيديو بيظهر في أول ثواني لوحده وبيختفي.`);
  hookPrev = performance.now();
  const step = () => {
    if (!hookPrev) return;
    if ((performance.now() - hookPrev) / 1000 > hookSecs(state.style)) { hookPrev = 0; drawFrame(previewSegs[state.segIndex]); return; }
    drawFrame(previewSegs[state.segIndex], null, null, true);
    requestAnimationFrame(step);
  };
  step();
}
const drawSubCard2 = age => BR.drawSubCard(ctx, canvas.width, canvas.height, state.style, age, textFont(state.style));
function previewSubCard() {
  if (player) return;
  BR.ensureLogo({ ...state.style, subCard: 'start' });
  subPrev = performance.now();
  const step = () => {
    if (!subPrev) return;
    if ((performance.now() - subPrev) / 1000 > BR.subTotal(state.style)) { subPrev = 0; drawFrame(previewSegs[state.segIndex]); return; }
    drawFrame(previewSegs[state.segIndex], null, null, true);
    requestAnimationFrame(step);
  };
  step();
}

// مصدر توقيت الكلمات للقارئ الحالي (بيظهر تحت «ظهور الآية»)
function updateWordSrc() {
  const el = $('#word-src');
  if (!el) return;
  const mode = state.style.wordMode;
  if (!mode || mode === 'full') { el.textContent = ''; return; }
  const r = findReciter(state.style.reciter);
  el.textContent = WT.alignFolder(r) ? '⏱️ توقيت دقيق لكل كلمة (quran-align — محفوظ في البرنامج)'
    : r.qurancom ? '⏱️ توقيت دقيق لكل كلمة (من Quran.com — محتاج نت)'
      : 'ℹ️ القارئ ده مالوش توقيت كلمات — هيتقسم تقريبي. القرّاء اللي جنبهم ⏱️ أدق.';
}

let refreshTimer = null;
function refreshPreview() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    if (player) return;
    try {
      previewSegs = await buildSegments(false);
    } catch { previewSegs = []; }
    const slider = $('#seg-slider');
    slider.max = Math.max(0, previewSegs.length - 1);
    state.segIndex = Math.min(state.segIndex, previewSegs.length - 1);
    slider.value = Math.max(0, state.segIndex);
    $('#seg-info').textContent = previewSegs.length ? segInfo(state.segIndex, previewSegs.length) : '';
    drawFrame(previewSegs[state.segIndex]);
    updateWordSrc();
    refreshPublish();
    if (typeof updateDupWarn === 'function') updateDupWarn();
    scheduleDuration();
  }, 120);
}

// الفيديو كخلفية بيتحرك في المعاينة — 24 إطار في الثانية بس، وبيقف لو التاب مش ظاهر،
// وبيشغّل الفيديو اللي على الشاشة بس (الباقي واقف عشان مايستهلكش الجهاز)، وطبقة الكلام محفوظة مش بتترسم كل إطار
// + بتقف لوحدها بعد ٢٠ ثانية من غير ما تلمس حاجة (وترجع مع أول حركة)، أو من زرار «🎞️ حركة الخلفية»
let idleLast = 0, lastActive = performance.now(), idlePaused = false;
for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { lastActive = performance.now(); }, { passive: true });
function idleLoop(now) {
  requestAnimationFrame(idleLoop);
  if (player || document.hidden || now - idleLast < 1000 / 15) return;
  const vids = state.style.bgType === 'media' ? state.mediaList.filter(m => m.kind === 'video') : [];
  const depthAnim = depthMoving(state.style) && bgMedia()?.kind === 'image';
  if (!vids.length && !depthAnim) return;
  const rest = load('pvMotionOff', false) || now - lastActive > 20000;
  if (rest) {
    if (!idlePaused) { idlePaused = true; for (const m of vids) if (!m.el.paused) m.el.pause(); }
    return;
  }
  idlePaused = false;
  idleLast = now;
  const pb = previewBg(null), on = new Set([pb.cur, pb.prev].filter(Boolean));
  for (const m of vids) {
    if (on.has(m)) { if (m.el.paused) m.el.play().catch(() => {}); } else if (!m.el.paused) m.el.pause();
  }
  drawFrame(previewSegs[state.segIndex], null, null, true);
}
// طبقة الكلام في المعاينة: بتترسم مرة لكل (كارت + مقاس + تعديل) وبتتعاد من غير حساب
const ovCache = { key: null, canvas: null, ver: 0 };

async function play() {
  if (state.busy) return;
  stop();
  try {
    setBusy(true);
    const project = await buildProject();
    status('');
    const ac = new AudioContext({ sampleRate: 44100 });
    const buf = ac.createBuffer(2, project.timeline.left.length, 44100);
    buf.copyToChannel(project.timeline.left, 0);
    buf.copyToChannel(project.timeline.right, 1);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser).connect(ac.destination);
    const startAt = ac.currentTime + 0.05;
    src.start(startAt);
    for (const m of state.mediaList) if (m.kind === 'video') { m.el.currentTime = 0; m.el.play().catch(() => {}); }
    player = { ac, src, analyser, segs: project.segments, startAt, duration: project.timeline.duration };
    src.onended = () => stop();
    $('#btn-stop').disabled = false;
    const tick = () => {
      if (!player) return;
      const t = ac.currentTime - startAt;
      let i = 0;
      for (let k = 0; k < player.segs.length; k++) if (player.segs[k].start <= t + 0.05) i = k;
      if (i !== state.segIndex) {
        state.segIndex = i;
        $('#seg-slider').value = i;
        $('#seg-info').textContent = segInfo(i, player.segs.length);
      }
      const seg = player.segs[i];
      const shown = { ...seg, age: t - seg.start, ...(seg.wordTimes ? { wordCount: WT.shownAt(seg.wordTimes, t - seg.start) } : {}) };
      drawFrame(shown, analyser, t);
      player.raf = requestAnimationFrame(tick);
    };
    tick();
  } catch (e) {
    showError(e);
  } finally {
    setBusy(false);
  }
}

function stop() {
  if (!player) return;
  cancelAnimationFrame(player.raf);
  try { player.src.stop(); } catch { /* اتوقف */ }
  player.ac.close();
  player = null;
  $('#btn-stop').disabled = true;
  refreshPreview();
}

function setBusy(b) {
  state.busy = b;
  document.querySelectorAll('[data-export], #btn-play').forEach(el => { el.disabled = b; });
}

function showError(e) {
  console.error(e);
  status(e.message || String(e), null, true);
}

// ===== التصدير =====
function baseName() {
  const b = state.blocks[0];
  if (!b) return 'clip';
  const ser = state.activeSeries;
  const rc = b.rec && hadithAudio.get(b.id) ? 'custom' : state.style.reciter;
  if (b.type === 'quran' && ser) return `quran_${b.surah}_part${String(ser.index).padStart(2, '0')}_${b.from}-${b.to}_${rc}`;
  if (b.type === 'quran') return `quran_${b.surah}_${b.from}-${b.to}_${rc}`;
  if (b.type === 'zikr') return b.custom ? 'dua' : `zikr_${b.index + 1}`;
  return `hadith_${b.col}_${b.number}`;
}

// تحذير الأحاديث الضعيفة أو غير المعروفة درجتها قبل أي تصدير
function confirmGrades() {
  const bad = [], unknown = [];
  for (const b of state.blocks) {
    if (b.type !== 'hadith') continue;
    const g = assessGrade(b.col, b.grades);
    const name = `${collection(b.col).name} ${b.number}`;
    if (g.level === 'bad') bad.push(`${name}: ${g.label}\n  ${g.details.join('\n  ')}`);
    else if (g.level === 'unknown') unknown.push(name);
  }
  if (bad.length && !confirm(`⚠️ تنبيه: الأحاديث دي فيها تضعيف:\n\n${bad.join('\n\n')}\n\nنشر حديث ضعيف على إنه صحيح غلط شائع. تكمل التصدير برضه؟`)) return false;
  if (unknown.length && !confirm(`درجة الأحاديث دي مش متاحة في المصدر:\n${unknown.join('\n')}\n\nاتأكد من صحتها قبل النشر. تكمل؟`)) return false;
  return true;
}

async function doExport(kind) {
  if (state.busy) return;
  if (!confirmGrades()) return;
  stop();
  setBusy(true);
  const onLoad = p => status('تحميل محرك التحويل (مرة واحدة بس)…', p);
  try {
    if (kind === 'png') {
      const segs = await buildSegments(false);
      const { w, h } = ASPECTS[state.style.aspect];
      const blob = await renderStill(w, h, segs[state.segIndex], state.style, bgMedia(), true);
      download(blob, `${baseName()}_${state.segIndex + 1}.png`);
      setLastExport(blob, `${baseName()}_${state.segIndex + 1}.png`, 'image/png');
      status('✅ الصورة اتحفظت');
      return;
    }
    const project = await buildProject();
    const d = project.timeline.duration;

    if (kind === 'srt') {
      download(new Blob(['﻿' + makeSrt(project.segments, 'text')], { type: 'application/x-subrip' }), `${baseName()}.srt`);
      if (project.segments.some(s => s.sub)) {
        download(new Blob(['﻿' + makeSrt(project.segments, 'sub')], { type: 'application/x-subrip' }), `${baseName()}_translation.srt`);
      }
      status('✅ ملفات الترجمة اتحفظت');
    } else if (['mp3', 'm4a', 'wav'].includes(kind)) {
      status(`تحويل الصوت إلى ${kind.toUpperCase()}…`, 0);
      const blob = await exportAudio(kind, project.timeline, p => status(`تحويل الصوت إلى ${kind.toUpperCase()}…`, p), onLoad);
      download(blob, `${baseName()}.${kind}`);
      status(`✅ ${kind.toUpperCase()} جاهز (${fmtDur(d)})`);
    } else if (kind === 'mp4') {
      // فيديو من غير صوت: الصوت هيتضاف من المنصة («استخدم هذا الصوت»)
      if ($('#silent').checked) {
        project.silent = true;
        const target = Number($('#silent-dur').value);
        if (target > 0) stretchProject(project, target);
      }
      const d = project.timeline.duration;
      if (d > MAX_VIDEO_SECONDS && !confirm(`مدة الفيديو ${fmtDur(d)}، وده أطول من ٣ دقايق.\nالتحويل في المتصفح هياخد وقت طويل وممكن الصفحة تقف.\n\nالأفضل تستخدم «حزمة Filmora». تكمل برضه؟`)) {
        status('');
        return;
      }
      if (state.style.aspect === '9:16' && d > SHORTS_SAFE_SECONDS && !confirm(`مدة الفيديو ${fmtDur(d)}، يعني أطول من دقيقة.\n\nعلى يوتيوب شورتس: لو التلاوة عليها مطالبة حقوق (Content ID)، الشورت اللي أطول من دقيقة بيتحجب.\nلو مش متأكد من القارئ، خلّي المقطع أقل من ٦٠ ثانية، أو افحصه وهو «خاص» الأول.\n\nتكمل التصدير؟`)) {
        status('');
        return;
      }
      let stage = '';
      const blob = await withProject(await exportVideo(project, p => status(stage, p), onLoad, s => { stage = s; status(s, 0); }));
      download(blob, `${baseName()}.mp4`);
      setLastExport(blob, `${baseName()}.mp4`, 'video/mp4');
      logExperiment(`${baseName()}.mp4`, d);
      renderLong();
      const exportNotes = [project.qualityNote].filter(Boolean);
      const exportDoneMsg = `✅ الفيديو جاهز (${fmtDur(d)})${project.usedFast ? ' — تصدير سريع ⚡' : ''}`;
      if (project.style.hook && !project.usedFast) exportNotes.push('⚠️ الفيديو اتصدّر بالطريقة البطيئة (ffmpeg) لأن المتصفح مش بيدعم التصدير السريع — والهوك مش بيطلع فيها. صدّر من Chrome أو Edge على الكمبيوتر.');
      else if (project.style.hook && project.style.loop) exportNotes.push('⚠️ الهوك ماطلعش لأن «🔁 مقطع بيلف (Loop)» شغال — اقفله وصدّر تاني.');
      statusText.style.whiteSpace = 'pre-line';
      status([exportDoneMsg, ...exportNotes].join('\n'), null, exportNotes.length > 0);
    } else if (kind === 'filmora') {
      status('تجهيز حزمة Filmora…', null);
      const zip = await exportFilmoraPackage(project);
      download(zip, `${baseName()}_filmora.zip`);
      status('✅ حزمة Filmora جاهزة — افتح ملف «اقرأني.txt» جواها');
    }
  } catch (e) {
    showError(e);
  } finally {
    setBusy(false);
  }
}

// بنمط توقيت المقاطع كله عشان الفيديو ياخد المدة المطلوبة (لما يكون من غير صوت)
function stretchProject(project, target) {
  const k = target / project.timeline.duration;
  for (const s of project.segments) {
    s.start *= k;
    s.end *= k;
    if (s.wordTimes) s.wordTimes = s.wordTimes.map(t => t * k);
  }
  project.timeline.duration = target;
}

const segInfo = (i, n) => `${i + 1} من ${n}`;
const fmtDur = s => { const r = Math.round(s); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; };

// ===== مدة المحتوى (بتتحسب في الخلفية بعد أي تعديل) =====
let durCache = null; // { duration, segs: [{kind,s,a,start,end,bi}], perBlock: Map(id -> sec) }
let durVer = 0, durTimer = null;

function fillBlockDurs() {
  const lis = blocksEl.children;
  state.blocks.forEach((b, i) => {
    const el = lis[i]?.querySelector('[data-el=dur]');
    if (!el) return;
    const d = durCache?.perBlock.get(b.id);
    el.textContent = d != null ? `⏱ ${fmtDur(d)}` : '';
  });
}

function renderDuration(pending = false) {
  const el = $('#dur-total'), note = $('#dur-note');
  if (!el) return;
  if (pending && !durCache) { el.textContent = '⏱ …'; return; }
  if (!durCache) { el.textContent = ''; note.hidden = true; return; }
  const d = durCache.duration;
  el.textContent = `⏱ ${fmtDur(d)}${pending ? ' …' : ''}`;
  el.title = 'المدة الكلية للفيديو (مع الافتتاحية والفواصل)';
  el.classList.toggle('over', d > 60);
  const msgs = [];
  if (d > MAX_VIDEO_SECONDS) msgs.push(`المدة ${fmtDur(d)} — أطول من ٣ دقايق: التصدير في المتصفح هيبقى تقيل. استخدم «حزمة Filmora» أو «وضع السلسلة».`);
  else if (d > 90) msgs.push(`المدة ${fmtDur(d)} — للريلز اليومية الأحسن ٢٠–٦٠ ثانية. (ولو هدفك برنامج أرباح تيك توك، الفيديو لازم يبقى أطول من دقيقة.)`);
  note.hidden = !msgs.length;
  note.textContent = msgs.join(' ');
  fillBlockDurs();
  if (state.mediaList.length > 1) renderBgList();
}

function scheduleDuration() {
  clearTimeout(durTimer);
  const v = ++durVer;
  renderDuration(true);
  durTimer = setTimeout(async () => {
    if (state.busy) { durTimer = setTimeout(() => { if (v === durVer) scheduleDuration(); }, 3000); return; }
    try {
      const segs = await buildSegments(true, null);
      if (v !== durVer) return;
      const gap = Number(state.style.gap) || 0;
      const tl = buildTimeline(segs, { gap });
      const perBlock = new Map();
      segs.forEach((sg, j) => {
        if (sg.bi == null) return;
        const id = state.blocks[sg.bi]?.id;
        if (!id) return;
        const next = segs[j + 1];
        const span = (next ? next.start : sg.end) - sg.start;
        perBlock.set(id, (perBlock.get(id) || 0) + span);
      });
      durCache = { duration: tl.duration, segs: segs.map(sg => ({ kind: sg.kind, s: sg.s, a: sg.a, start: sg.start, end: sg.end, bi: sg.bi })), perBlock };
      renderDuration();
    } catch (e) {
      if (v !== durVer) return;
      durCache = null;
      $('#dur-total').textContent = '⏱ ؟';
      $('#dur-total').title = 'مش قادر أحسب المدة — التلاوات مش بتتحمّل (جرّب قارئ تاني أو اضبط الوسيط)';
    }
  }, 1200);
}

// ===== واجهة المحتوى (الكتل) =====
const blocksEl = $('#blocks');

function surahOptions(sel) {
  sel.innerHTML = Q.surahs().map(s => `<option value="${s.n}">${s.n}. ${s.ar} — ${s.tr} (${s.count})</option>`).join('');
}

// أي تغيير في ترتيب أو عدد الكتل بيلغي «الجزء الحالي من السلسلة»
function renderBlocks(keepSeries = false) {
  if (!keepSeries && state.activeSeries) { state.activeSeries = null; markParts(); }
  blocksEl.innerHTML = '';
  state.blocks.forEach((b, i) => blocksEl.appendChild(b.type === 'quran' ? quranBlockEl(b, i) : b.type === 'zikr' ? zikrBlockEl(b, i) : hadithBlockEl(b, i)));
  renderCardLooks();
  fillBlockDurs();
  reciterNote();
  persist();
  refreshPreview();
}

function blockCommon(li, b, i) {
  li.querySelector('[data-act=up]').disabled = i === 0;
  li.querySelector('[data-act=down]').disabled = i === state.blocks.length - 1;
  li.querySelector('[data-act=up]').onclick = () => move(i, -1);
  li.querySelector('[data-act=down]').onclick = () => move(i, 1);
  li.querySelector('[data-act=remove]').onclick = () => {
    state.blocks.splice(i, 1);
    hadithAudio.delete(b.id);
    renderBlocks();
  };
}

function move(i, d) {
  const j = i + d;
  [state.blocks[i], state.blocks[j]] = [state.blocks[j], state.blocks[i]];
  renderBlocks();
}

function quranBlockEl(b, i) {
  const li = $('#tpl-quran').content.firstElementChild.cloneNode(true);
  blockCommon(li, b, i);
  const f = name => li.querySelector(`[data-f=${name}]`);
  surahOptions(f('surah'));
  const title = li.querySelector('.block-title');
  const el = name => li.querySelector(`[data-el=${name}]`);
  // ✂️ جزء من الآية: اضغط أول كلمة وبعدين آخر كلمة
  let pickEnd = false;
  const partUi = () => {
    const single = b.from === b.to && !b.rec;
    el('partRow').hidden = !single;
    const on = single && !!b.part;
    f('partOn').checked = on;
    el('partBox').hidden = !on;
    if (!on) { el('partInfo').textContent = ''; return; }
    const ws = WT.words(Q.ayahText(b.surah, b.from));
    const p = ayahPart(b) || { w1: 1, w2: ws.length };
    const box = el('partBox');
    box.innerHTML = '';
    ws.forEach((w, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = w;
      if (i + 1 >= p.w1 && i + 1 <= p.w2) btn.classList.add('sel');
      if (Q.WAQF_STOP.test(w)) { btn.classList.add('stop'); btn.title = 'علامة وقف — ينفع تقف هنا'; }
      if (Q.WAQF_NO.test(w)) btn.title = 'علامة «لا» — ماتقفش هنا';
      btn.onclick = () => {
        const k = i + 1;
        if (!pickEnd) { b.part = { w1: k, w2: k }; pickEnd = true; }
        else { b.part = { w1: Math.min(b.part.w1, k), w2: Math.max(b.part.w1, k) }; pickEnd = false; }
        partUi(); sync(); persist(); refreshPreview();
      };
      box.appendChild(btn);
    });
    const notes = [pickEnd ? '👆 دلوقتي اضغط آخر كلمة.' : 'اضغط أول كلمة وبعدين آخر كلمة. الكلمات اللي تحتها نقط عندها علامة وقف.'];
    if (!exactWords(findReciter(state.style.reciter))) notes.push('⚠️ القارئ الحالي مالوش توقيت كلمات — اختار قارئ عليه ⏱️ عشان القص يشتغل.');
    if (p.w2 < ws.length && Q.WAQF_NO.test(ws[p.w2 - 1])) notes.push('⛔ آخر كلمة عليها «لا» — ماينفعش تقف هنا.');
    else if (p.w2 < ws.length && !Q.WAQF_STOP.test(ws[p.w2 - 1])) notes.push('⚠️ آخر كلمة مش عند علامة وقف — اتأكد إن المعنى مكتمل.');
    if (p.w1 > 1 && !Q.WAQF_STOP.test(ws[p.w1 - 2])) notes.push('⚠️ البداية مش بعد علامة وقف — اتأكد إن المعنى مايتغيّرش.');
    el('partInfo').textContent = notes.join(' ');
  };
  f('partOn').onchange = () => {
    if (f('partOn').checked) { b.part = { w1: 1, w2: WT.words(Q.ayahText(b.surah, b.from)).length }; pickEnd = false; }
    else delete b.part;
    partUi(); sync(); persist(); refreshPreview();
  };
  const sync = () => {
    const s = Q.surah(b.surah);
    f('from').max = f('to').max = s.count;
    title.textContent = `${s.ar}: ${Q.arabicNum(b.from)}${b.to > b.from ? ' – ' + Q.arabicNum(b.to) : ''}${ayahPart(b) ? ' (جزء)' : ''}`;
    // نص الآيات للعرض بس (من المصحف)
    const at = li.querySelector('[data-el=ayahText]');
    if (at) {
      const p = ayahPart(b), t = [];
      if (p) t.push(Q.showSlice(b.surah, b.from, p.w1, p.w2));
      else for (let a = b.from; a <= Math.min(b.to, b.from + 40); a++) t.push(`${Q.showText(b.surah, a)} ﴿${Q.arabicNum(a)}﴾`);
      at.textContent = t.join(' ') + (!p && b.to > b.from + 40 ? ' …' : '');
    }
    f('basmala').disabled = b.surah === 1 || b.surah === 9;
    f('basmala').parentElement.title = b.surah === 1 ? 'البسملة هي أول آية في الفاتحة' : b.surah === 9 ? 'سورة التوبة من غير بسملة' : '';
  };
  f('surah').value = b.surah;
  f('from').value = b.from;
  f('to').value = b.to;
  f('repeatAyah').value = b.repeatAyah;
  f('repeatRange').value = b.repeatRange;
  f('basmala').checked = b.basmala;
  f('noText').checked = !!b.noText;
  f('noText').onchange = () => { b.noText = f('noText').checked; persist(); refreshPreview(); };
  f('surah').onchange = () => {
    b.surah = Number(f('surah').value);
    b.from = 1; b.to = Math.min(Q.surah(b.surah).count, 3);
    delete b.part;
    f('from').value = b.from; f('to').value = b.to;
    partUi(); sync(); persist(); refreshPreview();
  };
  const num = (name, after) => {
    f(name).oninput = () => {
      const s = Q.surah(b.surah);
      const old = b[name];
      b[name] = clamp(f(name).value, 1, name.startsWith('repeat') ? 20 : s.count);
      after?.();
      if ((name === 'from' || name === 'to') && old !== b[name]) { delete b.part; partUi(); }
      sync(); persist(); refreshPreview();
    };
    f(name).onchange = () => { f(name).value = b[name]; };
  };
  num('from', () => { if (b.to < b.from) { b.to = b.from; f('to').value = b.to; } });
  num('to', () => { if (b.to < b.from) { b.from = b.to; f('from').value = b.from; } });
  num('repeatAyah');
  num('repeatRange');
  f('basmala').onchange = () => { b.basmala = f('basmala').checked; persist(); refreshPreview(); recSync(); };
  const recSync = wireRecitation(li, b);
  cardUi.set(b.id, () => { f('from').value = b.from; f('to').value = b.to; f('basmala').checked = b.basmala; partUi(); sync(); recSync.ui(); });
  li.addEventListener('input', e => { if (['from', 'to'].includes(e.target.dataset.f)) { recSync(); setTimeout(() => TL?.refresh(), 400); } });
  li.addEventListener('change', e => { if (e.target.dataset.f === 'recFile') setTimeout(partUi, 500); });
  li.querySelector('[data-act=follow]').onclick = () => openFollow(b);
  li.querySelector('[data-act=tafsir]').onclick = () => openTafsir(b).catch(showError);
  li.querySelector('[data-act=genBg]').onclick = () => openGen([b]);
  partUi();
  sync();
  return li;
}

// تقسيم ملف السورة الكاملة لآيات: من توقيت mp3quran لو موجود، وإلا بالتحليل (autoMarks).
// بيتحفظ في b.rec.align عشان يفضل بعد الريفرش (والتايم لاين بيستخدمه).
// تصحيح الترقيم: لو الاكتشاف التلقائي زحلق آية (اللي سمّاه ١٥٨ هو فعلاً ١٥٩)، المستخدم بيصحّحه مرة
// وكل الآيات من بعدها بتتنقل معاه: صوت الآية a = اللي التحليل كان سمّاه a − shift
function shiftAlign(al, sh) {
  if (!sh) return al;
  const mv = arr => arr.map((v, i) => (i - sh >= 0 && i - sh < arr.length ? arr[i - sh] : v));
  return { ...al, starts: mv(al.starts), ends: mv(al.ends) };
}
function surahAlign(b, buffer) {
  const sh = Number(b.rec?.alignShift) || 0;
  return shiftAlign(surahAlignRaw(b, buffer), sh);
}
function surahAlignRaw(b, buffer) {
  const n = Q.surah(b.surah).count, lead = b.surah !== 1 && b.surah !== 9;
  const sv = b.rec?.align;
  if (sv && sv.surah === b.surah && sv.starts?.length === n && Math.abs((sv.dur || 0) - buffer.duration) < 0.5) return { starts: sv.starts, ends: sv.ends, n, lead };
  const key = `${b.surah}|${b.rec.file}|${buffer.duration.toFixed(2)}`;
  let al = alignCache.get(key);
  if (!al) {
    const w = [lead ? stripMarks(Q.BASMALA).length + 30 : 1];
    for (let a = 1; a <= n; a++) w.push(stripMarks(Q.ayahText(b.surah, a)).length + 6);
    const r = autoMarks(buffer, 0, buffer.duration, w, { leadFree: true });
    if (!r.marks) throw new Error(`لقيت ${Q.arabicNum(r.pauses)} وقفة بس والسورة ${Q.arabicNum(n)} آية — يمكن الملف مش السورة كاملة؟ حدد البداية والنهاية بإيدك على الآيات اللي عايزها.`);
    // r.marks[k-1] = بداية الآية k (k من 1)، وr.ends[k-1] = آخر صوت قبلها
    al = { starts: r.marks, ends: r.ends, n, lead };
    alignCache.set(key, al);
  }
  const r2 = t => +t.toFixed(2);
  b.rec.align = { surah: b.surah, dur: +buffer.duration.toFixed(2), starts: al.starts.map(r2), ends: al.ends.map(r2) };
  return al;
}

// ===== 🎚️ تايم لاين التلاوة: من دقيقة كذا لدقيقة كذا + تريم =====
const cardUi = new Map(); // blockId -> تحديث خانات الكارت بعد ما التايم لاين يغيّر فيه
let TL = null;
function recCards() {
  return state.blocks.map((b, i) => ({ b, i })).filter(({ b }) => hadithAudio.get(b.id)?.buffer && (b.type === 'quran' ? b.rec : b.audioMode !== 'none'))
    .map(({ b, i }) => ({ b, label: b.type !== 'quran' ? `${Q.arabicNum(i + 1)}. ${b.audioOnly ? '🔊 صوت بس' : b.type === 'hadith' ? 'حديث' : b.label || b.cat || 'نص خاص'} — ${escapeHtml(String(b.text || hadithAudio.get(b.id).name || '').slice(0, 40))}` : `${Q.arabicNum(i + 1)}. ${Q.surah(b.surah).ar} ${Q.arabicNum(b.from)}${b.to > b.from ? '–' + Q.arabicNum(b.to) : ''} — ${b.rec.name || 'ملف'}` }));
}
// ✂️ تريم صوت الكروت التانية (دعاء/ذكر/حديث/صوت بس): الحتة بتتقص فعلًا وبتتحفظ في المكتبة، والملف الأصلي بيفضل زي ما هو.
// au.full = الصوت قبل القص (عشان ترجع توسّع الحتة)، وb.trim = { src: رقم الأصلي في المكتبة, start, end }
const recRange = b => {
  if (b.type === 'quran') return b.rec;
  const au = hadithAudio.get(b.id);
  return au?.full && b.trim ? b.trim : { start: 0, end: (au?.full || au)?.buffer.duration || 0 };
};
const tlAudio = b => { const au = hadithAudio.get(b.id); return au ? (b.type !== 'quran' && au.full) || au : null; };
// اللي بيتسمع لازم يطابق الـ buffer: الأصوات المولّدة بيتقص سكوتها بعد الفك، فملفها الأصلي متزحزح
const fullOf = au => au.full || { buffer: au.buffer, url: ['ai', 'gtts'].includes(au.kind) ? URL.createObjectURL(bufferToWavBlob(au.buffer)) : au.url, name: au.name, pieces: null };
function applyTrim(b, A, B, quiet) {
  const au = hadithAudio.get(b.id);
  if (!au?.buffer) return;
  const full = fullOf(au), dur = full.buffer.duration;
  if (!au.full) { full.pieces = b.pieces ? [...b.pieces] : null; full.piecesDur = b.piecesDur || dur; full.src = b.trim?.src || b.audioId || null; }
  A = Math.max(0, A); B = Math.min(dur, B);
  const buf = sliceBuffer(full.buffer, A, B), blob = bufferToWavBlob(buf);
  if (au.url !== full.url) URL.revokeObjectURL(au.url);
  hadithAudio.set(b.id, { ...au, buffer: buf, url: URL.createObjectURL(blob), full });
  b.trim = { src: full.src, start: +A.toFixed(2), end: +B.toFixed(2) };
  // كارت مجمّع: بداية كل سطر بتتحرّك مع القص
  if (full.pieces) { const k = dur / full.piecesDur; b.pieces = full.pieces.map(t => Math.min(buf.duration, Math.max(0, t * k - A))); b.piecesDur = buf.duration; }
  if (b.audioOnly || b.secondsManual) b.seconds = Math.round(buf.duration * 2) / 2;
  persist(); renderBlocks(); refreshPublish(true);
  if (quiet) return;
  status(`✂️ اتقصّ: الكارت فيه الحتة من ${fmtT(A)} لـ ${fmtT(B)} بس (${fmtDur(buf.duration)}). الملف الأصلي لسه في 📚 المكتبة.`);
  // نسخة من الحتة في المكتبة
  const t = b.trim, gen = ['ai', 'gtts'].includes(au.kind);
  (async () => {
    savingClips++;
    try {
      const src = gen && t.src ? await AL.getClip(t.src) : null;
      const id = await AL.addClip({
        kind: gen ? au.kind : 'cut', name: `✂️ ${String(full.name || 'صوت').replace(/^✂️ /, '')} (${fmtT(A)} → ${fmtT(B)})`, text: b.text || '', dur: buf.duration, blob,
        voice: gen ? `trim:${Date.now()}` : '', ...(src?.perfKey || src?.voice?.includes('|') ? { perfKey: src.perfKey || src.voice } : {}),
      });
      if (id && b.trim === t && state.blocks.includes(b)) { b.audioId = id; delete b.srcClip; persist(); }
    } finally { savingClips--; }
  })();
}
// يفتح التريم على أي كارت (بعد الريفرش بنرجّع الصوت الأصلي من المكتبة عشان تقدر توسّع الحتة)
async function openTrim(b) {
  const au = hadithAudio.get(b.id);
  if (!au) { status('الكارت ده مفيهوش صوت من ملف عشان يتقص.'); return; }
  if (b.type !== 'quran' && b.trim?.src && !au.full) {
    try {
      const c = await AL.getClip(b.trim.src);
      if (c) {
        status('⏳ بيفتح الصوت الأصلي…');
        const raw = await decode(await c.blob.arrayBuffer()), ai = c.kind === 'ai' || c.kind === 'gtts';
        const buffer = ai ? trimSilence(raw) : raw;
        if (hadithAudio.get(b.id) === au) au.full = { buffer, url: URL.createObjectURL(ai ? bufferToWavBlob(buffer) : c.blob), name: c.name, src: b.trim.src, pieces: null };
        status('');
      }
    } catch { /* هنقص من الحتة الموجودة */ }
  }
  TL?.open(b.id);
}
function tlAlign(b) {
  if (b.type !== 'quran') return null;
  const au = hadithAudio.get(b.id);
  if (!au || !(b.rec.whole && b.rec.wholeSurah === b.surah || wholeSurahFile(b, au.buffer))) return null;
  return surahAlign(b, au.buffer);
}
// الحتة [A,B] من الملف ← الكارت: بنعرف فيها أنهي آيات، والبداية والنهاية، وحدود الآيات
function applyTimeRange(b, A, B, marks) {
  if (b.type !== 'quran') return applyTrim(b, A, B);
  const au = hadithAudio.get(b.id);
  if (!au || !b.rec) return;
  if (marks) b.rec.marks = marks;
  else {
    let al = null;
    try { al = tlAlign(b); } catch { al = null; }
    if (al) {
      let r = rangeAyat(al, au.buffer.duration, A, B);
      // الكارت مكتوب فيه آية (من البحث)، والتايم لاين شايف الحتة دي رقم تاني (نفس العدد): غالبًا التحليل زاحل آية
      const d = b.from - r.from;
      let keepCard = false;
      if ((r.from !== b.from || r.to !== b.to) && !(d && Math.abs(d) <= 5 && (b.to - b.from) === (r.to - r.from) && b.rec.wholeSurah === b.surah && !(b.rec.align && b.rec.alignExact))) {
        // الحتة اللي اخترتها آياتها (حسب توقيت الملف) غير المكتوب في الكارت: نسأل بدل ما نغيّر من نفسنا
        const n = (x, y) => Q.arabicNum(x) + (y > x ? '–' + Q.arabicNum(y) : '');
        keepCard = !confirm(`الحتة من ${fmtT(A)} لـ ${fmtT(B)} — حسب توقيت الملف — فيها الآيات ${n(r.from, r.to)}، والكارت مكتوب فيه ${n(b.from, b.to)}.\n\nOK = خلّي نص الكارت ${n(r.from, r.to)}\nCancel = سيب النص ${n(b.from, b.to)} (والصوت هو الحتة اللي اخترتها بالظبط)`);
      }
      if (keepCard) {
        b.rec.marks = []; // الصوت بيتقسم على آيات الكارت حسب طولها
        b.rec.start = +A.toFixed(2); b.rec.end = +B.toFixed(2);
        delete b.rec.bas; delete b.rec.pending; b.rec.manual = true;
        persist(); cardUi.get(b.id)?.(); refreshPublish(true); refreshPreview();
        status(`✅ اتحفظ: الكارت من ${fmtT(A)} لـ ${fmtT(B)} — ${Q.surah(b.surah).ar} ${Q.arabicNum(b.from)}${b.to > b.from ? '–' + Q.arabicNum(b.to) : ''}. مش هيتغيّر لوحده.`);
        return;
      }
      if (d && Math.abs(d) <= 5 && (b.to - b.from) === (r.to - r.from) && b.rec.wholeSurah === b.surah && !(b.rec.align && b.rec.alignExact)) {
        const n = (x, y) => Q.arabicNum(x) + (y > x ? '–' + Q.arabicNum(y) : '');
        if (confirm(`التايم لاين شايف الحتة دي آية ${n(r.from, r.to)}، والكارت مكتوب فيه ${n(b.from, b.to)}.\n\nالصوت اللي اخترته ده فعلاً آية ${n(b.from, b.to)}؟\n\n«OK» = آه — صحّح ترقيم التايم لاين (والآيات اللي بعدها كمان)\n«Cancel» = لأ — خلّي الكارت ${n(r.from, r.to)}`)) {
          b.rec.alignShift = (Number(b.rec.alignShift) || 0) + d;
          al = tlAlign(b);
          r = rangeAyat(al, au.buffer.duration, A, B);
          TL?.refresh();
        }
      }
      b.from = r.from; b.to = r.to; b.basmala = r.basmala; delete b.part;
      const m = [];
      if (r.basmala) m.push(al.starts[0]);
      for (let a = r.from + 1; a <= r.to; a++) m.push(al.starts[a - 1]);
      b.rec.marks = m.filter(t => t > A && t < B);
      b.rec.whole = true; b.rec.wholeSurah = b.surah;
    } else b.rec.marks = (b.rec.marks || []).filter(t => t > A && t < B);
    b.rec.start = +A.toFixed(2); b.rec.end = +B.toFixed(2);
    delete b.rec.bas;
  }
  // اختيارك بإيدك: مقفول — مفيش حاجة بتغيّره لوحدها (غير لو دوست 🪄 بنفسك)
  delete b.rec.pending; b.rec.manual = true;
  persist(); cardUi.get(b.id)?.(); refreshPublish(true); refreshPreview();
  status(`✅ اتحفظ: الكارت من ${fmtT(A)} لـ ${fmtT(B)} — ${Q.surah(b.surah).ar} ${Q.arabicNum(b.from)}${b.to > b.from ? '–' + Q.arabicNum(b.to) : ''}. مش هيتغيّر لوحده.`);
}
async function addTimeCard(b, A, B) {
  const au = hadithAudio.get(b.id);
  if (!au) return null;
  const nb = structuredClone(b);
  nb.id = uid();
  if (b.type !== 'quran') {
    const full = { ...fullOf(au) };
    if (!au.full) Object.assign(full, { pieces: b.pieces ? [...b.pieces] : null, piecesDur: b.piecesDur || full.buffer.duration, src: b.trim?.src || b.audioId || null });
    // روابط مستقلة: مسح كارت مايوقّفش صوت التاني
    full.url = URL.createObjectURL(await (await fetch(full.url)).blob());
    hadithAudio.set(nb.id, { ...au, url: full.url, buffer: full.buffer, full: { ...full } });
    state.blocks.splice(state.blocks.indexOf(b) + 1, 0, nb);
    applyTrim(nb, A, B);
    return nb;
  }
  const blob = await (await fetch(au.url)).blob();
  setHadithAudio(nb, au.buffer, au.name, blob, au.kind);
  state.blocks.splice(state.blocks.indexOf(b) + 1, 0, nb);
  applyTimeRange(nb, A, B);
  renderBlocks();
  return nb;
}
function setupRecTimeline() {
  TL = setupTimeline({
    cards: recCards,
    audio: tlAudio,
    range: recRange,
    align: tlAlign,
    apply: applyTimeRange,
    add: addTimeCard,
    current: () => state.blocks[previewSegs[state.segIndex]?.bi]?.id,
    arabicNum: Q.arabicNum,
    surahName: b => Q.surah(b.surah).ar,
  });
  $('#pv-tl').onclick = () => { const b = $('#tl-panel').hidden && state.blocks[previewSegs[state.segIndex]?.bi]; if (b && hadithAudio.get(b.id)) openTrim(b); else TL.toggle(); };
}

// ===== 📥 قرّاء أكتر من mp3quran.net =====
let mqPick = null, mqWant = null; // mqWant: القارئ اللي يتعلّم عليه أول ما الشباك يفتح
async function openMp3q(b, onPick) {
  const dlg = $('#dlg-mp3q');
  const sur = Q.surah(b.surah);
  dlg.querySelector('h2').textContent = `📥 سورة ${sur.ar} بصوت قارئ تاني — من mp3quran.net`;
  $('#mq-status').textContent = '';
  $('#mq-sum').textContent = '⏳ بيجيب قايمة القرّاء…';
  $('#mq-list').innerHTML = '';
  $('#mq-close').onclick = () => { $('#mq-audio').pause(); dlg.close(); };
  dlg.showModal();
  let all;
  const want = mqWant; mqWant = null;
  try { all = await MQ.moshafsFor(b.surah); } catch (e) { $('#mq-sum').textContent = '❌ ' + e.message; return; }
  const wi = want ? all.findIndex(m => m.moshafId === want) : -1;
  if (wi >= 0) { $('#mq-q').value = all[wi].reciter; $('#mq-new').checked = false; $('#mq-timed').checked = false; if (!all[wi].hafs) $('#mq-hafs').checked = false; }
  const render = () => {
    const q = $('#mq-q').value.trim().replace(/[أإآ]/g, 'ا');
    const list = all.filter(m => (!$('#mq-new').checked || !m.known) && (!$('#mq-hafs').checked || m.hafs) && (!$('#mq-timed').checked || m.timed)
      && (!q || m.reciter.replace(/[أإآ]/g, 'ا').includes(q)));
    $('#mq-list').innerHTML = list.map((m, i) => `<option value="${all.indexOf(m)}"${i ? '' : ' selected'}>${m.timed ? '⏱ ' : ''}${m.known ? '' : '🆕 '}${escapeHtml(m.reciter)}${m.multi || !m.hafs ? ' — ' + escapeHtml(m.moshaf) : ''}</option>`).join('');
    const nNew = all.filter(m => !m.known).length;
    $('#mq-sum').textContent = `${Q.arabicNum(list.length)} تلاوة لسورة ${sur.ar} (من ${Q.arabicNum(all.length)}؛ منهم ${Q.arabicNum(nNew)} 🆕 مش في قايمة البرنامج).`;
    pick();
  };
  const pick = () => {
    const m = all[+$('#mq-list').value];
    mqPick = m || null;
    $('#mq-go').disabled = !m;
    if (!m) return;
    $('#mq-audio').src = m.url;
    $('#mq-dl').href = m.url;
    $('#mq-status').textContent = m.timed ? '⏱ التلاوة دي ليها توقيت آيات جاهز — التقسيم هيبقى بالظبط.' : 'التلاوة دي من غير توقيت جاهز — البرنامج هيدوّر على الآيات بنفسه (راجعها بـ ▶).'
    if (sur.count > 120 || b.surah <= 7) $('#mq-status').textContent += ' ⚠️ السورة طويلة: الملف كبير والتحميل والقراية ممكن ياخدوا دقايق ومحتاجين رامات كتير.';
  };
  for (const id of ['#mq-q', '#mq-new', '#mq-hafs', '#mq-timed']) $(id).oninput = render;
  $('#mq-list').onchange = pick;
  $('#mq-go').onclick = async () => {
    const m = mqPick;
    if (!m) return;
    const btn = $('#mq-go');
    btn.disabled = true;
    $('#mq-audio').pause();
    try {
      const st = t => { $('#mq-status').textContent = t; status(t); };
      st('⏳ بيحمّل السورة…');
      const [blob, timing] = await Promise.all([
        MQ.downloadSurah(m.url, (got, total) => st(`⏳ بيحمّل السورة… ${(got / 1048576).toFixed(1)}${total ? ' من ' + (total / 1048576).toFixed(1) : ''} ميجا`)),
        m.timed ? MQ.ayahTiming(m.moshafId, b.surah, sur.count) : null,
      ]);
      st('⏳ بيقرا الملف…');
      const name = m.reciter + (m.hafs ? '' : ` (${m.moshaf})`);
      await onPick({ blob, name, fileName: `mp3quran-${m.moshafId}-${String(b.surah).padStart(3, '0')}.mp3`, timing, url: m.url, moshafId: m.moshafId });
      dlg.close();
      status(`✅ سورة ${sur.ar} بصوت ${name}${timing ? ' — بتوقيت الآيات من الموقع' : ''}. اسمع «▶ اسمع الآيات دي» في الكارت.`);
    } catch (e) { $('#mq-status').textContent = '❌ ' + e.message; showError(e); } finally { btn.disabled = false; }
  };
  render();
  if (wi >= 0) { $('#mq-list').value = wi; pick(); }
}

// ===== تلاوة من ملف (قارئ مش في القايمة) =====
const stripMarks = t => t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\s]/g, '');

// تلاوة مرفوعة: الملف سورة كاملة ولا الآيات المختارة بس؟ لو البداية والنهاية مش متحددين،
// بنقارن طول الملف بسرعة التلاوة المعتادة (≈ 0.28 ث لكل حرف) للآيات المختارة وللسورة كلها
const alignCache = new Map();
function wholeSurahFile(b, buffer) {
  if (b.rec?.whole && b.rec.wholeSurah === b.surah) return true; // اتعرف قبل كده إن الملف سورة كاملة
  const s0 = Number(b.rec?.start) || 0, e0 = Number(b.rec?.end) || buffer.duration;
  if (s0 > 1 || e0 < buffer.duration - 1) return false; // انت محدد مقطع بنفسك
  const n = Q.surah(b.surah).count;
  const chars = (f, t) => { let c = 0; for (let a = f; a <= t; a++) c += stripMarks(Q.ayahText(b.surah, a)).length; return c; };
  const sel = chars(b.from, b.to || b.from), all = chars(1, n);
  if (sel >= all * 0.9) return true;
  const d = r => Math.abs(Math.log(buffer.duration / r / 0.28));
  return d(all) < d(sel);
}

function toMono(buf) {
  const out = new AudioBuffer({ length: buf.length, numberOfChannels: 1, sampleRate: buf.sampleRate });
  const o = out.getChannelData(0), n = buf.numberOfChannels;
  for (let c = 0; c < n; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) o[i] += d[i] / n; }
  return out;
}

function recUnits(b, from = b.from, to = b.to, withBasmala = b.basmala && b.surah !== 1 && b.surah !== 9) {
  const u = withBasmala ? [Q.BASMALA] : [];
  for (let a = from; a <= to; a++) u.push(Q.ayahText(b.surah, a));
  return u;
}

// بيقسم المقطع [start, end] على الآيات: بتوقيتاتك لو علّمتها، وإلا حسب طول كل آية
function recPieces(b, buffer, from, to, withBasmala) {
  // سورة كاملة والآيات من النص: البسملة بتتاخد من أول الملف، والآيات من مكانها
  if (withBasmala && Array.isArray(b.rec.bas)) return [sliceBuffer(buffer, b.rec.bas[0], b.rec.bas[1]), ...recPieces(b, buffer, from, to, false)];
  const units = recUnits(b, from, to, withBasmala);
  const start = Math.max(0, Number(b.rec.start) || 0);
  const end = Math.min(buffer.duration, Number(b.rec.end) > start ? Number(b.rec.end) : buffer.duration);
  const marks = (b.rec.marks || []).filter(t => t > start && t < end).sort((x, y) => x - y);
  let cuts;
  if (marks.length >= units.length - 1) {
    cuts = [start, ...marks.slice(0, units.length - 1), end];
  } else {
    const w = units.map(t => stripMarks(t).length + 6);
    const total = w.reduce((x, y) => x + y, 0);
    cuts = [start];
    for (const x of w) cuts.push(cuts[cuts.length - 1] + (end - start) * x / total);
  }
  return units.map((_, i) => sliceBuffer(buffer, cuts[i], cuts[i + 1]));
}

function wireRecitation(li, b) {
  const f = name => li.querySelector(`[data-f=${name}]`);
  const el = name => li.querySelector(`[data-el=${name}]`);
  const act = name => li.querySelector(`[data-act=${name}]`);
  const player = el('recPlayer');
  const fmt = t => (Math.round(t * 10) / 10).toFixed(1);
  const sync = () => {
    const au = hadithAudio.get(b.id);
    const has = !!(b.rec && au);
    el('recBody').hidden = !has;
    f('recName').value = b.rec?.name || '';
    act('recClear').hidden = !b.rec;
    act('recTrim').hidden = !has;
    // القسم بيظهر بس لما الكارت صوته من ملف (من «🎧 كلام من ملف صوت» أو «اقرا ورا الشيخ»)
    li.querySelector('.custom-rec').hidden = !b.rec;
    li.querySelector('.custom-rec summary').textContent = has
      ? (b.rec.own ? `🎧 تلاوتك أنت (${b.rec.name}) — من «اقرا ورا الشيخ»` : `🎧 بصوت الملف: ${b.rec.name || au.name}`)
      : b.rec ? `⚠️ صوت الملف مش موجود (${b.rec.file || ''}) — اعمل الكارت تاني من «🎧 كلام من ملف صوت» أو دوس «✕ شيل الصوت ده»`
      : '';
    if (b.rec && !has) li.querySelector('.custom-rec').open = true;
    if (!has) return;
    if (player.src !== au.url) player.src = au.url;
    f('recStart').value = fmt(b.rec.start || 0);
    f('recEnd').value = fmt(b.rec.end || au.buffer.duration);
    const need = recUnits(b).length - 1;
    const n = (b.rec.marks || []).length;
    el('recMarks').textContent = n
      ? `علّمت ${Q.arabicNum(Math.min(n, need))} من ${Q.arabicNum(need)}${n >= need ? ' ✅' : ''}`
      : 'من غير توقيتات: هيتقسم حسب طول الآيات';
    const range = b.to > b.from ? `الآيات ${Q.arabicNum(b.from)}–${Q.arabicNum(b.to)}` : `الآية ${Q.arabicNum(b.from)}`;
    el('recSummary').textContent = b.rec.pending
      ? `⏳ الملف كله محمّل (${fmtDur(au.buffer.duration)}) ولسه مااخترتش الحتة — افتح «🎚️ التايم لاين»، حدد من فين لفين، ودوس «✅ طبّق على الكارت ده».`
      : b.rec.manual
      ? `🔒 قصّك محفوظ: من ${fmtDur(b.rec.start || 0)} لـ ${fmtDur(b.rec.end || 0)} — ${range} من سورة ${Q.surah(b.surah).ar}. مش هيتغيّر لوحده (غيّره من التايم لاين بس).`
      : b.rec.whole
      ? `✅ ${range} من سورة ${Q.surah(b.surah).ar} — لقيتها في الملف (${fmtDur(b.rec.start || 0)} → ${fmtDur(b.rec.end || 0)}). غيّر رقم الآية فوق وهتتجاب على طول.`
      : `🎙️ الملف ${fmtDur(au.buffer.duration)} — اكتب رقم الآية فوق ودوس «🪄 دوّر على الآيات».`;
  };
  const changed = () => { sync(); persist(); refreshPublish(true); refreshPreview(); };
  f('recFile').onchange = async () => {
    const file = f('recFile').files[0];
    f('recFile').value = '';
    if (!file) return;
    try {
      status('⏳ بيقرا ملف التلاوة… (السورة الكاملة بتاخد كام ثانية)');
      let buffer = await decode(await file.arrayBuffer());
      // ملف طويل (سورة كاملة): نخليه قناة واحدة — التلاوة مش محتاجة ستيريو، والذاكرة بتقل للنص
      if (buffer.duration > 600 && buffer.numberOfChannels > 1) buffer = toMono(buffer);
      setHadithAudio(b, buffer, file.name, file);
      const guess = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\d+/g, '').trim();
      b.rec = { name: b.rec?.name || '', file: file.name, start: 0, end: buffer.duration, marks: [] };
      libSave(b, 'upload', file, buffer, file.name); // عشان مايضيعش لو الصفحة اتقفلت
      if (!b.rec.name && /[\u0600-\u06FF]/.test(guess)) b.rec.name = guess;
      status(`✅ اتحمّلت التلاوة (${fmtDur(buffer.duration)}).`);
      changed();
      // سورة كاملة؟ نلاقي الآيات على طول من غير ما تدوس حاجة
      if (wholeSurahFile(b, buffer)) {
        b.rec.whole = true; b.rec.wholeSurah = b.surah; b.rec.pending = true;
        try { surahAlign(b, buffer); } catch { /* */ }
        changed(); TL?.open(b.id);
        status(`✅ اتحمّلت السورة كاملة (${fmtDur(buffer.duration)}) — حدد الحتة من التايم لاين ودوس «✅ طبّق على الكارت ده» (أو «🪄 دوّر على الآيات» لو عايز البرنامج يلاقيها).`, null, true);
      }
      else status(`✅ اتحمّلت التلاوة (${fmtDur(buffer.duration)}). شكلها مش السورة كاملة — حدد البداية والنهاية من «ضبط يدوي».`);
      if (!b.rec.name) f('recName').focus();
    } catch {
      showError(new Error('الملف ده مش ملف صوت مدعوم'));
    }
  };
  f('recName').oninput = () => { if (!b.rec) return; b.rec.name = f('recName').value.trim(); persist(); refreshPublish(true); };
  f('recName').onchange = changed;
  const num = (k, name) => {
    f(name).onchange = () => {
      const au = hadithAudio.get(b.id);
      if (!b.rec || !au) return;
      b.rec[k] = Math.min(au.buffer.duration, Math.max(0, Number(f(name).value) || 0));
      delete b.rec.bas; delete b.rec.whole;
      changed();
    };
  };
  num('start', 'recStart');
  num('end', 'recEnd');
  act('recSetStart').onclick = () => { if (!b.rec) return; b.rec.start = player.currentTime; b.rec.marks = []; delete b.rec.bas; delete b.rec.whole; changed(); };
  act('recSetEnd').onclick = () => { if (!b.rec) return; b.rec.end = player.currentTime; delete b.rec.whole; changed(); };
  act('recPlayRange2').onclick = () => act('recPlayRange').click();
  act('recPlayRange').onclick = () => {
    if (!b.rec) return;
    player.currentTime = b.rec.start || 0;
    player.play().catch(() => {});
    const end = b.rec.end;
    const stopAt = () => { if (player.currentTime >= end) { player.pause(); player.removeEventListener('timeupdate', stopAt); } };
    player.addEventListener('timeupdate', stopAt);
  };
  act('recMark').onclick = () => {
    if (!b.rec) return;
    if (player.paused) { player.currentTime = b.rec.start || 0; player.play().catch(() => {}); status('اشتغلت من البداية — اضغط «الآية اللي بعدها» أول ما كل آية تبدأ'); return; }
    b.rec.marks = [...(b.rec.marks || []), player.currentTime].sort((x, y) => x - y);
    sync(); persist();
  };
  act('recAuto').onclick = () => {
    const au = hadithAudio.get(b.id);
    if (!b.rec || !au) return;
    const units = recUnits(b);
    if (units.length < 2 && !wholeSurahFile(b, au.buffer)) { status('آية واحدة بس — مش محتاجة توقيتات'); return; }
    const btn = act('recAuto');
    btn.disabled = true;
    status('⏳ بيسمع التلاوة ويدوّر على الآيات…');
    // نسيب الصفحة ترسم الرسالة الأول (التحليل بياخد ثانية أو اتنين في السورة الطويلة)
    setTimeout(() => {
      try {
        if (wholeSurahFile(b, au.buffer)) { delete b.rec.alignShift; delete b.rec.manual; delete b.rec.pending; return autoWholeSurah(b, au.buffer); }
        const start = Math.max(0, Number(b.rec.start) || 0);
        const end = Math.min(au.buffer.duration, Number(b.rec.end) > start ? Number(b.rec.end) : au.buffer.duration);
        const { marks, pauses } = autoMarks(au.buffer, start, end, units.map(t => stripMarks(t).length + 6));
        if (!marks) {
          showError(new Error(`لقيت ${Q.arabicNum(pauses)} وقفة بس، والمطلوب ${Q.arabicNum(units.length - 1)}. اتأكد إن البداية والنهاية مظبوطين على الآيات اللي اخترتها، أو علّم بإيدك.`));
          return;
        }
        b.rec.marks = marks;
        changed();
        status(`🪄 حدّدت ${Q.arabicNum(marks.length)} بداية آية — اسمع المعاينة، ولو فيه آية مش في مكانها امسح وعلّم بإيدك`);
      } catch (e) { showError(e); } finally { btn.disabled = false; }
    }, 40);
  };
  // الملف سورة كاملة: بنلاقي كل آيات السورة، ونطلّع منها الآيات اللي انت مختارها (البداية والنهاية والتوقيتات)
  const autoWholeSurah = (b, buffer) => {
    const al = surahAlign(b, buffer);
    const { starts, ends, n } = al;
    const from = Math.max(1, b.from), to = Math.min(n, b.to || b.from);
    // البسملة مع أول السورة: من أول الملف (فيه البسملة وساعات الاستعاذة)
    const withB = b.basmala && al.lead && from === 1;
    const start = withB ? 0 : starts[from - 1];
    const end = to < n ? Math.min(buffer.duration, ends[to] + 0.25) : buffer.duration;
    const marks = [];
    if (withB && from === 1) marks.push(starts[0]);
    for (let a = from + 1; a <= to; a++) marks.push(starts[a - 1]);
    Object.assign(b.rec, { start: +start.toFixed(2), end: +end.toFixed(2), marks, whole: true, wholeSurah: b.surah });
    // البسملة مع آيات من نص السورة: بناخدها من أول الملف (قبل الآية الأولى)
    if (b.basmala && al.lead && from > 1) b.rec.bas = [0, +starts[0].toFixed(2)]; else delete b.rec.bas;
    changed();
    status(`🪄 لقيت آيات السورة كلها (${Q.arabicNum(n)} آية)، وحددت الآيات ${Q.arabicNum(from)}–${Q.arabicNum(to)}: من ${fmtDur(start)} لـ ${fmtDur(end)}. اسمع «▶ اسمع المقطع» — ولو غيّرت الآيات دوس 🪄 تاني (هيبقى فوري).`);
  };
  // 📥 السورة كاملة من mp3quran: لو ليها توقيت آيات جاهز بنحطه مكان التحليل (أدق وفوري)
  act('mp3q').onclick = () => openMp3q(b, async ({ blob, name, fileName, timing, url, moshafId }) => {
    let buffer = await decode(await blob.arrayBuffer());
    if (buffer.duration > 600 && buffer.numberOfChannels > 1) buffer = toMono(buffer);
    setHadithAudio(b, buffer, fileName, blob);
    b.rec = { name, file: fileName, start: 0, end: buffer.duration, marks: [], whole: true, wholeSurah: b.surah, src: 'mp3quran', url, moshafId };
    if (timing) {
      const starts = timing.map(t => t.start);
      const ends = timing.map((t, i) => (i ? timing[i - 1].end : t.start));
      b.rec.align = { surah: b.surah, dur: +buffer.duration.toFixed(2), starts, ends };
      b.rec.alignExact = true;
    }
    libSave(b, 'upload', blob, buffer, fileName, { surah: b.surah, recName: name, whole: true });
    li.querySelector('.custom-rec').hidden = false;
    // من غير أي اختيار من عندنا: الملف كله (٠ ← آخره)، وإنت تختار الحتة وتحفظها بـ «✅ طبّق على الكارت ده»
    b.rec.pending = true;
    try { surahAlign(b, buffer); } catch { /* علامات الآيات على التايم لاين بس — مش لازمة */ }
    changed();
    TL?.open(b.id);
    status(`📥 اتحمّلت سورة ${Q.surah(b.surah).ar} كاملة (${fmtDur(buffer.duration)}) — مااخترتش أي حتة. من التايم لاين: حدد «من» و«إلى» (اسحب أو «⏱ ابدأ من هنا» / «⏱ لحد هنا»)، اسمعها، ودوس «✅ طبّق على الكارت ده».`, null, true);
  });
  act('recTl').onclick = () => TL?.open(b.id);
  act('recTrim').onclick = () => TL?.open(b.id);
  act('qLib').onclick = () => openAudioLib(b, (kind, buffer, name, blob, clipId, msg) => {
    AL.getClip(clipId).then(c => {
      if (c?.kind === 'cut' && c.meta?.surah) {
        Object.assign(b, { surah: c.meta.surah, from: c.meta.from, to: c.meta.to || c.meta.from });
        applyCutToBlock(b, c, buffer);
      } else {
        libFileToQuran(b, c, buffer);
      }
      setHadithAudio(b, buffer, name || 'ملف', blob, 'upload');
      if (b.rec.pending) { try { surahAlign(b, buffer); } catch { /* علامات بس */ } }
      renderBlocks(); persist(); refreshPreview();
      if (c?.kind !== 'cut') { TL?.open(b.id); status('📚 اتحط الملف من المكتبة — حدد الحتة من التايم لاين (تحت المعاينة) ودوس «✅ طبّق على الكارت ده».', null, true); }
      else status(msg || '✅ اتحط الصوت من المكتبة');
    });
  });
  act('recMarksClear').onclick = () => { if (!b.rec) return; b.rec.marks = []; delete b.rec.bas; changed(); };
  act('recClear').onclick = () => {
    player.pause();
    delete b.rec;
    delete b.audioId; // تلاوتك بتفضل في 📚 مكتبة الأصوات
    hadithAudio.delete(b.id);
    li.querySelector('.custom-rec').open = false;
    changed();
  };
  sync();
  // لما تغيّر رقم الآية: لو الملف سورة كاملة اتحللت، بنجيب الآيات الجديدة على طول (التحليل محفوظ)
  let t = null;
  const ret = () => {
    sync();
    const au = hadithAudio.get(b.id);
    if (!b.rec?.whole || !au || b.rec.wholeSurah !== b.surah) return;
    if (b.rec.manual || b.rec.pending) { status('ℹ️ غيّرت رقم الآية — القص اللي اخترته من التايم لاين زي ما هو. لو عايز البرنامج يدوّر على الآيات الجديدة دوس «🪄 دوّر على الآيات».'); return; }
    clearTimeout(t);
    t = setTimeout(() => { try { autoWholeSurah(b, au.buffer); } catch (e) { showError(e); } }, 250);
  };
  ret.ui = sync;
  return ret;
}

// ===== 🎧 اقرا ورا الشيخ: صوت القارئ للتعلّم بس، والفيديو بيطلع بصوتك أنت =====
// كل آية: تسمع الشيخ ← تقرا أنت ← بيتسجّل. في الآخر التسجيلات بتتجمع كـ «تلاوة من ملف» بتوقيتات الآيات.
let follow = null;
function followUnits(b) {
  const s = Q.surah(b.surah);
  const from = clamp(b.from, 1, s.count), to = clamp(Math.max(b.to, from), from, s.count);
  const part = from === to && ayahPart(b);
  const u = b.basmala && b.surah !== 1 && b.surah !== 9 ? [{ s: 1, a: 1, text: Q.BASMALA }] : [];
  for (let a = from; a <= to; a++) {
    const ws = WT.words(Q.ayahText(b.surah, a));
    u.push({ s: b.surah, a, text: part ? ws.slice(part.w1 - 1, part.w2).join(' ') : ws.join(' '), part: !!part });
  }
  return u;
}

function openFollow(b) {
  const units = followUnits(b);
  if (units.length > 25 && !confirm(`المقطع ده ${Q.arabicNum(units.length)} آية — هتسجّلهم واحدة واحدة. الأسهل تقسّمه لكروت أصغر. تكمل؟`)) return;
  follow = { b, units, takes: units.map(() => null), i: 0, rec: null, player: null, reciter: findReciter(state.style.reciter) };
  $('#fl-name').value = getSettings().myName || '';
  renderFollow();
  flState('دوس «▶️ اسمع الشيخ» — ولما يخلص، اقرا أنت.');
  $('#dlg-follow').showModal();
}

const flState = msg => { $('#fl-state').textContent = msg; };

function flStopAudio() {
  const p = follow?.player;
  if (!p) return;
  p.onended = p.onerror = null;
  p.pause();
  follow.player = null;
}

function flBeep() {
  try {
    const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 880; g.gain.value = 0.15;
    o.connect(g).connect(ac.destination);
    o.start(); o.stop(ac.currentTime + 0.12);
    o.onended = () => ac.close();
  } catch { /* مش مهم */ }
}

async function flListen() {
  if (follow.rec) return;
  flStopAudio();
  const u = follow.units[follow.i];
  const p = new Audio();
  follow.player = p;
  let urls = ayahAudioUrls(follow.reciter, u.s, u.a, Q.globalAyah(u.s, u.a));
  if (follow.reciter.mq) {
    flState('⏳ بيجيب صوت الآية…');
    try { urls = await MQ.playable(urls); } catch { urls = []; }
    if (follow?.player !== p) return; // اتقفل أو اتنقل لآية تانية
  }
  let k = 0;
  const tryNext = () => {
    if (k >= urls.length) { follow.player = null; flState('⚠️ مقدرتش أشغّل صوت الشيخ (النت أو القارئ) — تقدر تسجّل من غير ما تسمع.'); return; }
    p.src = urls[k++];
    p.play().catch(() => {});
  };
  p.onerror = tryNext;
  p.onended = () => {
    follow.player = null;
    if ($('#fl-auto').checked) flRecord();
    else flState('دورك 🎙️ — دوس «🔴 سجّل» واقرا.');
  };
  flState(`🔊 الشيخ ${follow.reciter.name} بيقرا${u.part ? ' الآية كاملة — أنت اقرا الجزء المكتوب بس' : ''}…`);
  tryNext();
}

async function flRecord() {
  if (follow.rec) { await flStop(); return; }
  flStopAudio();
  flBeep();
  await new Promise(r => setTimeout(r, 250)); // عشان الصفارة ماتتسجلش
  try { follow.rec = await startRecording(); } catch (e) {
    showError(new Error(micError(e)));
    return;
  }
  renderFollow();
  const r = follow.rec;
  const tick = () => { if (follow.rec !== r) return; flState(`🔴 بيسجّل… ${micBar(r.level())} اقرا، ولما تخلص دوس «⏹ خلصت» (أو زرار المسافة).`); setTimeout(tick, 150); };
  tick();
}

async function flStop() {
  const r = follow.rec;
  follow.rec = null;
  renderFollow();
  if (!r) return;
  const { buffer, peak, label } = await r.stop();
  if (peak < SILENT_PEAK) { flState('⚠️ ' + silentMsg(label)); renderFollow(); return; }
  const t = trimSilence(buffer);
  const old = follow.takes[follow.i];
  if (old?.url) URL.revokeObjectURL(old.url);
  follow.takes[follow.i] = { buffer: t, url: URL.createObjectURL(bufferToWavBlob(t)) };
  const last = follow.i === follow.units.length - 1;
  flState(`✅ اتسجّلت (${t.duration.toFixed(1)} ث). اسمعها، ولو مش عاجباك سجّل تاني. ${last ? 'دي آخر واحدة — دوس «✅ استخدم تلاوتي».' : 'لو تمام دوس «التالية».'}`);
  renderFollow();
}

function flGo(d) {
  if (follow.rec) return;
  flStopAudio();
  follow.i = clamp(follow.i + d, 0, follow.units.length - 1);
  renderFollow();
  // في الوضع التلقائي: الآية الجديدة اللي لسه ماتسجّلتش بتبدأ بصوت الشيخ على طول
  if ($('#fl-auto').checked && !follow.takes[follow.i]) flListen();
  else flState(follow.takes[follow.i] ? 'الآية دي متسجّلة — تقدر تسمعها أو تسجّلها تاني.' : 'دوس «▶️ اسمع الشيخ».');
}

function renderFollow() {
  const { units, takes, i } = follow;
  const u = units[i];
  $('#fl-step').textContent = `${i + 1} من ${units.length} • ${u.s === 1 && u.a === 1 && u.text === Q.BASMALA ? 'البسملة' : `سورة ${Q.surah(u.s).ar} • الآية ${Q.arabicNum(u.a)}${u.part ? ' (جزء)' : ''}`}`;
  $('#fl-text').textContent = u.text;
  $('#fl-rec').textContent = follow.rec ? '⏹ خلصت' : takes[i] ? '🔴 سجّل تاني' : '🔴 سجّل';
  $('#fl-rec').classList.toggle('danger', !!follow.rec);
  $('#fl-listen').disabled = !!follow.rec;
  $('#fl-play').hidden = !takes[i] || !!follow.rec;
  $('#fl-prev').disabled = i === 0 || !!follow.rec;
  $('#fl-next').disabled = i === units.length - 1 || !!follow.rec;
  const n = takes.filter(Boolean).length;
  $('#fl-done').disabled = n < units.length || !!follow.rec;
  $('#fl-done').textContent = n < units.length ? `✅ استخدم تلاوتي (${n} من ${units.length})` : '✅ استخدم تلاوتي في الفيديو';
  const dots = $('#fl-dots');
  dots.innerHTML = '';
  units.forEach((_, k) => {
    const d = document.createElement('button');
    d.type = 'button';
    d.className = 'fl-dot' + (takes[k] ? ' ok' : '') + (k === i ? ' cur' : '');
    d.textContent = k + 1;
    d.onclick = () => flGo(k - follow.i);
    dots.appendChild(d);
  });
}

// تجميع التسجيلات في ملف واحد بسكتة قصيرة بين الآيات، والتوقيتات في نص السكتة
async function flDone() {
  const { b, units, takes } = follow;
  if (takes.some(t => !t)) return;
  const rate = takes[0].buffer.sampleRate, gap = Math.round(0.35 * rate);
  const total = takes.reduce((x, t) => x + t.buffer.length, 0) + gap * (takes.length - 1);
  const out = new AudioBuffer({ length: total, numberOfChannels: 1, sampleRate: rate });
  const data = out.getChannelData(0), marks = [];
  let pos = 0;
  takes.forEach((t, k) => {
    if (k) { marks.push((pos + gap / 2) / rate); pos += gap; }
    const src = t.buffer.getChannelData(0);
    data.set(src.subarray(0, Math.min(src.length, total - pos)), pos);
    pos += src.length;
  });
  const name = $('#fl-name').value.trim();
  setSettings({ myName: name });
  const blob = bufferToWavBlob(out);
  setHadithAudio(b, out, 'تلاوتي', blob, 'record');
  b.rec = { name: name || 'تلاوتي', file: 'تسجيلي', own: true, start: 0, end: out.duration, marks };
  b.audioId = await AL.addClip({ name: 'تلاوتي', kind: 'record', text: units.map(u => u.text).join(' '), voice: '', dur: out.duration, blob });
  $('#dlg-follow').close();
  persist();
  renderBlocks();
  refreshPublish(true);
  refreshPreview();
  status(`✅ الكارت ده بقى بصوتك أنت (${fmtDur(out.duration)}) — صوت الشيخ مش داخل في الفيديو خالص. اسمع المعاينة.`);
}

function setupFollow() {
  const dlg = $('#dlg-follow');
  $('#fl-listen').onclick = flListen;
  $('#fl-rec').onclick = flRecord;
  $('#fl-play').onclick = () => {
    const t = follow.takes[follow.i];
    if (!t) return;
    flStopAudio();
    const p = new Audio(t.url);
    follow.player = p;
    p.play().catch(() => {});
  };
  $('#fl-prev').onclick = () => flGo(-1);
  $('#fl-next').onclick = () => flGo(1);
  $('#fl-done').onclick = () => flDone().catch(showError);
  $('#fl-studio').onclick = () => { persist(); window.open(`recstudio.html?b=${encodeURIComponent(follow.b.id)}`, 'qcs-studio'); };
  $('#fl-close').onclick = () => dlg.close();
  dlg.addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.target.matches('input, textarea')) return;
    e.preventDefault();
    document.activeElement?.blur?.(); // عشان المسافة ماتدوسش الزرار اللي عليه الفوكس كمان
    flRecord();
  });
  dlg.onclose = async () => {
    if (!follow) return;
    flStopAudio();
    if (follow.rec) { const r = follow.rec; follow.rec = null; await r.stop().catch(() => {}); }
    follow.takes.forEach(t => t?.url && URL.revokeObjectURL(t.url));
    follow = null;
  };
}

// ===== 📖 قصص الأنبياء (ابن كثير — ويكي مصدر) =====
const story = { list: null, cur: null, paras: [], sel: new Set() };
async function openStories() {
  $('#dlg-stories').showModal();
  $('#st-link').href = STY.PAGE_URL;
  if (story.list) return;
  try {
    story.list = await STY.listStories();
    renderStoryList();
  } catch (e) {
    $('#st-list').innerHTML = '';
    const p = document.createElement('p'); p.className = 'muted';
    p.textContent = `⚠️ ${e.message}. اتأكد من النت، أو افتح الكتاب من اللينك تحت.`;
    $('#st-list').appendChild(p);
  }
}
function renderStoryList() {
  const box = $('#st-list');
  box.innerHTML = '';
  let vol = -1;
  for (const s of story.list) {
    if (s.vol !== vol) {
      vol = s.vol;
      const h = document.createElement('div'); h.className = 'az-group'; h.textContent = STY.VOLUMES[vol].name;
      box.appendChild(h);
    }
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'az-cat';
    b.setAttribute('aria-selected', String(story.cur === s));
    b.textContent = s.title;
    b.onclick = () => loadStory(s);
    box.appendChild(b);
  }
}
async function loadStory(s) {
  story.cur = s; story.sel.clear();
  renderStoryList();
  $('#st-title').textContent = s.title;
  const box = $('#st-paras');
  box.innerHTML = '<p class="muted">⏳ بيحمّل القصة…</p>';
  try {
    story.paras = await STY.storyText(s.vol, s.index);
  } catch (e) {
    box.innerHTML = '';
    const p = document.createElement('p'); p.className = 'muted'; p.textContent = '⚠️ ' + e.message; box.appendChild(p);
    return;
  }
  if (story.cur !== s) return;
  box.innerHTML = '';
  story.paras.forEach((t, i) => {
    const d = document.createElement('label');
    d.className = 'st-para';
    d.innerHTML = '<input type="checkbox"><span></span>';
    d.lastChild.textContent = t;
    d.firstChild.onchange = e => { e.target.checked ? story.sel.add(i) : story.sel.delete(i); d.classList.toggle('sel', e.target.checked); storySelUi(); };
    box.appendChild(d);
  });
  if (!story.paras.length) box.innerHTML = '<p class="muted">القسم ده فاضي في نسخة ويكي مصدر.</p>';
  storySelUi();
}
function storySelUi() {
  const n = story.sel.size;
  $('#st-add').hidden = $('#st-copy').hidden = !n;
  $('#st-sel').textContent = n ? `اخترت ${Q.arabicNum(n)} فقرة` : 'اختار الفقرات اللي عايزها (كل فقرة بتبقى كارت)';
}
const storyPicked = () => [...story.sel].sort((a, b) => a - b).map(i => story.paras[i]);
function setupStories() {
  $('#add-story').onclick = () => openStories();
  $('#st-close').onclick = () => $('#dlg-stories').close();
  $('#st-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(`${storyPicked().join('\n\n')}\n\n(${STY.CREDIT})`); status('✅ اتنسخ — والمصدر معاه'); } catch { status('حدّد النص وانسخه بـ Ctrl+C'); }
  };
  $('#st-add').onclick = () => {
    for (const t of storyPicked()) {
      const c = newCustomBlock();
      c.label = story.cur.title.replace(/^(باب|ذكر|قصة)\s*[:：]?\s*/, '').slice(0, 40);
      c.text = t;
      c.ref = STY.CREDIT;
      c.seconds = estimateSeconds(t);
      state.blocks.push(c);
    }
    const n = story.sel.size;
    $('#dlg-stories').close();
    persist(); renderBlocks(); focusLastBlock(); refreshPreview();
    status(`✅ اتضاف ${Q.arabicNum(n)} كارت من «${story.cur.title}» — تقدر تعدّل النص وتحط عليه صوتك`);
  };
}

// ===== 📚 المصادر والحقوق =====
function renderSources() {
  const only = $('#src-inapp').checked, box = $('#src-list');
  box.innerHTML = '';
  for (const g of SOURCES) {
    const items = g.items.filter(it => !only || it.inApp);
    if (!items.length) continue;
    const h = document.createElement('div');
    h.className = 'src-group'; h.textContent = g.group;
    box.appendChild(h);
    for (const it of items) {
      const d = document.createElement('div');
      d.className = 'src-item';
      d.innerHTML = '<div class="top"><span class="st"></span><a target="_blank" rel="noopener"></a><span class="in"></span></div><div class="note muted"></div>';
      const st = STATUS[it.status];
      d.querySelector('.st').textContent = `${st.icon} ${st.name}`;
      const a = d.querySelector('a'); a.textContent = it.name; a.href = it.url;
      d.querySelector('.in').textContent = it.inApp ? '• موجود في البرنامج' : '';
      d.querySelector('.note').textContent = it.note;
      box.appendChild(d);
    }
  }
}

// ذكر المصادر للمشروع الحالي: من الكروت والقارئ والخلفيات
function projectCredits() {
  const out = new Set(), find = re => SOURCES.flatMap(g => g.items).find(it => re.test(it.name))?.credit;
  const blocks = state.blocks;
  const quran = blocks.filter(b => b.type === 'quran');
  if (quran.length) {
    out.add(find(/نص المصحف — مجمع/));
    const own = quran.filter(b => b.rec?.own), file = quran.filter(b => b.rec && !b.rec.own);
    if (own.length) out.add(`التلاوة: ${[...new Set(own.map(b => b.rec.name))].join('، ')}`);
    if (file.length) out.add(`التلاوة: ${[...new Set(file.map(b => b.rec.name || 'قارئ'))].join('، ')}`);
    if (quran.some(b => !b.rec)) out.add(`التلاوة: ${findReciter(state.style.reciter).name} (${isMq(state.style.reciter) ? 'mp3quran.net' : 'EveryAyah.com'})`);
    const tr = Q.tafsirInfo(state.style.translation);
    if (tr && state.style.showTranslation) out.add(`${tr.name}: ${tr.by}`);
  }
  for (const b of blocks.filter(x => x.type === 'zikr')) {
    if (!b.custom) out.add(find(/حصن المسلم/));
    else if (/^تفسير /.test(b.label || '') && b.ref) out.add(b.ref);
    else if (/ويكي مصدر/.test(b.ref || '')) out.add(b.ref);
    else if (/رواه/.test(b.ref || '')) out.add(find(/hadith-api/));
  }
  if (blocks.some(b => b.type === 'hadith')) out.add(find(/hadith-api/));
  if (blocks.some(b => b.audioMode === 'ai' || b.audioMode === 'gtts')) out.add('🔊 صوت قراءة الأدعية مولّد بالذكاء الاصطناعي');
  return [...out].filter(Boolean);
}

function setupSources() {
  $('#btn-sources').onclick = () => { renderSources(); $('#src-credits-out').hidden = true; $('#dlg-sources').showModal(); };
  $('#src-close').onclick = () => $('#dlg-sources').close();
  $('#src-inapp').onchange = renderSources;
  $('#src-credits').onclick = async () => {
    const list = projectCredits();
    const txt = list.length ? `📚 المصادر:\n${list.map(x => '• ' + x).join('\n')}` : '';
    const pre = $('#src-credits-out');
    pre.hidden = false;
    pre.textContent = txt || 'ضيف كروت للمشروع الأول.';
    if (!txt) return;
    try { await navigator.clipboard.writeText(txt); status('✅ اتنسخ «ذكر المصادر» — الصقه في آخر وصف الفيديو'); } catch { status('حدّد النص اللي ظهر وانسخه بـ Ctrl+C'); }
  };
}

// ===== 📖 التفسير: من كتب التفسير المعروفة — قراية ونسخ وكارت في الفيديو (من غير أي ذكاء اصطناعي) =====
let tafBlock = null;
async function openTafsir(b) {
  tafBlock = b;
  const src = $('#taf-src');
  if (!src.options.length) src.innerHTML = Q.TAFSIRS.map(t => `<option value="${t.code}">${t.name}${t.short ? ' (قصير)' : ''}</option>`).join('');
  src.value = load('tafsirSrc', 'muyassar');
  $('#dlg-tafsir').showModal();
  await renderTafsir();
}

async function renderTafsir() {
  const b = tafBlock, code = $('#taf-src').value, info = Q.tafsirInfo(code);
  const s = Q.surah(b.surah);
  const from = clamp(b.from, 1, s.count), to = clamp(Math.max(b.to, from), from, s.count);
  $('#taf-title').textContent = `📖 ${info.name} — سورة ${s.ar} ${from === to ? Q.arabicNum(from) : `${Q.arabicNum(from)}–${Q.arabicNum(to)}`}`;
  const box = $('#taf-list');
  box.innerHTML = '<p class="muted">⏳ بيحمّل التفسير…</p>';
  const rows = [];
  try {
    for (let a = from; a <= to; a++) rows.push({ a, ...(await Q.tafsirOf(code, b.surah, a)) });
  } catch {
    box.innerHTML = '<p class="muted">⚠️ مقدرتش أحمّل التفسير — اتأكد من النت وجرّب تاني.</p>';
    return;
  }
  box.innerHTML = '';
  let lastFrom = null;
  for (const r of rows) {
    const shared = r.from !== r.a;
    if (shared && r.from === lastFrom) continue; // نفس تفسير المجموعة اللي فوق
    lastFrom = r.from;
    const d = document.createElement('div');
    d.className = 'taf-item';
    d.innerHTML = '<div class="ay"></div><div class="tx"></div><div class="row wrap"><span class="muted grow" data-el="meta"></span><button class="btn ghost" type="button" data-a="copy">📋 انسخ</button><button class="btn" type="button" data-a="add">＋ كارت تفسير في الفيديو</button></div>';
    d.querySelector('.ay').textContent = `﴿ ${Q.ayahText(b.surah, r.a)} ﴾ ${Q.arabicNum(r.a)}`;
    const tx = d.querySelector('.tx');
    tx.textContent = r.text || 'مفيش تفسير للآية دي في الكتاب ده.';
    tx.classList.toggle('long', r.text.length > 900);
    const words = r.text.split(/\s+/).filter(Boolean).length;
    d.querySelector('[data-el=meta]').textContent = [shared && `(تفسير الآيات من ${Q.arabicNum(r.from)} مع بعض)`, r.text && `${words} كلمة`, r.text.length > 450 && '— طويل على كارت فيديو'].filter(Boolean).join(' ');
    const ref = `${info.name} — ${info.by}`;
    d.querySelector('[data-a=copy]').onclick = async e => {
      try { await navigator.clipboard.writeText(`﴿ ${Q.ayahText(b.surah, r.a)} ﴾ [${s.ar}: ${r.a}]\n\n${r.text}\n\n(${ref})`); e.target.textContent = '✅ اتنسخ'; } catch { status('⚠️ المتصفح منع النسخ — حدّد النص وانسخه بـ Ctrl+C'); }
    };
    const add = d.querySelector('[data-a=add]');
    add.disabled = !r.text;
    add.onclick = () => {
      const c = newCustomBlock();
      c.label = `تفسير ${s.ar} ${Q.arabicNum(r.a)}`;
      c.text = r.text.replace(/\n{3,}/g, '\n\n');
      c.ref = ref;
      c.seconds = estimateSeconds(c.text);
      const i = state.blocks.indexOf(b);
      state.blocks.splice(i < 0 ? state.blocks.length : i + 1, 0, c);
      persist();
      renderBlocks();
      refreshPreview();
      add.textContent = '✅ اتضاف بعد الآيات';
      status(r.text.length > 450 ? '✅ اتضاف كارت التفسير — النص طويل، فالخط هيصغر. الأحسن تختار «الميسّر» أو «المختصر» للفيديو.' : '✅ اتضاف كارت التفسير بعد الآيات');
    };
    box.appendChild(d);
  }
}

function setupTafsir() {
  $('#taf-close').onclick = () => $('#dlg-tafsir').close();
  $('#taf-src').onchange = () => { save('tafsirSrc', $('#taf-src').value); renderTafsir(); };
  $('#taf-copy-all').onclick = async () => {
    const txt = [...document.querySelectorAll('#taf-list .taf-item')].map(d => `${d.querySelector('.ay').textContent}\n${d.querySelector('.tx').textContent}`).join('\n\n');
    const info = Q.tafsirInfo($('#taf-src').value);
    try { await navigator.clipboard.writeText(`${txt}\n\n(${info.name} — ${info.by})`); status('✅ اتنسخ التفسير كله'); } catch { status('⚠️ المتصفح منع النسخ'); }
  };
}

// ===== 🖼️ بوست صورة: كل النص (الآيات أو الدعاء كامل) في صورة واحدة على خلفية صورة =====
const POST_SIZES = { '4:5': [1080, 1350], '1:1': [1080, 1080], '9:16': [1080, 1920], '16:9': [1920, 1080] };
const post = { segs: [], bgImg: null, bgUrl: null };
const isQ = sg => sg.kind === 'ayah' || sg.kind === 'basmala';

// بيجمع الكروت في «شريحة» واحدة: آيات ورا بعض، أو أدعية/أحاديث ورا بعض (القرآن والكلام العادي مش بيتخلطوا عشان الخط)
// الكروت اللي ينفع تبقى بوست: كل الآيات/الأدعية/الأحاديث (المقدمة والخاتمة في الآخر لو حد عايزهم)
function postCards() {
  const main = post.segs.filter(sg => sg.kind !== 'title' && sg.kind !== 'bumper');
  return [...main, ...post.segs.filter(sg => sg.kind === 'bumper')];
}
function postSeg() {
  const all = postCards();
  const segs = all.filter(sg => sg.kind !== 'bumper');
  if (!all.length) return null;
  const pick = all[Number($('#post-card').value) || 0] || all[0];
  if ($('#post-what').value === 'card') return { ...pick, sub: '' };
  if (!segs.length) return { ...pick, sub: '' };
  const cur = pick.kind === 'bumper' ? segs[0] : pick;
  const fam = segs.filter(sg => isQ(sg) === isQ(cur));
  const seen = new Set(), uniq = fam.filter(sg => !seen.has(sg.text) && seen.add(sg.text));
  const mixed = fam.length < segs.length;
  if (isQ(cur)) {
    const ay = uniq.filter(sg => sg.kind === 'ayah');
    const one = ay.length && ay.every(sg => sg.s === ay[0].s);
    const a1 = ay[0]?.a, a2 = ay[ay.length - 1]?.a;
    const label = one ? `سورة ${Q.surah(ay[0].s).ar} • ${a1 === a2 ? `الآية ${Q.arabicNum(a1)}` : `الآيات ${Q.arabicNum(a1)}–${Q.arabicNum(a2)}`}` : cur.label;
    return { kind: 'ayah', text: uniq.map(sg => sg.text).join(' '), label, footer: '', sub: '', mixed };
  }
  const refs = [...new Set(uniq.map(sg => sg.footer).filter(Boolean))];
  return { kind: cur.kind, text: uniq.map(sg => sg.text).join('\n'), label: uniq.length === 1 ? cur.label : (cur.label || ''), footer: refs.length <= 2 ? refs.join(' • ') : '', sub: '', mixed };
}

function postStyle() {
  return {
    ...state.style,
    textFx: $('#post-fx').value,
    textFont: $('#post-font').value,
    textSize: Math.round((state.style.textSize || 80) * Number($('#post-size-k').value)),
    dim: Number($('#post-dim').value),
    showLabel: $('#post-label').checked,
    showFooter: $('#post-footer').checked,
    showTranslation: false,
    textAnim: '',
    textZone: $('#post-zone').value,
    textInk: $('#post-ink').value,
  };
}

async function drawPost(canvas) {
  const [W, H] = POST_SIZES[$('#post-size').value];
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const st = postStyle();
  await ensureFonts(st);
  await BR.ensureLogo(st);
  const bgMode = $('#post-bg').value;
  let media = null;
  if (bgMode === 'upload' && post.bgImg) media = { kind: 'image', el: post.bgImg };
  else if (bgMode === 'current') media = state.mediaList[Number($('#post-media').value) || 0] || previewBg(null).cur || null;
  g.clearRect(0, 0, W, H);
  drawBackground(g, W, H, bgMode === 'color' ? { ...st, bgType: st.bgType === 'media' ? 'gradient' : st.bgType } : st, media);
  BR.drawLight(g, W, H, st, 2);
  const seg = postSeg();
  const hp = hookVal('post'); if (hp.kind) drawHookStill(g, W, H, hp.kind, hp.scale); // تحت الكلام
  drawOverlay(g, W, H, seg, st);
  const notes = [];
  if (!seg) notes.push('ضيف آيات أو دعاء الأول.');
  if (seg?.mixed) notes.push('الكروت فيها قرآن وأدعية مع بعض — الصورة فيها النوع بتاع الكارت الحالي بس (عشان القرآن بخط المصحف). غيّر الكارت من المعاينة للنوع التاني.');
  if (bgMode === 'upload' && !post.bgImg) notes.push('اختار صورة الخلفية.');
  if (bgMode === 'current' && !media) notes.push('مفيش خلفية صورة/فيديو حاليًا — استخدمت اللون. ارفع صورة أو اختار من «🔎 خلفيات مجانية».');
  if (seg && seg.text.length > 600) notes.push('النص طويل — الخط صغر عشان يدخل. لو مش واضح، قسّمه على كذا بوست أو اختار «ستوري 9:16».');
  $('#post-note').textContent = notes.join(' ');
}

function postUi() {
  $('#post-card-wrap').hidden = $('#post-what').value !== 'card';
  $('#post-upload-wrap').hidden = $('#post-bg').value !== 'upload';
  $('#post-media-wrap').hidden = $('#post-bg').value !== 'current' || state.mediaList.length < 1;
}

async function openPost() {
  post.segs = await buildSegments(false);
  $('#post-fx').value = state.style.textFx || '';
  $('#post-zone').value = state.style.textZone || '';
  $('#post-ink').value = state.style.textInk || '';
  $('#post-font').value = state.style.textFont || 'Amiri';
  $('#post-dim').value = state.style.dim ?? 0.3;
  $('#post-bg').value = state.mediaList.length ? 'current' : post.bgImg ? 'upload' : 'color';
  // قايمة الكروت: كل آية/دعاء/حديث بنصه، والمقدمة والخاتمة في الآخر
  const short = t => { const w = String(t || '').replace(/\s+/g, ' ').trim(); return w.length > 46 ? w.slice(0, 46) + '…' : w; };
  const cards = postCards();
  const segs0 = cards.filter(sg => sg.kind !== 'bumper');
  const pv = previewSegs[state.segIndex];
  const curIdx = Math.max(0, segs0.findIndex(sg => pv && sg.kind === pv.kind && sg.text === pv.text));
  $('#post-card').innerHTML = cards.map((sg, i) => `<option value="${i}">${sg.kind === 'bumper' ? (sg.which === 'intro' ? '🎬 المقدمة — ' : '🎬 الخاتمة — ') + escapeHtml(short(sg.text)) : `${Q.arabicNum(i + 1)}. ${escapeHtml(short([sg.label, sg.text].filter(Boolean).join(' — ')))}`}</option>`).join('');
  $('#post-card').value = String(curIdx);
  // قايمة خلفيات الاستوديو
  $('#post-media').innerHTML = state.mediaList.map((m, i) => `<option value="${i}">${Q.arabicNum(i + 1)}. ${m.kind === 'video' ? '🎞️ فيديو — لقطة منه' : '🖼️ صورة'}${m.file?.name ? ' — ' + escapeHtml(short(m.file.name)) : ''}</option>`).join('');
  postUi();
  $('#dlg-post').showModal();
  await drawPost($('#post-canvas'));
}

function setupPost() {
  const opts = o => Object.entries(o).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#post-fx').innerHTML = opts(TEXT_FX);
  $('#post-zone').innerHTML = opts(ZONES); $('#post-ink').innerHTML = opts(INKS);
  $('#post-font').innerHTML = opts(TEXT_FONTS);
  $('#btn-post').onclick = () => openPost().catch(showError);
  $('#post-close').onclick = () => $('#dlg-post').close();
  const redraw = () => drawPost($('#post-canvas')).catch(showError);
  for (const id of ['post-size', 'post-what', 'post-fx', 'post-font', 'post-size-k', 'post-dim', 'post-zone', 'post-ink', 'post-label', 'post-footer']) $('#' + id).addEventListener('input', redraw);
  for (const id of ['post-card', 'post-media']) $('#' + id).addEventListener('input', redraw);
  $('#post-what').addEventListener('input', postUi);
  $('#post-bg').onchange = () => {
    postUi();
    if ($('#post-bg').value === 'upload' && !post.bgImg) $('#post-upload').click();
    redraw();
  };
  $('#post-upload').onchange = () => {
    const f = $('#post-upload').files[0];
    $('#post-upload').value = '';
    if (!f) return;
    if (post.bgUrl) URL.revokeObjectURL(post.bgUrl);
    post.bgUrl = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { post.bgImg = img; $('#post-bg').value = 'upload'; redraw(); };
    img.onerror = () => showError(new Error('الملف ده مش صورة مدعومة'));
    img.src = post.bgUrl;
  };
  const make = async () => {
    const c = document.createElement('canvas');
    await drawPost(c);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    return new File([blob], `${baseName()}_post.png`, { type: 'image/png' });
  };
  $('#post-save').onclick = async () => {
    try {
      const f = await make();
      download(f, f.name);
      setLastExport(f, f.name, 'image/png');
      status('✅ البوست اتحفظ — ارفعه على فيسبوك كـ «صورة»');
    } catch (e) { showError(e); }
  };
  const probe = new File([new Blob(['x'], { type: 'image/png' })], 'p.png', { type: 'image/png' });
  $('#post-share').hidden = !canShareFile(probe);
  $('#post-share').onclick = async () => { try { await shareFile(await make(), ''); } catch (e) { if (e.name !== 'AbortError') showError(e); } };
}

function hadithBlockEl(b, i) {
  const li = $('#tpl-hadith').content.firstElementChild.cloneNode(true);
  li.querySelector('[data-act=genBg]').onclick = () => openGen([b]);
  blockCommon(li, b, i);
  const f = name => li.querySelector(`[data-f=${name}]`);
  const el = name => li.querySelector(`[data-el=${name}]`);
  const act = name => li.querySelector(`[data-act=${name}]`);
  wireSplit(b, f, act);

  f('col').innerHTML = COLLECTIONS.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  f('col').value = b.col;
  f('number').value = b.number;
  f('text').value = b.text;
  f('showEnglish').checked = b.showEnglish;
  f('seconds').value = b.seconds;
  li.querySelectorAll('[data-f=audioMode]').forEach(r => { r.name = 'am-' + b.id; r.checked = r.value === b.audioMode; });

  const title = li.querySelector('.block-title');
  const gradeEl = li.querySelector('.grade');
  const sync = () => {
    title.textContent = `${collection(b.col).name} ${Q.arabicNum(b.number)}${b.famous && String(b.famous) !== String(b.number) ? ` · المشهور ${Q.arabicNum(b.famous)}` : ''}`;
    if (b.fetched) {
      const g = assessGrade(b.col, b.grades);
      gradeEl.textContent = g.label;
      gradeEl.className = 'grade ' + g.level;
      el('grade-details').textContent = g.details.length ? 'الدرجة: ' + g.details.join(' · ') : '';
    } else {
      gradeEl.textContent = ''; gradeEl.className = 'grade';
      el('grade-details').textContent = '';
    }
    const au = hadithAudio.get(b.id);
    el('audio-name').textContent = au ? `${au.name} (${au.buffer.duration.toFixed(1)} ث)` : '';
    el('audio-preview').hidden = !au?.url;
    el('audioTools').hidden = !au;
    act('regen').hidden = !['ai', 'gtts'].includes(au?.kind);
    if (act('trim')) { act('trim').hidden = !au?.buffer; act('trim').onclick = () => openTrim(b); }
    if (act('wordFix')) act('wordFix').hidden = !au?.buffer; // ✏️ صلّح كلمة: مع أي صوت (مولّد أو مرفوع أو من المكتبة)
    if (act('toMyVoice')) act('toMyVoice').hidden = !au?.buffer || au.kind === 'ai'; // 🔄 حوّله لصوتي: صوت Gemini/مرفوع ← صوتك في ElevenLabs
    if (au?.url && el('audio-preview').src !== au.url) el('audio-preview').src = au.url;
  };

  const loadOne = async () => {
    status('جلب الحديث…');
    try {
      // الرقم المشهور (جوجل/الدرر) ← رقم البرنامج
      if (f('numMode').value === 'famous') {
        status('بدوّر على الرقم المشهور في الكتاب… (أول مرة بيحمّل الكتاب)');
        const n = await findFamous(b.col, f('number').value);
        if (!n) throw new Error(`مالقيتش رقم ${Q.arabicNum(f('number').value)} المشهور في ${collection(b.col).name} — جرّب البحث بكلمة من الحديث في كل الكتب.`);
        b.number = n; f('number').value = n; f('numMode').value = 'app';
      }
      const h = await getHadith(b.col, b.number, true);
      b.famous = h.famous || '';
      b.fullText = h.text;
      b.text = extractMatn(h.text);
      b.english = h.english;
      b.grades = h.grades;
      b.fetched = true;
      b.seconds = estimateSeconds(b.text);
      f('text').value = b.text;
      f('seconds').value = b.seconds;
      status('');
    } catch (e) {
      showError(new Error('تعذر جلب الحديث: ' + e.message));
    }
    sync(); persist(); refreshPreview();
  };

  f('col').onchange = () => { b.col = f('col').value; b.fetched = false; b.grades = []; sync(); persist(); };
  f('number').oninput = () => { b.number = clamp(f('number').value, 1, 99999); b.fetched = false; b.grades = []; sync(); persist(); };
  act('fetch').onclick = loadOne;
  f('number').onkeydown = e => { if (e.key === 'Enter') loadOne(); };

  // البحث: في كل الكتب (الأساسي — اختيارك بيتحفظ) أو في الكتاب المختار بس
  f('scope').value = load('hadithScope', 'all');
  f('scope').onchange = () => save('hadithScope', f('scope').value);
  const showResults = (box, res, head = '') => {
    box.innerHTML = head;
    if (!res.length) { box.insertAdjacentHTML('beforeend', '<div class="result">مفيش نتايج — جرّب كلمة واحدة مميزة، أو من غير «ال».</div>'); return; }
    for (const r of res) {
      const d = document.createElement('div');
      d.className = 'result hadith-r';
      d.innerHTML = `<div class="ref"></div><div class="txt"></div>`;
      const col = r.col || b.col;
      d.querySelector('.ref').textContent = `${collection(col).name} ${Q.arabicNum(r.number)}${r.famous && String(r.famous) !== String(r.number) ? ` (الرقم المشهور ${Q.arabicNum(r.famous)})` : ''}${r.exact ? '' : ' · (الكلمات موجودة بس مش ورا بعض)'}`;
      d.querySelector('.txt').textContent = r.text.length > 240 ? r.text.slice(0, 240) + '…' : r.text;
      d.onclick = () => { b.col = col; f('col').value = col; b.number = r.number; f('number').value = r.number; box.hidden = true; loadOne(); };
      box.appendChild(d);
    }
  };
  const doSearch = async () => {
    const q = f('q').value.trim();
    if (q.length < 2) return;
    const box = el('results');
    box.hidden = false;
    try {
      if (f('scope').value === 'one') {
        box.textContent = 'جاري البحث… (أول مرة بيحمّل الكتاب كله)';
        showResults(box, await searchHadith(b.col, q));
        return;
      }
      box.textContent = 'جاري البحث في كل الكتب… (أول مرة بيحمّلهم — بعد كده البحث فوري)';
      const found = new Map(), failed = [];
      const res = await searchHadithAll(q, {
        onBook: ({ col, results, done, total, error }) => {
          if (error) failed.push(collection(col).name);
          found.set(col, results.length);
          box.firstChild && done < total && (box.firstChild.textContent = `⏳ دوّرت في ${Q.arabicNum(done)} من ${Q.arabicNum(total)} كتب…`);
        },
      });
      const sum = COLLECTIONS.filter(c => found.get(c.id)).map(c => `${c.name}: ${Q.arabicNum(found.get(c.id))}`).join(' · ');
      showResults(box, res, `<div class="result muted">${res.length ? '🔎 لقيته في: ' + sum : ''}${failed.length ? ' · ⚠️ ماتحمّلش: ' + failed.join('، ') : ''}</div>`);
    } catch (e) {
      box.textContent = 'تعذر البحث: ' + e.message;
    }
  };
  act('search').onclick = doSearch;
  f('q').onkeydown = e => { if (e.key === 'Enter') doSearch(); };

  f('text').oninput = () => { b.text = f('text').value; persist(); refreshPreview(); };
  act('matn').onclick = () => { if (b.fullText) { b.text = extractMatn(b.fullText); f('text').value = b.text; persist(); refreshPreview(); } };
  act('full').onclick = () => { if (b.fullText) { b.text = b.fullText; f('text').value = b.text; persist(); refreshPreview(); } };
  wireTashkeel(li, b, () => { f('text').value = b.text; persist(); refreshPreview(); });
  f('showEnglish').onchange = () => { b.showEnglish = f('showEnglish').checked; persist(); refreshPreview(); };
  f('seconds').oninput = () => { b.seconds = clamp(f('seconds').value, 2, 120); persist(); };
  wireAudioControls(li, b, sync);
  sync();
  return li;
}

// ===== أصوات ElevenLabs (بتتحفظ عشان القايمة تظهر على طول) =====
let elVoices = load('elVoices', []);
let elLoading = null;
function fillVoiceSelect(sel, value) {
  const def = getSettings().elevenVoiceId;
  const defName = elVoices.find(v => v.id === def)?.name;
  const cloned = elVoices.filter(v => v.category === 'cloned' || v.category === 'professional' || v.category === 'generated');
  const other = elVoices.filter(v => !cloned.includes(v));
  const opt = v => `<option value="${v.id}">${v.category === 'cloned' || v.category === 'professional' ? '🎙️ ' : ''}${escapeHtml(v.name)}</option>`;
  sel.innerHTML = `<option value="">${def ? `الافتراضي${defName ? `: ${escapeHtml(defName)}` : ' (من الإعدادات)'}` : '— اختار صوت —'}</option>`
    + (cloned.length ? `<optgroup label="أصواتي">${cloned.map(opt).join('')}</optgroup>` : '')
    + (other.length ? `<optgroup label="أصوات ElevenLabs">${other.map(opt).join('')}</optgroup>` : '')
    + '<option value="__add">＋ أضف صوت برقمه (Voice ID)…</option>';
  sel.value = elVoices.some(v => v.id === value) ? value : '';
  sel.hidden = !EL.hasKey();
}
// لو المفتاح مالوش صلاحية قراءة الأصوات: تضيف الصوت برقمه من موقع ElevenLabs
function addVoiceManually() {
  const id = (prompt('الصق رقم الصوت (Voice ID) من ElevenLabs:\n(من Voices ← اختار الصوت ← ⋯ ← Copy voice ID)') || '').trim();
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) { if (id) alert('الرقم ده مش شكل Voice ID'); return null; }
  const name = (prompt('اسم للصوت ده (يظهر في القايمة):', 'صوتي') || 'صوتي').trim();
  const v = { id, name, category: 'cloned', preview: '', manual: true };
  elVoices = [v, ...elVoices.filter(x => x.id !== id)];
  save('elVoices', elVoices);
  document.querySelectorAll('[data-f=elVoice]').forEach(sel => { const cur = sel.value === '__add' ? '' : sel.value; fillVoiceSelect(sel, cur); });
  status(`✅ اتضاف «${name}» لقايمة الأصوات`);
  return v;
}

async function refreshVoices(btn, quiet = false) {
  if (!EL.hasKey()) { if (!quiet) alert('حط مفتاح ElevenLabs الأول من ⚙️ الإعدادات ← ElevenLabs.'); return; }
  if (elLoading) return elLoading;
  if (btn) { btn.disabled = true; btn.textContent = '…'; }
  elLoading = (async () => {
    try {
      const fetched = await EL.listVoices();
      elVoices = [...fetched, ...elVoices.filter(v => v.manual && !fetched.some(x => x.id === v.id))];
      save('elVoices', elVoices);
      document.querySelectorAll('[data-f=elVoice]').forEach(sel => {
        const li = sel.closest('li');
        const blk = state.blocks.find(x => x.id === li?.dataset.id);
        fillVoiceSelect(sel, blk?.elVoice || sel.value);
      });
      if (!quiet) status(`✅ اتجابت ${Q.arabicNum(elVoices.length)} صوت من حسابك`);
    } catch (e) {
      if (/voices_read|missing the permission/i.test(e.message)) {
        if (!quiet) alert('مفتاح ElevenLabs ده مالوش صلاحية «قراءة الأصوات».\n\nالحل (دقيقة):\nElevenLabs ← Developers ← API Keys ← عدّل المفتاح (أو اعمل مفتاح جديد) ← فعّل:\n• Voices: Read\n• Text to Speech: Access\nوبعدين حط المفتاح في ⚙️ الإعدادات واضغط ↻.\n\nأو من غير ما تغيّر المفتاح: اختار «＋ أضف صوت برقمه» من القايمة والصق الـ Voice ID.');
      } else if (!quiet) showError(e);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '↻'; }
      elLoading = null;
    }
  })();
  return elLoading;
}

// أزرار الصوت المشتركة (حديث أو ذكر): من غير صوت / تسجيل / ملف / ElevenLabs
function wireAudioControls(li, b, sync) {
  li.dataset.id = b.id;
  const f = name => li.querySelector(`[data-f=${name}]`);
  const el = name => li.querySelector(`[data-el=${name}]`);
  const act = name => li.querySelector(`[data-act=${name}]`);
  li.querySelectorAll('[data-f=audioMode]').forEach(r => r.onchange = () => { b.audioMode = r.value; persist(); });
  f('enhance').innerHTML = Object.entries(ENHANCE_PRESETS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  f('enhance').value = b.enhance || '';
  f('enhance').onchange = () => { b.enhance = f('enhance').value; persist(); };
  let enhPlayer = null;
  act('enhancePreview').onclick = async () => {
    const au = hadithAudio.get(b.id);
    if (!au) { alert('سجّل أو ارفع صوت الأول'); return; }
    if (enhPlayer) { enhPlayer.pause(); URL.revokeObjectURL(enhPlayer.src); enhPlayer = null; }
    const btn = act('enhancePreview');
    btn.disabled = true;
    try {
      const out = await enhanceVoice(au.buffer, b.enhance);
      enhPlayer = new Audio(URL.createObjectURL(bufferToWavBlob(out)));
      enhPlayer.play().catch(() => {});
    } catch (e) {
      showError(e);
    } finally {
      btn.disabled = false;
    }
  };

  // التسجيل بشاشة قراءة
  act('record').onclick = async () => {
    const res = await openPrompter(b.text || '');
    if (!res) return;
    setHadithAudio(b, res.buffer, 'تسجيل', res.blob, 'record');
    b.audioMode = 'record';
    li.querySelectorAll('[data-f=audioMode]').forEach(r => { r.checked = r.value === 'record'; });
    sync(); persist();
    libSave(b, 'record', res.blob, res.buffer, 'تسجيل');
  };
  // اختيار الصوت من أصواتك في ElevenLabs (لكل مقطع لوحده)
  fillVoiceSelect(f('elVoice'), b.elVoice || '');
  f('elVoice').onchange = () => {
    if (f('elVoice').value === '__add') {
      const v = addVoiceManually();
      fillVoiceSelect(f('elVoice'), v ? v.id : b.elVoice || '');
      if (!v) return;
    }
    b.elVoice = f('elVoice').value; persist();
  };
  act('elVoices').onclick = () => refreshVoices(act('elVoices'));
  let sample = null;
  act('elPreview').onclick = () => {
    const id = f('elVoice').value || getSettings().elevenVoiceId;
    const v = elVoices.find(x => x.id === id);
    if (sample) { sample.pause(); sample = null; return; }
    if (!v?.preview) { alert(v ? 'الصوت ده مالوش عينة جاهزة في ElevenLabs — ولّد جملة قصيرة وجرّبه.' : 'اضغط ↻ الأول عشان أجيب أصواتك.'); return; }
    sample = new Audio(v.preview);
    sample.onended = () => { sample = null; };
    sample.play().catch(() => { sample = null; });
  };
  if (EL.hasKey() && !elVoices.length) refreshVoices(null, true);
  // قراءة بصوتك عن طريق ElevenLabs
  const useAudio = (kind, buffer, name, blob, id, msg) => {
    setHadithAudio(b, buffer, name, blob, kind);
    b.audioMode = kind;
    b.audioId = id;
    li.querySelectorAll('[data-f=audioMode]').forEach(r => { r.checked = r.value === b.audioMode; });
    sync(); persist(); refreshPublish(true);
    el('audio-preview').hidden = false;
    el('audio-preview').play().catch(() => {});
    if (msg) status(msg);
  };
  // 🎭 أداء الصوت: المشاعر والثبات والسرعة (لـ ElevenLabs و Gemini)
  f('emo').innerHTML = EMOTIONS.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
  f('emo').value = b.emo || '';
  f('perfStab').value = b.perfStab ?? '';
  f('perfSpeed').value = b.perfSpeed ?? 1;
  f('perfStyle').value = b.perfStyle ?? 0;
  const perfLabel = () => { el('perfInfo').textContent = `السرعة ${(+f('perfSpeed').value).toFixed(2)}× • التعبير ${Math.round(f('perfStyle').value * 100)}%${b.emo ? ' • في ElevenLabs المشاعر بتستخدم Eleven v4 (ولو مش متاح لحسابك: v3)' : ''}`; };
  f('emo').onchange = () => { b.emo = f('emo').value; persist(); perfLabel(); };
  f('perfStab').onchange = () => { b.perfStab = f('perfStab').value === '' ? undefined : +f('perfStab').value; persist(); };
  f('perfSpeed').oninput = () => { b.perfSpeed = +f('perfSpeed').value; persist(); perfLabel(); };
  f('perfStyle').oninput = () => { b.perfStyle = +f('perfStyle').value; persist(); perfLabel(); };
  perfLabel();
  const perfOf = () => ({ emotion: b.emo || '', stability: b.perfStab, speed: b.perfSpeed ?? 1, style: b.perfStyle ?? 0 });
  // صوت اتولّد قبل كده لنفس النص بنفس الصوت: نستخدمه بدل ما نولّد تاني (من غير رصيد)
  const reuse = async (kind, text, voice) => {
    const c = await AL.findSame(kind, text, voice);
    const full = c && await AL.getClip(c.id);
    if (!full) return false;
    const buffer = await decode(await full.blob.arrayBuffer());
    useAudio(kind, trimSilence(buffer), kind === 'gtts' ? 'Gemini' : 'ElevenLabs', full.blob, full.id, '♻️ الصوت ده اتولّد قبل كده لنفس النص — استخدمته من المكتبة (من غير ما يتخصم حاجة). عايز نسخة جديدة؟ اضغط «🔁 ولّد تاني».');
    return true;
  };
  act('ai').onclick = async e => {
    const force = e?.detail === 'force';
    const voiceId = f('elVoice').value || getSettings().elevenVoiceId;
    if (!EL.hasKey() || !voiceId) {
      alert(EL.hasKey() ? 'اختار صوت من القايمة (أو اضغط ↻ عشان أجيب أصواتك).' : 'حط مفتاح ElevenLabs الأول من ⚙️ الإعدادات ← ElevenLabs.');
      return;
    }
    const text = EL.prepareText(b.text || '');
    if (text.length < 3) { alert('اكتب النص الأول.'); return; }
    const perf = perfOf();
    const perfKey = `${voiceId}|${b.emo || ''}|${perf.stability ?? ''}|${perf.speed}|${perf.style}`;
    if (!force && await reuse('ai', text, perfKey)) return;
    if (!confirm(`هيتبعت ${text.length} حرف لـ ElevenLabs، وده هيتخصم من رصيدك هناك (تقريبًا حرف = كريديت).\n\nبعد التوليد لازم تسمع الصوت كله وتتأكد من النطق والتشكيل.\nتكمل؟`)) return;
    const btn = act('ai');
    btn.disabled = true; btn.textContent = '⏳ بيولّد…';
    try {
      const blob = await EL.speak(text, voiceId, perf);
      const buffer = await decode(await blob.arrayBuffer());
      const id = await AL.addClip({ name: `ElevenLabs — ${elVoices.find(v => v.id === voiceId)?.name || 'صوتي'}${b.emo ? ' — ' + emotion(b.emo).name : ''}`, kind: 'ai', text, voice: perfKey, dur: buffer.duration, blob });
      useAudio('ai', trimSilence(buffer), 'ElevenLabs', blob, id, `✅ الصوت اتولّد${EL.lastModel ? ` (${EL.lastModel})` : ''} واتحفظ في 📚 المكتبة. اسمعه كله وراجع النطق والتشكيل قبل التصدير. ولو فيه غلط، عدّل النص وولّد تاني.`);
    } catch (e) {
      showError(e);
    } finally {
      btn.disabled = false; btn.textContent = '🤖 ولّد بصوتي';
    }
  };
  // قراءة بصوت Gemini (مجاني بمفتاح من مشروع من غير حساب دفع)
  f('gVoice').innerHTML = `<option value="">الافتراضي (من الإعدادات)</option>` + GT.VOICES.map(v => `<option value="${v.id}">${v.id} — ${v.desc}</option>`).join('');
  f('gVoice').value = b.gVoice || '';
  f('gVoice').onchange = () => { b.gVoice = f('gVoice').value; persist(); };
  act('gtts').onclick = async e => {
    const force = e?.detail === 'force';
    const text = EL.prepareText(b.text || '');
    if (text.length < 3) { alert('اكتب النص الأول.'); return; }
    const voice = b.gVoice || getSettings().gttsVoice || 'Charon';
    const gKey = b.emo ? `${voice}|${b.emo}` : voice;
    if (!force && await reuse('gtts', text, gKey)) return;
    if (!GT.hasKey()) { alert('حط مفتاح Gemini الأول من ⚙️ الإعدادات ← 🔊 صوت Gemini.'); return; }
    const btn = act('gtts');
    btn.disabled = true; btn.textContent = '⏳ بيولّد…';
    try {
      const blob = await GT.speak(text, b.gVoice, emotion(b.emo).say || '');
      const buffer = await decode(await blob.arrayBuffer());
      const id = await AL.addClip({ name: `Gemini — ${voice}${b.emo ? ' — ' + emotion(b.emo).name : ''}`, kind: 'gtts', text, voice: gKey, dur: buffer.duration, blob });
      useAudio('gtts', trimSilence(buffer), 'Gemini', blob, id, '✅ الصوت اتولّد واتحفظ في 📚 المكتبة. اسمعه كله وراجع النطق والتشكيل قبل التصدير. ولو فيه غلط، عدّل النص أو جرّب صوت تاني.');
    } catch (e) {
      showError(e);
    } finally {
      btn.disabled = false; btn.textContent = '🆓 ولّد بصوت Gemini';
    }
  };
  // أدوات الصوت الجاهز: ولّد تاني (بنفس المزوّد) أو احذف
  act('regen').onclick = () => {
    const kind = hadithAudio.get(b.id)?.kind;
    // detail = 'force': ولّد نسخة جديدة فعلًا (مش من المكتبة)
    if (kind === 'gtts') act('gtts').onclick({ detail: 'force' });
    else if (kind === 'ai') act('ai').onclick({ detail: 'force' });
  };
  // ✏️ صلّح كلمة: تولّد الكلمة الغلط بس وتتركّب مكانها (بدل ما تولّد الكلام كله تاني)
  act('wordFix').onclick = async () => {
    const au = hadithAudio.get(b.id);
    if (!au?.buffer) return;
    const kind = au.kind;
    // 🎛️ نفس الصوت والإعدادات اللي اتولّد بيها الكلام الأصلي (مش اللي في الكارت دلوقتي — يمكن اتغيّرت بعد التوليد)
    const clip = b.audioId ? await AL.getClip(b.audioId) : null;
    const origKey = clip?.perfKey || (clip?.kind === 'ai' && String(clip.voice || '').includes('|') ? clip.voice : '');
    const [kVoice, kEmo, kStab, kSpeed, kStyle] = origKey ? origKey.split('|') : [];
    const origPerf = origKey ? { emotion: kEmo || '', stability: kStab === '' || kStab == null ? undefined : Number(kStab), speed: Number(kSpeed) || 1, style: Number(kStyle) || 0 } : null;
    const fixPerf = () => origPerf || perfOf();
    const elVoice = kVoice || f('elVoice').value || getSettings().elevenVoiceId;
    const nowKey = `${elVoice}|${b.emo || ''}|${b.perfStab ?? ''}|${b.perfSpeed ?? 1}|${b.perfStyle ?? 0}`;
    const perfTxt = p => `${p.emotion ? emotion(p.emotion).name + ' • ' : ''}الثبات ${p.stability ?? 'تلقائي'} • السرعة ${(+p.speed || 1).toFixed(2)}× • التعبير ${Math.round((p.style || 0) * 100)}%`;
    const gVoice = b.gVoice || getSettings().gttsVoice || 'Charon';
    const providers = [];
    if (EL.hasKey() && elVoice) providers.push({
      id: 'ai', name: `ElevenLabs — ${elVoices.find(v => v.id === elVoice)?.name || 'صوتك'}`,
      note: kind === 'gtts' ? '⚠️ الصوت الأصلي من Gemini — ElevenLabs هيطلع بصوت مختلف.' : `نفس صوتك ونفس إعدادات الأداء ${origPerf ? 'اللي اتولّد بيها الكلام الأصلي' : 'اللي في الكارت'} (${perfTxt(fixPerf())})${origPerf && origKey !== nowKey ? ' — مش اللي في الكارت دلوقتي، علشان تطلع زي الأصل' : ''}. بيتخصم عدد حروف الحتة بس.`,
      speak: (t, c) => EL.speak(EL.prepareText(t), elVoice, { ...fixPerf(), previousText: c?.prev ? EL.prepareText(c.prev) : '', nextText: c?.next ? EL.prepareText(c.next) : '' }),
      convert: blob => EL.voiceChange(blob, elVoice, fixPerf()), // 🎙️→🔄 تسجيلك بصوت ElevenLabs
    });
    if (GT.hasKey()) providers.push({
      id: 'gtts', name: `Gemini — ${gVoice} (مجاني)`,
      note: kind === 'ai' ? '⚠️ الصوت الأصلي من ElevenLabs بصوتك — Gemini صوته مختلف، فالكلمة هتبان. ينفع لو الكلام كله Gemini.' : 'نفس صوت Gemini — مجاني.',
      // نفس نبرة الكلام: من غير تأكيد ولا علو — كأنها حتة من نص جملة هادية
      speak: t => GT.speak(EL.prepareText(t), b.gVoice, [emotion(b.emo).say || '', 'Speak it as a natural part of a calm continuous sentence: same soft volume, steady pitch and pace as normal speech, no emphasis, no raised voice, no pause at the start.'].filter(Boolean).join(' ')),
    });
    if (!providers.length) { alert('محتاج مفتاح ElevenLabs أو Gemini من ⚙️ الإعدادات عشان تولّد الكلمة.'); return; }
    openWordFix({
      buffer: au.buffer, text: EL.prepareText(b.text || ''), providers, provider: kind, decode,
      onApply: async (buf, words) => {
        // 🧩 كارت مجمّع: بدايات الجمل بتتظبط على مكان أول كلمة في كل سطر بعد التصليح
        if (b.pieces?.length && words?.length) {
          const lines = String(b.text || '').split('\n').map(x => x.trim()).filter(Boolean);
          if (lines.length === b.pieces.length) {
            let w = 0; const ps = [];
            for (const ln of lines) { ps.push(words[Math.min(w, words.length - 1)]?.start ?? 0); w += EL.prepareText(ln).split(/\s+/).filter(Boolean).length; }
            if (w === words.length) { ps[0] = 0; b.pieces = ps; b.piecesDur = buf.duration; }
          }
        }
        const blob = bufferToWavBlob(buf);
        const id = await AL.addClip({ name: `✏️ مصلّح — ${au.name || ''}`, kind, text: EL.prepareText(b.text || ''), voice: `fixed:${Date.now()}`, ...(kind === 'ai' ? { perfKey: origKey || nowKey } : {}), dur: buf.duration, blob });
        useAudio(kind, buf, au.name || (kind === 'gtts' ? 'Gemini' : 'ElevenLabs'), blob, id, '✅ اتحفظ الصوت المصلّح واتحط في الكارت (والنسخة القديمة لسه في 📚 المكتبة).');
      },
    });
  };
  // 🔄 حوّله لصوتي: Gemini بيقرا التشكيل صح ← ElevenLabs speech-to-speech بيغيّر الصوت بس (الكلام والتشكيل والإيقاع زي ما هم)
  if (act('toMyVoice')) act('toMyVoice').onclick = async () => {
    const au = hadithAudio.get(b.id);
    if (!au?.buffer) return;
    const voiceId = f('elVoice').value || getSettings().elevenVoiceId;
    if (!EL.hasKey() || !voiceId) { alert(EL.hasKey() ? 'اختار صوتك من قايمة أصوات ElevenLabs في الكارت الأول.' : 'حط مفتاح ElevenLabs الأول من ⚙️ الإعدادات ← ElevenLabs.'); return; }
    const mins = au.buffer.duration / 60;
    if (!confirm(`هيتبعت الصوت (${au.buffer.duration.toFixed(0)} ثانية) لـ ElevenLabs يرجّعه بصوت «${elVoices.find(v => v.id === voiceId)?.name || 'صوتك'}».\nالتحويل بيتخصم بالدقيقة (تقريبًا ${Math.ceil(mins * 1000)} كريديت).\n\nالكلام والتشكيل والوقفات بيفضلوا زي الأصلي — اللي بيتغيّر هو الصوت نفسه.\nتكمل؟`)) return;
    const btn = act('toMyVoice'); const label = btn.textContent;
    btn.disabled = true; btn.textContent = '⏳ بيحوّل…';
    try {
      const blob = await EL.voiceChange(bufferToWavBlob(au.buffer), voiceId, perfOf());
      const buffer = await decode(await blob.arrayBuffer());
      const name = `🔄 ${au.name || 'صوت'} ← ${elVoices.find(v => v.id === voiceId)?.name || 'صوتي'}`;
      const id = await AL.addClip({ name, kind: 'ai', text: EL.prepareText(b.text || ''), voice: `sts:${voiceId}:${Date.now()}`, dur: buffer.duration, blob });
      useAudio('ai', trimSilence(buffer), name, blob, id, '✅ اتحوّل لصوتك واتحفظ في 📚 المكتبة (والأصلي لسه هناك). اسمعه كله واتأكد من النطق قبل التصدير، ولو كلمة باظت استخدم «✏️ صلّح كلمة».');
    } catch (e) { showError(e); } finally { btn.disabled = false; btn.textContent = label; }
  };
  act('audioDel').onclick = () => {
    if (!confirm('تحذف الصوت ده؟')) return;
    const au = hadithAudio.get(b.id);
    if (au?.url) URL.revokeObjectURL(au.url);
    hadithAudio.delete(b.id);
    delete b.trim;
    delete b.audioId; // الصوت بيفضل في 📚 المكتبة لو احتجته تاني
    el('audio-preview').pause();
    el('audio-preview').removeAttribute('src');
    b.audioMode = 'none';
    li.querySelectorAll('[data-f=audioMode]').forEach(r => { r.checked = r.value === 'none'; });
    sync(); persist(); refreshPublish(true); refreshPreview();
    status('🗑️ الصوت اتحذف — المقطع هيظهر بالمدة المكتوبة.');
  };
  act('audioLib').onclick = () => openAudioLib(b, useAudio);
  f('audioFile').onchange = async () => {
    const file = f('audioFile').files[0];
    if (!file) return;
    try {
      const buffer = await decode(await file.arrayBuffer());
      setHadithAudio(b, buffer, file.name, file, 'upload');
      b.audioMode = 'upload';
      li.querySelectorAll('[data-f=audioMode]').forEach(r => { r.checked = r.value === 'upload'; });
      sync(); persist();
      libSave(b, 'upload', file, buffer, file.name);
    } catch (e) {
      showError(new Error('الملف ده مش ملف صوت مدعوم'));
    }
  };

}

// بيحفظ صوت المقطع في 📚 المكتبة، والمقطع بيفتكر رقمه (عشان يرجع بعد Refresh)
// ===== ✂️ كل حتة اتقصّت في كارت آيات بتتحفظ في المكتبة لوحدها =====
// (آية أو آيتين من ملف/سورة mp3quran بعد التريم والتوقيتات) — id ثابت لكل كارت «cut-<id>» فالتعديل بيحدّث نفس الحتة
const cutRange = (b, au) => {
  const start = Math.max(0, Number(b.rec.start) || 0);
  const end = Math.min(au.buffer.duration, Number(b.rec.end) > start ? Number(b.rec.end) : au.buffer.duration);
  return [start, end];
};
const cutSigOf = (b, start, end) => [b.surah, b.from, b.to, start.toFixed(2), end.toFixed(2), (b.rec.marks || []).map(t => (+t).toFixed(2)).join(','), b.rec.file || '', b.rec.name || ''].join('|');
let cutTimer = null;
function scheduleCuts() { clearTimeout(cutTimer); cutTimer = setTimeout(() => saveCuts().catch(() => {}), 2500); }
async function saveCuts() {
  let any = false;
  for (const b of state.blocks) {
    if (b.type !== 'quran' || !b.rec) continue;
    const au = hadithAudio.get(b.id);
    if (!au?.buffer) continue;
    const [start, end] = cutRange(b, au);
    if (end - start < 0.5 || end - start > 600) continue; // سورة كاملة من غير تحديد: مش حتة
    const sig = cutSigOf(b, start, end);
    if (b.cutSig === sig) continue;
    const slice = sliceBuffer(au.buffer, start, end);
    const marks = (b.rec.marks || []).filter(t => t > start && t < end).map(t => +(t - start).toFixed(2));
    const sur = Q.surah(b.surah);
    const range = b.from === b.to || !b.to ? Q.arabicNum(b.from) : `${Q.arabicNum(b.from)}–${Q.arabicNum(b.to)}`;
    const id = await AL.addClip({
      id: 'cut-' + b.id, kind: 'cut', voice: '', dur: slice.duration, blob: bufferToWavBlob(slice),
      name: `سورة ${sur.ar} ${range} — ${b.rec.name || 'قارئ'}`,
      text: `سورة ${sur.ar} ${range} ${b.rec.name || ''}`,
      meta: { surah: b.surah, from: b.from, to: b.to, recName: b.rec.name || '', file: b.rec.file || '', marks },
    });
    if (id) { b.cutSig = sig; any = true; }
  }
  if (any) save('blocks', state.blocks); // من غير persist عشان مانعملش لفّة تاني
}
// كارت آيات من حتة متحفظة: نفس السورة والآيات، والصوت هو الحتة نفسها (من ٠ لآخرها)
function applyCutToBlock(b, c, buf) {
  const m = c.meta || {};
  b.rec = { name: m.recName || 'قارئ', file: m.file || c.name, start: 0, end: +buf.duration.toFixed(2), marks: m.marks || [] };
  b.audioId = c.id;
  b.cutSig = cutSigOf(b, 0, +buf.duration.toFixed(2));
}

let savingClips = 0;
addEventListener('beforeunload', e => { if (savingClips > 0) { e.preventDefault(); e.returnValue = 'الصوت لسه بيتحفظ على جهازك — استنى ثانية قبل الريفرش'; } });
async function libSave(b, kind, blob, buffer, name, meta) {
  const big = blob.size > 5 * 1048576;
  if (big) status('💾 بيحفظ الملف على جهازك عشان يفضل بعد الريفرش… ماتعملش ريفرش دلوقتي');
  savingClips++;
  let id;
  try { id = await AL.addClip({ name, kind, text: b.text || '', voice: '', dur: buffer.duration, blob, ...(meta ? { meta } : {}) }); } finally { savingClips--; }
  if (!id) { status('⚠️ الملف ما اتحفظش على الجهاز (المساحة مليانة؟) — هيشتغل دلوقتي بس هيضيع لو عملت ريفرش. امسح أصوات قديمة من «📚 مكتبة الأصوات».', null, true); return; }
  b.audioId = id;
  persist();
  if (big) status('✅ اتحفظ على جهازك — لو عملت ريفرش هيرجع لوحده.');
}

// الأصوات اللي اتحفظت للمقاطع بترجع لوحدها بعد ما الصفحة تتفتح تاني
async function restoreBlockAudio() {
  let n = 0;
  const lost = [];
  if (state.blocks.some(b => (b.audioId || b.rec?.url) && !hadithAudio.has(b.id))) status('⏳ بيرجّع صوت الكروت من جهازك…');
  for (const b of state.blocks) {
    if (b.srcClip && !hadithAudio.has(b.id)) {
      try {
        const buf = await srcClipBuffer(b.srcClip);
        if (buf) { const tr = b.trim; setHadithAudio(b, buf, b.rec?.file || 'ملف', bufferToWavBlob(buf), 'upload'); if (tr) applyTrim(b, tr.start, tr.end, true); n++; continue; }
      } catch { /* نكمل بالطريقة القديمة */ }
    }
    if ((!b.audioId && !(b.type === 'quran' && b.rec?.url)) || hadithAudio.has(b.id)) continue;
    let c = b.audioId ? await AL.getClip(b.audioId) : null;
    // الملف الكبير ضاع بس الحتة اللي قصّيتها متحفظة: نرجّعها على طول (من غير نت)
    if (!c && b.type === 'quran' && b.rec) {
      const cut = await AL.getClip('cut-' + b.id);
      if (cut) {
        try { const buf = await decode(await cut.blob.arrayBuffer()); applyCutToBlock(b, cut, buf); setHadithAudio(b, buf, b.rec.file, cut.blob, 'upload'); n++; continue; } catch { /* نكمّل */ }
      }
    }
    // الملف مش في المكتبة: لو جاي من mp3quran بنحمّله تاني لوحده (القص والضبط محفوظين في الكارت)
    if (!c && b.type === 'quran' && b.rec?.url) {
      try {
        status(`⏳ ملف سورة ${Q.surah(b.surah).ar} بصوت ${b.rec.name || 'القارئ'} مش على الجهاز — بيحمّله تاني من mp3quran بنفس القص…`);
        const blob = await MQ.downloadSurah(b.rec.url, (got, total) => status(`⏳ بيحمّل سورة ${Q.surah(b.surah).ar} تاني… ${(got / 1048576).toFixed(1)}${total ? ' من ' + (total / 1048576).toFixed(1) : ''} ميجا`));
        let buf = await decode(await blob.arrayBuffer());
        if (buf.duration > 600 && buf.numberOfChannels > 1) buf = toMono(buf);
        setHadithAudio(b, buf, b.rec.file || 'mp3quran', blob, 'upload');
        await libSave(b, 'upload', blob, buf, b.rec.file || 'mp3quran.mp3');
        n++; continue;
      } catch { /* هنقول إنه ضاع تحت */ }
    }
    if (!c) { if (b.type === 'quran' && b.rec) lost.push(`سورة ${Q.surah(b.surah).ar}${b.rec.name ? ' — ' + b.rec.name : ''}`); continue; }
    try {
      const buf = await decode(await c.blob.arrayBuffer());
      const tr = b.trim;
      setHadithAudio(b, c.kind === 'ai' || c.kind === 'gtts' ? trimSilence(buf) : buf, c.kind === 'gtts' ? 'Gemini' : c.kind === 'ai' ? 'ElevenLabs' : c.name, c.blob, c.kind === 'cut' ? 'upload' : c.kind);
      // الحتة اتحفظت؟ خلاص. لسه الأصلي (الصفحة اتقفلت قبل الحفظ)؟ نقصّها تاني
      if (tr && b.audioId === tr.src) applyTrim(b, tr.start, tr.end, true); else if (tr) b.trim = tr;
      n++;
    } catch { /* ملف بايظ */ }
  }
  if (n) { renderBlocks(); refreshPreview(); }
  if (lost.length) status(`⚠️ صوت الكارت ده مش موجود على الجهاز: ${lost.join('، ')} — دوّر عليه في «📚 مكتبة الأصوات» (ملف اسمه mp3quran-…)، أو حمّله تاني من «📥 mp3quran». من دلوقتي ملفات mp3quran بترجع لوحدها بنفس القص.`, null, true);
  else if (n) status(`✅ رجع صوت ${Q.arabicNum(n)} كارت`);
}

// 📚 مكتبة الأصوات: اختار صوت اتعمل قبل كده للمقطع ده
const KIND_ICON = { gtts: '🆓 Gemini', ai: '🤖 ElevenLabs', record: '🎙️ تسجيل', upload: '📁 ملف', cut: '✂️ حتة' };
let libPlayer = null;
async function openAudioLib(b, useAudio) {
  const dlg = $('#dlg-audiolib');
  const all = await AL.listClips();
  const key = b ? AL.textKey(b.text) : '\u0000';
  const draw = () => {
    const q = AL.textKey($('#al-search').value);
    const ol = $('#al-list');
    ol.innerHTML = '';
    const items = all.filter(c => !q || c.key.includes(q) || (c.name || '').includes(q))
      .sort((x, y) => (y.key === key) - (x.key === key) || y.date - x.date);
    $('#al-empty').hidden = items.length > 0;
    $('#al-count').textContent = `${Q.arabicNum(all.length)} صوت — ${(all.reduce((a, c) => a + (c.size || 0), 0) / 1048576).toFixed(1)} MB`;
    for (const c of items) {
      const li = document.createElement('li');
      li.className = 'part';
      li.innerHTML = `<button class="btn icon" type="button" data-a="play" title="اسمع">▶</button>
        <span class="pname"></span><span class="pinfo"></span>
        <button class="btn" type="button" data-a="use">${useAudio ? 'استخدمه' : '＋ كارت'}</button>
        <button class="btn" type="button" data-a="cut" title="اختار حتة من الصوت ده بس (من هنا لهنا)">✂️ قص حتة</button>
        <button class="btn icon" type="button" data-a="del" title="امسحه من المكتبة">🗑</button>`;
      li.querySelector('.pname').textContent = `${c.key === key ? '✅ ' : ''}${KIND_ICON[c.kind] || ''}${c.voice && c.kind === 'gtts' ? ` (${c.voice})` : ''}`;
      li.querySelector('.pinfo').textContent = `${(c.text || c.name || '').slice(0, 70)}${(c.text || '').length > 70 ? '…' : ''} • ${fmtDur(c.dur || 0)} • ${((c.size || 0) / 1024).toFixed(0)} KB • ${new Date(c.date).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}`;
      li.querySelector('[data-a=play]').onclick = async () => {
        if (libPlayer) { libPlayer.pause(); URL.revokeObjectURL(libPlayer.src); libPlayer = null; }
        const full = await AL.getClip(c.id);
        if (!full) return;
        libPlayer = new Audio(URL.createObjectURL(full.blob));
        libPlayer.play().catch(() => {});
      };
      const use = async cut => {
        const full = await AL.getClip(c.id);
        if (!full) return;
        const buf = await decode(await full.blob.arrayBuffer());
        if (!useAudio) { const nb = libToNewCard(full, buf); dlg.close(); if (cut) openTrim(nb); return; }
        const ai = c.kind === 'ai' || c.kind === 'gtts';
        useAudio(c.kind === 'cut' && b.type !== 'quran' ? 'upload' : c.kind, ai ? trimSilence(buf) : buf, c.kind === 'gtts' ? 'Gemini' : c.kind === 'ai' ? 'ElevenLabs' : c.name, full.blob, c.id,
          `✅ اتحط الصوت من المكتبة${c.key !== key ? ' — ⚠️ النص بتاعه مختلف عن نص المقطع، اتأكد إنه مطابق' : ''}.`);
        dlg.close();
        if (cut && b.type !== 'quran') openTrim(b);
        else if (cut) setTimeout(() => openTrim(b), 400); // كارت الآيات بيتحدّث بعد ما الملف يتقري
      };
      li.querySelector('[data-a=use]').onclick = () => use(false).catch(showError);
      li.querySelector('[data-a=cut]').onclick = () => use(true).catch(showError);
      li.querySelector('[data-a=del]').onclick = async () => {
        if (!confirm('تمسح الصوت ده من المكتبة نهائيًا؟')) return;
        await AL.deleteClip(c.id);
        all.splice(all.indexOf(c), 1);
        draw();
      };
      ol.appendChild(li);
    }
  };
  $('#al-search').value = '';
  $('#al-search').oninput = draw;
  $('#al-close').onclick = () => dlg.close();
  dlg.onclose = () => { if (libPlayer) { libPlayer.pause(); libPlayer = null; } };
  draw();
  dlg.showModal();
}

// من المكتبة لكارت جديد: الحتة المقصوصة بترجع كارت آيات بنفس السورة والآيات؛ أي صوت تاني بيبقى كارت «صوت بس»
// أنهي سورة في الملف ده؟ (من بيانات الحفظ، أو من اسم الملف: mp3quran-<رقم>-018.mp3 أو 018.mp3)
function clipSurah(c) {
  if (c?.meta?.surah) return c.meta.surah;
  const m = /^(?:mp3quran-\d+-)?(\d{3})\.(?:mp3|m4a|wav|ogg)$/i.exec(String(c?.name || '').trim());
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 114 ? n : 0;
}
// ملف كامل من المكتبة في كارت آيات: مانختارش حاجة من عندنا — «pending» لحد ما تحدد الحتة من التايم لاين
function libFileToQuran(b, c, buf) {
  const s = clipSurah(c);
  if (s && s !== b.surah) Object.assign(b, { surah: s, from: 1, to: Math.min(3, Q.surah(s).count) });
  if (s) delete b.part;
  b.rec = { name: c.meta?.recName || (s ? 'قارئ' : c.name) || 'قارئ', file: c.name || 'ملف', start: 0, end: +buf.duration.toFixed(2), marks: [] };
  b.audioId = c.id;
  if (s || wholeSurahFile(b, buf)) Object.assign(b.rec, { whole: true, wholeSurah: b.surah, pending: true });
}
function libToNewCard(c, buf) {
  let b;
  const sur = c.kind === 'upload' && clipSurah(c);
  if (c.kind === 'cut' && c.meta?.surah) {
    b = newQuranBlock(c.meta.surah, c.meta.from, c.meta.to || c.meta.from);
    applyCutToBlock(b, c, buf);
  } else if (sur) {
    b = newQuranBlock(sur, 1, Math.min(3, Q.surah(sur).count));
    libFileToQuran(b, c, buf);
  } else {
    b = newCustomBlock();
    Object.assign(b, { text: '', label: '', ref: '', audioOnly: true, audioMode: 'upload', seconds: Math.round(buf.duration * 2) / 2, secondsManual: true, audioId: c.id });
  }
  setHadithAudio(b, buf, c.name || 'ملف', c.blob, c.kind === 'cut' ? 'upload' : c.kind);
  if (b.rec?.pending) { try { surahAlign(b, buf); } catch { /* علامات بس */ } }
  state.blocks.push(b);
  persist(); renderBlocks(); refreshPublish(true); refreshPreview();
  // ملف طويل: غالبًا عايز حتة منه — نفتح التريم على طول بدل ما الملف كله يدخل الفيديو
  if (sur || (c.kind === 'upload' && buf.duration > 90)) {
    TL?.open(b.id);
    status(`📚 اتضاف كارت من ${c.name || 'المكتبة'} — الملف ${fmtDur(buf.duration)}: حدد الحتة من التايم لاين (تحت المعاينة) ودوس «✅ طبّق على الكارت ده».`, null, true);
  } else status(`✅ اتضاف كارت من المكتبة: ${c.name || ''}`);
  return b;
}

// kind: 'ai' (ElevenLabs) أو 'gtts' (Gemini) أو 'record' أو 'upload' — عشان «ولّد تاني» يعرف يولّد بإيه
function setHadithAudio(b, buffer, name, blob, kind = '') {
  const old = hadithAudio.get(b.id);
  if (old?.url) URL.revokeObjectURL(old.url);
  delete b.trim; // صوت جديد: القص القديم مايخصّوش
  hadithAudio.set(b.id, { buffer, name, url: URL.createObjectURL(blob), kind });
}

function estimateSeconds(text) {
  const words = (text || '').split(/\s+/).filter(Boolean).length;
  return Math.round(Math.min(30, Math.max(5, words * 0.45 + 2)) * 2) / 2;
}

// ===== الأذكار والأدعية (حصن المسلم) =====
let AZKAR = null;
async function loadAzkar() {
  try { AZKAR = await (await fetch('data/azkar.json')).json(); } catch { AZKAR = { categories: [] }; }
}

function newZikrBlock(cat = 'أذكار الصباح', index = 0) {
  const b = { id: uid(), type: 'zikr', cat, index, text: '', count: 1, ref: '', desc: '', showCount: true, audioMode: 'none', seconds: 8, enhance: 'clean' };
  fillZikr(b);
  return b;
}

// رابط ← نص: صورة مباشرة، أو صفحة فيها صورة رئيسية (og:image زي بنترست)، أو صفحة فيها النص نفسه
async function readFromUrl(url) {
  let blob;
  try { blob = await fetchFirst([url], { as: 'blob' }); } catch {
    throw new Error('الموقع ده مش بيسمح للبرنامج يفتحه (CORS).\nالأسهل: افتح الصورة ← كليك يمين ← Copy image ← والصقها في خانة النص بـ Ctrl+V. أو احفظها وارفعها بـ «📷 من صورة».\n(أو اضبط «رابط الوسيط» في الإعدادات.)');
  }
  if (blob.type.startsWith('image/')) return LLM.readImage(blob);
  const html = await blob.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const og = doc.querySelector('meta[property="og:image"], meta[name="og:image"], meta[name="twitter:image"]')?.content;
  if (og) {
    try {
      const img = await fetchFirst([new URL(og, url).href], { as: 'blob' });
      if (img.type.startsWith('image/')) return LLM.readImage(img);
    } catch { /* نكمّل بنص الصفحة */ }
  }
  doc.querySelectorAll('script, style, noscript, nav, header, footer').forEach(n => n.remove());
  const text = (doc.body?.textContent || '').replace(/\s+/g, ' ').trim();
  if (text.length < 20) throw new Error('مالقيتش صورة ولا نص في الرابط ده. جرّب تنسخ الصورة وتلصقها بـ Ctrl+V.');
  return LLM.readPageText(text);
}

// نص خاص: دعاء أو كلام من عند المستخدم مش موجود في المكتبة — نفس كتلة الذكر (صوت ومدة) من غير مكتبة
function newCustomBlock() {
  return { id: uid(), type: 'zikr', custom: true, cat: '', index: 0, label: 'دعاء', text: '', count: 1, ref: '', desc: '', showCount: false, audioMode: 'none', seconds: 8, secondsManual: false, enhance: 'clean' };
}

function fillZikr(b) {
  if (b.custom) return;
  const c = AZKAR?.categories.find(x => x.name === b.cat);
  const it = c?.items[b.index];
  if (!it) return;
  b.text = it.t;
  b.count = it.n;
  b.ref = it.r;
  b.desc = it.d;
  b.seconds = estimateSeconds(it.t);
}

function zikrBlockEl(b, i) {
  const li = $('#tpl-zikr').content.firstElementChild.cloneNode(true);
  li.querySelector('[data-act=genBg]').onclick = () => openGen([b]);
  blockCommon(li, b, i);
  const f = name => li.querySelector(`[data-f=${name}]`);
  const el = name => li.querySelector(`[data-el=${name}]`);
  const act = name => li.querySelector(`[data-act=${name}]`);
  wireSplit(b, f, act);
  const cats = AZKAR?.categories || [];
  f('cat').innerHTML = cats.map(c => `<option>${escapeHtml(c.name)}</option>`).join('');
  f('cat').value = b.cat;
  const fillItems = () => {
    const c = cats.find(x => x.name === b.cat);
    f('item').innerHTML = (c?.items || []).map((it, k) => {
      const first = it.t.replace(/\s+/g, ' ').slice(0, 45);
      return `<option value="${k}">${k + 1}. ${escapeHtml(first)}${it.t.length > 45 ? '…' : ''}${it.n > 1 ? ` (×${it.n})` : ''}</option>`;
    }).join('');
    f('item').value = b.index;
  };
  if (b.custom) {
    el('libRow').hidden = true;
    el('customRow').hidden = false;
    el('customTools').hidden = false;
    el('badge').textContent = b.audioOnly ? '🔊 صوت بس' : 'نص خاص';
    el('textHint').textContent = b.audioOnly ? '(فاضي = مفيش كتابة على الشاشة — ولو كتبت هنا هيظهر)' : '(اكتب الدعاء أو الكلام بتاعك)';
    f('customLabel').value = b.label || '';
    f('customRef').value = b.ref || '';
    f('text').placeholder = b.audioOnly ? 'من غير كتابة — الصوت بس' : 'اكتب النص هنا…';
    f('customLabel').oninput = () => { b.label = f('customLabel').value.trim(); sync(); persist(); refreshPreview(); };
    f('customRef').oninput = () => { b.ref = f('customRef').value.trim(); persist(); refreshPreview(); };
    // الزرار بيقول «ضيف صورة تانية» لما يبقى فيه نص، عشان يبان إن الجديد بيتضاف تحت
    const ocrLabel = () => { el('ocrLabel').textContent = f('text').value.trim() ? '📷 ＋ ضيف من صورة تانية' : '📷 من صورة'; };
    ocrLabel();
    f('text').addEventListener('input', ocrLabel);
    // استخلاص النص من صورة أو رابط (بدل الكتابة)
    // النص بيتحط في الخانة على طول (من غير نافذة تأكيد) — والتنبيهات في شريط الحالة
    const useExtract = r => {
      const old = b.text.trim();
      b.text = old ? `${old}\n\n${r.text}` : r.text; // لو فيه نص قبل كده، الجديد بيتضاف تحته
      f('text').value = b.text;
      if (r.title && (!b.label || b.label === 'دعاء')) { b.label = r.title.slice(0, 40); f('customLabel').value = b.label; }
      if (r.source && !b.ref) { b.ref = r.source.slice(0, 60); f('customRef').value = b.ref; }
      if (!b.secondsManual) { b.seconds = estimateSeconds(b.text); f('seconds').value = b.seconds; }
      sync(); persist(); refreshPreview();
      checkFragment();
      ocrLabel();
      f('text').focus();
      const warn = r.kind === 'quran' ? ' ⚠️ ده شكله آيات — الأفضل «＋ آيات» عشان النص يبقى من المصحف بالظبط.'
        : r.kind === 'hadith' ? ' ⚠️ ده شكله حديث — الأفضل «＋ حديث» عشان درجته تظهر.' : '';
      const unclear = r.text.includes('[؟]') ? ' فيه كلمات مش واضحة مكانها [؟] — صلّحها.' : '';
      status(`✅ النص اتحط في الخانة${old ? ' (تحت النص اللي كان موجود)' : ''}. راجعه وعدّل براحتك.${unclear}${warn}`, null, !!(warn || unclear));
    };
    const extract = async (job, btn) => {
      if (!LLM.canRead()) { needLLM(); return; }
      const prev = btn?.textContent;
      if (btn) { btn.disabled = true; btn.textContent = '⏳ بيقرا…'; }
      status('بيقرا النص…');
      try { useExtract(await job()); status(''); } catch (err) { showError(err); }
      if (btn) { btn.disabled = false; btn.textContent = prev; }
    };
    // كذا صورة مرة واحدة: كل صورة بتتقري وتتضاف تحت اللي قبلها بالترتيب
    f('ocrFile').onchange = async () => {
      const files = [...f('ocrFile').files];
      f('ocrFile').value = '';
      for (const [i, file] of files.entries()) {
        if (files.length > 1) status(`بيقرا صورة ${i + 1} من ${files.length}…`);
        await extract(() => LLM.readImage(file));
      }
    };
    f('text').addEventListener('paste', e => {
      const file = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      extract(() => LLM.readImage(file));
    });
    act('ocrUrl').onclick = e => {
      const url = (prompt('الصق رابط الصورة أو الصفحة اللي فيها الدعاء:') || '').trim();
      if (!/^https?:\/\//i.test(url)) { if (url) alert('ده مش رابط'); return; }
      extract(() => readFromUrl(url), e.currentTarget);
    };
    li.querySelector('[data-act=polish]').onclick = async e => {
      const btn = e.currentTarget;
      if (!b.text.trim()) { status('اكتب النص الأول'); return; }
      if (!LLM.isReady()) { needLLM(); return; }
      const prev = btn.textContent;
      btn.disabled = true; btn.textContent = '…';
      try {
        const out = await LLM.polishText(b.text);
        if (confirm(`النص بعد التحسين:\n\n${out}\n\nأستخدمه بدل النص الحالي؟`)) {
          b.text = out; f('text').value = out;
          if (!b.secondsManual) { b.seconds = estimateSeconds(out); f('seconds').value = b.seconds; }
          persist(); refreshPreview();
        }
      } catch (err) { showError(err); }
      btn.disabled = false; btn.textContent = prev;
    };
  }
  const sync = () => {
    li.querySelector('.block-title').textContent = b.custom ? (b.label || 'نص خاص') : b.cat;
    el('meta').textContent = [b.ref && `📖 ${b.ref}`, b.count > 1 && `🔁 ${b.count} مرات`, b.desc && `💡 ${b.desc}`].filter(Boolean).join('  •  ');
    const au = hadithAudio.get(b.id);
    el('audio-name').textContent = au ? `${au.name} (${au.buffer.duration.toFixed(1)} ث)` : '';
    el('audio-preview').hidden = !au?.url;
    el('audioTools').hidden = !au;
    act('regen').hidden = !['ai', 'gtts'].includes(au?.kind);
    if (act('trim')) { act('trim').hidden = !au?.buffer; act('trim').onclick = () => openTrim(b); }
    if (act('wordFix')) act('wordFix').hidden = !au?.buffer; // ✏️ صلّح كلمة: مع أي صوت (مولّد أو مرفوع أو من المكتبة)
    if (act('toMyVoice')) act('toMyVoice').hidden = !au?.buffer || au.kind === 'ai'; // 🔄 حوّله لصوتي
    if (au?.url && el('audio-preview').src !== au.url) el('audio-preview').src = au.url;
  };
  fillItems();
  f('text').value = b.text;
  f('showCount').checked = b.showCount;
  f('counter').checked = !!b.counter;
  f('seconds').value = b.seconds;
  li.querySelectorAll('[data-f=audioMode]').forEach(r => { r.name = 'am-' + b.id; r.checked = r.value === b.audioMode; });
  f('cat').onchange = () => { b.cat = f('cat').value; b.index = 0; fillZikr(b); fillItems(); f('text').value = b.text; f('seconds').value = b.seconds; sync(); persist(); refreshPreview(); };
  f('item').onchange = () => { b.index = Number(f('item').value); fillZikr(b); f('text').value = b.text; f('seconds').value = b.seconds; sync(); persist(); refreshPreview(); };
  f('text').oninput = () => {
    b.text = f('text').value;
    // النص الخاص: المدة بتتظبط لوحدها على طول النص لحد ما المستخدم يغيّرها بإيده
    if (b.custom && !b.secondsManual) { b.seconds = estimateSeconds(b.text); f('seconds').value = b.seconds; }
    persist(); refreshPreview();
    if (b.custom) checkFragment();
  };
  // النص الخاص لو فيه آيات أو أجزاء من آيات (حتى كذا واحدة، زي صور «ربنا…»): نعرض «اقراها بصوت القارئ»
  let fragTimer = null, frags = [], fragRest = 0;
  function checkFragment() {
    clearTimeout(fragTimer);
    fragTimer = setTimeout(() => {
      const r = b.custom ? Q.findFragments(b.text) : { frags: [], rest: 0 };
      frags = r.frags;
      fragRest = r.rest;
      el('fragRow').hidden = !frags.length;
      if (!frags.length) return;
      const ref = x => `${Q.surah(x.s).ar} ${Q.arabicNum(x.a)}`;
      if (frags.length === 1) {
        const x = frags[0], ws = WT.words(Q.ayahText(x.s, x.a));
        el('fragText').textContent = x.whole ? `📖 فيه آية كاملة: سورة ${Q.surah(x.s).ar} • الآية ${Q.arabicNum(x.a)}`
          : `📖 فيه جزء من سورة ${Q.surah(x.s).ar} • الآية ${Q.arabicNum(x.a)} (من «${ws[x.w1 - 1]}» لـ «${ws[x.w2 - 1]}»)`;
      } else {
        el('fragText').textContent = `📖 لقيت ${Q.arabicNum(frags.length)} مقاطع من القرآن: ${frags.map(ref).join('، ')}`;
      }
      if (fragRest > 2) el('fragText').textContent += ' — وفيه كلام تاني مش من القرآن هيفضل في الكارت ده';
      act('fragUse').textContent = frags.length > 1 ? `📖 اقراهم بصوت القارئ (${Q.arabicNum(frags.length)} كروت)` : '📖 اقراها بصوت القارئ';
    }, 350);
  }
  act('fragUse').onclick = () => {
    if (!frags.length) return;
    const i = state.blocks.indexOf(b);
    if (i < 0) return;
    const qs = frags.map(x => {
      const q = newQuranBlock(x.s, x.a, x.a);
      if (!x.whole) q.part = { w1: x.w1, w2: x.w2 };
      return q;
    });
    // لو فيه كلام تاني مش قرآن (عنوان، دعاء عادي) بنسيب الكارت ده بعد الآيات عشان تراجعه
    const keep = fragRest > 2;
    state.blocks.splice(i, keep ? 0 : 1, ...qs);
    if (!keep) hadithAudio.delete(b.id);
    renderBlocks();
    refreshPublish(true);
    const r = findReciter(state.style.reciter);
    const parts = frags.some(x => !x.whole);
    status(`✅ اتعمل ${Q.arabicNum(qs.length)} ${qs.length > 1 ? 'كروت آيات' : 'كارت آيات'} بنص المصحف بصوت ${r.name}.${keep ? ' الكارت الخاص فضل تحتهم فيه الكلام التاني — راجعه أو امسحه.' : ''}${parts && !exactWords(r) ? ' ⚠️ القارئ ده مالوش توقيت كلمات — اختار قارئ عليه ⏱️ عشان الأجزاء تتقص صح.' : ''}`);
  };
  if (b.custom) checkFragment();
  f('showCount').onchange = () => { b.showCount = f('showCount').checked; persist(); refreshPreview(); };
  f('counter').onchange = () => {
    b.counter = f('counter').checked;
    // لو أول مرة: نختار شكل افتراضي (سبحة) عشان العدّاد يبان
    if (b.counter && !state.style.countViz) { state.style.countViz = 'beads'; $('#countViz').value = 'beads'; }
    persist(); refreshPreview();
  };
  f('seconds').oninput = () => { b.seconds = clamp(f('seconds').value, 2, 120); b.secondsManual = true; persist(); };
  wireAudioControls(li, b, sync);
  wireTashkeel(li, b, () => { li.querySelector('[data-f=text]').value = b.text; persist(); refreshPreview(); });
  sync();
  return li;
}

// ===== 🧸 استوديو القطيفة =====
const VEL_KEYS = ['vPile', 'vColor', 'vBg', 'vBgColor', 'vShape', 'vDeco', 'vDecoColor', 'vStitch', 'vSize', 'vY', 'vSeed'];
const VEL_TEXT = ['textZone', 'zoneBox', 'textColor', 'subColor', 'accent', 'dim', 'textInk', 'player'];
// الكلام بيتكتب جوه الكارت: بنحسب صندوقه من الشكل والمقاس، ولونه على حسب لون القطيفة
function applyVelvet(toggled = false, key = '') {
  const st = state.style;
  document.querySelectorAll('.when-velvet').forEach(e => { e.hidden = !st.velvet; });
  if (toggled && st.velvet && !st._preVelvet) st._preVelvet = Object.fromEntries(VEL_TEXT.map(k => [k, st[k]]));
  if (!st.velvet) {
    if (toggled && st._preVelvet) { Object.assign(st, st._preVelvet); delete st._preVelvet; for (const k of VEL_TEXT) { const el = $('#' + k); if (el && st[k] != null && typeof st[k] !== 'object') el.value = st[k]; } }
    persist(); refreshPreview(); return;
  }
  const A = ASPECTS[st.aspect] || ASPECTS['9:16'];
  Object.assign(st, { textZone: 'box', zoneBox: VEL.velvetZone(A.w, A.h, st), dim: 0, textInk: '', player: '' }, toggled || key === 'vColor' || key === 'all' ? VEL.velvetInk(st) : {});
  for (const k of ['textZone', 'textColor', 'subColor', 'accent', 'dim', 'textInk', 'player']) { const el = $('#' + k); if (el) el.value = st[k]; }
  persist(); refreshPreview();
}
function setVelvet(p) {
  Object.assign(state.style, p, { velvet: true });
  for (const k of [...VEL_KEYS, 'velvet']) { const el = $('#' + k); if (!el) continue; if (el.type === 'checkbox') el.checked = !!state.style[k]; else el.value = state.style[k]; }
  const first = !state.style._preVelvet;
  if (first) state.style._preVelvet = Object.fromEntries(VEL_TEXT.map(k => [k, state.style[k]]));
  applyVelvet(false, 'all');
}
// 🎲 شبكة اقتراحات: ١٢ تركيبة مختلفة، دوس على أي واحدة تتطبّق
let velSeed = 1;
function velvetGrid() {
  const box = $('#v-grid-box'); box.hidden = false; box.innerHTML = '';
  const A = ASPECTS[state.style.aspect] || ASPECTS['9:16'], k = 150 / A.w, w = Math.round(A.w * k), h = Math.round(A.h * k);
  for (let i = 0; i < 12; i++) {
    const p = VEL.randomVelvet(velSeed * 101 + i), c = Object.assign(document.createElement('canvas'), { width: w, height: h, title: 'دوس عشان تستخدم الشكل ده' });
    c.style.cssText = 'width:100%;border-radius:8px;cursor:pointer';
    VEL.drawVelvet(c.getContext('2d'), w, h, { ...p, vBg: p.vBg });
    c.onclick = () => setVelvet(p);
    box.appendChild(c);
  }
  velSeed++;
}

// ===== 🌀 3D خادع =====
function syncDepthUI() {
  const on = usesDepth(state.style);
  document.querySelectorAll('.when-depth').forEach(e => { e.hidden = !on; });
  document.querySelectorAll('.when-pop').forEach(e => { e.hidden = !state.style.popout; });
  showDepthThumb();
}
function kickDepth() {
  const m = bgMedia();
  if (state.style.bgType !== 'media' || m?.kind !== 'image') { D3.onChange?.('need', '⚠️ الـ 3D بيشتغل على خلفية «صورة». اختار صورة من الخلفيات (مش لون ولا فيديو).'); return; }
  prepareDepth(m.el).then(() => refreshPreview()).catch(() => {});
}
const D3_COLORS = { loading: '#8a6d1a', working: '#8a6d1a', ready: '#1f7a3a', error: '#b3261e', need: '#b3261e' };
D3.onChange = (st, msg) => {
  const el = $('#d3-status');
  if (el) { el.textContent = msg; el.style.color = D3_COLORS[st] || ''; el.style.fontWeight = '700'; }
  showDepthThumb();
};
// 👁️ صورة خريطة العمق جنب الصورة الأصلية: تتأكد بعينك إن الموديل اشتغل (فاتح = قريب، غامق = بعيد)
function showDepthThumb() {
  const cv = $('#d3-thumb'); if (!cv) return;
  const m = bgMedia(), d = m?.kind === 'image' ? getDepthMap(m.el) : null;
  cv.hidden = !d || !usesDepth(state.style);
  if (cv.hidden) return;
  const h = 150, w1 = Math.round(h * d.width / d.height);
  cv.width = w1 * 2 + 6; cv.height = h;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, h); g.drawImage(m.el, 0, 0, w1, h); g.drawImage(d, w1 + 6, 0, w1, h);
}

// ===== ✨ شكّل (حديث/ذكر/نص خاص) — الحركات بس، والحروف مقفولة =====
function wireTashkeel(li, b, apply) {
  const btn = li.querySelector('[data-act=tashkeel]');
  if (!btn) return;
  btn.onclick = async () => {
    const src = String(b.text || '');
    if (!stripTashkeel(src).trim()) { status('اكتب النص الأول'); return; }
    if (!LLM.isReady()) { needLLM(); return; }
    const prev = btn.textContent;
    btn.disabled = true; btn.textContent = '⏳ بيشكّل…';
    try {
      const res = await LLM.diacritize(src);
      const lock = lockLetters(src, res.text);
      if (!lock.ok) {
        alert('❌ رفضت التشكيل: الذكاء الاصطناعي غيّر في الكلام نفسه، مش الحركات بس.\n\n'
          + lock.changed.map(([a, z]) => `«${a}» ← «${z}»`).join('\n')
          + '\n\nالنص بتاعك ماتغيّرش. جرّب تاني، أو جيب النص متشكّل من مصدر موثوق.');
      } else if (!lock.filled) {
        const bare = src.split(/\s+/).filter(w => /[\u0621-\u064A]/.test(w) && !hasTashkeel(w)).length;
        alert(bare
          ? `⚠️ الذكاء الاصطناعي رجّع النص من غير ما يزوّد تشكيل (فيه ${bare} كلمة لسه من غير حركات). جرّب تاني، أو غيّر الموديل من ⚙️ الإعدادات ← مساعد الكتابة.`
          : '✅ النص متشكّل أصلًا — مافيش كلمة محتاجة تشكيل.');
      } else {
        const unsure = res.uncertain.length ? `\n\n⚠️ راجع الكلمات دي (تشكيلها يحتمل أكتر من وجه):\n${res.uncertain.join('  ·  ')}` : '';
        if (confirm(`النص بعد التشكيل (الحروف زي الأصل بالظبط، والحركات اللي كانت مكتوبة اتسابت):\n\n${lock.text}${unsure}\n\n⚠️ لو ده حديث أو دعاء مأثور، قارنه بالمصدر قبل النشر.\nأستخدمه؟`)) {
          b.text = lock.text; apply();
        }
      }
    } catch (err) { showError(err); }
    btn.disabled = false; btn.textContent = prev;
  };
}

// ===== مساعد الكتابة (LLM اختياري) =====
function needLLM() {
  status('✨ مساعد الكتابة محتاج مفتاح: ⚙️ الإعدادات ← «مساعد الكتابة»');
  $('#btn-settings')?.click();
  const d = $('#set-llm-provider')?.closest('details');
  if (d) d.open = true;
}

// ملخص محتوى الفيديو للمساعد (للفهم بس — بنقوله ماينقلش منه)
function contentSummary() {
  const lines = [];
  for (const b of state.blocks) {
    if (b.type === 'quran') {
      const s = Q.surah(b.surah);
      const ayat = [];
      for (let a = b.from; a <= Math.min(b.to, b.from + 6); a++) ayat.push(Q.ayahText(b.surah, a));
      lines.push(`آيات من سورة ${s.ar} (${b.from}–${b.to}): ${ayat.join(' ')}`);
    } else if (b.type === 'zikr') {
      lines.push(`${b.custom ? (b.label || 'دعاء') : b.cat}: ${String(b.text || '').slice(0, 400)}`);
    } else {
      lines.push(`حديث (${collection(b.col)?.name || b.col}): ${String(b.text || '').slice(0, 400)}`);
    }
  }
  const rec = state.blocks.find(b => b.rec?.name)?.rec.name || findReciter(state.style.reciter).name;
  if (state.blocks.some(b => b.type === 'quran')) lines.push(`القارئ: ${rec}`);
  return lines.join('\n') || 'فيديو قرآن قصير';
}

function setupLLM() {
  const box = $('#ai-hooks-list');
  $('#ai-hooks').onclick = async () => {
    if (!LLM.isReady()) { needLLM(); return; }
    const btn = $('#ai-hooks');
    btn.disabled = true; $('#ai-hooks-status').textContent = 'بيفكّر…';
    try {
      const hooks = await LLM.suggestHooks({ summary: contentSummary() });
      box.innerHTML = '';
      for (const h of hooks) {
        const c = document.createElement('button');
        c.type = 'button'; c.className = 'chip'; c.textContent = h;
        c.onclick = () => { $('#intro').value = h; $('#intro').dispatchEvent(new Event('input', { bubbles: true })); $('#intro').dispatchEvent(new Event('change', { bubbles: true })); };
        box.appendChild(c);
      }
      $('#ai-hooks-status').textContent = hooks.length ? 'اضغط على أي واحدة عشان تستخدمها' : 'مارجعش اقتراحات — جرّب تاني';
    } catch (e) { $('#ai-hooks-status').textContent = ''; showError(e); }
    btn.disabled = false;
  };

  $('#pub-ai').onclick = async () => {
    if (!LLM.isReady()) { needLLM(); return; }
    const btn = $('#pub-ai'); const prev = btn.textContent;
    btn.disabled = true; btn.textContent = '✨ بيكتب…';
    try {
      if (!pub.data) await refreshPublish(true);
      const p = PLATFORMS[pub.platform];
      const ai = await LLM.writeCaption({ summary: contentSummary() }, p.name);
      const d = pub.data[pub.platform];
      // الوصف: كلام المساعد فوق، وتحته المعلومات والمصادر والهاشتاجات اللي البرنامج بيولّدها
      d.caption = [ai.caption, d.caption].filter(Boolean).join('\n\n');
      if (p.title && ai.title) d.title = ai.title;
      // الهاشتاجات: هاشتاجات المساعد الأول وبعدها اللي البرنامج حطها، في آخر الوصف (يوتيوب ليه خانة Tags لوحدها فبنسيبها)
      if (ai.tags.length && !p.tags) {
        const tail = d.caption.match(/(?:#\S+\s*)+$/u);
        const existing = tail ? tail[0].split(/\s+/).filter(Boolean) : [];
        const merged = [...new Set([...ai.tags, ...existing])].slice(0, p.hashtags || 8);
        d.caption = (tail ? d.caption.slice(0, tail.index) : d.caption).trimEnd() + '\n\n' + merged.join(' ');
      }
      pub.edited = true;
      renderPublish();
      status('✨ الوصف اتكتب — راجعه وعدّل اللي يعجبك قبل النشر');
    } catch (e) { showError(e); }
    btn.disabled = false; btn.textContent = prev;
  };
}

// ===== مكتبة الأذكار (نافذة) =====
const AZ_FIRST = ['أذكار الصباح', 'أذكار المساء', 'أذكار النوم', 'أذكار الاستيقاظ من النوم', 'الرقية الشرعية من القرآن الكريم',
  'الرقية الشرعية من السنة النبوية', 'الأذكار بعد السلام من الصلاة', 'دعاء الهم والحزن', 'دعاء الكرب',
  'الاستغفار و التوبة', 'التسبيح، التحميد، التهليل، التكبير', 'فضل الصلاة على النبي صلى الله عليه و سلم', 'دعاء السفر'];
const azNorm = t => (t || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
let azCat = 'أذكار الصباح';

function focusLastBlock() {
  const li = blocksEl.lastElementChild;
  if (!li) return;
  li.scrollIntoView({ behavior: 'smooth', block: 'center' });
  li.classList.add('flash');
  setTimeout(() => li.classList.remove('flash'), 1700);
}

// أدعية إضافية (data/duas.json — بيتبني بـ tools/build_duas.py): أدعية القرآن بصوت القارئ + أدعية صحيحة من كتب السنة
let DUAS = null;
async function loadDuas() {
  if (DUAS) return DUAS;
  try { DUAS = await (await fetch('data/duas.json')).json(); } catch { DUAS = { quran: [], sunnah: [] }; }
  return DUAS;
}
const DUA_Q = '📖 من القرآن: ', DUA_S = '🌿 من السنة: ';
// نص دعاء القرآن من المصحف (جزء الآية لو محدد)
function quranDuaText(it) {
  return it.parts.map(p => {
    if (p.b) return Array.from({ length: p.b - p.a + 1 }, (_, k) => Q.ayahText(p.s, p.a + k)).join(' ۝ ');
    const ws = WT.words(Q.ayahText(p.s, p.a));
    return p.w1 ? ws.slice(p.w1 - 1, p.w2).join(' ') : ws.join(' ');
  }).join(' ۝ ');
}
const quranDuaRef = it => {
  const p = it.parts[0], last = it.parts[it.parts.length - 1], end = last.b || last.a;
  return `سورة ${Q.surah(p.s).ar} ${p.s === last.s && end !== p.a ? `${Q.arabicNum(p.a)}–${Q.arabicNum(end)}` : Q.arabicNum(p.a)}`;
};
const gradeNote = g => (/الألباني/.test(g) ? (/حسن/.test(g) ? 'حسّنه الألباني' : 'صحّحه الألباني') : '');
// كل الأقسام: حصن المسلم + أقسام القرآن + أقسام السنة
function allAzCats() {
  const cats = sortedCats().map(c => ({ ...c, kind: 'azkar' }));
  const group = (list, prefix, kind) => {
    const by = new Map();
    for (const it of list || []) { if (!by.has(it.topic)) by.set(it.topic, []); by.get(it.topic).push(it); }
    return [...by].map(([topic, items]) => ({ name: prefix + topic, items, kind }));
  };
  return [...group(DUAS?.quran, DUA_Q, 'quran'), ...cats, ...group(DUAS?.sunnah, DUA_S, 'sunnah')];
}
const duaText = (c, it) => (c.kind === 'quran' ? quranDuaText(it) : it.t);

// إضافة دعاء من أي قسم كـ كروت في الفيديو
function addLibItem(c, k, it) {
  if (c.kind === 'quran') {
    for (const p of it.parts) {
      const q = newQuranBlock(p.s, p.a, p.b || p.a);
      if (p.w1) q.part = { w1: p.w1, w2: p.w2 };
      state.blocks.push(q);
    }
  } else if (c.kind === 'sunnah') {
    const b = newCustomBlock();
    b.text = it.t;
    b.ref = [it.r, gradeNote(it.g)].filter(Boolean).join(' — ');
    b.seconds = estimateSeconds(it.t);
    state.blocks.push(b);
  } else state.blocks.push(newZikrBlock(c.name, k));
}

async function openAzkarLibrary() {
  if (!AZKAR?.categories.length) { alert('ملف الأذكار ماتحمّلش. اعمل Refresh للصفحة (Ctrl + Shift + R).'); return; }
  await loadDuas();
  renderAzCats();
  renderAzItems();
  $('#dlg-azkar').showModal();
}

function sortedCats() {
  const cats = [...AZKAR.categories];
  const rank = c => { const i = AZ_FIRST.indexOf(c.name); return i === -1 ? 999 : i; };
  return cats.sort((a, b) => rank(a) - rank(b));
}

function renderAzCats() {
  const box = $('#az-cats');
  box.innerHTML = '';
  let kind = '';
  for (const c of allAzCats()) {
    if (c.kind !== kind) {
      kind = c.kind;
      const h = document.createElement('div');
      h.className = 'az-group';
      h.textContent = { quran: '📖 أدعية القرآن — بصوت القارئ', azkar: '📿 حصن المسلم', sunnah: '🌿 أدعية صحيحة من السنة' }[kind];
      box.appendChild(h);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'az-cat';
    b.setAttribute('aria-selected', String(c.name === azCat && !$('#az-q').value.trim()));
    b.innerHTML = '<span></span><span class="n"></span>';
    b.firstChild.textContent = c.name.replace(DUA_Q, '').replace(DUA_S, '');
    b.lastChild.textContent = c.items.length;
    b.onclick = () => { azCat = c.name; $('#az-q').value = ''; renderAzCats(); renderAzItems(); };
    box.appendChild(b);
  }
}

function renderAzItems() {
  const q = azNorm($('#az-q').value.trim());
  const cats = allAzCats();
  let list;
  if (q.length >= 2) {
    list = [];
    for (const c of cats) c.items.forEach((it, k) => {
      if (azNorm(duaText(c, it)).includes(q) || azNorm(c.name).includes(q)) list.push({ c, k, it });
    });
    $('#az-title').textContent = `نتايج البحث (${list.length})`;
    $('#az-add-all').hidden = true;
  } else {
    const c = cats.find(x => x.name === azCat) || cats.find(x => x.kind === 'azkar') || cats[0];
    azCat = c.name;
    list = c.items.map((it, k) => ({ c, k, it }));
    $('#az-title').textContent = `${c.name} (${c.items.length})`;
    $('#az-add-all').hidden = c.items.length < 2;
  }
  const box = $('#az-items');
  box.innerHTML = list.length ? '' : '<p class="muted">مفيش نتايج.</p>';
  for (const { c, k, it } of list.slice(0, 150)) {
    const d = document.createElement('div');
    d.className = 'az-item' + (c.kind === 'quran' ? ' quran' : '');
    d.innerHTML = '<div class="cat"></div><div class="txt"></div><div class="meta"></div><div class="row wrap"><button class="btn" type="button" data-a="add"></button><button class="btn ghost" type="button" data-a="copy">📋 انسخ</button></div>';
    const text = duaText(c, it);
    d.querySelector('.cat').textContent = q ? c.name : '';
    d.querySelector('.txt').textContent = c.kind === 'quran' ? `﴿ ${text} ﴾` : text;
    const meta = c.kind === 'quran' ? [`📖 ${quranDuaRef(it)}`, 'بيتقري بصوت القارئ اللي مختاره']
      : c.kind === 'sunnah' ? [`📚 ${it.r}`, `✅ ${it.g}`]
        : [it.n > 1 && `🔁 ${it.n} مرات`, it.r && `📖 ${it.r}`, it.d && `💡 ${it.d}`];
    d.querySelector('.meta').textContent = meta.filter(Boolean).join('  •  ');
    const add = d.querySelector('[data-a=add]');
    add.textContent = c.kind === 'quran' && it.parts.length > 1 ? `＋ أضف للفيديو (${Q.arabicNum(it.parts.length)} كروت)` : '＋ أضف للفيديو';
    add.onclick = () => {
      addLibItem(c, k, it);
      $('#dlg-azkar').close();
      renderBlocks();
      focusLastBlock();
      status(`✅ اتضاف: ${c.name}`);
    };
    d.querySelector('[data-a=copy]').onclick = async e => {
      const ref = c.kind === 'quran' ? `[${quranDuaRef(it)}]` : c.kind === 'sunnah' ? `${it.r}${gradeNote(it.g) ? ' — ' + gradeNote(it.g) : ''}` : it.r || '';
      const body = c.kind === 'quran' ? `﴿ ${text} ﴾` : text;
      try {
        await navigator.clipboard.writeText(ref ? `${body}\n${ref}` : body);
        e.target.textContent = '✅ اتنسخ';
        setTimeout(() => { e.target.textContent = '📋 انسخ'; }, 1500);
      } catch { status('⚠️ المتصفح منع النسخ — حدّد النص وانسخه بـ Ctrl+C'); }
    };
    box.appendChild(d);
  }
}

function setupAzkarLibrary() {
  $('#az-close').onclick = () => $('#dlg-azkar').close();
  let t = null;
  $('#az-q').oninput = () => { clearTimeout(t); t = setTimeout(() => { renderAzCats(); renderAzItems(); }, 200); };
  $('#az-add-all').onclick = () => {
    const c = allAzCats().find(x => x.name === azCat);
    if (!c) return;
    c.items.forEach((it, k) => addLibItem(c, k, it));
    $('#dlg-azkar').close();
    renderBlocks();
    focusLastBlock();
    status(`✅ اتضاف ${c.items.length} من «${c.name}». القايمة الطويلة هتطلع فيديو طويل — الأنسب لها MP3 أو «حزمة Filmora»، أو فعّل «وضع السلسلة» لاحقًا.`);
  };
}

// قوايم جاهزة من القرآن بصوت القارئ اللي مختاره
const PRESETS = {
  // الآيات اللي في أذكار الصباح والمساء: آية الكرسي، والمعوذات ٣ مرات
  morning: [[2, 255, 255, 1], [112, 1, 4, 3], [113, 1, 5, 3], [114, 1, 6, 3]],
  // آيات الرقية الشرعية المشهورة
  ruqyah: [
    [1, 1, 7], [2, 1, 5], [2, 255, 257], [2, 285, 286], [3, 18, 19], [7, 117, 122], [10, 79, 82],
    [20, 65, 69], [23, 115, 118], [37, 1, 10], [46, 29, 32], [55, 33, 36], [59, 21, 24],
    [72, 1, 9], [112, 1, 4], [113, 1, 5], [114, 1, 6],
  ],
};

function applyPreset(name) {
  const list = PRESETS[name];
  if (!list) return;
  if (state.blocks.length && !confirm('هيتم استبدال المحتوى الحالي بالقايمة الجاهزة. تكمل؟')) return;
  state.blocks = list.map(([s, from, to, rep]) => {
    const b = newQuranBlock(s, from, to);
    b.repeatRange = rep || 1;
    b.basmala = from === 1 && s !== 1 && s !== 9;
    return b;
  });
  renderBlocks();
  refreshPublish(true);
  const total = list.reduce((n, [, a, z, r]) => n + (z - a + 1) * (r || 1), 0);
  status(`✅ اتضاف ${list.length} مقطع (${total} آية). الرقية والسور الطويلة هتطلع أطول من ٣ دقايق — الأنسب لها «حزمة Filmora» أو تصدير صوت MP3.`);
}

// ===== شاشة القراءة والتسجيل =====
// بترجع { buffer, blob } لو المستخدم اختار التسجيل، أو null لو قفل
function openPrompter(text) {
  const dlg = $('#dlg-prompter');
  const el = id => $('#pr-' + id);
  el('text').textContent = text || '(اكتب نص الحديث الأول أو اضغط «جلب الحديث»)';
  el('size').value = load('prompterSize', 38);
  el('text').style.fontSize = el('size').value + 'px';
  el('size').oninput = () => { el('text').style.fontSize = el('size').value + 'px'; save('prompterSize', Number(el('size').value)); };

  let rec = null, result = null, timer = null, cancelled = false;
  const setStatus = (msg, cls = '') => { el('status').textContent = msg; el('status').className = 'pr-status ' + cls; };
  const show = (...ids) => { for (const id of ['start', 'stop', 'redo', 'use']) el(id).hidden = !ids.includes(id); };
  const reset = () => {
    result = null;
    el('audio').hidden = true;
    el('audio').removeAttribute('src');
    setStatus('جاهز. اضغط «ابدأ التسجيل» واقرا النص بهدوء.');
    show('start');
  };
  reset();

  const start = async () => {
    cancelled = false;
    show();
    for (const n of ['٣', '٢', '١']) {
      setStatus(n, 'count');
      await new Promise(r => setTimeout(r, 800));
      if (cancelled) return;
    }
    try {
      rec = await startRecording();
    } catch (e) {
      setStatus(micError(e), 'rec');
      show('start');
      return;
    }
    const t0 = Date.now();
    const tick = () => setStatus(`● بيسجّل… ${((Date.now() - t0) / 1000).toFixed(0)} ث ${rec ? micBar(rec.level()) : ''}`, 'rec');
    tick();
    timer = setInterval(tick, 500);
    el('text').scrollTop = 0;
    show('stop');
  };

  const stopRec = async () => {
    clearInterval(timer);
    if (!rec) return;
    setStatus('بيجهز التسجيل…');
    let { buffer, peak, label } = await rec.stop();
    rec = null;
    if (peak < SILENT_PEAK) { setStatus('⚠️ ' + silentMsg(label), 'rec'); show('start'); return; }
    if (el('trim').checked) buffer = trimSilence(buffer);
    const blob = bufferToWavBlob(buffer);
    result = { buffer, blob };
    el('audio').src = URL.createObjectURL(blob);
    el('audio').hidden = false;
    setStatus(`تم ✔ (${buffer.duration.toFixed(1)} ث). اسمع التسجيل، ولو تمام اضغط «استخدم».`);
    show('redo', 'use');
  };

  return new Promise(resolve => {
    const finish = val => {
      cancelled = true;
      clearInterval(timer);
      if (rec) { rec.stop().catch(() => {}); rec = null; }
      el('audio').pause();
      dlg.close();
      resolve(val);
    };
    el('start').onclick = start;
    el('stop').onclick = stopRec;
    el('redo').onclick = () => { reset(); start(); };
    el('use').onclick = () => finish(result);
    el('close').onclick = () => finish(null);
    dlg.oncancel = e => { e.preventDefault(); finish(null); };
    dlg.showModal();
  });
}

// ===== البحث في القرآن =====
function setupAyahSearch() {
  const input = $('#ayah-search'), box = $('#ayah-results');
  let t = null;
  input.oninput = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const res = Q.search(input.value, 40);
      if (!input.value.trim()) { box.hidden = true; return; }
      box.hidden = false;
      box.innerHTML = res.length ? '' : '<div class="result">مفيش نتايج</div>';
      for (const r of res) {
        const d = document.createElement('div');
        d.className = 'result';
        d.innerHTML = `<div class="ref"></div><div class="txt"></div>`;
        d.querySelector('.ref').textContent = `سورة ${Q.surah(r.s).ar} • الآية ${Q.arabicNum(r.a)} — اضغط للإضافة`;
        d.querySelector('.txt').textContent = Q.ayahText(r.s, r.a);
        d.onclick = () => {
          state.blocks.push(newQuranBlock(r.s, r.a, r.a));
          box.hidden = true;
          input.value = '';
          renderBlocks();
        };
        box.appendChild(d);
      }
    }, 250);
  };
}

// ===== القراء =====
function renderReciters() {
  const sel = $('#reciter');
  const st = state.style;
  const favs = state.favorites;
  const list = state.showAll ? RECITERS : RECITERS.filter(r => r.featured || favs.includes(r.id) || r.id === st.reciter);
  const sorted = [...list].sort((a, b) => (favs.includes(b.id) - favs.includes(a.id)));
  // ⏱️ = توقيت دقيق لكل كلمة (للظهور كلمة كلمة / التظليل)
  const timed = r => WT.alignFolder(r) || r.qurancom;
  let html = sorted.map(r => `<option value="${r.id}">${favs.includes(r.id) ? '★ ' : ''}${r.name}${timed(r) ? ' ⏱️' : ''}</option>`).join('');
  if (st.reciter.startsWith('custom:')) html = `<option value="${st.reciter}">${findReciter(st.reciter).name}</option>` + html;
  // 📥 قرّاء mp3quran.net: كلهم في نفس القايمة (المفضّل منهم فوق مع الباقي)
  const mqOpt = r => `<option value="${r.id}">${favs.includes(r.id) ? '★ ' : ''}${escapeHtml(r.name)}${r.mq.surahs ? ` — ${Q.arabicNum(r.mq.surahs.length)} سورة` : ''}${r.mq.timed ? '' : ' — من غير توقيت'}</option>`;
  const q = plainName($('#reciter-q').value), hit = r => !q || plainName(r.name).includes(q);
  const known = r => r.id === st.reciter || hit(r);
  if (q) html = RECITERS.filter(known).map(r => `<option value="${r.id}">${favs.includes(r.id) ? '★ ' : ''}${r.name}${timed(r) ? ' ⏱️' : ''}</option>`).join('');
  const mqFav = MQ_RECITERS.filter(r => favs.includes(r.id) && hit(r)), mq = MQ_RECITERS.filter(r => !favs.includes(r.id) && known(r));
  if (isMq(st.reciter) && !MQ_RECITERS.some(r => r.id === st.reciter)) html = `<option value="${st.reciter}">⏳ ${findReciter(st.reciter).name}</option>` + html;
  html = mqFav.map(mqOpt).join('') + html;
  if (mq.length) html += `<optgroup label="📥 من mp3quran.net (${Q.arabicNum(mq.length)} تلاوة)">${mq.map(mqOpt).join('')}</optgroup>`;
  $('#reciter-n').textContent = q ? (mqFav.length + mq.length + RECITERS.filter(hit).length ? '' : 'مفيش قارئ بالاسم ده') : '';
  reciterNote();
  sel.innerHTML = html;
  sel.value = st.reciter;
  $('#fav').textContent = favs.includes(st.reciter) ? '★' : '☆';
  $('#fav').classList.toggle('active', favs.includes(st.reciter));
}

const plainName = s => String(s || '').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/عبد\s+/g, 'عبد').replace(/\s+/g, ' ').trim();

// سطر تحت القايمة لقارئ من mp3quran: ليه توقيت ولا لأ، ورواية إيه، والسور الناقصة في كروتك
function reciterNote() {
  const r = findReciter(state.style.reciter), el = $('#reciter-note');
  $('#reciter-fix').hidden = !r.mq;
  if (!r.mq?.server) { el.textContent = ''; return; }
  const miss = [...new Set(state.blocks.filter(b => b.type === 'quran' && !b.rec && !MQ.hasSurah(r, b.surah)).map(b => Q.surah(b.surah).ar))];
  el.textContent = [
    miss.length ? `⚠️ مالوش تسجيل لسورة ${miss.join('، ')} — اختار قارئ تاني للكروت دي.` : '',
    r.mq.timed ? '✅ ليه توقيت آيات جاهز، فكل آية بتنزل لوحدها.' : 'ℹ️ مالوش توقيت جاهز: البرنامج بيحمّل السورة ويدوّر على الآيات بنفسه، فاسمعها قبل التصدير.',
    r.mq.hafs ? '' : '⚠️ دي مش رواية حفص، والنص على الشاشة برواية حفص — فيه كلمات بتتقري مختلف، وترقيم الآيات ممكن يختلف. اكتب الرواية في الوصف.',
  ].filter(Boolean).join(' ');
}

function setupReciters() {
  if (!MQ.savedList() && isMq(state.style.reciter)) $('#reciter-note').textContent = '⏳ بيجيب قايمة القرّاء…';
  renderReciters();
  MQ.loadList().then(() => { renderReciters(); refreshPreview(); })
    .catch(e => { if (!MQ_RECITERS.length) $('#reciter-note').textContent = '⚠️ قايمة mp3quran ماجتش: ' + e.message; });
  $('#reciter-q').oninput = () => renderReciters();
  // «اظبطها بإيدك»: نفس القارئ، بس السورة كاملة في كارت الآيات والتايم لاين
  $('#reciter-fix').onclick = () => {
    const r = findReciter(state.style.reciter), b = state.blocks[previewSegs[state.segIndex]?.bi], c = b?.type === 'quran' ? b : state.blocks.find(x => x.type === 'quran');
    if (!c) { status('ضيف كارت آيات الأول.'); return; }
    mqWant = r.mq?.id || null;
    blocksEl.children[state.blocks.indexOf(c)]?.querySelector('[data-act=mp3q]')?.click();
  };
  $('#reciter').onchange = () => {
    state.style.reciter = $('#reciter').value;
    renderReciters(); persist(); refreshPreview();
    // نص المصحف في البرنامج برواية حفص — مع تلاوة ورش فيه كلمات بتتقري مختلف عن المكتوب
    if (findReciter(state.style.reciter).everyayah?.startsWith('warsh/')) status('ℹ️ القارئ ده برواية ورش، والنص اللي على الشاشة برواية حفص — فيه كلمات بتتقري مختلف عن المكتوب (زي «ملك يوم الدين»). اكتب «برواية ورش» في الوصف.');
  };
  $('#show-all-reciters').onchange = () => { state.showAll = $('#show-all-reciters').checked; renderReciters(); };
  $('#fav').onclick = () => {
    const id = state.style.reciter;
    state.favorites = state.favorites.includes(id) ? state.favorites.filter(x => x !== id) : [...state.favorites, id];
    save('favorites', state.favorites);
    renderReciters();
  };
  $('#use-custom').onclick = () => {
    const folder = $('#custom-folder').value.trim().replace(/^\/+|\/+$/g, '');
    if (!folder) return;
    state.style.reciter = customReciter(folder).id;
    renderReciters(); persist(); refreshPreview();
  };
  let sample = null;
  $('#reciter').onfocus = reciterNote; // السورة ممكن تكون اتغيّرت من الكارت
  $('#test-reciter').onclick = async () => {
    if (sample) { sample.pause(); sample = null; return; }
    const r = findReciter(state.style.reciter);
    const b = state.blocks.find(x => x.type === 'quran') || newQuranBlock(1, 1, 1);
    let urls = ayahAudioUrls(r, b.surah, b.from, Q.globalAyah(b.surah, b.from));
    const p = sample = new Audio();
    if (r.mq) {
      status(`⏳ بيجيب عينة بصوت ${r.name}…`);
      try { urls = await MQ.playable(urls); status(''); } catch (e) { if (sample === p) sample = null; showError(e); return; }
      if (sample !== p) return;
    }
    sample.src = urls[0];
    sample.onended = () => { sample = null; };
    sample.play().catch(() => {
      showError(new Error('العينة مش شغالة للقارئ ده. ممكن الفولدر غلط أو الموقع واقف.'));
      sample = null;
    });
  };
}

// ===== 🖼️ لوحة للتلفزيون + ⏩ النسخة الطويلة =====
const fmtLong = secs => {
  const m = Math.round(secs / 60);
  return m >= 60 ? `${Math.floor(m / 60)} ساعة${m % 60 ? ` و${m % 60} دقيقة` : ''}` : `${m} دقيقة`;
};

function renderLong() {
  $('#long-wrap').hidden = !state.style.loop;
  const info = loopReady();
  const mins = Number($('#long-mins').value) || 60;
  $('#long-info').textContent = info
    ? `✅ جاهز: مقطع Loop مدته ${fmtDur(info.secs)} (${info.W}×${info.H}). نسخة ${fmtLong(mins * 60)} هتبقى حوالي ${(info.bytes * (mins * 60 / info.secs) / 1e9).toFixed(1)} جيجا، وبتتعمل في ثواني من غير تحويل تاني (نفس الجودة).`
    : 'صدّر «🎬 فيديو MP4» الأول (والـ 🔁 Loop شغال)، وبعدها النسخة الطويلة بتتعمل منه في ثواني: نفس الإطارات بتتكرر من غير تحويل تاني، فالجودة هي هي. محتاج Chrome أو Edge على الكمبيوتر (الملف بيتكتب على الهارد على طول).';
}

// قالب «لوحة» جاهز: بنغيّر الشكل بس (المحتوى والقارئ والخلفيات زي ما هم)
const PAINT_PRESET = {
  aspect: '16:9', bgType: 'gradient', color1: '#f6f0e4', color2: '#e7dbc6', dim: 0,
  textColor: '#2b211a', subColor: '#5b4a37', accent: '#a8781e', textSize: 92, textFx: '', textAnim: '', textZone: '', textInk: '',
  ayahLayout: 'all', script: 'uthmani', countViz: '', safeUI: true, hideText: false, countTheme: 'gold', countRim: 'none', countInk: '', countAlpha: 0, countTick: true, countSound: 'wood', countNext: 'whoosh', wordMode: 'full', wordStyle: '', wordSync: 0, keyGlow: '', showLabel: true, showFooter: false, showTranslation: false, waveform: false,
  frame: 'mirror', wall: '#0e0e0e', pattern: 'stars', kenBurns: 'slow', loop: true,
  look: '', light: '', cardTrans: '', bumper: '', subCard: '', intro: '', handleOpacity: 0.45,
};
// نفس اللوحة بس الصور اللي رفعتها جوه البرواز
const PAINT_MEDIA = { bgType: 'media', dim: 0.15, textColor: '#ffffff', subColor: '#e9e4da', accent: '#f4d58d', textInk: 'auto' };

// وصف «لوحة للتلفزيون» بيشتغل بس لو العلامة متعلّمة والفيديو لسه فعلًا لوحة (برواز أو Loop)
const tvOn = st => !!st.tvPublish && !!(st.frame || st.loop);
function setupPainting() {
  $('#long-mins').onchange = renderLong;
  $('#paint-preset').onclick = () => {
    const media = state.mediaList.length > 0 && confirm('عندك خلفيات (صور/فيديو) — تحطها جوه البرواز؟\n\nموافق = الصور جوه البرواز\nإلغاء = خلفية عاجي بزخرفة');
    // نحفظ الشكل الحالي الأول عشان «↩️ رجّع شكلي» يرجّعه
    if (!state.style.frame) save('stylePrePaint', { ...state.style });
    Object.assign(state.style, PAINT_PRESET, media ? PAINT_MEDIA : {});
    $('#paint-undo').hidden = false;
    state.style.tvPublish = true; $('#pub-tvart').checked = true;
    // اللوحة على شاشة تليفزيون كبيرة: أعلى جودة (4K، ولو الجهاز مش بيدعمه بيرجع 1080p لوحده)
    state.style.quality = '2160'; $('#quality').value = '2160';
    // اللوحة غالبًا صامتة (الكلام على الشاشة بيفضل) — والمدة من «المدة (ث)» جنبها
    if (!$('#silent').checked) { $('#silent').checked = true; $('#silent').dispatchEvent(new Event('change')); }
    applyStyleToInputs(); persist(); renderLong(); scheduleDuration(); refreshPreview();
    status('✨ اتجهزت اللوحة: 16:9، برواز دهبي، حركة هادية، Loop. صدّر MP4 قصير (دقيقة مثلًا) وبعدين «⏩ نسخة طويلة» من «⬇️ التصدير».');
    // مفيش خلفيات: نعرض نجيب منظر طبيعي (صورة أو فيديو) يتحط جوه البرواز
    if (!state.mediaList.length && confirm('تحب تختار منظر طبيعي (صورة أو فيديو) يتحط جوه البرواز؟\n\nموافق = افتح مكتبة الصور والفيديوهات المجانية\nإلغاء = خليها خلفية عاجي')) openStock('nature landscape');
  };
  $('#paint-undo').hidden = !load('stylePrePaint', null);
  $('#pub-tvart').checked = tvOn(state.style);
  $('#pub-tvart').onchange = () => { state.style.tvPublish = $('#pub-tvart').checked; persist(); refreshPublish(true); };
  // شلت البرواز والـ Loop = مبقاش لوحة: نشيل وصف التلفزيون
  for (const id of ['frame', 'loop']) $('#' + id).addEventListener('input', () => {
    if (state.style.tvPublish && !state.style.frame && !state.style.loop) { state.style.tvPublish = false; $('#pub-tvart').checked = false; persist(); refreshPublish(true); }
  });
  $('#paint-undo').onclick = () => {
    const prev = load('stylePrePaint', null);
    if (!prev) return;
    state.style = { ...state.style, ...prev, frame: prev.frame || '' };
    state.style.tvPublish = false; $('#pub-tvart').checked = false; refreshPublish(true);
    applyStyleToInputs(); updateBgVisibility(); renderBgList(); persist(); renderLong(); scheduleDuration(); refreshPreview();
    status('↩️ رجع الشكل اللي كان قبل اللوحة (الخلفيات والألوان والخط والمقاس).');
  };
  $('#long-go').onclick = async () => {
    if (state.busy) return;
    const info = loopReady();
    if (!info) { showError(new Error('صدّر «🎬 فيديو MP4» الأول والـ 🔁 Loop شغال — النسخة الطويلة بتتعمل منه. (لو التصدير السريع مش مدعوم على جهازك، استخدم أداة tools/loop-long — شرحها في الـ README.)')); return; }
    if (!window.showSaveFilePicker) { showError(new Error('النسخة الطويلة محتاجة Chrome أو Edge على الكمبيوتر. على أي جهاز تاني استخدم أداة tools/loop-long (شرحها في الـ README).')); return; }
    const mins = Number($('#long-mins').value) || 60;
    // حجم الملف قبل ما نبدأ (الكروم بيرفض الكتابة لو الهارد مافيهوش مساحة)
    const gb = info.bytes * (mins * 60 / info.secs) / 1e9;
    // كروم بيحسب الكتابة على «حد التخزين» بتاعه (مرتبط بالمساحة الفاضية على الدرايف اللي كروم متسطّب عليه، غالبًا C:)
    try {
      const est = await navigator.storage?.estimate?.();
      const free = est ? (est.quota - est.usage) / 1e9 : Infinity;
      if (free < gb * 1.05) {
        const fit = Math.floor(free / (info.bytes / info.secs / 1e9) / 60 / 15) * 15;
        showError(new Error(`كروم سامح بحوالي ${free.toFixed(1)} جيجا بس، والنسخة دي محتاجة ${gb.toFixed(1)} جيجا. الحد ده بيتحسب من المساحة الفاضية على درايف C: (اللي كروم متسطّب عليه)، مش الدرايف اللي بتحفظ عليه — فاضي مساحة على C:، أو اختار مدة أقل${fit >= 15 ? ` (أقصى حاجة دلوقتي حوالي ${fit} دقيقة)` : ''}، أو جودة 1080p.`));
        return;
      }
    } catch { /* مش مدعوم — نكمّل */ }
    if (gb > 4 && !confirm(`النسخة دي (${fmtLong(mins * 60)}) هتبقى حوالي ${gb.toFixed(1)} جيجا.\nاتأكد إن الدرايف اللي هتحفظ عليه فيه مساحة فاضية أكتر من كده (يفضّل ${Math.ceil(gb * 1.2)} جيجا).\n\nنكمّل؟`)) return;
    let handle;
    try {
      handle = await window.showSaveFilePicker({ suggestedName: `${baseName()}_${mins}min.mp4`, types: [{ description: 'MP4', accept: { 'video/mp4': ['.mp4'] } }] });
    } catch { return; } // لغى الحفظ
    const w = await handle.createWritable();
    setBusy(true);
    try {
      const r = await exportLongLoop(mins * 60, w, p => status(`⏩ النسخة الطويلة (${fmtLong(mins * 60)})…`, p));
      status(`✅ النسخة الطويلة اتحفظت: ${fmtLong(r.secs)} (${r.reps} دورة). ارفعها على يوتيوب كفيديو عادي.`);
    } catch (e) {
      try { await w.abort(); } catch { /* اتقفل */ }
      if (e?.name === 'QuotaExceededError' || /quota|storage|space/i.test(e?.message || '')) {
        showError(new Error(`المساحة مش كفاية — النسخة دي محتاجة حوالي ${gb.toFixed(1)} جيجا. كروم بيحسبها على المساحة الفاضية في درايف C: (مش الدرايف اللي بتحفظ عليه)، ولو الدرايف اللي بتحفظ عليه فلاشة FAT32 مابتقبلش ملف أكبر من ٤ جيجا. الحل: فاضي مساحة على C:، أو اختار مدة أقل، أو 1080p.`));
      } else showError(e);
    } finally {
      setBusy(false);
    }
  };
  renderLong();
}

// ===== الشكل =====
let syncInk = () => {}, ctInk = () => {};
const STYLE_INPUTS = ['aspect', 'bgType', 'color1', 'color2', 'dim', 'textSize', 'labelScale', 'textColor', 'accent', 'subColor', 'gap', 'trimSilence', 'recFx', 'textFont', 'textFx', 'textAnim', 'textZone', 'textInk', 'safeUI', 'hideText', 'ayahLayout', 'script', 'countViz', 'countTheme', 'countRim', 'countAlpha', 'countTick', 'countSound', 'countNext', 'handleSize', 'handleOpacity', 'handleX', 'handleY', 'logoOn', 'logoPos', 'logoSize', 'logoOpacity', 'logoX', 'logoY', 'look', 'light', 'lightAmount', 'cardTrans', 'bumper', 'channelName', 'outroText', 'bumperSecs', 'subCard', 'subCardPos', 'shareCard', 'subCardWhen', 'subCardLead', 'wordMode', 'wordStyle', 'wordSync', 'keyGlow', 'handwrite', 'handFont', 'pen', 'inkColor', 'handInkwell', 'paper', 'intro', 'introSeconds', 'handle', 'handlePos', 'showLabel', 'showFooter', 'showTranslation', 'waveform', 'translation', 'bgSwitch', 'bgEvery', 'bgFade', 'frame', 'wall', 'pattern', 'kenBurns', 'loop', 'mask', 'maskBg', 'maskEdge', 'maskSize', 'hook', 'hookSecs', 'hookScale', 'hookText', 'handSheet', 'handSheetSize', 'handPace', 'player', 'playerY', 'playerLikes', 'plushColor', 'plushRim', 'goldWrite', 'smokePal', 'smokeSize', 'smokeRoam', 'depth3d', 'depthAmt', 'popout', 'popColor', 'popCut', 'velvet', 'vPile', 'vColor', 'vBg', 'vBgColor', 'vShape', 'vDeco', 'vDecoColor', 'vStitch', 'vSize', 'vY'];

function applyStyleToInputs() {
  const st = state.style;
  for (const k of STYLE_INPUTS) {
    const el = $('#' + k);
    if (el.type === 'checkbox') el.checked = !!st[k];
    else el.value = st[k];
  }
  $('#quality').value = st.quality || '1080';
  // 🖼️ علامة «لوحة للتلفزيون» في النشر بتمشي مع الشكل اللي اتحمّل (كانت بتفضل متعلّمة في الخفا)
  if ($('#pub-tvart')) $('#pub-tvart').checked = tvOn(st);
  document.querySelectorAll('.when-sublead').forEach(e => { e.hidden = st.subCardWhen === 'after'; });
  document.querySelectorAll('.when-sheet').forEach(e => { e.hidden = !st.handSheet; });
  document.querySelectorAll('.when-player').forEach(e => { e.hidden = !st.player; });
  document.querySelectorAll('.when-gold').forEach(e => { e.hidden = !st.goldWrite; });
  if (typeof syncDepthUI === 'function') syncDepthUI();
  document.querySelectorAll('.when-velvet').forEach(e => { e.hidden = !st.velvet; });
  document.querySelectorAll('.when-hooktext').forEach(e => { e.hidden = !isPsy(st.hook); });
  syncInk(st.countInk || '');
  updateBgVisibility();
  renderReciters();
  $('#bgEvery-wrap').hidden = st.bgSwitch === 'ayah';
  $('#bgEvery-lbl').textContent = st.bgSwitch === 'custom' ? 'المدة الافتراضية (ث)' : 'كل (ث)';
  loopNote();
  syncLbl();
}

function syncLbl() {
  const v = Number(state.style.wordSync) || 0;
  $('#wordSync-v').textContent = v === 0 ? 'مظبوط' : v > 0 ? `الكتابة متأخرة ${v.toFixed(2)} ث` : `الكتابة بدري ${(-v).toFixed(2)} ث`;
}

// 🔁 الـ Loop بيقفل المقدمة/الخاتمة/الافتتاحية/كارت الاشتراك من غير ما حد يحس — فبنقول ده جنبهم بوضوح، وزرار يقفل الـ Loop
function loopNote() {
  const st = state.style;
  $('#loop-note').hidden = !(st.loop && (st.bumper || (st.intro || '').trim() || st.subCard));
}

function updateBgVisibility() {
  const t = state.style.bgType;
  document.querySelectorAll('.when-gradient').forEach(e => { e.hidden = t !== 'gradient'; });
  document.querySelectorAll('.when-color').forEach(e => { e.hidden = t === 'media' || t === 'motion' || t === 'paper'; });
  document.querySelectorAll('.when-media').forEach(e => { e.hidden = t !== 'media'; });
  document.querySelectorAll('.when-motion').forEach(e => { e.hidden = t !== 'motion'; });
  document.querySelectorAll('.when-paper').forEach(e => { e.hidden = t !== 'paper'; });
  document.querySelectorAll('.when-hand').forEach(e => { e.hidden = !state.style.handwrite; });
  if (t === 'motion') { const mb = document.querySelector('.media-box'); if (mb) mb.hidden = true; return; }
  // أزرار إضافة صورة/فيديو (رفع، خلفيات مجانية، ذكاء اصطناعي) ظاهرة دايمًا — أول ما تضيف حاجة الخلفية بتتحول لصورة/فيديو
  const box = document.querySelector('.media-box');
  if (box && t !== 'media') {
    box.hidden = false;
    [...box.children].forEach((c, i) => { c.hidden = i > 0; });
    const n = state.mediaList.length;
    if (n) { let h = box.querySelector('.media-hint'); if (!h) { h = document.createElement('p'); h.className = 'hint media-hint'; box.firstElementChild.after(h); } h.hidden = false; h.textContent = `عندك ${Q.arabicNum(n)} خلفية محفوظة — اختار «الخلفية: صورة أو فيديو» فوق عشان ترجع.`; }
  } else if (box) [...box.children].forEach(c => { if (!c.classList.contains('media-hint')) c.hidden = false; else c.hidden = true; });
}

function setupStyle() {
  $('#aspect').innerHTML = Object.entries(ASPECTS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
  $('#translation').innerHTML = Q.TRANSLATIONS.map(t => `<option value="${t.code}">${t.name}</option>`).join('');
  const opts = o => Object.entries(o).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#textFont').innerHTML = opts(TEXT_FONTS);
  $('#textFx').innerHTML = opts(TEXT_FX);
  $('#player').innerHTML = opts(PLAYER_TONES);
  $('#goldWrite').innerHTML = opts(GOLD_MODES);
  $('#smokePal').innerHTML = Object.entries(SMOKE_PALETTES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('');
  $('#wordStyle').innerHTML = opts(WORD_STYLES);
  $('#textAnim').innerHTML = opts(TEXT_ANIM);
  $('#textZone').innerHTML = opts(ZONES); $('#textInk').innerHTML = opts(INKS);
  $('#handSheet').innerHTML = `<option value="">من غير ورقة (الكتابة على الخلفية نفسها)</option>` + Object.entries(HD.PAPERS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#handFont').innerHTML = opts(HD.HAND_FONTS); $('#pen').innerHTML = opts(HD.PENS); $('#inkColor').innerHTML = opts(HD.INK_COLORS); $('#paper').innerHTML = opts(HD.PAPERS);
  $('#paper-new').onclick = () => { state.style.paperSeed = (state.style.paperSeed || 7) + 1; persist(); refreshPreview(); };
  $('#countSound').innerHTML = $('#ct-sound').innerHTML = Object.entries(ZS.REP_SOUNDS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
  $('#countNext').innerHTML = $('#ct-next').innerHTML = Object.entries(ZS.NEXT_SOUNDS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
  for (const [sel, btn] of [['#countSound', '#countSound-play'], ['#countNext', '#countNext-play'], ['#ct-sound', '#ct-sound-play'], ['#ct-next', '#ct-next-play']]) $(btn).onclick = () => ZS.previewSound($(sel).value);
  // لون كتابة العجلة: قايمة ألوان + «لون من اختيارك»
  const inkUI = (sel, pick, onSet) => {
    const show = v => { const known = [...$(sel).options].some(o => o.value === v); $(sel).value = !v ? '' : known ? v : 'custom'; $(pick).hidden = $(sel).value !== 'custom'; if (v && !known) $(pick).value = v; };
    $(sel).onchange = () => { $(pick).hidden = $(sel).value !== 'custom'; onSet($(sel).value === 'custom' ? $(pick).value : $(sel).value); };
    $(pick).oninput = () => onSet($(pick).value);
    return show;
  };
  syncInk = inkUI('#countInkSel', '#countInkPick', v => { state.style.countInk = v; persist(); refreshPreview(); });
  ctInk = inkUI('#ct-ink', '#ct-ink-pick', () => {});
  syncInk(state.style.countInk || '');
  $('#countTheme').innerHTML = $('#ct-theme').innerHTML = Object.entries(WHEEL_THEMES).map(([k, t]) => `<option value="${k}">🎨 ${t.name}</option>`).join('');
  $('#mask').innerHTML = opts(MASKS); $('#maskBg').innerHTML = opts(MASK_BGS); $('#maskEdge').innerHTML = opts(MASK_EDGES); $('#hook').innerHTML = opts(HOOKS); $('#v-shuffle').onclick = () => setVelvet(VEL.randomVelvet(Date.now() % 100000)); $('#v-grid').onclick = velvetGrid; $('#depth3d').innerHTML = opts(DEPTH_MOVES); $('#popout').innerHTML = opts(POPOUTS); $('#vPile').innerHTML = opts(VEL.V_PILES); $('#vShape').innerHTML = opts(VEL.V_SHAPES); $('#vDeco').innerHTML = opts(VEL.V_DECOS); $('#vStitch').innerHTML = opts(VEL.V_STITCH); $('#vBg').innerHTML = opts(VEL.V_BGS); for (const id of ['vColor', 'vBgColor', 'vDecoColor']) $('#' + id).innerHTML = opts(VEL.V_COLOR_NAMES);
  $('#frame').innerHTML = opts(FRAMES); $('#kenBurns').innerHTML = opts(KEN_BURNS); $('#pattern').innerHTML = opts(PATTERNS);
  $('#subCardWhen').innerHTML = opts(BR.SUB_WHEN);
  for (const [id, o] of [['handlePos', BR.POSITIONS], ['logoPos', BR.POSITIONS], ['look', BR.LOOKS], ['light', BR.LIGHTS], ['cardTrans', BR.CARD_TRANS], ['bumper', BR.BUMPERS], ['subCard', BR.SUB_CARD], ['subCardPos', BR.SUB_POS]]) $('#' + id).innerHTML = opts(o);
  $('#recFx').innerHTML = Object.entries(REC_FX).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  applyStyleToInputs();
  for (const k of STYLE_INPUTS) {
    const el = $('#' + k);
    el.addEventListener('input', () => {
      const v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? Number(el.value) : el.value;
      state.style[k] = v;
      if (k === 'bgType') updateBgVisibility();
      if (k === 'subCardWhen') document.querySelectorAll('.when-sublead').forEach(e => { e.hidden = v === 'after'; });
      if (k === 'handSheet') document.querySelectorAll('.when-sheet').forEach(e => { e.hidden = !v; });
      if (k === 'goldWrite') document.querySelectorAll('.when-gold').forEach(e => { e.hidden = !v; });
      if (['depth3d', 'popout'].includes(k)) { syncDepthUI(); if (v) kickDepth(); }
      if (k === 'velvet' || VEL_KEYS.includes(k) || (k === 'aspect' && state.style.velvet)) applyVelvet(k === 'velvet', k);
      if (k === 'aspect') setupPlayerTpls(); // الصور الصغيرة للقوالب: طولي أو عريض
      if (k === 'aspect' && state.style.tplIdx != null && state.style.textZone === 'box') applyPlayerTpl(state.style.tplIdx); // 📺 قالب قطيفة: النسخة الطولية/العريضة على حسب المقاس
      if (k === 'player') { document.querySelectorAll('.when-player').forEach(e => { e.hidden = !v; }); if (v) scheduleDuration(); }
      if (k === 'textZone' && v === 'auto' && !state.style.textInk) { state.style.textInk = 'auto'; $('#textInk').value = 'auto'; }
      if (k === 'bgSwitch') { $('#bgEvery-wrap').hidden = v === 'ayah'; $('#bgEvery-lbl').textContent = v === 'custom' ? 'المدة الافتراضية (ث)' : 'كل (ث)'; }
      if (['bgSwitch', 'bgEvery'].includes(k)) renderBgList();
      if (k === 'loop') { renderLong(); scheduleDuration(); }
      if (k === 'wordSync') syncLbl();
      if (k === 'keyGlow') updateKeyUi();
      if (k === 'handwrite') {
        updateBgVisibility();
        if (v) {
          // الخطوط دي مش بتدعم علامات رسم المصحف ← إملائي حديث (نفس الكلمات)، وورق لو الخلفية لون
          if (state.style.script !== 'imlaei') { state.style.script = 'imlaei'; $('#script').value = 'imlaei'; Q.setScript('imlaei').then(() => { renderBlocks(true); refreshPreview(); }).catch(() => {}); }
          if (state.style.bgType === 'gradient' || state.style.bgType === 'color') { state.style.bgType = 'paper'; $('#bgType').value = 'paper'; updateBgVisibility(); }
          ensureFonts(state.style).then(() => refreshPreview());
        }
      }
      if (k === 'handFont') ensureFonts(state.style).then(() => refreshPreview());
      loopNote();
      persist();
      if (k === 'textFont') ensureFonts(state.style).then(() => refreshPreview());
      if (k === 'script') Q.setScript(v).then(() => { renderBlocks(true); refreshPreview(); }).catch(() => status('⚠️ ملف الكتابة الإملائية ما اتحمّلش — جرّب تاني'));
      refreshPreview();
    });
  }
  $('#quality').onchange = () => { state.style.quality = $('#quality').value; persist(); };
  // 🎨 اللوجو: بيتصغّر لـ 600 بكسل ويتحفظ مع الشكل (صورة PNG)
  const brandUi = () => {
    document.querySelectorAll('.handle-xy').forEach(e => { e.hidden = state.style.handlePos !== 'custom'; });
    document.querySelectorAll('.logo-xy').forEach(e => { e.hidden = state.style.logoPos !== 'custom'; });
    $('#logo-prev').hidden = !state.style.logoData;
    if (state.style.logoData) $('#logo-prev').src = state.style.logoData;
    $('#logo-clear').hidden = !state.style.logoData;
  };
  ['handlePos', 'logoPos'].forEach(id => $('#' + id).addEventListener('input', brandUi));
  $('#sub-preview').onclick = previewSubCard;
  $('#hook-preview').onclick = previewHook;
  // اختيار هوك من القايمة بيعرضه على طول
  $('#hook').addEventListener('change', () => { if (state.style.hook) setTimeout(previewHook, 50); });
  $('#mask-png').onclick = async () => {
    if (!state.style.mask) { status('اختار شكل الماسك الأول.'); return; }
    const [w, h] = state.style.aspect === '16:9' ? [1920, 1080] : state.style.aspect === '1:1' ? [1080, 1080] : state.style.aspect === '4:5' ? [1080, 1350] : [1080, 1920];
    const blob = await maskPng(w, h, state.style);
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `mask-${state.style.mask}-${w}x${h}.png` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  // ⏱ مزامنة الكلام: زراير ±0.1 ث + صفر
  document.querySelectorAll('[data-wsync]').forEach(bt => bt.onclick = () => {
    const d = bt.dataset.wsync, el = $('#wordSync');
    const v = d === '0' ? 0 : Math.round((Number(state.style.wordSync || 0) + Number(d)) * 100) / 100;
    state.style.wordSync = Math.max(-1, Math.min(1, v)); el.value = state.style.wordSync;
    syncLbl(); persist(); refreshPreview();
  });
  $('#loop-off').onclick = () => {
    state.style.loop = false; $('#loop').checked = false;
    if (!state.style.bumper) { state.style.bumper = 'both'; $('#bumper').value = 'both'; }
    renderLong(); scheduleDuration(); loopNote(); persist(); refreshPreview();
    status('✅ الـ Loop اتقفل — المقدمة والخاتمة هيظهروا في الفيديو');
  };
  $('#logo-file').onchange = () => {
    const f = $('#logo-file').files[0];
    $('#logo-file').value = '';
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      state.style.logoData = c.toDataURL('image/png');
      state.style.logoOn = true;
      $('#logoOn').checked = true;
      persist();
      brandUi();
      BR.ensureLogo(state.style).then(() => refreshPreview());
      status('✅ اللوجو اتضاف — ظبط مكانه وحجمه من الخانات اللي تحته');
    };
    img.onerror = () => showError(new Error('الملف ده مش صورة مدعومة'));
    img.src = URL.createObjectURL(f);
  };
  // 🤍 اللوجو الموحّد (assets/brand): العلامة لوحدها — الفاتحة على الخلفيات الفاتحة (ورق/ألوان فاتحة)
  $('#logo-brand').onclick = async () => {
    const lightBg = state.style.bgType === 'paper' || (state.style.bgType !== 'media' && state.style.bgType !== 'motion' && /^#?([c-f][0-9a-f]){3}/i.test(state.style.color1 || ''));
    const f = lightBg ? 'mark-light' : 'mark';
    try {
      const blob = await (await fetch(`assets/brand/${f}.png`)).blob();
      state.style.logoData = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
      state.style.logoOn = true; $('#logoOn').checked = true;
      persist(); brandUi();
      BR.ensureLogo(state.style).then(() => refreshPreview());
      status(`✅ اتحط اللوجو الموحّد${lightBg ? ' (نسخة الخلفيات الفاتحة)' : ''} — ظبط مكانه وحجمه من تحت.`);
    } catch (e) { showError(new Error('مقدرتش أحمّل اللوجو: ' + (e.message || e))); }
  };
  $('#logo-clear').onclick = () => { state.style.logoData = ''; state.style.logoOn = false; $('#logoOn').checked = false; persist(); brandUi(); refreshPreview(); };
  brandUi();
  BR.ensureLogo(state.style).then(() => refreshPreview());
  $('#silent').onchange = () => { $('#silent-dur-wrap').hidden = !$('#silent').checked; };
  setupPainting();

  // الرفع بيضيف للقايمة (مش بيمسح اللي قبله) — والمسح من ✕ أو «امسح كل الخلفيات»
  $('#bg-file').onchange = () => {
    for (const f of $('#bg-file').files) setMedia(f, true);
    $('#bg-file').value = '';
  };
  $('#bg-shuffle').onclick = () => {
    const list = state.mediaList;
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    state.media = list[0];
    persistMedia(); renderBgList(); refreshPreview();
  };
  $('#bg-reverse').onclick = () => { state.mediaList.reverse(); state.media = state.mediaList[0]; persistMedia(); renderBgList(); refreshPreview(); };
  $('#bg-clear').onclick = () => {
    if (!confirm(`تمسح الـ ${Q.arabicNum(state.mediaList.length)} خلفيات؟`)) return;
    for (const m of state.mediaList) URL.revokeObjectURL(m.url);
    state.mediaList = []; state.media = null;
    persistMedia(); renderBgList(); refreshPreview();
  };
  $('#bg-add').onchange = () => {
    for (const f of $('#bg-add').files) setMedia(f, true);
    $('#bg-add').value = '';
  };


  $('#ambient-file').onchange = async () => {
    const file = $('#ambient-file').files[0];
    if (!file) return;
    try {
      setAmbient(file.name, await decode(await file.arrayBuffer()));
    } catch {
      showError(new Error('الملف ده مش ملف صوت مدعوم'));
    }
  };
  $('#ambient-vol').oninput = () => { state.ambientVolume = Number($('#ambient-vol').value); };
  setupSoundSearch();
}

// صورة مصغرة لفيديو: من جوه الفيديو (مش أول فريم، لأنه غالبًا أسود)، ولو طلعت سودا نجرب نص الفيديو
async function videoThumb(url) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  const once = (ev, ms = 8000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error('timeout')), ms);
    v.addEventListener(ev, () => { clearTimeout(to); res(); }, { once: true });
  });
  try {
    await once('loadedmetadata');
    const c = document.createElement('canvas'); c.width = 68; c.height = 108;
    const x = c.getContext('2d', { willReadFrequently: true });
    const d = v.duration || 2;
    for (const t of [Math.min(1, d * 0.15), d * 0.5, d * 0.8]) {
      v.currentTime = t;
      await once('seeked');
      const k = Math.max(68 / v.videoWidth, 108 / v.videoHeight);
      x.drawImage(v, (68 - v.videoWidth * k) / 2, (108 - v.videoHeight * k) / 2, v.videoWidth * k, v.videoHeight * k);
      const px = x.getImageData(0, 0, 68, 108).data;
      let sum = 0;
      for (let i = 0; i < px.length; i += 16) sum += px[i] + px[i + 1] + px[i + 2];
      if (sum / (px.length / 16) > 30) break; // مش سودا
    }
    return c.toDataURL('image/jpeg', 0.75);
  } catch {
    return null;
  } finally {
    v.removeAttribute('src'); v.load();
  }
}

function makeMediaItem(file) {
  const url = URL.createObjectURL(file);
  const isVideo = file.type.startsWith('video/');
  const el = isVideo ? document.createElement('video') : new Image();
  const item = { id: uid(), kind: isVideo ? 'video' : 'image', file, el, url, thumb: isVideo ? null : url };
  if (isVideo) {
    el.muted = true; el.loop = true; el.playsInline = true;
    el.onloadeddata = () => { el.play().catch(() => {}); refreshPreview(); };
    el.onloadedmetadata = () => renderBgList(); // عشان طول الفيديو يبان جنبه
    videoThumb(url).then(t => {
      if (t) { item.thumb = t; renderBgList(); return; }
      // لو المتصفح رفض يقدّم الفيديو: ناخد لقطة من الفيديو اللي شغال في المعاينة
      setTimeout(() => {
        try {
          const c = document.createElement('canvas'); c.width = 68; c.height = 108;
          const k = Math.max(68 / el.videoWidth, 108 / el.videoHeight);
          c.getContext('2d').drawImage(el, (68 - el.videoWidth * k) / 2, (108 - el.videoHeight * k) / 2, el.videoWidth * k, el.videoHeight * k);
          item.thumb = c.toDataURL('image/jpeg', 0.75); renderBgList();
        } catch { /* هيفضل 🎞️ */ }
      }, 1500);
    });
  } else {
    el.onload = () => { refreshPreview(); };
  }
  el.src = url;
  return item;
}

// طول فيديو الخلفية بالثواني (تسجيل الشاشة طوله متسجّل على الملف نفسه)، وصفر لو لسه مش معروف
const bgClipSecs = m => (m.kind !== 'video' ? 0 : Number(m.file.secs) || (Number.isFinite(m.el.duration) ? m.el.duration : 0));
const persistMedia = () => saveMediaList(state.mediaList);

// ===== ⭐ خلفياتي المحفوظة (IndexedDB) =====
function bgThumb(m) {
  try {
    const el = m.el, iw = el.naturalWidth || el.videoWidth, ih = el.naturalHeight || el.videoHeight;
    if (!iw || !ih) return m.thumb || '';
    const c = document.createElement('canvas'); c.width = 108; c.height = 192;
    const k = Math.max(108 / iw, 192 / ih);
    c.getContext('2d').drawImage(el, (108 - iw * k) / 2, (192 - ih * k) / 2, iw * k, ih * k);
    return c.toDataURL('image/jpeg', 0.8);
  } catch { return m.thumb || ''; }
}
async function saveBgToLibrary(m) {
  if (!m?.file) return;
  const have = await listSavedBgs();
  if (have.some(x => x.name === m.file.name && x.blob?.size === m.file.size)) { status('⭐ الخلفية دي محفوظة قبل كده في «خلفياتي».'); return; }
  try {
    await addSavedBg(m.file, bgThumb(m));
    status(`⭐ اتحفظت في «خلفياتي» — هتلاقيها تحت قايمة الخلفيات في أي وقت.`);
    renderSavedBgs();
  } catch (e) { showError(new Error('ماقدرتش أحفظها (ممكن مساحة المتصفح خلصت): ' + (e.message || e))); }
}
async function renderSavedBgs() {
  const box = $('#saved-bgs'); if (!box) return;
  const items = await listSavedBgs();
  $('#saved-count').textContent = items.length ? `(${Q.arabicNum(items.length)})` : '';
  $('#saved-cur').hidden = !state.mediaList.length;
  box.innerHTML = '';
  for (const it of items) {
    const d = document.createElement('div'); d.className = 'saved-item'; d.title = `${it.name} — دوس عشان تبقى الخلفية`;
    d.innerHTML = `${it.thumb ? `<img alt="" src="${it.thumb}">` : '<div style="display:grid;place-items:center;height:100%">🖼️</div>'}${it.type.startsWith('video') ? '<span class="vid">🎞️</span>' : ''}<button class="del" type="button" title="شيلها من خلفياتي">✕</button><button class="add" type="button" title="ضيفها جنب الخلفيات الموجودة">＋</button>`;
    const file = () => new File([it.blob], it.name, { type: it.type });
    d.onclick = e => {
      if (e.target.closest('.del')) { if (confirm('تشيل الخلفية دي من «خلفياتي»؟')) deleteSavedBg(it.id).then(renderSavedBgs); return; }
      setMedia(file(), !!e.target.closest('.add'));
      status(e.target.closest('.add') ? '＋ اتضافت جنب الخلفيات.' : '✅ بقت الخلفية.');
    };
    box.appendChild(d);
  }
}

// append = true: ضيفها جنب الخلفيات الموجودة بدل ما تستبدلهم
function setMedia(file, append = false, secs = null) {
  if (state.style) state.style.tplIdx = null; // خلفية تانية: مش قالب قطيفة
  const item = makeMediaItem(file);
  if (secs != null) item.secs = secs;
  if (append && state.mediaList.length) state.mediaList.push(item);
  else {
    for (const m of state.mediaList) URL.revokeObjectURL(m.url);
    state.mediaList = [item];
  }
  state.media = state.mediaList[0];
  // لوحة التلفزيون كانت على خلفية عاجي (كلام غامق): أول ما يتحط منظر، الكلام يبقى فاتح ويتظبط لوحده
  if (state.style.frame && state.style.bgType !== 'media' && state.style.textColor === PAINT_PRESET.textColor) Object.assign(state.style, PAINT_MEDIA), applyStyleToInputs();
  state.style.bgType = 'media';
  $('#bgType').value = 'media';
  updateBgVisibility();
  renderBgList();
  persist();
  persistMedia();
  refreshPreview();
}

let bgDragging = false; // وقت السحب ماينفعش القايمة تترسم من جديد (حساب المدة بيرسمها لوحده)
function renderBgList() {
  if (bgDragging) return;
  renderCardLooks();
  const list = state.mediaList;
  const ol = $('#bg-list');
  ol.innerHTML = '';
  $('#bg-name').hidden = list.length > 0;
  if ($('#saved-cur')) $('#saved-cur').hidden = !list.length;
  $('#bg-switch-row').hidden = list.length < 2;
  $('#bg-list-actions').hidden = list.length < 2;
  if (!list.length) $('#bg-name').textContent = 'مفيش خلفية مختارة — ارفع صورة/فيديو أو اختار من الخلفيات المجانية';
  const custom = state.style.bgSwitch === 'custom';
  const tm = $('#bg-timing');
  tm.hidden = list.length < 2;
  // خلفية واحدة: مفيش تبديل يتحدد — بنقول طولها وهتتكرر كام مرة
  const one = list.length === 1 ? bgClipSecs(list[0]) : 0;
  if (one) {
    tm.hidden = false;
    const times = durCache ? durCache.duration / one : 0;
    tm.textContent = `⏱ طول فيديو الخلفية ${fmtDur(one)}`
      + (durCache ? ` — والفيديو بتاعك ${fmtDur(durCache.duration)}، ${times > 1.05 ? `فالخلفية هتتعاد ${Q.arabicNum(Math.ceil(times - 0.05))} مرات` : 'فهتظهر مرة واحدة'}` : '')
      + '. لتحديد مدة لكل خلفية ضيف خلفيتين أو أكتر.';
  }
  let sched = null;
  if (list.length > 1 && durCache) sched = bgSchedule(durCache.segs, durCache.duration, list.length, state.style, list.map(m => m.secs));
  if (list.length > 1) {
    if (custom) {
      const def = Number(state.style.bgEvery) || 6;
      const sum = list.reduce((a, m) => a + (Number(m.secs) || def), 0);
      tm.textContent = durCache
        ? `مجموع الخلفيات ${fmtDur(sum)} — الفيديو ${fmtDur(durCache.duration)}${sum < durCache.duration - 0.5 ? ' (هترجع تلف من الأول)' : sum > durCache.duration + 0.5 ? ' (اللي بعد آخر الفيديو مش هيظهر)' : ' ✅ مظبوط'}`
        : `مجموع الخلفيات ${fmtDur(sum)}`;
    } else tm.textContent = durCache ? `الفيديو ${fmtDur(durCache.duration)} — التوقيت جنب كل خلفية` : '';
    if (!durCache) tm.textContent += ($('#dur-total')?.textContent || '').includes('؟') ? ' — ⚠️ مش قادر أحسب مدة التلاوة دلوقتي، فالتوقيت جنب الخلفيات مش هيظهر (اتأكد إن الصوت بيشتغل في المعاينة)' : ' — ⏱ التوقيت هيظهر بعد ما المدة تتحسب…';
  }
  if (!list.length) return;
  list.forEach((m, i) => {
    const li = document.createElement('li');
    li.className = 'bg-item';
    // ⠿ اسحب وحط: بالماوس أو بالصباع (pointer events عشان يشتغل على الموبايل كمان)
    if (list.length > 1) {
      const h = document.createElement('span');
      h.className = 'bg-drag';
      h.textContent = '⠿';
      h.title = 'اسحبها لفوق أو لتحت';
      h.onpointerdown = e => {
        e.preventDefault();
        ol.querySelectorAll('.bg-peek').forEach(x => x.remove());
        bgDragging = true;
        li.classList.add('dragging');
        // خط بيوضح هتنزل فين (العنصر نفسه مابيتحركش لحد ما تسيب، عشان السحب مايتقطعش)
        const mark = document.createElement('li');
        mark.className = 'bg-drop';
        let to = i;
        const move = ev => {
          const items = [...ol.querySelectorAll('.bg-item')];
          let k = items.findIndex(it => ev.clientY < it.getBoundingClientRect().top + it.offsetHeight / 2);
          if (k < 0) k = items.length;
          if (k < items.length) ol.insertBefore(mark, items[k]); else ol.appendChild(mark);
          to = k > i ? k - 1 : k;
          if (ev.clientY < 70) scrollBy(0, -14); else if (ev.clientY > innerHeight - 70) scrollBy(0, 14);
        };
        const end = () => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', end);
          removeEventListener('pointercancel', end);
          mark.remove();
          li.classList.remove('dragging');
          bgDragging = false;
          moveBg(i, to);
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', end);
        addEventListener('pointercancel', end);
      };
      li.appendChild(h);
    }
    let th;
    if (m.thumb) { th = document.createElement('img'); th.src = m.thumb; th.className = 'bg-thumb'; th.alt = ''; }
    else { th = document.createElement('span'); th.className = 'bg-thumb-ph'; th.textContent = m.kind === 'video' ? '🎞️' : '🖼️'; }
    th.title = 'اضغط تشوف الخلفية دي';
    th.style.cursor = 'pointer';
    th.onclick = () => {
      const open = ol.querySelector(`.bg-peek[data-id="${m.id}"]`);
      ol.querySelectorAll('.bg-peek').forEach(x => x.remove());
      if (open) return;
      const pk = document.createElement('li');
      pk.className = 'bg-peek'; pk.dataset.id = m.id;
      const media = m.kind === 'video' ? Object.assign(document.createElement('video'), { muted: true, loop: true, autoplay: true, playsInline: true, controls: true }) : document.createElement('img');
      media.src = m.url;
      pk.appendChild(media);
      li.after(pk);
    };
    li.appendChild(th);
    const name = document.createElement('span');
    name.className = 'bg-title';
    name.textContent = `${Q.arabicNum(i + 1)}. ${m.kind === 'video' ? '🎞️' : '🖼️'} ${m.file.name}`;
    name.title = `${m.file.name} (${(m.file.size / 1048576).toFixed(1)} MB)`;
    // الاسم وتحته طول الفيديو ومواعيده، عشان الأزرار كلها تفضل جنب بعض في نفس السطر
    const info = document.createElement('div');
    info.className = 'grow bg-info';
    info.appendChild(name);
    li.appendChild(info);
    const mk = (txt, title, fn, dis, to = li) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn icon'; b.textContent = txt; b.title = title; b.disabled = !!dis; b.onclick = fn; to.appendChild(b); };
    const swap = j => { [list[i], list[j]] = [list[j], list[i]]; state.media = list[0]; persistMedia(); renderBgList(); refreshPreview(); };
    const len = bgClipSecs(m);
    if (len) {
      // خلفية واحدة: معلومة بس. أكتر من واحدة: دوسة عليها = مدتها بطول الفيديو نفسه
      const l = document.createElement(list.length > 1 ? 'button' : 'span'); l.className = 'muted bg-len'; l.textContent = `⏱ ${fmtDur(len)}`;
      l.title = list.length > 1 ? 'طول الفيديو ده — دوس تخلّي مدته بطوله' : 'طول الفيديو ده';
      info.appendChild(l);
      if (list.length > 1) { l.type = 'button'; l.onclick = () => {
        m.secs = Math.max(0.5, +len.toFixed(1));
        state.style.bgSwitch = 'custom'; $('#bgSwitch').value = 'custom'; $('#bgEvery-wrap').hidden = false; $('#bgEvery-lbl').textContent = 'المدة الافتراضية (ث)';
        persist(); persistMedia(); renderBgList(); refreshPreview();
      }; }
    }
    mk('⭐', 'احفظها في «⭐ خلفياتي» عشان تستخدمها في أي فيديو بعد كده', () => saveBgToLibrary(m));
    if (list.length > 1) {
      const inp = document.createElement('input');
      inp.type = 'number'; inp.min = '0.5'; inp.max = '600'; inp.step = '0.5';
      inp.className = 'bg-secs';
      inp.placeholder = String(state.style.bgEvery || 6);
      inp.title = custom ? 'المدة بالثواني' : 'اكتب مدة الخلفية دي بالثواني (التبديل هيتحول لـ«مدة لكل خلفية»)';
      inp.value = custom ? (m.secs ?? '') : '';
      inp.onchange = () => {
        m.secs = inp.value === '' ? null : Math.max(0.5, Number(inp.value));
        if (!custom && m.secs != null) {
          state.style.bgSwitch = 'custom';
          $('#bgSwitch').value = 'custom'; $('#bgEvery-wrap').hidden = false; $('#bgEvery-lbl').textContent = 'المدة الافتراضية (ث)';
          persist();
        }
        persistMedia(); renderBgList(); refreshPreview();
      };
      const box = document.createElement('span'); box.className = 'bg-secbox'; li.appendChild(box);
      box.appendChild(inp);
      const u = document.createElement('span'); u.className = 'muted'; u.textContent = 'ث'; box.appendChild(u);
    }
    if (sched && list.length > 1) {
      const mine = sched.filter(c => c.k === i && c.to - c.from >= 0.5);
      const r = document.createElement('span');
      r.className = 'bg-when';
      r.textContent = mine.length ? mine.slice(0, 2).map(c => `${fmtDur(c.from)}–${fmtDur(c.to)}`).join('، ') + (mine.length > 2 ? '…' : '') : 'مش هتظهر';
      info.appendChild(r);
    }
    const moves = document.createElement('span');
    moves.className = 'bg-moves';
    li.appendChild(moves);
    if (list.length > 2) mk('⤒', 'خليها الأولى', () => moveBg(i, 0), i === 0, moves);
    mk('▲', 'لفوق', () => swap(i - 1), i === 0, moves);
    mk('▼', 'لتحت', () => swap(i + 1), i === list.length - 1, moves);
    if (list.length > 2) mk('⤓', 'خليها الأخيرة', () => moveBg(i, list.length - 1), i === list.length - 1, moves);
    mk('✕', 'شيلها', () => { URL.revokeObjectURL(m.url); list.splice(i, 1); state.media = list[0] || null; persistMedia(); renderBgList(); refreshPreview(); }, false, moves);
    ol.appendChild(li);
  });
}

// القالب بيغيّر الشكل بس — توقيت الخلفيات (مع كل آية / كل كام ثانية / مدة لكل خلفية) مربوط بالخلفيات اللي إنت رافعها،
// فلو عندك أكتر من خلفية بيفضل زي ما هو (القوالب كلها فيها «مع كل آية» كافتراضي، فكانت بتمسح اختيارك)
function keepBgTiming() {
  if (state.mediaList.length < 2) return {};
  const out = {};
  for (const k of ['bgSwitch', 'bgEvery', 'bgFade']) if (state.style[k] !== undefined) out[k] = state.style[k];
  return out;
}

// نقل خلفية من مكان لمكان (السحب، أو ⤒ ⤓)
function moveBg(from, to) {
  const list = state.mediaList;
  if (to < 0 || to === from || from < 0 || from >= list.length) { renderBgList(); return; }
  const [m] = list.splice(from, 1);
  list.splice(Math.min(to, list.length), 0, m);
  state.media = list[0];
  persistMedia(); renderBgList(); refreshPreview();
}

function setAmbient(name, buffer) {
  state.ambient = { name, buffer };
  $('#ambient-name').textContent = `${name} (${fmtDur(buffer.duration)})`;
}

// ===== أصوات الخلفية: Freesound + Pixabay =====
function setupSoundSearch() {
  const box = $('#snd-results');
  let preview = null;
  const stopPreview = () => { if (preview) { preview.pause(); preview = null; } };
  $('#snd-presets').innerHTML = SND.PRESETS.map(([ar, en]) => `<button type="button" class="chip" data-q="${en}">${ar}</button>`).join('');
  const syncPixabay = q => { $('#snd-pixabay').href = q ? SND.pixabayUrl(q) : 'https://pixabay.com/sound-effects/'; };
  const go = async q => {
    q = (q ?? $('#snd-q').value).trim();
    if (!q) return;
    $('#snd-q').value = q;
    syncPixabay(q);
    stopPreview();
    box.innerHTML = '<li class="muted">جاري البحث…</li>';
    try {
      const res = await SND.searchFreesound(q, { cc0Only: $('#snd-cc0').checked });
      box.innerHTML = res.length ? '' : '<li class="muted">مفيش نتايج — جرّب كلمة تانية أو شيل فلتر CC0.</li>';
      for (const r of res) {
        const li = document.createElement('li');
        li.className = 'snd-item';
        li.innerHTML = `<button class="btn icon" type="button" data-a="play" title="اسمع">▶</button>
          <span class="snd-name"></span><span class="muted snd-meta"></span>
          <button class="btn" type="button" data-a="use">استخدم</button>`;
        li.querySelector('.snd-name').textContent = r.name;
        li.querySelector('.snd-meta').textContent = `${fmtDur(r.duration)} • ${SND.licenseLabel(r.license)} • ${r.author}`;
        const play = li.querySelector('[data-a=play]');
        play.onclick = () => {
          const same = preview && preview.dataset.id === String(r.id);
          stopPreview();
          box.querySelectorAll('[data-a=play]').forEach(b => { b.textContent = '▶'; });
          if (same) return;
          preview = new Audio(r.preview);
          preview.dataset.id = r.id;
          preview.volume = 0.6;
          preview.play().catch(() => {});
          preview.onended = () => { play.textContent = '▶'; };
          play.textContent = '⏸';
        };
        li.querySelector('[data-a=use]').onclick = async e => {
          const btn = e.currentTarget;
          btn.disabled = true; btn.textContent = '…';
          try {
            const buf = await decode(await fetchFirst([r.preview]));
            setAmbient(r.name, buf);
            if (!/publicdomain\/zero|Creative Commons 0/i.test(r.license)) {
              alert(`الصوت ده رخصته ${SND.licenseLabel(r.license)}.\nاكتب في وصف الفيديو: «صوت الخلفية: ${r.name} — ${r.author} (freesound.org)».`);
            }
            status(`✅ صوت الخلفية: ${r.name}`);
            btn.textContent = '✓';
          } catch (err) {
            showError(new Error('تعذر تحميل الصوت: ' + err.message));
            btn.textContent = 'استخدم';
          } finally {
            btn.disabled = false;
          }
        };
        box.appendChild(li);
      }
    } catch (e) {
      box.innerHTML = '';
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = e.message;
      box.appendChild(li);
    }
  };
  $('#snd-presets').onclick = e => { const c = e.target.closest('.chip'); if (c) go(c.dataset.q); };
  $('#snd-go').onclick = () => go();
  $('#snd-q').onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#snd-q').oninput = () => syncPixabay($('#snd-q').value);
}

// ===== الخلفيات المجانية =====
const stockSel = new Map(); // id -> item (اختيار متعدد)
function openStock(query) {
  stockSel.clear();
  $('#stock-replace').checked = false;
  updateStockBar();
  if (query) $('#stock-q').value = query;
  $('#dlg-stock').showModal();
  if (query) $('#stock-go').click();
}

function updateStockBar() {
  const n = stockSel.size, have = state.mediaList.length;
  $('#stock-count').textContent = n
    ? `✅ اخترت ${Q.arabicNum(n)} ${n === 1 ? 'خلفية' : 'خلفيات'}${have && !$('#stock-replace').checked ? ` — هيتضافوا للـ ${Q.arabicNum(have)} اللي عندك` : ''}`
    : `اضغط على الخلفيات اللي عايزها (تقدر تختار أكتر من واحدة)${have ? ` — عندك حاليًا ${Q.arabicNum(have)}` : ''}`;
  $('#stock-done').textContent = n ? `✓ تم — أضف ${Q.arabicNum(n)}` : '✓ تم';
  $('#stock-replace').parentElement.hidden = !have;
  document.querySelectorAll('#stock-results .stock-item').forEach(d => {
    const order = [...stockSel.keys()].indexOf(d.dataset.id);
    d.classList.toggle('picked', order !== -1);
    let num = d.querySelector('.num');
    if (order !== -1) { if (!num) { num = document.createElement('span'); num.className = 'num'; d.appendChild(num); } num.textContent = Q.arabicNum(order + 1); }
    else num?.remove();
  });
}

// لينك ملف (mp4/صورة) أو صفحة فيها فيديو (Mixkit: بندوّر على ملف mp4 جوه الصفحة، بأعلى جودة)
async function fileFromLink(url) {
  const blocked = () => new Error('الموقع ده مش سامح للبرنامج يحمّل منه مباشرة (CORS).\nنزّله وارفعه من «اختار ملف»، أو اعمل «رابط الوسيط» المجاني على Cloudflare (⚙️ الإعدادات ← 🌐 رابط الوسيط) وبعدها اللينك هيشتغل على طول. لو عامل الوسيط قبل كده، حدّث الكود بتاعه من tools/cors-proxy-worker.js عشان يدعم Pinterest.');
  const name = () => (url.split(/[?#]/)[0].split('/').filter(Boolean).pop() || 'stock').replace(/[^\w.-]+/g, '_');
  // آخر محاولة: الوسيط في وضع «الصور بس» (بيقبل أي موقع وبيطلّع صورة الصفحة الرئيسية)
  const viaImg = async () => {
    const b = await imageViaProxy(url);
    if (!b) throw blocked();
    return new File([b], (name().replace(/\.[a-z0-9]+$/i, '') || 'image') + '.' + ((b.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace(/\+.*/, '')), { type: b.type || 'image/jpeg' });
  };
  let blob;
  try { blob = await fetchFirst([url], { as: 'blob' }); } catch { return viaImg(); }
  if (/^(video|image)\//.test(blob.type) || /\.(mp4|webm|mov|jpe?g|png|webp)(\?|$)/i.test(url)) {
    const video = blob.type.startsWith('video/') || /\.(mp4|webm|mov)(\?|$)/i.test(url);
    return new File([blob], name(), { type: blob.type && blob.type !== 'application/octet-stream' ? blob.type : video ? 'video/mp4' : 'image/jpeg' });
  }
  const html = await blob.text();
  const found = [...new Set((html.match(/https?:\/\/[^"'\s<>]+?\.mp4(?:\?[^"'\s<>]*)?/gi) || []).map(u => u.replace(/&amp;/g, '&')))];
  const meta = prop => new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)`, 'i').exec(html)?.[1]
    || new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i').exec(html)?.[1];
  const og = meta('og:video(?::url|:secure_url)?');
  if (og && !/\.m3u8/i.test(og)) found.unshift(og);
  if (!found.length) {
    // مفيش فيديو mp4: نجيب الصورة الرئيسية للصفحة (زي صورة البن في Pinterest)
    const img = meta('og:image(?::secure_url)?') || meta('twitter:image');
    if (img) {
      try {
        const v = await fetchFirst([img.replace(/&amp;/g, '&').replace(/\/(236x|474x|564x)\//, '/originals/')], { as: 'blob' })
          .catch(() => fetchFirst([img.replace(/&amp;/g, '&')], { as: 'blob' }));
        if (v.size > 5000) return new File([v], img.split('?')[0].split('/').pop() || 'image.jpg', { type: v.type.startsWith('image/') ? v.type : 'image/jpeg' });
      } catch { return viaImg(); }
    }
    if (!/\.m3u8/i.test(html) && getSettings().proxyUrl) return viaImg();
    throw new Error(/\.m3u8/i.test(html) ? 'الفيديو ده متقسّم (بث HLS) ومفيش منه ملف mp4 جاهز — نزّله بأي موقع تحميل وارفعه من «اختار ملف».' : 'مالقيتش فيديو ولا صورة في الصفحة دي. افتح الفيديو نفسه وانسخ لينكه (كليك يمين على الفيديو ← Copy video address)، أو نزّله وارفعه.');
  }
  const rank = u => (/2160|4k/i.test(u) ? 1 : /1080/.test(u) ? 4 : /720|large/i.test(u) ? 3 : /360|small|preview/i.test(u) ? 1 : 2);
  found.sort((a, b) => rank(b) - rank(a));
  for (const u of found.slice(0, 4)) {
    try {
      const v = await fetchFirst([u], { as: 'blob' });
      if (v.size > 50000) return new File([v], u.split('?')[0].split('/').pop() || 'stock.mp4', { type: v.type.startsWith('video/') ? v.type : 'video/mp4' });
    } catch { /* نجرّب اللي بعده */ }
  }
  throw blocked();
}

// ===== 🔗 خلفية من رابط / 📋 لصق صورة / سحب وإفلات على المعاينة =====
async function addMediaFromLink(raw) {
  if (!/^https?:\/\//i.test(raw)) { status('الصق لينك يبدأ بـ https://', null, true); return false; }
  status('⏳ بيجيب الصورة من الرابط…');
  try {
    const file = await fileFromLink(raw);
    setMedia(file, state.mediaList.length > 0);
    status(`✅ اتضافت الخلفية من الرابط — عندك ${Q.arabicNum(state.mediaList.length)} خلفيات`);
    return true;
  } catch (e) { showError(e); return false; }
}
function addPastedImage(blob) {
  const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*/, '');
  setMedia(new File([blob], `pasted-${Date.now()}.${ext}`, { type: blob.type || 'image/png' }), state.mediaList.length > 0);
  status(`✅ اتلزقت الصورة كخلفية — عندك ${Q.arabicNum(state.mediaList.length)} خلفيات`);
}
function setupMediaLink() {
  const go = async () => {
    const btn = $('#bg-link-go'); btn.disabled = true;
    if (await addMediaFromLink($('#bg-link').value.trim())) $('#bg-link').value = '';
    btn.disabled = false;
  };
  $('#bg-link-go').onclick = go;
  $('#bg-link').onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#bg-paste').onclick = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const t = it.types.find(x => x.startsWith('image/'));
        if (t) { addPastedImage(await it.getType(t)); return; }
      }
      const txt = (await navigator.clipboard.readText().catch(() => '')).trim();
      if (/^https?:\/\//i.test(txt)) { addMediaFromLink(txt); return; }
      status('📋 مفيش صورة منسوخة. من الموقع: كليك يمين على الصورة ← «نسخ الصورة» (Copy image)، وارجع دوس 📋.', null, true);
    } catch { status('📋 المتصفح مش سامح يقرا الحافظة من الزرار — دوس Ctrl+V في أي حتة في البرنامج بدل كده.', null, true); }
  };
  // Ctrl+V في أي حتة (مش وانت بتكتب): صورة منسوخة ← خلفية، ولينك ← خلفية من الرابط
  document.addEventListener('paste', e => {
    const t = e.target, typing = t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName);
    const img = [...(e.clipboardData?.items || [])].find(i => i.kind === 'file' && i.type.startsWith('image/'));
    if (img && !(typing && t.type !== 'url')) { e.preventDefault(); addPastedImage(img.getAsFile()); return; }
    if (typing || document.querySelector('dialog[open]')) return;
    const txt = (e.clipboardData?.getData('text') || '').trim();
    if (/^https?:\/\/\S+$/i.test(txt)) { e.preventDefault(); addMediaFromLink(txt); }
  });
  // اسحب صورة من موقع تاني (أو ملف) وارميها على المعاينة
  const wrap = $('#preview-wrap');
  wrap.addEventListener('dragover', e => { e.preventDefault(); wrap.classList.add('drop'); });
  wrap.addEventListener('dragleave', () => wrap.classList.remove('drop'));
  wrap.addEventListener('drop', e => {
    e.preventDefault(); wrap.classList.remove('drop');
    const files = [...(e.dataTransfer?.files || [])].filter(f => /^(image|video)\//.test(f.type));
    if (files.length) { files.forEach((f, i) => setMedia(f, i > 0 || state.mediaList.length > 0)); status(`✅ اتضاف ${Q.arabicNum(files.length)} خلفية`); return; }
    const url = (e.dataTransfer?.getData('text/uri-list') || e.dataTransfer?.getData('text/plain') || '').split('\n').find(l => /^https?:/i.test(l.trim()));
    if (url) addMediaFromLink(url.trim());
  });
}

function setupStock() {
  const dlg = $('#dlg-stock');
  // المصادر أزرار (مش قايمة): تختار كذا مصدر والبحث بيجيب من كلهم مع بعض
  const old1 = load('stockProvider', null);
  let provs = load('stockProvs', null) || ['pixabay', 'commons', 'openverse', 'coverr', ...(old1 && !['pixabay', 'commons', 'openverse', 'coverr'].includes(old1) ? [old1] : [])];
  const hasKey = k => !PROVIDERS[k].key || !!PROVIDERS[k].key(getSettings());
  const fitsKind = (k, kind) => !(kind === 'video' && PROVIDERS[k].imageOnly) && !(kind === 'image' && PROVIDERS[k].videoOnly);
  const renderProvs = () => {
    const kind = $('#stock-kind').value;
    $('#stock-provs').innerHTML = '<span class="muted">دوّر في:</span>' + Object.entries(PROVIDERS).map(([k, P]) =>
      `<button type="button" class="chip${provs.includes(k) ? ' on' : ''}" data-p="${k}" title="${P.name}${hasKey(k) ? '' : ' — محتاج مفتاح في الإعدادات'}${fitsKind(k, kind) ? '' : (kind === 'video' ? ' — صور بس' : ' — فيديو بس')}"${fitsKind(k, kind) ? '' : ' style="opacity:.45"'}>${P.short}${hasKey(k) ? '' : ' 🔑'}</button>`).join('');
  };
  $('#stock-provs').onclick = e => {
    const k = e.target.closest('[data-p]')?.dataset.p; if (!k) return;
    provs = provs.includes(k) ? provs.filter(x => x !== k) : [...provs, k];
    save('stockProvs', provs); renderProvs(); syncFilterUi();
  };
  $('#open-stock').onclick = () => openStock();
  $('#stock-close').onclick = () => dlg.close();
  $('#stock-replace').onchange = updateStockBar;
  $('#stock-clear-sel').onclick = () => { stockSel.clear(); updateStockBar(); };
  $('#stock-done').onclick = async () => {
    const items = [...stockSel.values()];
    if (!items.length) { dlg.close(); return; }
    const btn = $('#stock-done');
    btn.disabled = true;
    let ok = 0, replace = $('#stock-replace').checked;
    const credits = [];
    for (const [i, it] of items.entries()) {
      $('#stock-count').textContent = `⏳ بيحمّل ${Q.arabicNum(i + 1)} من ${Q.arabicNum(items.length)}…`;
      try {
        setMedia(await downloadStock(it), !replace);
        replace = false;
        ok++;
        if (it.license && /BY/i.test(it.license)) credits.push(`${it.credit || 'صاحبها'} (${it.license})`);
      } catch (e) {
        console.warn(e);
      }
    }
    btn.disabled = false;
    stockSel.clear();
    dlg.close();
    showTab('look', false);
    const failed = items.length - ok;
    status(`✅ اتضاف ${Q.arabicNum(ok)} — عندك ${Q.arabicNum(state.mediaList.length)} خلفيات${failed ? ` (و ${Q.arabicNum(failed)} ماتحمّلتش)` : ''}${credits.length ? ` • اكتب في الوصف: الخلفيات: ${credits.join('، ')}` : ''}`, null, !ok);
  };
  // ===== مواقع من غير API (Mixkit / Coverr): البحث بيتفتح في تاب، والإضافة بلينك =====
  const extQuery = () => ($('#stock-q').value.trim() || 'nature').toLowerCase();
  $('#stock-mixkit').onclick = () => {
    const slug = extQuery().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-') || 'nature';
    window.open(`https://mixkit.co/free-stock-video/${slug}/`, '_blank', 'noopener');
  };
  $('#stock-coverr').onclick = () => window.open(`https://coverr.co/search?q=${encodeURIComponent(extQuery())}`, '_blank', 'noopener');
  const addLink = async () => {
    const raw = $('#stock-link').value.trim();
    if (!/^https?:\/\//i.test(raw)) { status('الصق لينك يبدأ بـ https://', null, true); return; }
    const btn = $('#stock-link-go');
    btn.disabled = true;
    try {
      status('⏳ بيجيب الفيديو…');
      const file = await fileFromLink(raw);
      setMedia(file, !$('#stock-replace').checked && state.mediaList.length > 0);
      $('#stock-link').value = '';
      dlg.close();
      showTab('look', false);
      status(`✅ اتضافت الخلفية — عندك ${Q.arabicNum(state.mediaList.length)} خلفيات`);
    } catch (e) { showError(e); }
    btn.disabled = false;
  };
  $('#stock-link-go').onclick = addLink;
  $('#stock-link').onkeydown = e => { if (e.key === 'Enter') addLink(); };
  // ===== الفلاتر والصفحات =====
  const ORDER_NAMES = { relevance: 'الأنسب للبحث', popular: 'الأشهر', latest: 'الأحدث' };
  const sf = { order: '', dur: '', vertical: false, editors: false, hd: false, ...load('stockFilters', {}) };
  const syncFilterUi = () => {
    const sel = provs.filter(k => PROVIDERS[k]);
    const orders = [...new Set(sel.flatMap(k => PROVIDERS[k].order || []))];
    $('#sf-order').innerHTML = orders.map(o => `<option value="${o}">${ORDER_NAMES[o]}</option>`).join('');
    if (!orders.includes(sf.order)) sf.order = orders[0] || '';
    $('#sf-order').value = sf.order;
    $('#sf-order-wrap').hidden = !orders.length;
    $('#sf-editors-wrap').hidden = !sel.some(k => PROVIDERS[k].editors);
    $('#sf-dur-wrap').hidden = $('#stock-kind').value !== 'video';
    $('#sf-dur').value = sf.dur;
    $('#sf-vertical').checked = sf.vertical;
    $('#sf-editors').checked = sf.editors;
    $('#sf-hd').checked = sf.hd;
  };
  const passes = it => {
    if (sf.dur && it.kind === 'video' && it.duration != null) {
      const [lo, hi] = sf.dur.split('-').map(Number);
      if (it.duration < lo || it.duration > hi) return false;
    }
    if (sf.vertical && it.width && it.height && it.height <= it.width) return false;
    if (sf.hd && it.width && it.height && Math.min(it.width, it.height) < 720) return false;
    return true;
  };
  let last = null; // { items, total, pages, hasMore, page }
  const fmtN = n => Q.arabicNum(Number(n).toLocaleString('en-US'));
  const render = () => {
    const box = $('#stock-results');
    box.innerHTML = '';
    if (!last) return;
    const shown = last.items.filter(passes);
    const hidden = last.items.length - shown.length;
    $('#stock-info').textContent = [
      last.trNote || '',
      last.from ? `من: ${last.from}` : '',
      last.total != null ? `النتايج: ${fmtN(last.total)}` : '',
      last.errs?.length ? `⚠️ ${last.errs.join(' • ')}` : '',
      last.pages ? `الصفحة ${Q.arabicNum(last.page)} من ${Q.arabicNum(last.pages)}` : `الصفحة ${Q.arabicNum(last.page)}`,
      hidden ? `اتخبى ${Q.arabicNum(hidden)} بسبب الفلاتر` : '',
    ].filter(Boolean).join(' • ');
    if (!shown.length) box.textContent = last.items.length ? 'كل نتايج الصفحة دي اتخبت بسبب الفلاتر — جرّب الصفحة اللي بعدها أو خفّف الفلاتر.' : 'مفيش نتايج';
    if (last.errs?.some(e => /^Pixabay/.test(e))) addPixabayTest(box);
    for (const it of shown) {
      const d = document.createElement('div');
      d.className = 'stock-item';
      d.dataset.id = it.id;
      d.innerHTML = `<img alt="" loading="lazy"><div class="meta"></div><span class="tag"></span>`;
      d.querySelector('img').src = it.thumb;
      const meta = [];
      if (it.duration != null) meta.push(`⏱ ${fmtDur(it.duration)}`);
      if (it.width && it.height) meta.push(`${Math.min(it.width, it.height) >= 1080 ? 'FHD' : Math.min(it.width, it.height) >= 720 ? 'HD' : 'SD'} ${it.height > it.width ? '▯' : '▭'}`);
      if (it.likes != null) meta.push(`❤ ${it.likes >= 1000 ? (it.likes / 1000).toFixed(1) + 'k' : it.likes}`);
      d.querySelector('.meta').innerHTML = meta.map(m => `<span>${m}</span>`).join('');
      d.querySelector('.tag').textContent = `${it.kind === 'video' ? '🎞️' : '🖼️'} ${it.src ? it.src + ' · ' : ''}${it.credit || ''}${it.license ? ' · ' + it.license : ''}`;
      d.onclick = () => {
        if (stockSel.has(it.id)) stockSel.delete(it.id); else stockSel.set(it.id, it);
        updateStockBar();
      };
      box.appendChild(d);
    }
    // أرقام الصفحات
    const pg = $('#stock-pager');
    pg.innerHTML = '';
    const cur = last.page;
    const maxP = last.pages || (last.hasMore ? cur + 1 : cur);
    if (maxP <= 1) return;
    const btn = (label, page, current = false, disabled = false) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn'; b.textContent = label;
      if (current) b.setAttribute('aria-current', 'page');
      b.disabled = disabled;
      b.onclick = () => go(page);
      pg.appendChild(b);
    };
    btn('‹ السابق', cur - 1, false, cur <= 1);
    const nums = new Set([1, maxP, cur - 2, cur - 1, cur, cur + 1, cur + 2].filter(n => n >= 1 && n <= maxP));
    let prev = 0;
    for (const n of [...nums].sort((x, y) => x - y)) {
      if (n - prev > 1) { const sp = document.createElement('span'); sp.className = 'muted'; sp.textContent = '…'; pg.appendChild(sp); }
      btn(Q.arabicNum(n), n, n === cur);
      prev = n;
    }
    btn('التالي ›', cur + 1, false, !(last.hasMore || (last.pages && cur < last.pages)));
  };
  const go = async (page = 1) => {
    const box = $('#stock-results');
    box.textContent = 'جاري البحث…';
    $('#stock-pager').innerHTML = '';
    try {
      const kind = $('#stock-kind').value;
      // بالعربي ← إنجليزي (المواقع دي بتفهم إنجليزي بس)
      const tr = await STOCK.englishQuery($('#stock-q').value.trim() || 'nature', LLM.config().key ? LLM.askJson : null);
      const q = tr.q;
      const use = provs.filter(k => PROVIDERS[k] && fitsKind(k, kind) && hasKey(k));
      const skipped = provs.filter(k => PROVIDERS[k] && fitsKind(k, kind) && !hasKey(k)).map(k => `${PROVIDERS[k].short} محتاج مفتاح`);
      if (!use.length) throw new Error(skipped.length ? `${skipped.join(' • ')} — حط المفتاح في ⚙️ الإعدادات أو اختار مصدر تاني` : 'اختار مصدر واحد على الأقل من الأزرار تحت البحث');
      const res = await Promise.allSettled(use.map(k => PROVIDERS[k].fn(q, kind, state.style.aspect, { page, order: PROVIDERS[k].order?.includes(sf.order) ? sf.order : undefined, editors: sf.editors })));
      const lists = [], errs = [...skipped];
      res.forEach((r, i) => {
        const k = use[i];
        if (r.status === 'fulfilled') lists.push((r.value.items || []).map(it => ({ ...it, id: k + ':' + it.id, src: PROVIDERS[k].short })));
        else errs.push(`${PROVIDERS[k].short}: ${r.reason?.message || r.reason}`);
      });
      // نخلط النتايج بالدور (واحدة من كل مصدر) عشان يبقوا جنب بعض
      const items = [];
      for (let i = 0; lists.some(l => i < l.length); i++) for (const l of lists) if (i < l.length) items.push(l[i]);
      const ok = res.map((r, i) => r.status === 'fulfilled' ? r.value : null);
      const totals = ok.filter(v => v && v.total != null).map(v => v.total);
      if (!items.length && errs.length) throw new Error(errs.join(' • '));
      last = { items, page, errs, trNote: tr.note || '', from: use.filter((k, i) => ok[i]).map(k => PROVIDERS[k].short).join('، '),
        total: totals.length ? totals.reduce((a, b) => a + b, 0) : null,
        pages: Math.max(0, ...ok.filter(Boolean).map(v => v.pages || 0)) || null,
        hasMore: ok.some(v => v && (v.hasMore || (v.pages && page < v.pages))) };
      render();
      updateStockBar();
      $('#stock-results').scrollTop = 0;
    } catch (e) {
      box.textContent = e.message;
      $('#stock-info').textContent = '';
      if (/Pixabay/.test(e.message)) addPixabayTest(box);
    }
  };
  // 🧪 يفتح طلب Pixabay في تاب: الرد الحقيقي بيبان (مفتاح غلط، «too many requests»، أو صفحة حماية)
  const addPixabayTest = box => {
    const d = document.createElement('div');
    d.className = 'hint'; d.style.marginTop = '.6rem';
    d.innerHTML = '<a class="btn" target="_blank" rel="noopener">🧪 اختبر Pixabay في تاب جديد</a> — لو ظهر كلام زي <b>[ERROR 400] Invalid key</b> يبقى المفتاح غلط (اعمل واحد جديد من pixabay.com/api/docs)، ولو <b>Too many requests</b> استنى دقيقة، ولو صفحة «Verify you are human» افتحها وكمّل التحقق وارجع ابحث. ولو ظهر كلام كتير بين أقواس { } يبقى Pixabay شغال والمشكلة من إضافة في المتصفح.';
    d.querySelector('a').href = STOCK.pixabayTestUrl($('#stock-q').value.trim());
    box.appendChild(d);
  };
  const saveSf = () => save('stockFilters', sf);
  $('#sf-order').onchange = () => { sf.order = $('#sf-order').value; saveSf(); go(1); };
  $('#sf-editors').onchange = () => { sf.editors = $('#sf-editors').checked; saveSf(); go(1); };
  $('#sf-dur').onchange = () => { sf.dur = $('#sf-dur').value; saveSf(); render(); updateStockBar(); };
  $('#sf-vertical').onchange = () => { sf.vertical = $('#sf-vertical').checked; saveSf(); render(); updateStockBar(); };
  $('#sf-hd').onchange = () => { sf.hd = $('#sf-hd').checked; saveSf(); render(); updateStockBar(); };
  $('#stock-kind').addEventListener('change', () => { syncFilterUi(); renderProvs(); });
  renderProvs();
  syncFilterUi();
  $('#open-stock').addEventListener('click', renderProvs);
  $('#stock-go').onclick = () => go(1);
  $('#stock-q').onkeydown = e => { if (e.key === 'Enter') go(1); };
}

// ===== القوالب =====
function renderTemplates() {
  const all = T.listTemplates();
  $('#templates').innerHTML = Object.keys(all).map(n => `<option>${escapeHtml(n)}</option>`).join('');
}
const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function setupTemplates() {
  renderTemplates();
  $('#tpl-apply').onclick = () => {
    const tpl = T.listTemplates()[$('#templates').value];
    if (!tpl) return;
    const keepMedia = state.mediaList.length > 0 && state.style.bgType === 'media';
    state.style = { ...T.DEFAULT_STYLE, ...tpl, ...keepBgTiming(tpl), keyGlow: tpl.keyGlow ?? state.style.keyGlow ?? '', script: state.style.script || 'uthmani', bgType: keepMedia ? 'media' : tpl.bgType === 'media' && !state.media ? 'gradient' : tpl.bgType, banner: '' };
    applyStyleToInputs();
    persist();
    refreshPreview();
    if (keepMedia) status('✅ القالب اتطبّق، والخلفيات اللي اخترتها فضلت زي ما هي.');
  };
  $('#tpl-save').onclick = () => {
    const name = $('#tpl-name').value.trim();
    if (!name) { $('#tpl-name').focus(); return; }
    if (T.isBuiltin(name)) { alert('الاسم ده محجوز لقالب جاهز، اختار اسم تاني'); return; }
    T.saveTemplate(name, { ...state.style });
    renderTemplates();
    $('#templates').value = name;
    $('#tpl-name').value = '';
  };
  $('#tpl-delete').onclick = () => {
    const name = $('#templates').value;
    if (T.isBuiltin(name)) { alert('القوالب الجاهزة مينفعش تتحذف'); return; }
    if (confirm(`حذف القالب «${name}»؟`)) { T.deleteTemplate(name); renderTemplates(); }
  };
  $('#tpl-export').onclick = () => download(new Blob([T.exportTemplates()], { type: 'application/json' }), 'quran-clip-studio-templates.json');
  $('#tpl-import').onchange = async () => {
    const file = $('#tpl-import').files[0];
    if (!file) return;
    try {
      const n = T.importTemplates(await file.text());
      renderTemplates();
      alert(`اتضاف ${n} قالب`);
    } catch {
      alert('الملف ده مش ملف قوالب صحيح');
    }
  };
}

// ===== الإعدادات =====
// شريط مستوى المايك
const micBar = l => { const n = Math.min(10, Math.round(Math.sqrt(l) * 14)); return '🎙️' + '▮'.repeat(n) + '▯'.repeat(10 - n); };

// 🎙️ اختيار المايك واختباره
async function fillMics() {
  const sel = $('#set-mic');
  try {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
    const cur = getSettings().micId || '';
    sel.innerHTML = '<option value="">المايك الافتراضي في الجهاز</option>' + devs.map((d, i) => `<option value="${d.deviceId}">${d.label || `مايك ${i + 1} (اختبر المايك عشان تظهر الأسماء)`}</option>`).join('');
    sel.value = devs.some(d => d.deviceId === cur) ? cur : '';
  } catch { /* المتصفح مش بيدعم */ }
}
function setupMic() {
  fillMics();
  $('#set-mic').onchange = () => setSettings({ micId: $('#set-mic').value });
  navigator.mediaDevices?.addEventListener?.('devicechange', fillMics);
  let live = null;
  $('#mic-test').onclick = async () => {
    const out = $('#mic-meter');
    if (live) { live.stop(); return; }
    let stream;
    try { stream = await openMic(); } catch (e) { out.textContent = '❌ ' + micError(e); return; }
    await fillMics(); // بعد الإذن الأسماء بتظهر
    const m = micMeter(stream), label = stream.getAudioTracks()[0]?.label || '';
    const t0 = Date.now();
    let on = true;
    live = { stop: () => { on = false; live = null; m.close(); stream.getTracks().forEach(t => t.stop()); $('#mic-test').textContent = '🎙️ اختبر المايك';
      out.textContent = m.peak < SILENT_PEAK ? `⚠️ مفيش صوت واصل من «${label}» — جرّب مايك تاني من القايمة، أو شوف المايك مش مقفول (Mute).` : `✅ المايك «${label}» شغال.`; } };
    $('#mic-test').textContent = '⏹ وقّف الاختبار';
    const loop = () => { if (!on) return; out.textContent = `${micBar(m.level())} اتكلم… (${label})`; if (Date.now() - t0 > 8000) live.stop(); else requestAnimationFrame(loop); };
    loop();
  };
}

function setupSettings() {
  setupMic();
  const dlg = $('#dlg-settings');
  // 🌐 الوسيط: نسخ كوده (من نفس الموقع) وتجربته
  $('#proxy-copy-code').onclick = async e => {
    try {
      const code = await (await fetch('tools/cors-proxy-worker.js', { cache: 'no-store' })).text();
      await navigator.clipboard.writeText(code);
      e.target.textContent = '✅ اتنسخ — الصقه في Cloudflare';
    } catch { window.open('https://raw.githubusercontent.com/powerflash1000/quran-clip-studio/main/tools/cors-proxy-worker.js', '_blank', 'noopener'); }
    setTimeout(() => { e.target.textContent = '📋 انسخ كود الوسيط'; }, 2500);
  };
  $('#proxy-test').onclick = async e => {
    const base = $('#set-proxy').value.trim().replace(/\/+$/, '');
    if (!base) { status('حط لينك الوسيط في الخانة الأول', null, true); return; }
    e.target.disabled = true;
    try {
      const r = await fetch(`${base}/?url=${encodeURIComponent('https://www.pinterest.com/')}`);
      const ok = r.ok || r.status === 403 && (await r.text()).includes('host not allowed') ? r.ok : false;
      status(ok ? (r.headers.get('x-final-url') ? '✅ الوسيط شغال وبنسخته الجديدة (بيدعم Pinterest وفيسبوك)' : '⚠️ الوسيط شغال بس بنسخة قديمة — انسخ الكود الجديد وحدّثه في Cloudflare')
        : '⚠️ الوسيط ردّ بس رافض Pinterest — يبقى بنسخة قديمة. انسخ الكود الجديد وحدّثه في Cloudflare', null, !ok);
    } catch { status('❌ مقدرتش أوصل للوسيط — اتأكد من اللينك (آخره workers.dev) وإنك عملت Deploy', null, true); }
    e.target.disabled = false;
  };
  $('#btn-settings').onclick = () => {
    const s = getSettings();
    $('#set-pexels').value = s.pexelsKey;
    $('#set-pixabay').value = s.pixabayKey;
    $('#set-coverr').value = s.coverrKey || '';
    $('#set-proxy').value = s.proxyUrl;
    $('#set-freesound').value = s.freesoundKey;
    $('#set-eleven-key').value = s.elevenKey;
    $('#set-eleven-voice').value = s.elevenVoiceId;
    $('#set-eleven-model').innerHTML = EL.MODELS.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
    $('#set-eleven-model').value = s.elevenModel;
    $('#set-lexicon').value = s.lexicon || '';
    $('#set-eleven-voices').hidden = true;
    $('#set-llm-provider').innerHTML = '<option value="">— مش مفعّل —</option>' + Object.entries(LLM.PROVIDERS).map(([id, p]) => `<option value="${id}">${p.name}</option>`).join('');
    $('#set-llm-provider').value = s.llmProvider || '';
    $('#set-llm-key').value = s.llmKey || '';
    $('#set-gtts-key').value = s.gttsKey || '';
    $('#set-gtts-voice').innerHTML = GT.VOICES.map(v => `<option value="${v.id}">${v.id} — ${v.desc}</option>`).join('');
    $('#set-gtts-voice').value = s.gttsVoice || 'Charon';
    $('#set-gtts-style').value = s.gttsStyle || '';
    $('#set-gtts-style').placeholder = GT.STYLE_HINT;
    $('#set-gtts-model').dataset.want = s.gttsModel || '';
    $('#set-gtts-status').textContent = '';
    loadGttsModels();
    $('#set-llm-model').dataset.want = s.llmModel || '';
    $('#set-llm-status').textContent = '';
    syncLlmFields();
    loadLlmModels();
    dlg.showModal();
  };
  dlg.addEventListener('close', () => {
    if (dlg.returnValue !== 'save') return;
    setSettings({
      pexelsKey: $('#set-pexels').value.trim(),
      pixabayKey: $('#set-pixabay').value.trim(),
      coverrKey: $('#set-coverr').value.trim(),
      proxyUrl: $('#set-proxy').value.trim(),
      freesoundKey: $('#set-freesound').value.trim(),
      elevenKey: $('#set-eleven-key').value.trim(),
      elevenVoiceId: $('#set-eleven-voice').value.trim(),
      elevenModel: $('#set-eleven-model').value,
      lexicon: $('#set-lexicon').value,
      ...llmFields(),
      ...gttsFields(),
    });
  });
  const llmFields = () => ({ llmProvider: $('#set-llm-provider').value, llmKey: $('#set-llm-key').value.trim(), llmModel: $('#set-llm-model').value });
  // قايمة واحدة للموديلات: بتتملي لوحدها من المفتاح، والمجاني 🆓 فوق
  let llmLoad = 0;
  async function loadLlmModels() {
    const sel = $('#set-llm-model'), st = $('#set-llm-status');
    const f = llmFields(), want = sel.dataset.want || f.llmModel;
    const auto = f.llmProvider === 'gemini' ? 'تلقائي — أحدث Flash 🆓' : f.llmProvider === 'openrouter' ? 'تلقائي — أول موديل 🆓' : 'تلقائي';
    sel.innerHTML = `<option value="">${auto}</option>` + (want ? `<option value="${want}">${want}</option>` : '');
    sel.value = want;
    if (!f.llmProvider || !f.llmKey) return;
    const my = ++llmLoad, before = getSettings();
    setSettings(f);
    st.textContent = 'بجيب الموديلات…';
    try {
      const ids = await LLM.listModels();
      if (my !== llmLoad) return;
      sel.innerHTML = `<option value="">${auto}</option>` + ids.map(m => `<option value="${m.id}">${m.tag.label} — ${m.id}</option>`).join('');
      if (want && !ids.some(m => m.id === want)) sel.insertAdjacentHTML('beforeend', `<option value="${want}">${want}</option>`);
      sel.value = want;
      const nFree = ids.filter(m => m.tag.free).length;
      st.textContent = ids.length ? `${ids.length} موديل${nFree ? ` — ${nFree} مجاني 🆓 فوق` : ''}` : 'مالقيتش موديلات للمفتاح ده';
    } catch (e) { if (my === llmLoad) st.textContent = '❌ ' + e.message; }
    setSettings({ llmProvider: before.llmProvider, llmKey: before.llmKey, llmModel: before.llmModel });
  }
  function syncLlmFields() {
    const p = LLM.PROVIDERS[$('#set-llm-provider').value];
    $('#set-llm-keyurl').href = p ? p.keyUrl : LLM.PROVIDERS.gemini.keyUrl;
  }
  $('#set-llm-model').onchange = () => { $('#set-llm-model').dataset.want = $('#set-llm-model').value; };
  $('#set-llm-provider').onchange = () => { $('#set-llm-model').dataset.want = ''; $('#set-llm-model').value = ''; syncLlmFields(); loadLlmModels(); };
  $('#set-llm-key').onchange = () => { loadLlmModels(); loadGttsModels(); };
  // صوت Gemini: الموديلات بتتملي من المفتاح (أو مفتاح مساعد الكتابة)
  const gttsFields = () => {
    const st = $('#set-gtts-style').value.trim();
    return { gttsKey: $('#set-gtts-key').value.trim(), gttsModel: $('#set-gtts-model').value, gttsVoice: $('#set-gtts-voice').value, gttsStyle: /^read the following arabic text/i.test(st) ? '' : st };
  };
  const gttsKeyNow = () => $('#set-gtts-key').value.trim() || ($('#set-llm-provider').value === 'gemini' ? $('#set-llm-key').value.trim() : '');
  let gttsLoad = 0;
  async function loadGttsModels() {
    const sel = $('#set-gtts-model'), st = $('#set-gtts-status');
    const want = sel.dataset.want ?? '';
    sel.innerHTML = '<option value="">تلقائي — أحدث Flash 🆓</option>' + (want ? `<option value="${want}">${want}</option>` : '');
    sel.value = want;
    const k = gttsKeyNow();
    if (!k) return;
    const my = ++gttsLoad;
    try {
      const list = await GT.listModels(k);
      if (my !== gttsLoad) return;
      sel.innerHTML = '<option value="">تلقائي — أحدث Flash 🆓</option>' + list.map(m => `<option value="${m.id}">${m.label} — ${m.id}</option>`).join('');
      if (want && !list.some(m => m.id === want)) sel.insertAdjacentHTML('beforeend', `<option value="${want}">${want}</option>`);
      sel.value = want;
      st.textContent = list.length ? '' : 'مفتاحك مفيهوش موديلات صوت';
    } catch (e) { if (my === gttsLoad) st.textContent = '❌ ' + e.message; }
  }
  $('#set-gtts-model').onchange = () => { $('#set-gtts-model').dataset.want = $('#set-gtts-model').value; };
  $('#set-gtts-key').onchange = () => loadGttsModels();
  let gttsPlayer = null;
  $('#set-gtts-test').onclick = async () => {
    const st = $('#set-gtts-status'), btn = $('#set-gtts-test');
    const before = getSettings();
    setSettings({ ...gttsFields(), ...(!$('#set-gtts-key').value.trim() ? llmFields() : {}) });
    btn.disabled = true; st.textContent = '…';
    try {
      const blob = await GT.speak('اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي');
      if (gttsPlayer) { gttsPlayer.pause(); URL.revokeObjectURL(gttsPlayer.src); }
      gttsPlayer = new Audio(URL.createObjectURL(blob));
      gttsPlayer.play().catch(() => {});
      st.textContent = '✅ شغال';
    } catch (e) { st.textContent = '❌ ' + e.message; }
    finally { btn.disabled = false; setSettings(before); }
  };
  $('#set-llm-test').onclick = async () => {
    const st = $('#set-llm-status');
    const before = getSettings();
    setSettings(llmFields());
    st.textContent = '…';
    try { await LLM.ping(); st.textContent = '✅ شغال'; }
    catch (e) { st.textContent = '❌ ' + e.message; setSettings({ llmProvider: before.llmProvider, llmKey: before.llmKey, llmModel: before.llmModel }); }
  };
  // جلب الأصوات من حساب ElevenLabs (بالمفتاح المكتوب حاليًا في الخانة)
  $('#set-eleven-load').onclick = async () => {
    const btn = $('#set-eleven-load');
    const prev = getSettings();
    setSettings({ elevenKey: $('#set-eleven-key').value.trim() });
    btn.disabled = true; btn.textContent = '…';
    try {
      const voices = await EL.listVoices();
      elVoices = voices; save('elVoices', voices);
      const sel = $('#set-eleven-voices');
      sel.innerHTML = '<option value="">— اختار صوتك —</option>' + voices
        .sort((a, b) => (b.category === 'cloned') - (a.category === 'cloned'))
        .map(v => `<option value="${v.id}">${v.category === 'cloned' ? '🎙️ ' : ''}${escapeHtml(v.name)}</option>`).join('');
      sel.hidden = false;
      sel.onchange = () => { if (sel.value) $('#set-eleven-voice').value = sel.value; };
    } catch (e) {
      alert(/voices_read|missing the permission/i.test(e.message)
        ? 'المفتاح ده مالوش صلاحية «Voices: Read». فعّلها من ElevenLabs ← Developers ← API Keys، أو الصق رقم صوتك (Voice ID) في الخانة بإيدك.'
        : e.message);
    } finally {
      setSettings({ elevenKey: prev.elevenKey });
      btn.disabled = false; btn.textContent = 'جيب أصواتي';
    }
  };
}

// ===== النشر (العنوان والوصف والمشاركة) =====
const PLATFORM_URLS = {
  youtube: 'https://www.youtube.com/upload',
  shorts: 'https://www.youtube.com/upload',
  tiktok: 'https://www.tiktok.com/upload',
  instagram: 'https://www.instagram.com/',
  facebook: 'https://www.facebook.com/',
};
const pub = { platform: load('pubPlatform', 'tiktok'), data: null, edited: false, lastFile: null };

function setLastExport(blob, name, type) {
  pub.lastFile = new File([blob], name, { type });
  const btn = $('#pub-share');
  const ok = canShareFile(pub.lastFile);
  btn.disabled = !ok;
  btn.title = ok ? `مشاركة ${name}` : 'المتصفح ده مش بيدعم مشاركة الملفات — ارفع الملف من فولدر التنزيلات';
  $('#pub-share-hint').textContent = ok
    ? `جاهز للمشاركة: ${name}. انسخ الوصف الأول، وبعدين اضغط «مشاركة» واختار التطبيق.`
    : `اتحفظ ${name} في التنزيلات. المشاركة المباشرة بتشتغل من الموبايل؛ على الكمبيوتر افتح المنصة وارفع الملف.`;
}

async function refreshPublish(force = false) {
  // تعديلاتك على الوصف بتتحفظ — إلا لو المحتوى نفسه أو نوع الوصف (عادي / لوحة) اتغيّر: ساعتها بيتكتب من جديد
  const sig = JSON.stringify([state.blocks.map(b => [b.type, b.surah, b.from, b.to, (b.text || '').slice(0, 40)]), tvOn(state.style), state.activeSeries?.index]);
  if (pub.edited && !force && sig === pub.sig) return;
  try {
    pub.data = await generate(state.blocks, { ...state.style, tvPublish: tvOn(state.style), tvMins: Number($('#long-mins')?.value) || 120, tvSilent: !!$('#silent')?.checked, quality: $('#quality')?.value }, Q.translation, state.activeSeries);
    pub.edited = false; pub.sig = sig;
    renderPublish();
  } catch (e) {
    console.error(e);
  }
}

function renderPublish() {
  renderPinned();
  document.querySelectorAll('#pub-tabs .tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.p === pub.platform)));
  const p = PLATFORMS[pub.platform];
  const d = pub.data?.[pub.platform] || {};
  const limits = { title: p.titleMax, caption: p.captionMax, tags: p.tagsMax };
  for (const f of ['title', 'caption', 'tags']) {
    const wrap = document.querySelector(`[data-pf=${f}]`);
    const has = f === 'caption' || !!p[f];
    wrap.hidden = !has;
    if (!has) continue;
    const el = wrap.querySelector('[data-pv]');
    if (document.activeElement !== el) el.value = d[f] || '';
    updateCount(f, limits[f]);
  }
  $('[data-pf=sound]').hidden = !d.sound;
  $('#pub-sound').value = d.sound || '';
  $('#pub-open').href = PLATFORM_URLS[pub.platform];
  $('#pub-open').textContent = `↗ افتح ${p.name}`;
}

// 📌 التعليق المثبت: بيتغيّر مع محتوى الريل، و🔁 بيجيب اقتراح تاني
const pin = { opts: [], i: 0, sig: '' };
function renderPinned(force = false) {
  const sig = JSON.stringify(state.blocks.map(b => [b.type, b.surah, b.from, b.to, (b.text || '').slice(0, 60)]));
  if (force || sig !== pin.sig) { pin.opts = pinnedOptions(state.blocks); pin.i = 0; pin.sig = sig; }
  const o = pin.opts[pin.i % pin.opts.length];
  if (!o) return;
  const el = $('#pin-text');
  if (document.activeElement !== el) el.value = $('#pin-src').checked ? withSource(o) : o.text;
  $('#pin-why').textContent = `• ${o.why} — ${pin.i % pin.opts.length + 1} من ${pin.opts.length}`;
}
function setupPinned() {
  $('#pin-next').onclick = () => { pin.i++; renderPinned(); };
  $('#pin-src').onchange = () => renderPinned();
  $('#pin-copy').onclick = e => copyText($('#pin-text').value, e.currentTarget);
}

function updateCount(f, max) {
  const wrap = document.querySelector(`[data-pf=${f}]`);
  const len = [...wrap.querySelector('[data-pv]').value].length;
  const c = wrap.querySelector('.count');
  c.textContent = `${len} / ${max}`;
  c.classList.toggle('over', len > max);
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  if (btn) { const o = btn.textContent; btn.textContent = '✅'; setTimeout(() => { btn.textContent = o; }, 1200); }
}

// ⏱️ فصول يوتيوب: بيبني الفيديو (الصوت متخزن) عشان يعرف وقت كل آية، ويحط الفصول آخر وصف يوتيوب
async function addChapters(btn) {
  if (state.busy) return;
  try {
    setBusy(true);
    const project = await buildProject();
    status('');
    const r = youtubeChapters(project.segments, project.timeline.duration);
    if (r.error) { alert(r.error + (r.lines?.length ? '\n\n' + r.lines.join('\n') : '')); return; }
    pub.platform = 'youtube'; save('pubPlatform', 'youtube');
    if (!pub.data?.youtube) await refreshPublish(true);
    const d = pub.data.youtube;
    d.caption = (d.caption || '').replace(/\n*⏱️ الفصول\n[\s\S]*$/, '').trimEnd() + '\n\n' + r.text;
    pub.edited = true;
    renderPublish();
    await copyText(r.text, btn);
  } catch (e) {
    showError(e);
  } finally {
    setBusy(false);
  }
}

function setupPublish() {
  $('#pub-chapters').onclick = e => addChapters(e.currentTarget);
  $('#pub-tabs').innerHTML = Object.entries(PLATFORMS)
    .map(([id, p]) => `<button type="button" class="tab" role="tab" data-p="${id}">${p.name}</button>`).join('');
  $('#pub-tabs').onclick = e => {
    const t = e.target.closest('.tab');
    if (!t) return;
    pub.platform = t.dataset.p;
    save('pubPlatform', pub.platform);
    renderPublish();
  };
  for (const f of ['title', 'caption', 'tags']) {
    const el = document.querySelector(`[data-pv=${f}]`);
    el.oninput = () => {
      pub.data[pub.platform][f] = el.value;
      pub.edited = true;
      const p = PLATFORMS[pub.platform];
      updateCount(f, { title: p.titleMax, caption: p.captionMax, tags: p.tagsMax }[f]);
    };
  }
  document.querySelectorAll('[data-copy]').forEach(b => {
    b.onclick = () => copyText(document.querySelector(`[data-pv=${b.dataset.copy}]`).value, b);
  });
  $('#pub-copy-all').onclick = () => {
    const p = PLATFORMS[pub.platform];
    const d = pub.data[pub.platform];
    const parts = [p.title && d.title, d.caption, p.tags && d.tags && `Tags: ${d.tags}`].filter(Boolean);
    copyText(parts.join('\n\n'), $('#pub-copy-all'));
  };
  $('#pub-regen').onclick = () => refreshPublish(true);
  // 🎲 العناوين: بنك محلي بيتلف عليه، أو ٢٠ اقتراح تختار منهم، أو ٢٠ من مساعد الكتابة
  const setTitle = t => {
    if (!pub.data) return;
    // تيك توك/إنستجرام/فيسبوك مالهمش عنوان: نروح لتبويب الشورتس عشان تشوف العنوان اتحط
    if (!PLATFORMS[pub.platform].title) { pub.platform = PLATFORMS.shorts ? 'shorts' : 'youtube'; save('pubPlatform', pub.platform); }
    // العنوان بيتحط في تبويبين يوتيوب الاتنين (العادي والشورتس)
    for (const [id, pp] of Object.entries(PLATFORMS)) if (pp.title && pub.data[id]) pub.data[id].title = t.slice(0, pp.titleMax);
    pub.edited = true; renderPublish();
  };
  let titleIdx = 0;
  $('#pub-title-next').onclick = async () => {
    if (!pub.data) await refreshPublish(true);
    const ideas = pub.data?.ideas || [];
    if (!ideas.length) return;
    titleIdx = (titleIdx + 1) % ideas.length;
    setTitle(ideas[titleIdx]);
  };
  const showIdeas = (list, note) => {
    const box = $('#pub-title-ideas');
    box.innerHTML = '';
    for (const t of list) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'chip'; c.textContent = t;
      c.onclick = () => setTitle(t);
      box.appendChild(c);
    }
    if (note) { const n = document.createElement('small'); n.className = 'muted'; n.textContent = note; box.appendChild(n); }
  };
  $('#pub-title-list').onclick = async () => {
    if (!pub.data) await refreshPublish(true);
    showIdeas((pub.data?.ideas || []).slice(0, 20), 'دوس على أي عنوان يتحط. ودوس «📋 ٢٠ اقتراح» تاني تجيلك ترتيبة جديدة.');
    if (pub.data?.ideas) pub.data.ideas.sort(() => Math.random() - 0.5);
  };
  $('#pub-title-ai').onclick = async () => {
    if (!LLM.isReady()) { needLLM(); return; }
    const btn = $('#pub-title-ai'); const prev = btn.textContent;
    btn.disabled = true; btn.textContent = '✨ بيكتب…';
    try {
      const j = await LLM.askJson(`اكتب 20 عنوان مختلفين لفيديو قصير (ريلز/شورتس) لصفحة «قرآن يريح القلب».
الشروط:
- كل عنوان أقل من 70 حرف، بالعربي (فصحى بسيطة أو مصري خفيف)، وفيه إيموجي واحد بالكتير.
- يشد ويحسّس بالراحة والطمأنينة، ومتنوعين في الأسلوب: سؤال، موقف (قبل النوم، وقت الضيق، الفجر)، دعوة للاستماع، اسم السورة أو الموضوع.
- ممنوع: وعود مش حقيقية (زي «هتتغير حياتك» أو «هيتحقق اللي في بالك»)، فضل أو ثواب من غير مصدر، طلب لايك أو شير أو متابعة، كتابة نص آيات أو أحاديث من عندك.
- مايتكرروش.
رجّع JSON بالشكل: {"titles": ["…", "…"]}
محتوى الفيديو (للفهم بس):
${contentSummary()}`);
      const list = (Array.isArray(j?.titles) ? j.titles : []).map(t => String(t).trim()).filter(Boolean).slice(0, 20);
      showIdeas(list, list.length ? '✨ من مساعد الكتابة — راجع العنوان قبل ما تنشر.' : 'مارجعش عناوين — جرّب تاني.');
    } catch (e) { showError(e); }
    btn.disabled = false; btn.textContent = prev;
  };
  $('#pub-sound-copy').onclick = e => copyText($('#pub-sound').value, e.currentTarget);
  $('#pub-share').onclick = async () => {
    if (!pub.lastFile) return;
    const d = pub.data?.[pub.platform] || {};
    await copyText([d.title, d.caption].filter(Boolean).join('\n\n'));
    try {
      await shareFile(pub.lastFile, d.caption);
    } catch (e) {
      if (e.name !== 'AbortError') showError(new Error('المشاركة مش متاحة: ' + e.message));
    }
  };

  const ps = getPublishSettings();
  $('#pub-signature').value = ps.signature;
  $('#pub-links').value = ps.links;
  $('#pub-hashtags').value = ps.extraHashtags;
  for (const k of ['includeText', 'includeTranslation', 'includeCredits']) $('#pub-' + k).checked = ps[k];
  const saveSettings = () => {
    setPublishSettings({
      signature: $('#pub-signature').value,
      links: $('#pub-links').value,
      extraHashtags: $('#pub-hashtags').value,
      includeText: $('#pub-includeText').checked,
      includeTranslation: $('#pub-includeTranslation').checked,
      includeCredits: $('#pub-includeCredits').checked,
    });
    refreshPublish(true);
  };
  ['#pub-signature', '#pub-links', '#pub-hashtags'].forEach(id => { $(id).onchange = saveSettings; });
  ['includeText', 'includeTranslation', 'includeCredits'].forEach(k => { $('#pub-' + k).onchange = saveSettings; });
  refreshPublish(true);
}

// ===== وضع السلسلة =====
const partsWord = n => (n >= 3 && n <= 10 ? `${n} أجزاء` : n === 2 ? 'جزأين' : `${n} جزء`);
const SER_INPUTS = { surah: 'ser-surah', from: 'ser-from', to: 'ser-to', mode: 'ser-mode', max: 'ser-max', count: 'ser-count', sizes: 'ser-sizes', basmala: 'ser-basmala', end: 'ser-end', endSec: 'ser-endsec' };

function seriesMeta(i) {
  const ser = state.series;
  return { index: i + 1, total: state.parts.length, endSlide: ser.end, endSeconds: ser.endSec };
}

function partBlock(i) {
  const ser = state.series, p = state.parts[i];
  const b = newQuranBlock(ser.surah, p.from, p.to);
  b.basmala = i === 0 && ser.basmala && p.from === 1;
  return b;
}

// مدة كل آية بالثواني (بيحمّل التلاوات، وبتتحفظ في الكاش)
async function ayahDurations(surah, from, to) {
  const reciter = findReciter(state.style.reciter);
  const out = {};
  const list = [];
  for (let a = from; a <= to; a++) list.push(a);
  let done = 0;
  const worker = async () => {
    while (list.length) {
      const a = list.shift();
      const buf = await loadAudio(ayahAudioUrls(reciter, surah, a, Q.globalAyah(surah, a)));
      out[a] = (state.style.trimSilence ? trimSilence(buf, { threshold: 0.008, pad: 0.06 }) : buf).duration;
      status('قياس مدة الآيات…', ++done / (to - from + 1));
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  let basmala = 0;
  try { basmala = (await loadAudio(basmalaUrls(reciter, surah))).duration; } catch { /* اختياري */ }
  return { durations: out, basmala };
}

async function doSplit() {
  const ser = state.series;
  const s = Q.surah(ser.surah);
  ser.from = clamp(ser.from, 1, s.count);
  ser.to = clamp(Math.max(ser.to, ser.from), ser.from, s.count);
  const gap = Number(state.style.gap) || 0;
  const overhead = 0.3 + 0.8 - gap + (ser.end ? Number(ser.endSec) + gap : 0);
  let durations = null, basmalaSec = 0;
  setBusy(true);
  try {
    try {
      const d = await ayahDurations(ser.surah, ser.from, ser.to);
      durations = d.durations;
      if (ser.basmala && ser.from === 1 && ser.surah !== 1 && ser.surah !== 9) basmalaSec = d.basmala + gap;
    } catch (e) {
      if (ser.mode === 'duration') throw new Error('التقسيم بالمدة محتاج يحمّل التلاوات، والتحميل فشل. جرّب «عدد آيات ثابت»، أو اضبط رابط الوسيط.');
    }
    state.parts = splitRange({ from: ser.from, to: ser.to, mode: ser.mode, count: ser.count, sizes: ser.sizes, maxSec: Number(ser.max) || 58, durations, gap, overhead, basmalaSec });
    status(`✅ اتقسمت لـ ${partsWord(state.parts.length)}`);
    renderParts();
  } catch (e) {
    showError(e);
  } finally {
    setBusy(false);
  }
}

function renderParts() {
  const ol = $('#ser-parts');
  ol.innerHTML = '';
  const total = state.parts.length;
  const short = state.style.aspect === '9:16';
  state.parts.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'part';
    li.dataset.i = i;
    const range = p.from === p.to ? `الآية ${Q.arabicNum(p.from)}` : `الآيات ${Q.arabicNum(p.from)}–${Q.arabicNum(p.to)}`;
    li.innerHTML = `<span class="pname"></span><span class="pinfo"></span><span class="pdur"></span>
      <button class="btn icon" type="button" data-a="open" title="افتح في المحرر والمعاينة">👁</button>
      <button class="btn icon" type="button" data-a="mp4" title="صدّر الجزء ده فيديو">🎬</button>
      <button class="btn icon" type="button" data-a="mp3" title="صدّر الجزء ده MP3">🎵</button>`;
    li.querySelector('.pname').textContent = `الجزء ${Q.arabicNum(i + 1)} من ${Q.arabicNum(total)}`;
    li.querySelector('.pinfo').textContent = range;
    const dur = li.querySelector('.pdur');
    if (p.duration != null) {
      dur.textContent = fmtDur(p.duration);
      if (short && p.duration > SHORTS_SAFE_SECONDS) { dur.classList.add('over'); dur.title = 'أطول من دقيقة'; }
    }
    li.querySelector('[data-a=open]').onclick = () => loadPart(i);
    li.querySelector('[data-a=mp4]').onclick = () => { loadPart(i); doExport('mp4'); };
    li.querySelector('[data-a=mp3]').onclick = () => { loadPart(i); doExport('mp3'); };
    ol.appendChild(li);
  });
  $('#ser-actions').hidden = !total;
  $('#ser-hint').hidden = !total;
  markParts();
}

function markParts(doneSet) {
  document.querySelectorAll('#ser-parts .part').forEach(li => {
    const i = Number(li.dataset.i);
    li.classList.toggle('active', state.activeSeries?.index === i + 1);
    if (doneSet?.has(i)) li.classList.add('done');
  });
}

function loadPart(i) {
  stop();
  state.blocks = [partBlock(i)];
  renderBlocks(true);
  state.activeSeries = seriesMeta(i);
  state.segIndex = 0;
  markParts();
  refreshPreview();
  refreshPublish(true);
}

async function exportAllParts() {
  if (state.busy || !state.parts.length) return;
  const n = state.parts.length;
  const long = state.parts.filter(p => p.duration != null && p.duration > SHORTS_SAFE_SECONDS).length;
  if (state.style.aspect === '9:16' && long && !confirm(`${long} جزء أطول من دقيقة. لو التلاوة عليها مطالبة حقوق، الشورتس دي هتتحجب على يوتيوب.\n\nتكمل؟`)) return;
  if (!confirm(`هيتصدّر ${partsWord(n)} (فيديو لكل جزء) ورا بعض. سيب الصفحة مفتوحة لحد ما يخلصوا.\nتبدأ؟`)) return;
  stop();
  setBusy(true);
  const done = new Set();
  const onLoad = p => status('تحميل محرك التحويل (مرة واحدة بس)…', p);
  try {
    for (let i = 0; i < n; i++) {
      loadPart(i);
      const project = await buildProject();
      let stage = '';
      const blob = await withProject(await exportVideo(project, p => status(`الجزء ${i + 1} من ${n}: ${stage}`, p), onLoad, s => { stage = s; status(`الجزء ${i + 1} من ${n}: ${s}`, 0); }));
      download(blob, `${baseName()}.mp4`);
      setLastExport(blob, `${baseName()}.mp4`, 'video/mp4');
      done.add(i);
      markParts(done);
    }
    status(`✅ اتصدّر ${partsWord(n)}. بيتجهز ملف الأوصاف والفصول…`);
    setBusy(false);
    await seriesInfo();
  } catch (e) {
    showError(e);
  } finally {
    setBusy(false);
  }
}

// ملف نصي فيه عنوان ووصف كل جزء + فصول الفيديو الطويل
async function seriesInfo() {
  if (!state.parts.length) return;
  const ser = state.series;
  const name = `سورة ${Q.surah(ser.surah).ar}`;
  const platform = pub.platform;
  const n = state.parts.length;
  let txt = `${name} — سلسلة من ${partsWord(n)}\nالمنصة: ${PLATFORMS[platform].name}\n\n`;
  try {
    for (let i = 0; i < n; i++) {
      const d = (await generate([partBlock(i)], { ...state.style, tvPublish: tvOn(state.style) }, Q.translation, seriesMeta(i)))[platform];
      txt += `==================== الجزء ${i + 1} ====================\n`;
      if (d.title) txt += `العنوان:\n${d.title}\n\n`;
      txt += `الوصف:\n${d.caption}\n\n`;
      if (d.tags) txt += `Tags:\n${d.tags}\n\n`;
    }

    // الفصول: بنبني النطاق كله كفيديو واحد ونقيس بداية كل جزء
    status('حساب توقيت الفصول…');
    const full = newQuranBlock(ser.surah, state.parts[0].from, state.parts[n - 1].to);
    full.basmala = ser.basmala;
    const segs = await buildSegments(true, p => status('حساب توقيت الفصول…', p), [full], null);
    const tl = buildTimeline(segs, { gap: Number(state.style.gap) || 0 });
    const starts = state.parts.map(p => (segs.find(sg => sg.kind === 'ayah' && sg.a === p.from) || segs[0]).start);
    starts[0] = 0;
    txt += `==================== فصول الفيديو الطويل (Chapters) ====================\n`;
    txt += `انسخ السطور دي في وصف فيديو السورة كاملة على يوتيوب:\n\n`;
    txt += chaptersText(state.parts, starts, name, Q.arabicNum) + '\n';
    const warn = chaptersWarnings(starts, tl.duration);
    if (warn.length) txt += `\n⚠️ ${warn.join('\n⚠️ ')}\n`;
    txt += `\nمدة الفيديو الطويل: ${fmtDur(tl.duration)} — صدّره من زرار «حمّل النطاق كله في المحرر»؛ ولو أطول من ٣ دقايق استخدم «حزمة Filmora».\n`;
    status('✅ ملف الأوصاف والفصول جاهز');
  } catch (e) {
    txt += `\n(تعذر حساب الفصول: ${e.message})\n`;
    showError(e);
  }
  download(new Blob(['﻿' + txt], { type: 'text/plain;charset=utf-8' }), `quran_${ser.surah}_series_info.txt`);
}

function setupSeries() {
  surahOptions($('#ser-surah'));
  const ser = state.series;
  const apply = () => {
    for (const [k, id] of Object.entries(SER_INPUTS)) {
      const el = $('#' + id);
      if (el.type === 'checkbox') el.checked = !!ser[k]; else el.value = ser[k];
    }
    document.querySelectorAll('.ser-when').forEach(el => { el.hidden = el.dataset.mode !== ser.mode; });
    $('#ser-basmala').disabled = ser.surah === 1 || ser.surah === 9;
  };
  apply();
  for (const [k, id] of Object.entries(SER_INPUTS)) {
    const el = $('#' + id);
    el.addEventListener('change', () => {
      let v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value;
      if (k === 'surah') { v = Number(v); ser.from = 1; ser.to = Q.surah(v).count; }
      ser[k] = v;
      save('series', ser);
      apply();
    });
  }
  // التفعيل اختياري: لما يتقفل، البرنامج بيرجع يشتغل عادي من غير «الجزء ٣ من ١٢» ولا شاشة النهاية
  const setEnabled = on => {
    ser.enabled = on;
    save('series', ser);
    $('#ser-enabled').checked = on;
    $('#ser-body').hidden = !on;
    if (!on && state.activeSeries) {
      state.activeSeries = null;
      markParts();
      refreshPreview();
      refreshPublish(true);
    }
  };
  setEnabled(!!ser.enabled);
  $('#ser-enabled').onchange = () => setEnabled($('#ser-enabled').checked);
  $('#ser-split').onclick = doSplit;
  $('#ser-full').onclick = () => {
    const b = newQuranBlock(ser.surah, ser.from, ser.to);
    b.basmala = ser.basmala && ser.from === 1;
    state.blocks = [b];
    renderBlocks();
    refreshPublish(true);
    status(`اتحمّل ${Q.surah(ser.surah).ar} (${ser.from}–${ser.to}) في المحرر. للفيديو الطويل اختار مقاس 16:9.`);
  };
  $('#ser-export-all').onclick = exportAllParts;
  $('#ser-info').onclick = async () => {
    if (state.busy) return;
    setBusy(true);
    try { await seriesInfo(); } finally { setBusy(false); }
  };
}

// ===== التنظيم: الخطوات وشريط الموبايل =====
function showTab(name, scroll = true) {
  if (name === 'look') { renderCardLooks(); if (lookTarget) showLookInputs(); } // أسماء الكروت ممكن تكون اتغيّرت
  document.querySelectorAll('#steps [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('.tab-panel').forEach(p => { p.hidden = p.dataset.panel !== name; });
  save('tab', name);
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  if (scroll) $('#steps').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const TABS = ['content', 'audio', 'look', 'export'];

function setupLayout() {
  $('#steps').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); };
  document.querySelectorAll('[data-next]').forEach(b => { b.onclick = () => showTab(b.dataset.next); });
  // رابط مباشر لأي خطوة: …/#content أو #audio أو #look أو #export
  const fromHash = () => TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : null;
  showTab(fromHash() || load('tab', 'content'), false);
  window.addEventListener('hashchange', () => { const t = fromHash(); if (t) showTab(t); });
  // اختصارات: Alt + 1 / 2 / 3 / 4
  document.addEventListener('keydown', e => {
    if (!e.altKey) return;
    const i = ['1', '2', '3', '4'].indexOf(e.key);
    if (i !== -1) { e.preventDefault(); showTab(TABS[i]); }
  });
  // زرار «السابق» جنب «التالي»
  document.querySelectorAll('[data-next]').forEach(b => {
    const panel = b.closest('.tab-panel').dataset.panel;
    const prev = TABS[TABS.indexOf(panel) - 1];
    if (!prev) return;
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'btn'; back.textContent = '→ السابق';
    back.onclick = () => showTab(prev);
    b.before(back);
  });
  const last = document.querySelector('.tab-panel[data-panel=export]');
  const row = document.createElement('div');
  row.className = 'btn-row end';
  row.innerHTML = '<button class="btn" type="button">→ السابق</button><button class="btn" type="button">↺ ابدأ فيديو جديد من الخطوة ١</button>';
  row.children[0].onclick = () => showTab('look');
  row.children[1].onclick = () => showTab('content');
  last.appendChild(row);
  $('#mb-play').onclick = () => { window.scrollTo({ top: 0, behavior: 'smooth' }); player ? stop() : play(); };
  $('#mb-export').onclick = () => { showTab('export'); };
  $('#mb-share').onclick = () => { showTab('export'); if (!$('#pub-share').disabled) $('#pub-share').click(); };
}

// ===== حفظ المشروع وفتحه =====
async function blobToDataUrl(blob) {
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
}

// المشروع كله (المقاطع والشكل والأصوات) كـ object — للحفظ في ملف أو جوه الفيديو
async function projectData() {
    const audios = {};
    const blocks = structuredClone(state.blocks);
    for (const [id, au] of hadithAudio) {
      const b = blocks.find(x => x.id === id);
      if (!b) continue;
      let buf = au.buffer;
      // التلاوة المرفوعة: بنحفظ المقطع المختار بس مش السورة كلها
      if (b.type === 'quran' && b.rec) {
        const st = b.rec.start || 0, en = b.rec.end || buf.duration;
        buf = sliceBuffer(buf, st, en);
        b.rec = { ...b.rec, start: 0, end: buf.duration, marks: (b.rec.marks || []).map(t => t - st).filter(t => t > 0 && t < buf.duration) };
      }
      audios[id] = { name: au.name, kind: au.kind || '', data: await blobToDataUrl(bufferToWavBlob(buf)) };
    }
    return { app: 'quran-clip-studio', version: 1, savedAt: new Date().toISOString(), blocks, style: state.style, series: state.series, audios };
}

// ===== المشروع جوه ملف الـ MP4 =====
// بنحط المشروع في «free box» في آخر الملف: البرامج والمنصات بتتجاهله، والفيديو بيشتغل عادي.
// ولما ترفع الفيديو تاني من «📂 فتح» البرنامج بيرجّع المشروع منه.
const PROJ_MAGIC = 'QCSPROJ1';
async function withProject(blob) {
  try {
    const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (String.fromCharCode(...head.slice(4, 8)) !== 'ftyp') return blob; // مش MP4
    const json = new TextEncoder().encode(PROJ_MAGIC + JSON.stringify(await projectData()));
    const box = new Uint8Array(8 + json.length);
    new DataView(box.buffer).setUint32(0, box.length);
    box.set([0x66, 0x72, 0x65, 0x65], 4); // 'free'
    box.set(json, 8);
    return new Blob([blob, box], { type: blob.type || 'video/mp4' });
  } catch (e) {
    console.warn('تعذر حفظ المشروع جوه الفيديو', e);
    return blob;
  }
}

// بيمشي على صناديق الـ MP4 من غير ما يقرا الملف كله، ويدوّر على صندوق المشروع
async function projectFromVideo(file) {
  let off = 0;
  for (let guard = 0; off + 8 <= file.size && guard < 10000; guard++) {
    const h = new DataView(await file.slice(off, off + 16).arrayBuffer());
    let size = h.getUint32(0);
    const type = String.fromCharCode(h.getUint8(4), h.getUint8(5), h.getUint8(6), h.getUint8(7));
    if (size === 1) size = Number(h.getBigUint64(8));
    else if (size === 0) size = file.size - off;
    if (size < 8) return null;
    if (type === 'free' && size > 8 + PROJ_MAGIC.length) {
      const magic = await file.slice(off + 8, off + 8 + PROJ_MAGIC.length).text();
      if (magic === PROJ_MAGIC) return JSON.parse(await file.slice(off + 8 + PROJ_MAGIC.length, off + size).text());
    }
    off += size;
  }
  return null;
}

async function openProject(proj) {
      if (proj.app !== 'quran-clip-studio' || !Array.isArray(proj.blocks)) throw new Error('ده مش ملف مشروع من البرنامج');
      stop();
      state.blocks = proj.blocks;
      state.style = { ...T.DEFAULT_STYLE, ...proj.style, bgType: state.mediaList.length && state.style.bgType === 'media' ? 'media' : proj.style?.bgType === 'media' && !state.media ? 'gradient' : proj.style?.bgType, banner: '' };
      if (proj.series) { Object.assign(state.series, proj.series); save('series', state.series); }
      hadithAudio.clear();
      for (const [id, au] of Object.entries(proj.audios || {})) {
        const blob = await (await fetch(au.data)).blob();
        setHadithAudio({ id }, await decode(await blob.arrayBuffer()), au.name, blob, au.kind || '');
      }
      applyStyleToInputs();
      renderBlocks();
      refreshPublish(true);
      persist();
      showTab('content');
}

function setupProject() {
  $('#proj-save').onclick = async () => {
    const proj = await projectData();
    const first = state.blocks[0];
    const name = first?.type === 'quran' ? `${Q.surah(first.surah).tr}_${first.from}-${first.to}` : baseName();
    download(new Blob([JSON.stringify(proj)], { type: 'application/json' }), `مشروع_${name}.json`);
    status('✅ المشروع اتحفظ. افتحه بعدين من «📂 فتح». (الخلفية وصوت الخلفية مش بيتحفظوا — اختارهم تاني)');
  };
  $('#proj-open').onchange = async () => {
    const file = $('#proj-open').files[0];
    $('#proj-open').value = '';
    if (!file) return;
    try {
      // فيديو متصدّر من البرنامج: المشروع جواه
      if (/^video\//.test(file.type) || /\.(mp4|m4v|mov)$/i.test(file.name)) {
        const proj = await projectFromVideo(file).catch(() => null);
        if (!proj) {
          if (confirm(`الفيديو «${file.name}» مفيهوش بيانات مشروع (اتصدّر قبل التحديث ده، أو من برنامج تاني، أو اتنزّل من المنصة بعد ما اتعدّل).\n\nتحب تستخدمه كخلفية بدل كده؟`)) {
            await setMedia(file, true);
            showTab('look');
            status(`✅ «${file.name}» اتضاف للخلفيات.`);
          }
          return;
        }
        await openProject(proj);
        status(`✅ رجّعت المشروع من الفيديو «${file.name}» (${proj.blocks.length} مقطع) — عدّل وصدّر تاني.`);
        return;
      }
      const proj = JSON.parse(await file.text());
      await openProject(proj);
      status(`✅ اتفتح المشروع (${proj.blocks.length} مقطع)`);
    } catch (e) {
      showError(new Error('تعذر فتح المشروع: ' + e.message));
    }
  };
}

// ===== طابور التصدير =====
const queue = { items: load('queue', []), running: false, stopAfter: false };
const saveQueue = () => save('queue', queue.items.map(({ error, ...it }) => it));
const QUEUE_PLATFORMS = ['tiktok', 'instagram', 'facebook'];

function quranRefBlock(r, basmala) {
  const b = newQuranBlock(r.surah, r.from, r.to);
  b.basmala = basmala && r.from === 1 && r.surah !== 1 && r.surah !== 9;
  return b;
}

const refLabel = r => `${Q.surah(r.surah).ar} ${r.from === r.to ? Q.arabicNum(r.from) : `${Q.arabicNum(r.from)}–${Q.arabicNum(r.to)}`}`;

function blocksLabel(blocks) {
  const names = blocks.map(b => b.type === 'quran' ? refLabel(b)
    : b.type === 'zikr' ? (b.custom ? (b.label || 'نص خاص') : 'ذكر') : `حديث ${collection(b.col)?.name || b.col} ${b.number}`);
  return names.length > 2 ? `${names.slice(0, 2).join(' + ')} + ${names.length - 2} كمان` : names.join(' + ');
}

function renderQueue() {
  const ol = $('#q-list');
  ol.innerHTML = '';
  queue.items.forEach((it, i) => {
    const li = document.createElement('li');
    li.className = 'part' + (it.done ? ' done' : '') + (it.error ? ' err' : '') + (it.running ? ' running' : '');
    li.innerHTML = `<span class="pname"></span><span class="pinfo"></span>
      <button class="btn icon" type="button" data-a="open" title="افتح في المحرر">👁</button>
      <button class="btn icon" type="button" data-a="del" title="شيل من الطابور">✕</button>`;
    li.querySelector('.pname').textContent = `${Q.arabicNum(i + 1)}. ${it.label}`;
    li.querySelector('.pinfo').textContent = it.error ? `⚠️ ${it.error}` : it.running ? '⏳ بيتصدّر…' : it.done ? '✅ خلص' : '';
    li.querySelector('[data-a=open]').onclick = () => {
      if (queue.running) return;
      stop();
      state.blocks = structuredClone(it.blocks);
      renderBlocks();
      refreshPublish(true);
      showTab('content');
    };
    li.querySelector('[data-a=del]').onclick = () => {
      if (queue.running) return;
      queue.items.splice(i, 1);
      saveQueue();
      renderQueue();
    };
    ol.appendChild(li);
  });
  const pending = queue.items.filter(it => !it.done).length;
  if (posts) updateDupWarn();
  $('#q-run').textContent = queue.running ? '⏳ شغّال…' : `▶ ابدأ الطابور${pending ? ` (${Q.arabicNum(pending)})` : ''}`;
  $('#q-run').disabled = queue.running || !pending;
  $('#q-stop').hidden = !queue.running;
}

function renderQueueTemplates() {
  const sel = $('#q-template'), cur = sel.value;
  sel.innerHTML = '<option value="">الشكل الحالي (الخطوة ٣)</option>' +
    Object.keys(T.listTemplates()).map(n => `<option>${escapeHtml(n)}</option>`).join('');
  sel.value = cur && T.listTemplates()[cur] ? cur : '';
}

async function runQueue() {
  if (state.busy || queue.running) return;
  const todo = queue.items.filter(it => !it.done);
  if (!todo.length) return;
  const kind = $('#q-kind').value;
  const tplName = $('#q-template').value;
  stop();
  const saved = { blocks: state.blocks, style: state.style, activeSeries: state.activeSeries };
  if (tplName) {
    const tpl = T.listTemplates()[tplName];
    state.style = { ...T.DEFAULT_STYLE, ...tpl, ...keepBgTiming(tpl), keyGlow: tpl.keyGlow ?? state.style.keyGlow ?? '', script: state.style.script || 'uthmani', bgType: tpl.bgType === 'media' && !state.media ? 'gradient' : tpl.bgType, banner: '' };
  }
  queue.running = true;
  queue.stopAfter = false;
  setBusy(true);
  const onLoad = p => status('تحميل محرك التحويل (مرة واحدة بس)…', p);
  const captions = [];
  let n = 0;
  try {
    for (const it of todo) {
      if (queue.stopAfter) break;
      n++;
      const tag = `المقطع ${Q.arabicNum(n)} من ${Q.arabicNum(todo.length)}`;
      it.running = true;
      it.error = '';
      renderQueue();
      try {
        state.blocks = structuredClone(it.blocks);
        state.activeSeries = null;
        const project = await buildProject();
        const d = project.timeline.duration;
        const num = String(queue.items.indexOf(it) + 1).padStart(2, '0');
        const name = `${num}_${baseName()}`;
        const wantMp4 = ['mp4', 'both', 'mp4+filmora'].includes(kind);
        const wantMp3 = ['mp3', 'both'].includes(kind);
        if (kind.includes('filmora')) {
          status(`${tag}: حزمة Filmora…`, null);
          download(await exportFilmoraPackage(project), `${name}_filmora.zip`);
        }
        if (wantMp4) {
          if (d > MAX_VIDEO_SECONDS) throw new Error(`مدته ${fmtDur(d)}، أطول من ٣ دقايق — صدّره MP3 أو حزمة Filmora`);
          let stage = '';
          const blob = await withProject(await exportVideo(project, p => status(`${tag}: ${stage}`, p), onLoad, s => { stage = s; status(`${tag}: ${s}`, 0); }));
          download(blob, `${name}.mp4`);
          setLastExport(blob, `${name}.mp4`, 'video/mp4');
          logExperiment(`${name}.mp4`, d);
        }
        if (wantMp3) {
          const blob = await exportAudio('mp3', project.timeline, p => status(`${tag}: MP3…`, p), onLoad);
          download(blob, `${name}.mp3`);
        }
        const g = await generate(it.blocks, { ...state.style, tvPublish: tvOn(state.style) }, Q.translation, null);
        captions.push({ name, label: it.label, dur: fmtDur(d), g });
        it.done = true;
      } catch (e) {
        console.error(e);
        it.error = e.message || String(e);
      }
      it.running = false;
      saveQueue();
      renderQueue();
    }
    if (captions.length) {
      let txt = `طابور التصدير — ${new Date().toLocaleString('ar-EG')}\nانسخ العنوان والوصف لكل فيديو وانت بتجدوله.\n\n`;
      for (const c of captions) {
        txt += `==================== ${c.name} — ${c.label} (${c.dur}) ====================\n`;
        for (const p of QUEUE_PLATFORMS) {
          const d = c.g[p];
          if (!d) continue;
          txt += `\n--- ${PLATFORMS[p].name} ---\n`;
          if (PLATFORMS[p].title && d.title) txt += `${d.title}\n\n`;
          txt += `${d.caption}\n`;
        }
        txt += '\n';
      }
      download(new Blob(['﻿' + txt], { type: 'text/plain;charset=utf-8' }), 'queue_captions.txt');
    }
    const failed = todo.filter(it => it.error).length;
    status(`✅ خلص ${Q.arabicNum(captions.length)} مقطع${failed ? ` — و ${Q.arabicNum(failed)} فيهم مشكلة (مكتوبة جنبهم)` : ''}${queue.stopAfter ? ' — اتوقف بطلبك' : ''}`, null, !!failed && !captions.length);
  } finally {
    Object.assign(state, saved);
    queue.running = false;
    setBusy(false);
    renderBlocks(true);
    renderQueue();
  }
}

function setupQueue() {
  renderQueueTemplates();
  $('#q-template').onfocus = renderQueueTemplates;
  $('#q-add').onclick = () => {
    const { ok, bad } = parseRefs($('#q-input').value, Q.surahs());
    for (const r of ok) queue.items.push({ id: uid(), label: refLabel(r), blocks: [quranRefBlock(r, $('#q-basmala').checked)], done: false });
    $('#q-input').value = bad.join('\n');
    saveQueue();
    renderQueue();
    if (bad.length) status(`اتضاف ${Q.arabicNum(ok.length)}. السطور اللي فضلت في الخانة مش مفهومة — اكتبها زي «يوسف 4-6» أو «12:4-6»`, null, true);
    else if (ok.length) status(`✅ اتضاف ${Q.arabicNum(ok.length)} مقطع للطابور`);
  };
  $('#q-add-current').onclick = () => {
    if (!state.blocks.length) return;
    if (!confirmGrades()) return;
    queue.items.push({ id: uid(), label: blocksLabel(state.blocks), blocks: structuredClone(state.blocks), done: false });
    saveQueue();
    renderQueue();
    status('✅ المحتوى الحالي اتضاف للطابور');
  };
  $('#q-run').onclick = runQueue;
  $('#q-stop').onclick = () => { queue.stopAfter = true; status('هيقف بعد المقطع الحالي…'); };
  $('#q-clear-done').onclick = () => { if (queue.running) return; queue.items = queue.items.filter(it => !it.done); saveQueue(); renderQueue(); };
  $('#q-clear').onclick = () => {
    if (queue.running || !queue.items.length || !confirm('تفضّي الطابور كله؟')) return;
    queue.items = [];
    saveQueue();
    renderQueue();
  };
  renderQueue();
}

// ===== 🔴 البث المباشر =====
// قايمة بتشتغل ورا بعض في نافذة لوحدها (OBS بياخدها). كل عنصر بيتقسم لأجزاء صغيرة،
// والجزء الجاي بيتجهّز وهو الحالي شغال، فالبث مايقفش. الرسم ماشي على توقيت نافذة البث نفسها.
const LIVE_CHUNK = 10; // أقصى عدد آيات في الجزء الواحد (عشان الذاكرة)
const live = {
  items: load('liveQueue', []), opts: { aspect: '16:9', mode: 'text', after: 'loop', badge: true, next: true, title: '', ...load('liveOpts', {}) },
  win: null, ac: null, canvas: document.createElement('canvas'), on: false, amb: null, t0: 0,
  pos: null, cur: null, nextJob: null, countdownEnd: 0, raf: 0, msg: '', session: 0,
};
const saveLive = () => { save('liveQueue', live.items.map(({ id, label, blocks, reciter, video, dur }) => ({ id, label, blocks, reciter, video, dur }))); save('liveOpts', live.opts); };
// فيديوهات القايمة (ملفات MP4 متصدّرة قبل كده) — الملفات نفسها في IndexedDB
const liveFiles = new Map();
async function liveVideoFile(it) {
  if (!liveFiles.has(it.id)) liveFiles.set(it.id, await loadLiveVideo(it.id));
  return liveFiles.get(it.id);
}

// أجزاء العنصر: السورة الطويلة بتتقسم كل LIVE_CHUNK آية (البسملة مع أول جزء بس)
function liveParts(it) {
  if (it.video) return [[]]; // الفيديو جزء واحد
  const parts = [];
  let other = [];
  for (const b of it.blocks) {
    if (b.type !== 'quran' || b.rec || b.to - b.from < LIVE_CHUNK) { other.push(b); continue; }
    if (other.length) { parts.push(other); other = []; }
    for (let a = b.from; a <= b.to; a += LIVE_CHUNK) {
      parts.push([{ ...b, id: uid(), from: a, to: Math.min(b.to, a + LIVE_CHUNK - 1), basmala: b.basmala && a === b.from }]);
    }
  }
  if (other.length) parts.push(other);
  return parts;
}

// بيجهّز جزء (تحميل التلاوة وبناء الصوت) — بقارئ العنصر نفسه
async function liveBuild(it, part) {
  if (it.video) {
    const file = await liveVideoFile(it);
    if (!file) throw new Error(`ملف الفيديو «${it.label}» مش موجود في المتصفح ده — ارفعه تاني`);
    return { video: file, label: it.label };
  }
  const saved = state.style;
  state.style = { ...saved, reciter: it.reciter || saved.reciter };
  const p = buildSegments(true, null, part, null);
  state.style = saved; // buildSegments بياخد نسخته من الإعدادات أول ما يبدأ
  let segs = await p;
  if (saved.intro && segs[0]?.kind === 'title') segs = segs.slice(1); // الافتتاحية للريلز بس
  segs = segs.filter(s => s.kind !== 'bumper'); // المقدمة والخاتمة للفيديوهات بس، مش في البث
  if (!segs.length) throw new Error('الجزء فاضي');
  const timeline = buildTimeline(segs, { gap: Number(saved.gap) || 0, ambient: state.ambient?.buffer, ambientVolume: state.ambient ? state.ambientVolume : 0, recFx: saved.recFx || '' });
  return { segs, timeline, label: it.label };
}

// اللي بعد الموضع ده (ولو القايمة خلصت: حسب الاختيار)
function liveNextPos(pos) {
  if (!live.items.length) return null;
  if (pos) {
    const i = live.items.findIndex(x => x.id === pos.id);
    if (i >= 0 && pos.part + 1 < liveParts(live.items[i]).length) return { id: pos.id, part: pos.part + 1 };
    if (i >= 0 && i + 1 < live.items.length) return { id: live.items[i + 1].id, part: 0 };
    if (i < 0) return { id: live.items[0].id, part: 0 };
    if (live.opts.after === 'loop') return { id: live.items[0].id, part: 0 };
    if (live.opts.after === 'next') {
      const it = liveContinue(live.items[i]);
      if (it) { live.items.push(it); saveLive(); renderLive(); return { id: it.id, part: 0 }; }
    }
    return null;
  }
  return { id: live.items[0].id, part: 0 };
}

// «يكمّل اللي بعده في المصحف»: نفس الطول من بعد آخر آية، أو السورة اللي بعدها كاملة
function liveContinue(it) {
  const q = [...it.blocks].reverse().find(b => b.type === 'quran' && !b.rec);
  if (!q) return null;
  const s = Q.surah(q.surah);
  let r;
  if (q.from === 1 && q.to === s.count) {
    const n = q.surah % 114 + 1;
    r = { surah: n, from: 1, to: Q.surah(n).count };
  } else if (q.to < s.count) {
    r = { surah: q.surah, from: q.to + 1, to: Math.min(s.count, q.to + 1 + (q.to - q.from)) };
  } else {
    r = { surah: q.surah % 114 + 1, from: 1, to: Q.surah(q.surah % 114 + 1).count };
  }
  return { id: uid(), label: refLabel(r), blocks: [quranRefBlock(r, true)], reciter: it.reciter };
}

function liveItemAt(pos) { return pos && live.items.find(x => x.id === pos.id); }

// يجهّز الجزء الجاي في الخلفية
function livePrepareNext() {
  const pos = liveNextPos(live.pos);
  const it = liveItemAt(pos);
  if (!it) { live.nextJob = null; return; }
  const part = liveParts(it)[pos.part];
  live.nextJob = { pos, promise: liveBuild(it, part).catch(e => ({ error: e })) };
}

async function liveAdvance() {
  if (!live.on) return;
  if (!live.nextJob) livePrepareNext();
  const job = live.nextJob;
  live.cur = null;
  // القايمة خلصت: شاشة الانتظار (والموضع بيفضل، عشان أي حاجة تتضاف بعدين تشتغل هي)
  if (!job) { live.msg = ''; renderLive(); return; }
  live.msg = '⏳ بيجهّز…';
  renderLive();
  const proj = await job.promise;
  if (!live.on || live.nextJob !== job) return;
  live.nextJob = null;
  live.pos = job.pos;
  if (proj.error) {
    // جزء فشل (نت أو قارئ): نسيبه ونكمّل، من غير ما البث يقف
    live.msg = '⚠️ ' + (proj.error.message || proj.error).split('\n')[0];
    renderLive();
    const ses = live.session;
    setTimeout(() => { if (live.session === ses) liveAdvance(); }, 1500);
    return;
  }
  if (proj.video) {
    // فيديو جاهز: بيتعرض زي ما هو (بصوته)، ولما يخلص نكمّل
    // الفيديو جوه نافذة البث نفسها (هي اللي لازم تفضل ظاهرة) عشان المتصفح مايوقفوش لو نافذة البرنامج اتصغّرت
    const doc = live.win && !live.win.closed ? live.win.document : document;
    const v = doc.createElement('video');
    v.src = URL.createObjectURL(proj.video);
    v.playsInline = true;
    v.style.cssText = 'position:fixed;left:0;top:0;width:160px;height:90px;z-index:-1;pointer-events:none'; // ورا الرسم (لو مخفي خالص المتصفح بيوقفه)
    doc.body.appendChild(v);
    const stopV = () => { v.pause(); v.remove(); URL.revokeObjectURL(v.src); };
    v.onended = () => { if (live.cur?.video === v) { stopV(); liveAdvance(); } };
    v.onerror = () => { if (live.cur?.video === v) { stopV(); live.msg = `⚠️ تعذر تشغيل «${proj.label}»`; live.cur = null; renderLive(); const ses = live.session; setTimeout(() => { if (live.session === ses) liveAdvance(); }, 1500); } };
    live.cur = { label: proj.label, video: v, stopV, segs: [], src: { stop: stopV } };
    live.msg = '';
    try { await v.play(); } catch { v.muted = true; await v.play().catch(() => {}); live.msg = '⚠️ المتصفح منع الصوت — اضغط في صفحة البرنامج مرة'; }
    renderLive();
    livePrepareNext();
    return;
  }
  const ac = live.ac;
  const buf = ac.createBuffer(2, proj.timeline.left.length, 44100);
  buf.copyToChannel(proj.timeline.left, 0);
  buf.copyToChannel(proj.timeline.right, 1);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const analyser = ac.createAnalyser();
  analyser.fftSize = 1024;
  src.connect(analyser).connect(ac.destination);
  const startAt = ac.currentTime + 0.1;
  src.start(startAt);
  const list = state.style.bgType === 'media' ? state.mediaList : [];
  live.cur = { ...proj, src, analyser, startAt, duration: proj.timeline.duration, bgSched: list.length > 1 ? bgSchedule(proj.segs, proj.timeline.duration, list.length, state.style, list.map(m => m.secs)) : null };
  src.onended = () => { if (live.cur?.src === src) liveAdvance(); };
  live.msg = '';
  renderLive();
  livePrepareNext();
}

// وضع المناظر من غير قايمة (صوت طبيعة أو سكوت)
const liveScenicOnly = () => live.opts.mode === 'ambient' || live.opts.mode === 'silent';
function liveScenicStart() {
  if (!live.on) return;
  live.t0 = live.ac.currentTime;
  if (live.opts.mode === 'ambient' && state.ambient?.buffer) {
    const src = live.ac.createBufferSource();
    src.buffer = state.ambient.buffer;
    src.loop = true;
    const g = live.ac.createGain();
    g.gain.value = Math.max(0.05, Math.min(1, state.ambientVolume * 3)); // لوحده من غير تلاوة: أعلى من مستوى الخلفية
    src.connect(g).connect(live.ac.destination);
    src.start();
    live.amb = src;
  }
  renderLive();
}

// فيديوهات الخلفية بتاعة البث: نسخة جوه نافذة البث نفسها. النسخة اللي في صفحة البرنامج المتصفح بيبطّأها
// أو يوقفها لما الصفحة تتصغّر أو تبقى ورا، فالمنظر كان بيقف في البث
const liveBgEls = new Map();
function liveBgPrune() {
  const keep = new Map(state.mediaList.map(m => [m.id, m.url]));
  for (const [id, v] of liveBgEls) {
    if (keep.get(id) !== v.src) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); liveBgEls.delete(id); }
  }
}
function liveBg(m) {
  if (!m || m.kind !== 'video' || !live.win || live.win.closed) return m;
  let v = liveBgEls.get(m.id);
  if (!v || v.ownerDocument !== live.win.document) {
    v = live.win.document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, src: m.url });
    v.style.cssText = 'position:fixed;left:0;top:0;width:160px;height:90px;z-index:-1;pointer-events:none';
    live.win.document.body.appendChild(v);
    v.play().catch(() => {});
    liveBgEls.set(m.id, v);
  }
  if (v.paused) v.play().catch(() => {});
  return { ...m, el: v };
}
const LIVE_FPS = 30; // البث 30 فريم — الرسم أكتر من كده تقل على الجهاز من غير فايدة

// رسم فريم البث
function liveDraw(now) {
  const win = live.win;
  if (!live.on) return;
  if (!win || win.closed) { liveStop(); status('نافذة البث اتقفلت — البث وقف.'); return; }
  if (now && live.lastFrame && now - live.lastFrame < 1000 / LIVE_FPS - 4) { live.raf = win.requestAnimationFrame(liveDraw); return; }
  live.lastFrame = now || 0;
  // الخلفيات اللي اتشالت أو اتغيّرت: نوقف الفيديو بتاعها (كل 5 ثواني)
  if (!live.lastPrune || live.lastFrame - live.lastPrune > 5000) { live.lastPrune = live.lastFrame; liveBgPrune(); }
  const { w: W, h: H } = ASPECTS[live.opts.aspect] || ASPECTS['16:9'];
  const c = live.canvas;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d');
  const all = state.style.bgType === 'media' ? state.mediaList : [];
  // 🎛️ خلفية أو مجموعة خلفيات مختارة من غرفة التحكم
  const sub = ctrl.bgNames ? all.filter(m => ctrl.bgNames.has(m.file.name)) : null;
  const list = sub?.length ? sub : all;
  const cur = live.cur;
  const t = cur ? live.ac.currentTime - cur.startAt : 0;
  let bg = list[0] || bgMedia(), prev = null, alpha = 1;
  if (sub?.length) {
    if (sub.length > 1) {
      const every = Math.max(6, Number(state.style.bgEvery) || 12), sec = (now || 0) / 1000;
      const k = Math.floor(sec / every) % sub.length, x = sec % every;
      bg = sub[k];
      if (state.style.bgFade !== false && x < 1) { prev = sub[(k - 1 + sub.length) % sub.length]; alpha = x; }
    }
  } else if (cur?.bgSched) {
    const p = pickBg(cur.bgSched, Math.max(0, t), state.style.bgFade !== false ? 0.6 : 0);
    bg = list[p.cur.k]; prev = p.prev && list[p.prev.k]; alpha = p.alpha;
  } else if (liveScenicOnly() && list.length > 1 && live.t0) {
    // من غير قايمة: كل خلفية بمدتها (أو كل «bgEvery» ثانية، أقل حاجة 8)، ودوران على طول
    const every = Math.max(8, Number(state.style.bgEvery) || 15);
    const durs = list.map(m => (m.kind === 'video' && m.secs ? Math.max(every, m.secs) : every));
    const total = durs.reduce((a, b) => a + b, 0);
    let x = (live.ac.currentTime - live.t0) % total, k = 0;
    while (x >= durs[k]) { x -= durs[k]; k++; }
    bg = list[k];
    const fade = state.style.bgFade !== false ? 1.2 : 0;
    if (fade && x < fade) { prev = list[(k - 1 + list.length) % list.length]; alpha = x / fade; }
  }
  g.clearRect(0, 0, W, H);
  const drawBgs = () => {
    if (prev) drawBackground(g, W, H, state.style, liveBg(prev));
    g.globalAlpha = alpha;
    drawBackground(g, W, H, state.style, liveBg(bg));
    g.globalAlpha = 1;
  };
  if (ctrl.fx.kenburns && !cur?.video) FX.kenBurns(g, W, H, (now || 0) / 1000, drawBgs); else drawBgs();
  if (!cur?.video) ctrl.particles.draw(g, W, H, now || performance.now());
  if (!cur?.video) BR.drawLight(g, W, H, state.style, (now || performance.now()) / 1000);
  const unit = Math.min(W, H) / 1080;
  const scenic = live.opts.mode !== 'text';
  const counting = live.countdownEnd > Date.now();
  if (cur?.video) {
    // الفيديو الجاهز: لو مقاسه مختلف عن البث، بيتحط في النص وورا منه نفس الفيديو مكبّر وضبابي
    const v = cur.video, vw = v.videoWidth || W, vh = v.videoHeight || H;
    const fit = Math.min(W / vw, H / vh), cover = Math.max(W / vw, H / vh);
    if (Math.abs(vw / vh - W / H) > 0.02) {
      g.save(); g.filter = 'blur(40px) brightness(.6)';
      g.drawImage(v, (W - vw * cover) / 2, (H - vh * cover) / 2, vw * cover, vh * cover);
      g.restore();
    }
    g.drawImage(v, (W - vw * fit) / 2, (H - vh * fit) / 2, vw * fit, vh * fit);
  } else if (scenic && !counting) {
    // مناظر بس: من غير أي كتابة
  } else if (cur) {
    let i = 0;
    for (let k = 0; k < cur.segs.length; k++) if (cur.segs[k].start <= t + 0.05) i = k;
    const seg = cur.segs[i];
    drawOverlay(g, W, H, { ...seg, age: t - seg.start, ...(seg.wordTimes ? { wordCount: WT.shownAt(seg.wordTimes, t - seg.start) } : {}) }, state.style);
    if (state.style.waveform) drawWave(g, W, H, cur.analyser, state.style.accent);
  } else {
    // شاشة الانتظار / العد التنازلي
    const left = Math.max(0, Math.ceil((live.countdownEnd - Date.now()) / 1000));
    const title = live.opts.title || 'قرآن يريح القلب 🤍';
    const sub = left ? `البث يبدأ بعد ${Q.arabicNum(Math.floor(left / 60))}:${Q.arabicNum(String(left % 60).padStart(2, '0'))}` : (live.msg || (live.items.length ? '' : 'انتظرونا'));
    drawOverlay(g, W, H, { kind: 'title', text: title, sub, label: '', footer: '' }, state.style);
  }
  // الشارات الصغيرة: «تلاوة مسجّلة» و«التالي»
  g.save();
  g.font = `600 ${Math.round(30 * unit)}px ${TEXT_FONT}`;
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  const pill = (text, x, y, color) => {
    const w = g.measureText(text).width + 36 * unit, h = 52 * unit;
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.beginPath(); g.roundRect(x - w, y, w, h, h / 2); g.fill();
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(text, x - w / 2, y + h / 2 + 2 * unit);
  };
  const m = 28 * unit;
  if (live.opts.badge && cur && !scenic) pill('● تلاوة مسجّلة', W - m, m, '#ffb4b4');
  const ni = live.nextJob && liveItemAt(live.nextJob.pos);
  const tickerBottom = ctrl.fx.ticker.on && !ctrl.fx.ticker.top ? 70 * unit : 0;
  if (live.opts.next && cur && !scenic && ni && ni.id !== live.pos?.id) pill(`التالي: ${ni.label}`, W - m, H - m - 52 * unit - tickerBottom, '#ffffff');
  g.restore();
  let curSeg = null;
  if (cur && !cur.video && cur.segs.length) { curSeg = cur.segs[0]; for (const sg of cur.segs) if (sg.start <= t + 0.05) curSeg = sg; }
  ctrlDrawOverlays(g, W, H, now || performance.now(), curSeg, cur);
  // للنافذة (بحجمها)
  const out = win.document.getElementById('c');
  if (out) {
    if (out.width !== W || out.height !== H) { out.width = W; out.height = H; }
    out.getContext('2d').drawImage(c, 0, 0);
  }
  live.raf = win.requestAnimationFrame(liveDraw);
}

function liveOpenWindow() {
  const { w, h } = ASPECTS[live.opts.aspect] || ASPECTS['16:9'];
  const k = Math.min(1, (screen.availWidth * 0.6) / w, (screen.availHeight * 0.8) / h);
  const win = window.open('', 'qcs-live', `popup,width=${Math.round(w * k)},height=${Math.round(h * k)}`);
  if (!win) return null;
  win.document.open();
  win.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>🔴 بث — ${escapeHtml(live.opts.title || 'قرآن يريح القلب')}</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{width:100vw;height:100vh;object-fit:contain;display:block}</style></head>
<body><canvas id="c"></canvas></body></html>`);
  win.document.close();
  win.addEventListener('keydown', ctrlHotkey); // أزرار المشاهد شغالة كمان لو نافذة البث هي اللي عليها التركيز
  return win;
}

async function liveStart() {
  if (live.on) return;
  const win = liveOpenWindow();
  if (!win) { alert('المتصفح منع فتح نافذة البث. اسمح بالنوافذ المنبثقة (Pop-ups) للموقع ده وجرّب تاني.'); return; }
  live.win = win;
  live.on = true;
  const ses = ++live.session;
  live.ac = new AudioContext({ sampleRate: 44100 });
  live.pos = null; live.cur = null; live.nextJob = null;
  for (const m of state.mediaList) if (m.kind === 'video') { m.el.loop = true; m.el.play().catch(() => {}); }
  const mins = Math.max(0, Number($('#live-countdown').value) || 0);
  live.countdownEnd = Date.now() + mins * 60000;
  liveDraw();
  renderLive();
  if (liveScenicOnly()) {
    if (live.opts.mode === 'ambient' && !state.ambient?.buffer) status('⚠️ مفيش صوت طبيعة مختار — اختاره من «٢ الصوت» ← صوت الخلفية. البث شغال من غير صوت لحد ما تختار.', null, true);
    setTimeout(() => { if (live.session === ses) liveScenicStart(); }, mins * 60000);
  } else {
    if (live.items.length) livePrepareNext(); // بيجهّز أول جزء وقت العد التنازلي
    setTimeout(() => { if (live.session === ses) liveAdvance(); }, mins * 60000);
  }
}

function liveStop() {
  if (!live.on) return;
  live.on = false;
  live.session++;
  try { live.cur?.src.stop(); } catch { /* اتوقف */ }
  try { live.amb?.stop(); } catch { /* اتوقف */ }
  live.amb = null; live.t0 = 0; live.lastFrame = 0;
  for (const v of liveBgEls.values()) { v.pause(); v.remove(); }
  liveBgEls.clear();
  live.ac?.close();
  live.ac = null; live.cur = null; live.pos = null; live.nextJob = null; live.msg = '';
  if (live.win && !live.win.closed) live.win.close();
  live.win = null;
  renderLive();
}

function liveSkip() {
  if (!live.on || !live.cur) return;
  const src = live.cur.src;
  live.cur = null;
  try { src.stop(); } catch { /* اتوقف */ }
  liveAdvance();
}

function renderLive() {
  const ol = $('#live-list');
  if (!ol) return;
  ol.innerHTML = '';
  live.items.forEach((it, i) => {
    const li = document.createElement('li');
    const now = !!live.cur && live.pos?.id === it.id;
    li.className = 'part' + (now ? ' live-now' : '');
    li.innerHTML = `<span class="pname"></span><span class="pinfo"></span>
      <button class="btn icon" type="button" data-a="play" title="شغّله دلوقتي">▶</button>
      <button class="btn icon" type="button" data-a="up" title="لفوق">↑</button>
      <button class="btn icon" type="button" data-a="down" title="لتحت">↓</button>
      <button class="btn icon" type="button" data-a="del" title="شيل من القايمة">✕</button>`;
    const parts = liveParts(it).length;
    li.querySelector('.pname').textContent = `${Q.arabicNum(i + 1)}. ${it.label}`;
    li.querySelector('.pinfo').textContent = [it.video ? `🎞️ فيديو${it.dur ? ` • ${fmtDur(it.dur)}` : ''}` : findReciter(it.reciter || state.style.reciter)?.name, parts > 1 && (now ? `الجزء ${Q.arabicNum(live.pos.part + 1)} من ${Q.arabicNum(parts)}` : `${Q.arabicNum(parts)} أجزاء`), now && '🔴 شغّال'].filter(Boolean).join(' • ');
    const mv = d => { const j = i + d; if (j < 0 || j >= live.items.length) return; [live.items[i], live.items[j]] = [live.items[j], live.items[i]]; liveQueueChanged(); };
    li.querySelector('[data-a=up]').onclick = () => mv(-1);
    li.querySelector('[data-a=down]').onclick = () => mv(1);
    li.querySelector('[data-a=del]').onclick = () => {
      live.items.splice(i, 1);
      if (it.video) { deleteLiveVideo(it.id); liveFiles.delete(it.id); }
      // لو اتشال اللي شغّال: الجزء الحالي بيكمّل، وبعده اللي كان بعده في الترتيب
      if (live.pos?.id === it.id) {
        const p = live.items[i - 1];
        live.pos = p ? { id: p.id, part: liveParts(p).length - 1 } : null;
      }
      liveQueueChanged();
    };
    li.querySelector('[data-a=play]').onclick = () => {
      if (!live.on) { live.items.unshift(...live.items.splice(i, 1)); liveQueueChanged(); liveStart(); return; }
      live.nextJob = null;
      const job = { pos: { id: it.id, part: 0 }, promise: liveBuild(it, liveParts(it)[0]).catch(e => ({ error: e })) };
      live.nextJob = job;
      if (live.cur) { const src = live.cur.src; live.cur = null; try { src.stop(); } catch { /* */ } }
      liveAdvance();
    };
    ol.appendChild(li);
  });
  $('#live-empty').hidden = live.items.length > 0;
  $('#live-start').disabled = live.on;
  $('#live-skip').disabled = !live.on || !live.cur;
  $('#live-stop').disabled = !live.on;
  $('#live-state').textContent = live.on ? '— 🔴 شغّال' : '';
  const cur = live.cur;
  $('#live-mode').disabled = live.on;
  $('#live-mode-hint').hidden = live.opts.mode === 'text';
  $('#live-after').disabled = liveScenicOnly();
  $('#live-now').textContent = !live.on ? '' : liveScenicOnly() ? (live.countdownEnd > Date.now() ? '⏳ عد تنازلي…' : `🌿 مناظر شغّالة${live.amb ? ` + ${state.ambient?.name || 'صوت الطبيعة'}` : live.opts.mode === 'ambient' ? ' (من غير صوت — اختار صوت الخلفية واعمل وقّف وابدأ تاني)' : ''}`) : cur ? `🔴 دلوقتي: ${cur.label}${live.msg ? ' — ' + live.msg : ''}` : live.countdownEnd > Date.now() ? '⏳ عد تنازلي…' : live.msg || (live.items.length ? '' : 'القايمة فاضية — شاشة الانتظار ظاهرة. ضيف حاجة وهتبدأ لوحدها.');
}

// القايمة اتغيّرت: الجزء الجاي المتجهّز ممكن مايبقاش هو اللي بعده
function liveQueueChanged() {
  saveLive();
  if (live.on && live.nextJob) {
    const want = liveNextPos(live.pos);
    if (!want || want.id !== live.nextJob.pos.id || want.part !== live.nextJob.pos.part) { live.nextJob = null; if (live.cur) livePrepareNext(); }
  }
  if (live.on && !liveScenicOnly() && !live.cur && !live.nextJob && live.countdownEnd <= Date.now() && !live.msg) liveAdvance();
  renderLive();
}

function setupLive() {
  const o = live.opts;
  $('#live-aspect').value = o.aspect; $('#live-after').value = o.after; $('#live-mode').value = o.mode;
  $('#live-mode').onchange = () => { o.mode = $('#live-mode').value; saveLive(); renderLive(); };
  $('#live-badge').checked = o.badge; $('#live-next').checked = o.next; $('#live-title').value = o.title;
  $('#live-aspect').onchange = () => {
    o.aspect = $('#live-aspect').value; saveLive();
    // المقاس اتغيّر: نكبّر النافذة على الشكل الجديد
    if (live.win && !live.win.closed) {
      const { w, h } = ASPECTS[o.aspect];
      const k = Math.min(1, (screen.availWidth * 0.6) / w, (screen.availHeight * 0.8) / h);
      try { live.win.resizeTo(Math.round(w * k), Math.round(h * k) + (live.win.outerHeight - live.win.innerHeight)); } catch { /* */ }
    }
  };
  $('#live-after').onchange = () => { o.after = $('#live-after').value; liveQueueChanged(); };
  $('#live-badge').onchange = () => { o.badge = $('#live-badge').checked; saveLive(); };
  $('#live-next').onchange = () => { o.next = $('#live-next').checked; saveLive(); };
  $('#live-title').onchange = () => { o.title = $('#live-title').value.trim(); saveLive(); };
  $('#live-add').onclick = () => {
    const { ok, bad } = parseRefs($('#live-input').value, Q.surahs());
    for (const r of ok) live.items.push({ id: uid(), label: refLabel(r), blocks: [quranRefBlock(r, true)], reciter: state.style.reciter });
    $('#live-input').value = bad.join('\n');
    liveQueueChanged();
    if (bad.length) status('السطور اللي فضلت في الخانة مش مفهومة — اكتبها زي «الكهف» أو «يوسف 4-6» أو «12:4-6»', null, true);
  };
  $('#live-files').onchange = async () => {
    const files = [...$('#live-files').files].filter(f => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm)$/i.test(f.name));
    $('#live-files').value = '';
    for (const file of files) {
      const id = uid();
      const dur = await new Promise(res => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => { res(v.duration); URL.revokeObjectURL(v.src); }; v.onerror = () => res(0); v.src = URL.createObjectURL(file); });
      liveFiles.set(id, file);
      await saveLiveVideo(id, file);
      live.items.push({ id, label: file.name.replace(/\.[^.]+$/, ''), blocks: [], video: true, dur });
    }
    if (files.length) { liveQueueChanged(); status(`✅ اتضاف ${Q.arabicNum(files.length)} فيديو لقايمة البث`); }
  };
  $('#live-add-current').onclick = () => {
    if (!state.blocks.length) return;
    if (!confirmGrades()) return;
    // نسخة بأرقام جديدة، ومعاها الأصوات المسجّلة (عشان لو اتشالت من المحرر)
    const empty = state.blocks.filter(b => b.type !== 'quran' && !String(b.text || '').trim()).length;
    const blocks = structuredClone(state.blocks.filter(b => b.type === 'quran' || String(b.text || '').trim())).map(b => {
      const id = uid(), au = hadithAudio.get(b.id);
      if (au) hadithAudio.set(id, { ...au });
      return { ...b, id };
    });
    if (!blocks.length) { status('المحتوى فاضي — اكتب النص أو ضيف آيات الأول.', null, true); return; }
    live.items.push({ id: uid(), label: blocksLabel(blocks), blocks, reciter: state.style.reciter });
    liveQueueChanged();
    status(`✅ المحتوى الحالي اتضاف لقايمة البث${empty ? ` (من غير ${Q.arabicNum(empty)} كارت فاضي)` : ''}`);
  };
  $('#live-start').onclick = liveStart;
  $('#live-stop').onclick = () => { if (confirm('توقّف البث؟')) liveStop(); };
  $('#live-skip').onclick = liveSkip;
  $('#btn-live').onclick = () => { renderLive(); $('#dlg-live').showModal(); };
  $('#live-close').onclick = () => $('#dlg-live').close();
  setInterval(() => { if (live.on && $('#dlg-live').open) renderLive(); }, 1000);
  window.addEventListener('beforeunload', e => { if (live.on) { e.preventDefault(); e.returnValue = ''; } });
}

// ===== الفيديو المرجعي =====
const refs = { list: load('refs', []), current: null };
const REF_ICONS = { tiktok: '🎵', instagram: '📸', facebook: '📘', youtube: '▶️', pinterest: '📌' };

function showRef(url) {
  const e = embedFor(url);
  const msg = $('#ref-msg');
  $('#ref-player').hidden = true;
  $('#ref-frame').removeAttribute('src');
  refs.current = null;
  if (!e) { msg.textContent = 'اللينك ده مش من تيك توك أو إنستجرام أو فيسبوك أو يوتيوب أو Pinterest.'; return; }
  $('#ref-open').href = e.url;
  if (e.error) { msg.textContent = e.error; $('#ref-player').hidden = false; $('#ref-frame').hidden = true; return; }
  $('#ref-frame').hidden = false;
  $('#ref-frame').src = e.src;
  $('#ref-player').hidden = false;
  msg.textContent = e.platform === 'facebook'
    ? 'فيسبوك: لو الفيديو ما ظهرش، يبقى إما الفيديو مش «عام» (Public)، أو صاحبه قافل التضمين، أو في جروب. افتح الأصلي، أو نزّله وارفعه في «استخراج من فيديو».'
    : `${e.name}: لو الفيديو ما ظهرش، يبقى صاحبه قافل التضمين أو الحساب خاص — افتح الأصلي.`;
  if (e.needsResolve) resolveFbShare(e);
  refs.current = e;
  const old = refs.list.find(r => r.url === e.url);
  if (old) { $('#ref-note').value = old.note || ''; $('#ref-ayat').value = old.ayat || ''; fillRecipe(old.recipe || {}); }
}

// لينكات فيسبوك المختصرة (share/fb.watch): بنفكّها عن طريق «رابط الوسيط» لرقم الفيديو، ونشغّل اللينك العادي
async function resolveFbShare(e) {
  const { proxyUrl } = getSettings();
  const msg = $('#ref-msg');
  if (!proxyUrl) {
    msg.textContent = 'ده لينك فيسبوك مختصر (share أو fb.watch) — ساعات بيشتغل وساعات لأ. الأضمن: افتح الريل على فيسبوك ← ⋯ ← «نسخ الرابط» من الكمبيوتر (اللي فيه /reel/ ورقم)، أو اضبط «رابط الوسيط» وحدّث كوده عشان البرنامج يفكّ اللينك لوحده.';
    return;
  }
  try {
    const r = await fetch(`${proxyUrl.replace(/\/+$/, '')}/?url=${encodeURIComponent(e.url)}`);
    const fin = r.headers.get('x-final-url') || '';
    const id = fbIdFrom(fin) || fbIdFrom(await r.text().catch(() => ''));
    if (refs.current !== e) return; // المستخدم فتح لينك تاني
    if (!id) { msg.textContent = 'مقدرتش أعرف رقم الفيديو من اللينك المختصر. افتحه على فيسبوك وانسخ اللينك اللي فيه /reel/ ورقم.'; return; }
    e.canon = `https://www.facebook.com/watch/?v=${id}`;
    e.src = fbEmbedSrc(e.canon);
    $('#ref-frame').src = e.src;
    msg.textContent = `فيسبوك: فكّيت اللينك المختصر (فيديو رقم ${id}). لو لسه ما ظهرش، يبقى الفيديو مش عام أو صاحبه قافل التضمين.`;
  } catch {
    if (refs.current === e) msg.textContent = 'الوسيط مارجّعش اللينك — حدّث كود الوسيط من tools/cors-proxy-worker.js، أو افتح الريل وانسخ اللينك اللي فيه /reel/ ورقم.';
  }
}

function renderRefs() {
  const box = $('#ref-saved');
  box.innerHTML = refs.list.length ? '<h3>المراجع المحفوظة</h3>' : '';
  refs.list.forEach((r, i) => {
    const d = document.createElement('div');
    d.className = 'ref-item';
    d.innerHTML = `<span></span><span class="grow"></span><button class="btn icon" type="button" title="حذف">✕</button>`;
    d.children[0].textContent = REF_ICONS[r.platform] || '🎞️';
    d.children[1].textContent = r.recipe?.intro || r.note || r.ayat || r.url;
    d.title = r.url;
    d.onclick = e => {
      if (e.target.closest('button')) return;
      $('#ref-url').value = r.url;
      showRef(r.url);
    };
    d.querySelector('button').onclick = () => { refs.list.splice(i, 1); save('refs', refs.list); renderRefs(); };
    box.appendChild(d);
  });
}

function setupReference() {
  const dlg = $('#dlg-ref');
  const toggle = open => { open ? dlg.show() : dlg.close(); document.body.classList.toggle('ref-open', dlg.open); };
  $('#btn-ref').onclick = () => { toggle(!dlg.open); if (dlg.open) $('#ref-url').focus(); };
  $('#ref-close').onclick = () => { $('#ref-frame').removeAttribute('src'); toggle(false); };
  $('#ref-show').onclick = () => showRef($('#ref-url').value);
  $('#ref-url').onkeydown = e => { if (e.key === 'Enter') showRef($('#ref-url').value); };
  $('#ref-url').onpaste = () => setTimeout(() => showRef($('#ref-url').value), 0);
  $('#ref-load').onclick = () => {
    const { ok } = parseRefs($('#ref-ayat').value, Q.surahs());
    if (!ok.length) { status('اكتب الآيات زي «يوسف 4-6» أو «12:4-6»', null, true); return; }
    stop();
    state.blocks = ok.map(r => quranRefBlock(r, true));
    renderBlocks();
    refreshPublish(true);
    showTab('look');
    status(`✅ اتحمّل ${ok.map(refLabel).join(' + ')}. ظبّط الشكل زي المرجع، وبعدين احفظه كقالب.`);
  };
  $('#ref-save').onclick = () => {
    if (!refs.current) { status('اعرض فيديو الأول', null, true); return; }
    const entry = { url: refs.current.url, platform: refs.current.platform, note: $('#ref-note').value.trim(), ayat: $('#ref-ayat').value.trim(), recipe: readRecipe() };
    refs.list = [entry, ...refs.list.filter(r => r.url !== entry.url)].slice(0, 30);
    save('refs', refs.list);
    renderRefs();
    status('✅ المرجع اتحفظ');
  };
  renderRefs();
  setupRecipe();
}

// ===== 🎛️ غرفة التحكم في البث =====
// مشاهد جاهزة (بأزرار 1–9)، اختيار الخلفية فورًا، مؤثرات، طبقات فوق البث، كارت «اعرض دلوقتي»، ملصقات Lottie، والتحكم في OBS
const FX_DEFAULT = {
  particles: 'none', density: 1, kenburns: false,
  lower: { on: false, auto: true, title: '', sub: '' },
  ticker: { on: false, text: 'اشترك في القناة وفعّل الجرس 🔔 — وشارك البث لعله يكون صدقة جارية 🤍', speed: 1, top: false },
  clock: { on: false },
  prayer: { on: false, city: 'Makkah|SA' },
  logo: { on: false, data: '', pos: 'tl', size: 0.1 },
  qr: { on: false, url: '', pos: 'bl', size: 0.16 },
};
const ctrl = {
  fx: { ...structuredClone(FX_DEFAULT), ...load('liveFx', {}) },
  scenes: load('liveScenes', []),
  particles: new FX.Particles(),
  bgNames: null,
  card: null,
  stickers: [], // { id, name, json, pos, size, on, anim }
  logoImg: null, qrImg: null, prayer: null, trans: null,
  obs: new OBS(), obsTimer: 0,
};
for (const k of Object.keys(FX_DEFAULT)) if (typeof FX_DEFAULT[k] === 'object') ctrl.fx[k] = { ...FX_DEFAULT[k], ...(ctrl.fx[k] || {}) };
ctrl.particles.set(ctrl.fx.particles, ctrl.fx.density);
const saveFx = () => { if (!save('liveFx', ctrl.fx)) status('⚠️ مساحة التخزين في المتصفح اتملت — الإعدادات دي مش هتتحفظ. جرّب لوجو أصغر أو امسح مشاهد.', null, true); };
const saveScenes = () => { if (!save('liveScenes', ctrl.scenes)) status('⚠️ مساحة التخزين في المتصفح اتملت — المشهد ده مش هيتحفظ.', null, true); };
const PRAYER_CITIES = { 'Makkah|SA': 'مكة المكرمة', 'Madinah|SA': 'المدينة المنورة', 'Riyadh|SA': 'الرياض', 'Jeddah|SA': 'جدة', 'Cairo|EG': 'القاهرة', 'Alexandria|EG': 'الإسكندرية', 'Dubai|AE': 'دبي', 'Kuwait City|KW': 'الكويت', 'Doha|QA': 'الدوحة' };

function ctrlDrawOverlays(g, W, H, now, seg, cur) {
  const f = ctrl.fx, acc = state.style.accent || '#f4d58d', u = Math.min(W, H) / 1080;
  // تخطيط الأركان عشان الطبقات ماتركبش على بعض: الشريط المتحرك، وشارة «تلاوة مسجّلة» فوق يمين، والساعة فوق شمال
  const tickT = f.ticker.on && f.ticker.top ? 70 * u : 0, tickB = f.ticker.on && !f.ticker.top ? 70 * u : 0;
  const pillTR = live.opts.badge && cur && live.opts.mode === 'text' ? 70 * u : 0;
  const prayer = f.prayer.on ? FX.nextPrayerText(ctrl.prayer) : '';
  FX.drawTicker(g, W, H, f.ticker, acc, now);
  const clockH = FX.drawClock(g, W, H, { on: f.clock.on }, acc, Date.now(), prayer, tickT);
  const used = { tl: tickT + (clockH || 0), tr: tickT + pillTR, bl: tickB, br: tickB };
  const place = pos => (pos === 'c' ? {} : pos.includes('t') ? { t: used[pos] } : { b: used[pos] });
  const bump = (pos, h) => { if (pos !== 'c') used[pos] += h + 12 * u; };
  if (f.logo.on && ctrl.logoImg?.naturalWidth) {
    const r = FX.cornerRect(W, H, ctrl.logoImg.naturalWidth, ctrl.logoImg.naturalHeight, f.logo.pos, f.logo.size, place(f.logo.pos));
    FX.drawCornerImage(g, W, H, ctrl.logoImg, f.logo.pos, f.logo.size, 0.92, place(f.logo.pos));
    bump(f.logo.pos, r.h);
  }
  if (f.qr.on && ctrl.qrImg) {
    const r = FX.cornerRect(W, H, ctrl.qrImg.width, ctrl.qrImg.height, f.qr.pos, f.qr.size, place(f.qr.pos));
    FX.drawCornerImage(g, W, H, ctrl.qrImg, f.qr.pos, f.qr.size, 1, place(f.qr.pos));
    bump(f.qr.pos, r.h);
  }
  for (const st of ctrl.stickers) {
    if (!st.on || !st.anim) continue;
    const c = st.anim.frameAt(now / 1000);
    const r = FX.cornerRect(W, H, c.width, c.height, st.pos, st.size, place(st.pos));
    g.drawImage(c, r.x, r.y, r.w, r.h);
    bump(st.pos, r.h);
  }
  if (f.lower.on) {
    let title = f.lower.title, sub = f.lower.sub;
    if (f.lower.auto && seg) { title = (seg.label || '').split('•')[0].trim() || title; sub = seg.footer || sub; }
    FX.drawLowerThird(g, W, H, { on: true, title, sub, since: ctrl.lowerSince || 0 }, acc, now);
  }
  FX.drawCard(g, W, H, ctrl.card, state.style, Date.now());
  // انتقال ناعم بين المشاهد: الصورة القديمة بتختفي فوق الجديدة
  if (ctrl.trans) {
    const a = 1 - (now - ctrl.trans.t0) / 700;
    if (a <= 0) ctrl.trans = null;
    else { g.save(); g.globalAlpha = a; g.drawImage(ctrl.trans.c, 0, 0, W, H); g.restore(); }
  }
}

// ساعة نافذة البث (الرسم هناك بيستخدمها) — مختلفة عن ساعة صفحة البرنامج
const ctrlNow = () => (live.win && !live.win.closed ? live.win.performance.now() : performance.now());

function ctrlSnapshot() {
  if (!live.on || !live.canvas.width) return;
  const c = document.createElement('canvas');
  c.width = live.canvas.width; c.height = live.canvas.height;
  c.getContext('2d').drawImage(live.canvas, 0, 0);
  ctrl.trans = { c, t0: ctrlNow() };
}

// ===== المشاهد =====
const SCENE_STYLE = ['bgType', 'color1', 'color2', 'dim', 'textColor', 'subColor', 'accent', 'textSize', 'labelScale', 'wordMode', 'showLabel', 'showFooter', 'waveform', 'bgSwitch', 'bgEvery', 'bgFade'];
function saveScene() {
  const name = (prompt('اسم المشهد (مثلًا: ليلي هادي، فجر، جمعة):', `مشهد ${ctrl.scenes.length + 1}`) || '').trim();
  if (!name) return;
  ctrl.scenes.push({
    id: uid(), name,
    style: Object.fromEntries(SCENE_STYLE.map(k => [k, state.style[k]])),
    bgNames: ctrl.bgNames ? [...ctrl.bgNames] : null,
    fx: { ...structuredClone(ctrl.fx), logo: { ...ctrl.fx.logo, data: '' } }, // اللوجو مش بيتكرر في كل مشهد
  });
  saveScenes(); renderCtrl();
  status(`✅ اتحفظ «${name}» — اضغط ${Q.arabicNum(ctrl.scenes.length)} على الكيبورد وانت بتبث`);
}
function applyScene(i) {
  const sc = ctrl.scenes[i];
  if (!sc) return;
  ctrlSnapshot();
  Object.assign(state.style, sc.style);
  T.rememberStyle(state.style);
  applyStyleToInputs();
  ctrl.bgNames = sc.bgNames?.length ? new Set(sc.bgNames) : null;
  // اللوجو بيفضل زي ما هو (مش جزء من المشهد عشان الحجم)
  ctrl.fx = { ...structuredClone(sc.fx), logo: { ...sc.fx.logo, data: ctrl.fx.logo.data } };
  ctrl.particles.set(ctrl.fx.particles, ctrl.fx.density);
  if (ctrl.fx.lower.on) ctrl.lowerSince = ctrlNow();
  ctrlLoadAssets();
  saveFx(); renderCtrl(); refreshPreview();
  status(`🎬 ${sc.name}`);
}
function ctrlHotkey(e) {
  if (!live.on || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
  const d = e.code?.match(/^(?:Digit|Numpad)([1-9])$/)?.[1];
  if (d) { e.preventDefault(); applyScene(+d - 1); }
}

async function ctrlLoadAssets() {
  const f = ctrl.fx;
  if (f.logo.data && ctrl.logoSrc !== f.logo.data) {
    const im = new Image(); im.src = f.logo.data; ctrl.logoImg = im; ctrl.logoSrc = f.logo.data;
  }
  if (f.qr.on && f.qr.url && ctrl.qrSrc !== f.qr.url) {
    try { ctrl.qrImg = await FX.qrCanvas(f.qr.url, 480); ctrl.qrSrc = f.qr.url; } catch (e) { status('❌ ' + e.message, null, true); }
  }
  if (f.prayer.on) {
    const [city, country] = f.prayer.city.split('|');
    try { ctrl.prayer = await FX.loadPrayer(city, country); } catch (e) { $('#ctrl-prayer-st').textContent = '❌ ' + e.message; }
  }
}

// ===== OBS =====
async function obsConnect() {
  const st = $('#obs-status');
  const pw = $('#obs-pass').value;
  save('obsConn', { url: $('#obs-url').value.trim(), pass: pw });
  st.textContent = '…';
  try {
    await ctrl.obs.connect($('#obs-url').value.trim() || 'ws://127.0.0.1:4455', pw);
    ctrl.obs.onClose = () => { $('#obs-status').textContent = '⚪ الاتصال بـ OBS اتقطع'; clearInterval(ctrl.obsTimer); renderObs(false); };
    ctrl.obs.onEvent = (type) => { if (/StreamStateChanged|RecordStateChanged|CurrentProgramSceneChanged|InputMuteStateChanged|SceneListChanged/.test(type)) obsRefresh(); };
    st.textContent = '🟢 متوصّل بـ OBS';
    renderObs(true);
    await obsRefresh();
    clearInterval(ctrl.obsTimer);
    ctrl.obsTimer = setInterval(obsStats, 2000);
  } catch (e) { st.textContent = '❌ ' + e.message; renderObs(false); }
}
function renderObs(on) { document.querySelectorAll('.obs-on').forEach(el => { el.hidden = !on; }); }
async function obsRefresh() {
  try {
    const [stream, scenes, inputs] = await Promise.all([ctrl.obs.call('GetStreamStatus'), ctrl.obs.call('GetSceneList'), ctrl.obs.call('GetInputList')]);
    $('#obs-stream').textContent = stream.outputActive ? '⏹ وقّف البث في OBS' : '▶ ابدأ البث في OBS';
    $('#obs-stream').classList.toggle('danger', stream.outputActive);
    const sel = $('#obs-scene');
    sel.innerHTML = (scenes.scenes || []).slice().reverse().map(x => `<option>${escapeHtml(x.sceneName)}</option>`).join('');
    sel.value = scenes.currentProgramSceneName;
    const aud = (inputs.inputs || []).filter(i => /audio|wasapi|pulse|coreaudio|application/i.test(i.inputKind || '') || /audio|صوت|mic/i.test(i.inputName));
    const box = $('#obs-mutes');
    box.innerHTML = '';
    for (const i of aud) {
      const { inputMuted } = await ctrl.obs.call('GetInputMute', { inputName: i.inputName }).catch(() => ({}));
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn';
      b.textContent = `${inputMuted ? '🔇' : '🔊'} ${i.inputName}`;
      b.onclick = async () => { await ctrl.obs.call('ToggleInputMute', { inputName: i.inputName }).catch(err => status('❌ ' + err.message, null, true)); obsRefresh(); };
      box.appendChild(b);
    }
  } catch (e) { $('#obs-status').textContent = '❌ ' + e.message; }
}
async function obsStats() {
  if (!ctrl.obs.ready || !$('#dlg-ctrl').open) return;
  try {
    const [st, s] = await Promise.all([ctrl.obs.call('GetStats'), ctrl.obs.call('GetStreamStatus')]);
    const drop = s.outputTotalFrames ? (s.outputSkippedFrames / s.outputTotalFrames * 100) : 0;
    const prev = ctrl.obsBytes;
    ctrl.obsBytes = { b: s.outputBytes, t: Date.now() };
    const kbps = prev && s.outputActive ? Math.round((s.outputBytes - prev.b) * 8 / (ctrl.obsBytes.t - prev.t)) : 0;
    $('#obs-stats').textContent = [
      s.outputActive ? `🔴 بيبث ${s.outputTimecode?.split('.')[0] || ''}` : '⚪ مش بيبث',
      s.outputActive && `📶 ${kbps} kbps`,
      s.outputActive && `${drop > 1 ? '⚠️' : '✅'} فريمات ضايعة (النت) ${drop.toFixed(1)}%`,
      `🖥️ CPU ${Math.round(st.cpuUsage || 0)}%`,
      st.renderSkippedFrames ? `🎨 تأخير رسم ${st.renderSkippedFrames}` : '',
      st.outputSkippedFrames ? `⚙️ تأخير تشفير ${st.outputSkippedFrames}` : '',
    ].filter(Boolean).join('  •  ');
  } catch { /* بيحاول تاني */ }
}

// ===== رسم اللوحة =====
function renderCtrl() {
  const f = ctrl.fx;
  // المشاهد
  const sb = $('#ctrl-scenes');
  sb.innerHTML = '';
  ctrl.scenes.forEach((sc, i) => {
    const w = document.createElement('span');
    w.className = 'scene-btn';
    w.innerHTML = '<button class="btn" type="button"></button><button class="btn icon" type="button" title="امسح المشهد">✕</button>';
    w.children[0].textContent = `${i < 9 ? Q.arabicNum(i + 1) + ' ' : ''}${sc.name}`;
    w.children[0].onclick = () => applyScene(i);
    w.children[1].onclick = () => { if (confirm(`تمسح «${sc.name}»؟`)) { ctrl.scenes.splice(i, 1); saveScenes(); renderCtrl(); } };
    sb.appendChild(w);
  });
  if (!ctrl.scenes.length) sb.innerHTML = '<span class="muted">لسه مفيش مشاهد — ظبّط الشكل والمؤثرات واضغط «احفظ كمشهد».</span>';
  // الخلفيات
  const bb = $('#ctrl-bgs');
  bb.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.type = 'button'; allBtn.className = 'btn' + (!ctrl.bgNames ? ' primary' : '');
  allBtn.textContent = '🔁 كل الخلفيات';
  allBtn.onclick = () => { ctrlSnapshot(); ctrl.bgNames = null; renderCtrl(); };
  bb.appendChild(allBtn);
  if (state.style.bgType !== 'media' || !state.mediaList.length) bb.insertAdjacentHTML('beforeend', '<span class="muted">ضيف خلفيات صور أو فيديو من «٣ الشكل» الأول.</span>');
  else for (const m of state.mediaList) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'bg-pick' + (ctrl.bgNames?.has(m.file.name) ? ' on' : '');
    b.title = m.file.name + ' — Shift + ضغطة: ضيفها للمجموعة';
    b.innerHTML = m.thumb ? `<img src="${m.thumb}" alt="">` : (m.kind === 'video' ? '🎞️' : '🖼️');
    b.onclick = e => {
      ctrlSnapshot();
      if (e.shiftKey && ctrl.bgNames) { ctrl.bgNames.has(m.file.name) ? ctrl.bgNames.delete(m.file.name) : ctrl.bgNames.add(m.file.name); if (!ctrl.bgNames.size) ctrl.bgNames = null; }
      else ctrl.bgNames = new Set([m.file.name]);
      renderCtrl();
    };
    bb.appendChild(b);
  }
  // المؤثرات والطبقات
  $('#ctrl-particles').value = f.particles;
  $('#ctrl-density').value = f.density;
  $('#ctrl-kenburns').checked = f.kenburns;
  $('#ctrl-lower').checked = f.lower.on; $('#ctrl-lower-auto').checked = f.lower.auto;
  $('#ctrl-lower-title').value = f.lower.title; $('#ctrl-lower-sub').value = f.lower.sub;
  $('#ctrl-ticker').checked = f.ticker.on; $('#ctrl-ticker-text').value = f.ticker.text;
  $('#ctrl-ticker-speed').value = f.ticker.speed; $('#ctrl-ticker-top').checked = f.ticker.top;
  $('#ctrl-clock').checked = f.clock.on;
  $('#ctrl-prayer').checked = f.prayer.on; $('#ctrl-prayer-city').value = f.prayer.city;
  $('#ctrl-logo').checked = f.logo.on; $('#ctrl-logo-pos').value = f.logo.pos;
  $('#ctrl-qr').checked = f.qr.on; $('#ctrl-qr-url').value = f.qr.url; $('#ctrl-qr-pos').value = f.qr.pos;
  // الملصقات
  const sl = $('#ctrl-stickers');
  sl.innerHTML = '';
  for (const st of ctrl.stickers) {
    const row = document.createElement('div');
    row.className = 'row wrap';
    row.innerHTML = `<label class="check"><input type="checkbox"> <span></span></label>
      <select><option value="tr">فوق يمين</option><option value="tl">فوق شمال</option><option value="br">تحت يمين</option><option value="bl">تحت شمال</option><option value="c">النص</option></select>
      <input type="range" min="0.08" max="0.6" step="0.02" title="الحجم"><button class="btn icon" type="button" title="امسح">✕</button>`;
    row.querySelector('span').textContent = st.name;
    const cb = row.querySelector('input[type=checkbox]'), ps = row.querySelector('select'), sz = row.querySelector('input[type=range]');
    cb.checked = st.on; ps.value = st.pos; sz.value = st.size;
    cb.onchange = () => { st.on = cb.checked; };
    ps.onchange = () => { st.pos = ps.value; };
    sz.oninput = () => { st.size = +sz.value; };
    row.querySelector('button').onclick = () => { st.anim?.destroy(); ctrl.stickers.splice(ctrl.stickers.indexOf(st), 1); renderCtrl(); };
    sl.appendChild(row);
  }
}

function setupCtrl() {
  const dlg = $('#dlg-ctrl');
  // لوحة عائمة (مش modal) عشان تفضل شغالة جنب البث — بنقفل لوحة البث الأول لأنها modal
  $('#live-ctrl').onclick = () => { $('#dlg-live').close(); renderCtrl(); ctrlLoadAssets(); dlg.show(); };
  $('#ctrl-close').onclick = () => dlg.close();
  addEventListener('keydown', ctrlHotkey);
  $('#ctrl-particles').innerHTML = Object.entries(FX.PARTICLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#ctrl-prayer-city').innerHTML = Object.entries(PRAYER_CITIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#ctrl-scene-save').onclick = saveScene;
  const f = () => ctrl.fx;
  const bind = (id, fn, ev = 'onchange') => { $('#' + id)[ev] = () => { fn($('#' + id)); saveFx(); }; };
  bind('ctrl-particles', el => { f().particles = el.value; ctrl.particles.set(el.value, f().density); });
  bind('ctrl-density', el => { f().density = +el.value; ctrl.particles.set(f().particles, f().density); }, 'oninput');
  bind('ctrl-kenburns', el => { f().kenburns = el.checked; });
  bind('ctrl-lower', el => { f().lower.on = el.checked; ctrl.lowerSince = ctrlNow(); });
  bind('ctrl-lower-auto', el => { f().lower.auto = el.checked; });
  bind('ctrl-lower-title', el => { f().lower.title = el.value.trim(); }, 'oninput');
  bind('ctrl-lower-sub', el => { f().lower.sub = el.value.trim(); }, 'oninput');
  bind('ctrl-ticker', el => { f().ticker.on = el.checked; });
  bind('ctrl-ticker-text', el => { f().ticker.text = el.value; }, 'oninput');
  bind('ctrl-ticker-speed', el => { f().ticker.speed = +el.value; }, 'oninput');
  bind('ctrl-ticker-top', el => { f().ticker.top = el.checked; });
  bind('ctrl-clock', el => { f().clock.on = el.checked; });
  bind('ctrl-prayer', el => { f().prayer.on = el.checked; ctrlLoadAssets(); });
  bind('ctrl-prayer-city', el => { f().prayer.city = el.value; ctrl.prayer = null; ctrlLoadAssets(); });
  bind('ctrl-logo', el => { f().logo.on = el.checked; });
  bind('ctrl-logo-pos', el => { f().logo.pos = el.value; });
  bind('ctrl-qr', el => { f().qr.on = el.checked; ctrlLoadAssets(); });
  bind('ctrl-qr-url', el => { f().qr.url = el.value.trim(); ctrlLoadAssets(); });
  bind('ctrl-qr-pos', el => { f().qr.pos = el.value; });
  // اللوجو: بنصغّره لـ 256 بكسل عشان يتحفظ
  $('#ctrl-logo-file').onchange = async () => {
    const file = $('#ctrl-logo-file').files[0];
    $('#ctrl-logo-file').value = '';
    if (!file) return;
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 256 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    f().logo.data = c.toDataURL('image/png'); f().logo.on = true;
    saveFx(); ctrlLoadAssets(); renderCtrl();
  };
  // 📢 اعرض دلوقتي
  $('#ctrl-card-show').onclick = () => {
    const text = $('#ctrl-card-text').value.trim();
    if (!text) return;
    const sec = Math.max(3, Number($('#ctrl-card-sec').value) || 8);
    ctrl.card = { text, title: $('#ctrl-card-title').value.trim(), since: Date.now(), until: Date.now() + sec * 1000 };
  };
  $('#ctrl-card-hide').onclick = () => { if (ctrl.card) ctrl.card.until = Math.min(ctrl.card.until, Date.now() + 500); };
  document.querySelectorAll('[data-card]').forEach(b => { b.onclick = () => { $('#ctrl-card-title').value = b.dataset.title || ''; $('#ctrl-card-text').value = b.dataset.card; $('#ctrl-card-show').click(); }; });
  // ملصقات Lottie
  $('#ctrl-lottie').onchange = async () => {
    for (const file of $('#ctrl-lottie').files) {
      try {
        const json = JSON.parse(await file.text());
        const anim = await FX.lottieSticker(json);
        ctrl.stickers.push({ id: uid(), name: file.name.replace(/\.json$/i, ''), pos: 'tr', size: 0.18, on: true, anim });
      } catch (e) { status(`❌ «${file.name}» مش ملف Lottie (.json) سليم`, null, true); }
    }
    $('#ctrl-lottie').value = '';
    renderCtrl();
  };
  // OBS
  const oc = load('obsConn', {});
  $('#obs-url').value = oc.url || 'ws://127.0.0.1:4455';
  $('#obs-pass').value = oc.pass || '';
  $('#obs-connect').onclick = obsConnect;
  $('#obs-stream').onclick = async () => { try { await ctrl.obs.call('ToggleStream'); setTimeout(obsRefresh, 800); } catch (e) { status('❌ ' + e.message, null, true); } };
  $('#obs-scene').onchange = () => ctrl.obs.call('SetCurrentProgramScene', { sceneName: $('#obs-scene').value }).catch(e => status('❌ ' + e.message, null, true));
  renderObs(false);
}

// ===== 🪄 ريل بضغطة =====
async function oneClickReel() {
  const theme = THEMES[$('#reel-theme').value];
  if (!theme) return;
  const used = load('reelUsed', []);
  const fresh = theme.refs.filter(r => !used.includes(r.join(':')));
  const ref = pickOne(fresh.length ? fresh : theme.refs);
  save('reelUsed', [ref.join(':'), ...used.filter(x => x !== ref.join(':'))].slice(0, 40));
  stop();
  const b = newQuranBlock(ref[0], ref[1], ref[2]);
  state.blocks = [b];
  // القارئ: الحالي، أو واحد عشوائي من القرّاء اللي عندهم توقيت كلمات (⏱️)
  if ($('#reel-reciter').value === 'random') {
    const ok = RECITERS.filter(r => r.featured && exactWords(r));
    state.style.reciter = pickOne(ok).id;
  }
  if ($('#reel-hook').checked) state.style.intro = pickOne(theme.hooks);
  if ($('#reel-words').checked) state.style.wordMode = 'reveal';
  T.rememberStyle(state.style);
  applyStyleToInputs();
  renderBlocks();
  refreshPublish(true);
  $('#dlg-reel').close();
  showTab('content');
  status(`🪄 ${theme.name}: ${Q.surah(ref[0]).ar} ${Q.arabicNum(ref[1])}${ref[2] > ref[1] ? '–' + Q.arabicNum(ref[2]) : ''} بصوت ${findReciter(state.style.reciter).name}${state.style.intro ? ` — «${state.style.intro}»` : ''}`);
  // خلفيات جديدة على الموضوع
  if ($('#reel-bg').checked) {
    const s = getSettings();
    const tries = [s.pexelsKey && ['pexels', 'video'], s.pixabayKey && ['pixabay', 'video'], ['openverse', 'image']].filter(Boolean);
    for (const [prov, kind] of tries) {
      try {
        status(`🪄 بجيب خلفيات «${theme.bg}»…`);
        const r = await PROVIDERS[prov].fn(theme.bg, kind, state.style.aspect, { page: 1 + Math.floor(Math.random() * 3) });
        const items = r.items.sort(() => Math.random() - 0.5).slice(0, 3);
        if (!items.length) continue;
        let first = true;
        for (const it of items) { await setMedia(await downloadStock(it), !first); first = false; }
        state.style.bgType = 'media';
        applyStyleToInputs();
        status(`✅ الريل جاهز (${theme.name}) — اسمعه في المعاينة، وبعدين صدّره.`);
        return;
      } catch { /* جرّب المصدر اللي بعده */ }
    }
    status('🪄 الريل جاهز، بس مقدرتش أجيب خلفيات (حط مفتاح Pexels أو Pixabay) — هيستخدم خلفياتك الحالية.', null, true);
  }
}

function setupReel() {
  $('#reel-theme').innerHTML = Object.entries(THEMES).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('');
  $('#btn-reel').onclick = () => $('#dlg-reel').showModal();
  $('#reel-close').onclick = () => $('#dlg-reel').close();
  $('#reel-go').onclick = oneClickReel;
}

// ===== 🖼️ الصور المصغّرة =====
function thumbOpts() {
  const media = $('#th-bg').value === '' ? bgMedia() : state.mediaList[+$('#th-bg').value];
  return {
    style: $('#th-style').value,
    headline: $('#th-headline').value.trim(),
    ayah: $('#th-ayah-on').checked ? $('#th-ayah').value.trim() : '',
    sub: $('#th-sub').value.trim(),
    handle: $('#th-handle-on').checked ? state.style.handle : '',
    accent: $('#th-accent').value,
    textColor: state.style.textColor,
    dim: +$('#th-dim').value,
    media: state.style.bgType === 'media' ? media : null,
    baseStyle: state.style,
  };
}
function drawThumbInto(c, sizeKey) {
  const { w, h } = THUMB_SIZES[sizeKey];
  c.width = w; c.height = h;
  const hp = hookVal('thumb');
  drawThumb(c.getContext('2d'), w, h, { ...thumbOpts(), under: hp.kind ? (g, W2, H2) => drawHookStill(g, W2, H2, hp.kind, hp.scale) : null });
}
const renderThumb = () => drawThumbInto($('#th-canvas'), $('#th-size').value);

// القيم الأولية من المحتوى: الافتتاحية، وكلمات من أول آية، والسورة والقارئ
function thumbDefaults() {
  const ay = previewSegs.find(s => s.kind === 'ayah');
  const q = state.blocks.find(b => b.type === 'quran');
  const z = state.blocks.find(b => b.type === 'zikr');
  const words = ay ? ay.text.replace(/\u00A0\S+$/, '').split(/\s+/) : [];
  $('#th-ayah').value = words.slice(0, 9).join(' ') + (words.length > 9 ? '…' : '');
  $('#th-ayah-on').checked = !!ay;
  $('#th-headline').value = state.style.intro || (z && !q ? (z.custom ? z.label : z.cat) || '' : '');
  $('#th-sub').value = q ? `سورة ${Q.surah(q.surah).ar} • ${(q.rec && hadithAudio.get(q.id) ? q.rec.name : findReciter(state.style.reciter).name) || ''}` : z?.ref || '';
  $('#th-accent').value = state.style.accent || '#f4d58d';
  $('#th-size').value = state.style.aspect === '16:9' ? 'yt' : state.style.aspect === '1:1' ? 'square' : 'cover';
  $('#th-bg').innerHTML = '<option value="">الخلفية الحالية</option>' + state.mediaList.map((m, i) => `<option value="${i}">${Q.arabicNum(i + 1)}. ${escapeHtml(m.file.name)}</option>`).join('');
}

function setupThumbs() {
  const dlg = $('#dlg-thumb');
  $('#th-size').innerHTML = Object.entries(THUMB_SIZES).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
  $('#th-style').innerHTML = Object.entries(THUMB_STYLES).map(([k, s]) => `<option value="${k}">${s}</option>`).join('');
  $('#btn-thumb').onclick = () => { thumbDefaults(); dlg.showModal(); renderThumb(); };
  $('#th-close').onclick = () => dlg.close();
  for (const id of ['th-size', 'th-style', 'th-headline', 'th-ayah-on', 'th-ayah', 'th-sub', 'th-bg', 'th-dim', 'th-accent', 'th-handle-on']) $('#' + id).addEventListener('input', renderThumb);
  const save1 = (c, key) => new Promise(res => c.toBlob(b => {
    const name = `${baseName()}_thumb_${key}.png`;
    download(b, name);
    if (key === $('#th-size').value) setLastExport(b, name, 'image/png');
    res();
  }, 'image/png'));
  $('#th-dl').onclick = () => save1($('#th-canvas'), $('#th-size').value);
  $('#th-dl-all').onclick = async () => {
    for (const key of Object.keys(THUMB_SIZES)) { const c = document.createElement('canvas'); drawThumbInto(c, key); await save1(c, key); }
    status('✅ اتنزّلت 3 صور: غلاف طولي، ويوتيوب، ومربع');
  };
  // ✨ عناوين من مساعد الكتابة (نفس قواعده: من غير آيات ولا أحاديث)
  $('#th-ai').onclick = async () => {
    if (!LLM.isReady()) { needLLM(); return; }
    $('#th-ai-st').textContent = '…';
    try {
      const hooks = await LLM.suggestHooks({ summary: contentSummary() });
      $('#th-ai-list').innerHTML = '';
      for (const h of hooks) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.textContent = h;
        b.onclick = () => { $('#th-headline').value = h; renderThumb(); };
        $('#th-ai-list').appendChild(b);
      }
      $('#th-ai-st').textContent = '';
    } catch (e) { $('#th-ai-st').textContent = '❌ ' + e.message; }
  };
}

// ===== 📈 المنافسين والتقدير =====
const comp = { list: load('comp', []), social: load('compSocial', []), busy: false };
const saveComp = () => { save('comp', comp.list); save('compSocial', comp.social); };

// ===== حسابات تيك توك / فيسبوك / إنستجرام (أرقام بإيد المستخدم) =====
const SOC = {
  tiktok: { icon: '🎵', name: 'تيك توك', url: h => `https://www.tiktok.com/@${h}`, blade: h => `https://socialblade.com/tiktok/user/${h}` },
  facebook: { icon: '📘', name: 'فيسبوك', url: h => (/^\d+$/.test(h) ? `https://www.facebook.com/profile.php?id=${h}` : `https://www.facebook.com/${h}`), blade: null },
  instagram: { icon: '📸', name: 'إنستجرام', url: h => `https://www.instagram.com/${h}`, blade: h => `https://socialblade.com/instagram/user/${h}` },
};
function parseSocial(input, platform) {
  const s = String(input || '').trim();
  let m;
  if ((m = s.match(/tiktok\.com\/@([\w.]+)/i))) return { platform: 'tiktok', handle: m[1] };
  if ((m = s.match(/instagram\.com\/([\w.]+)/i))) return { platform: 'instagram', handle: m[1] };
  if ((m = s.match(/facebook\.com\/profile\.php\?id=(\d+)/i))) return { platform: 'facebook', handle: m[1] };
  if ((m = s.match(/(?:facebook|fb)\.com\/([\w.\-]+)/i))) return { platform: 'facebook', handle: m[1] };
  const h = s.replace(/^@/, '').replace(/\/+$/, '');
  if (!/^[\w.\-]+$/.test(h)) return null;
  return { platform: platform || 'tiktok', handle: h };
}

function renderSocial() {
  const box = $('#soc-list');
  box.innerHTML = '';
  const favOnly = $('#comp-fav-only').checked;
  const list = [...comp.social].sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0)).filter(e => !favOnly || e.fav);
  for (const e of list) {
    const P = SOC[e.platform];
    const last = e.snaps.at(-1), prev = e.snaps.at(-2);
    const card = document.createElement('div');
    card.className = 'comp-card';
    card.innerHTML = `<div class="comp-head"><b class="grow"></b>
      ${P.blade ? '<a class="btn" target="_blank" rel="noopener" data-a="blade" title="أرقامه على Social Blade">📊 Social Blade</a>' : ''}
      <a class="btn icon" target="_blank" rel="noopener" data-a="open" title="افتح الحساب">↗</a>
      <button class="btn icon" type="button" data-a="fav"></button>
      <button class="btn icon" type="button" data-a="del" title="شيله">✕</button></div>
      <div class="comp-stats"></div><div class="comp-money"></div>
      <div class="row wrap">
        <label>المتابعين <input type="number" min="0" data-f="followers" style="width:8em"></label>
        <label>مشاهدات الشهر (تقريبًا) <input type="number" min="0" step="1000" data-f="views" style="width:9em" title="اختياري — مجموع مشاهدات اللي نزّله في الشهر، أو من Social Blade"></label>
        <label>بينزّل في الأسبوع <input type="number" min="0" data-f="perWeek" style="width:5em"></label>
        <button class="btn" type="button" data-a="snap">💾 سجّل الأرقام</button>
      </div>
      <details><summary>📜 الأرقام اللي سجّلتها</summary><ol class="muted" data-a="hist"></ol></details>`;
    card.querySelector('b').textContent = `${P.icon} @${e.handle} — ${P.name}`;
    if (P.blade) card.querySelector('[data-a=blade]').href = P.blade(e.handle);
    card.querySelector('[data-a=open]').href = P.url(e.handle);
    const fav = card.querySelector('[data-a=fav]');
    fav.textContent = e.fav ? '⭐' : '☆';
    fav.title = e.fav ? 'شيله من المفضلة' : 'ضيفه للمفضلة';
    fav.onclick = () => { e.fav = !e.fav; saveComp(); renderSocial(); };
    card.querySelector('[data-a=del]').onclick = () => { if (!confirm(`تشيل @${e.handle} من المتابعة؟`)) return; comp.social.splice(comp.social.indexOf(e), 1); saveComp(); renderSocial(); };
    if (last) {
      const days = prev ? Math.max(1, Math.round((last.t - prev.t) / 864e5)) : 0;
      const d = prev && last.followers != null && prev.followers != null ? last.followers - prev.followers : null;
      card.querySelector('.comp-stats').textContent = [
        last.followers != null && `👥 ${CP.fmtNum(last.followers)} متابع${d != null ? ` (${d >= 0 ? '+' : ''}${CP.fmtNum(d)} في ${Q.arabicNum(days)} يوم — حوالي ${CP.fmtNum(d / days)} في اليوم)` : ''}`,
        last.views && `👁️ ${CP.fmtNum(last.views)} مشاهدة في الشهر`,
        last.perWeek && `📅 ${last.perWeek} في الأسبوع`,
        `آخر تسجيل ${new Date(last.t).toLocaleDateString('ar-EG')}`,
      ].filter(Boolean).join('  •  ');
      const rpm = CP.OTHER_RPM[e.platform === 'instagram' ? 'facebook' : e.platform];
      if (last.views && rpm) card.querySelector('.comp-money').textContent = `💰 تقدير الشهر: ${CP.fmtUsd(last.views / 1000 * rpm.rpm[0])} – ${CP.fmtUsd(last.views / 1000 * rpm.rpm[1])}${e.platform === 'instagram' ? ' (إنستجرام مالوش برنامج أرباح ثابت — تقدير زي فيسبوك)' : ''}`;
      for (const k of ['followers', 'views', 'perWeek']) card.querySelector(`[data-f=${k}]`).value = last[k] ?? '';
    } else card.querySelector('.comp-stats').textContent = 'اكتب الأرقام تحت واضغط «💾 سجّل الأرقام».';
    card.querySelector('[data-a=hist]').innerHTML = [...e.snaps].reverse().map(s => `<li>${new Date(s.t).toLocaleDateString('ar-EG')}: 👥 ${CP.fmtNum(s.followers)}${s.views ? ` • 👁️ ${CP.fmtNum(s.views)}/شهر` : ''}${s.perWeek ? ` • 📅 ${s.perWeek}/أسبوع` : ''}</li>`).join('');
    card.querySelector('[data-a=snap]').onclick = () => {
      const v = k => { const x = card.querySelector(`[data-f=${k}]`).value; return x === '' ? null : Number(x); };
      if (v('followers') == null && v('views') == null) { $('#comp-status').textContent = 'اكتب المتابعين أو المشاهدات الأول'; return; }
      e.snaps.push({ t: Date.now(), followers: v('followers'), views: v('views'), perWeek: v('perWeek') });
      e.snaps = e.snaps.slice(-120);
      saveComp(); renderSocial();
    };
    box.appendChild(card);
  }
}

async function compUpdate(entry) {
  const key = getSettings().ytKey;
  const ch = await CP.fetchChannel(entry.id, key);
  Object.assign(entry, { title: ch.title, handle: ch.handle, thumb: ch.thumb, country: ch.country, data: ch });
  entry.snaps = [...(entry.snaps || []), { t: Date.now(), subs: ch.subs, views: ch.views, count: ch.count }].slice(-60);
  saveComp();
}

function renderComp() {
  const box = $('#comp-list');
  box.innerHTML = comp.list.length ? '' : '<p class="muted">لسه مفيش قنوات — الصق لينك قناة فوق.</p>';
  const favOnly = $('#comp-fav-only').checked;
  const all = [...comp.list, ...comp.social];
  $('#comp-count').textContent = all.length ? `${Q.arabicNum(all.length)} حساب محفوظ (⭐ ${Q.arabicNum(all.filter(e => e.fav).length)})` : '';
  // المفضلة فوق
  const list = [...comp.list].sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0)).filter(e => !favOnly || e.fav);
  for (const e of list) {
    if (!e.data) continue;
    const a = CP.analyze(e.data, e.snaps.slice(0, -1), e.region);
    const ch = e.data;
    const card = document.createElement('div');
    card.className = 'comp-card';
    card.innerHTML = `<div class="comp-head"><img alt=""><b class="grow"></b>
      <select data-a="region" title="جمهورها غالبًا منين"></select>
      <button class="btn icon" type="button" data-a="fav" title="المفضلة"></button>
      <button class="btn icon" type="button" data-a="upd" title="حدّث">🔄</button>
      <button class="btn icon" type="button" data-a="del" title="شيلها">✕</button></div>
      <div class="comp-stats"></div><div class="comp-money"></div><div class="muted" data-a="src"></div>
      <details><summary>🔥 أكتر 10 فيديوهات مشاهدة (من آخر 50)</summary><table class="comp-top"><tbody></tbody></table></details>`;
    card.querySelector('img').src = e.thumb || '';
    card.querySelector('b').textContent = `${ch.title}${ch.handle ? '  ' + ch.handle : ''}`;
    const sel = card.querySelector('[data-a=region]');
    sel.innerHTML = Object.entries(CP.RPM).map(([k, r]) => `<option value="${k}">${r.name}</option>`).join('');
    sel.value = e.region || 'mixed';
    sel.onchange = () => { e.region = sel.value; saveComp(); renderComp(); };
    const delta = a.subsDelta != null ? ` (${a.subsDelta >= 0 ? '+' : ''}${CP.fmtNum(a.subsDelta)} في ${Q.arabicNum(a.sinceDays)} يوم)` : '';
    card.querySelector('.comp-stats').textContent = [
      `👥 ${CP.fmtNum(ch.subs)} مشترك${delta}`,
      `👁️ ${CP.fmtNum(ch.views)} مشاهدة`,
      `🎬 ${CP.fmtNum(ch.count)} فيديو`,
      `📅 ${a.perWeek.toFixed(1)} فيديو في الأسبوع`,
      `⚡ ${Math.round(a.shortsShare * 100)}% من المشاهدات شورتس`,
      `📊 متوسط ${CP.fmtNum(a.avgViews)} مشاهدة للفيديو`,
      ch.country && `🌍 ${ch.country}`,
    ].filter(Boolean).join('  •  ');
    card.querySelector('.comp-money').textContent = `💰 تقدير الشهر: ${CP.fmtUsd(a.lo)} – ${CP.fmtUsd(a.hi)}  (حوالي ${CP.fmtNum(a.monthly)} مشاهدة في الشهر)`;
    card.querySelector('[data-a=src]').textContent = `${a.source} • آخر تحديث ${new Date(e.snaps.at(-1).t).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}`;
    const tb = card.querySelector('tbody');
    for (const v of a.top) {
      const tr = document.createElement('tr');
      const url = `https://www.youtube.com/${v.short ? 'shorts/' : 'watch?v='}${v.id}`;
      tr.innerHTML = `<td>${v.short ? '⚡' : v.live ? '🔴' : '▶️'}</td><td class="t"></td><td>${CP.fmtNum(v.views)}</td><td>${fmtDur(v.secs)}</td>
        <td><a class="btn icon" target="_blank" rel="noopener" title="افتحه">↗</a> <button class="btn icon" type="button" title="افتحه كفيديو مرجعي وطلّع آياته">📥</button></td>`;
      tr.querySelector('.t').textContent = v.title;
      tr.querySelector('.t').title = `${v.title} — ${new Date(v.date).toLocaleDateString('ar-EG')} • 👍 ${CP.fmtNum(v.likes)} • 💬 ${CP.fmtNum(v.comments)}`;
      tr.querySelector('a').href = url;
      tr.querySelector('button').onclick = () => {
        $('#dlg-comp').close();
        $('#ref-url').value = url;
        if (!$('#dlg-ref').open) $('#btn-ref').click();
        showRef(url);
        refExtract({ youtube: url });
      };
      tb.appendChild(tr);
    }
    const fav = card.querySelector('[data-a=fav]');
    fav.textContent = e.fav ? '⭐' : '☆';
    fav.title = e.fav ? 'شيلها من المفضلة' : 'ضيفها للمفضلة';
    fav.onclick = () => { e.fav = !e.fav; saveComp(); renderComp(); };
    card.querySelector('[data-a=upd]').onclick = () => compRun(async () => { await compUpdate(e); }, `بحدّث ${ch.title}…`);
    card.querySelector('[data-a=del]').onclick = () => { if (!confirm(`تشيل «${ch.title}» من المتابعة؟`)) return; comp.list.splice(comp.list.indexOf(e), 1); saveComp(); renderComp(); };
    box.appendChild(card);
  }
}

async function compRun(job, msg) {
  if (comp.busy) return;
  if (!getSettings().ytKey) { $('#comp-key-box').open = true; $('#comp-status').textContent = '🔑 حط مفتاح YouTube Data API الأول (الخطوات تحت الخانة).'; return; }
  comp.busy = true;
  $('#comp-status').textContent = msg;
  try { await job(); $('#comp-status').textContent = ''; } catch (e) { $('#comp-status').textContent = '❌ ' + e.message; }
  comp.busy = false;
  renderComp();
}

function renderEstimate() {
  const p = $('#est-platform').value, views = Number($('#est-views').value) || 0, sh = Math.min(100, Math.max(0, Number($('#est-shorts').value) || 0)) / 100;
  if (!views) { $('#est-out').textContent = ''; return; }
  let lo, hi;
  if (CP.OTHER_RPM[p]) [lo, hi] = CP.OTHER_RPM[p].rpm.map(x => views / 1000 * x);
  else { const r = CP.RPM[p.replace('yt-', '')]; lo = views / 1000 * (r.long[0] * (1 - sh) + r.shorts[0] * sh); hi = views / 1000 * (r.long[1] * (1 - sh) + r.shorts[1] * sh); }
  $('#est-out').textContent = `💰 تقريبًا ${CP.fmtUsd(lo)} – ${CP.fmtUsd(hi)} في الشهر`;
}

function setupCompetitors() {
  const dlg = $('#dlg-comp');
  $('#btn-comp').onclick = () => { $('#comp-key').value = getSettings().ytKey || ''; $('#comp-key-box').open = !getSettings().ytKey; renderComp(); renderSocial(); renderEstimate(); dlg.showModal(); };
  $('#comp-close').onclick = () => dlg.close();
  $('#comp-key').onchange = () => setSettings({ ytKey: $('#comp-key').value.trim() });
  $('#comp-region').innerHTML = Object.entries(CP.RPM).map(([k, r]) => `<option value="${k}">جمهور ${r.name}</option>`).join('');
  $('#comp-region').value = 'mixed';
  $('#comp-add').onclick = () => compRun(async () => {
    const key = getSettings().ytKey;
    const id = await CP.resolveChannel($('#comp-input').value, key);
    let e = comp.list.find(x => x.id === id);
    if (e) await compUpdate(e);
    else {
      // بنضيفها بعد ما بياناتها توصل بس (لو الطلب فشل، ماتفضلش قناة فاضية في القايمة)
      e = { id, region: $('#comp-region').value, snaps: [] };
      await compUpdate(e);
      comp.list.unshift(e);
      saveComp();
    }
    $('#comp-input').value = '';
  }, 'بجيب بيانات القناة…');
  $('#comp-input').onkeydown = ev => { if (ev.key === 'Enter') $('#comp-add').click(); };
  $('#comp-refresh').onclick = () => compRun(async () => {
    const todo = $('#comp-fav-only').checked ? comp.list.filter(e => e.fav) : comp.list;
    for (const [i, e] of todo.entries()) { $('#comp-status').textContent = `بحدّث ${Q.arabicNum(i + 1)} من ${Q.arabicNum(todo.length)}…`; await compUpdate(e); }
  }, 'بحدّث القنوات…');
  $('#comp-fav-only').onchange = () => { renderComp(); renderSocial(); };
  $('#soc-add').onclick = () => {
    const r = parseSocial($('#soc-input').value, $('#soc-platform').value);
    if (!r) { $('#comp-status').textContent = 'الصق لينك الحساب أو اكتب @اسم_الحساب'; return; }
    if (comp.social.some(e => e.platform === r.platform && e.handle.toLowerCase() === r.handle.toLowerCase())) { $('#comp-status').textContent = 'الحساب ده موجود عندك'; return; }
    comp.social.unshift({ id: uid(), ...r, fav: false, snaps: [] });
    $('#soc-input').value = '';
    saveComp(); renderSocial();
  };
  $('#soc-input').onkeydown = ev => { if (ev.key === 'Enter') $('#soc-add').click(); };
  // نسخة احتياطية من القايمة (عشان تنقلها لجهاز أو متصفح تاني)
  $('#comp-export').onclick = () => download(new Blob([JSON.stringify({ app: 'quran-clip-studio', comp: comp.list, social: comp.social })], { type: 'application/json' }), 'قنوات_المنافسين.json');
  $('#comp-import').onchange = async () => {
    const f = $('#comp-import').files[0];
    $('#comp-import').value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      const add = (j.comp || []).filter(x => x.id && !comp.list.some(e => e.id === x.id));
      const addS = (j.social || []).filter(x => x.handle && !comp.social.some(e => e.platform === x.platform && e.handle === x.handle));
      comp.list.push(...add);
      comp.social.push(...addS);
      saveComp(); renderComp(); renderSocial();
      $('#comp-status').textContent = `✅ اتضاف ${Q.arabicNum(add.length)} قناة يوتيوب و${Q.arabicNum(addS.length)} حساب`;
    } catch { $('#comp-status').textContent = '❌ الملف ده مش نسخة قايمة المنافسين'; }
  };
  $('#est-platform').innerHTML = Object.entries(CP.RPM).map(([k, r]) => `<option value="yt-${k}">يوتيوب — جمهور ${r.name}</option>`).join('')
    + Object.entries(CP.OTHER_RPM).map(([k, r]) => `<option value="${k}">${r.name}</option>`).join('');
  ['est-platform', 'est-views', 'est-shorts'].forEach(id => { $('#' + id).oninput = renderEstimate; });
}

// ===== 📥 الآيات والأدعية من فيديو مرجعي =====
let refCands = [];
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

// WAV مونو 16-bit بمعدل البافر الحقيقي
function monoWav(buf) {
  const d = buf.getChannelData(0), n = d.length, out = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * 2, true);
  out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 0x7fff, true);
  return out.buffer;
}

// ملف فيديو ← صوت WAV صغير (16kHz مونو، أول 8 دقايق) + 3 لقطات للكلام المكتوب على الشاشة
async function mediaFromFile(file) {
  let audio = null;
  try {
    const buf = await decode(await file.arrayBuffer());
    // أول 5 دقايق بس، مونو 16kHz (‏32KB في الثانية) — عشان الطلب يفضل أقل من حد جوجل (20MB)
    const dur = Math.min(buf.duration, 300);
    const off = new OfflineAudioContext(1, Math.ceil(dur * 16000), 16000);
    const src = off.createBufferSource();
    src.buffer = buf; src.connect(off.destination); src.start();
    audio = b64(monoWav(await off.startRendering()));
  } catch { /* فيديو من غير صوت */ }
  const images = [];
  if (file.frames?.length) images.push(...file.frames.slice(0, 10)); // 🖥️ تسجيل الشاشة: الإطارات اتاخدت وقت التسجيل
  else if (file.type.startsWith('video/')) {
    const v = document.createElement('video');
    v.muted = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
    try {
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; });
      // ملفات webm من MediaRecorder مدتها Infinity لحد ما نروح لآخرها
      if (!Number.isFinite(v.duration)) { v.currentTime = 1e9; await new Promise(res => { v.ontimeupdate = res; setTimeout(res, 3000); }); v.ontimeupdate = null; }
      for (const f of [0.15, 0.5, 0.85]) {
        v.currentTime = v.duration * f;
        await new Promise(res => { v.onseeked = res; setTimeout(res, 3000); });
        const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        images.push(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      }
    } catch { /* مش مشكلة */ }
    URL.revokeObjectURL(v.src);
  }
  if (!audio && !images.length) throw new Error('مقدرتش أقرا الملف ده — جرّب MP4');
  return { audio, images };
}

// اسم القارئ من الفيديو ← القارئ عندك: بالكلمات المميزة بس (مش «عبد» و«محمد»…)
const COMMON_NAME = new Set(['عبد', 'محمد', 'محمود', 'علي', 'احمد', 'الشيخ', 'القارئ', 'مرتل', 'مجود', 'المعلم', 'بن', 'ابن']);
const nameWords = s => String(s || '').replace(/[()«»]/g, ' ').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .split(/\s+/).map(w => w.replace(/^ال(?=..)/, '')).filter(w => w.length > 2 && !COMMON_NAME.has(w) && !COMMON_NAME.has('ال' + w));
function matchReciter(spoken) {
  const said = new Set(nameWords(spoken));
  if (!said.size) return null;
  let best = null, bestScore = 0;
  for (const r of RECITERS) {
    const score = nameWords(r.name).filter(w => said.has(w)).length;
    if (score > bestScore) { best = r; bestScore = score; }
  }
  return best;
}

async function refExtract(src) {
  const st = $('#ref-extract-status');
  if (!LLM.canReadMedia()) { st.textContent = '🔑 محتاج مفتاح Gemini (مجاني): ⚙️ الإعدادات ← ✨ مساعد الكتابة (Gemini) أو 🔊 صوت Gemini'; return; }
  st.textContent = '⏳ بيسمع ويقرا الفيديو…';
  $('#ref-items').innerHTML = '';
  $('#ref-items-actions').hidden = true;
  try {
    const r = await LLM.extractMedia(src.file ? await mediaFromFile(src.file) : src);
    refCands = [];
    for (const it of r.items) {
      if (it.type === 'other') continue;
      // أي حاجة (حتى لو اتصنّفت دعاء) فيها آيات بتتحوّل لآيات من المصحف — «ربنا…» كتير بتبقى قرآن
      const fr = Q.findFragments(it.text);
      if (fr.frags.length) {
        for (const f of fr.frags) refCands.push({ kind: 'quran', f, on: true });
        if (fr.rest > 4 && it.type !== 'quran') refCands.push({ kind: 'dua', text: it.text, on: false, note: 'فيه آيات وكلام تاني — الآيات فوق' });
      } else if (it.type === 'quran') refCands.push({ kind: 'unknown', text: it.text, on: false });
      else if (it.type === 'hadith') refCands.push({ kind: 'hadith', text: it.text, on: false });
      else refCands.push({ kind: 'dua', text: it.text, on: true });
    }
    const rc = matchReciter(r.reciter);
    st.textContent = `✅ لقيت ${Q.arabicNum(refCands.length)} عنصر${r.reciter ? ` — القارئ في الفيديو: ${r.reciter}${rc ? ` (موجود عندك: ${rc.name})` : ''}` : ''}`;
    renderRefCands(rc);
  } catch (e) { st.textContent = '❌ ' + e.message; }
}

function renderRefCands(rc) {
  const ol = $('#ref-items');
  ol.innerHTML = '';
  refCands.forEach(c => {
    const li = document.createElement('li');
    li.className = 'part';
    const ws = c.kind === 'quran' ? WT.words(Q.ayahText(c.f.s, c.f.a)) : null;
    const txt = c.kind === 'quran' ? ws.slice(c.f.w1 - 1, c.f.w2).join(' ') : c.text;
    const label = c.kind === 'quran' ? `📖 ${Q.surah(c.f.s).ar} ${Q.arabicNum(c.f.a)}${c.f.whole ? '' : ' (جزء)'} — بصوت القارئ`
      : c.kind === 'dua' ? '🤲 دعاء — نص خاص تقراه بصوتك' : c.kind === 'hadith' ? '⚠️ حديث — استخدم «＋ حديث» ودوّر عليه عشان درجته تظهر'
        : '⚠️ شكله قرآن بس مش لاقيه في المصحف — اتأكد منه';
    li.innerHTML = `<label class="check"><input type="checkbox"></label><span class="pname"></span><span class="pinfo"></span>`;
    const cb = li.querySelector('input');
    cb.checked = c.on; cb.disabled = c.kind === 'hadith' || c.kind === 'unknown';
    cb.onchange = () => { c.on = cb.checked; };
    li.querySelector('.pname').textContent = label + (c.note ? ` (${c.note})` : '');
    li.querySelector('.pinfo').textContent = txt.length > 140 ? txt.slice(0, 140) + '…' : txt;
    ol.appendChild(li);
  });
  if (rc && rc.id !== state.style.reciter) {
    const li = document.createElement('li');
    li.className = 'part';
    li.innerHTML = '<span class="grow"></span><button class="btn" type="button"></button>';
    li.querySelector('span').textContent = `🎙️ القارئ في الفيديو موجود عندك: ${rc.name}`;
    li.querySelector('button').textContent = 'استخدمه';
    li.querySelector('button').onclick = () => { state.style.reciter = rc.id; applyStyleToInputs(); T.rememberStyle(state.style); li.remove(); status(`✅ القارئ بقى ${rc.name}`); };
    ol.appendChild(li);
  }
  $('#ref-items-actions').hidden = !refCands.some(c => !['hadith', 'unknown'].includes(c.kind));
}

// ريل فيسبوك ← البرنامج بينزّله عن طريق «رابط الوسيط» (للفيديوهات العامة بس) ← نفس الاستخراج من ملف
async function fbExtract(url) {
  const st = $('#ref-extract-status');
  if (!LLM.canReadMedia()) { st.textContent = '🔑 محتاج مفتاح Gemini (مجاني): ⚙️ الإعدادات ← ✨ مساعد الكتابة (Gemini) أو 🔊 صوت Gemini'; return; }
  const { proxyUrl } = getSettings();
  if (!proxyUrl) { st.textContent = 'فيسبوك مش بيسمح لـ Gemini يفتح الريلز. عشان البرنامج ينزّل الريل بنفسه محتاج «رابط الوسيط» (⚙️ الإعدادات ← 🌐). أو نزّل الريل بأي موقع تحميل وارفعه بـ «📁 من ملف فيديو».'; return; }
  const P = u => `${proxyUrl.replace(/\/+$/, '')}/?url=${encodeURIComponent(u)}`;
  const btn = $('#ref-extract');
  btn.disabled = true;
  try {
    st.textContent = '⏳ بيدوّر على الريل في فيسبوك…';
    let id = fbIdFrom(url);
    if (!id) { const r = await fetch(P(url)); id = fbIdFrom(r.headers.get('x-final-url') || '') || fbIdFrom(await r.text().catch(() => '')); }
    if (!id) throw new Error('مقدرتش أعرف رقم الريل من اللينك — افتحه على فيسبوك من الكمبيوتر وانسخ اللينك اللي فيه /reel/ ورقم.');
    const pages = [`https://www.facebook.com/reel/${id}`, `https://www.facebook.com/watch/?v=${id}`, fbEmbedSrc(`https://www.facebook.com/watch/?v=${id}`)];
    let video = '';
    for (const pg of pages) {
      const html = await (await fetch(P(pg))).text().catch(() => '');
      for (const k of ['browser_native_sd_url', 'playable_url', 'sd_src', 'browser_native_hd_url', 'playable_url_quality_hd', 'hd_src']) {
        const m = new RegExp(`"${k}"\\s*:\\s*"([^"]+)"`).exec(html);
        if (m) { try { video = JSON.parse(`"${m[1]}"`); } catch { video = m[1].replace(/\\\//g, '/'); } break; }
      }
      if (video) break;
    }
    if (!video) throw new Error('فيسبوك ماادّاش الفيديو — غالبًا الريل مش «عام»، أو فيسبوك طالب تسجيل دخول. نزّله بأي موقع تحميل وارفعه بـ «📁 من ملف فيديو».');
    st.textContent = '⏳ بينزّل الريل…';
    const r = await fetch(P(video));
    if (!r.ok) throw new Error(`تحميل الريل فشل (${r.status}) — لو الوسيط قديم، حدّث كوده من ⚙️ الإعدادات ← 📋 انسخ كود الوسيط.`);
    const blob = await r.blob();
    if (blob.size < 20000) throw new Error('الملف اللي رجع صغير أوي — فيسبوك رفض. نزّله وارفعه بـ «📁 من ملف فيديو».');
    btn.disabled = false;
    await refExtract({ file: new File([blob], `facebook_${id}.mp4`, { type: 'video/mp4' }) });
  } catch (e) {
    st.textContent = '⚠️ ' + e.message;
  } finally { btn.disabled = false; }
}

function setupRefExtract() {
  $('#ref-extract').onclick = () => {
    const url = $('#ref-url').value.trim();
    if (/facebook\.com|fb\.watch/.test(url)) { fbExtract(url); return; }
    if (!/youtu\.?be/.test(url)) { $('#ref-extract-status').textContent = 'الصق لينك يوتيوب أو فيسبوك فوق. لتيك توك وإنستجرام: احفظ الفيديو وارفعه بـ «📁 من ملف فيديو».'; return; }
    refExtract({ youtube: url });
  };
  $('#ref-extract-file').onchange = () => {
    const file = $('#ref-extract-file').files[0];
    $('#ref-extract-file').value = '';
    if (file) refExtract({ file });
  };
  $('#ref-items-add').onclick = () => {
    const blocks = refCands.filter(c => c.on).map(c => {
      if (c.kind === 'quran') {
        const q = newQuranBlock(c.f.s, c.f.a, c.f.a);
        if (!c.f.whole) q.part = { w1: c.f.w1, w2: c.f.w2 };
        return q;
      }
      const b = newCustomBlock();
      b.text = c.text;
      b.seconds = estimateSeconds(c.text);
      return b;
    });
    if (!blocks.length) return;
    stop();
    state.blocks = $('#ref-items-replace').checked ? blocks : [...state.blocks, ...blocks];
    renderBlocks();
    refreshPublish(true);
    showTab('content');
    const duas = blocks.filter(b => b.type === 'zikr').length;
    status(`✅ اتضاف ${Q.arabicNum(blocks.length)} كارت${duas ? ` — ${Q.arabicNum(duas)} دعاء: سجّلهم بصوتك (🎙️) أو ولّد صوت` : ''}. راجع النص قبل النشر.`);
  };
}

// ===== 🎧 كلام من ملف صوت ← كروت على الشاشة بنفس الصوت =====
// الملف مستقل عن الكروت: بيتحفظ في المتصفح، ولو مسحت الكروت أو قفلت الصفحة بيفضل موجود
const speech = { file: null, buffer: null, url: '', items: [], lo: 0, hi: 0, jobs: [], view: null, running: false, gen: 0 };

async function speechLoadFile(file, save = true) {
  $('#sp-status').textContent = '⏳ بيقرا الملف…';
  let buf = await decode(await file.arrayBuffer());
  if (buf.duration > 600 && buf.numberOfChannels > 1) buf = toMono(buf);
  if (speech.url) URL.revokeObjectURL(speech.url);
  Object.assign(speech, { file, buffer: buf, url: URL.createObjectURL(file), items: [], jobs: [], view: null, gen: speech.gen + 1, srcId: null });
  renderSpeechQueue();
  $('#sp-player').src = speech.url;
  $('#sp-name').textContent = `${file.name} (${SP.fmtTime(buf.duration)})`;
  $('#sp-from').value = '0:00';
  $('#sp-to').value = SP.fmtTime(buf.duration);
  if (!$('#sp-who').value) {
    const guess = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\d+/g, '').trim();
    if (/[؀-ۿ]/.test(guess)) $('#sp-who').value = guess;
  }
  $('#sp-body').hidden = false;
  $('#sp-items').innerHTML = '';
  $('#sp-actions').hidden = true;
  $('#sp-status').textContent = '';
  if (save) {
    // الملف الأصلي بيتحفظ مرة واحدة (مثبّت): الكروت بتفتكر «من ثانية كام لكام» فيه بدل نسخة WAV كبيرة لكل كارت
    const srcs = load('speechSources', []);
    const same = srcs.find(x => x.name === file.name && x.size === file.size && x.mod === file.lastModified);
    let id = same && (await AL.getClip(same.id)) ? same.id : null;
    if (!id) {
      id = await AL.addClip({ name: file.name, kind: 'upload', text: '', voice: '', dur: buf.duration, blob: file, pin: true });
      const list = [...srcs.filter(x => x.id !== same?.id), { id, name: file.name, size: file.size, mod: file.lastModified }];
      // آخر ٥ ملفات بس فاضلين مثبّتين
      while (list.length > 5) AL.setPin(list.shift().id, false);
      save_('speechSources', list);
    }
    speech.srcId = id;
    save_('speechFile', { id, name: file.name, type: file.type });
  }
}

// نتايج التفريغ (الطابور والمقاطع اللي اتكتبت) بتتحفظ عشان الريفرش مايضيّعهاش
function speechSaveSession() {
  if (!speech.srcId) return;
  const jobs = speech.jobs.filter(j => j.status === 'done').map(({ id, lo, hi, status, items, msg }) => ({ id, lo, hi, status, items, msg }));
  save_('speechSession', { id: speech.srcId, jobs, view: speech.view, from: $('#sp-from').value, to: $('#sp-to').value });
}
function speechRestoreSession() {
  const ss = load('speechSession', null);
  if (!ss || ss.id !== speech.srcId || !ss.jobs?.length) return false;
  speech.jobs = ss.jobs.map(j => ({ ...j }));
  if (ss.from) $('#sp-from').value = ss.from;
  if (ss.to) $('#sp-to').value = ss.to;
  renderSpeechQueue();
  const v = speech.jobs.find(j => j.id === ss.view) || speech.jobs[speech.jobs.length - 1];
  if (v) speechShow(v.id);
  $('#sp-status').textContent = `↩️ رجّعت ${Q.arabicNum(speech.jobs.length)} مقطع اتكتبوا قبل كده للملف ده.`;
  return true;
}

// صوت الكارت من الملف الأصلي (بعد الريفرش): بنفك الملف مرة واحدة ونقص منه
const srcDecoded = new Map();
async function srcClipBuffer(ref) {
  if (!srcDecoded.has(ref.id)) srcDecoded.set(ref.id, (async () => {
    if (speech.srcId === ref.id && speech.buffer) return speech.buffer;
    const c = await AL.getClip(ref.id);
    if (!c?.blob) return null;
    return decode(await c.blob.arrayBuffer());
  })().catch(() => null));
  const full = await srcDecoded.get(ref.id);
  return full ? sliceBuffer(full, ref.a, ref.b) : null;
}
const save_ = (k, v) => save(k, v);

function speechRange() {
  const dur = speech.buffer.duration;
  let a = SP.parseTime($('#sp-from').value), b = SP.parseTime($('#sp-to').value);
  if (!Number.isFinite(a)) a = 0;
  if (!Number.isFinite(b) || b <= 0) b = dur;
  a = Math.max(0, Math.min(dur, a)); b = Math.max(0, Math.min(dur, b));
  if (b - a < 1) throw new Error('المقطع قصير أوي — «لحد» لازم يبقى بعد «من» بثانية على الأقل (اكتب الوقت كده: 1:30)');
  return [a, b];
}

function renderSpeechItems() {
  speechSaveSession();
  const ol = $('#sp-items');
  ol.innerHTML = '';
  speech.items.forEach(it => {
    const li = document.createElement('li');
    li.className = 'part';
    li.innerHTML = '<label class="check"><input type="checkbox"></label><span class="pname"></span><button class="btn ghost" type="button" title="اسمع">▶</button><span class="pinfo"></span>';
    const cb = li.querySelector('input');
    cb.checked = it.on;
    cb.disabled = it.kind === 'unknown';
    cb.onchange = () => { it.on = cb.checked; $('#sp-actions').hidden = !speech.items.some(x => x.on); };
    const when = `\u2066${SP.fmtTime(it.a)} → ${SP.fmtTime(it.b)}\u2069`;
    const name = it.kind === 'quran'
      ? `📖 ${Q.surah(it.s).ar} ${it.part ? `${Q.arabicNum(it.from)} (جزء)` : it.to > it.from ? `${Q.arabicNum(it.from)}–${Q.arabicNum(it.to)}` : Q.arabicNum(it.from)} — نص المصحف`
      : it.kind === 'hadith' ? '⚠️ حديث — الأحسن «＋ حديث» عشان درجته تظهر'
        : it.kind === 'unknown' ? '⚠️ شكله قرآن بس مش لاقيه في المصحف — مش هيتحط'
          : it.type === 'dua' ? '🤲 دعاء' : '💬 كلام';
    li.querySelector('.pname').textContent = `${when}  ${name}`;
    li.querySelector('button').onclick = () => {
      const p = $('#sp-player');
      p.currentTime = it.a; p.play().catch(() => {});
      const stopAt = () => { if (p.currentTime >= it.b) { p.pause(); p.removeEventListener('timeupdate', stopAt); } };
      p.addEventListener('timeupdate', stopAt);
    };
    const info = li.querySelector('.pinfo');
    if (it.kind === 'text' || it.kind === 'hadith') {
      // الكلام العادي: تقدر تصلّحه هنا قبل ما يتضاف
      const ta = document.createElement('textarea');
      ta.rows = 2; ta.value = it.text; ta.className = 'grow';
      ta.oninput = () => { it.text = ta.value; };
      info.replaceWith(ta);
    } else if (it.kind === 'quran') {
      // نص المصحف (مش بيتعدّل) + اللي اتسمع + تعديل أرقام الآيات لو اتعرفت غلط
      const box = document.createElement('div');
      box.className = 'grow sp-quran';
      const n = Q.surah(it.s).count;
      box.innerHTML = `<div class="sp-nums">سورة <select class="sp-s"></select> من آية <input type="number" class="sp-f" min="1"> لـ <input type="number" class="sp-t" min="1"></div>
        <div class="ayah-text sp-mushaf"></div>
        <div class="sp-warn" hidden></div>
        <details class="sp-fix"><summary class="muted sp-heard"></summary>
          <p class="hint">⚠️ الخانة دي <b>للبحث بس ومش هتظهر في الفيديو</b>. استخدمها لو الآية اللي فوق <b>مش هي</b> اللي الشيخ قراها (أو ناقصة كلمات): صلّح الكلمة الغلط (من غير تشكيل) ودوس «دوّر تاني». لو الآية فوق صح بس شكل كتابتها مستغرب (زي جَزَٰٓؤُا۟) — دي رسم المصحف وهي صح؛ غيّر «شكل كتابة الآيات» لـ «إملائي حديث».</p>
          <textarea class="sp-heard-txt" rows="2"></textarea>
          <button class="btn ghost sp-rematch" type="button">🔁 دوّر تاني بالكلام ده</button>
        </details>`;
      const sel = box.querySelector('.sp-s');
      sel.innerHTML = Q.surahs().map((x, k) => `<option value="${k + 1}">${Q.arabicNum(k + 1)}. ${x.ar}</option>`).join('');
      sel.value = it.s;
      const f = box.querySelector('.sp-f'), t = box.querySelector('.sp-t');
      f.value = it.part ? it.from : it.from; t.value = it.to;
      const show = () => {
        box.querySelector('.sp-mushaf').textContent = SP.quranText(it);
        $('#sp-script-row').hidden = false;
        if (document.activeElement !== $('#sp-script')) $('#sp-script').value = state.style.script || 'uthmani';
        box.querySelector('.sp-heard').textContent = it.heard ? `🎧 اللي اتسمع: ${it.heard}` : '';
        box.querySelector('.sp-fix').hidden = !it.heard;
        // كلمات اتسمعت ومش لاقيها في الآية ← تنبيه بالأصفر
        const miss = SP.unmatchedWords(it), warn = box.querySelector('.sp-warn');
        warn.hidden = !miss.length;
        warn.textContent = miss.length ? `⚠️ ${Q.arabicNum(miss.length)} كلمة اتسمعت ومش لاقيها في الآية: «${miss.join('»، «')}» — اسمع المقطع، ولو الآية ناقصة أو غلط صلّح الكلام تحت ودوّر تاني.` : '';
        if (miss.length) box.querySelector('.sp-fix').open = true;
        li.querySelector('.pname').textContent = `${when}  📖 ${Q.surah(it.s).ar} ${it.part ? `${Q.arabicNum(it.from)} (جزء)` : it.to > it.from ? `${Q.arabicNum(it.from)}–${Q.arabicNum(it.to)}` : Q.arabicNum(it.from)} — نص المصحف`;
      };
      const apply = () => {
        const s = Number(sel.value), c = Q.surah(s).count;
        const a = Math.max(1, Math.min(c, Number(f.value) || 1)), z = Math.max(a, Math.min(c, Number(t.value) || a));
        if (s !== it.s || a !== it.from || z !== it.to) { delete it.part; delete it.starts; delete it.reps; } // لو غيّرت الأرقام: الآية كاملة، والتوقيت من وقفات الصوت
        Object.assign(it, { s, from: a, to: z });
        f.value = a; t.value = z;
        show();
      };
      sel.onchange = apply; f.onchange = apply; t.onchange = apply;
      const ta = box.querySelector('.sp-heard-txt');
      ta.value = it.heard || '';
      box.querySelector('.sp-rematch').onclick = () => {
        if (!SP.rematch(it, ta.value.trim())) { box.querySelector('.sp-warn').hidden = false; box.querySelector('.sp-warn').textContent = '⚠️ لسه مش لاقي الكلام ده في المصحف — راجع الكلمات، أو غيّر السورة والآيات بالأرقام فوق.'; return; }
        sel.value = it.s; f.value = it.from; t.value = it.to;
        show();
      };
      show();
      info.replaceWith(box);
    } else if (it.kind === 'unknown') {
      // شكله قرآن ومش لاقيه: صلّح الكلام اللي اتسمع ودوّر تاني
      const box = document.createElement('div');
      box.className = 'grow sp-quran';
      box.innerHTML = `<div class="muted"></div><textarea class="sp-heard-txt" rows="2"></textarea><button class="btn ghost sp-rematch" type="button">🔁 دوّر تاني بالكلام ده</button><div class="sp-warn" hidden></div>`;
      box.querySelector('.muted').textContent = '🎧 اللي اتسمع — صلّح الكلمة الغلط (من غير تشكيل) ودوّر تاني:';
      const ta = box.querySelector('textarea');
      ta.value = it.heard || it.text || '';
      box.querySelector('.sp-rematch').onclick = () => {
        if (SP.rematch(it, ta.value.trim())) { renderSpeechItems(); return; }
        const w = box.querySelector('.sp-warn'); w.hidden = false; w.textContent = '⚠️ لسه مش لاقيه في المصحف — راجع الكلمات.';
      };
      info.replaceWith(box);
    } else {
      info.textContent = it.heard ? `${it.text}\n🎧 اللي اتسمع: ${it.heard}` : it.text;
    }
    ol.appendChild(li);
  });
  $('#sp-actions').hidden = !speech.items.some(x => x.on);
}

// ===== طابور التفريغ: تختار مقطع وتضيفه، وتختار اللي بعده على طول — بيتكتبوا واحد ورا التاني =====
function speechEnqueue() {
  const st = $('#sp-status');
  if (!speech.buffer) return;
  if (!LLM.canReadMedia()) { st.textContent = '🔑 محتاج مفتاح Gemini (مجاني): ⚙️ الإعدادات ← ✨ مساعد الكتابة (Gemini) أو 🔊 صوت Gemini'; return; }
  try {
    const [lo, hi] = speechRange();
    // المقطع ساكت فعلًا؟ (غالبًا الوقت اتكتب غلط، زي 1.30 بدل 1:30)
    const sr = speech.buffer.sampleRate, d = speech.buffer.getChannelData(0); let pk = 0;
    for (let i = Math.floor(lo * sr), e = Math.min(d.length, Math.floor(hi * sr)); i < e; i += 16) pk = Math.max(pk, Math.abs(d[i]));
    if (pk < 0.005) throw new Error(`المقطع من ${SP.fmtTime(lo)} لـ ${SP.fmtTime(hi)} ساكت فعلًا — اتأكد من الوقت (اكتبه كده: 1:30 مش 1.30)، أو شغّله بـ ▶ واسمعه.`);
    if (speech.jobs.some(j => j.lo === lo && j.hi === hi && j.status !== 'err')) throw new Error('المقطع ده في الطابور أصلًا');
    speech.jobs.push({ id: uid(), lo, hi, status: 'wait', items: [], msg: '' });
    st.textContent = `✅ اتضاف للطابور (${SP.fmtTime(lo)} → ${SP.fmtTime(hi)}) — اختار المقطع اللي بعده لو عايز.`;
    // نقترح المقطع اللي بعده يبدأ من آخر ده
    $('#sp-from').value = SP.fmtTime(hi);
    $('#sp-to').value = SP.fmtTime(Math.min(speech.buffer.duration, hi + (hi - lo)));
    renderSpeechQueue();
    speechWorker();
  } catch (e) { st.textContent = '❌ ' + e.message; }
}

// بيشتغل على مقطعين في نفس الوقت (كل مقطع كمان بيتقسم لأجزاء بتتبعت مع بعض)
const SPEECH_PARALLEL = 2;
function speechWorker() {
  speech.active = speech.active || 0;
  while (speech.active < SPEECH_PARALLEL) {
    const job = speech.jobs.find(j => j.status === 'wait');
    if (!job) break;
    speech.active++;
    runSpeechJob(job, speech.gen).finally(() => { speech.active--; speechWorker(); });
  }
}
async function runSpeechJob(job, gen) {
  job.status = 'run'; renderSpeechQueue();
  try {
    const { lo, hi } = job;
    const items = await transcribeRange(lo, hi, m => { job.msg = m; renderSpeechQueue(); });
    if (gen !== speech.gen || !speech.jobs.includes(job)) return; // الملف اتغيّر أو المقطع اتشال
    if (job.lo !== lo || job.hi !== hi) { job.status = 'wait'; return; } // اتعدّل وهو بيتكتب: يتكتب تاني بالوقت الجديد
    job.items = items;
    job.status = 'done';
    const q = items.filter(x => x.kind === 'quran').length, t = items.filter(x => x.kind === 'text').length, bad = items.filter(x => x.kind === 'unknown').length;
    job.msg = `${q ? `${Q.arabicNum(q)} قرآن` : ''}${q && t ? ' و' : ''}${t ? `${Q.arabicNum(t)} كلام` : ''}${bad ? ` (+${Q.arabicNum(bad)} مش لاقيه)` : ''}`;
    if (!speech.view || !speech.jobs.some(j => j.id === speech.view && j.status === 'done')) speechShow(job.id);
  } catch (e) {
    if (gen !== speech.gen || !speech.jobs.includes(job)) return;
    job.status = 'err'; job.msg = e.message;
  }
  renderSpeechQueue();
}

// تفريغ مقطع واحد ← عناصر (قرآن بنص المصحف / كلام)
async function transcribeRange(lo, hi, onMsg) {
  // أجزاء دقيقة ونص تقريبًا (مقطوعة عند سكتة)، بتتبعت ٣ مع بعض بدل واحد ورا التاني
  hi = Math.min(hi, speech.buffer.duration);
  if (!(hi - lo >= 1)) throw new Error('المقطع أقصر من ثانية — كبّر «من / لحد» (لازم «لحد» بعد «من» وجوه مدة الملف).');
  const cuts = SP.chunkCuts(speech.buffer, lo, hi, 90);
  const n = cuts.length - 1, parts = new Array(n);
  let next = 0, done = 0;
  onMsg(n > 1 ? `بيكتب… (٠ من ${Q.arabicNum(n)} أجزاء)` : 'بيسمع ويكتب…');
  const lane = async () => {
    while (next < n) {
      const i = next++, a = cuts[i], b = cuts[i + 1];
      const out = await LLM.transcribeSpeech(await SP.wav16k(speech.buffer, a, b), b - a);
      parts[i] = out.map(sg => ({ ...sg, start: sg.start + a, end: sg.end + a }));
      done++;
      if (n > 1) onMsg(`بيكتب… (${Q.arabicNum(done)} من ${Q.arabicNum(n)} أجزاء)`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, n) }, lane));
  const segs = parts.flat();
  if (!segs.length) throw new Error(`Gemini ماكتبش أي كلام من المقطع ده. جرّب مقطع أقصر (دقيقة لـ ٣)، أو اتأكد إن مفتاح Gemini شغال.`);
  const items = SP.placeCuts(speech.buffer, SP.planItems(segs), lo, hi);
  // اللي Gemini سمعه فعلًا (عشان تقارنه بنص المصحف)
  for (const it of items) if (it.kind === 'quran' || it.kind === 'unknown') {
    it.heard = segs.filter(sg => { const m = (sg.start + sg.end) / 2; return m >= it.a - 0.05 && m <= it.b + 0.05; }).map(sg => sg.text).join(' ') || segs.filter(sg => sg.end > it.a + 0.05 && sg.start < it.b - 0.05).map(sg => sg.text).join(' ');
  }
  return items;
}

// اعرض نتيجة مقطع من الطابور في القايمة اللي تحت (للمراجعة والتعديل)
function speechShow(id) {
  const job = speech.jobs.find(j => j.id === id);
  if (!job) return;
  speech.view = id;
  speech.items = job.items; speech.lo = job.lo; speech.hi = job.hi;
  $('#sp-status').textContent = `📋 بتراجع المقطع ${SP.fmtTime(job.lo)} → ${SP.fmtTime(job.hi)} — ${job.msg}. راجع واسمع، وبعدين «حطهم في الفيديو».`;
  renderSpeechItems();
  renderSpeechQueue();
}

function renderSpeechQueue() {
  const ol = $('#sp-queue');
  speechSaveSession();
  // وانت بتكتب وقت جديد مانعيدش رسم الجدول (عشان الكتابة ماتضيعش) — بيترسم أول ما تخرج من الخانة
  if (ol.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') {
    if (!ol.dataset.wait) { ol.dataset.wait = '1'; ol.addEventListener('focusout', () => { delete ol.dataset.wait; setTimeout(renderSpeechQueue, 0); }, { once: true }); }
    return;
  }
  ol.hidden = !speech.jobs.length;
  ol.innerHTML = '';
  const icon = { wait: '⏳ مستني', run: '📝', done: '✅', err: '❌' };
  speech.jobs.forEach((j, i) => {
    const li = document.createElement('li');
    li.className = 'sp-job' + (j.id === speech.view ? ' on' : '');
    li.innerHTML = `<span class="sp-n"></span><span class="sp-when"><input type="text" dir="ltr" size="6" data-t="lo" title="من"> → <input type="text" dir="ltr" size="6" data-t="hi" title="إلى"></span><span class="sp-st grow"></span><button class="btn ghost" type="button" data-a="show">👁 اعرض</button><button class="btn icon" type="button" data-a="del" title="شيله">✕</button>`;
    li.querySelector('.sp-n').textContent = `${Q.arabicNum(i + 1)}.`;
    // تعديل الوقت: قبل ما يتكتب بيتعدّل وخلاص، وبعد ما يتكتب بيتكتب تاني بالوقت الجديد
    for (const k of ['lo', 'hi']) {
      const inp = li.querySelector(`[data-t=${k}]`);
      inp.value = SP.fmtTime(j[k]);
      inp.onchange = () => {
        const v = SP.parseTime(inp.value), dur = speech.buffer.duration;
        const lo = k === 'lo' ? v : j.lo, hi = k === 'hi' ? v : j.hi;
        if (!Number.isFinite(v) || v < 0 || v > dur + 0.5 || hi - lo < 1) { $('#sp-status').textContent = '❌ الوقت مش مظبوط — اكتبه كده: 10:03، و«إلى» بعد «من» بثانية على الأقل'; inp.value = SP.fmtTime(j[k]); return; }
        j.lo = Math.max(0, lo); j.hi = Math.min(dur, hi);
        if (j.status === 'done' || j.status === 'err') { j.status = 'wait'; j.items = []; j.msg = ''; if (speech.view === j.id) { speech.view = null; speech.items = []; renderSpeechItems(); } }
        $('#sp-status').textContent = `✏️ اتعدّل المقطع ${Q.arabicNum(i + 1)}: ${SP.fmtTime(j.lo)} → ${SP.fmtTime(j.hi)}${j.status === 'run' ? ' — هيتكتب تاني بالوقت الجديد بعد ما يخلص' : ''}`;
        renderSpeechQueue();
        speechWorker();
      };
    }
    li.querySelector('.sp-st').textContent = `${icon[j.status]} ${j.status === 'wait' ? '' : j.msg}`;
    li.querySelector('[data-a=show]').hidden = j.status !== 'done';
    li.querySelector('[data-a=show]').onclick = () => speechShow(j.id);
    li.querySelector('[data-a=del]').onclick = () => {
      speech.jobs = speech.jobs.filter(x => x !== j);
      if (speech.view === j.id) { speech.view = null; speech.items = []; renderSpeechItems(); }
      renderSpeechQueue();
    };
    ol.appendChild(li);
  });
  const done = speech.jobs.filter(j => j.status === 'done');
  $('#sp-add-all').hidden = done.length < 2;
}

// 🔊 المقطع كصوت بس: كارت «نص خاص» فاضي بصوت الملف — الشاشة بتفضل خلفية بس (وتقدر تكتب نص بعدين لو حبيت)
function speechAddAudioOnly() {
  const st = $('#sp-status');
  if (!speech.buffer) return;
  try {
    const [lo, hi] = speechRange();
    const buf = sliceBuffer(speech.buffer, lo, hi);
    const blob = bufferToWavBlob(buf);
    const b = newCustomBlock();
    Object.assign(b, { text: '', label: '', ref: '', audioOnly: true, audioMode: 'upload', seconds: Math.round(buf.duration * 2) / 2, secondsManual: true });
    setHadithAudio(b, buf, speech.file.name, blob, 'upload');
    if (speech.srcId) b.srcClip = { id: speech.srcId, a: lo, b: hi };
    else libSave(b, 'upload', blob, buf, `${speech.file.name} ${SP.fmtTime(lo)}`);
    state.blocks = $('#sp-replace').checked ? [b] : [...state.blocks, b];
    persist();
    renderBlocks(); refreshPublish(true); refreshPreview();
    st.textContent = `✅ اتضاف صوت بس (${SP.fmtTime(lo)} → ${SP.fmtTime(hi)}، ${fmtDur(buf.duration)}) — من غير كتابة. اختار مقطع تاني أو اقفل النافذة.`;
    $('#sp-from').value = SP.fmtTime(hi);
  } catch (e) { st.textContent = '❌ ' + e.message; }
}

async function speechAdd(list = speech.items) {
  const on = list.filter(x => x.on && x.kind !== 'unknown');
  if (!on.length) return;
  const who = $('#sp-who').value.trim();
  const blocks = [];
  // 🧩 اجمع: الكلام/الدعاء اللي ورا بعض ← كارت واحد (صوت واحد + كل جملة في سطر، وبداية كل جملة محفوظة عشان تظهر في وقتها)
  const merge = $('#sp-merge')?.checked;
  save('spMerge', !!merge);
  if (merge) {
    const out = [];
    for (const it of on) {
      const prev = out[out.length - 1];
      if (it.kind === 'text' && prev?.kind === 'text') prev.group.push(it);
      else out.push(it.kind === 'text' ? { ...it, group: [it] } : it);
    }
    for (const g of out) if (g.group?.length > 1) {
      const f = g.group[0], l = g.group[g.group.length - 1];
      g.a = f.a; g.b = l.b;
      g.text = g.group.map(x => x.text.trim().replace(/\s*\n\s*/g, ' ')).join('\n');
      g.type = g.group.some(x => x.type === 'dua') ? 'dua' : f.type;
      g.pieces = g.group.map(x => Math.max(0, x.a - f.a));
    }
    on.splice(0, on.length, ...out);
  }
  for (const [i, it] of on.entries()) {
    const buf = sliceBuffer(speech.buffer, it.a, it.b);
    const blob = bufferToWavBlob(buf);
    let b;
    if (it.kind === 'quran') {
      b = newQuranBlock(it.s, it.from, it.to);
      if (it.part) b.part = { ...it.part };
      b.rec = { name: who || 'الشيخ', file: speech.file.name, start: 0, end: buf.duration, marks: [], partAudio: !!it.part };
      // أكتر من آية في المقطع: بداية كل آية من توقيت التفريغ (بيمشي مع إعادة الشيخ)، وإلا من وقفات الصوت
      if (it.to > it.from && it.reps?.length) {
        b.rec.marks = SP.ayahStarts(speech.buffer, it).map(t => t - it.a).filter(t => t > 0.2 && t < buf.duration - 0.2);
        if (b.rec.marks.length !== it.to - it.from) b.rec.marks = [];
      }
      if (it.to > it.from && !b.rec.marks.length && it.starts?.length === it.to - it.from) {
        b.rec.marks = it.starts.map(t => SP.snap(speech.buffer, Math.max(it.a, t - 0.15), 0.4) - it.a).filter(t => t > 0.2 && t < buf.duration - 0.2);
        if (b.rec.marks.length !== it.to - it.from) b.rec.marks = [];
      }
      if (it.to > it.from && !b.rec.marks.length) {
        try {
          const units = recUnits(b, it.from, it.to, false);
          const r = autoMarks(buf, 0, buf.duration, units.map(t => stripMarks(t).length + 6));
          if (r.marks) b.rec.marks = r.marks;
        } catch { /* بيتقسم حسب طول الآيات */ }
      }
      setHadithAudio(b, buf, speech.file.name, blob);
    } else {
      b = newCustomBlock();
      b.text = it.text.trim();
      b.label = it.kind === 'hadith' ? 'حديث' : it.type === 'dua' ? 'دعاء' : '';
      b.ref = who;
      b.audioMode = 'upload';
      b.seconds = Math.round(buf.duration * 2) / 2;
      b.secondsManual = true;
      if (it.pieces) { b.pieces = it.pieces; b.piecesDur = buf.duration; }
      // جمل ورا بعض من نفس الكلام: من غير فاصل زيادة (السكتة الطبيعية جوه الصوت)
      const next = on[i + 1];
      b.noGap = !!(next && next.kind !== 'quran' && next.a - it.b < 0.05);
      setHadithAudio(b, buf, speech.file.name, blob, 'upload');
    }
    blocks.push(b);
    if (speech.srcId) b.srcClip = { id: speech.srcId, a: it.a, b: it.b }; // بيرجع بعد الريفرش من الملف الأصلي
    else libSave(b, 'upload', blob, buf, `${speech.file.name} ${SP.fmtTime(it.a)}`);
  }
  stop();
  state.blocks = $('#sp-replace').checked ? blocks : [...state.blocks, ...blocks];
  persist();
  speechSaveSession();
  renderBlocks();
  refreshPublish(true);
  refreshPreview();
  $('#dlg-speech').close();
  showTab('content');
  const hasHadith = on.some(x => x.kind === 'hadith');
  status(`✅ اتضاف ${Q.arabicNum(blocks.length)} كارت بصوت الملف${merge ? ' (الكلام اللي ورا بعض اتجمع في كارت واحد)' : ''}. اسمع المعاينة قبل النشر.${hasHadith ? ' ⚠️ فيه حديث كنص خاص — اتأكد من درجته.' : ''}`, null, hasHadith);
}

// ===== 📿 فيديو أذكار بالعدد =====
const ctWords = t => String(t || '').split(/\s+/).filter(Boolean).length;
function ctPer(it) {
  const fixed = Number($('#ct-per').value), fast = Number($('#ct-fast').value) || 0.6;
  if (it.n > 10) return fast;
  if (fixed > 0) return fixed;
  return Math.round(Math.min(40, Math.max(1.6, ctWords(it.t) * 0.42 + 0.8)) * 10) / 10;
}
function ctPicked() {
  const c = AZKAR?.categories.find(x => x.name === $('#ct-cat').value);
  if (!c) return [];
  const a = clamp($('#ct-from').value, 1, c.items.length), b = clamp($('#ct-to').value, a, c.items.length);
  return c.items.map((it, i) => ({ it, i })).slice(a - 1, b).filter(({ it }) => !$('#ct-only').checked || it.n > 1);
}
function ctSummary() {
  const list = ctPicked();
  const secs = list.reduce((t, { it }) => t + ctPer(it) * (it.n || 1) + 0.6, 0);
  $('#ct-sum').textContent = list.length ? `${Q.arabicNum(list.length)} ذكر — المدة تقريبًا ${fmtDur(secs)}${secs > 90 ? ' (أطول من الريلز: ينفع يوتيوب، أو اختار جزء أصغر)' : ''}` : 'مفيش أذكار في الاختيار ده';
}
function setupCountDialog() {
  const dlg = $('#dlg-count');
  $('#add-count').onclick = () => {
    const sel = $('#ct-cat');
    if (!sel.options.length) {
      const cats = AZKAR?.categories || [];
      // اللي فيها أذكار بعدد الأول
      const counted = cats.filter(c => c.items.some(it => it.n > 1)), rest = cats.filter(c => !counted.includes(c));
      sel.innerHTML = [...counted, ...rest].map(c => `<option>${c.name}</option>`).join('');
      sel.onchange = () => { const c = cats.find(x => x.name === sel.value); $('#ct-from').value = 1; $('#ct-to').value = c?.items.length || 1; ctSummary(); };
      sel.onchange();
    }
    $('#ct-viz').value = state.style.countViz || 'beads';
    $('#ct-theme').value = state.style.countTheme || 'gold';
    $('#ct-rim').value = state.style.countRim || 'none';
    ctInk(state.style.countInk || '');
    $('#ct-sound').value = state.style.countTick === false ? 'none' : (state.style.countSound || 'wood');
    $('#ct-next').value = state.style.countNext || 'whoosh';
    ctSummary();
    dlg.showModal();
  };
  $('#ct-close').onclick = () => dlg.close();
  for (const id of ['ct-from', 'ct-to', 'ct-only', 'ct-per', 'ct-fast']) $('#' + id).addEventListener('input', ctSummary);
  $('#ct-go').onclick = () => {
    const list = ctPicked();
    if (!list.length) return;
    const blocks = list.map(({ it, i }) => {
      const b = newZikrBlock($('#ct-cat').value, i);
      b.counter = true;
      b.seconds = Math.round(ctPer(it) * (it.n || 1) * 10) / 10;
      b.secondsManual = true;
      return b;
    });
    state.blocks = $('#ct-replace').checked ? blocks : [...state.blocks, ...blocks];
    state.style.countViz = $('#ct-viz').value;
    state.style.countTick = true;
    state.style.countSound = $('#ct-sound').value; state.style.countNext = $('#ct-next').value;
    $('#countSound').value = state.style.countSound; $('#countNext').value = state.style.countNext;
    state.style.countTheme = $('#ct-theme').value;
    state.style.countRim = $('#ct-rim').value; $('#countRim').value = state.style.countRim;
    state.style.countInk = $('#ct-ink').value === 'custom' ? $('#ct-ink-pick').value : $('#ct-ink').value;
    syncInk(state.style.countInk);
    $('#countTheme').value = state.style.countTheme;
    $('#countViz').value = state.style.countViz; $('#countTick').checked = state.style.countTick;
    persist(); renderBlocks(); refreshPublish(true); refreshPreview();
    dlg.close(); showTab('content');
    status(`✅ اتعمل ${Q.arabicNum(blocks.length)} كارت ذكر بالعدد. اسمع المعاينة — وتقدر تغيّر مدة أي كارت من خانة «المدة».`);
  };
}

// ===== أدوات المعاينة: شاشة كاملة، تكبير، أماكن أزرار التطبيقات، خطوط التلت، لقطة، مقطع قبل/بعد =====
function setupPreviewTools() {
  const wrap = $('#preview-wrap');
  const toggle = (btn, el, key) => {
    const set = on => { el.hidden = !on; $(btn).classList.toggle('on', on); save(key, on); };
    $(btn).onclick = () => set(el.hidden);
    set(!!load(key, false));
  };
  toggle('#pv-safe-btn', $('#pv-safe'), 'pvSafe');
  toggle('#pv-grid-btn', $('#pv-grid'), 'pvGrid');
  const setMotion = on => { save('pvMotionOff', !on); $('#pv-motion').classList.toggle('on', on); $('#pv-motion').textContent = on ? '🎞️ حركة الخلفية' : '⏸ الخلفية واقفة'; };
  $('#pv-motion').onclick = () => setMotion(!!load('pvMotionOff', false));
  setMotion(!load('pvMotionOff', false));
  const setBig = on => { wrap.classList.toggle('big', on); $('#pv-big').classList.toggle('on', on); $('#pv-big').textContent = on ? '🔍 صغّر' : '🔍 كبّر'; save('pvBig', on); };
  $('#pv-big').onclick = () => setBig(!wrap.classList.contains('big'));
  setBig(!!load('pvBig', false));
  const full = () => {
    if (document.fullscreenElement) return document.exitFullscreen().catch(() => {});
    (wrap.requestFullscreen || wrap.webkitRequestFullscreen)?.call(wrap)?.catch?.(() => status('⚠️ المتصفح منع الشاشة الكاملة'));
  };
  $('#pv-full').onclick = full;
  $('#pv-exit').onclick = full;
  const go = d => {
    if (player || !previewSegs.length) return;
    const i = Math.max(0, Math.min(previewSegs.length - 1, (state.segIndex || 0) + d));
    $('#seg-slider').value = i; $('#seg-slider').oninput();
  };
  $('#pv-prev').onclick = () => go(-1);
  $('#pv-next').onclick = () => go(1);
  $('#pv-shot').onclick = () => canvas.toBlob(b => {
    if (!b) return;
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: `frame-${Date.now()}.png` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    status('📸 اتحفظت لقطة من المعاينة (PNG)');
  }, 'image/png');
  // أماكن الأزرار بتظهر في الطولي بس
  const fit = () => { const portrait = canvas.height > canvas.width; $('#pv-safe-btn').disabled = !portrait; if (!portrait) $('#pv-safe').hidden = true; };
  new ResizeObserver(fit).observe(canvas); fit();
  // اختصارات: F شاشة كاملة، ← → مقطع قبل/بعد، مسافة تشغيل/إيقاف (لو مش بتكتب)
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target, typing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (typing || document.querySelector('dialog[open]')) return;
    if (e.key === 'f' || e.key === 'F' || e.key === 'ب') { e.preventDefault(); full(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(-1); }
    else if (e.key === ' ' && t === document.body) { e.preventDefault(); (player ? stop : play)(); }
  });
}

function setupSpeech() {
  if ($('#sp-merge')) $('#sp-merge').checked = load('spMerge', true) !== false;
  const dlg = $('#dlg-speech');
  $('#open-lib').onclick = () => openAudioLib(null, null);
  $('#add-speech').onclick = async () => {
    dlg.showModal();
    // آخر ملف اترفع بيرجع لوحده
    if (!speech.buffer) {
      const m = load('speechFile', null);
      if (m?.id) {
        const c = await AL.getClip(m.id);
        if (c?.blob) {
          try { await speechLoadFile(new File([c.blob], m.name, { type: m.type || c.blob.type }), false); speech.srcId = m.id; speechRestoreSession(); } catch { /* ملف بايظ */ }
        }
      }
    }
  };
  $('#sp-close').onclick = () => { $('#sp-player').pause(); dlg.close(); };
  $('#sp-file').onchange = async () => {
    const file = $('#sp-file').files[0];
    $('#sp-file').value = '';
    if (!file) return;
    try { await speechLoadFile(file); } catch { $('#sp-status').textContent = '❌ الملف ده مش ملف صوت أو فيديو مدعوم'; }
  };
  $('#sp-from-here').onclick = () => { $('#sp-from').value = SP.fmtTime($('#sp-player').currentTime); };
  $('#sp-to-here').onclick = () => { $('#sp-to').value = SP.fmtTime($('#sp-player').currentTime); };
  $('#sp-play').onclick = () => {
    try {
      const [a, b] = speechRange();
      const p = $('#sp-player');
      p.currentTime = a; p.play().catch(() => {});
      const stopAt = () => { if (p.currentTime >= b) { p.pause(); p.removeEventListener('timeupdate', stopAt); } };
      p.addEventListener('timeupdate', stopAt);
    } catch (e) { $('#sp-status').textContent = '❌ ' + e.message; }
  };
  $('#sp-go').onclick = speechEnqueue;
  $('#sp-audio-only').onclick = speechAddAudioOnly;
  // شكل الكتابة من جوه النافذة (نفس إعداد «شكل كتابة الآيات» في الشكل)
  $('#sp-script').onchange = () => {
    const v = $('#sp-script').value;
    state.style.script = v; if ($('#script')) $('#script').value = v; persist();
    Q.setScript(v).then(() => { renderSpeechItems(); renderBlocks(true); refreshPreview(); }).catch(() => status('⚠️ ملف الكتابة الإملائية ما اتحمّلش — جرّب تاني'));
  };
  $('#sp-add-all').onclick = () => speechAdd(speech.jobs.filter(j => j.status === 'done').sort((a, b) => a.lo - b.lo).flatMap(j => j.items)).catch(showError);
  $('#sp-add').onclick = () => speechAdd().catch(showError);
}

// ===== 🎨 خلفيات بالذكاء الاصطناعي: برومبت ← تولّد في الأداة ← ترجع تحط الملفات =====
// زي أداة الريلز: البرومبت وصف منظر بس (مفيش ناس ولا كتابة ولا أماكن مقدسة)، والمدخل الترجمة الإنجليزية للمعنى العام
const gen = { blocks: [], units: [], prompts: [] };
const GEN_ASPECT = { '9:16': '9:16 vertical', '1:1': '1:1 square', '16:9': '16:9 horizontal' };

function genUnits(per) {
  const units = [];
  for (const b of gen.blocks) {
    if (b.type === 'quran') {
      const s = Q.surah(b.surah);
      const from = b.from, to = Math.max(b.to, b.from);
      for (let a = from; a <= to; a++) units.push({ ref: `${s.ar} ${Q.arabicNum(a)}`, refEn: `${s.en || s.name || b.surah}:${a}`, en: Q.ayahEnglish(b.surah, a) });
    } else if (b.type === 'zikr' && String(b.text || '').trim()) {
      units.push({ ref: b.custom ? (b.label || 'نص خاص') : (b.cat || 'ذكر'), refEn: 'dua', en: `(Arabic supplication, use only for the mood) ${String(b.text).slice(0, 300)}` });
    } else if (b.type === 'hadith' && String(b.text || '').trim()) {
      units.push({ ref: `${collection(b.col)?.name || 'حديث'} ${Q.arabicNum(b.number)}`, refEn: 'hadith', en: `(Arabic hadith of the Prophet, use only for the meaning and mood; never depict the Prophet or any person) ${String(b.text).slice(0, 400)}` });
    }
  }
  if (per === 'one' && units.length > 1) {
    return [{ ref: units.length > 1 ? `${units[0].ref} ← ${units[units.length - 1].ref}` : units[0].ref, refEn: 'all', en: units.map(u => u.en).join(' ').slice(0, 1800) }];
  }
  return units;
}

function renderGen() {
  const ol = $('#gen-list');
  ol.innerHTML = '';
  gen.units.forEach((u, i) => {
    const li = document.createElement('li');
    li.className = 'part';
    li.innerHTML = '<span class="pname"></span><button class="btn" type="button">📋 انسخ</button><textarea class="grow" rows="3" dir="ltr"></textarea>';
    li.querySelector('.pname').textContent = `${Q.arabicNum(i + 1)}. ${u.ref}`;
    const ta = li.querySelector('textarea');
    ta.value = gen.prompts[i] || '';
    ta.oninput = () => { gen.prompts[i] = ta.value; };
    li.querySelector('button').onclick = async () => {
      const ok = await navigator.clipboard.writeText(ta.value).then(() => true, () => false);
      $('#gen-status').textContent = ok ? `✅ اتنسخ برومبت ${Q.arabicNum(i + 1)} — افتح الأداة والصقه` : '❌ المتصفح مسمحش بالنسخ — انسخه بإيدك';
    };
    ol.appendChild(li);
  });
  $('#gen-actions').hidden = !gen.prompts.some(Boolean);
  $('#gen-tip').hidden = gen.units.length < 2 || $('#gen-actions').hidden;
}

// البرومبتات الجاهزة (لوحات التليفزيون) — بتشتغل حتى من غير آيات
function renderReadyPrompts() {
  const ol = $('#gen-ready-list');
  if (ol.childElementCount) return;
  const copy = async (t, msg) => { const ok = await navigator.clipboard.writeText(t).then(() => true, () => false); $('#gen-status').textContent = ok ? msg : '❌ المتصفح مسمحش بالنسخ — انسخه بإيدك'; };
  LLM.TV_ART_PROMPTS.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'part';
    li.innerHTML = '<span class="pname"></span><button class="btn" type="button">📋 انسخ</button><textarea class="grow" rows="3" dir="ltr" readonly></textarea>';
    li.querySelector('.pname').textContent = `${Q.arabicNum(i + 1)}. ${p.name}`;
    li.querySelector('textarea').value = p.prompt;
    li.querySelector('button').onclick = () => copy(p.prompt, `✅ اتنسخ «${p.name}» — ولّده بمقاس 16:9 وحطه بـ «📥 حط اللي ولّدته»`);
    ol.appendChild(li);
  });
  $('#gen-ready-neg').onclick = () => copy(LLM.TV_ART_NEGATIVE, '✅ اتنسخ النيجاتيف برومبت — حطه في خانة Negative prompt لو الأداة فيها');
}
function openReadyPrompts() {
  renderReadyPrompts();
  gen.blocks = []; gen.units = []; gen.prompts = [];
  renderGen();
  $('#gen-title').textContent = '🖼️ برومبتات لوحات التليفزيون';
  $('#gen-ready').open = true;
  $('#gen-actions').hidden = false; // عشان «افتح الأداة» و«حط اللي ولّدته»
  $('#dlg-gen').showModal();
}

function openGen(blocks) {
  renderReadyPrompts();
  $('#gen-ready').open = false;
  gen.blocks = (blocks || state.blocks).filter(b => b.type === 'quran' || ((b.type === 'zikr' || b.type === 'hadith') && String(b.text || '').trim()));
  if (!gen.blocks.length) {
    openReadyPrompts();
    $('#gen-status').textContent = blocks ? '✍️ الكارت ده لسه مافيهوش كلام — اكتب النص (أو جيب الحديث) الأول، وبعدين دوس «🎨 خلفية» تاني. لحد ما تكتب، دي برومبتات جاهزة عامة.' : '✍️ مفيش كلام في الكروت لسه — دي برومبتات جاهزة عامة.';
    return;
  }
  const one = blocks && blocks.length === 1 && blocks[0].type === 'quran' ? blocks[0] : null;
  $('#gen-title').textContent = one ? `🎨 خلفية لـ ${Q.surah(one.surah).ar} ${Q.arabicNum(one.from)}${one.to > one.from ? '–' + Q.arabicNum(one.to) : ''}` : '🎨 خلفيات بالذكاء الاصطناعي';
  gen.units = genUnits($('#gen-per').value);
  gen.prompts = [];
  $('#gen-status').textContent = gen.units.length > 15 ? `⚠️ ${Q.arabicNum(gen.units.length)} آية — كتير على برومبت لكل آية. اختار «برومبت واحد للكل» أو قسّم الكارت.` : '';
  renderGen();
  $('#dlg-gen').showModal();
}

function setupGen() {
  $('#gen-tool').innerHTML = Object.entries(LLM.GEN_TOOLS).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('');
  $('#gen-style').innerHTML = Object.entries(LLM.GEN_STYLES).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('');
  const saved = load('genPrefs', {});
  if (saved.tool && LLM.GEN_TOOLS[saved.tool]) $('#gen-tool').value = saved.tool;
  if (saved.style && LLM.GEN_STYLES[saved.style]) $('#gen-style').value = saved.style;
  const remember = () => save('genPrefs', { tool: $('#gen-tool').value, style: $('#gen-style').value });
  $('#gen-tool').onchange = remember;
  $('#gen-style').onchange = remember;
  $('#gen-per').onchange = () => { gen.units = genUnits($('#gen-per').value); gen.prompts = []; renderGen(); };
  $('#open-gen').onclick = () => openGen(null);
  $('#paint-prompts').onclick = openReadyPrompts;
  $('#gen-close').onclick = () => $('#dlg-gen').close();
  let genRun = 0; // «⏹ وقّف» بيزوّده فالرد القديم بيتجاهل
  $('#gen-go').onclick = async () => {
    const btn = $('#gen-go'), st = $('#gen-status');
    if (btn.dataset.busy) { genRun++; delete btn.dataset.busy; btn.textContent = '✍️ اكتب البرومبتات'; st.textContent = '⏹ وقفت. دوس «✍️ اكتب البرومبتات» تاني وقت ما تحب.'; return; }
    const opts = { tool: $('#gen-tool').value, style: $('#gen-style').value, aspect: GEN_ASPECT[state.style.aspect] || '9:16 vertical' };
    const units = gen.units.slice(0, 15);
    if (!units.length) { st.textContent = '✍️ مفيش كلام — اكتب النص في الكارت الأول.'; return; }
    if (!LLM.canGen()) {
      gen.prompts = units.map(() => LLM.genFallbackPrompt(opts));
      st.textContent = '⚠️ من غير مفتاح ذكاء اصطناعي: ده برومبت عام بالشكل اللي اخترته. حط مفتاح Gemini المجاني (⚙️ الإعدادات ← ✨ مساعد الكتابة) عشان البرومبت يناسب معنى كل آية.';
      renderGen();
      return;
    }
    const run = ++genRun, t0 = Date.now();
    btn.dataset.busy = '1'; btn.textContent = '⏹ وقّف';
    const tick = () => { if (run === genRun) st.textContent = `⏳ بيكتب البرومبتات… ${Q.arabicNum(Math.round((Date.now() - t0) / 1000))} ث — لو طوّل دوس «⏹ وقّف»`; };
    tick();
    const timer = setInterval(tick, 1000);
    const LIMIT = 90000;
    try {
      const out = await Promise.race([LLM.genBgPrompts(units, opts), new Promise((_, rej) => setTimeout(() => rej(new Error(`الذكاء ماردّش في ${Q.arabicNum(LIMIT / 1000)} ثانية`)), LIMIT))]);
      if (run !== genRun) return;
      gen.prompts = out;
      st.textContent = `✅ اتكتب ${Q.arabicNum(gen.prompts.filter(Boolean).length)} برومبت. انسخ وافتح ${LLM.GEN_TOOLS[opts.tool].name}، وبعد ما تولّد نزّل الملفات وحطها هنا.`;
    } catch (e) {
      if (run !== genRun) return;
      // ماتسيبوش فاضي: برومبت عام بالستايل لحد ما الذكاء يرد في مرة تانية
      gen.prompts = units.map((_, i) => gen.prompts[i] || LLM.genFallbackPrompt(opts));
      st.textContent = `⚠️ ${e.message}. حطيتلك برومبت عام بالشكل اللي اخترته عشان تكمّل، ودوس «✍️ اكتب البرومبتات» تاني بعد شوية (أو غيّر الموديل لـ Gemini Flash من ⚙️ الإعدادات).`;
    } finally {
      clearInterval(timer);
      if (run === genRun) { delete btn.dataset.busy; btn.textContent = '✍️ اكتب البرومبتات'; renderGen(); }
    }
  };
  $('#gen-copy-all').onclick = async () => {
    const list = gen.prompts.map((p, i) => p ? (gen.prompts.length > 1 ? `${i + 1}. ${p}` : p) : '').filter(Boolean);
    const ok = await navigator.clipboard.writeText(list.join('\n\n')).then(() => true, () => false);
    $('#gen-status').textContent = ok ? `✅ اتنسخ ${Q.arabicNum(list.length)} برومبت${list.length > 1 ? ' (مترقّمين)' : ''}` : '❌ المتصفح مسمحش بالنسخ';
  };
  $('#gen-open').onclick = () => window.open(LLM.GEN_TOOLS[$('#gen-tool').value].url, '_blank', 'noopener');
  $('#gen-import').onchange = () => {
    // ترتيب بالأرقام اللي في اسم الملف (1، 2، 10…)، وإلا بالترتيب اللي اتختاروا بيه
    const files = [...$('#gen-import').files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    $('#gen-import').value = '';
    if (!files.length) return;
    files.forEach((f, i) => setMedia(f, i > 0));
    if (files.length > 1) {
      state.style.bgSwitch = 'ayah';
      if ($('#bgSwitch')) $('#bgSwitch').value = 'ayah';
      renderBgList(); persist();
    }
    $('#dlg-gen').close();
    showTab('look');
    const n = gen.units.length;
    status(`✅ اتحط ${Q.arabicNum(files.length)} خلفية${files.length > 1 ? ' — كل خلفية مع آية' : ''}${n > 1 && files.length !== n ? ` (البرومبتات ${Q.arabicNum(n)} — لو العدد مش زي بعض، الخلفيات بتتكرر بالترتيب)` : ''}. شوف المعاينة.`);
  };
}

// ===== وصفة الريل =====
const RC = { intro: 'rc-intro', wordMode: 'rc-wordMode', textSize: 'rc-size', reciter: 'rc-reciter', duration: 'rc-dur', bg: 'rc-bg', bgSwitch: 'rc-bgSwitch' };
let recipeColors = null; // { color1, color2, textColor, accent }

function readRecipe() {
  const r = {};
  for (const [k, id] of Object.entries(RC)) { const v = $('#' + id).value.trim(); if (v) r[k] = v; }
  if (recipeColors) r.colors = recipeColors;
  return r;
}

function fillRecipe(r) {
  for (const [k, id] of Object.entries(RC)) $('#' + id).value = r[k] || '';
  recipeColors = r.colors || null;
  renderSwatches();
}

function renderSwatches() {
  const box = $('#rc-swatches');
  box.innerHTML = '';
  if (!recipeColors) return;
  for (const [k, c] of Object.entries(recipeColors)) {
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = c;
    sw.title = { color1: 'الخلفية ١', color2: 'الخلفية ٢', textColor: 'النص', accent: 'التمييز' }[k] + ' ' + c;
    box.appendChild(sw);
  }
}

// ألوان أساسية من صورة: بنصغرها ونجمع الألوان المتقاربة
async function paletteFromImage(file) {
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = 48; c.height = 85;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const key = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4);
    const b = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
    bins.set(key, b);
  }
  const cols = [...bins.values()].map(b => ({ n: b.n, r: b.r / b.n, g: b.g / b.n, b: b.b / b.n }))
    .map(c => ({ ...c, l: 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, sat: Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) }))
    .sort((a, b) => b.n - a.n);
  const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const dist = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  const top = [];
  for (const c of cols) { if (top.every(t => dist(t, c) > 40)) top.push(c); if (top.length >= 8) break; }
  const dark = [...top].sort((a, b) => a.l - b.l);
  const bg1 = dark[0], bg2 = dark.find(c => c !== bg1 && c.l < 140) || dark[1] || bg1;
  const light = [...top].sort((a, b) => b.l - a.l)[0];
  const textColor = light && light.l > 170 ? hex(light) : '#ffffff';
  const acc = [...top].filter(c => c.l > 90).sort((a, b) => b.sat * b.n - a.sat * a.n)[0];
  return { color1: hex(bg1), color2: hex(bg2), textColor, accent: acc ? hex(acc) : '#f4d58d' };
}

function setupRecipe() {
  $('#rc-reciter').innerHTML = '<option value="">زي ما هو</option>' + $('#reciter').innerHTML;
  $('#rc-shot').onchange = async () => {
    const file = $('#rc-shot').files[0];
    $('#rc-shot').value = '';
    if (!file) return;
    try {
      recipeColors = await paletteFromImage(file);
      renderSwatches();
      status('✅ اتسحبت الألوان من الصورة — هتتطبق مع «طبّق الوصفة»');
    } catch (e) { showError(new Error('تعذر قراءة الصورة')); }
  };
  $('#rc-bg-go').onclick = () => {
    const q = $('#rc-bg').value.trim();
    if (!q) { $('#rc-bg').focus(); return; }
    openStock(q);
  };
  $('#rc-apply').onclick = () => {
    const r = readRecipe();
    const st = state.style;
    if (r.intro != null) st.intro = r.intro;
    if (r.wordMode) st.wordMode = r.wordMode;
    if (r.textSize) st.textSize = Number(r.textSize);
    if (r.reciter) st.reciter = r.reciter;
    if (r.bgSwitch === 'ayah') st.bgSwitch = 'ayah';
    else if (r.bgSwitch) { st.bgSwitch = 'seconds'; st.bgEvery = Number(r.bgSwitch); }
    if (r.colors) {
      Object.assign(st, r.colors);
      if (st.bgType === 'color' || (st.bgType === 'media' && !state.media)) st.bgType = 'gradient';
    }
    applyStyleToInputs();
    persist();
    refreshPreview();
    refreshPublish(true);
    let msg = '✅ الوصفة اتطبقت';
    if ($('#rc-save-tpl').checked) {
      const def = (r.intro || $('#ref-note').value.trim().split(/[،,\n]/)[0] || 'زي المرجع').slice(0, 30);
      const name = prompt('اسم القالب:', def);
      if (name && !T.isBuiltin(name)) {
        T.saveTemplate(name, { ...state.style });
        renderTemplates();
        renderQueueTemplates();
        msg += ` واتحفظت قالب «${name}»`;
      }
    }
    if (r.duration) msg += ` — هدفك ${r.duration} ثانية، اختار آيات على قدها`;
    status(msg);
  };
  renderLog();
  $('#log-csv').onclick = () => {
    const rows = [['التاريخ', 'الفيديو', 'المدة', 'المرجع', 'الافتتاحية', 'ظهور الآيات', 'القارئ', 'المشاهدات', 'اللايكات']];
    for (const e of expLog) rows.push([e.date, e.file, e.dur, e.ref, e.recipe?.intro || '', e.recipe?.wordMode || '', e.recipe?.reciter || '', e.views ?? '', e.likes ?? '']);
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    download(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), 'تجاربي.csv');
  };
}

// ===== سجل التجارب =====
const expLog = load('expLog', []);

function logExperiment(file, dur) {
  if (!refs.current || !$('#dlg-ref').open) return;
  expLog.unshift({
    id: uid(), date: new Date().toISOString().slice(0, 10), file, dur: fmtDur(dur),
    ref: refs.current.url, recipe: { ...readRecipe(), wordMode: state.style.wordMode, reciter: state.style.reciter, intro: state.style.intro },
  });
  save('expLog', expLog.slice(0, 200));
  renderLog();
}

function renderLog() {
  const box = $('#ref-log');
  box.innerHTML = expLog.length ? '' : '<p class="muted">لسه مفيش تجارب.</p>';
  const sorted = [...expLog].sort((a, b) => (Number(b.views) || -1) - (Number(a.views) || -1));
  const WM = { full: 'كاملة', reveal: 'كلمة كلمة', highlight: 'تظليل', now3: 'كلمتين تلاتة', now1: 'كلمة واحدة' };
  for (const e of sorted) {
    const d = document.createElement('div');
    d.className = 'log-row';
    d.innerHTML = `<div class="grow"><b></b><div class="muted"></div></div>
      <label>👁 <input type="number" min="0" data-k="views"></label>
      <label>❤ <input type="number" min="0" data-k="likes"></label>
      <button class="btn icon" type="button" title="حذف">✕</button>`;
    d.querySelector('b').textContent = e.file;
    d.querySelector('.muted').textContent = [e.date, e.dur, e.recipe?.intro && `«${e.recipe.intro}»`, WM[e.recipe?.wordMode], findReciter(e.recipe?.reciter || '')?.name].filter(Boolean).join(' · ');
    d.querySelectorAll('input').forEach(inp => {
      inp.value = e[inp.dataset.k] ?? '';
      inp.onchange = () => { e[inp.dataset.k] = inp.value === '' ? null : Number(inp.value); save('expLog', expLog); renderLog(); };
    });
    d.querySelector('button').onclick = () => { expLog.splice(expLog.indexOf(e), 1); save('expLog', expLog); renderLog(); };
    box.appendChild(d);
  }
}

// ===== مخطط النشر =====
const posts = load('posts', []);
const planCfg = { times: '14:00, 20:00, 22:30', perDay: 2, ...load('planCfg', {}) };
const timeFmt = new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' });
const shortDay = d => {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const diff = Math.round((x - t) / 864e5);
  return diff === 0 ? 'النهارده' : diff === 1 ? 'بكرة' : diff === -1 ? 'امبارح' : PL.dayText(d);
};

function warnText(w) {
  const sn = w.surah ? `سورة ${Q.surah(w.surah).ar}` : '';
  const ago = w.days === 0 ? 'النهارده' : `من ${Q.arabicNum(w.days)} يوم`;
  if (w.kind === 'same') return `⚠️ نفس آيات ${sn} اتنشرت ${ago}. تيك توك ممكن يعتبرها مكررة ويوقف توزيعها — اختار آيات تانية أو استنى ١٤ يوم.`;
  if (w.kind === 'surah') return `${sn} اتنشرت ${ago}. الأفضل تنوّع (أسبوع بين نفس السورة).`;
  if (w.kind === 'other') return '⚠️ الذكر/الحديث ده اتنشر من أقل من ١٤ يوم.';
  if (w.kind === 'spacing') return `آخر نشر كان ${w.hours < 1 ? 'من شوية' : `من ${Q.arabicNum(Math.round(w.hours * 10) / 10)} ساعة`} — سيب ٤ ساعات بين الفيديوهات.`;
  return '';
}

function updateDupWarn() {
  const el = $('#dup-warn');
  if (!el) return;
  const ws = PL.checkBlocks(state.blocks, posts);
  el.hidden = !ws.length;
  el.classList.toggle('high', ws.some(w => w.level === 'high'));
  el.innerHTML = '';
  for (const w of ws) { const p = document.createElement('div'); p.textContent = warnText(w); el.appendChild(p); }
  // الطابور
  const qw = $('#q-warn');
  if (!qw) return;
  const lines = [];
  const pend = queue.items.filter(it => !it.done);
  for (const it of pend) {
    const w = PL.checkBlocks(it.blocks, posts).filter(x => x.kind !== 'spacing');
    if (w.length) lines.push(`«${it.label}»: ${warnText(w[0])}`);
  }
  const seen = new Map();
  for (const it of pend) for (const b of it.blocks) if (b.type === 'quran') seen.set(b.surah, (seen.get(b.surah) || 0) + 1);
  const rep2 = [...seen].filter(([, n]) => n > 1).map(([sn]) => Q.surah(sn).ar);
  if (rep2.length) lines.push(`الطابور فيه أكتر من مقطع من: ${rep2.join('، ')} — صدّرهم عادي، بس انشرهم على أيام مختلفة.`);
  qw.hidden = !lines.length;
  qw.innerHTML = '';
  for (const l of lines) { const p = document.createElement('div'); p.textContent = l; qw.appendChild(p); }
}

function renderPlan() {
  const now = new Date();
  $('#plan-today').textContent = `النهارده ${PL.dayText(now)} — ${PL.hijriText(now)}`;
  const occ = $('#plan-occasions');
  occ.innerHTML = '';
  const up = PL.upcoming(now, 14);
  if (!up.length) occ.innerHTML = '<p class="muted">مفيش مواسم قريبة.</p>';
  for (const day of up) {
    for (const o of day.items) {
      const d = document.createElement('div');
      d.className = 'plan-item';
      d.innerHTML = '<div class="when"></div><b></b><div class="muted"></div>';
      d.querySelector('.when').textContent = `${shortDay(day.date)} • ${Q.arabicNum(day.hijri.d)}/${Q.arabicNum(day.hijri.m)} هـ`;
      d.querySelector('b').textContent = o.title + (o.ref ? ` — ${o.ref}` : '');
      d.querySelector('.muted').textContent = o.tip || '';
      if (o.ref) {
        const row = document.createElement('div');
        row.className = 'btn-row';
        row.innerHTML = '<button class="btn" type="button">حمّل في المحرر</button><button class="btn ghost" type="button">＋ للطابور</button>';
        const refs = () => parseRefs(o.ref, Q.surahs()).ok;
        row.children[0].onclick = () => {
          stop();
          state.blocks = refs().map(r => quranRefBlock(r, true));
          renderBlocks(); refreshPublish(true);
          $('#dlg-plan').close(); showTab('content');
          status(`✅ اتحمّل ${o.ref} (${o.title})`);
        };
        row.children[1].onclick = () => {
          for (const r of refs()) queue.items.push({ id: uid(), label: `${refLabel(r)} — ${o.title}`, blocks: [quranRefBlock(r, true)], done: false });
          saveQueue(); renderQueue(); updateDupWarn();
          status(`✅ ${o.ref} اتضاف للطابور`);
        };
        d.appendChild(row);
      }
      occ.appendChild(d);
    }
  }
  const slots = PL.nextSlots(posts, planCfg.times.split(','), Number(planCfg.perDay) || 2, 6, now);
  $('#plan-slots').innerHTML = '';
  for (const t of slots) {
    const d = document.createElement('div');
    d.className = 'plan-item';
    d.textContent = `🕘 ${shortDay(t)} — ${timeFmt.format(t)}`;
    $('#plan-slots').appendChild(d);
  }
  const box = $('#plan-posts');
  box.innerHTML = '';
  const recent = posts.filter(p => now - Date.parse(p.at) < 30 * 864e5);
  if (!recent.length) box.innerHTML = '<p class="muted">لسه مفيش. اضغط «✅ نشرته» في كارت النشر بعد ما تنشر.</p>';
  for (const p of recent) {
    const d = document.createElement('div');
    d.className = 'plan-item post';
    d.innerHTML = '<span class="grow"></span><button class="btn icon" type="button" title="حذف">✕</button>';
    const at = new Date(p.at);
    const what = p.keys.map(k => { const [sn, r] = k.split(':'); return `${Q.surah(Number(sn)).ar} ${r}`; }).join(' + ') || p.title || '—';
    d.querySelector('span').textContent = `${shortDay(at)} ${timeFmt.format(at)} • ${PLATFORMS[p.platform]?.name || p.platform} • ${what}`;
    d.querySelector('button').onclick = () => { posts.splice(posts.indexOf(p), 1); save('posts', posts); renderPlan(); updateDupWarn(); };
    box.appendChild(d);
  }
}

function setupPlanner() {
  $('#btn-plan').onclick = () => { renderPlan(); $('#dlg-plan').showModal(); };
  $('#plan-close').onclick = () => $('#dlg-plan').close();
  $('#plan-times').value = planCfg.times;
  $('#plan-perday').value = planCfg.perDay;
  $('#plan-times').onchange = () => { planCfg.times = $('#plan-times').value; save('planCfg', planCfg); renderPlan(); };
  $('#plan-perday').onchange = () => { planCfg.perDay = clamp($('#plan-perday').value, 1, 6); save('planCfg', planCfg); renderPlan(); };
  $('#pub-posted').onclick = () => {
    if (!state.blocks.length) return;
    const d = pub.data?.[pub.platform] || {};
    const before = PL.checkBlocks(state.blocks, posts).some(w => w.kind === 'spacing');
    posts.unshift(PL.postFromBlocks(state.blocks, pub.platform, d.title || (d.caption || '').split('\n')[0].slice(0, 80)));
    save('posts', posts.slice(0, 500));
    updateDupWarn();
    const next = PL.nextSlots(posts, planCfg.times.split(','), Number(planCfg.perDay) || 2, 1)[0];
    status(`✅ اتسجّل إنه اتنشر على ${PLATFORMS[pub.platform].name}.${before ? ' (كان قريب من اللي قبله — المرة الجاية سيب ٤ ساعات)' : ''}${next ? ` الموعد الجاي المقترح: ${shortDay(next)} ${timeFmt.format(next)}` : ''}`);
  };
  // تذكير يوم الخميس/الجمعة
  const today = PL.upcoming(new Date(), 2).flatMap(d => d.items.map(o => ({ ...o, date: d.date })));
  const hint = today.find(o => !o.weekly || /الجمعة/.test(o.title));
  if (hint) status(`📅 ${shortDay(hint.date)}: ${hint.title}${hint.ref ? ` — اقتراح: ${hint.ref}` : ''} (افتح «📅 المخطط»)`);
  updateDupWarn();
}

// ===== لوحة الأرقام =====
let statRows = (load('statsRows', []) || []).map(r => ({ ...r, date: r.date ? new Date(r.date) : null }));
const RECITER_KEYS = [...new Set(RECITERS.map(r => r.name.replace(/\s*\(.*?\)\s*/g, '').trim()))].map(n => ({ n, keys: [n, n.split(' ').slice(-1)[0], ...(n.startsWith('عبد الباسط') ? ['عبد الباسط'] : [])] }));
const normA = t => String(t || '').replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا');
function reciterIn(title) {
  const t = normA(title);
  if (/سيد سعيد/.test(t)) return 'سيد سعيد';
  for (const r of RECITER_KEYS) if (r.keys.some(k => normA(k).length >= 4 && t.includes(normA(k)))) return r.n;
  return null;
}
const statHelpers = { findSurahIn: t => surahInText(t, Q.surahs())?.ar || null, reciterIn };

function logRows() {
  return expLog.filter(e => e.views != null).map(e => {
    const m = /^(?:\d+_)?quran_(\d+)_/.exec(e.file || '');
    const [mm, ss] = String(e.dur || '').split(':').map(Number);
    return {
      title: e.file, views: Number(e.views), likes: e.likes != null ? Number(e.likes) : null,
      date: e.date ? new Date(e.date + 'T00:00:00') : null,
      dur: Number.isFinite(mm) && Number.isFinite(ss) ? mm * 60 + ss : null,
      surah: m ? Q.surah(Number(m[1]))?.ar : null,
      reciter: e.recipe?.reciter ? findReciter(e.recipe.reciter).name.replace(/\s*\(.*?\)\s*/g, '').trim() : null,
      hookFirst: !!e.recipe?.intro, wordMode: e.recipe?.wordMode,
    };
  });
}

function renderStats() {
  const body = $('#stats-body');
  const fromCsv = statRows.length > 0;
  const rows = fromCsv ? statRows : logRows();
  $('#stats-src').textContent = fromCsv ? `من التقرير: ${Q.arabicNum(statRows.length)} فيديو` : `من «سجل تجاربي»: ${Q.arabicNum(rows.length)} فيديو`;
  body.innerHTML = '';
  if (!rows.length) { body.innerHTML = '<p class="muted">مفيش بيانات لسه. ارفع تقرير CSV، أو اكتب المشاهدات في «🎞️ فيديو مرجعي ← سجل تجاربي».</p>'; return; }
  const a = ST.analyze(rows, statHelpers);
  const N = n => Q.arabicNum(Math.round(n).toLocaleString('en-US'));
  const cards = document.createElement('div');
  cards.className = 'stats-cards';
  cards.innerHTML = [['فيديو', N(a.count)], ['إجمالي المشاهدات', N(a.total)], ['متوسط الفيديو', N(a.avg)], ['نسبة اللايك', `${Q.arabicNum((a.likeRate * 100).toFixed(1))}٪`]]
    .map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  body.appendChild(cards);
  // ملاحظات
  const tips = [];
  const best = (g, min = 2) => g.filter(x => x.n >= min)[0];
  const bh = best(a.byHour); if (bh) tips.push(`أحسن وقت نشر: ${Q.arabicNum(bh.label)} (متوسط ${N(bh.avg)} مشاهدة على ${Q.arabicNum(bh.n)} فيديو).`);
  const hk = a.byHook.find(x => x.k === 'hook'), pl = a.byHook.find(x => x.k === 'plain');
  if (hk && pl && hk.n >= 2 && pl.n >= 2) tips.push(hk.avg >= pl.avg ? `الفيديوهات اللي بتبدأ بافتتاحية متوسطها ${N(hk.avg)} مقابل ${N(pl.avg)} للي بتبدأ باسم السورة — كمّل بالافتتاحيات.` : `اللي بيبدأ باسم السورة (${N(pl.avg)}) أحسن من الافتتاحيات (${N(hk.avg)}) عندك — جرّب افتتاحيات أقوى.`);
  const br = best(a.byReciter); if (br) tips.push(`أحسن قارئ عند جمهورك: ${br.label} (متوسط ${N(br.avg)}).`);
  const bd = best(a.byDur); if (bd) tips.push(`أحسن مدة: ${bd.label}.`);
  const bw = best(a.byWordMode); if (bw) tips.push(`أحسن طريقة لظهور الآيات: ${bw.label}.`);
  if (a.likeRate >= 0.1) tips.push(`نسبة اللايك ${Q.arabicNum((a.likeRate * 100).toFixed(1))}٪ ممتازة — المحتوى بيعجب اللي بيشوفه؛ ركّز على الافتتاحية عشان يوصل لناس أكتر.`);
  if (a.count < 8) tips.push('العينة لسه صغيرة — الأرقام دي مؤشر مش حكم. استنى لحد ١٥–٢٠ فيديو.');
  if (tips.length) {
    const ul = document.createElement('ul');
    ul.className = 'insights';
    for (const t of tips) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }
    body.appendChild(ul);
  }
  const grid = document.createElement('div');
  grid.className = 'stats-grid';
  const section = (title, groups) => {
    if (!groups.length) return;
    const sec = document.createElement('section');
    sec.innerHTML = `<h3></h3><div class="bars"></div>`;
    sec.querySelector('h3').textContent = title;
    const max = Math.max(...groups.map(g => g.avg), 1);
    for (const g of groups.slice(0, 7)) {
      const r = document.createElement('div');
      r.className = 'bar-row';
      r.innerHTML = '<span class="lbl2"></span><div class="bar-track"><div class="bar-fill"></div></div><span class="v"></span>';
      r.querySelector('.lbl2').textContent = `${Q.arabicNum(g.label)} (${Q.arabicNum(g.n)})`;
      r.querySelector('.bar-fill').style.width = `${(g.avg / max) * 100}%`;
      r.querySelector('.v').textContent = Math.round(g.avg).toLocaleString('en-US');
      sec.querySelector('.bars').appendChild(r);
    }
    grid.appendChild(sec);
  };
  section('⏰ حسب وقت النشر (متوسط المشاهدات)', a.byHour);
  section('📅 حسب اليوم', a.byDay);
  section('🪝 أول سطر', a.byHook);
  section('🎙️ حسب القارئ', a.byReciter);
  section('📖 حسب السورة', a.bySurah);
  section('⏱ حسب المدة', a.byDur);
  section('✨ ظهور الآيات', a.byWordMode);
  body.appendChild(grid);
  const top = document.createElement('section');
  top.innerHTML = '<h3>🏆 أعلى ٥</h3><ol class="plan-list"></ol>';
  for (const r of a.top) { const li = document.createElement('li'); li.className = 'plan-item'; li.textContent = `${Math.round(r.views).toLocaleString('en-US')} 👁 — ${(r.title || '').slice(0, 90)}`; top.querySelector('ol').appendChild(li); }
  body.appendChild(top);
}

function setupStats() {
  $('#btn-stats').onclick = () => { renderStats(); $('#dlg-stats').showModal(); };
  $('#stats-close').onclick = () => $('#dlg-stats').close();
  const use = text => {
    try {
      statRows = ST.rowsFromCsv(text);
      save('statsRows', statRows.map(r => ({ ...r, date: r.date ? r.date.toISOString() : null })));
      renderStats();
    } catch (e) { alert(e.message); }
  };
  $('#stats-file').onchange = async () => { const f = $('#stats-file').files[0]; $('#stats-file').value = ''; if (f) use(await f.text()); };
  $('#stats-paste-go').onclick = () => use($('#stats-paste').value);
  $('#stats-clear').onclick = () => { statRows = []; save('statsRows', []); renderStats(); };
}

// الخلفيات المحفوظة من آخر مرة
async function restoreMedia() {
  const saved = await loadMediaList();
  if (!saved.length || state.mediaList.length) return;
  state.mediaList = saved.map(v => { const m = makeMediaItem(v.file); m.secs = v.secs; return m; });
  state.media = state.mediaList[0];
  updateBgVisibility();
  renderBgList();
  refreshPreview();
}

// ===== البداية =====
// ===== 🎨 موشن جرافيك بالذكاء الاصطناعي =====
// المشاهد اللي اتولّدت بتتحفظ في IndexedDB (kv: motions)، والستايلات اللي اتفهمت من فيديوهات مرجعية (kv: designStyles)
let motions = [], designStyles = [], motionBusy = false;
const curMotion = () => motions.find(m => m.id === state.style.motionId) || null;
function motionIdleT() {
  const sg = durCache?.segs?.[state.segIndex];
  return sg ? Math.min((sg.end ?? sg.start + 2) - 0.05, sg.start + 1.2) : 1.2;
}
async function useMotion(m, msg) {
  const st = $('#mo-status');
  state.style.motionId = m?.id || '';
  T.rememberStyle(state.style);
  const err = m ? await MO.load(m.code) : 'مفيش مشهد';
  fillMotionUi();
  if (m && !err) st.textContent = msg || `✅ ${m.title}${m.idea ? ' — ' + m.idea : ''}`;
  else if (m) st.textContent = '⚠️ المشهد ده فيه غلط: ' + err + ' — دوس «🔄 ولّد تاني»';
  refreshPreview();
}
function fillMotionUi() {
  const sv = $('#mo-saved');
  sv.innerHTML = '<option value="">—</option>' + motions.map(m => `<option value="${m.id}">${escapeHtml(m.title)} — ${new Date(m.at).toLocaleDateString('ar-EG')}</option>`).join('');
  sv.value = state.style.motionId || '';
  const ss = $('#mo-style'), keep = ss.value;
  ss.innerHTML = '<option value="">— من غير (يختار هو) —</option>' + designStyles.map(d => `<option value="${d.id}">🎞️ ${escapeHtml(d.spec.name || 'ستايل')}</option>`).join('');
  ss.value = designStyles.some(d => d.id === keep) ? keep : '';
  const has = !!curMotion();
  // وقت الشغل: «ولّد تاني» بيبقى «⏹ وقّف» (مش مقفول)
  const again = $('#mo-again');
  again.textContent = motionBusy ? '⏹ وقّف' : '🔄 ولّد تاني';
  again.disabled = !has && !motionBusy;
  $('#mo-edit').disabled = $('#mo-del').disabled = !has || motionBusy;
  $('#mo-gen').disabled = motionBusy;
}
let motionRun = 0; // رقم المحاولة الحالية — «⏹ وقّف» بيزوّده فالرد القديم بيتجاهل
function stopMotion(msg) {
  motionRun++; motionBusy = false; fillMotionUi();
  if (msg) $('#mo-status').textContent = msg;
}
async function makeMotion({ change = '' } = {}) {
  if (motionBusy) { stopMotion('⏹ وقفت. دوس «✨ ولّد» تاني وقت ما تحب.'); return; }
  if (!LLM.isReady()) { needLLM(); $('#mo-status').textContent = '🔑 محتاج مفتاح مساعد الكتابة: ⚙️ الإعدادات ← ✨ مساعد الكتابة'; return; }
  const st = $('#mo-status');
  const style = designStyles.find(d => d.id === $('#mo-style').value)?.spec || null;
  const prev = change ? curMotion() : null;
  const kinds = new Set(state.blocks.map(b => (b.type === 'quran' ? 'آيات قرآن' : b.type === 'hadith' ? 'حديث' : 'دعاء/ذكر')));
  const text = contentSummary();
  if (!String(text || '').trim()) { st.textContent = '✍️ ضيف محتوى الأول (آية أو دعاء أو حديث) عشان المشهد يتصمم على معناه'; return; }
  const args = { text, kind: [...kinds].join(' + '), style, idea: $('#mo-idea').value.trim(), prev: prev?.code || null, change, look: $('#mo-look')?.value || '' };
  const run = ++motionRun;
  motionBusy = true; fillMotionUi();
  const cfg = LLM.config();
  const who = `${cfg.provider}${cfg.model ? ' · ' + cfg.model : ''}`;
  const t0 = Date.now();
  let phase = '';
  const tick = () => { if (run === motionRun && motionBusy) st.textContent = `${phase} — ${Q.arabicNum(Math.round((Date.now() - t0) / 1000))} ث (${who}) — «⏹ وقّف» لو طوّل`; };
  const timer = setInterval(tick, 1000);
  const LIMIT = 150000;
  const withLimit = pr => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error(`الموديل (${who}) ماردّش في ${Q.arabicNum(LIMIT / 1000)} ثانية. جرّب تاني، أو اختار موديل أسرع من ⚙️ الإعدادات (زي gemini flash).`)), LIMIT))]);
  try {
    let out = null, err = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      phase = attempt ? `🔧 بيصلّح غلط في الكود (محاولة ${Q.arabicNum(attempt + 1)})` : (change ? '⏳ بيعدّل المشهد' : '⏳ بيصمّم مشهد على حسب معنى الكلام');
      tick();
      out = await withLimit(LLM.generateMotion(attempt && out ? { ...args, fix: err, prev: out.code, change: '' } : args));
      if (run !== motionRun) return; // اتوقف
      err = await MO.load(out.code);
      if (!err) err = await MO.selfTest(270, 480, durCache?.duration || 12);
      if (run !== motionRun) return;
      if (!err) break;
    }
    if (err) throw new Error('الكود اللي اتولّد فيه غلط مااتصلحش: ' + err + ' — جرّب «✨ ولّد» تاني');
    const m = { id: 'm' + Date.now().toString(36), title: out.title, idea: out.idea, code: out.code, at: Date.now(), styleId: $('#mo-style').value || '' };
    motions = [m, ...motions].slice(0, 30);
    await kvSet('motions', motions);
    if (state.style.bgType !== 'motion') { state.style.bgType = 'motion'; $('#bgType').value = 'motion'; updateBgVisibility(); }
    clearInterval(timer); motionBusy = false;
    await useMotion(m, `✅ «${m.title}» — ${m.idea || ''} شغّل «▶ معاينة» تشوف الحركة.`);
  } catch (e) {
    if (run === motionRun) st.textContent = '❌ ' + e.message;
  } finally {
    clearInterval(timer);
    if (run === motionRun) { motionBusy = false; fillMotionUi(); }
  }
}
async function setupMotion() {
  MOTION_LAYER.draw = (c, W, H, clock) => {
    if (durCache?.segs?.length) MO.setTimeline(durCache.segs.map(sg => sg.start), durCache.duration);
    return MO.draw(c, W, H, clock ? clock.t : motionIdleT());
  };
  MOTION_LAYER.prepare = (t, D, W, H) => MO.prepare(t, W, H, D);
  MOTION_LAYER.begin = (starts, D) => MO.setTimeline(starts, D);
  let pend = false;
  MO.setOnReady(() => { if (player || pend) return; pend = true; requestAnimationFrame(() => { pend = false; refreshPreview(); }); });
  motions = (await kvGet('motions')) || [];
  designStyles = (await kvGet('designStyles')) || [];
  { const lk = $('#mo-look'); lk.innerHTML = Object.entries(LLM.MOTION_LOOKS).map(([k, v]) => `<option value="${k}">${v}</option>`).join(''); try { lk.value = localStorage.getItem('qcs:moLook') || ''; } catch {} lk.onchange = () => { try { localStorage.setItem('qcs:moLook', lk.value); } catch {} }; }
  $('#mo-gen').onclick = () => makeMotion();
  $('#mo-again').onclick = () => makeMotion();
  $('#mo-edit').onclick = () => { const ch = $('#mo-change').value.trim(); if (!ch) { $('#mo-status').textContent = 'اكتب التعديل اللي عايزه الأول'; return; } makeMotion({ change: ch }); };
  $('#mo-saved').onchange = () => useMotion(motions.find(m => m.id === $('#mo-saved').value) || null);
  $('#mo-del').onclick = async () => {
    const m = curMotion(); if (!m || !confirm(`تمسح «${m.title}»؟`)) return;
    motions = motions.filter(x => x !== m); await kvSet('motions', motions);
    await useMotion(motions[0] || null);
  };
  fillMotionUi();
  if (curMotion()) await useMotion(curMotion());
}

// ===== 🎨 فهم التصميم من فيديو مرجعي (تسجيل جزء من الشاشة أو ملف) =====
let refRecFile = null;
function setRefFile(file) {
  refRecFile = file;
  $('#ref-rec-actions').hidden = !file;
  const dl = $('#ref-rec-dl');
  if (dl.href) URL.revokeObjectURL(dl.href);
  dl.href = URL.createObjectURL(file); dl.download = file.name;
  $('#ref-rec-status').textContent = `✅ جاهز: ${file.name}${file.secs ? ` (${fmtDur(file.secs)})` : ''} — دوس «🎨 افهم التصميم»`;
}
function renderDesign(spec) {
  const box = $('#ref-design-out');
  const row = (k, v) => (v ? `<dt>${k}</dt><dd>${escapeHtml(String(v))}</dd>` : '');
  box.innerHTML = `<b>🎨 ${escapeHtml(spec.name || 'ستايل')}</b> ${(spec.palette || []).map(c => `<span class="sw" style="background:${escapeHtml(String(c))}"></span>`).join('')}
    <p>${escapeHtml(spec.summary || '')}</p><dl>${row('الخلفية', spec.background)}${row('العناصر', spec.elements)}${row('الحركة', spec.motion)}${row('الخط', spec.typography)}${row('الفكرة', spec.concept)}${row('الإحساس', spec.mood)}</dl>
    <div class="btn-row"><button class="btn primary" type="button" id="ref-design-use">✨ ولّد موشن بالستايل ده للمحتوى بتاعي</button></div>`;
  box.hidden = false;
}
// ===== 🔍 حلّل وطبّق: نقيس من الملف (المدة وتبديل المشاهد) + Gemini يفهم الأسلوب ← قايمة تختار منها وتطبّق =====
async function measureReel(file) {
  const v = document.createElement('video');
  v.muted = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
  const wait = (ev, ms = 4000) => new Promise(res => { v.addEventListener(ev, res, { once: true }); setTimeout(res, ms); });
  try {
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('مقدرتش أقرا الفيديو ده — جرّب MP4')); });
    if (!Number.isFinite(v.duration)) { v.currentTime = 1e9; await wait('timeupdate'); }
    // تسجيل الشاشة (webm) ساعات مدته مش مكتوبة فيه
    const dur = Number.isFinite(v.duration) ? v.duration : file.secs || 0, step = Math.max(0.4, Math.min(dur, 60) / 120);
    const small = Object.assign(document.createElement('canvas'), { width: 24, height: 42 }), sg = small.getContext('2d', { willReadFrequently: true });
    const big = document.createElement('canvas'), k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
    big.width = Math.round(v.videoWidth * k) || 360; big.height = Math.round(v.videoHeight * k) || 640;
    const shots = [0.03, 0.18, 0.34, 0.5, 0.66, 0.82, 0.96].map(f => f * dur), images = [];
    let prev = null, cuts = 0, lastCut = 0, si = 0;
    for (let t = 0.05; t < Math.min(dur, 60); t += step) {
      v.currentTime = t; await wait('seeked', 3000);
      sg.drawImage(v, 0, 0, 24, 42);
      const d = sg.getImageData(0, 0, 24, 42).data;
      if (prev) { let diff = 0; for (let i = 0; i < d.length; i += 4) diff += Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]); if (diff / (d.length / 4) / 3 > 34 && t - lastCut > 0.7) { cuts++; lastCut = t; } }
      prev = d;
      if (si < shots.length && t >= shots[si]) { big.getContext('2d').drawImage(v, 0, 0, big.width, big.height); images.push(big.toDataURL('image/jpeg', 0.8).split(',')[1]); si++; }
    }
    return { dur, shot: cuts ? Math.min(dur, 60) / (cuts + 1) : 0, cuts, images };
  } finally { URL.revokeObjectURL(v.src); }
}
const ANA_SIZE = { small: 62, medium: 78, large: 94 };
const ANA_ZONE = { top: ['top', 'فوق'], middle: ['', 'النص'], bottom: ['bottom', 'تحت'] };
const ANA_WORDS = { full: 'الآية كلها مرة واحدة', reveal: 'كلمة كلمة مع التلاوة', highlight: 'تظليل الكلمة الحالية', now3: 'كلمتين تلاتة بس', now1: 'كلمة واحدة' };
let anaUndo = null;
async function analyzeAndApply(src) {
  const st = $('#ana-status'), out = $('#ana-out');
  if (!LLM.canReadMedia()) { st.textContent = '🔑 محتاج مفتاح Gemini (مجاني): ⚙️ الإعدادات ← ✨ مساعد الكتابة (Gemini) أو 🔊 صوت Gemini'; return; }
  out.hidden = true;
  try {
    let m = null, media = { youtube: src.youtube };
    if (src.file) {
      st.textContent = '⏳ بيقيس المدة وتبديل المشاهد…';
      m = await measureReel(src.file);
      const a = await mediaFromFile(src.file);
      media = { images: m.images, audio: a.audio };
    }
    st.textContent = '⏳ Gemini بيتفرج ويسمع…';
    const r = await LLM.analyzeReel({ ...media, anims: Object.keys(TEXT_ANIM).filter(Boolean) });
    showAnalysis(r || {}, m);
    st.textContent = '✅ خلص — علّم على اللي عايزه ودوس «طبّق».';
  } catch (e) { st.textContent = '❌ ' + e.message; }
}
function showAnalysis(r, m) {
  const items = [];
  const add = (label, value, apply, on = true) => items.push({ label, value, apply, on });
  if (r.hook) add('🪝 الافتتاحية', r.hook, s => { s.intro = String(r.hook).slice(0, 60); }, false);
  if (ANA_WORDS[r.wordMode]) add('✍️ ظهور الكلام', ANA_WORDS[r.wordMode], s => { s.wordMode = r.wordMode; });
  if (ANA_SIZE[r.textSize]) add('🔠 حجم الخط', { small: 'صغير', medium: 'متوسط', large: 'كبير' }[r.textSize], s => { s.textSize = ANA_SIZE[r.textSize]; });
  if (ANA_ZONE[r.textZone]) add('📐 مكان الكلام', ANA_ZONE[r.textZone][1], s => { s.textZone = ANA_ZONE[r.textZone][0]; });
  if (r.textAnim && TEXT_ANIM[r.textAnim]) add('🎬 حركة الكلام', TEXT_ANIM[r.textAnim].name || TEXT_ANIM[r.textAnim], s => { s.textAnim = r.textAnim; });
  if (m?.shot) add('🖼️ تبديل الخلفية', `كل ${Q.arabicNum(Math.max(1, Math.round(m.shot)))} ثانية تقريبًا (${Q.arabicNum(m.cuts)} تبديلة)`, s => { s.bgSwitch = 'seconds'; s.bgEvery = Math.max(1, Math.round(m.shot)); });
  const hex = x => /^#[0-9a-f]{6}$/i.test(x || '');
  const pal = Object.fromEntries(Object.entries(r.palette || {}).filter(([k, v]) => ['color1', 'color2', 'textColor', 'accent'].includes(k) && hex(v)));
  if (Object.keys(pal).length) add('🎨 الألوان', pal, s => { Object.assign(s, pal); if (s.bgType === 'color') s.bgType = 'gradient'; }, false);
  const rc = r.reciter ? matchReciter(r.reciter) : null;
  if (rc) add('🎙️ القارئ', rc.name, s => { s.reciter = rc.id; }, false);
  const out = $('#ana-out');
  out.hidden = false;
  out.innerHTML = `<p class="ana-sum"></p><div class="ana-items"></div><ul class="ana-notes"></ul>
    <div class="btn-row"><button class="btn primary" type="button" id="ana-apply">✨ طبّق على محتواي</button><button class="btn ghost" type="button" id="ana-undo" hidden>↩ رجّع زي ما كان</button>${r.bgKeyword ? '<button class="btn" type="button" id="ana-bg">🔎 خلفيات زيه</button>' : ''}</div>`;
  out.querySelector('.ana-sum').textContent = r.summary || '';
  for (const it of items) {
    const row = document.createElement('label');
    row.className = 'check';
    row.innerHTML = '<input type="checkbox"> <b></b> <span></span>';
    row.querySelector('input').checked = it.on;
    row.querySelector('input').onchange = e => { it.on = e.target.checked; };
    row.querySelector('b').textContent = it.label + ':';
    const val = row.querySelector('span');
    if (typeof it.value === 'object') for (const c of Object.values(it.value)) { const sw = document.createElement('i'); sw.className = 'swatch'; sw.style.background = c; val.appendChild(sw); }
    else val.textContent = it.value;
    out.querySelector('.ana-items').appendChild(row);
  }
  const notes = [m && `⏱ مدة الفيديو: ${fmtDur(m.dur)} — اختار آيات على قدها`, r.delivery && `🎤 الأداء: ${r.delivery}`, ...(Array.isArray(r.tips) ? r.tips.slice(0, 3).map(t => `💡 ${t}`) : [])].filter(Boolean);
  for (const n of notes) { const li = document.createElement('li'); li.textContent = n; out.querySelector('.ana-notes').appendChild(li); }
  const done = () => { applyStyleToInputs(); persist(); refreshPreview(); refreshPublish(true); };
  $('#ana-apply').onclick = () => {
    const picked = items.filter(x => x.on);
    if (!picked.length) return;
    anaUndo = { ...state.style };
    for (const it of picked) it.apply(state.style);
    done(); $('#ana-undo').hidden = false;
    $('#ana-status').textContent = `✅ اتطبّق ${Q.arabicNum(picked.length)} — شوف المعاينة.`;
  };
  $('#ana-undo').onclick = () => { if (!anaUndo) return; state.style = anaUndo; anaUndo = null; done(); $('#ana-undo').hidden = true; $('#ana-status').textContent = '↩ رجع زي ما كان.'; };
  if ($('#ana-bg')) $('#ana-bg').onclick = () => { $('#dlg-ref').close(); openStock(String(r.bgKeyword).slice(0, 60)); };
}
function setupAnalyze() {
  $('#ana-file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) analyzeAndApply({ file: f }); };
  $('#ana-link').onclick = () => {
    const url = $('#ref-url').value.trim();
    if (!/youtu\.?be/.test(url)) { $('#ana-status').textContent = 'اللينك المباشر ليوتيوب بس. لفيسبوك وتيك توك وإنستجرام: دوس «🖥️ سجّل».'; return; }
    analyzeAndApply({ youtube: url });
  };
  $('#ana-rec').onclick = () => recordThen($('#ana-status'), file => analyzeAndApply({ file }));
}

// ===== 📝 الكلام والصوت من الفيديو المرجعي =====
let trOriginal = '', trQuran = [], trFile = null;
// 🖥️ يعرض اللينك الملصوق، يسجّل الفيديو من الشاشة، وبعدين يبعته للتحليل أو التفريغ
let refRecording = false;
async function recordThen(st, use) {
  if (refRecording) return;
  if (!LLM.canReadMedia()) { st.textContent = '🔑 محتاج مفتاح Gemini (مجاني): ⚙️ الإعدادات ← ✨ مساعد الكتابة (Gemini) أو 🔊 صوت Gemini'; return; }
  if ($('#ref-player').hidden && $('#ref-url').value.trim()) $('#ref-show').click();
  const player = $('#ref-player');
  if (!player.hidden) player.scrollIntoView({ block: 'center' });
  const fr = $('#ref-frame'), shown = !player.hidden && fr?.getBoundingClientRect();
  const hint = shown && shown.width > 60 ? { x: shown.left, y: shown.top, w: shown.width, h: shown.height } : null;
  refRecording = true;
  try {
    const file = await SR.recordRegion({ host: $('#dlg-ref'), hint, onStatus: t => { st.textContent = t; } });
    setRefFile(file);
    st.scrollIntoView({ block: 'center' });
    await use(file);
  } catch (e) { st.textContent = '⚠️ ' + e.message; }
  finally { refRecording = false; }
}

async function transcribeRef(src) {
  const st = $('#tr-status');
  if (!LLM.canReadMedia()) { st.textContent = '🔑 محتاج مفتاح Gemini (مجاني): ⚙️ الإعدادات ← ✨ مساعد الكتابة (Gemini) أو 🔊 صوت Gemini'; return; }
  trFile = src.file || null;
  $('#tr-save-audio').hidden = !trFile;
  $('#tr-out').hidden = true;
  st.textContent = '⏳ بيسمع ويكتب الكلام…';
  try {
    const media = src.file ? await mediaFromFile(src.file) : src;
    if (src.file?.secs && !media.audio) throw new Error('التسجيل من غير صوت — سجّل تاني وعلّم «شارك صوت التاب».');
    const r = await LLM.extractMedia(media);
    const speech = [], hadith = [];
    trQuran = [];
    for (const it of r.items) {
      const fr = Q.findFragments(it.text);
      // الآيات بتتاخد من المصحف مش من التفريغ، ومابتدخلش في التنضيف
      if (it.type === 'quran' || (fr.frags.length && fr.rest <= 4)) { trQuran.push(...fr.frags); if (!fr.frags.length) speech.push(`[آية مش متأكد منها: ${it.text}]`); }
      else if (it.type === 'hadith') hadith.push(it.text);
      else speech.push(it.text);
    }
    trOriginal = speech.join('\n');
    $('#tr-out').hidden = false;
    $('#tr-text').value = trOriginal;
    $('#tr-quran').textContent = trQuran.length ? '📖 آيات (من المصحف): ' + trQuran.map(f => `${Q.surah(f.s).ar} ${Q.arabicNum(f.a)}`).join('، ') : '';
    $('#tr-quran-add').hidden = !trQuran.length;
    $('#tr-hadith').textContent = hadith.length ? '⚠️ فيه حديث (ماتعدّلش فيه، وراجع درجته من «＋ حديث»): ' + hadith.join(' | ') : '';
    st.textContent = '✅ الكلام اتكتب — عدّله بإيدك أو دوس «🧹».';
  } catch (e) { st.textContent = '❌ ' + e.message; }
}
async function tidyRef(rephrase) {
  const st = $('#tr-status'), box = $('#tr-text'), text = box.value.trim();
  if (!text) return;
  st.textContent = rephrase ? '⏳ بيصيغ من جديد…' : '⏳ بينضّف…';
  try {
    box.value = await LLM.tidySpeech(text, { rephrase });
    st.textContent = '✅ خلص — راجعه قبل ما تستخدمه («↩ الأصلي» بيرجّع كلام المتكلم).';
  } catch (e) { st.textContent = '❌ ' + e.message; }
}
function addRefBlocks(blocks, msg) {
  state.blocks.push(...blocks);
  renderBlocks(); persist(); refreshPreview(); refreshPublish(true);
  $('#tr-status').textContent = msg;
}
function setupTranscribe() {
  $('#tr-file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) transcribeRef({ file: f }); };
  $('#tr-link').onclick = () => {
    const url = $('#ref-url').value.trim();
    if (!/youtu\.?be/.test(url)) { $('#tr-status').textContent = 'اللينك المباشر ليوتيوب بس. لفيسبوك وتيك توك وإنستجرام: دوس «🖥️ سجّل».'; return; }
    transcribeRef({ youtube: url });
  };
  $('#tr-rec').onclick = () => recordThen($('#tr-status'), file => transcribeRef({ file }));
  $('#tr-clean').onclick = () => tidyRef(false);
  $('#tr-rephrase').onclick = () => tidyRef(true);
  $('#tr-orig').onclick = () => { $('#tr-text').value = trOriginal; };
  $('#tr-copy').onclick = () => navigator.clipboard?.writeText($('#tr-text').value).then(() => { $('#tr-status').textContent = '📋 اتنسخ'; });
  $('#tr-add').onclick = () => {
    const text = $('#tr-text').value.trim();
    if (!text) return;
    const b = newCustomBlock();
    b.text = text; b.label = '';
    b.seconds = estimateSeconds(text);
    addRefBlocks([b], '➕ اتضاف كارت نص — تقدر تولّد له صوتك من تاب المحتوى.');
  };
  $('#tr-quran-add').onclick = () => addRefBlocks(trQuran.map(f => { const q = newQuranBlock(f.s, f.a, f.a); if (!f.whole) q.part = { w1: f.w1, w2: f.w2 }; return q; }), '➕ الآيات اتضافت بنص المصحف وبصوت القارئ.');
  $('#tr-save-audio').onclick = async () => {
    const st = $('#tr-status');
    if (!trFile) return;
    try {
      const buffer = await decode(await trFile.arrayBuffer());
      const id = await AL.addClip({ name: `صوت مرجعي — ${trFile.name}`, kind: 'upload', text: '', voice: '', dur: buffer.duration, blob: bufferToWavBlob(buffer) });
      st.textContent = id ? '📚 الصوت اتحفظ في «مكتبة الأصوات» — من هناك «✂️ قص حتة». خلي بالك من حقوق صوت غيرك.' : '⚠️ ماتحفظش (المساحة مليانة؟)';
    } catch { st.textContent = '⚠️ مقدرتش أطلّع الصوت من الملف ده.'; }
  };
}

function setupRefDesign() {
  setupTranscribe();
  setupAnalyze();
  $('#ref-rec').onclick = async () => {
    const st = $('#ref-rec-status');
    const fr = $('#ref-frame'), shown = !$('#ref-player').hidden && fr?.getBoundingClientRect();
    const hint = shown && shown.width > 60 ? { x: shown.left, y: shown.top, w: shown.width, h: shown.height } : null;
    try {
      const file = await SR.recordRegion({ host: $('#dlg-ref'), hint, onStatus: t => { st.textContent = t; } });
      setRefFile(file);
    } catch (e) { st.textContent = '⚠️ ' + e.message; }
  };
  $('#ref-design-file').onchange = () => { const f = $('#ref-design-file').files[0]; $('#ref-design-file').value = ''; if (f) setRefFile(f); };
  $('#ref-rec-text').onclick = () => { if (refRecFile) refExtract({ file: refRecFile }); };
  $('#ref-design').onclick = async () => {
    const st = $('#ref-rec-status'), btn = $('#ref-design');
    if (!LLM.canReadMedia()) { st.textContent = '🔑 محتاج مفتاح Gemini (مجاني): ⚙️ الإعدادات ← ✨ مساعد الكتابة (Gemini) أو 🔊 صوت Gemini'; return; }
    btn.disabled = true; st.textContent = '⏳ Gemini بيتفرج على الفيديو ويفهم التصميم…';
    try {
      const media = await mediaFromFile(refRecFile);
      const spec = await LLM.designFromMedia({ images: media.images });
      const d = { id: 'd' + Date.now().toString(36), spec, at: Date.now() };
      designStyles = [d, ...designStyles].slice(0, 30);
      await kvSet('designStyles', designStyles);
      fillMotionUi();
      renderDesign(spec);
      $('#ref-design-use').onclick = () => {
        $('#dlg-ref').close();
        state.style.bgType = 'motion'; $('#bgType').value = 'motion'; updateBgVisibility(); T.rememberStyle(state.style);
        $('#mo-style').value = d.id;
        showTab('look');
        makeMotion();
      };
      st.textContent = `✅ اتحفظ كستايل «${spec.name || 'ستايل'}» — تلاقيه في «الشكل» ← الخلفية ← ✨ موشن`;
    } catch (e) { st.textContent = '❌ ' + e.message; } finally { btn.disabled = false; }
  };
}

// ===== ✨ الكلمة المفتاحية: اختيار الذكاء + تعديلك بإيدك =====
function updateKeyUi() {
  const on = !!state.style.keyGlow;
  document.querySelectorAll('.when-key').forEach(el => { el.hidden = !on; });
}
// نصوص الكروت الحالية (آية آية / دعاء / حديث) — نفس النص اللي بيترسم
async function keyTexts() {
  const segs = await buildSegments(false);
  const seen = new Set(), out = [];
  for (const sg of segs) {
    const t = sg.text;
    if (!t || sg.counter || sg.kind === 'bumper' || sg.kind === 'title' || seen.has(t)) continue;
    if (!/[ء-ي]/.test(t) || KW.tokens(t).length < 2) continue;
    seen.add(t); out.push(t);
  }
  return out;
}
async function renderKeyList() {
  const box = $('#key-list');
  const texts = await keyTexts();
  if (!texts.length) { box.innerHTML = '<p class="muted">مفيش كلام لسه — ضيف آية أو دعاء.</p>'; return; }
  const catOpts = sel => Object.entries(KW.KEY_CATS).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v.name}</option>`).join('');
  const SRC = { me: '✋ اختيارك', ai: '🧠 الذكاء', dict: '📖 قاموس البرنامج' };
  box.innerHTML = texts.map((t, i) => {
    const keys = KW.keysFor(t), tk = KW.tokens(t);
    const words = tk.map((w, j) => { const k = keys.find(x => x.w === j); return `<span data-w="${j}" class="${k ? 'on' : ''}" ${k ? `style="--kg:${KW.KEY_CATS[k.c].glow}"` : ''}>${escapeHtml(w)}</span>`; }).join(' ');
    return `<div class="key-row" data-i="${i}"><div class="kw">${words}</div><div class="meta"><span>${SRC[KW.keySource(t)]}</span>
      ${keys.length ? `<label>اللون <select data-cat>${catOpts(keys[0].c)}</select></label>` : '<span>من غير كلمة</span>'}
      ${KW.keySource(t) === 'me' ? '<button class="btn small" type="button" data-reset>↺ رجّعها تلقائي</button>' : ''}</div></div>`;
  }).join('') + '<p class="muted">دوس على أي كلمة تخليها هي المنوّرة (تاني دوسة تشيلها). ممكن كلمتين بالكتير في الآية.</p>';
  box.querySelectorAll('.key-row').forEach(row => {
    const t = texts[+row.dataset.i];
    row.querySelectorAll('.kw span').forEach(sp => {
      sp.onclick = () => {
        const w = +sp.dataset.w;
        let keys = KW.keysFor(t).map(k => ({ ...k }));
        if (keys.some(k => k.w === w)) keys = keys.filter(k => k.w !== w);
        else { keys.push({ w, c: KW.guessCat(KW.tokens(t)[w]) }); if (keys.length > 2) keys = keys.slice(-2); keys.sort((a, b) => a.w - b.w); }
        KW.setMyKeys(t, keys);
        renderKeyList(); refreshPreview();
      };
    });
    const cs = row.querySelector('[data-cat]');
    if (cs) cs.onchange = () => { KW.setMyKeys(t, KW.keysFor(t).map(k => ({ ...k, c: cs.value }))); renderKeyList(); refreshPreview(); };
    const rs = row.querySelector('[data-reset]');
    if (rs) rs.onclick = () => { KW.setMyKeys(t, null); renderKeyList(); refreshPreview(); };
  });
}
function setupKeywords() {
  updateKeyUi();
  $('#key-edit').onclick = async () => {
    const box = $('#key-list');
    box.hidden = !box.hidden;
    if (!box.hidden) { box.innerHTML = '<p class="muted">⏳</p>'; await renderKeyList(); }
  };
  $('#key-ai').onclick = async () => {
    if (!LLM.isReady()) { needLLM(); return; }
    const st = $('#key-status'), btn = $('#key-ai');
    btn.disabled = true;
    try {
      const texts = await keyTexts();
      if (!texts.length) { st.textContent = 'مفيش كلام لسه — ضيف آية أو دعاء.'; return; }
      let done = 0;
      for (let i = 0; i < texts.length; i += 30) {
        st.textContent = `🧠 الذكاء بيقرا المعنى ويختار… (${Q.arabicNum(done)} من ${Q.arabicNum(texts.length)})`;
        const part = texts.slice(i, i + 30);
        const res = await LLM.pickKeywords(part.map(t => KW.tokens(t)));
        part.forEach((t, j) => { if (res[j]) KW.setAiKeys(t, res[j]); });
        done += part.length;
      }
      st.textContent = `✅ الذكاء اختار الكلمات لـ ${Q.arabicNum(texts.length)} نص — دوس «✏️ شوف وغيّر» لو عايز تعدّل حاجة.`;
      if (!$('#key-list').hidden) renderKeyList();
      refreshPreview();
    } catch (e) { st.textContent = '❌ ' + e.message; } finally { btn.disabled = false; }
  };
}

// ===== 📜 ورق حقيقي (صور اتولّدت بهيجزفيلد ومتخزّنة في assets/papers) =====
const PAPER_PHOTOS = [
  ['00-crumpled', 'مكرمش'], ['02-ironed', 'متطبّق ومكوي'], ['01-old', 'قديم محروق'], ['03-memory', 'ذكريات بورد'],
  ['04-floral', 'ورد'], ['05-lined', 'كشكول مسطّر'], ['09-manuscript', 'مخطوطة بزخرفة'], ['08-desk', 'على المكتب بدواية'],
  ['06-kraft', 'كرافت ولافندر'], ['07-newspaper', 'جورنال قديم'], ['10-bag', 'كيس ورق مكرمش'], ['11-pink', 'بمبي ناعم'],
];
function setupPaperGallery() {
  const html = PAPER_PHOTOS.map(([f, n]) => `<button type="button" class="pg" data-paper="${f}" title="${n}"><img src="assets/papers/${f}.thumb.jpg" alt="" loading="lazy"><span>${n}</span></button>`).join('');
  document.querySelectorAll('.paper-gallery').forEach(g => { g.innerHTML = html; });
  document.addEventListener('click', async e => {
    const b = e.target.closest('.paper-gallery [data-paper]'); if (!b) return;
    const f = b.dataset.paper, name = PAPER_PHOTOS.find(p => p[0] === f)?.[1] || 'ورقة';
    status(`⏳ بيحمّل «${name}»…`);
    try {
      const wide = state.style.aspect === '16:9'; // 📺 كل ورقة ليها نسخة عريضة 16:9 (wNN-…)
      const blob = await (await fetch(`assets/papers/${wide ? 'w' : ''}${f}.jpg`)).blob();
      setMedia(new File([blob], `ورقة-${f}.jpg`, { type: 'image/jpeg' }));
      // الورق مايتغمّقش (الحبر غامق)، والخلفية بتبقى صورة
      state.style.dim = 0; if ($('#dim')) $('#dim').value = 0;
      state.style.bgType = 'media'; $('#bgType').value = 'media';
      updateBgVisibility(); renderBgList(); persist(); refreshPreview();
      status(`✅ ورقة «${name}» — شغّل «▶ معاينة» وشوف الكتابة.`);
    } catch (err) { status('❌ مقدرتش أحمّل الورقة: ' + (err.message || err)); }
  });
}

// ===== 📜 ١٠٠ خلفية ورق للكتابة بخط اليد (اتولّدت بهيجزفيلد، متخزّنة في assets/handpapers/001…100) =====
const HAND_PAPERS_N = 100;
// 🎵 تمبليتس كارت المشغّل: شكل الكارت + خلفية (من الـ١٠٠ خلفية اللي في البرنامج أو تدرّج) — دوسة واحدة
const PLAYER_TPLS = [
  // خلفيات Higgsfield فيها كارت قطيفة فاضي: الآية بتتكتب جوه الكارت بالظبط (textZone 'box')
  ['🧸 توليب كروشيه', '', 'assets/playerbg/01', 0, { x0: 0.13, y0: 0.34, x1: 0.87, y1: 0.58 }],
  ['🧸 ورد فرو لبني', '', 'assets/playerbg/02', 0, { x0: 0.18, y0: 0.33, x1: 0.82, y1: 0.66 }],
  ['🧸 شريط فرو بزخرفة', '', 'assets/playerbg/03', 0, { x0: 0.2, y0: 0.435, x1: 0.8, y1: 0.555 }],
  ['🧸 ورقة لباد وورق شجر', '', 'assets/playerbg/04', 0, { x0: 0.14, y0: 0.31, x1: 0.86, y1: 0.65 }],
  ['🧸 كروشيه أخضر', '', 'assets/playerbg/05', 0, { x0: 0.16, y0: 0.27, x1: 0.85, y1: 0.72 }],
  ['🧸 قطيفة لافندر', '', 'assets/playerbg/06', 0, { x0: 0.16, y0: 0.27, x1: 0.84, y1: 0.72 }],
  // 🧸 ٢٠ خلفية قطيفة إضافية (Higgsfield): كارت فاضي أو مساحة فاضية، والآية بتتكتب جوّاها
  ['🧸 كارت وردي وقلوب', '', 'assets/velvetbg/01', 0, { x0: 0.12, y0: 0.28, x1: 0.88, y1: 0.7 }],
  ['☁️ سحابة تيدي ونجوم', '', 'assets/velvetbg/02', 0, { x0: 0.16, y0: 0.43, x1: 0.84, y1: 0.66 }],
  ['🕌 قوس قطيفة زيتي', '', 'assets/velvetbg/03', 0, { x0: 0.18, y0: 0.3, x1: 0.82, y1: 0.75 }, 'light'],
  ['💜 قلب فرو ولولي', '', 'assets/velvetbg/04', 0, { x0: 0.22, y0: 0.22, x1: 0.78, y1: 0.52 }],
  ['🛋️ كارت كابيتونيه عاجي', '', 'assets/velvetbg/05', 0, { x0: 0.15, y0: 0.24, x1: 0.85, y1: 0.76 }],
  ['🌼 كارت مضلّع وأقحوان', '', 'assets/velvetbg/06', 0, { x0: 0.15, y0: 0.2, x1: 0.85, y1: 0.8 }],
  ['🏮 قوس كريمي وفانوس', '', 'assets/velvetbg/07', 0, { x0: 0.14, y0: 0.36, x1: 0.84, y1: 0.82 }],
  ['🍓 فوطة خوخي وفراولة', '', 'assets/velvetbg/08', 0, { x0: 0.14, y0: 0.22, x1: 0.86, y1: 0.75 }],
  ['🎀 بيضاوي ذهبي نبيتي', '', 'assets/velvetbg/09', 0, { x0: 0.18, y0: 0.28, x1: 0.82, y1: 0.7 }],
  ['✴️ نجمة فرو بيضا', '', 'assets/velvetbg/10', 0, { x0: 0.25, y0: 0.36, x1: 0.75, y1: 0.58 }],
  ['🌈 كبسولة وقوس قزح', '', 'assets/velvetbg/11', 0, { x0: 0.16, y0: 0.25, x1: 0.84, y1: 0.78 }],
  ['🌿 قوس كريمي زمردي', '', 'assets/velvetbg/12', 0, { x0: 0.16, y0: 0.28, x1: 0.84, y1: 0.88 }],
  ['🍂 لبّاد وزرار خشب', '', 'assets/velvetbg/13', 0, { x0: 0.14, y0: 0.25, x1: 0.84, y1: 0.73 }],
  ['💬 فقاعة كلام وسحاب', '', 'assets/velvetbg/14', 0, { x0: 0.1, y0: 0.33, x1: 0.9, y1: 0.58 }],
  ['⬡ مسدّس لبّاد وليلك', '', 'assets/velvetbg/15', 0, { x0: 0.2, y0: 0.32, x1: 0.8, y1: 0.68 }],
  ['⛰️ تلال لبّاد', '', 'assets/velvetbg/16', 0, { x0: 0.12, y0: 0.12, x1: 0.88, y1: 0.45 }],
  ['🌙 ليل لبّاد وهلال', '', 'assets/velvetbg/17', 0, { x0: 0.1, y0: 0.32, x1: 0.9, y1: 0.66 }, 'light'],
  ['🌷 جنينة كروشيه', '', 'assets/velvetbg/18', 0, { x0: 0.1, y0: 0.08, x1: 0.9, y1: 0.4 }],
  ['🕌 ركن صلاة قطيفة', '', 'assets/velvetbg/19', 0, { x0: 0.1, y0: 0.06, x1: 0.9, y1: 0.38 }],
  ['🌴 صحرا لبّاد', '', 'assets/velvetbg/20', 0, { x0: 0.1, y0: 0.12, x1: 0.88, y1: 0.5 }],
  ['🌷 توليب على حيطة', 'glass', 'assets/playerbg/07', 45], ['🌲 غابة ضباب', 'glass', 'assets/playerbg/08', 52], ['☁️ سحاب', 'glass', 'assets/playerbg/09', 50],
  ['🏔️ بحيرة الفجر', 'glass', 'assets/playerbg/10', 30], ['🫒 زيتون ورخام', 'plush', 'assets/playerbg/11', 55], ['🌙 هلال وصحرا', 'gold', 'assets/playerbg/12', 50],
  ['توليب أبيض', 'glass', '037', 62], ['ورق وورد', 'glass', '008', 58], ['ظل ورق شجر', 'felt', '017', 52], ['أبيض مكرمش', 'felt', '003', 52],
  ['لافندر', 'cream', '038', 60], ['ورد بمبي', 'glass', '020', 60], ['أقحوان', 'cream', '040', 60], ['ليل كحلي', 'dark', '013', 60],
  ['شمعة دافية', 'gold', '016', 64], ['ليل دهبي', 'gold', ['#0e1420', '#2a2f45'], 58], ['فجر هادي', 'glass', ['#f3e7d9', '#c9d6e3'], 58],
];
// 📺 نسخ عريضة 16:9 من قوالب القطيفة (Higgsfield، كارت عريض فاضي): لما المقاس 16:9 القالب بياخد النسخة العريضة ومكان الكلام بتاعها
const VELVET_WIDE = {
  '01': [{ x0: 0.24, y0: 0.25, x1: 0.76, y1: 0.75 }],
  '02': [{ x0: 0.24, y0: 0.36, x1: 0.76, y1: 0.8 }],
  '03': [{ x0: 0.26, y0: 0.4, x1: 0.74, y1: 0.84 }, 'light'],
  '04': [{ x0: 0.33, y0: 0.24, x1: 0.67, y1: 0.6 }],
  '05': [{ x0: 0.22, y0: 0.3, x1: 0.78, y1: 0.72 }],
  '06': [{ x0: 0.24, y0: 0.26, x1: 0.76, y1: 0.74 }],
  '07': [{ x0: 0.24, y0: 0.28, x1: 0.74, y1: 0.72 }],
  '08': [{ x0: 0.24, y0: 0.26, x1: 0.76, y1: 0.74 }],
  '09': [{ x0: 0.3, y0: 0.3, x1: 0.68, y1: 0.7 }],
  '10': [{ x0: 0.34, y0: 0.33, x1: 0.64, y1: 0.67 }],
  '11': [{ x0: 0.17, y0: 0.32, x1: 0.81, y1: 0.68 }],
  '12': [{ x0: 0.26, y0: 0.36, x1: 0.74, y1: 0.78 }],
  '13': [{ x0: 0.22, y0: 0.3, x1: 0.7, y1: 0.74 }],
  '14': [{ x0: 0.24, y0: 0.3, x1: 0.76, y1: 0.66 }],
  '15': [{ x0: 0.26, y0: 0.26, x1: 0.74, y1: 0.74 }],
  '16': [{ x0: 0.15, y0: 0.1, x1: 0.85, y1: 0.48 }],
  '17': [{ x0: 0.26, y0: 0.14, x1: 0.84, y1: 0.58 }, 'light'],
  '18': [{ x0: 0.12, y0: 0.08, x1: 0.88, y1: 0.48 }],
  '19': [{ x0: 0.2, y0: 0.08, x1: 0.8, y1: 0.44 }],
  '20': [{ x0: 0.2, y0: 0.14, x1: 0.74, y1: 0.55 }],
};
const wideOf = bg => (typeof bg === 'string' && /^assets\/velvetbg\/\d\d$/.test(bg) && VELVET_WIDE[bg.slice(-2)]) || null;
const TONE_SWATCH = { glass: 'rgba(255,255,255,.75)', dark: 'rgba(12,14,18,.7)', cream: '#faf3e5', gold: 'rgba(14,12,8,.75)', felt: '#f2eee9' };
function setupPlayerTpls() {
  const box = $('#pl-tpls'); if (!box) return;
  const src = bg => (bg.includes('/') ? bg : `assets/handpapers/${bg}`);
  box.innerHTML = PLAYER_TPLS.map(([name, tone, bg], i) => `<button type="button" data-pt="${i}" title="${name}" style="${Array.isArray(bg) ? `background-image:linear-gradient(${bg[0]},${bg[1]})` : `background-image:url(${state.style.aspect === '16:9' && wideOf(bg) ? bg.replace(/(\d\d)$/, 'w$1') : src(bg)}.thumb.jpg)`}">${tone ? `<i style="background:${TONE_SWATCH[tone]}"></i>` : ''}<span>${name}</span></button>`).join('');
  box.onclick = async e => {
    const b = e.target.closest('[data-pt]'); if (!b) return;
    applyPlayerTpl(+b.dataset.pt);
  };
}
async function applyPlayerTpl(i) {
    const src = bg => (bg.includes('/') ? bg : `assets/handpapers/${bg}`);
    let [name, tone, bg, y, zbox, ink] = PLAYER_TPLS[i];
    const W = state.style.aspect === '16:9' && wideOf(bg);
    if (W) { bg = bg.replace(/(\d\d)$/, 'w$1'); [zbox, ink] = W; name += ' 📺'; }
    try {
      if (Array.isArray(bg)) Object.assign(state.style, { bgType: 'gradient', color1: bg[0], color2: bg[1] });
      else { status(`⏳ بيحمّل خلفية «${name}»…`); const blob = await (await fetch(`${src(bg)}.jpg`)).blob(); setMedia(new File([blob], `${name}.jpg`, { type: 'image/jpeg' })); }
      if (zbox) Object.assign(state.style, { player: '', textZone: 'box', zoneBox: zbox, textInk: '', ...(ink === 'light' ? { textColor: '#fff7ec', subColor: '#f2e6d8', accent: '#f3d9a4' } : { textColor: '#2b211a', subColor: '#4d4036', accent: '#8a6a3a' }), textFx: '', dim: 0, handSheet: '', velvet: false, ...(zbox.y1 - zbox.y0 < 0.15 ? { showLabel: false, showFooter: false } : {}) });
      else Object.assign(state.style, { player: tone, playerY: y, dim: tone === 'dark' || tone === 'gold' ? 0.15 : 0, handSheet: '', ...(state.style.textZone === 'box' ? { textZone: '' } : {}) });
      state.style.tplIdx = wideOf(PLAYER_TPLS[i][2]) ? i : null; // عشان لو المقاس اتغيّر بعدين القالب يتبدّل لنسخته
      applyStyleToInputs(); persist(); scheduleDuration(); refreshPreview();
      status(`✅ «${name}» اتطبّق: كارت المشغّل + الخلفية. تقدر تغيّر الخلفية من «الخلفية» بأي صورة أو فيديو، أو تقفل الكارت من «🎵 كارت المشغّل».`);
    } catch (err) { status('❌ ' + (err.message || err)); }
}

function setupHandPapers() {
  const html = Array.from({ length: HAND_PAPERS_N }, (_, i) => { const n = String(i + 1).padStart(3, '0'); return `<button type="button" data-hp="${n}" title="ورقة ${i + 1}"><img src="assets/handpapers/${n}.thumb.jpg" alt="" loading="lazy"><span>${i + 1}</span></button>`; }).join('');
  // بتترسم أول ما تفتح القايمة بس (عشان الصفحة ماتتقلش)
  document.querySelectorAll('.hp-box').forEach(d => d.addEventListener('toggle', () => { const g = d.querySelector('.hp-gallery'); if (d.open && !g.childElementCount) g.innerHTML = html; }));
  document.addEventListener('click', async e => {
    const b = e.target.closest('.hp-gallery [data-hp]'); if (!b) return;
    const n = b.dataset.hp;
    status(`⏳ بيحمّل الورقة ${Number(n)}…`);
    try {
      const blob = await (await fetch(`assets/handpapers/${n}.jpg`)).blob();
      setMedia(new File([blob], `ورقة-${n}.jpg`, { type: 'image/jpeg' }));
      state.style.dim = 0; if ($('#dim')) $('#dim').value = 0; // الورق مايتغمّقش (الحبر غامق)
      state.style.handSheet = ''; if ($('#handSheet')) $('#handSheet').value = ''; // الورقة في الصورة نفسها
      persist(); refreshPreview();
      status(`✅ ورقة ${Number(n)} بقت الخلفية — ⭐ جنبها في القايمة لو عايز تحفظها في «خلفياتي».`);
    } catch (err) { status('❌ مقدرتش أحمّل الورقة: ' + (err.message || err)); }
  });
}

// ===== 🎯 إعدادات جاهزة لكل منصة: المقاس + مكان الكلام بعيد عن أزرار التطبيق + تنبيه المدة =====
const PLAT_PRESETS = {
  shorts: { icon: '▶️', name: 'يوتيوب شورتس', aspect: '9:16', safeUI: true, max: 180, best: [15, 60], tip: 'لحد ٣ دقايق، وأحسن أداء من ١٥ لـ ٦٠ ثانية. حط كلمة البحث في العنوان.' },
  tiktok: { icon: '🎵', name: 'تيك توك', aspect: '9:16', safeUI: true, max: 600, best: [15, 60], tip: 'أول ثانيتين هما كل حاجة. من ٣ لـ ٥ هاشتاجات مرتبطة بالمحتوى.' },
  reels: { icon: '📸', name: 'ريلز إنستجرام وفيسبوك', aspect: '9:16', safeUI: true, max: 180, best: [15, 90], tip: 'لحد ٣ دقايق. الكلام بعيد عن الوصف اللي تحت وعن عمود اللايك.' },
  snap: { icon: '👻', name: 'سناب سبوتلايت', aspect: '9:16', safeUI: true, max: 60, best: [10, 60], tip: 'لحد ٦٠ ثانية. جمهور سناب أغلبه في السعودية والخليج.' },
  youtube: { icon: '📺', name: 'يوتيوب عادي (أفقي)', aspect: '16:9', safeUI: false, max: Infinity, best: [480, 3600], tip: 'من ٨ دقايق أو أكتر يوتيوب بيسمح بإعلانات في النص. اعمله بـ «📼 فيديو طويل من مقاطعي» وحط الفصول في الوصف.' },
  fbfeed: { icon: '📘', name: 'منشور فيسبوك عادي (مربع)', aspect: '1:1', safeUI: false, max: Infinity, best: [30, 180], tip: 'ده للمنشور العادي اللي بيظهر في الصفحة الرئيسية لفيسبوك (اللي بنسميها «الفيد»): من صفحتك دوس «إنشاء منشور» ← «صورة/فيديو» واختار الفيديو. المربع بياخد مساحة أكبر وهو بيعدّي قدام الناس، وكتير بيتفرجوا من غير صوت (الكتابة مهمة). لو هتنزّله «ريل» اختار زرار الريلز.' },
};
function platformCheck() {
  const k = state.style.platform, P = PLAT_PRESETS[k], tip = $('#plat-tip');
  document.querySelectorAll('#plat-chips .btn').forEach(b => b.classList.toggle('on', b.dataset.plat === k));
  if (!P) return;
  const d = durCache?.duration || 0;
  let msg = `${P.icon} <b>${P.name}</b>: ${P.tip}`;
  if (d) {
    const m = s => (s < 180 ? `${Q.arabicNum(Math.ceil(s))} ثانية` : s === Infinity ? '—' : `${Q.arabicNum(Math.round(s / 60))} دقيقة`);
    if (d > P.max) msg += ` <span class="warn">⚠️ المقطع ${m(d)} — أطول من المسموح (${m(P.max)}). قصّره أو قسّمه سلسلة.</span>`;
    else if (d < P.best[0] || d > P.best[1]) msg += ` <span class="warn">ℹ️ المقطع ${m(d)} — الأنسب هنا من ${m(P.best[0])} لـ ${m(P.best[1])}.</span>`;
    else msg += ` ✅ المدة ${m(d)} مناسبة.`;
  }
  if (P.aspect !== state.style.aspect) msg += ` <span class="warn">المقاس اتغيّر من غير الزرار — دوس عليه تاني.</span>`;
  if (tip.dataset.m !== msg) { tip.dataset.m = msg; tip.innerHTML = msg; }
}
function setupPlatforms() {
  $('#plat-chips').innerHTML = Object.entries(PLAT_PRESETS).map(([k, p]) => `<button class="btn" type="button" data-plat="${k}">${p.icon} ${p.name}</button>`).join('');
  $('#plat-chips').onclick = e => {
    const b = e.target.closest('[data-plat]'); if (!b) return;
    const P = PLAT_PRESETS[b.dataset.plat];
    state.style.platform = b.dataset.plat;
    state.style.aspect = P.aspect; state.style.safeUI = P.safeUI;
    if ($('#quality').value === '2160' && !state.style.frame) $('#quality').value = '1080';
    applyStyleToInputs(); persist(); scheduleDuration(); refreshPreview();
    platformCheck();
  };
  platformCheck();
  setInterval(platformCheck, 3000); // المدة بتتحسب بعد ما الكروت تتغيّر
}

// ===== 📼 فيديو طويل من مقاطعي =====
function setupCompile() {
  const dlg = $('#dlg-compile');
  let clips = []; // {file, title, secs, w, h}
  let ctrl = null;
  const list = $('#cmp-list');
  const opts = () => {
    const [W, H] = $('#cmp-format').value.split('x').map(Number);
    return { W, H, title: $('#cmp-title').value.trim(), channel: state.style.handle || state.style.channelName || '', intro: $('#cmp-intro').checked, cards: $('#cmp-cards').checked, outro: $('#cmp-outro').checked,
      introSecs: 3.5, cardSecs: 2.5, outroSecs: 4, outroText: state.style.outroText || 'لو المقطع عجبك اشترك وفعّل الجرس 🔔',
      c1: '#0f1a2b', c2: '#1f3346', accent: state.style.accent || '#f4d58d', font: `${state.style.textFont || 'Amiri'}, Amiri, serif` };
  };
  const render = () => {
    list.innerHTML = clips.map((c, i) => `<li data-i="${i}"><b>${Q.arabicNum(i + 1)}</b><input type="text" value="${escapeHtml(c.title)}" data-t><span class="muted">${c.secs ? CMP.fmtTime(c.secs) : '…'}${c.w ? ` · ${c.w > c.h ? 'أفقي' : c.w < c.h ? 'رأسي' : 'مربع'}` : ''}${c.bad ? ' · ⚠️ ' + escapeHtml(c.bad) : ''}</span>
      <button class="btn icon" type="button" data-up title="فوق">▲</button><button class="btn icon" type="button" data-down title="تحت">▼</button><button class="btn icon danger" type="button" data-del title="شيل">✕</button></li>`).join('');
    const ok = clips.filter(c => c.secs && !c.bad);
    const P = ok.length ? CMP.plan(ok, opts()) : null;
    $('#cmp-total').textContent = P ? `⏱ المدة: ${CMP.fmtTime(P.total)} (${Q.arabicNum(ok.length)} مقطع). كل مشاهدة كاملة = ${(P.total / 3600).toFixed(2)} ساعة مشاهدة. التصدير بياخد تقريبًا ${Math.max(1, Math.round(P.total / 60 / 3))}–${Math.max(2, Math.round(P.total / 60 / 1.5))} دقيقة على كمبيوتر عادي.` : 'ضيف مقطعين أو أكتر.';
    $('#cmp-go').disabled = ok.length < 1 || !!ctrl;
  };
  const addFiles = async files => {
    for (const f of files) {
      if (!/^video\//.test(f.type) && !/\.(mp4|webm|mov|mkv)$/i.test(f.name)) continue;
      const c = { file: f, title: CMP.titleFromName(f.name), secs: 0 };
      clips.push(c); render();
      try { const p = await CMP.probe(f); Object.assign(c, p); if (!p.decodable) c.bad = 'المتصفح مش بيقدر يفك الفيديو ده'; } catch (e) { c.bad = e.message; }
      render();
    }
  };
  $('#btn-compile').onclick = () => { dlg.showModal(); render(); };
  $('#cmp-close').onclick = () => { if (ctrl && !confirm('الفيديو لسه بيتعمل — توقّفه وتقفل؟')) return; ctrl?.abort(); dlg.close(); };
  $('#cmp-files').onchange = () => { addFiles([...$('#cmp-files').files]); $('#cmp-files').value = ''; };
  const drop = $('#cmp-drop');
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); };
  list.oninput = e => { const li = e.target.closest('li'); if (li && e.target.matches('[data-t]')) clips[+li.dataset.i].title = e.target.value; };
  list.onclick = e => {
    const li = e.target.closest('li'); if (!li) return;
    const i = +li.dataset.i;
    if (e.target.closest('[data-del]')) clips.splice(i, 1);
    else if (e.target.closest('[data-up]') && i > 0) [clips[i - 1], clips[i]] = [clips[i], clips[i - 1]];
    else if (e.target.closest('[data-down]') && i < clips.length - 1) [clips[i + 1], clips[i]] = [clips[i], clips[i + 1]];
    else return;
    render();
  };
  ['cmp-format', 'cmp-intro', 'cmp-cards', 'cmp-outro'].forEach(id => { $('#' + id).onchange = render; });
  $('#cmp-copy').onclick = async () => { try { await navigator.clipboard.writeText($('#cmp-chapters').value); $('#cmp-copy').textContent = '✅ اتنسخ'; setTimeout(() => { $('#cmp-copy').textContent = '📋 انسخ الفصول'; }, 1500); } catch { $('#cmp-chapters').select(); } };
  $('#cmp-stop').onclick = () => ctrl?.abort();
  $('#cmp-go').onclick = async () => {
    const ok = clips.filter(c => c.secs && !c.bad);
    if (!ok.length) return;
    const o = opts();
    const name = (o.title || 'فيديو طويل').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80);
    let writable = null;
    if (window.showSaveFilePicker) {
      try { const h = await window.showSaveFilePicker({ suggestedName: `${name}.mp4`, types: [{ description: 'MP4', accept: { 'video/mp4': ['.mp4'] } }] }); writable = await h.createWritable(); }
      catch { return; } // لغى الحفظ
    } else if (CMP.plan(ok, o).total > 20 * 60 && !confirm('المتصفح ده مش بيكتب على الهارد مباشرة، فالفيديو هيتعمل في الذاكرة (ممكن يقفل لو طويل أوي). الأحسن Chrome أو Edge على الكمبيوتر.\n\nنكمّل؟')) return;
    ctrl = new AbortController();
    $('#cmp-stop').hidden = false; $('#cmp-done').hidden = true; render();
    const st = $('#cmp-status'), t0 = Date.now();
    try {
      const r = await CMP.compile(ok, o, writable, (p, at) => {
        const el = (Date.now() - t0) / 1000, left = p > 0.02 ? el / p - el : 0;
        st.textContent = `⏳ ${Math.round(p * 100)}% — ${CMP.fmtTime(at)}${left ? ` · فاضل حوالي ${CMP.fmtTime(left)}` : ''}`;
      }, ctrl.signal);
      if (!writable && r.buffer) download(new Blob([r.buffer], { type: 'video/mp4' }), `${name}.mp4`);
      st.textContent = `✅ اتعمل: ${CMP.fmtTime(r.secs)}. ارفعه على يوتيوب كفيديو عادي، وحط الفصول في الوصف.`;
      $('#cmp-chapters').value = (o.title ? o.title + '\n\n' : '') + r.chapters;
      $('#cmp-done').hidden = false;
    } catch (e) {
      try { await writable?.abort(); } catch { /* اتقفل */ }
      st.textContent = e?.name === 'AbortError' ? '⏹ اتوقف.' : '❌ ' + (e?.message || e);
    } finally { ctrl = null; $('#cmp-stop').hidden = true; render(); }
  };
}

async function init() {
  status('تحميل نص المصحف…');
  await Promise.all([Q.loadQuran(), ensureFonts(), loadAzkar()]);
  if (state.style?.script === 'imlaei') await Q.setScript('imlaei').catch(() => {});
  // حافة العجلة: الأساسي بقى «من غير حافة» (اتطلب كده) — بنحوّل الإعداد القديم مرة واحدة
  if (!load('rimNoneV1', false)) { state.style.countRim = 'none'; save('rimNoneV1', true); T.rememberStyle(state.style); }
  // العدّاد بقى لكل كارت: كروت أذكار «حصن المسلم» اللي كانت عليها العجلة بتفضل عليها (النصوص الخاصة والكلام من ملف صوت لأ)
  if (!load('counterFlagV1', false)) {
    if (state.style.countViz) for (const b of state.blocks) if (b.type === 'zikr' && !b.custom) b.counter = true;
    save('counterFlagV1', true); persist();
  }
  ensureFonts(state.style).then(() => refreshPreview());
  status('');
  setupStyle();
  setupMotion();
  setupKeywords();
  setupCompile();
  setupPlatforms();
  setupPaperGallery();
  setupHandPapers();
  setupPlayerTpls();
  renderSavedBgs();
  $('#saved-import').onchange = async e => {
    const files = [...e.target.files]; e.target.value = '';
    let n = 0;
    for (const f of files) {
      status(`📥 بيحفظ ${Q.arabicNum(n + 1)} من ${Q.arabicNum(files.length)}…`);
      let thumb = '';
      if (f.type.startsWith('image/')) {
        try { const bm = await createImageBitmap(f); const c = document.createElement('canvas'); c.width = 108; c.height = 192; const k = Math.max(108 / bm.width, 192 / bm.height); c.getContext('2d').drawImage(bm, (108 - bm.width * k) / 2, (192 - bm.height * k) / 2, bm.width * k, bm.height * k); thumb = c.toDataURL('image/jpeg', 0.8); bm.close?.(); } catch { /* من غير صورة صغيرة */ }
      }
      try { await addSavedBg(f, thumb); n++; } catch (err) { showError(new Error('وقف الحفظ (ممكن مساحة المتصفح خلصت): ' + (err.message || err))); break; }
    }
    renderSavedBgs();
    status(`⭐ اتحفظ ${Q.arabicNum(n)} في «خلفياتي».`);
  };
  // ✨ تعديل الخلفية بالكلام (Nano Banana)
  $('#nano-edit').onclick = async () => {
    const m = state.mediaList[0];
    const curBlob = async () => { const mm = state.mediaList[0]; if (!mm?.el) throw new Error('مفيش خلفية صورة أو فيديو شغالة دلوقتي.'); return mm.kind === 'image' && mm.file && /^image\//.test(mm.file.type) ? mm.file : elementToBlob(mm.el); };
    try {
      const blob = m?.el ? await curBlob() : null;
      openNanoEdit({
        blob, current: curBlob,
        onUse: (b, name) => { setMedia(new File([b], name, { type: b.type || 'image/png' })); persist(); refreshPreview(); status('✅ الخلفية المعدّلة بقت الخلفية.'); },
        onSave: async (b, name) => { const file = new File([b], name, { type: b.type || 'image/png' }); const el = new Image(); el.src = URL.createObjectURL(b); await el.decode(); await saveBgToLibrary({ file, el, kind: 'image' }); },
      });
    } catch (e) { showError(e); }
  };
  $('#saved-cur').onclick = () => { const m = state.mediaList[0]; if (!m) { status('مفيش خلفية صورة/فيديو شغالة دلوقتي.'); return; } saveBgToLibrary(m); };
  restoreMedia();
  setupReciters();
  setupAyahSearch();
  setupStock();
  setupTemplates();
  setupSettings();
  // لو النسخة الاحتياطية (IndexedDB) أحدث من localStorage (الحفظ الصغير فشل أو الصفحة اتقفلت بسرعة) — نرجّعها
  try {
    const kv = await kvGet('blocks');
    if (kv?.blocks?.length && kv.t > (load('blocksT', 0) || 0) + 500) { state.blocks = kv.blocks; status('↩️ رجّعت آخر نسخة من كروتك من النسخة الاحتياطية'); }
  } catch { /* */ }
  renderBlocks();
  // الأصوات اللي كروت المحتوى أو قايمة البث شغالة عليها: التنضيف التلقائي للمكتبة مايقربلهاش
  AL.setInUse(() => new Set([...state.blocks, ...(live?.items || []).flatMap(it => it.blocks || [])].flatMap(b => [b.audioId, b.type === 'quran' ? 'cut-' + b.id : null]).filter(Boolean)));
  AL.askPersist();
  restoreBlockAudio();
  // 🎛️ استوديو التسجيل (صفحة لوحدها) بيبعت التلاوة الجاهزة للكارت
  try {
    new BroadcastChannel('qcs-studio').onmessage = async e => {
      const m = e.data; if (m?.type !== 'applied') return;
      const b = state.blocks.find(x => x.id === m.id); if (!b) return;
      b.rec = m.rec; b.audioId = m.audioId; hadithAudio.delete(b.id);
      persist(); await restoreBlockAudio(); renderBlocks(); refreshPublish(true); refreshPreview();
      status('✅ تلاوتك من الاستوديو اتحطت في الكارت — اسمع المعاينة.');
    };
  } catch { /* متصفح قديم: الكارت بيتحدّث بعد الريفرش */ }

  $('#add-quran').onclick = () => { state.blocks.push(newQuranBlock(1, 1, 1)); renderBlocks(); focusLastBlock(); };
  $('#add-hadith').onclick = () => { state.blocks.push(newHadithBlock()); renderBlocks(); focusLastBlock(); };
  $('#add-zikr').onclick = openAzkarLibrary;
  setupCountDialog();
  $('#add-custom').onclick = () => { state.blocks.push(newCustomBlock()); renderBlocks(); focusLastBlock(); blocksEl.lastElementChild?.querySelector('[data-f=text]')?.focus(); };
  setupLLM();
  setupAzkarLibrary();
  setupFollow();
  setupPost();
  setupTafsir();
  setupSources();
  setupStories();
  setupPinned();
  document.querySelectorAll('[data-preset]').forEach(btn => { btn.onclick = () => applyPreset(btn.dataset.preset); });
  $('#btn-play').onclick = play;
  $('#btn-stop').onclick = stop;
  setupPreviewTools();
  setupRecTimeline();
  setupMediaLink();
  // 🔎 الباحث: نافذة منفصلة (research.html) — «＋ أضف للفيديو» منها بيضيف كارت آيات هنا
  $('#btn-hashtags').onclick = () => {
    const w = window.open('hashtags.html', 'qcs-hashtags', 'width=1150,height=880');
    if (!w) location.href = 'hashtags.html';
    else w.focus();
  };
  $('#btn-prompts').onclick = () => {
    const w = window.open('prompts.html', 'qcs-prompts', 'width=1200,height=900');
    if (!w) location.href = 'prompts.html';
    else w.focus();
  };
  $('#btn-research').onclick = () => {
    const w = window.open('research.html', 'qcs-research', 'width=1150,height=880');
    if (!w) location.href = 'research.html'; // لو المتصفح منع النوافذ
    else w.focus();
  };
  if (typeof BroadcastChannel !== 'undefined') {
    new BroadcastChannel('qcs-research').onmessage = e => {
      const m = e.data || {};
      if (m.type !== 'addAyah' || !(m.s >= 1 && m.s <= 114)) return;
      state.blocks.push(newQuranBlock(m.s, m.a, m.a));
      persist(); renderBlocks(); refreshPublish(true); refreshPreview(); showTab('content');
      status(`✅ اتضافت ${Q.surah(m.s).ar} ${Q.arabicNum(m.a)} من «الباحث»`);
    };
  }
  $('#seg-slider').oninput = () => {
    if (player) return;
    state.segIndex = Number($('#seg-slider').value);
    $('#seg-info').textContent = segInfo(state.segIndex, previewSegs.length);
    drawFrame(previewSegs[state.segIndex]);
    TL?.follow(state.blocks[previewSegs[state.segIndex]?.bi]?.id);
  };
  document.querySelectorAll('[data-export]').forEach(b => { b.onclick = () => doExport(b.dataset.export); });
  setupPublish();
  setupSeries();
  setupLayout();
  setupProject();
  setupQueue();
  setupLive();
  setupReference();
  setupRefExtract();
  setupRefDesign();
  setupSpeech();
  setupGen();
  setupCompetitors();
  setupCtrl();
  setupThumbs();
  ZONE_EVENTS.onReady = () => { if (!player) refreshPreview(); }; // 📐 تحليل مكان الكلام في الفيديو خلص
  setupHookPickers(() => { if ($('#dlg-post').open) drawPost($('#post-canvas')).catch(showError); }, () => { if ($('#dlg-thumb').open) renderThumb(); });
  setupReel();
  setupPlanner();
  setupStats();
  idleLoop();
}

init().catch(showError);

// للاختبار من الكونسول
setupCardLooks();
window.__qcs = { hadithAudio, openTrim, setHadithAudio, renderBlocks, state, speech, buildProject, buildSegments, live, withProject, projectFromVideo, applyTimeRange, surahAlign };
