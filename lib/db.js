import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
export const uploadsDir = path.join(dataDir, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// Reuse one connection across hot reloads in dev.
const g = globalThis;
if (!g.__wardrobeDb) {
  const db = new DatabaseSync(path.join(dataDir, 'wardrobe.db'));
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,          -- clothes | jewelry | shoes
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      colors TEXT DEFAULT '',
      style TEXT DEFAULT '',
      seasons TEXT DEFAULT '',
      file TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day TEXT NOT NULL,
      role TEXT NOT NULL,              -- user | assistant
      content TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_messages_day ON messages(day);
  `);
  g.__wardrobeDb = db;
}
export const db = g.__wardrobeDb;

// Databases created before outfits were stored need this column.
// Runs outside the block above so it also applies after a hot reload.
if (!db.prepare('PRAGMA table_info(messages)').all().some((c) => c.name === 'outfit')) {
  db.exec('ALTER TABLE messages ADD COLUMN outfit TEXT'); // JSON: { title, items, missing }
}

// The app belongs to one person, so her name is fixed instead of a setting.
const OWNER_NAME = 'Aliş';

export function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const s = { language: 'en', city: '', preferences: '' };
  for (const r of rows) s[r.key] = r.value;
  if (s.language !== 'de') s.language = 'en';
  s.name = OWNER_NAME;
  return s;
}

export function saveSettings(input) {
  const stmt = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const key of ['language', 'city', 'preferences']) {
    if (typeof input[key] === 'string') stmt.run(key, input[key].slice(0, 4000));
  }
}

export function todayKey() {
  return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the server's timezone
}