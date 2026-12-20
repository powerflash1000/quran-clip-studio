// قراءة النص بصوت Gemini (اختياري) — مجاني بمفتاح من مشروع جوجل مش مربوط بحساب دفع
// بيستخدم مفتاحه الخاص لو متحط، أو مفتاح Gemini بتاع مساعد الكتابة. الطلب بيروح لجوجل مباشرة.
// للأدعية والأذكار والنص الخاص بس — القرآن بيفضل بأصوات القرّاء.
import { getSettings } from './storage.js';
import { applyLexicon } from './lexicon.js';
import { retryFetch } from './llm.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

// أصوات Gemini الجاهزة (الاسم ثابت عند جوجل، والوصف عشان تختار)
export const VOICES = [
  ['Charon', 'رجالي — هادي وواضح'],
  ['Algenib', 'رجالي — عميق ومبحوح'],
  ['Gacrux', 'رجالي — ناضج'],
  ['Iapetus', 'رجالي — واضح'],
  ['Orus', 'رجالي — ثابت'],
  ['Alnilam', 'رجالي — حازم'],
  ['Rasalgethi', 'رجالي — رزين'],
  ['Sadaltager', 'رجالي — رصين'],
  ['Schedar', 'رجالي — متزن'],
  ['Umbriel', 'رجالي — سلس'],
  ['Enceladus', 'رجالي — هامس'],
  ['Fenrir', 'رجالي — متحمس'],
  ['Puck', 'رجالي — مرح'],
  ['Achird', 'رجالي — ودود'],
  ['Zubenelgenubi', 'رجالي — عادي'],
  ['Algieba', 'رجالي — ناعم'],
  ['Sulafat', 'نسائي — دافي'],
  ['Vindemiatrix', 'نسائي — رقيق'],
  ['Achernar', 'نسائي — هادي'],
  ['Kore', 'نسائي — حازم'],
  ['Aoede', 'نسائي — خفيف'],
  ['Despina', 'نسائي — ناعم'],
  ['Erinome', 'نسائي — واضح'],
  ['Leda', 'نسائي — شبابي'],
  ['Zephyr', 'نسائي — مشرق'],
  ['Autonoe', 'نسائي — مشرق'],
  ['Callirrhoe', 'نسائي — بسيط'],
  ['Laomedeia', 'نسائي — مرح'],
  ['Pulcherrima', 'نسائي — مباشر'],
  ['Sadachbia', 'نسائي — حيوي'],
].map(([id, desc]) => ({ id, desc }));

// توجيه الأسلوب (اختياري) بيتبعت كتعليمات منفصلة، مش جوه النص — لأن الموديل ساعات بيقرا أي كلام قبل النص بصوت عالي
export const STYLE_HINT = 'مثلًا: Speak slowly in a calm, gentle, reverent voice.';

// تعليمات النطق بالتشكيل (بتتبعت تعليمات منفصلة، مش جوه النص)
export const DIAC_RULE = 'You are reading fully vowelized Classical Arabic (fusha). Pronounce every word exactly as its written diacritics (tashkeel) indicate, letter by letter — damma, fatha, kasra, sukun, shadda and tanween — even when it differs from the more common form of the word. Passive verbs stay passive (e.g. أُدْخِلَ is "udkhila", يُدْخِلُ is "yudkhilu"). Do not drop or change any vowel, and do not read in a dialect.';

// الكلمات اللي الموديل بيغلط فيها غالبًا: أولها همزة مضمومة (أُدْخِلَ)، أو مبني للمجهول (فُعِلَ / يُفْعَلُ)،
// أو كلمة قصيرة فيها ضمة بس (لما تكتب «أُدخل» في «✏️ صلّح كلمة»). بنكتب نطقها بحروف لاتيني في التعليمات بس — النص نفسه مابيتغيّرش
const TR = { 'ء': "'", 'أ': "'", 'إ': "'", 'آ': "'aa", 'ؤ': "'", 'ئ': "'", 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': "'", 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ا': '' };
const VW = { '\u064E': 'a', '\u064F': 'u', '\u0650': 'i', '\u064B': 'an', '\u064C': 'un', '\u064D': 'in', '\u0652': '' };
export function translit(word) {
  // الشدة قبل الحركة دايمًا (بعض الكتب بتكتبها بعدها)
  const w = String(word).replace(/[^\u0621-\u0652]/g, '').replace(/([\u064B-\u0650\u0652])\u0651/g, '\u0651$1');
  let out = '', prev = '', lastV = '';
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    if (c === '\u0651') { out += prev; continue; } // شدة: نكرر الحرف
    if (c in VW) { out += VW[c]; lastV = VW[c]; continue; }
    const nextIsMark = /[\u064B-\u0652]/.test(w[i + 1] || '');
    // حروف المد: ا بعد فتحة، و بعد ضمة، ي بعد كسرة
    if (c === 'ا' && i > 0) { out += lastV === 'a' ? 'a' : (i === 1 ? '' : 'a'); prev = ''; lastV = 'a'; continue; }
    if (c === 'و' && lastV === 'u' && !nextIsMark) { out += 'u'; continue; }
    if (c === 'ي' && lastV === 'i' && !nextIsMark) { out += 'i'; continue; }
    if (c === 'ا' && i === 0) { out += w[1] === 'ل' ? 'a' : ''; continue; } // همزة وصل: «ال»
    const t = c === 'ة' && /[\u064B-\u0650]/.test(w[i + 1] || '') ? 't' : (TR[c] ?? '');
    out += (i === 0 && t === "'") ? '' : t; prev = t; lastV = '';
  }
  return out;
}
const PREFIX = /^(?:[وف])?/;
function tricky(word) {
  const core = word.replace(/[^\u0621-\u0652]/g, '').replace(PREFIX, m => (m && /^[وف][\u064E]/.test(word) ? '' : m));
  const w = core.replace(/^[وف]\u064E/, '');
  if (/^[أإ]\u064F/.test(w)) return true; // أُدْخِلَ / أُمِرْتُ
  if (/^[\u0621-\u064A]\u064F[\u0621-\u064A]\u0650[\u0621-\u064A]\u064E?$/.test(w)) return true; // فُعِلَ
  if (/^[يت]\u064F[\u0621-\u064A]\u0652[\u0621-\u064A]\u064E/.test(w)) return true; // يُفْعَلُ
  return false;
}
export function diacRule(text) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const short = words.length <= 3; // «✏️ صلّح كلمة»: نكتب نطق كل كلمة
  const hard = [...new Set(words.filter(w => /[\u064B-\u0652]/.test(w) && (short || tricky(w))))].slice(0, 15);
  const hints = hard.map(w => {
    const c = w.replace(/[^\u0621-\u0652]/g, '');
    const letters = c.replace(/[\u064B-\u0652]/g, '').length, marks = (c.match(/[\u064B-\u0652]/g) || []).length;
    if (marks >= letters - 1) return `${c} = "${translit(c)}"`;
    // تشكيل ناقص (زي «أُدخل»): نقول بس الحركة اللي مكتوبة على أول حرف
    const first = /^[وف]?[\u0621-\u064A]([\u064E-\u0650])/.exec(c)?.[1];
    return first ? `${c} starts with "${VW[first]}" on its first letter (not any other vowel)` : '';
  }).filter(Boolean);
  return DIAC_RULE + (hints.length ? ` Exact pronunciation of these words (follow it strictly): ${hints.join('; ')}.` : '');
}

// المفتاح: الخاص بالصوت، أو مفتاح Gemini من مساعد الكتابة
export function key() {
  const s = getSettings();
  return (s.gttsKey || (s.llmProvider === 'gemini' ? s.llmKey : '') || '').trim();
}
export const hasKey = () => !!key();

// موديلات الصوت المتاحة للمفتاح؛ Flash عليه مستوى مجاني و Pro مدفوع
export async function listModels(k = key()) {
  if (!k) throw new Error('حط مفتاح Gemini الأول');
  const r = await fetch(`${API}?pageSize=1000&key=${encodeURIComponent(k)}`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${j.error?.message || r.statusText}`);
  const ids = [...new Set((j.models || []).map(m => m.name.replace(/^models\//, '')).filter(id => /tts/.test(id)))];
  const free = id => !/pro/.test(id);
  return ids.sort((a, b) => (free(a) !== free(b) ? (free(a) ? -1 : 1) : b.localeCompare(a, 'en', { numeric: true })))
    .map(id => ({ id, free: free(id), label: free(id) ? '🆓 مجاني' : '💳 مدفوع' }));
}

// الموديلات اللي هنجرّبها بالترتيب: المختار بس، أو (تلقائي) كل موديلات Flash المجانية —
// عشان لو حد اليوم خلص في واحد، نكمّل على اللي بعده (كل موديل ليه حده)
async function pickModels(k) {
  const m = getSettings().gttsModel;
  if (m) return [m];
  const list = await listModels(k);
  const free = list.filter(x => x.free).map(x => x.id);
  if (!list.length) throw new Error('مفتاحك مفيهوش موديلات صوت (TTS)');
  return free.length ? free : [list[0].id];
}

// تحويل نص لصوت؛ بيرجع Blob (wav)
// extraStyle: أداء الصوت (المشاعر) بالإنجليزي — بيتضاف لطريقة القراءة اللي في الإعدادات
export async function speak(text, voice = '', extraStyle = '') {
  text = applyLexicon(text, getSettings().lexicon); // 📖 قاموس النطق (للصوت بس)
  const k = key();
  if (!k) throw new Error('حط مفتاح Gemini في ⚙️ الإعدادات ← 🔊 صوت Gemini (أو في مساعد الكتابة)');
  const s = getSettings();
  const models = await pickModels(k);
  // النص متشكّل (حديث/دعاء): لازم الموديل يمشي على التشكيل المكتوب، مش على النطق المشهور للكلمة
  // (مثلًا «أُدْخِلَ» مبني للمجهول = «أُدخِلَ» مش «أَدخُل»)
  const diac = /[\u064B-\u0652]/.test(text) ? diacRule(text) : '';
  const style = [diac, s.gttsStyle, extraStyle].map(x => (x || '').trim()).filter(Boolean).join(' ');
  const voiceName = voice || s.gttsVoice || 'Charon';
  const send = (model, withStyle) => retryFetch(`${API}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(k)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      // النص لوحده بس — عشان مايتقريش أي مقدمة في أول الصوت
      ...(withStyle ? { systemInstruction: { parts: [{ text: style }] } } : {}),
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
      },
    }),
  });
  let r, j, model;
  for (model of models) {
    r = await send(model, !!style);
    // لو الموديل مش بيقبل تعليمات منفصلة، بنبعت النص لوحده
    if (style && r.status === 400) r = await send(model, false);
    j = await r.json().catch(() => ({}));
    if (r.status !== 429 && r.status !== 503) break; // الحد خلص أو زحمة في الموديل ده: نجرّب اللي بعده
  }
  if (!r.ok) throw new Error(ttsError(r.status, j.error?.message || r.statusText, model, models.length));
  const part = (j.candidates?.[0]?.content?.parts || []).find(p => p.inlineData?.data);
  if (!part) throw new Error('Gemini مارجّعش صوت' + (j.candidates?.[0]?.finishReason ? ` (${j.candidates[0].finishReason})` : ''));
  const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1]) || 24000;
  const bytes = Uint8Array.from(atob(part.inlineData.data), c => c.charCodeAt(0));
  if (/wav|mpeg|mp3|ogg/.test(part.inlineData.mimeType || '')) return new Blob([bytes], { type: part.inlineData.mimeType });
  return pcmToWav(bytes, rate);
}

// جوجل بيرجع PCM خام (16-bit mono) — بنحط عليه هيدر WAV عشان المتصفح يشغله
function pcmToWav(pcm, rate) {
  const h = new DataView(new ArrayBuffer(44));
  const str = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); str(8, 'WAVE');
  str(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true);
  str(36, 'data'); h.setUint32(40, pcm.length, true);
  return new Blob([h.buffer, pcm], { type: 'audio/wav' });
}

function ttsError(code, msg, model, tried = 1) {
  const m = String(msg || '');
  // 429 = الحد المجاني خلص (رسالة جوجل فيها كلمة billing بس مش معناها إنك هتدفع)
  if (code === 503 || code === 500) return `⏳ جوجل عليه زحمة دلوقتي في موديلات الصوت — حاولت كذا مرة. جرّب كمان دقيقة. (مش هيتخصم منك حاجة)`;
  if (code === 429) return quotaMsg(m, tried > 1 ? `كل موديلات الصوت المجانية (${tried})` : `موديل الصوت ${model}`);
  if (code === 402 || /prepay/i.test(m)) return `مشروع جوجل اللي طالع منه المفتاح مربوط بحساب دفع (Prepay)، فمش مجاني. اعمل مفتاح في مشروع جديد من غير Billing في aistudio.google.com/apikey. (${code})`;
  if (code === 404 || /not found|model name/i.test(m)) return `موديل الصوت ${model} مش متاح لمفتاحك. اختار «تلقائي» في ⚙️ الإعدادات ← 🔊 صوت Gemini. (${m})`;
  if (code === 400 && /api key/i.test(m)) return 'المفتاح غلط — انسخه تاني من aistudio.google.com/apikey';
  return `Gemini ${code}: ${m}`;
}

// رسالة الحد المجاني: لو جوجل قال استنى ثواني يبقى حد الدقيقة، غير كده حد اليوم
export function quotaMsg(m, what) {
  const wait = /retry in ([\d.]+)s/i.exec(m)?.[1];
  if (wait && Number(wait) < 120) return `⏳ ${what}: حد الدقيقة خلص. استنى ${Math.ceil(Number(wait))} ثانية وجرّب تاني. (مش هيتخصم منك حاجة)`;
  return `⏳ ${what}: الحد المجاني بتاع النهارده خلص — مش مشكلة دفع ومش هيتخصم منك حاجة. بيتجدد كل يوم الساعة 10 الصبح تقريبًا بتوقيت مصر (نص الليل في أمريكا). لحد ما يتجدد: سجّل بصوتك، أو استخدم ElevenLabs. (429)`;
}
