import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirStore } from '../src/store.js';

export function storeTemporal() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-rec-test-'));
  return { store: abrirStore(path.join(dir, 'test.db')), dir };
}

export function mensaje(id, chatJid, texto, timestamp, extra = {}) {
  return { id, chatJid, remitente: 'Ana', deMi: false, texto, timestamp, ...extra };
}
