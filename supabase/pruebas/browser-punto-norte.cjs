// Pruebas de navegador de Punto Norte 920.
// Requiere Playwright y Chromium. No llama a Supabase real.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const req = createRequire(process.env.PLAYWRIGHT_DIR || '/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');

const ROOT = path.join(__dirname, '..', '..');
const server = http.createServer((q, s) => {
  const clean = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const file = path.resolve(ROOT, clean);
  if (!file.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { s.writeHead(404); return s.end('not found'); }
    const ext = path.extname(file);
    const mime = ext === '.html' ? 'text/html' : ext === '.js' ? 'application/javascript' :
      ext === '.css' ? 'text/css' : ext === '.webp' ? 'image/webp' : 'application/octet-stream';
    s.writeHead(200, { 'Content-Type': mime }); s.end(data);
  });
});

const SUPABASE_STUB = `
window.supabase={createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),signOut:async()=>({error:null})},
 from(){return {select(){return {contains(){return {maybeSingle:async()=>({data:null,error:null})}}}}}},
 rpc:async()=>({data:null,error:null})
}}};`;

(async () => {
  await new Promise(resolve => server.listen(8766, resolve));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu'] });
  const results = [];
  const check = (name, pass, detail = '') => results.push({ name, pass, detail });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/supabase.min.js', r => r.fulfill({ contentType: 'application/javascript', body: SUPABASE_STUB }));
    await page.route('https://**/*', r => r.fulfill({ status: 204, body: '' }));

    await page.goto('http://localhost:8766/punto-norte-920/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    check('Punto Norte: carga el expediente', await page.locator('#main').count() === 1);
    check('Punto Norte: menú principal disponible', await page.locator('#menu a').count() > 0);
    check('Punto Norte: no hay errores JavaScript', errors.length === 0, errors.join(' | '));

    await page.goto('http://localhost:8766/punto-norte-920/index.html#votacion', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    check('Punto Norte: administración de votación permanece desactivada',
      (await page.locator('#main').innerText()).includes('votaciones están desactivadas'));

    await page.goto('http://localhost:8766/punto-norte-920/index.html#votar', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    check('Punto Norte: pantalla pública de voto permanece desactivada',
      (await page.locator('#main').innerText()).includes('votaciones están desactivadas'));
  } finally {
    await browser.close();
    server.close();
  }
  const failed = results.filter(x => !x.pass);
  for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'} - ${r.name}${r.detail ? ' | ' + r.detail : ''}`);
  console.log(`TOTAL ${results.length} · PASS ${results.length - failed.length} · FAIL ${failed.length}`);
  process.exit(failed.length ? 1 : 0);
})().catch(err => { console.error(err); server.close(); process.exit(2); });
