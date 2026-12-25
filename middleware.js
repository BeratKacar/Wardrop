import { NextResponse } from 'next/server';
import { COOKIE, sessionToken, authEnabled } from './lib/auth';

export async function middleware(req) {
  if (!authEnabled()) return NextResponse.next();

  const cookie = req.cookies.get(COOKIE)?.value;
  if (process.env.APP_PASSWORD && cookie && cookie === (await sessionToken())) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|login|api/login).*)'],
};
