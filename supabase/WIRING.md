# Wiring checklist — Supabase into Tools Ka Pitara (v2.6.3, WIRED 2026-12-06)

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
- [x] **DONE in v2.6.0 (2026-12-06)** — "Supabase — real all-user stats" card inside the admin body (after PIN unlock). The owner pastes his **service_role key** into a password field (Save / Clear buttons); it is stored in `localStorage` under `tkp-sb-service-key` **on his device only**, with on-screen text stating plainly it never leaves his device, is never sent anywhere except Supabase, and anyone holding it has full DB access. Stats load from the `pitara` schema via a **separate** supabase-js client created with the service key (`db: { schema: 'pitara' }`, `auth: { persistSession: false, autoRefreshToken: false }`) — the anon `sb` client is never reused for admin reads (RLS would block `tool_events`), and the service client only ever runs SELECTs (never writes). Shown: total users, new users today (IST) / last 7 days, total tool opens, total downloads, downloads today IST (`usage_daily` sum), most-used tool, top favourited tools, plan distribution, recent users table (name, email, call_name, plan, created_at, limit 20) — every DB string rendered through the existing `esc()`. Status line (Not connected / Connected / error); Load/Refresh button; auto-load on unlock when a key is saved. **No key →** the existing device-only sections stay exactly as they are, clearly labelled "(this device)" (v2.6.1: local logins are labelled "Device logins (unverified, this device only)" — never presented as registered users), plus a banner in the card saying live all-user stats need the key; no Supabase call is made at all. **Wrong/expired key →** a clear error message, local stats stay visible. The price/banner publish via GitHub token and the finance ledger are untouched. `admin.html` loads supabase-js pinned `2.120.0` (same as `index.html`); **no key is bundled in any file** — grep the repo for `sb_…` / `ghp_` / `service_role` values and you will find only the localStorage key name and input handling.
- **Owner step:** open `admin.html`, unlock with the PIN, paste the service_role key (Supabase Dashboard → Settings → API → `service_role` secret key — NOT the publishable key) into the Supabase card, Save. It stays on that device only.

## 4. Verify before push
- [x] Node tests — see TEST-REPORT below
- [ ] Manual browser check (sign up → log out → log in on a second browser → favourites + download count follow the user) — **needs the owner to re-run schema.sql once for the §9 grants (see §6); a browser agent must do the click-through**
- [ ] 4th download same day blocked for a Free user — **verified at REST/API level (see report), browser click-through still owed after schema exposure**

## 5. Other sites later (same project, no new purchase)
- [ ] SQL Editor: `create schema kalasha;` + same 5 tables in that schema; client.js `SCHEMA` per site

## 6. ⚠️ OWNER ACTION STILL NEEDED — re-run schema.sql once (grants)
Dashboard config is DONE (2026-12-06 19:32–19:43 IST, via the owner's
browser): pitara is in **Exposed schemas (3 of 3)**, all 5 pitara tables
exposed (5 of 5), table count = 5, Redirect URL + Site URL both set to
`https://tricksyogi.github.io/tools-ka-pitara/`. The old PGRST106
"Invalid schema" error is GONE. What the live REST probe returns now
(verified 2026-12-06 ~20:10 IST, coordinator check):
`GET /rest/v1/profiles` with `Accept-Profile: pitara` → HTTP 401
`{"code":"42501","message":"permission denied for schema pitara"}`.
That means the schema IS exposed, but the anon/authenticated roles have
no USAGE grant on it — `schema.sql` never contained a single GRANT, and
tables created in SQL Editor do not inherit one. So every DB call still
fails and the site still runs in local mode (by design — tools never
break). Fix (v2.6.0, in `schema.sql` §9): `GRANT USAGE ON SCHEMA pitara`,
table/sequence grants + default privileges, and `GRANT EXECUTE` on
`pitara.record_download()` to anon/authenticated (RLS policies still
govern row access). **Owner step: re-run `supabase/schema.sql` once in
SQL Editor** (the file is idempotent; the v2.5/v2.5.1 trigger + RPC +
`protect_plan` notes above still apply to a re-run). After that re-run,
`sbOk()` should turn true and the next page load will use the DB.
Redirect-URL allow-listing (forgot-password `redirectTo`) is already
done — see the dashboard-config note at the top of this section.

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

## 11. v2.6.0 build (2026-12-06) — login gate, admin stats, banner, themes, pages, ext help
- **P0 login gate (soft gate, owner rule):** `app.js` `isLoggedIn()` / `requireLogin()` — a tool open, a process run, or a download first checks for a logged-in session (Supabase `sbUser` OR the local `tkp-user`, incl. OFFLINE-mode local login) and, when logged out, opens the login panel with "Pehle login kar bhai — tools use karne ke liye pehle login karo." instead of running anything. Browsing the tool list, blog, language/theme still work logged out. The 3/day limit is unchanged for logged-in users. `openTool('resume')` (external link, no file) is the only ungated tool entry.
- **Admin Supabase stats:** see §3 (DONE).
- **Interactive banner:** slide-in animation per direction, floating deco, 5s progress bar, dots/arrows/swipe/tap-to-try; manual control pauses/resets the auto-rotate timer. Banner CTA respects the login gate. Copy rules unchanged (no Pro/login upsell).
- **Themes:** 3 new — Royal Violet, Ocean Teal, Rose Blush (light) — alongside the existing 5; picker is the header theme select on every page; each new theme has an animated hero gradient (CSS-only). Rose overrides primary-button/nav-active text to white (4.7:1 on #e11d48).
- **Multi-page:** `index.html` (Home), `pdf-tools.html`, `photo-tools.html`, `exam-india.html`, `blog.html`, `myspace.html` — real separate URLs, one shared `app.js`/`style.css`, login/counter/theme/language persist across pages (Supabase session + localStorage). Pages are generated from `index.html` shared chunks by `/tmp/tkp-test/gen-pages-v26.py` — re-run it after editing a shared chunk. Banner CTA `blog:` now navigates to `blog.html?post=N` (was an in-page tab).
- **Extension help dot:** ⓘ next to every extension download button (hero + footer on all pages); hover (desktop) / tap (mobile) opens 6 short steps in the current language, verified against the real extension files (site builds the ZIP in-browser; popup is quick links + its own separate 3/day counter).
- **Tests (v2.6):** node `tests/test-node.cjs` **10/10 PASS**; headless-Chrome CDP `/tmp/tkp-test/cdp-test-v26.mjs` **57/57 PASS**, zero page JS exceptions (test copy `/tmp/tkp-test/site-v26`, port 8903, vendored CDNs, mocked supabase-js for admin with fake key `sb_test_key_xxx` only). See `TEST-REPORT-v2.6.md`.
- **Still NOT proven (unchanged):** live cross-device sync (probe 2026-12-06 ~20:10 IST now returns 42501 "permission denied for schema pitara", not PGRST106 — schema IS exposed, but anon/authenticated have no USAGE grant; fix is `schema.sql` §9 grants, owner must re-run the file once — see §6). Live signup/login across two real browsers unproven; no live signup probes were run — auth signup was rate-limited 429 earlier and email confirmation is ON. The admin live-stats path is proven only against the mocked stub, never against the real DB with a real key.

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

## 12. v2.6.1 fix pass (2026-12-06) — reviewer rework of v2.6.0 (B1–M7, F1–F8 + login-copy follow-up)
v2.6.0 was REJECTED by both reviewers (Senior Developer + Founder/Operator); Supervisor APPROVED (conditional). Every finding was fixed; see `TEST-REPORT-v2.6.md` ("v2.6.1 fix pass" section) for per-finding file+line evidence and test results (node 10/10, focused CDP 44/44, full v2.6 CDP 55/57 with 2 listed intentional changes).
- **P0 gate (B1):** `isLoggedIn()` is now reachability-aware — `initSbSession()` records the `sbOk()` probe as `sbReachable` (capped at 2.5s so a hung network never stalls page init; the probe runs only when a session or a local login claim exists, so anonymous browsing makes no network call). When Supabase is reachable and `sbCurrentUser()` returns no session, a `tkp-user` value is ignored and cleared. Genuine offline local login still allowed; real Supabase session allowed.
- **M4/F6 scoping decision (recorded here):** the Chrome-extension ZIP download is EXPLICITLY SCOPED OUT of the P0 gate — it is a free manual install, not a tool output, so it needs no login. The help steps say so ("No login needed for the download itself"). It is NOT gated, by decision, not by omission.
- **F2 live-proof OWED (not done by the builder, cannot be):** the code part is done (admin labels local logins "unverified, this device only"; no admin copy presents a local login as a registered user), but the LIVE part is still owed — owner must re-run `supabase/schema.sql` once for the §9 grants (incl. the new `service_role` grants, F4c), then prove live: signup → confirm → second-browser login → profile row → admin stats with the real key. Until that proof runs, the correct label is **"gate built, collection unproven"** — P0 is NOT "done".
- **Owner step (unchanged):** re-run `supabase/schema.sql` once in SQL Editor to pick up the §9 grants (now also explicit `service_role` grants); until then the site still runs in local mode and `sbOk()` stays false.
- **Login-copy follow-up (owner, v2.6.1):** no database/sync/Supabase/server wording anywhere users can see. The login panel now only promises: any file you upload is never saved with us — it is deleted after use (all 6 languages incl. new Friends/dost-style Hinglish). Admin page wording is owner-only and unchanged.
- **B1 evidence status (v2.6.2, recorded explicitly):** the forged-login case is **"logic-proven, live-probe owed"** — every CDP case stubs `sbOk()`/`sbReachable`/`sbCurrentUser()`; no case runs a real first-load probe against a real reachable Supabase. The live probe still returns 42501 ("permission denied for schema pitara") until the owner re-runs `schema.sql`, so the B1 fix is currently **inert in production**: with the schema unexposed, `sbOk()` answers false and the site runs in local mode, where a local login is (by design) accepted. The live proof is owed with the owner step below.
- **Offline-fallback login is an ACCEPTED BYPASS BY DESIGN (v2.6.2, recorded explicitly):** `doLogin()` falls back to a local `tkp-user` on ANY network error during sign-in/signup, with no authentication — offline, anyone can log in with any email, and the login then counts for the whole session (including after the network recovers, until the next page load re-probes). This is pre-existing v2.5.1 design, NOT removed in v2.6.2. Marking offline-created logins and re-validating them before the first gated action once online was considered and NOT implemented in this pass (it needs an async gate rework; too big/risky for a micro-fix). **Owner acknowledgment owed:** the owner must confirm this accepted bypass; until then it is recorded here as accepted-by-design, not hidden. See also §13.

## 13. v2.6.2 micro-fix (2026-12-06) — Founder regression repair + Senior Developer B1-residual rework
Founder re-review REJECTED v2.6.1 (login-benefit regression) and Senior Developer re-review REJECTED it on the B1-residual blocker + 2 majors + 4 minors. Every item below was fixed; see `TEST-REPORT-v2.6.md` ("v2.6.2 micro-fix" section) for per-item file+line evidence and test results (node 10/10, focused CDP 62/62, zero page JS exceptions, served against the actual repo files).
- **Founder #1 — loginBenefit restored:** the v2.6.1 blank-guard edit shortened the benefit to one sentence in all 6 languages; restored verbatim from the tested copy (`app.js:22-27`), verified character-for-character against the spec (en/hi/hing/ur/pa/fr).
- **Founder #2 — finishLocal welcome messages restored:** the two Supabase/local welcome messages (`app.js:852,857`) plus the same-class shortened strings found by diffing against the tested copy — 3× network-error fallbacks, the offline fallback (`app.js:893`) and the settings-save suffix (`app.js:1118`) — all restored to the tested-copy wording. The blank-guard code itself (PDFLib/pdfjsLib guard, `safeParseArray`, CDN warnings) is kept.
- **Founder Minor #2 — gate prefix localised:** new `gatePrefix` key in all 6 languages (`app.js:22-27`; en "Please login first — ", hi "Pehle login karo — ", ur/pa localised, hing/fr keep the exact "Pehle login kar bhai — "); `requireLogin()` (`app.js:167`) now renders `gatePrefix + loginBenefit`.
- **Founder Minor #3 — admin refuses `eyJ`:** `admin.html:360-362` `looksLikeAnonJwt()` — a legacy anon JWT (starts `eyJ`) is refused with a "looks like the anon/public key" message and NOT saved, same as `sb_publishable_…`.
- **Founder Minor #5 — dead copy/CSS removed:** the "priority tools" comment (`app.js:927` area) and the dead `.plan-card` rules (`style.css`, removed) are gone; repo grep: zero "priority tools"/"Best value" anywhere except historical test records.
- **Founder Minor #6 — login panel auto-closes:** `finishLocal()` (`app.js:830-837`) hides `#loginPanel` on successful login.
- **Guard patch item 4 — static fallback cards (COMPLETE):** `index.html:94` already had 4 Most Used fallback cards (v2.6.1); `pdf-tools.html:71`, `photo-tools.html:71`, `exam-india.html:71` now have 4 each (top tools per page). `renderGrids()` clears `innerHTML` first, so they never duplicate the JS grid. `/tmp/tkp-test/gen-pages-v26.py` was also updated so a regen keeps them.
- **Senior Dev (1) [Blocker] B1 residual — probe timeout fails OPEN, FIXED:** the probe now has THREE states (`app.js:101` `sbProbeUnknown`, `app.js:115` `probeSbOk()`, `app.js:129` `runReachabilityProbe()`, `app.js:141` `reprobeReachability()`). A timed-out probe is UNKNOWN, never offline: `isLoggedIn()` (`app.js:161`) fails closed while unknown, `initSbSession()` retries once on timeout, a gated action kicks a lazy re-probe (shared in-flight probe), and `sbCurrentUser()` is capped with the same 2.5s race. **Late-answer correction:** supabase-js retries a failed fetch ~4× with backoff, so a genuinely-unreachable `sbOk()` takes ~7s to answer false (measured in-browser: 7,251–7,436 ms per call, while a raw fetch fails in ~60 ms) — the 2.5s cap decides NOW, but the eventual answer still corrects the flags (latest probe generation only; a late "reachable" clears a forged `tkp-user`). A genuine offline login is therefore granted ~7–12s after load instead of never; a forged login is blocked throughout and cleared if the answer is reachable. CDP cases S1–S5 prove it (slow probe → blocked + value retained; gate while unknown → blocked; re-probe answering false → granted; hung `getUser` capped, init 2,551 ms).
- **Senior Dev (2) [Major] B1 evidence gap — RECORDED:** the forged-login case is **"logic-proven, live-probe owed"** (see the §12 record above): CDP stubs the probe; no live first-load probe against a real reachable Supabase has run. Live probe still 42501 until the owner re-runs `schema.sql`, so the B1 fix is currently **inert in production**. No code change for this finding alone.
- **Senior Dev (3) [Major] Offline-fallback bypass — RECORDED as accepted-by-design** (see the §12 record above; owner acknowledgment owed). Marking/re-validation not implemented in this pass (async gate rework, too big for a micro-fix).
- **Senior Dev (4) [Minor] corrupt `tkp-free` — FIXED:** `app.js:254-255` new `safeParseObject()`; `freeLeft()`/`useFree()` route through it (same class as M1; a corrupt counter used to throw inside `renderFree()` during `init()` and brick the page). CDP case M1-c proves it.
- **Senior Dev (5) [Minor] service_role grants — NARROWED:** `supabase/schema.sql:224-228` service_role table grants are now `select` only (+ `usage, select` on sequences), matching the admin page's "only ever runs SELECTs" claim. (A service_role key holder already has full DB access by nature of the key — this is about the grant matching the claim, not a new vulnerability.) **Owner must re-run `schema.sql` once to pick this up** (same step as §12).
- **Senior Dev (6) [Minor] Friends nits — FIXED:** `app.js:19-20` comment records that `fr` is Friends, not French; `applyLang()` (`app.js:59`) now falls back to the English string explicitly when a key is absent (was: silently kept stale text).
- **Senior Dev (7) [Minor] admin error labels — FIXED:** `admin.html:236-237` `ERR_LABELS` maps query keys (`usersToday`, `dlToday`, …) to human section names in `errNote()`; the partial-status line (`admin.html:252`) uses the same labels.
- **Still NOT proven (unchanged):** live cross-device sync (owner schema re-run owed); live signup/login across two real browsers (no live signup probes were run); admin live stats with the real key (proven only against the mocked stub). **Label until then: "gate built, collection unproven".**

## 14. v2.6.3 copy fix (2026-12-06) — benefit sentence corrected to device-only until live sync proof
Founder re-review REJECTED v2.6.2 on one Major, reversing their own earlier demand (deliberate, on the record): the restored `loginBenefit` second sentence ("Your 3 free downloads and favourites follow you on every device") promised cross-device sync that is UNPROVEN and currently impossible (live probe still 42501, site runs in local mode). Shipping it would put a false claim on the login gate. The fix is copy-only; no gate/probe/admin/schema/theme logic was touched. See `TEST-REPORT-v2.6.md` ("v2.6.3 copy fix" section) for per-item file+line evidence and test results (node 10/10, focused CDP 65/65, zero page JS exceptions, served against the actual repo files).
- **Benefit sentence (all 6 languages, `app.js:22-27`):** first sentence verbatim; second sentence now device-only — en "Your 3 free downloads and favourites stay saved on this device.", hi "आपके 3 फ्री डाउनलोड और favourites इसी डिवाइस पर सेव रहेंगे।", hing "Aapke 3 free downloads aur favourites isi device par save rahenge.", ur "آپ کے 3 مفت ڈاؤن لوڈ اور پسندیدہ اسی ڈیوائس پر محفوظ رہیں گے۔", pa "ਤੁਹਾਡੇ 3 ਮੁਫ਼ਤ ਡਾਊਨਲੋਡ ਅਤੇ favourites ਇਸੇ ਡਿਵਾਈਸ ’ਤੇ ਸੇਵ ਰਹਿਣਗੇ।", fr "Tere 3 free downloads aur favourites isi device par save rahenge." Verified character-for-character against the Founder's exact strings.
- **`afterAuth` welcome messages (`app.js:852,857`):** both branches now device-only — :852 "Aapke favourites aur free downloads ab isi device par save hain." (was "ab har device par milenge"); :857 unchanged ("abhi is device par save hain"). No round-trip gating logic was added (copy change only).
- **Stale comment removed (`app.js:921`):** the duplicate "Plans section: renders CONFIG.plans live (Founder P0 fix)" header above `renderPlans` is deleted; the correct v2.6.1 F5 comment below it stays.
- **M1 — static `#loginBenefit` HTML (Senior Developer re-review):** the static text on all 6 pages (`index.html:209`, `pdf-tools.html:175`, `photo-tools.html:175`, `exam-india.html:175`, `blog.html:115`, `myspace.html:176`) was the short one-sentence version while runtime `applyLang()` writes the 2-sentence version — a pre-JS/no-JS mismatch. All six now carry the new English device-only sentence, so static and runtime copy agree.
- **Copy-direction note:** the live site carries the concurrent agent's short FIX 2 copy under the owner's no-sync-talk order, while the tree had the restored cross-device sentences. This fix resolves the conflict in the direction of the owner's order — device-only wording is consistent with the live FIX 2 direction and with the fileNote "files never leave your device". The remaining Senior Developer code findings (Blocker 1 post-load injection bypass, etc.) are NOT part of this pass — a separate code fix follows; the probe/gate code was not touched.
- **CDP suite:** F3-e now asserts the FULL verbatim `loginBenefit` strings per language (not fragments), so a future cut is caught by the suite, not only by a reviewer; new F3-g/h prove the :852/:857 welcome messages contain no "har device" promise, and M1 proves the static HTML on all 6 pages. Suite: `/tmp/tkp-test/cdp-test-v263.mjs`.
- **Still NOT proven (unchanged):** live cross-device sync (owner schema re-run owed); live signup/login across two real browsers (no live signup probes were run); admin live stats with the real key (proven only against the mocked stub). **Cross-device wording returns only after live sync proof. Label until then: "gate built, collection unproven".**

### v2.6.3 Blocker-1 fix (same unpushed v2.6.3 commit — no version bump)
Senior Developer re-review of v2.6.2 REJECTED on Blocker 1 (post-load injection: a forged `tkp-user` set after an anonymous load passed the gate, because no probe had run on that load). Fixed in `app.js` only (+ `admin.html` M2): new `sbProbeDone` flag — a local claim fails closed until a probe has *completed* on this load; `requireLogin()` kicks a lazy probe when no probe has run yet or the outcome is UNKNOWN (blocks while pending; clears the claim if the probe answers reachable, grants if it answers false — G6 offline flow preserved). M5 folded in: a dead Supabase CDN (`initSupabase()` false) is recorded as UNKNOWN, never offline — a missing probe is not a passed probe, so blocking the CDN no longer grants a forged claim. M2: dead `/^eyJ/` branch removed from `looksLikePublishableKey()` (`admin.html:360`; `eyJ…` still refused via `looksLikeAnonJwt()`). Tests: node 10/10, CDP `/tmp/tkp-test/cdp-test-v263b.mjs` **81/81, zero page JS exceptions** (65 carried over + 16 new P-a–P-d/M2). Full evidence in `TEST-REPORT-v2.6.md` ("v2.6.3 Blocker-1 fix"). The offline-fallback marking/re-validation was NOT implemented (accepted-by-design, owner acknowledgment still owed). Live proof still owed as above — label unchanged.
