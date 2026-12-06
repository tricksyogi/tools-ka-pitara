# TEST REPORT — Tools Ka Pitara v2.6.4

Date: 2026-12-07 (IST, early hours). Builder: fix-builder subagent (PDF-tools thread).
Scope: the 3 owner-approved defects ONLY. No new features, 3/day limit unchanged,
no payment/checkout (Pro stays "coming soon", nothing sold).

Baseline: GitHub `tricksyogi/tools-ka-pitara`, head `52aae5ad` (v2.6.3).
Local source `~/workspace/tools-ka-pitara/` was verified byte-identical to live
before editing: remote `app.js` fetched from `main` = 114,621 B, and a full
`diff` of remote HEAD vs local showed ONLY the v2.6.4 changes below
(no divergence, no concurrent writes; head still `52aae5ad` at push time).

## 1. Defects, root causes, fixes

### D1 — Confirmation email link lands on 404 (tricksyogi.github.io/)
- **Repro (code):** `supabase/client.js:47` called
  `sb.auth.signUp({ email, password })` with NO redirect — Supabase fell back
  to the dashboard Site URL and the link landed on the Pages root (404).
- **Fix (`supabase/client.js`):** `sbSignUp` now passes an explicit
  `emailRedirectTo` = the directory of the page the user signed up from
  (`window.location.origin + pathname` with the filename stripped).
  On Pages that is exactly `https://tricksyogi.github.io/tools-ka-pitara/`.
- **Trap found by testing:** the first version used the old two-argument form
  `signUp({email,password}, {emailRedirectTo})`. Headless interception proved
  it sends NO `redirect_to` — supabase-js **v2.120.0** takes ONE argument and
  destructures `{email,password,options}` (verified in the bundled auth-js).
  Fixed to `signUp({ email, password, options: { emailRedirectTo: dir } })`.
  After the fix the intercepted signup request URL is
  `…/auth/v1/signup?redirect_to=http%3A%2F%2F127.0.0.1%3A8905%2F`.
- **Verification:** headless C1 check (see §3) — the exact request the client
  sends now carries `redirect_to` = the page directory. The request was
  ABORTED by interception: **no account was created, no email was sent, no
  signup probe was burned** (rate-limit 429 risk avoided).
- **NOT yet verified end-to-end (owner step owed):** the email link itself can
  only be proven by one real signup + clicking the link in the inbox.
  Also needs a dashboard confirm (see §5).

### D2 — QR Maker dead (Process does nothing)
- **Repro (headless Chrome, pre-fix):** logged in (offline local login),
  opened QR Maker, typed text, pressed Process → alert
  `Pehle file choose karo.` and NO result. With a dummy file chosen, the same
  branch produced a perfect QR (`QR code for: https://example.com`,
  PNG data URL). The qrcode library itself loads fine
  (`typeof qrcode === 'function'`, jsDelivr 200).
- **Root cause:** `processTool()` (`app.js:647`) ran
  `if(!files.length){alert('Pehle file choose karo.');return;}` BEFORE the
  tool dispatch — QR needs no file, so it could never run. Same for Hindi
  Font Fix (pasted text, no file).
- **Fix (`app.js`):** `NO_FILE_TOOLS = new Set(['qr','hindifont'])`; the guard
  now exempts them (null-safe on `currentTool`). QR branch also guards a dead
  qrcode CDN with a plain-language message instead of throwing, and trims the
  input (empty input still falls back to `https://roastmyresume.site`).
- **Verification:** headless Q1/Q2 (text + URL) both produce a visible QR
  image + working download; H1 proves Hindi Font Fix also works file-less;
  G1 proves the file guard still blocks file tools (Merge with no file still
  asks for a file). Zero page JS exceptions.

### D3 — 4th download block is silent
- **Repro (headless Chrome, pre-fix):** with `tkp-free = {used: 3}` (0 left),
  Download button was ENABLED and no limit element existed on the page.
- **Root cause:** the block only surfaced as a JS `alert()` (server-side
  `record_download()` raises `free daily limit reached`, the catch alerts
  `limitMsg()`), and nothing on the page changed — no visible message, button
  stayed enabled. The old `limitMsg()` was Hinglish-only.
- **Fix (`app.js`, 5 HTML pages, `style.css`):**
  - `LIMITMSG` + `LIMITPRO` in all 6 languages (en/hi/hing/ur/pa/fr, same
    pattern as `FREELINE`); `limitMsg()` is now localised. Limit stays 3/day,
    IST midnight reset — unchanged.
  - New `<p class="limit-note hidden" id="limitNote">` under Download on all
    5 workbench pages (index, pdf-tools, photo-tools, exam-india, myspace).
  - `renderFree()` now shows the localised message in `#limitNote` and sets
    `#downloadBtn.disabled = (left===0) || dlBusy` on every counter/language
    change. `setResult()` refreshes it for each new result.
  - `downloadResult()`: the Supabase limit-error branch now sets
    `sbFreeLeft=0` + `renderFree()` (message + disabled state even if the
    cached counter was stale), then alerts as before. The `finally` no longer
    blindly re-enables the button — it clears `dlBusy` and calls
    `renderFree()`, which re-enables only if downloads remain. The `dlBusy`
    flag keeps `renderFree()` from re-enabling the button mid-flight and
    breaking the double-click guard.
  - CSS: `.btn:disabled{opacity:.45;cursor:not-allowed}`,
    `.limit-note{color:#ff6b5e;font-weight:700}`.
- **Verification:** headless L-en/hi/hing/ur/pa/fr — at 0 downloads the
  message shows in each language and Download is disabled; L3 — forcing a
  download at 0 shows the localised alert and the counter stays 3 (0 left).

## 2. Node tests — 17/17 PASS

Command: `NODE_PATH=/tmp/tkp-test/node_modules node tests/test-node.cjs`
(Deps `pdf-lib`, `pdfjs-dist@3.11.174`, `heic-convert` were installed into
`/tmp/tkp-test/node_modules` — the repo has no `node_modules`; the harness
needs them on `NODE_PATH`. Baseline before the fix was 10/10 with the same
setup.)

Original 10 — all PASS (Merge 11 pages, Compress valid, Remove Metadata,
Protect no-pass / with-pass / wrong-pass, PDF-to-Text, HEIC ×2, PDF Editor).
New v2.6.4 static checks (7) — all PASS:
- QR: file guard exempts no-file tools (qr, hindifont)
- QR: missing qrcode library shows a message instead of throwing
- Limit: message localised in all 6 languages
- Limit: `renderFree()` shows `#limitNote` and disables Download at 0
- Limit: download `finally` restores via `renderFree()` (no blind re-enable)
- Limit: `#limitNote` on all 5 workbench pages + disabled CSS
- Confirm: `sbSignUp` passes `emailRedirectTo` = page directory

## 3. Headless Chrome checks — 19/19 PASS

Command: `node tests/cdp-v264.mjs` (exit 0). Chrome: Chrome-for-Testing
headless shell 153 from the Playwright cache (`CHROME` env override supported).
Serves the REAL repo files over HTTP on 127.0.0.1; CDN scripts are the exact
bytes the live site loads (same versions as `index.html`, cached to
`/tmp/tkp-test/cdn`) served by Fetch interception, because the sandbox egress
proxy breaks Chrome's TLS. `*.supabase.co` blocked so login takes the offline
local path — no real account touched. Full results:
`/tmp/tkp-test/cdp-v264-results.json`.

| Check | Result |
|---|---|
| env: qrcode lib loaded | PASS |
| env: supabase-js loaded | PASS |
| login: offline local login succeeds | PASS |
| Q1 QR text → result + QR image, no file needed | PASS (`QR code for: Hello Pitara`) |
| Q1 QR text: no file-guard alert fired | PASS |
| Q2 QR URL → result + QR image | PASS (`QR code for: https://example.com/some/page?x=1`) |
| Q3 QR download: counter 3 → 2, file `qr.png` downloaded | PASS |
| H1 hindifont converts pasted text with no file | PASS (`k` → `क`) |
| G1 Merge with no file still asks for a file | PASS (regression guard) |
| L-en/hi/hing/ur/pa/fr limit at 0: message + Download disabled | PASS ×6 (exact strings in report output) |
| L3 download at 0: localised alert, counter stays 0 | PASS (`used 3 -> 3`) |
| C1 signup request carries `redirect_to` = page directory (aborted, no account made) | PASS (`…/signup?redirect_to=http%3A%2F%2F127.0.0.1%3A8905%2F`) |
| C1 login message shows offline fallback (request aborted, not sent) | PASS |
| No page JS exceptions during the whole run | PASS |

Pre-fix repro (same harness, before the fix) confirmed D2 and D3:
QR → `Pehle file choose karo.` alert, no result; at 0 downloads Download
was enabled and no `#limitNote` existed.

## 4. Files changed (v2.6.4)

- `app.js` (+2,734 B net) — NO_FILE_TOOLS guard, qrcode guard, LIMITMSG/LIMITPRO
  + localised `limitMsg()`, `renderFree()` limit UI, `dlBusy`, `setResult()` +
  `downloadResult()` limit wiring.
- `supabase/client.js` — `sbSignUp` passes nested
  `options: { emailRedirectTo: <page directory> }`.
- `index.html`, `pdf-tools.html`, `photo-tools.html`, `exam-india.html`,
  `myspace.html` — `<p class="limit-note hidden" id="limitNote">` under Download.
- `style.css` — `.btn:disabled`, `.limit-note`.
- `tests/test-node.cjs` — 7 new v2.6.4 static checks (10 → 17).
- `tests/cdp-v264.mjs` — NEW headless end-to-end suite (19 checks).
- `TEST-REPORT-v2.6.4.md` — this file.

Nothing else changed. 3/day limit, Pro "coming soon", no checkout added.

## 5. Still owed (owner / post-push)

1. **Supabase Dashboard check (owner, in his browser — 2 min):**
   Authentication → URL Configuration → confirm **Site URL** =
   `https://tricksyogi.github.io/tools-ka-pitara/` and **Redirect URLs**
   includes `https://tricksyogi.github.io/tools-ka-pitara/` (or
   `https://tricksyogi.github.io/tools-ka-pitara/**`). If either is the bare
   root `https://tricksyogi.github.io/`, the confirmation link will keep
   landing on the 404 even with this code fix, because Supabase ignores a
   `redirect_to` that is not allowlisted.
2. **One real signup click-through (after push + Pages deploy):** create an
   account with a test email, open the confirmation email, click the link —
   it must land on `https://tricksyogi.github.io/tools-ka-pitara/` (not the
   root 404). One attempt max was allowed and NOT used — the request-level
   proof in §3 was done by aborting the request instead.
3. **Live verification after Pages deploy** — DONE 2026-12-07 ~00:50 IST, see §6.

## 6. Push + live verification

- Push: commit `v2.6.4` to `main` via the GitHub connector snapshot push
  (see sync record `~/workspace/tools-ka-pitara.muse-github-snapshot-sync.json`).
  Commit SHA: `936efb47049dcc0551b2ef14c408659695c884ea`
  (https://github.com/tricksyogi/tools-ka-pitara/commit/936efb47049dcc0551b2ef14c408659695c884ea),
  pushed 2026-12-07 ~01:15 IST; GitHub HEAD confirmed at this SHA.
  11 files in the snapshot (see §4).
- Live verification (GitHub Pages redeployed ~00:46 IST; live `app.js`
  117,348 B with `NO_FILE_TOOLS`; live bytes `cmp`-identical to local for
  `index.html`, `app.js`, `style.css`, `config.json`, `supabase/client.js`):
  the same 19-check headless suite was re-run against the LIVE origin
  `https://tricksyogi.github.io/tools-ka-pitara/` (live bytes served to
  headless Chrome via Fetch interception because the sandbox egress proxy
  breaks Chrome's TLS to the live host; the browser's origin was genuinely
  the live origin) — **19/19 PASS**, results
  `/tmp/tkp-test/cdp-v264-live-results.json`:
  - [x] QR Maker works live (text + URL) with visible QR + download
        (counter 3 → 2, `qr.png` downloaded).
  - [x] At 0 downloads the limit message shows in all 6 languages and
        Download is disabled; forced download at 0 alerts the localised
        message and the counter stays 0.
  - [x] Signup request from the LIVE page carries
        `redirect_to=https%3A%2F%2Ftricksyogi.github.io%2Ftools-ka-pitara%2F`
        (request aborted — no account created, no email sent).
  - [ ] Confirmation-link target — only provable by owner step 2 in §5
        (one real signup + click the link in the inbox).
- Report completion commit: `4eb5fd0955cb9f6660a5bab29d13e01a4e5de0dd`
  (https://github.com/tricksyogi/tools-ka-pitara/commit/4eb5fd0955cb9f6660a5bab29d13e01a4e5de0dd).
