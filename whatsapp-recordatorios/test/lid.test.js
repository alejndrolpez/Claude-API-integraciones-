import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { storeTemporal, mensaje } from './ayuda.js';
import { procesarLote, importarAliasDeSesion } from '../src/whatsapp.js';
import { extraer } from '../src/extractor.js';

test('un chat @lid se puede elegir por su número de teléfono', async () => {
  const { store } = storeTemporal();
  store.guardarAlias('111@lid', '34600000000@s.whatsapp.net');
  store.guardarChat('34600000000@s.whatsapp.net', 'Fran');
  store.guardarMensaje(mensaje('m1', '111@lid', 'Clase el martes a las 9', 10));
  store.guardarMensaje(mensaje('m2', '34600000000@s.whatsapp.net', 'Vale', 11));
  const llamadas = [];
  const cliente = { messages: { create: async (p) => { llamadas.push(p); return { content: [] }; } } };
  await extraer({ store, cliente, config: { chats: ['34600000000@s.whatsapp.net'], modelo: 'x', zonaHoraria: 'Europe/Madrid' }, log: () => {} });
  assert.equal(llamadas.length, 1, 'los dos ids se agrupan en un solo chat');
  assert.match(llamadas[0].messages[0].content, /Clase el martes/);
  assert.match(llamadas[0].messages[0].content, /Chat: Fran/);
});

test('chats une el id interno con su teléfono y suma mensajes', () => {
  const { store } = storeTemporal();
  store.guardarAlias('111', '34600000000');
  store.guardarChat('111@lid', 'Fran M');
  store.guardarChat('34600000000@s.whatsapp.net', 'Fran');
  store.guardarMensaje(mensaje('m1', '111@lid', 'a', 1));
  store.guardarMensaje(mensaje('m2', '111@lid', 'b', 2));
  const chats = store.listarChats();
  assert.equal(chats.length, 1);
  assert.deepEqual(chats[0], { jid: '34600000000@s.whatsapp.net', nombre: 'Fran', mensajes: 2 });
});

test('procesarLote aprende alias de mapeos, contactos y claves alternativas', () => {
  const { store } = storeTemporal();
  procesarLote(store, {
    lidPnMappings: [{ lid: '1@lid', pn: '341@s.whatsapp.net' }],
    contacts: [{ id: '342@s.whatsapp.net', lid: '2@lid' }],
    messages: [{ key: { remoteJid: '3@lid', remoteJidAlt: '343@s.whatsapp.net', id: 'x' }, messageTimestamp: 1, message: { conversation: 'hola' } }],
  });
  assert.equal(store.telefonoDeLid('1@lid'), '341@s.whatsapp.net');
  assert.equal(store.telefonoDeLid('2@lid'), '342@s.whatsapp.net');
  assert.equal(store.telefonoDeLid('3@lid'), '343@s.whatsapp.net');
});

test('importa los alias que Baileys guarda en la carpeta de sesión', () => {
  const { store, dir } = storeTemporal();
  const auth = path.join(dir, 'auth');
  fs.mkdirSync(auth);
  fs.writeFileSync(path.join(auth, 'lid-mapping-555_reverse.json'), JSON.stringify('34611111111'));
  fs.writeFileSync(path.join(auth, 'lid-mapping-34611111111.json'), JSON.stringify('555'));
  fs.writeFileSync(path.join(auth, 'lid-mapping-666_reverse.json'), 'roto{');
  assert.equal(importarAliasDeSesion(store, auth), 1);
  assert.equal(store.telefonoDeLid('555@lid'), '34611111111@s.whatsapp.net');
});
