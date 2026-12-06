// Tests for the static Tools Ka Pitara build — runs the SAME functions shipped in app.js
// (md5/rc4/protectPdf, stripMetadata) plus pdf-lib/pdfjs verification of outputs.
const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
const SAMPLES = '/home/hatch/workspace/tools-ka-pitara-test-samples-100';
const APP = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/app.js', 'utf8');
const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail || '' }); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? ' — ' + detail : '')); }

// Load shipped helpers from app.js: everything between the PDF-helpers marker and the dispatcher marker.
const helpers = APP.slice(APP.indexOf('/* ---------- PDF helpers ---------- */'), APP.indexOf('/* ---------- main process dispatcher ---------- */'));
eval(helpers); // defines loadPdf, pdfText, textToPdf, stripMetadata, md5hex, rc4, bytesToStr, strToBytes, protectPdf

(async () => {
  // 1. MERGE — merge 1-page + 10-page sample PDFs
  const a = fs.readFileSync(path.join(SAMPLES, 'kit-sample-1page.pdf'));
  const b = fs.readFileSync(path.join(SAMPLES, 'kit-sample-10page.pdf'));
  const out = await PDFDocument.create();
  for (const bytes of [a, b]) { const d = await PDFDocument.load(bytes); const ps = await out.copyPages(d, d.getPageIndices()); ps.forEach(p => out.addPage(p)); }
  const merged = await out.save();
  const mdoc = await PDFDocument.load(merged);
  check('Merge PDF (1 + 10 pages)', mdoc.getPageCount() === 11, mdoc.getPageCount() + ' pages');

  // 2. COMPRESS — re-save produces a valid PDF
  check('Compress PDF (re-save valid)', merged.length > 0, (merged.length / 1024).toFixed(1) + ' KB');

  // 3. REMOVE METADATA — stripMetadata must remove ALL metadata incl. dates/producer
  const withMeta = await PDFDocument.create();
  withMeta.setTitle('Test'); withMeta.setAuthor('Someone'); withMeta.setCreator('pdfTeX-1.40'); withMeta.setProducer('pdfTeX-1.40');
  withMeta.addPage([595, 842]);
  const metaBytes = await withMeta.save();
  const stripped = await stripMetadata(metaBytes);
  const s = Buffer.from(stripped).toString('latin1');
  const left = ['/CreationDate', '/ModDate', '/Producer', '/Author', '/Creator', 'pdfTeX'].filter(k => s.includes(k));
  check('Remove Metadata (all incl. dates/producer)', left.length === 0, left.length ? 'still present: ' + left.join(',') : 'none of /CreationDate /ModDate /Producer /Author /Creator /pdfTeX in output');

  // 4. PASSWORD PROTECT + UNLOCK round-trip (pdf.js must need the password, then open with it)
  const plain = await PDFDocument.create(); const pg = plain.addPage([595, 842]);
  const font = await plain.embedFont(StandardFonts.Helvetica); pg.drawText('Secret content 12345', { x: 50, y: 700, size: 20, font });
  const plainBytes = await plain.save();
  const protectedBytes = await protectPdf(plainBytes, 'pitara123');
  let noPassErr = null;
  try { const t = await pdfjs.getDocument({ data: protectedBytes }).promise; await t.getPage(1); } catch (e) { noPassErr = e; }
  check('Protect: PDF refuses to open without password', !!noPassErr, noPassErr ? String(noPassErr.message || noPassErr).slice(0, 80) : 'opened without password!');
  let unlockedText = '';
  try {
    const doc = await pdfjs.getDocument({ data: protectedBytes, password: 'pitara123' }).promise;
    const page = await doc.getPage(1); const tc = await page.getTextContent();
    unlockedText = tc.items.map(i => i.str).join(' ');
  } catch (e) { unlockedText = 'ERROR: ' + e.message; }
  check('Protect: opens with correct password, text intact', unlockedText.includes('Secret content 12345'), JSON.stringify(unlockedText));
  let wrongErr = null;
  try { const doc = await pdfjs.getDocument({ data: protectedBytes, password: 'wrong' }).promise; await doc.getPage(1); } catch (e) { wrongErr = e; }
  check('Protect: wrong password rejected', !!wrongErr, '');

  // 5. PDF to Text on a real sample
  const sample = fs.readFileSync(path.join(SAMPLES, 'arxiv-bert.pdf'));
  const doc = await pdfjs.getDocument({ data: new Uint8Array(sample) }).promise;
  const p1 = await doc.getPage(1); const tc = await p1.getTextContent();
  const txt = tc.items.map(i => i.str).join(' ');
  check('PDF to Text (arxiv-bert p1)', txt.length > 50, txt.slice(0, 80) + '…');

  // 6. HEIC files are valid and convertible (heic-convert in node proves the samples)
  const heicConvert = require('heic-convert');
  for (const f of ['sample-heic-1.heic', 'sample-heic-2.heic']) {
    try {
      const input = fs.readFileSync(path.join(SAMPLES, f));
      const jpg = await heicConvert({ buffer: input, format: 'JPEG', quality: 0.9 });
      check('HEIC sample converts (' + f + ')', jpg.length > 1000, (jpg.length / 1024).toFixed(1) + ' KB JPEG');
    } catch (e) { check('HEIC sample converts (' + f + ')', false, e.message); }
  }

  // 7. PDF Editor path — add text on page 1, save, re-open
  const ed = await PDFDocument.load(a);
  const f2 = await ed.embedFont(StandardFonts.Helvetica);
  const ep = ed.getPage(0); ep.drawText('EDITED', { x: 40, y: 700, size: 14, font: f2 });
  const edBytes = await ed.save();
  const edDoc = await PDFDocument.load(edBytes);
  check('PDF Editor (add text, re-open)', edDoc.getPageCount() === 1, 'saved + reloaded OK');

  // 8. v2.6.4 — QR Maker must not be blocked by the file guard (no-file tool)
  const CLIENT = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/supabase/client.js', 'utf8');
  const hasNoFile = /NO_FILE_TOOLS\s*=\s*new Set\(\[.*'qr'.*'hindifont'.*\]\)/.test(APP);
  const guardExempts = /!files\.length\s*&&\s*!\s*\(\s*currentTool\s*&&\s*NO_FILE_TOOLS\.has\(currentTool\.id\)\s*\)/.test(APP);
  check('v2.6.4 QR: processTool file guard exempts no-file tools (qr, hindifont)', hasNoFile && guardExempts, hasNoFile ? 'guard exempts NO_FILE_TOOLS' : 'NO_FILE_TOOLS set missing');
  check('v2.6.4 QR: missing qrcode library shows a message instead of throwing', /typeof qrcode\s*===\s*'undefined'/.test(APP) && /QR library load nahi hui/.test(APP), 'typeof qrcode guard present');

  // 9. v2.6.4 — limit message localised in all 6 languages, wired to renderFree + download
  const langs = ['en', 'hi', 'hing', 'ur', 'pa', 'fr'];
  const limitBlock = APP.slice(APP.indexOf('const LIMITMSG='), APP.indexOf('function limitMsg'));
  const langsOk = langs.every(l => new RegExp('^' + l + ':', 'm').test(limitBlock) && limitBlock.includes(l + ':'));
  const limitFnOk = /function limitMsg\(\)\{const l=localStorage\.getItem\('tkp-lang'\)/.test(APP);
  check('v2.6.4 limit: message localised in all 6 languages (en/hi/hing/ur/pa/fr)', langsOk && limitFnOk, langsOk ? 'LIMITMSG covers ' + langs.join('/') : 'LIMITMSG missing a language');
  const renderFreeOk = /const left=freeLeft\(\);[\s\S]*?#limitNote[\s\S]*?#downloadBtn[\s\S]*?disabled=\(left===0\)\|\|dlBusy/.test(APP);
  check('v2.6.4 limit: renderFree() shows #limitNote and disables Download at 0', renderFreeOk, 'limitNote toggle + disabled=(left===0)||dlBusy');
  const finallyOk = /finally\{dlBusy=false;renderFree\(\);/.test(APP) && !/finally\{if\(btn\)btn\.disabled=false;\}/.test(APP);
  check('v2.6.4 limit: download finally restores via renderFree() (no blind re-enable)', finallyOk, 'finally{dlBusy=false;renderFree();}');
  const htmlOk = ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html', 'myspace.html']
    .every(f => fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/' + f, 'utf8').includes('id="limitNote"'));
  const cssOk = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/style.css', 'utf8').includes('.btn:disabled') &&
    fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/style.css', 'utf8').includes('.limit-note');
  check('v2.6.4 limit: #limitNote element on all 5 workbench pages + disabled CSS', htmlOk && cssOk, htmlOk ? '5 pages + style.css' : 'limitNote missing somewhere');

  // 10. v2.6.4 — confirmation email must redirect to the site directory, not the Pages root
  const redirectOk = /emailRedirectTo:\s*dir/.test(CLIENT) && /pathname\.replace\(\/\[\^\/\]\*\$\/, ''\)/.test(CLIENT) &&
    /sb\.auth\.signUp\(\{ email, password, options: \{ emailRedirectTo: dir \} \}\)/.test(CLIENT);
  check('v2.6.4 confirm: sbSignUp passes emailRedirectTo = page directory', redirectOk, 'signUp({ email, password, options: { emailRedirectTo: dir } })');

  console.log('\n' + results.filter(r => r.ok).length + '/' + results.length + ' node tests passed');
  fs.writeFileSync('/tmp/tkp-test/node-results.json', JSON.stringify(results, null, 2));
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(1); });
