// 📖 قاموس النطق: كلمة ← طريقة نطقها للصوت المتولّد بس (ElevenLabs / Gemini). اللي على الشاشة مابيتغيّرش أبدًا.
// كل سطر: «الكلمة = النطق». لو الكلمة مكتوبة بتشكيل لازم تطابق بالظبط (تَعُدْنِي ≠ تَعِدْنِي)،
// ولو من غير تشكيل بتطابق الكلمة في أي تشكيل.
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const bare = w => String(w || '').replace(MARKS, '');
const hasMarks = w => /[\u064B-\u0652]/.test(w || '');
const norm = w => String(w || '').normalize('NFC').replace(/\u0640/g, '');

export function parseLexicon(src) {
  const rules = [];
  for (const line of String(src || '').split('\n')) {
    const m = /^\s*([^=]+?)\s*=\s*(.+?)\s*$/.exec(line);
    if (!m || !m[1] || !m[2] || m[1].includes(' ')) continue;
    rules.push({ from: norm(m[1]), to: m[2].trim(), exact: hasMarks(m[1]) });
  }
  return rules;
}
// بيبدّل الكلمات في النص اللي رايح للمولّد (علامات الترقيم اللي لازقة في الكلمة بتفضل)
export function applyLexicon(text, src) {
  const rules = typeof src === 'string' ? parseLexicon(src) : src || [];
  if (!rules.length) return text;
  return String(text).split(/(\s+)/).map(tok => {
    if (!tok.trim()) return tok;
    const m = /^([^\u0621-\u064A]*)(.*?)([^\u0621-\u0652\u0670]*)$/.exec(tok);
    const [, pre, word, post] = m || ['', '', tok, ''];
    const w = norm(word);
    const r = rules.find(x => (x.exact ? x.from === w : bare(x.from) === bare(w)));
    return r ? pre + r.to + post : tok;
  }).join('');
}
