import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storeTemporal } from './ayuda.js';
import { revisar } from '../src/confirmar.js';

function preparar(n) {
  const { store } = storeTemporal();
  for (let i = 0; i < n; i++) {
    store.guardarPropuesta({ chatJid: 'x', mensajeIds: ['a'], titulo: `P${i}`, inicio: `2026-12-1${i + 2}`, todoElDia: true });
  }
  return store;
}

const respuestas = (lista) => { let i = 0; return async () => lista[i++]; };

test('solo se crea el evento cuando la respuesta es "s"', async () => {
  const store = preparar(3);
  const creados = [];
  const r = await revisar({
    store, log: () => {}, preguntar: respuestas(['s', 'n', '']),
    crearEvento: async (p) => { creados.push(p.titulo); return 'ev1'; },
  });
  assert.deepEqual(creados, ['P0']);
  assert.deepEqual(r, { creadas: 1, rechazadas: 1, saltadas: 1 });
  assert.equal(store.propuestas('aceptada')[0].evento_id, 'ev1');
  assert.equal(store.propuestas('rechazada').length, 1);
  assert.equal(store.propuestas('pendiente').length, 1);
});

test('con "n" o respuestas raras nunca se llama a Calendar', async () => {
  const store = preparar(3);
  let llamadas = 0;
  await revisar({ store, log: () => {}, preguntar: respuestas(['n', 'quizá', 'sss']), crearEvento: async () => { llamadas++; } });
  assert.equal(llamadas, 0);
});

test('dry-run no llama a Calendar ni cambia el estado', async () => {
  const store = preparar(2);
  let llamadas = 0;
  await revisar({ store, log: () => {}, dryRun: true, preguntar: respuestas(['s', 'n']), crearEvento: async () => { llamadas++; } });
  assert.equal(llamadas, 0);
  assert.equal(store.propuestas('pendiente').length, 2);
});

test('modo automático crea todas sin preguntar', async () => {
  const store = preparar(2);
  let preguntas = 0;
  const r = await revisar({ store, log: () => {}, auto: true, preguntar: async () => { preguntas++; return 'n'; },
    crearEvento: async () => 'ev' });
  assert.equal(preguntas, 0);
  assert.equal(r.creadas, 2);
  assert.equal(store.propuestas('pendiente').length, 0);
});

test('modo automático con dry-run tampoco llama a Calendar', async () => {
  const store = preparar(1);
  let llamadas = 0;
  await revisar({ store, log: () => {}, auto: true, dryRun: true, preguntar: async () => '', crearEvento: async () => { llamadas++; } });
  assert.equal(llamadas, 0);
});
