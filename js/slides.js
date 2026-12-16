import { drawMask, maskPath } from './masks.js';
import { drawGoldWrite } from './goldfx.js';
import { drawPlayer, drawPlushCard, drawKnitFrame, stitchLayer, stitchText } from './player.js';
import { lookLayers, lookVignette, drawBrand, drawBumper, drawCardTrans } from './brand.js';
import { currentZone, ZONE_SRC, SAFE_UI, safeUIOn, textBgLum } from './zone.js';
import { keysFor, tokens as keyTokens, KEY_CATS } from './keywords.js';
import { drawPaper, drawPen, drawInkwell, PAPERS } from './hand.js';
import { frameGeom, artRect, kbAt, kbAmount, drawWall, drawFrameBorder, drawPattern } from './frame.js';
import { usesDepth, drawDepth } from './depth3d.js';
import { velvetOn, drawVelvet, velvetCardLum } from './velvet.js';
import { collageOn, drawCollage, collageCardLum } from './collage.js';

// رسم الشرائح (النص فوق الخلفية) على Canvas.
// نفس الدوال بتتستخدم في المعاينة وفي تصدير الفيديو والصور.

export const ASPECTS = {
  '9:16': { w: 1080, h: 1920, name: 'رأسي 9:16 (ريلز / تيك توك / شورتس)' },
  '1:1': { w: 1080, h: 1080, name: 'مربع 1:1' },
  '16:9': { w: 1920, h: 1080, name: 'أفقي 16:9 (يوتيوب)' },
};

export const QURAN_FONT = 'UthmanicHafs';
export const TEXT_FONT = 'Amiri';

// خطوط الكلام (الأحاديث والأدعية والعناوين) — القرآن بيفضل دايمًا بخط المصحف (حفص)
export const TEXT_FONTS = {
  Amiri: 'أميري (نسخ كلاسيكي)',
  'Aref Ruqaa': 'رقعة',
  'Reem Kufi': 'كوفي',
  'El Messiri': 'المسيري (أنيق)',
  Cairo: 'القاهرة (حديث)',
  Tajawal: 'تجوال (بسيط)',
  Lalezar: 'لاله‌زار (عريض)',
};
export const textFont = style => (style?.textFont && TEXT_FONTS[style.textFont] ? `'${style.textFont}'` : TEXT_FONT);

export async function ensureFonts(style) {
  const tf = textFont(style);
  await Promise.all([
    document.fonts.load(`64px ${QURAN_FONT}`, 'بِسۡمِ'),
    document.fonts.load(`64px ${TEXT_FONT}`, 'حديث'),
    document.fonts.load(`bold 64px ${TEXT_FONT}`, 'حديث'),
    ...(tf !== TEXT_FONT ? [document.fonts.load(`64px ${tf}`, 'حديث'), document.fonts.load(`bold 64px ${tf}`, 'حديث')] : []),
    ...(style?.handwrite ? [document.fonts.load(`64px '${style.handFont || 'Aref Ruqaa'}'`, 'بِسْمِ اللَّهِ')] : []),
  ].map(p => p.catch(() => null)));
}

// ===== تأثيرات الخط =====
export const TEXT_FX = {
  '': 'ظل عادي',
  outline: 'حدود سودا (واضح فوق أي خلفية)',
  glow: 'توهّج بلون التمييز ✨',
  gold: 'ذهبي 🌟',
  neon: 'نيون',
  card: 'كارت شفاف ورا النص',
  band: 'شريط ملوّن ورا النص',
  plush: '🧸 كارت قطيفة/فرو ورا النص (حبر غامق)',
  knit: '🧶 برواز كروشيه ورا النص (حبر غامق)',
  stitch: '🧵 حروف مطرّزة/قطيفة (بروز وشعيرات — حلوة على خلفيات القطيفة)',
};
// 🏷️ شكل الكلمة اللي بتتقال (مع «كلمة كلمة» / «تظليل» / «كلمتين تلاتة» / «كلمة واحدة») — زي ترجمات الريلز
export const WORD_STYLES = {
  '': 'لون التمييز بس (من غير خلفية)',
  redYellow: '🟥 كلمة صفرا على خلفية حمرا',
  yellowBlack: '🟨 كلمة سودا على خلفية صفرا',
  yellowWhite: '🟨 كلمة بيضا على خلفية صفرا',
  whiteBlack: '⬜ كلمة سودا على خلفية بيضا',
  greenWhite: '🟩 كلمة بيضا على خلفية خضرا',
  accentBox: '🎨 خلفية بلون التمييز',
  gold: '✨ كارت دهبي',
  neonBox: '💡 برواز نيون',
  underline: '➖ خط ملوّن تحت الكلمة',
  chips: '🏷️ كل كلمة في كارت أبيض — والحالية صفرا',
  marker: '🖍️ هايلايتر أصفر (ستايل الشرح)',
  circle: '⭕ دايرة بالقلم حوالين الكلمة',
};
const WS_SPEC = {
  redYellow: { bg: '#E5262B', ink: '#FFE14D' },
  yellowBlack: { bg: '#FFD60A', ink: '#111111' },
  yellowWhite: { bg: '#F2B705', ink: '#ffffff', stroke: 'rgba(90,50,0,0.55)' },
  whiteBlack: { bg: '#ffffff', ink: '#111111' },
  greenWhite: { bg: '#16A34A', ink: '#ffffff' },
  gold: { grad: ['#fff1b8', '#e2b443', '#a8741a'], ink: '#2a1800' },
  chips: { bg: '#FFD60A', ink: '#111111', other: { bg: 'rgba(255,255,255,0.93)', ink: '#111111' } },
};
// بيرسم خلفية الكلمة (من x ناحية اليمين لأن الكتابة RTL) وبعدين الكلمة نفسها. بيرجّع false لو مفيش شكل (يرسمها العادي)
function drawWordStyled(ctx, word, x, y, w, size, style, cur) {
  const key = style.wordStyle;
  if (!key || !WORD_STYLES[key]) return false;
  let spec = key === 'accentBox' ? { bg: style.accent, ink: bandInk(style.accent) } : WS_SPEC[key] || {};
  if (!cur) { if (key !== 'chips') return false; spec = spec.other; }
  const padX = size * 0.16, h = size * 1.34, top = y - h / 2, left = x - w - padX, bw = w + padX * 2, r = size * 0.24;
  const sv = { fs: ctx.fillStyle, sc: ctx.shadowColor, sb: ctx.shadowBlur, sy: ctx.shadowOffsetY, ss: ctx.strokeStyle, lw: ctx.lineWidth, P: PAINT };
  ctx.save();
  if (key === 'underline') {
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = style.accent;
    ctx.beginPath(); ctx.roundRect(x - w, y + size * 0.5, w, Math.max(4, size * 0.11), size * 0.06); ctx.fill();
    ctx.restore();
    return false; // الكلمة نفسها بترتسم عادي فوق الخط (بلون التمييز)
  }
  if (key === 'marker' || key === 'circle') {
    // ✍️ زي القلم على الورق: هايلايتر مايل سنة بحواف مش مستقيمة، أو دايرة حمرا مرسومة باليد
    ctx.shadowColor = 'transparent';
    const jit = (i) => { const v = Math.sin((word.length + i) * 91.7 + w) * 43758.5; return (v - Math.floor(v) - 0.5) * size * 0.08; };
    if (key === 'marker') {
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#ffe14d';
      const t0 = y - size * 0.42, t1 = y + size * 0.5, l = x - w - size * 0.12, r = x + size * 0.12;
      ctx.beginPath(); ctx.moveTo(l + jit(1), t0 + jit(2) + size * 0.06); ctx.lineTo(r + jit(3), t0 + jit(4)); ctx.lineTo(r + jit(5) + size * 0.05, t1 + jit(6)); ctx.lineTo(l + jit(7), t1 + jit(8) + size * 0.04); ctx.closePath(); ctx.fill();
      ctx.restore(); PAINT = null; ctx.fillStyle = '#16140f'; fillRtl(ctx, word, x, y);
      PAINT = sv.P; ctx.fillStyle = sv.fs; ctx.shadowColor = sv.sc; ctx.shadowBlur = sv.sb; ctx.shadowOffsetY = sv.sy; ctx.strokeStyle = sv.ss; ctx.lineWidth = sv.lw;
      return true;
    }
    ctx.strokeStyle = '#e0352b'; ctx.lineWidth = Math.max(3, size * 0.07); ctx.lineCap = 'round';
    const cx = x - w / 2, rx = w / 2 + size * 0.28, ry = size * 0.72;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) { const a = -0.5 + i / 36 * (Math.PI * 2 + 0.45); const px = cx + Math.cos(a) * rx * (1 + pass * 0.04) + jit(i + pass * 40) * 0.5, py = y + Math.sin(a) * ry * (1 - pass * 0.06) + jit(i * 2 + pass) * 0.5; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
    }
    ctx.restore();
    return false; // الكلمة نفسها بترتسم عادي جوه الدايرة
  }
  if (key === 'neonBox') {
    ctx.shadowColor = style.accent; ctx.shadowBlur = size * 0.45; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = style.accent; ctx.lineWidth = Math.max(3, size * 0.07);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.roundRect(left, top, bw, h, r); ctx.fill(); ctx.stroke();
    spec = { ink: '#ffffff' };
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = size * 0.18; ctx.shadowOffsetY = size * 0.06;
    if (spec.grad) { const g = ctx.createLinearGradient(0, top, 0, top + h); g.addColorStop(0, spec.grad[0]); g.addColorStop(0.55, spec.grad[1]); g.addColorStop(1, spec.grad[2]); ctx.fillStyle = g; }
    else ctx.fillStyle = spec.bg;
    ctx.beginPath(); ctx.roundRect(left, top, bw, h, r); ctx.fill();
  }
  ctx.restore();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  PAINT = spec.stroke ? { stroke: Math.max(2, size * 0.06), strokeColor: spec.stroke } : null;
  ctx.fillStyle = spec.ink;
  fillRtl(ctx, word, x, y);
  PAINT = sv.P; ctx.fillStyle = sv.fs; ctx.shadowColor = sv.sc; ctx.shadowBlur = sv.sb; ctx.shadowOffsetY = sv.sy; ctx.strokeStyle = sv.ss; ctx.lineWidth = sv.lw;
  return true;
}

// حركة دخول النص في الفيديو (لكل آية/كارت)
export const TEXT_ANIM = {
  '': 'من غير حركة',
  fade: 'ظهور ناعم',
  rise: 'طلوع من تحت',
  zoom: 'تكبير ناعم',
  blur: 'وضوح تدريجي',
};
export const ENTER_SECS = 0.7;
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

// الحدود/التوهج بيترسموا مع كل fillText (حتى الأقواس المتصلحة)
let PAINT = null;
function paint(ctx, t, x, y) {
  if (PAINT?.stroke) {
    const sc = ctx.shadowColor, sb = ctx.shadowBlur;
    ctx.lineJoin = 'round';
    ctx.lineWidth = PAINT.stroke;
    ctx.strokeStyle = PAINT.strokeColor;
    ctx.strokeText(t, x, y);
    if (PAINT.noShadowFill) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; }
    ctx.fillText(t, x, y);
    ctx.shadowColor = sc; ctx.shadowBlur = sb;
    return;
  }
  ctx.fillText(t, x, y);
}

// ===== الخلفية =====
// media: { kind: 'image', el: HTMLImageElement } أو { kind: 'video', el: HTMLVideoElement }
// خلفية ثابتة (صورة/لون/تدرّج) مع لون سينمائي: بنرسمها مرة ونعيد استخدامها (الفيديو بيترسم كل إطار)
const bgCache = new Map();
const elIds = new WeakMap();
let elSeq = 0;
// 🖼️ البرواز والحيطة ثابتين: بيترسموا مرة واحدة في طبقة شفافة من النص، وكل فريم بيتلزقوا جاهزين
// (كانوا بيترسموا من الأول في كل فريم = تصدير أبطأ ١٠ مرات، خصوصًا مع 4K والحركة الهادية)
const frameLayers = new Map();
function frameLayer(W, H, style, fg, A) {
  const key = `${W}x${H}|${fg.kind}|${style.wall || ''}`;
  if (frameLayers.has(key)) return frameLayers.get(key);
  let c = null;
  try { c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : null); } catch { c = null; }
  if (!c) return null;
  const g = c.getContext('2d');
  drawWall(g, W, H, style, fg);
  g.clearRect(A.x, A.y, A.w, A.h);
  drawFrameBorder(g, W, H, style, fg);
  if (frameLayers.size > 6) frameLayers.clear();
  frameLayers.set(key, c);
  return c;
}

// 🎨 موشن بالذكاء الاصطناعي (main.js بيوصّل motion.js هنا): خلفية «motion» بترسم مشهد الكود اللي اتولّد
export const MOTION_LAYER = { draw: null, prepare: null, begin: null };
// 🪶 الماسك بيترسم فوق الخلفية مباشرة (تحت الكلام)
export function drawBackground(ctx, W, H, style, media, clock = null) {
  drawBackgroundBase(ctx, W, H, style, media, clock);
  if (style?.mask) drawMask(ctx, W, H, style);
}
function drawBackgroundBase(ctx, W, H, style, media, clock = null) {
  if (style?.bgType === 'motion' && MOTION_LAYER.draw?.(ctx, W, H, clock)) return;
  // 🧸 مشهد القطيفة: خلفية قماش + كارت منفوخ + زينة (أو فوق خلفيتك لو اخترت «خلفيتي»)
  if (velvetOn(style) && typeof document !== 'undefined') {
    if (style.vBg === 'photo') drawBackgroundBase(ctx, W, H, { ...style, velvet: false }, media, clock);
    drawVelvet(ctx, W, H, style);
    return;
  }
  // 📰 كولاج الشرح: ورق + صورتك مقصوصة + قصاصات + ورقة الكلام + دواير وأسهم
  if (collageOn(style) && typeof document !== 'undefined') {
    ZONE_SRC.el = null;
    drawCollage(ctx, W, H, style, media?.el || null, clock);
    return;
  }
  // 🌀 3D خادع (عمق + خارج الإطار): على خلفية صورة بس، ولو العمق لسه بيتحسب بنرسم العادي
  if (usesDepth(style) && media?.kind === 'image' && media.el && typeof document !== 'undefined' && drawDepth(ctx, W, H, style, media.el, clock)) return;
  ZONE_SRC.el = media?.el || null; // 📐 مكان الكلام التلقائي بيحلل الخلفية دي
  const still = !media || media.kind === 'image';
  // 🖼️ برواز (لوحة) أو حركة Ken Burns: الخلفية بتترسم جوه مساحة اللوحة بس
  const fg = frameGeom(W, H, style);
  const amt = kbAmount(style);
  if (fg || amt) {
    const A = artRect(W, H, style);
    const kb = kbAt(style, clock);
    const layer = fg ? frameLayer(W, H, style, fg, A) : null;
    if (fg && !layer) drawWall(ctx, W, H, style, fg);
    ctx.save();
    ctx.beginPath(); ctx.rect(A.x, A.y, A.w, A.h); ctx.clip();
    const c = still && typeof document !== 'undefined' ? stillCache(Math.round(A.w * (1 + amt)), Math.round(A.h * (1 + amt)), style, media) : null;
    if (c) {
      // الصورة متجهزة أكبر شوية (1 + أقصى زوم)، فالزوم بيبقى قص من صورة حادة مش تكبير مغبّش
      const s = kb ? kb.s : 1, sw = c.width / s, sh = c.height / s;
      const sx = Math.min(c.width - sw, Math.max(0, (c.width - sw) / 2 + (kb ? kb.dx : 0) * c.width));
      const sy = Math.min(c.height - sh, Math.max(0, (c.height - sh) / 2 + (kb ? kb.dy : 0) * c.height));
      ctx.drawImage(c, sx, sy, sw, sh, A.x, A.y, A.w, A.h);
    } else {
      ctx.translate(A.x + A.w / 2, A.y + A.h / 2);
      if (kb) { ctx.scale(kb.s, kb.s); ctx.translate(-kb.dx * A.w, -kb.dy * A.h); }
      ctx.translate(-A.w / 2, -A.h / 2);
      paintBackground(ctx, Math.round(A.w), Math.round(A.h), style, media);
    }
    ctx.restore();
    if (layer) ctx.drawImage(layer, 0, 0);
    else if (fg) drawFrameBorder(ctx, W, H, style, fg);
    return;
  }
  if (still && (style?.look || style?.pattern) && typeof document !== 'undefined') {
    const c = stillCache(W, H, style, media);
    if (c) { ctx.drawImage(c, 0, 0); return; }
  }
  paintBackground(ctx, W, H, style, media);
}

// خلفية ثابتة مرسومة مرة واحدة (بالمقاس المطلوب) — null لو الصورة لسه ماتحمّلتش
function stillCache(W, H, style, media) {
  const el = media?.el;
  if (el && !el.naturalWidth) return null;
  if (el && !elIds.has(el)) elIds.set(el, ++elSeq);
  const key = [W, H, style.look, style.pattern, style.accent, style.bgType, style.paper, style.paperSeed, style.handInkwell, style.inkColor, style.color1, style.color2, el ? elIds.get(el) : 0, el?.naturalWidth || 0].join('|');
  let c = bgCache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = W; c.height = H;
    paintBackground(c.getContext('2d'), W, H, style, media);
    bgCache.set(key, c);
    if (bgCache.size > 6) bgCache.delete(bgCache.keys().next().value);
  }
  return c;
}

function paintBackground(ctx, W, H, style, media) {
  ctx.save();

  if (media && (media.kind === 'image' || media.kind === 'video')) {
    const el = media.el;
    const iw = el.naturalWidth || el.videoWidth || el.width;
    const ih = el.naturalHeight || el.videoHeight || el.height;
    if (iw && ih) {
      const k = Math.max(W / iw, H / ih);
      const dw = iw * k, dh = ih * k;
      ctx.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = style.color1; ctx.fillRect(0, 0, W, H);
    }
  } else if (style.bgType === 'paper' && typeof document !== 'undefined') {
    drawPaper(ctx, W, H, style.paper || 'lined', style.paperSeed || 7);
    if (style.handInkwell) drawInkwell(ctx, W, H, style.inkColor || '#1b1714');
  } else if (style.bgType === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
    g.addColorStop(0, style.color1);
    g.addColorStop(1, style.color2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = style.color1; ctx.fillRect(0, 0, W, H);
  }
  // زخرفة إسلامية خفيفة (على اللون/التدرّج بس — مش فوق الصور)
  if (!media && style?.pattern) drawPattern(ctx, W, H, style);
  // لون سينمائي (من الريلز) على الخلفية بس، مش على الكلام — طبقات تلوين سريعة
  if (style?.look) { lookLayers(ctx, W, H, style.look); lookVignette(ctx, W, H, style.look); }
  ctx.restore();
}

// ===== تقسيم النص على سطور =====
function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const para of String(text).split(/\n+/)) {
    // بنقسم على المسافة العادية بس، عشان المسافة الثابتة (NBSP) تفضل لازقة رقم الآية بآخر كلمة
    const words = para.split(/[ \t]+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width <= maxWidth || !line) line = test;
      else { lines.push(line); line = w; }
    }
    if (line) lines.push(line);
  }
  return lines;
}

// يصغّر الخط لحد ما النص يدخل في المساحة
function fit(ctx, text, font, size, minSize, maxWidth, maxHeight, lineH) {
  let s = size;
  for (;;) {
    ctx.font = font(s);
    const lines = wrap(ctx, text, maxWidth);
    const h = lines.length * s * lineH;
    if (h <= maxHeight || s <= minSize) return { lines, size: s, height: h };
    s = Math.max(minSize, Math.floor(s * 0.92));
  }
}

// أقواس خط أميري بتترسم مقلوبة في النص العربي (القوس اللي في أول «((الحديث))» بيبص لبره) — مشكلة في الخط نفسه.
// الحل: كل قوس بيترسم لوحده بخط حفص (أقواسه سليمة) والكلام بالخط العادي، من اليمين للشمال.
const BR = /([()[\]{}])/;
const MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{' };
const parenFont = ctx => ctx.font.replace(/(\d+(?:\.\d+)?px)\s.*$/, `$1 ${QURAN_FONT}`);
function rtlParts(ctx, text) {
  const base = ctx.font, pf = parenFont(ctx);
  const parts = String(text).split(BR).filter(Boolean).map(t => { const p = t.length === 1 && BR.test(t); ctx.font = p ? pf : base; return { t, p, w: ctx.measureText(t).width }; });
  ctx.font = base;
  return parts;
}
const needsFix = (ctx, text) => BR.test(text) && !ctx.font.includes(QURAN_FONT);
export function measureRtl(ctx, text) {
  return needsFix(ctx, text) ? rtlParts(ctx, text).reduce((a, b) => a + b.w, 0) : ctx.measureText(text).width;
}
export function fillRtl(ctx, text, x, y) {
  if (!needsFix(ctx, text)) return paint(ctx, text, x, y);
  const base = ctx.font, pf = parenFont(ctx), align = ctx.textAlign, parts = rtlParts(ctx, text);
  const total = parts.reduce((a, b) => a + b.w, 0);
  let cur = align === 'center' ? x + total / 2 : align === 'left' || align === 'end' ? x + total : x;
  ctx.textAlign = 'right';
  const dir = ctx.direction;
  // القوس بيترسم معكوس بإيدينا واتجاه ltr، عشان منعتمدش على عكس المتصفح (مش ثابت مع الكاش والأحجام)
  for (const s of parts) {
    ctx.font = s.p ? pf : base;
    ctx.direction = s.p ? 'ltr' : dir;
    paint(ctx, s.p ? MIRROR[s.t] : s.t, cur, y);
    cur -= s.w;
  }
  ctx.font = base; ctx.textAlign = align; ctx.direction = dir;
}

// رسم كلمة بكلمة في أماكنها الثابتة (عشان النص ميتحركش وهو بيظهر)
// shown = عدد الكلمات اللي اتقرت؛ mode: 'reveal' (الباقي مخفي) أو 'highlight' (الباقي باهت والحالية ملوّنة)
function drawWords(ctx, lines, cx, y, size, lineH, shown, mode, style) {
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const space = ctx.measureText(' ').width;
  let idx = 0;
  lines.forEach((line, li) => {
    const words = line.split(' ');
    const widths = words.map(w => measureRtl(ctx, w));
    const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
    let x = cx + total / 2;
    const yy = y + size * lineH * (li + 0.5);
    words.forEach((w, k) => {
      if (idx < shown) {
        ctx.globalAlpha = 1;
        const cur = idx === shown - 1;
        if (!drawWordStyled(ctx, w, x, yy, widths[k], size, style, cur)) {
          ctx.fillStyle = (mode === 'highlight' || style.wordStyle === 'underline') && cur ? style.accent : style.textColor;
          fillRtl(ctx, w, x, yy);
        }
      } else if (mode === 'highlight') {
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = style.textColor;
        fillRtl(ctx, w, x, yy);
      }
      x -= widths[k] + space;
      idx++;
    });
  });
  ctx.globalAlpha = 1;
}

// «الكلمة اللي بتتقال بس»: الشاشة فاضية إلا من الكلمة الحالية (now1) أو مجموعتها من ٢–٣ كلمات (now3).
// الكلام اللي اتقال بيختفي، واللي لسه ماجاش مابيظهرش. بخط أكبر في نص مكان الكلام.
export function liveChunk(all, shown, mode) {
  const cur = Math.max(0, Math.min(all.length - 1, shown - 1));
  if (mode === 'now1') return { a: cur, b: cur, cur };
  const n = all.length, size = 3;
  let a = Math.floor(cur / size) * size, b = Math.min(n - 1, a + size - 1);
  if (n - a === 1 && a >= size) a -= 1; // آخر كلمة لوحدها ← خليها مع اللي قبلها
  return { a, b, cur };
}
function drawLive(ctx, lines, cx, cy, boxW, baseSize, font, shown, mode, style, fx) {
  const all = lines.join(' ').split(' ').filter(Boolean);
  if (!all.length || shown <= 0) return;
  const { a, b, cur } = liveChunk(all, shown, mode);
  // اللي اتقال بس من المجموعة (اللي لسه ماتقالش مش بيظهر) — ومتوسّط
  const ws = all.slice(a, cur + 1);
  ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  // المقاس على المجموعة كلها عشان الخط مايكبرش ويصغر مع كل كلمة
  const full = all.slice(a, b + 1);
  let size = Math.max(baseSize, Math.round(baseSize * (mode === 'now1' ? 2.1 : 1.6)));
  const widthOf = list => { ctx.font = font(size); const sp = ctx.measureText(' ').width; const w = list.map(x => measureRtl(ctx, x)); return { sp, w, total: w.reduce((p, q) => p + q, 0) + sp * Math.max(0, w.length - 1) }; };
  while (widthOf(full).total > boxW * 0.95 && size > baseSize * 0.6) size = Math.floor(size * 0.92);
  const m = widthOf(ws);
  if (style.wordStyle && style.wordStyle !== 'underline') m.total += size * 0.5 * Math.max(0, ws.length - 1);
  if (fx === 'card' || fx === 'band') {
    const ph = size * 0.45, saved = ctx.fillStyle;
    ctx.fillStyle = fx === 'card' ? 'rgba(0,0,0,0.45)' : hexA(style.accent, 0.82);
    ctx.beginPath(); ctx.roundRect(cx - m.total / 2 - ph, cy - size * 0.8, m.total + ph * 2, size * 1.6, size * 0.3); ctx.fill();
    ctx.fillStyle = fx === 'band' ? bandInk(style.accent) : saved;
  }
  const base = ctx.fillStyle;
  let x = cx + m.total / 2;
  ws.forEach((w, k) => {
    const cur = k === ws.length - 1;
    if (!drawWordStyled(ctx, w, x, cy, m.w[k], size, style, cur)) {
      ctx.fillStyle = (mode !== 'now1' && cur && ws.length > 1) || (style.wordStyle === 'underline' && cur) ? style.accent : base;
      fillRtl(ctx, w, x, cy);
    }
    x -= m.w[k] + m.sp + (style.wordStyle && style.wordStyle !== 'underline' ? size * 0.5 : 0);
  });
  ctx.fillStyle = base;
}

// كل الآيات مرة واحدة: كل كلمة عارفة هي من أنهي آية، والآية اللي بتتقري بلون التمييز (والباقي أهدى) لو hi
function drawGroup(ctx, lines, cx, y, size, lineH, grp, style) {
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const owner = grp.texts.flatMap((t, i) => t.split(/[ \t]+/).filter(Boolean).map(() => i));
  const base = ctx.fillStyle, space = ctx.measureText(' ').width;
  let idx = 0;
  lines.forEach((line, li) => {
    const ws = line.split(' ');
    const widths = ws.map(w => measureRtl(ctx, w));
    let x = cx + (widths.reduce((a, b) => a + b, 0) + space * (ws.length - 1)) / 2;
    const yy = y + size * lineH * (li + 0.5);
    ws.forEach((w, k) => {
      const cur = owner[idx] === grp.idx;
      ctx.globalAlpha = grp.hi && !cur ? 0.55 : 1;
      ctx.fillStyle = grp.hi && cur ? style.accent : base;
      fillRtl(ctx, w, x, yy);
      x -= widths[k] + space;
      idx++;
    });
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = base;
}

// ===== ✨ الكلمة المفتاحية: بتنوّر لحظة ما القارئ بيقولها =====
// المنحنى: هادية ← لمعة (٠٫٤ ث) + خط ضوء بيعدّي عليها + كبرة خفيفة ← بتهدى وتفضل منوّرة بنعومة (بتتنفّس).
// وكل معنى ليه لمسة صغيرة حواليه: جمرات للنار، موجة للمية، نجوم صغيرة للسما والليل، شرارات دهب للرحمة والجلال…
const KG_REST = 0.6;
const kgClamp = x => Math.max(0, Math.min(1, x));
const kgEase = x => 1 - Math.pow(1 - kgClamp(x), 3);
const kgRand = n => { let x = (Math.floor(n) + 7) * 2654435761 >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
// a = الثواني من ساعة ما الكلمة اتقالت (null = مش معروف ← منوّرة هادية، عشان تبان في المعاينة والغلاف)
function kgLevel(a) {
  if (a == null) return { L: KG_REST, sweep: -1, pop: 0 };
  if (a < 0) return { L: 0, sweep: -1, pop: 0 };
  let L;
  if (a < 0.4) L = kgEase(a / 0.4);
  else if (a < 1.8) L = 1 - (1 - KG_REST) * kgEase((a - 0.4) / 1.4);
  else L = KG_REST + 0.05 * Math.sin((a - 1.8) * 2.2);
  return { L, sweep: a < 1.05 ? kgClamp((a - 0.05) / 0.95) : -1, pop: a < 0.7 ? Math.sin(Math.PI * kgClamp(a / 0.7)) * 0.075 : 0 };
}
function kgPalette(cat, style) {
  if (style.keyGlow === 'accent') return { core: mixHex(style.accent, '#ffffff', 0.55), glow: style.accent };
  if (style.keyGlow === 'gold') return KEY_CATS.mercy;
  return KEY_CATS[cat] || KEY_CATS.mercy;
}
function mixHex(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
// بيرسم الكلمة منوّرة فوق مكانها (x = حافتها اليمين). token ممكن يكون «كلمة + NBSP + رقم الآية» ← بننوّر الكلمة بس
function drawKeyWord(ctx, token, x, yy, size, cat, a, style, seed) {
  const part = String(token).split(' ')[0];
  const { L, sweep, pop } = kgLevel(a);
  if (L <= 0.01) return;
  const P = kgPalette(cat, style);
  const darkInk = luma(style.textColor) < 0.45; // كلام غامق على خلفية فاتحة: لون غني من غير هالة بيضا
  const pw = measureRtl(ctx, part);
  const mx = x - pw / 2;
  const t = a == null ? 0 : a;
  const saved = PAINT;
  ctx.save();
  ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  if (pop) { ctx.translate(mx, yy); ctx.scale(1 + pop, 1 + pop); ctx.translate(-mx, -yy); }
  // الحروف بتاخد لون المعنى (أقوى في الذروة) عشان خط الضوء الأبيض يبان وهو بيعدّي
  const ink = darkInk ? mixHex(P.glow, '#000000', 0.35) : mixHex(P.core, P.glow, Math.min(0.6, 0.25 + 0.4 * L));
  // ١) هالة النور (لمعة أقوى في الذروة)
  let blur = size * (0.12 + 0.5 * L);
  if (cat === 'fire' && style.keyGlow !== 'gold' && style.keyGlow !== 'accent') blur *= 0.82 + 0.18 * Math.sin(t * 13 + seed) * Math.sin(t * 7.3);
  ctx.globalAlpha *= Math.min(1, 0.35 + L);
  ctx.shadowColor = hexA(P.glow, darkInk ? 0.35 : Math.min(1, 0.55 + 0.45 * L));
  ctx.shadowBlur = darkInk ? size * 0.12 * L : blur;
  ctx.fillStyle = ink;
  fillRtl(ctx, part, x, yy);
  if (!darkInk) {
    // هالة واسعة في الذروة + هالة قريبة دايمًا (النور بيبان «طالع» من الحروف)
    if (L > 0.75) { ctx.shadowBlur = size * (0.6 + 0.6 * (L - 0.75) * 4); ctx.shadowColor = hexA(P.glow, 0.85); fillRtl(ctx, part, x, yy); }
    ctx.shadowBlur = size * 0.22; ctx.shadowColor = hexA(P.glow, 0.95); fillRtl(ctx, part, x, yy);
    ctx.shadowBlur = size * 0.06; ctx.shadowColor = hexA(P.core, 0.9); fillRtl(ctx, part, x, yy);
  }
  // ٢) خط الضوء بيعدّي على الكلمة من اليمين للشمال (اتجاه القراية)
  if (sweep >= 0) {
    PAINT = null;
    const band = Math.max(size * 0.45, pw * 0.28);
    const c = x + band - sweep * (pw + band * 2);
    const g = ctx.createLinearGradient(c + band, 0, c - band, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, darkInk ? hexA(P.glow, 0.9) : 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.shadowBlur = darkInk ? 0 : size * 0.25; ctx.shadowColor = darkInk ? 'transparent' : 'rgba(255,255,255,0.8)';
    ctx.fillStyle = g;
    fillRtl(ctx, part, x, yy);
  }
  ctx.restore();
  PAINT = saved;
  if (a == null || style.keyGlow === 'gold' || style.keyGlow === 'accent' || darkInk) { if (a != null && (style.keyGlow === 'gold' || style.keyGlow === 'accent')) kgSparks(ctx, x, pw, yy, size, P, t, seed, 'mercy'); return; }
  kgSparks(ctx, x, pw, yy, size, P, t, seed, cat);
}
// اللمسة الصغيرة حوالين الكلمة حسب معناها (خفيفة — مش بتغطي على الكلام)
function kgSparks(ctx, x, pw, yy, size, P, t, seed, cat) {
  ctx.save();
  ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  const left = x - pw, base = ctx.globalAlpha;
  if (cat === 'fire') {
    // جمرات بتطلع لفوق وتنطفي
    for (let i = 0; i < 7; i++) {
      const life = 1.6, ph = (t + kgRand(seed * 13 + i) * life) % life, k = ph / life;
      if (t < kgRand(seed * 13 + i) * 0.6) continue;
      const ex = left + kgRand(seed * 31 + i) * pw + Math.sin(t * 3 + i) * size * 0.06;
      const ey = yy - size * 0.35 - k * size * 0.9;
      ctx.globalAlpha = base * (1 - k) * 0.9;
      ctx.fillStyle = k < 0.4 ? '#ffd27a' : '#ff6a1f';
      ctx.shadowColor = '#ff4d12'; ctx.shadowBlur = size * 0.15;
      ctx.beginPath(); ctx.arc(ex, ey, size * (0.035 - 0.02 * k), 0, Math.PI * 2); ctx.fill();
    }
  } else if (cat === 'water') {
    // موجة رفيعة بتجري تحت الكلمة
    const k = kgClamp(t / 0.6);
    ctx.globalAlpha = base * 0.75 * k;
    ctx.strokeStyle = P.glow; ctx.lineWidth = Math.max(1.5, size * 0.035); ctx.lineCap = 'round';
    ctx.shadowColor = P.glow; ctx.shadowBlur = size * 0.2;
    ctx.beginPath();
    const y0 = yy + size * 0.62, amp = size * 0.05, n = 28;
    for (let i = 0; i <= n; i++) { const u = i / n, px = x - u * pw * k; const py = y0 + Math.sin(u * Math.PI * 4 - t * 5) * amp * Math.sin(Math.PI * u); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
  } else if (cat === 'light') {
    // أشعة ناعمة من ورا الكلمة
    const k = kgLevel(t).L;
    ctx.globalCompositeOperation = 'lighter';
    const r = Math.max(pw, size) * 0.9;
    const g = ctx.createRadialGradient(x - pw / 2, yy, 0, x - pw / 2, yy, r);
    g.addColorStop(0, `rgba(220,240,255,${0.3 * k})`); g.addColorStop(0.5, `rgba(180,220,255,${0.12 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.globalAlpha = base;
    ctx.beginPath(); ctx.ellipse(x - pw / 2, yy, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    // أشعة رفيعة بتلف ببطء
    ctx.globalCompositeOperation = 'lighter';
    const cxr = x - pw / 2;
    for (let i = 0; i < 10; i++) {
      const ang = i / 10 * Math.PI * 2 + t * 0.25, len = r * (1.1 + 0.35 * Math.sin(i * 1.7 + t));
      const lg = ctx.createLinearGradient(cxr, yy, cxr + Math.cos(ang) * len, yy + Math.sin(ang) * len * 0.6);
      lg.addColorStop(0, `rgba(230,245,255,${0.16 * k})`); lg.addColorStop(1, 'rgba(230,245,255,0)');
      ctx.strokeStyle = lg; ctx.lineWidth = Math.max(1, size * 0.03);
      ctx.beginPath(); ctx.moveTo(cxr + Math.cos(ang) * pw * 0.3, yy + Math.sin(ang) * size * 0.2); ctx.lineTo(cxr + Math.cos(ang) * len, yy + Math.sin(ang) * len * 0.6); ctx.stroke();
    }
  } else {
    // نجوم صغيرة بتلمع (سما/ليل) أو شرارات دهب (رحمة/جلال/قلب/زرع) — بتظهر في الذروة وتختفي
    const n = cat === 'sky' ? 6 : 5, life = cat === 'sky' ? 99 : 1.6;
    if (t > life) { ctx.restore(); return; }
    for (let i = 0; i < n; i++) {
      const d = kgRand(seed * 17 + i) * 0.5, tw = t - d;
      if (tw < 0) continue;
      const a = cat === 'sky' ? kgClamp(tw / 0.4) * (0.55 + 0.45 * Math.sin(tw * 3 + i * 2)) : Math.sin(Math.PI * kgClamp(tw / (life - d)));
      const sx = left - size * 0.15 + kgRand(seed * 29 + i) * (pw + size * 0.3);
      const sy = yy + (kgRand(seed * 41 + i) - 0.5) * size * 1.5;
      const r = size * (0.08 + 0.08 * kgRand(seed * 53 + i)) * (0.6 + 0.4 * a);
      ctx.globalAlpha = base * a * 0.95;
      ctx.fillStyle = P.core; ctx.shadowColor = P.glow; ctx.shadowBlur = size * 0.18;
      ctx.beginPath(); // نجمة رباعية
      ctx.moveTo(sx, sy - r); ctx.quadraticCurveTo(sx, sy, sx + r, sy); ctx.quadraticCurveTo(sx, sy, sx, sy + r);
      ctx.quadraticCurveTo(sx, sy, sx - r, sy); ctx.quadraticCurveTo(sx, sy, sx, sy - r); ctx.fill();
    }
  }
  ctx.restore();
}
// توقيت كل كلمة (بالثواني من أول الكارت): من التلاوة لو موجود، وإلا تقسيم تقريبي على الحروف
const kgTimesMemo = new Map();
function kgTimes(seg, text) {
  if (seg.wordTimes?.length && text === seg.text) return seg.wordTimes;
  const dur = seg.end != null && seg.start != null ? seg.end - seg.start : (seg.silence || 3);
  const key = text + '|' + dur.toFixed(2);
  let r = kgTimesMemo.get(key);
  if (!r) {
    const ws = keyTokens(text), wt = ws.map(w => w.replace(/[ً-ٰٟ]/g, '').length + 1.5), tot = wt.reduce((a, b) => a + b, 0);
    let acc = 0; r = ws.map((_, i) => { const v = acc / tot * dur * 0.94; acc += wt[i]; return v; });
    if (kgTimesMemo.size > 300) kgTimesMemo.clear();
    kgTimesMemo.set(key, r);
  }
  return r;
}
// خريطة: رقم الكلمة في النص المرسوم ← {c, a}. texts = نصوص الآيات بالترتيب (آية واحدة أو مجموعة)،
// cur = رقم الآية اللي بتتقال: اللي قبلها منوّرة هادية، واللي بعدها لسه
function keyMap(seg, texts, cur, style) {
  const map = new Map();
  if (!style.keyGlow || style.hideText) return map;
  let off = 0;
  texts.forEach((tx, j) => {
    const keys = keysFor(tx);
    if (keys.length) {
      const times = j === cur ? kgTimes(seg, tx) : null;
      for (const k of keys) {
        let a;
        if (j < cur) a = 9; // خلصت ← منوّرة هادية
        else if (j > cur) a = -1;
        else a = seg.age == null ? null : seg.age - (times[k.w] ?? 0);
        map.set(off + k.w, { c: k.c, a, seed: off + k.w + 1 });
      }
    }
    off += keyTokens(tx).length;
  });
  return map;
}
// بيعدّي على سطر ويرسم الكلمات المفتاحية اللي فيه فوق مكانها — بيرجّع رقم أول كلمة في السطر اللي بعده
function glowLine(ctx, line, cx, yy, size, idx0, map, style, visible = Infinity) {
  const ws = line.split(' ');
  if (!map.size) return idx0 + ws.length;
  const space = ctx.measureText(' ').width;
  const widths = ws.map(w => measureRtl(ctx, w));
  let x = cx + (widths.reduce((a, b) => a + b, 0) + space * (ws.length - 1)) / 2;
  ws.forEach((w, k) => {
    const g = idx0 + k, key = map.get(g);
    if (key && g < visible) drawKeyWord(ctx, w, x, yy, size, key.c, key.a, style, key.seed);
    x -= widths[k] + space;
  });
  return idx0 + ws.length;
}
function glowLines(ctx, lines, cx, y, size, lineH, map, style, visible) {
  if (!map.size) return;
  let idx = 0;
  lines.forEach((ln, li) => { idx = glowLine(ctx, ln, cx, y + size * lineH * (li + 0.5), size, idx, map, style, visible); });
}

// ===== ✍️ الكتابة بخط اليد: كل كلمة بتنكشف من اليمين للشمال في وقت نطقها، والقلم على حافة الحبر =====
const HAND_CALM = { on: false };
const calmMemo = new Map();
function calmTimes(text, dur) {
  const key = text + '|' + dur.toFixed(2);
  if (calmMemo.has(key)) return calmMemo.get(key);
  const ws = keyTokens(text), wt = ws.map(w => w.replace(/[\u064B-\u0670\u06D6-\u06ED]/g, '').length + 0.6), tot = wt.reduce((a, b) => a + b, 0) || 1;
  let acc = 0; const r = ws.map((_, i) => { const v = 0.15 + acc / tot * (dur * 0.92 - 0.15); acc += wt[i]; return v; });
  if (calmMemo.size > 200) calmMemo.clear();
  calmMemo.set(key, r);
  return r;
}
function handReveal(seg, texts, cur) {
  // رقم الكلمة في النص المرسوم ← نسبة المكتوب منها (0..1)
  const out = [];
  let off = 0;
  texts.forEach((tx, j) => {
    const n = keyTokens(tx).length;
    if (j < cur) for (let k = 0; k < n; k++) out[off + k] = 1;
    else if (j > cur) for (let k = 0; k < n; k++) out[off + k] = 0;
    else {
      const dur = seg.end != null && seg.start != null ? seg.end - seg.start : (seg.silence || 3);
      // ✍️ سرعة القلم: «مع الصوت» = كل كلمة وقت ما بتتقال (والقلم بياخد كل الوقت لحد الكلمة اللي بعدها، مش بيجري)،
      // «هادية» = القلم بيكتب بسرعة ثابتة على مدة الكارت كلها (حسب عدد الحروف) من غير ما يجري ورا سرعة الكلام
      const calm = HAND_CALM.on;
      const times = calm ? calmTimes(tx, dur) : kgTimes(seg, tx);
      for (let k = 0; k < n; k++) {
        if (seg.age == null) { out[off + k] = 1; continue; }
        const next = times[k + 1] ?? dur * 0.97;
        const t0 = (times[k] ?? 0) - (calm ? 0 : 0.08), t1 = calm ? next : Math.max(t0 + 0.35, Math.min(next - 0.02, t0 + 2.4));
        out[off + k] = Math.max(0, Math.min(1, (seg.age - t0) / (t1 - t0)));
      }
    }
    off += n;
  });
  return out;
}
function drawHand(ctx, lines, cx, y, size, lineH, seg, grp, style) {
  const ink = style.inkColor || '#1b1714';
  HAND_CALM.on = style.handPace === 'calm';
  const rev = grp && !grp.scroll ? handReveal(seg, grp.texts, grp.idx) : handReveal(seg, [seg.text], 0);
  ctx.save();
  ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  // الحبر بيشرب في الورقة شوية
  ctx.shadowColor = hexA(ink.startsWith('#') ? ink : '#1b1714', 0.35); ctx.shadowBlur = Math.max(0.8, size * 0.015); ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  const space = ctx.measureText(' ').width;
  let idx = 0, pen = null;
  lines.forEach((line, li) => {
    const ws = line.split(' ');
    const widths = ws.map(w => measureRtl(ctx, w));
    let x = cx + (widths.reduce((a, b) => a + b, 0) + space * (ws.length - 1)) / 2;
    const yy = y + size * lineH * (li + 0.5);
    ws.forEach((w, k) => {
      const r = rev[idx] ?? 1;
      if (r >= 1) fillRtl(ctx, w, x, yy);
      else if (r > 0) {
        const edge = x - widths[k] * r;
        ctx.save(); ctx.beginPath(); ctx.rect(edge - 1, yy - size * 1.6, x - edge + size * 0.4, size * 3.2); ctx.clip();
        fillRtl(ctx, w, x, yy); ctx.restore();
        // السن بيتحرك فوق وتحت مع الحروف
        pen = { x: edge, y: yy + size * (0.12 + 0.16 * Math.sin(r * 23 + idx)) };
      }
      x -= widths[k] + space; idx++;
    });
  });
  ctx.restore();
  if (pen) drawPen(ctx, pen.x, pen.y, size, style.pen || 'reed', ink, seg.age || 0);
}

// 📜 عمود الآيات بيطلع لفوق: «خط القراءة» ثابت (٤٠٪ من المساحة) والكلام بيعدّي عليه بسرعة التلاوة —
// اللي خلص بيطلع لفوق ويبهت، واللي جاي بيطلع من تحت. الآية الحالية بلون الكلام كامل والباقي باهت.
const scrollCache = new WeakMap();
function drawScroll(ctx, grp, seg, o) {
  const { cx, top, bottom, boxW, lineH, unit, font, style } = o;
  const area = bottom - top;
  let size = o.size;
  ctx.font = font(size);
  const key = `${size}|${Math.round(boxW)}|${ctx.font}`;
  let lay = scrollCache.get(grp);
  if (!lay || lay.key !== key) {
    // لو أطول آية أطول من نص المساحة، نصغّر الخط شوية
    for (;;) {
      ctx.font = font(size);
      const blocks = grp.texts.map(t => wrap(ctx, t, boxW));
      const maxH = Math.max(...blocks.map(b => b.length)) * size * lineH;
      if (maxH <= area * 0.55 || size <= o.minSize) {
        const gap = size * 0.7;
        let y = 0;
        const pos = blocks.map(b => { const h = b.length * size * lineH, r = { y, h, lines: b }; y += h + gap; return r; });
        lay = { key: `${o.size}|${Math.round(boxW)}|${font(o.size)}`, size, pos };
        break;
      }
      size = Math.max(o.minSize, Math.floor(size * 0.92));
    }
    scrollCache.set(grp, lay);
  }
  size = lay.size;
  const i = Math.max(0, Math.min(lay.pos.length - 1, grp.idx));
  const dur = seg.end != null && seg.start != null ? Math.max(0.3, seg.end - seg.start) : 0;
  const p = dur && seg.age != null ? Math.max(0, Math.min(1, seg.age / dur)) : 0;
  const cur = lay.pos[i];
  const anchor = top + area * 0.4;
  const off = anchor - (cur.y + cur.h * p); // نقطة القراءة على خط القراءة
  const fade = area * 0.16;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, top, ctx.canvas.width, area); ctx.clip();
  ctx.font = font(size);
  // نفس «شكل الكلام» (textFx) بتاع الوضع العادي: لون الكلام، تحديد، توهج، نيون، ذهبي، كارت/شريط ورا الآية الحالية
  const fx = style.textFx || '';
  const box = lay.pos[i];
  if (fx === 'card' || fx === 'band') {
    const ph = 26 * unit, by = off + box.y - ph, bh = box.h + ph * 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30 * unit; ctx.shadowOffsetY = 0;
    ctx.fillStyle = fx === 'card' ? 'rgba(0,0,0,0.45)' : hexA(style.accent, 0.82);
    ctx.beginPath();
    if (fx === 'card') ctx.roundRect(cx - boxW / 2 - 30 * unit, by, boxW + 60 * unit, bh, 36 * unit); else ctx.rect(0, by, ctx.canvas.width, bh);
    ctx.fill();
    ctx.restore();
  }
  const ink = fx === 'band' ? bandInk(style.accent) : fx === 'neon' ? '#ffffff' : style.textColor;
  if (fx === 'outline') PAINT = { stroke: Math.max(3, size * 0.09), strokeColor: 'rgba(0,0,0,0.9)' };
  if (fx === 'glow') { ctx.shadowColor = style.accent; ctx.shadowBlur = 34 * unit; ctx.shadowOffsetY = 0; }
  if (fx === 'neon') { ctx.shadowColor = style.accent; ctx.shadowBlur = 26 * unit; ctx.shadowOffsetY = 0; PAINT = { stroke: Math.max(2, size * 0.05), strokeColor: style.accent, noShadowFill: false }; }
  if (fx === 'gold') PAINT = { stroke: Math.max(2, size * 0.035), strokeColor: 'rgba(60,35,0,0.85)' };
  const kmap = keyMap(seg, grp.texts, i, style);
  let tok0 = 0;
  try {
    lay.pos.forEach((b, k) => {
      const y0 = off + b.y;
      const blockStart = tok0;
      tok0 += keyTokens(grp.texts[k]).length;
      if (y0 > bottom || y0 + b.h < top) return;
      let lineTok = blockStart;
      b.lines.forEach((ln, li) => {
        const yy = y0 + size * lineH * (li + 0.5);
        const myTok = lineTok;
        lineTok += ln.split(' ').length;
        const edge = Math.min(1, (yy - top) / fade, (bottom - yy) / fade);
        if (edge <= 0) return;
        const glowAfter = () => { if (kmap.size) glowLine(ctx, ln, cx, yy, size, myTok, kmap, style); };
        // الكارت/الشريط ورا الآية الحالية بس، فالباقي بلون الكلام العادي
        const onBand = fx === 'band' && k === i;
        ctx.globalAlpha = Math.max(0, edge) * (k === i ? 1 : 0.5);
        if (fx === 'gold') {
          const g = ctx.createLinearGradient(0, yy - size * 0.6, 0, yy + size * 0.6);
          g.addColorStop(0, '#fff4c2'); g.addColorStop(0.5, '#e7c25a'); g.addColorStop(1, '#a8781e');
          ctx.fillStyle = g;
        } else ctx.fillStyle = fx === 'band' && !onBand ? style.textColor : ink;
        // «شكل الكلمة اللي بتتقال» (كلمة صفرا على أحمر، برواز نيون، …) بيتطبق على سطور الآية الحالية
        if (k === i && style.wordStyle) {
          ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
          const w = measureRtl(ctx, ln);
          if (drawWordStyled(ctx, ln, cx + w / 2, yy, w, size, style, true)) return;
          if (style.wordStyle === 'underline') ctx.fillStyle = style.accent;
        }
        drawLines(ctx, [ln], cx, yy - size * lineH / 2, size, lineH, 'rtl');
        glowAfter();
      });
    });
  } finally { PAINT = null; }
  ctx.restore();
}

function drawLines(ctx, lines, x, y, size, lineH, dir) {
  ctx.direction = dir;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => (dir === 'rtl' ? fillRtl : paint)(ctx, l, x, y + size * lineH * (i + 0.5)));
}

// ===== 📿 عدّاد الذكر =====
// c: { n: عدد المرات, viz: 'beads'|'wheel', wheel?: { labels, idx } } — rep: المرة الحالية (من ١)
const AR_NUM = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
function drawCounter(ctx, box, c, rep, style, unit, TF) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 10 * unit; ctx.shadowOffsetY = 0;
  const y0 = box.y0 + (c.viz === 'wheel' ? 10 : 70) * unit; // مكان للشرّابة تحت العنوان
  const cx = (box.x0 + box.x1) / 2, cy = (y0 + box.y1) / 2;
  const R = Math.max(40 * unit, Math.min(box.x1 - box.x0, box.y1 - y0) / 2 - 8 * unit);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
  if (c.viz === 'wheel' && c.wheel) drawWheel(ctx, cx, cy, R, c, rep, style, unit, TF);
  else drawBeads(ctx, cx, cy, R, c, rep, style, unit, TF);
  ctx.restore();
}

// سبحة: خرز في دايرة — اللي اتقال بلون التمييز، والحالية أكبر ومنوّرة. فوق: «الإمام» والشرّابة
function drawBeads(ctx, cx, cy, R, c, rep, style, unit, TF) {
  const n = c.n, ring = n <= 33 ? n : 33;            // العدد الكبير (١٠٠): سبحة ٣٣ بتلف أكتر من مرة
  const done = n <= 33 ? rep : ((rep - 1) % 33) + 1;
  const rr = R * 0.86;
  const bead = Math.min(R * 0.16, Math.PI * rr / ring * 0.82);
  // الخيط
  ctx.strokeStyle = hexA(style.textColor, 0.35); ctx.lineWidth = Math.max(1.5, 2.5 * unit);
  ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
  // الإمام والشرّابة فوق
  const ty = cy - rr;
  ctx.fillStyle = style.accent;
  ctx.beginPath(); ctx.ellipse(cx, ty, bead * 0.75, bead * 1.15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hexA(style.accent, 0.8); ctx.lineWidth = Math.max(1, 1.6 * unit);
  for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(cx, ty - bead); ctx.lineTo(cx + k * bead * 0.22, ty - bead * 1.9); ctx.stroke(); }
  // الخرز (مع عقارب الساعة من فوق، سايبين مكان الإمام)
  const gap = (bead * 2.4) / rr, span = Math.PI * 2 - gap;
  for (let i = 0; i < ring; i++) {
    const ang = -Math.PI / 2 + gap / 2 + span * (i + 0.5) / ring;
    const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr;
    const isCur = i === done - 1, isDone = i < done;
    const r = isCur ? bead * 1.25 : bead;
    if (isCur) { ctx.save(); ctx.shadowColor = style.accent; ctx.shadowBlur = 24 * unit; }
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    if (isDone) { g.addColorStop(0, '#fff6d6'); g.addColorStop(0.5, style.accent); g.addColorStop(1, darkenHex(style.accent, 0.45)); }
    else { g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0.12)'); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (isCur) ctx.restore();
  }
  // العدّاد في النص
  ctx.fillStyle = style.textColor;
  ctx.font = `bold ${Math.round(R * 0.5)}px ${TF}`;
  ctx.fillText(AR_NUM(rep), cx, cy - R * 0.06);
  ctx.fillStyle = hexA(style.textColor, 0.75);
  ctx.font = `${Math.round(R * 0.15)}px ${TF}`;
  ctx.fillText(`من ${AR_NUM(n)}`, cx, cy + R * 0.32);
}

// ===== 🎡 عجلة الأذكار (تصميم ساعة فاخرة) =====
// ثيمات الألوان: القرص، الإطار المعدني، الكلام، اللون المميّز
export const WHEEL_THEMES = {
  gold: { name: 'دهبي على أسود فخم', disc: ['#2a2418', '#0d0b07'], rim: ['#6b4a0c', '#f8e3a0', '#c99a2e', '#fff4cc', '#8a6212'], ink: '#f4ead2', dim: 'rgba(244,234,210,0.42)', acc: '#f2c75c', glow: 'rgba(242,199,92,0.65)', hub: ['#fff4cc', '#c99a2e', '#5e4108'] },
  ivory: { name: 'عاجي ودهبي (فاتح)', disc: ['#fffaf0', '#e9dfcb'], rim: ['#8a6212', '#f8e3a0', '#c99a2e', '#fff4cc', '#7a560f'], ink: '#3a2c16', dim: 'rgba(58,44,22,0.38)', acc: '#b07c12', glow: 'rgba(176,124,18,0.45)', hub: ['#fff4cc', '#c99a2e', '#5e4108'] },
  emerald: { name: 'أخضر زمردي ودهبي', disc: ['#0f4a3a', '#06231b'], rim: ['#6b4a0c', '#f8e3a0', '#c99a2e', '#fff4cc', '#8a6212'], ink: '#eaf5ef', dim: 'rgba(234,245,239,0.4)', acc: '#f2c75c', glow: 'rgba(242,199,92,0.6)', hub: ['#fff4cc', '#c99a2e', '#5e4108'] },
  navy: { name: 'كحلي ليلي وفضي', disc: ['#16264a', '#070d1e'], rim: ['#55606f', '#f2f5f9', '#9aa6b5', '#ffffff', '#4b5563'], ink: '#eef2fa', dim: 'rgba(238,242,250,0.4)', acc: '#9fd3ff', glow: 'rgba(120,190,255,0.65)', hub: ['#ffffff', '#9aa6b5', '#3b4250'] },
  glass: { name: '🫧 إزاز شفاف غامق + دهبي (المنظر يبان)', alpha: 0.32, disc: ['#1c1c1c', '#000000'], rim: ['#6b4a0c', '#f8e3a0', '#c99a2e', '#fff4cc', '#8a6212'], ink: '#ffffff', dim: 'rgba(255,255,255,0.6)', acc: '#f6d47a', glow: 'rgba(246,212,122,0.7)', hub: ['#fff4cc', '#c99a2e', '#5e4108'] },
  glassLight: { name: '🫧 إزاز شفاف فاتح + دهبي', alpha: 0.4, disc: ['#ffffff', '#efefef'], rim: ['#8a6212', '#f8e3a0', '#c99a2e', '#fff4cc', '#7a560f'], ink: '#2b2116', dim: 'rgba(43,33,22,0.55)', acc: '#9a6a0c', glow: 'rgba(154,106,12,0.5)', hub: ['#fff4cc', '#c99a2e', '#5e4108'] },
  glassWhite: { name: '🫧 إزاز شفاف بإطار أبيض (مودرن)', alpha: 0.28, disc: ['#2a3540', '#0e151c'], rim: ['#c9d2db', '#ffffff', '#e6ebf0', '#ffffff', '#b8c2cc'], ink: '#ffffff', dim: 'rgba(255,255,255,0.65)', acc: '#ffffff', glow: 'rgba(255,255,255,0.8)', hub: ['#ffffff', '#e6ebf0', '#9aa6b5'] },
  rose: { name: 'روز جولد ناعم', disc: ['#fbefe9', '#efd7cc'], rim: ['#7a4a3a', '#f6d2c2', '#c98b74', '#fff0e8', '#8a5442'], ink: '#4a2a22', dim: 'rgba(74,42,34,0.38)', acc: '#b9654b', glow: 'rgba(185,101,75,0.45)', hub: ['#fff0e8', '#c98b74', '#6a3a2c'] },
};
const metal = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; };
function star8(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = rot + k * Math.PI / 8, rr = k % 2 ? r * 0.72 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}
function drawWheel(ctx, cx, cy, R, c, rep, style, unit, TF) {
  let T = WHEEL_THEMES[style.countTheme] || WHEEL_THEMES.gold;
  // لون الكتابة من اختيارك (لو محدد)، وشفافية القرص (المنظر الطبيعي يبان من وراه)
  if (style.countInk) T = { ...T, ink: style.countInk, dim: hexA(style.countInk, 0.55), acc: style.countAcc || T.acc };
  const alpha = Math.max(0.1, Math.min(1, Number(style.countAlpha) > 0 ? Number(style.countAlpha) : (T.alpha ?? 1)));
  const glassy = alpha < 0.7;
  const { labels, idx } = c.wheel, m = labels.length, n = c.n;
  const step = Math.PI * 2 / m, a0 = -Math.PI / 2;
  // حافة العجلة: metal = إطار معدني، thin = خط رفيع، none = من غير حافة (العجلة بتدوب في المنظر)
  const rim = style.countRim || 'none';
  const bez = R * (rim === 'metal' ? 0.07 : 0.025), Rd = R - bez; // عرض الحافة ونص قطر القرص
  const rIn = Rd * 0.42;                        // الدايرة اللي في النص
  ctx.save();
  // ضل العجلة كلها
  if (rim === 'metal') {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = R * 0.12; ctx.shadowOffsetY = R * 0.03;
    ctx.fillStyle = metal(ctx, cx - R, cy - R, cx + R, cy + R, T.rim);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.arc(cx, cy, R - bez, 0, Math.PI * 2, true); ctx.fill();
    ctx.shadowColor = 'transparent';
    // حافة لامعة جوه الإطار
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, R * 0.006);
    ctx.beginPath(); ctx.arc(cx, cy, R - bez * 0.35, 0, Math.PI * 2); ctx.stroke();
  } else if (rim === 'thin') {
    ctx.strokeStyle = T.dim; ctx.lineWidth = Math.max(1, R * 0.006);
    ctx.beginPath(); ctx.arc(cx, cy, Rd, 0, Math.PI * 2); ctx.stroke();
  }
  // تقدّم الفيديو كله على الإطار (قوس منوّر)
  if (m > 1) {
    ctx.save();
    ctx.strokeStyle = T.acc; ctx.lineWidth = Math.max(bez * 0.32, R * 0.012); ctx.lineCap = 'round';
    ctx.shadowColor = T.glow; ctx.shadowBlur = R * 0.04;
    ctx.beginPath(); ctx.arc(cx, cy, R - bez * 0.55, a0, a0 + Math.PI * 2 * ((idx + rep / Math.max(1, n)) / m)); ctx.stroke();
    ctx.restore();
  }
  // القرص
  const dg = ctx.createRadialGradient(cx - Rd * 0.25, cy - Rd * 0.3, Rd * 0.05, cx, cy, Rd);
  if (rim === 'none') {
    // من غير حافة: القرص بيتلاشى بنعومة في المنظر عند الطرف
    dg.addColorStop(0, hexA(T.disc[0], alpha)); dg.addColorStop(0.78, hexA(T.disc[1], alpha)); dg.addColorStop(1, hexA(T.disc[1], 0));
  } else { dg.addColorStop(0, T.disc[0]); dg.addColorStop(1, T.disc[1]); }
  ctx.save(); ctx.globalAlpha = rim === 'none' ? 1 : alpha;
  ctx.fillStyle = dg;
  ctx.beginPath(); ctx.arc(cx, cy, Rd, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // لمعة الإزاز (خط نور مايل من فوق)
  if (glassy) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, Rd, 0, Math.PI * 2); ctx.clip();
    const sh = ctx.createLinearGradient(cx - Rd, cy - Rd, cx + Rd * 0.2, cy + Rd * 0.4);
    sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(0.45, 'rgba(255,255,255,0.05)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.fillRect(cx - Rd, cy - Rd, Rd * 2, Rd * 2);
    ctx.restore();
  }
  // ظل داخلي خفيف تحت الإطار
  const ig = ctx.createRadialGradient(cx, cy, Rd * 0.85, cx, cy, Rd);
  ig.addColorStop(0, 'rgba(0,0,0,0)'); ig.addColorStop(1, `rgba(0,0,0,${glassy ? 0.12 : 0.28})`);
  if (rim !== 'none') { ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(cx, cy, Rd, 0, Math.PI * 2); ctx.fill(); }
  // زخرفة نجوم خفيفة في الخلفية
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, Rd, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = T.dim; ctx.globalAlpha = 0.18; ctx.lineWidth = Math.max(1, R * 0.003);
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; star8(ctx, cx + Math.cos(a) * Rd * 0.97, cy + Math.sin(a) * Rd * 0.97, Rd * 0.09, a); ctx.stroke(); }
  ctx.restore();
  // علامات الدقايق (رفيعة) وفواصل الأذكار (أوضح)
  ctx.strokeStyle = T.dim; ctx.lineCap = 'round';
  for (let k = 0; k < 120; k++) {
    const a = k * Math.PI / 60, l = k % 10 ? Rd * 0.025 : Rd * 0.045;
    ctx.lineWidth = Math.max(1, R * (k % 10 ? 0.003 : 0.006));
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (Rd - Rd * 0.015), cy + Math.sin(a) * (Rd - Rd * 0.015)); ctx.lineTo(cx + Math.cos(a) * (Rd - l), cy + Math.sin(a) * (Rd - l)); ctx.stroke();
  }
  // القطاع الحالي منوّر
  ctx.save();
  const sg = ctx.createRadialGradient(cx, cy, rIn, cx, cy, Rd);
  sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, T.glow);
  ctx.fillStyle = sg; ctx.globalAlpha = 0.55;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, Rd * 0.94, a0 + (idx - 0.5) * step, a0 + (idx + 0.5) * step); ctx.closePath(); ctx.fill();
  ctx.restore();
  // أسماء الأذكار
  const fs = Math.max(9 * unit, Math.min(Rd * 0.07, (Math.PI * 2 * Rd * 0.66 / m) * 0.62));
  const rLab = (rIn + Rd * 0.9) / 2, maxL = Rd * 0.9 - rIn - Rd * 0.06;
  for (let i = 0; i < m; i++) {
    const ang = a0 + i * step, cur = i === idx;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(ang);
    // فاصل رفيع بين القطاعات
    ctx.strokeStyle = T.dim; ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(1, R * 0.002);
    ctx.rotate(step / 2); ctx.beginPath(); ctx.moveTo(rIn + Rd * 0.03, 0); ctx.lineTo(Rd * 0.93, 0); ctx.stroke(); ctx.rotate(-step / 2);
    ctx.globalAlpha = 1;
    ctx.translate(rLab, 0);
    if (Math.cos(ang) < -0.01) ctx.rotate(Math.PI);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
    ctx.font = `${cur ? 'bold ' : ''}${Math.round(fs * (cur ? 1.18 : 1))}px ${TF}`;
    if (cur) { ctx.shadowColor = T.glow; ctx.shadowBlur = fs * 0.9; }
    else if (glassy) { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = fs * 0.35; } // الكلام يتقري فوق المنظر
    ctx.fillStyle = cur ? T.acc : i < idx ? T.dim : T.ink;
    fitText(ctx, labels[i], 0, 0, maxL);
    ctx.restore();
  }
  // الإبرة: مدبّبة ومنوّرة
  const a = a0 + idx * step;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(a);
  ctx.shadowColor = T.glow; ctx.shadowBlur = R * 0.05;
  ctx.fillStyle = metal(ctx, 0, -R * 0.02, 0, R * 0.02, T.hub);
  // سهم قصير من حافة الميناء بيشاور على الذكر (مايغطيش الكلام)
  ctx.beginPath(); ctx.moveTo(rIn * 0.95, -R * 0.03); ctx.lineTo(rIn + Rd * 0.07, 0); ctx.lineTo(rIn * 0.95, R * 0.03); ctx.closePath(); ctx.fill();
  // ونقطة منوّرة على الإطار عند الذكر الحالي
  ctx.beginPath(); ctx.arc(Rd * 0.965, 0, R * 0.018, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // الدايرة اللي في النص (زي ميناء الساعة) + حلقة مرات الذكر
  const hg = ctx.createRadialGradient(cx - rIn * 0.3, cy - rIn * 0.35, rIn * 0.1, cx, cy, rIn);
  hg.addColorStop(0, T.disc[0]); hg.addColorStop(1, T.disc[1]);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = R * 0.05;
  ctx.globalAlpha = Math.min(1, alpha + 0.3);
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, rIn, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rim === 'metal' ? metal(ctx, cx - rIn, cy - rIn, cx + rIn, cy + rIn, T.rim) : T.dim; ctx.lineWidth = rim === 'metal' ? Math.max(2, R * 0.014) : Math.max(1, R * 0.006);
  ctx.beginPath(); ctx.arc(cx, cy, rIn, 0, Math.PI * 2); ctx.stroke();
  // حلقة المرات: قطع بعدد المرات (لحد ٣٣)، أو قوس متصل للعدد الكبير
  const rr = rIn * 0.86, lw = Math.max(3, rIn * 0.07);
  ctx.lineCap = 'round';
  if (n > 1 && n <= 33) {
    const gap = Math.min(0.12, Math.PI / n * 0.35), seg = Math.PI * 2 / n;
    for (let k = 0; k < n; k++) {
      ctx.save();
      ctx.strokeStyle = k < rep ? T.acc : T.dim; ctx.lineWidth = lw * (k === rep - 1 ? 1.25 : 1);
      if (k === rep - 1) { ctx.shadowColor = T.glow; ctx.shadowBlur = lw * 2; }
      ctx.globalAlpha = k < rep ? 1 : 0.35;
      ctx.beginPath(); ctx.arc(cx, cy, rr, a0 + k * seg + gap / 2, a0 + (k + 1) * seg - gap / 2); ctx.stroke();
      ctx.restore();
    }
  } else if (n > 33) {
    ctx.strokeStyle = T.dim; ctx.globalAlpha = 0.35; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.save(); ctx.strokeStyle = T.acc; ctx.shadowColor = T.glow; ctx.shadowBlur = lw * 2;
    ctx.beginPath(); ctx.arc(cx, cy, rr, a0, a0 + Math.PI * 2 * rep / n); ctx.stroke(); ctx.restore();
  }
  // الأرقام في النص
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
  ctx.fillStyle = T.ink;
  ctx.font = `bold ${Math.round(rIn * (n > 1 ? 0.5 : 0.42))}px ${TF}`;
  if (n > 1) {
    ctx.save(); ctx.shadowColor = T.glow; ctx.shadowBlur = rIn * 0.15;
    ctx.fillText(AR_NUM(rep), cx, cy - rIn * 0.08); ctx.restore();
    ctx.fillStyle = T.dim; ctx.font = `${Math.round(rIn * 0.15)}px ${TF}`;
    ctx.fillText(`من ${AR_NUM(n)}`, cx, cy + rIn * 0.33);
  } else {
    ctx.fillText('✓', cx, cy - rIn * 0.06);
  }
  // رقم الذكر من كام (فوق الرقم)
  ctx.fillStyle = T.acc; ctx.font = `${Math.round(rIn * 0.13)}px ${TF}`;
  ctx.fillText(`الذكر ${AR_NUM(idx + 1)} من ${AR_NUM(m)}`, cx, cy - rIn * 0.52);
  // جوهرة صغيرة فوق العجلة (مكان البداية) — مع الإطار المعدني بس
  if (rim === 'metal') ctx.fillStyle = metal(ctx, cx, cy - R - R * 0.03, cx, cy - R + R * 0.06, T.hub);
  if (rim === 'metal') { ctx.beginPath(); ctx.moveTo(cx, cy - R + bez * 0.9); ctx.lineTo(cx - R * 0.035, cy - R - R * 0.02); ctx.lineTo(cx + R * 0.035, cy - R - R * 0.02); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
// نص في عرض معيّن (بيصغر لو أطول)
function fitText(ctx, t, x, y, maxW) {
  const w = measureRtl(ctx, t);
  if (w > maxW) { ctx.save(); ctx.translate(x, y); ctx.scale(maxW / w, maxW / w); fillRtl(ctx, t, 0, 0); ctx.restore(); }
  else fillRtl(ctx, t, x, y);
}
const darkenHex = (h, k) => { const [r, g, b] = hexRgb(h); return `rgb(${[r, g, b].map(v => Math.round(v * (1 - k))).join(',')})`; };

// ===== طبقة النص (شفافة، بتتحط فوق الخلفية) =====
// seg: { kind: 'ayah'|'basmala'|'hadith'|'title', text, sub, label, footer, gradeLabel }
// ===== 📄 ورقة الكتابة =====
function sheetRect(R, style) {
  const portrait = R.h > R.w;
  const w = R.w * (portrait ? 0.84 : 0.6);
  const h = R.h * Math.max(0.25, Math.min(0.75, (Number(style.handSheetSize) || (portrait ? 46 : 72)) / 100));
  return { x: R.x + (R.w - w) / 2, y: R.y + R.h * (portrait ? 0.47 : 0.5) - h / 2, w, h };
}
function drawSheet(ctx, b, style, unit) {
  const W = Math.max(8, Math.round(b.w)), H = Math.max(8, Math.round(b.h));
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.rotate(-0.012); ctx.translate(-b.w / 2, -b.h / 2);
  // ظل الورقة على الخلفية
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 34 * unit; ctx.shadowOffsetY = 12 * unit; ctx.shadowOffsetX = 4 * unit;
  ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, b.w, b.h);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  if (typeof document !== 'undefined') drawPaperInto(ctx, W, H, b.w, b.h, style);
  // إضاءة خفيفة: الورقة مش مفرودة تمامًا
  const g = ctx.createLinearGradient(0, 0, b.w, b.h);
  g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,40,20,0.12)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, b.w, b.h);
  // شريطين لزق شفافين فوق
  for (const [x, a] of [[b.w * 0.14, -0.35], [b.w * 0.86, 0.32]]) {
    ctx.save(); ctx.translate(x, 2 * unit); ctx.rotate(a);
    ctx.fillStyle = 'rgba(236,226,200,0.72)'; ctx.fillRect(-48 * unit, -14 * unit, 96 * unit, 28 * unit);
    ctx.strokeStyle = 'rgba(160,140,100,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(-48 * unit, -14 * unit, 96 * unit, 28 * unit);
    ctx.restore();
  }
  ctx.restore();
}
function drawPaperInto(ctx, W, H, w, h, style) {
  // drawPaper بيرسم نسخته المحفوظة على (0,0) بالمقاس ده — الإحداثيات هنا متحركة على مكان الورقة
  ctx.save(); ctx.scale(w / W, h / H); drawPaper(ctx, W, H, style.handSheet, style.paperSeed || 7); ctx.restore();
}

export function drawOverlay(ctx, W, H, seg, style) {
  ctx.save();
  const TF = textFont(style);
  // 🖼️ مع البرواز: التعتيم والكلام واللوجو جوه اللوحة بس
  const R = artRect(W, H, style), framed = R.w !== W;
  if (style.dim > 0 && style.bgType !== 'paper') { // الورق مايتغمّقش (الحبر غامق أصلًا)
    ctx.fillStyle = `rgba(0,0,0,${style.dim})`;
    const mp = maskPath(W, H, style); // 🪶 مع الماسك: التعتيم جوه الشكل بس
    if (mp) ctx.fill(mp); else ctx.fillRect(R.x, R.y, R.w, R.h);
  }
  if (!seg) { ctx.restore(); return; }
  // مقدمة / خاتمة القناة
  if (seg.kind === 'bumper') { drawBumper(ctx, W, H, seg, style, TF); ctx.restore(); return; }
  // انتقال بين الكروت (ومضة نور / غمقان / شعاع) في أول لحظة من كل كارت
  if (seg.age != null) drawCardTrans(ctx, W, H, style, seg.age);
  // 🙈 من غير كتابة: للكارت ده، أو للفيديو كله (الافتتاحية بتفضل) — العلامة واللوجو بس
  if (seg.noText || (style.hideText && seg.kind !== 'title')) {
    if (framed) { ctx.translate(R.x, R.y); drawBrand(ctx, R.w, R.h, style, textFont(style)); } else drawBrand(ctx, W, H, style, textFont(style));
    ctx.restore();
    return;
  }

  // 🎵 كارت المشغّل (اختياري): الكلام سطر واحد ماشي بالعرض جوه كارت شبه مشغّل الأغاني
  if (style.player && seg.kind !== 'title' && !seg.counter) {
    const u = Math.min(W, H) / 1080, isQ = seg.kind === 'ayah' || seg.kind === 'basmala';
    drawPlayer(ctx, W, H, seg, style, { R, unit: u, TF, handle: style.handle || '', font: s => isQ ? `${s}px ${QURAN_FONT}` : `${s}px ${TF}` });
    if (framed) { ctx.translate(R.x, R.y); drawBrand(ctx, R.w, R.h, { ...style, handle: '' }, TF); } else drawBrand(ctx, W, H, { ...style, handle: '' }, TF);
    ctx.restore();
    return;
  }
  const portrait = H > W;
  const unit = Math.min(W, H) / 1080;          // مقياس عام
  let padX = R.x + R.w * (portrait ? 0.08 : 0.1);
  let top = R.y + R.h * (portrait ? 0.12 : framed ? 0.13 : 0.1);
  let bottom = R.y + R.h * (portrait ? 0.78 : framed ? 0.87 : 0.86);   // بنسيب مكان تحت لأزرار التطبيقات
  let boxW = R.w - (padX - R.x) * 2;
  let cx = R.x + R.w / 2, labelY = top - 40 * unit, footerY = bottom + 30 * unit;
  // 📱 الطولي (ريلز/تيك توك/شورتس): الكلام بيبعد عن عمود الأزرار اللي على اليمين وعن الوصف اللي تحت،
  // ومتوسّط في المساحة اللي فاضلة — بنفس حجم الخط تقريبًا (العرض بيقل ~٨٪ بس)
  if (safeUIOn(style, W, H) && !framed) {
    padX = R.x + R.w * SAFE_UI.x0; boxW = R.w * (SAFE_UI.x1 - SAFE_UI.x0); cx = padX + boxW / 2;
    bottom = Math.min(bottom, R.y + R.h * (SAFE_UI.y1 - 0.03)); footerY = bottom + 30 * unit;
  }
  // 📐 مكان الكلام: مساحة معيّنة (تلقائي = أهدى مساحة في الخلفية)
  let zone = currentZone(style, Math.round(R.w), Math.round(R.h));
  let ink = null;
  // 📄 ورقة للكتابة بخط اليد (اختياري، بس مع ✍️ كتابة بخط اليد): ورقة فوق الخلفية والآية بتتكتب عليها
  const sheet = style.handwrite && !style.hideText && PAPERS[style.handSheet] ? sheetRect(R, style) : null;
  if (sheet) {
    drawSheet(ctx, sheet, style, unit);
    const mx = sheet.w * 0.09, my = sheet.h * 0.1;
    zone = { x0: (sheet.x + mx - R.x) / R.w, x1: (sheet.x + sheet.w - mx - R.x) / R.w, y0: (sheet.y + my - R.y) / R.h, y1: (sheet.y + sheet.h - my - R.y) / R.h, lum: 0.88 };
    const ik = style.inkColor || '#1b1714';
    ink = { text: ik, sub: ik, accent: ik, shadow: 'rgba(255,255,255,0.25)' };
  }
  if (zone) {
    const m = 26 * unit;
    const zx0 = R.x + zone.x0 * R.w + m, zx1 = R.x + zone.x1 * R.w - m;
    padX = zx0; boxW = Math.max(W * 0.25, zx1 - zx0); cx = (zx0 + zx1) / 2;
    const ls = 40 * unit * style.labelScale, fs = 32 * unit * style.labelScale;
    const zy0 = R.y + zone.y0 * R.h + m, zy1 = R.y + zone.y1 * R.h - m;
    labelY = zy0 + ls * 0.6; footerY = zy1 - fs * 0.65;
    top = zy0 + (style.showLabel && seg.label ? ls * 1.6 : 0);
    bottom = zy1 - (style.showFooter && seg.footer ? fs * 1.7 : 0);
    if (bottom - top < H * 0.12) { const c = (top + bottom) / 2; top = c - H * 0.06; bottom = c + H * 0.06; }
    // لون الكلام حسب إضاءة المساحة (بعد التعتيم)
    if (style.textInk === 'auto' && zone.lum != null && !sheet) {
      const lum = zone.lum * (1 - (style.dim || 0));
      ink = lum > 0.58
        ? { text: '#2b211a', sub: '#4d4036', accent: darken(style.accent, 0.45), shadow: 'rgba(255,255,255,0.35)' }
        : { text: '#ffffff', sub: '#e9e4da', accent: style.accent, shadow: 'rgba(0,0,0,0.55)' };
    }
  }
  // 🛟 أمان الألوان: لو لون الكلام قريب أوي من لون الخلفية (كلام غامق على فيديو ليل مثلًا) بنقلبه أبيض/غامق لوحده
  if (!ink && !style.hideText && !sheet) {
    let bl = null;
    if (velvetOn(style)) bl = velvetCardLum(style);
    else if (collageOn(style)) bl = collageCardLum(style); // 📰 الكلام على ورقة الكولاج // 🧸 الكلام جوه كارت القطيفة: المهم لون الكارت مش الخلفية
    else if (style.bgType === 'motion') bl = 0.18; // مشاهد الموشن بتسيب مكان الكلام غامق
    else if (style.bgType === 'paper') bl = style.paper === 'kraft' ? 0.6 : 0.88;
    else if (ZONE_SRC.el && style.bgType !== 'color' && style.bgType !== 'gradient') bl = textBgLum(ZONE_SRC.el);
    else if (style.color1) bl = style.bgType === 'gradient' && style.color2 ? (luma(style.color1) + luma(style.color2)) / 2 : luma(style.color1);
    if (bl != null) {
      if (style.bgType !== 'paper') bl *= 1 - (style.dim || 0);
      if (Math.abs(luma(style.textColor) - bl) < 0.32) {
        ink = bl > 0.5
          ? { text: '#2b211a', sub: '#4d4036', accent: darken(style.accent, 0.45), shadow: 'rgba(255,255,255,0.35)' }
          : { text: '#ffffff', sub: '#e9e4da', accent: luma(style.accent) < 0.4 ? '#f4d58d' : style.accent, shadow: 'rgba(0,0,0,0.55)' };
      }
    }
  }
  // ✍️ خط اليد: العنوان والسطر اللي تحت بنفس لون الحبر (على الورق)
  if (style.handwrite && !style.hideText && !ink) { const ik = style.inkColor || '#1b1714'; ink = { text: ik, sub: ik, accent: ik, shadow: 'rgba(255,255,255,0.25)' }; }
  const brandStyle = style; // العلامة واللوجو مكانهم برّه المساحة، فبيفضلوا بألوانك
  if (ink) style = { ...style, textColor: ink.text, subColor: ink.sub, accent: ink.accent };

  // كلام غامق (على خلفية فاتحة): ضل فاتح خفيف بدل الضل الأسود اللي بيوسّخ الحروف
  const darkInk = ink ? ink.text !== '#ffffff' : luma(style.textColor) < 0.45;
  ctx.shadowColor = ink?.shadow || (darkInk ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.55)');
  ctx.shadowBlur = (darkInk ? 8 : 18) * unit;
  ctx.shadowOffsetY = (darkInk ? 0 : 3) * unit;

  // العنوان فوق (اسم السورة ورقم الآية)
  if (style.showLabel && seg.label) {
    ctx.fillStyle = style.accent;
    ctx.font = `bold ${Math.round(40 * unit * style.labelScale)}px ${TF}`;
    drawLines(ctx, [seg.label], cx, labelY, 40 * unit * style.labelScale, 1.2, 'rtl');
  }
  // رقم الجزء في السلسلة (مثلًا: الجزء ٣ من ١٢)
  if (seg.badge) {
    ctx.fillStyle = style.subColor;
    const bs = Math.round(30 * unit * style.labelScale);
    ctx.font = `${bs}px ${TF}`;
    drawLines(ctx, [seg.badge], cx, labelY - 62 * unit * style.labelScale, bs, 1.2, 'rtl');
  }

  // 📿 عدّاد الذكر (سبحة / عجلة): الرسمة فوق والذكر تحتها (في الأفقي: الرسمة شمال والذكر يمين)
  if (seg.counter) {
    const rep = Math.max(1, Math.min(seg.counter.n, seg.wordCount ?? 1));
    if (portrait || boxW < W * 0.5) {
      const vb = top + (bottom - top) * 0.5;
      drawCounter(ctx, { x0: padX, x1: padX + boxW, y0: top, y1: vb }, seg.counter, rep, style, unit, TF);
      top = vb + 28 * unit;
    } else {
      const half = boxW / 2;
      drawCounter(ctx, { x0: padX, x1: padX + half - 20 * unit, y0: top, y1: bottom }, seg.counter, rep, style, unit, TF);
      padX += half + 20 * unit; boxW = half - 20 * unit; cx = padX + boxW / 2;
    }
  }

  const isQuran = seg.kind === 'ayah' || seg.kind === 'basmala';
  // ✍️ خط الإيد: نفس الخط للآيات والكلام
  const hand = !!style.handwrite && !style.hideText && !seg.counter;
  const HF = hand ? `'${style.handFont || 'Aref Ruqaa'}', ${TF}` : null;
  const mainFont = s => hand ? `${s}px ${HF}` : isQuran ? `${s}px ${QURAN_FONT}` : `${s}px ${TF}`;
  const lineH = isQuran ? 1.75 : 1.6;
  const hasSub = style.showTranslation && seg.sub;
  const subShare = hasSub ? 0.32 : 0;
  const area = bottom - top;

  // كل آيات الكارت مرة واحدة (seg.group) — الكلمات مع التلاوة مش بتشتغل هنا
  const grp = seg.group && style.ayahLayout && style.ayahLayout !== 'one' ? seg.group : null;
  // 📜 الشاشة طالعة لفوق: كل آيات الكارت عمود واحد بيطلع لفوق مع التلاوة
  if (grp?.scroll) {
    drawScroll(ctx, grp, seg, { cx, top, bottom, boxW, size: Math.round(style.textSize * unit * 0.86), minSize: Math.round(22 * unit), lineH, unit, font: mainFont, style });
  } else {
  const main = fit(ctx, grp ? grp.texts.join(' ') : seg.text, mainFont, Math.round(style.textSize * unit * (isQuran ? 1 : 0.8)),
    Math.round(22 * unit), boxW, area * (1 - subShare) - 30 * unit, lineH);

  let sub = null;
  const subSize = Math.round(style.textSize * unit * 0.42);
  if (hasSub) {
    const subDir = /[؀-ۿ]/.test(seg.sub) ? 'rtl' : 'ltr';
    ctx.direction = subDir;
    sub = fit(ctx, seg.sub, s => `${s}px ${TF}, sans-serif`, subSize, Math.round(18 * unit),
      boxW, area * subShare, 1.45);
    sub.dir = subDir;
  }

  const gapMS = hasSub ? 36 * unit : 0;
  const total = main.height + gapMS + (sub ? sub.height : 0);
  let y = top + (area - total) / 2;

  // حركة الدخول: seg.age = الثواني من أول الكارت (في الفيديو والمعاينة والبث)
  const words = !grp && !seg.counter && seg.wordCount != null && style.wordMode && style.wordMode !== 'full';
  const live = words && /^now/.test(style.wordMode); // «الكلمة اللي بتتقال بس» (زي ترجمة الريلز)
  // مع «الآيات كلها مرة واحدة» الحركة بتحصل مرة واحدة بس في أول آية
  const anim = !hand && !words && !(grp && grp.idx > 0) && style.textAnim && seg.age != null && seg.age < ENTER_SECS ? ease(seg.age / ENTER_SECS) : null;
  ctx.save();
  if (anim != null) {
    const cy = y + total / 2;
    ctx.globalAlpha = anim;
    if (style.textAnim === 'rise') ctx.translate(0, (1 - anim) * 60 * unit);
    if (style.textAnim === 'zoom') { const k = 0.9 + 0.1 * anim; ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); }
    if (style.textAnim === 'blur') ctx.filter = `blur(${((1 - anim) * 14 * unit).toFixed(1)}px)`;
  }
  // كارت أو شريط ورا النص
  const fx = style.textFx || '';
  if ((fx === 'plush' || fx === 'knit') && !live) {
    const ph = 46 * unit, bx = padX - 34 * unit, bw = boxW + 68 * unit;
    if (fx === 'plush') drawPlushCard(ctx, bx, y - ph, bw, total + ph * 2, unit, style.plushColor || 'cream', { rim: style.plushRim ? 'rgba(0,0,0,0.22)' : '' });
    else drawKnitFrame(ctx, bx, y - ph, bw, total + ph * 2, unit, style.plushColor === 'cream' ? 'pink' : (style.plushColor || 'pink'));
    ctx.shadowColor = 'rgba(255,255,255,0.35)'; ctx.shadowBlur = 2 * unit; ctx.shadowOffsetY = 1 * unit;
  }
  if ((fx === 'card' || fx === 'band') && !live) {
    const ph = 34 * unit, bh = total + ph * 2, by = y - ph;
    const saved = [ctx.shadowColor, ctx.shadowBlur];
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30 * unit;
    ctx.fillStyle = fx === 'card' ? 'rgba(0,0,0,0.45)' : hexA(style.accent, 0.82);
    ctx.beginPath();
    if (fx === 'card') ctx.roundRect(padX - 30 * unit, by, boxW + 60 * unit, bh, 36 * unit);
    else ctx.rect(0, by, W, bh);
    ctx.fill();
    [ctx.shadowColor, ctx.shadowBlur] = saved;
  }
  ctx.font = mainFont(main.size);
  ctx.fillStyle = fx === 'band' ? bandInk(style.accent) : fx === 'plush' || fx === 'knit' ? (style.plushInk || '#17130f') : style.textColor;
  if (fx === 'outline') PAINT = { stroke: Math.max(3, main.size * 0.09), strokeColor: 'rgba(0,0,0,0.9)' };
  if (fx === 'glow') { ctx.shadowColor = style.accent; ctx.shadowBlur = 34 * unit; ctx.shadowOffsetY = 0; }
  if (fx === 'neon') { ctx.shadowColor = style.accent; ctx.shadowBlur = 26 * unit; ctx.shadowOffsetY = 0; PAINT = { stroke: Math.max(2, main.size * 0.05), strokeColor: style.accent, noShadowFill: false }; ctx.fillStyle = '#ffffff'; }
  if (fx === 'gold') {
    const g = ctx.createLinearGradient(0, y, 0, y + main.height);
    for (let k = 0; k < main.lines.length; k++) {
      const a = k / main.lines.length, b = (k + 1) / main.lines.length;
      g.addColorStop(a, '#fff4c2'); g.addColorStop(a + (b - a) * 0.5, '#e7c25a'); g.addColorStop(b - 0.001, '#a8781e');
    }
    ctx.fillStyle = g;
    PAINT = { stroke: Math.max(2, main.size * 0.035), strokeColor: 'rgba(60,35,0,0.85)' };
  }
  // 🧵 الحروف المطرّزة: النص بيترسم في طبقة لوحده (tc) وبعدين بيتعمله الملمس ويتلزق
  const stitch = fx === 'stitch' && !hand;
  const outer = ctx;
  let stitchCv = null;
  if (stitch) {
    stitchCv = stitchLayer(outer.canvas.width, outer.canvas.height);
    const tc = stitchCv.getContext('2d', { willReadFrequently: true });
    tc.setTransform(outer.getTransform());
    tc.font = outer.font; tc.fillStyle = outer.fillStyle; tc.direction = outer.direction;
    PAINT = { stroke: Math.max(2, main.size * 0.035), strokeColor: outer.fillStyle };
    ctx = tc;
  }
  try {
    if (hand) {
      PAINT = null;
      drawHand(ctx, main.lines, cx, y, main.size, lineH, seg, grp, style);
    } else if (style.goldWrite && !grp && !seg.counter) {
      PAINT = null; // ✨ كتابة دهب بالنور
      drawGoldWrite(ctx, main.lines, cx, y, main.size, lineH, seg, mainFont, unit, style.goldWrite === 'smoke' ? 'smoke' : 'light', { palette: style.smokePal, size: style.smokeSize, roam: style.smokeRoam });
    } else if (grp) {
      drawGroup(ctx, main.lines, cx, y, main.size, lineH, grp, style);
      glowLines(ctx, main.lines, cx, y, main.size, lineH, keyMap(seg, grp.texts, grp.idx, style), style);
    } else if (live) drawLive(ctx, main.lines, cx, y + main.height / 2, boxW, main.size, mainFont, seg.wordCount, style.wordMode, style, fx);
    else if (words) {
      drawWords(ctx, main.lines, cx, y, main.size, lineH, seg.wordCount, style.wordMode, style);
      glowLines(ctx, main.lines, cx, y, main.size, lineH, keyMap(seg, [seg.text], 0, style), style, style.wordMode === 'highlight' ? Infinity : seg.wordCount);
    } else {
      drawLines(ctx, main.lines, cx, y, main.size, lineH, 'rtl');
      glowLines(ctx, main.lines, cx, y, main.size, lineH, keyMap(seg, [seg.text], 0, style), style);
    }
  } finally {
    PAINT = null;
    if (stitch) {
      ctx = outer;
      const m = outer.getTransform(), p0 = m.transformPoint({ x: padX - 60 * unit, y: y - 40 * unit }), p1 = m.transformPoint({ x: padX + boxW + 60 * unit, y: y + main.height + 40 * unit });
      stitchText(outer, stitchCv, { x: Math.min(p0.x, p1.x), y: Math.min(p0.y, p1.y), w: Math.abs(p1.x - p0.x), h: Math.abs(p1.y - p0.y) }, unit * Math.abs(m.a || 1), style.textColor);
    }
  }
  y += main.height + gapMS;
  ctx.restore();
  ctx.save();
  if (anim != null) { ctx.globalAlpha = anim; if (style.textAnim === 'rise') ctx.translate(0, (1 - anim) * 60 * unit); }

  if (sub) {
    ctx.fillStyle = style.subColor;
    ctx.font = `${sub.size}px ${TF}, sans-serif`;
    drawLines(ctx, sub.lines, cx, y, sub.size, 1.45, sub.dir);
  }
  ctx.restore();
  }

  // تحت: اسم القارئ أو مصدر الحديث ودرجته
  if (style.showFooter && seg.footer) {
    ctx.fillStyle = style.accent;
    const fs = Math.round(32 * unit * style.labelScale);
    ctx.font = `${fs}px ${TF}`;
    drawLines(ctx, [seg.footer], cx, footerY, fs, 1.3, 'rtl');
  }
  // اللوجو وعلامة الحساب (@اسم_حسابك) — الحجم والمكان والشفافية من «🎨 الهوية والجرافيك»
  if (framed) { ctx.translate(R.x, R.y); drawBrand(ctx, R.w, R.h, brandStyle, TF); } else drawBrand(ctx, W, H, brandStyle, TF);
  ctx.restore();
}

// موجة صوتية بسيطة للمعاينة (في الفيديو النهائي ffmpeg بيرسمها)
export function drawWave(ctx, W, H, analyser, color) {
  if (!analyser) return;
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteTimeDomainData(data);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 4;
  ctx.beginPath();
  const y0 = H * (H > W ? 0.86 : 0.93), amp = H * 0.05;
  for (let i = 0; i < data.length; i++) {
    const x = (i / (data.length - 1)) * W;
    const y = y0 + ((data[i] - 128) / 128) * amp;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

const hexRgb = h => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(h || '') || [0, 'd4', 'af', '37']; return [1, 2, 3].map(i => parseInt(m[i], 16)); };
const luma = h => { const [r, g, b] = hexRgb(h); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; };
const hexA = (h, a) => `rgba(${hexRgb(h).join(',')},${a})`;
// لون الكلام فوق الشريط: غامق لو الشريط فاتح
const bandInk = h => { const [r, g, b] = hexRgb(h); return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#141414' : '#ffffff'; };

export function canvasToPng(canvas) {
  return new Promise(res => canvas.toBlob(b => res(b), 'image/png'));
}
// لون أغمق (عشان لون التمييز الدهبي يبان على خلفية فاتحة)
function darken(h, k) { return `rgb(${hexRgb(h).map(v => Math.round(v * (1 - k))).join(',')})`; }
