import { NextResponse } from 'next/server';
import { getSettings, saveSettings } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  try {
    return NextResponse.json({ settings: await getSettings() });
  } catch (e) {
    // First call the page makes: say plainly when the database isn't set up.
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PUT(req) {
  const body = await req.json().catch(() => ({}));
  await saveSettings(body);
  return NextResponse.json({ settings: await getSettings() });
}
