# ModRadar

An AI moderation copilot for Discord, powered by the FanBase MCP. ModRadar retrieves real channel activity, filters a recent human-message window, surfaces explainable moderation and community signals, and records moderator decisions without autonomously enforcing punishment.

## What works

- FanBase OAuth with PKCE and dynamic client registration
- Discord server and channel discovery
- Manual and scheduled scans via FanBase `lookup_socials`
- 48-hour filtering and bot-noise exclusion
- Safety, support, conflict, question, product-intent and positive-signal classification
- Theme clustering, known-fan context and source-message links
- Moderator review decisions stored in Postgres
- Railway-ready web and cron services

## Local setup

1. Copy `.env.example` to `.env.local` and fill the values.
2. Create a Postgres database.
3. Run `npm install` and `npm run dev`.
4. Open the site and connect a FanBase organization with a Discord Bot integration.

Tables are created automatically on first use.

## Railway deployment

1. Push this repository to GitHub and create a Railway project from it.
2. Add Railway Postgres.
3. Set `DATABASE_URL`, `MODRADAR_SECRET`, `CRON_SECRET`, and `MODRADAR_INTERNAL_URL` on the web service.
4. Generate a public domain for the web service and use it as `MODRADAR_INTERNAL_URL`.
5. Create a second service from the same repository. Set its start command to `npm run cron`.
6. Give the cron service the same four variables and set its Cron Schedule to `*/30 * * * *`.

Railway evaluates cron schedules in UTC. The job scans all connected workspaces, stores fresh snapshots, and exits. Railway skips a scheduled run if the previous one is still active.

## Safety boundary

ModRadar does not delete messages, warn, timeout, ban, or change roles. Those enforcement operations belong behind a separately permissioned Discord bot and must follow an explicit moderator decision.
