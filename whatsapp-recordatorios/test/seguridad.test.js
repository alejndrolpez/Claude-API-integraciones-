import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carpetaDatos } from '../src/config.js';
import { normalizar, procesarLote } from '../src/whatsapp.js';
import { storeTemporal } from './ayuda.js';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('el código nunca usa funciones que escriben en WhatsApp', () => {
  const prohibidas = ['sendMessage', 'readMessages', 'sendPresenceUpdate', 'chatModify', 'sendReceipt', 'relayMessage', 'presenceSubscribe'];
  for (const f of fs.readdirSync(path.join(raiz, 'src'))) {
    const codigo = fs.readFileSync(path.join(raiz, 'src', f), 'utf8');
    for (const p of prohibidas) assert.ok(!codigo.includes(p), `${f} contiene ${p}`);
  }
});

test('la carpeta de datos queda fuera del repo', () => {
  const repo = path.dirname(raiz);
  const carpeta = carpetaDatos({});
  assert.ok(!carpeta.startsWith(repo + path.sep), carpeta);
  assert.equal(carpetaDatos({ WA_RECORDATORIOS_DIR: path.join(path.sep, 'tmp', 'x') }), path.resolve(path.sep, 'tmp', 'x'));
});

test('normalizar extrae texto e ignora estados y mensajes sin texto', () => {
  const wa = { key: { remoteJid: 'a@s.whatsapp.net', id: '1', fromMe: false }, pushName: 'Ana', messageTimestamp: 100,
    message: { extendedTextMessage: { text: 'Quedamos el viernes' } } };
  assert.equal(normalizar(wa).texto, 'Quedamos el viernes');
  assert.equal(normalizar({ ...wa, key: { ...wa.key, remoteJid: 'status@broadcast' } }), null);
  assert.equal(normalizar({ ...wa, message: { imageMessage: {} } }), null);
});

test('procesarLote guarda mensajes y nombres de chat', () => {
  const { store } = storeTemporal();
  const n = procesarLote(store, {
    chats: [{ id: 'g@g.us', name: 'Familia' }],
    messages: [{ key: { remoteJid: 'a@s.whatsapp.net', id: '1', fromMe: false }, pushName: 'Ana', messageTimestamp: 5, message: { conversation: 'hola' } }],
  });
  assert.equal(n, 1);
  assert.equal(store.nombreChat('g@g.us'), 'Familia');
  assert.equal(store.nombreChat('a@s.whatsapp.net'), 'Ana');
});
