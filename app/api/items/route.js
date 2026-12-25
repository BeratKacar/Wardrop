import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, uploadsDir, getSettings } from '@/lib/db';
import { strings } from '@/lib/i18n';
import { tagImage } from '@/lib/claude';

export const runtime = 'nodejs';
export const maxDuration = 60;

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const MAX_BYTES = 10 * 1024 * 1024;

export async function GET() {
  const items = db
    .prepare(
      'SELECT id, category, name, description, colors, style, seasons FROM items ORDER BY id DESC'
    )
    .all();
  return NextResponse.json({ items });
}

export async function POST(req) {
  const { language } = getSettings();
  const t = strings(language);
  const form = await req.formData();
  const file = form.get('file');
  const hint = String(form.get('category') || '');

  if (!file || typeof file === 'string') {
    return NextResponse.json({ error: t.noFile }, { status: 400 });
  }
  const mediaType = file.type;
  if (!EXT[mediaType]) {
    return NextResponse.json({ error: t.badType }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: t.tooBig }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${EXT[mediaType]}`;
  fs.writeFileSync(path.join(uploadsDir, filename), buffer);

  let tags;
  let tagError = null;
  try {
    tags = await tagImage(buffer, mediaType, hint, language);
  } catch (e) {
    tagError = e.message;
    tags = {
      category: ['clothes', 'jewelry', 'shoes'].includes(hint) ? hint : 'clothes',
      name: t.untitled,
      description: '',
      colors: '',
      style: '',
      seasons: '',
    };
  }

  const info = db
    .prepare(
      `INSERT INTO items (category, name, description, colors, style, seasons, file)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      tags.category,
      String(tags.name || t.untitled).slice(0, 120),
      String(tags.description || '').slice(0, 500),
      String(tags.colors || '').slice(0, 120),
      String(tags.style || '').slice(0, 120),
      String(tags.seasons || '').slice(0, 120),
      filename
    );

  const item = db
    .prepare('SELECT id, category, name, description, colors, style, seasons FROM items WHERE id = ?')
    .get(info.lastInsertRowid);
  return NextResponse.json({ item, tagError });
}
