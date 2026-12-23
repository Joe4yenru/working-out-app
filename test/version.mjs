// 依檔案內容算出版本號寫進 sw.js。加 --check 只檢查，不寫入
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..'), sw = path.join(root, 'sw.js');
const list = ['index.html', 'app.css', 'manifest.webmanifest', ...['src', 'icons', 'fonts'].flatMap(d => fs.readdirSync(path.join(root, d)).sort().map(f => `${d}/${f}`))];
const h = createHash('sha256'); for (const f of list) h.update(f).update(fs.readFileSync(path.join(root, f)));
const old = fs.readFileSync(sw, 'utf8'), now = old.replace(/VERSION = '.*'/, `VERSION = '${h.digest('hex').slice(0, 10)}'`);
if (process.argv.includes('--check')) { if (old !== now) { console.error('sw.js 版本號過期，請執行 node test/version.mjs'); process.exit(1); } } else fs.writeFileSync(sw, now);
