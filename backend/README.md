# Local Tourism Discovery Portal: Backend API

**Outcome:** a curated local attraction directory (Mathura) with saved visit lists and practical, source-linked details.

**Stack:** Node.js 20+ · Express · SQLite (better-sqlite3) · JWT auth (bcrypt) · helmet, CORS, rate-limit.

## Setup
```bash
npm install
cp .env.example .env      # set JWT_SECRET and ADMIN_EMAIL
npm run seed              # creates data.sqlite and loads 12 places
npm start                 # http://localhost:4000
npm test                  # 16 automated tests
```

## Seed instructions
`npm run seed` is re-runnable: it upserts on the place `name`, so running it again never creates duplicates (verified: 12 rows after two runs).
Before submission open every `source_url`, confirm it works (prefer official sources such as UP Tourism or temple/museum sites where available), then update the `checked_on` date.

## How places are stored
`places(id, name, area, category, description, access_note, source_url, checked_on)` in SQLite (`data.sqlite`).
- Every place has a mandatory `source_url` (must be http/https) and a `checked_on` date, which is what makes details "source-linked".
- Indexes exist on `area` and `category` for fast filtering. Filtering runs as SQL queries, not in the browser.
- `saved_places(user_id, place_id)` has a composite primary key, so a place cannot be saved twice.
- `suggestions(id, user_id, name, note, status)` starts as `pending`; status is never accepted from the client.

## Permissions
| Who | Places | Saved places | Suggestions |
|---|---|---|---|
| Visitor (no login) | read | none | none |
| Logged-in user | read | read / add / delete **own** only | add and read **own** only |
| Admin | add / edit / delete | own | read all, change status |

The server enforces these rules on every request (the front end is not trusted). Admin = the account that signs up with `ADMIN_EMAIL` (or `UPDATE users SET role='admin' WHERE email='...'`).

## Validation (server side)
Suggestion name 3-80 chars (trimmed), note 10-300 chars, no duplicate name per user (case-insensitive), max 5 suggestions per user per 24 h, place `source_url` must be a valid http(s) URL, email format and password >= 8 chars. Errors return `{ error, fields }` in plain language. Raw database errors are never exposed.

## AI-assisted feature
`POST /api/ai/suggest-plan` is a **labelled mock**: rule-based (category match, then grouped by area). It makes no external API call and returns `"mode": "mock"` and `"notice": "Mock AI - no live API used"`; the UI must show that badge. To use a real model later, replace only `buildPlan()` in `src/ai.js` and keep the key in `process.env.LLM_API_KEY` (server side only).

## API reference
| Method & path | Auth | Purpose |
|---|---|---|
| POST `/api/auth/signup` `{email,password}` | none | create account, returns `{token,user}` |
| POST `/api/auth/login` | none | log in, returns `{token,user}` |
| GET `/api/auth/me` | user | current user |
| GET `/api/places?area=&category=&q=` | optional | filtered list (adds `saved` flag when logged in) |
| GET `/api/places/filters` | none | areas and categories for dropdowns |
| GET `/api/places/:id` | optional | one place, 404 if missing |
| POST / PUT / DELETE `/api/places[/:id]` | admin | manage places |
| GET `/api/saved` | user | my visit list (joined with places) |
| POST / DELETE `/api/saved/:placeId` | user | save / remove (Undo = POST again) |
| GET `/api/suggestions` | user | my suggestions (`?all=1` for admin) |
| POST `/api/suggestions` `{name,note}` | user | suggest a place |
| PATCH `/api/suggestions/:id/status` | admin | approve / reject |
| POST `/api/ai/suggest-plan` `{interest,time}` | none | mock plan (interest: Heritage, Spiritual, Food, Nature; time: 2h, half day, full day) |
Send the token as `Authorization: Bearer <token>`.

## Connecting the front end
Point `api.js` at `VITE_API_URL` (e.g. `http://localhost:4000/api`) and replace the localStorage calls with the endpoints above. Store the token after login/signup and redirect to Login on any `401`.

## Deployment (Render, free tier example)
1. Push this folder to GitHub.
2. Render > New > Web Service > connect repo. Build: `npm install && npm run seed`. Start: `npm start`.
3. Environment: `JWT_SECRET` (long random), `ADMIN_EMAIL`, `CORS_ORIGIN` (your front-end URL), `NODE_ENV=production`.
4. Note: free-tier disks can reset, which wipes SQLite data; attach a persistent disk (set `DB_FILE` to its path) or re-run the seed after redeploys. Live URL: `https://<your-service>.onrender.com` (placeholder).
