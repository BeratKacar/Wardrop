import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { neon } from '@neondatabase/serverless';

// Two homes for the same data:
// - with DATABASE_URL set (Vercel), everything, photos included, lives in Postgres (Neon)
// - without it (your own computer), a SQLite file and the uploads folder under ./data
const CLOUD = process.env.DATABASE_URL;
const dataDir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const uploadsDir = path.join(dataDir, 'uploads');

const schema = (id, now) => [
  `CREATE TABLE IF NOT EXISTS items (
    id ${id},
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    colors TEXT DEFAULT '',
    style TEXT DEFAULT '',
    seasons TEXT DEFAULT '',
    file TEXT NOT NULL,
    created_at TEXT DEFAULT ${now}
  )`,
  'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  `CREATE TABLE IF NOT EXISTS messages (
    id ${id},
    day TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    outfit TEXT,
    created_at TEXT DEFAULT ${now}
  )`,
  'CREATE INDEX IF NOT EXISTS idx_messages_day ON messages(day)',
];

function openLocal() {
  if (process.env.VERCEL) {
    throw new Error('DATABASE_URL is missing. Connect a Neon database to this project in Vercel, then redeploy.');
  }
  fs.mkdirSync(uploadsDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'wardrobe.db'));
  db.exec('PRAGMA journal_mode = WAL;');
  for (const sql of schema('INTEGER PRIMARY KEY AUTOINCREMENT', 'CURRENT_TIMESTAMP')) db.exec(sql);
  // Databases created before outfits were stored need this column.
  if (!db.prepare('PRAGMA table_info(messages)').all().some((c) => c.name === 'outfit')) {
    db.exec('ALTER TABLE messages ADD COLUMN outfit TEXT');
  }
  return async (sql, params) => db.prepare(sql).all(...params);
}

async function openCloud() {
  const sql = neon(CLOUD);
  const create = async () => {
    for (const s of schema('SERIAL PRIMARY KEY', '(CURRENT_TIMESTAMP::text)')) await sql.query(s, []);
    // Photos go in the database too, so they stay behind the login.
    await sql.query('CREATE TABLE IF NOT EXISTS photos (file TEXT PRIMARY KEY, data TEXT NOT NULL)', []);
  };
  // Several requests can arrive at once on the very first visit and collide while creating tables.
  await create().catch(() => new Promise((r) => setTimeout(r, 500)).then(create));
  return (text, params) => {
    let n = 0;
    return sql.query(text.replace(/\?/g, () => `$${++n}`), params);
  };
}

// One connection per server, also across hot reloads in dev.
const g = globalThis;

// Runs one statement (with ? placeholders) and returns its rows.
export async function query(sql, ...params) {
  g.__wardrobe ||= (CLOUD ? openCloud() : (async () => openLocal())()).catch((e) => {
    g.__wardrobe = null; // try again on the next request
    throw e;
  });
  const run = await g.__wardrobe;
  return run(sql, params);
}

export async function savePhoto(file, buffer) {
  if (CLOUD) await query('INSERT INTO photos (file, data) VALUES (?, ?)', file, buffer.toString('base64'));
  else {
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, file), buffer);
  }
}

export async function readPhoto(file) {
  if (CLOUD) {
    const [row] = await query('SELECT data FROM photos WHERE file = ?', file);
    return row ? Buffer.from(row.data, 'base64') : null;
  }
  try {
    return fs.readFileSync(path.join(uploadsDir, file));
  } catch {
    return null;
  }
}

export async function deletePhoto(file) {
  if (CLOUD) await query('DELETE FROM photos WHERE file = ?', file);
  else fs.rmSync(path.join(uploadsDir, file), { force: true });
}

// The app belongs to one person, so her name is fixed instead of a setting.
const OWNER_NAME = 'Aliş';

export async function getSettings() {
  const s = { language: 'en', city: '', preferences: '' };
  for (const r of await query('SELECT key, value FROM settings')) s[r.key] = r.value;
  if (s.language !== 'de') s.language = 'en';
  s.name = OWNER_NAME;
  return s;
}

export async function saveSettings(input) {
  for (const key of ['language', 'city', 'preferences']) {
    if (typeof input[key] !== 'string') continue;
    await query(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      key, input[key].slice(0, 4000)
    );
  }
}

// Vercel's clock is UTC, so the day has to be told where it is.
export const timeZone = process.env.APP_TIMEZONE || (process.env.VERCEL ? 'Europe/Istanbul' : undefined);

export function todayKey() {
  return new Date().toLocaleDateString('en-CA', { timeZone }); // YYYY-MM-DD
}
