// 🎨 معمل البرومبتات: مشاهد هادية بعيدة — ظلمة وفيها نور، شيك وبسيط — لـ Gemini (Nano Banana / Veo في Flow) وChatGPT وأي أداة.
// ١) قوايم تختار منها (الزاوية، الوقت، السما، الجو، المكان، العنصر…) والبرومبت بيتكتب قدامك.
// ٢) الـ٨ أنواع لقطات اللي اتطلّعت من النماذج اللي عجبتك + «🎲 فاجئني».
// ٣) «اعمل زي الصورة دي»: تعليمات تلزقها مع الصورة في Gemini/ChatGPT (ببلاش من اشتراكك)، أو تحليل جوه البرنامج بمفتاح Gemini.

// كل اختيار: [المفتاح، الاسم بالعربي، الجملة بالإنجليزي]
export const GROUPS = [
  { id: 'shot', name: '🎥 نوع اللقطة والزاوية', single: true, items: [
    ['wide', 'واسعة من فوق (المكان ضخم)', 'wide establishing shot from a high vantage point, the main subject small in a vast landscape, placed on a third'],
    ['drone', 'درون من فوق لتحت', 'aerial drone shot looking straight down, symmetrical composition, long lines of light'],
    ['dronelow', 'درون طاير قريب', 'low-flying drone shot gliding forward above the scene'],
    ['ground', 'قريبة من الأرض (والخلفية مغبّشة)', 'camera placed on the ground, extremely low angle, 50mm f/1.4, shallow depth of field, sharp foreground details, background melting into soft bokeh lights'],
    ['up', 'من تحت لفوق', 'low angle looking straight up at the subject, framed by dark branches at the edges'],
    ['window', 'من جوه لبرة (جنب شباك)', 'cozy interior view through a large window, a table by the window in the foreground, the scene outside seen through glass'],
    ['track', 'ماشية جنب عنصر بيتحرك', 'side tracking shot following the moving subject along its path'],
    ['frame', 'برواز شجرة في المقدمة', 'framed by a huge dark tree and branches in the foreground, looking out over the scene'],
    ['balcony', 'من بلكونة عالية', 'view from a high balcony looking down over the city'],
  ] },
  { id: 'time', name: '🕰️ الوقت', single: true, items: [
    ['night', 'ليل غامق', 'deep night'],
    ['blue', 'الساعة الزرقاء (بعد الغروب)', 'blue hour just after sunset'],
    ['predawn', 'قبل الفجر', 'the quiet hour before dawn, a faint glow on the horizon'],
    ['afterglow', 'آخر نور الغروب', 'last orange afterglow of sunset on the horizon'],
    ['overcast', 'نهار مغيّم', 'overcast moody daylight'],
    ['mistmorning', 'صباح ضباب', 'misty early morning'],
  ] },
  { id: 'sky', name: '🌙 السما', items: [
    ['fullmoon', 'قمر بدر', 'a full moon glowing softly'],
    ['crescent', 'هلال', 'a thin crescent moon'],
    ['stars', 'نجوم كتير', 'a deep sky full of stars'],
    ['milky', 'درب التبانة', 'the Milky Way arching across the sky'],
    ['clouds', 'غيم درامي', 'dramatic scattered clouds catching the light'],
    ['storm', 'غيم عاصفة', 'heavy dark storm clouds'],
    ['lightning', 'برق', 'distant lightning flashing over the mountains'],
    ['aurora', 'شفق قطبي', 'soft green northern lights'],
  ] },
  { id: 'weather', name: '🌧️ الجو', items: [
    ['rain', 'مطر خفيف', 'light rain falling'],
    ['heavyrain', 'مطر جامد', 'heavy rain'],
    ['wet', 'أرض مبلولة بتعكس النور', 'wet glistening surfaces reflecting the lights'],
    ['fog', 'ضباب تقيل', 'thick fog swallowing part of the scene'],
    ['mist', 'شبورة خفيفة', 'soft low mist'],
    ['snow', 'تلج نازل', 'gentle snow falling'],
    ['snowground', 'أرض كلها تلج', 'snow-covered ground'],
    ['wind', 'هوا', 'wind moving the trees'],
  ] },
  { id: 'place', name: '🏔️ المكان', single: true, items: [
    ['cliff', 'جبل على البحر', 'a towering sea cliff above a calm turquoise sea'],
    ['valley', 'وادي جبلي', 'a deep mountain valley'],
    ['peaks', 'جبال تلج', 'jagged snowy mountain peaks'],
    ['megacity', 'مدينة ضخمة في الضباب', 'a vast city of skyscrapers fading into fog'],
    ['oldcity', 'حواري مدينة قديمة', 'narrow alleys of an old stone city'],
    ['gulf', 'شارع خليجي بنخيل', 'a wide Gulf city avenue lined with palm trees'],
    ['desert', 'صحرا', 'endless desert dunes'],
    ['forest', 'غابة صنوبر', 'a misty pine forest'],
    ['lake', 'بحيرة ساكنة', 'a still mountain lake'],
    ['coast', 'مدينة على البحر', 'a coastal city with a long beachfront boulevard'],
    ['village', 'قرية صغيرة', 'a small quiet village on a hillside'],
    ['harbor', 'ميناء قديم', 'an old harbor with stone piers'],
    ['islamic', 'مدينة إسلامية قديمة (قباب ومآذن)', 'an old Islamic city of domes and minarets'],
    ['garden', 'حديقة على تلة', 'a hillside garden overlooking a valley of city lights'],
  ] },
  { id: 'subject', name: '🏠 العنصر الأساسي (فيه النور الدافي)', single: true, items: [
    ['house', 'بيت صغير شباكه منوّر', 'a small cozy house with one warm glowing window'],
    ['cabin', 'كوخ خشب ودخان مدخنة', 'a small wooden cabin with smoke rising from the chimney and warm lit windows'],
    ['lighthouse', 'منارة', 'an old lighthouse with its beam cutting through the haze'],
    ['mosque', 'مسجد صغير بمئذنة', 'a small white village mosque with one minaret, its windows glowing warm'],
    ['arches', 'أقواس مسجد قديم', 'the arches of an ancient mosque lit by warm lanterns'],
    ['train', 'قطر قديم', 'a vintage red train with glowing windows and a warm headlight'],
    ['car', 'عربية بكشافاتها', 'a single car with warm glowing headlights'],
    ['vintage', 'عربية كلاسيك', 'a vintage black car with glowing red tail lights'],
    ['boat', 'مركب صغيرة', 'a small wooden boat with a lantern'],
    ['lantern', 'فانوس', 'an old brass lantern glowing warm'],
    ['bridge', 'كوبري حجر قديم', 'an old stone bridge lit by small lamps'],
    ['bench', 'دكة تحت عمود نور', 'an empty bench under a single street lamp'],
    ['tea', 'ترابيزة شاي جنب الشباك', 'a glass of tea, an open notebook with a pen and a small candle lantern on a wooden table'],
    ['none', 'من غير عنصر (طبيعة بس)', ''],
  ] },
  { id: 'extras', name: '✨ تفاصيل تزوّد الجمال', items: [
    ['lamps', 'صف أعمدة نور', 'a row of warm street lamps leading into the distance'],
    ['road', 'طريق ملفوف', 'a winding road guiding the eye'],
    ['birds', 'طيور طايرة', 'a few birds flying far away'],
    ['leaves', 'ورق شجر واقع', 'fallen autumn leaves'],
    ['flowers', 'ورد', 'soft flowers in the foreground'],
    ['palms', 'نخيل', 'palm trees'],
    ['cypress', 'سرو', 'tall cypress trees'],
    ['waterfall', 'شلال', 'a tall distant waterfall'],
    ['river', 'نهر', 'a rushing river'],
    ['waves', 'موج بيضرب', 'waves crashing against the rocks'],
    ['smoke', 'دخان مدخنة', 'chimney smoke rising'],
    ['puddles', 'برك مية بتعكس', 'puddles mirroring the lights'],
    ['emptysky', 'مساحة فاضية فوق للكلام', 'a calm empty area of sky in the upper part of the frame for text'],
  ] },
  { id: 'palette', name: '🎨 الألوان', single: true, items: [
    ['teal', 'أزرق مخضر وبرتقالي (زي النماذج)', 'cold deep teal-blue atmosphere against warm orange and amber lights, muted teal-and-orange color grade'],
    ['gold', 'كحلي ودهبي', 'deep navy and warm gold color grade'],
    ['red', 'أسود وأحمر', 'monochrome black and deep red color grade, only red lights'],
    ['moon', 'أزرق قمري وكهرماني', 'cool silver moonlight against small warm amber lights'],
    ['sepia', 'بني قديم (حنين)', 'warm faded sepia, nostalgic film tones'],
    ['blue', 'أزرق بس', 'monochrome cold blue palette with a single warm light'],
  ] },
  { id: 'mood', name: '💭 الإحساس', items: [
    ['calm', 'هادي', 'calm'], ['lonely', 'وحدة جميلة', 'solitary'], ['nostalgic', 'حنين', 'nostalgic'], ['mystery', 'غموض', 'mysterious'],
    ['majestic', 'هيبة', 'majestic'], ['cozy', 'دفا', 'cozy'], ['spiritual', 'روحاني', 'spiritual and serene'],
  ] },
  { id: 'motion', name: '🎬 حركة الفيديو', single: true, items: [
    ['push', 'تقريب بطيء جدًا', 'very slow cinematic push-in'],
    ['glide', 'درون بيتقدّم', 'slow steady drone glide forward'],
    ['pan', 'لفّة بطيئة', 'slow gentle pan'],
    ['static', 'كاميرا ثابتة', 'static locked-off camera'],
    ['trackm', 'ماشية جنب العنصر', 'steady side-tracking camera following the subject'],
    ['tilt', 'نزول بطيء لتحت', 'slow downward tilt'],
    ['focus', 'تغيير فوكس بطيء', 'slow rack focus from the foreground to the background'],
  ] },
];
export const ASPECTS = { '9:16': 'رأسي 9:16 (ريلز وشورتس)', '16:9': 'أفقي 16:9 (يوتيوب)', '1:1': 'مربع 1:1', '4:5': 'بوست 4:5' };

// الـ٨ أنواع (من النماذج اللي بعتها)
export const PRESETS = [
  ['🏔️ واسعة (بيت الجبل)', { shot: 'wide', time: 'overcast', sky: ['clouds'], weather: ['mist'], place: 'cliff', subject: 'house', extras: ['road'], palette: 'teal', mood: ['calm', 'lonely'], motion: 'push' }],
  ['🍂 قريبة من الأرض (مطر وورق شجر)', { shot: 'ground', time: 'blue', sky: [], weather: ['rain', 'wet'], place: 'oldcity', subject: 'none', extras: ['leaves', 'lamps', 'puddles'], palette: 'teal', mood: ['nostalgic', 'calm'], motion: 'focus' }],
  ['🕌 من تحت لفوق (مئذنة)', { shot: 'up', time: 'night', sky: ['storm'], weather: [], place: 'islamic', subject: 'arches', extras: [], palette: 'gold', mood: ['majestic', 'spiritual'], motion: 'tilt' }],
  ['🚆 الرحلة (قطر في التلج)', { shot: 'track', time: 'blue', sky: [], weather: ['snowground', 'mist'], place: 'peaks', subject: 'train', extras: [], palette: 'teal', mood: ['lonely', 'majestic'], motion: 'trackm' }],
  ['🌉 درون من فوق (كوبري)', { shot: 'drone', time: 'afterglow', sky: [], weather: [], place: 'coast', subject: 'bridge', extras: ['lamps'], palette: 'teal', mood: ['majestic'], motion: 'glide' }],
  ['🌌 حلم (مدينة قباب ونجوم)', { shot: 'wide', time: 'night', sky: ['stars', 'clouds'], weather: [], place: 'islamic', subject: 'vintage', extras: ['road', 'lamps'], palette: 'red', mood: ['nostalgic', 'spiritual'], motion: 'glide' }],
  ['☕ من جوه لبرة (شاي جنب الشباك)', { shot: 'window', time: 'night', sky: [], weather: ['rain', 'wet'], place: 'islamic', subject: 'tea', extras: ['lamps'], palette: 'teal', mood: ['cozy', 'nostalgic'], motion: 'static' }],
  ['⛈️ عاصفة ودفا (شاليه وبرق)', { shot: 'wide', time: 'night', sky: ['storm', 'lightning'], weather: ['rain'], place: 'valley', subject: 'cabin', extras: ['waterfall', 'river', 'bridge'], palette: 'teal', mood: ['majestic', 'cozy'], motion: 'push' }],
  ['🌴 شارع خليجي بالقمر', { shot: 'wide', time: 'night', sky: ['fullmoon', 'clouds'], weather: ['wet'], place: 'gulf', subject: 'car', extras: ['palms', 'lamps', 'puddles'], palette: 'moon', mood: ['calm'], motion: 'push' }],
  ['🏙️ مدينة في الضباب', { shot: 'balcony', time: 'blue', sky: [], weather: ['fog'], place: 'megacity', subject: 'none', extras: ['lamps', 'road'], palette: 'teal', mood: ['mystery', 'calm'], motion: 'tilt' }],
];

const L = (gid, key) => GROUPS.find(g => g.id === gid)?.items.find(i => i[0] === key);
const en = (gid, key) => L(gid, key)?.[2] || '';
const list = (gid, keys) => (keys || []).map(k => en(gid, k)).filter(Boolean);

// حركات صغيرة للفيديو بتتطلع من الجو والتفاصيل والعنصر
const MOVES = {
  rain: 'raindrops falling softly', heavyrain: 'rain pouring', fog: 'fog drifting slowly', mist: 'mist drifting', snow: 'snowflakes falling gently', wind: 'branches swaying in the wind', wet: 'reflections shimmering',
  waves: 'waves rolling in slow motion', smoke: 'chimney smoke rising slowly', river: 'the river flowing', waterfall: 'the waterfall streaming', birds: 'birds gliding far away', leaves: 'a few leaves stirring', puddles: 'ripples spreading in the puddles',
  lightning: 'distant lightning flashing', clouds: 'clouds drifting slowly', storm: 'storm clouds rolling', stars: 'stars twinkling softly', aurora: 'the northern lights waving slowly',
  car: 'the car driving slowly with its headlights on', vintage: 'the vintage car driving slowly away', train: 'the train moving slowly along the tracks', boat: 'the boat swaying gently', lantern: 'the lantern flame flickering', tea: 'steam rising from the tea, the candle flame flickering', lighthouse: 'the lighthouse beam sweeping slowly', cabin: 'chimney smoke rising',
};

// ✍️ وصفك بكلامك: فيه ناس؟ ← يظهروا عادي بوشوشهم، بلبس محتشم (بدل «No people») — الخلفيات التلقائية لسه من غير ناس
const PERSON = /(راجل|رجل|رجال|ست\b|سيدة|امرأة|امراة|بنت|ولد|طفل|أطفال|اطفال|شخص|ناس|شاب|عجوز|بيصلي|يصلي|مصلي|\bman\b|\bmen\b|woman|women|person|people|child|kid|boy|girl|praying|worshipper)/i;
export const hasPerson = t => PERSON.test(String(t || ''));
export function compose(sel, { aspect = '9:16', tool = 'gemini', desc = '', descPlace = false } = {}) {
  desc = String(desc || '').trim();
  const fmt = { '9:16': 'vertical 9:16', '16:9': 'horizontal 16:9', '1:1': 'square 1:1', '4:5': 'portrait 4:5' }[aspect] || 'vertical 9:16';
  const shot = en('shot', sel.shot), time = en('time', sel.time), place = en('place', sel.place), subj = en('subject', sel.subject);
  const sky = list('sky', sel.sky), weather = list('weather', sel.weather), extras = list('extras', sel.extras), mood = list('mood', sel.mood);
  const scene = sel.shot === 'window'
    ? `${subj ? `In the foreground: ${subj}. ` : ''}Through the rain-streaked window: ${place}${time ? ` at ${time}` : ''}`
    : `${subj ? `${subj[0].toUpperCase()}${subj.slice(1)} in ${place}` : `${place[0]?.toUpperCase()}${place.slice(1)}`}${time ? ` at ${time}` : ''}`;
  const people = desc && hasPerson(desc);
  // الوصف هو المشهد الأساسي، واختيارات المكان/العنصر (لو فيه) بتتضاف عليه
  const setting = descPlace ? [place && sel.place ? place : '', subj].filter(Boolean).join(', ') : '';
  const sceneLine = desc ? `Main scene: ${desc.replace(/[.\s]+$/, '')}.${setting ? ` Setting details: ${setting}${time ? ` at ${time}` : ''}.` : descPlace && time ? ` Time: ${time}.` : ''}` : scene + '.';
  const parts = [
    `Cinematic ${fmt} photograph, ultra-detailed, shot on an ARRI Alexa${sel.shot === 'ground' ? '' : ' with a 35mm lens'}.`,
    shot ? shot[0].toUpperCase() + shot.slice(1) + '.' : '',
    sceneLine,
    [...sky, ...weather].length ? [...sky, ...weather].join(', ').replace(/^./, c => c.toUpperCase()) + '.' : '',
    extras.length ? extras.join(', ').replace(/^./, c => c.toUpperCase()) + '.' : '',
    (en('palette', sel.palette) || 'muted teal-and-orange color grade').replace(/^./, c => c.toUpperCase()) + ', soft diffused light, deep shadows, fine natural textures.',
    `Simple, elegant composition. ${mood.length ? mood.join(', ').replace(/^./, c => c.toUpperCase()) + '.' : 'Calm and serene.'}`,
    people ? 'The people look natural and realistic, modestly dressed and respectful, with natural faces and correct hands. No text, no letters, no logos.' : 'No people, no text, no letters, no logos.',
  ].filter(Boolean);
  let image = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (tool === 'midjourney') image = image.replace(/^Cinematic [^,]+ photograph, /, 'Cinematic photograph, ') + ` --ar ${aspect} --style raw`;
  const moves = [...new Set([desc && !descPlace ? '' : sel.subject, ...(sel.sky || []), ...(sel.weather || []), ...(sel.extras || [])].map(k => MOVES[k]).filter(Boolean))].slice(0, 4);
  // برومبت الفيديو كامل لوحده (فيه المشهد نفسه) — بيشتغل من الكلام بس (Text to Video) أو مع الصورة (Frames to Video)
  const look = [sceneLine, [...sky, ...weather].length ? [...sky, ...weather].join(', ').replace(/^./, c => c.toUpperCase()) + '.' : '', (en('palette', sel.palette) || 'muted teal-and-orange color grade').replace(/^./, c => c.toUpperCase()) + ', soft cinematic light.'].filter(Boolean).join(' ');
  const video = `Cinematic ${fmt} video. ${look} Camera: ${(en('motion', sel.motion) || 'very slow cinematic push-in').replace(/^./, c => c.toUpperCase())}, 8 seconds, smooth and steady. Only subtle motion: ${moves.length ? moves.join(', ') : 'soft light and air moving gently'}. The warm lights stay on. ${people ? 'The person moves calmly and naturally, face and hands stay natural and consistent.' : 'No people,'} no text, no camera shake, no cuts.`.replace('visible. no text', 'visible. No text');
  return { image, video };
}

// 🎲 مشهد من اختياري: بنبدأ من نوع جاهز ونغيّر حاجات متناسقة
export function surprise() {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const base = structuredClone(pick(PRESETS)[1]);
  const g = id => GROUPS.find(x => x.id === id).items.map(i => i[0]);
  if (Math.random() < 0.6) base.time = pick(['night', 'blue', 'predawn', 'overcast', 'mistmorning']);
  if (Math.random() < 0.6) base.sky = [pick(['fullmoon', 'crescent', 'stars', 'clouds', 'storm'])];
  if (Math.random() < 0.6) base.weather = [pick(['rain', 'fog', 'mist', 'snow', 'wet'])];
  if (base.shot !== 'window' && Math.random() < 0.5) base.place = pick(g('place'));
  if (base.shot !== 'window' && Math.random() < 0.4) base.subject = pick(['house', 'cabin', 'lighthouse', 'mosque', 'train', 'car', 'boat', 'bench', 'bridge']);
  if (base.subject === 'train' && !['peaks', 'valley', 'forest', 'desert', 'coast', 'lake'].includes(base.place)) base.place = pick(['peaks', 'valley', 'forest', 'desert']);
  if (base.subject === 'boat' && !['lake', 'harbor', 'coast', 'cliff'].includes(base.place)) base.place = pick(['lake', 'harbor']);
  if (Math.random() < 0.5) base.extras = [...new Set([...(base.extras || []), pick(['lamps', 'birds', 'road', 'smoke', 'puddles', 'cypress'])])];
  if (Math.random() < 0.25) base.palette = pick(['gold', 'moon', 'red']);
  return base;
}

// «اعمل زي الصورة دي» من غير مفتاح: تعليمات تلزقها مع الصورة في Gemini أو ChatGPT
export const CHANGES = [
  ['angle', 'غيّر الزاوية', 'Use a clearly different camera angle and composition'],
  ['night', 'خليها بليل', 'Make it night with warm glowing lights'],
  ['blue', 'الساعة الزرقاء', 'Set it at blue hour'],
  ['rain', 'ضيف مطر', 'Add light rain and wet reflective surfaces'],
  ['fog', 'ضيف ضباب', 'Add soft fog swallowing part of the scene'],
  ['snow', 'ضيف تلج', 'Add gentle snow'],
  ['moon', 'ضيف قمر', 'Add a soft full moon'],
  ['warm', 'ضيف عنصر بنور دافي', 'Add one small element with a warm glowing light (a lit window, a lantern or a car with headlights)'],
  ['wider', 'أوسع', 'Pull back to a much wider establishing view'],
  ['closer', 'أقرب', 'Move much closer, shallow depth of field with bokeh'],
  ['place', 'مكان شبهه بس مختلف', 'Move it to a different but similar location'],
  ['nopeople', 'شيل الناس', 'Remove all people'],
  ['islamic', 'لمسة إسلامية', 'Add a subtle Islamic touch (a distant minaret, domes or arches) without any text'],
  ['simple', 'أبسط', 'Simplify the composition: fewer elements, more empty calm space'],
];
export function remixInstruction(keys, extra, aspect = '9:16') {
  const fmt = { '9:16': 'vertical 9:16', '16:9': 'horizontal 16:9', '1:1': 'square 1:1', '4:5': 'portrait 4:5' }[aspect] || 'vertical 9:16';
  const ch = (keys || []).map(k => CHANGES.find(c => c[0] === k)?.[2]).filter(Boolean);
  return `Use the attached image only as inspiration for mood and style — do NOT copy it. Create a NEW, original ${fmt} cinematic image in the same calm, distant, elegant atmosphere: darkness with a few warm lights, cold deep teal-blue tones against warm amber, muted teal-and-orange color grade, soft diffused light, deep shadows, ultra-detailed, shot on an ARRI Alexa look.
Changes I want:
${[...ch, extra && `- ${extra}`].filter(Boolean).map(x => x.startsWith('- ') ? x : `- ${x}`).join('\n') || '- Keep the idea but change the composition and details so it is clearly a different picture'}
Keep it simple and serene. No people, no text, no letters, no logos.
After the image, also give me one short video prompt (8 seconds, very slow camera move, subtle motion only) for animating it.`;
}

// 🌊 خلفيات متحركة جاهزة (حبر، سحب، سمك، بخور…) — برومبت صورة أول فريم + برومبت فيديو Veo
// [الاسم، برومبت الصورة (أول فريم)، برومبت الفيديو (Veo / Flow)]
const STRIP_END = 'Keep the center of the frame a little calmer so the verse text stays readable. Vertical 9:16, 8 seconds, slow and seamless so it can loop. No people, no text, no letters, no logos.';
export const STRIP_BGS = [
  // 🧸 قطيفة وكروشيه: الكارت في النص فاضي خالص — البرنامج هو اللي بيكتب الآية عليه (الأدوات بتبوّظ الكتابة العربي)
  ['🌷 توليب كروشيه بمبي + كارت قطيفة فاضي',
    'Two soft pink knitted crochet tulips with long knitted stems on a pale pink embossed paper background with subtle floral relief patterns and small felt dots, in the center a completely blank cream plush fluffy patch card with a pink knitted rope border, and above it a blank pink knitted pill-shaped bar, soft studio light, cozy handmade 3D textile style, pastel pink, vertical 9:16. The card and the bar are completely empty: no text, no letters, no symbols. No people, no logos.',
    `Two pink knitted crochet tulips gently swaying, tiny wool fibers catching soft light, the blank cream plush card in the center stays still and empty, very slow push-in, cozy and calm. The card stays empty. ${STRIP_END}`],
  ['💙 ورد فرو لبني + كارت قطيفة وختم شمع',
    'Fluffy light-blue faux-fur flowers with grey pompom centers and thin silver grass stems arranged vertically on a soft powder-blue background with gentle bokeh, small navy pompoms, in the middle a completely blank white plush felt card with stitched wavy edges and a navy wax seal on its top edge, soft dreamy light, elegant 3D textile style, vertical 9:16. The card is completely empty: no text, no letters, no symbols. No people, no logos.',
    `Fluffy blue faux-fur flowers trembling very slightly, soft bokeh lights drifting, tiny sparkles, the blank white felt card with the navy wax seal stays still and empty, very slow push-in. The card stays empty. ${STRIP_END}`],
  ['🤍 شريط فرو كريمي بزخرفة زرقا',
    'A soft beige felt background with a long horizontal cream fluffy faux-fur banner whose two ends are decorated with small blue and white Islamic geometric tile ornaments, and a second wider blank cream fur patch below it with small crescent ornaments at both ends, clean minimal luxurious 3D textile style, soft even light, vertical 9:16. Both banners are completely empty: no text, no letters, no symbols. No people, no logos.',
    `Soft cream fur banners on beige felt, the fur fibers moving very slightly as if touched by a light breeze, soft light slowly shifting, minimal and calm, almost still. Both banners stay empty. ${STRIP_END}`],
  ['🧶 خلفية تريكو هادية (من غير كارت)',
    'Close-up of soft hand-knitted wool fabric in a calm pastel color, chunky cable-knit pattern, fluffy fibers, soft diffused daylight, cozy and clean, vertical 9:16. Empty calm space in the middle. No people, no text, no letters, no logos.',
    `Soft hand-knitted wool fabric, fluffy fibers catching soft light that slowly shifts across the cable pattern, cozy and calm, almost still. ${STRIP_END}`],
  // 🎵 خلفيات تنفع مع «كارت المشغّل» (فاتحة وهادية والنص بيبقى جوه الكارت)
  ['🌷 توليب أبيض بالندى على حيطة منقوشة',
    'A single white tulip with fresh dew drops on its petals, standing in front of a soft white wall with an embossed relief pattern of large leaves, warm late-afternoon sunlight casting gentle leaf shadows across the wall, airy, clean and elegant, soft focus background, cinematic, vertical 9:16. Empty calm space across the middle of the frame. No people, no text, no letters, no logos.',
    `A single white tulip with dew drops in front of an embossed white leaf-relief wall, sunlight and soft leaf shadows slowly drifting across the wall, the tulip swaying very gently, a dew drop slowly sliding down a petal, calm and airy, very slow push-in. ${STRIP_END}`],
  ['🍃 ورق شجر قطيفة أبيض وفروع',
    'Flat lay of soft white felt-textured leaves and thin red-brown branches on a light grey surface, framing the top and bottom edges, fluffy velvety textures, soft diffused daylight, minimal and elegant, muted white and grey palette, vertical 9:16. Empty calm space in the center. No people, no text, no letters, no logos.',
    `Soft white felt leaves and thin branches framing the top and bottom of a light grey surface, the leaves trembling very slightly as if touched by a light breeze, soft light slowly shifting, minimal and calm, almost still, very slow push-in. ${STRIP_END}`],
  ['🤍 قماش ستان أبيض ونور شباك',
    'Soft white satin fabric gently draped, window light with blurred leaf shadows falling across it, a few white flower petals at the edges, bright, airy and peaceful, high-key, vertical 9:16. Empty calm space in the middle. No people, no text, no letters, no logos.',
    `White satin fabric softly rippling, window light and leaf shadows slowly moving across it, a white petal drifting down in slow motion, bright and peaceful. ${STRIP_END}`],
  ['🌿 ظل ورق شجر على حيطة كريمي',
    'A warm cream plaster wall with soft dappled shadows of palm and olive leaves from golden sunlight, a small dried flower stem at the bottom corner, minimal, cozy and calm, vertical 9:16. Empty calm space in the middle. No people, no text, no letters, no logos.',
    `Golden sunlight with palm and olive leaf shadows slowly swaying across a cream plaster wall, gentle breeze, warm and calm, completely steady camera. ${STRIP_END}`],
  ['🌊 بحر هادي من فوق (فاتح)',
    'Aerial view of calm turquoise sea water over white sand, soft gentle ripples, bright and clean, high-key pastel tones, vertical 9:16. Empty calm space in the middle. No people, no boats, no text, no letters, no logos.',
    `Aerial view looking straight down at calm turquoise water over white sand, soft ripples and light caustics slowly moving, peaceful, very slow drift. ${STRIP_END}`],
  ['🖋️ حبر أسود في مية على ورق قديم',
    'Old aged parchment paper texture filling the frame, warm cream and brown tones, burnt edges, a few drops of black ink just touching the paper. Cinematic, high detail, vertical 9:16. No people, no text, no letters, no logos.',
    `Black ink blooming and swirling slowly in water over old cream parchment, soft billowing tendrils spreading from the top and bottom edges, macro cinematic, gentle slow motion. ${STRIP_END}`],
  ['🟡 حبر دهبي في مية',
    'Deep dark navy background with the first drops of liquid gold ink, elegant and luxurious, vertical 9:16. No people, no text, no letters, no logos.',
    `Liquid gold and amber ink blooming and curling slowly in dark water, shimmering metallic particles, luxurious slow motion macro. ${STRIP_END}`],
  ['🎨 ألوان مائية هادية بتنتشر',
    'Soft white watercolor paper texture with faint pastel washes at the edges, vertical 9:16. No people, no text, no letters, no logos.',
    `Soft pastel watercolor pigments (dusty rose, sage green, pale blue) blooming and bleeding slowly into wet paper from the top and bottom edges, gentle and dreamy. ${STRIP_END}`],
  ['🌫️ سحب بتعدّي (فجر/غروب)',
    'A vast sky at sunrise with soft pink and gold clouds, calm and serene, vertical 9:16. No people, no text, no letters, no logos.',
    `Time-lapse of soft clouds drifting slowly across a sunrise sky, warm gold light glowing through the clouds, peaceful and majestic. ${STRIP_END}`],
  ['🐟 سمك كوي في بركة من فوق',
    'Top-down view of a calm koi pond with dark green water, a few orange and white koi fish, floating lotus leaves, soft ripples, vertical 9:16. No people, no text, no letters, no logos.',
    `Top-down view of orange and white koi fish swimming slowly in a dark green pond, gentle ripples spreading, lotus leaves drifting, calm and meditative. ${STRIP_END}`],
  ['🪔 دخان بخور',
    'A dark background with a small brass incense burner at the bottom of the frame, warm low light, vertical 9:16. No people, no text, no letters, no logos.',
    `Soft white incense smoke rising and curling slowly from a brass burner at the bottom, swirling gracefully toward the top, warm rim light, dark background. ${STRIP_END}`],
  ['🍂 ورق شجر وورد بيقع',
    'Old wooden table texture in warm light with a few dried flowers and autumn leaves at the edges, vertical 9:16. No people, no text, no letters, no logos.',
    `Autumn leaves and small dried flower petals falling slowly and drifting across the top and bottom of the frame over warm wood, soft sunlight, gentle breeze. ${STRIP_END}`],
  ['🌊 موج من فوق (درون)',
    'Aerial top-down view of turquoise sea meeting a white sand beach, foam lines, vertical 9:16. No people, no text, no letters, no logos.',
    `Aerial top-down drone shot of gentle turquoise waves rolling onto white sand, foam patterns spreading and receding slowly, calm and hypnotic. ${STRIP_END}`],
  ['🏜️ رمل بيتطاير في الصحرا',
    'Golden desert dunes at sunset with fine ripples in the sand, vertical 9:16. No people, no text, no letters, no logos.',
    `Fine golden sand blowing gently off the crests of desert dunes at sunset, soft wind ripples, warm light, slow motion. ${STRIP_END}`],
  ['✨ ليل ونجوم بتلف',
    'A deep blue night sky full of stars above a dark desert horizon, vertical 9:16. No people, no text, no letters, no logos.',
    `Slow rotating star trails across a deep blue night sky, a faint Milky Way, occasional soft shooting star, very calm. ${STRIP_END}`],
];

// ✏️ تعديل صورة (من دليل Nano Banana): كل وصفة = خانات بسيطة ← برومبت بالتركيبة
// (اللي يتغيّر + اللي يفضل زي ما هو). box: الوصفة بتشتغل على حتة محددة (مربع في Flow أو في البرنامج)
const KEEP = 'Keep everything else in the image exactly the same: composition, camera angle, lighting, colors and all other objects.';
export const EDIT_RECIPES = [
  { k: 'remove', name: '🧹 امسح حاجة', f: ['تمسح إيه؟ (بالإنجليزي أحسن)', ''], ph: ['all the people', ''], box: true,
    build: a => `Remove ${a || 'the selected object'} completely and fill the area naturally so it looks like it was never there. ${KEEP}`, how: 'في Flow: حدد الحاجة بالسهم ← أيقونة الحذف (أو القلم والصق ده).' },
  { k: 'add', name: '➕ ضيف حاجة', f: ['تضيف إيه؟', 'فين؟ (اختياري)'], ph: ['a small clear glass vase with white jasmine flowers', 'on the table'], box: true,
    build: (a, b) => `Add ${a || 'the object'}${b ? ` ${b}` : ' in the marked area'}, matching the scene's light direction, shadows, perspective and style so it blends in naturally. ${KEEP}`, how: 'في Flow: ارسم مربع مكان الحاجة ← القلم ← الصق ده.' },
  { k: 'color', name: '🎨 غيّر اللون بالكود', f: ['إيه اللي يتلوّن؟', 'كود اللون HEX'], ph: ['the car', '#7FC8D6'], box: true,
    build: (a, b) => `Recolor ${a || 'the selected object'} to exactly ${b || '#7FC8D6'}, keeping its texture, reflections and shadows realistic. ${KEEP}`, how: 'في Flow: حدد الحاجة ← أيقونة الألوان ← اكتب الكود.' },
  { k: 'swap', name: '🔁 غيّر حاجة واحدة', f: ['إيه اللي يتغيّر؟', 'يبقى إيه؟'], ph: ['the shirt', 'a dark green denim jacket'], box: true,
    build: (a, b) => `Change ${a || 'the selected object'} into ${b || '...'}, same size, position and pose. ${KEEP}`, how: 'في Flow: حدد الحاجة ← القلم ← الصق ده.' },
  { k: 'move', name: '↔️ حرّك حاجة', f: ['تحرّك إيه؟', 'لفين؟'], ph: ['the cat', 'onto the floor next to the sofa'], box: true,
    build: (a, b) => `Move ${a || 'the object'} ${b || 'to a new spot'}, redraw it with the same lighting, and fill the place where it was naturally. ${KEEP}`, how: 'في Flow: حدد الحاجة بمربع واسحبه للمكان الجديد ← Apply.' },
  { k: 'time', name: '🌙 غيّر الوقت والإضاءة', f: ['يبقى إيه؟', 'حاجات تفضل زي ما هي (اختياري)'], ph: ['at night with a deep blue sky and warm glowing lights', 'every tree and building'],
    build: (a, b) => `Turn this into the same exact scene ${a || 'at night'}. Keep ${b || 'every object'} and the camera angle exactly the same.`, how: 'في Flow: من غير ما تحدد حاجة — اكتب ده في خانة التعديل الرئيسية.' },
  { k: 'extract', name: '✂️ طلّعها PNG لوحدها', f: ['تطلّع إيه؟', ''], ph: ['the flower', ''], box: true,
    build: a => `Extract ${a || 'the selected object'} on a transparent background, complete any hidden parts, clean edges.`, how: 'في Flow: حدد الحاجة ← Extract (أو Remove background).' },
  { k: 'weather', name: '🌧️ ضيف جو (مطر/ضباب/تلج)', f: ['الجو إيه؟', ''], ph: ['gentle rain with wet reflections', ''],
    build: a => `Add ${a || 'soft fog'} to this exact scene, adjusting light and reflections realistically. ${KEEP}`, how: 'في Flow: خانة التعديل الرئيسية.' },
  { k: 'empty', name: '🫥 فضّي النص للكلام', f: ['مكان فاضي فين؟', ''], ph: ['the center of the image', ''],
    build: a => `Make ${a || 'the center of the image'} calm and empty (soft, uncluttered surface) so text can be placed there later, without adding any text. ${KEEP}`, how: 'مفيد قبل ما تحط الآية: تحدد النص وتطلب يفضى.' },
  { k: 'card', name: '🧸 حط كارت قطيفة فاضي', f: ['لون الكارت/الخامة', 'فين؟'], ph: ['a cream plush fluffy patch card with a soft stitched border', 'in the center'], box: true,
    build: (a, b) => `Add ${a || 'a blank cream plush card'} ${b || 'in the center'}, soft 3D textile look, matching the scene light. The card must stay completely empty: no text, no letters, no symbols. ${KEEP}`, how: 'البرنامج بيكتب الآية على الكارت بعد كده (📐 مكان الكلام).' },
  { k: 'layers', name: '🧩 افصل لطبقات', f: ['الطبقات', ''], ph: ['background, flowers, card', ''],
    build: a => `Split this image into separate layers: ${a || 'background, main subject'}. The background layer must be complete with the hidden areas filled in.`, how: 'في Flow: خانة التعديل الرئيسية.' },
  { k: 'same', name: '📦 نفس الحاجة في مشهد تاني', f: ['الحاجة', 'المشهد الجديد'], ph: ['cup', 'on a wooden table by a window at sunset'],
    build: (a, b) => `The exact same ${a || 'object'} from the reference (same shape, same logo, same color), now ${b || 'in a new scene'}, cinematic photograph.`, how: 'في Flow: حط الصورة كمرجع (+) واكتب ده.' },
  { k: 'recompose', name: '📐 غيّر المقاس ورتّب', f: ['المقاس الجديد', ''], ph: ['vertical 9:16 reel', ''],
    build: a => `Recompose this exact image as a ${a || 'vertical 9:16'} layout, extending the background naturally and keeping every element the same style.`, how: 'في Flow: اختار المقاس من الإعدادات قبل ما تولّد.' },
  { k: 'free', name: '✍️ بكلامك', f: ['التعديل اللي عايزه', 'يفضل زي ما هو (اختياري)'], ph: ['make the flowers softer and pastel pink', ''],
    build: (a, b) => `${a || ''}. ${b ? `Keep ${b} exactly the same.` : KEEP}`.replace(/^\. /, ''), how: '' },
];
export const BOX_NOTE = 'Edit only inside the area marked by the red rectangle; leave everything outside it untouched, and do not draw the red rectangle in the result.';
