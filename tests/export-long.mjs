import { fastConfig, fastExportVideo } from '../js/fastexport.js';
import { FPS } from '../js/exporter.js';
const $ = s => document.querySelector(s);
const run = $('#run'), stop = $('#stop'), duration = $('#duration'), video = $('video'), bar = $('progress'), status = $('[role=status]');
let url, cancelled;
function clearVideo() {
  video.hidden = true;
  video.removeAttribute('src');
  video.load();
  if (url) URL.revokeObjectURL(url);
  url = null;
}
function wait(event, action) {
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => finish(new Error('انتهت مهلة قراءة الفيديو')),30000);
    const ok = () => finish();
    const fail = () => finish(new Error('تعذّر تشغيل الفيديو'));
    function finish(error) {
      clearTimeout(timer);
      video.removeEventListener(event,ok);
      video.removeEventListener('error',fail);
      error ? reject(error) : resolve();
    }
    video.addEventListener(event,ok);
    video.addEventListener('error',fail);
    try { action(); } catch (error) { finish(error); }
  });
}
stop.onclick = () => { cancelled = true; status.textContent = 'جاري الإيقاف…'; };
run.onclick = async () => {
  run.disabled = duration.disabled = true;
  stop.disabled = false;
  cancelled = false;
  clearVideo();
  bar.value = 0;
  const W = 2160, H = 3840, seconds = Number(duration.value);
  const check = () => { if (cancelled) throw new Error('تم إيقاف التجربة'); };
  try {
    status.textContent = 'بنفحص دعم الجهاز…';
    const cfg = await fastConfig(W,H,true);
    check();
    if (cfg?.video.mux !== 'avc') throw new Error('المتصفح مش بيدعم H.264 بالمقاس ده');
    const segments = Array.from({length:seconds},(_,i) => ({kind:'custom',start:i,end:i+1,text:`الثانية ${i+1}`}));
    const style = {bgType:'gradient',color1:'#142436',color2:'#285e51',dim:0,textSize:74,textColor:'#ffffff',accent:'#ffdb82',textZone:'center',labelScale:1,showLabel:false,showFooter:false};
    const started = performance.now();
    const blob = await fastExportVideo({W,H,silent:true,quality:'2160',segments,style,timeline:{duration:seconds}},cfg,p => {
      check();
      if (p < bar.value || p > 1 || !Number.isFinite(p)) throw new Error('قيمة التقدم غير سليمة');
      bar.value = p;
    },stage => { status.textContent = stage; });
    const elapsed = (performance.now()-started)/1000;
    if (!blob.size || bar.value !== 1) throw new Error('التصدير ما اكتملش');
    status.textContent = 'بنفحص أول الفيديو ونصه وآخره…';
    url = URL.createObjectURL(blob);
    await wait('loadeddata',() => { video.preload = 'auto'; video.src = url; });
    if (video.videoWidth !== W || video.videoHeight !== H || !Number.isFinite(video.duration) || Math.abs(video.duration-seconds) > 1/FPS) throw new Error('المقاس أو المدة مختلفين عن المطلوب');
    for (const t of [seconds/2,seconds-1/FPS,0]) {
      check();
      await wait('seeked',() => { video.currentTime = t; });
      if (video.readyState < 2 || Math.abs(video.currentTime-t)>1/FPS) throw new Error(`تعذّر الوصول للثانية ${t}`);
    }
    check();
    video.hidden = false;
    status.textContent = `نجح فحص المقاس والمدة والتنقل. ${cfg.video.config.codec} | وقت التصدير ${elapsed.toFixed(1)} ثانية | ${(seconds*FPS/elapsed).toFixed(1)} إطار/ث | ${(blob.size/1e6).toFixed(1)} ميجابايت. راجع العدّاد في الفيديو.`;
  } catch (e) { clearVideo(); status.textContent = e.message; }
  finally { run.disabled = duration.disabled = false; stop.disabled = true; }
};
