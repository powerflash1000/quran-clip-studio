// اختبار طلب «ولّد موشن»: Claude بمجهود عالي وحد أعلى كبير، والقواعد بتسمح بالناس والحيوانات والأرقام
// ومازالت بتمنع كتابة النص الديني وتصوير الأنبياء والملائكة. والمهام القصيرة (هاشتاجات) فاضلة على low.
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};

const calls = [];
const reply = text => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }) });
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), body: JSON.parse(init.body) });
  const sys = calls.at(-1).body.system || '';
  if (/motion designer/.test(sys)) return reply(JSON.stringify({ title: 'قطة ماشية', idea: 'قطة بتمشي', code: 'ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); /* drawCat */' }));
  return reply(JSON.stringify({ hooks: ['اسمعها للآخر'] }));
};

store.set('qcs:settings', JSON.stringify({ llmProvider: 'anthropic', llmKey: 'test-key', llmModel: 'claude-opus-5-5' }));
const LLM = await import('../js/llm.js');

test('motion asks Claude with high effort and a large output budget', async () => {
  calls.length = 0;
  const r = await LLM.generateMotion({ text: 'نص للتجربة', idea: 'قطة ماشية وراجل قاعد وعداد أرقام' });
  assert.equal(r.title, 'قطة ماشية');
  assert.ok(r.code.length >= 40);
  const body = calls[0].body;
  assert.equal(body.output_config.effort, 'high');
  assert.equal(body.max_tokens, 24000);
  assert.match(body.messages[0].content, /follow it exactly/);
});

test('motion rules allow people, animals and numbers but keep the religious limits', async () => {
  calls.length = 0;
  await LLM.generateMotion({ text: 'نص' });
  const sys = calls[0].body.system;
  assert.match(sys, /people and characters/);
  assert.match(sys, /animals/);
  assert.match(sys, /numbers, counters/);
  assert.match(sys, /fillText\/strokeText are allowed/);
  assert.doesNotMatch(sys, /No people/);
  assert.doesNotMatch(sys, /letters, digits/);
  assert.match(sys, /Never write, paraphrase, translate or draw any Quran, hadith or dua text/);
  assert.match(sys, /never depict God, prophets, companions of the Prophet ﷺ or angels/);
});

test('short writing tasks keep low effort', async () => {
  calls.length = 0;
  const hooks = await LLM.suggestHooks({ summary: 'ملخص' });
  assert.deepEqual(hooks, ['اسمعها للآخر']);
  assert.equal(calls[0].body.output_config.effort, 'low');
  assert.equal(calls[0].body.max_tokens, 4000);
});
