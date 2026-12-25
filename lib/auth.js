export const COOKIE = 'wardrobe_session';

// Works in both the Edge middleware and Node route handlers (Web Crypto).
export async function sessionToken() {
  const raw = `${process.env.APP_PASSWORD || ''}|${process.env.SESSION_SECRET || ''}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function authEnabled() {
  return Boolean(process.env.APP_PASSWORD);
}
