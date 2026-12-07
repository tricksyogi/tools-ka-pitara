# TEST REPORT — OCR Tool (10 files, LIVE site)

**Date:** 2026-12-07 (evening IST)
**Site tested:** https://tricksyogi.github.io/tools-ka-pitara/ — LIVE site (not local files)
**Build:** v2.6.4 — fix commit `936efb47` (head `6e89091e`)
**Live-code check:** live `app.js` fetched via curl = 117,348 B, SHA-256 `6a1d9cb10bea93fe73390a32496463f5e6653bbed23c9de2e971afeba3abff68` — byte-identical to the repo v2.6.4 build.
**Tester:** independent tester agent (did not build the tool)
**Ordered by:** owner on voice call 2026-12-07 ~01:00 IST — "OCR test kiya? OCR kaam kar raha hai? Kam se kam das file ke saath test karo, batao kaam kar raha hai ki nahi?"

## Verdict (short answer)

**0 / 10 files fully PASS. 8 / 10 PARTIAL. 2 / 10 FAIL.**

- **Printed text — WORDS work.** English and Hindi printed words read ~100% correctly (prose, names, places, Hindi sentences all exact).
- **Printed NUMBERS and DATES do NOT work reliably.** The digit-**"1" quirk is real, systematic, and worse than previously reported**: in 9 out of 9 printed files, a "1" was dropped or misread — invoice numbers, amounts, dates, phone numbers, page numbers. A user who copies an OCR'd amount or date will get a WRONG number. This is the single biggest defect.
- **Handwriting does NOT work — at all.** The owner's own notebook photo gives only garbage (56 chars of symbols), and rotating it upright first (the site's own advice) still gives garbage (300 chars, no dates, no numbers). Tesseract is printed-text only; no setting on this site fixes that.
- **A slightly rotated printed page (10°) degrades badly** — many misspelled words plus wrong numbers. And the "Auto-detect rotation" checkbox in the UI is a **no-op in the live code** (the `auto` variable is read but never used) — it does nothing.

**Owner's question answered plainly: OCR kaam karta hai — printed text padhne ke liye haan, numbers/dates copy karne ke liye NAHI (galat dega), aur handwriting ke liye bilkul NAHI.**

## Grading used

- **PASS** — every key token (words, dates, numbers, codes) exact; output usable as-is.
- **PARTIAL** — prose/words correct, but at least one date/number/code wrong; output needs manual correction.
- **FAIL** — output unusable (garbage, or too many word errors to trust).

## Per-file results

| # | File | Type | Time | Chars out | Result | Main defect |
|---|------|------|------|-----------|--------|-------------|
| T01 | T01_en_print.png | Printed English invoice | 12.9 s | 299 | **PARTIAL** | 12500→2500, 11000→000, 1300→300, 30/11/2026→30//2026, 01/12/2026→0/2/2026, INV-2026-77881 garbled |
| T02 | T02_en_print.png | Printed English paragraph | 7.7 s | 327 | **PARTIAL** | Prose 100% perfect; phone 98765 43210→98765 4320 (last digit dropped) |
| T03 | T03_en_print_rot.png | Same invoice, rotated 10° | 7.7 s | 300 | **FAIL** | Many word errors (Invoice→"ynvolice", Bottle→"pottie"), 12500→42500, 30/11/2026→30/00/2026 |
| T04 | T04_hi_print.png | Printed Hindi page 1 | 7.7 s | 203 | **PARTIAL** | Hindi words 100%; 12500→2500, 30/11/2026→30/7/2026 |
| T05 | T05_hi_print.png | Printed Hindi page 2 | 7.7 s | 195 | **PARTIAL** | Hindi words 100%; PITARA-HI-13579→000000-00-3579 |
| T06 | T06_doc_photo.jpg | Photo of printed doc (straight) | 7.7 s | 292 | **PARTIAL** | Words + Hindi lines 100%, Rs 4999 + 06 Dec 2026 correct; INV-2026-12345→INV-2026-2345 |
| T07 | T07_hi_print.png | Printed Hindi page 3 | 7.7 s | 167 | **PARTIAL** | Hindi words 100%, 30800 correct; 01/12/2026→07/2/2026, PITARA-HI-97531 garbled |
| T08 | T08_scanned.pdf | Scanned PDF, page 1 of 3 | 7.7 s | 123 | **PARTIAL** | Words mostly right; "PAGE 1"→"PAGE उ", "Page 1"→"Page l" (only page 1 is read — by design) |
| T09 | T09_onepage.pdf | One-page PDF | 7.7 s | 264 | **PARTIAL** | Prose mostly right; "page 1 of 1"→"page of .", PITARA-ONE-12345→-2345, 10→0 |
| T10 | T10_handwritten.jpg | Owner's handwritten notebook photo (90°-rotated, as uploaded) | 7.7 s | 56 | **FAIL** | Garbage only — `|| 5 | लि | … Il HERE`. No date, no number recovered |
| T10b | T10 rotated 90° via UI rotate | Same photo, rotated upright first (bonus) | 17.8 s | 300 | **FAIL** | Still garbage fragments, no dates/numbers. Rotation does NOT rescue handwriting |

**Totals: 0 PASS / 8 PARTIAL / 2 FAIL out of 10. Bonus T10b also FAIL.**

## Ground truth vs output (detail)

### T01 — Printed English invoice (ground truth: INV-2026-77881, 30/11/2026, Yogesh Gupta Lucknow, 11000 / 7500 / 1300, Grand Total Rs 12500, due 01/12/2026)
Output: `Invoice No: ॥१४-2026-7788]7` · `Date: 30//2026` · `Item .: 49 Seater Bus - Rs 000` · `Item 3: Water Bottle - Rs 300` · `Grand Total: Rs 2500` · `Payment due: 0/2/2026`. Words "Twelve thousand five hundred" and the customer name came out right; every number containing a leading 1 lost it.

### T02 — Printed English paragraph (ground truth: fox sentence, "Reference code: PITARA-EN-24680", phone 98765 43210)
Output: all four sentences word-perfect, reference code exact — only the phone lost its last digit (`98765 4320`). Closest to a pass in the whole round.

### T03 — Same invoice rotated 10° (photo-style)
Output: `TOOLS KA PITARA - \NVOICE OCR TEST` · `ynvolice No: w-2026-77 887.` · `pate: 30/00/2026` · `Water pottie - RS +3090` · `Grand Total: RS 42500`. A 10° tilt turns a readable invoice into misspelled words and a wrong total. (Note: the first run of this file returned a stale copy of T02's text because of a driver poll bug — re-run with a fixed change-detection poll confirmed the genuine T03 output above.)

### T04 — Printed Hindi page 1 (ground truth: सब टूल्स, एक पिटारा; कुल राशि: रुपये 12500; दिनांक: 30/11/2026)
Output: all Hindi words exact, but `कुल राशि: रुपये 2500` and `दिनांक: 30/7/2026`. **This corrects the earlier claim "printed Hindi 100%" — Hindi WORDS are 100%, Hindi numbers/dates are not.**

### T05 — Printed Hindi page 2 (ground truth: संदर्भ संख्या: PITARA-HI-13579)
Output: all Hindi sentences exact; `संदर्भ संख्या: 000000-00-3579`.

### T06 — Straight photo of a printed doc (ground truth: "TOOLS KA PITARA - OCR TEST DOCUMENT", INV-2026-12345, Rs 4999, 06 Dec 2026, Hindi lines, Yogesh Gupta, Lucknow, Uttar Pradesh)
Output: everything exact except `INV-2026-2345` (leading 1 dropped). Best photo result.

### T07 — Printed Hindi page 3 (ground truth: कुल राशि: रुपये 30800; दिनांक: 01/12/2026; PITARA-HI-97531)
Output: `कुल राशि: रुपये 30800` correct (no 1 in it); `दिनांक: 07/2/2026`; `संदर्भ संख्या: ॥00000-00-97537`.

### T08 — Scanned 3-page PDF (ground truth p1: "SCANNED PAGE 1 OF 3", "PITARA-SCAN-98765", "compress merge split rotate", "सब टूल्स, एक पिटारा")
Output: `SCANNED PAGE उ OF 3` · `PITARA-SCAN-98765` correct · `Page l content: compress merge split rotate` · Hindi line correct. Note: the tool reads **page 1 only** — pages 2–3 are never OCR'd.

### T09 — One-page PDF (ground truth: "PITARA-ONE-12345", "Second paragraph with numbers: 10, 20, 30 and a total of 60")
Output: `PITARA-ONE-2345` · `This is page of .` · `numbers: 0, 20, 30 and a total of 60.` — the "1" fails three different ways in one file (dropped, dropped, turned into a space/dot).

### T10 — Owner's handwritten photo (ground truth, verified by reading the photo: 30/11/2026 total ₹30,800 — 11000+11000+7500+1300 — and 01/12/2026 total ₹19,400 — 11000+8000+400)
Output as uploaded: 56 chars of garbage (`|| 5 | लि | … Il HERE`). Rotated upright first (T10b): 300 chars of fragments (`…उनके ला PRL डक फए…`), still no date and no number. **Handwriting FAILS in both orientations.** This is the same failure the owner saw himself on 2026-12-06 — nothing has changed.

## Findings

1. **Digit-"1" quirk — CONFIRMED and systematic (was: "a fast-model quirk", now: the main defect).** 9/9 printed files lost or mangled a "1": 12500→2500 (T01, T04), 11000→000, 1300→300, 12345→2345 (T06, T09), 13579→3579 (T05), 97531→97537 (T07), 30/11→30/7 (T04), 01/12→07/2 (T07), 10→0 (T09), phone 43210→4320 (T02), "PAGE 1"→"PAGE उ" (T08). It is not one number — it is every number/date/code that contains a 1. Cause (unproven, needs one free test): the site runs Tesseract with `hin+eng` together on the `best_int` models; the Devanagari "1" glyph (१) may be confusing the Latin "1". A free follow-up worth running: the same T01 file with English-only (`eng`) to see if the 1s survive.
2. **Printed Hindi WORDS are 100%** (T04, T05, T06, T07 — every Hindi sentence exact). The earlier "printed Hindi 100%" claim is corrected to: words yes, numbers/dates no.
3. **"Auto-detect rotation" checkbox does nothing.** In the live code the checkbox value is read into a variable `auto` that is never used anywhere. A 10°-rotated page (T03) proves rotation matters — so this checkbox is misleading as labelled. Manual rotate buttons DO work (verified: `ocrRot` set to 90 in the live page during the T10b retry).
4. **Rotate-button UX bug (minor):** each rotate click fires a blocking `alert()` ("Rotation set to 90°..."). In a real browser the user just taps OK, so it is an annoyance, not a blocker — but in automated testing it froze the driver for ~10 minutes (first T10b attempt timed out at 604.5 s with 0 chars; the retry set rotation directly and completed in 17.8 s).
5. **Scanned PDFs read page 1 only.** Multi-page PDFs are not fully OCR'd (T08). The UI does not say this.
6. **Speed is fine.** ~7.7 s per file once the worker is warm (first file 12.9 s incl. model load); rotated handwriting 17.8 s. No page JS exceptions in any run.
7. **No crash, no hang, no data loss.** Every file produced an output (or honest garbage); the tool never crashed.

## Does handwriting work? No. What would actually fix it?

Tesseract (the free engine this site uses) is a **printed-text** engine. Handwriting needs a handwriting-recognition (HTR) engine:

- **Google Cloud Vision** (DOCUMENT_TEXT_DETECTION handles handwriting well) — ~$1.50 per 1,000 pages after the first 1,000 pages/month free. Needs a Google Cloud account, billing enabled, and an API key kept on a server — a paid key **cannot** be safely embedded in this static site.
- **Azure AI Vision / AWS Textract** — similar per-page pricing (~$1–1.50 / 1,000 pages), same server-side key problem.
- **Self-hosted TrOCR** (Microsoft's open handwriting model) — free model, but needs a server/GPU to run; the current site is a static GitHub Pages site with no server, so this is a new build, not a tweak.

**Cost implication, stated plainly:** there is **no free fix** for handwriting on this site. Every real fix costs either per-page cloud money or a server. The owner has said he will not pay on any platform — so the honest options are: (a) **accept printed-only OCR** and say so clearly on the OCR page ("Handwriting accuracy may be low" is already there — it should say "handwriting will not work, use printed text"), or (b) pay per-page cloud OCR later if/when Pro revenue exists. Nothing else is real.

The digit-"1" problem, by contrast, may be a **free** fix — test `eng`-only vs `hin+eng` and, if `eng`-only keeps the 1s, run English pages in `eng` and Hindi pages in `hin+eng` (or try the `fast` models). That test costs nothing and is the recommended next step.

## Recommendations (in order)

1. **Fix or clearly warn about the digit-1 problem** — it makes every OCR'd amount/date untrustworthy. First run the free `eng`-only test on T01; if it fixes the 1s, change the language handling.
2. **Make the OCR page honest:** "Printed text only — handwriting will not work" and "Scanned PDFs: page 1 only" and remove or actually implement the auto-rotate checkbox.
3. **Remove the `alert()` on rotate clicks** (set the rotation silently, show it in the UI text).
4. **Do not promise handwriting** anywhere in blog/banners until a paid engine exists.

## Method & limits (so this report can be trusted)

- **Real live site, real browser.** Headless Chromium (Playwright headless shell) at the live origin; every site byte was the live byte fetched via curl (live `app.js` SHA verified above). OCR is 100% client-side (Tesseract.js v5 from CDN, `hin+eng`, best_int models); no server was involved in recognition.
- **Login:** the soft gate required login; a temp Guerrilla Mail test account was used (temp mail is allowed for testing only, never production). Supabase is unreachable from this sandbox, so login took the site's designed offline local-login path — this does not affect OCR, which never touches the server.
- **Ground truth verified by the tester** reading each file/image directly — never taken from the tool's own output. The owner's handwritten photo was tested exactly as he uploaded it; its numbers were verified by reading the photo (30/11/2026 ₹30,800 = 11000+11000+7500+1300; 01/12/2026 ₹19,400 = 11000+8000+400 — the "1300" looks like 7300 in the photo but the total proves 1300).
- **Reproducibility:** the first full run had a driver poll bug (result area not cleared between runs) that made T03 read stale T02 text; the poll was fixed to wait for the result to CHANGE, and **all 10 files were re-run cleanly** — the outputs above are from the fixed re-run (T01–T10 all reproduced identically except T03, which is now genuine). T10b's first attempt timed out on the rotate `alert()`; the retry set rotation directly and completed.
- **Test artefacts:** test files, drivers and raw outputs in `/tmp/ocr-test/` (`T01..T10`, `out/*.txt`, `drive3.mjs`, `diag4.mjs`, `drive.jsonl`).

## Files referenced

- Live site: https://tricksyogi.github.io/tools-ka-pitara/
- Repo: https://github.com/tricksyogi/tools-ka-pitara (v2.6.4, commit `936efb47`)
- Owner's handwritten photo: `workspace/user/files/61171_0_xkpg.jpg`
- This report: `~/workspace/tools-ka-pitara/TEST-REPORT-OCR-10.md`
