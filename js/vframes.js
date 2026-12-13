// إطارات الخلفية بالترتيب. كل طلب بيستهلك توقيت واحد حتى لو الإطار مفقود.
export async function videoFrames(url, requests) {
  const { Input, ALL_FORMATS, BlobSource, CanvasSink } = await import('../vendor/mediabunny/mediabunny.min.mjs');
  const response = await fetch(url);
  if (!response.ok) throw new Error(`video HTTP ${response.status}`);
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(await response.blob()) });
  let it, closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    try { await it?.return?.(); } finally { await input.dispose?.(); }
  }
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error('mediabunny: مش قادر يفك الفيديو ده');
    const dur = Math.max(0.05, await track.computeDuration());
    const start = await track.getFirstTimestamp();
    const times = requests.map(t => start + Math.min(Math.max(0, t % dur), Math.max(0, dur - 0.04)));
    const sink = new CanvasSink(track, { poolSize: 3 });
    let index = 0, restarts = 0;
    const open = () => sink.canvasesAtTimestamps(times.slice(index))[Symbol.asyncIterator]();
    it = open();
    return {
      async next() {
        if (closed || index >= times.length) return null;
        try {
          if (!it && restarts < 3) { restarts++; it = open(); }
          if (!it) return null;
          const r = await it.next();
          if (!r.done) return r.value?.canvas ?? null;
        } catch (error) { console.warn('تعذّر فك إطار الخلفية', error); }
        finally { index++; }
        const previous = it;
        it = null;
        try { await previous?.return?.(); } catch (error) { console.warn(error); }
        return null;
      },
      close,
    };
  } catch (error) {
    try { await close(); } catch (cleanupError) { console.warn(cleanupError); }
    throw error;
  }
}

// عدادات مستقلة لكل خلفية. بنرجع للقراءة المتسلسلة في الطلب التالي مباشرة.
export function recoverFrames(reader, video, seek) {
  let last = null, consecutive = 0, attempts = 0;
  const stats = { missing: 0, recovered: 0 };
  return {
    stats,
    close: () => reader.close(),
    async next(local) {
      const frame = await reader.next();
      if (frame) {
        consecutive = 0;
        return last = frame;
      }
      stats.missing++;
      consecutive++;
      if ((!last || consecutive >= 3) && attempts < 3) {
        attempts++;
        consecutive = 0;
        try {
          await seek(video, local);
          if (video.readyState >= 2 && !video.seeking) {
            stats.recovered++;
            return last = video;
          }
        } catch (error) { console.warn('تعذّر استرجاع إطار الخلفية', error); }
      }
      return last;
    },
  };
}
