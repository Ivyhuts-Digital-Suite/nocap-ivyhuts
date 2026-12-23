# IVY HUTS Daily Edition

A private web app for the IvyHuts team. Each day it pulls news from the Guardian Open Platform, checks and scores the stories against the company SOP, shows them as a digital newspaper, and drafts LinkedIn post packages for the strongest ones. People review, approve and download. **The app never posts to LinkedIn.** A person posts manually and pastes the live link back.

Built with Next.js 16 (App Router), React 19, TypeScript, Drizzle ORM with libSQL (a SQLite file locally, Turso in production), and the Anthropic SDK.

## Posting on LinkedIn

Menu → **LinkedIn posts** (or the **Download LinkedIn post** button). For each story in today's edition: download the newspaper-style image (1080 × 1350), copy the caption, and post both yourself. The picture is a CC0 photo chosen by topic (two per topic, in `assets/post-photos/`, sources in `credits.json`) and labelled **Illustrative photo**, since it does not show the story itself. You can use your own photo instead. Guardian photos are never used. Without a written draft the caption states only the headline, publisher, date and link. The app never posts.

## Login

**Off by default** on your own computer. The app then listens on `127.0.0.1` and answers only `localhost`; everyone using it acts as admin. Set `REQUIRE_LOGIN=true` before sharing or deploying it (it is on automatically on Vercel). With login off, the approval roles below are not enforced.

## What works without any keys

| You have | What you get |
|---|---|
| Nothing | Demo edition of 16 fictional stories, clearly labelled. Never stored. Login, review desk and downloads still work. |
| `GUARDIAN_API_KEY` | Live Guardian edition, stored daily, searchable archive. Each story offers an empty caption template. No analysis or drafted words. |
| plus `ANTHROPIC_API_KEY` | Verification, SOP scoring (threshold 7/10), selection of up to 5 stories, drafted post packages, linted. |

## Quick start (local)

```bash
npm install
cp .env.example .env.local      # then edit; never commit it
npm run dev                     # http://localhost:3000
```

Set in `.env.local`: `AUTH_SECRET` (16+ random characters), and for the first admin `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (10+ characters). The admin is created on the first login attempt; remove the two seed variables afterwards. Migrations run automatically.

More people: `USER_PASSWORD='…' npm run user:add -- email@company.com "Name" editor`

Roles, lowest to highest: **writer** (edit and submit drafts, downloads), **editor** (run the edition, review, request changes, mark posted, tracker, weekly report), **approver** (approve an exact version; cannot approve a draft they wrote), **admin** (settings, company-claim switches).

Two extra roles can sit on top of these: **designer** (upload creative files; editors and above can too) and **publisher** (mark an approved draft as posted without being an editor). Add them as a fourth argument, `… "Name" writer designer,publisher`, or change an existing user with `npm run user:add -- --extra email@company.com publisher` (`none` clears).

Checks: `npm run typecheck`, `npm test`, `npm run build`.

## Environment variables

| Variable | Purpose |
|---|---|
| `AUTH_SECRET` | Signs sessions. Required in production. |
| `CRON_SECRET` | 16+ characters. Cron routes refuse to run without it. |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | `file:./data/ivyhuts.db` locally; a `libsql://…` URL and token for Turso. |
| `GUARDIAN_API_KEY`, `GUARDIAN_KEY_TYPE` | Server-side only; never sent to the browser, logs or errors. Key type `developer` shows a licence warning. |
| `GUARDIAN_CONTENT_TTL_HOURS` | How long Guardian text and images are kept (default 24; **unconfirmed**, see below). |
| `GUARDIAN_AI_PROCESSING` | `false` by default. While false, no Guardian body or trail text reaches the model. |
| `GUARDIAN_SHOW_IMAGES` | `false` by default until the image terms are confirmed. |
| `GUARDIAN_DAILY_BUDGET`, `GUARDIAN_MIN_INTERVAL_MS` | Local request budget (400/day) and spacing (1s). |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Default model `claude-opus-5-5`. Effort is set explicitly (`ANTHROPIC_EFFORT`, default `high`). |
| `ENABLE_WEB_RESEARCH` | Web search and fetch in the research step. |
| `ANTHROPIC_WEB_SEARCH_TOOL`, `ANTHROPIC_WEB_FETCH_TOOL` | Default `web_search_20260318`, `web_fetch_20260318`. |
| `AI_DAILY_CALL_LIMIT`, `AI_DAILY_COST_LIMIT_USD`, `AI_*` | Daily limits and per-story caps. See `.env.example`. Prices are estimates you can edit. |
| `EDITION_TIMEZONE` | Default `Asia/Singapore`. |
| `CHROMIUM_PATH` | Chrome, Edge or Chromium for PDF and PNG downloads. Found automatically on most machines. |

## How a daily run works

fetch (14 planned Guardian queries) → normalise, classify, de-duplicate → rank, shortlist up to 20 → verify each against primary sources (web research) → score → select up to 5 → write → build the edition. Each stage is saved; two runs cannot overlap; a run marked running for 15 minutes is treated as crashed.

- **Score (SOP add-on):** relevance 0–3, usefulness 0–2, source strength 0–2, recency 0–2, distinctiveness 0–1. Passes at 7. Below that only a high-priority official update with a recorded reason. Code caps source strength by source tier and recency by date, so the model cannot inflate them.
- **Writing** runs as a separate call, with structured output, from the saved verified notes only.
- **Lint** blocks approval on: banned words, missing source or date, a figure not in the claim list, an unlabelled forecast, an unconditional rent prediction, PBSA undefined, a disallowed company claim, a copied passage.
- **Company claims** are off for every market until an admin switches a market on in Settings. Then only the approved IVYHUTS message may appear.
- **Approval** is pinned to a hash of the exact caption, creative direction and alt text. Any later edit withdraws it.

## Pages

`/` the edition · `/edition` archive · `/review` review desk · `/review/[id]` a draft with downloads · `/tracker` · `/report` weekly report · `/settings` (admin).

Downloads: PDF, PNG, DOCX, ZIP, CSV, TXT per draft; PDF and CSV of an edition (from the archive, or the menu for today); CSV of the tracker; Markdown weekly report. They contain no Guardian article text or photos.

Draft exports carry a DRAFT watermark unless the draft is approved and unchanged since approval.

**Creative files:** PNG, JPEG or PDF up to 4 MB, with a rights confirmation. They are stored in the database. A new upload withdraws an approval, and the ZIP includes the current file.

## Deployment

### Option A: a server or VM you control (simplest, everything works)

1. Node 20+, a Chrome/Edge/Chromium install for PDF and PNG.
2. Set the environment variables above. Use a persistent disk path for `DATABASE_URL`, or Turso.
3. `npm ci && npm run build && npm start` behind HTTPS (a reverse proxy such as Caddy or nginx).
4. Schedule the cron calls with the host's cron:
   ```
   0 6 * * *   curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://YOUR-HOST/api/cron/daily
   30 6 * * 1  curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://YOUR-HOST/api/cron/weekly
   0 */6 * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://YOUR-HOST/api/cron/cleanup
   ```
   Run the server in `EDITION_TIMEZONE` or adjust the hours.

### Option B: Vercel with Turso

- Use a Turso database (`DATABASE_URL`, `DATABASE_AUTH_TOKEN`); a local SQLite file does not persist on Vercel.
- `vercel.json` schedules the three cron routes. **Vercel cron times are UTC.** The file uses `0 22 * * *` for 06:00 Singapore time, and `30 22 * * 0` for Monday 06:30. Change them for another timezone. Vercel sends `Authorization: Bearer $CRON_SECRET` when `CRON_SECRET` is set.
- A daily run does many model calls, and the route is limited to 300 seconds (`maxDuration`). Check your plan allows that. If runs time out, lower `AI_SHORTLIST`, or run Option A.
- PDF and PNG need a browser binary that Vercel functions do not have. Those two formats return a clear "no browser" message; DOCX, ZIP, CSV and TXT still work (the ZIP then omits the PDF and PNG). To enable them on Vercel you would add a serverless Chromium build and point `CHROMIUM_PATH` at it. This is untested here.

### Before first use in production

- Set `AUTH_SECRET` and `CRON_SECRET`; remove the seed-admin variables once the admin exists.
- Rate-limit counters live in memory **per instance**. With several instances or serverless they are only a soft limit; add a platform firewall or a shared store if you need a hard one.
- Back up the database. Drafts, approvals and the audit log live there.

## Not confirmed, and placeholders

**Seen on the live API** with a developer key: 500 requests a day, 60 a minute (the app uses at most 400 a day, one a second).

**Unconfirmed against the Guardian's own documents** (the builder could not read them): the content TTL (24h is a guess), attribution wording, image terms, and whether AI processing of content is allowed. Do not turn on `GUARDIAN_AI_PROCESSING` or `GUARDIAN_SHOW_IMAGES` until you have checked the Guardian's terms. A `developer` key is reported to be non-commercial; IvyHuts is a company, so confirm the terms or get a commercial key.

**Placeholders to replace:**
- The banned-word list in `lib/verify/lint.ts` (the SOP list was not supplied).
- The pre-publication checklist in `lib/review/workflow.ts` (derive from the SOP's own checklist).
- The recency bands in `lib/verify/score.ts` (3 days = 2, 14 days = 1 is an assumption).
- Logo and HUTSY artwork: none is drawn or invented. The wordmark is text. Brand colours come from the HUTSY dossier (plum `#5E3A6B`, gold `#C8960C`, rose `#B05E72`).
- Role owners, and the markets where the company message is allowed.

## Troubleshooting

- `npm test` can fail on a cold start with "Vitest failed to find the runner". Run it again; it passes on a repeat. Cause not identified.
- PDF or PNG says no browser: set `CHROMIUM_PATH`.
- Login always fails with a 503: `AUTH_SECRET` is missing.
- Cron returns 503: `CRON_SECRET` is missing or shorter than 16 characters. 401: wrong token.
