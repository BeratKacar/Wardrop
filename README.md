# My Stylist

A small web app: upload photos of your clothes, jewelry and shoes, and chat each day with an AI stylist that suggests an outfit from what you actually own, based on your preferences, today's weather and current fashion trends.

## How it works

- **Wardrobe**: each photo is analyzed by Claude (category, name, colors, style, seasons) and saved in a local SQLite database, so the stylist never has to ask what you own.
- **Today**: the first visit of the day opens with a finished outfit built from your saved wardrobe, your standing preferences and today's weather (Open-Meteo, no key needed). You then say what to change ("warmer", "I have a dinner tonight") and the outfit on screen updates. The stylist does not comment on items one by one.
- **Trends**: when you ask about trends, the stylist can use Claude's web search tool (limited to 2 searches per reply). The first suggestion never searches.
- **Languages**: English and German, chosen in Settings (texts in `lib/i18n.js`). The stylist answers in that language too.
- **Login**: one shared password (`APP_PASSWORD`).

## Run it

Requires Node 20+ and an Anthropic API key.

```bash
npm install
cp .env.example .env.local   # then fill in ANTHROPIC_API_KEY, APP_PASSWORD, SESSION_SECRET
npm run dev                  # http://localhost:3000
```

Without `DATABASE_URL`, data lives in `./data` (`wardrobe.db` and `uploads/`). Back that folder up.

## Deploying to Vercel

Vercel keeps no files between requests, so there the app stores everything, photos included, in a Neon Postgres database.

1. In the Vercel project, open **Storage** and add **Neon**. This sets `DATABASE_URL`.
2. Under **Settings > Environment Variables** add `ANTHROPIC_API_KEY`, `APP_PASSWORD` and `SESSION_SECRET`. Without a password nobody can sign in.
3. Redeploy.

Optional: `APP_TIMEZONE` (default on Vercel: `Europe/Istanbul`) decides when a new day starts.

## Notes

- Default model is `claude-sonnet-5-5`; override with `CLAUDE_MODEL`.
- If the web search tool name is rejected by your SDK or account, remove the `web_search` line in `lib/claude.js`; the stylist then works without trend lookups.
- Ideas for later: outfit history ("don't repeat last week"), favorites, a calendar view, multiple users.
