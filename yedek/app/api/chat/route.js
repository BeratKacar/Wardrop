import { NextResponse } from 'next/server';
import { db, getSettings, todayKey } from '@/lib/db';
import { chatTurn } from '@/lib/claude';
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
- Suggest complete outfits using only items from the wardrobe above: clothes, shoes and, where it fits, jewelry.
- Reference each chosen item as [[item:ID]] right after its name, e.g. "your navy blazer [[item:12]]". The app turns these into photos. Use the real IDs only.
- Fit the weather (temperature, rain, wind) and respect her preferences and anything she says in chat today.
- For current fashion trends, use web search sparingly (at most once or twice per day) and weave trends in only where they fit her actual pieces and taste. Do not push trends she would not like.
- If she asks for something the wardrobe can't deliver, say so honestly and suggest the closest option, or what single piece would fill the gap.
- Keep replies friendly and concise: a short outfit rundown plus one line on why it works. Offer an alternative if she wants one.`;
}

export async function GET() {
  const settings = getSettings();
  const messages = db
    .prepare('SELECT id, role, content FROM messages WHERE day = ? ORDER BY id')
    .all(todayKey());
  const weather = await getWeather(settings.city);
  const count = db.prepare('SELECT COUNT(*) AS n FROM items').get().n;
  return NextResponse.json({ messages, weather, itemCount: count });
}

export async function POST(req) {
  const { message } = await req.json().catch(() => ({}));
  const text = String(message || '').trim();
  if (!text) return NextResponse.json({ error: 'Empty message' }, { status: 400 });

  const day = todayKey();
  db.prepare('INSERT INTO messages (day, role, content) VALUES (?, ?, ?)').run(day, 'user', text);

  const history = db
    .prepare('SELECT role, content FROM messages WHERE day = ? ORDER BY id')
    .all(day);

  const settings = getSettings();
  const weather = await getWeather(settings.city);

  try {
    const reply = await chatTurn({ system: buildSystem(settings, weather), history });
    const finalReply = reply || "Sorry, I couldn't come up with an answer. Try asking again?";
    db.prepare('INSERT INTO messages (day, role, content) VALUES (?, ?, ?)').run(
      day, 'assistant', finalReply
    );
    return NextResponse.json({ reply: finalReply });
  } catch (e) {
    // Drop the unanswered user message so history keeps alternating correctly.
    db.prepare(
      'DELETE FROM messages WHERE id = (SELECT MAX(id) FROM messages WHERE day = ? AND role = ?)'
    ).run(day, 'user');
    return NextResponse.json({ error: `AI request failed: ${e.message}` }, { status: 502 });
  }
}

export async function DELETE() {
  db.prepare('DELETE FROM messages WHERE day = ?').run(todayKey());
  return NextResponse.json({ ok: true });
}
