// ✨ عدّل الخلفية بالكلام (Nano Banana / موديل الصور بتاع Gemini) من جوه البرنامج:
// بتكتب التعديل (أو تختار وصفة)، وتقدر ترسم مربع على الحتة اللي عايزها بس، والبرنامج بيبعت الصورة
// لـ Gemini ويرجّع النسخة المعدّلة. المفتاح هو مفتاح Gemini اللي في الإعدادات (توليد الصور غالبًا محتاج حساب فيه Billing).
import { getSettings, setSettings } from './storage.js';
import { EDIT_RECIPES, BOX_NOTE } from './promptlab.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
export const DEFAULT_IMAGE_MODEL = 'gemini-2.5-flash-image';
const keyOf = () => { const s = getSettings(); return (s.gttsKey || (s.llmProvider === 'gemini' ? s.llmKey : '') || '').trim(); };

async function toB64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function editImage(blob, instruction, model) {
  const k = keyOf();
  if (!k) throw new Error('محتاج مفتاح Gemini في ⚙️ الإعدادات (🔊 صوت Gemini أو ✨ مساعد الكتابة).');
  const res = await fetch(`${API}/${encodeURIComponent(model || DEFAULT_IMAGE_MODEL)}:generateContent?key=${encodeURIComponent(k)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: instruction }, { inline_data: { mime_type: blob.type || 'image/jpeg', data: await toB64(blob) } }] }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = j.error?.message || res.statusText;
    if (res.status === 429 || /quota|billing|free tier/i.test(m)) throw new Error(`المفتاح ده مش مسموحله بتوليد الصور (أو الحصة خلصت) — غالبًا محتاج تفعّل Billing في Google AI Studio. (${m})`);
    if (res.status === 404) throw new Error(`الموديل «${model}» مش موجود للمفتاح ده — جرّب ${DEFAULT_IMAGE_MODEL} أو اسم الموديل الجديد من AI Studio. (${m})`);
    throw new Error(`Gemini ${res.status}: ${m}`);
  }
  const parts = j.candidates?.[0]?.content?.parts || [];
  const img = parts.find(p => p.inlineData || p.inline_data);
  if (!img) throw new Error('مارجعش صورة' + (parts.find(p => p.text)?.text ? `: ${parts.find(p => p.text).text.slice(0, 200)}` : (j.candidates?.[0]?.finishReason ? ` (${j.candidates[0].finishReason})` : '')));
  const d = img.inlineData || img.inline_data;
  const bin = atob(d.data), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: d.mimeType || d.mime_type || 'image/png' });
}

// el: صورة أو فيديو (الفريم الحالي) ← Blob jpeg بحجم معقول
export async function elementToBlob(el, max = 1600) {
  const w0 = el.naturalWidth || el.videoWidth || el.width, h0 = el.naturalHeight || el.videoHeight || el.height;
  const k = Math.min(1, max / Math.max(w0, h0));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w0 * k), height: Math.round(h0 * k) });
  c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// opts: { blob?, current?(): Promise<Blob> (الخلفية الحالية), onUse(blob, name), useLabel, onSave(blob, name) }
export function openNanoEdit({ blob = null, current = null, onUse, onSave, useLabel = '✅ حطها خلفية' }) {
  let cur = blob, box = null, drag = null, imgEl = null, k = 'free', busy = false;
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `<div class="dlg wide">
    <div class="row"><h2 class="grow" style="margin:0">✨ عدّل الخلفية بالكلام (Nano Banana)</h2><button class="btn icon" data-x="close" type="button">✕</button></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><b>الصورة:</b>
      <label class="btn">📂 من جهازك<input type="file" accept="image/*" data-x="file" hidden></label>
      <button class="btn" type="button" data-x="paste">📋 الصق صورة</button>
      <span style="display:inline-flex;gap:4px"><input type="url" data-x="url" placeholder="أو الصق لينك صورة https://…" dir="ltr" size="26"><button class="btn" type="button" data-x="urlGo">🔗 هات</button></span>
      ${current ? '<button class="btn ghost" type="button" data-x="cur">🖼️ الخلفية الحالية</button>' : ''}
      <span class="muted">(أو Ctrl+V في أي حتة هنا)</span></div>
    <p class="hint">اختار وصفة أو اكتب التعديل بكلامك. ولو عايز التعديل في حتة معيّنة بس: <b>اسحب مربع على الصورة</b>. ⚠️ ماتطلبش كتابة آية أو حديث — البرنامج هو اللي بيكتب.</p>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:14px;align-items:start">
      <div><canvas data-x="cv" style="width:100%;border-radius:10px;cursor:crosshair;touch-action:none;background:#0002"></canvas>
        <div class="row" style="gap:6px;margin-top:6px"><button class="btn ghost" data-x="clearBox" type="button">✖ شيل المربع</button><span class="muted" data-x="boxInfo"></span></div></div>
      <div>
        <div class="chips" data-x="recipes" style="display:flex;flex-wrap:wrap;gap:6px">${EDIT_RECIPES.map(r => `<button class="btn ghost" type="button" data-r="${r.k}">${esc(r.name)}</button>`).join('')}</div>
        <label style="display:block;margin-top:8px"><span data-x="l1"></span><input type="text" data-x="a" dir="auto" style="width:100%"></label>
        <label style="display:block;margin-top:6px" data-x="row2"><span data-x="l2"></span><input type="text" data-x="b" dir="auto" style="width:100%"></label>
        <label style="display:block;margin-top:8px">البرومبت اللي هيتبعت (تقدر تعدّله)<textarea data-x="prompt" rows="4" style="width:100%" dir="ltr"></textarea></label>
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><label>الموديل <input type="text" data-x="model" dir="ltr" size="24" title="اسم موديل الصور في Gemini (Nano Banana). لو فيه موديل أحدث في AI Studio اكتب اسمه هنا"></label>
          <button class="btn primary" data-x="go" type="button">✨ عدّل</button><span class="muted" data-x="st"></span></div>
        <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap" data-x="after" hidden>
          <button class="btn primary" data-x="use" type="button">${useLabel}</button>
          ${onSave ? '<button class="btn" data-x="save" type="button">⭐ احفظها في خلفياتي</button>' : ''}
          <button class="btn ghost" data-x="undo" type="button">↩ رجّع الأصلية</button>
        </div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(dlg);
  const q = x => dlg.querySelector(`[data-x=${x}]`);
  q('model').value = getSettings().nanoModel || DEFAULT_IMAGE_MODEL;
  q('model').onchange = () => setSettings({ ...getSettings(), nanoModel: q('model').value.trim() });
  const cv = q('cv'), g = cv.getContext('2d');
  let orig = blob;
  const load = async b => {
    if (!b) { cv.width = 900; cv.height = 1600; g.fillStyle = '#8882'; g.fillRect(0, 0, 900, 1600); g.fillStyle = '#666'; g.font = '48px sans-serif'; g.textAlign = 'center'; g.fillText('حط صورة من فوق ☝️', 450, 800); imgEl = null; return; }
    const url = URL.createObjectURL(b); imgEl = new Image(); imgEl.src = url; await imgEl.decode();
    cv.width = imgEl.naturalWidth; cv.height = imgEl.naturalHeight; draw();
  };
  const draw = () => {
    if (!imgEl) return; g.drawImage(imgEl, 0, 0, cv.width, cv.height);
    if (box) { g.strokeStyle = '#ff2a2a'; g.lineWidth = Math.max(3, cv.width / 220); g.strokeRect(box.x, box.y, box.w, box.h); }
    q('boxInfo').textContent = box ? 'التعديل هيبقى جوه المربع الأحمر بس' : 'من غير مربع = التعديل على الصورة كلها';
  };
  const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height }; };
  cv.onpointerdown = e => { drag = pt(e); box = null; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drag) return; const p = pt(e); box = { x: Math.min(p.x, drag.x), y: Math.min(p.y, drag.y), w: Math.abs(p.x - drag.x), h: Math.abs(p.y - drag.y) }; draw(); };
  cv.onpointerup = () => { drag = null; if (box && (box.w < 8 || box.h < 8)) box = null; draw(); build(); };
  q('clearBox').onclick = () => { box = null; draw(); build(); };
  const build = () => {
    const r = EDIT_RECIPES.find(x => x.k === k);
    q('prompt').value = r.build(q('a').value.trim(), q('b').value.trim()) + (box ? ' ' + BOX_NOTE : '');
  };
  const pick = (kk, reset = true) => {
    k = kk; const r = EDIT_RECIPES.find(x => x.k === k);
    dlg.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', b.dataset.r === k));
    q('l1').textContent = r.f[0]; q('l2').textContent = r.f[1]; q('row2').hidden = !r.f[1];
    if (reset) { q('a').value = ''; q('b').value = ''; q('a').placeholder = r.ph[0]; q('b').placeholder = r.ph[1]; }
    build();
  };
  q('recipes').onclick = e => { const b = e.target.closest('[data-r]'); if (b) pick(b.dataset.r); };
  q('a').oninput = q('b').oninput = build;
  // مصدر الصورة: ملف / لصق / لينك / الخلفية الحالية
  const setSrc = async b => { if (!b || !/^image\//.test(b.type || 'image/')) { q('st').textContent = '❌ ده مش ملف صورة'; return; } cur = orig = b; box = null; await load(b); q('after').hidden = true; build(); q('st').textContent = '✅ الصورة جاهزة — اختار التعديل ودوس «✨ عدّل».'; };
  q('file').onchange = e => e.target.files[0] && setSrc(e.target.files[0]);
  const pasteEv = e => { const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); setSrc(f); } };
  dlg.addEventListener('paste', pasteEv);
  q('paste').onclick = async () => {
    try { for (const it of await navigator.clipboard.read()) { const t = it.types.find(x => x.startsWith('image/')); if (t) { await setSrc(await it.getType(t)); return; } } q('st').textContent = 'مفيش صورة في الحافظة — انسخ صورة الأول (أو دوس Ctrl+V).'; }
    catch { q('st').textContent = 'المتصفح مانع القراءة من الحافظة — دوس Ctrl+V هنا بدل الزرار.'; }
  };
  q('urlGo').onclick = async () => {
    const u = q('url').value.trim(); if (!/^https?:\/\//.test(u)) { q('st').textContent = 'الصق لينك صورة بيبدأ بـ https://'; return; }
    q('st').textContent = '⏳ بيجيب الصورة…';
    try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); const b = await r.blob(); await setSrc(b.type.startsWith('image/') ? b : new Blob([b], { type: 'image/jpeg' })); }
    catch { q('st').textContent = '❌ الموقع ده مانع إن البرنامج يجيب الصورة (أو اللينك مش لصورة مباشرة). نزّلها على جهازك وحطها من «📂 من جهازك»، أو انسخها والصقها.'; }
  };
  if (q('cur')) q('cur').onclick = async () => { try { await setSrc(await current()); } catch (e) { q('st').textContent = '❌ ' + (e.message || e); } };
  q('go').onclick = async () => {
    if (busy) return;
    if (!cur) { q('st').textContent = 'حط صورة الأول ☝️'; return; } const p = q('prompt').value.trim(); if (!p) return;
    busy = true; q('go').disabled = true; const t0 = Date.now();
    const tick = setInterval(() => { q('st').textContent = `⏳ بيعدّل… ${Math.round((Date.now() - t0) / 1000)}ث`; }, 500);
    try {
      // الصورة اللي بتتبعت: بالمربع الأحمر لو فيه (الموديل بيفهم «جوه المربع»)
      const send = box ? await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)) : cur;
      const out = await editImage(send, p, q('model').value.trim());
      cur = out; box = null; await load(cur); build();
      q('after').hidden = false; q('st').textContent = '✅ خلصت — تقدر تعدّل عليها تاني، أو تحطها خلفية.';
    } catch (e) { q('st').textContent = '❌ ' + (e.message || e); }
    finally { clearInterval(tick); busy = false; q('go').disabled = false; }
  };
  q('use').onclick = () => { onUse?.(cur, 'خلفية-معدلة.png'); close(); };
  if (q('save')) q('save').onclick = async () => { await onSave?.(cur, 'خلفية-معدلة.png'); q('st').textContent = '⭐ اتحفظت في خلفياتي.'; };
  q('undo').onclick = async () => { cur = orig; box = null; await load(cur); q('after').hidden = true; build(); };
  const close = () => { dlg.close(); dlg.remove(); };
  q('close').onclick = close;
  dlg.addEventListener('cancel', close);
  pick('free'); load(cur);
  dlg.showModal();
}
