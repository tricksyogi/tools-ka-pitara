// Headless end-to-end checks for Tools Ka Pitara v2.7.1 (run: node tests/cdp-v271.mjs)
// Serves the REAL repo files over HTTP and drives headless Chrome via CDP
// (Node 24 built-in WebSocket — no puppeteer). CDN scripts are the exact
// bytes the live site loads (same versions as index.html), fetched once into
// /tmp/tkp-test/cdn and served by Fetch interception, because the sandbox
// egress proxy breaks Chrome's TLS. Google Fonts handwriting faces are
// cached the same way (/tmp/tkp-test/fonts). *.supabase.co is blocked so
// login takes the offline local path — no real account is touched. The
// signup check (C1) intercepts the signup request and ABORTS it: it proves
// the redirect_to the client sends, without creating any account or sending
// any email.
import { spawn, execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(process.argv[2] || '/home/hatch/workspace/tools-ka-pitara');
const PORT = 8908;
const CHROME = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const PROFILE = '/tmp/tkp-test/profile-v271';
const CDN_DIR = '/tmp/tkp-test/cdn';
const DL_DIR = '/tmp/tkp-test/dl-v271';
const SB_HOST = 'osymqrhzhqznuhshdkld.supabase.co';
const FONT_DIR = '/tmp/tkp-test/fonts';
const FONTS_CSS_URL = 'https://fonts.googleapis.com/css2?family=Caveat:wght@400;600&family=Indie+Flower&family=Kalam:wght@300;400;700&family=Patrick+Hand&family=Shadows+Into+Light&display=swap';
const FONT_MAP = JSON.parse(fs.readFileSync(path.join(FONT_DIR, 'map.json'), 'utf8'));
const requireTmp = createRequire('/tmp/tkp-test/package.json');
const { PDFDocument } = requireTmp('pdf-lib');

const CDN = {
  'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js': 'pdf-lib.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js': 'pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js': 'pdf.worker.min.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js': 'tesseract.min.js',
  'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js': 'heic2any.min.js',
  'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js': 'xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js': 'mammoth.browser.min.js',
  'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js': 'jszip.min.js',
  'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js': 'qrcode.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js': 'supabase.min.js',
};

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? ' — ' + detail : ''));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// --- fetch CDN bytes once (reuse cache) ---
fs.mkdirSync(CDN_DIR, { recursive: true });
for (const [url, file] of Object.entries(CDN)) {
  const p = path.join(CDN_DIR, file);
  if (fs.existsSync(p) && fs.statSync(p).size > 1000) continue;
  const res = await fetch(url);
  if (!res.ok) throw new Error('CDN fetch failed ' + res.status + ' ' + url);
  fs.writeFileSync(p, Buffer.from(await res.arrayBuffer()));
  console.log('cached ' + file + ' (' + fs.statSync(p).size + ' B)');
}

// --- static file server for the repo ---
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(d);
  });
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

// --- launch Chrome ---
execSync(`rm -rf ${PROFILE} ${DL_DIR}`); fs.mkdirSync(DL_DIR, { recursive: true });
const cleanEnv = { ...process.env };
for (const k of ['http_proxy', 'https_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'all_proxy']) delete cleanEnv[k];
const chrome = spawn(CHROME, ['--remote-debugging-port=9222', `--user-data-dir=${PROFILE}`, '--no-sandbox', '--disable-gpu', '--window-size=1280,900', `http://127.0.0.1:${PORT}/index.html`], { stdio: 'ignore', env: cleanEnv });
async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(500);
  }
  throw new Error('no CDP target');
}
const ws = new WebSocket(await getWs());
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
const dialogs = []; const consoleErrs = [];
let signupCapture = null;
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Page.javascriptDialogOpening') { dialogs.push(m.params.message); send('Page.handleJavaScriptDialog', { accept: true }); }
  if (m.method === 'Runtime.exceptionThrown') consoleErrs.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrs.push(m.params.args.map(a => a.value || a.description).join(' '));
  if (m.method === 'Fetch.requestPaused') {
    const url = m.params.request.url;
    if (url.includes('/auth/v1/signup')) {
      if (m.params.request.method === 'OPTIONS') {
        // CORS preflight: answer it locally (real Supabase is unreachable from
        // this sandbox) so the POST that carries redirect_to actually fires.
        send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [
          { name: 'Access-Control-Allow-Origin', value: '*' },
          { name: 'Access-Control-Allow-Headers', value: 'apikey,authorization,content-type,x-client-info,x-supabase-api-version' },
          { name: 'Access-Control-Allow-Methods', value: 'POST, GET, OPTIONS' }] });
        return;
      }
      signupCapture = { url, postData: m.params.request.postData || '' };
      send('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'Aborted' }); // abort: no account created, no email sent
      return;
    }
    const f = CDN[url];
    if (f) {
      const body = fs.readFileSync(path.join(CDN_DIR, f)).toString('base64');
      send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }], body });
    } else if (url.startsWith('https://fonts.googleapis.com/css2')) {
      const body = fs.readFileSync(path.join(FONT_DIR, 'fonts.css')).toString('base64');
      send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/css' }], body });
    } else if (url.startsWith('https://fonts.gstatic.com/') && FONT_MAP[url]) {
      const body = fs.readFileSync(path.join(FONT_DIR, FONT_MAP[url])).toString('base64');
      send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'font/woff2' }], body });
    } else send('Fetch.continueRequest', { requestId: m.params.requestId });
  }
};
function send(method, params = {}) {
  return new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { __error: r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text };
  return r.result?.result?.value;
}
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Network.setBlockedURLs', { urls: [`*${SB_HOST}*`, '*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
// v2.7.1 fallback-first: fonts start BLOCKED (Fetch patterns omit them) so
// the FB checks below prove the tool works with no handwriting font at all.
// Fonts are enabled (Fetch patterns + unblock + reload) right after FB.
await send('Fetch.enable', { patterns: [...Object.keys(CDN), `https://${SB_HOST}/auth/v1/signup*`].map(u => ({ urlPattern: u, requestStage: 'Request' })) });
await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL_DIR }).catch(() => {});
await send('Page.reload', { ignoreCache: true });
await sleep(4000);

// --- helpers ---
const visCards = () => `[...document.querySelectorAll('#tools .tool-card:not(.hidden)')].map(c=>c.querySelector('h3').textContent)`;
async function nav(path) {
  await ev(`location.href='${path}'`);
  // wait for init to finish wiring AND the reachability probe to settle:
  // the offline probe takes ~7-10s (supabase-js retries a blocked fetch),
  // and the gate fails closed while UNKNOWN. Poll up to 20s.
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    const ready = await ev(`(document.querySelector('.chip') && document.querySelector('.chip').onclick !== null && (typeof sbProbeDone !== 'undefined' && sbProbeDone === true)) || (typeof isLoggedIn === 'function' && isLoggedIn())`);
    if (ready === true) return;
  }
  console.log('nav wait timed out for ' + path);
}

// --- G0: login gate still blocks while logged out (P0, must not regress) ---
await ev(`localStorage.clear();`);
await send('Page.reload', { ignoreCache: true });
await sleep(5000);
check('G0 gate: logged out, clicking a tool opens Login (not the workbench)',
  (await ev(`document.querySelector('#mostUsed .tool-card').click(); 'x'`)) === 'x'
  && (await ev(`!document.querySelector('#loginPanel').classList.contains('hidden')`)) === true
  && (await ev(`document.querySelector('#workbench').classList.contains('hidden')`)) === true,
  await ev(`'loginPanel hidden=' + document.querySelector('#loginPanel').classList.contains('hidden')`));
check('G0 gate: isLoggedIn() is false while logged out', (await ev('isLoggedIn()')) === false, '');
check('G0 gate (v2.7.1): logged out, clicking the Text to Handwriting card also opens Login (not the workbench)',
  (await ev(`[...document.querySelectorAll('#indiaGrid .tool-card')].find(c=>c.querySelector('h3').textContent==='Text to Handwriting').click(); 'x'`)) === 'x'
  && (await ev(`!document.querySelector('#loginPanel').classList.contains('hidden')`)) === true
  && (await ev(`document.querySelector('#workbench').classList.contains('hidden')`)) === true, '');

// --- env ---
check('env: qrcode lib loaded', (await ev('typeof qrcode')) === 'function', 'typeof qrcode');
check('env: supabase-js loaded', (await ev('typeof window.supabase')) === 'object', 'typeof window.supabase');

// --- offline local login (supabase blocked -> network-error fallback) ---
await ev(`document.querySelector('#loginName').value='Test Yogi';document.querySelector('#loginEmail').value='test@example.com';document.querySelector('#loginPass').value='test1234';document.querySelector('#doLogin').click();`);
await sleep(2500);
check('login: offline local login succeeds', (await ev('isLoggedIn()')) === true, await ev(`document.querySelector('#loginMsg').textContent`));

// --- FB: fonts BLOCKED — the tool must still work with the cursive fallback (never a blank page) ---
await ev(`openTool('handwrite');`);
await sleep(500);
check('FB fonts blocked: no handwriting @font-face is loaded at all (document.fonts is empty)', (await ev(`document.fonts.size`)) === 0, 'document.fonts.size=' + String(await ev(`document.fonts.size`)));
await ev(`document.querySelector('#optNotes').value='Fallback test notes\\nSecond line here.';document.querySelector('#optNotes').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
check('FB fonts blocked: live preview still shows the typed notes (fallback cursive, not blank)',
  String(await ev(`document.querySelector('#hwPreview .hw-preview-text').textContent`)).includes('Fallback test notes'), '');
await ev(`document.querySelector('#processBtn').click();`);
await sleep(4500); // hwEnsureFonts waits out its 2.5s font-load cap, then renders
check('FB fonts blocked: Process still produces a result + first-page preview image',
  (await ev(`!document.querySelector('#result').classList.contains('hidden')`)) === true
  && (await ev(`!document.querySelector('#resultImg').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#resultText').textContent`)).includes('1 A4 page'), await ev(`document.querySelector('#resultText').textContent`));
await ev(`document.querySelector('#downloadBtn').click();`);
await sleep(1500);
check('FB fonts blocked: PNG download still works', fs.existsSync(path.join(DL_DIR, 'handwriting.png')) && fs.statSync(path.join(DL_DIR, 'handwriting.png')).size > 10000,
  fs.existsSync(path.join(DL_DIR, 'handwriting.png')) ? fs.statSync(path.join(DL_DIR, 'handwriting.png')).size + ' B' : 'no file');

// --- now ENABLE the handwriting fonts for the rest of the run ---
await send('Fetch.disable');
await send('Network.setBlockedURLs', { urls: [`*${SB_HOST}*`] });
await send('Fetch.enable', { patterns: [...Object.keys(CDN), `https://${SB_HOST}/auth/v1/signup*`, 'https://fonts.googleapis.com/css2*', 'https://fonts.gstatic.com/*'].map(u => ({ urlPattern: u, requestStage: 'Request' })) });
await nav('index.html');

// --- S1: instant search filters by name / task / Hindi-Hinglish keywords ---
await ev(`document.querySelector('#toolSearch').value='passport';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
let vis = await ev(visCards());
check('S1 search "passport": Form Photo (Most Used + Exam section) + Exam Photo visible', JSON.stringify(vis) === JSON.stringify(['Form Photo Size', 'Form Photo Size', 'Exam Photo & Signature']), JSON.stringify(vis));
await ev(`document.querySelector('#toolSearch').value='pdf to word';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
vis = await ev(visCards());
check('S1 search "pdf to word": PDF to Word visible', vis.includes('PDF to Word'), JSON.stringify(vis));
await ev(`document.querySelector('#toolSearch').value='aadhaar';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
vis = await ev(visCards());
check('S1 search "aadhaar": only Aadhaar Masking / Redact visible', JSON.stringify(vis) === JSON.stringify(['Aadhaar Masking / Redact']), JSON.stringify(vis));
await ev(`document.querySelector('#toolSearch').value='zzzznope';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
check('S1 search no-match: empty state shows', (await ev(`!document.querySelector('#searchEmpty').classList.contains('hidden')`)) === true, '');
await ev(`document.querySelector('#toolSearch').value='';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
vis = await ev(visCards());
const uniq = await ev(`[...new Set(${visCards()})].length`);
check('S1 search cleared: all tools back (38 cards, 32 unique tools incl. Most-Used duplicates + 1 Recently-Used card from the FB check)', vis.length === 38 && uniq === 32, vis.length + ' visible, ' + uniq + ' unique');

// --- S2: category chips filter on Home, jump on tool pages (no dead ends) ---
await ev(`document.querySelector('.chip[data-chip="pdf"]').click();`);
await sleep(400);
check('S2 chip PDF on Home: only the PDF section shows', (await ev(`!document.querySelector('#secPdf').classList.contains('hidden')`)) === true
  && (await ev(`document.querySelector('#secPhoto').classList.contains('hidden')`)) === true
  && (await ev(`document.querySelector('#secIndia').classList.contains('hidden')`)) === true, '');
await ev(`document.querySelector('.chip[data-chip="all"]').click();`);
await sleep(400);
check('S2 chip All: sections restored', (await ev(`!document.querySelector('#secPdf').classList.contains('hidden')`)) === true
  && (await ev(`!document.querySelector('#secPhoto').classList.contains('hidden')`)) === true, '');
await nav('pdf-tools.html');
await ev(`document.querySelector('.chip[data-chip="photo"]').click();`);
await sleep(1500);
check('S2 chip Photo on PDF page: jumps to photo-tools.html (no dead end)', String(await ev(`location.pathname`)).endsWith('photo-tools.html'), await ev(`location.pathname`));
await nav('index.html');

// --- S3: Tool Helper — chips work, honest answers + direct links open the exact tool ---
await ev(`document.querySelector('#aiFab').click();`);
await sleep(300);
await ev(`[...document.querySelectorAll('#aiChips .ai-chip')].find(b=>b.textContent==='Make QR code').click();`);
await sleep(400);
check('S3 helper chip "Make QR code": answers with a direct Open-QR link', (await ev(`!!document.querySelector('#aiResults [data-tool="qr"]')`)) === true,
  await ev(`document.querySelector('#aiResults').textContent.slice(0,120)`));
await ev(`document.querySelector('#aiResults [data-tool="qr"]').click();`);
await sleep(400);
check('S3 helper link: clicking Open-QR opens the QR Maker workbench', (await ev(`document.querySelector('#wbTitle').textContent`)).includes('QR Maker')
  && (await ev(`document.querySelector('#workbench').classList.contains('hidden')`)) === false, await ev(`document.querySelector('#wbTitle').textContent`));
await ev(`document.querySelector('#aiFab').click();`);
await ev(`document.querySelector('#aiInput').value='Can you write my notes in handwriting?';document.querySelector('#aiAsk').click();`);
await sleep(400);
const hwAns = String(await ev(`document.querySelector('#aiResults').textContent`));
check('S3 helper honesty (v2.7.1): handwriting -> Text to Handwriting link + font-render note + OCR still printed-only', hwAns.includes('Text to Handwriting') && hwAns.includes('printed text only') && (await ev(`!!document.querySelector('#aiResults [data-tool="handwrite"]')`)) === true, hwAns.slice(0, 140));
await ev(`document.querySelector('#aiResults [data-tool="handwrite"]').click();`);
await sleep(400);
check('S3 helper link: Open Text to Handwriting opens the handwrite workbench', (await ev(`document.querySelector('#wbTitle').textContent`)).includes('Text to Handwriting'), await ev(`document.querySelector('#wbTitle').textContent`));
await ev(`document.querySelector('#aiFab').click();`);
await ev(`document.querySelector('#aiInput').value='I forgot my PDF password, can you crack it?';document.querySelector('#aiAsk').click();`);
await sleep(400);
const crAns = String(await ev(`document.querySelector('#aiResults').textContent`));
check('S3 helper honesty: password-crack -> "cannot crack" + Open Unlock link', crAns.toLowerCase().includes('cannot crack') && (await ev(`!!document.querySelector('#aiResults [data-tool="unlock"]')`)) === true, crAns.slice(0, 140));
await ev(`document.querySelector('#aiFab').click();`);
await ev(`document.querySelector('#aiInput').value='Is this safe and free?';document.querySelector('#aiAsk').click();`);
await sleep(400);
const sfAns = String(await ev(`document.querySelector('#aiResults').textContent`));
check('S3 helper honesty: "Safe & free?" -> free/safe answer, never saved', sfAns.includes('never saved with us') && sfAns.includes('3 free downloads'), sfAns.slice(0, 140));

// --- S4/S5: workbench — hints, drop-zone hiding, Copy (real clipboard call), Try Another ---
await ev(`openTool('qr');`);
await sleep(400);
check('S4 workbench QR: drop zone hidden (text-driven tool), hint says no file needed',
  (await ev(`document.querySelector('#dropZone').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#wbHint').textContent`)).includes('No file needed'), await ev(`document.querySelector('#wbHint').textContent`));
await ev(`openTool('merge');`);
await sleep(400);
check('S4 workbench Merge: drop zone shown, hint names .pdf, file input accepts .pdf',
  (await ev(`!document.querySelector('#dropZone').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#wbHint').textContent`)).includes('.pdf')
  && String(await ev(`document.querySelector('#fileInput').getAttribute('accept')`)).includes('.pdf'),
  await ev(`document.querySelector('#fileInput').getAttribute('accept')`));
await ev(`openTool('hindifont');`);
await sleep(400);
await ev(`document.querySelector('#optKruti').value='k';document.querySelector('#processBtn').click();`);
await sleep(1200);
check('S4 hindifont: result shows, Copy button visible for text result',
  (await ev(`!document.querySelector('#result').classList.contains('hidden')`)) === true
  && (await ev(`!document.querySelector('#copyBtn').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#resultArea').value`)).includes('क'), await ev(`document.querySelector('#resultText').textContent.slice(0,60)`));
await ev(`window.__copied=null; navigator.clipboard.writeText=async t=>{window.__copied=t;};`);
await ev(`document.querySelector('#copyBtn').click();`);
await sleep(800);
check('S4 copy: clipboard.writeText called with the converted text, button says Copied',
  String(await ev(`window.__copied`)).includes('क') && String(await ev(`document.querySelector('#copyBtn').textContent`)).includes('Copied'),
  'copied=' + String(await ev(`window.__copied`)).slice(0, 40));
await ev(`document.querySelector('#tryAnotherBtn').click();`);
await sleep(400);
check('S5 try another: result hidden, file list cleared, same tool still open',
  (await ev(`document.querySelector('#result').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#fileList').innerHTML`)) === ''
  && (await ev(`document.querySelector('#wbTitle').textContent`)).includes('Hindi Font Fix'), await ev(`document.querySelector('#wbTitle').textContent`));

// --- S6: Recently Used row appears after using a tool ---
await ev(`document.querySelector('#backBtn').click();`);
await sleep(400);
check('S6 recent row: Recently Used section visible on Home after tool use',
  (await ev(`!document.querySelector('#secRecent').classList.contains('hidden')`)) === true
  && (await ev(`document.querySelectorAll('#recentGrid .tool-card').length`)) >= 1, '');

// --- S7: themes — all 8 readable (computed contrast >= 4.5) + light uses white button text ---
let themeOk = true; const themeDetail = [];
for (const t of ['dark', 'light', 'midnight', 'forest', 'sunset', 'royal', 'ocean', 'rose']) {
  await ev(`applyTheme('${t}');`);
  await sleep(600); // body has a 300ms background/color transition — measure settled values, not mid-transition
  const r = await ev(`(()=>{const cs=getComputedStyle(document.body);const lum=h=>{const m=h.match(/\\d+(\\.\\d+)?/g).map(Number);const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);};const a=lum(cs.color),b=lum(cs.backgroundColor);return ((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toFixed(2);})()`);
  themeDetail.push(t + ':' + r);
  if (parseFloat(r) < 4.5) themeOk = false;
}
check('S7 themes: body text/background contrast >= 4.5:1 in all 8 themes', themeOk, themeDetail.join(' '));
await ev(`applyTheme('light');`);
await sleep(150);
check('S7 light theme: filled accent buttons use white text (dark text would fail)',
  String(await ev(`getComputedStyle(document.querySelector('#processBtn')||document.querySelector('.btn.primary')).color`)) === 'rgb(255, 255, 255)',
  await ev(`getComputedStyle(document.querySelector('.btn.primary')).color`));
await ev(`applyTheme('dark');`);

// --- S8: calm motion — no continuous animation on cards/icons/logo ---
const animIc = await ev(`getComputedStyle(document.querySelector('.tool-card .ic')).animationName`);
const animPitara = await ev(`getComputedStyle(document.querySelector('.pitara')).animationName`);
check('S8 calm motion: tool icons + pitara logo have NO running animation', animIc === 'none' && animPitara === 'none', 'ic=' + animIc + ' pitara=' + animPitara);
const hoverLift = await ev(`(()=>{for(const sh of document.styleSheets){try{for(const r of sh.cssRules){if(r.selectorText==='.tool-card:hover')return r.style.transform;}}catch(e){}}return 'n/a';})()`);
check('S8 calm motion: hover is a subtle lift only (translateY(-3px), no scale)', String(hoverLift).includes('translateY(-3px)') && !String(hoverLift).includes('scale'), 'hover transform=' + hoverLift);

// --- S9: reduced-motion respected (hover lift killed) ---
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await send('Page.reload', { ignoreCache: true });
await sleep(5000);
check('S9 reduced-motion: media query matches when emulated', (await ev(`matchMedia('(prefers-reduced-motion: reduce)').matches`)) === true, '');
check('S9 reduced-motion: card transition killed (0s) + no card animation',
  String(await ev(`getComputedStyle(document.querySelector('.tool-card')).transitionDuration`)) === '0s'
  && String(await ev(`getComputedStyle(document.querySelector('.tool-card')).animationName`)) === 'none',
  'transition=' + String(await ev(`getComputedStyle(document.querySelector('.tool-card')).transitionDuration`)));
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

// --- S10: limit status still shows at 0 (v2.6.4, post-redesign) ---
await ev(`localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 3}));renderFree();`);
await sleep(300);
check('S10 limit at 0: message shown + Download disabled', (await ev(`!document.querySelector('#limitNote').classList.contains('hidden')`)) === true
  && (await ev(`document.querySelector('#downloadBtn').disabled`)) === true, await ev(`document.querySelector('#limitNote').textContent.slice(0,60)`));
await ev(`localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 0}));renderFree();`);

// --- S11: privacy line in 6 languages + How It Works present ---
check('S11 privacy: hero line present (EN)', String(await ev(`document.querySelector('[data-i18n="privacyline"]').textContent`)).includes('never saved with us'), '');
await ev(`localStorage.setItem('tkp-lang','hi');applyLang('hi');`);
await sleep(300);
check('S11 privacy: hero line switches to Hindi', String(await ev(`document.querySelector('[data-i18n="privacyline"]').textContent`)).includes('save nahi hoti'), await ev(`document.querySelector('[data-i18n="privacyline"]').textContent`));
check('S11 how-it-works: 3 steps + honest notes on Home', (await ev(`document.querySelectorAll('#howto .how-steps li').length`)) === 3
  && String(await ev(`document.querySelector('#howto [data-i18n="howNotes"]').textContent`)).includes('printed text'), '');
await ev(`localStorage.setItem('tkp-lang','en');applyLang('en');`);

// --- S12: mobile ~390px — no horizontal overflow, search + helper fit ---
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.reload', { ignoreCache: true });
await sleep(5000);
check('S12 mobile 390px: no horizontal overflow', (await ev(`document.documentElement.scrollWidth`)) <= 391, 'scrollWidth=' + String(await ev(`document.documentElement.scrollWidth`)));
check('S12 mobile 390px: search input + chips visible, Login word visible',
  (await ev(`!!document.querySelector('#toolSearch') && document.querySelector('#toolSearch').getBoundingClientRect().width > 200`)) === true
  && (await ev(`document.querySelectorAll('#chipRow .chip').length`)) === 5
  && String(await ev(`document.querySelector('#loginBtn').textContent`)).includes('Login'), '');
await ev(`document.querySelector('#aiFab').click();`);
await sleep(300);
check('S12 mobile 390px: helper panel fits the viewport', (await ev(`document.querySelector('#aiPanel').getBoundingClientRect().width`)) <= 390
  && (await ev(`document.querySelector('#aiPanel').getBoundingClientRect().right`)) <= 391, '');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

// --- S13: OCR addendum (TEST-REPORT-OCR-10) — default, dead control, rotate note, honesty ---
await nav('index.html');
await ev(`openTool('ocr');`);
await sleep(400);
check('S13 OCR: language defaults to English-only (the digit-safe mode), no dead auto-rotate checkbox',
  (await ev(`document.querySelector('#ocrLang').value`)) === 'eng'
  && (await ev(`!document.querySelector('#autoRotate')`)) === true
  && (await ev(`!!document.querySelector('#ocrRotNote')`)) === true,
  'ocrLang=' + String(await ev(`document.querySelector('#ocrLang').value`)));
check('S13 OCR: workbench note states printed-only + numbers warning + scanned PDFs page 1 only',
  String(await ev(`document.querySelector('#wbNote').textContent`)).includes('Printed text only')
  && String(await ev(`document.querySelector('#wbNote').textContent`)).includes('only page 1 is read')
  && String(await ev(`document.querySelector('#wbNote').textContent`)).includes('English-only mode reads them correctly'),
  await ev(`document.querySelector('#wbNote').textContent.slice(0,120)`));
const dialogsBefore = dialogs.length;
await ev(`document.querySelector('#ocrExtra [data-rot="90"]').click();`);
await sleep(300);
check('S13 OCR: rotate button shows an inline note and fires NO dialog (old alert() is gone)',
  String(await ev(`document.querySelector('#ocrRotNote').textContent`)).includes('Rotation set to 90°')
  && dialogs.length === dialogsBefore, 'note=' + String(await ev(`document.querySelector('#ocrRotNote').textContent`)) + ' dialogs=' + dialogs.length);
await ev(`document.querySelector('#aiFab').click();`);
await ev(`document.querySelector('#aiInput').value='My OCR read 12500 as 2500, why are the numbers wrong?';document.querySelector('#aiAsk').click();`);
await sleep(400);
const numAns = String(await ev(`document.querySelector('#aiResults').textContent`));
check('S13 OCR: helper numbers question -> English-only fix + Open OCR link', numAns.includes('English only') && numAns.includes('12500')
  && (await ev(`!!document.querySelector('#aiResults [data-tool="ocr"]')`)) === true, numAns.slice(0, 140));
check('S13 OCR: How It Works notes say handwriting does not work (no "reliably" hedge)',
  String(await ev(`document.querySelector('#howto [data-i18n="howNotes"]').textContent`)).includes('handwriting does not work')
  && !String(await ev(`document.querySelector('#howto [data-i18n="howNotes"]').textContent`)).includes('reliably'), '');

// --- H1: handwrite search keywords (spec list, incl. multi-word queries) ---
for (const q of ['handwriting', 'hastlikhit', 'likhawat', 'assignment', 'handwriting me likho', 'notes print']) {
  await ev(`document.querySelector('#toolSearch').value='${q}';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(300);
  vis = await ev(visCards());
  check(`H1 search "${q}": Text to Handwriting visible`, vis.includes('Text to Handwriting'), JSON.stringify(vis));
}
await ev(`document.querySelector('#toolSearch').value='';document.querySelector('#toolSearch').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);

// --- H2: handwrite workbench opens (Exam & India tool, no file needed, honesty note) ---
await ev(`openTool('handwrite');`);
await sleep(500);
check('H2 workbench: title, drop zone hidden, no-file hint, honesty note, Generate button',
  (await ev(`document.querySelector('#wbTitle').textContent`)).includes('Text to Handwriting')
  && (await ev(`document.querySelector('#dropZone').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#wbHint').textContent`)).includes('No file needed')
  && (await ev(`!document.querySelector('#wbNote').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#wbNote').textContent`)).includes('NOT a real')
  && String(await ev(`document.querySelector('#processBtn').textContent`)).includes('Generate handwriting')
  && (await ev(`document.querySelectorAll('#optHwStyle option').length`)) === 5
  && (await ev(`document.querySelector('#optHwStyle').value`)) === 'cursive'
  && (await ev(`!!document.querySelector('#hwPreview')`)) === true,
  await ev(`document.querySelector('#wbNote').textContent.slice(0,80)`));
// H2b: the same tool opens on its own Exam & India page
await nav('exam-india.html');
await ev(`openTool('handwrite');`);
await sleep(500);
check('H2b exam page: Text to Handwriting opens on exam-india.html too',
  (await ev(`document.querySelector('#wbTitle').textContent`)).includes('Text to Handwriting')
  && (await ev(`!!document.querySelector('#optNotes')`)) === true, await ev(`location.pathname`));
await nav('index.html');
await ev(`openTool('handwrite');`);
await sleep(400);

// --- H3: live preview — English + Hindi notes, all 5 styles, ink/paper/size/spacing ---
await ev(`document.querySelector('#optNotes').value='My Physics notes\\nNewton first law: an object stays at rest.\\n\\nमेरा नाम योगेश है। यह मेरी हिंदी नोट्स हैं।';document.querySelector('#optNotes').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
check('H3 preview: typed English + Hindi notes show in the notebook preview',
  String(await ev(`document.querySelector('#hwPreview .hw-preview-text').textContent`)).includes('Newton first law')
  && String(await ev(`document.querySelector('#hwPreview .hw-preview-text').textContent`)).includes('मेरा नाम योगेश है'), '');
const styleFonts = { neat: 'Patrick Hand', cursive: 'Caveat', scribble: 'Shadows Into Light', round: 'Indie Flower', devanagari: 'Kalam' };
let stylesOk = true; const styleDetail = [];
for (const [id, font] of Object.entries(styleFonts)) {
  await ev(`document.querySelector('#optHwStyle').value='${id}';document.querySelector('#optHwStyle').dispatchEvent(new Event('input',{bubbles:true}));`);
  await sleep(200);
  const fam = String(await ev(`getComputedStyle(document.querySelector('#hwPreview')).fontFamily`));
  styleDetail.push(id + ':' + fam.split(',')[0]);
  if (!fam.includes(font)) stylesOk = false;
}
check('H3 preview: all 5 styles visibly change the preview font', stylesOk, styleDetail.join(' '));
await ev(`document.querySelector('#optHwInk').value='black';document.querySelector('#optHwInk').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(200);
check('H3 preview: black ink changes the preview colour', String(await ev(`getComputedStyle(document.querySelector('#hwPreview')).color`)) === 'rgb(34, 34, 34)',
  await ev(`getComputedStyle(document.querySelector('#hwPreview')).color`));
await ev(`document.querySelector('#optHwPaper').value='grid';document.querySelector('#optHwPaper').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(200);
check('H3 preview: grid paper changes the preview background', String(await ev(`getComputedStyle(document.querySelector('#hwPreview')).backgroundImage`)).includes('repeating-linear-gradient'), '');
await ev(`document.querySelector('#optHwSize').value='48';document.querySelector('#optHwSize').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#optHwSpace').value='1.9';document.querySelector('#optHwSpace').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(200);
check('H3 preview: Large size + Wide spacing change font-size/line-height', String(await ev(`getComputedStyle(document.querySelector('#hwPreview')).fontSize`)) === '30px'
  && String(await ev(`getComputedStyle(document.querySelector('#hwPreview')).lineHeight`)) === '57px',
  'fontSize=' + String(await ev(`getComputedStyle(document.querySelector('#hwPreview')).fontSize`)) + ' lineHeight=' + String(await ev(`getComputedStyle(document.querySelector('#hwPreview')).lineHeight`)));
// reset to defaults for the download checks below
await ev(`document.querySelector('#optHwStyle').value='cursive';document.querySelector('#optHwInk').value='blue';document.querySelector('#optHwPaper').value='ruled';document.querySelector('#optHwSize').value='38';document.querySelector('#optHwSpace').value='1.5';updateHwPreview();`);

// --- H4: Process -> PNG + PDF downloads, fonts really loaded, Print opens a window ---
await ev(`document.querySelector('#processBtn').click();`);
await sleep(2500);
check('H4 process: result shows, 1 A4 page, preview image + PDF/Print buttons visible',
  (await ev(`!document.querySelector('#result').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#resultText').textContent`)).includes('1 A4 page')
  && (await ev(`!document.querySelector('#resultImg').classList.contains('hidden')`)) === true
  && (await ev(`!document.querySelector('#hwPdfBtn').classList.contains('hidden')`)) === true
  && (await ev(`!document.querySelector('#hwPrintBtn').classList.contains('hidden')`)) === true,
  await ev(`document.querySelector('#resultText').textContent`));
check('H4 fonts: Caveat + Kalam are really loaded (not fallback)', (await ev(`document.fonts.check('16px "Caveat"')`)) === true
  && (await ev(`document.fonts.check('16px "Kalam"')`)) === true, '');
for (const f of ['handwriting.png', 'handwriting.pdf']) { const p = path.join(DL_DIR, f); if (fs.existsSync(p)) fs.unlinkSync(p); }
await ev(`document.querySelector('#downloadBtn').click();`);
await sleep(1500);
check('H4 PNG download: handwriting.png lands in the download folder', fs.existsSync(path.join(DL_DIR, 'handwriting.png')) && fs.statSync(path.join(DL_DIR, 'handwriting.png')).size > 10000,
  fs.existsSync(path.join(DL_DIR, 'handwriting.png')) ? fs.statSync(path.join(DL_DIR, 'handwriting.png')).size + ' B' : 'no file');
await ev(`document.querySelector('#hwPdfBtn').click();`);
await sleep(1500);
let pdfPages = -1, pdfSize = null;
if (fs.existsSync(path.join(DL_DIR, 'handwriting.pdf'))) {
  const pdfDoc = await PDFDocument.load(fs.readFileSync(path.join(DL_DIR, 'handwriting.pdf')));
  pdfPages = pdfDoc.getPageCount(); pdfSize = pdfDoc.getPage(0).getSize();
}
check('H4 PDF download: handwriting.pdf is a 1-page A4 PDF (595x842)', pdfPages === 1 && pdfSize && Math.round(pdfSize.width) === 595 && Math.round(pdfSize.height) === 842,
  'pages=' + pdfPages + ' size=' + JSON.stringify(pdfSize));
check('H4 limit: 2 downloads used 2 of the 3 free (PNG + PDF both count)', (await ev(`freeLeft()`)) === 1, 'freeLeft=' + String(await ev(`freeLeft()`)));
await ev(`window.__hwPrintWin=null;window.__hwPrintCalled=false;window.__hwOpenOrig=window.open;window.open=function(){const w=window.__hwOpenOrig.apply(window,arguments);window.__hwPrintWin=w;const iv=setInterval(()=>{try{if(w.document&&w.document.querySelectorAll('img').length){w.print=function(){window.__hwPrintCalled=true;};clearInterval(iv);}}catch(e){}},50);return w;}; 'wrapped'`);
await ev(`document.querySelector('#hwPrintBtn').click();`);
await sleep(1500);
check('H4 print: Print opens a window with the rendered page image and calls print()',
  (await ev(`!!window.__hwPrintWin && !window.__hwPrintWin.closed`)) === true
  && (await ev(`window.__hwPrintWin.document.querySelectorAll('img').length`)) === 1
  && (await ev(`window.__hwPrintCalled`)) === true,
  'imgs=' + String(await ev(`window.__hwPrintWin && window.__hwPrintWin.document.querySelectorAll('img').length`)) + ' printCalled=' + String(await ev(`window.__hwPrintCalled`)));
await ev(`try{window.__hwPrintWin.close();}catch(e){} window.open=window.__hwOpenOrig; 'restored'`);

// --- H5: long note paginates — 120 lines -> 5 pages, ZIP of PNGs + 5-page PDF, nothing cut off ---
await ev(`localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 0}));renderFree();`);
await ev(`document.querySelector('#optNotes').value=Array.from({length:120},(_,i)=>'Line number '+(i+1)+' of the assignment notes').join('\\n');document.querySelector('#optNotes').dispatchEvent(new Event('input',{bubbles:true}));`);
await ev(`document.querySelector('#processBtn').click();`);
await sleep(4000);
check('H5 long note: result says 5 A4 pages', String(await ev(`document.querySelector('#resultText').textContent`)).includes('5 A4 page'),
  await ev(`document.querySelector('#resultText').textContent`));
for (const f of ['handwriting-pages.zip', 'handwriting.pdf']) { const p = path.join(DL_DIR, f); if (fs.existsSync(p)) fs.unlinkSync(p); }
await ev(`document.querySelector('#downloadBtn').click();`);
await sleep(1500);
let zipInfo = '';
try {
  zipInfo = execSync(`python3 -c "import zipfile,struct;z=zipfile.ZipFile('${path.join(DL_DIR, 'handwriting-pages.zip')}');n=z.namelist();d=z.read('handwriting-page-1.png');w,h=struct.unpack('>II',d[16:24]);print(len(n),'|'.join(n),w,h)"`, { encoding: 'utf8' }).trim();
} catch (e) { zipInfo = 'ZIP READ FAILED: ' + e.message; }
check('H5 multi-page PNG: a ZIP with 5 page PNGs, each a 1240x1754 A4 render', zipInfo.startsWith('5 ') && zipInfo.includes('handwriting-page-5.png') && zipInfo.endsWith('1240 1754'), zipInfo);
await ev(`document.querySelector('#hwPdfBtn').click();`);
await sleep(1500);
let pdf5 = -1;
if (fs.existsSync(path.join(DL_DIR, 'handwriting.pdf'))) {
  pdf5 = (await PDFDocument.load(fs.readFileSync(path.join(DL_DIR, 'handwriting.pdf')))).getPageCount();
}
check('H5 multi-page PDF: 5 pages, matching the result text (no cut-off)', pdf5 === 5, 'pages=' + pdf5);

// --- H6: limit at 0 disables the PDF button too ---
await ev(`localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 3}));renderFree();`);
await sleep(300);
check('H6 limit at 0: Download + Download PDF (A4) both disabled', (await ev(`document.querySelector('#downloadBtn').disabled`)) === true
  && (await ev(`document.querySelector('#hwPdfBtn').disabled`)) === true, '');
await ev(`localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 0}));renderFree();`);

// --- H7: mobile ~390px — handwrite workbench fits and works ---
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await nav('index.html');
await ev(`openTool('handwrite');`);
await sleep(500);
await ev(`document.querySelector('#optNotes').value='Mobile notes test\\nSecond line.';document.querySelector('#optNotes').dispatchEvent(new Event('input',{bubbles:true}));`);
await sleep(300);
check('H7 mobile 390px: no horizontal overflow, preview fits the viewport',
  (await ev(`document.documentElement.scrollWidth`)) <= 391
  && (await ev(`document.querySelector('#hwPreview').getBoundingClientRect().width`)) <= 390
  && (await ev(`document.querySelector('#hwPreview').getBoundingClientRect().right`)) <= 391,
  'scrollWidth=' + String(await ev(`document.documentElement.scrollWidth`)));
await ev(`document.querySelector('#processBtn').click();`);
await sleep(2500);
check('H7 mobile 390px: Process produces a result', (await ev(`!document.querySelector('#result').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#resultText').textContent`)).includes('1 A4 page'), '');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

check('no page JS exceptions during the whole run', consoleErrs.length === 0, consoleErrs.slice(0, 3).join(' | '));

console.log('\n' + results.filter(r => r.ok).length + '/' + results.length + ' headless checks passed');
fs.writeFileSync('/tmp/tkp-test/cdp-v271-results.json', JSON.stringify(results, null, 2));
ws.close(); chrome.kill(); server.close();
process.exit(results.every(r => r.ok) ? 0 : 1);
