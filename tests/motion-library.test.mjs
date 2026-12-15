// 🧰 مكتبة رسم الموشن (kit): كل دالة بترسم من غير أخطاء ومن غير NaN، ثابتة لنفس الوقت،
// ومتاحة فعلًا جوه الصندوق المعزول للمشاهد الجديدة، والمشاهد القديمة (من غير kit) لسه شغالة.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

globalThis.addEventListener ??= () => {};
const { buildKit, SANDBOX } = await import('../js/motion.js');

const rand = n => { let x = (Math.floor(n) + 1) * 2654435761 >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const clamp = x => Math.max(0, Math.min(1, x));
const ease = { clamp, in: x => clamp(x) ** 2, out: x => 1 - (1 - clamp(x)) ** 2, inOut: x => { x = clamp(x); return x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; }, back: x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; } };

// التدرّج بيتسجّل كنص ثابت عشان نقدر نقارن رسمتين ببعض
const GRAD = 'gradient';
function fakeCtx() {
  const log = [];
  const state = { globalAlpha: 1, lineWidth: 1, font: '10px sans-serif', fillStyle: '#000', strokeStyle: '#000' };
  const grad = { addColorStop: (...a) => log.push(['addColorStop', ...a]), toJSON: () => GRAD };
  const special = { createLinearGradient: () => grad, createRadialGradient: () => grad, measureText: s => ({ width: String(s).length * 10 }) };
  const ctx = new Proxy({}, {
    get(_, k) {
      if (typeof k === 'symbol') return undefined;
      if (k in special) return (...a) => { log.push([k, ...a]); return special[k](...a); };
      if (k in state) return state[k];
      return (...a) => { log.push([k, ...a]); };
    },
    set(_, k, v) { state[k] = v; log.push(['set:' + String(k), v === grad ? GRAD : v]); return true; },
  });
  return { ctx, log };
}

const W = 1080, H = 1920;
const info = { dur: 10, p: 0.4, seg: 1, segCount: 3, segP: 0.5, segStarts: [0, 3, 6], text: { x: W * 0.06, y: H * 0.2, w: W * 0.88, h: H * 0.45 } };
const calls = [];
for (const pose of ['walk', 'run', 'stand', 'sit', 'read', 'dua', 'wave']) {
  for (const head of ['hair', 'cap', 'hijab', 'none']) calls.push([`person ${pose} ${head}`, (k, c, t) => k.person(c, W / 2, H * 0.8, H * 0.25, t, { pose, head, facing: -1, robe: head === 'hijab' })]);
}
for (const pose of ['walk', 'sit', 'sleep']) calls.push([`cat ${pose}`, (k, c, t) => k.cat(c, 300, H * 0.85, 200, t, { pose })]);
calls.push(
  ['camel', (k, c, t) => k.camel(c, 500, H * 0.85, 400, t, { facing: 'left' })],
  ['bird', (k, c, t) => k.bird(c, 500, 400, 60, t)],
  ['flock', (k, c, t) => k.flock(c, W, H, t, { n: 9 })],
  ['sky', (k, c) => k.sky(c, W, H, { mid: '#5a3d6b' })],
  ['sun', (k, c) => k.sun(c, W / 2, H * 0.3, 90)],
  ['moon', (k, c) => k.moon(c, W * 0.7, H * 0.15, 70)],
  ['stars', (k, c, t) => k.stars(c, W, H, t)],
  ['clouds', (k, c, t) => k.clouds(c, W, H, t)],
  ['hills', (k, c, t) => k.hills(c, W, H, { t, speed: 40, seed: 4 })],
  ['ground', (k, c) => k.ground(c, W, H, H * 0.85)],
  ['city', (k, c, t) => k.city(c, W, H, { t, speed: 30 })],
  ['mosque', (k, c) => k.mosque(c, W / 2, H * 0.8, 500)],
  ['palm', (k, c, t) => k.palm(c, 200, H * 0.85, 500, t)],
  ['tree', (k, c, t) => k.tree(c, 800, H * 0.85, 400, t)],
  ['rain', (k, c, t) => k.rain(c, W, H, t)],
  ['particles', (k, c, t) => k.particles(c, W, H, t)],
  ['glow', (k, c) => k.glow(c, 300, 300, 200, '#ffcc66', 0.5)],
  ['vignette', (k, c) => k.vignette(c, W, H, 0.5)],
  ['textPanel', (k, c) => k.textPanel(c, info)],
  ['counter', (k, c, t) => k.counter(c, W / 2, 300, 0, 1000, t / 10, { digits: 'ar', suffix: '+' })],
  ['label', (k, c) => k.label(c, 'سبحان', W / 2, 500, { bg: 'rgba(0,0,0,.4)' })],
  ['bar', (k, c, t) => k.bar(c, 100, 600, 800, 40, t / 10)],
  ['ring', (k, c, t) => k.ring(c, W / 2, 900, 150, t / 10)],
  ['barChart', (k, c, t) => k.barChart(c, 100, 1000, 880, 400, [3, 7, 5, -2], t / 10, { labels: ['أ', 'ب', 'ج', 'د'], digits: 'ar' })],
  ['camera', (k, c, t) => k.camera(c, W, H, { zoom: 1 + t * 0.02, x: t * 5 })],
);
const TIMES = [0, 0.37, 1.9, 7.25, 10];

function run(fn, t) {
  const kit = buildKit(rand, ease), { ctx, log } = fakeCtx();
  fn(kit, ctx, t);
  return JSON.stringify(log);
}
function runLog(fn, t) {
  const kit = buildKit(rand, ease), { ctx, log } = fakeCtx();
  fn(kit, ctx, t);
  return log;
}

test('every kit helper draws something with finite numbers only', () => {
  for (const [name, fn] of calls) {
    for (const t of TIMES) {
      const log = runLog(fn, t);
      assert.ok(log.length > 0, `${name} @${t} drew nothing`);
      for (const entry of log) for (const v of entry.slice(1)) {
        if (typeof v === 'number') assert.ok(Number.isFinite(v), `${name} @${t}: ${entry[0]} got ${v}`);
      }
    }
  }
});

test('kit drawing is deterministic for the same time', () => {
  for (const [name, fn] of calls) assert.equal(run(fn, 2.5), run(fn, 2.5), name);
});

test('characters and animals actually move over time', () => {
  for (const [name, fn] of calls.filter(([n]) => /person walk|person run|cat walk|camel|flock/.test(n))) {
    assert.notEqual(run(fn, 0.1), run(fn, 0.3), name);
  }
});

test('numbers: Arabic digits, separators and counter end values', () => {
  const kit = buildKit(rand, ease);
  assert.equal(kit.fmt(12345, { digits: 'ar' }), '١٢٬٣٤٥');
  assert.equal(kit.fmt(1234.5, { decimals: 1 }), '1,234.5');
  assert.equal(kit.fmt(-7), '-7');
  const { ctx } = fakeCtx();
  assert.equal(kit.counter(ctx, 0, 0, 0, 100, 0), 0);
  assert.equal(kit.counter(ctx, 0, 0, 0, 100, 1), 100);
  assert.equal(kit.across(0, { from: -100, to: 1180, speed: 100 }), -100);
  assert.ok(Math.abs(kit.across(5, { from: -100, to: 1180, speed: 100 }) - 400) < 1e-9);
  assert.equal(kit.fade({ seg: 0, segP: 0.5 }, 1), 0);
  assert.equal(kit.fade({ seg: 1, segP: 0.5 }, 1), 1);
});

function sandbox() {
  const script = /<script>([\s\S]*?)<\/script>/.exec(SANDBOX)[1];
  const out = [];
  class OffscreenCanvas {
    constructor(w, h) { this.width = w; this.height = h; this.f = fakeCtx(); }
    getContext() { return this.f.ctx; }
    transferToImageBitmap() { return { bitmap: true }; }
  }
  const ctxObj = { OffscreenCanvas, parent: { postMessage: m => out.push(m) } };
  vm.createContext(ctxObj);
  vm.runInContext(script, ctxObj);
  return { send: data => ctxObj.onmessage({ data }), out };
}

test('the sandbox gives scenes a working kit', () => {
  const sb = sandbox();
  sb.send({ type: 'load', id: 1, code: 'kit.sky(ctx, W, H); kit.hills(ctx, W, H, { t, speed: 20 }); kit.person(ctx, kit.across(t, { from: -100, to: W + 100, speed: 120 }), H * 0.8, H * 0.22, t, { pose: "walk" }); kit.cat(ctx, W * 0.3, H * 0.82, H * 0.1, t); kit.counter(ctx, W / 2, H * 0.12, 0, 100, info.p);' });
  assert.equal(sb.out[0].type, 'loaded');
  assert.equal(sb.out[0].error, undefined);
  for (const [id, t] of [[2, 0], [3, 4.2], [4, 9.9]]) {
    sb.send({ type: 'frame', id, t, W: 270, H: 480, info });
    const m = sb.out.at(-1);
    assert.equal(m.type, 'frame');
    assert.equal(m.error, undefined, String(m.error));
    assert.ok(m.bmp);
  }
});

test('old scenes without kit still work', () => {
  const sb = sandbox();
  sb.send({ type: 'load', id: 1, code: 'ctx.fillStyle = "#123"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = ease.out(info.p) * rand(3);' });
  sb.send({ type: 'frame', id: 2, t: 1, W: 270, H: 480, info });
  assert.equal(sb.out.at(-1).type, 'frame');
  assert.equal(sb.out.at(-1).error, undefined);
});
