import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventoDesdePropuesta, sumarMinutos, crearFuncionEvento } from '../src/calendar.js';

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
  const api = { events: { insert: async (a) => { llamadas.push(a); return { data: { id: 'ev9' } }; } } };
  const id = await crearFuncionEvento(api, 'Europe/Madrid')({ titulo: 'T', inicio: '2026-12-14', todo_el_dia: true });
  assert.equal(id, 'ev9');
  assert.equal(llamadas[0].calendarId, 'primary');
});
