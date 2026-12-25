import { NextResponse } from 'next/server';
import { query, deletePhoto } from '@/lib/db';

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

  const [item] = await query(
    `UPDATE items SET ${sets.join(', ')} WHERE id = ?
     RETURNING id, category, name, description, colors, style, seasons`,
    ...values, Number(id)
  );
  if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ item });
}

export async function DELETE(_req, { params }) {
  const { id } = await params;
  const [row] = await query('DELETE FROM items WHERE id = ? RETURNING file', Number(id));
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  await deletePhoto(row.file);
  return NextResponse.json({ ok: true });
}
