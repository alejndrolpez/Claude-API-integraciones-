import fs from 'node:fs';
import http from 'node:http';

// Suma minutos a una fecha ISO conservando su desfase horario tal cual venía.
export function sumarMinutos(iso, minutos) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/);
  if (!m) throw new Error(`Fecha no válida: ${iso}`);
  const [, a, mes, d, h, min, s = '00', desfase = ''] = m;
  const f = new Date(Date.UTC(+a, +mes - 1, +d, +h, +min + minutos, +s));
  return f.toISOString().slice(0, 19) + desfase;
}

export function diaSiguiente(fecha) {
  const f = new Date(`${fecha}T00:00:00Z`);
  f.setUTCDate(f.getUTCDate() + 1);
  return f.toISOString().slice(0, 10);
}

export function eventoDesdePropuesta(p, zonaHoraria) {
  const base = {
    summary: p.titulo,
    description: `${p.descripcion || ''}\n\n(Propuesto desde WhatsApp por wa-recordatorios)`.trim(),
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: p.todo_el_dia ? 9 * 60 : 30 }] },
  };
  if (p.todo_el_dia) {
    // En Google Calendar el fin de un evento de día completo es exclusivo.
    return { ...base, start: { date: p.inicio }, end: { date: diaSiguiente(p.fin || p.inicio) } };
  }
  return {
    ...base,
    start: { dateTime: p.inicio, timeZone: zonaHoraria },
    end: { dateTime: p.fin || sumarMinutos(p.inicio, 30), timeZone: zonaHoraria },
  };
}

// calendarApi: objeto con events.insert (googleapis calendar v3 o un doble de test).
export function crearFuncionEvento(calendarApi, zonaHoraria) {
  return async (p) => {
    const r = await calendarApi.events.insert({ calendarId: 'primary', requestBody: eventoDesdePropuesta(p, zonaHoraria) });
    return r.data.id;
  };
}

const ALCANCE = ['https://www.googleapis.com/auth/calendar.events'];

// OAuth de aplicación de escritorio con redirección a 127.0.0.1. El token se guarda en la carpeta de datos local.
export async function clienteCalendarReal(rutas, log = console.log) {
  const { google } = await import('googleapis');
  if (!fs.existsSync(rutas.googleCredenciales)) {
    throw new Error(`Falta ${rutas.googleCredenciales}. Crea credenciales OAuth "App de escritorio" en Google Cloud y guárdalas ahí (ver README).`);
  }
  const cred = JSON.parse(fs.readFileSync(rutas.googleCredenciales, 'utf8'));
  const { client_id, client_secret } = cred.installed || cred.web || {};
  let auth;
  if (fs.existsSync(rutas.googleToken)) {
    auth = new google.auth.OAuth2(client_id, client_secret);
    auth.setCredentials(JSON.parse(fs.readFileSync(rutas.googleToken, 'utf8')));
  } else {
    auth = await autorizar(google, client_id, client_secret, log);
    fs.writeFileSync(rutas.googleToken, JSON.stringify(auth.credentials));
  }
  auth.on('tokens', (t) => {
    const previo = fs.existsSync(rutas.googleToken) ? JSON.parse(fs.readFileSync(rutas.googleToken, 'utf8')) : {};
    fs.writeFileSync(rutas.googleToken, JSON.stringify({ ...previo, ...t }));
  });
  return google.calendar({ version: 'v3', auth });
}

function autorizar(google, clientId, clientSecret, log) {
  return new Promise((resolve, reject) => {
    const servidor = http.createServer();
    servidor.listen(0, '127.0.0.1', () => {
      const redirect = `http://127.0.0.1:${servidor.address().port}`;
      const auth = new google.auth.OAuth2(clientId, clientSecret, redirect);
      log(`\nAbre este enlace en el navegador para autorizar Google Calendar:\n${auth.generateAuthUrl({ access_type: 'offline', scope: ALCANCE, prompt: 'consent' })}\n`);
      servidor.on('request', async (req, res) => {
        const code = new URL(req.url, redirect).searchParams.get('code');
        if (!code) { res.end('Falta el código.'); return; }
        res.end('Autorizado. Ya puedes cerrar esta pestaña.');
        servidor.close();
        try {
          const { tokens } = await auth.getToken(code);
          auth.setCredentials(tokens);
          resolve(auth);
        } catch (e) { reject(e); }
      });
    });
  });
}
