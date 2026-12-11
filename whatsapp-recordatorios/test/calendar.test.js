import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventoDesdePropuesta, sumarMinutos, crearFuncionEvento, buscarDuplicado } from '../src/calendar.js';

test('evento con hora: fin por defecto 30 minutos después, mismo desfase', () => {
  const e = eventoDesdePropuesta({ titulo: 'T', inicio: '2026-12-14T23:45:00+01:00', todo_el_dia: false }, 'Europe/Madrid');
  assert.equal(e.end.dateTime, '2026-12-15T00:15:00+01:00');
  assert.equal(e.start.timeZone, 'Europe/Madrid');
});

test('evento de día completo: fin exclusivo al día siguiente', () => {
  const e = eventoDesdePropuesta({ titulo: 'T', inicio: '2026-12-31', todo_el_dia: true }, 'Europe/Madrid');
  assert.deepEqual(e.start, { date: '2026-12-31' });
  assert.deepEqual(e.end, { date: '2027-01-01' });
});

test('sumarMinutos sin desfase', () => {
  assert.equal(sumarMinutos('2026-12-14T10:00', 30), '2026-12-14T10:30:00');
});

test('crearFuncionEvento inserta en el calendario principal', async () => {
  const llamadas = [];
  const api = { events: {
    list: async () => ({ data: { items: [] } }),
    insert: async (a) => { llamadas.push(a); return { data: { id: 'ev9' } }; },
  } };
  const id = await crearFuncionEvento(api, 'Europe/Madrid')({ titulo: 'T', inicio: '2026-12-14', todo_el_dia: true });
  assert.equal(id, 'ev9');
  assert.equal(llamadas[0].calendarId, 'primary');
});

test('no duplica si ya existe un evento con el mismo título', async () => {
  let inserts = 0;
  const api = { events: {
    list: async (a) => {
      assert.ok(a.timeMin < '2026-12-22' && a.timeMax > '2026-12-22');
      return { data: { items: [{ id: 'ya', summary: 'examen de maniobras ' }] } };
    },
    insert: async () => { inserts++; return { data: { id: 'nuevo' } }; },
  } };
  const id = await crearFuncionEvento(api, 'Europe/Madrid')({ titulo: 'Examen de maniobras', inicio: '2026-12-22', todo_el_dia: true });
  assert.equal(id, 'ya');
  assert.equal(inserts, 0);
});

test('reconoce como duplicado un evento suyo a la misma hora aunque el título cambie', () => {
  const marca = 'x\n\n(Propuesto desde WhatsApp por wa-recordatorios)';
  const nuevo = eventoDesdePropuesta({ titulo: 'Clase de moto con Fran', inicio: '2026-12-21T12:30:00+01:00', todo_el_dia: false }, 'Europe/Madrid');
  const suyo = { id: 'a', summary: 'Clase con Fran', description: marca, start: { dateTime: '2026-12-21T11:30:00Z' } };
  const ajeno = { id: 'b', summary: 'Clase con Fran', description: 'otra cosa', start: { dateTime: '2026-12-21T11:30:00Z' } };
  const otraHora = { id: 'c', summary: 'Clase', description: marca, start: { dateTime: '2026-12-21T15:00:00+01:00' } };
  assert.equal(buscarDuplicado([ajeno, otraHora, suyo], nuevo).id, 'a');
  assert.equal(buscarDuplicado([ajeno, otraHora], nuevo), undefined);
  const dia = eventoDesdePropuesta({ titulo: 'Pagar tasas (144€)', inicio: '2026-12-21', todo_el_dia: true }, 'Europe/Madrid');
  assert.equal(buscarDuplicado([{ id: 'd', summary: 'Pagar tasas', description: marca, start: { date: '2026-12-21' } }], dia).id, 'd');
});
