#!/usr/bin/env node
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { cargarConfig } from './config.js';
import { abrirStore } from './store.js';
import { extraer } from './extractor.js';
import { revisar } from './confirmar.js';
import { crearFuncionEvento, clienteCalendarReal } from './calendar.js';
import { pasada, importarAliasDeSesion } from './whatsapp.js';

export const AYUDA = `wa-recordatorios: propone recordatorios a partir de tus chats de WhatsApp (solo lectura).

Uso: node src/cli.js <comando> [--dry-run]

Comandos:
  vincular   Muestra el QR para vincular WhatsApp (solo la primera vez).
  chats      Lista los chats vistos (JID y nombre) para rellenar la lista blanca en config.json.
  leer       Conecta un rato, guarda mensajes nuevos en local y se desconecta.
  extraer    Envía los mensajes nuevos de la lista blanca a Claude y guarda propuestas.
  revisar    Te enseña cada propuesta; solo con "s" se crea en Google Calendar (o todas con --auto).
  todo       leer + extraer + revisar.

Opciones:
  --dry-run  En revisar/todo: no llama a Google Calendar, solo muestra lo que haría.
  --auto     En revisar/todo: crea todas las propuestas sin preguntar
             (o pon "autoCrear": true en config.json). No duplica eventos que ya existan.
  --help     Muestra esta ayuda.

Los datos se guardan en ~/.wa-recordatorios (cambia con WA_RECORDATORIOS_DIR).`;

async function clienteAnthropic() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('Falta la variable de entorno ANTHROPIC_API_KEY.');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  return new Anthropic();
}

export async function main(argv = process.argv.slice(2)) {
  const comando = argv.find((a) => !a.startsWith('--'));
  const dryRun = argv.includes('--dry-run');
  const autoArg = argv.includes('--auto');
  if (!comando || argv.includes('--help') || argv.includes('-h')) {
    console.log(AYUDA);
    return;
  }
  const config = cargarConfig();
  const store = abrirStore(config.rutas.db);
  importarAliasDeSesion(store, config.rutas.auth);
  try {
    const leer = (segundos) => pasada({ store, rutaAuth: config.rutas.auth, segundos });
    const hacerRevision = async () => {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      try {
        const crearEvento = dryRun
          ? async () => { throw new Error('dry-run: no se llama a Calendar'); }
          : crearFuncionEvento(await clienteCalendarReal(config.rutas), config.zonaHoraria);
        const auto = autoArg || config.autoCrear === true;
        const r = await revisar({ store, crearEvento, preguntar: (q) => rl.question(q), dryRun, auto });
        console.log(`\nResumen: ${r.creadas} creados, ${r.rechazadas} descartados, ${r.saltadas} pendientes.`);
      } finally { rl.close(); }
    };
    switch (comando) {
      case 'vincular': await leer(20); break;
      case 'leer': await leer(config.segundosPasada); break;
      case 'chats': {
        const chats = store.listarChats();
        if (!chats.length) console.log('Aún no hay chats. Ejecuta primero "leer".');
        for (const c of chats) console.log(`${String(c.mensajes).padStart(5)}  ${c.jid}  ${c.nombre || ''}`);
        console.log(`\nAñade los JID o nombres que quieras vigilar a "chats" en ${config.rutas.config}`);
        break;
      }
      case 'extraer': await extraer({ store, cliente: await clienteAnthropic(), config }); break;
      case 'revisar': await hacerRevision(); break;
      case 'todo':
        await leer(config.segundosPasada);
        await extraer({ store, cliente: await clienteAnthropic(), config });
        await hacerRevision();
        break;
      default:
        console.log(`Comando desconocido: ${comando}\n\n${AYUDA}`);
        process.exitCode = 1;
    }
  } finally {
    store.cerrar();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(`Error: ${e.message}`); process.exit(1); });
}
