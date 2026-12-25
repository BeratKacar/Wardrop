'use client';
import { useEffect, useState } from 'react';
import { rememberedLanguage, strings } from '@/lib/i18n';

export default function Login() {
  const [language, setLanguage] = useState('en');
  const t = strings(language);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => setLanguage(rememberedLanguage()), []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      location.href = '/';
    } else {
      const data = await res.json().catch(() => ({}));
      setError(res.status === 401 ? t.wrongPassword : data.error || t.generic);
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <form className="box form" onSubmit={submit}>
        <h1>My Stylist</h1>
        <label>
          {t.password}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
        </label>
        {error && <p className="err">{error}</p>}
        <button className="btn" disabled={busy || !password}>{t.signIn}</button>
      </form>
    </div>
  );
}
