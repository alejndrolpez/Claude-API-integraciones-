import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../web/metricas.js';

test('mediana y percentil', () => {
  assert.equal(M.mediana([5, 1, 3]), 3);
  assert.equal(M.mediana([1, 2, 3, 4]), 2.5);
  assert.equal(M.mediana([]), null);
  assert.equal(M.percentil([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110], 10), 20);
});

test('jitter', () => {
  assert.equal(M.jitter([20, 30, 20, 30]), 10);
  assert.equal(M.jitter([20]), null);
});

test('serieMbps agrupa por segundos y descarta el arranque', () => {
  // 1.25 MB por segundo = 10 Mbps, durante 6 s
  const muestras = [];
  for (let t = 0; t < 6000; t += 100) muestras.push({ t, bytes: 125000 });
  const s = M.serieMbps(muestras, 0, 6000, 2000);  // descarte explícito de 2 s
  assert.equal(s.length, 4);
  s.forEach((x) => assert.ok(Math.abs(x - 10) < 1e-9));
});

test('serieMbps con intervalos de 250 ms', () => {
  const muestras = [];
  for (let t = 0; t < 2000; t += 50) muestras.push({ t, bytes: 12500 }); // 2 Mbps
  const s = M.serieMbps(muestras, 0, 2000, 500, 250);
  assert.equal(s.length, 6);
  s.forEach((x) => assert.ok(Math.abs(x - 2) < 1e-9));
});

test('estabilidad: línea constante = 100, con cortes baja', () => {
  assert.equal(M.estabilidad({ serieBajada: [20, 20, 20, 20, 20], fallos: 0, peticiones: 10 }), 100);
  const mala = M.estabilidad({ serieBajada: [20, 0, 20, 2, 20, 18], fallos: 2, peticiones: 10 });
  assert.ok(mala < 30, `esperaba <30 y salió ${mala}`);
  assert.equal(M.etiquetaEstabilidad(80), 'Estable');
  assert.equal(M.etiquetaEstabilidad(60), 'Irregular');
  assert.equal(M.etiquetaEstabilidad(10), 'Inestable');
});

test('veredicto de streaming', () => {
  const v = Object.fromEntries(M.veredictoStreaming({ bajadaMed: 30, bajadaP10: 20, latencia: 40 }).map((x) => [x.id, x.estado]));
  assert.deepEqual(v, { SD: 'ok', HD: 'ok', '4K': 'ok' });
  const w = Object.fromEntries(M.veredictoStreaming({ bajadaMed: 8, bajadaP10: 3, latencia: 40 }).map((x) => [x.id, x.estado]));
  assert.deepEqual(w, { SD: 'justo', HD: 'justo', '4K': 'no' });
});

test('puntuación de conexión en rango y ordenada', () => {
  const buena = M.puntuacionConexion({ bajadaMed: 80, bajadaP10: 60, subidaMed: 20, latencia: 30, estab: 90 });
  const mala = M.puntuacionConexion({ bajadaMed: 2, bajadaP10: 0.5, subidaMed: 0.5, latencia: 250, estab: 20 });
  assert.ok(buena > 85 && buena <= 100, String(buena));
  assert.ok(mala < 30 && mala >= 0, String(mala));
});

test('distancia Moraleja de Enmedio – Móstoles ≈ 7 km', () => {
  const d = M.distancia({ lat: 40.2616, lon: -3.8612 }, { lat: 40.3223, lon: -3.8649 });
  assert.ok(d > 6000 && d < 8000, String(d));
});

test('confianza por antigüedad', () => {
  const ahora = Date.parse('2026-12-07T12:00:00Z');
  assert.equal(M.confianza('2026-12-01T12:00:00Z', ahora), 'alta');
  assert.equal(M.confianza('2026-08-01T12:00:00Z', ahora), 'media');
  assert.equal(M.confianza('2025-01-01T12:00:00Z', ahora), 'baja');
});

test('enlaces de navegación', () => {
  assert.equal(M.enlaceWaze(40.26155, -3.86121), 'https://waze.com/ul?ll=40.261550,-3.861210&navigate=yes');
  assert.match(M.enlaceGoogleMaps(40.26155, -3.86121), /destination=40\.261550,-3\.861210&travelmode=driving/);
});

test('CSV escapa comillas y punto y coma', () => {
  const csv = M.aCSV([{ fecha: 'x', nota: 'Junto al "pinar"; tranquilo', bajada_mbps: 12.345 }]);
  assert.match(csv, /"Junto al ""pinar""; tranquilo"/);
  assert.match(csv, /12,35/);
});
