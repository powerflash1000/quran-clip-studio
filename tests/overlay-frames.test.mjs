// اختبار توقيت صور الكلمات (overlayFrames) — بيستخدمها التصدير السريع ومسار ffmpeg الاتنين
// التشغيل: node tests/overlay-frames.test.mjs
// الشروط: الصور ورا بعض من غير فراغ ولا تداخل، ومجموع المدد = مدة الفيديو بالظبط،
// وعدد الكلمات الظاهرة في التصدير = اللي المعاينة بتعرضه (shownAt في words.js).
import assert from 'node:assert/strict';
import { overlayFrames, monotonicTimes, FPS } from '../js/exporter.js';
import { shownAt } from '../js/words.js';

const EPS = 1e-9;

function checkContiguous(frames, duration, label) {
  assert.ok(frames.length > 0, `${label}: مفيش صور`);
  assert.ok(Math.abs(frames[0].from) < EPS, `${label}: أول صورة مش من الصفر`);
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    assert.ok(f.to > f.from, `${label}: صورة ${i} مدتها صفر أو سالبة (${f.from} → ${f.to})`);
    if (i > 0) assert.ok(Math.abs(f.from - frames[i - 1].to) < EPS, `${label}: فراغ أو تداخل عند صورة ${i} (${frames[i - 1].to} ≠ ${f.from})`);
  }
  assert.ok(Math.abs(frames[frames.length - 1].to - duration) < EPS, `${label}: آخر صورة مش عند نهاية الفيديو`);
  const sum = frames.reduce((s, f) => s + (f.to - f.from), 0);
  assert.ok(Math.abs(sum - duration) < 1e-6, `${label}: مجموع المدد ${sum} ≠ ${duration}`);
}

function checkCountsRise(frames, label) {
  const prev = new Map();
  for (const f of frames) {
    if (f.count == null) continue;
    const p = prev.get(f.seg) ?? -1;
    assert.ok(f.count >= p, `${label}: عدد الكلمات رجع لورا (${p} → ${f.count})`);
    prev.set(f.seg, f.count);
  }
}

// عدد الكلمات في التصدير عند اللحظة t لازم يساوي المعاينة (في نص كل صورة).
function checkMatchesPreview(frames, label) {
  for (const f of frames) {
    if (f.count == null || f.to - f.from < 0.1) continue;
    const t = (f.from + f.to) / 2;
    const expected = shownAt(f.seg.wordTimes, t - f.seg.start);
    assert.equal(f.count, Math.min(expected, f.seg.wordTimes.length), `${label}: عند ${t.toFixed(2)} التصدير ${f.count} والمعاينة ${expected}`);
  }
}

// نفس طريقة التصدير السريع (fastexport.js) في اختيار الصورة لكل إطار:
// آخر صورة بدايتها <= وقت الإطار. وبنقارنها بالمعاينة في كل إطار (كل 1/25 ثانية)، مش في نص الصورة بس.
function checkEveryFrame(frames, segments, duration, label) {
  const total = Math.ceil(duration * FPS);
  let fi = -1;
  for (let i = 0; i < total; i++) {
    const t = i / FPS;
    while (fi + 1 < frames.length && frames[fi + 1].from <= t + 1e-6) fi++;
    const f = frames[Math.max(0, fi)];
    // المقطع اللي المعاينة بتعرضه عند t
    let s = 0;
    while (s + 1 < segments.length && segments[s + 1].start <= t) s++;
    const seg = segments[s];
    assert.equal(f.seg, seg, `${label}: إطار ${i} (${t.toFixed(2)}) بيعرض مقطع غلط`);
    if (!seg.wordTimes?.length) continue;
    const expected = Math.min(shownAt(seg.wordTimes, t - seg.start), seg.wordTimes.length);
    assert.equal(f.count, expected, `${label}: إطار ${i} (${t.toFixed(2)}) التصدير ${f.count} كلمة والمعاينة ${expected}`);
  }
}

const cases = [];
const test = (name, fn) => cases.push([name, fn]);

test('monotonicTimes: -1 والقيم الأقدم بتاخد قيمة اللي قبلها', () => {
  assert.deepEqual(monotonicTimes([-1, 0.5, 0.3, -1, 1.2, NaN, 1.0]), [0, 0.5, 0.5, 0.5, 1.2, 1.2, 1.2]);
  assert.equal(monotonicTimes(undefined), undefined);
  assert.deepEqual(monotonicTimes([]), []);
});

test('monotonicTimes: التوقيتات السليمة مابتتغيرش', () => {
  const ok = [0, 0.4, 0.4, 0.9, 1.5];
  assert.deepEqual(monotonicTimes(ok), ok);
});

test('توقيتات عادية مترتبة', () => {
  const segs = [
    { start: 0, wordTimes: [0, 0.4, 0.9, 1.5] },
    { start: 2, wordTimes: [0, 0.6, 1.1] },
  ];
  const frames = overlayFrames(segs, 4);
  checkContiguous(frames, 4, 'عادية');
  checkCountsRise(frames, 'عادية');
  checkMatchesPreview(frames, 'عادية');
  checkEveryFrame(frames, segs, 4, 'عادية');
  assert.equal(frames[frames.length - 1].count, 3);
});

test('كل إطار في التصدير = المعاينة، حتى لو وقت الكلمة بين إطارين', () => {
  // 0.41: المعاينة بتظهرها عند إطار 0.40 (0.41 <= 0.40 + 0.02) — قبل الإصلاح التصدير كان بيأخرها لإطار 0.44
  // (التوقيتات متختارة بعيد عن حدود الإطارات عشان أخطاء الكسور العشرية مايأثرش)
  const segs = [
    { start: 0, wordTimes: [0.01, 0.41, 0.93, 1.37, 1.79] },
    { start: 2.03, wordTimes: [0.05, 0.57, 1.13] },
  ];
  const frames = overlayFrames(segs, 3.5);
  checkContiguous(frames, 3.5, 'بين إطارين');
  checkCountsRise(frames, 'بين إطارين');
  checkEveryFrame(frames, segs, 3.5, 'بين إطارين');
});

test('توقيتات ملخبطة وفيها -1 (من غير الحماية كانت المدد بتزيد)', () => {
  const segs = [
    { start: 0, wordTimes: [0, 1.0, 0.5, -1, 1.6] },
    { start: 2, wordTimes: [-1, 0.8, 0.2, 1.4] },
    { start: 4, text: 'من غير كلمات' },
  ];
  const frames = overlayFrames(segs, 5);
  checkContiguous(frames, 5, 'ملخبطة');
  checkCountsRise(frames, 'ملخبطة');
  checkMatchesPreview(frames, 'ملخبطة');
  checkEveryFrame(frames, segs, 5, 'ملخبطة');
});

test('كلمات متقاربة جدًا (أقل من 0.02 ثانية)', () => {
  const segs = [
    { start: 0, wordTimes: [0, 0.005, 0.01, 0.5, 0.505, 0.51] },
    { start: 1, wordTimes: [0, 0.001] },
  ];
  const frames = overlayFrames(segs, 2);
  checkContiguous(frames, 2, 'متقاربة');
  checkCountsRise(frames, 'متقاربة');
});

test('توقيت كلمة بعد نهاية المقطع بيتقص عند المقطع اللي بعده', () => {
  const segs = [
    { start: 0, wordTimes: [0, 0.5, 3.0] },
    { start: 1, wordTimes: [0, 0.3] },
  ];
  const frames = overlayFrames(segs, 2);
  checkContiguous(frames, 2, 'بعد النهاية');
});

let failed = 0;
for (const [name, fn] of cases) {
  try { fn(); console.log('PASS', name); }
  catch (e) { failed++; console.log('FAIL', name, '\n  ', e.message); }
}
if (failed) { console.log(`${failed} اختبار فشل`); process.exit(1); }
console.log('كل اختبارات overlayFrames نجحت');
