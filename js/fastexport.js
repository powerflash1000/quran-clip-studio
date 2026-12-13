// تصدير سريع بالـ WebCodecs
import { drawHook } from './hooks.js';
import { Muxer, ArrayBufferTarget, StreamTarget } from '../vendor/mp4-muxer/mp4-muxer.mjs';
import { drawBackground, drawOverlay, ENTER_SECS, textFont, MOTION_LAYER } from './slides.js';
import { PLAYER_CLOCK } from './player.js';
import { drawLight, drawLightLoop, TRANS_SECS, subCardAge, drawSubCard } from './brand.js';
import { kbAmount } from './frame.js';
import { ZONE_SRC, prepareVideoZone } from './zone.js';
import { overlayFrames, FPS } from './exporter.js';
import { SAMPLE_RATE } from './audio.js';
import { bgSchedule, pickBg, loadVideoSource, seekVideo } from './bglist.js';
import { videoFrames, recoverFrames } from './vframes.js';

const AVC_CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.640032', 'avc1.42e028'];

// للاختبار بس: window.__qcsTestCodecs = true بيسمح بـ VP9/Opus (متصفحات من غير H.264)
function testCodecs() {
  return typeof window !== 'undefined' && window.__qcsTestCodecs;
}

// بيرجع إعدادات الترميز المناسبة أو null لو الجهاز مش بيدعم التصدير السريع
// calm = لوحة التلفزيون / Loop: أعلى جودة (الكلام والبرواز لازم يبقوا حادين على شاشة كبيرة) — الحجم مش مشكلة
// 4K محتاج H.264 مستوى 5.1 (avc1.xx0033)، وكارت الشاشة لازم يدعمه — لو مش مدعوم بنرجع لـ VP9 أو بنقول
export async function fastConfig(W, H, silent, calm = false) {
  if (typeof VideoEncoder === 'undefined' || (!silent && typeof AudioEncoder === 'undefined')) return null;
  const short = Math.min(W, H), uhd = short >= 2000;
  // يوتيوب بيعيد ضغط أي فيديو (4K عنده ≈ ١٥–٢٠ ميجابت)، فأعلى من كده مابيبانش — بيكبّر الملف بس
  const bitrate = uhd ? (calm ? 20_000_000 : 25_000_000) : short >= 1080 ? (calm ? 8_000_000 : 6_000_000) : (calm ? 4_000_000 : 3_500_000);
  const candidates = (uhd ? ['avc1.640033', 'avc1.4d0033', 'avc1.640034'] : AVC_CODECS).map(codec => ({ mux: 'avc', codec }));
  if (testCodecs()) candidates.push({ mux: 'vp9', codec: 'vp09.00.40.08' });
  let video = null;
  for (const c of candidates) {
    const config = { codec: c.codec, width: W, height: H, bitrate, framerate: FPS, ...(c.mux === 'avc' ? { avc: { format: 'avc' } } : {}) };
    try {
      const r = await VideoEncoder.isConfigSupported(config);
      if (r.supported) { video = { mux: c.mux, config: r.config }; break; }
    } catch { /* جرّب اللي بعده */ }
  }
  if (!video) return null;
  if (silent) return { video, audio: null };

  const audioCandidates = [{ mux: 'aac', codec: 'mp4a.40.2' }];
  if (testCodecs()) audioCandidates.push({ mux: 'opus', codec: 'opus' });
  for (const a of audioCandidates) {
    const config = { codec: a.codec, sampleRate: SAMPLE_RATE, numberOfChannels: 2, bitrate: 192_000 };
    try {
      const r = await AudioEncoder.isConfigSupported(config);
      if (r.supported) return { video, audio: { mux: a.mux, config: r.config } };
    } catch { /* مش مدعوم */ }
  }
  return null;
}

function newCanvas(W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  return c;
}

// موجة صوتية من عينات الصوت حوالين اللحظة t (شبه showwaves في ffmpeg)
function drawWaveAt(ctx, W, H, timeline, t, color) {
  const n = 1200;
  const center = Math.floor(t * SAMPLE_RATE);
  const start = Math.max(0, center - n / 2);
  const L = timeline.left;
  const y0 = H * (H > W ? 0.86 : 0.93);
  const amp = H * 0.05;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = Math.max(2, W / 400);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const v = L[start + i] || 0;
    const x = (i / (n - 1)) * W;
    const y = y0 + v * amp * 1.6;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

export async function fastExportVideo(project, cfg, onProgress, onStage) {
  const cleanups = [];
  const own = (resource, release = r => r.close()) => {
    cleanups.push(() => release(resource));
    return resource;
  };
  try {
    return await encodeProject(project, cfg, onProgress, onStage, own);
  } finally {
    for (const release of cleanups.reverse()) {
      try { await release(); } catch (error) { console.warn('تعذّر تحرير مورد التصدير', error); }
    }
  }
}

function closeEncoder(encoder) {
  if (encoder.state !== 'closed') encoder.close();
}

async function encodeProject(project, cfg, onProgress, onStage, own) {
  const { segments, timeline, style, media, silent } = project;
  let { W, H } = project;
  if (project.quality === '720' || project.quality === '2160') { const k = Number(project.quality) / Math.min(W, H); W = Math.round(W * k / 2) * 2; H = Math.round(H * k / 2) * 2; }

  onStage?.('تجهيز الخلفية…');
  const totalFrames = Math.ceil(timeline.duration * FPS);
  // 🔁 مدة الدورة = عدد الإطارات بالظبط، فالحركة (Ken Burns / الإضاءة) بترجع لأول إطار بعد آخر إطار
  const D = totalFrames / FPS;
  const motion = style.bgType === 'motion' && !!MOTION_LAYER.prepare;
  const moving = kbAmount(style) > 0 || motion;
  if (motion) MOTION_LAYER.begin?.(segments.map(sg => sg.start ?? 0), D);
  const bg = newCanvas(W, H);
  drawBackground(bg.getContext('2d'), W, H, style, media?.kind === 'image' ? media : null);
  // خلفيات متعددة أو فيديو: بنرسم الخلفية لكل إطار
  const list = motion ? [] : project.mediaList?.length ? project.mediaList : media ? [media] : [];
  const dynamic = list.length > 1 || list.some(m => m.kind === 'video');
  let sched = null, sources = null;
  if (dynamic) {
    sched = bgSchedule(segments, timeline.duration, list.length, style, list.map(m => m.secs));
    // نستنى كل التحميلات عشان لو واحدة فشلت نقدر نقفل الباقي من غير ما نلمس فيديو المعاينة.
    const loaded = await Promise.allSettled(list.map(async m => {
      if (m.kind !== 'video') return m;
      const el = own(await loadVideoSource(m.url), v => {
        if (ZONE_SRC.el === v) ZONE_SRC.el = null;
        v.onloadeddata = v.onerror = null;
        v.removeAttribute('src');
        v.load();
      });
      return { kind: 'video', el, zoneEl: m.el || el };
    }));
    const failure = loaded.find(r => r.status === 'rejected');
    if (failure) throw failure.reason;
    sources = loaded.map(r => r.value);
  }
  const fade = dynamic && style.bgFade !== false ? 0.6 : 0;
  // فيديوهات الخلفية: بنحسب مسبقًا كل الإطارات المطلوبة من كل فيديو بالترتيب، ونفكها بـ Mediabunny.
  // لو فشل (صيغة مش مدعومة مثلًا) بنرجع للطريقة القديمة (seek لكل إطار).
  if (dynamic && sources.some(m => m.kind === 'video') && !globalThis.__noMB) { // __noMB: للاختبار (يقارن بالطريقة القديمة)
    const reqs = sources.map(() => []);
    for (let i = 0; i < totalFrames; i++) {
      const t = i / FPS, p = pickBg(sched, t, fade);
      if (p.prev) reqs[p.prev.k].push(t - p.prev.from);
      reqs[p.cur.k].push(t - p.cur.from);
    }
    await Promise.all(sources.map(async (m, k) => {
      if (m.kind !== 'video' || !reqs[k].length) return;
      try {
        const reader = own(await videoFrames(list[k].url, reqs[k]));
        m.frames = recoverFrames(reader, m.el, seekVideo);
      } catch (e) { console.warn('mediabunny → seek', e); }
    }));
  }
  let clock = { t: 0, dur: D };
  const drawItemAt = async (c, m, local) => {
    if (m.frames) {
      const fr = await m.frames.next(local);
      drawBackground(c, W, H, style, fr ? { kind: 'video', el: fr } : null, clock);
      ZONE_SRC.el = m.zoneEl || m.el;
      return;
    }
    if (m.kind === 'video') await seekVideo(m.el, local);
    drawBackground(c, W, H, style, m, clock);
    if (m.zoneEl) ZONE_SRC.el = m.zoneEl;
  };

  // 📐 مكان الكلام التلقائي: نفس التحليل اللي في المعاينة (كذا فريم على طول الفيديو) — ولازم يكون جاهز قبل أول كارت
  if (style.textZone === 'auto') {
    const vids = (sources || []).filter(m => m.kind === 'video' && m.zoneEl);
    if (vids.length) { onStage?.('تحليل مكان الكلام في الفيديو…'); for (const m of vids) await prepareVideoZone(m.zoneEl, W, H); }
    const first = sources?.[0]?.zoneEl || list[0]?.el; if (first) ZONE_SRC.el = first;
  }
  const frames = overlayFrames(segments, timeline.duration);
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: cfg.video.mux, width: W, height: H, frameRate: FPS },
    audio: cfg.audio ? { codec: cfg.audio.mux, sampleRate: SAMPLE_RATE, numberOfChannels: 2 } : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encodeError = null;
  async function waitForRoom(encoder, limit) {
    while (!encodeError && encoder.encodeQueueSize >= limit) await new Promise(r => setTimeout(r, 1));
    if (encodeError) throw encodeError;
  }
  // 🔁 مقطع Loop: بنحتفظ بالإطارات المترمّزة عشان «النسخة الطويلة» تتعمل منها من غير ترميز تاني
  const keep = style.loop ? { video: [], audio: [] } : null;
  const raw = (list, chunk, meta) => {
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    list.push({ data, type: chunk.type, ts: chunk.timestamp, dur: chunk.duration ?? 0, meta: meta?.decoderConfig ? meta : undefined });
  };
  const venc = own(new VideoEncoder({
    output: (chunk, meta) => { muxer.addVideoChunk(chunk, meta); if (keep) raw(keep.video, chunk, meta); },
    error: e => { encodeError = e; },
  }), closeEncoder);
  venc.configure(cfg.video.config);

  // الصوت
  if (cfg.audio) {
    onStage?.('ترميز الصوت…');
    const aenc = own(new AudioEncoder({
      output: (chunk, meta) => { muxer.addAudioChunk(chunk, meta); if (keep) raw(keep.audio, chunk, meta); },
      error: e => { encodeError = e; },
    }), closeEncoder);
    aenc.configure(cfg.audio.config);
    const total = timeline.left.length;
    const step = 4096;
    for (let off = 0; off < total; off += step) {
      await waitForRoom(aenc, 16);
      const n = Math.min(step, total - off);
      const data = new Float32Array(n * 2);
      data.set(timeline.left.subarray(off, off + n), 0);
      data.set(timeline.right.subarray(off, off + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: SAMPLE_RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(off / SAMPLE_RATE * 1e6), data });
      try { aenc.encode(ad); } finally { ad.close(); }
    }
    await aenc.flush();
    closeEncoder(aenc);
    if (encodeError) throw encodeError;
  }

  // الصورة: خلفية + طبقة النص (صورة لكل تغيير) + موجة اختيارية
  onStage?.('تحويل الفيديو (سريع)…');
  const canvas = newCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const ov = newCanvas(W, H);
  const octx = ov.getContext('2d');
  const frameDur = 1e6 / FPS;
  let fi = -1;
  const waveform = style.waveform && !silent;

  for (let i = 0; i < totalFrames; i++) {
    const t = i / FPS;
    let next = fi;
    while (next + 1 < frames.length && frames[next + 1].from <= t + 1e-6) next++;
    // حركة دخول النص: بنعيد رسم الطبقة كل إطار في أول ENTER_SECS من كل كارت
    const fr = frames[Math.max(0, next)];
    const age = fr && fr.seg.start != null ? t - fr.seg.start : null;
    // + المقدمة/الخاتمة والانتقال بين الكروت بيتحركوا كل إطار
    const animWin = fr?.seg.kind === 'bumper' || (fr?.seg.group?.scroll && style.ayahLayout === 'scroll') ? 9e9 : Math.max(style.textAnim ? ENTER_SECS : 0, style.cardTrans ? TRANS_SECS : 0);
    // ✨ الكلمة المفتاحية بتنوّر وتتنفّس ← الطبقة بتتعاد كل إطار طول الكارت (وبنبعت الوقت حتى مع «الكلمات مع التلاوة»)
    const keyAnim = (!!style.keyGlow || !!style.handwrite || !!style.player || !!style.goldWrite) && !style.hideText && fr && age != null && fr.seg.kind !== 'bumper';
    const entering = (animWin > 0 && fr && fr.count == null && age != null && age >= 0 && age < animWin + 1 / FPS) || keyAnim;
    if (next !== fi || entering) {
      fi = next;
      const f = frames[Math.max(0, fi)];
      octx.clearRect(0, 0, W, H);
      PLAYER_CLOCK.t = t; PLAYER_CLOCK.dur = D;
      if (f) drawOverlay(octx, W, H, f.count == null ? { ...f.seg, age: entering ? age : null } : { ...f.seg, wordCount: f.count, ...(keyAnim ? { age } : {}) }, style);
    }
    clock = { t, dur: D };
    if (motion) await MOTION_LAYER.prepare(t, D, W, H);
    if (!dynamic) {
      if (moving) drawBackground(ctx, W, H, style, media?.kind === 'image' ? media : null, clock);
      else ctx.drawImage(bg, 0, 0);
    } else {
      const p = pickBg(sched, t, fade);
      if (p.prev) await drawItemAt(ctx, sources[p.prev.k], t - p.prev.from);
      ctx.globalAlpha = p.alpha;
      await drawItemAt(ctx, sources[p.cur.k], t - p.cur.from);
      ctx.globalAlpha = 1;
    }
    if (style.light) { if (style.loop) drawLightLoop(ctx, W, H, style, t, D); else drawLight(ctx, W, H, style, t); }
    // 🐜 الهوك تحت الكلام — إلا وقت المقدمة (بتغطي الشاشة كلها ومفيهاش آيات) فبيبقى فوقها
    const hookTop = fr?.seg.kind === 'bumper';
    if (style.hook && !style.loop && !hookTop) drawHook(ctx, W, H, style, t);
    ctx.drawImage(ov, 0, 0);
    if (style.hook && !style.loop && hookTop) drawHook(ctx, W, H, style, t);
    const sa = style.subCard ? subCardAge(style, timeline.duration, t) : null;
    if (sa != null) drawSubCard(ctx, W, H, style, sa, textFont(style));
    if (waveform) drawWaveAt(ctx, W, H, timeline, t, style.accent);

    await waitForRoom(venc, 8);
    const vf = new VideoFrame(canvas, { timestamp: Math.round(i * frameDur), duration: Math.round(frameDur) });
    try { venc.encode(vf, { keyFrame: i % (FPS * 2) === 0 }); } finally { vf.close(); }
    if (encodeError) throw encodeError;
    if (i % 10 === 0) {
      onProgress?.(i / totalFrames);
      await new Promise(r => setTimeout(r, 0));
    }
  }
  await venc.flush();
  closeEncoder(venc);
  if (encodeError) throw encodeError;
  muxer.finalize();
  let missing = 0, recovered = 0;
  for (const source of sources || []) {
    if (!source.frames) continue;
    missing += source.frames.stats.missing;
    recovered += source.frames.stats.recovered;
  }
  if (missing) {
    const warning = `⚠️ تعذّر فك ${missing} إطار من الخلفيات. استرجعنا ${recovered}، راجع حركة الخلفية.`;
    project.qualityNote = [project.qualityNote, warning].filter(Boolean).join('\n');
  }
  lastLoop = keep ? { ...keep, D: Math.round(D * 1e6), W, H, video: keep.video, vmux: cfg.video.mux, amux: cfg.audio?.mux || null } : null;
  onProgress?.(1);
  return new Blob([target.buffer], { type: 'video/mp4' });
}

// ===== ⏩ النسخة الطويلة من مقطع Loop (ساعة / ساعتين للتلفزيون) =====
// بنكرر نفس الإطارات المترمّزة بتوقيت جديد (من غير ترميز تاني): سريع، ونفس الجودة بالظبط.
// الملف بيتكتب على الهارد على طول (مش في الذاكرة) — محتاج Chrome/Edge على الكمبيوتر.
let lastLoop = null;
export const loopReady = () => (lastLoop ? { secs: lastLoop.D / 1e6, W: lastLoop.W, H: lastLoop.H, bytes: [...lastLoop.video, ...lastLoop.audio].reduce((n, c) => n + c.data.byteLength, 0) } : null);

export async function exportLongLoop(totalSecs, writable, onProgress) {
  const L = lastLoop;
  if (!L) throw new Error('صدّر مقطع Loop الأول (فيديو MP4 والـ 🔁 Loop شغال)');
  const reps = Math.max(1, Math.round(totalSecs * 1e6 / L.D));
  let chain = Promise.resolve(), werr = null;
  const target = new StreamTarget({
    onData: (data, position) => {
      const copy = data.slice();
      chain = chain.then(() => writable.write({ type: 'write', position, data: copy })).catch(e => { werr = werr || e; });
    },
    chunked: true,
  });
  const muxer = new Muxer({
    target,
    video: { codec: L.vmux, width: L.W, height: L.H, frameRate: FPS },
    audio: L.amux && L.audio.length ? { codec: L.amux, sampleRate: SAMPLE_RATE, numberOfChannels: 2 } : undefined,
    fastStart: false,
    firstTimestampBehavior: 'offset',
  });
  // الصوت اللي بيعدّي آخر الدورة بيتشال (أقل من ٢٥ مللي ثانية) عشان التوقيت مايتداخلش
  const items = [
    ...L.video.map(c => ({ ...c, v: true })),
    ...(L.amux ? L.audio.filter(c => c.ts + c.dur <= L.D + 1000).map(c => ({ ...c, v: false })) : []),
  ].sort((a, b) => a.ts - b.ts || (a.v ? -1 : 1));
  for (let r = 0; r < reps; r++) {
    const off = r * L.D;
    for (const c of items) {
      if (c.v) muxer.addVideoChunkRaw(c.data, c.type, c.ts + off, c.dur, r === 0 ? c.meta : undefined);
      else muxer.addAudioChunkRaw(c.data, c.type, c.ts + off, c.dur, r === 0 ? c.meta : undefined);
    }
    await chain;
    if (werr) throw werr;
    onProgress?.((r + 1) / reps);
    await new Promise(res => setTimeout(res, 0));
  }
  muxer.finalize();
  await chain;
  if (werr) throw werr;
  await writable.close();
  return { secs: reps * L.D / 1e6, reps };
}
