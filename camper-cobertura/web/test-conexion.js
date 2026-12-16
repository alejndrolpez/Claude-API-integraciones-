// Test de conexión contra los servidores públicos de Cloudflare (speed.cloudflare.com).
// Fases: latencia en reposo → bajada (con latencia bajo carga) → subida → latencia final.
import { mediana, percentil, jitter, serieMbps, estabilidad, aMbps } from './metricas.js';

const BASE = 'https://speed.cloudflare.com';
const ahora = () => performance.now();

async function medirLatencia(signal) {
  const url = `${BASE}/__down?bytes=0&r=${Math.random()}`;
  const t0 = ahora();
  const r = await fetch(url, { cache: 'no-store', signal });
  await r.arrayBuffer();
  const t1 = ahora();
  // Si el navegador expone Resource Timing (Cloudflare envía Timing-Allow-Origin: *), usamos el tiempo de red puro.
  const e = performance.getEntriesByName(url).pop();
  let ms = e && e.responseStart > 0 && e.requestStart > 0 ? e.responseStart - e.requestStart : t1 - t0;
  // Restamos el tiempo de proceso del servidor si viene en Server-Timing.
  const st = r.headers.get('server-timing') || '';
  const m = st.match(/cfSpeedWorker;dur=([\d.]+)/);
  if (m) ms = Math.max(1, ms - parseFloat(m[1]));
  return ms;
}

/**
 * @param {object} op
 * @param {number} op.duracionS  duración total (por defecto 60)
 * @param {number} op.topeMB     tope de datos a gastar
 * @param {(estado)=>void} op.progreso
 * @param {AbortSignal} op.signal
 */
export async function testConexion({ duracionS = 60, topeMB = 1000, progreso = () => {}, signal } = {}) {
  const D = duracionS * 1000;
  const tope = topeMB * 1e6;
  const inicio = ahora();
  const r = {
    latReposo: [], latCarga: [], latFinal: [],
    bajada: [], subida: [], bytes: 0, peticiones: 0, fallos: 0,
    fases: {},
  };
  const t = () => ahora() - inicio;
  // Presupuesto: 80 % del tope para la descarga y 20 % para la subida.
  let bytesBajada = 0, bytesSubida = 0;
  const quedaBajada = () => bytesBajada < tope * 0.8;
  const quedaSubida = () => bytesSubida < tope * 0.2;
  const fase = (nombre) => progreso({ fase: nombre, t: t(), D, r });
  const parar = () => signal?.aborted;

  // 1) Latencia en reposo (~8 % del tiempo, mínimo 10 sondas)
  fase('Latencia');
  const finLat = D * 0.08;
  while ((t() < finLat || r.latReposo.length < 10) && r.latReposo.length < 40 && !parar()) {
    try { r.latReposo.push(await medirLatencia(signal)); } catch { r.fallos++; }
    r.peticiones++;
    fase('Latencia');
  }

  // 2) Bajada: 3 flujos en paralelo, tamaño adaptativo, sondas de latencia cada segundo.
  const iniBajada = t();
  const finBajada = D * 0.6;
  fase('Descarga');
  const flujoBajada = async () => {
    let tam = 1e6;
    while (t() < finBajada && quedaBajada() && !parar()) {
      const t0 = ahora();
      try {
        r.peticiones++;
        const resp = await fetch(`${BASE}/__down?bytes=${Math.round(tam)}&r=${Math.random()}`, { cache: 'no-store', signal });
        const lector = resp.body.getReader();
        for (;;) {
          const { done, value } = await lector.read();
          if (done) break;
          r.bytes += value.length; bytesBajada += value.length;
          r.bajada.push({ t: t(), bytes: value.length });
          if (t() >= finBajada || !quedaBajada() || parar()) { lector.cancel().catch(() => {}); break; }
        }
        const dur = ahora() - t0;
        tam = dur < 1500 ? Math.min(tam * 2, 50e6) : dur > 5000 ? Math.max(tam / 2, 250e3) : tam;
      } catch (e) {
        if (parar()) break;
        r.fallos++;
        await new Promise((ok) => setTimeout(ok, 300));
      }
    }
  };
  let bajandoActivos = 3;
  const sondasCarga = async (hasta, destino) => {
    while (t() < hasta && bajandoActivos > 0 && !parar()) {
      try { destino.push(await medirLatencia(signal)); } catch { if (!parar()) r.fallos++; }
      r.peticiones++;
      await new Promise((ok) => setTimeout(ok, 1000));
    }
  };
  const tic = setInterval(() => fase('Descarga'), 250);
  const conFin = async () => { await flujoBajada(); bajandoActivos--; };
  await Promise.all([conFin(), conFin(), conFin(), sondasCarga(finBajada, r.latCarga)]);
  clearInterval(tic);
  // Fin real = último dato recibido (si se agota el presupuesto antes, no contamos segundos vacíos).
  const finBajadaReal = r.bajada.length ? r.bajada[r.bajada.length - 1].t : t();

  // 3) Subida: 2 flujos, el tiempo de cada envío se reparte por segundos.
  const iniSubida = t();
  const finSubida = D * 0.88;
  fase('Subida');
  const flujoSubida = async () => {
    let tam = 250e3;
    while (t() < finSubida && quedaSubida() && !parar()) {
      const cuerpo = new Uint8Array(Math.round(Math.min(tam, Math.max(100e3, tope * 0.2 - bytesSubida))));
      const t0 = t();
      try {
        r.peticiones++;
        const resp = await fetch(`${BASE}/__up?r=${Math.random()}`, { method: 'POST', body: cuerpo, cache: 'no-store', signal });
        await resp.arrayBuffer();
        const t1 = t();
        r.bytes += cuerpo.length; bytesSubida += cuerpo.length;
        // Repartimos los bytes enviados de forma uniforme entre t0 y t1.
        const pasos = Math.max(1, Math.ceil((t1 - t0) / 100));
        for (let i = 0; i < pasos; i++) r.subida.push({ t: t0 + ((i + 0.5) * (t1 - t0)) / pasos, bytes: cuerpo.length / pasos });
        const dur = t1 - t0;
        tam = dur < 1000 ? Math.min(tam * 2, 16e6) : dur > 4000 ? Math.max(tam / 2, 100e3) : tam;
      } catch {
        if (parar()) break;
        r.fallos++;
        await new Promise((ok) => setTimeout(ok, 300));
      }
    }
  };
  const tic2 = setInterval(() => fase('Subida'), 250);
  await Promise.all([flujoSubida(), flujoSubida()]);
  clearInterval(tic2);
  const finSubidaReal = r.subida.length ? Math.max(...r.subida.map((m) => m.t)) + 50 : t();

  // 4) Latencia final hasta completar la duración: detecta si la conexión se degrada.
  fase('Estabilidad');
  while (t() < D && !parar()) {
    try { r.latFinal.push(await medirLatencia(signal)); } catch { if (!parar()) r.fallos++; }
    r.peticiones++;
    fase('Estabilidad');
    await new Promise((ok) => setTimeout(ok, 400));
  }

  // Resultados
  let serieBajada = serieMbps(r.bajada, iniBajada, finBajadaReal);
  // Fase de descarga muy corta (p. ej. se agotó el tope de datos): intervalos de 250 ms y arranque de 0,5 s.
  if (serieBajada.length < 4) serieBajada = serieMbps(r.bajada, iniBajada, finBajadaReal, 500, 250);
  const serieSubida = serieMbps(r.subida, iniSubida, finSubidaReal, 1000);
  // Si la bajada fue corta (tope de datos), usamos la media global como respaldo.
  const bajadaMed = mediana(serieBajada) ?? (bytesBajada ? aMbps(bytesBajada, finBajadaReal - iniBajada) : null);
  const subidaMed = mediana(serieSubida) ?? (bytesSubida ? aMbps(bytesSubida, finSubidaReal - iniSubida) : null);
  const todasLat = [...r.latReposo, ...r.latFinal];
  const latencia = mediana(todasLat);
  const res = {
    bajada_mbps: bajadaMed,
    bajada_p10_mbps: percentil(serieBajada, 10) ?? bajadaMed,
    tope_alcanzado: !quedaBajada(),
    subida_mbps: subidaMed,
    latencia_ms: latencia,
    latencia_carga_ms: mediana(r.latCarga),
    jitter_ms: jitter(todasLat),
    estabilidad: estabilidad({
      serieBajada, fallos: r.fallos, peticiones: r.peticiones,
      latReposo: latencia, latCarga: mediana(r.latCarga),
    }),
    mb_gastados: r.bytes / 1e6,
    fallos: r.fallos,
    peticiones: r.peticiones,
    serie_bajada: serieBajada.map((x) => Math.round(x * 10) / 10),
    duracion_s: Math.round(t() / 1000),
    cancelado: !!parar(),
  };
  fase('Fin');
  return res;
}
