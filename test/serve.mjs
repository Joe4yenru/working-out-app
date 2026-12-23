// 本機測試用：node test/serve.mjs → http://localhost:8080 ；以記憶體模擬 claude 的 db/user/downloads。?nodb 關掉雲端，/__db 看雲端內容，/__reset 清空
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'); let db = {}, down = false;
const mock = `<script>window.claude={use:async n=>{if(new URLSearchParams(location.search).has('nodb'))return null;
if(n==='user')return{id:async()=>'u1'};if(n==='downloads')return{save:async r=>{(window.__saved??=[]).push(r);return{status:'saved'}}};
if(n==='db'){const docs=async()=>{const r=await fetch('/__db');if(!r.ok)throw{code:'unavailable'};return r.json()};
return{collection:p=>({doc:id=>({get:async()=>{const d=(await docs())[id];return{id,exists:!!d,data:()=>d,metadata:{fromCache:false}}},set:async d=>{const r=await fetch('/__db/'+id,{method:'PUT',body:JSON.stringify(d)}).catch(()=>null);if(!r?.ok)throw{code:'unavailable'}}}),
onSnapshot:next=>{let was='';const go=async()=>{try{const d=await docs(),s=JSON.stringify(d);if(s!==was){was=s;next({metadata:{fromCache:false},docs:Object.keys(d).map(id=>({id,data:()=>d[id]}))})}}catch{}};go();setInterval(go,1000)}})}}return null}}</script>`;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x').pathname;
  if (u === '/__reset') { db = {}; down = false; return r.end('ok'); }
  if (u === '/__down') { down = true; return r.end('ok'); } if (u === '/__up') { down = false; return r.end('ok'); }
  if (u.startsWith('/__db')) { if (down) { r.statusCode = 503; return r.end(); }
    if (q.method === 'PUT') { let b = ''; for await (const x of q) b += x; db[u.slice(6)] = JSON.parse(b); return r.end('ok'); } return r.end(JSON.stringify(db)); }
  const f = path.join(root, u === '/' ? 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  let b = fs.readFileSync(f); if (f.endsWith('index.html')) b = String(b).replace('<head>', '<head>' + mock);
  r.setHeader('content-type', types[path.extname(f)] ?? 'text/plain'); r.setHeader('cache-control', 'no-store'); r.end(b);
}).listen(8080, () => console.log('ready'));
