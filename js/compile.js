// 📼 فيديو طويل من كذا مقطع (ليوتيوب): بيجمّع مقاطع مختلفة (الريلز اللي صدّرتها) في فيديو واحد —
// مقطع رأسي جوه فيديو أفقي بيتحط في النص وخلفيته نفس الفيديو متغبّش، وبين كل مقطع والتاني كارت بعنوانه،
// وكارت أول (عنوان الفيديو) وكارت آخر (اشترك). بيطلّع فصول يوتيوب جاهزة. مش تكرار لنفس المقطع
// (يوتيوب بيرفض الربح على المحتوى المكرر) — كل جزء مختلف.
// الفك والتشفير بـ Mediabunny (vendor، MPL-2.0)؛ الملف بيتكتب على الهارد على طول (Chrome/Edge على الكمبيوتر).

const FPS = 30, SR = 48000;
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const MB = () => import('../vendor/mediabunny/mediabunny.min.mjs');

export const fmtTime = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); };
// عنوان من اسم الملف: من غير الامتداد والتواريخ والشرط
export const titleFromName = n => String(n || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_\-]+/g, ' ').replace(/\b\d{4}[ -]?\d{2}[ -]?\d{2}\b.*$/, '').replace(/\s+/g, ' ').trim() || 'مقطع';

// مدة ومقاس كل ملف (بسرعة من غير فك)
export async function probe(file) {
  const { Input, ALL_FORMATS, BlobSource } = await MB();
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const v = await input.getPrimaryVideoTrack();
    if (!v) throw new Error('مفيش فيديو في الملف');
    return { secs: await v.computeDuration(), w: v.displayWidth, h: v.displayHeight, decodable: await v.canDecode() };
  } finally { input.dispose?.(); }
}

// الجدول الزمني: [كارت أول] + (مقطع + كارت بين المقاطع)… + [كارت آخر] — والفصول
export function plan(clips, o) {
  const parts = [], chapters = [];
  let t = 0;
  if (o.intro) { parts.push({ kind: 'card', role: 'intro', title: o.title || 'فيديو', sub: o.channel || '', dur: o.introSecs }); t += o.introSecs; } // أول فصل (اسم أول مقطع) بيبدأ من 0:00 ويشمل المقدمة
  clips.forEach((c, i) => {
    const card = o.cards && (i > 0 || !o.intro);
    chapters.push({ t, title: c.title }); // الفصل بيبدأ من كارت المقطع
    if (card) { parts.push({ kind: 'card', role: 'between', title: c.title, sub: `${AR(i + 1)} من ${AR(clips.length)}`, dur: o.cardSecs }); t += o.cardSecs; }
    parts.push({ kind: 'clip', clip: c, dur: c.secs });
    t += c.secs;
  });
  if (o.outro) { parts.push({ kind: 'card', role: 'outro', title: o.outroText || 'لو المقطع عجبك اشترك وفعّل الجرس 🔔', sub: o.channel || '', dur: o.outroSecs }); t += o.outroSecs; }
  // يوتيوب: أول فصل لازم يبدأ من 0:00، وكل فصل ١٠ ثواني على الأقل
  const ch = chapters.filter((c, i, a) => i === 0 || c.t - a[i - 1].t >= 10);
  if (ch.length) ch[0].t = 0;
  return { parts, total: t, chapters: ch, chaptersText: ch.map(c => `${fmtTime(c.t)} ${c.title}`).join('\n') };
}

// ===== الرسم =====
function cover(ctx, src, sw, sh, W, H) { const k = Math.max(W / sw, H / sh); ctx.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k); }
function contain(ctx, src, sw, sh, W, H) { const k = Math.min(W / sw, H / sh); const w = sw * k, h = sh * k; ctx.drawImage(src, (W - w) / 2, (H - h) / 2, w, h); return { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
function wrapText(ctx, text, maxW) {
  const out = []; let line = '';
  for (const w of String(text).split(/\s+/)) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}
function drawCard(ctx, W, H, p, t, o) {
  const u = Math.min(W, H) / 1080;
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, o.c1); g.addColorStop(1, o.c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // نقط نور هادية
  for (let i = 0; i < 40; i++) {
    const x = ((i * 397) % 1000) / 1000 * W, y = ((i * 211 + 97) % 1000) / 1000 * H;
    ctx.globalAlpha = 0.15 + 0.25 * Math.abs(Math.sin(t * 1.3 + i));
    ctx.fillStyle = o.accent; ctx.beginPath(); ctx.arc(x, y, 2.2 * u, 0, Math.PI * 2); ctx.fill();
  }
  const a = Math.min(1, t / 0.5, (p.dur - t) / 0.4);
  ctx.globalAlpha = Math.max(0, a);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18 * u;
  const big = (p.role === 'between' ? 78 : 92) * u;
  ctx.font = `bold ${big}px ${o.font}`;
  const lines = wrapText(ctx, p.title, W * 0.8).slice(0, 3);
  const y0 = H / 2 - (lines.length - 1) * big * 0.65;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * big * 1.3 + (1 - a) * 20 * u));
  // خط دهبي تحت العنوان
  const lw = Math.min(W * 0.35, 520 * u) * Math.min(1, t / 0.8);
  ctx.shadowBlur = 0; ctx.fillStyle = o.accent;
  ctx.fillRect(W / 2 - lw / 2, y0 + lines.length * big * 1.3 - big * 0.45, lw, 4 * u);
  if (p.sub) { ctx.font = `${44 * u}px ${o.font}`; ctx.fillStyle = o.accent; ctx.fillText(p.sub, W / 2, y0 + lines.length * big * 1.3 + 40 * u); }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}

// ===== التصدير =====
// clips: [{file, title, secs}] بالترتيب. o: {W,H,title,channel,intro,cards,outro,…}. writable: FileSystemWritableFileStream أو null (في الذاكرة)
export async function compile(clips, o, writable, onProgress = () => {}, signal = null) {
  const M = await MB();
  const { Output, Mp4OutputFormat, StreamTarget, BufferTarget, CanvasSource, AudioBufferSource, Input, ALL_FORMATS, BlobSource, CanvasSink, QUALITY_HIGH, getFirstEncodableVideoCodec, getFirstEncodableAudioCodec } = M;
  const W = o.W, H = o.H;
  const P = plan(clips, o);
  const vcodec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width: W, height: H });
  const acodec = await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: SR });
  if (!vcodec) throw new Error('المتصفح ده مش بيقدر يعمل فيديو بالمقاس ده — جرّب Chrome أو Edge على الكمبيوتر، أو 720p.');
  const target = writable ? new StreamTarget(writable, { chunked: true }) : new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: writable ? false : 'in-memory' }), target });
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = cv.getContext('2d', { alpha: false });
  const vsrc = new CanvasSource(cv, { codec: vcodec, bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(vsrc, { frameRate: FPS });
  const asrc = acodec ? new AudioBufferSource({ codec: acodec, bitrate: 160e3 }) : null;
  if (asrc) output.addAudioTrack(asrc);
  await output.start();

  const ac = new OfflineAudioContext(2, SR, SR); // للـ createBuffer بس
  const decoder = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR });
  let frame = 0, audioT = 0;
  const totalFrames = Math.round(P.total * FPS);
  const tick = () => { if (signal?.aborted) throw new DOMException('اتلغى', 'AbortError'); onProgress(frame / Math.max(1, totalFrames), frame / FPS); };
  // صوت: بنبعته ثانية ثانية عشان الفيديو والصوت يمشوا مع بعض
  const pushAudio = async (L, R) => {
    if (!asrc) return;
    for (let i = 0; i < L.length; i += SR) {
      const n = Math.min(SR, L.length - i);
      const b = ac.createBuffer(2, n, SR);
      b.copyToChannel(L.subarray(i, i + n), 0); b.copyToChannel(R.subarray(i, i + n), 1);
      await asrc.add(b);
    }
    audioT += L.length / SR;
  };
  const silence = async secs => { const n = Math.round(secs * SR); await pushAudio(new Float32Array(n), new Float32Array(n)); };

  try {
    for (const p of P.parts) {
      const nFrames = Math.round((frame / FPS + p.dur) * FPS) - frame;
      if (p.kind === 'card') {
        await silence(nFrames / FPS);
        for (let k = 0; k < nFrames; k++) { drawCard(ctx, W, H, p, k / FPS, o); await vsrc.add(frame / FPS, 1 / FPS); frame++; if (k % 15 === 0) tick(); }
        continue;
      }
      // مقطع: الصوت كله (بيتظبط على ٤٨ كيلو وستيريو) + الإطارات بالترتيب
      const c = p.clip, secs = nFrames / FPS;
      let L = new Float32Array(Math.round(secs * SR)), R = new Float32Array(L.length);
      try {
        const ab = await decoder.decodeAudioData(await c.file.arrayBuffer());
        const l = ab.getChannelData(0), r = ab.numberOfChannels > 1 ? ab.getChannelData(1) : l;
        L.set(l.subarray(0, L.length)); R.set(r.subarray(0, R.length));
      } catch { /* مقطع من غير صوت */ }
      // تلاشي ناعم في الأول والآخر
      const fade = Math.min(Math.round(0.35 * SR), L.length >> 2);
      for (let i = 0; i < fade; i++) { const k = i / fade; L[i] *= k; R[i] *= k; L[L.length - 1 - i] *= k; R[R.length - 1 - i] *= k; }
      await pushAudio(L, R);
      L = R = null;

      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(c.file) });
      try {
        const track = await input.getPrimaryVideoTrack();
        const start = await track.getFirstTimestamp();
        const vd = Math.max(0.05, await track.computeDuration());
        const times = Array.from({ length: nFrames }, (_, k) => start + Math.min(k / FPS, vd - 0.02));
        const sink = new CanvasSink(track, { poolSize: 2 });
        const sw = track.displayWidth, sh = track.displayHeight;
        const sameShape = Math.abs(sw / sh - W / H) < 0.02;
        // خلفية متغبّشة (نسخة صغيرة بتتكبّر) للمقاطع اللي شكلها مختلف
        const small = Object.assign(document.createElement('canvas'), { width: 64, height: Math.max(8, Math.round(64 * H / W)) });
        const sctx = small.getContext('2d');
        let k = 0;
        for await (const wrapped of sink.canvasesAtTimestamps(times)) {
          const src = wrapped?.canvas;
          if (src) {
            if (sameShape) cover(ctx, src, sw, sh, W, H);
            else {
              cover(sctx, src, sw, sh, small.width, small.height);
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(small, 0, 0, W, H);
              ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
              const r = contain(ctx, src, sw, sh, W, H);
              ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2; ctx.strokeRect(r.x, r.y, r.w, r.h);
            }
          }
          // تلاشي للأسود في أول وآخر نص ثانية
          const tt = k / FPS, edge = Math.min(tt / 0.4, (secs - tt) / 0.4);
          if (edge < 1) { ctx.fillStyle = `rgba(0,0,0,${(1 - Math.max(0, edge)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
          await vsrc.add(frame / FPS, 1 / FPS); frame++; k++;
          if (k % 15 === 0) tick();
          if (k >= nFrames) break;
        }
        // لو الفيديو خلص بدري: نكمّل بآخر إطار
        for (; k < nFrames; k++) { await vsrc.add(frame / FPS, 1 / FPS); frame++; }
      } finally { input.dispose?.(); }
    }
    tick();
    await output.finalize();
    if (writable) { /* StreamTarget بيقفل الملف لوحده بعد finalize */ }
    return { secs: frame / FPS, chapters: P.chaptersText, buffer: writable ? null : target.buffer, vcodec, acodec };
  } catch (e) {
    try { await output.cancel(); } catch { /* */ }
    throw e;
  } finally { decoder.close?.(); }
}
