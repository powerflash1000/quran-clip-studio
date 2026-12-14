import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Exercise the real MP4 handler and status renderer without encoding media.
const source = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
const handler = source.match(/^async function doExport\(kind\) \{[\s\S]*?^\}/m)?.[0];
const renderer = source.match(/^function status\([^\n]*\) \{[\s\S]*?^\}/m)?.[0];
assert.ok(handler && renderer, 'Could not locate doExport and status in main.js');
const quality = '⚠️ 1080p\n⚠️ تحذير إضافي';
for (const [name, usedFast, hook, loop, qualityNote, expected] of [
  ['fast export without warnings', true, '', false, '', null],
  ['quality notes without hook', false, '', false, quality, null],
  ['slow export with hook and quality notes', false, 'ants', false, quality, /ffmpeg/i],
  ['loop with hook and quality notes', true, 'ants', true, quality, /Loop/i],
  ['hook warning without quality notes', true, 'ants', true, '', /Loop/i],
  ['active hook on fast export', true, 'ants', false, '', null],
]) {
  test(name, async () => {
    const style = { aspect: '9:16', hook, loop };
    const messages = [], timers = [];
    const noop = () => {};
    const statusText = { style: {}, set textContent(value) { messages.push(value); } };
    let warning;
    const statusEl = { classList: { toggle(key, enabled) { if (key === 'error') warning = enabled; } } };
    const barFill = { style: {}, parentElement: {} };
    await runInNewContext(`${renderer}\n${handler}\ndoExport('mp4')`, {
      statusText, statusEl, barFill,
      state: { style }, MAX_VIDEO_SECONDS: 180, SHORTS_SAFE_SECONDS: 60,
      confirmGrades: () => true, stop: noop, setBusy: noop, $: () => ({ checked: false }),
      buildProject: () => ({ style, timeline: { duration: 5 } }),
      exportVideo: project => { Object.assign(project, { usedFast, qualityNote }); return {}; },
      withProject: blob => blob, baseName: () => 'test', fmtDur: () => '0:05',
      download: noop, setLastExport: noop, logExperiment: noop, renderLong: noop,
      showError: error => { throw error; }, setTimeout: (_, delay) => timers.push(delay),
    });
    assert.deepEqual(timers, [], 'Delayed notices can overwrite a later export');
    assert.equal(messages.length, 1);
    assert.equal(statusEl.hidden, false);
    assert.equal(barFill.parentElement.hidden, true);
    assert.equal(warning, Boolean(qualityNote || expected));
    const [ready, ...notes] = messages[0].split('\n');
    assert.match(ready, /الفيديو جاهز/);
    assert.match(ready, /0:05/);
    assert.equal(ready.includes('تصدير سريع'), usedFast);
    const qualityLines = qualityNote ? qualityNote.split('\n') : [];
    assert.deepEqual(notes.slice(0, qualityLines.length), qualityLines);
    assert.equal(notes.length, qualityLines.length + Number(Boolean(expected)));
    if (expected) assert.match(notes.at(-1), expected);
  });
}
