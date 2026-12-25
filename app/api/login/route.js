import { NextResponse } from 'next/server';
import { COOKIE, sessionToken, authEnabled } from '@/lib/auth';

export async function POST(req) {
  if (!authEnabled()) return NextResponse.json({ ok: true });

  const { password } = await req.json().catch(() => ({}));
  if (!process.env.APP_PASSWORD) {
    return NextResponse.json({ error: 'APP_PASSWORD is not set on the server' }, { status: 500 });
  }
  if (password !== process.env.APP_PASSWORD) {
    await new Promise((r) => setTimeout(r, 1000)); // slows down guessing
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await sessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true' || Boolean(process.env.VERCEL),
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
  });
  return res;
}
