// Cálculos puros (sin DOM ni red) para poder probarlos con Node.
// Todas las velocidades en Mbps, tiempos en ms.

export const UMBRALES_STREAMING = [
  // Velocidades recomendadas por Netflix (orientativas) y consumo aproximado por hora.
  { id: 'SD', nombre: 'SD', mbps: 3, gbHora: 0.7 },
  { id: 'HD', nombre: 'HD (1080p)', mbps: 5, gbHora: 3 },
  { id: '4K', nombre: '4K', mbps: 15, gbHora: 7 },
];

export function mediana(v) {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function percentil(v, p) {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[i];
}

// Jitter: media de la diferencia absoluta entre latencias consecutivas (RFC 3550, simplificado).
export function jitter(lat) {
  if (lat.length < 2) return null;
  let t = 0;
  for (let i = 1; i < lat.length; i++) t += Math.abs(lat[i] - lat[i - 1]);
  return t / (lat.length - 1);
}

// bytes por segundo → Mbps
export const aMbps = (bytes, ms) => (ms > 0 ? (bytes * 8) / (ms * 1000) : 0);

// Convierte muestras {t: ms desde inicio, bytes} en Mbps por segundo, descartando el arranque.
// cuboMs permite intervalos más finos cuando la fase ha sido muy corta.
export function serieMbps(muestras, inicioMs, finMs, descartarMs = 3000, cuboMs = 1000) {
  const desde = inicioMs + descartarMs;
  const n = Math.floor((finMs - desde) / cuboMs);
  if (n <= 0) return [];
  const cubos = new Array(n).fill(0);
  for (const m of muestras) {
    const i = Math.floor((m.t - desde) / cuboMs);
    if (i >= 0 && i < n) cubos[i] += m.bytes;
  }
  return cubos.map((x) => aMbps(x, cuboMs));
}

// Estabilidad 0-100: peor momento (p10) frente a la mediana, penalizado por fallos
// y por cuánto sube la latencia cuando la línea está cargada.
export function estabilidad({ serieBajada, fallos = 0, peticiones = 1, latReposo, latCarga }) {
  const med = mediana(serieBajada);
  if (!med) return 0;
  const p10 = percentil(serieBajada, 10);
  let s = Math.min(1, p10 / med);
  s *= 1 - Math.min(1, fallos / Math.max(1, peticiones));
  if (latReposo && latCarga) {
    const extra = Math.max(0, latCarga - latReposo);
    s *= extra > 300 ? 0.7 : extra > 100 ? 0.85 : 1;
  }
  if (serieBajada.some((x) => x < 0.05)) s *= 0.8; // segundos sin datos = microcortes
  return Math.round(s * 100);
}

export function etiquetaEstabilidad(e) {
  if (e >= 75) return 'Estable';
  if (e >= 50) return 'Irregular';
  return 'Inestable';
}

// Veredicto por calidad: OK si incluso el peor momento (p10) supera el umbral con margen.
export function veredictoStreaming({ bajadaMed, bajadaP10, latencia }) {
  return UMBRALES_STREAMING.map((u) => {
    let estado = 'no';
    if (bajadaP10 != null && bajadaP10 >= u.mbps * 1.2 && (latencia == null || latencia < 200)) estado = 'ok';
    else if (bajadaMed != null && bajadaMed >= u.mbps) estado = 'justo';
    return { ...u, estado };
  });
}

// Puntuación de conexión 0-100 (el 40 % del ranking en Fase 3).
export function puntuacionConexion({ bajadaMed, bajadaP10, subidaMed, latencia, estab }) {
  if (bajadaMed == null) return 0;
  const lg = (x, max) => Math.min(1, Math.log10(1 + Math.max(0, x)) / Math.log10(1 + max));
  const vel = 0.6 * lg(bajadaP10 ?? bajadaMed, 50) + 0.2 * lg(bajadaMed, 100) + 0.2 * lg(subidaMed ?? 0, 20);
  const lat = latencia == null ? 0.5 : Math.max(0, Math.min(1, (300 - latencia) / 260));
  return Math.round(100 * (0.6 * vel + 0.15 * lat + 0.25 * ((estab ?? 0) / 100)));
}

export function colorPuntuacion(p) {
  if (p >= 75) return '#3ddc84';
  if (p >= 50) return '#ffd23f';
  if (p >= 25) return '#ff8c42';
  return '#ff4d4d';
}

// Distancia en metros (haversine).
export function distancia(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Confianza de una medición propia según antigüedad.
export function confianza(fechaISO, ahora = Date.now()) {
  const dias = (ahora - new Date(fechaISO).getTime()) / 86400000;
  if (dias <= 30) return 'alta';
  if (dias <= 180) return 'media';
  return 'baja';
}

export const enlaceGoogleMaps = (lat, lon) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}&travelmode=driving`;
export const enlaceWaze = (lat, lon) => `https://waze.com/ul?ll=${lat.toFixed(6)},${lon.toFixed(6)}&navigate=yes`;

// CSV con separador ; (Excel en español) y comillas escapadas.
export function aCSV(mediciones) {
  const cols = ['fecha', 'lat', 'lon', 'precision_m', 'operador', 'dispositivo', 'bajada_mbps', 'bajada_p10_mbps',
    'subida_mbps', 'latencia_ms', 'latencia_carga_ms', 'jitter_ms', 'estabilidad', 'puntuacion', 'mb_gastados', 'favorito', 'nota'];
  const campo = (v) => {
    if (v == null) return '';
    const s = typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(';'), ...mediciones.map((m) => cols.map((c) => campo(m[c])).join(';'))].join('\n');
}
