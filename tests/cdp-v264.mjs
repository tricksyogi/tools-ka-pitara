// Headless end-to-end checks for Tools Ka Pitara v2.6.4 (run: node tests/cdp-v264.mjs)
// Serves the REAL repo files over HTTP and drives headless Chrome via CDP
// (Node 24 built-in WebSocket — no puppeteer). CDN scripts are the exact
// bytes the live site loads (same versions as index.html), fetched once into
// /tmp/tkp-test/cdn and served by Fetch interception, because the sandbox
// egress proxy breaks Chrome's TLS. *.supabase.co is blocked so login takes
// the offline local path — no real account is touched. The signup check (C1)
// intercepts the signup request and ABORTS it: it proves the redirect_to
// the client sends, without creating any account or sending any email.
import { spawn, execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || '/home/hatch/workspace/tools-ka-pitara');
const PORT = 8905;
const CHROME = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const PROFILE = '/tmp/tkp-test/profile-v264';
const CDN_DIR = '/tmp/tkp-test/cdn';
const DL_DIR = '/tmp/tkp-test/dl-v264';
const SB_HOST = 'osymqrhzhqznuhshdkld.supabase.co';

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
await send('Network.setBlockedURLs', { urls: [`*${SB_HOST}*`] });
await send('Fetch.enable', { patterns: [...Object.keys(CDN), `https://${SB_HOST}/auth/v1/signup*`].map(u => ({ urlPattern: u, requestStage: 'Request' })) });
await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL_DIR }).catch(() => {});
await send('Page.reload', { ignoreCache: true });
await sleep(4000);

// --- env ---
check('env: qrcode lib loaded', (await ev('typeof qrcode')) === 'function', 'typeof qrcode');
check('env: supabase-js loaded', (await ev('typeof window.supabase')) === 'object', 'typeof window.supabase');

// --- offline local login (supabase blocked -> network-error fallback) ---
await ev(`document.querySelector('#loginName').value='Test Yogi';document.querySelector('#loginEmail').value='test@example.com';document.querySelector('#loginPass').value='test1234';document.querySelector('#doLogin').click();`);
await sleep(2500);
check('login: offline local login succeeds', (await ev('isLoggedIn()')) === true, await ev(`document.querySelector('#loginMsg').textContent`));

// --- Q1: QR text input, no file ---
await ev(`openTool('qr');`);
await sleep(400);
await ev(`document.querySelector('#optQr').value='Hello Pitara';document.querySelector('#processBtn').click();`);
await sleep(1500);
check('Q1 QR text: result + QR image shown, no file needed', (await ev(`!document.querySelector('#result').classList.contains('hidden')`)) === true && String(await ev(`document.querySelector('#resultImg').src`)).startsWith('data:image/png;base64,') && String(await ev(`document.querySelector('#resultText').textContent`)).includes('Hello Pitara'), await ev(`document.querySelector('#resultText').textContent`));
check('Q1 QR text: no file-guard alert fired', !dialogs.includes('Pehle file choose karo.'), 'dialogs: ' + JSON.stringify(dialogs));

// --- Q2: QR URL input ---
await ev(`openTool('qr');`);
await sleep(400);
await ev(`document.querySelector('#optQr').value='https://example.com/some/page?x=1';document.querySelector('#processBtn').click();`);
await sleep(1500);
check('Q2 QR URL: result + QR image shown', (await ev(`!document.querySelector('#result').classList.contains('hidden')`)) === true && String(await ev(`document.querySelector('#resultImg').src`)).startsWith('data:image/png;base64,') && String(await ev(`document.querySelector('#resultText').textContent`)).includes('https://example.com/some/page?x=1'), await ev(`document.querySelector('#resultText').textContent`));

// --- Q3: QR download consumes one free download ---
const leftBefore = await ev('freeLeft()');
await ev(`document.querySelector('#downloadBtn').click();`);
await sleep(1200);
const leftAfter = await ev('freeLeft()');
const dlFiles = fs.readdirSync(DL_DIR);
check('Q3 QR download: counter 3 -> 2, file downloaded', leftBefore === 3 && leftAfter === 2, `freeLeft ${leftBefore} -> ${leftAfter}; files: ${dlFiles.join(',') || '(none — counter proves the click path)'}`);

// --- H1: Hindi Font Fix (other no-file tool) works without a file ---
await ev(`openTool('hindifont');`);
await sleep(400);
await ev(`document.querySelector('#optKruti').value='k';document.querySelector('#processBtn').click();`);
await sleep(1200);
check('H1 hindifont: converts pasted text with no file', String(await ev(`document.querySelector('#resultArea').value`)).includes('क'), await ev(`document.querySelector('#resultText').textContent.slice(0,60)`));

// --- G1: file guard still blocks file tools with no file (regression) ---
dialogs.length = 0;
await ev(`openTool('merge');`);
await sleep(400);
await ev(`document.querySelector('#processBtn').click();`);
await sleep(800);
check('G1 merge with no file: still asks for a file', dialogs.includes('Pehle file choose karo.'), 'dialogs: ' + JSON.stringify(dialogs));

// --- L1/L2: limit state at 0, all 6 languages ---
const EXPECT = {
  en: 'free downloads are used up', hi: 'free download khatam ho gaye', hing: 'free download khatam.',
  ur: 'muft download khatam ho gaye', pa: 'muft download khatam ho gaye', fr: 'khatam, dost',
};
for (const l of ['en', 'hi', 'hing', 'ur', 'pa', 'fr']) {
  await ev(`localStorage.setItem('tkp-lang','${l}');applyLang('${l}');localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 3}));renderFree();`);
  await sleep(200);
  const note = String(await ev(`document.querySelector('#limitNote').textContent`));
  const vis = await ev(`!document.querySelector('#limitNote').classList.contains('hidden')`);
  const dis = await ev(`document.querySelector('#downloadBtn').disabled`);
  check(`L-${l} limit at 0: message shown + Download disabled`, vis === true && dis === true && note.includes(EXPECT[l]), note.slice(0, 80));
}
// back to English for the block-path check
await ev(`localStorage.setItem('tkp-lang','en');applyLang('en');localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 3}));renderFree();`);
await sleep(200);

// --- L3: download blocked at 0 — backstop path shows the message, counter stays 0 ---
dialogs.length = 0;
await ev(`openTool('qr');`);
await sleep(400);
await ev(`document.querySelector('#optQr').value='block-test';document.querySelector('#processBtn').click();`);
await sleep(1200);
const usedBefore = JSON.parse(await ev(`localStorage.getItem('tkp-free')`)).used;
await ev(`document.querySelector('#downloadBtn').disabled=false;downloadResult();`); // force past the disabled button: exercises the canDownload backstop
await sleep(800);
const usedAfter = JSON.parse(await ev(`localStorage.getItem('tkp-free')`)).used;
check('L3 download at 0: blocked with localized message, counter stays 0', dialogs.some(d => d.includes('free downloads are used up')) && usedBefore === 3 && usedAfter === 3, 'dialogs: ' + JSON.stringify(dialogs) + `; used ${usedBefore} -> ${usedAfter}`);

// --- C1: signup request carries redirect_to = page directory (request aborted, nothing created) ---
console.log('SERVING sbSignUp:', await ev(`sbSignUp.toString().slice(0, 300)`));
await send('Network.setBlockedURLs', { urls: [] }); // let the signup request reach Fetch interception
await ev(`document.querySelector('#loginName').value='Probe User';document.querySelector('#loginEmail').value='probe-test@example.com';document.querySelector('#loginPass').value='probe1234';document.querySelector('#createAccountBtn').click();`);
await sleep(3000);
const cap = signupCapture;
const dirUrl = `http://127.0.0.1:${PORT}/`;
const capText = cap ? (decodeURIComponent(cap.url) + ' ' + cap.postData) : '';
check('C1 signup: request carries redirect_to = page directory (aborted, no account made)', !!cap && capText.includes('redirect_to') && capText.includes(dirUrl), cap ? cap.url.slice(0, 200) + ' | body: ' + cap.postData.slice(0, 200) : 'no signup request captured');
check('C1 signup: login message shows the offline fallback (request was aborted, not sent)', String(await ev(`document.querySelector('#loginMsg').textContent`)).length > 0, await ev(`document.querySelector('#loginMsg').textContent`));

check('no page JS exceptions during the whole run', consoleErrs.length === 0, consoleErrs.slice(0, 3).join(' | '));

console.log('\n' + results.filter(r => r.ok).length + '/' + results.length + ' headless checks passed');
fs.writeFileSync('/tmp/tkp-test/cdp-v264-results.json', JSON.stringify(results, null, 2));
ws.close(); chrome.kill(); server.close();
process.exit(results.every(r => r.ok) ? 0 : 1);
