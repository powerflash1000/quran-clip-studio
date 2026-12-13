import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverFrames } from '../js/vframes.js';

function fixture(values, readyState = 2) {
  const video = { readyState }, calls = [];
  const frames = recoverFrames({ next: async () => values.shift() }, video, async (el, t) => calls.push(t));
  return { frames, calls, video };
}

test('three misses trigger one local seek, then sequential decoding resumes', async () => {
  const { frames, calls, video } = fixture(['a', null, null, null, 'b', null]);
  const output = [];
  for (let i = 0; i < 6; i++) output.push(await frames.next(i / 25));
  assert.deepEqual(output, ['a', 'a', 'a', video, 'b', 'b']);
  assert.deepEqual(calls, [0.12]);
  assert.deepEqual(frames.stats, { missing: 4, recovered: 1 });
});

test('failed seeks retain the last frame and stop after three attempts per source', async () => {
  const a = fixture(['last'], 0), b = fixture([]);
  for (let i = 0; i < 25; i++) assert.equal(await a.frames.next(i), 'last');
  assert.deepEqual(a.calls, [3, 6, 9]);
  assert.deepEqual(a.frames.stats, { missing: 24, recovered: 0 });
  assert.equal(await b.frames.next(0), b.video);
  assert.deepEqual(b.calls, [0]);
});

test('isolated misses reset the streak and count towards the total', async () => {
  const { frames, calls } = fixture([1, null, 2, null, 3, null]);
  for (let i = 0; i < 6; i++) assert.equal(await frames.next(i), 1 + Math.floor(i / 2));
  assert.equal(frames.stats.missing, 3);
  assert.deepEqual(calls, []);
});
