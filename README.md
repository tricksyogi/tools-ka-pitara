# Tools Ka Pitara 🧺

Free PDF & photo tools that run entirely in your browser — no server, no upload.

**Live site (after GitHub Pages is enabled):** https://tricksyogi.github.io/tools-ka-pitara/

## What is inside

- **PDF:** Merge, Compress, Compress to Exact KB, Split, Rotate, Watermark, PDF to Photo / Text / Word / Excel, Delete & Reorder Pages, PDF Editor
- **OCR:** Photo / PDF to Text — default Hindi + English, rotate 90°/180°/270° preview, auto-rotate, preprocessing. *Printed text works best. Handwriting accuracy may be low.*
- **Photo:** Photo to PDF, Scan to PDF (document scanner — photo to clean, straight, bright PDF), Photo Compress / Convert / Resize, Photo Enhancer, HEIC to JPG
- **Exam & India Special:** Form Photo Size (exact px / cm / KB, UPSC / SSC / PAN / Passport presets), Exam Photo & Signature Maker, Hindi Font Fix (Kruti Dev → Unicode, common letters)
- **More:** Password Protect + Unlock (**correct password only — no password-cracking / brute-force**), Sign PDF, Aadhaar Masking / Redact, Remove Metadata, QR Maker, Word / Excel / PowerPoint to PDF
- **Resume:** the Resume card opens https://roastmyresume.site in a new tab — there is **no** separate resume maker here.
- **Languages:** English, Hindi, Hinglish, Urdu, Punjabi. **Themes:** Dark, Light, Midnight Blue, Forest, Sunset.
- **Free:** 3 downloads/day (resets at midnight IST). **Login is visible on every screen** — header button always says "Login" (never icon-only on mobile), plus Login / Sign up in the hero and footer, and a prominent **Create account** button on the account screen.

## Login — read this first (static version)

This static version has **no server**. Login is stored only on your own device (localStorage) — there is **no server-side login, no owner registered-users list, and no server-enforced download limit** here. The Muse app version of Tools Ka Pitara keeps the registered-users list on its server; this GitHub version does not, and does not claim to.

## How to open

- **Online:** https://tricksyogi.github.io/tools-ka-pitara/ (enable GitHub Pages: repo → Settings → Pages → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save)
- **Offline / locally:** download this repo and open `index.html` in any modern browser (internet needed once for the CDN libraries: pdf-lib, pdf.js, Tesseract.js, heic2any, SheetJS, mammoth, JSZip).

## Chrome Extension

`extension/` contains the Manifest V3 extension (popup + manifest). Free manual install, no Web Store fee:

1. Zip the `extension/` folder yourself (`cd extension && zip -r tools-ka-pitara-extension.zip manifest.json popup.html popup.js`) — the zip is a build artifact and is not stored in git (binary).
2. Chrome → `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select the unzipped folder.

Same login, same 3 free/day.

## Privacy

Files never leave your device. All processing (PDF, OCR, images) happens in your browser using the CDN libraries above.

## Known limits (honest)

- OCR is a printed-text engine (Tesseract.js). Handwritten notes — e.g. a tilted handwritten diary photo — are read poorly even after rotation + preprocessing.
- Office → PDF conversion is text-based; complex formatting is simplified.
- PDF Editor replace-text uses a white patch over the old line; the old text remains under the patch — use Redact for full removal.
- Password Protect uses standard 40-bit RC4 PDF encryption (PDF 1.4).
