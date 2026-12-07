// Headless end-to-end checks for Tools Ka Pitara v2.7.2 (run: node tests/cdp-v272.mjs)
// Serves the REAL repo files over HTTP and drives headless Chrome via CDP
// (Node 24 built-in WebSocket — no puppeteer). CDN scripts are the exact
// bytes the live site loads (same versions as index.html), fetched once into
// /tmp/tkp-test/cdn and served by Fetch interception, because the sandbox
// egress proxy breaks Chrome's TLS. Google Fonts are blocked (not needed
// here). Supabase is NOT contacted: every *.supabase.co request is
// intercepted — /auth/v1/authorize is answered with the EXACT live 400 the
// real Supabase returns today for a disabled provider (captured by curl
// 2026-12-08: {"code":400,"error_code":"validation_failed","msg":
// "Unsupported provider: provider is not enabled"}), /auth/v1/signup is
// captured then aborted (proves redirect_to, creates no account, sends no
// email), and every other Supabase request is aborted so login takes the
// offline local path — no real account is touched.
import { spawn, execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || '/home/hatch/workspace/tools-ka-pitara');
const PORT = 8909;
const CHROME = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const PROFILE = '/tmp/tkp-test/profile-v272';
const CDN_DIR = '/tmp/tkp-test/cdn';
const DL_DIR = '/tmp/tkp-test/dl-v272';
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
const chrome = spawn(CHROME, ['--remote-debugging-port=9223', `--user-data-dir=${PROFILE}`, '--no-sandbox', '--disable-gpu', '--window-size=1280,900', `http://127.0.0.1:${PORT}/index.html`], { stdio: 'ignore', env: cleanEnv });
async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9223/json/list')).json();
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
const authorizeCaptures = [];
// Live Supabase 400 for a disabled provider (curl, 2026-12-08) — the
// harness answers the probe fetch with this exact body + status.
const PROVIDER_DISABLED_BODY = JSON.stringify({ code: 400, error_code: 'validation_failed', msg: 'Unsupported provider: provider is not enabled' });
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Page.javascriptDialogOpening') { dialogs.push(m.params.message); send('Page.handleJavaScriptDialog', { accept: true }); }
  if (m.method === 'Runtime.exceptionThrown') consoleErrs.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrs.push(m.params.args.map(a => a.value || a.description).join(' '));
  if (m.method === 'Fetch.requestPaused') {
    const url = m.params.request.url;
    if (url.includes('/auth/v1/authorize')) {
      // The OAuth probe fetch: answer exactly like live Supabase does
      // while the provider is disabled (400 + CORS headers so the page
      // can read the body). Record which provider was probed.
      try { authorizeCaptures.push(new URL(url).searchParams.get('provider')); } catch {}
      send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 400, responseHeaders: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Access-Control-Allow-Origin', value: '*' } ], body: Buffer.from(PROVIDER_DISABLED_BODY).toString('base64') });
      return;
    }
    if (url.includes('/auth/v1/signup')) {
      if (m.params.request.method === 'OPTIONS') {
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
    if (url.includes(SB_HOST)) { send('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'Aborted' }); return; }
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
await send('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
await send('Fetch.enable', { patterns: [...Object.keys(CDN), `https://${SB_HOST}/*`].map(u => ({ urlPattern: u, requestStage: 'Request' })) });
await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL_DIR }).catch(() => {});
await send('Page.reload', { ignoreCache: true });
await sleep(4000);

// --- helpers ---
async function nav(path) {
  await ev(`location.href='${path}'`);
  // wait for init to finish wiring AND the reachability probe to settle:
  // the probe fails fast here (Fetch aborts it), but allow up to 20s.
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    const ready = await ev(`(document.querySelector('.chip') && document.querySelector('.chip').onclick !== null && (typeof sbProbeDone !== 'undefined' && sbProbeDone === true)) || (typeof isLoggedIn === 'function' && isLoggedIn())`);
    if (ready === true) return;
  }
  console.log('nav wait timed out for ' + path);
}
const openLogin = async () => { await ev(`document.querySelector('#loginBtn').click();`); await sleep(400); };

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
check('env: supabase-js loaded', (await ev('typeof window.supabase')) === 'object', 'typeof window.supabase');

// --- O1: OAuth buttons render on the login screen (English) ---
check('O1 buttons: Google + LinkedIn buttons visible with English labels + or-divider + note',
  (await ev(`!document.querySelector('#googleLoginBtn').classList.contains('hidden')`)) === true
  && String(await ev(`document.querySelector('#googleLoginBtn').textContent`)).includes('Continue with Google')
  && String(await ev(`document.querySelector('#linkedinLoginBtn').textContent`)).includes('Continue with LinkedIn')
  && String(await ev(`document.querySelector('.oauth-or').textContent`)).trim() === 'or'
  && String(await ev(`document.querySelector('#oauthNote').textContent`)).includes('email login'),
  await ev(`document.querySelector('#oauthNote').textContent.slice(0,80)`));

// --- O2: Google click on an UNCONFIGURED provider — honest pending message, no navigation, no fake login ---
const hrefBefore = await ev(`location.href`);
await ev(`document.querySelector('#googleLoginBtn').click();`);
await sleep(2500);
check('O2 Google (provider disabled): honest pending message in-screen',
  String(await ev(`document.querySelector('#loginMsg').textContent`)) === 'Google login is being connected — please use email login for now.',
  await ev(`document.querySelector('#loginMsg').textContent`));
check('O2 Google: NO navigation away from the site (stayed on the login screen)',
  (await ev(`location.href`)) === hrefBefore
  && (await ev(`!document.querySelector('#loginPanel').classList.contains('hidden')`)) === true,
  await ev(`location.href`));
check('O2 Google: NO fake login — still logged out, no local login record written',
  (await ev('isLoggedIn()')) === false && (await ev(`localStorage.getItem('tkp-user')`)) === null, '');
check('O2 Google: the probe really hit Supabase authorize with provider=google',
  authorizeCaptures.includes('google'), 'captured providers: ' + authorizeCaptures.join(','));
check('O2 Google: buttons re-enabled after the failed probe (no dead click)',
  (await ev(`document.querySelector('#googleLoginBtn').disabled`)) === false
  && (await ev(`document.querySelector('#linkedinLoginBtn').disabled`)) === false, '');

// --- O3: LinkedIn click — same honest behaviour, provider id is linkedin_oidc ---
await ev(`document.querySelector('#linkedinLoginBtn').click();`);
await sleep(2500);
check('O3 LinkedIn (provider disabled): honest pending message in-screen',
  String(await ev(`document.querySelector('#loginMsg').textContent`)) === 'LinkedIn login is being connected — please use email login for now.',
  await ev(`document.querySelector('#loginMsg').textContent`));
check('O3 LinkedIn: NO navigation, still logged out, no local login record',
  (await ev(`location.href`)) === hrefBefore && (await ev('isLoggedIn()')) === false
  && (await ev(`localStorage.getItem('tkp-user')`)) === null, '');
check('O3 LinkedIn: the probe really hit Supabase authorize with provider=linkedin_oidc',
  authorizeCaptures.includes('linkedin_oidc'), 'captured providers: ' + authorizeCaptures.join(','));

// --- O4: all 6 languages — button labels + pending message switch ---
const LANG_CASES = {
  hi: ['Google se continue karein', 'LinkedIn se continue karein', 'Google login joda ja raha hai — abhi ke liye email login use karein.'],
  hing: ['Google se continue karo', 'LinkedIn se continue karo', 'Google login abhi connect ho raha hai — abhi ke liye email login use karo.'],
  ur: ['Google se jaari rakhen', 'LinkedIn se jaari rakhen', 'Google login joda ja raha hai — abhi ke liye email login istemal karen.'],
  pa: ['Google naal continue karo', 'LinkedIn naal continue karo', 'Google login ajje connect ho reha hai — hun layi email login varto.'],
  fr: ['Google se login kar, dost', 'LinkedIn se login kar, dost', 'Google login abhi connect ho raha hai, dost — abhi ke liye email login use kar.'],
};
for (const [lang, [gLabel, lLabel, gPending]] of Object.entries(LANG_CASES)) {
  await ev(`localStorage.setItem('tkp-lang','${lang}');applyLang('${lang}');`);
  await sleep(300);
  const gBtn = String(await ev(`document.querySelector('#googleLoginBtn').textContent`));
  const lBtn = String(await ev(`document.querySelector('#linkedinLoginBtn').textContent`));
  const labelsOk = gBtn.includes(gLabel) && lBtn.includes(lLabel);
  await ev(`document.querySelector('#googleLoginBtn').click();`);
  await sleep(2000);
  const msg = String(await ev(`document.querySelector('#loginMsg').textContent`));
  check(`O4 ${lang}: button labels switch + Google click shows the pending message in ${lang}`,
    labelsOk && msg === gPending, `gBtn=${gBtn.trim().slice(0, 40)} msg=${msg.slice(0, 60)}`);
}
await ev(`localStorage.setItem('tkp-lang','en');applyLang('en');`);
await sleep(300);

// --- O5: email signup/login flow unchanged (offline local path, Supabase unreachable) ---
await ev(`document.querySelector('#loginName').value='Test Yogi';document.querySelector('#loginEmail').value='second.mail@yahoo.co.in';document.querySelector('#loginPass').value='test1234';document.querySelector('#createAccountBtn').click();`);
await sleep(4000);
check('O5 email signup: secondary address accepted, offline welcome, logged in',
  (await ev('isLoggedIn()')) === true
  && String(await ev(`document.querySelector('#loginMsg').textContent`)).includes('Welcome'),
  await ev(`document.querySelector('#loginMsg').textContent`));
check('O5 email signup: client sent emailRedirectTo = the page directory (v2.6.4, no 404)',
  signupCapture && (signupCapture.url + signupCapture.postData).includes('redirect_to') && decodeURIComponent(signupCapture.url).includes(`http://127.0.0.1:${PORT}/`),
  signupCapture ? signupCapture.url.slice(0, 220) : 'no signup request captured');
await ev(`document.querySelector('#loginBtn').click();`);
await sleep(400);
await ev(`document.querySelector('#logoutBtn').click();`);
await sleep(500);
check('O5 logout: logged out again', (await ev('isLoggedIn()')) === false, '');
await ev(`document.querySelector('#loginBtn').click();`);
await sleep(400);
await ev(`document.querySelector('#loginName').value='Test Yogi';document.querySelector('#loginEmail').value='second.mail@yahoo.co.in';document.querySelector('#loginPass').value='test1234';document.querySelector('#doLogin').click();`);
await sleep(2500);
check('O5 email login: offline local login succeeds with the secondary address',
  (await ev('isLoggedIn()')) === true, await ev(`document.querySelector('#loginMsg').textContent`));

// --- O6: 3/day limit intact ---
await ev(`openTool('qr');`);
await sleep(500);
await ev(`localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 3}));renderFree();`);
await sleep(300);
check('O6 limit at 0: message shown + Download disabled', (await ev(`!document.querySelector('#limitNote').classList.contains('hidden')`)) === true
  && (await ev(`document.querySelector('#downloadBtn').disabled`)) === true, await ev(`document.querySelector('#limitNote').textContent.slice(0,60)`));
await ev(`localStorage.setItem('tkp-free', JSON.stringify({day: istToday(), used: 0}));renderFree();`);
await sleep(200);
check('O6 limit reset: Download enabled again at 3 left', (await ev(`document.querySelector('#downloadBtn').disabled`)) === false, '');

// --- O7: handwrite tool still opens (v2.7.1 no-regress spot check) ---
await ev(`document.querySelector('#backBtn').click();`);
await sleep(400);
await ev(`openTool('handwrite');`);
await sleep(500);
check('O7 no-regress: Text to Handwriting workbench still opens after login',
  (await ev(`document.querySelector('#wbTitle').textContent`)).includes('Text to Handwriting')
  && (await ev(`document.querySelector('#dropZone').classList.contains('hidden')`)) === true, '');

// --- M1: mobile ~390px — OAuth buttons fit, click shows the pending message ---
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await nav('index.html');
await openLogin();
const m1 = await ev(`(()=>{const g=document.querySelector('#googleLoginBtn').getBoundingClientRect();const l=document.querySelector('#linkedinLoginBtn').getBoundingClientRect();return JSON.stringify({panelHidden:document.querySelector('#loginPanel').classList.contains('hidden'),sw:document.documentElement.scrollWidth,g:{l:Math.round(g.left),r:Math.round(g.right),w:Math.round(g.width)},ln:{l:Math.round(l.left),r:Math.round(l.right),w:Math.round(l.width)}});})()`);
const m1v = JSON.parse(m1);
check('M1 mobile 390px: no horizontal overflow, Google + LinkedIn buttons fit the viewport',
  m1v.sw <= 391 && m1v.g.r <= 391 && m1v.ln.r <= 391 && m1v.g.w > 200, m1);
await ev(`document.querySelector('#googleLoginBtn').click();`);
await sleep(2500);
check('M1 mobile 390px: Google click shows the honest pending message (not a dead click)',
  String(await ev(`document.querySelector('#loginMsg').textContent`)) === 'Google login is being connected — please use email login for now.',
  await ev(`document.querySelector('#loginMsg').textContent`));
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

check('no page JS exceptions during the whole run', consoleErrs.length === 0, consoleErrs.slice(0, 3).join(' | '));
check('no blocking dialogs fired', dialogs.length === 0, dialogs.slice(0, 3).join(' | '));

console.log('\n' + results.filter(r => r.ok).length + '/' + results.length + ' headless checks passed');
fs.writeFileSync('/tmp/tkp-test/cdp-v272-results.json', JSON.stringify(results, null, 2));
ws.close(); chrome.kill(); server.close();
process.exit(results.every(r => r.ok) ? 0 : 1);
