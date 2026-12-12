# Aurolis — music that moves with you

**Live:** https://aurolis-flow.vercel.app · **API health:** https://aurolis-flow.vercel.app/api/health

Aurolis is a personalised, mood-driven, gesture-controlled music experience. Listeners browse a catalogue,
pick a mood to get an instant mix, like songs with a swipe, build playlists, get "Made for You"
recommendations, and theme the whole UI. The original prototype kept everything in a hard-coded
`mockData.ts` and in React state; this repository turns it into a full-stack app with a production-grade
REST API, MongoDB persistence, authentication, an admin role, tests and a one-command Vercel deployment.

> **Real playback.** The catalogue is filled with real tracks: **Jamendo** full-length Creative Commons
> tracks (when `JAMENDO_CLIENT_ID` is set) and keyless **iTunes Search API** 30-second previews (badged
> "30s preview", linked to Apple Music). See [Music sources](#music-sources--playback).

---

## Features

| Area | What you get |
| --- | --- |
| Real music | HTML5 audio player (play/pause, seek, volume, next/prev, shuffle/repeat, auto-advance, skip unplayable, lock-screen controls via Media Session); Jamendo full CC tracks + iTunes previews imported into MongoDB, mood-mapped, refreshed daily by cron; live provider fallback for searches |
| Catalogue | Songs, artists, moods and editorial playlists served from MongoDB; search, filter (genre, mood, artist), sort and paginate |
| Accounts | Register / login / profile with JWT; password change and "sign out everywhere" revoke old tokens; delete account |
| Personal library | Server-side likes (optimistic UI), listening history, personal playlists (create, rename, reorder, add/remove songs, public/private, delete) |
| Recommendations | Content-based "Made for You" picks from likes + plays, with human-readable reasons; popularity fallback for guests |
| Stats | Public catalogue stats; personal stats (likes, plays, minutes listened, top genres/artists) |
| Themes | Theme choice is saved to the user profile and follows you across devices (localStorage for guests) |
| Admin | Catalogue CRUD (songs, artists, moods, editorial playlists), user list/search, promote/demote, delete users, overview counts |
| Guests | Everything browsable without an account; guest likes last for the session |

---

## Architecture

```
frontend/          Vite + React + TypeScript SPA (react-query, framer-motion, shadcn/ui, tailwind)
  src/lib/api.ts       typed fetch client (bearer token, ApiError, 401 → auto sign-out)
  src/hooks/useMusic.ts   react-query hooks for every resource
  src/contexts/         AuthContext, PlayerContext (likes synced to API), ThemeContext (synced to profile)
backend/
  index.ts             local/single-server entry (also serves frontend/dist)
  src/app.ts           createApp() factory — shared by the server, the Vercel function and tests
  src/routes/          HTTP routing + per-route middleware (auth, validation, rate limits)
  src/middleware/      auth (JWT → DB user), Zod validate, rate limiting, central error handler
  src/controllers/     request/response orchestration
  src/services/        business logic (search, likes, history, stats, recommendations, serialisers, music sync)
  src/music/           music providers: fetch client (timeout/retry/rate limit), iTunes + Jamendo mappers, mood mapping
  scripts/importMusic.ts  `npm run import:music` — bulk import into any MongoDB
  src/models/          Mongoose schemas + indexes
  src/validation/      Zod schemas for body / params / query
  src/database/        cached serverless-safe connection, idempotent seeding, seed data
  tests/               vitest + supertest + mongodb-memory-server
api/index.ts       Vercel serverless function → createApp()
vercel.json        build + rewrites (/api/* → function, everything else → SPA)
```

**Request flow:** route → `validate(zod)` → `authenticate` / `optionalAuth` / `requireAdmin` → controller → service → model.
Errors are thrown as `HttpError` (or Zod/Mongoose errors) and converted by one error handler into
`{ "error": string, "details"?: [...] }` with the right status code.

### Backend principles applied

- **Layered design** with a single `createApp()` factory (no side effects on import; DB connection is lazy and cached).
- **Validation everywhere:** strict Zod schemas on body, params and query (unknown keys rejected on writes, numbers coerced and bounded).
- **Auth:** bcrypt (12 rounds) password hashes; HS256 JWT carrying only `sub` + token version. Every request reloads the user from the DB, so role changes, deletions, password changes and "sign out everywhere" take effect immediately. Timing-safe login (dummy hash for unknown emails), identical 401 for wrong email/password.
- **Authorisation:** admin role from the DB; owner checks on playlists; private playlists of other users return 404 (no existence leak); last-admin and self-demotion guards.
- **Security middleware:** helmet, CORS (same-origin by default in production, allow-list via `CORS_ORIGIN`), `x-powered-by` off, 100 kB body limit, rate limiting (global, auth brute-force, writes; disabled under test), regex input escaped, CSS gradient inputs allow-listed (blocks `url()`/`expression()` injection into inline styles).
- **Config:** env parsed with Zod; production fails fast without `MONGODB_URI` or with a missing/weak/short `JWT_SECRET`.
- **Data:** indexes on lookup/sort fields, unique compound index for likes, `$addToSet`/`$pull` for race-free playlist edits, cascading clean-up when songs/users/moods are deleted, no N+1 queries (artist names and song counts are batch-loaded/aggregated).
- **Serverless-safe:** cached connection promise (connect + seed awaited once per warm instance), `/api/health` connects first and reports real DB status, no runtime disk writes, ESM imports with explicit `.js` extensions.
- **Seeding:** idempotent and non-destructive — moods when empty; admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` when no admin exists; demo catalogue + demo listener only when `SEED_DEMO_DATA` is on **and** the songs collection is empty.

---

## Task checklist

### Done
- [x] Read the whole prototype frontend and mapped every piece of mocked/hard-coded data and local state (songs, artists, moods, playlists, likes, theme, stats, "reasons")
- [x] Restructured into `frontend/` + `backend/` + `api/` with separate TypeScript configs (backend config is not swallowed by the Vite app config)
- [x] Designed the data model: User, Artist, Song, Mood, Playlist (editorial + user-owned), Like, Play
- [x] Auth: register, login, me, update profile/theme, change password, sign out everywhere, delete account
- [x] Full CRUD: songs, artists, moods (admin); playlists (owner/admin) incl. add/remove songs
- [x] Likes, listening history, personal stats, catalogue stats, recommendations
- [x] Admin: overview, list/search users, change role, delete user (with data clean-up)
- [x] Zod validation on body/params/query; central JSON error handler with correct status codes (400/401/403/404/409/413/503/500)
- [x] helmet, CORS, rate limiting, body size limits, env validation with production fail-fast
- [x] Serverless-safe cached MongoDB connection; idempotent non-destructive seeding of the original demo data
- [x] Frontend wired to the API via a typed client + react-query (mock data removed); loading skeletons, error + retry states
- [x] New sign-in / sign-up page, account section in the sidebar, playlist creation dialog, "add to playlist" menu, password change + sign-out-everywhere on Profile
- [x] Vite dev proxy `/api` → local backend; `npm run dev` runs both
- [x] 155 automated tests (backend integration + unit, frontend unit + component) — all passing
- [x] `typecheck`, `lint` (0 errors), `build` all clean; vendor chunks split (no >500 kB bundle warning)
- [x] Verified the compiled backend imports as native ESM before deploying
- [x] Deployed to Vercel with environment variables, GitHub repo connected for auto-deploys, live smoke tests passing
- [x] Bugs fixed along the way (see below)
- [x] Real music: provider abstraction (`jamendo`, `itunes`) with timeout/retry/backoff/rate-limited fetch client and fixture-tested mappers
- [x] Song/Artist models extended (source, externalId unique per source, audioUrl, previewOnly, artwork, tags, licence, externalUrl, popularity)
- [x] Mood mapping to Jamendo fuzzytags and iTunes search terms; two new moods (Melancholic, Party); editorial mood playlists re-pointed at real tracks
- [x] Idempotent import/sync (`npm run import:music`), daily Vercel cron (`/api/cron/sync`, `CRON_SECRET`), admin manual sync, live search fallback
- [x] Production imported with 1,068 iTunes preview tracks across all moods + 12 popular artists
- [x] Frontend plays real audio through one `HTMLAudioElement` (progress, seek, volume, auto-advance, error skip, Media Session), artwork, "30s preview"/"Full track" badges, licence/attribution links
- [ ] **Add `JAMENDO_CLIENT_ID`** to switch to full-length tracks (see [Enable Jamendo](#enable-jamendo-full-tracks))

### Bugs fixed
- [x] Express 5 SPA fallback `"/*splat"` did not match `/` → single-server mode returned 404 for the home page (now `"/{*splat}"`, with a regression test)
- [x] Gradient validator accepted nested `url(...)` inside `linear-gradient(...)` (caught by a unit test, regex tightened)
- [x] `ThemeContext` trusted any string from localStorage (invalid value broke the active theme); `localStorage` access now guarded
- [x] Floating mini player fell back to a hard-coded first song for "Up Next"; now hidden when the queue is exhausted
- [x] Player auto-advance used a stale `nextSong` closure (hook dependency warnings); replaced by a pure, tested `advance()` transition
- [x] `playSong` didn't put the song in the queue, so skip/next did nothing for a single played song
- [x] Lint errors in generated code (`no-empty-object-type`, unused `actionTypes`, unused imports, `require()` in Tailwind config)
- [x] 404 messages on Vercel leaked the rewrite's internal `?path=` query

### Open follow-ups
- [ ] Real-time audio visualiser — the iTunes preview CDN sends no CORS headers, so Web Audio `AnalyserNode` cannot read samples; the visualiser stays decorative
- [ ] The 18 fictional demo songs remain in the DB (no audio) so existing likes/playlists keep resolving; they are hidden from listings and skipped by the player
- [ ] Admin UI in the SPA (admin features are API-only today)
- [ ] Email verification and password-reset emails (needs an SMTP provider)
- [ ] Distributed rate-limit store (e.g. Upstash Redis) — the in-memory limiter is per serverless instance
- [ ] Playlist detail page with drag-and-drop reordering (API already supports reordering via `PATCH songIds`)
- [ ] Remaining `react-refresh/only-export-components` lint warnings in shadcn/ui and context files (warnings only)

---

## Tests

| Suite | Files | Tests |
| --- | --- | --- |
| Backend integration (supertest + in-memory MongoDB): app, auth, songs, catalog (artists/moods/stats), playlists, library (likes/history/stats/recommendations), admin, seed, static hosting, music (sync idempotency, visibility, Jamendo preference, live search, cron 401, admin sync) | 10 | 108 |
| Backend unit: env validation, helpers/JWT/CORS, Zod schemas, music (fixture-based mappers, keyless Jamendo, retry/backoff/timeout, rate limiter, mood inference, sync plans) | 4 | 49 |
| Frontend: API client, formatting/validation/retry policy, player state machine, real `<audio>` player with mocked HTMLMediaElement, components & pages (MoodCard, MoodSelector, Auth) | 6 | 42 |
| **Total** | **20** | **199** |

```bash
npm test                # backend + frontend
npm run test:backend
npm run test:frontend
```

mongodb-memory-server downloads a MongoDB binary on first run (cached afterwards).

---

## Local setup

Requirements: Node 20+, and either a local MongoDB or a MongoDB Atlas URI.

```bash
npm install
cp .env.example .env        # set MONGODB_URI (and anything else you need)
npm run dev                 # API on :5000 + Vite on :8080 (proxying /api)
```

Open http://localhost:8080. With `SEED_DEMO_DATA` unset, development seeds the demo catalogue plus:

| Account | Email | Password |
| --- | --- | --- |
| Demo listener | `demo@aurolis.app` | `listen1234` |
| Dev admin (only outside production, only if `ADMIN_EMAIL`/`ADMIN_PASSWORD` are unset) | `admin@aurolis.local` | `admin12345` |

Other scripts:

| Script | Purpose |
| --- | --- |
| `npm run build` | Build the SPA into `frontend/dist` |
| `npm start` | Run the API (and serve `frontend/dist` if built) on `PORT` |
| `npm run typecheck` | `tsc` for backend/api, frontend app and Vite config |
| `npm run lint` | ESLint for frontend + backend |
| `npm test` | All test suites |
| `npm run import:music` | Import real tracks into `MONGODB_URI` (`-- --provider itunes\|jamendo`, `--max-jobs N`, `--moods calm,focus`) |

---

## Environment variables

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `MONGODB_URI` | prod | `mongodb://127.0.0.1:27017/aurolis` | MongoDB connection string |
| `JWT_SECRET` | prod (≥ 32 chars) | dev-only value | HMAC secret for JWTs |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime |
| `FRONTEND_URL` | no | `http://localhost:8080` | Public URL of the SPA |
| `CORS_ORIGIN` | no | same-origin in prod, any in dev | Comma-separated allow-list (`*` = any) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | recommended | — | Admin created on first boot if no admin exists |
| `ADMIN_USERNAME` | no | `aurolis_admin` | Username for the seeded admin |
| `SEED_DEMO_DATA` | no | `true` in dev, `false` in prod | Seed the demo catalogue + demo listener into an empty DB |
| `RATE_LIMIT_ENABLED` | no | `true` (false in tests) | Toggle rate limiting |
| `TRUST_PROXY` | no | `1` | Reverse-proxy hops (correct client IPs) |
| `LOG_LEVEL` | no | `info` | `debug` / `info` / `warn` / `error` / `silent` |
| `PORT` | no | `5000` | Local server port |
| `VITE_API_URL` | no | same origin | Only if the API is hosted on another origin |
| `JAMENDO_CLIENT_ID` | no | — | Jamendo API client id. When set, Jamendo full-length CC tracks become the primary source |
| `CRON_SECRET` | prod | — | Bearer secret for `GET /api/cron/sync` (Vercel Cron sends it automatically). Unset = endpoint always 401 |
| `GEMINI_API_KEY` | no | — | Google Gemini key for Vibe Match. Unset = `POST /api/ai/vibe` returns 503 |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Gemini model used for Vibe Match |
| `MUSIC_LIVE_SEARCH` | no | `true` (false in tests) | Ask the live provider when a search has < 5 local matches, and store the results |
| `ITUNES_COUNTRY` | no | `US` | iTunes storefront for searches |
| `IMPORT_DNS_SERVERS` | no | — | Import script only: custom DNS servers (e.g. `8.8.8.8,1.1.1.1`) if `mongodb+srv` lookups fail locally |

---

## Music sources & playback

| Source | Key | Audio | Shown as | Attribution |
| --- | --- | --- | --- | --- |
| [Jamendo API v3.0](https://developer.jamendo.com/v3.0) | `JAMENDO_CLIENT_ID` | Full-length MP3 stream, Creative Commons | "Full track" badge | CC licence link (e.g. *CC BY-NC-SA 3.0*) + "via Jamendo" link per track |
| [iTunes Search API](https://performance-partners.apple.com/search-api) | none | 30-second AAC preview | "30s preview" badge | "Provided courtesy of iTunes" + "Listen on Apple Music" link (`trackViewUrl`) |
| Demo seed | — | none | "No audio" | Hidden from listings once real tracks exist; skipped by the player |

- **Import / sync** (`backend/src/services/musicSync.service.ts`): every run walks a fixed *plan* of provider
  queries — Jamendo: popular tracks per mood via `fuzzytags` (2 × 200 per mood ≈ 1,000–2,800 tracks); iTunes:
  curated mood search terms + 12 popular artists (≈ 1,100 results). Upserts are keyed by `(source, externalId)`
  (unique index), so re-runs only refresh metadata; moods accumulate, in-app play counts and ids never change.
  After each run every editorial mood playlist is pointed at the top tracks of its mood (max 2 per artist).
- **Mood mapping** (`backend/src/music/moods.ts`): Happy, Focus, Calm, Energetic, Nostalgic, Melancholic, Party
  → Jamendo tags, iTunes terms and keywords used to infer moods from genres/tags.
- **Preference:** listings sort Jamendo (full tracks) first, then custom uploads, then iTunes previews.
- **Search fallback:** a first-page search with fewer than 5 local matches queries the primary provider once
  per term (15-minute cache), upserts the results and answers from the database.
- **Refresh:** Vercel Cron calls `GET /api/cron/sync` daily (04:17 UTC). Each call runs as many queries as fit in
  ~40 s (iTunes is rate-limited to one request per ~3 s) and stores a cursor, so the whole plan is refreshed
  over a few days. Admins can trigger `POST /api/admin/sync` manually.
- **Player:** one `HTMLAudioElement` in `PlayerContext`. Transitions run synchronously in click handlers so
  mobile browsers allow playback; `ended` auto-advances via the queue logic (shuffle/repeat), `error` skips the
  track (stops after 5 consecutive failures), autoplay blocks fall back to the paused state, and the Media
  Session API provides lock-screen controls. The visualiser is decorative because the iTunes audio CDN does
  not send CORS headers (required for Web Audio analysis).
- **CSP:** no Content-Security-Policy is set for the SPA (helmet's CSP is disabled for the JSON API and Vercel
  serves the static app without one), so audio (`audio-ssl.itunes.apple.com`, `*.storage.jamendo.com`) and
  artwork (`*.mzstatic.com`, `usercontent.jamendo.com`) load freely. If you add a CSP, allow those hosts in
  `media-src` and `img-src`.

### Enable Jamendo (full tracks)

1. Register at <https://devportal.jamendo.com>, create an application and copy its **Client ID**.
2. In the project folder: `npx vercel env add JAMENDO_CLIENT_ID production` and paste the id.
3. Redeploy so the function picks it up: `npx vercel deploy --prod` (or push to `main`).
4. Fill the catalogue now instead of waiting for the cron:
   - locally against the production DB: `MONGODB_URI=<prod uri> JAMENDO_CLIENT_ID=<id> npm run import:music`
     (add `IMPORT_DNS_SERVERS=8.8.8.8,1.1.1.1` if `mongodb+srv` DNS fails), **or**
   - as an admin: `POST /api/admin/sync` with `{"provider":"jamendo","maxJobs":14}` (repeat until `cursor` returns to 0).
5. Jamendo tracks are then listed first and the daily cron syncs Jamendo. Existing iTunes previews stay as extra
   catalogue (remove them with a Mongo query on `source: "itunes"` if you want only full tracks).

### Licensing notes

- Jamendo tracks are licensed by their artists under Creative Commons; the licence URL is stored per track and
  linked in the player. Jamendo's API terms allow non-commercial use with a free key; commercial use needs a
  Jamendo licence. Respect each licence's NC/ND/SA terms.
- iTunes previews may only be used to promote the full track: the UI labels them as previews, credits iTunes and
  links every track to its Apple Music page. Do not download or cache preview audio.

## Deploying to Vercel

1. `npx vercel link --project aurolis` (already linked; the GitHub repo is connected so pushes to `main` auto-deploy).
2. Set production env vars: `MONGODB_URI`, `JWT_SECRET` (random, ≥ 32 chars), `FRONTEND_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CRON_SECRET` (random), optionally `JAMENDO_CLIENT_ID`, `SEED_DEMO_DATA=true` (for demo content).
3. `npx vercel deploy --prod`.

`vercel.json` builds the SPA (`npm run build` → `frontend/dist`), runs `api/index.ts` as a Node function and rewrites
`/api/*` to it and every other path to `index.html` (SPA deep links). The backend runs as native ESM on Vercel, so all
relative imports in `backend/` and `api/` use explicit `.js` extensions.

Alternative: any Node host — `npm run build && npm start` serves both the API and the SPA from one process.

---

## API reference

Base path `/api`. Auth: `Authorization: Bearer <token>`. Errors: `{ "error": "message", "details"?: [{ path, message }] }`.
🔓 public · 👤 signed-in · 🛡️ admin · (👤) optional auth changes the result.

### Health
| Method | Path | | Notes |
| --- | --- | --- | --- |
| GET | `/health`, `/api/health` | 🔓 | 200 `{status:"ok", db:"connected"}` or 503 |

### Auth
| Method | Path | | Body / notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | 🔓 | `{username, email, password}` → 201 `{token, user}`; 409 duplicate |
| POST | `/auth/login` | 🔓 | `{email, password}` → `{token, user}`; 401 invalid |
| GET | `/auth/me` | 👤 | current user |
| PATCH | `/auth/me` | 👤 | `{username?, theme?}` |
| DELETE | `/auth/me` | 👤 | delete account + personal data (409 for the last admin) |
| POST | `/auth/change-password` | 👤 | `{currentPassword, newPassword}` → new token; old tokens revoked |
| POST | `/auth/logout-all` | 👤 | 204; revokes all tokens |

### Catalogue
| Method | Path | | Notes |
| --- | --- | --- | --- |
| GET | `/songs` | 🔓 | `q, genre, mood, artistId, sort=popular\|newest\|title\|duration, page, limit≤100` → `{items,total,page,limit}` |
| GET | `/songs/:id` | 🔓 | |
| POST | `/songs/:id/play` | 🔓 (👤) | increments plays; records history when signed in |
| POST / PATCH / DELETE | `/songs`, `/songs/:id` | 🛡️ | delete cascades to playlists, likes, history |
| GET | `/artists`, `/artists/:id` | 🔓 | detail includes songs |
| POST / PATCH / DELETE | `/artists`, `/artists/:id` | 🛡️ | 409 when deleting an artist that still has songs |
| GET | `/moods`, `/moods/:id` | 🔓 | detail includes songs |
| POST / PATCH / DELETE | `/moods`, `/moods/:id` | 🛡️ | delete untags songs |
| GET | `/stats` | 🔓 | catalogue totals + genre breakdown + tracks per source + provider status |

### Playlists
| Method | Path | | Notes |
| --- | --- | --- | --- |
| GET | `/playlists?scope=all\|mine\|editorial` | 🔓 (👤) | editorial + your own |
| GET | `/playlists/:id` | 🔓 (👤) | with songs; private playlists of others → 404 |
| POST | `/playlists` | 👤 | `{name, description?, songIds?, isPublic?}`; admins may add `editorial, type, mood` |
| PATCH | `/playlists/:id` | 👤 owner/🛡️ | `{name?, description?, coverGradient?, songIds?, isPublic?}` |
| DELETE | `/playlists/:id` | 👤 owner/🛡️ | |
| POST | `/playlists/:id/songs` | 👤 owner/🛡️ | `{songId}` (idempotent) |
| DELETE | `/playlists/:id/songs/:songId` | 👤 owner/🛡️ | |

### Personal library
| Method | Path | | Notes |
| --- | --- | --- | --- |
| GET | `/me/likes` | 👤 | `{songIds, songs}` newest first |
| PUT | `/me/likes/:songId` | 👤 | 201 new / 200 already liked |
| DELETE | `/me/likes/:songId` | 👤 | 204 (idempotent) |
| GET | `/me/history?limit` | 👤 | distinct recently played songs |
| GET | `/me/stats` | 👤 | likes, plays, minutes, playlists, top genres/artists |
| GET | `/recommendations?limit` | 🔓 (👤) | songs with a `reason` |

### Admin
| Method | Path | | Notes |
| --- | --- | --- | --- |
| GET | `/admin/overview` | 🛡️ | collection counts |
| GET | `/admin/users?q&page&limit` | 🛡️ | search by username/email |
| PATCH | `/admin/users/:id/role` | 🛡️ | `{role: "user"\|"admin"}`; no self-change, keeps ≥ 1 admin |
| DELETE | `/admin/users/:id` | 🛡️ | removes the user's likes, history and playlists |
| GET | `/admin/sync` | 🛡️ | provider status, tracks per source, last cron runs |
| POST | `/admin/sync` | 🛡️ | `{provider?: "auto"\|"itunes"\|"jamendo", maxJobs?: 1-30, moods?: string[]}` → sync summary; 400 if Jamendo is not configured |

### Cron
| Method | Path | | Notes |
| --- | --- | --- | --- |
| GET | `/cron/sync` | `Authorization: Bearer $CRON_SECRET` | incremental music sync (daily via `vercel.json` `crons`); 401 otherwise |

### AI
| Method | Path | | Notes |
| --- | --- | --- | --- |
| POST | `/ai/vibe` | — | `{text?: string ≤300, image?: base64 ≤3 MB, mimeType?: "image/jpeg"\|"image/png"\|"image/webp"}` (at least one of text/image) → `{vibe, songs}`. Gemini maps the input to weighted Aurolis moods, energy, catalogue genres, keywords and a 3-colour palette (`services/vibe.service.ts` → `readVibe`, output sanitised by `sanitizeVibe`). A deterministic ranker (`scoreSongs`: mood weight, energy fit, genre, keywords, popularity; max 2 songs per artist) picks up to 25 tracks, each with `reasons`. Own 4 MB JSON limit; 20 requests / 15 min per IP; 503 without `GEMINI_API_KEY`; model 429 → 429 |

