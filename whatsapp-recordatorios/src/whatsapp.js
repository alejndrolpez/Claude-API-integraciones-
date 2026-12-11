import fs from 'node:fs';
import path from 'node:path';

// Conexión a WhatsApp en SOLO LECTURA. Este módulo nunca envía nada:
// no usa funciones de envío, de marcar como leído ni de presencia.

export function textoDeMensaje(message) {
  if (!message) return null;
  const m = message.ephemeralMessage?.message || message.viewOnceMessage?.message || message;
  return m.conversation
    || m.extendedTextMessage?.text
    || m.imageMessage?.caption
    || m.videoMessage?.caption
    || m.documentMessage?.caption
    || null;
}

// Convierte un WAMessage de Baileys en una fila para el store (o null si no tiene texto).
export function normalizar(wa) {
  const texto = textoDeMensaje(wa?.message);
  const jid = wa?.key?.remoteJid;
  if (!texto || !jid || !wa.key.id || jid === 'status@broadcast') return null;
  const ts = typeof wa.messageTimestamp === 'object' && wa.messageTimestamp !== null
    ? Number(wa.messageTimestamp.low ?? wa.messageTimestamp)
    : Number(wa.messageTimestamp);
  return {
    id: `${jid}:${wa.key.id}`,
    chatJid: jid,
    remitente: wa.key.fromMe ? null : (wa.pushName || wa.key.participant || null),
    deMi: !!wa.key.fromMe,
    texto,
    timestamp: Number.isFinite(ts) ? ts : 0,
  };
}

const esLid = (jid) => typeof jid === 'string' && jid.endsWith('@lid');
const esTelefono = (jid) => typeof jid === 'string' && jid.endsWith('@s.whatsapp.net');

export function procesarLote(store, { chats = [], contacts = [], messages = [], lidPnMappings = [] }) {
  for (const { lid, pn } of lidPnMappings) store.guardarAlias(lid, pn);
  for (const c of chats) if (c.id) store.guardarChat(c.id, c.name || c.subject || null);
  for (const c of contacts) {
    if (c.lid && esTelefono(c.id)) store.guardarAlias(c.lid, c.id);
    if (c.phoneNumber && esLid(c.id)) store.guardarAlias(c.id, c.phoneNumber);
  }
  for (const c of contacts) if (c.id && (c.name || c.notify)) store.guardarChat(c.id, c.name || c.notify);
  let nuevos = 0;
  for (const wa of messages) {
    const fila = normalizar(wa);
    if (!fila) continue;
    const alt = wa.key.remoteJidAlt;
    if (esLid(fila.chatJid) && esTelefono(alt)) store.guardarAlias(fila.chatJid, alt);
    if (esTelefono(fila.chatJid) && esLid(alt)) store.guardarAlias(alt, fila.chatJid);
    store.guardarChat(fila.chatJid, null);
    if (!fila.chatJid.endsWith('@g.us') && !fila.deMi && wa.pushName) store.guardarChat(fila.chatJid, wa.pushName);
    if (store.guardarMensaje(fila)) nuevos++;
  }
  return nuevos;
}

// Baileys guarda en la carpeta de sesión ficheros "lid-mapping-<lid>_reverse.json"
// con el teléfono de cada id interno. Los importamos sin conectar.
export function importarAliasDeSesion(store, rutaAuth) {
  if (!fs.existsSync(rutaAuth)) return 0;
  let n = 0;
  for (const f of fs.readdirSync(rutaAuth)) {
    const m = f.match(/^lid-mapping-(\d+)_reverse\.json$/);
    if (!m) continue;
    try {
      const pn = JSON.parse(fs.readFileSync(path.join(rutaAuth, f), 'utf8'));
      if (typeof pn === 'string' && /^\d+$/.test(pn)) { store.guardarAlias(m[1], pn); n++; }
    } catch { /* fichero dañado: se ignora */ }
  }
  return n;
}

// Conecta, escucha durante `segundos` (o hasta 15 s sin actividad) y se desconecta.
// Si no hay sesión, muestra el QR para vincular.
export async function pasada({ store, rutaAuth, segundos = 60, log = console.log }) {
  const baileys = await import('@whiskeysockets/baileys');
  const makeWASocket = baileys.makeWASocket || baileys.default;
  const { useMultiFileAuthState, DisconnectReason, Browsers } = baileys;
  const qrcode = (await import('qrcode-terminal')).default;
  const pino = (await import('pino')).default;

  const { state, saveCreds } = await useMultiFileAuthState(rutaAuth);
  // Sin sesión y sin nadie mirando (cron) no tiene sentido mostrar un QR: se aborta.
  if (!state.creds?.registered && !state.creds?.me && !process.stdout.isTTY) {
    throw new Error('WhatsApp no está vinculado. Ejecuta "vincular" a mano en una terminal.');
  }
  let total = 0;

  const conectar = () => new Promise((resolve, reject) => {
    const sock = makeWASocket({
      auth: state,
      logger: pino({ level: 'silent' }),
      browser: Browsers.windows('Desktop'),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      fireInitQueries: false,
    });
    let temporizador;
    let inactividad;
    const terminar = (motivo) => {
      clearTimeout(temporizador);
      clearTimeout(inactividad);
      log(`Fin de la pasada (${motivo}). Mensajes nuevos guardados: ${total}`);
      sock.end(undefined);
      resolve('ok');
    };
    const actividad = () => {
      clearTimeout(inactividad);
      inactividad = setTimeout(() => terminar('sin actividad'), 15000);
    };

    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('messaging-history.set', (lote) => { total += procesarLote(store, lote); actividad(); });
    sock.ev.on('messages.upsert', ({ messages }) => { total += procesarLote(store, { messages }); actividad(); });
    sock.ev.on('chats.upsert', (chats) => procesarLote(store, { chats }));
    sock.ev.on('contacts.upsert', (contacts) => procesarLote(store, { contacts }));
    sock.ev.on('lid-mapping.update', (m) => procesarLote(store, { lidPnMappings: [m] }));
    sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        log('Escanea este QR con WhatsApp > Dispositivos vinculados > Vincular un dispositivo:');
        qrcode.generate(qr, { small: true });
      }
      if (connection === 'open') {
        log(`Conectado. Leyendo durante un máximo de ${segundos} s...`);
        temporizador = setTimeout(() => terminar('tiempo agotado'), segundos * 1000);
        actividad();
      }
      if (connection === 'close') {
        clearTimeout(temporizador);
        clearTimeout(inactividad);
        const codigo = lastDisconnect?.error?.output?.statusCode;
        if (codigo === DisconnectReason.restartRequired) resolve('reiniciar');
        else if (codigo === DisconnectReason.loggedOut) reject(new Error('Sesión cerrada desde el móvil. Borra la carpeta auth y vuelve a vincular.'));
        else resolve('cerrada');
      }
    });
  });

  // Tras escanear el QR WhatsApp pide reiniciar la conexión una vez.
  let resultado = await conectar();
  if (resultado === 'reiniciar') resultado = await conectar();
  importarAliasDeSesion(store, rutaAuth);
  return total;
}
