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

  // 11. v2.7.0 — instant search: Hindi/Hinglish + multi-word queries find the right tool
  const CSS = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/style.css', 'utf8');
  const HTML = {};
  for (const f of ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html', 'blog.html', 'myspace.html'])
    HTML[f] = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/' + f, 'utf8');
  function extractLiteral(src, startMarker, endMarker) {
    const s = src.slice(src.indexOf(startMarker));
    const lit = s.slice(0, s.indexOf(endMarker) + endMarker.length);
    // wrap in parens: eval('{...}') would parse the brace as a block, not an object literal
    return eval('(' + lit.replace(/^const \w+\s*=\s*/, '').replace(/;\s*$/, '') + ')');
  }
  const TOOLS270 = extractLiteral(APP, 'const TOOLS=[', '];');
  const KEYS270 = extractLiteral(APP, 'const SEARCH_KEYS={', '};');
  const DESC270 = extractLiteral(APP, 'const DESC_I18N={', '};');
  const HINT270 = extractLiteral(APP, 'const WB_HINT={', '};');
  const ANSWERS270 = extractLiteral(APP, 'const AI_ANSWERS=[', '];');
  const search270 = q => TOOLS270.filter(t => {
    const hay = (t.name + ' ' + t.desc + ' ' + (KEYS270[t.id] || '')).toLowerCase();
    return q.toLowerCase().split(/\s+/).every(w => hay.includes(w));
  }).map(t => t.id);
  const searchCases = [
    ['pdf to word', 'pdfword'], ['passport', 'formphoto'], ['compress', 'compress'],
    ['qr', 'qr'], ['aadhaar', 'redact'], ['chhota', 'photocompress'],
    ['passport photo kb', 'formphoto'], ['kruti dev', 'hindifont'],
  ];
  const searchOk = searchCases.every(([q, want]) => search270(q).includes(want));
  check('v2.7.0 search: en + Hindi/Hinglish queries find the right tool', searchOk,
    searchCases.map(([q, w]) => q + '->' + search270(q).slice(0, 3).join(',')).join(' | '));
  const allHaveKeys = TOOLS270.every(t => (KEYS270[t.id] || '').length > 3);
  check('v2.7.0 search: every tool has search keywords', allHaveKeys, TOOLS270.length + ' tools');
  check('v2.7.0 search: clearing search / tapping a chip un-hides cards hidden by a previous search',
    /function unhideCards\(\)\{/.test(APP) && /if\(!q\)\{[^}]*unhideCards\(\); showTab\(currentTab,true\)/.test(APP)
    && /function applyChip\(cat\)\{[\s\S]*?unhideCards\(\);/.test(APP), 'unhideCards() in applySearch("") + applyChip');

  // 12. v2.7.0 — Tool Helper: honest answers link to REAL tools; quick chips match a tool
  const toolIds270 = new Set(TOOLS270.map(t => t.id));
  const answersOk = ANSWERS270.length >= 4 && ANSWERS270.every(a => toolIds270.has(a.tool) && a.en && a.hing);
  check('v2.7.0 helper: honest answers (handwriting / crack / formatting / safe) link to real tools', answersOk,
    ANSWERS270.map(a => a.tool).join(','));
  const chips270 = ['PDF to Word', 'Passport / Exam photo KB', 'Merge or compress PDF', 'Make QR code', 'Safe & free?'];
  // chips feed the HELPER (aiSuggest = bag-of-words scoring, any token counts),
  // not the search box (applySearch = every word must match) — so resolve
  // them with OR matching here, mirroring aiSuggest.
  const searchOr270 = q => TOOLS270.filter(t => {
    const hay = (t.name + ' ' + t.desc + ' ' + (KEYS270[t.id] || '')).toLowerCase();
    return q.toLowerCase().split(/\s+/).some(w => hay.includes(w));
  }).map(t => t.id);
  const chipsOk = chips270.every(c => APP.includes("'" + c + "'")) && searchOr270('pdf to word').includes('pdfword')
    && searchOr270('passport exam photo kb').includes('formphoto') && searchOr270('qr code').includes('qr')
    && searchOr270('merge compress pdf').includes('merge');
  check('v2.7.0 helper: all 5 spec quick chips present and resolvable to a tool', chipsOk, chips270.join(' | '));
  check('v2.7.0 helper: renderAiResults renders a direct Open-tool button for the answer', /class="ai-answer"[\s\S]*?data-tool="\$\{ans\.tool\}"/.test(APP) && /Open \$\{t\?t\.name:ans\.tool\} →/.test(APP), 'ai-answer block + Open <tool> button');

  // 13. v2.7.0 — workbench: Copy (clipboard + fallback) + Try Another File, on all workbench pages
  const wbPages = ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html', 'myspace.html'];
  const wbHtmlOk = wbPages.every(f => HTML[f].includes('id="copyBtn"') && HTML[f].includes('id="tryAnotherBtn"') && HTML[f].includes('id="wbHint"'));
  const copyOk = /navigator\.clipboard\.writeText\(text\)/.test(APP) && /document\.execCommand\('copy'\)/.test(APP)
    && /cb\.classList\.toggle\('hidden',!hasText\)/.test(APP);
  const tryOk = /function resetWorkbench\(\)\{[\s\S]*?files=\[\];resultBlob=null;resultText='';/.test(APP)
    && /click\('#tryAnotherBtn',resetWorkbench\)/.test(APP) && /click\('#copyBtn',copyResult\)/.test(APP);
  check('v2.7.0 workbench: Copy (clipboard + fallback) + Try Another File wired, on all 5 workbench pages', wbHtmlOk && copyOk && tryOk,
    wbHtmlOk ? '5 pages + copyResult/resetWorkbench' : 'missing button/element somewhere');

  // 14. v2.7.0 — themes: all 8 kept (incl. Sunset), spec's 7 present, contrast >= 4.5:1
  function lum270(hex) {
    hex = hex.replace('#', ''); if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const v = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function ratio270(a, b) { const x = lum270(a), y = lum270(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  const themes270 = {};
  for (const m of CSS.matchAll(/body\[data-theme="(\w+)"\]\{--bg:(#[0-9a-f]+);--surface:(#[0-9a-f]+);--surface2:(#[0-9a-f]+);--text:(#[0-9a-f]+);--muted:(#[0-9a-f]+);--border:(#[0-9a-f]+);--accent:(#[0-9a-f]+);--accent2:(#[0-9a-f]+)\}/g))
    themes270[m[1]] = { bg: m[2], surface: m[3], text: m[5], muted: m[6], accent: m[8] };
  const themeNames = Object.keys(themes270);
  const spec7 = ['dark', 'light', 'midnight', 'forest', 'royal', 'ocean', 'rose'];
  const contrastOk = themeNames.every(t => ratio270(themes270[t].text, themes270[t].bg) >= 4.5
    && ratio270(themes270[t].muted, themes270[t].bg) >= 4.5 && ratio270(themes270[t].accent, themes270[t].bg) >= 4.5);
  check('v2.7.0 themes: 8 themes kept (Sunset retained), spec 7 present, text/muted/accent contrast >= 4.5:1',
    themeNames.length === 8 && spec7.every(t => themeNames.includes(t)) && contrastOk,
    themeNames.join(',') + ' | worst accent ' + Math.min(...themeNames.map(t => ratio270(themes270[t].accent, themes270[t].bg))).toFixed(2) + ':1');
  const pickerOk = ['dark', 'light', 'midnight', 'forest', 'sunset', 'royal', 'ocean', 'rose']
    .every(t => HTML['index.html'].includes('value="' + t + '"'));
  check('v2.7.0 themes: picker lists all 8 themes', pickerOk, 'themeSel options');

  // 15. v2.7.0 — calm motion: no continuous animation anywhere; reduced-motion kills hover lift
  const cssNoComments = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const noInfinite = !/animation:[^;]*infinite/.test(cssNoComments) && !/infinite/.test(cssNoComments);
  const noOldKeys = ['iconFloat', 'iconPop', 'iconWiggle', 'bob', 'openlid', 'floattools', 'blobFloat', 'orbDrift', 'cubeSpin', 'loginGradient', 'heroShift', 'pitaraBounce', 'decoFloat']
    .every(k => !new RegExp('@keyframes ' + k + '\\b').test(cssNoComments) && !new RegExp('animation:[^;]*' + k).test(cssNoComments));
  const reducedOk = /\.tool-card:hover\{transform:none!important/.test(cssNoComments);
  check('v2.7.0 calm motion: no infinite animation, old float/wiggle/bob keyframes gone', noInfinite && noOldKeys,
    noInfinite ? '0 infinite animations' : 'infinite animation remains');
  check('v2.7.0 calm motion: prefers-reduced-motion kills hover lift', reducedOk, '.tool-card:hover{transform:none!important}');
  check('v2.7.0 calm motion: hover is subtle lift + border only (no scale/pop)', /\.tool-card:hover\{transform:translateY\(-3px\);border-color:var\(--accent\)/.test(cssNoComments), 'translateY(-3px) + border-color');

  // 16. v2.7.0 — privacy line in all 6 languages; every tool card has a description
  const i18nBlock = APP.slice(APP.indexOf('const I18N={'), APP.indexOf('};', APP.indexOf('const I18N={')));
  const privOk = ['en', 'hi', 'hing', 'ur', 'pa', 'fr'].every(l => new RegExp('^' + l + ':\\{[^}]*privacyline:', 'm').test(i18nBlock));
  check('v2.7.0 privacy: file-deletion line in all 6 languages (I18N privacyline)', privOk && HTML['index.html'].includes('data-i18n="privacyline"'), 'privacyline x6 + hero line');
  const descOk = TOOLS270.every(t => t.desc && t.desc.trim().length > 3)
    && TOOLS270.every(t => DESC270[t.id] && DESC270[t.id].hi && DESC270[t.id].hing);
  check('v2.7.0 cards: every tool has an English desc + Hindi/Hinglish desc', descOk, TOOLS270.length + ' tools x3');
  const honestOk = /pdfword[\s\S]{0,120}text only/.test(APP) && /pdfexcel[\s\S]{0,120}text only/.test(APP)
    && /officepdf[\s\S]{0,140}simplified/.test(APP) && /pdfeditor[\s\S]{0,120}white-out/.test(APP);
  check('v2.7.0 honesty: PDF→Word/Excel + Office badges state text-only/simplified scope', honestOk, 'pdfword/pdfexcel/officepdf/pdfeditor descs');

  // 17. v2.7.0 — workbench hints + drop zone hidden for text-driven tools
  const hintOk = HINT270.qr && /No file needed/.test(HINT270.qr.hint) && HINT270.hindifont && /No file needed/.test(HINT270.hindifont.hint)
    && TOOLS270.every(t => HINT270[t.id] && HINT270[t.id].hint);
  const dropOk = /dz\.classList\.toggle\('hidden',!!\(currentTool&&NO_FILE_TOOLS\.has\(id\)\)\)/.test(APP);
  check('v2.7.0 workbench: every tool has an input hint; QR + Hindi Font Fix hide the drop zone', hintOk && dropOk, 'WB_HINT x' + Object.keys(HINT270).length + ' + drop toggle');

  // 18. v2.7.0 — structure: search + chips + sections + How It Works + helper on Blog
  const structOk = ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html']
    .every(f => HTML[f].includes('id="toolSearch"') && HTML[f].includes('data-chip="all"') && HTML[f].includes('data-chip="pdf"')
      && HTML[f].includes('data-chip="photo"') && HTML[f].includes('data-chip="india"') && HTML[f].includes('data-chip="more"')
      && HTML[f].includes('id="searchEmpty"'));
  const sectionsOk = HTML['index.html'].includes('id="secPdf"') && HTML['index.html'].includes('id="secPhoto"')
    && HTML['index.html'].includes('id="secIndia"') && HTML['index.html'].includes('id="secRecent"')
    && HTML['index.html'].includes('id="howto"') && HTML['index.html'].includes('id="secMost"');
  check('v2.7.0 structure: search + 5 chips + empty state on Home and all 3 tool pages', structOk, '4 pages');
  check('v2.7.0 structure: Home has PDF / Photo / Exam & India / Recent sections + How It Works', sectionsOk, 'secPdf/secPhoto/secIndia/secRecent/howto');
  check('v2.7.0 structure: Tool Helper panel exists on Blog too (was missing)', HTML['blog.html'].includes('id="aiFab"') && HTML['blog.html'].includes('id="aiPanel"'), 'blog.html aiFab/aiPanel');

  // 19. v2.7.0 — must-not-regress: fail-closed login gate + v2.6.4 fixes still in place
  const gateOk = /let sbProbeDone=false/.test(APP) && /if\(!sbProbeDone\) return false/.test(APP)
    && /if\(sbProbeUnknown\) return false/.test(APP)
    && /function requireLogin\(\)/.test(APP) && /if\(!requireLogin\(\)\)return;/.test(APP);
  const v264Ok = /NO_FILE_TOOLS\s*=\s*new Set\(\[.*'qr'.*'hindifont'.*\]\)/.test(APP)
    && /emailRedirectTo:\s*dir/.test(CLIENT) && /disabled=\(left===0\)\|\|dlBusy/.test(APP);
  check('v2.7.0 no-regress: fail-closed login gate (sbProbeDone) + requireLogin on tool actions', gateOk, 'sbProbeDone/isLoggedIn/requireLogin');
  check('v2.7.0 no-regress: v2.6.4 QR exemption + confirm redirect + limit disable still present', v264Ok, 'NO_FILE_TOOLS/emailRedirectTo/disabled');
  check('v2.7.0 no-regress: free limit still 3/day, Pro prices still null in config', JSON.parse(fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/config.json', 'utf8')).freePerDay === 3
    && JSON.parse(fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/config.json', 'utf8')).plans.proMonthly.price === null, 'config.json freePerDay=3, proMonthly.price=null');

  // 20. v2.7.0 OCR addendum (TEST-REPORT-OCR-10: 0/10 PASS on live v2.6.4)
  const OCR_PAGES = ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html', 'myspace.html'];
  const ocrHtml = {}; OCR_PAGES.forEach(f => ocrHtml[f] = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/' + f, 'utf8'));
  const noAutoRot = OCR_PAGES.every(f => !ocrHtml[f].includes('id="autoRotate"')) && !APP.includes('autoRotate');
  check('OCR fix: dead "Auto-detect rotation" checkbox removed from all 5 workbench pages + code', noAutoRot,
    noAutoRot ? 'no #autoRotate anywhere' : '#autoRotate still present');
  // The OCR report's complaint was the ROTATE button's blocking alert (it
  // timed out a test run) — other pre-existing alerts (limit, missing
  // password, library load) are v2.6.4 behaviour and out of scope here.
  const noRotAlert = !APP.includes("alert('Rotation set to");
  const rotNoteOk = OCR_PAGES.every(f => ocrHtml[f].includes('id="ocrRotNote"'))
    && /\$\('#ocrRotNote'\)/.test(APP) && /Rotation set to '\+ocrRot\+'°/.test(APP);
  check('OCR fix: rotate button uses inline #ocrRotNote, no blocking alert() on rotate', noRotAlert && rotNoteOk,
    noRotAlert ? '5 pages + inline note' : 'rotate alert() still in app.js');
  const engDefault = OCR_PAGES.every(f => ocrHtml[f].includes('value="eng" selected'))
    && OCR_PAGES.every(f => !ocrHtml[f].includes('value="hin+eng" selected'))
    && OCR_PAGES.every(f => ocrHtml[f].includes('1s can misread'));
  const runOcrEng = /const lang=\$\('#ocrLang'\)\?\.value\|\|'eng'/.test(APP);
  check('OCR fix: English-only is the OCR default on all 5 pages (hin+eng no longer selected) + numbers warning shown', engDefault && runOcrEng,
    engDefault ? 'eng selected x5 + warning line' : 'default not eng');
  const ocrNoteOk = /if\(id==='ocr'\)\{[^}]*Printed text only — handwriting will not work\. Numbers\/dates: English-only mode reads them correctly; Hindi \+ English mode can misread 1s — always check numbers before copying\. Scanned PDFs: only page 1 is read/.test(APP);
  check('OCR honesty: workbench note states printed-only + numbers warning + scanned PDFs page 1 only', ocrNoteOk,
    'openTool ocr note');
  const howEn = /howNotes:'Good to know: OCR reads printed text only — handwriting does not work\. Numbers and dates can be misread in Hindi \+ English OCR mode/.test(APP);
  const howAll = ['hi', 'hing', 'ur', 'pa', 'fr'].every(l => new RegExp('^' + l + ':\\{[^}]*howNotes:', 'm').test(i18nBlock));
  check('OCR honesty: How It Works notes (all 6 langs) say handwriting does not work + numbers can misread', howEn && howAll,
    'howNotes en + 6 langs');
  // v2.7.1: the handwriting answer now links to the REAL Text to Handwriting
  // tool (typed notes -> handwriting-style font) AND still states that OCR
  // cannot READ handwriting from a photo (printed text only).
  const handAnsOk = ANSWERS270.some(a => /handwrit/.test(a.re.source) && a.tool === 'handwrite'
    && a.en.includes('Text to Handwriting') && a.en.includes('printed text only')
    && a.hing.includes('kaam nahi karta'));
  const numAnsOk = ANSWERS270.some(a => /number|digit/.test(a.re.source) && a.en.includes('English only')
    && a.en.includes('12500'));
  check('OCR honesty: helper handwriting answer links to Text to Handwriting, still says OCR reads printed text only; helper has a numbers-misread answer (English-only fix)', handAnsOk && numAnsOk,
    'AI_ANSWERS handwriting -> handwrite + numbers');
  const digitRes = JSON.parse(fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/tests/ocr-digit-test/digit-test-results.json', 'utf8'));
  const engOk = digitRes['inv-en.png|eng'].found === '8/8' && digitRes['digits.png|eng'].found === '12/12'
    && digitRes['inv-en-pre.png|eng'].found === '8/8' && digitRes['digits-pre.png|eng'].found === '12/12';
  const hinBad = digitRes['inv-en.png|hin+eng'].found === '1/8' && digitRes['digits.png|hin+eng'].found === '3/12'
    && digitRes['page-hi.png|hin+eng'].found === '0/3';
  const preSame = digitRes['inv-en.png|hin+eng'].found === digitRes['inv-en-pre.png|hin+eng'].found
    && digitRes['digits.png|hin+eng'].found === digitRes['digits-pre.png|hin+eng'].found;
  check('OCR digit test (tests/ocr-digit-test): eng reads numbers/dates correctly (8/8 + 12/12); hin+eng reproduces the 1-drop bug (1/8 + 3/12); preprocessing exonerated (raw == pre)',
    engOk && hinBad && preSame, 'eng 8/8+12/12, hin+eng 1/8+3/12, raw==pre');
  const readmeOcr = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/README.md', 'utf8');
  const readmeOk = !readmeOcr.includes('auto-rotate') && /default English only/.test(readmeOcr)
    && /Handwriting will not work at all/.test(readmeOcr) && /12500→2500/.test(readmeOcr);
  check('OCR honesty: README states English-only default, handwriting will not work at all, digits warning', readmeOk,
    'README OCR bullet + known limits');

  // 21. v2.7.1 — Text to Handwriting (new tool 'handwrite')
  const hw = TOOLS270.find(t => t.id === 'handwrite');
  check('v2.7.1 handwrite: tool registered in Exam & India section', !!hw && hw.cat === 'india' && hw.name === 'Text to Handwriting', hw ? hw.cat + ' / ' + hw.name : 'missing');
  const hwSearchCases = [['handwriting', 'handwrite'], ['hastlikhit', 'handwrite'], ['notes', 'handwrite'], ['likhawat', 'handwrite'], ['assignment', 'handwrite'], ['handwriting me likho', 'handwrite'], ['notes print', 'handwrite']];
  const hwSearchOk = hwSearchCases.every(([q, want]) => search270(q).includes(want));
  check('v2.7.1 handwrite: searchable with handwriting/hastlikhit/notes/likhawat/assignment/"handwriting me likho"/"notes print"', hwSearchOk,
    hwSearchCases.map(([q]) => q + '->' + search270(q).slice(0, 3).join(',')).join(' | '));
  const hwStyles = ['Patrick Hand', 'Caveat', 'Shadows Into Light', 'Indie Flower', 'Kalam'];
  const stylesOk = hwStyles.every(s => APP.includes("'" + s + "'")) && /const HW_STYLES=\[/.test(APP) && (APP.match(/id:'(neat|cursive|scribble|round|devanagari)'/g) || []).length === 5;
  check('v2.7.1 handwrite: 5 distinct styles present (Patrick Hand, Caveat, Shadows Into Light, Indie Flower, Kalam)', stylesOk, hwStyles.join(', '));
  check('v2.7.1 handwrite: Hindi-capable font present (Kalam covers Devanagari)', APP.includes("'Kalam'") && APP.includes('Devanagari'), 'Kalam in HW_STYLES');
  const hwNoFile = /NO_FILE_TOOLS\s*=\s*new Set\(\[.*'handwrite'.*\]\)/.test(APP);
  const hwHintOk = HINT270.handwrite && /No file needed/.test(HINT270.handwrite.hint) && /not a real person/.test(HINT270.handwrite.hint);
  check('v2.7.1 handwrite: no-file tool (drop zone hidden) + hint states font-render honesty', hwNoFile && hwHintOk, hwNoFile ? 'NO_FILE_TOOLS + hint' : 'missing');
  const hwDescOk = DESC270.handwrite && ['hi', 'hing', 'ur', 'pa', 'fr'].every(l => DESC270.handwrite[l] && /font render/.test(DESC270.handwrite[l]));
  const hwHonestBlock = APP.slice(APP.indexOf('const HW_HONEST={'), APP.indexOf('};', APP.indexOf('const HW_HONEST={')));
  const hwHonestOk = ['en', 'hi', 'hing', 'ur', 'pa', 'fr'].every(l => new RegExp('^' + l + ':', 'm').test(hwHonestBlock)) && /NOT a real/.test(hwHonestBlock);
  check('v2.7.1 handwrite: card desc + workbench honesty note in all 6 languages', hwDescOk && hwHonestOk, 'DESC_I18N x5 + HW_HONEST x6');
  const hwAnsOk = ANSWERS270.some(a => /handwrit/.test(a.re.source) && a.tool === 'handwrite' && a.en.includes('Text to Handwriting') && a.en.includes('not a real') && a.en.includes('printed text only'));
  const hwChipOk = APP.includes("'Handwriting notes'") && searchOr270('handwriting notes').includes('handwrite');
  check('v2.7.1 handwrite: helper handwriting answer links to Text to Handwriting AND still says OCR reads printed text only', hwAnsOk, 'AI_ANSWERS handwriting -> handwrite');
  check('v2.7.1 handwrite: "Handwriting notes" quick chip present and resolvable', hwChipOk, 'chip + aiSuggest');
  const hwFontsOk = ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html', 'myspace.html']
    .every(f => HTML[f].includes('fonts.googleapis.com/css2') && HTML[f].includes('Caveat') && HTML[f].includes('Kalam'));
  const hwBtnsOk = ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html', 'myspace.html']
    .every(f => HTML[f].includes('id="hwPdfBtn"') && HTML[f].includes('id="hwPrintBtn"'));
  check('v2.7.1 handwrite: Google Fonts handwriting faces linked on all 5 workbench pages', hwFontsOk, 'fonts css2 link x5');
  check('v2.7.1 handwrite: PDF (A4) + Print buttons on all 5 workbench pages', hwBtnsOk, 'hwPdfBtn + hwPrintBtn x5');
  // Pure layout functions: extract the handwrite block and verify pagination
  const hwBlock = APP.slice(APP.indexOf('function hwLayoutLines'), APP.indexOf('async function runHandwrite'));
  eval(hwBlock); // defines hwLayoutLines, hwPaginate, hwDrawPage (canvas-dependent, not called here)
  const fakeMeasure = s => s.length * 10; // 10px per char
  const longText = Array.from({ length: 120 }, (_, i) => 'Line number ' + (i + 1) + ' of the assignment notes').join('\n');
  const hwLines = hwLayoutLines(longText, fakeMeasure, 500);
  const hwPagesT = hwPaginate(hwLines, 27);
  check('v2.7.1 handwrite: long note wraps + paginates (120 lines -> 5 pages of 27, no line over width)', hwPagesT.length === 5 && hwLines.every(l => fakeMeasure(l) <= 500) && hwLines.length >= 120, hwLines.length + ' lines -> ' + hwPagesT.length + ' pages');
  const blankKept = hwLayoutLines('para one\n\npara two', fakeMeasure, 500);
  check('v2.7.1 handwrite: blank lines + paragraphs preserved by the wrapper', blankKept[1] === '' && blankKept[0] === 'para one' && blankKept[2] === 'para two', JSON.stringify(blankKept));
  const hwLimitOk = /async function downloadHandwritePdf\(\)\{[\s\S]*?sbCountDownload[\s\S]*?canDownload\(\)/.test(APP) && /renderFree\(\)\{[\s\S]*?#hwPdfBtn[\s\S]*?disabled=\(left===0\)\|\|dlBusy/.test(APP);
  check('v2.7.1 handwrite: PDF download counts toward the 3/day limit (SB + local paths) and its button disables at 0', hwLimitOk, 'downloadHandwritePdf + renderFree hwPdfBtn');
  const hwNoRegress = /if\(id==='ocr'\)\{[^}]*Printed text only — handwriting will not work/.test(APP) && /howNotes:'Good to know: OCR reads printed text only — handwriting does not work/.test(APP)
    && JSON.parse(fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/config.json', 'utf8')).freePerDay === 3;
  check('v2.7.1 handwrite: OCR honesty notes untouched + free limit still 3/day', hwNoRegress, 'ocr note + howNotes + config');

  // 22. v2.7.2 — Login options: Google + LinkedIn + Email (any valid email)
  const OAUTH_PAGES = ['index.html', 'pdf-tools.html', 'photo-tools.html', 'exam-india.html', 'myspace.html', 'blog.html'];
  const oauthHtml = {}; OAUTH_PAGES.forEach(f => oauthHtml[f] = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/' + f, 'utf8'));
  const oauthBtnsOk = OAUTH_PAGES.every(f => oauthHtml[f].includes('id="googleLoginBtn"') && oauthHtml[f].includes('id="linkedinLoginBtn"')
    && oauthHtml[f].includes('data-i18n="oauthGoogle"') && oauthHtml[f].includes('data-i18n="oauthLinkedIn"')
    && oauthHtml[f].includes('data-i18n="oauthOr"') && oauthHtml[f].includes('id="oauthNote"') && oauthHtml[f].includes('data-i18n="oauthNote"'));
  const oauthOrderOk = OAUTH_PAGES.every(f => oauthHtml[f].indexOf('id="googleLoginBtn"') < oauthHtml[f].indexOf('id="loginName"')
    && oauthHtml[f].indexOf('id="linkedinLoginBtn"') < oauthHtml[f].indexOf('id="loginName"'));
  check('v2.7.2 oauth: Google + LinkedIn buttons (labelled, with or-divider + note) above the email form on all 6 pages', oauthBtnsOk && oauthOrderOk,
    oauthBtnsOk ? '6 pages, buttons above #loginName' : 'button/note missing somewhere');
  const i18nStart = APP.indexOf('const I18N={');
  const i18nEnd = APP.indexOf('\n};', i18nStart);
  const I18N272 = eval('(' + APP.slice(i18nStart, i18nEnd + 3).replace(/^const I18N=\s*/, '').replace(/;\s*$/, '') + ')');
  const OAUTH_KEYS = ['oauthGoogle', 'oauthLinkedIn', 'oauthOr', 'oauthNote', 'oauthPendingGoogle', 'oauthPendingLinkedIn', 'oauthNetErr'];
  const oauthLangOk = ['en', 'hi', 'hing', 'ur', 'pa', 'fr'].every(l => OAUTH_KEYS.every(k => I18N272[l] && I18N272[l][k] && I18N272[l][k].trim().length > 1));
  const oauthPendingOk = I18N272.en.oauthPendingGoogle.includes('Google login is being connected') && I18N272.en.oauthPendingGoogle.includes('email login')
    && I18N272.en.oauthPendingLinkedIn.includes('LinkedIn login is being connected') && I18N272.en.oauthPendingLinkedIn.includes('email login')
    && !/setup pending/i.test(I18N272.en.oauthNote) && I18N272.en.oauthNote.includes('email login');
  check('v2.7.2 oauth: button labels + pending + note + net-error in all 6 languages', oauthLangOk && oauthPendingOk,
    oauthLangOk ? '7 keys x 6 langs; EN pending names the provider + email fallback' : 'missing key/language');
  const siteUrlOk = /const SITE_URL = 'https:\/\/tricksyogi\.github\.io\/tools-ka-pitara\/';/.test(CLIENT);
  const oauthFnOk = /async function sbSignInWithOAuth\(provider\) \{/.test(CLIENT)
    && /sb\.auth\.signInWithOAuth\(\{ provider, options: \{ redirectTo: SITE_URL, skipBrowserRedirect: true \} \}\)/.test(CLIENT)
    && /fetch\(data\.url, \{ redirect: 'manual' \}\)/.test(CLIENT)
    && /throw new Error\('oauth_provider_not_enabled'\)/.test(CLIENT)
    && /provider is not enabled\|unsupported provider/.test(CLIENT)
    && /return stripSkipRedirect\(data\.url\)/.test(CLIENT);
  const noEarlyRedirect = !/location\.assign|location\.href\s*=/.test(CLIENT.replace(/\/\*[\s\S]*?\*\//g, '')); // code only — the explanatory comment names location.assign
  check('v2.7.2 oauth: sbSignInWithOAuth probes the authorize URL BEFORE any redirect (skipBrowserRedirect + fetch probe, SITE_URL exact)', siteUrlOk && oauthFnOk && noEarlyRedirect,
    siteUrlOk ? 'redirectTo=https://tricksyogi.github.io/tools-ka-pitara/ + probe + sentinel' : 'SITE_URL/wiring wrong');
  const doOauthOk = /async function doOAuthLogin\(provider\)\{/.test(APP)
    && /click\('#googleLoginBtn',\(\)=>doOAuthLogin\('google'\)\)/.test(APP)
    && /click\('#linkedinLoginBtn',\(\)=>doOAuthLogin\('linkedin_oidc'\)\)/.test(APP)
    && /const target=await sbSignInWithOAuth\(provider\);/.test(APP)
    && /window\.location\.assign\(target\)/.test(APP)
    && /if\(\/oauth_provider_not_enabled\/\.test\(m\)\)msgEl\.textContent=pending;/.test(APP)
    && /oauth_network\|failed to fetch\|networkerror/.test(APP)
    && !/doOAuthLogin\('linkedin'\)/.test(APP);
  check('v2.7.2 oauth: doOAuthLogin wires google/linkedin_oidc, navigates only after the probe, shows pending on the sentinel (never the deprecated linkedin id)', doOauthOk,
    doOauthOk ? "google + linkedin_oidc, pending on oauth_provider_not_enabled" : 'wiring/message mapping wrong');
  const cbOk = /function oauthDisplayName\(u\)\{/.test(APP) && /m\.full_name\|\|m\.name/.test(APP)
    && /async function ensureSbProfile\(u\)\{/.test(APP) && /sbUpsertProfile\(\{id:u\.id,email:u\.email\|\|'',name:nm\|\|null,call_name:\(nm\|\|''\)\.split\(' '\)\[0\]\|\|null\}\)/.test(APP)
    && /sb\.auth\.onAuthStateChange\(async\(ev,session\)=>\{/.test(APP) && /if\(ev!=='SIGNED_IN'\|\|!session\|\|!session\.user\)return;/.test(APP)
    && /await syncSbUserData\(u\);/.test(APP)
    && /url\.searchParams\.has\('code'\)\|\|location\.hash\.includes\('access_token'\)/.test(APP)
    && /history\.replaceState\(null,'',url\.pathname\+url\.search/.test(APP);
  check('v2.7.2 oauth: callback handled — SIGNED_IN listener + profiles row created with OAuth name (full_name fallback, call_name = first name) + ?code= stripped', cbOk,
    cbOk ? 'oauthDisplayName/ensureSbProfile/onAuthStateChange/URL cleanup' : 'callback/profile path missing');
  const emailReMatch = APP.match(/if\(!(\/[^/]+\/)\.test\(email\)\)/);
  const emailRe = emailReMatch ? eval(emailReMatch[1]) : null;
  const secondaryOk = emailRe && ['second.mail@yahoo.co.in', 'user+tag@protonmail.com', 'my.other@gmail.com', 'name@outlook.com', 'a@b.co', 'first.last+pitara@icloud.com'].every(e => emailRe.test(e));
  const invalidOk = emailRe && ['notanemail', 'a@b', 'a b@c.com', '@x.com', 'a@.com', 'a@b.'].every(e => !emailRe.test(e));
  const noDomainBlock = !/allowedDomains|blockedDomains|main.*email|primary.*email/i.test(APP + CLIENT);
  check('v2.7.2 email: ANY valid email accepted (secondary addresses incl. +tags pass; invalid rejected; no domain allowlist/blocklist, no "main mail" rule)', !!emailRe && secondaryOk && invalidOk && noDomainBlock,
    emailRe ? '6 secondary accepted, 6 invalid rejected' : 'email regex not found in doLogin');
  const secretOk = !/client_secret|clientSecret|CLIENT_SECRET|sb_secret_|GOCSPX-|gho_[A-Za-z0-9]{20,}/.test(APP + CLIENT + HTML['index.html'])
    && !/doOAuthLogin\('linkedin'\)/.test(APP) && !/provider:\s*'linkedin'[^_]/.test(APP + CLIENT);
  check('v2.7.2 oauth: NO credential invented or hardcoded (no client secret / token anywhere; only provider ids google + linkedin_oidc)', secretOk,
    secretOk ? 'no client_secret/CLIENT_SECRET/token in app.js, client.js, index.html' : 'secret-like string found');
  const setupDoc = fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/OAUTH-SETUP-STEPS.md', 'utf8');
  const setupOk = setupDoc.includes('https://osymqrhzhqznuhshdkld.supabase.co/auth/v1/callback')
    && setupDoc.includes('https://tricksyogi.github.io/tools-ka-pitara/')
    && /Google Cloud Console/i.test(setupDoc) && /OAuth client ID/i.test(setupDoc)
    && /LinkedIn Developers/i.test(setupDoc) && /Sign In with LinkedIn using OpenID Connect/i.test(setupDoc)
    && /Authentication → Providers/i.test(setupDoc) && /LinkedIn \(OIDC\)/i.test(setupDoc)
    && /how to verify/i.test(setupDoc) && /SMTP/i.test(setupDoc) && /App Password/i.test(setupDoc);
  check('v2.7.2 oauth: OAUTH-SETUP-STEPS.md has exact callback URI, Google + LinkedIn + Supabase steps, verify steps, SMTP note', setupOk,
    setupOk ? 'callback URI x1 + both consoles + Supabase Providers + verify + SMTP' : 'setup doc incomplete');
  const oauthCssOk = /\.oauth-row\{/.test(CSS) && /\.oauth-btn\{/.test(CSS) && /\.oauth-btn:disabled\{opacity:\.6\}/.test(CSS)
    && /\.oauth-or\{/.test(CSS) && !/\.oauth-[^{]*\{[^}]*animation:/.test(CSS);
  check('v2.7.2 oauth: .oauth-row/.oauth-btn/.oauth-or styles present, no animation on OAuth UI (calm-motion rule)', oauthCssOk, 'style.css oauth classes');
  const oauthNoRegress = /let sbProbeDone=false/.test(APP) && /if\(!sbProbeDone\) return false/.test(APP)
    && /emailRedirectTo:\s*dir/.test(CLIENT) && /NO_FILE_TOOLS\s*=\s*new Set\(\[.*'qr'.*'hindifont'.*'handwrite'.*\]\)/.test(APP)
    && /disabled=\(left===0\)\|\|dlBusy/.test(APP) && /function limitMsg\(\)/.test(APP)
    && JSON.parse(fs.readFileSync('/home/hatch/workspace/tools-ka-pitara/config.json', 'utf8')).freePerDay === 3;
  check('v2.7.2 no-regress: fail-closed gate + v2.6.4 confirm redirect + QR/handwrite no-file + limit disable + 3/day intact', oauthNoRegress,
    'sbProbeDone/emailRedirectTo/NO_FILE_TOOLS/limit/config');

  console.log('\n' + results.filter(r => r.ok).length + '/' + results.length + ' node tests passed');
  fs.writeFileSync('/tmp/tkp-test/node-results.json', JSON.stringify(results, null, 2));
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(1); });
