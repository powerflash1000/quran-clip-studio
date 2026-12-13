import { fastConfig, fastExportVideo } from '../js/fastexport.js';
import { FPS } from '../js/exporter.js';

const W = 2160, H = 3840, duration = 5;

async function inspect(blob) {
  const url = URL.createObjectURL(blob);
  const v = document.createElement('video');
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(new Error('انتهت مهلة قراءة الملف')), 15000);
      function finish(error) {
        clearTimeout(timer);
        v.onloadedmetadata = v.onerror = null;
        if (error) reject(error); else resolve();
      }
      v.onloadedmetadata = () => finish();
      v.onerror = () => finish(new Error('تعذّر فتح الفيديو الناتج'));
      v.preload = 'metadata';
      v.src = url;
    });
    if (v.videoWidth !== W || v.videoHeight !== H || !Number.isFinite(v.duration) || Math.abs(v.duration - duration) > 1 / FPS) throw new Error('مقاس الملف أو مدته مختلفين عن المطلوب');
  } finally {
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(url);
  }
}

async function measure(cfg, border, reuse) {
  // Loop suppresses hook drawing. A nonempty hook disables frame reuse only.
  // Both runs retain the same encoded chunks and use the same encoder settings.
  const style = {
    loop: true, hook: reuse ? '' : 'ant', frame: border ? 'mirror' : '',
    bgType: 'gradient', color1: '#142436', color2: '#285e51', dim: 0,
    textSize: 74, textColor: '#ffffff', accent: '#ffdb82', wordMode: 'reveal',
    textZone: 'center', labelScale: 1, showLabel: false, showFooter: false
  };
  const segment = { kind: 'custom', start: 0, end: duration, text: 'تجربة سرعة تصدير الفيديو بالطول', wordTimes: [0, 1, 2, 3, 4] };
  const project = { W, H, quality: '2160', silent: true, timeline: { duration }, style, segments: [segment] };
  // Capture the existing diagnostic only on this isolated test page.
  const info = console.info;
  let stats, blob;
  try {
    console.info = (...args) => {
      if (args[0] === 'توقيت مراحل التصدير بالمللي ثانية') stats = args[1];
      info.apply(console, args);
    };
    blob = await fastExportVideo(project, cfg);
  } finally { console.info = info; }
  if (!stats || stats.totalFrames !== duration * FPS || stats.reused !== (reuse ? duration * FPS - segment.wordTimes.length : 0)) throw new Error('عدد الإطارات أو مرات إعادة الاستخدام مختلف عن المتوقع');
  await inspect(blob);
  return stats;
}

export async function benchmark4K(log, border = false) {
  const cfg = await fastConfig(W, H, true, border);
  if (!cfg || cfg.video.mux !== 'avc') throw new Error('ترميز H.264 بالمقاس ده مش متاح في المتصفح');
  log(`2160 × 3840 | ${FPS} fps | ${cfg.video.config.codec} | ${border ? 'ببرواز' : 'من غير برواز'}`);
  log('الأوقات بالمللي ثانية. إرسال الإطار والانتظار وإنهاء الملف بيشملوا أجزاء مختلفة من الترميز المتوازي.');
  const times = [];
  for (const reuse of [false, true]) {
    log(reuse ? 'مع إعادة استخدام الإطارات الثابتة…' : 'مع تركيب كل إطار من جديد…');
    const s = await measure(cfg, border, reuse);
    times.push(s.totalMs);
    const ms = key => Math.round(s[key + 'Ms']);
    log(`الإجمالي ${ms('total')} | تجهيز ${ms('setup')} | نص ${ms('overlay')} | خلفية ${ms('background')} | تركيب وتأثيرات ${ms('effects')} | انتظار ${ms('queue')} | إرسال ${ms('submit')} | إنهاء ${ms('flush')}`);
    log(`إعادة استخدام ${s.reused} من ${s.totalFrames} إطار | سرعة التصدير ${(1000 * s.totalFrames / s.totalMs).toFixed(1)} إطار/ث`);
  }
  const change = 100 * (times[0] - times[1]) / times[0];
  log(`وقت التصدير ${change >= 0 ? 'قل' : 'زاد'} بنسبة ${Math.abs(change).toFixed(1)}٪ في العينة دي. المقارنة بتقيس إعادة الاستخدام بس، وترتيب التشغيل ممكن يأثر على النتيجة.`);
}
