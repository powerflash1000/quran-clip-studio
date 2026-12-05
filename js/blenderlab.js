// 🧊 برومبتات بلندر: بتتلزق في Claude ديسكتوب بعد ما تشغّل إضافة Blender (Blender MCP) — Claude بيبني المشهد في بلندر بالكود ويرندره.
// كل برومبت فيه: المشهد، الخامات، الإضاءة، الكاميرا، حركة بتلف (Loop) من غير قطع، إعدادات الرندر، ومكان الحفظ —
// وبيطلب لقطة تجربة الأول قبل الرندر الطويل (عشان ماتضيعش وقت جهازك).

// [المفتاح، الاسم، الوصف بالإنجليزي]
export const BL_KINDS = [
  ['loop', '🔁 خلفية بتلف (Loop)', 'a seamless looping background video'],
  ['ayah', '✨ آية مجسّمة 3D', 'a 3D Quran verse scene'],
  ['logo', '🏮 مقدمة اللوجو 3D', 'a 3D channel logo intro animation'],
  ['hook', '🐜 هوك بخلفية شفافة', 'a short transparent-background hook overlay'],
  ['frame', '🖼️ برواز / محراب 3D', 'a 3D ornamental frame to place text inside'],
  ['still', '📸 صورة ثابتة (غلاف)', 'a single high-quality still image'],
];
export const BL_SUBJECTS = [
  ['lantern_rain', '🏮 فانوس بيتهز تحت المطر', 'an old brass Ramadan lantern (fanous) with colored glass hanging from a chain, gently swaying, warm candle light inside, light rain falling around it, wet reflections'],
  ['mosque_fog', '🕌 مسجد بليل في الضباب', 'a small white mosque with one minaret and a dome at night, warm light glowing from arched windows, low drifting fog over the ground, a crescent moon in a starry sky'],
  ['candle', '🕯️ شمعة على ترابيزة خشب', 'a single candle in a brass holder on an old wooden table, soft flickering flame, a closed leather-bound book and prayer beads (misbaha) beside it, dark background with gentle bokeh'],
  ['mushaf', '📖 مصحف مفتوح على حامل خشب', 'an open book on a carved wooden rehal (Quran stand), pages with only soft abstract decorative borders and NO readable text, a beam of warm light from a window with dust particles floating'],
  ['sea_moon', '🌊 بحر هادي تحت القمر', 'a calm ocean at night under a large full moon, a long silver moon reflection on gentle waves, a few slow clouds'],
  ['dunes', '🌙 هلال فوق الكثبان', 'endless desert sand dunes at blue hour, a thin crescent moon and the first stars, soft wind lifting fine sand from the dune crests'],
  ['alley', '🏮 حارة قديمة بفوانيس', 'a narrow old stone alley at night with a row of hanging lanterns leading into the distance, wet cobblestones reflecting the warm lights, light mist'],
  ['window_rain', '🌧️ شباك ومطر بليل', 'the inside of a cozy dark room looking out through a large window streaked with rain, a glass of tea with rising steam on the sill, blurry warm city lights outside'],
  ['arches', '🕌 ممر أقواس بفوانيس', 'a long corridor of Islamic pointed arches with hanging brass lanterns, warm light pools on a marble floor, soft volumetric haze'],
  ['misbaha', '📿 مسبحة على خشب', 'amber prayer beads (misbaha) coiled on dark wood, a shaft of warm light, slow floating dust, very shallow depth of field'],
  ['ramadan_table', '🌙 سفرة رمضان', 'a low table with a small lantern, a bowl of dates, a glass of water and a clay jug, warm light, dark background, Ramadan atmosphere'],
  ['minaret_stars', '✨ مئذنة والنجوم بتلف', 'a tall minaret silhouette against a deep blue night sky with slowly rotating star trails'],
  ['cabin_snow', '🏡 كوخ في التلج', 'a small wooden cabin with glowing warm windows in a snowy pine forest at night, smoke rising from the chimney, gentle snowfall'],
  ['clouds', '🌫️ سحب بتعدّي (للشريط)', 'a vast sunrise sky with soft volumetric clouds drifting slowly, warm gold light glowing through them; keep the middle third calmer because a text banner will cover it'],
  ['koi', '🐟 سمك كوي في بركة (للشريط)', 'a top-down view of a dark green koi pond with orange and white koi fish swimming slowly in loops, floating lotus leaves and gentle ripples; fish mostly in the upper and lower thirds because a text banner covers the middle'],
  ['incense', '🪔 دخان بخور (للشريط)', 'a small brass incense burner at the bottom of the frame with soft white smoke (volumetric) rising and curling slowly to the top, dark background with warm rim light'],
  ['leaves', '🍂 ورق شجر بيقع (للشريط)', 'autumn leaves and small petals falling slowly over warm old wood, mostly across the upper and lower thirds'],
  ['lighthouse', '🗼 منارة في العاصفة', 'an old lighthouse on rocks at night, its beam sweeping slowly through rain and mist, dark rolling sea'],
];
export const BL_LIGHT = [
  ['night', 'ليل + نور دافي', 'deep night, cold dark blue ambient light, warm amber practical lights (2700K) as the only strong light sources'],
  ['blue', 'الساعة الزرقاء', 'blue hour, soft cool sky light with a faint warm glow on the horizon'],
  ['moon', 'نور القمر', 'cool silver moonlight from one side, small warm accent lights'],
  ['gold', 'دهبي دافي', 'warm golden light, rich amber tones, soft shadows'],
];
export const BL_FX = [
  ['rain', 'مطر', 'light rain (particle system with thin stretched streaks)'],
  ['fog', 'ضباب', 'volumetric fog / low ground mist (Volume Scatter, low density)'],
  ['snow', 'تلج', 'gentle snowfall (particles, slow turbulence)'],
  ['dust', 'ذرات في النور', 'tiny floating dust motes catching the light'],
  ['flies', 'يراعات منورة', 'a few soft glowing fireflies drifting slowly'],
  ['stars', 'نجوم بتلمع', 'twinkling stars'],
];
export const BL_CAMERA = [
  ['push', 'تقريب بطيء جدًا', 'a very slow push-in that eases back out so the loop is seamless (ping-pong on a sine curve)'],
  ['orbit', 'لفّة هادية حوالين العنصر', 'a slow partial orbit around the subject that returns to its start (sine-based, seamless)'],
  ['static', 'ثابتة (الحركة في المشهد بس)', 'a locked-off static camera; only the scene elements move'],
  ['drift', 'طفو خفيف (زي إيد ماسكة)', 'a subtle handheld-like drift (tiny noise on position/rotation, made cyclic)'],
  ['dolly', 'جنب لجنب', 'a slow lateral dolly that returns to the start'],
];
export const BL_ASPECT = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350], '4K 16:9': [3840, 2160], '4K 9:16': [2160, 3840] };
export const BL_QUALITY = [
  ['eevee', 'سريع (EEVEE) — للتجربة والكمبيوتر العادي', 'EEVEE Next with bloom/raytracing enabled, 64 samples'],
  ['cycles', 'أعلى جودة (Cycles) — أبطأ', 'Cycles, GPU if available, 128 samples with OpenImageDenoise'],
];
export const BL_MATERIAL = [
  ['gold', 'دهبي لامع', 'polished gold (Principled BSDF metallic 1.0, base #E5B85C, roughness 0.25)'],
  ['stone', 'محفور في حجر', 'engraved into warm sandstone (the letters cut ~2 mm deep, dark inside, subtle ambient occlusion)'],
  ['marble', 'رخام أبيض بحروف دهبي', 'gold letters inlaid in white veined marble'],
  ['light', 'نور (حروف منوّرة)', 'softly glowing emissive letters (warm white, strength 6) with bloom'],
  ['wood', 'محفور في خشب', 'carved into dark walnut wood'],
];
export const BL_CREATURE = [
  ['ant', '🐜 نملة', 'a realistic small black ant walking across the frame with correct tripod gait'],
  ['bee', '🐝 نحلة', 'a realistic honeybee crawling slowly, wings occasionally buzzing'],
  ['ladybug', '🐞 دعسوقة', 'a realistic red ladybug with black spots crawling'],
  ['spider', '🕷️ عنكبوت نازل بخيط', 'a small dark spider descending on a thin silk thread'],
  ['feather', '🪶 ريشة نازلة', 'a single white feather slowly falling and rocking side to side'],
  ['drops', '💧 نقط مية على الإزاز', 'realistic water drops on glass sliding down'],
];

const L = (list, k) => list.find(x => x[0] === k);
const en = (list, k) => L(list, k)?.[2] || '';

// القواعد اللي في كل برومبت
const RULES = `Rules:
- No people, no faces, no hands, no animals except what I asked for.
- No text, letters, logos or watermarks anywhere unless I explicitly give the exact text.
- Keep it calm, simple and elegant: darkness with a few warm lights, cold teal-blue against warm amber, cinematic and slow.
- Build everything with Blender Python (bpy) step by step, naming objects clearly, and use procedural materials (no external downloads unless I approve).`;

const WORKFLOW = name => `Workflow:
1) Clear the default scene and set units to metric.
2) Build the scene, materials, world and lights.
3) Set up the camera and animation.
4) Render ONE preview still at 50% resolution and show it to me. Wait for my OK before rendering the animation.
5) After I approve, render the full animation and save it to ~/Desktop/blender_renders/${name}/ (create the folder). Tell me the exact output path when done.
6) Also save the .blend file in the same folder so I can tweak it later.`;

export function blenderPrompt(sel) {
  const kind = sel.kind || 'loop';
  const [W, H] = BL_ASPECT[sel.aspect || '9:16'] || BL_ASPECT['9:16'];
  const secs = Number(sel.secs) || 10, fps = 30, frames = secs * fps;
  const q = en(BL_QUALITY, sel.quality || 'eevee');
  const light = en(BL_LIGHT, sel.light || 'night');
  const fx = (sel.fx || []).map(k => en(BL_FX, k)).filter(Boolean);
  const cam = en(BL_CAMERA, sel.camera || 'push');
  const subj = en(BL_SUBJECTS, sel.subject || 'lantern_rain');
  const name = `${kind}_${sel.subject || sel.creature || 'scene'}_${W}x${H}`.replace(/[^a-z0-9_x]/gi, '_');
  const render = `Render settings: ${q}; resolution ${W}x${H}; ${fps} fps; frames 1–${frames} (${secs} s); color management AgX (or Filmic) with a slightly low-contrast cinematic look; motion blur on.`;
  const loopRule = `The animation MUST loop seamlessly: frame ${frames + 1} must equal frame 1. Drive every motion with sine/cosine of (frame / ${frames}) * 2π, or make F-curves cyclic, and make particle systems pre-roll so the first and last frames match.`;
  const mp4 = `Output: an MP4 (H.264, high quality, no audio) — and if possible also a PNG sequence.`;
  let body;
  if (kind === 'loop') {
    body = `Create ${en(BL_KINDS, 'loop')} in Blender for a vertical Quran recitation reel (the verse text will be added later by my own app, so keep the center of the frame calm and slightly darker for readability).
Scene: ${subj}.
Lighting: ${light}.
${fx.length ? `Atmosphere: ${fx.join('; ')}.` : ''}
Camera: ${cam}. Use a 35–50 mm lens, shallow depth of field focused on the main subject.
${loopRule}
${render}
${mp4}`;
  } else if (kind === 'ayah') {
    const mat = en(BL_MATERIAL, sel.material || 'gold');
    body = `Create ${en(BL_KINDS, 'ayah')} in Blender.
IMPORTANT about the Arabic text: Blender's text object cannot shape Arabic (letters would be disconnected and reversed). So do NOT type the verse in a Blender text object. Instead use the transparent PNG I will give you (file: ${sel.png || '~/Desktop/ayah.png'}) that already contains the exact verse correctly written. Use it as:
- an alpha mask + height map on a plane (Displace/Bump) so the letters become ${mat};
- keep the letters perfectly readable and never distort, crop or mirror the image.
Background scene: ${subj}, slightly out of focus behind the verse panel.
Lighting: ${light}. Add one slow light sweep that glides across the letters every loop.
${fx.length ? `Atmosphere: ${fx.join('; ')}.` : ''}
Camera: ${cam}, centered on the verse.
${loopRule}
${render}
${mp4}
After rendering, remind me to check the verse letter by letter against the mushaf before publishing.`;
  } else if (kind === 'logo') {
    body = `Create ${en(BL_KINDS, 'logo')} in Blender (${secs} s, not looping).
Logo: ${sel.logoPng ? `use my logo image ${sel.logoPng} (transparent PNG) — extrude it into 3D (convert the alpha to curves/mesh) and keep its proportions exactly` : 'model a golden Ramadan lantern (fanous) with ornate cutouts and a softly glowing white heart inside instead of a candle'}.
Animation: start in darkness; warm light slowly fills the lantern; the camera glides in while the lantern rotates about 40° and settles facing the camera; a soft gold light sweep runs across it; tiny golden particles drift up; end on a clean centered hold for the last 1.5 s with empty space under the logo for the channel name (I will add the name in my app).
Lighting: ${light}. Background: very dark navy with a subtle radial glow behind the lantern.
${render.replace(/ frames 1–\d+ \(\d+ s\);/, ` frames 1–${frames};`)}
${mp4}`;
  } else if (kind === 'hook') {
    const cr = en(BL_CREATURE, sel.creature || 'ant');
    body = `Create ${en(BL_KINDS, 'hook')} in Blender (${secs} s): ${cr}, seen from directly above as if it is walking ON the phone screen. Real-life scale on a phone (about 4–8% of the frame width), soft realistic contact shadow under it.
It enters from the bottom-right edge and walks with natural pauses toward the center of the frame.
The BACKGROUND MUST BE TRANSPARENT: Film > Transparent on; render a PNG sequence (RGBA) and also a WebM (VP9 with alpha) if possible — NOT an MP4 (MP4 cannot keep transparency).
Lighting: soft top light like a phone screen in a room, small specular highlight on the body.
Render settings: ${q}; resolution ${W}x${H}; ${fps} fps; frames 1–${frames}.`;
  } else if (kind === 'frame') {
    const mat = en(BL_MATERIAL, sel.material || 'gold');
    body = `Create ${en(BL_KINDS, 'frame')} in Blender: an ornate Islamic frame — a pointed mihrab arch with geometric girih patterns on the border, material ${mat}. The inside of the frame must be EMPTY and TRANSPARENT (I will place the verse and background inside it in my app).
Lighting: ${light}, a soft gold rim highlight on the border.
Render a single transparent PNG (Film > Transparent) at ${W}x${H}, ${q}. Also a ${secs} s version where a light sweep glides along the border, as a PNG sequence with transparency.`;
  } else {
    body = `Create ${en(BL_KINDS, 'still')} in Blender for a reel cover / thumbnail.
Scene: ${subj}.
Lighting: ${light}.
${fx.length ? `Atmosphere: ${fx.join('; ')}.` : ''}
Composition: the main subject on a third, a calm darker area in the upper middle for a big title I will add later.
Render one still at ${W}x${H}, ${q.replace('64 samples', '256 samples').replace('128 samples', '512 samples')}, saved as PNG.`;
  }
  return `${body.replace(/\n{2,}/g, '\n').trim()}

${RULES}

${kind === 'frame' || kind === 'still' ? WORKFLOW(name).replace(/ the animation/g, ' the final image').replace(/render the full animation/, 'render the final image') : WORKFLOW(name)}`;
}

// 📚 مكتبة جاهزة: اسم + اختيارات
export const BL_LIBRARY = [
  ['🏮 فانوس تحت المطر (ريل)', { kind: 'loop', subject: 'lantern_rain', light: 'night', fx: ['rain', 'fog'], camera: 'drift', aspect: '9:16', secs: 10 }],
  ['🕌 مسجد في الضباب (ريل)', { kind: 'loop', subject: 'mosque_fog', light: 'night', fx: ['fog', 'stars'], camera: 'push', aspect: '9:16', secs: 12 }],
  ['🕯️ شمعة ومسبحة (ريل)', { kind: 'loop', subject: 'candle', light: 'gold', fx: ['dust'], camera: 'static', aspect: '9:16', secs: 8 }],
  ['📖 مصحف ونور شباك (ريل)', { kind: 'loop', subject: 'mushaf', light: 'gold', fx: ['dust'], camera: 'push', aspect: '9:16', secs: 10 }],
  ['🌊 بحر تحت القمر (ريل)', { kind: 'loop', subject: 'sea_moon', light: 'moon', fx: [], camera: 'static', aspect: '9:16', secs: 12 }],
  ['🌙 هلال فوق الكثبان (ريل)', { kind: 'loop', subject: 'dunes', light: 'blue', fx: ['stars'], camera: 'dolly', aspect: '9:16', secs: 12 }],
  ['🏮 حارة بفوانيس (ريل)', { kind: 'loop', subject: 'alley', light: 'night', fx: ['fog', 'rain'], camera: 'push', aspect: '9:16', secs: 10 }],
  ['🌧️ شباك ومطر وشاي (ريل)', { kind: 'loop', subject: 'window_rain', light: 'night', fx: ['rain'], camera: 'static', aspect: '9:16', secs: 10 }],
  ['🕌 ممر أقواس (ريل)', { kind: 'loop', subject: 'arches', light: 'gold', fx: ['fog', 'dust'], camera: 'push', aspect: '9:16', secs: 12 }],
  ['📿 مسبحة على خشب (ريل)', { kind: 'loop', subject: 'misbaha', light: 'gold', fx: ['dust'], camera: 'orbit', aspect: '9:16', secs: 10 }],
  ['🌙 سفرة رمضان (ريل)', { kind: 'loop', subject: 'ramadan_table', light: 'night', fx: ['dust'], camera: 'orbit', aspect: '9:16', secs: 10 }],
  ['🏡 كوخ في التلج (ريل)', { kind: 'loop', subject: 'cabin_snow', light: 'night', fx: ['snow'], camera: 'push', aspect: '9:16', secs: 12 }],
  ['🗼 منارة في العاصفة (ريل)', { kind: 'loop', subject: 'lighthouse', light: 'night', fx: ['rain', 'fog'], camera: 'static', aspect: '9:16', secs: 10 }],
  ['🎗️ سحب للشريط (ريل)', { kind: 'loop', subject: 'clouds', light: 'gold', fx: [], camera: 'static', aspect: '9:16', secs: 12 }],
  ['🎗️ سمك كوي للشريط (ريل)', { kind: 'loop', subject: 'koi', light: 'moon', fx: [], camera: 'static', aspect: '9:16', secs: 12 }],
  ['🎗️ دخان بخور للشريط (ريل)', { kind: 'loop', subject: 'incense', light: 'night', fx: ['dust'], camera: 'static', aspect: '9:16', secs: 10 }],
  ['🎗️ ورق شجر للشريط (ريل)', { kind: 'loop', subject: 'leaves', light: 'gold', fx: [], camera: 'static', aspect: '9:16', secs: 10 }],
  ['🎗️ نجوم للشريط (ريل)', { kind: 'loop', subject: 'minaret_stars', light: 'blue', fx: ['stars'], camera: 'static', aspect: '9:16', secs: 12 }],
  ['📺 لوحة تلفزيون: مسجد بليل 4K', { kind: 'loop', subject: 'mosque_fog', light: 'night', fx: ['fog', 'stars'], camera: 'static', aspect: '4K 16:9', secs: 20, quality: 'cycles' }],
  ['📺 لوحة تلفزيون: ممر أقواس 4K', { kind: 'loop', subject: 'arches', light: 'gold', fx: ['dust'], camera: 'push', aspect: '4K 16:9', secs: 20, quality: 'cycles' }],
  ['📺 لوحة تلفزيون: مئذنة ونجوم 4K', { kind: 'loop', subject: 'minaret_stars', light: 'blue', fx: ['stars'], camera: 'static', aspect: '4K 16:9', secs: 20, quality: 'cycles' }],
  ['✨ آية دهبي قدام مسجد', { kind: 'ayah', subject: 'mosque_fog', material: 'gold', light: 'night', fx: ['fog'], camera: 'push', aspect: '9:16', secs: 10 }],
  ['✨ آية محفورة في حجر', { kind: 'ayah', subject: 'arches', material: 'stone', light: 'gold', fx: ['dust'], camera: 'drift', aspect: '9:16', secs: 10 }],
  ['✨ آية منوّرة في الضلمة', { kind: 'ayah', subject: 'dunes', material: 'light', light: 'night', fx: ['stars'], camera: 'push', aspect: '9:16', secs: 10 }],
  ['🏮 مقدمة لوجو الفانوس', { kind: 'logo', light: 'night', aspect: '9:16', secs: 4 }],
  ['🏮 مقدمة لوجو (يوتيوب أفقي)', { kind: 'logo', light: 'night', aspect: '16:9', secs: 4 }],
  ['🐜 نملة ماشية (هوك شفاف)', { kind: 'hook', creature: 'ant', aspect: '9:16', secs: 4 }],
  ['🐝 نحلة (هوك شفاف)', { kind: 'hook', creature: 'bee', aspect: '9:16', secs: 4 }],
  ['🪶 ريشة نازلة (هوك شفاف)', { kind: 'hook', creature: 'feather', aspect: '9:16', secs: 4 }],
  ['🖼️ محراب دهبي (برواز شفاف)', { kind: 'frame', material: 'gold', light: 'gold', aspect: '9:16', secs: 6 }],
  ['📸 غلاف: فانوس في المطر', { kind: 'still', subject: 'lantern_rain', light: 'night', fx: ['rain'], aspect: '9:16' }],
  ['📸 غلاف يوتيوب: مسجد بليل', { kind: 'still', subject: 'mosque_fog', light: 'night', fx: ['fog', 'stars'], aspect: '16:9' }],
];

// ✨ الآية PNG شفاف بخط المصحف (المتصفح بيوصّل الحروف العربي صح — بلندر مابيعرفش)
export async function ayahPng(text, { font = 'UthmanicHafs', width = 3840, color = '#ffffff' } = {}) {
  const t = String(text || '').trim();
  if (!t) throw new Error('الصق الآية الأول');
  await document.fonts.load(`120px "${font}"`, t);
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const size = Math.round(width / 16), maxW = width * 0.9;
  g.font = `${size}px "${font}"`; g.direction = 'rtl';
  // تقسيم على سطور
  const words = t.split(/\s+/), lines = [];
  let line = '';
  for (const w of words) { const n = line ? `${line} ${w}` : w; if (g.measureText(n).width > maxW && line) { lines.push(line); line = w; } else line = n; }
  if (line) lines.push(line);
  const lh = size * 2;
  c.width = width; c.height = Math.ceil(lines.length * lh + size);
  g.font = `${size}px "${font}"`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  lines.forEach((l, i) => g.fillText(l, width / 2, size / 2 + lh * (i + 0.5)));
  return new Promise(r => c.toBlob(r, 'image/png'));
}
