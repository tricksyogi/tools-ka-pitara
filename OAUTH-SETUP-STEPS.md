# Google + LinkedIn login — setup steps for the owner

**Status: the code is ready (v2.7.2). The buttons are live on the login screen,
but Google and LinkedIn login will NOT work until you do the steps below in
your own browser.** Right now, tapping either button honestly says
"Google / LinkedIn login is being connected — please use email login for now"
— that is the real state, not a bug. Email login works today and accepts any
valid email address (a second email is fine — it never has to be your "main" mail).

**No code change is needed after these steps.** The moment you enable a
provider below, that button starts working: it sends the user to Google /
LinkedIn, and back to the site logged in — favourites, recents and the
3-free-downloads/day limit work exactly like email login.

**Never share the secrets below with anyone, and never paste them into a
chat, email or file.** They go only into the two dashboards named here.
Nobody on the team needs them — not even to test: the site never shows them.

---

## What you need first

- Your Google account (for Google Cloud Console).
- Your LinkedIn account (for LinkedIn Developers).
- Access to the Supabase Dashboard for project `osymqrhzhqznuhshdkld`
  (https://supabase.com/dashboard/project/osymqrhzhqznuhshdkld).

## Exact URLs the setup uses (copy them exactly — one wrong character breaks it)

- **Supabase callback URL (both providers use this same one):**
  `https://osymqrhzhqznuhshdkld.supabase.co/auth/v1/callback`
- **Site URL (where users land back, logged in):**
  `https://tricksyogi.github.io/tools-ka-pitara/`

---

## (a) Google — create the credentials (about 10 minutes)

1. Open https://console.cloud.google.com/ and sign in with your Google account.
2. Top-left project picker → **New Project**. Name it e.g. `Tools Ka Pitara` →
   **Create**. Wait for it to finish, then make sure it is the selected project.
3. Left menu → **APIs & Services → OAuth consent screen**.
   - User type: **External** → **Create**.
   - App name: `Tools Ka Pitara`. User support email: your email.
   - Developer contact information: your email → **Save and Continue**.
   - Scopes and Test users: leave as-is → **Save and Continue** → **Back to Dashboard**.
   - (Optional but recommended: on the consent screen page, click **Publish App**
     so any Google account can sign in, not just test users. While it is in
     "Testing" mode, only the test users you add can sign in.)
4. Left menu → **APIs & Services → Credentials** → **+ Create Credentials →
   OAuth client ID**.
   - Application type: **Web application**. Name: `Tools Ka Pitara Web`.
   - Under **Authorized redirect URIs**, click **Add URI** and paste exactly:
     `https://osymqrhzhqznuhshdkld.supabase.co/auth/v1/callback`
   - **Create**.
5. A box shows your **Client ID** and **Client Secret**. Copy both somewhere
   safe for the next minute (you will paste them into Supabase in step (c)).
   You can always see them again later under Credentials → your OAuth client.

## (b) LinkedIn — create the credentials (about 10 minutes)

1. Open https://www.linkedin.com/developers/apps and sign in with LinkedIn.
2. **Create app**.
   - App name: `Tools Ka Pitara`. LinkedIn Page: pick your company page
     (create one first if you have none — LinkedIn requires a Page to
     create an app). Privacy policy URL: `https://tricksyogi.github.io/tools-ka-pitara/`
     (put the real privacy page here once the site has one).
   - App logo: upload the pitara logo if asked. → **Create app**.
3. On the app page, go to the **Products** tab → find
   **"Sign In with LinkedIn using OpenID Connect"** → **Request access**.
   Wait for it to be approved (usually instant for this product).
4. Go to the **Auth** tab.
   - Under **OAuth 2.0 settings → Authorized redirect URLs**, click
     **Add redirect URL** and paste exactly:
     `https://osymqrhzhqznuhshdkld.supabase.co/auth/v1/callback`
     → **Add**, then **Update** at the bottom of the page.
   - On the same Auth tab, copy your **Client ID** and **Client Secret**
     (click the eye icon to reveal the secret). Keep them for step (c).

## (c) Supabase — enable both providers (about 5 minutes)

1. Open https://supabase.com/dashboard/project/osymqrhzhqznuhshdkld
   → left menu → **Authentication → Providers**.
2. **Google** (under "Auth Providers"):
   - Turn **Enabled** ON.
   - Paste the **Client ID** and **Client Secret** from step (a).
   - **Save**.
3. **LinkedIn (OIDC)** (listed as "LinkedIn (OIDC)" — that is the current
   provider; the site uses its id `linkedin_oidc`):
   - Turn **Enabled** ON.
   - Paste the **Client ID** and **Client Secret** from step (b).
   - **Save**.
4. Same area → **Authentication → URL Configuration**. Check:
   - **Site URL** is `https://tricksyogi.github.io/tools-ka-pitara/`
   - **Redirect URLs** includes `https://tricksyogi.github.io/tools-ka-pitara/**`
     (add it if it is missing — without it Supabase ignores the redirect
     and the user lands on the wrong page after signing in).
   - No code change is needed for any of this — the site already sends
     `redirect_to` as the site URL on every OAuth click.

## (d) How to verify it works

1. Open https://tricksyogi.github.io/tools-ka-pitara/ in a fresh browser
   (or an incognito window) and click **Login**.
2. Click **Continue with Google** → sign in with a Google account →
   you must land back on the site, logged in, with your name on the
   Login button (e.g. "👤 Yogesh"). Open a tool — it must open without
   asking for login again.
3. Log out, then repeat with **Continue with LinkedIn** → sign in with
   LinkedIn → same result: back on the site, logged in.
4. Check the 3-free-downloads/day counter still counts down 3 → 2 → 1 → 0
   and blocks the 4th download, exactly like email login.
5. If a button still shows "login is being connected", that provider is
   not enabled yet in Supabase — re-check step (c) (Enabled ON + ID and
   secret saved). Do not change any code.

## If something goes wrong

| What you see | What it means | Fix |
|---|---|---|
| Button says "login is being connected" | Provider not enabled in Supabase yet (or ID/secret missing) | Step (c) again — Enabled ON, save |
| Google page says `redirect_uri_mismatch` | The redirect URI in Google Cloud does not match exactly | Step (a) step 4 — paste the callback URL character-for-character, no trailing spaces |
| LinkedIn page says `redirect_uri does not match` / `unauthorized` | Same, on the LinkedIn side | Step (b) step 4 — same exact URL, then Update |
| After sign-in you land on a bare `tricksyogi.github.io` 404 | Redirect URLs in Supabase do not include the site | Step (c) step 4 — add the site URL with `/**` |
| "This app isn't verified" (Google) | Normal for a new OAuth app until Google reviews it | Click Advanced → Go to Tools Ka Pitara (unsafe) to continue; or submit the app for verification in Cloud Console |

## Separate note — email confirmations (custom SMTP)

This is **not** part of Google/LinkedIn login and needs **no code change**.
Supabase's built-in email service only allows about **2 confirmation emails
per hour** — if several people sign up by email at once, later ones get a
"rate limit" message. Your separate step, when you want it:
Supabase Dashboard → **Authentication → Emails → SMTP Settings** → turn
**Enable Custom SMTP** ON and fill it with a Gmail **App Password**
(Google Account → Security → 2-Step Verification → App passwords → create
one for "Mail"). That lifts the limit. Email login itself already accepts
any valid address; this only changes how the confirmation mail is sent.
