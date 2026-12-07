# TEST-REPORT — Tools Ka Pitara v2.7.1: Text to Handwriting (new tool)

- **Date:** 2026-12-08 (build + tests ~00:40–01:30 IST)
- **Owner order:** 2026-12-08 00:36 IST — typed notes → realistic-looking handwriting, multiple styles, easy print.
- **Base commit (pre-change, verified):** `7f483a68` (v2.7.0 head, live)
- **New commit SHA:** _to be filled after push — see §8_
- **Live URL:** https://tricksyogi.github.io/tools-ka-pitara/
- **Pre-change verification:** all 10 tracked served files byte-matched the live
  raw-GitHub copies before any edit (`app.js`, `index.html`, `style.css`,
  `config.json`, `exam-india.html`, `photo-tools.html`, `pdf-tools.html`,
  `blog.html`, `myspace.html`, `admin.html` — sha256 identical). Live head
  confirmed via GitHub API as `7f483a68`. Local tree had no `.git` (as in
  prior rounds); push goes via the GitHub connector snapshot push, with the
  sync record at `~/workspace/tools-ka-pitara.muse-github-snapshot-sync.json`.
- **Verdict: 61/61 node tests + 74/74 headless CDP checks pass, 0 failures,
  0 page JS exceptions. No regressions found.**

## §1 What was built

New tool **`handwrite` — "Text to Handwriting"**, in the **Exam & India
Special** section (`cat:'india'`, so it renders in `#indiaGrid` on Home and
on `exam-india.html`), and searchable from every page.

- **Input:** large textarea in the workbench — type or paste notes, English +
  Hindi, multi-paragraph, line breaks preserved. No file needed (added to
  `NO_FILE_TOOLS`, so the drop zone is hidden like QR / Hindi Font Fix).
- **5 styles, all visibly different** (free Google Fonts, linked in the head
  of all 5 workbench pages): Neat Print (Patrick Hand), Casual Cursive
  (Caveat), Fast Scribble (Shadows Into Light), Round / Bubbly (Indie
  Flower), Devanagari / Hindi (Kalam — covers Devanagari).
- **Options:** ink colour (blue / black / dark blue), paper (ruled lines /
  blank / grid), font size (Small / Medium / Large), line spacing
  (Tight / Normal / Wide), A4 page.
- **Live preview:** a notebook-page div under the options — ruled lines
  (with red margin line), grid or blank paper, the chosen font/ink/size/
  spacing, updating on every keystroke.
- **Output:** Download as PNG (single page → `handwriting.png`; multi-page
  → `handwriting-pages.zip` with one PNG per page) and Download PDF (A4)
  (`handwriting.pdf`, one 595×842 pt page per rendered page), plus a
  🖨️ Print button (opens the rendered pages in a new window and prints).
  Result box follows the v2.7 workbench polish: Copy button (copies the
  result summary), Download with limit status, Try Another File reset.
- **Honesty, everywhere it matters:** the tool is a handwriting-*style font
  render, NOT a real person's handwriting. Stated on the tool card (English
  desc + all 5 other languages via `DESC_I18N`), in the workbench hint
  (`WB_HINT`) and in the workbench note (`HW_HONEST`, all 6 languages), and
  in the Tool Helper answer. OCR still cannot *read* handwriting — that
  honesty note is untouched (see §6).
- **Tool Helper:** "handwriting", "notes ko handwriting me badlo",
  "assignment handwriting", "hastlikhit" and the "Handwriting notes" quick
  chip (6th chip) all suggest Text to Handwriting with a direct
  "Open Text to Handwriting →" link. The old helper answer (which sent
  handwriting questions to OCR with "does not work") now links to the new
  tool AND still states OCR reads printed text only.
- **Login gate + limit:** like every tool — opening, processing and both
  downloads prompt login when logged out (fail-closed gate untouched);
  PNG and PDF downloads each count 1 toward the 3/day free limit (IST
  midnight reset), via the same Supabase-DB path for Supabase users
  (fail-closed on DB error) and the local counter otherwise. The PDF
  button also disables at 0, like Download.
- **CDN-blocked fonts:** if Google Fonts is unreachable the tool still
  works — canvas + preview fall back to generic `cursive`, never a blank
  page. `hwEnsureFonts()` caps the font-load wait at 2.5 s and proceeds
  regardless. Proven by the fonts-blocked run in §4 (FB checks).

## §2 Files changed (9 + 1 new test file)

| File | Change |
|---|---|
| `app.js` (143,412 → 158,863 B) | `handwrite` in `TOOLS` (india), `DESC_I18N` (all 6 langs), `SEARCH_KEYS`, `WB_HINT`, `NO_FILE_TOOLS` += handwrite, `HW_HONEST` (6 langs), `HW_STYLES` (5), `hwLayoutLines` / `hwPaginate` / `hwDrawPage` / `runHandwrite` / `downloadHandwritePdf` / `printHandwrite` / `updateHwPreview`, workbench options + live preview, Helper answer + `KW.handwrite` + 6th chip, `NEED_TOOLS.exam` + `PROF_TOOLS` Student/Teacher, `renderFree` disables `#hwPdfBtn` at 0, `resetWorkbench` hides hw buttons, init wiring |
| `index.html`, `exam-india.html`, `pdf-tools.html`, `photo-tools.html`, `myspace.html` | Google Fonts handwriting link in `<head>`; `#hwPdfBtn` + `#hwPrintBtn` in the result box (hidden until this tool runs) |
| `style.css` | `.hw-opts` labels/inputs, `.hw-preview` notebook page, button spacing, mobile padding |
| `README.md` | v2.7.1 paragraph, Exam & India line, Known-limits honesty line (OCR line untouched) |
| `tests/test-node.cjs` | §20 handwriting-answer expectation updated to the new dual answer; §21 added (14 new checks) |
| `tests/cdp-v271.mjs` (new) | v2.7.1 headless suite: 74 checks (see §4) |

Nothing in `config.json`, `admin.html`, `supabase/`, `extension/` was touched.
Free limit still 3/day, Pro prices still null.

## §3 Spec coverage (owner order, item by item)

| Spec item | Status | Evidence |
|---|---|---|
| Exam & India placement + searchable | ✅ PASS | Card in `#indiaGrid`; search finds it for all 7 spec keywords (H1) |
| Large textarea, EN + HI, multi-paragraph, line breaks kept | ✅ PASS | H3 (EN + HI preview); node §21 blank-line/paragraph check |
| ≥5 distinct styles, user-picked | ✅ PASS | H3 — all 5 change the preview font (Patrick Hand / Caveat / Shadows Into Light / Indie Flower / Kalam) |
| Devanagari style for Hindi (Kalam) | ✅ PASS | H3 devanagari → Kalam; H4 `document.fonts.check('16px "Kalam"')` true |
| Free Google Fonts; CDN-blocked → graceful cursive fallback, never blank | ✅ PASS | FB checks (fonts blocked: `document.fonts.size===0`, preview + Process + PNG all still work) |
| Honesty: font render, not a real person's handwriting — card + hint, all 6 langs | ✅ PASS | Node §21 (DESC_I18N x5 + HW_HONEST x6); H2 note shows "NOT a real" |
| Ink blue / black / dark blue | ✅ PASS | H3 black ink → `rgb(34, 34, 34)`; blue/dark-blue in option list |
| Paper ruled / blank / grid | ✅ PASS | H3 grid background; ruled default with margin line (H4 render) |
| Font size + line spacing | ✅ PASS | H3 Large/Wide → 30px / 57px |
| A4 page; live preview like a real notebook page | ✅ PASS | H3/H4; page canvases 1240×1754 (A4 @150dpi), PDF pages 595×842 |
| PNG download | ✅ PASS | H4 `handwriting.png` 85,490 B |
| PDF download, A4, multi-page, paginate never cut off | ✅ PASS | H5 — 120-line note → 5 pages; PDF parsed 5 pages; ZIP has 5 PNGs 1240×1754 |
| Print button | ✅ PASS | H4 — print window opens with 1 page image, `print()` called |
| Downloads count toward 3/day | ✅ PASS | H4 freeLeft 3→1 after PNG+PDF; H6 both buttons disabled at 0 |
| Result box: Copy / Download + limit / Try Another | ✅ PASS | S4/S5 (existing polish) + H4 buttons visible; node §21 |
| Helper mappings + direct link; "Handwriting notes" chip | ✅ PASS | S3 (new answer + link), node §21 chip check |
| Name + desc + hints in all 6 languages | ✅ PASS | Node §21 (DESC_I18N + HW_HONEST); card desc falls back to EN only where a tool has no translation — handwrite has all 6 |
| Login gate on every action, never bypassed | ✅ PASS | G0 (incl. handwrite card while logged out), H4/H5 downloads behind `requireLogin` |

## §4 Node tests — 61/61 pass

`NODE_PATH=/tmp/tkp-test/node_modules node tests/test-node.cjs` →
**61/61 passed** (47 v2.7.0 checks unchanged + 14 new §21 checks).
New §21 checks: tool registered (india / Text to Handwriting); searchable
with `handwriting`, `hastlikhit`, `notes`, `likhawat`, `assignment`,
`handwriting me likho`, `notes print`; 5 styles present; Kalam present;
no-file tool + honesty hint; card desc + honesty note in all 6 languages;
helper answer links to handwrite AND still says OCR reads printed text
only; "Handwriting notes" chip resolvable; fonts link on all 5 workbench
pages; PDF + Print buttons on all 5 pages; pure-function pagination —
120 lines → 5 pages of 27 with no line over width; blank lines/paragraphs
preserved; PDF download counts toward the limit (SB + local) and its
button disables at 0; OCR honesty notes untouched + free limit still 3/day.
Full list in `/tmp/tkp-test/node-results.json`.

## §5 Headless CDP — 74/74 pass (desktop + ~390px mobile)

`node tests/cdp-v271.mjs` → **74/74 passed, exit 0, 0 page JS exceptions.**
Same harness as v2.7.0 (real repo files over HTTP, headless Chrome via CDP,
CDN bytes served by Fetch interception, `*.supabase.co` blocked so login
takes the offline local path — no real account touched). Google Fonts
handwriting faces cached the same way (`/tmp/tkp-test/fonts`, 20 woff2).
Full list in `/tmp/tkp-test/cdp-v271-results.json`.

- **G0 gate (3):** logged-out tool click opens Login; `isLoggedIn()` false;
  handwrite card click while logged out also opens Login, workbench stays hidden.
- **FB fonts-blocked fallback (4):** with `fonts.googleapis.com` +
  `fonts.gstatic.com` blocked (`document.fonts.size===0`): live preview
  still shows the typed notes, Process still produces a result +
  first-page preview, PNG download still works (67,340 B). *First run of
  this suite had 2 failures, both test-probe errors, not product bugs —
  see §7.*
- **S1–S13 regressions (35):** all v2.7.0 checks pass unchanged, incl.
  search (cleared: 38 cards / 32 unique — the +1 vs v2.7.0 is the Recently
  Used card left by the FB check), chips, helper QR/password/safe answers,
  workbench hints/Copy/Try-Another, recents, 8 themes contrast ≥ 4.5:1,
  calm motion, reduced-motion, limit-at-0, privacy in 6 languages, mobile
  390px no-overflow, OCR default eng / no dead auto-rotate / rotate note
  with no dialog / numbers helper answer / How-It-Works honesty.
- **S3 handwriting (2, updated for v2.7.1):** "Can you write my notes in
  handwriting?" → answer names Text to Handwriting, says font-render, says
  OCR reads printed text only, with a direct `[data-tool="handwrite"]`
  link; clicking it opens the handwrite workbench.
- **H1 search (6):** `handwriting`, `hastlikhit`, `likhawat`,
  `assignment`, `handwriting me likho`, `notes print` — all show
  Text to Handwriting.
- **H2/H2b workbench (2):** title, drop zone hidden, no-file hint, honesty
  note ("NOT a real"), Generate button, 5 style options (default Casual
  Cursive), preview present; opens on `exam-india.html` too.
- **H3 preview (5):** EN + HI notes show in the preview; all 5 styles
  change the preview font (neat:"Patrick Hand" cursive:Caveat
  scribble:"Shadows Into Light" round:"Indie Flower" devanagari:Kalam);
  black ink → `rgb(34, 34, 34)`; grid paper → repeating gradient;
  Large + Wide → 30px / 57px.
- **H4 process + downloads + print (6):** result "1 A4 page(s)", preview
  image + PDF/Print buttons visible; Caveat + Kalam really loaded;
  `handwriting.png` 85,490 B; `handwriting.pdf` parsed — 1 page, 595×842;
  freeLeft 3→1 after PNG+PDF; Print opens a window with 1 page image and
  calls `print()`.
- **H5 long note (3):** 120 lines → "5 A4 page(s)"; PNG download is a ZIP
  with 5 page PNGs, page 1 is 1240×1754; PDF parsed — 5 pages, matching
  the result text (no cut-off).
- **H6 limit (1):** at 0 free, Download and Download PDF (A4) both disabled.
- **H7 mobile 390px (2):** no horizontal overflow (scrollWidth=390),
  preview fits; Process produces a result.

Download artifacts from the run: `/tmp/tkp-test/dl-v271/handwriting.png`
(85,490 B), `handwriting.pdf` (1,901,755 B, 5 pp.),
`handwriting-pages.zip` (1,793,347 B, 5 PNGs).

## §6 No-regress spot checks (in the suites above)

- Fail-closed login gate (`sbProbeDone`, `requireLogin`) — G0 + node §19.
- v2.6.4 fixes — QR exemption, `emailRedirectTo`, limit disable — node §19.
- OCR honesty notes untouched — node §20 (ocr note, `howNotes`, README
  "Handwriting will not work at all", digit-test results) + CDP S13.
- 8 themes, calm motion, reduced-motion — CDP S7/S8/S9.
- `config.json` untouched: `freePerDay: 3`, `proMonthly.price: null`.
- `supabase/`, `admin.html`, `extension/` untouched.

## §7 Two first-run failures — both test probes, not product bugs

The first `cdp-v271.mjs` run was 72/74. Both failures were fixed in the
*test*, with no product change:

1. `FB fonts blocked: no handwriting font is loaded at all` — asserted
   `document.fonts.check('16px "Caveat"') === false`. That probe is wrong:
   when the font stylesheet never loads there is no `@font-face` rule at
   all, and `check()` passes vacuously. Correct probe is
   `document.fonts.size === 0` (no faces in the set). Fixed in the suite;
   the fallback behaviour itself passed in both runs.
2. `S1 search cleared: 38 visible` (expected 37) — the FB check opens
   handwrite before S1, so Home shows a Recently Used card for it: 32
   unique tools + 5 Most-Used duplicates + 1 recent = 38. Expectation
   corrected to 38 with the reason recorded in the check name.

Re-run after the probe fixes: **74/74 pass.**

## §8 Commit + live verification

- **Push 1 (v2.7.1) SHA:** `f2aa087173acf52551d0fca82984b2ceb005705d`
  — https://github.com/tricksyogi/tools-ka-pitara/commit/f2aa087173acf52551d0fca82984b2ceb005705d
  (11 files: README.md, app.js, index.html, exam-india.html, pdf-tools.html,
  photo-tools.html, myspace.html, style.css, TEST-REPORT-v2.7.1.md,
  tests/test-node.cjs, tests/cdp-v271.mjs; pushed ~00:52 IST 2026-12-08 via
  the GitHub connector snapshot push; sync record updated, 24 entries)
- **Commit content verified on main:** branch head confirmed
  `f2aa0871` via API; all 8 checked files byte-match local on
  raw.githubusercontent.com (sha256): `app.js`, `index.html`, `style.css`,
  `exam-india.html`, `README.md`, `tests/test-node.cjs`,
  `tests/cdp-v271.mjs`, `TEST-REPORT-v2.7.1.md`; live raw `app.js`
  contains "Text to Handwriting" (5×).
- **✅ LIVE VERIFICATION (completed ~01:20 IST 2026-12-08):** after ~28
  minutes the Pages deploy landed — served `app.js` is now 158,863 B,
  `Last-Modified: Mon, 07 Dec 2026 19:46:24 GMT`, with "Text to
  Handwriting" present (5×). All 11 pushed files byte-match local on the
  live Pages site (sha256, cache-busted): `app.js`, `index.html`,
  `style.css`, `exam-india.html`, `pdf-tools.html`, `photo-tools.html`,
  `myspace.html`, `README.md`, `TEST-REPORT-v2.7.1.md`,
  `tests/test-node.cjs`, `tests/cdp-v271.mjs`. Live site HTTP 200.
  Served `index.html` contains `hwPdfBtn` (1×) and the Google Fonts
  handwriting link (1×); served `app.js` contains `HW_STYLES` (5×).
  (History: the deploy took ~28 min — four cache-busted checks between
  ~00:59 and ~01:13 IST still served the v2.7.0 build (143,412 B,
  Last-Modified Dec 7 18:18:54 GMT). No code change was needed; the
  commit content was verified correct on main throughout. A live-browser
  hard-refresh check on desktop + mobile widths is still owed by the
  parent/coordinator — the served-files byte-match above is the
  curl-level verification.)
- **Push 2 (report, fills push-1 SHA + deploy status) SHA:**
  `7540497e1ff0f92fea971934670421e7672f4676`
  — https://github.com/tricksyogi/tools-ka-pitara/commit/7540497e1ff0f92fea971934670421e7672f4676
- **Push 3 (report, fills push-2 SHA) SHA:**
  `1ad650125a62d3da6106b20e9b79845c18db0a86`
  — https://github.com/tricksyogi/tools-ka-pitara/commit/1ad650125a62d3da6106b20e9b79845c18db0a86
- **Push 4 (this report, live verification) SHA:** _pending — to be filled after the report-only push_

## §9 Honest limits / open items

- The handwriting is a font render: it cannot copy any specific person's
  handwriting, and it will not make typed text look like a particular
  teacher's / student's writing. The tool says so on the card, in the
  workbench (all 6 languages) and in the Helper answer.
- Multi-page PNG downloads as a ZIP (one PNG per page) — a single PNG
  cannot hold several A4 pages. The PDF is the single-file multi-page
  option; Print prints all pages.
- Print opens a new window/tab (popup) — if the browser blocks popups,
  the tool tells the user to allow popups and try again.
- PDF export needs the pdf-lib CDN: if it is down, PNG + Print still
  work and the PDF button explains the reload. (PNG rendering needs no
  pdf-lib at all.)
- Devanagari (Kalam) renders Hindi well; mixed English + Hindi in one
  note renders in the chosen style's font (Kalam covers Latin too).
- Supabase sync of the download count is unchanged from v2.7.0 — the
  local counter was exercised in the CDP run (Supabase host blocked, as
  in prior rounds); the SB counting path in `downloadHandwritePdf` mirrors
  `downloadResult` line-for-line and is covered by the node regex check,
  but a live-Supabase end-to-end (real account, count syncing across
  devices) was not run — same standing caveat as the rest of the site
  (schema exposure still owed by the owner).
