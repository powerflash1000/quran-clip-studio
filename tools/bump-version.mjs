// رفع رقم الإصدار في كل صفحات البرنامج مرة واحدة (?v= على ملفات js/css + #app-version).
// الاستخدام: node tools/bump-version.mjs 20261214a
// الرقم القديم بيتقري من index.html، وبيتغيّر في كل ملفات .html اللي في أول الفولدر.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const next = process.argv[2];
if (!/^\d{8}[a-z]+$/.test(next || '')) {
  console.error('اكتب الرقم الجديد بالشكل ده: node tools/bump-version.mjs 20261214a');
  process.exit(1);
}
const index = readFileSync(join(root, 'index.html'), 'utf8');
const m = index.match(/\?v=(\d{8}[a-z]+)/);
if (!m) { console.error('مالقيتش رقم الإصدار في index.html'); process.exit(1); }
const old = m[1];
if (old === next) { console.log(`الرقم ${next} موجود بالفعل، مفيش تغيير.`); process.exit(0); }

let files = 0, total = 0;
for (const name of readdirSync(root).filter(f => f.endsWith('.html')).sort()) {
  const path = join(root, name), text = readFileSync(path, 'utf8');
  const n = text.split(old).length - 1;
  if (!n) continue;
  writeFileSync(path, text.split(old).join(next));
  files++; total += n;
  console.log(`${name}: ${n}`);
}
console.log(`خلاص: ${old} ← ${next} في ${files} ملف (${total} مكان).`);
