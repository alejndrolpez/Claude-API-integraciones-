import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storeTemporal, mensaje } from './ayuda.js';

test('guardar el mismo mensaje dos veces no lo duplica', () => {
  const { store } = storeTemporal();
  assert.equal(store.guardarMensaje(mensaje('a', 'x@s.whatsapp.net', 'hola', 10)), true);
  assert.equal(store.guardarMensaje(mensaje('a', 'x@s.whatsapp.net', 'hola', 10)), false);
  assert.equal(store.mensajesDesde(0).length, 1);
});

test('el nombre del chat no se borra al guardar sin nombre', () => {
  const { store } = storeTemporal();
  store.guardarChat('x@s.whatsapp.net', 'Ana');
  store.guardarChat('x@s.whatsapp.net', null);
  assert.equal(store.nombreChat('x@s.whatsapp.net'), 'Ana');
});

test('propuestas se guardan pendientes y cambian de estado', () => {
  const { store } = storeTemporal();
  const id = store.guardarPropuesta({ chatJid: 'x', mensajeIds: ['a'], titulo: 'T', inicio: '2026-12-14', todoElDia: true });
  assert.equal(store.propuestas('pendiente').length, 1);
  store.marcarPropuesta(id, 'rechazada');
  assert.equal(store.propuestas('pendiente').length, 0);
  assert.equal(store.propuestas('rechazada')[0].todo_el_dia, true);
});
