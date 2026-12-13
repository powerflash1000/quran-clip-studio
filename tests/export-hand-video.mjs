import { fastConfig, fastExportVideo } from '../js/fastexport.js';
import { FPS } from '../js/exporter.js';
import { MOTION_LAYER } from '../js/slides.js';

const W = 2160, H = 3840, duration = 2;
async function makeBackground() {
  const w = 540, h = 960;
  const cfg = await fastConfig(w, h, true);
  if (!cfg) throw new Error('تعذّر تجهيز فيديو الخلفية');
  const saved = { ...MOTION_LAYER };
  try {
    Object.assign(MOTION_LAYER, {
      begin: null, prepare: async () => {},
      draw(ctx, width, height, clock) {
        ctx.fillStyle = '#f9eddb';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#8dc6b8';
        ctx.fillRect(width * .8 * clock.t / duration, 0, width * .2, height);
        return true;
      }
    });
    return await fastExportVideo({ W: w, H: h, silent: true, segments: [], timeline: { duration }, style: { bgType: 'motion', dim: 0, color1: '#f9eddb' } }, cfg);
  } finally { Object.assign(MOTION_LAYER, saved); }
}

async function measure(cfg, url, border, handwrite, pen, log) {
  const style = {
    bgType: url ? 'media' : 'gradient', color1: '#f9eddb', color2: '#8dc6b8', dim: 0,
    frame: border ? 'mirror' : '', handwrite, pen, handPace: 'sync', handFont: 'Aref Ruqaa',
    inkColor: '#1b1714', textColor: '#1b1714', textSize: 74, accent: '#704220', keyGlow: '',
    wordMode: 'reveal', textZone: 'center', labelScale: 1, showLabel: false, showFooter: false
  };
  const segments = [{ kind: 'custom', text: 'تجربة سرعة حركة القلم', start: 0, end: duration, wordTimes: [0, .5, 1, 1.5] }];
  const project = { W, H, quality: '2160', silent: true, timeline: { duration }, style, segments };
  if (url) project.media = { kind: 'video', url };
  const info = console.info;
  let stats, blob;
  try {
    console.info = (...args) => {
      if (args[0] === 'توقيت مراحل التصدير بالمللي ثانية') stats = args[1];
      info.apply(console, args);
    };
    blob = await fastExportVideo(project, cfg);
  } finally { console.info = info; }
  if (!blob?.size || stats?.totalFrames !== duration * FPS) throw new Error('التصدير أو قياس الإطارات ما اكتملش');
  const s = stats, ms = key => Math.round(s[key + 'Ms']);
  log(`الإجمالي ${ms('total')} مللي ثانية | ${(s.totalFrames * 1000 / s.totalMs).toFixed(1)} إطار/ث`);
  log(`تجهيز ${ms('setup')} | رسم النص ${ms('overlay')} | خلفية ${ms('background')} | تركيب ${ms('effects')} | انتظار ${ms('queue')} | إرسال ${ms('submit')} | إنهاء ${ms('flush')}`);
  log(`قراءة بديلة بالـ seek ${s.seeks} | إطارات مفقودة ${s.missing} | استرجاع ناجح ${s.recovered} | إعادة استخدام ${s.reused} من ${s.totalFrames}`);
  if (project.qualityNote) log(project.qualityNote);
  if ((url || handwrite) && s.reused) throw new Error('اتعاد استخدام إطارات في مشهد متحرك');
}

export async function benchmarkHand(log, border, video, hand) {
  const cfg = await fastConfig(W, H, true, border);
  if (!cfg || cfg.video.mux !== 'avc') throw new Error('ترميز H.264 بالمقاس ده مش متاح');
  log(`${W} × ${H} | ${FPS} fps | ${cfg.video.config.codec} | ${border ? 'ببرواز' : 'من غير برواز'} | ${video ? 'فيديو مولّد 540 × 960' : 'خلفية ثابتة'}`);
  const url = video ? URL.createObjectURL(await makeBackground()) : null;
  try {
    log('كلمات عادية…');
    await measure(cfg, url, border, false, 'none', log);
    if (hand) {
      log('كتابة بخط اليد من غير قلم…');
      await measure(cfg, url, border, true, 'none', log);
      log('كتابة بخط اليد بالقلم وضله…');
      await measure(cfg, url, border, true, 'reed', log);
    }
    log('القياس خلص. الأوقات بالمللي ثانية وترتيب التشغيل ممكن يأثر على النتيجة.');
  } finally { if (url) URL.revokeObjectURL(url); }
}
