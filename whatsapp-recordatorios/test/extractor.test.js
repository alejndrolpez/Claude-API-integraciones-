import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storeTemporal, mensaje } from './ayuda.js';
import { extraer, validarPropuestas } from '../src/extractor.js';

const config = { chats: ['Ana'], modelo: 'modelo-test', zonaHoraria: 'Europe/Madrid' };
const ahora = new Date('2026-12-11T12:00:00Z');

function clienteFalso(recordatorios) {
  const llamadas = [];
  return {
    llamadas,
    messages: {
      async create(params) {
        llamadas.push(params);
        return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ recordatorios }) }] };
      },
    },
  };
}

function preparar() {
  const { store } = storeTemporal();
  store.guardarChat('ana@s.whatsapp.net', 'Ana');
  store.guardarChat('otro@s.whatsapp.net', 'Jefe');
  store.guardarMensaje(mensaje('m1', 'ana@s.whatsapp.net', 'Te paso el informe el lunes a las 10', 100));
  store.guardarMensaje(mensaje('m2', 'otro@s.whatsapp.net', 'Reunión secreta el martes', 101));
  return store;
}

test('solo se envían a Claude los chats de la lista blanca', async () => {
  const store = preparar();
  const cliente = clienteFalso([]);
  await extraer({ store, cliente, config, ahora, log: () => {} });
  assert.equal(cliente.llamadas.length, 1);
  const contenido = cliente.llamadas[0].messages[0].content;
  assert.match(contenido, /informe/);
  assert.doesNotMatch(contenido, /secreta/);
});

test('lista blanca vacía: no se llama a Claude', async () => {
  const store = preparar();
  const cliente = clienteFalso([]);
  const r = await extraer({ store, cliente, config: { ...config, chats: [] }, ahora, log: () => {} });
  assert.deepEqual(r, []);
  assert.equal(cliente.llamadas.length, 0);
});

test('se guardan solo propuestas válidas y con confianza suficiente', async () => {
  const store = preparar();
  const cliente = clienteFalso([
    { titulo: 'Enviar informe', inicio: '2026-12-14T10:00:00+01:00', todo_el_dia: false, mensaje_ids: ['m1'], confianza: 0.9 },
    { titulo: 'Dudoso', inicio: '2026-12-15T10:00:00+01:00', todo_el_dia: false, mensaje_ids: ['m1'], confianza: 0.2 },
    { titulo: 'Fecha rota', inicio: 'el lunes', todo_el_dia: false, mensaje_ids: ['m1'], confianza: 0.9 },
    { titulo: 'Id inventado', inicio: '2026-12-14', todo_el_dia: true, mensaje_ids: ['zzz'], confianza: 0.9 },
  ]);
  const r = await extraer({ store, cliente, config, ahora, log: () => {} });
  assert.equal(r.length, 1);
  assert.equal(store.propuestas()[0].titulo, 'Enviar informe');
});

test('los mensajes ya procesados no se vuelven a enviar', async () => {
  const store = preparar();
  const cliente = clienteFalso([]);
  await extraer({ store, cliente, config, ahora, log: () => {} });
  await extraer({ store, cliente, config, ahora, log: () => {} });
  assert.equal(cliente.llamadas.length, 1);
});

test('respuesta sin JSON válido no rompe nada', async () => {
  const store = preparar();
  const cliente = { messages: { create: async () => ({ content: [{ type: 'text', text: 'no sé' }] }) } };
  const r = await extraer({ store, cliente, config, ahora, log: () => {} });
  assert.deepEqual(r, []);
  assert.deepEqual(validarPropuestas('basura', new Set()), []);
});

test('pide JSON estructurado y no fuerza herramientas', async () => {
  const store = preparar();
  const cliente = clienteFalso([]);
  await extraer({ store, cliente, config, ahora, log: () => {} });
  const p = cliente.llamadas[0];
  assert.equal(p.tool_choice, undefined);
  assert.equal(p.output_config.format.type, 'json_schema');
});

test('una negativa del modelo no genera propuestas', async () => {
  const store = preparar();
  const cliente = { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } };
  assert.deepEqual(await extraer({ store, cliente, config, ahora, log: () => {} }), []);
});
