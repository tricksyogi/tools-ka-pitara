// OCR digit-quirk test — eng-only vs hin+eng, raw vs site-preprocessed.
// WHY: TEST-REPORT-OCR-10 found printed numbers/dates systematically wrong
// on live v2.6.4 (12500→2500, 11000→000, 30/11/2026→30/7/2026). Hypothesis:
// the Hindi traineddata confuses Latin "1" with Devanagari "१" when both
// languages are loaded. This script tests it on ground-truth images made
// by gen-images.py (invoice + Hindi page + digits sheet, raw and with the
// site's exact preprocessing applied), using the SAME engine the site uses
// (tesseract.js v5) and the SAME traineddata files the site loads
// (projectnaptha 4.0.0). The live site passes the same language strings
// ('eng', 'hin+eng') to the same worker, so this comparison is valid.
//
// RUN:  cd tests/ocr-digit-test && npm i tesseract.js@5   (once)
//       node digit-test.cjs
// Traineddata downloads itself into .cache/ on first run (~12 MB, not
// committed). Takes ~2 min (12 recognitions). Result 2026-12-07:
//   eng:     inv-en 8/8, digits 12/12, page-hi 2/3 (numbers right)
//   hin+eng: inv-en 1/8, digits 3/12, page-hi 0/3 (reproduces the bug)
// Preprocessing made NO difference (raw == pre in every cell), so the
// contrast boost is exonerated; the language pair is the cause.
// Decision shipped in v2.7.0: OCR defaults to English-only; Hindi users
// switch explicitly and the UI warns to check numbers/dates.
const Tesseract = require('tesseract.js');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const truth = JSON.parse(fs.readFileSync(path.join(DIR, 'truth.json'), 'utf8'));

async function ensureTraineddata(lang) {
  const cache = path.join(DIR, '.cache');
  fs.mkdirSync(cache, { recursive: true });
  const file = path.join(cache, lang + '.traineddata.gz');
  if (!fs.existsSync(file)) {
    console.log('downloading', lang, 'traineddata…');
    const res = await fetch('https://tessdata.projectnaptha.com/4.0.0/' + lang + '.traineddata.gz');
    if (!res.ok) throw new Error('traineddata download failed: ' + res.status);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return cache;
}

function norm(s) {
  return String(s || '').replace(/[^0-9A-Za-z/:\-]/g, ' ');
}

(async () => {
  const cache = await ensureTraineddata('eng');
  await ensureTraineddata('hin');
  const results = {};
  for (const [file, tokens] of Object.entries(truth)) {
    for (const lang of ['eng', 'hin+eng']) {
      const worker = await Tesseract.createWorker(lang, 1, {
        langPath: cache + '/',
 // local traineddata, same files the site loads
        gzip: true,
        logger: () => {},
      });
      const { data } = await worker.recognize(path.join(DIR, file));
      await worker.terminate();
      const text = data.text || '';
      const found = tokens.filter(t => norm(text).includes(t));
      const missing = tokens.filter(t => !norm(text).includes(t));
      results[file + '|' + lang] = { found: found.length + '/' + tokens.length, missing, text: text.replace(/\s+/g, ' ').slice(0, 400) };
      console.log(`\n=== ${file} [${lang}] — ${found.length}/${tokens.length} tokens exact ===`);
      console.log('MISSING:', missing.join(' | ') || '(none)');
      console.log('TEXT:', text.replace(/\s+/g, ' ').slice(0, 400));
    }
  }
  fs.writeFileSync(path.join(DIR, 'digit-test-results.json'), JSON.stringify(results, null, 2));
  console.log('\nDONE — results in digit-test-results.json');
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(1); });
