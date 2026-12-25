import Anthropic from '@anthropic-ai/sdk';

export const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';

let client;
function getClient() {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY
  return client;
}

const CATEGORIES = ['clothes', 'jewelry', 'shoes'];

// Look at one photo and describe the item so the stylist can remember it.
export async function tagImage(buffer, mediaType, categoryHint) {
  const res = await getClient().messages.create({
    model: MODEL,
    max_tokens: 500,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: buffer.toString('base64') },
          },
          {
            type: 'text',
            text:
              'This is a photo of one item from a personal wardrobe (clothes, jewelry or shoes).' +
              (categoryHint ? ` The owner filed it under "${categoryHint}".` : '') +
              ' Reply with JSON only, no other text, in exactly this shape:\n' +
              '{"category":"clothes|jewelry|shoes","name":"short name like \\"Navy wool blazer\\"",' +
              '"description":"1-2 sentences: type, material, fit, notable details",' +
              '"colors":"comma-separated colors","style":"comma-separated, e.g. casual, formal, sporty, boho",' +
              '"seasons":"comma-separated from spring, summer, autumn, winter"}',
          },
        ],
      },
    ],
  });

  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Could not read tags from model reply');
  const tags = JSON.parse(match[0]);
  if (categoryHint && CATEGORIES.includes(categoryHint)) tags.category = categoryHint;
  if (!CATEGORIES.includes(tags.category)) tags.category = 'clothes';
  return tags;
}

// One chat turn. `history` is [{role, content}] for today, ending with the new user message.
export async function chatTurn({ system, history }) {
  const messages = history.map((m) => ({ role: m.role, content: m.content }));
  const tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 2 }];

  let reply = '';
  // Server-side web search can pause a long turn; resume a few times if needed.
  for (let i = 0; i < 3; i++) {
    const res = await getClient().messages.create({
      model: MODEL,
      max_tokens: 1500,
      system,
      tools,
      messages,
    });
    reply += res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    if (res.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: res.content });
  }
  return reply.trim();
}
