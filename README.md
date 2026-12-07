# Tools Ka Pitara 🧺

Free PDF & photo tools that run entirely in your browser — no server, no upload.

**Live site (after GitHub Pages is enabled):** https://tricksyogi.github.io/tools-ka-pitara/

## What is inside

- **PDF:** Merge, Compress, Compress to Exact KB, Split, Rotate, Watermark, PDF to Photo / Text / Word / Excel, Delete & Reorder Pages, PDF Editor
- **OCR:** Photo / PDF to Text — default English only, rotate 90°/180°/270° preview, preprocessing. *Printed text only — handwriting will not work. Hindi + English mode can misread numbers/dates (Latin "1"s drop: 12500→2500) — always check numbers before copying.*
- **Photo:** Photo to PDF, Scan to PDF (document scanner — photo to clean, straight, bright PDF), Photo Compress / Convert / Resize, Photo Enhancer, HEIC to JPG
- **Exam & India Special:** Form Photo Size (exact px / cm / KB, UPSC / SSC / PAN / Passport presets), Exam Photo & Signature Maker, Hindi Font Fix (Kruti Dev → Unicode, common letters), Text to Handwriting (typed notes → handwriting-style pages, A4 PNG + multi-page PDF + Print)
- **More:** Password Protect + Unlock (**correct password only — no password-cracking / brute-force**), Sign PDF, Aadhaar Masking / Redact, Remove Metadata, QR Maker, Word / Excel / PowerPoint to PDF
- **Resume:** the Resume card opens https://roastmyresume.site in a new tab — there is **no** separate resume maker here.
- **Languages:** English, Hindi, Hinglish, Urdu, Punjabi, Friends (dost-style Hinglish). **Themes:** Dark, Light, Midnight Blue, Forest, Sunset, Royal Violet, Ocean Teal, Rose Blush (8 total — pick from the Theme menu on any page).
- **Pages (v2.7.0):** Home (`index.html`), PDF Tools (`pdf-tools.html`), Photo Tools (`photo-tools.html`), Exam & India Special (`exam-india.html`), Blog (`blog.html`), My Space (`myspace.html`) — real separate pages with top navigation, one shared `app.js`/`style.css`. Login, free-download counter, language and theme persist across pages.
- **Free:** 3 downloads/day (resets at midnight IST). **Login is visible on every screen** — header button always says "Login" (never icon-only on mobile), plus Login / Sign up in the hero and footer, and a prominent **Create account** button on the account screen. **Soft gate (v2.6.3):** browsing tools and reading the blog work without login, but opening a tool, processing a file, or downloading needs a login first (English: "Please login first", Hinglish/Friends: "Pehle login kar bhai" — the gate message is localised per language). The gate is reachability-aware: a local login only counts while Supabase is definitively unreachable; when Supabase is reachable, only a real Supabase session counts (a forged local login is ignored and cleared). If the reachability probe times out, the gate fails closed — a local login is NOT trusted until a probe answers (a slow probe that later answers corrects the state). **Login panel promise (v2.6.3):** no database/sync wording anywhere users can see — the panel only says any file you upload is never saved with us, it is deleted after use (in all 6 languages).

## Login — Supabase-backed (v2.6.3)

Login now runs on **Supabase Auth** (`supabase/client.js`, project `osymqrhzhqznuhshdkld`): email + password, favourites, recents, settings profile and the 3-free-downloads/day count are stored in the `pitara` schema and sync across devices **once the owner exposes the `pitara` schema (see below)**. Files still never leave the device. Until then the site runs in local mode — login, favourites and the free counter are saved on that device only, and no sync is promised in the UI. If Supabase is unreachable, the site falls back to local-only login (localStorage) so tools keep working.

**Owner action still needed:** in Supabase Dashboard → Settings → API → **Exposed schemas**, add `pitara` (only `public` and `graphql_public` are exposed by default — until then every DB call fails with `PGRST106` and the site runs in local mode). Then re-run `supabase/schema.sql` once in SQL Editor so the free-download DB trigger exists (the schema file was fixed in v2.5 — the function existed but the `CREATE TRIGGER` was missing).

**v2.6.2 micro-fix (2026-12-06):** restored the full login-benefit line in all 6 languages (was shortened by the v2.6.1 guard edit); gate message localised per language; login panel auto-closes on successful login; static fallback tool cards on every tool page so the grids still show when `app.js` or a CDN fails; admin refuses an `eyJ` anon JWT as well as `sb_publishable_…`; `service_role` DB grants narrowed to SELECT-only. **Label unchanged: "gate built, collection unproven"** — the owner schema re-run + live signup proof are still owed (see `supabase/WIRING.md` §13 and `TEST-REPORT-v2.6.md`).

**v2.6.3 copy fix (2026-12-06):** the login-benefit second sentence no longer promises cross-device sync — it now says downloads and favourites stay saved on this device, in all 6 languages (Founder re-review reversal: the v2.6.2 restored sentence promised sync that is unproven and currently impossible). The `afterAuth` welcome messages are device-only in both branches, the stale duplicate Plans comment is gone, and the static `#loginBenefit` HTML on all 6 pages now carries the same device-only English sentence so static and runtime copy agree. **Label unchanged: "gate built, collection unproven"** — the owner schema re-run + live signup proof are still owed (see `supabase/WIRING.md` §14 and `TEST-REPORT-v2.6.md`).

**v2.7.0 redesign (2026-12-07):** full redesign, no regressions — instant search (name / task / Hindi-Hinglish keywords) + category chips that filter on Home and jump to the right page elsewhere; dedicated Most Used, Recently Used, PDF, Photo & Scan, Exam & India and More sections on Home; How It Works (3 steps + honest notes); every tool card has a plain-language description in English + Hindi/Hinglish; privacy line ("files are never saved with us — deleted after use") in all 6 languages. Calm motion only — the continuous float/wiggle/bob animations are gone (subtle hover lift + border highlight only; `prefers-reduced-motion` kills even the lift). All 8 themes kept (Sunset retained); Light accent darkened and Rose accent adjusted so text/accent contrast is ≥ 4.5:1 in every theme. Tool Helper upgraded: quick chips (PDF to Word, Passport / Exam photo KB, Merge or compress PDF, Make QR code, Safe & free?) and honest answers with direct Open-tool links (handwriting OCR = printed text only, no password-cracking, simplified text-based Office conversion). Workbench: per-tool input hints + accepted file types, drop zone hidden for text-driven tools (QR Maker, Hindi Font Fix), one-click Copy for text results, Try Another File reset. OCR fixes (from `TEST-REPORT-OCR-10.md`): dead "Auto-detect rotation" checkbox removed (it was never wired), rotate popup replaced with an inline note, English-only OCR is now the default — Hindi + English mode was systematically dropping Latin "1"s in numbers/dates (12500→2500, 30/11/2026→30/7/2026), verified eng 8/8 + 12/12 vs hin+eng 1/8 + 3/12 on ground-truth images (`tests/ocr-digit-test/`); handwriting honestly stated as not working anywhere. Free limit still 3/day, Pro still "coming soon" (prices null). Tests: `tests/test-node.cjs` 47 checks, `tests/cdp-v270.mjs` 44 headless checks (desktop + 390px mobile); see `TEST-REPORT-v2.7.0.md`.

**v2.7.1 Text to Handwriting (2026-12-08):** new tool in Exam & India Special — typed or pasted notes (English + Hindi, multi-paragraph) render as handwriting-style A4 pages in 5 styles (Neat Print / Patrick Hand, Casual Cursive / Caveat, Fast Scribble / Shadows Into Light, Round-Bubbly / Indie Flower, Devanagari / Kalam for Hindi), with blue / black / dark-blue ink, ruled / blank / grid paper, 3 font sizes and 3 line spacings, a live notebook-page preview, Download as PNG (single page, or a ZIP for multi-page notes) and as multi-page A4 PDF, plus a Print button. Both downloads count toward the 3 free/day limit. Honest throughout: it is a handwriting-style font render, NOT a real person's handwriting (said on the card, in the workbench note in all 6 languages, and in the Tool Helper answer). If the Google Fonts CDN is unreachable the tool still works with a generic cursive fallback — never a blank page. OCR still cannot READ handwriting from a photo. Tests: `tests/test-node.cjs` 61 checks (47 v2.7.0 + 14 new), `tests/cdp-v271.mjs` 74 headless checks (desktop + 390px mobile, incl. a fonts-blocked fallback run); see `TEST-REPORT-v2.7.1.md`.

## How to open

- **Online:** https://tricksyogi.github.io/tools-ka-pitara/ (enable GitHub Pages: repo → Settings → Pages → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save)
- **Offline / locally:** download this repo and open `index.html` in any modern browser (internet needed once for the CDN libraries: pdf-lib, pdf.js, Tesseract.js, heic2any, SheetJS, mammoth, JSZip).

## Chrome Extension

`extension/` contains the Manifest V3 extension (popup + manifest). Free manual install, no Web Store fee:

1. Zip the `extension/` folder yourself (`cd extension && zip -r tools-ka-pitara-extension.zip manifest.json popup.html popup.js`) — the zip is a build artifact and is not stored in git (binary).
2. Chrome → `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select the unzipped folder.

The extension has its own separate 3-free-downloads/day counter (chrome.storage.local) — it does not share the website login or counter yet.

Next to the extension download button (hero and footer, every page) there is a ⓘ help dot — hover on desktop or tap on mobile for 6 short install steps in your language (Download → unzip → `chrome://extensions` → Developer mode → Load unpacked → pin the icon). The popup itself is just quick links to the site tools (Merge, Compress to Exact KB, Form Photo, OCR, Photo to PDF) — the tools run on the website, not inside the popup.

## Privacy

Files never leave your device. All processing (PDF, OCR, images) happens in your browser using the CDN libraries above.

## Known limits (honest)

- OCR is a printed-text engine (Tesseract.js). Handwriting will not work at all — no free fix exists on this static site (a paid cloud handwriting engine or a server would be needed). Numbers/dates: English-only OCR reads them correctly; Hindi + English mode systematically misreads Latin "1"s (12500→2500, 30/11/2026→30/7/2026) — always check numbers before copying. Scanned PDFs: only page 1 is read.
- Text to Handwriting renders typed notes in a handwriting-style font — it is not a real person's handwriting, and it cannot copy any specific person's handwriting.
- Office → PDF conversion is text-based; complex formatting is simplified.
- PDF Editor replace-text uses a white patch over the old line; the old text remains under the patch — use Redact for full removal.
- Password Protect uses standard 40-bit RC4 PDF encryption (PDF 1.4).
