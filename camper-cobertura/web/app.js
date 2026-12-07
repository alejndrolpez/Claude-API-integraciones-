import {
  veredictoStreaming, puntuacionConexion, colorPuntuacion, etiquetaEstabilidad, confianza,
  enlaceGoogleMaps, enlaceWaze, aCSV,
} from './metricas.js';
import { testConexion } from './test-conexion.js';

// ---------- Datos fijos ----------
const OPERADORES = [
  'Yoigo (red MasOrange)', 'Orange (red MasOrange)', 'MásMóvil / Simyo / Pepephone (red MasOrange)',
  'Movistar / O2 (red Movistar)', 'Vodafone / Lowi (red Vodafone)', 'Digi', 'Otro',
];
const DISPOSITIVOS = [
  'iPhone (datos directos)', 'Tablet vía punto de acceso del iPhone', 'Tablet con SIM propia', 'Otro',
];
const BASES = { 'Moraleja de Enmedio': { lat: 40.2625, lon: -3.8609 } };
const CLAVE_MED = 'cc.mediciones.v1';
const CLAVE_AJ = 'cc.ajustes.v1';

// ---------- Utilidades ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 1) => (x == null || Number.isNaN(x) ? '–' : x >= 100 ? Math.round(x).toString() : x.toFixed(d).replace('.', ','));
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
function aviso(txt, ms = 3500) {
  const a = $('aviso'); a.textContent = txt; a.classList.add('ver');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), ms);
}
function opciones(sel, lista, valor) {
  sel.innerHTML = lista.map((o) => `<option${o === valor ? ' selected' : ''}>${esc(o)}</option>`).join('');
}
function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- Estado ----------
const ajustes = Object.assign(
  { duracion: 60, tope: 1000, operador: OPERADORES[0], dispositivo: DISPOSITIVOS[0], base: 'Moraleja de Enmedio' },
  leer(CLAVE_AJ, {}),
);
let mediciones = leer(CLAVE_MED, []);
let posicion = null; // {lat, lon, precision, origen}
let ultimo = null;   // resultado pendiente de guardar
let abortar = null;

// ---------- Mapa ----------
const base0 = BASES[ajustes.base] || BASES['Moraleja de Enmedio'];
const mapa = L.map('mapa', { zoomControl: true }).setView([base0.lat, base0.lon], 12);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '© OpenStreetMap',
}).addTo(mapa);
const capaMed = L.layerGroup().addTo(mapa);
let marcaYo = null, circuloYo = null;

function ponerPosicion(lat, lon, precision, origen) {
  posicion = { lat, lon, precision: precision ?? null, origen };
  if (!marcaYo) {
    marcaYo = L.circleMarker([lat, lon], { radius: 9, color: '#fff', weight: 3, fillColor: '#2f8cff', fillOpacity: 1 }).addTo(mapa);
    circuloYo = L.circle([lat, lon], { radius: precision || 0, color: '#2f8cff', weight: 1, fillOpacity: 0.12 }).addTo(mapa);
  } else {
    marcaYo.setLatLng([lat, lon]); circuloYo.setLatLng([lat, lon]).setRadius(precision || 0);
  }
  marcaYo.bindTooltip(origen === 'gps' ? 'Estás aquí' : 'Ubicación fijada a mano');
  const chip = $('estadoPos');
  chip.textContent = origen === 'gps' ? `GPS ±${Math.round(precision)} m` : origen === 'mapa' ? 'Fijada en el mapa' : `Buscada: ${origen}`;
  chip.classList.add('ok');
}

function ubicar({ silencioso = false } = {}) {
  return new Promise((ok) => {
    if (!('geolocation' in navigator)) { if (!silencioso) aviso('Este navegador no da la ubicación. Fíjala en el mapa.'); return ok(false); }
    $('estadoPos').textContent = 'Buscando GPS…';
    navigator.geolocation.getCurrentPosition(
      (p) => {
        ponerPosicion(p.coords.latitude, p.coords.longitude, p.coords.accuracy, 'gps');
        mapa.setView([p.coords.latitude, p.coords.longitude], Math.max(mapa.getZoom(), 15));
        ok(true);
      },
      (e) => {
        $('estadoPos').textContent = posicion ? $('estadoPos').textContent : 'Sin ubicación';
        if (!silencioso) {
          aviso(e.code === 1
            ? 'Permiso de ubicación denegado. En iPhone: Ajustes › Privacidad › Localización › Safari. O fija el punto en el mapa.'
            : 'No se pudo obtener el GPS. Prueba al aire libre o fija el punto en el mapa.', 6000);
        }
        ok(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}

let modoFijar = false;
$('btnFijar').onclick = () => {
  modoFijar = !modoFijar;
  $('btnFijar').setAttribute('aria-pressed', String(modoFijar));
  if (modoFijar) aviso('Toca el mapa donde estás.');
};
mapa.on('click', (e) => {
  if (!modoFijar) return;
  ponerPosicion(e.latlng.lat, e.latlng.lng, null, 'mapa');
  modoFijar = false; $('btnFijar').setAttribute('aria-pressed', 'false');
});
$('btnUbicar').onclick = () => ubicar();
$('btnBase').onclick = async () => {
  const b = BASES[ajustes.base];
  if (b) return mapa.setView([b.lat, b.lon], 13);
  await buscar(ajustes.base, false);
};

async function buscar(q, fijar = true) {
  if (!q.trim()) return;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=es&accept-language=es&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    const [x] = await r.json();
    if (!x) return aviso('No encuentro ese lugar.');
    const lat = parseFloat(x.lat), lon = parseFloat(x.lon);
    mapa.setView([lat, lon], 14);
    if (fijar) ponerPosicion(lat, lon, null, q.slice(0, 30));
  } catch { aviso('El buscador no responde. ¿Hay conexión?'); }
}
$('formBuscar').onsubmit = (e) => { e.preventDefault(); buscar($('qPoblacion').value); };

// ---------- Test ----------
function pintarGrafica(serie) {
  const s = $('grafica');
  const W = s.clientWidth || 300, H = s.clientHeight || 90;
  if (!serie.length) { s.innerHTML = ''; return; }
  const max = Math.max(...serie, 1);
  const paso = W / Math.max(1, serie.length);
  const barras = serie.map((v, i) => {
    const h = Math.max(2, (v / max) * (H - 18));
    return `<rect x="${(i * paso + 1).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${Math.max(1, paso - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${v < 0.05 ? '#ff6b5a' : '#3ddc84'}"/>`;
  }).join('');
  s.innerHTML = `${barras}<text x="6" y="14" fill="#9db3a8" font-size="12">máx ${fmt(max)} Mbps · descarga segundo a segundo</text>`;
}

function pintarStreaming(res) {
  const v = veredictoStreaming({ bajadaMed: res.bajada_mbps, bajadaP10: res.bajada_p10_mbps, latencia: res.latencia_ms });
  const txt = { ok: 'Fluido', justo: 'Justo', no: 'No' };
  $('streaming').innerHTML = v.map((u) => `<div class="${u.estado}"><b>${esc(u.nombre)}</b>${txt[u.estado]}<br><small>≥${u.mbps} Mbps · ~${String(u.gbHora).replace('.', ',')} GB/h</small></div>`).join('');
}

function pintarCifras(res) {
  $('vBajada').textContent = fmt(res.bajada_mbps);
  $('vSubida').textContent = fmt(res.subida_mbps);
  $('vLat').textContent = fmt(res.latencia_ms, 0);
  $('vJit').textContent = fmt(res.jitter_ms, 0);
  $('vEst').textContent = res.estabilidad ?? '–';
  $('vEstTxt').textContent = res.estabilidad != null ? etiquetaEstabilidad(res.estabilidad) : '/100';
  $('vMB').textContent = fmt(res.mb_gastados, 0);
}

$('btnTest').onclick = async () => {
  if (abortar) return;
  if (!posicion) await ubicar({ silencioso: true });
  if (!posicion) aviso('Sin ubicación: el test se hará igual, pero fija el punto en el mapa antes de guardar.', 5000);
  $('panelTest').hidden = false; $('formGuardar').hidden = true;
  $('streaming').innerHTML = ''; $('peor').textContent = ''; pintarGrafica([]);
  ['vBajada', 'vSubida', 'vLat', 'vJit', 'vEst'].forEach((i) => ($(i).textContent = '–'));
  $('tituloTest').textContent = 'Midiendo…';
  $('btnTest').disabled = true; $('btnCancelar').hidden = false;
  $('panelTest').scrollIntoView({ behavior: 'smooth', block: 'start' });
  abortar = new AbortController();
  const nombresFase = { Latencia: 'Midiendo latencia en reposo', Descarga: 'Descargando (3 flujos) y midiendo latencia bajo carga', Subida: 'Subiendo datos', Estabilidad: 'Comprobando estabilidad', Fin: 'Terminado' };
  try {
    const res = await testConexion({
      duracionS: ajustes.duracion, topeMB: ajustes.tope, signal: abortar.signal,
      progreso: ({ fase, t, D, r }) => {
        $('barra').style.width = `${Math.min(100, (t / D) * 100)}%`;
        $('faseTxt').textContent = `${nombresFase[fase] || fase} · ${Math.round(t / 1000)} / ${Math.round(D / 1000)} s`;
        $('vMB').textContent = fmt(r.bytes / 1e6, 0);
        const ult = r.latReposo.at(-1) ?? r.latFinal.at(-1);
        if (ult && $('vLat').textContent === '–') $('vLat').textContent = fmt(ult, 0);
      },
    });
    if (res.bajada_mbps == null) throw new Error('sin datos');
    ultimo = res; window.__cc.ultimoRes = res;
    pintarCifras(res); pintarStreaming(res); pintarGrafica(res.serie_bajada);
    const p = puntuacionConexion({ bajadaMed: res.bajada_mbps, bajadaP10: res.bajada_p10_mbps, subidaMed: res.subida_mbps, latencia: res.latencia_ms, estab: res.estabilidad });
    res.puntuacion = p;
    $('tituloTest').textContent = `Conexión: ${p}/100${res.cancelado ? ' (test incompleto)' : ''}`;
    $('peor').textContent = `Peor momento (10 % más lento): ${fmt(res.bajada_p10_mbps)} Mbps · Latencia con la línea cargada: ${fmt(res.latencia_carga_ms, 0)} ms · Fallos: ${res.fallos}/${res.peticiones}${res.tope_alcanzado ? ` · Se alcanzó el tope de datos (${ajustes.tope} MB): la descarga se midió durante menos tiempo` : ''}`;
    $('barra').style.width = '100%';
    $('faseTxt').textContent = `Terminado en ${res.duracion_s} s. Resultado de este momento, no una garantía.`;
    opciones($('gOperador'), OPERADORES, ajustes.operador);
    opciones($('gDispositivo'), DISPOSITIVOS, ajustes.dispositivo);
    $('gNota').value = ''; $('gFav').checked = false;
    $('formGuardar').hidden = false;
  } catch (e) {
    $('tituloTest').textContent = 'Test sin resultado';
    $('faseTxt').textContent = abortar.signal.aborted ? 'Cancelado.' : 'No se pudo conectar con el servidor de test. ¿Hay datos móviles?';
  } finally {
    abortar = null; $('btnTest').disabled = false; $('btnCancelar').hidden = true;
  }
};
$('btnCancelar').onclick = () => abortar?.abort();

$('formGuardar').onsubmit = (e) => {
  e.preventDefault();
  if (!ultimo) return;
  if (!posicion) { aviso('Fija primero tu posición en el mapa (botón «Fijar en el mapa»).', 5000); return; }
  const { serie_bajada, ...r } = ultimo;
  const m = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fecha: new Date().toISOString(),
    lat: posicion.lat, lon: posicion.lon, precision_m: posicion.precision, origen_pos: posicion.origen,
    operador: $('gOperador').value, dispositivo: $('gDispositivo').value,
    nota: $('gNota').value.trim(), favorito: $('gFav').checked,
    ...r, serie_bajada,
  };
  mediciones.unshift(m);
  if (!escribir(CLAVE_MED, mediciones)) aviso('No se pudo guardar en este navegador (¿modo privado?). Exporta la copia de seguridad.', 6000);
  else aviso('Medición guardada.');
  ultimo = null; $('formGuardar').hidden = true;
  pintarMediciones();
};
$('btnDescartar').onclick = () => { ultimo = null; $('formGuardar').hidden = true; };

// ---------- Mediciones ----------
function htmlPopup(m) {
  const f = new Date(m.fecha);
  return `<b>${m.puntuacion}/100</b> · ${esc(f.toLocaleDateString('es-ES'))} ${esc(f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }))}<br>
  ↓ ${fmt(m.bajada_mbps)} · ↑ ${fmt(m.subida_mbps)} Mbps · ${fmt(m.latencia_ms, 0)} ms<br>
  ${esc(etiquetaEstabilidad(m.estabilidad))} · confianza ${confianza(m.fecha)}<br>
  ${m.nota ? `<i>${esc(m.nota)}</i><br>` : ''}
  <a href="${enlaceGoogleMaps(m.lat, m.lon)}" target="_blank" rel="noopener">Google Maps</a> ·
  <a href="${enlaceWaze(m.lat, m.lon)}" target="_blank" rel="noopener">Waze</a>`;
}

function pintarMediciones() {
  capaMed.clearLayers();
  for (const m of mediciones) {
    L.circleMarker([m.lat, m.lon], {
      radius: m.favorito ? 12 : 9, color: m.favorito ? '#ffd23f' : '#0b1411', weight: m.favorito ? 3 : 2,
      fillColor: colorPuntuacion(m.puntuacion), fillOpacity: confianza(m.fecha) === 'baja' ? 0.45 : 0.9,
    }).bindPopup(htmlPopup(m)).addTo(capaMed);
  }
  const lista = $('soloFav').checked ? mediciones.filter((m) => m.favorito) : mediciones;
  if (!lista.length) {
    $('lista').innerHTML = `<li class="vacio" style="display:block">Aún no hay mediciones${$('soloFav').checked ? ' favoritas' : ''}. Pulsa «¿Qué hay donde estoy?» y guarda el resultado.</li>`;
    return;
  }
  $('lista').innerHTML = lista.map((m) => {
    const f = new Date(m.fecha);
    return `<li data-id="${esc(m.id)}">
      <div class="nota-p" style="background:${colorPuntuacion(m.puntuacion)}">${m.puntuacion}</div>
      <div>
        <div class="nota">${m.favorito ? '★ ' : ''}${esc(m.nota || 'Sin nota')}</div>
        <div class="meta">${esc(f.toLocaleDateString('es-ES'))} ${esc(f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }))} · ↓${fmt(m.bajada_mbps)} ↑${fmt(m.subida_mbps)} Mbps · ${fmt(m.latencia_ms, 0)} ms · ${esc(etiquetaEstabilidad(m.estabilidad))} · ${esc(m.operador)} · ${esc(m.dispositivo)}</div>
      </div>
      <div class="acc">
        <button class="sec peq" data-a="ver">Ver</button>
        <button class="sec peq" data-a="fav">${m.favorito ? 'Quitar ★' : '★ Favorito'}</button>
        <a class="sec peq boton-archivo" href="${enlaceGoogleMaps(m.lat, m.lon)}" target="_blank" rel="noopener">Google Maps</a>
        <a class="sec peq boton-archivo" href="${enlaceWaze(m.lat, m.lon)}" target="_blank" rel="noopener">Waze</a>
        <button class="sec peq" data-a="borrar">Borrar</button>
      </div>
    </li>`;
  }).join('');
}

$('lista').onclick = (e) => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const id = b.closest('li').dataset.id;
  const m = mediciones.find((x) => x.id === id); if (!m) return;
  if (b.dataset.a === 'ver') { mapa.setView([m.lat, m.lon], 16); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  if (b.dataset.a === 'fav') { m.favorito = !m.favorito; escribir(CLAVE_MED, mediciones); pintarMediciones(); }
  if (b.dataset.a === 'borrar') {
    if (b.dataset.confirmar !== '1') { b.dataset.confirmar = '1'; b.textContent = '¿Seguro?'; return; }
    mediciones = mediciones.filter((x) => x.id !== id); escribir(CLAVE_MED, mediciones); pintarMediciones(); aviso('Medición borrada.');
  }
};
$('soloFav').onchange = pintarMediciones;

$('btnCSV').onclick = () => {
  if (!mediciones.length) return aviso('No hay mediciones que exportar.');
  descargar(`mediciones-${hoy()}.csv`, '﻿' + aCSV(mediciones), 'text/csv;charset=utf-8');
};
$('btnJSON').onclick = () => descargar(`cobertura-copia-${hoy()}.json`, JSON.stringify({ version: 1, ajustes, mediciones }, null, 1), 'application/json');
$('fImportar').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const datos = JSON.parse(await f.text());
    const entrantes = Array.isArray(datos) ? datos : datos.mediciones;
    if (!Array.isArray(entrantes)) throw new Error();
    const ids = new Set(mediciones.map((m) => m.id));
    const validas = entrantes.filter((m) => m && m.id && Number.isFinite(m.lat) && Number.isFinite(m.lon) && !ids.has(m.id));
    mediciones = [...mediciones, ...validas].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    escribir(CLAVE_MED, mediciones); pintarMediciones();
    aviso(`Restauradas ${validas.length} mediciones nuevas.`);
  } catch { aviso('Ese archivo no es una copia válida.'); }
  e.target.value = '';
};

// ---------- Ajustes ----------
function pintarAjustes() {
  $('aDuracion').value = ajustes.duracion; $('aTope').value = ajustes.tope; $('aBase').value = ajustes.base;
  opciones($('aOperador'), OPERADORES, ajustes.operador);
  opciones($('aDispositivo'), DISPOSITIVOS, ajustes.dispositivo);
}
const guardarAjustes = () => {
  ajustes.duracion = Math.min(120, Math.max(15, parseInt($('aDuracion').value, 10) || 60));
  ajustes.tope = Math.min(5000, Math.max(50, parseInt($('aTope').value, 10) || 1000));
  ajustes.operador = $('aOperador').value; ajustes.dispositivo = $('aDispositivo').value;
  ajustes.base = $('aBase').value.trim() || 'Moraleja de Enmedio';
  escribir(CLAVE_AJ, ajustes);
};
['aDuracion', 'aTope', 'aOperador', 'aDispositivo', 'aBase'].forEach((i) => ($(i).onchange = guardarAjustes));

// ---------- Inicio ----------
pintarAjustes();
pintarMediciones();
$('btnCancelar').hidden = true;
new ResizeObserver(() => ultimo && pintarGrafica(ultimo.serie_bajada || [])).observe($('grafica'));
ubicar({ silencioso: true });
window.__cc = { get mediciones() { return mediciones; }, ajustes }; // para pruebas automáticas
