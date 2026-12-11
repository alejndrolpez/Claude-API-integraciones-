import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Todos los datos (sesión, mensajes, tokens) viven FUERA del repo.
export function carpetaDatos(env = process.env) {
  return path.resolve(env.WA_RECORDATORIOS_DIR || path.join(os.homedir(), '.wa-recordatorios'));
}

export function rutas(env = process.env) {
  const base = carpetaDatos(env);
  return {
    base,
    auth: path.join(base, 'auth'),
    db: path.join(base, 'mensajes.db'),
    config: path.join(base, 'config.json'),
    googleCredenciales: path.join(base, 'google-credentials.json'),
    googleToken: path.join(base, 'google-token.json'),
  };
}

const POR_DEFECTO = { chats: [], segundosPasada: 60, autoCrear: false };

export function cargarConfig(env = process.env) {
  const r = rutas(env);
  fs.mkdirSync(r.base, { recursive: true });
  if (!fs.existsSync(r.config)) {
    fs.writeFileSync(r.config, JSON.stringify(POR_DEFECTO, null, 2));
  }
  const leida = JSON.parse(fs.readFileSync(r.config, 'utf8'));
  return {
    ...POR_DEFECTO,
    ...leida,
    modelo: env.CLAUDE_MODEL || 'claude-opus-5-5',
    zonaHoraria: env.TZ_RECORDATORIOS || 'Europe/Madrid',
    rutas: r,
  };
}
