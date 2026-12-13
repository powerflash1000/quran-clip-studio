// اختبار توقيت صور الكلمات في مسار ffmpeg (overlayFrames)
// التشغيل: node tests/overlay-frames.test.mjs
// الشرط الأساسي: الصور ورا بعض من غير فراغ ولا تداخل، ومجموع المدد = مدة الفيديو بالظبط،
// وإلا النص بيتأخر أو يسبق الصوت في باقي الفيديو.
import assert from 'node:assert/strict';
import { overlayFrames, monotonicTimes } from '../js/exporter.js';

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
  let prev = new Map();
  for (const f of frames) {
    if (f.count == null) continue;
    const p = prev.get(f.seg) ?? -1;
    assert.ok(f.count >= p, `${label}: عدد الكلمات رجع لورا (${p} → ${f.count})`);
    prev.set(f.seg, f.count);
  }
}

const cases = [];
const test = (name, fn) => cases.push([name, fn]);

test('monotonicTimes: -1 والقيم الأقدم بتاخد قيمة اللي قبلها', () => {
  assert.deepEqual(monotonicTimes([-1, 0.5, 0.3, -1, 1.2, NaN, 1.0]), [0, 0.5, 0.5, 0.5, 1.2, 1.2, 1.2]);
  assert.equal(monotonicTimes(undefined), undefined);
  assert.deepEqual(monotonicTimes([]), []);
});

test('توقيتات عادية مترتبة', () => {
  const segs = [
    { start: 0, wordTimes: [0, 0.4, 0.9, 1.5] },
    { start: 2, wordTimes: [0, 0.6, 1.1] },
  ];
  const frames = overlayFrames(segs, 4);
  checkContiguous(frames, 4, 'عادية');
  checkCountsRise(frames, 'عادية');
  assert.equal(frames[frames.length - 1].count, 3);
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
