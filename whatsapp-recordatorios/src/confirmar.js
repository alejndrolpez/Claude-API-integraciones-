// Muestra cada propuesta y SOLO crea el evento si la respuesta es "s".
// Con auto = true crea todas sin preguntar (modo automático elegido por el usuario).

export function describir(p) {
  const cuando = p.todo_el_dia ? `${p.inicio} (todo el día)` : p.inicio;
  return `\n#${p.id} ${p.titulo}\n   Cuándo: ${cuando}${p.fin ? ` → ${p.fin}` : ''}\n   ${p.descripcion || ''}`;
}

export async function revisar({ store, crearEvento, preguntar, log = console.log, dryRun = false, auto = false }) {
  const pendientes = store.propuestas('pendiente');
  if (pendientes.length === 0) {
    log('No hay propuestas pendientes.');
    return { creadas: 0, rechazadas: 0, saltadas: 0 };
  }
  const resumen = { creadas: 0, rechazadas: 0, saltadas: 0 };
  for (const p of pendientes) {
    log(describir(p));
    const r = auto ? 's'
      : (await preguntar('¿Crear en Google Calendar? (s = sí / n = no / Enter = saltar): ')).trim().toLowerCase();
    if (r === 's' || r === 'si' || r === 'sí') {
      if (dryRun) {
        log('   [dry-run] Se crearía el evento; no se llama a Google Calendar.');
        resumen.saltadas++;
        continue;
      }
      const eventoId = await crearEvento(p);
      store.marcarPropuesta(p.id, 'aceptada', eventoId);
      log(`   Creado (id ${eventoId}).`);
      resumen.creadas++;
    } else if (r === 'n' || r === 'no') {
      if (!dryRun) store.marcarPropuesta(p.id, 'rechazada');
      log('   Descartado.');
      resumen.rechazadas++;
    } else {
      log('   Saltado, seguirá pendiente.');
      resumen.saltadas++;
    }
  }
  return resumen;
}
