import { DatabaseSync } from 'node:sqlite';

export function abrirStore(rutaDb) {
  const db = new DatabaseSync(rutaDb);
  db.exec(`
    CREATE TABLE IF NOT EXISTS mensajes (
      id TEXT PRIMARY KEY,
      chat_jid TEXT NOT NULL,
      remitente TEXT,
      de_mi INTEGER NOT NULL DEFAULT 0,
      texto TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chats (
      jid TEXT PRIMARY KEY,
      nombre TEXT
    );
    CREATE TABLE IF NOT EXISTS propuestas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_jid TEXT NOT NULL,
      mensaje_ids TEXT NOT NULL,
      titulo TEXT NOT NULL,
      descripcion TEXT,
      inicio TEXT NOT NULL,
      fin TEXT,
      todo_el_dia INTEGER NOT NULL DEFAULT 0,
      confianza REAL,
      estado TEXT NOT NULL DEFAULT 'pendiente',
      evento_id TEXT
    );
    CREATE TABLE IF NOT EXISTS estado (clave TEXT PRIMARY KEY, valor TEXT);
    CREATE TABLE IF NOT EXISTS alias_lid (
      lid TEXT PRIMARY KEY,
      pn TEXT NOT NULL
    );
  `);

  const insMensaje = db.prepare(
    `INSERT OR IGNORE INTO mensajes (id, chat_jid, remitente, de_mi, texto, timestamp)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const upChat = db.prepare(
    `INSERT INTO chats (jid, nombre) VALUES (?, ?)
     ON CONFLICT(jid) DO UPDATE SET nombre = COALESCE(excluded.nombre, chats.nombre)`
  );

  const soloUsuario = (jid) => String(jid).split('@')[0].split(':')[0];

  // WhatsApp identifica muchos chats con un id interno (@lid) en vez del teléfono.
  // Guardamos la relación para poder usar el número de teléfono en la lista blanca.
  const telefonoDeLid = (jid) => {
    if (!String(jid).endsWith('@lid')) return null;
    const pn = db.prepare('SELECT pn FROM alias_lid WHERE lid = ?').get(soloUsuario(jid))?.pn;
    return pn ? `${pn}@s.whatsapp.net` : null;
  };

  return {
    db,
    guardarAlias(lid, pn) {
      if (!lid || !pn) return;
      db.prepare('INSERT INTO alias_lid (lid, pn) VALUES (?, ?) ON CONFLICT(lid) DO UPDATE SET pn = excluded.pn')
        .run(soloUsuario(lid), soloUsuario(pn));
    },
    telefonoDeLid,
    // Id con el que agrupar un chat: el teléfono si se conoce, si no el propio jid.
    jidCanonico(jid) {
      return telefonoDeLid(jid) || jid;
    },
    guardarMensaje(m) {
      const r = insMensaje.run(m.id, m.chatJid, m.remitente ?? null, m.deMi ? 1 : 0, m.texto, m.timestamp);
      return r.changes === 1;
    },
    guardarChat(jid, nombre) {
      upChat.run(jid, nombre ?? null);
    },
    // Lista de chats uniendo el id interno (@lid) con su teléfono cuando se conoce.
    listarChats() {
      const filas = db.prepare(
        `SELECT c.jid, c.nombre, COUNT(m.id) AS mensajes FROM chats c
         LEFT JOIN mensajes m ON m.chat_jid = c.jid GROUP BY c.jid`
      ).all();
      const unidos = new Map();
      for (const f of filas) {
        const clave = telefonoDeLid(f.jid) || f.jid;
        const previo = unidos.get(clave) || { jid: clave, nombre: null, mensajes: 0 };
        previo.mensajes += Number(f.mensajes);
        if (f.jid === clave && f.nombre) previo.nombre = f.nombre;
        else if (!previo.nombre && f.nombre) previo.nombre = f.nombre;
        unidos.set(clave, previo);
      }
      return [...unidos.values()].sort((a, b) => b.mensajes - a.mensajes);
    },
    nombreChat(jid) {
      const propio = db.prepare('SELECT nombre FROM chats WHERE jid = ?').get(jid)?.nombre ?? null;
      const tel = telefonoDeLid(jid);
      const deTel = tel ? db.prepare('SELECT nombre FROM chats WHERE jid = ?').get(tel)?.nombre ?? null : null;
      return deTel || propio;
    },
    mensajesDesde(timestamp) {
      return db.prepare(
        'SELECT * FROM mensajes WHERE timestamp > ? ORDER BY chat_jid, timestamp'
      ).all(timestamp);
    },
    existeMensaje(id) {
      return !!db.prepare('SELECT 1 FROM mensajes WHERE id = ?').get(id);
    },
    leerEstado(clave, porDefecto = null) {
      return db.prepare('SELECT valor FROM estado WHERE clave = ?').get(clave)?.valor ?? porDefecto;
    },
    guardarEstado(clave, valor) {
      db.prepare(
        'INSERT INTO estado (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor'
      ).run(clave, String(valor));
    },
    guardarPropuesta(p) {
      const r = db.prepare(
        `INSERT INTO propuestas (chat_jid, mensaje_ids, titulo, descripcion, inicio, fin, todo_el_dia, confianza)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(p.chatJid, JSON.stringify(p.mensajeIds), p.titulo, p.descripcion ?? null, p.inicio,
        p.fin ?? null, p.todoElDia ? 1 : 0, p.confianza ?? null);
      return Number(r.lastInsertRowid);
    },
    propuestas(estado = 'pendiente') {
      return db.prepare('SELECT * FROM propuestas WHERE estado = ? ORDER BY inicio').all(estado)
        .map((p) => ({ ...p, mensaje_ids: JSON.parse(p.mensaje_ids), todo_el_dia: !!p.todo_el_dia }));
    },
    marcarPropuesta(id, estado, eventoId = null) {
      db.prepare('UPDATE propuestas SET estado = ?, evento_id = ? WHERE id = ?').run(estado, eventoId, id);
    },
    cerrar() {
      db.close();
    },
  };
}
