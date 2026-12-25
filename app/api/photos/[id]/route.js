import fs from 'node:fs';
import path from 'node:path';
import { db, uploadsDir } from '@/lib/db';

export const runtime = 'nodejs';

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

export async function GET(_req, { params }) {
  const { id } = await params;
  const row = db.prepare('SELECT file FROM items WHERE id = ?').get(id);
  if (!row) return new Response('Not found', { status: 404 });

  try {
    const buf = fs.readFileSync(path.join(uploadsDir, row.file));
    const ext = row.file.split('.').pop();
    return new Response(buf, {
      headers: {
        'Content-Type': TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'private, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
