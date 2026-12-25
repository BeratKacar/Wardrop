import { NextResponse } from 'next/server';
import { getSettings, saveSettings } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json({ settings: getSettings() });
}

export async function PUT(req) {
  const body = await req.json().catch(() => ({}));
  saveSettings(body);
  return NextResponse.json({ settings: getSettings() });
}
