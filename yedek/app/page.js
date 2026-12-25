'use client';
import { useEffect, useRef, useState } from 'react';

const CATS = ['clothes', 'jewelry', 'shoes'];

async function api(url, opts) {
  const res = await fetch(url, opts);
  if (res.status === 401) {
    location.href = '/login';
    throw new Error('Not signed in');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

// Downscale big phone photos before upload (faster, cheaper to analyze).
async function shrink(file, max = 1280) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    return blob || file;
  } catch {
    return file;
  }
}

// Renders **bold** and turns [[item:ID]] into photo thumbnails.
function Rich({ text }) {
  const parts = text.split(/(\[\[item:\d+\]\])/g);
  return parts.map((p, i) => {
    const m = p.match(/^\[\[item:(\d+)\]\]$/);
    if (m) return <img key={i} className="thumb" src={`/api/photos/${m[1]}`} alt="" />;
    return p.split(/\*\*(.+?)\*\*/g).map((s, j) => (j % 2 ? <b key={`${i}-${j}`}>{s}</b> : s));
  });
}

function Chat({ itemCount }) {
  const [messages, setMessages] = useState([]);
  const [weather, setWeather] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    api('/api/chat').then((d) => {
      setMessages(d.messages);
      setWeather(d.weather);
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function send(text) {
    const t = text.trim();
    if (!t || sending) return;
    setError('');
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: t }]);
    setSending(true);
    try {
      const d = await api('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: t }),
      });
      setMessages((m) => [...m, { role: 'assistant', content: d.reply }]);
    } catch (e) {
      setError(e.message);
      setMessages((m) => m.slice(0, -1));
      setInput(t);
    } finally {
      setSending(false);
    }
  }

  async function reset() {
    if (!confirm("Start today's chat over?")) return;
    await api('/api/chat', { method: 'DELETE' });
    setMessages([]);
  }

  return (
    <div className="panel">
      {weather && (
        <div className="weather" style={{ padding: '0 16px 6px' }}>
          {weather.place}: {weather.now}°C, {weather.condition} · high {weather.high}° / low {weather.low}° · {weather.rainChance}% rain
        </div>
      )}
      <div className="log">
        {!messages.length && !sending && (
          <div className="empty">
            {itemCount === 0 ? (
              <>Add a few photos in the Wardrobe tab first, then come back for your outfit.</>
            ) : (
              <>
                Good to see you! Want me to pick today's outfit?
                <br />
                <button className="btn" onClick={() => send("What should I wear today?")}>
                  Suggest today's outfit
                </button>
              </>
            )}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <Rich text={m.content} />
          </div>
        ))}
        {sending && <div className="msg assistant typing">Styling…</div>}
        {error && <p className="err">{error}</p>}
        <div ref={endRef} />
      </div>
      {messages.length > 0 && (
        <button className="link" onClick={reset}>Start over</button>
      )}
      <form
        className="composer"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tell me about your day…"
        />
        <button className="btn" disabled={sending || !input.trim()}>Send</button>
      </form>
    </div>
  );
}

function Wardrobe({ items, setItems }) {
  const [filter, setFilter] = useState('all');
  const [category, setCategory] = useState('auto');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  async function upload(files) {
    setError('');
    const list = [...files];
    for (let i = 0; i < list.length; i++) {
      setStatus(`Analyzing photo ${i + 1} of ${list.length}…`);
      try {
        const blob = await shrink(list[i]);
        const fd = new FormData();
        fd.append('file', blob, 'photo.jpg');
        if (category !== 'auto') fd.append('category', category);
        const d = await api('/api/items', { method: 'POST', body: fd });
        setItems((cur) => [d.item, ...cur]);
        if (d.tagError) setError(`Saved, but couldn't auto-tag a photo: ${d.tagError}`);
      } catch (e) {
        setError(e.message);
      }
    }
    setStatus('');
    if (fileRef.current) fileRef.current.value = '';
  }

  async function rename(item) {
    const name = prompt('Item name', item.name);
    if (!name || name === item.name) return;
    const d = await api(`/api/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    setItems((cur) => cur.map((x) => (x.id === item.id ? d.item : x)));
  }

  async function remove(item) {
    if (!confirm(`Remove "${item.name}"?`)) return;
    await api(`/api/items/${item.id}`, { method: 'DELETE' });
    setItems((cur) => cur.filter((x) => x.id !== item.id));
  }

  const shown = items.filter((i) => filter === 'all' || i.category === filter);

  return (
    <div className="scroll">
      <div className="bar">
        <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--card)' }}>
          <option value="auto">Category: auto-detect</option>
          {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
        <button className="btn" onClick={() => fileRef.current?.click()} disabled={Boolean(status)}>
          Add photos
        </button>
      </div>
      {status && <p className="note">{status}</p>}
      {error && <p className="err">{error}</p>}
      <div className="chips" style={{ marginBottom: 12 }}>
        {['all', ...CATS].map((c) => (
          <button key={c} className={`chip ${filter === c ? 'on' : ''}`} onClick={() => setFilter(c)}>
            {c}
          </button>
        ))}
      </div>
      {!shown.length && <p className="note">Nothing here yet. Add photos of your clothes, jewelry and shoes.</p>}
      <div className="grid">
        {shown.map((item) => (
          <div key={item.id} className="card">
            <img src={`/api/photos/${item.id}`} alt={item.name} loading="lazy" />
            <div className="body">
              <div className="name">{item.name}</div>
              <div className="meta">{[item.category, item.colors].filter(Boolean).join(' · ')}</div>
              <div className="actions">
                <button onClick={() => rename(item)}>Rename</button>
                <button onClick={() => remove(item)}>Remove</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Settings() {
  const [s, setS] = useState({ name: '', city: '', preferences: '' });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/settings').then((d) => setS(d.settings)).catch((e) => setError(e.message));
  }, []);

  async function save(e) {
    e.preventDefault();
    setSaved(false);
    try {
      const d = await api('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s),
      });
      setS(d.settings);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="scroll">
      <form className="form" onSubmit={save}>
        <label>
          Your name
          <input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
        </label>
        <label>
          City (for the weather)
          <input value={s.city} onChange={(e) => setS({ ...s, city: e.target.value })} placeholder="e.g. Izmir" />
        </label>
        <label>
          Style preferences and instructions
          <textarea
            value={s.preferences}
            onChange={(e) => setS({ ...s, preferences: e.target.value })}
            placeholder={"e.g. I love earth tones, hate itchy wool, prefer flats on workdays, always keep jewelry minimal…"}
          />
        </label>
        {error && <p className="err">{error}</p>}
        <button className="btn">Save</button>
        {saved && <p className="note">Saved.</p>}
      </form>
    </div>
  );
}

export default function Home() {
  const [tab, setTab] = useState('chat');
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api('/api/items').then((d) => {
      setItems(d.items);
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, []);

  return (
    <div className="app">
      <div className="top">
        <h1>My Stylist</h1>
      </div>
      <div className="tabs">
        {[['chat', 'Today'], ['wardrobe', `Wardrobe (${items.length})`], ['settings', 'Settings']].map(([id, label]) => (
          <button key={id} className={`tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'chat' && loaded && <Chat itemCount={items.length} />}
      {tab === 'wardrobe' && <Wardrobe items={items} setItems={setItems} />}
      {tab === 'settings' && <Settings />}
    </div>
  );
}
