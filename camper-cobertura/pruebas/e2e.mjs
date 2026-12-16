// Prueba de extremo a extremo: abre la página, simula GPS en Moraleja de Enmedio,
// hace un test real (15 s) contra speed.cloudflare.com, guarda, recarga y exporta.
// Uso: node pruebas/e2e.mjs   (requiere Playwright con Chromium)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
// Aplica las mismas cabeceras que Cloudflare Pages (web/_headers) para detectar bloqueos de la CSP.
const cabeceras = Object.fromEntries(fs.readFileSync(path.join(raiz, '_headers'), 'utf8').split('\n')
  .filter((l) => /^\s+\S+:/.test(l)).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const ruta = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(raiz, ruta === '/' ? 'index.html' : ruta);
  if (!f.startsWith(raiz) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { ...cabeceras, 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0);
const url = `http://localhost:${srv.address().port}/`;

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const nav = await chromium.launch({ proxy });
const ctx = await nav.newContext({
  viewport: { width: 393, height: 852 }, // tamaño de un iPhone 16 Pro
  geolocation: { latitude: 40.2616, longitude: -3.8612, accuracy: 12 },
  permissions: ['geolocation'], locale: 'es-ES', acceptDownloads: true,
});
const pag = await ctx.newPage();
const errores = [];
pag.on('pageerror', (e) => errores.push(e.message));
pag.on('console', (m) => { if (/Content Security Policy|Refused/i.test(m.text())) errores.push('CSP: ' + m.text()); });
const ok = (c, m) => { if (!c) throw new Error('FALLO: ' + m); console.log('✓', m); };

try {
  await pag.goto(url);
  await pag.waitForFunction(() => document.getElementById('estadoPos').textContent.includes('GPS'), null, { timeout: 15000 });
  ok(true, 'ubicación GPS detectada');

  await pag.click('details.panel summary:has-text("Ajustes")');
  await pag.fill('#aDuracion', '15'); await pag.dispatchEvent('#aDuracion', 'change');
  await pag.fill('#aTope', '200'); await pag.dispatchEvent('#aTope', 'change');

  await pag.click('#btnTest');
  await pag.waitForSelector('#formGuardar:not([hidden])', { timeout: 60000 });
  const titulo = await pag.textContent('#tituloTest');
  const bajada = await pag.textContent('#vBajada');
  const lat = await pag.textContent('#vLat');
  const mb = parseFloat((await pag.textContent('#vMB')).replace(',', '.'));
  console.log(`  ${titulo} · bajada ${bajada} Mbps · latencia ${lat} ms · ${mb} MB`);
  ok(/Conexión: \d+\/100/.test(titulo), 'el test da una puntuación');
  const num = (x) => parseFloat(x.replace(',', '.'));
  ok(num(bajada) > 1, 'hay velocidad de descarga (> 1 Mbps)');
  ok(num(await pag.textContent('#vSubida')) > 0.5, 'hay velocidad de subida (> 0,5 Mbps)');
  ok(Number(await pag.textContent('#vEst')) > 0, 'hay estabilidad calculada');
  ok(mb <= 310, 'se respeta el tope de datos (200 MB + bloques en curso)');
  ok((await pag.$$('#streaming > div')).length === 3, 'veredicto SD/HD/4K visible');

  await pag.fill('#gNota', 'Prueba <b>Moraleja</b>; junto al polideportivo');
  await pag.check('#gFav');
  await pag.click('#formGuardar button[type=submit]');
  await pag.waitForSelector('.lista li[data-id]');
  ok(await pag.evaluate(() => window.__cc.mediciones.length) === 1, 'medición guardada');
  ok((await pag.innerHTML('.lista')).includes('&lt;b&gt;Moraleja'), 'la nota se muestra escapada (sin HTML inyectado)');

  await pag.reload();
  await pag.waitForSelector('.lista li[data-id]');
  ok(true, 'la medición sigue tras recargar');

  const [desc] = await Promise.all([pag.waitForEvent('download'), pag.click('#btnCSV')]);
  const csv = fs.readFileSync(await desc.path(), 'utf8');
  ok(csv.trim().split('\n').length === 2 && csv.includes('Moraleja'), 'CSV exportado con la medición');

  if (process.env.CAPTURA) await pag.screenshot({ path: process.env.CAPTURA, fullPage: true });
  ok(errores.length === 0, 'sin errores de JavaScript ' + errores.join(' | '));
  console.log('\nTODAS LAS PRUEBAS E2E PASAN');
} finally {
  await nav.close();
  srv.close();
}
