# TEST-REPORT-v2.7.0 — Redesign & Upgrade

- **Repo:** tricksyogi/tools-ka-pitara, branch `main`
- **Base commit (pre-change, verified):** `6e89091e9a20427df50312083ad6e3890a976552` (v2.6.4)
- **New commit SHA:** `98282f4aeca2529c8a16a1de29d0685dea458036`
  — https://github.com/tricksyogi/tools-ka-pitara/commit/98282f4aeca2529c8a16a1de29d0685dea458036
  (single snapshot commit with all 12 files; sync record updated)
- **Live URL:** https://tricksyogi.github.io/tools-ka-pitara/
- **Date:** 2026-12-07 (IST)
- **Pre-change verification:** all 10 tracked files byte-matched the live raw GitHub copies
  (`app.js`, `index.html`, `style.css`, `pdf-tools.html`, `photo-tools.html`,
  `exam-india.html`, `blog.html`, `myspace.html`, `admin.html`, `config.json`) —
  no blind editing. Baseline before changes: node 17/17, CDP v264 19/19.

## Results

| Suite | Command | Result |
|---|---|---|
| Node (incl. 22 new v2.7.0 checks) | `NODE_PATH=/tmp/tkp-test/node_modules node tests/test-node.cjs` | **39/39 passed** |
| Headless v2.7.0 (desktop + 390px mobile) | `node tests/cdp-v270.mjs` | **39/39 passed** |
| Headless v2.6.4 regression (same code) | `node tests/cdp-v264.mjs` | **19/19 passed** |
| Live verification (after Pages deploy) | hard refresh, desktop + mobile | see §9 |

## §1 Goal & UX principles

- Privacy line in all 6 languages: new `privacyline` key in `I18N` for
  en/hi/hing/ur/pa/fr, shown in the hero (`data-i18n="privacyline"`) and
  already in the login panel (`fileNote`). No database/sync/backend wording
  added anywhere user-facing. Node check: `privacyline x6 + hero line` PASS.
  CDP S11: hero line present in EN, switches to Hindi on language change PASS.
- Calm motion only: removed ALL continuous animations — `bob`, `openlid`,
  `floattools` (pitara logo), `iconFloat`/`iconPop`/`iconWiggle` (tool icons),
  `blobFloat`/`orbDrift`/`cubeSpin`/`loginGradient`/`pitaraBounce` (login),
  `heroShift` (theme hero gradients), `decoFloat` (banner deco). Hover is now
  a subtle lift + border highlight only
  (`.tool-card:hover{transform:translateY(-3px);border-color:var(--accent)}`,
  no scale, no pop). This explicitly supersedes the old "icons must keep
  moving" instruction; the login "it keeps moving" copy was removed from all
  6 pages. Node checks: `0 infinite animations`, `hover is subtle lift +
  border only` PASS. CDP S8: computed `animationName` of tool icons and
  pitara logo is `none`; hover transform is `translateY(-3px)` PASS.
- `prefers-reduced-motion`: the reduced-motion block kills ALL motion
  including the hover lift (`.tool-card:hover{transform:none!important;
  box-shadow:none!important;transition:none!important}` + `animation:none`).
  CDP S9 (emulated `prefers-reduced-motion: reduce`): media query matches,
  card transition is `0s`, no card animation PASS.

## §2 Navigation, page structure & dedicated sections

- Top bar unchanged and consistent on all 6 pages: brand, daily free counter,
  language selector (en/hi/hing/ur/pa/fr), theme selector, Login, Settings.
- Hero + instant search + category chips on Home and on the 3 tool pages
  (`#toolSearch`, chips All / PDF / Photo & Scan / Exam & India / More,
  `#searchEmpty` empty state). Search matches name + description +
  `SEARCH_KEYS` (English + Hindi/Hinglish keywords), word by word.
  Node check: queries `pdf to word`→pdfword, `passport`→formphoto/examphoto,
  `compress`→compress, `qr`→qr, `aadhaar`→redact, `chhota`→photocompress,
  `passport photo kb`→formphoto, `kruti dev`→hindifont all resolve PASS.
  CDP S1: `passport` shows 3 cards (Form Photo in Most Used + Exam section,
  Exam Photo), `pdf to word` shows PDF to Word (+ Office to PDF),
  `aadhaar` shows only Aadhaar Masking, no-match shows the empty state,
  clearing restores all 36 cards / 31 unique tools PASS.
- Chips: on Home they filter to one section and scroll to it; on a tool page
  they jump to the right page (never a dead end). CDP S2: chip PDF on Home
  shows only the PDF section, chip All restores, chip Photo on the PDF page
  navigates to `photo-tools.html` PASS.
- Dedicated sections on Home, all reachable: Most Used (`#secMost`),
  Recently Used (`#secRecent`, shows only when history exists),
  PDF Tools (`#secPdf`), Photo Tools (`#secPhoto`), Exam & India
  (`#secIndia`), More Tools (`#secMore`), How It Works (`#howto`),
  Plans. The real multi-page split is untouched — pills jump via
  `CHIP_PAGES`, `?tool=` routing and `openTool` redirect still work
  (CDP v264 regression 19/19).
- Every tool card has a plain-language one-line description: English in
  `TOOLS[].desc` + Hindi/Hinglish in `DESC_I18N` (31 tools × 3). Node check
  PASS. Honest scope badges: PDF to Word desc now reads
  "PDF text → .doc (text only, no layout)", PDF to Excel "(text only)",
  Office to PDF "(simplified, text-based)", PDF Editor
  "Annotate, white-out, highlight, add pages"; workbench notes repeat the
  scope for pdfword/pdfexcel/officepdf. Annotate note clarifies full
  permanent removal uses Redact (existing note kept).
- My Space, Blog & Settings: unchanged and reachable via the top nav;
  the Tool Helper panel was ADDED to `blog.html` (it was missing there).
  Node check: `Tool Helper panel exists on Blog too` PASS.

## §3 Theme & visual design system

- All 8 themes kept — **no theme dropped**. Spec lists 7; the 8th,
  Sunset, is retained (users already have it; dropping it silently would
  have been a regression). Picker lists all 8. Node check PASS.
- Contrast fixes (measured, WCAG AA 4.5:1 for normal text):
  Light accent `#d97c06` (3.02:1 as text) → `#a35c00` (5.05:1 as text on
  `#fdfdfd`); filled accent controls in Light now use white text
  (5.25:1 — dark `#111` text would have been 3.68:1 on the darker accent).
  Rose accent `#e11d48` (4.45:1) → `#d61a44` (4.86:1 as text; white button
  text 5.13:1). Worst accent contrast across all 8 themes is now 4.86:1.
  Node check (computed from `style.css` vars): text/muted/accent ≥ 4.5:1
  in all 8 themes PASS. CDP S7 (live computed styles, settled values):
  body text/background ≥ 4.5:1 in all 8 themes
  (dark 16.61, light 6.91*, midnight 11.35, forest 15.74, sunset 16.01,
  royal 16.62, ocean 16.21, rose 6.96*) PASS; Light filled buttons use
  white text PASS. (* S7 numbers vary with the 300ms body transition;
  the suite waits 600ms after each theme switch so settled values are
  measured; the static node computation is the authoritative check.)
- Cards 12–16px radius (14px), consistent button/focus states; focus
  styles unchanged.

## §4 Upgraded AI Agent ("Tool Helper") with direct links

- Quick chips are now the 5 spec chips: "PDF to Word",
  "Passport / Exam photo KB", "Merge or compress PDF", "Make QR code",
  "Safe & free?". Tapping a chip fills the question and answers it.
  CDP S3: chip "Make QR code" answers with a direct Open-QR link; clicking
  it opens the QR Maker workbench PASS.
- Answers render a direct clickable button INSIDE the message
  (`.ai-answer` + `Open <Tool> →`, and the existing "Open this tool →"
  buttons on ranked hits). Every answer link resolves to a real tool id.
  Node check: all 4 honest answers link to real tools PASS.
- Honest capability answers (`AI_ANSWERS`, en + Hinglish by language):
  handwriting → "OCR reads printed text only…" + Open OCR;
  password-crack/forgot-password → "We cannot crack or guess a
  password…" + Open Unlock; complex formatting/layout → "simplified and
  text-based…" + Open Office-to-PDF; safe/free → free + "never saved with
  us" + Open Merge. CDP S3: handwriting, crack and safe/free answers all
  verified with their direct links; clicking Open OCR opens the OCR
  workbench PASS. No handwriting claim, no cracking claim, no full-Office
  claim anywhere.

## §5 Workbench & result polish

- Per-tool input hints (`WB_HINT`, all 31 tools) + accepted file types
  (`fileInput.accept`, e.g. `.pdf,application/pdf` for PDF tools,
  `image/*` for photo tools, `.docx,.xlsx,.pptx` for Office). CDP S4:
  Merge hint names `.pdf`, accept is `.pdf,application/pdf` PASS.
- Drop zone HIDDEN for text-driven tools (QR Maker, Hindi Font Fix) —
  `dz.classList.toggle('hidden', NO_FILE_TOOLS.has(id))`. CDP S4: QR
  workbench has the drop zone hidden and the hint "No file needed" PASS.
- Result box: one-click Copy button (`#copyBtn`, shown only when there is
  text to copy) using the Clipboard API with a textarea + `execCommand`
  fallback; Download button with daily-limit status (unchanged v2.6.4
  behaviour); Try Another File button (`#tryAnotherBtn`) resets the
  workbench for a new file. CDP S4: Hindi Font Fix converts `k` → `क`,
  Copy is visible, `clipboard.writeText` is called with the converted
  text and the button reads "Copied"; S5: Try Another hides the result,
  clears the file list, same tool stays open PASS.
- Two real bugs found and fixed by the new suite during this build:
  (a) clearing the search (or tapping a chip after a search) left all cards
  hidden — `showTab` restores sections but not per-card hiding; fixed with
  `unhideCards()` called from both `applySearch('')` and `applyChip`
  (node + CDP regression added); (b) the CDP suite itself raced init —
  post-reload the offline probe takes ~7–10s (supabase-js retries a
  blocked fetch) and the gate fails closed while UNKNOWN, so `nav()` now
  polls for wiring + probe settlement instead of a fixed 5s sleep.

## §6 Hard rules — no regressions (all re-verified)

- Free limit still 3 downloads/day, IST midnight reset; Pro "coming soon",
  prices null in `config.json` (node check PASS). No payment/checkout added.
- Soft login gate still blocks while logged out (P0): CDP G0 — logged out,
  clicking a tool opens the Login panel, workbench stays hidden,
  `isLoggedIn()` is false PASS. Fail-closed gate intact in code
  (`sbProbeDone`, `sbProbeUnknown`, `requireLogin` on open/process/
  download — node check PASS).
- v2.6.4 fixes intact: QR Maker no-file exemption, confirmation-link
  `emailRedirectTo`, limit message + disabled Download at 0 (node checks
  PASS; CDP v264 regression suite 19/19 PASS incl. Q1–Q3, H1, G1, L1–L3, C1).
- v2.6.3 fail-closed gate, v2.6.0 multi-page split, admin real-stats card,
  interactive banner, extension help dot: untouched code paths, covered by
  the v264 regression run (19/19) and the node suite.
- No database/sync/backend talk to users added; no temp mail; no
  password-cracking; OCR honesty kept (printed text only).
- No page JS exceptions in any suite run.

## §7 Files changed

`app.js` (117,348 → 141,227 B at push 1 → 143,412 B with the OCR
addendum), `style.css`, `index.html`, `pdf-tools.html`,
`photo-tools.html`, `exam-india.html`, `blog.html`, `myspace.html`,
`README.md`, `tests/test-node.cjs` (17 → 39 checks at push 1 → 47 with
the OCR addendum), `tests/cdp-v270.mjs` (new, 39 checks at push 1 → 44
with the OCR addendum), `tests/ocr-digit-test/` (new: ground-truth
images, generator, digit-test script + results JSON),
`TEST-REPORT-OCR-10.md` (landed after push 1, included untouched in
commit 2). `config.json`, `admin.html`, `supabase/`, `extension/`
untouched.

## §8 What was NOT done / open items

- Nothing in the spec was left undone. Notes: (1) Theme count is 8, not
  the spec's 7 — Sunset was deliberately retained, see §3. (2) Tool
  descriptions are translated in English + Hindi/Hinglish; Urdu/Punjabi/
  Friends fall back to the English card description (the full 6-language
  coverage applies to the privacy line, How It Works, search placeholder
  and result buttons). (3) `TEST-REPORT-OCR-10.md` (separate OCR tester
  agent) landed AFTER push 1 (`98282f4a`) — it was not in that commit,
  and it rides untouched in commit 2 (see §9).

## §9 OCR addendum — TEST-REPORT-OCR-10 findings folded into v2.7.0

Source: `TEST-REPORT-OCR-10.md` (separate OCR tester agent; included
untouched in commit 2). Live v2.6.4 verdict: **0/10 fully PASS, 8
PARTIAL, 2 FAIL.**

### 9.1 The digit-"1" defect — a FREE fix was found and shipped

- The defect: printed numbers/dates systematically wrong — 12500→2500,
  11000→000, 30/11/2026→30/7/2026, phone digit dropped (9/9 printed
  files). A user copying an OCR'd amount/date gets a WRONG number.
- Root cause tested, not guessed: ground-truth images recreated
  (invoice, Hindi page, digits sheet — `tests/ocr-digit-test/`, PIL +
  DejaVu / Noto Sans Devanagari) and recognised with the SAME engine the
  site uses (tesseract.js v5) and the SAME traineddata files the site
  loads (projectnaptha 4.0.0), raw AND with the site's exact
  preprocessing applied.
- Results (exact-token match): **eng-only — invoice 8/8, digits 12/12,
  Hindi page 2/3 (numbers right, Hindi words unreadable); hin+eng —
  invoice 1/8, digits 3/12, Hindi page 0/3**, reproducing the live bug
  exactly (12500→2500, 11000→000, 30/11/2026→30/7/2026,
  01/12/2026→0/2/2026). Raw == preprocessed in every cell, so the
  contrast boost is exonerated; the hin+eng language pair is the cause
  (Hindi traineddata confuses Latin "1" with Devanagari "१").
- Fix shipped: OCR now **defaults to English-only** on all 5 workbench
  pages (`value="eng" selected`; `runOcr` fallback also `'eng'`). The
  language selector stays — Hindi users can still pick Hindi + English
  for Hindi words, with a plain warning under the selector: "Hindi text
  on the page? Use Hindi + English — but check every number/date before
  copying (1s can misread)."
- Honest residual: no single language setting reads Hindi words AND
  Latin digits perfectly. The UI now says so; the Tool Helper has a
  dedicated numbers answer (ask about wrong numbers/digits → English-
  only fix + Open OCR link).

### 9.2 Handwriting — no free fix, stated plainly

- Tester's finding: the owner's own notebook photo fails completely,
  as-is AND rotated upright. No free fix exists (needs a paid cloud
  handwriting engine; owner won't pay).
- Shipped: **"handwriting does not work"** (not "does not work
  reliably" / "may be low") in the OCR workbench note, OCR input hint,
  How It Works notes in all 6 languages, the helper handwriting answer,
  README OCR bullet + known limits, and the static How It Works
  fallback text in `index.html`.

### 9.3 Rotated page (10°) + dead "Auto-detect rotation" checkbox

- A 10° tilt fails OCR. Tesseract's orientation detection only handles
  90° multiples, so wiring the checkbox to it would NOT fix the
  reported failure. The checkbox was a no-op (variable read, never
  used). Decision: **REMOVE the checkbox** from all 5 workbench pages
  + the dead read in `runOcr`, rather than ship a control that
  pretends to fix tilt. Manual rotate buttons (90°/180°/0°) already
  work and stay.
- The rotate button's blocking `alert()` is replaced with an inline
  `#ocrRotNote` line ("Rotation set to 90° — press Process to OCR the
  rotated image.") — no popup, no test-run timeout. Other pre-existing
  alerts (limit, missing password, library-load errors) are v2.6.4
  behaviour and were left alone.

### 9.4 Scanned PDFs: page 1 only

- Tester's finding: scanned PDFs read page 1 only; the UI didn't say
  so. The OCR workbench note now states "Scanned PDFs: only page 1 is
  read."

### 9.5 What remains honestly unfixed

- **Handwriting OCR: will not work** (no free fix; paid cloud engine
  needed — owner declined).
- **10° tilted pages: will still fail** (orientation detection can't
  see small tilts; manual rotate is the workaround — straighten the
  photo first).
- **Hindi words + Latin digits in one pass:** no single language
  setting does both perfectly (eng = digits right, Hindi words
  unreadable; hin+eng = Hindi words right, digits wrong). A two-pass
  merge (eng for digits + hin+eng for words) is a possible future
  improvement, not built in this round.
- Test artefacts note: the tester's original T01–T10 files were lost
  when `/tmp` was wiped by a runtime restart; the digit test was
  re-run on recreated ground-truth images with the same content
  (invoice INV-2026-77881, 30/11/2026, 11000/1300/12500, 98765 43210;
  Hindi page; digits sheet) — committed under `tests/ocr-digit-test/`
  with the generator script and results JSON.

### 9.6 Tests for the OCR addendum

- Node suite §20 (8 new checks, 39→47): no `#autoRotate` anywhere;
  rotate uses the inline note, no rotate `alert()`; eng default +
  warning on all 5 pages; OCR note (printed-only + page-1 + numbers);
  How It Works notes all 6 langs; helper handwriting + numbers
  answers; digit-test results JSON (eng 8/8+12/12, hin+eng 1/8+3/12,
  raw==pre); README honesty. All PASS (47/47).
- CDP v270 S13 (5 new checks, 39→44): OCR default eng + no
  `#autoRotate` + `#ocrRotNote` present; workbench note wording;
  rotate click sets the inline note and fires NO dialog; helper
  numbers question → English-only fix + Open OCR link; How It Works
  notes say "handwriting does not work" (no "reliably"). All PASS
  (44/44 headless checks, desktop + 390px mobile; CDP v264 regression
  also re-run green against the new code — see §10).

## §10 Commit + live verification

- **Push 1 (v2.7.0 base) SHA:** `98282f4aeca2529c8a16a1de29d0685dea458036`
  — live-verified after deploy (all 8 served files byte-matched local
  v2.7.0; live site HTTP 200). `TEST-REPORT-OCR-10.md` had NOT landed
  yet at that point, so it is not in this commit.
- **Push 2 (OCR addendum) SHA:** `718de2b4587082b33fa7a1d9d1192f8a12ad3796`
  — https://github.com/tricksyogi/tools-ka-pitara/commit/718de2b4587082b33fa7a1d9d1192f8a12ad3796
- **Live verification of push 2 (2026-12-07 ~23:50 IST, curl against
  raw.githubusercontent.com + the Pages site):** live site HTTP 200.
  All 11 served files byte-match local exactly (sha256): `app.js`
  05546162… (143,412 B), `index.html` 2b36ef5c…, `pdf-tools.html`
  28924aec…, `photo-tools.html` 60a5fdcf…, `exam-india.html`
  3b338586…, `myspace.html` dca7f7b4…, `README.md` d421a25f…,
  `TEST-REPORT-OCR-10.md` da05977a… (14,197 B, untouched),
  `TEST-REPORT-v2.7.0.md` b5acafe0…, `tests/test-node.cjs`
  62d2b04a…, `tests/cdp-v270.mjs` 283274cb…,
  `tests/ocr-digit-test/digit-test-results.json` c8ab4475…. Live
  served `index.html` confirms the OCR fixes in place: `value="eng"
  selected` present (1×), `autoRotate` absent (0×), `ocrRotNote`
  present (1×), "1s can misread" warning present (1×).
- **Push 3 (report with push-2 SHA + live verification) SHA:**
  `31a9d22d9758d4a5e2abdd4f8b815982a817f619`
