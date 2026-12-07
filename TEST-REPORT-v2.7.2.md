# TEST-REPORT — Tools Ka Pitara v2.7.2: Login options — Google + LinkedIn + Email

- **Date:** 2026-12-08 (build + tests ~01:50–02:00 IST)
- **Owner order:** 2026-12-08 01:49 IST (voice call) — login screen must offer
  Login with LinkedIn, Login with Google, and Email login; email login must
  accept ANY valid email the user chooses (a secondary email is fine, never
  forced to be their "main" mail). This order OVERRIDES the old 2026-12-06
  deferral ("he will do it himself later").
- **Base commit (pre-change, verified):** `fa82739c` (v2.7.1 head, live)
- **New commit SHA:** _to be filled after push — see §8_
- **Live URL:** https://tricksyogi.github.io/tools-ka-pitara/
- **Pre-change verification:** all 6 tracked served files byte-matched the live
  raw-GitHub copies at `fa82739c` before any edit (`app.js`, `index.html`,
  `style.css`, `config.json`, `supabase/client.js`, `tests/test-node.cjs` —
  sha256 identical). Local tree has no `.git` (as in prior rounds); push goes
  via the GitHub connector snapshot push, with the sync record at
  `~/workspace/tools-ka-pitara.muse-github-snapshot-sync.json`.
- **Verdict: 71/71 node tests + 28/28 headless CDP checks pass, 0 failures,
  0 page JS exceptions, 0 dialogs. No regressions found.**

## §1 What was built

Login screen now offers three options, in this order: **(1) Continue with
Google, (2) Continue with LinkedIn, (3) email login** (email + password +
forgot-password, unchanged).

- **Buttons:** stacked full-width above the email form on the login card, on
  all 6 pages that carry the panel (`index.html`, `pdf-tools.html`,
  `photo-tools.html`, `exam-india.html`, `myspace.html`, `blog.html` — the
  login chunk is byte-identical across all 6). Labels, the "or" divider, the
  note under the buttons, the pending messages and the network-error message
  are all in the 6 languages (7 new I18N keys × 6 languages).
- **Wiring:** `sbSignInWithOAuth(provider)` (`supabase/client.js`) calls
  `sb.auth.signInWithOAuth({ provider, options: { redirectTo: SITE_URL,
  skipBrowserRedirect: true } })` with
  `SITE_URL = 'https://tricksyogi.github.io/tools-ka-pitara/'`, providers
  `'google'` and `'linkedin_oidc'` (Supabase's current LinkedIn id — the old
  `'linkedin'` id is deprecated and is never used). `doOAuthLogin(provider)`
  (`app.js`) navigates to the provider only after the probe succeeds.
- **Callback:** supabase-js stores the session from the redirect URL;
  `initSbSession()` picks it up exactly like an email login, and a
  `SIGNED_IN` listener (`watchSbAuthState()`) is the backstop for a session
  landing after init. `ensureSbProfile()` creates the `pitara.profiles` row
  for an OAuth user who has none yet, with the OAuth profile name
  (`user_metadata.full_name` → `name` → `preferred_username`, call_name =
  first name) — same favourites/recents sync, same 3/day limit, same
  display-name handling. The `?code=` / `#access_token=` params are stripped
  from the address bar once the session exists.
- **Email:** verified by reading the code — the only validation is the generic
  `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` shape check in `doLogin()`; there is no
  domain allowlist/blocklist and no "main mail" rule anywhere in `app.js` /
  `client.js`. No code change was needed for email; the node tests now assert
  6 secondary addresses pass (incl. `+tag` and Yahoo/Proton/Outlook/iCloud)
  and 6 invalid ones fail.
- **Setup doc:** `OAUTH-SETUP-STEPS.md` (repo root) — exact owner steps for
  Google Cloud Console (OAuth consent screen → OAuth client ID, Web
  application), LinkedIn Developers (app → "Sign In with LinkedIn using
  OpenID Connect" → Auth tab), Supabase Dashboard → Authentication →
  Providers (enable Google + LinkedIn (OIDC), paste ID + secret), URL
  Configuration check, verify steps, a troubleshooting table, and the
  custom-SMTP note (built-in 2-emails/hour limit; Gmail App Password →
  Authentication → Emails → SMTP Settings; no code change).

## §2 Why the probe exists (the key design point)

`supabase-js` 2.120.0 builds the authorize URL **locally** and
`window.location.assign()`s it immediately — it makes **no network call**
first (verified by reading the bundled `signInWithOAuth` →
`_handleProviderSignIn` → `_getUrlForProvider`). A plain
`signInWithOAuth()` call on a disabled provider would therefore dump the
user on a raw Supabase 400 page with no in-screen message and no way back.

So the code asks for the URL with `skipBrowserRedirect: true` (no navigation
yet) and probes it with `fetch(url, {redirect:'manual'})` first. GoTrue
answers that authorize GET with **400
`{"msg":"Unsupported provider: provider is not enabled"}`** while the
provider is disabled, and with **200 `{"url": "<provider sign-in URL>"}`**
once it is enabled (`skip_http_redirect` makes it return JSON, not a 302;
the endpoint returns `Access-Control-Allow-Origin` for the site origin, so
the browser fetch can read the answer). Only on a 200 does the page
navigate. While disabled, the user stays on the login screen and sees the
honest pending message in their own language; no login record is written
and the buttons re-enable (no dead click).

## §3 Live evidence the providers are disabled (not assumed)

Direct `curl` against the live Supabase project, 2026-12-08 ~01:55 IST:

- `GET /auth/v1/authorize?provider=google&redirect_to=...` →
  `400 {"code":400,"error_code":"validation_failed","msg":"Unsupported provider: provider is not enabled"}`
- Same for `provider=linkedin_oidc` and for the old `provider=linkedin` →
  identical 400. Only Email is enabled, as stated in the task.
- With `Origin: https://tricksyogi.github.io`, the 400 carries
  `Access-Control-Allow-Origin: https://tricksyogi.github.io` — the probe
  fetch works from the real site.

## §4 What was NOT done (by design)

- **No credential invented, hardcoded or asked for.** No `client_secret`,
  token or secret-like string exists anywhere in `app.js`, `client.js` or
  any page (node test asserts this). The code works the moment the owner
  pastes his own IDs/secrets into Supabase and enables the providers, with
  zero further code change.
- **No phone login** (owner: not now). Email/password + forgot-password flow
  untouched. `config.json`, `admin.html`, `supabase/` schema, `extension/`,
  themes, the v2.7.1 handwrite tool and OCR behaviour untouched.
- **OAuth success path not end-to-end proven live** — it cannot be, until the
  owner enables a provider (there is no credential to test with, and
  inventing one would be faking it). What IS proven: the disabled-provider
  path against the exact live 400 (CDP O2/O3), the probe wiring
  (authorize requests captured with `provider=google` /
  `provider=linkedin_oidc`), and the callback/profile code paths by static
  tests. The owner verify steps in `OAUTH-SETUP-STEPS.md` §(d) are the
  live proof to run after enabling.

## §5 Node tests — 71/71

`NODE_PATH=/tmp/tkp-test/node_modules node tests/test-node.cjs` →
**71/71 pass** (61 pre-existing + 10 new in §22). New checks:

1. Google + LinkedIn buttons (labelled, or-divider + note) above the email
   form on all 6 pages.
2. All 7 OAuth I18N keys in all 6 languages; EN pending names the provider
   + email fallback.
3. `sbSignInWithOAuth` probes before any redirect (`skipBrowserRedirect` +
   fetch probe + sentinel; SITE_URL exact; no `location.assign` in
   client.js code).
4. `doOAuthLogin` wires `google` / `linkedin_oidc`, navigates only after the
   probe, shows pending on the sentinel; deprecated `'linkedin'` id never
   used as a provider.
5. Callback handled — `SIGNED_IN` listener + profiles row with OAuth name
   (`full_name` fallback, call_name = first name) + `?code=` stripped.
6. Email accepts any valid address (6 secondary pass, 6 invalid fail, no
   domain list, no "main mail" rule).
7. No credential hardcoded (no client secret / token).
8. `OAUTH-SETUP-STEPS.md` complete (exact callback URI, both consoles,
   Supabase Providers, verify steps, SMTP note).
9. OAuth CSS present, no animation on OAuth UI (calm-motion rule).
10. No-regress: fail-closed gate + v2.6.4 confirm redirect + QR/handwrite
    no-file + limit disable + 3/day intact.

(One failure during the run was a test bug, not a code bug: the
no-early-redirect check matched the word `location.assign` inside the
explanatory comment in `client.js`. Fixed to check code only; 71/71 after.)

## §6 Headless CDP — 28/28

`node tests/cdp-v272.mjs` → **28/28 pass, 0 page JS exceptions,
0 dialogs** (desktop 1280px + ~390px mobile). The harness intercepts
`*.supabase.co`: `/auth/v1/authorize` is answered with the exact live 400
above, `/auth/v1/signup` is captured then aborted (no account, no email),
all other Supabase requests are aborted (offline local path).

- **G0 (2):** gate still blocks while logged out; `isLoggedIn()` false.
- **O1 (1):** buttons render with English labels + or-divider + note.
- **O2 (5):** Google click on the disabled provider → exact EN pending
  message, NO navigation, NO fake login (still logged out, no `tkp-user`
  written), the probe really hit authorize with `provider=google`,
  buttons re-enabled.
- **O3 (3):** LinkedIn click → exact EN pending message, no navigation, no
  fake login, probe captured with `provider=linkedin_oidc`.
- **O4 (5):** hi/hing/ur/pa/fr — button labels switch and the Google pending
  message appears in each language (exact-string match).
- **O5 (4):** email signup with secondary address `second.mail@yahoo.co.in`
  accepted (offline welcome, logged in); client sent `emailRedirectTo` as
  `?redirect_to=http://127.0.0.1:8909/` on the signup URL (v2.6.4 intact —
  note: `redirect_to` travels as a URL query param, not in the POST body;
  the first run of this check looked in the body and failed on the test,
  not the code); logout works; email login with the secondary address
  succeeds.
- **O6 (2):** limit at 0 shows the message + Download disabled; reset to 3
  re-enables.
- **O7 (1):** Text to Handwriting workbench still opens (v2.7.1 no-regress).
- **M1 (2):** 390px — no horizontal overflow, buttons 312px wide, right
  edge 351px (inside 390); Google click shows the EN pending message.
  (First run: M1 failed once on a stale rect — buttons measured before the
  panel finished opening; rerun with rects in the detail passed cleanly.)

## §7 Files changed

- `app.js` — 7 OAuth I18N keys × 6 languages; `oauthDisplayName()`,
  `ensureSbProfile()`, `syncSbUserData()`, `watchSbAuthState()` (SIGNED_IN
  listener); `initSbSession()` uses the shared sync + strips `?code=` after
  an OAuth session lands; `doOAuthLogin()`; header name uses the OAuth
  display name; `#googleLoginBtn` / `#linkedinLoginBtn` click bindings.
- `supabase/client.js` — `SITE_URL` + `sbSignInWithOAuth()` (probe-first)
  + `stripSkipRedirect()`.
- `index.html`, `pdf-tools.html`, `photo-tools.html`, `exam-india.html`,
  `myspace.html`, `blog.html` — identical OAuth button row + or-divider +
  note above the email form.
- `style.css` — `.oauth-row` / `.oauth-btn` / `.oauth-mark` / `.oauth-or` /
  `.oauth-note` (no animation).
- `OAUTH-SETUP-STEPS.md` — new, repo root.
- `tests/test-node.cjs` — §22, 10 new checks (61 → 71).
- `tests/cdp-v272.mjs` — new, 28 checks.
- `README.md` — v2.7.2 bullet.
- `TEST-REPORT-v2.7.2.md` — this file.
- **NOT touched:** `config.json`, `admin.html`, `supabase/schema.sql`,
  `supabase/SETUP.md`, `supabase/WIRING.md`, `extension/`, themes,
  handwrite tool, OCR behaviour.

## §8 Push / commit

- Local tree has no `.git` (same as v2.7.0/v2.7.1 rounds) — **no local git
  commit SHA exists to report**. Head `fa82739c` was verified by raw-GitHub
  byte-match before editing. Push goes via the GitHub connector snapshot
  push by the coordinator; fill the new commit SHA here after push.
- **Known limits / follow-ups for the owner:** (1) enable Google/LinkedIn
  per `OAUTH-SETUP-STEPS.md`, then run its §(d) verify steps — the live
  OAuth success round-trip is the one path that cannot be proven until
  then; (2) if a user clicks Deny at Google/LinkedIn, Supabase redirects
  back with `?error=access_denied` and no session — the site currently
  leaves that in the URL and shows no specific message (next small fix if
  the owner wants it); (3) email confirmations still hit Supabase's
  built-in ~2/hour limit until custom SMTP is set (see the setup doc).
