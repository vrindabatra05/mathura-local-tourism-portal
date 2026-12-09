# Test Results

Run with `npm test`. Executed on 2026-12-09 against an in-memory database seeded with the 12 places: **16 / 16 passed**.

| # | Required test | Result | Notes |
|---|---|---|---|
| 1 | Filter Heritage + selected area returns only matching places | PASS | Vrindavan + Heritage returned 2 places, all matching; Heritage has >= 5 places across >= 3 areas; empty result handled |
| 2 | Logged-in user saves a place and it appears in My Visit List | PASS | Saving twice is harmless; `saved` flag true on Discover |
| 3 | User removes a place and it disappears | PASS | Row deleted; list count 0 |
| 4 | Place Details shows description, access note, source link, checked date | PASS | Unknown id returns 404 |
| 5 | Valid suggestion is submitted with status "pending" | PASS | Client-sent `status: approved` ignored; name trimmed |
| 6 | Invalid suggestion (short name or note) is blocked | PASS | 400 with field errors for name and note |

## Extra checks (all PASS)
- Duplicate suggestion (case-insensitive) rejected (409); 6th suggestion in a day rejected (429).
- One user cannot see another user's saved places or suggestions; a normal user cannot use `?all=1`.
- Logged-out users get 401 on saved/suggestions routes; browsing places stays public.
- Only admin can add places or change suggestion status (403 for normal users); invalid `source_url` rejected.
- Signup validation, duplicate email (409), wrong password (401), invalid token (401).
- AI mock returns 3-4 ordered places with `mode: "mock"`; invalid input rejected.
- SQL-injection style filter input returns nothing harmful; malformed JSON returns a clean 400.
- Seed run twice: still 12 rows.

## Still to do after you connect the front end
Repeat tests 1-6 in the browser on the deployed site and note the results here. Automated tests cover the API; they don't cover the UI.
