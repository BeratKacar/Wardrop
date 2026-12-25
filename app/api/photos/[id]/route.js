import { query, readPhoto } from '@/lib/db';

export const runtime = 'nodejs';

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };

export async function GET(_req, { params }) {
  const { id } = await params;
  const [row] = await query('SELECT file FROM items WHERE id = ?', Number(id));
  const photo = row && (await readPhoto(row.file));
  if (!photo) return new Response('Not found', { status: 404 });

  return new Response(photo, {
    headers: {
      'Content-Type': TYPES[row.file.split('.').pop()] || 'application/octet-stream',
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}
