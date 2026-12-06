# TEST REPORT — Tools Ka Pitara v2.5.1 Supabase Wiring FIX PASS

**Tester:** Fresh Tester agent (15+ years manual + automation testing). I am an
expert-persona **AI reviewer agent, not a hired human**. I did not build this work.
**Date:** 2026-12-06, ~19:06–19:25 IST
**Build under test:** Local source at `~/workspace/tools-ka-pitara/` (v2.5.1 fix pass).
Per the task brief the latest pushed commit is still v2.4.3 `17c94ff7` — this fix
pass is NOT yet pushed. The local copy has no `.git` directory, so I could not
independently confirm the remote state; I tested the local source as-is.
**Supabase project:** `https://osymqrhzhqznuhshdkld.supabase.co`
(publishable key only, read from `supabase/client.js` for the single live probe;
the key is NOT reproduced anywhere in this report. Service_role key / DB password
never used, requested, or asked for.)

## Verdict: ✅ APPROVE (conditional — see §7)

All four defects from my v2.5 rejection (62/100) are **closed and proven
empirically**: the logged-in local-mode cap bypass (D1), the atomic RPC (D2), the
IST-day trigger (D3, code-level), and the idempotent CDP harness (D4). The local
product enforces the 3/day cap for anonymous AND logged-in users, the limit
message no longer sells a Pro that has no price, login-mode failure creates no
local user, and the full suite reproduces on repeat runs.

**The approval covers the fix pass (the code), NOT the v2.5 headline claim.**
Cross-device sync and the live-DB 4th-download block remain **UNPROVEN** because
the owner-side blocker is unchanged: the `pitara` schema is still not API-exposed
(HTTP 406 PGRST106, re-verified first-hand in §3). Nothing in this report may be
read as "sync works" until the owner exposes the schema, re-runs `schema.sql`,
and a live end-to-end re-test passes.

One new **LOW** copy defect (N1) was found: the hero freeline still promises
"login or get Pro" after 3 downloads, although login no longer unlocks anything
and Pro has no price. It does not affect enforcement and does not block this
approval, but it must be fixed before the build is presented to users.

## Score: 76 / 100

| Area | Points | Basis |
|---|---|---|
| Tool functionality (local) | 25 / 25 | Node 10/10, CDP 13/13 ×2, gate probe 14/14 |
| Wiring logic (code + mocked unit) | 23 / 25 | RPC + trigger verified in source; live SQL execution unproven (−2) |
| Live verification of sync | 5 / 25 | Blocker re-verified first-hand, but sync itself still unproven (see §5) |
| Download-gate enforcement | 14 / 15 | Anonymous + logged-in local cap proven; live-DB block unproven (−1) |
| Docs / test harness | 9 / 10 | CDP idempotent (13/13 twice); WIRING.md honest except freeline claim overstates (−1) |

v2.5 was 62/100. The +14 comes from D1 (+7), D2/D3 (+3), D4 (+4). The remaining
−24 is almost entirely the still-unproven live sync (−20) plus the unproven
live-DB gate (−1), unexecuted SQL (−2), and the N1 copy defect (−1).

---

## 1. Tests re-run independently (all by me, fresh runs)

### 1.1 Node tests — 10/10 PASS ✅ (exit 0)
`cd ~/workspace/tools-ka-pitara/tests && NODE_PATH=/tmp/tkp-test/node_modules node test-node.cjs`
- Merge PDF (1 + 10 pages) → 11 pages ✅
- Compress PDF (re-save valid) → 7.2 KB ✅
- Remove Metadata (all incl. dates/producer) ✅
- Protect: refuses without password; opens with correct password, text intact
  ("Secret content 12345"); wrong password rejected ✅ (3 checks)
- PDF to Text (arxiv-bert p1) ✅
- HEIC converts ×2 (725.0 KB, 496.9 KB JPEG) ✅
- PDF Editor (add text, re-open) ✅
Builder's "10/10 PASS" claim: **CONFIRMED** (unchanged from v2.5).

### 1.2 client.js unit test — 12/12 PASS ✅ (exit 0)
`node /tmp/tkp-test/client-unit.mjs` (mocked `sb`, logic under test; now covers
both the RPC path AND the legacy fallback path, 6 checks each)
- RPC path: left=3 before any download; 1st→2, 2nd→1, 3rd→0 ✅
- 4th download throws "free daily limit reached" ✅
- stored count is 3, not stuck at 1 ✅
- Legacy-fallback path (RPC missing, `PGRST202`): identical 6/6 ✅
Builder's "12/12 PASS" claim: **CONFIRMED**. Note: this tests the JS logic
against a mock, not against the live database.

### 1.3 Headless-Chrome CDP test — 13/13 PASS ✅ TWICE (fresh profile each run)
`node /tmp/tkp-test/cdp-test.mjs` (serves a test copy on 127.0.0.1:8902)
- **Run 1: 13/13 PASS. Run 2 (immediately after, no wipe by me): 13/13 PASS.**
  D4 is closed — the harness now uses a fresh profile dir per run
  (`chrome-profile-<Date.now()>`), and repeatability is proven, not assumed.
- Before running, I rebuilt the test copy from the workspace source and verified
  `app.js` and `supabase/client.js` in the copy are **byte-identical** to the
  workspace source (md5 `5b95e49e…` and `909a6d30…` both sides). `index.html`
  differs only by the 9 CDN→`vendor/` script-src rewrites for offline testing
  (diff inspected line by line).
- Checks passed (both runs): 36 tool cards, free counter 3, `initSupabase()`
  true, `sbOk()===false` (pitara not exposed), forgot-password button present,
  login copy mode-aware ("…saved on this device for now — sync across devices
  turns on soon…"), zero page JS exceptions, **login-mode failure with stubbed
  GoTrue 400 `invalid_credentials` creates NO local user** (message: "Login nahi
  ho paya — email ya password galat hai…"), favourite `merge` persists locally,
  `freeLeft()` 0 after 3 used, **4th download blocked for a logged-in user**
  with alert "Aaj ke 3 free download khatam. Kal phir try karo.", limit message
  contains no "Pro lo", logout clears the local user.

### 1.4 My own download-gate probe — 14/14 PASS ✅ (fresh profile, my own script)
`/tmp/tkp-test/gate-probe-v251.mjs` (written by me for this review; CDP, fresh
profile `chrome-profile-gate251-<ts>`, `alert()` stubbed to observe blocks).
This is a NEW script — the v2.5 probe's check 8 asserted the OLD (buggy)
behaviour (login bypasses the cap); this version asserts the FIX.
- Login panel has name / email / password / phone fields ✅; password field is
  `type=password` ✅; forgot-password button present ✅; logout button exists,
  hidden pre-login ✅; 36 favourite stars in DOM ✅
- Login copy is mode-aware ("for now", no sync promise) ✅
- Anonymous: 3 downloads → `freeLeft()` 0 ✅; 4th download **BLOCKED** with
  alert "Aaj ke 3 free download khatam. Kal phir try karo." ✅; message contains
  no "Pro lo" ✅
- Login (local fallback — Supabase unreachable in this sandbox, message says
  so explicitly: "Supabase se connect nahi ho paya — OFFLINE mode…") succeeds ✅
- **4th download AFTER login: BLOCKED** (alert count 1→2, `freeLeft()` stays 0)
  — this is the D1 fix, proven empirically ✅; logged-in limit message also
  contains no "Pro lo" ✅
- Logout clears user, counter still 0 ✅; zero page exceptions ✅

### 1.5 Freeline spot-check (my own probe) ✅ — found N1
`/tmp/tkp-test/freeline-check.mjs` (fresh profile, rendered page):
- Rendered freeline: "3 free downloads every day. Resets at midnight. After 3,
  login or get Pro." — see defect N1 (§6).
- `limitMsg()`: "Aaj ke 3 free download khatam. Kal phir try karo." ✅
- `proAvailable()`: `false` ✅ (both Pro prices are `null` in `config.json`).

## 2. D1–D4 verification (defect by defect)

### D1 — MEDIUM → CLOSED ✅ (proven empirically, §1.3 + §1.4)
- **Fix in source:** `app.js` `canDownload()` is now just
  `if(freeLeft()>0) return true; alert(limitMsg()); return false;` — the old
  `if(u) return true` login bypass is gone. The comment above it states the
  rule explicitly ("The free limit applies to EVERYONE on the free plan —
  logged in or not").
- **Limit message is mode-aware:** `proAvailable()` checks `config.json` for a
  real Pro price; with both prices `null` the message is "Kal phir try karo."
  with no Pro upsell. The Pro line returns automatically once a price is set.
- **Empirical proof:** gate probe §1.4 — anonymous 4th blocked AND logged-in
  4th blocked, same message, no bypass. CDP §1.3 confirms the same via a
  seeded `tkp-user` + `tkp-free used:3` state.
- **Residual:** the hero freeline still advertises login/Pro as the remedy —
  new LOW defect N1 (§6), not a D1 reopen: enforcement is correct, copy lags.

### D2 — LOW → CLOSED (code-level) ✅, live execution UNPROVEN (§5)
- **Fix in source:** `supabase/schema.sql` now defines
  `pitara.record_download(p_user uuid, p_day date, p_limit int default 3)`:
  a single `INSERT … ON CONFLICT (user_id, day) DO UPDATE SET downloads =
  pitara.usage_daily.downloads + 1 … RETURNING downloads`, raising
  'free daily limit reached' when `used > p_limit`. The failed statement
  rolls back, so a 4th download is never recorded. No read-then-write remains
  on this path.
- `supabase/client.js` `sbCountDownload()` calls the RPC first and returns
  `freePerDay - data`; on `PGRST202` / "Could not find the function" it falls
  back to the sequential `sbCountDownloadLegacy()` path (limit still enforced
  for one-at-a-time use, racy only under concurrency — documented in code).
- Unit test §1.2 proves both paths enforce the limit sequentially (12/12).
- **Not proven live:** the RPC has never been executed against the live DB by
  me — no DB password/service key, and the schema is not even API-exposed yet.
  The atomicity claim is a code reading, verified for internal consistency
  (single statement, `ON CONFLICT … downloads + 1`, raise-after-write inside
  the same function), not a live concurrency test.

### D3 — LOW → CLOSED (code-level) ✅, live execution UNPROVEN (§5)
- **Fix in source:** `supabase/schema.sql` `check_free_download()` now declares
  `ist_day date := (now() at time zone 'Asia/Kolkata')::date` and checks
  **`NEW.downloads`** (`if new.downloads > 3 then raise exception 'free daily
  limit reached'`), with `if new.day <> ist_day then return new` for
  stale/future-dated rows. The old UTC-`current_date` + old-row check is gone.
  Trigger `trg_check_free_download … BEFORE INSERT OR UPDATE ON
  pitara.usage_daily` is attached (lines ~99–100 equivalent; `DROP TRIGGER IF
  EXISTS` first, so the file is re-runnable).
- The client writes `day` = IST date (`sbIstToday()` in `client.js`, matching
  `app.js` `istToday()`), so the trigger's IST-day check aligns with the
  client's day in practice.
- **Not proven live:** same as D2 — the trigger's runtime behaviour cannot be
  exercised until the schema is exposed and `schema.sql` is run in SQL Editor.

### D4 — LOW (harness) → CLOSED ✅ (proven empirically, §1.3)
- **Fix:** `cdp-test.mjs` now builds the profile path as
  `/tmp/tkp-test/chrome-profile-<Date.now()>` — a fresh profile per run.
- **Proof:** two consecutive runs, 13/13 and 13/13, with no manual wipe
  between them. In v2.5 the second run scored 8/11 from persisted state.

## 3. Live Supabase probe (one curl only, by me)

`GET https://osymqrhzhqznuhshdkld.supabase.co/rest/v1/profiles?select=id&limit=1`
with `apikey` + `Authorization: Bearer` (publishable key from
`supabase/client.js`) + `Accept-Profile: pitara` →
**HTTP 406 `{"code":"PGRST106","message":"Invalid schema: pitara",
"hint":"Only the following schemas are exposed: public, graphql_public"}`**.
Unchanged from v2.5: the `pitara` schema is **still not API-exposed**. Every DB
call fails; the site runs in local mode by design. This is an owner-side
Dashboard setting, not a code defect — but it is the reason sync stays UNPROVEN.

No signup/auth probes were run in this review (per the task instruction and the
v2.5 hard stop: auth was already rate-limited at 429
`over_email_send_rate_limit`). No test accounts were created.

## 4. Code review (wiring logic — read in full)

Read: `supabase/client.js`, `supabase/schema.sql`, `supabase/WIRING.md`, and the
wired sections of `app.js` (`initSbSession`, `freeLeft`/`canDownload`/`limitMsg`,
`downloadResult`, `doLogin`/`doLogout`/`doForgotPassword`, `toggleFav`, `track`)
and `index.html` (script order: supabase-js CDN pinned `2.120.0` → `client.js` →
`app.js`; login panel fields; freeline line 53).

Correct as claimed:
- `doLogin(mode)` split into login-only / signup-only; auth failure shows an
  error and creates NO local user (proven live in CDP §1.3 via stubbed GoTrue
  400); local fallback only on genuine network error, labelled OFFLINE mode;
  "email not confirmed" and rate-limit messages handled explicitly.
- `initSbSession` probes `sbOk()` FIRST and sets `sbUser`+`sbReady` together,
  so a session with an unexposed schema cannot feed the DB paths.
- `sbOk()` treats ANY error as not-ready (PGRST106 and PGRST205 alike).
- `downloadResult()`: Supabase path fails CLOSED on non-limit DB errors
  (blocks + "Download count save nahi ho paya — dobara try karo", no fall-through
  to the local counter); Download button disabled while in flight (no
  double-click double-download); local path enforces the same 3/day cap.
- `schema.sql` is now idempotent (`DROP POLICY IF EXISTS` before each
  `CREATE POLICY`, `DROP TRIGGER IF EXISTS` before each trigger) — safe to
  re-run in SQL Editor to pick up the RPC + triggers.
- `pitara.protect_plan()` trigger rejects plan changes by authenticated users
  (only owner/service_role may set a plan after a real payment); the Settings
  plan answer is interest-only and never sent to the DB. `sbPlanOf()` fails
  closed to `'free'`.
- Login copy is mode-aware (`showLogin()` rewrites `#loginSyncNote` from
  `sbReady`); forgot-password button present and wired to `sbResetPassword()`
  (`resetPasswordForEmail`).
- `WIRING.md` §8 documents every v2.5.1 fix accurately — with one overstatement
  (see N1): "Limit copy no longer sells Pro" is true of the alert, but the
  hero freeline still does.

## 5. What could NOT be proven (plain statement)

The core v2.5 promise — **cross-device sync of favourites / recents / settings /
download-count, and the 4th-download block for a logged-in Free user against the
live DB** — is **UNPROVEN, not passed**:
- `pitara` schema not exposed (PGRST106, re-verified §3) → no DB read/write can
  succeed, so no Supabase-mode login, session restore, or second-device check
  was possible at all.
- Auth signup rate-limited 429 (verified in v2.5; no probes run this round per
  the hard stop) → no test account / session could be created.
- `schema.sql` (tables, RLS policies, trigger functions, RPC) was read but
  **never executed against a live DB by me** — I have no DB password/service
  key and did not ask for one. The D2 RPC atomicity and D3 trigger behaviour
  are code-level verifications only.
- All Supabase-mode evidence is therefore **mock/unit-level only**
  (client-unit 12/12). I do not mark sync PASS on faith.
- This fix pass is also **not yet pushed** (latest pushed commit still v2.4.3
  `17c94ff7` per the task brief; local copy has no `.git`, so I could not
  verify the remote myself). The approval is for the local source tested here.

## 6. Defects found

### N1 — LOW: Hero freeline still promises "login or get Pro" after 3 downloads
- **Location:** `index.html:53` (initial HTML) and `app.js` `FREELINE` /
  `I18N[].freeline` in all 5 languages — rendered text verified live:
  "3 free downloads every day. Resets at midnight. After 3, login or get Pro."
- **Evidence:** freeline spot-check §1.5 — rendered freeline says it while
  `proAvailable()` is `false` (both Pro prices `null` in `config.json`) and,
  since the D1 fix, login grants **no** extra downloads. Both remedies the line
  offers are dead ends today.
- **Impact:** copy-only; enforcement is correct (the alert is fixed). A user
  who hits the cap is told to log in, logs in, and is still blocked — the exact
  confusion the D1 fix was meant to remove. The v2.5 condition 1 explicitly
  asked to "align the freeline copy"; the builder aligned the alert but not
  the freeline.
- **Fix:** make the freeline mode/price-aware like `limitMsg()` — e.g. while no
  Pro price exists: "3 free downloads every day. Resets at midnight." (and the
  same in Hindi/Hinglish/Urdu/Punjabi). One-line change in `FREELINE` + the
  static `index.html:53` text; re-check with the freeline probe.
- **Does not block this approval** (LOW, copy-only), but must be fixed before
  the build is shown to users, and the WIRING.md §8 claim about limit copy
  should be narrowed to the alert until then.

### D1–D4 — CLOSED (see §2)
No other new defects found. One observation, not a defect:
- **O1 (accepted risk, documented):** the legacy sequential
  `sbCountDownloadLegacy()` path is still racy under concurrency, but it only
  runs when the RPC is missing (schema.sql not re-run yet), and the IST-day
  trigger is its backstop. Acceptable as designed; disappears once the owner
  re-runs `schema.sql`.

## 7. Conditions to approve (status)

This approval is conditional on the items below. Items 1–2 are already met by
this fix pass; items 3–5 are owner-side and gate any "sync works" claim, not
the code itself.

1. ✅ **D1 fixed and re-proven** — 4th download after login blocks in local
   mode (gate probe §1.4, CDP §1.3).
2. ✅ **D2/D3 fixed in source** (RPC + `NEW.downloads`/IST trigger) and
   **D4 fixed** (CDP 13/13 twice, fresh profile per run).
3. ⏳ **N1 (LOW):** fix the freeline copy (one line, all 5 languages) before
   presenting the build to users.
4. ⏳ **Owner:** expose `pitara` in Supabase Dashboard → Settings → API →
   Exposed schemas, and re-run `supabase/schema.sql` once in SQL Editor (for
   the RPC + triggers; the file is now idempotent).
5. ⏳ **After 4 + auth rate limit clears, live end-to-end re-test:** sign up →
   log out → log in on a second browser/profile → favourites + download count
   follow the user; 4th download for a Free user blocked **against the live
   DB** (including a two-tab/double-click race check against the RPC); Pro
   bypass verified only if a Pro test account can be set (otherwise mark Pro
   bypass as mock-only). Until that re-test passes, the site must not be
   described as "sync works".
6. ⏳ **Push** the fix pass (currently unpushed; latest pushed commit still
   v2.4.3) and re-run node 10/10, client-unit 12/12, CDP 13/13 on the pushed
   build to confirm the numbers again.

## 8. Evidence / artefacts

- This report: `~/workspace/tools-ka-pitara/TEST-REPORT-v2.5.md`
- My gate probe v2.5.1 (tester-owned, corrected expectations):
  `/tmp/tkp-test/gate-probe-v251.mjs` — result 14/14 PASS, fresh profile
  `chrome-profile-gate251-<ts>`.
- My freeline spot-check: `/tmp/tkp-test/freeline-check.mjs` — rendered
  freeline + `limitMsg()` + `proAvailable()` evidence for N1.
- Builder's suites re-run by me: `~/workspace/tools-ka-pitara/tests/test-node.cjs`
  (10/10), `/tmp/tkp-test/client-unit.mjs` (12/12),
  `/tmp/tkp-test/cdp-test.mjs` (13/13 on run 1 AND run 2 — D4 proven).
- Test copy: `/tmp/tkp-test/site/` — rebuilt from workspace source before the
  CDP runs; `app.js` and `supabase/client.js` verified byte-identical
  (md5 `5b95e49e…`, `909a6d30…`); `index.html` differs only by CDN→`vendor/`
  rewrites (diff inspected).
- Live probe by me: 1× REST GET (HTTP 406 PGRST106). No auth probes, no test
  accounts created. The publishable key used for that single call is not
  reproduced in this report.

---
*Tester disclosure: I am an expert-persona AI reviewer agent, not a hired human.
This report is an independent test of the v2.5.1 fix pass; the builder's claims
were verified by re-running, not trusted. D1–D4 are closed; cross-device sync
remains UNPROVEN until the owner exposes the pitara schema and a live re-test
passes.*
