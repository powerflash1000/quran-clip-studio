// 🧰 برومبت الموشن بيعرّف الموديل بمكتبة kit وبالعقد الجديد (draw بياخد kit)، والقيود الدينية لسه موجودة.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = { 'qcs:settings': JSON.stringify({ llmProvider: 'anthropic', llmKey: 'test-key', llmModel: 'claude-opus-5-5' }) };
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
let body = null;
const sceneCode = 'kit.sky(ctx, W, H); kit.person(ctx, W / 2, H * 0.8, H * 0.25, t, { pose: "walk" });';
globalThis.fetch = async (url, init) => {
  body = JSON.parse(init.body);
  return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify({ title: 'مشي', idea: 'واحد ماشي', code: sceneCode }) }], stop_reason: 'end_turn' }) };
};
const L = await import('../js/llm.js');

test('motion prompt documents the kit and the new draw signature', async () => {
  const r = await L.generateMotion({ text: 'نص للفهم بس', idea: 'راجل ماشي وقطة قاعدة وعداد' });
  const sys = body.system;
  assert.ok(sys.includes('function draw(ctx, W, H, t, info, rand, ease, kit)'));
  for (const name of ['kit.person', 'kit.cat', 'kit.camel', 'kit.flock', 'kit.sky', 'kit.hills', 'kit.mosque', 'kit.counter', 'kit.barChart', 'kit.textPanel', 'kit.camera', 'kit.across']) {
    assert.ok(sys.includes(name), `missing ${name}`);
  }
  assert.match(sys, /Never write, paraphrase, translate or draw any Quran, hadith or dua text/);
  assert.match(sys, /never depict God, prophets, companions of the Prophet ﷺ or angels/);
  assert.equal(body.output_config.effort, 'high');
  assert.equal(r.code, sceneCode);
});
