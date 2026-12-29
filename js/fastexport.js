// تصدير سريع بالـ WebCodecs
import { drawHook } from './hooks.js';
import { Muxer, ArrayBufferTarget, StreamTarget } from '../vendor/mp4-muxer/mp4-muxer.mjs';
import { drawBackground, drawOverlay, ENTER_SECS, textFont, MOTION_LAYER } from './slides.js';
import { PLAYER_CLOCK } from './player.js';
import { drawLight, drawLightLoop, TRANS_SECS, subCardAge, drawSubCard } from './brand.js';
import { kbAmount } from './frame.js';
import { usesDepth, depthMoving, prepareDepth } from './depth3d.js';
import { ZONE_SRC, prepareVideoZone } from './zone.js';
import { overlayFrames, FPS } from './exporter.js';
import { SAMPLE_RATE } from './audio.js';
import { bgSchedule, pickBg, loadVideoSource, seekVideo } from './bglist.js';
import { videoFrames, recoverFrames } from './vframes.js';

// 🪟 لما التاب يبقى في الخلفية: المتصفح بيبطّأ setTimeout لحد مرة في الثانية (وبعد ٥ دقايق مرة في الدقيقة) فالتصدير كان بيبان واقف.
// رسالة على MessageChannel مابتتبطّأش، فبنستخدمها نسيب المتصفح يتنفّس من غير ما نستنى مؤقت.
const chan = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
const queue = [];
if (chan) chan.port1.onmessage = () => queue.shift()?.();
export function yieldNow() {
  if (chan) return new Promise(r => { queue.push(r); chan.port2.postMessage(0); });
  return new Promise(r => setTimeout(r, 0));
}
const breathe = () => (typeof document !== 'undefined' && document.hidden) || !globalThis.scheduler?.yield ? yieldNow() : globalThis.scheduler.yield();

const AVC_CODECS = ['avc1.640028', 'avc1.4d0028', 'avc1.640032', 'avc1.42e028'];

function testCodecs() {
  return typeof window !== 'undefined' && window.__qcsTestCodecs;
}

export async function fastConfig(W, H, silent, calm = false) {
  if (typeof VideoEncoder === 'undefined' || (!silent && typeof AudioEncoder === 'undefined')) return null;
  const short = Math.min(W, H), uhd = short >= 2000;
  const bitrate = uhd ? (calm ? 20_000_000 : 25_000_000) : short >= 1080 ? (calm ? 8_000_000 : 6_000_000) : (calm ? 4_000_000 : 3_500_000);
  const candidates = (uhd ? ['avc1.640033', 'avc1.4d0033', 'avc1.640034'] : AVC_CODECS).map(codec => ({ mux: 'avc', codec }));
  if (testCodecs()) candidates.push({ mux: 'vp9', codec: 'vp09.00.40.08' });
  let video = null;
  // في 4K بنجرّب دعم الترميز العتادي الأول، وبنحتفظ بالاختيار التلقائي لو مش متاح.
  for (const hardware of (uhd ? [true, false] : [false])) {
    for (const c of candidates) {
      if (hardware && c.mux !== 'avc') continue;
      const config = { codec: c.codec, width: W, height: H, bitrate, framerate: FPS, ...(c.mux === 'avc' ? { avc: { format: 'avc' } } : {}) };
      if (hardware) config.hardwareAcceleration = 'prefer-hardware';
      try {
        const r = await VideoEncoder.isConfigSupported(config);
        if (r.supported) { video = { mux: c.mux, config: r.config }; break; }
      } catch { /* جرّب اللي بعده */ }
    }
    if (video) break;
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
  const started = performance.now();
  const stats = { W, H, codec: cfg.video.config.codec, overlayMs: 0, backgroundMs: 0, effectsMs: 0, queueMs: 0, submitMs: 0, reused: 0, seeks: 0 };
  onStage?.('تجهيز الخلفية…');
  const totalFrames = Math.ceil(timeline.duration * FPS);
  const D = totalFrames / FPS;
  const motion = style.bgType === 'motion' && !!MOTION_LAYER.prepare;
  const moving = kbAmount(style) > 0 || motion || depthMoving(style);
  const perCard = segments.some(s => s.st); // كروت ليها شكلها: الخلفية ماتتحفظش
  // 🌀 3D: لازم خريطة العمق تكون جاهزة قبل أول فريم (وإلا الفيديو يطلع من غير 3D)
  if (usesDepth(style) && !motion) {
    const imgs = (project.mediaList?.length ? project.mediaList : media ? [media] : []).filter(m => m.kind === 'image' && m.el);
    if (imgs.length) { onStage?.('🌀 تجهيز العمق للـ 3D…'); for (const m of imgs) { try { await prepareDepth(m.el); } catch (e) { console.warn('depth', e); } } }
  }
  if (motion) MOTION_LAYER.begin?.(segments.map(sg => sg.start ?? 0), D);
  const list = motion ? [] : project.mediaList?.length ? project.mediaList : media ? [media] : [];
  const dynamic = list.length > 1 || list.some(m => m.kind === 'video');
  const bg = !dynamic && !moving ? newCanvas(W, H) : null;
  if (bg) drawBackground(bg.getContext('2d'), W, H, style, media?.kind === 'image' ? media : null);
  else ZONE_SRC.el = media?.kind === 'image' ? media.el : null;
  let sched = null, sources = null;
  if (dynamic) {
    sched = bgSchedule(segments, timeline.duration, list.length, style, list.map(m => m.secs));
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
  if (dynamic && sources.some(m => m.kind === 'video') && !globalThis.__noMB) {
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
    if (m.kind === 'video') { stats.seeks++; await seekVideo(m.el, local); }
    drawBackground(c, W, H, style, m, clock);
    if (m.zoneEl) ZONE_SRC.el = m.zoneEl;
  };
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
    fastStart: 'in-memory', firstTimestampBehavior: 'offset',
  });
  let encodeError = null, wake = null;
  function failed(error) { encodeError = error; wake?.(); }
  async function waitForRoom(encoder, limit) {
    while (!encodeError && encoder.encodeQueueSize >= limit) {
      await new Promise(resolve => {
        const done = () => {
          encoder.removeEventListener('dequeue', done);
          clearTimeout(timer);
          wake = null;
          resolve();
        };
        const timer = setTimeout(done, 100);
        wake = done;
        encoder.addEventListener('dequeue', done);
        if (encoder.encodeQueueSize < limit || encodeError) done();
      });
    }
    if (encodeError) throw encodeError;
  }
  const keep = style.loop ? { video: [], audio: [] } : null;
  const raw = (list, chunk, meta) => {
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    list.push({ data, type: chunk.type, ts: chunk.timestamp, dur: chunk.duration ?? 0, meta: meta?.decoderConfig ? meta : undefined });
  };
  const venc = own(new VideoEncoder({
    output: (chunk, meta) => { muxer.addVideoChunk(chunk, meta); if (keep) raw(keep.video, chunk, meta); },
    error: failed,
  }), closeEncoder);
  venc.configure(cfg.video.config);
  if (cfg.audio) {
    onStage?.('ترميز الصوت…');
    const aenc = own(new AudioEncoder({
      output: (chunk, meta) => { muxer.addAudioChunk(chunk, meta); if (keep) raw(keep.audio, chunk, meta); },
      error: failed,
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
  onStage?.('تحويل الفيديو (سريع)…');
  const canvas = newCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const ov = newCanvas(W, H);
  const octx = ov.getContext('2d');
  const frameDur = 1e6 / FPS;
  let fi = -1;
  const waveform = style.waveform && !silent;
  // بنعيد استخدام صورة الإطار بس لو كل الطبقات ثابتة؛ التوقيت والترميز لكل فريم زي ما هم.
  const cacheable = !!bg && !perCard && !waveform && !style.light && !style.hook && !style.subCard;
  const cache = own({ frame: null }, c => c.frame?.close());
  stats.setupMs = performance.now() - started;
  for (let i = 0; i < totalFrames; i++) {
    const t = i / FPS;
    let next = fi;
    while (next + 1 < frames.length && frames[next + 1].from <= t + 1e-6) next++;
    const fr = frames[Math.max(0, next)];
    const age = fr && fr.seg.start != null ? t - fr.seg.start : null;
    const as = fr?.seg.st ? { ...style, ...fr.seg.st } : style;
    const animWin = fr?.seg.kind === 'bumper' || (fr?.seg.group?.scroll && style.ayahLayout === 'scroll') ? 9e9 : Math.max(as.textAnim ? ENTER_SECS : 0, style.cardTrans ? TRANS_SECS : 0);
    const ls = fr?.seg.st ? { ...style, ...fr.seg.st } : style;
    const keyAnim = (!!ls.keyGlow || !!ls.handwrite || !!ls.player || !!ls.goldWrite) && !style.hideText && fr && age != null && fr.seg.kind !== 'bumper';
    const entering = (animWin > 0 && fr && fr.count == null && age != null && age >= 0 && age < animWin + 1 / FPS) || keyAnim;
    const fs = fr?.seg.st ? { ...style, ...fr.seg.st } : style; // 🧩 شكل الكارت الحالي (الخلفية كمان)
    const redraw = next !== fi || entering;
    const reuse = cacheable && !redraw && cache.frame !== null;
    let mark = performance.now();
    if (redraw) {
      fi = next;
      const f = frames[Math.max(0, fi)];
      octx.clearRect(0, 0, W, H);
      PLAYER_CLOCK.t = t; PLAYER_CLOCK.dur = D;
      if (f) drawOverlay(octx, W, H, f.count == null ? { ...f.seg, age: entering ? age : null } : { ...f.seg, wordCount: f.count, ...(keyAnim ? { age } : {}) }, style);
    }
    stats.overlayMs += performance.now() - mark;
    if (!reuse) {
      cache.frame?.close();
      cache.frame = null;
      mark = performance.now();
      clock = { t, dur: D };
      if (motion) await MOTION_LAYER.prepare(t, D, W, H);
      if (fr?.seg.st && fs.bgType !== style.bgType && fs.bgType !== 'media') drawBackground(ctx, W, H, fs, null, clock); // كارت خلفيته لون/تدرّج
      else if (!dynamic) {
        if (moving || perCard) drawBackground(ctx, W, H, fs, media?.kind === 'image' ? media : null, clock);
        else ctx.drawImage(bg, 0, 0);
      } else {
        const p = pickBg(sched, t, fade);
        if (p.prev) await drawItemAt(ctx, sources[p.prev.k], t - p.prev.from);
        ctx.globalAlpha = p.alpha;
        await drawItemAt(ctx, sources[p.cur.k], t - p.cur.from);
        ctx.globalAlpha = 1;
      }
      stats.backgroundMs += performance.now() - mark;
      mark = performance.now();
      if (fs.light) { if (style.loop) drawLightLoop(ctx, W, H, fs, t, D); else drawLight(ctx, W, H, fs, t); }
      const hookTop = fr?.seg.kind === 'bumper' || !!fr?.seg.hookLead;
      if (style.hook && !style.loop && !hookTop) drawHook(ctx, W, H, style, t);
      ctx.drawImage(ov, 0, 0);
      if (style.hook && !style.loop && hookTop) drawHook(ctx, W, H, style, t);
      const sa = style.subCard ? subCardAge(style, timeline.duration, t) : null;
      if (sa != null) drawSubCard(ctx, W, H, style, sa, textFont(style));
      if (waveform) drawWaveAt(ctx, W, H, timeline, t, style.accent);
      stats.effectsMs += performance.now() - mark;
    } else stats.reused++;
    mark = performance.now();
    await waitForRoom(venc, 8);
    stats.queueMs += performance.now() - mark;
    mark = performance.now();
    const vf = new VideoFrame(reuse ? cache.frame : canvas, { timestamp: Math.round(i * frameDur), duration: Math.round(frameDur) });
    try {
      venc.encode(vf, { keyFrame: i % (FPS * 2) === 0 });
      if (cacheable && !reuse && !entering) cache.frame = vf.clone();
    } finally { vf.close(); }
    stats.submitMs += performance.now() - mark;
    if (encodeError) throw encodeError;
    if (i % 10 === 0) {
      onProgress?.(i / totalFrames);
      await breathe();
    }
  }
  const flushStart = performance.now();
  await venc.flush();
  closeEncoder(venc);
  if (encodeError) throw encodeError;
  muxer.finalize();
  stats.flushMs = performance.now() - flushStart;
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
  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  console.info('توقيت مراحل التصدير بالمللي ثانية', { ...stats, totalFrames, missing, recovered, totalMs: performance.now() - started });
  return blob;
}

// النسخة الطويلة بتكرر الإطارات المترمزة بتوقيت جديد.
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
    audio: L.amux ? { codec: L.amux, sampleRate: SAMPLE_RATE, numberOfChannels: 2 } : undefined,
    fastStart: false,
    firstTimestampBehavior: 'offset',
  });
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
    await breathe();
  }
  muxer.finalize();
  await chain;
  if (werr) throw werr;
  await writable.close();
  return { secs: reps * L.D / 1e6, reps };
}
