# My Stylist

A small web app: upload photos of your clothes, jewelry and shoes, and chat each day with an AI stylist that suggests an outfit from what you actually own, based on your preferences, today's weather and current fashion trends.

## How it works

- **Wardrobe**: each photo is analyzed by Claude (category, name, colors, style, seasons) and saved in a local SQLite database, so the stylist never has to ask what you own.
- **Daily chat**: every message includes your full saved wardrobe, your standing preferences, and today's weather (Open-Meteo, no key needed). Outfit items appear as photo thumbnails in the chat.
- **Trends**: the stylist can use Claude's web search tool (limited to 2 searches per reply) to check current fashion trends.
- **Login**: one shared password (`APP_PASSWORD`).

## Run it

Requires Node 20+ and an Anthropic API key.

```bash
npm install
cp .env.example .env.local   # then fill in ANTHROPIC_API_KEY, APP_PASSWORD, SESSION_SECRET
npm run dev                  # http://localhost:3000
```

Data lives in `./data` (`wardrobe.db` and `uploads/`). Back that folder up.

## Deploying

Use a host with a persistent disk (a small VPS, Fly.io or Railway with a volume), because photos and the database are stored on disk. Serverless hosts such as Vercel will not keep them. Set `COOKIE_SECURE=true` when serving over HTTPS, and set the server's `TZ` so "today" rolls over at the right local midnight.

## Notes

- Default model is `claude-sonnet-5-5`; override with `CLAUDE_MODEL`.
- If the web search tool name is rejected by your SDK or account, remove the `tools` line in `lib/claude.js`; the stylist then works without trend lookups.
- Ideas for later: outfit history ("don't repeat last week"), favorites, a calendar view, multiple users.
