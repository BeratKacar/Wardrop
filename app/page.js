'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { LANGUAGES, rememberLanguage, rememberedLanguage, strings } from '@/lib/i18n';

const CATS = ['clothes', 'jewelry', 'shoes'];

// The texts for the chosen language, available to every screen.
const Texts = createContext(strings('en'));

async function api(url, opts) {
  const res = await fetch(url, opts);
  if (res.status === 401) {
    location.href = '/login';
    throw new Error(strings(rememberedLanguage()).notSignedIn);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || strings(rememberedLanguage()).generic);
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

// Photos keep their own proportions, so rows line up like a contact sheet and
// nothing important is cropped away. Extreme shapes are reined in a little.
function Photo({ item, children }) {
  const [ratio, setRatio] = useState(0.8);
  return (
    <figure className="photo" style={{ '--r': ratio }}>
      <img
        src={`/api/photos/${item.id}`}
        alt={item.name}
        onLoad={(e) => {
          const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
          if (w && h) setRatio(Math.min(1.5, Math.max(0.65, w / h)));
        }}
      />
      <figcaption>{children}</figcaption>
    </figure>
  );
}

// Pieces are always shown in the same order.
const ORDER = ['clothes', 'shoes', 'jewelry'];

// Says what changed between two outfits, in item names only.
function describeChange(before, after, items, t) {
  const names = (ids) =>
    ids.map((id) => items.find((i) => i.id === id)?.name).filter(Boolean).join(', ');
  const added = names(after.filter((id) => !before.includes(id)));
  const removed = names(before.filter((id) => !after.includes(id)));
  return [added && `${t.added}: ${added}`, removed && `${t.removed}: ${removed}`].filter(Boolean);
}

function Today({ active, items, city, goTo }) {
  const t = useContext(Texts);
  const [messages, setMessages] = useState([]);
  const [weather, setWeather] = useState(null);
  const [ready, setReady] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const tried = useRef(false);
  const outfitRef = useRef(null);

  useEffect(() => {
    api('/api/chat').then((d) => {
      setMessages(d.messages);
      setWeather(d.weather);
      setReady(true);
    }).catch((e) => setError(e.message));
  }, [city]);

  async function post(body, label) {
    setError('');
    setBusy(label);
    try {
      const d = await api('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setMessages(d.messages);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy('');
    }
  }

  const suggest = () => post({ suggest: true }, 'suggest');

  // The day opens with an outfit, without her having to ask.
  useEffect(() => {
    if (!active || !ready || !items.length || messages.length || tried.current) return;
    tried.current = true;
    suggest();
  }, [active, ready, items.length, messages.length]);

  // On phones, a changed outfit brings the photos back into view.
  useEffect(() => {
    if (messages.length > 1 && messages[messages.length - 1].outfit) {
      outfitRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [messages]);

  async function send(text) {
    const message = text.trim();
    if (!message || busy) return;
    const before = messages;
    setInput('');
    setMessages([...before, { id: 'new', role: 'user', content: message }]);
    if (!(await post({ message }, 'change'))) {
      setMessages(before);
      setInput(message);
    }
  }

  async function startOver() {
    if (!confirm(t.startOverConfirm)) return;
    try {
      await api('/api/chat', { method: 'DELETE' });
      setMessages([]);
      await suggest();
    } catch (e) {
      setError(e.message);
    }
  }

  const outfits = messages.filter((m) => m.outfit);
  const current = outfits.at(-1);
  const before = outfits.at(-2);
  const pieces = (current?.outfit.items || [])
    .map((id) => items.find((i) => i.id === id))
    .filter(Boolean)
    .sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));

  // Each request paired with what came of it, newest first.
  const history = [];
  let previous = null;
  for (const m of messages) {
    if (m.role === 'user') history.unshift({ id: m.id, request: m.content, lines: [] });
    else if (m.outfit) {
      if (previous && history.length) {
        const lines = describeChange(previous, m.outfit.items, items, t);
        history[0].lines = lines.length ? lines : [t.same];
      }
      previous = m.outfit.items;
    } else if (history.length) {
      history[0].lines = [m.content.replace(/\s*\[\[item:\d+\]\]/g, '').replace(/\*\*/g, '')];
    }
  }

  if (!items.length) {
    return (
      <div className="blank">
        <h2>{t.emptyTitle}</h2>
        <p>{t.emptyText}</p>
      </div>
    );
  }

  return (
    <div className="today">
      <section ref={outfitRef} className="panel" aria-busy={Boolean(busy)}>
        <h2>{t.outfitHeading}</h2>
        {weather && <p className="weather">{t.weather(weather)}</p>}
        {ready && !city && (
          <button className="link" onClick={() => goTo('settings')}>{t.noCity}</button>
        )}
        {current ? (
          <>
            <div className="why">
              <h3>{current.outfit.title}</h3>
              <p>{current.content}</p>
            </div>
            <div className={`tiles ${busy ? 'busy' : ''}`}>
              {pieces.map((item) => (
                <figure key={item.id} className="tile">
                  <img src={`/api/photos/${item.id}`} alt="" />
                  {before && !before.outfit.items.includes(item.id) && <span className="new">{t.isNew}</span>}
                  <figcaption>
                    <b>{item.name}</b>
                    <span>{t[item.category]}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
            {!pieces.length && <p>{t.piecesGone}</p>}
            {current.outfit.missing && (
              <div className="gap">
                <p><b>{t.notOwned}:</b> {current.outfit.missing}</p>
                <button className="link" onClick={() => goTo('wardrobe')}>{t.addOne}</button>
              </div>
            )}
          </>
        ) : (
          <div className="waiting">
            <p>{error ? t.noOutfit : t.making}</p>
            {error && <p className="err" role="alert">{error}</p>}
            {error && !busy && ready && <button className="btn" onClick={suggest}>{t.tryAgain}</button>}
          </div>
        )}
      </section>

      {current && (
        <section className="panel">
          <h2>{t.changeHeading}</h2>
          <p className="hint">{t.hint}</p>
          <div className="quick">
            {t.quick.map(([label, text]) => (
              <button key={label} disabled={Boolean(busy)} onClick={() => send(text)}>{label}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <label htmlFor="ask">{t.askLabel}</label>
            <div className="composer">
              <input id="ask" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.askPlaceholder} />
              <button className="btn" disabled={Boolean(busy) || !input.trim()}>{t.change}</button>
            </div>
          </form>
          {error && <p className="err" role="alert">{error}</p>}
          {history.length > 0 && (
            <div className="history" aria-live="polite">
              <div className="history-top">
                <h3>{t.historyHeading}</h3>
                <button className="link" disabled={Boolean(busy)} onClick={startOver}>{t.startOver}</button>
              </div>
              <ul>
                {history.map((h) => (
                  <li key={h.id}>
                    <b>{h.request}</b>
                    {h.lines.map((line) => <span key={line}>{line}</span>)}
                    {!h.lines.length && busy && <span>{t.changing}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Wardrobe({ items, setItems }) {
  const t = useContext(Texts);
  const [filter, setFilter] = useState('all');
  const [category, setCategory] = useState('auto');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  async function upload(files) {
    setError('');
    const list = [...files];
    for (let i = 0; i < list.length; i++) {
      setStatus(t.analyzing(i + 1, list.length));
      try {
        const blob = await shrink(list[i]);
        const fd = new FormData();
        fd.append('file', blob, 'photo.jpg');
        if (category !== 'auto') fd.append('category', category);
        const d = await api('/api/items', { method: 'POST', body: fd });
        setItems((cur) => [d.item, ...cur]);
        if (d.tagError) setError(t.tagFailed(d.tagError));
      } catch (e) {
        setError(e.message);
      }
    }
    setStatus('');
    if (fileRef.current) fileRef.current.value = '';
  }

  async function rename(item) {
    const name = prompt(t.itemName, item.name);
    if (!name || name === item.name) return;
    const d = await api(`/api/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    setItems((cur) => cur.map((x) => (x.id === item.id ? d.item : x)));
  }

  async function remove(item) {
    if (!confirm(t.removeConfirm(item.name))) return;
    await api(`/api/items/${item.id}`, { method: 'DELETE' });
    setItems((cur) => cur.filter((x) => x.id !== item.id));
  }

  const shown = items.filter((i) => filter === 'all' || i.category === filter);

  return (
    <div className="scroll">
      <div className="bar">
        <div className="chips">
          {['all', ...CATS].map((c) => (
            <button key={c} className={`chip ${filter === c ? 'on' : ''}`} aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {t[c]}
            </button>
          ))}
        </div>
        <div className="add">
          <select aria-label={t.categoryLabel} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="auto">{t.detect}</option>
            {CATS.map((c) => <option key={c} value={c}>{t.addAs[c]}</option>)}
          </select>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
          <button className="btn" onClick={() => fileRef.current?.click()} disabled={Boolean(status)}>
            {t.addPhotos}
          </button>
        </div>
      </div>
      {status && <p className="hint" role="status">{status}</p>}
      {error && <p className="err" role="alert">{error}</p>}
      {!shown.length && (
        <p className="hint">
          {items.length ? t.noneOf[filter] : t.nothing}
        </p>
      )}
      <div className="sheet closet">
        {shown.map((item) => (
          <Photo key={item.id} item={item}>
            <span className="name">{item.name}</span>
            <span className="actions">
              <button onClick={() => rename(item)} aria-label={`${t.rename}: ${item.name}`}>{t.rename}</button>
              <button onClick={() => remove(item)} aria-label={`${t.remove}: ${item.name}`}>{t.remove}</button>
            </span>
          </Photo>
        ))}
      </div>
    </div>
  );
}

function Settings({ settings, onSaved }) {
  const t = useContext(Texts);
  const [s, setS] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  function edit(change) {
    setSaved(false);
    setS({ ...s, ...change });
  }

  async function save(e) {
    e.preventDefault();
    setSaved(false);
    setError('');
    try {
      const d = await api('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s),
      });
      setS(d.settings);
      onSaved(d.settings);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="scroll narrow">
      <form className="form" onSubmit={save}>
        <h2>{t.greeting(settings.name)}</h2>
        <label>
          {t.language}
          <select value={s.language} onChange={(e) => edit({ language: e.target.value })}>
            {Object.entries(LANGUAGES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label>
          {t.city}
          <input value={s.city} onChange={(e) => edit({ city: e.target.value })} placeholder={t.cityPlaceholder} />
        </label>
        <label>
          {t.preferences}
          <textarea
            value={s.preferences}
            onChange={(e) => edit({ preferences: e.target.value })}
            placeholder={t.preferencesPlaceholder}
          />
        </label>
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn">{t.save}</button>
        {saved && <p className="hint" role="status">{t.saved}</p>}
      </form>
    </div>
  );
}

// A sun, a clothes hanger and sliders.
const ICONS = {
  today: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M5 19l1.7-1.7M17.3 6.7 19 5',
  wardrobe: 'M9.5 6.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.4v.8l9 5.6c1 .7.6 2.4-.7 2.4H3.7c-1.3 0-1.7-1.7-.7-2.4l9-5.6',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM8 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
};

export default function Home() {
  const [tab, setTab] = useState('today');
  const [items, setItems] = useState([]);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');

  function applySettings(next) {
    rememberLanguage(next.language);
    setSettings(next);
  }

  // Settings come first so the screen never flashes in the wrong language.
  useEffect(() => {
    Promise.all([api('/api/settings'), api('/api/items')]).then(([s, d]) => {
      setItems(d.items);
      applySettings(s.settings);
    }).catch((e) => setError(e.message));
  }, []);

  if (!settings) return error ? <p className="blank err" role="alert">{error}</p> : null;
  const t = strings(settings.language);

  return (
    <Texts.Provider value={t}>
    <div className="app">
      <header className="top">
        <h1>My Stylist</h1>
        <nav>
          {['today', 'wardrobe', 'settings'].map((id) => (
            <button key={id} className={`tab ${tab === id ? 'on' : ''}`} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[id]} /></svg>
              {t[id]}
            </button>
          ))}
        </nav>
      </header>
      {/* Today stays mounted so an outfit in progress survives a tab switch. */}
      <main hidden={tab !== 'today'}><Today active={tab === 'today'} items={items} city={settings.city} goTo={setTab} /></main>
      {tab === 'wardrobe' && <main><Wardrobe items={items} setItems={setItems} /></main>}
      {tab === 'settings' && <main><Settings settings={settings} onSaved={applySettings} /></main>}
    </div>
    </Texts.Provider>
  );
}
