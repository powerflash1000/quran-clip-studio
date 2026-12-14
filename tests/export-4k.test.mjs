import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Exercise the production selection and frame loop without requiring WebCodecs in Node.
const source = await readFile(new URL('../js/fastexport.js', import.meta.url), 'utf8');
const code = new vm.Script(source.replace(/^import .*;$/gm, '').replace(/^export /gm, ''), { filename: 'fastexport.js' });
function studio(support) {
  const calls = [];
  class VideoEncoder {
    static async isConfigSupported(config) {
      calls.push(config);
      return { supported: support(config), config };
    }
  }
  const app = vm.createContext({ VideoEncoder, FPS: 25, SAMPLE_RATE: 48000, performance, Blob, console, scheduler: { yield: async () => {} } });
  code.runInContext(app);
  return { app, calls };
}

test('4K portrait and landscape prefer hardware AVC and preserve dimensions', async () => {
  for (const [w,h] of [[2160,3840],[3840,2160]]) {
    const { app, calls } = studio(() => true);
    const cfg = await app.fastConfig(w,h,true);
    assert.equal(cfg.video.mux, 'avc');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].hardwareAcceleration, 'prefer-hardware');
    assert.equal(calls[0].width, w);
    assert.equal(calls[0].height, h);
  }
});

test('failed hardware probes fall back to automatic AVC at 4K', async () => {
  const { app, calls } = studio(c => {
    if (c.hardwareAcceleration) throw new Error('unsupported');
    return true;
  });
  const cfg = await app.fastConfig(2160,3840,true);
  assert.ok(calls.length > 1);
  assert.equal(cfg.video.config.height,3840);
  assert.equal(cfg.video.config.hardwareAcceleration,undefined);
});

test('unsupported video or missing audio encoder returns no configuration', async () => {
  assert.equal(await studio(() => false).app.fastConfig(2160,3840,true),null);
  assert.equal(await studio(() => true).app.fastConfig(2160,3840,false),null);
});

test('simulated 10-minute silent 4K export preserves timestamps and releases frames', async () => {
  const { app } = studio(() => true);
  const cfg = await app.fastConfig(2160,3840,true);
  let count = 0, live = 0, peak = 0, closed = false, finalized = false, progress = 0;
  let depthPreparations = 0;
  Object.assign(app, {
    // The VM strips imports. Model all depth3d exports used by this static scene.
    usesDepth: () => false,
    depthMoving: () => false,
    prepareDepth() { depthPreparations++; },
    kbAmount: () => 0, overlayFrames: () => [], drawBackground() {},
    document: { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) },
    ArrayBufferTarget: class { buffer = new ArrayBuffer(1); },
    Muxer: class { finalize() { finalized = true; } },
    VideoFrame: class {
      constructor(src, opts) { assert.ok(!src.closed); this.timestamp = opts.timestamp; peak = Math.max(peak,++live); }
      clone() { return new app.VideoFrame(this,this); }
      close() { assert.ok(!this.closed); this.closed = true; live--; }
    },
    VideoEncoder: class {
      encodeQueueSize = 0;
      configure(c) { assert.equal(c.width,2160); assert.equal(c.height,3840); }
      encode(frame,opts) {
        assert.equal(frame.timestamp,count * 40000);
        assert.equal(opts.keyFrame,count % 50 === 0);
        count++;
      }
      async flush() {}
      close() { closed = true; this.state = 'closed'; }
    }
  });
  const project = { W:1080,H:1920,quality:'2160',silent:true,segments:[],style:{},timeline:{duration:600} };
  await app.fastExportVideo(project,cfg,p => { assert.ok(p >= progress && p <= 1); progress = p; });
  assert.equal(depthPreparations,0,'Static background must not trigger depth preparation');
  assert.equal(count,15000);
  assert.equal(progress,1);
  assert.equal(live,0);
  assert.ok(peak <= 2 && closed && finalized);
});
