// From the studio's local HTTP page in Chrome/Edge:
// await (await import('./tests/export-browser.mjs')).checkExport()
// Uses a separate module graph without the studio import map when opened via export-browser.html.
import { fastExportVideo } from '../js/fastexport.js';
import * as exporter from '../js/exporter.js';
import { shownAt } from '../js/words.js';
import { MOTION_LAYER } from '../js/slides.js';
import { videoFrames, recoverFrames } from '../js/vframes.js';

const W = 320, H = 180, fps = exporter.FPS;
function check(ok, message) { if (!ok) throw new Error(message); }
function pattern(ctx, i) {
  ctx.fillStyle = '#202020'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#eeeeee'; ctx.fillRect(8 + i * 10, 40, 48, 100);
}
function pixels() {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  return c.getContext('2d', { willReadFrequently: true });
}
function psnr(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) if (i % 4 !== 3) sum += (a[i] - b[i]) ** 2;
  return 10 * Math.log10(255 ** 2 * W * H * 3 / sum);
}
async function measure(blob) {
  const url = URL.createObjectURL(blob);
  const ref = pixels(), decoded = pixels();
  let reader, minimum = Infinity;
  try {
    reader = await videoFrames(url, Array.from({ length: fps }, (_, i) => i / fps));
    for (let i = 0; i < fps; i++) {
      const frame = await reader.next();
      check(frame, `Missing output frame ${i}`);
      decoded.drawImage(frame, 0, 0);
      pattern(ref, i);
      const db = psnr(ref.getImageData(0, 0, W, H).data, decoded.getImageData(0, 0, W, H).data);
      minimum = Math.min(minimum, db);
      check(db >= 30, `Frame ${i}: RGB PSNR ${db.toFixed(2)} dB`);
    }
    return minimum;
  } finally {
    try { await reader?.close(); } finally { URL.revokeObjectURL(url); }
  }
}
export async function checkExport(log = console.log) {
  const seq = [1, null, null, null, 2];
  const fallback = { readyState: 2 };
  const calls = [];
  const r = recoverFrames({ next: async () => seq.shift() }, fallback, async (_, t) => calls.push(t));
  for (const [i, expected] of [1, 1, 1, fallback, 2].entries()) check(await r.next(i / fps) === expected, `Recovery ${i}`);
  check(calls.length === 1 && calls[0] === 3 / fps && r.stats.missing === 3, 'Recovery count');
  log('استرجاع الإطار والرجوع للقراءة المتسلسلة نجحوا');
  const combined = typeof exporter.monotonicTimes === 'function';
  const wordTimes = [0, 0.4, 0.2, -1, 0.8];
  if (combined) {
    const frames = exporter.overlayFrames([{ start: 0, end: 1, wordTimes }], 1);
    for (let i = 0; i < fps; i++) {
      const t = i / fps;
      check(frames.find(f => f.from <= t && t < f.to)?.count === shownAt(wordTimes, t), `Word count at ${t}`);
    }
    log('توقيت الكلمات في العينة مطابق للمعاينة');
  } else log('اختبار التوقيت مستني نسخة فيها تعديل الفرعين');
  const config = { codec: 'vp09.00.40.08', width: W, height: H, framerate: fps, bitrate: 1500000 };
  check((await VideoEncoder.isConfigSupported(config)).supported, 'VP9 encoding unavailable');
  const cfg = { video: { mux: 'vp9', config }, audio: null };
  const project = { W, H, silent: true, segments: [], timeline: { duration: 1 }, style: { bgType: 'motion', color1: '#202020' } };
  const saved = { ...MOTION_LAYER };
  let source;
  try {
    Object.assign(MOTION_LAYER, { begin: null, prepare: async () => {}, draw(ctx, w, h, clock) { pattern(ctx, Math.round((clock?.t || 0) * fps)); return true; } });
    const failure = new Error('simulated export failure');
    let caught;
    try { await fastExportVideo(project, cfg, () => { throw failure; }); } catch (error) { caught = error; }
    check(caught === failure, 'Unexpected error during failure simulation');
    source = await fastExportVideo(project, cfg);
  } finally { Object.assign(MOTION_LAYER, saved); }
  log(`أقل PSNR بعد إعادة المحاولة ${ (await measure(source)).toFixed(2) } dB`);
  const url = URL.createObjectURL(source);
  try {
    const second = { ...project, style: { color1: '#202020' }, media: { kind: 'video', url } };
    const output = await fastExportVideo(second, cfg);
    check(!second.qualityNote, second.qualityNote);
    log(`أقل PSNR بعد استخدام الفيديو كخلفية ${ (await measure(output)).toFixed(2) } dB`);
  } finally { URL.revokeObjectURL(url); }
  return combined;
}
