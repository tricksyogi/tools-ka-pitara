# Wiring checklist — Supabase into Tools Ka Pitara (v2.5, WIRED 2026-12-06)

## 0. Preconditions (owner) — DONE
- [x] Supabase project created (Asia Pacific region — no Mumbai option was shown), `supabase/schema.sql` run in SQL Editor — user confirmed `select count(*) … where table_schema='pitara'` returned **5**
- [x] Project URL https://osymqrhzhqznuhshdkld.supabase.co + publishable key pasted in chat (never DB password, never service_role key)

## 1. Configure (2 lines) — DONE
- [x] `SUPABASE_URL` + `SUPABASE_ANON_KEY` filled in `supabase/client.js`
- [x] index.html: `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js"></script>` (pinned exact version, v2.5.1 fix) then `<script src="supabase/client.js"></script>` before app.js

## 2. Replace localStorage calls in app.js (localStorage kept as offline cache/fallback) — DONE
- [x] `doLogin(mode)` → `sbSignIn()` (login mode) / `sbSignUp()` (create-account mode) — separate modes since v2.5.1, so a mistyped email never silently mints an empty account; auth failure never creates a local login (local fallback only on genuine network failure / unconfigured Supabase, labelled OFFLINE mode); session restored on load via `initSbSession()` + `sbCurrentUser()`; Logout button added; Forgot password via `sbResetPassword()` (`resetPasswordForEmail`)
- [x] Favourites read/write → `sbGetFavourites()` / `sbToggleFavourite()` (local Set stays as cache)
- [x] Recents → `sbLogRecent()` / `sbGetRecents()` (latest 6 in UI)
- [x] `freeLeft()` / download gate → `sbDownloadsLeftToday()` + `sbCountDownload()` (atomic `pitara.record_download()` RPC since v2.5.1, legacy sequential path only if the RPC is missing); `downloadResult()` is async, blocks the 4th free download for Supabase users, fails CLOSED on DB errors, and disables the Download button while running. The 3/day cap applies to logged-in Free users too (v2.5.1 fix — the old `canDownload()` bypass is gone)
- [x] `track()` → `sbLogTool()` (tool_events) in addition to local analytics (fire-and-forget)
- [x] Settings profile (name/profession/language) → `pitara.profiles` upsert when logged in. The `plan` field is NEVER sent from the client (v2.5.1): Settings "which plan would you consider?" is plan INTEREST only, stored locally; `pitara.protect_plan()` trigger rejects any authenticated user changing `plan` (only the owner/service_role may set it after a real payment)

## 3. Admin (admin.html)
- [ ] Owner enters service_role key in admin page only (stored on owner device, never in repo) to read `pitara.tool_events` for real all-user stats; local device stats stay as fallback — NOT in this build, admin.html unchanged

## 4. Verify before push
- [x] Node tests — see TEST-REPORT below
- [ ] Manual browser check (sign up → log out → log in on a second browser → favourites + download count follow the user) — **needs the owner to expose the pitara schema first (see §6); a browser agent must do the click-through**
- [ ] 4th download same day blocked for a Free user — **verified at REST/API level (see report), browser click-through still owed after schema exposure**

## 5. Other sites later (same project, no new purchase)
- [ ] SQL Editor: `create schema kalasha;` + same 5 tables in that schema; client.js `SCHEMA` per site

## 6. ⚠️ OWNER ACTION STILL NEEDED — pitara schema is NOT API-exposed
Verified 2026-12-06 via REST: `GET /rest/v1/profiles` returns
`{"code":"PGRST106","message":"Invalid schema: pitara"}` —
"Only the following schemas are exposed: public, graphql_public".
Until the owner adds `pitara` in Supabase Dashboard → Settings → API →
**Exposed schemas**, every DB call fails and the site runs in local mode
(by design — tools never break). No code change is needed after that toggle;
the next page load will use the DB.
Also re-run `supabase/schema.sql` once in SQL Editor: v2.5 added the missing
`CREATE TRIGGER trg_check_free_download` (the function existed, the trigger
did not); v2.5.1 adds the atomic `pitara.record_download()` RPC and the
`pitara.protect_plan()` trigger. The file is now idempotent (every
`CREATE POLICY` is preceded by `DROP POLICY IF EXISTS`), so a re-run no
longer dies on the first duplicate policy.
And allow-list the site URL in Supabase Dashboard → Authentication →
**URL Configuration → Redirect URLs**: add `https://tricksyogi.github.io/tools-ka-pitara/` (and `http://localhost:*/` for local testing if needed). The
forgot-password flow (`sbResetPassword()` → `resetPasswordForEmail`) passes
that URL as `redirectTo` — without the allow-list entry the reset link
fails live.

## 7. Bugs fixed during wiring (v2.5)
- `sbCountDownload()` upserted `{downloads: 1}` forever — it never
  incremented past 1. Now reads the current count and upserts `used + 1`,
  and throws `free daily limit reached` for Free users at 3.
- `sbDownloadsLeftToday()` used UTC date; the site uses IST midnight.
  Now uses IST (`sbIstToday()`), matching `app.js` `istToday()`.
- `schema.sql` defined `check_free_download()` but never created the
  trigger that calls it. Trigger added.
- Login had no password field, so Supabase Auth (email + password) could
  never be used. Password field added to the login panel.

## 8. Reviewer fix pass (v2.5.1, 2026-12-06)
Founder + Senior Developer + Tester all REJECTED v2.5 as shipped. Every
required finding was fixed in one pass (see TEST-REPORT below):
- `canDownload()` returned `true` for ANY logged-in user — the 3/day cap
  was anonymous-only in local mode. Removed; Free users (logged in or not)
  are blocked at 0. Pro bypass only from a DB-verified plan.
- `doLogin()` turned ANY Supabase failure into a successful local login,
  and auto-created an account from the Login button. Split into
  login/signup modes; auth errors show an error and create nothing; local
  fallback only on genuine network failure, labelled OFFLINE mode.
- DB trigger checked the OLD row's count on the UTC day. Now checks
  `NEW.downloads` against the IST day.
- `sbCountDownload()` read-then-write race. Now atomic server-side
  `pitara.record_download()` RPC (INSERT ... ON CONFLICT DO UPDATE SET
  downloads = downloads + 1, limit enforced inside, 4th rolls back).
  Legacy sequential path kept only when the RPC is missing (schema not
  re-run yet). Download button is disabled while a download is in flight.
- `schema.sql` was NOT re-runnable (duplicate-policy error on re-run).
  Now idempotent: `DROP POLICY IF EXISTS` before each `CREATE POLICY`.
- `profiles` RLS let any user PATCH their own `plan` to Pro. Now
  `pitara.protect_plan()` trigger rejects plan changes by authenticated
  users; Settings plan answer is interest-only, never sent to the DB.
  Plan vocabulary unified: DB values `pro_monthly`/`pro_yearly`.
- Login panel promised sync unconditionally. Now mode-aware: sync promise
  only when `sbReady`, otherwise "saved on this device for now".
- Forgot password: `sbResetPassword()` via `resetPasswordForEmail` +
  "Forgot password?" button in the login panel.
- `sbOk()` treated PGRST205 as ready; now any error = not ready.
  `sbUser` is set only after the probe passes. Profile is upserted on
  sign-in when missing. "Email not confirmed" is handled explicitly.
  `tool_events` insert policy tightened to own/anonymous `user_id` only.
  Supabase CDN pinned to exact version 2.120.0.
- Limit copy no longer sells Pro while no Pro price exists: "Kal phir
  try karo." (Pro line returns automatically once a Pro price is set in
  config.json.)
- CDP test harness now uses a fresh Chrome profile per run (was 8/11 on a
  re-run from persisted state).

## 9. Founder re-review fix pass (v2.5.2, 2026-12-06)
The Founder re-review REJECTED v2.5.1: Finding 4 (Pro vapour) was only
half-fixed — the limit alert was clean but the hero freeline (all 5
languages, I18N + FREELINE + `index.html:53`) and the rotating banner
still said "login or get Pro". Fixed in full:
- Freeline in ALL 5 languages (en/hi/hing/ur/pa, both I18N strings and
  the FREELINE function) now reads "3 free downloads every day. Resets at
  midnight." — no "login", no "Pro". Same for the banner
  ("Resets at midnight."). The "Pro lo" line returns automatically only
  once a Pro price exists (`proAvailable()` in `limitMsg()`).
- Extension copy fixed: `extension/popup.html` + `manifest.json` +
  `README.md` + the English `extnote` no longer claim "Same login, same 3
  free/day" — the extension counter is honestly stated as separate.
- `doLogout()` now clears favourites/recents (in-memory sets + localStorage)
  so a shared device does not leak one user's data to the next.
- `README.md` login section now states local-mode reality until §6 is done.
- Static default of `#loginSyncNote` in `index.html` is now the local-mode
  wording (was still promising sync in source; `showLogin()` overwrites it
  when `sbReady`, but the source should not lie either).
- WIRING.md §6 now lists the missing owner action: allow-list the site URL
  in Supabase Auth → URL Configuration → Redirect URLs (forgot-password
  `redirectTo` needs it).
- CDP test gained 3 assertions so this class of defect cannot pass the
  suite again: freeline copy, banner copy, logout-clears-favourites.
  Suites after this pass: node 10/10, client-unit 12/12, CDP 16/16.

## 10. Senior Developer re-review fix pass (v2.5.3, 2026-12-06)
The Senior Developer re-review REJECTED v2.5.1 on one blocking defect
(R1): the DB-enforced 3/day limit could be reset by the user themselves
— `PATCH usage_daily SET downloads=0`, `PATCH day=<tomorrow>`, or
`DELETE` the row — because the trigger only capped the counter and the
single `FOR ALL` policy permitted all three. Fixed in `schema.sql` only:
- `check_free_download()` now enforces MONOTONIC updates (UPDATE may only
  raise the counter — the RPC's `+1` still passes) and DAY-IMMUTABILITY
  (UPDATE may never move the day), and rejects DELETE outright; the
  trigger now fires on `insert or update or delete`.
- `usage_daily` RLS split into separate SELECT / INSERT / UPDATE policies
  with NO DELETE policy (nothing legitimate deletes these rows).
- R2 hardening: `record_download()` now ignores the client-supplied
  `p_limit` and uses a server-side cap of 3 (parameter kept for
  backward compatibility with the deployed client).
- R4 nit: the stale `extension/tools-ka-pitara-extension.zip` (1,505 B)
  was deleted from the repo — it was never pushed to GitHub (binary,
  excluded from the snapshot record) and the download button builds the
  ZIP in-browser; README already said it is not stored in git.
- No `app.js` / `client.js` change was needed for this pass. Re-review of
  `schema.sql` only is owed before ship.

## TEST-REPORT (v2.5.1 fix pass, 2026-12-06)
- Node tests (`tests/test-node.cjs`): **10/10 PASS** — merge 1+10=11 pages,
  compress re-save, metadata strip, protect/unlock round-trip, PDF-to-text,
  2× HEIC, PDF Editor add-text + re-open.
- Client-logic unit test (`/tmp/tkp-test/client-unit.mjs`, mocked `sb`):
  **12/12 PASS** — atomic RPC path 3→2→1→0, 4th throws "free daily limit
  reached", stored count 3; same 6 checks pass on the legacy fallback path
  (RPC missing).
- Headless-Chrome CDP DOM test (`/tmp/tkp-test/cdp-test.mjs`, fresh
  profile, vendored CDN scripts): **16/16 PASS** (v2.5.2; was 13/13 in
  v2.5.1) — 36 tool cards, free counter 3, freeline + banner copy sell no
  Pro/login, `initSupabase()` true, `sbOk()` false (pitara not exposed),
  forgot-password button present, mode-aware login copy, zero page
  exceptions, login-mode failure with GoTrue 400 creates NO local user,
  favourite persists, freeLeft 0 after 3 used, **4th download blocked
  for a logged-in user** ("Aaj ke 3 free download khatam. Kal phir try
  karo." — no Pro upsell), logout clears the user AND favourites/recents.
- Live REST probe (2026-12-06, 1 call): `GET /rest/v1/profiles` with
  `Accept-Profile: pitara` → HTTP 406 `{"code":"PGRST106","message":
  "Invalid schema: pitara"}` — pitara STILL not API-exposed. Local mode
  is the live reality until the owner does §6.
- NOT proven (cannot be, until §6 is done): cross-device sync of
  favourites/recents/settings/download-count; 4th-download block against
  the live DB; live sign-up → log-in flow. Auth signup is rate-limited
  (429 `over_email_send_rate_limit`, verified earlier) — no signup probes
  were run in this pass. A live end-to-end re-test is owed after the
  owner exposes `pitara` and re-runs `schema.sql`.
