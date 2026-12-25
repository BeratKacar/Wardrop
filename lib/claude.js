import Anthropic from '@anthropic-ai/sdk';
import { LANGUAGES } from './i18n';

export const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';

let client;
function getClient() {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY
  return client;
}

const CATEGORIES = ['clothes', 'jewelry', 'shoes'];

// Look at one photo and describe the item so the stylist can remember it.
export async function tagImage(buffer, mediaType, categoryHint, language = 'en') {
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
              '"seasons":"comma-separated from spring, summer, autumn, winter"}' +
              `\nWrite the name in ${LANGUAGES[language]}. Keep the category value exactly as listed.`,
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

const OUTFIT_TOOL = {
  name: 'show_outfit',
  description:
    'Show her a complete outfit. The app displays the photos of the chosen items. ' +
    'Call this for the first suggestion of the day and again whenever the outfit changes.',
  input_schema: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'A name for the whole look, 2 to 6 words' },
      items: {
        type: 'array',
        items: { type: 'integer' },
        description: 'Wardrobe IDs of every piece in the outfit, main pieces first',
      },
      note: {
        type: 'string',
        description:
          'One sentence, at most 25 words, on why the look as a whole suits today. Never go through the items one by one.',
      },
      missing: {
        type: 'string',
        description:
          'Essential pieces the outfit needs but her wardrobe lacks, as a short list such as "trousers, shoes". Empty if nothing is missing.',
      },
    },
    required: ['title', 'items', 'note'],
  },
};

const FIRST_REQUEST = "Suggest today's outfit from my wardrobe.";

// Stored rows -> API messages. Past outfits are replayed as the tool calls they were,
// so the model knows what she is looking at when she asks for a change.
function toApiMessages(history) {
  const out = [];
  let openTool = null;
  if (history[0]?.role !== 'user') out.push({ role: 'user', content: FIRST_REQUEST });
  for (const m of history) {
    if (m.role === 'user') {
      const content = [{ type: 'text', text: m.content }];
      if (openTool) {
        content.unshift({ type: 'tool_result', tool_use_id: openTool, content: 'Shown to her.' });
      }
      out.push({ role: 'user', content });
      openTool = null;
    } else if (m.outfit) {
      openTool = `toolu_outfit_${m.id}`;
      const { title, items, missing } = m.outfit;
      out.push({
        role: 'assistant',
        content: [
          { type: 'tool_use', id: openTool, name: OUTFIT_TOOL.name, input: { title, items, note: m.content, missing } },
        ],
      });
    } else {
      out.push({ role: 'assistant', content: m.content });
    }
  }
  return out;
}

// One stylist turn. `history` is today's rows: [] for the first suggestion, otherwise
// ending with her new message. Returns { text, outfit } where outfit is null if she only
// got an answer and the outfit stays as it is.
export async function stylistTurn({ system, history, validIds }) {
  const first = history.length === 0;
  const messages = toApiMessages(history);
  const tools = [OUTFIT_TOOL];
  // The first suggestion skips web search so it appears quickly.
  if (!first) tools.push({ type: 'web_search_20250305', name: 'web_search', max_uses: 2 });

  let text = '';
  // Extra rounds: web search can pause a long turn, and an outfit may need correcting.
  for (let i = 0; i < 4; i++) {
    const res = await getClient().messages.create({
      model: MODEL,
      max_tokens: 3000,
      system,
      tools,
      messages,
    });
    const call = res.content.find((b) => b.type === 'tool_use' && b.name === OUTFIT_TOOL.name);
    if (call) {
      const { title, items, note, missing } = call.input || {};
      const ids = [...new Set((Array.isArray(items) ? items : []).map(Number))].filter((id) => validIds.has(id));
      if (ids.length) {
        return {
          text: String(note || '').trim(),
          outfit: {
            title: String(title || "Today's outfit").trim(),
            items: ids,
            missing: String(missing || '').trim(),
          },
        };
      }
      messages.push({ role: 'assistant', content: res.content });
      messages.push({
        role: 'user',
        content: res.content
          .filter((b) => b.type === 'tool_use')
          .map((b) => ({
            type: 'tool_result',
            tool_use_id: b.id,
            is_error: true,
            content: 'None of those IDs are in the wardrobe. Use only IDs from the wardrobe list.',
          })),
      });
      continue;
    }

    text += res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    if (res.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: res.content });
      continue;
    }
    if (!first) break;
    // The first turn must produce an outfit, not a question.
    messages.push({ role: 'assistant', content: text.trim() || '(no outfit yet)' });
    messages.push({ role: 'user', content: 'Please pick the outfit now with show_outfit.' });
    text = '';
  }
  return { text: text.trim(), outfit: null };
}
