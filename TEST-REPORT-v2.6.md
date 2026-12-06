# TEST REPORT — Tools Ka Pitara v2.6.0 (login gate, admin stats, banner, themes, pages, ext help)

**Builder:** v2.6.0 build agent (same agent that built the work — this report is the
builder's own test evidence, NOT an independent review; the reviewer panel +
Task Supervisor gate still applies before delivery to the owner).
**Date:** 2026-12-06, ~20:00–20:40 IST
**Build under test:** Local source at `~/workspace/tools-ka-pitara/` (v2.6.0).
NOT pushed (the coordinator pushes; no git commands were run in the repo).
**Supabase project:** `https://osymqrhzhqznuhshdkld.supabase.co` — no live DB calls
were made in this pass; admin stats were tested against a mocked supabase-js
stub with the fake key `sb_test_key_xxx` only. No real secret was used, written,
or asked for anywhere.

## Verdict: ✅ BUILD COMPLETE — all six items done, all suites green

| # | Item | Status |
|---|------|--------|
| 1 | P0 login gate (soft gate) | ✅ Done, proven in CDP §B/C/F |
| 2 | Admin ↔ Supabase stats (WIRING.md §3) | ✅ Done, proven in CDP §H (mocked) |
| 3 | Interactive front-screen banner | ✅ Done, proven in CDP §D |
| 4 | 3 new themes | ✅ Done, contrast proven in CDP §E |
| 5 | Multiple real pages | ✅ Done, proven in CDP §F |
| 6 | Chrome Extension help dot | ✅ Done, proven in CDP §G |

**No conflicts arose between items** — the P0 gate was never in tension with the
others: the banner CTA and the My Space tool buttons both go through the same
gated `openTool()`, and every tool page enforces the gate independently. The P0
gate wins by construction, not by exception.

## 1. Files changed (exact list)

- `app.js` — login gate (`isLoggedIn`/`requireLogin`, gated `openTool` /
  `processTool` / `downloadResult`); banner (`goBanner`/`bannerAction`,
  slide-in + progress bar, pointer swipe/tap, auto-rotate pause/reset);
  extension help steps ×5 languages + `renderExtHelp()`; multi-page guards
  (`renderGrids`/`renderFree`/`renderBanners`/`showView`/`showTab` skip
  missing elements, `pageForTool()`, `?tool=` deep link, `?post=` blog link);
  defensive `init()` (page-aware wiring, `data-page`).
- `style.css` — 3 new themes (royal/ocean/rose + Rose white-button override +
  animated hero gradients); banner animation/deco/progress CSS; `.pagenav`;
  `.ext-help-dot` / `.ext-help-pop`.
- `index.html` — rewritten as Home: page nav, 8-theme select, ext button +
  help dot (hero + footer), most-used + For You + More grids only (no
  PDF/photo grids — the split is real), shared chunks marked for the generator.
- `pdf-tools.html`, `photo-tools.html`, `exam-india.html`, `blog.html`,
  `myspace.html` — NEW, generated from `index.html` shared chunks by
  `/tmp/tkp-test/gen-pages-v26.py` (re-run after editing a shared chunk).
- `admin.html` — supabase-js `2.120.0` script tag; warn box updated; new
  "Supabase — real all-user stats" card + `SB_ADMIN_KEY='tkp-sb-service-key'`
  logic (separate service-key client, SELECT-only, `esc()` on all DB strings).
  GitHub publish + finance ledger untouched.
- `supabase/WIRING.md` — §3 checkbox DONE + new §11 (v2.6.0 summary); title → v2.6.0.
- `README.md` — version → v2.6.0; 8 themes; pages list; soft-gate note; ext help dot.
- `TEST-REPORT-v2.6.md` — this file.
- NOT touched: `supabase/schema.sql` (no DB change), `supabase/client.js`,
  `config.json`, `extension/` (no code change — steps were verified against it).

## 2. Node suite — 10/10 PASS ✅

`cd ~/workspace/tools-ka-pitara/tests && NODE_PATH=/tmp/tkp-test/node_modules node test-node.cjs`
— Merge 1+10=11 pages, compress re-save, metadata strip, protect/unlock
round-trip (3 checks), PDF-to-text, 2× HEIC, PDF Editor re-open. Unchanged from
v2.5.x; `node --check app.js` also clean.

## 3. Headless-Chrome CDP suite — 57/57 PASS ✅, zero page JS exceptions

`node /tmp/tkp-test/cdp-test-v26.mjs` — fresh Chrome profile, test copy
`/tmp/tkp-test/site-v26` on `127.0.0.1:8903` (CDN libs vendored; verified the
copy's `index.html` differs from the repo only by the CDN→`vendor/` rewrites,
and `supabase/client.js` is byte-identical). Full log in
`/tmp/tkp-test/cdp-v26-results.json`.

### §A — logged-out browsing (9/9)
Home renders 7 cards (most-used 5 + More 2), no `#pdfGrid`/`#photoGrid`;
freeline + banner copy sell no Pro/login; `initSupabase()` true, `sbOk()` false
(pitara not exposed); 6-link page nav; language switch to Hindi works logged
out; blog page loads separately (4 cards) and an article opens logged out.

### §B — P0 gate, logged out (4/4) — the logged-out-block proof
- **B1:** `openTool('merge')` → login panel opens with
  "Pehle login kar bhai — tools use karne ke liye pehle login karo.", workbench
  stays hidden.
- **B2:** blocked open logs NO recent (`tkp-recent` has no `merge`).
- **B3:** `processTool()` with a file set → blocked, `resultBlob===null`, result
  hidden — **ZERO output produced**.
- **B4:** `downloadResult()` with a result blob preset → **ZERO files
  (anchor clicks = 0)**, login panel shown.

### §C — gate, logged in via local/OFFLINE login (4/4)
`isLoggedIn()` true with `tkp-user` set; `openTool('merge')` opens the
workbench; merging `kit-sample-1page.pdf` + `kit-sample-10page.pdf` produces a
**valid 11-page PDF** (`%PDF-`, `PDFDocument` page count 11); download fires
exactly once and the free counter goes **3 → 2**.

### §D — interactive banner (7/7)
Active banner has slide-in animation (`bannerInRight`) + progress-bar animation
(`bannerProg`, 5s); opacity changes over time (0 → 1 on entry); dot 2 jumps to
banner 2; pointer swipe left changes banner (2 → 0 wrap); auto-rotate advances
on its own timer (verified with a shortened 1.2s timer hook); tapping the CTA
opens the linked tool (PDF Editor workbench); banner copy still sells no
Pro/login after interaction.
Note: the D6 check passed; its detail string shows a transient CDP artifact
(`TypeError: Cannot read properties of null` on a detail-only re-read of
`#wbTitle`, while the condition in the same call confirmed "PDF Editor") — a
harness re-read quirk, not a product defect.

### §E — themes (3/3) — contrast per theme (WCAG ratio, settled values)
Measured in-page (computed styles; 700ms settle — the first run measured at
150ms mid-transition because `body` has a 0.3s theme transition, and was
re-run correctly; the mid-transition numbers were a measurement error, not a
theme defect).

| Theme | Text / bg | Muted / bg | Primary btn | Nav active |
|---|---|---|---|---|
| dark | 16.61 | 7.50 | 9.32 | 9.32 |
| light | 18.56 | 7.33 | 6.15 | 6.15 |
| midnight | 16.90 | 8.04 | 7.19 | 7.19 |
| forest | 16.05 | 8.92 | 6.79 | 6.79 |
| sunset | 15.94 | 8.58 | 6.88 | 6.88 |
| royal (new) | 16.79 | 9.79 | 7.15 | 7.15 |
| ocean (new) | 16.15 | 8.90 | 10.14 | 10.14 |
| rose (new) | 14.60 | 5.41 | 4.70 | 4.70 |

All text/button/nav ratios ≥ 4.5:1 (AA). Rose uses white button/nav text by
design (dark text on #e11d48 would be ~3:1). Picker lists all 8 themes; Royal
hero has the animated gradient (`heroShift`).

### §F — multi-page (10/10)
`pdf-tools.html` 18 own cards only, `photo-tools.html` 7, `exam-india.html` 4
(each with the correct nav link `.active` and the other grids absent); My Space
has `#mySpaceBody` + fav/recent and no tool grids; blog has 4 blog cards and
zero tool cards; nav click blog → photo-tools loads; **gate holds on the PDF
page logged out** (`openTool('compress')` → login prompt, workbench hidden);
theme Royal + language Hindi + login + free counter 2 **persist across a page
navigation** (home → photo-tools).

### §G — extension help dot (6/6)
Dot sits right of the extension button (button right 673, dot left 681, same
row); a dot exists on every page (footer copy checked on pdf + blog pages);
tap opens **6 steps** containing "Load unpacked" and "Developer mode"; tap
again closes; steps switch to Hindi with the language; at **390px mobile**
the open popup sits inside the viewport (left 33, right 373) with
`documentElement.scrollWidth` = 390 — no horizontal overflow/clipping.
Steps verified against the real extension: the site builds the ZIP in-browser
(`downloadExtension()` via JSZip from `manifest.json` + `popup.html` +
`popup.js`); the popup is quick links to the site tools + its own separate
3/day counter (`chrome.storage.local` in `popup.js`) — the steps say exactly
that, not a generic install flow.

### §H — admin Supabase stats, mocked (13/13)
Admin loads behind the PIN; with **no key**: honest "(this device)" banner,
status "Not connected", **zero Supabase calls recorded by the stub and zero
network requests to `supabase.co`**, device-only stats still render. Saving
the fake key `sb_test_key_xxx` via the UI: status "Connected", canned stats
render (42 users, 128 opens, 57 downloads, downloads-today 3, most-used Merge
PDF ×5, plan distribution incl. `pro_monthly`, recent-users table with the
`<script>alert(1)</script>` name rendered escaped). The recorded
`createClient` call proves the separate client: `db.schema='pitara'`,
`auth.persistSession=false`, `auth.autoRefreshToken=false`. Wrong key
(`sb_test_key_WRONG`): clear "Error — Invalid API key", local stats stay
visible. Clear removes the key from storage. Finance ledger + GitHub publish
UI untouched.
**Stub caveat (honest):** the canned "new users today" showed 9, not the canned
3 — the stub distinguishes today/week by slicing the date part of the `gte`
value, but the product correctly sends an IST-midnight **timestamp**, whose UTC
date part is the previous day. The product code is right (Supabase compares
timestamps); the stub's date-part heuristic is what mismatched. So the
today-vs-week split is proven only as "the count queries ran and rendered",
not as exact canned numbers; the exact split needs the live DB. The
downloads-today figure (3 = 2+1 from `usage_daily` rows) is exact.

## 4. Secret grep — no hardcoded secrets ✅

`grep` over `app.js` + `admin.html` for `sb_…` / `ghp_` / `service_role` values:
only hits are the **placeholder text** `sb_secret_…` in the key input's
placeholder, the pre-existing `ghp_…` placeholder on the GitHub token input,
the words "service_role key" in labels/copy, and the localStorage key name
`tkp-sb-service-key` (line 170). No real key, token, or password value exists
in any repo file. The service key appears ONLY as that localStorage key name
and input handling.

## 5. Old tester harness (`/tmp/tkp-test/harness.cjs`) — 3 known-stale FAILs, not regressions

The harness (tester-owned, not part of the required suite) now stops at §11
with 3 FAILs, all asserting behaviour this build intentionally changed or that
was already stale:
1. `canDownload() true at 0 when logged in` — asserts the v2.5.0 login bypass
   that v2.5.1 deliberately removed (Free cap applies to logged-in users too).
2. `applyLang(en) then renderFree keeps extnote at 5` — asserts the old extnote
   copy ("Same login, same 3 free/day") that v2.5.2 deliberately removed.
3. `openTool(merge): workbench shown` — calls `openTool` with no login and
   expects the workbench; the v2.6.0 P0 gate correctly blocks it (the harness
   then crashes reading the empty recents key).
None is a product defect; the harness was not updated because it is
tester-owned and the required suites (node 10/10 + CDP 57/57) are green.

## 6. What is NOT proven (plain statement)

- **Live cross-device sync is still unproven and stays unproven:** the `pitara`
  schema is still not API-exposed (`sbOk()===false` in the live-config check);
  no live signup/login was attempted across two real browsers; no live signup
  probes were run (auth signup was rate-limited 429 earlier, email
  confirmation is ON). Nothing here may be read as "sync works".
- **Admin live stats are proven only against the mocked stub** (canned rows,
  fake key, no network). The real service-key path against the live DB —
  including the IST today/week split (see §H caveat) — needs the owner to
  paste his real key on his device and confirm the numbers.
- **Live (non-mocked) banner/theme/page behaviour on the deployed GitHub Pages
  URL** was not checked — all browser evidence is from the local test copy
  served on `127.0.0.1:8903`. The copy was verified to differ from the repo
  only by CDN→`vendor/` rewrites (+ the admin stub + worker path).
- No real user data, real key, or real payment was involved at any point.

## 8. Coordinator addendum — live-probe correction (2026-12-06 ~20:10 IST)

The builder's §6 statement "pitara schema is still not API-exposed
(PGRST106)" is OUTDATED. The coordinator re-probed live before pushing:
- `GET /rest/v1/profiles` + `Accept-Profile: pitara` (anon key) → HTTP 401
  `{"code":"42501","message":"permission denied for schema pitara"}`.
  42501 is NOT PGRST106: the schema IS exposed now (dashboard: 3 of 3
  schemas, 5 of 5 tables, set 2026-12-06 19:32–19:43 IST), but the
  anon/authenticated roles have no USAGE grant on the schema — and
  `schema.sql` contained ZERO `GRANT` statements (grep: 0 hits).
- Auth health with the same key → HTTP 200 GoTrue v2.199.0, so the key
  and project are fine; only the schema grants are missing.
- Fix applied by the coordinator in this build (no builder re-run):
  `supabase/schema.sql` §9 — `GRANT USAGE ON SCHEMA pitara`,
  table/sequence grants + default privileges, `GRANT EXECUTE` on
  `pitara.record_download(uuid, date, int)` to anon/authenticated.
  RLS policies unchanged and still govern row access. `WIRING.md` §6/§4/§11
  updated to the 42501 finding.
- OWNER STEP STILL OWED: re-run `supabase/schema.sql` once in SQL Editor
  to pick up the grants; until then the site still runs in local mode.
  After the re-run, `sbOk()` should turn true — re-probe before claiming
  sync works. Live signup/login sync remains UNPROVEN (no probes run).

## 7. Evidence / artefacts

- This report: `~/workspace/tools-ka-pitara/TEST-REPORT-v2.6.md`
- Node suite: `~/workspace/tools-ka-pitara/tests/test-node.cjs` (10/10)
- CDP suite: `/tmp/tkp-test/cdp-test-v26.mjs` (57/57) + results
  `/tmp/tkp-test/cdp-v26-results.json`
- Test-copy builder: `/tmp/tkp-test/build-site-v26.sh`; mocked supabase-js
  stub: `/tmp/tkp-test/site/vendor/supabase-stub.js` (test-only, never in repo)
- Page generator: `/tmp/tkp-test/gen-pages-v26.py`
- Test copy served during the run: `/tmp/tkp-test/site-v26` (port 8903)
- Debug probe for the merge path: `/tmp/tkp-test/dbg-merge.mjs`

---
*Builder disclosure: I am the agent that built this v2.6.0 work, and this report
is my own test evidence for it. It is not an independent review — the
Senior Developer + Founder/Operator reviewer panel and the Task Supervisor
gate still apply to the whole build before it reaches the owner.*
