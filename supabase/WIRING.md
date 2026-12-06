# Wiring checklist — Supabase into Tools Ka Pitara (do AFTER owner pastes URL + anon key)

## 0. Preconditions (owner)
- [ ] Supabase project created (Mumbai region), `supabase/schema.sql` run in SQL Editor
- [ ] Project URL + anon public key pasted in chat (never DB password, never service_role key)

## 1. Configure (2 lines)
- [ ] Fill `SUPABASE_URL` + `SUPABASE_ANON_KEY` in `supabase/client.js`
- [ ] index.html: add `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>` then `<script src="supabase/client.js"></script>` before app.js

## 2. Replace localStorage calls in app.js (keep local fallback if Supabase unreachable)
- [ ] `doLogin()` → `sbSignIn()` / `sbSignUp()`; session via `sb.auth.onAuthStateChange`
- [ ] Favourites read/write → `sbGetFavourites()` / `sbToggleFavourite()` (localStorage stays as offline cache)
- [ ] Recents → `pitara.recents` insert (keep latest 10 in UI)
- [ ] `freeLeft()` / download gate → `sbDownloadsLeftToday()` + `sbCountDownload()` (DB trigger enforces 3/day)
- [ ] `track()` → `sbLogTool()` (tool_events) in addition to local analytics
- [ ] Settings profile (name/profession/language) → `pitara.profiles` upsert

## 3. Admin (admin.html)
- [ ] Owner enters service_role key in admin page only (stored on owner device, never in repo) to read `pitara.tool_events` for real all-user stats; local device stats stay as fallback

## 4. Verify before push
- [ ] Node tests 10/10 still PASS
- [ ] Manual: sign up → log out → log in on a second browser → favourites + download count follow the user
- [ ] Manual: 4th download same day blocked for a Free user; Pro plan (once priced) bypasses
- [ ] Senior Developer + Founder re-review, Task Supervisor gate, then push + live check

## 5. Other sites later (same project, no new purchase)
- [ ] SQL Editor: `create schema kalasha;` + same 5 tables in that schema; client.js `SCHEMA` per site
