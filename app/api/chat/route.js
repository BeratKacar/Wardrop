import { NextResponse } from 'next/server';
import { query, getSettings, timeZone, todayKey } from '@/lib/db';
import { LANGUAGES, strings } from '@/lib/i18n';
import { stylistTurn } from '@/lib/claude';
import { getWeather, describeWeather } from '@/lib/weather';

export const runtime = 'nodejs';
export const maxDuration = 90;

async function wardrobeText() {
  const items = await query(
    'SELECT id, category, name, description, colors, style, seasons FROM items ORDER BY category, id'
  );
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

async function buildSystem(settings, weather) {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone,
  });
  return `You are a warm, stylish personal stylist inside a wardrobe app. ${
    settings.name ? `You are talking with ${settings.name}.` : ''
  } Today is ${today}.

HER STANDING PREFERENCES AND INSTRUCTIONS:
${settings.preferences || '(none given yet)'}

TODAY'S WEATHER:
${describeWeather(weather)}

HER WARDROBE (this is everything she has saved; never invent items she does not own):
${await wardrobeText()}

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

async function todaysMessages(day) {
  const rows = await query('SELECT id, role, content, outfit FROM messages WHERE day = ? ORDER BY id', day);
  return rows.map(toClient);
}

async function save(day, role, content, outfit = null) {
  const [row] = await query(
    'INSERT INTO messages (day, role, content, outfit) VALUES (?, ?, ?, ?) RETURNING id',
    day, role, content, outfit ? JSON.stringify(outfit) : null
  );
  return Number(row.id);
}

async function askStylist(history) {
  const settings = await getSettings();
  const weather = await getWeather(settings.city);
  const validIds = new Set((await query('SELECT id FROM items')).map((r) => Number(r.id)));
  return stylistTurn({ system: await buildSystem(settings, weather), history, validIds });
}

export async function GET() {
  const weather = await getWeather((await getSettings()).city);
  return NextResponse.json({ messages: await todaysMessages(todayKey()), weather });
}

// Two tabs (or a double render) asking at once share one request.
let pendingSuggestion = null;

async function suggest(day) {
  const { text, outfit } = await askStylist([]);
  if (!outfit) throw new Error('no outfit came back');
  // Another server may have answered first; keep a single opening suggestion.
  if (!(await todaysMessages(day)).length) await save(day, 'assistant', text, outfit);
}

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const day = todayKey();
  const t = strings((await getSettings()).language);

  if (body.suggest) {
    if (!(await query('SELECT id FROM items LIMIT 1')).length) {
      return NextResponse.json({ error: t.addFirst }, { status: 400 });
    }
    try {
      if (!(await todaysMessages(day)).length) {
        pendingSuggestion ||= suggest(day).finally(() => { pendingSuggestion = null; });
        await pendingSuggestion;
      }
      return NextResponse.json({ messages: await todaysMessages(day) });
    } catch (e) {
      return NextResponse.json({ error: t.suggestFailed(e.message) }, { status: 502 });
    }
  }

  const text = String(body.message || '').trim();
  if (!text) return NextResponse.json({ error: t.emptyMessage }, { status: 400 });

  const mine = await save(day, 'user', text);
  try {
    const { text: reply, outfit } = await askStylist(await todaysMessages(day));
    if (!reply && !outfit) throw new Error('the reply was empty');
    await save(day, 'assistant', reply, outfit);
    return NextResponse.json({ messages: await todaysMessages(day) });
  } catch (e) {
    // Drop the unanswered message so history keeps alternating correctly.
    await query('DELETE FROM messages WHERE id = ?', mine);
    return NextResponse.json({ error: t.changeFailed(e.message) }, { status: 502 });
  }
}

export async function DELETE() {
  await query('DELETE FROM messages WHERE day = ?', todayKey());
  return NextResponse.json({ ok: true });
}
