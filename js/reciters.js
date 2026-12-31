// قائمة القراء.
// everyayah: اسم الفولدر على https://everyayah.com/data/<folder>/SSSAAA.mp3
// islamic: (اختياري) اسم الإصدار على https://cdn.islamic.network/quran/audio/<bitrate>/<edition>/<globalAyah>.mp3
// featured: يظهر في القائمة المختصرة (الأشهر).
// align: (اختياري) فولدر توقيت quran-align لو مختلف عن everyayah (نفس التسجيل بجودة تانية)
// qurancom: رقم التلاوة على Quran.com — عندها توقيت كل كلمة (لخاصية ظهور الكلمات مع التلاوة).

export const RECITERS = [
  { id: 'alafasy', qurancom: 7, name: 'مشاري راشد العفاسي', everyayah: 'Alafasy_128kbps', islamic: 'ar.alafasy', featured: true },
  { id: 'abdulbasit-murattal', qurancom: 2, name: 'عبد الباسط عبد الصمد (مرتل)', everyayah: 'Abdul_Basit_Murattal_192kbps', align: 'Abdul_Basit_Murattal_64kbps', islamic: 'ar.abdulbasitmurattal', featured: true },
  { id: 'abdulbasit-mujawwad', qurancom: 1, name: 'عبد الباسط عبد الصمد (مجود)', everyayah: 'Abdul_Basit_Mujawwad_128kbps', featured: true },
  { id: 'minshawi-murattal', qurancom: 9, name: 'محمد صديق المنشاوي (مرتل)', everyayah: 'Minshawy_Murattal_128kbps', islamic: 'ar.minshawi', featured: true },
  { id: 'minshawi-mujawwad', qurancom: 8, name: 'محمد صديق المنشاوي (مجود)', everyayah: 'Minshawy_Mujawwad_192kbps', islamic: 'ar.minshawimujawwad', featured: true },
  { id: 'husary', qurancom: 6, name: 'محمود خليل الحصري', everyayah: 'Husary_128kbps', align: 'Husary_64kbps', islamic: 'ar.husary', featured: true },
  { id: 'husary-muallim', qurancom: 12, name: 'محمود خليل الحصري (المعلم)', everyayah: 'Husary_Muallim_128kbps' },
  { id: 'sudais', qurancom: 3, name: 'عبد الرحمن السديس', everyayah: 'Abdurrahmaan_As-Sudais_192kbps', islamic: 'ar.abdurrahmaansudais', featured: true },
  { id: 'shuraim', qurancom: 10, name: 'سعود الشريم', everyayah: 'Saood_ash-Shuraym_128kbps', islamic: 'ar.saoodshuraym', featured: true },
  { id: 'dossari', name: 'ياسر الدوسري', everyayah: 'Yasser_Ad-Dussary_128kbps', featured: true },
  { id: 'maher', name: 'ماهر المعيقلي', everyayah: 'MaherAlMuaiqly128kbps', islamic: 'ar.mahermuaiqly', featured: true },
  { id: 'ghamdi', name: 'سعد الغامدي', everyayah: 'Ghamadi_40kbps', featured: true },
  { id: 'hudhaify', name: 'علي الحذيفي', everyayah: 'Hudhaify_128kbps', islamic: 'ar.hudhaify', featured: true },
  { id: 'ayyoub', name: 'محمد أيوب', everyayah: 'Muhammad_Ayyoub_128kbps', islamic: 'ar.muhammadayyoub', featured: true },
  { id: 'qatami', name: 'ناصر القطامي', everyayah: 'Nasser_Alqatami_128kbps', featured: true },
  { id: 'shaatree', qurancom: 4, name: 'أبو بكر الشاطري', everyayah: 'Abu_Bakr_Ash-Shaatree_128kbps', islamic: 'ar.shaatree', featured: true },
  { id: 'ajamy', name: 'أحمد بن علي العجمي', everyayah: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', islamic: 'ar.ahmedajamy' },
  { id: 'jibreel', name: 'محمد جبريل', everyayah: 'Muhammad_Jibreel_128kbps', islamic: 'ar.muhammadjibreel' },
  { id: 'tablawi', qurancom: 11, name: 'محمد محمود الطبلاوي', everyayah: 'Mohammad_al_Tablaway_128kbps' },
  { id: 'banna', name: 'محمود علي البنا', everyayah: 'mahmoud_ali_al_banna_32kbps' },
  { id: 'mustafa-ismail', name: 'مصطفى إسماعيل', everyayah: 'Mustafa_Ismail_48kbps' },
  { id: 'basfar', name: 'عبد الله بصفر', everyayah: 'Abdullah_Basfar_192kbps', islamic: 'ar.abdullahbasfar' },
  { id: 'rifai', qurancom: 5, name: 'هاني الرفاعي', everyayah: 'Hani_Rifai_192kbps', islamic: 'ar.hanirifai' },
  { id: 'budair', name: 'صلاح البدير', everyayah: 'Salah_Al_Budair_128kbps' },
  { id: 'qahtani', name: 'خالد القحطاني', everyayah: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps' },
  { id: 'juhany', name: 'عبد الله عواد الجهني', everyayah: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps' },
  { id: 'muhsin', name: 'محسن القاسم', everyayah: 'Muhsin_Al_Qasim_192kbps' },
  { id: 'akhdar', name: 'إبراهيم الأخضر', everyayah: 'Ibrahim_Akhdar_64kbps', islamic: 'ar.ibrahimakhbar' },
  { id: 'ali-jaber', name: 'علي جابر', everyayah: 'Ali_Jaber_64kbps' },
  { id: 'fares', name: 'فارس عباد', everyayah: 'Fares_Abbad_64kbps' },
  { id: 'ayman-sowaid', name: 'أيمن سويد', everyayah: 'Ayman_Sowaid_64kbps', islamic: 'ar.aymanswoaid' },
  { id: 'warsh-dossary', name: 'إبراهيم الدوسري (رواية ورش)', everyayah: 'warsh/warsh_ibrahim_aldosary_128kbps' },
  { id: 'warsh-abdulbasit', name: 'عبد الباسط عبد الصمد (رواية ورش)', everyayah: 'warsh/warsh_Abdul_Basit_128kbps' },
  { id: 'warsh-jazaery', name: 'ياسين الجزائري (رواية ورش)', everyayah: 'warsh/warsh_yassin_al_jazaery_64kbps' },
  // باقي قرّاء everyayah.com/data اللي ماكانوش في القائمة
  { id: 'husary-mujawwad', name: 'محمود خليل الحصري (مجود)', everyayah: 'Husary_128kbps_Mujawwad' },
  { id: 'minshawi-teacher', name: 'محمد صديق المنشاوي (المعلم)', everyayah: 'Minshawy_Teacher_128kbps' },
  { id: 'neana', name: 'أحمد نعينع', everyayah: 'Ahmed_Neana_128kbps' },
  { id: 'matroud', name: 'عبد الله المطرود', everyayah: 'Abdullah_Matroud_128kbps' },
  { id: 'alaqimy', name: 'أكرم العلاقمي', everyayah: 'Akram_AlAlaqimy_128kbps' },
  { id: 'suesy', name: 'علي حجاج السويسي', everyayah: 'Ali_Hajjaj_AlSuesy_128kbps' },
  { id: 'abdulkareem', name: 'محمد عبد الكريم', everyayah: 'Muhammad_AbdulKareem_128kbps' },
  { id: 'nabil-rifai', name: 'نبيل الرفاعي', everyayah: 'Nabil_Rifa3i_48kbps' },
  { id: 'sahl-yassin', name: 'سهل ياسين', everyayah: 'Sahl_Yassin_128kbps' },
  { id: 'bukhatir', name: 'صلاح بو خاطر', everyayah: 'Salaah_AbdulRahman_Bukhatir_128kbps' },
  { id: 'yaser-salamah', name: 'ياسر سلامة', everyayah: 'Yaser_Salamah_128kbps' },
  { id: 'aziz-alili', name: 'عزيز عليلي', everyayah: 'aziz_alili_128kbps' },
  { id: 'tunaiji', name: 'خليفة الطنيجي', everyayah: 'khalefa_al_tunaiji_64kbps' },
  { id: 'karim-mansoori', name: 'كريم منصوري', everyayah: 'Karim_Mansoori_40kbps' },
  { id: 'parhizgar', name: 'شهريار پرهيزگار', everyayah: 'Parhizgar_48kbps' },
];

// فولدر مخصص يكتبه المستخدم (لو القارئ مش موجود في القائمة)
export function customReciter(folder) {
  return { id: 'custom:' + folder, name: 'مخصص: ' + folder, everyayah: folder };
}

// 📥 قرّاء mp3quran.net (بتتملي من js/mp3quran.js): { id: 'mq:<رقم المصحف>', name, mq: { id, server, surahs, hafs, timed } }
export let MQ_RECITERS = [];
export function setMqReciters(list) { MQ_RECITERS = list; }
export const isMq = id => String(id || '').startsWith('mq:');

export function findReciter(id) {
  if (isMq(id)) return MQ_RECITERS.find(r => r.id === id) || { id, name: 'قارئ من mp3quran', mq: { id: Number(id.slice(3)) } };
  if (id && id.startsWith('custom:')) return customReciter(id.slice(7));
  return RECITERS.find(r => r.id === id) || RECITERS[0];
}

const pad3 = n => String(n).padStart(3, '0');

// كل الروابط المحتملة لملف آية، بالترتيب
export function ayahAudioUrls(reciter, surah, ayah, globalAyah) {
  if (reciter.mq) return [`mp3q:${reciter.mq.id}/${surah}/${ayah}`];
  const urls = [];
  if (reciter.everyayah) {
    urls.push(`https://everyayah.com/data/${reciter.everyayah}/${pad3(surah)}${pad3(ayah)}.mp3`);
  }
  if (reciter.islamic) {
    for (const br of [128, 192, 64]) {
      urls.push(`https://cdn.islamic.network/quran/audio/${br}/${reciter.islamic}/${globalAyah}.mp3`);
    }
  }
  return urls;
}

// البسملة قبل السورة: أول آية في الفاتحة، ومع قرّاء mp3quran رقمها ٠ من نفس السورة (js/mp3quran.js بيختار منين)
export const basmalaUrls = (reciter, surah) => (reciter.mq ? [`mp3q:${reciter.mq.id}/${surah}/0`] : ayahAudioUrls(reciter, 1, 1, 1));
