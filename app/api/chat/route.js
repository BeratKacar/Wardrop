import { NextResponse } from 'next/server';
import { db, getSettings, todayKey } from '@/lib/db';
import { LANGUAGES, strings } from '@/lib/i18n';
import { stylistTurn } from '@/lib/claude';
import { getWeather, describeWeather } from '@/lib/weather';

export const runtime = 'nodejs';
export const maxDuration = 90;

function wardrobeText() {
  const items = db
    .prepare('SELECT id, category, name, description, colors, style, seasons FROM items ORDER BY category, id')
    .all();
  if (!items.length) return '(The wardrobe is empty. Ask her to upload some photos in the Wardrobe tab.)';
  return items
    .map(
      (i) =>
        `#${i.id} [${i.category}] ${i.name}` +
        (i.description ? ` - ${i.description}` : '') +
        ` (colors: ${i.colors || '?'}; style: ${i.style || '?'}; seasons: ${i.seasons || '?'})`
    )
    .join('\n');
}

function buildSystem(settings, weather) {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
  return `You are a warm, stylish personal stylist inside a wardrobe app. ${
    settings.name ? `You are talking with ${settings.name}.` : ''
  } Today is ${today}.

HER STANDING PREFERENCES AND INSTRUCTIONS:
${settings.preferences || '(none given yet)'}

TODAY'S WEATHER:
${describeWeather(weather)}

HER WARDROBE (this is everything she has saved; never invent items she does not own):
${wardrobeText()}

HOW TO WORK:
- Start with a finished outfit, chosen only from the wardrobe above, and show it with show_outfit. Do not ask questions first; make sensible choices from the weather and her preferences.
- After that she tells you what to change. Keep the pieces she did not object to, change what she asked for, and call show_outfit again with the full updated outfit.
- Never describe or comment on items one by one. She can see the photos.
- Build a wearable outfit: a top and a bottom (or a dress), shoes, and jewelry where it fits, without two pieces competing for the same place. If her wardrobe lacks an essential piece, use what there is and name the gap in "missing".
- If an item's description says it is not a real garment (a painting, for example), leave it out unless there is nothing else.
- Fit the weather (temperature, rain, wind), her standing preferences and everything she has said today. What she says today wins.
- If she only asks a question and the outfit should stay the same, answer in one or two plain sentences without show_outfit and without markdown.
- Search the web only when she asks about trends, and only bring in what works with pieces she owns.
- Write the title, note, missing pieces and answers in ${LANGUAGES[settings.language]}, the language she chose for the app. Only if her latest message is clearly in another language, use that one instead.`;
}

function toClient(row) {
  let outfit = null;
  try {
    outfit = row.outfit ? JSON.parse(row.outfit) : null;
  } catch {
    // unreadable outfit: show the message as plain text
  }
  return { id: Number(row.id), role: row.role, content: row.content, outfit };
}

function todaysMessages(day) {
  return db
    .prepare('SELECT id, role, content, outfit FROM messages WHERE day = ? ORDER BY id')
    .all(day)
    .map(toClient);
}

function save(day, role, content, outfit = null) {
  const info = db
    .prepare('INSERT INTO messages (day, role, content, outfit) VALUES (?, ?, ?, ?)')
    .run(day, role, content, outfit ? JSON.stringify(outfit) : null);
  return { id: Number(info.lastInsertRowid), role, content, outfit };
}

async function askStylist(history) {
  const settings = getSettings();
  const weather = await getWeather(settings.city);
  const validIds = new Set(db.prepare('SELECT id FROM items').all().map((r) => Number(r.id)));
  return stylistTurn({ system: buildSystem(settings, weather), history, validIds });
}

export async function GET() {
  const weather = await getWeather(getSettings().city);
  return NextResponse.json({ messages: todaysMessages(todayKey()), weather });
}

// Two tabs (or a double render) asking at once share one request.
let pendingSuggestion = null;

async function suggest(day) {
  const { text, outfit } = await askStylist([]);
  if (!outfit) throw new Error('no outfit came back');
  save(day, 'assistant', text, outfit);
}

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const day = todayKey();
  const t = strings(getSettings().language);

  if (body.suggest) {
    if (!db.prepare('SELECT COUNT(*) AS n FROM items').get().n) {
      return NextResponse.json({ error: t.addFirst }, { status: 400 });
    }
    try {
      if (!todaysMessages(day).length) {
        pendingSuggestion ||= suggest(day).finally(() => { pendingSuggestion = null; });
        await pendingSuggestion;
      }
      return NextResponse.json({ messages: todaysMessages(day) });
    } catch (e) {
      return NextResponse.json({ error: t.suggestFailed(e.message) }, { status: 502 });
    }
  }

  const text = String(body.message || '').trim();
  if (!text) return NextResponse.json({ error: t.emptyMessage }, { status: 400 });

  const mine = save(day, 'user', text);
  try {
    const { text: reply, outfit } = await askStylist(todaysMessages(day));
    if (!reply && !outfit) throw new Error('the reply was empty');
    save(day, 'assistant', reply, outfit);
    return NextResponse.json({ messages: todaysMessages(day) });
  } catch (e) {
    // Drop the unanswered message so history keeps alternating correctly.
    db.prepare('DELETE FROM messages WHERE id = ?').run(mine.id);
    return NextResponse.json({ error: t.changeFailed(e.message) }, { status: 502 });
  }
}

export async function DELETE() {
  db.prepare('DELETE FROM messages WHERE day = ?').run(todayKey());
  return NextResponse.json({ ok: true });
}
