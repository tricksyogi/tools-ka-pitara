# Supabase setup — Tools Ka Pitara (5 minute, free)

Owner does this once in his own browser. No password is ever shared with Muse.

## 1. Account banao (free)
1. https://supabase.com kholo → **Start your project** → Sign up (email ya GitHub se).
2. Dashboard me **New project** dabao.
3. Name: `tools-ka-pitara` — Database password: ek strong password set karo (ye sirf tumhare paas rahega, mujhe mat bhejo).
4. Region: **Mumbai (South Asia)** — India users ke liye fastest. Phir **Create new project** — 1-2 minute lagta hai.

## 2. Schema chalao (tables banao)
1. Left menu me **SQL Editor** → **New query**.
2. Is repo ki file `supabase/schema.sql` ka poora content copy karke paste karo → **Run**.
3. Success aana chahiye — 5 tables ban jayenge `pitara` schema me (profiles, favourites, recents, usage_daily, tool_events).

## 3. Mujhe sirf 2 cheezein bhejo (public keys, password NAHI)
Left menu **Settings (gear icon) → API**:
- **Project URL** — jaise `https://xyzcompany.supabase.co`
- **anon public key** — lamba token jo `eyJ...` se shuru hota hai

Ye dono yahan chat me paste kar do. Ye public keys hain — inme password nahi hota, aur Row Level Security ke bina inse kisi ka data nahi khulta.

## 4. Uske baad main kya karunga
1. `app.js` me Supabase client jodunga (URL + anon key se).
2. Login/signup, favourites, recents, download-count sab database se chalenge — phone pe login karo, laptop pe bhi login rahega.
3. Admin page ko owner-only service key se real stats dunga (wo key sirf tumhare device pe admin page me dalni hogi, repo me kabhi nahi).
4. Node tests + Senior Dev + Founder review, phir live push.

## Dusri websites ke liye (baad me)
Same project me SQL Editor se naya schema banao — `create schema kalasha;` — aur wahi 5 tables us schema me. Ek project, har website ka data alag. Free tier: 500 MB database, 50,000 users/month.
