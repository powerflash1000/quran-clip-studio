// ===== ✨ شكّل: قفل الحروف =====
// الموديل بيزوّد حركات بس. هنا بنتأكد إن الحروف والكلمات زي الأصل بالظبط،
// وإن أي تشكيل كان مكتوب في الأصل بيفضل زي ما هو (الموديل بيكمّل الناقص بس).

// الحركات والعلامات اللي فوق/تحت الحرف (فتحة، ضمة، كسرة، سكون، شدة، تنوين، ألف خنجرية، مدّة…) + التطويل
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۤۧۨ-ۭ]/;
const MARKS_G = new RegExp(MARK.source, 'g');
const TATWEEL = /ـ/g;

export const stripMarks = s => String(s || '').replace(MARKS_G, '').replace(TATWEEL, '');
export const hasMarks = s => MARK.test(String(s || ''));

// الكلمة ← [{ base: 'ك', marks: 'َ' }, …]
function clusters(word) {
  const out = [];
  for (const ch of String(word).replace(TATWEEL, '')) {
    if (MARK.test(ch)) { if (out.length) out[out.length - 1].marks += ch; else out.push({ base: '', marks: ch }); }
    else out.push({ base: ch, marks: '' });
  }
  return out;
}

// الحرف اللي كان متشكّل في الأصل بياخد تشكيله الأصلي، والباقي من الموديل
function mergeWord(orig, model) {
  const a = clusters(orig), b = clusters(model);
  return a.map((c, i) => c.base + (c.marks || b[i]?.marks || '')).join('');
}

// orig: النص الأصلي، model: النص المتشكّل من الموديل
// بيرجع { ok, text, changed: [[قبل, بعد]…], filled: عدد الكلمات اللي اتشكّلت }
export function lockLetters(orig, model) {
  const parts = String(orig || '').split(/(\s+)/); // كلمات + الفواصل الأصلية (سطور ومسافات)
  const words = parts.filter((_, i) => i % 2 === 0 && parts[i] !== '');
  const got = String(model || '').trim().split(/\s+/).filter(Boolean);
  const changed = [];
  const n = Math.max(words.length, got.length);
  for (let i = 0; i < n; i++) {
    if (stripMarks(words[i] || '') !== stripMarks(got[i] || '')) changed.push([words[i] || '—', got[i] || '—']);
  }
  if (changed.length) return { ok: false, text: orig, changed: changed.slice(0, 8), filled: 0 };
  let k = 0, filled = 0;
  const text = parts.map((p, i) => {
    if (i % 2 === 1 || p === '') return p;
    const out = mergeWord(p, got[k++]);
    if (out !== p) filled++;
    return out;
  }).join('');
  return { ok: true, text, changed: [], filled };
}
