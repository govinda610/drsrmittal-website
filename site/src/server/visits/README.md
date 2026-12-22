# Visits: where is Dr. Mittal, and who may see him

Public page `/visits/`, status page `/visits/status/`, private desk `/visits/desk/` (noindex).

## Architecture
- `router.ts` is the single entry point: `handle(Request, env) -> Response`. It knows nothing about Cloudflare or Node.
- `public.ts` / `desk.ts` hold the logic. They use only the small `Db` interface in `db.ts` (`all`, `first`, `run`).
- Cloudflare: `functions/api/visits/[[path]].ts` wraps a D1 binding (`d1Db`). Local: `scripts/dev-api.mjs` wraps `node:sqlite` (`nodeSqliteDb`) on port 8788; Astro proxies `/api` to it (`astro.config.mjs`).
- `notifier.ts`: `Notifier.send({to: 'doctor'|'patient', name, phone, email?, kind, text})`. The main channel is `log` (default; file `.data/notifier.log` locally, console on Cloudflare), `telegram` (when `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set; all messages go to the family chat) or `whatsapp` (stub, throws; falls back to the log). On top of that, a patient message with an `email` is also emailed when an email provider key is set (`email.ts`). A failing adapter never fails the request; failures are logged as `kind:delivery-failed` / `kind:email-failed`. Every message is also stored in the `messages` table (the outbox, which has the email too).
- `email.ts`: HTTP email API (no SMTP, so it runs on Workers). `RESEND_API_KEY` uses Resend, `BREVO_API_KEY` uses Brevo. No key: nothing is emailed, the log line still carries the address and the text. Wording is plain English in `desk.ts` / `public.ts` and `emailBody`/`SUBJECTS` in `email.ts` (Hindi can be added next to them later).
- `config.ts`: Saket Hospital text and contact, `hours`, default places per day (`dayCaps`), reminder lead time, rate limits.
- Data: `db/schema.sql` (pre-launch schema; delete an old local DB with `--fresh`), `db/seed.sql` (sample stays, local only).

## How his Ajmer stays are modelled
- A **stay** (`stays`: arrive to leave, usually 1-2 weeks, about monthly) has one **day row** per date in `visits`, each with a `cap` (patients he will see). Requests attach to a day.
- Default caps taper over the stay: `CONFIG.dayCaps = [6,6,5,5,4,4,3]`, the last value repeats. The desk changes any day with + / - (`POST desk/day/ID/cap`).
- The public page gets `left` (places left) per day. A full day shows as "full" on the calendar and cannot be booked (the API also refuses with 409).
- The desk can add, extend (+1 day), shorten (-1 day; booked patients on removed days must be confirmed and are told), confirm, postpone and cancel a stay as a whole.
- Postponing tells everyone booked. With a new date the desk chooses: move their requests to the same day of the new stay (default; they go back to "requested" so he picks a time again), or close them so they ask again. With no new date, requests stay and everyone is told "date not fixed yet".

## Saket Hospital (Jaipur) hours
Searched 2026-12-13: sakethospital.in lists OPD hours for other doctors but has no page for Dr. S.R. Mittal (`/our-doctors/`, `/doctors/`), so his hours are NOT shown (`CONFIG.jaipur.hours = null`). The page shows the hospital's own phone and address from its official contact page (https://www.sakethospital.in/contact/) with "check with the hospital before you go". Dr. Mittal's own phone is never shown. When hours are known, set `hours` in `config.ts` and the page shows them with the same advice.

## Rules the code enforces
- Phone numbers and emails are stored, never returned by public endpoints, and the status answer leaves out the reason too. Status lookup needs only the code.
- Codes are 6 characters from a 31-symbol alphabet (no 0/O/1/I/L), shown as `K7P-4QX`; 887 million possibilities. The status page URL takes `?code=K7P4QX`. The browser remembers codes in localStorage (`visits.mine`), so the family never retypes them.
- Guessing is limited: wrong lookups count, 20 per IP and 300 in total per 10 minutes, then 429. With about a thousand live codes, an attacker gets well under one hit per million guesses and may make only 300 per 10 minutes, so a code cannot realistically be found by guessing (the data behind a code is just a first name, a status and a time).
- Public POSTs: 12 per IP per 10 minutes (`rate_limits` table); desk login 8. Honeypot field `website`. Inputs trimmed, `<>` and control characters removed, lengths capped, JSON only, body max 8 KB.
- Desk: passcode compared by hashing both sides and XOR-ing (constant time). Session cookie `desk` = expiry + HMAC, HttpOnly, SameSite=Strict, Path=/api/visits, 12 hours, Secure on https.
- The Ajmer address and his phone number are never in the code or pages.

## Environment variables
| Name | Purpose |
|---|---|
| `DESK_PASSCODE` | Desk login (required for the desk; local default `dev-passcode`) |
| `DESK_API_TOKEN` | Optional bearer token for the phone agent |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Enable the Telegram notifier (all messages go to that chat; patient ones are prefixed "To patient NAME PHONE:") |
| `NOTIFIER` | Force `log`, `telegram` or `whatsapp` |
| `RESEND_API_KEY` or `BREVO_API_KEY` | Turn on patient emails (Resend wins if both are set) |
| `EMAIL_FROM` | Sender, e.g. `Dr. Mittal's office <visits@drsrmittal.com>`; the domain must be verified at the provider (required for Brevo; Resend falls back to its test sender) |
| `EMAIL_REPLY_TO` | Optional reply-to address (a family inbox) |

Emails sent automatically (only when the patient gave an email): request received, confirmed, a suggested new time, declined, postponed, stay cancelled, reminder one day before, reply to a question, and "he will be in Ajmer" for the notify list. Patients with only a phone are served through the log/Telegram/outbox as before.

## Local run
```
cd site
node scripts/dev-api.mjs --seed --fresh     # API on :8788, data in .data/
npm run dev                                 # site on :4321, /api proxied
~/datascience-setup/web-search-mcp/.venv/bin/python scripts/visits-e2e.py   # Playwright check (WebKit + Chrome, phone + desktop)
node scripts/visits-email-test.mjs                                          # email adapter, fake fetch
```

## Deploy (Cloudflare Pages + D1)
1. `npx wrangler d1 create dada-visits` and copy the database id.
2. Add to `site/wrangler.toml` (create it): `name = "drsrmittal"`, `pages_build_output_dir = "dist"`, and
   `[[d1_databases]] binding = "DB" database_name = "dada-visits" database_id = "<id>"`.
3. Migrate: `npx wrangler d1 execute dada-visits --remote --file db/schema.sql`. Do not run `seed.sql`.
4. Secrets: `npx wrangler pages secret put DESK_PASSCODE` (and `DESK_API_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` as needed).
5. `npm run build`, then `npx wrangler pages deploy dist`. Functions in `functions/` are bundled automatically.
6. Add a rate-limit/WAF rule for `/api/visits/*` in Cloudflare as a second layer.
Wrangler is not a dependency of this repo; check the exact version is not reported compromised before installing (use `--ignore-scripts`).

## How the phone agent calls the desk API
Send `Authorization: Bearer $DESK_API_TOKEN` (or log in to get the cookie). All bodies are JSON with `content-type: application/json`.
| Call | Use |
|---|---|
| `GET /api/visits/desk/state` | today, tomorrow, pending requests, questions, stays with their days (cap, booked) |
| `GET /api/visits/desk/outbox?since=ID` | messages waiting to be relayed (id, to_role, name, phone, kind, body) |
| `POST /api/visits/desk/request/ID/confirm` `{time:"11:00", date?, note?}` | confirm |
| `POST /api/visits/desk/request/ID/suggest` `{time, date?, note?}` | suggest another time |
| `POST /api/visits/desk/request/ID/decline` `{note?}` | decline |
| `POST /api/visits/desk/inquiry/ID/reply` `{text}` | answer a question |
| `POST /api/visits/desk/stay` `{arrive, leave?, status?, note?}` | add a stay (days and default caps are created; "tell me" subscribers are told) |
| `POST /api/visits/desk/stay/ID/confirm` | mark the stay confirmed |
| `POST /api/visits/desk/stay/ID/extend` `{days?:1}` / `.../shorten` `{days?:1, force?}` | change the last day. Shortening past booked days needs `force:true`; those patients are told |
| `POST /api/visits/desk/stay/ID/postpone` `{newArrive?, note?, moveRequests?:true}` | move the whole stay and tell everyone booked |
| `POST /api/visits/desk/stay/ID/cancel` `{note?}` | cancel and tell everyone booked |
| `POST /api/visits/desk/day/ID/cap` `{delta}` or `{cap}` | places for one day (0 to 20) |
| `POST /api/visits/desk/remind` `{days?:1}` | next-day agenda for him plus a reminder per confirmed patient (email too); idempotent, call once a day |

## Daily reminder on Cloudflare (Workers Cron Trigger)
Pages Functions cannot run on a schedule, so a tiny separate Worker calls the endpoint. Files are in `cron-worker/` (`worker.js`, `wrangler.toml`):
1. In the Pages project set a secret `DESK_API_TOKEN` (any long random string).
2. `cd src/server/visits/cron-worker`, set `SITE_URL` in `wrangler.toml`, then `npx wrangler secret put DESK_API_TOKEN` (same value) and `npx wrangler deploy`.
3. The cron `30 13 * * *` (UTC) runs at 7:00 pm India time and POSTs `{days:1}` with `Authorization: Bearer <token>`. Look at the Worker's logs the first evening; a non-200 is thrown so it shows as a failed run.
4. Test by hand: `curl -X POST https://drsrmittal.com/api/visits/desk/remind -H "authorization: Bearer $DESK_API_TOKEN" -H "content-type: application/json" -d '{"days":1}'`.
Calling it twice is harmless: each patient is reminded once.


## Family decisions (13 Dec 2026)
- Postponing a stay keeps each patient on the same day of the stay (day 2 stays day 2).
- Shortening a stay: patients on the removed days are told and invited to ask for another day (no automatic move).
- "Tell me when he is next in Ajmer" gives no code: `POST notify-me` returns `{ ok: true }`; we simply message them when a stay is announced.
