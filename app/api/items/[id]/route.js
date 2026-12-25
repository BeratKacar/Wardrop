import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { db, uploadsDir } from '@/lib/db';

export const runtime = 'nodejs';

const EDITABLE = ['name', 'description', 'colors', 'style', 'seasons', 'category'];
const CATEGORIES = ['clothes', 'jewelry', 'shoes'];

export async function PATCH(req, { params }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  const sets = [];
  const values = [];
  for (const key of EDITABLE) {
    if (typeof body[key] !== 'string') continue;
    if (key === 'category' && !CATEGORIES.includes(body[key])) continue;
    sets.push(`${key} = ?`);
    values.push(body[key].slice(0, 500));
  }
  if (!sets.length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

  const info = db.prepare(`UPDATE items SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
  if (!info.changes) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const item = db
    .prepare('SELECT id, category, name, description, colors, style, seasons FROM items WHERE id = ?')
    .get(id);
  return NextResponse.json({ item });
}

export async function DELETE(_req, { params }) {
  const { id } = await params;
  const row = db.prepare('SELECT file FROM items WHERE id = ?').get(id);
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  db.prepare('DELETE FROM items WHERE id = ?').run(id);
  try {
    fs.unlinkSync(path.join(uploadsDir, row.file));
  } catch {
    // file already gone; the row is what matters
  }
  return NextResponse.json({ ok: true });
}
