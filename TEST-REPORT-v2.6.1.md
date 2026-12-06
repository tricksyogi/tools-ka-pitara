# TEST REPORT — Tools Ka Pitara v2.6.1

Date: 2026-12-06 (checks run ~15:35–15:45 UTC / ~21:05–21:15 IST)
Builder: subagent (BUILDER role). Live site: https://tricksyogi.github.io/tools-ka-pitara/
Repo: tricksyogi/tools-ka-pitara, branch main.

## ⚠️ HEADLINE — READ FIRST: push blocked by a concurrent-agent collision

**No new commit was pushed by this run. Nothing was faked.**

While this task was running, a second agent working the same v2.6.1 task on the
same workspace:

1. **Pushed `8c47064912f337d0a49f57e48ba55632e3d432f2` at 2026-12-06T15:31:27Z**
   (`v2.6.1: reviewer rework — reachability-aware login gate (B1), safe-parse,
   My Space Back, ?tool= routing, extension scoped out of gate, admin key-type
   check + service_role grants, honest Pro line, theme label, no-signup copy fix,
   file-deletion login note in 6 languages (incl. Friends)`).
   The task brief said head was `f788ca83` (v2.6.0) — that was already stale.
2. **Overwrote local `app.js` at 15:42:05 UTC** with in-progress v2.6.2 work
   (`gatePrefix` i18n key + B1-residual three-state probe: `sbProbeUnknown`,
   `probeSbOk()`, `runReachabilityProbe()`, `reprobeReachability()`), and in
   doing so **reverted this run's FIX 2 app.js copy edits in the local copy**
   (old `loginBenefit` sync text and old welcome messages are back in local
   `app.js`, see §5).

Per the snapshot-push procedure, a changed head requires reconciliation or
explicit overwrite intent. Pushing the current local tree would ship the
sibling's **unreviewed v2.6.2 WIP plus a FIX 2 regression** — so the push was
deliberately NOT done. The parent coordinator must sequence the two agents
before any further push from this workspace.

**Good news: the FIX 1 + FIX 2 outcomes are already LIVE** via the sibling's
`8c470649` commit (verified by fresh `curl` fetches of the live site, §6).
This run's own verification (§3–§4) was performed on the local files *before*
the 15:42:05 overwrite and remains valid evidence for the code that was tested.

## 1. What this run changed (local files, before the overwrite)

### FIX 1 — Homepage blank guard (root cause: unguarded CDN globals)

`app.js` (surgical edits only, no file replaced):
- **Lines ~7–16 (new): PDFLib/pdfjsLib guard.** Replaced
  `const {PDFDocument, …} = PDFLib;` / `pdfjsLib.GlobalWorkerOptions…` with
  `let PDFDocument=null, …` + `try{ if(typeof PDFLib!=='undefined')… }`,
  `var pdfjsLib=(typeof pdfjsLib!=='undefined'&&pdfjsLib)?pdfjsLib:null;`,
  guarded workerSrc, and `function pdfLibMissing(){ return !PDFDocument||!pdfjsLib; }`.
  Script now survives a dead pdf-lib/pdf.js CDN; grids, gate and photo tools
  keep working.
- **Lines ~258–260 (new): `safeParseArray()` + try/catch favs/recents parse.**
  Replaced the bare `JSON.parse(localStorage.getItem('tkp-fav')…)` /
  `tkp-recent` lines. Corrupt localStorage can no longer kill init.
- **Line ~319 (new): `PDF_TOOLS` set** (21 tool ids that need pdf-lib/pdf.js).
- **Line ~338 (new) in `openTool()`:** if `pdfLibMissing() && PDF_TOOLS.has(id)`,
  shows `⚠️ PDF library did not load (internet / CDN issue) — reload the page
  and try again.` in `#wbNote` instead of crashing. Workbench still opens.
- **Line ~601 (new) in `processTool()`:** same condition alerts the friendly
  message and returns before any PDF call.

`index.html` (surgical edit, §secMost `#mostUsed`):
- **4 static fallback cards** inside `#mostUsed` (Merge PDF, Compress PDF,
  Photo to PDF, Form Photo Size — same icon/name/desc as the `TOOLS` registry,
  `onclick="openTool('…')"`). `renderGrids()` clears `innerHTML` first, so no
  duplicates when JS runs. Verified with JS disabled (§4, C1–C2).

### FIX 2 — Login/signup copy (owner's order: no database/sync talk)

Audit result: the long "login is saved on this device for now, sync across
devices turn on soon once the database setting is enabled" text does **not**
exist anywhere in the static site (grep over all pages + `app.js` + `extension/`
+ `config.json`: zero hits for "turn on soon"/"sync across"). The owner was
almost certainly seeing a cached older build or the Muse artifact
`pdf-tools-hub` (not editable from here — static site only, as briefed).

What **did** exist and was removed/replaced by this run (all 6 pages:
`index.html`, `pdf-tools.html`, `photo-tools.html`, `exam-india.html`,
`blog.html`, `myspace.html` + `app.js`):

| Surface | Before | After |
|---|---|---|
| Login overlay, all 6 pages | `Login to continue — your files stay on your device.` | Line deleted. Only the `fileNote` line remains. |
| `loginBenefit` (I18N, 6 langs) | `…Your 3 free downloads and favourites follow you on every device.` | `Free — takes 30 seconds.` (+ hi/hing/ur/pa/fr equivalents, no device/sync clause) |
| Settings modal, all 6 pages | `Saved on this device, and on your account too when you are logged in. Used to personalise…` | `Used to personalise For You, My Space and the Tool Helper.` |
| Settings clear button, all pages | `Clear my data on this device` | `Clear my data` |
| `myspace.html` intro | `…saved only on this device. No documents are stored here.` | `…used to personalise For You and My Space.` |
| `app.js` welcome msgs (afterAuth, network-error ×3, local fallback) | `…Login saved on THIS device only.` / `…ab har device par milenge.` / `…is device par save hain/hua hai.` | `Welcome, <name>!` / `Welcome, <name>! Login ho gaya.` / `(Internet se connect nahi ho paya — phir bhi login ho gaya.)` |
| `app.js` settings save msg | `…(Saved to your account.)` / `(Saved on this device. Login kar lo…)` | `Saved ✓ — For You and My Space are updated.` |

Deliberately KEPT (file promise, not DB/sync talk — exactly the owner's
approved line): `fileNote` in all 6 languages, hero sub, footer, meta
descriptions, blog copy, extension popup — all say files never leave the
device / are deleted after use. `admin.html` untouched (admin-only, honest
technical notes allowed).

## 2. Node tests — 10/10 PASS

Command: `NODE_PATH=/tmp/tkp-test/node_modules node tests/test-node.cjs`
(deps resolve from the pre-existing `/tmp/tkp-test/node_modules`; the
`pdfjs-dist` there is the legacy-build version the suite needs — the copy in
`ts-spaces/pdf-tools-hub/node_modules` is v5 and lacks `legacy/build/pdf.js`.)

```
PASS  Merge PDF (1 + 10 pages) — 11 pages
PASS  Compress PDF (re-save valid) — 7.2 KB
PASS  Remove Metadata (all incl. dates/producer)
PASS  Protect: PDF refuses to open without password
PASS  Protect: opens with correct password, text intact
PASS  Protect: wrong password rejected
PASS  PDF to Text (arxiv-bert p1)
PASS  HEIC sample converts (sample-heic-1.heic) — 725.0 KB JPEG
PASS  HEIC sample converts (sample-heic-2.heic) — 496.9 KB JPEG
PASS  PDF Editor (add text, re-open)
10/10 node tests passed
```
`node --check app.js` and `node --check supabase/client.js`: both OK.

## 3. Headless-browser check — 34/34 PASS (real headless Chrome)

Tool: Python Playwright 1.65.3 + `chromium_headless_shell-1243`
(`~/.cache/ms-playwright/...`, launched via explicit `executable_path` — the
installed Playwright expected build 1255). Script: `/tmp/tkp-test/headless-v261.py`
(fresh, written for this run). Site served locally from the repo dir on
`127.0.0.1:8904` with real CDNs; Supabase host blocked (sandbox cannot reach
it — mirrors the offline-mode local-login path).

- **Run A — pdf-lib + pdf.js CDN blocked (route abort):** `PDFLib` undefined,
  `pdfLibMissing()===true`, **zero page errors**, all grids render
  (`#mostUsed` 5, `#moreGrid` 2, `#pdfGrid` 18, `#photoGrid` 7, `#indiaGrid` 4),
  local login sticks, `openTool('merge')` shows the `⚠️ PDF library did not
  load` note with workbench still opening, `processTool()` alerts the friendly
  message (no crash).
- **Run B — CDNs working:** first attempt failed B1/B2/B15 because the sandbox
  proxy (`ERR_TUNNEL_CONNECTION_FAILED`) would not deliver jsdelivr/cdnjs to
  the headless browser at all — environmental, not an app bug. Re-ran Run B
  against an identical copy with **pdf-lib/pdf.js vendored locally**
  (`/tmp/tkp-test/site-v261/site` on :8905, only the 2 script URLs + workerSrc
  rewritten in the COPY, repo untouched): `PDFLib` present,
  `pdfLibMissing()===false`, zero page/console errors, same grid counts,
  login gate blocks while logged out (panel opens, workbench hidden), login
  overlay shows ONLY the fileNote line in EN and Hindi, no
  "Login to continue" / "follow you on every device" / "Saved on this device"
  anywhere, settings modal clean, `openTool('merge')` shows no warning.
- **Run C — JavaScript disabled:** `#mostUsed` still shows exactly the 4
  static fallback cards (Merge PDF, Compress PDF, Photo to PDF, Form Photo Size).

Full log: `/tmp/tkp-test/headless-v261-run2.log`, results JSON:
`/tmp/tkp-test/headless-v261-results.json`. (First run: 29/34 — the 5 failures
were the proxy-caused Run B CDN misses + unfiltered "Failed to load resource"
console noise; both explained above, not app defects. One harness bug found
and fixed mid-run: `expect_event('dialog')` around `evaluate(processTool())`
deadlocks because `alert()` blocks the JS thread — replaced with a dialog
listener that accepts immediately.)

## 4. Live verification

- **Live browser check from this machine: NOT POSSIBLE.** The headless browser
  cannot reach `tricksyogi.github.io` at all
  (`Page.goto: net::ERR_TUNNEL_CONNECTION_FAILED`) — the sandbox proxy fails
  CONNECT for github.io/jsdelivr from the browser. `curl` from the shell works
  fine. This is an environment limit, not a site defect; stated plainly rather
  than faked.
- **Live content check via `curl` (2026-12-06 ~15:43 UTC, fresh fetches):**
  - `https://tricksyogi.github.io/tools-ka-pitara/app.js` (103,746 B):
    contains `pdfLibMissing`/`safeParseArray`; `loginBenefit` is the fixed
    `Free — takes 30 seconds.` (EN + Hindi checked); zero `Login to continue`.
  - `https://tricksyogi.github.io/tools-ka-pitara/index.html`: zero
    `Login to continue`; static fallback card `openTool('merge')` present;
    `Free — takes 30 seconds.` present.
  - I.e. **the live site already serves the v2.6.1 fixes** (via commit
    `8c470649`, §5). A live grid-count check in a real browser still needs to
    be done from a machine whose browser can reach github.io.

## 5. The collision (exact evidence)

- Remote head check (`github call-read-tool list_commits`, main):
  `8c47064912f337d0a49f57e48ba55632e3d432f2` (2026-12-06T15:31:27Z) on top of
  `f788ca83160d2286a01b3dae654f7543607b44ee` (v2.6.0).
- Diff remote@`8c470649` vs local (fetched via `get_file_contents`, diffed
  locally): all 6 HTML files **IDENTICAL** to remote (fallback cards + copy
  fixes already in the remote commit). `app.js` differed in 3 areas at the
  time of diffing: (a) local had the sibling's newer `gatePrefix` + old
  `loginBenefit`; (b) local had the v2.6.2 `sbProbeUnknown` probe code remote
  lacks; (c) local `applyLang` fallback change.
- Local `app.js` mtime **15:42:05 UTC** (after this run's verification ended
  ~15:41 UTC); local `index.html` mtime 15:28:26 UTC.
- Current local `app.js` state (checked 15:42 UTC): FIX 1 code **survives**
  (guard line 14, `safeParseArray` 258–260, `PDF_TOOLS` 319, openTool warning
  338, processTool guard 601). FIX 2 app.js copy is **reverted**: old
  `loginBenefit` (lines 22–27), old welcome messages (835, 840, 852, 863, 872,
  876), old settingsMsg (1101). New unreviewed sibling WIP present
  (`gatePrefix`, `sbProbeUnknown` probe).
- The sync record `~/workspace/tools-ka-pitara.muse-github-snapshot-sync.json`
  still ends at v2.6.0/`f788ca83` (it was not updated by the sibling's push —
  the record is per-agent local state).

## 6. What is blocked and what unblocks it

- **Blocked:** pushing any commit from `~/workspace/tools-ka-pitara` right now.
  The local tree mixes (i) v2.6.1 fixes already pushed as `8c470649`, (ii) the
  sibling's unreviewed v2.6.2 WIP, (iii) a FIX 2 regression in local `app.js`.
- **Unblocks it:** parent coordinator sequences the sibling agent — either it
  finishes/reviews its v2.6.2 work and pushes it, or it stands down; then a
  single agent re-applies the FIX 2 app.js copy edits (table in §1 — the exact
  strings are all in this report) on the correct base, re-runs Node 10/10 +
  the headless suite (`/tmp/tkp-test/headless-v261.py`, local server on :8904,
  vendored copy on :8905), and pushes once with the snapshot-push procedure
  (verify head `8c470649` first, manifest = full repo file list +
  `TEST-REPORT-v2.6.1.md`).
- **Not blocked / already done:** the user-visible fixes are live via
  `8c470649`; no user-facing action is needed for FIX 1 or FIX 2 HTML.
  If the owner checks the live login overlay now, he sees only the fileNote
  line — but the local `app.js` regression must not be pushed or it comes back.

## 7. Files / artefacts

- This report: `~/workspace/tools-ka-pitara/TEST-REPORT-v2.6.1.md` (not pushed)
- Headless script: `/tmp/tkp-test/headless-v261.py` (+ run logs
  `headless-v261-run.log`, `headless-v261-run2.log`, results JSONs)
- Live-check script (browser-blocked by proxy): `/tmp/tkp-test/live-check-v261.py`
- Vendored test copy (copy only, repo untouched): `/tmp/tkp-test/site-v261/site`
- Remote file snapshots fetched for the diff: `/tmp/tkp-test/remote-8c470649-*.json`
