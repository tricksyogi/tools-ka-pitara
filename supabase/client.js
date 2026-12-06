/* Tools Ka Pitara — Supabase client (WIRED, live)
 *
 * Project: tools-ka-pitara — https://osymqrhzhqznuhshdkld.supabase.co
 * The key below is the PUBLISHABLE (anon) key. It is safe to ship in a
 * client-side site: Row Level Security means a user can only ever read
 * their own rows. NEVER put the service_role key or DB password here.
 * Files are NEVER uploaded: PDF/photo work stays in the browser. Only small
 * rows (who used which tool, favourites, download counts) go to the DB.
 * Schema: one schema per website (pitara | kalasha | roastmyresume ...).
 * The pitara schema must be exposed in Supabase Dashboard -> Settings ->
 * API -> Exposed schemas, or every call below fails and app.js falls back
 * to localStorage-only behaviour (see enabled() / sbOk()).
 */

const SUPABASE_URL = 'https://osymqrhzhqznuhshdkld.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_sCsYu5WooCyzpkbvpNNlcg_bzl0sQ8f';
const SCHEMA = 'pitara';      // one schema per website: pitara | kalasha | roastmyresume ...

let sb = null;
const enabled = () => !!sb;
/* True only when the pitara schema is reachable through the REST API.
 * Cheap probe: a 1-row select on profiles. PGRST106 = schema not exposed. */
async function sbOk() {
  if (!sb) return false;
  try {
    const { error } = await sb.from('profiles').select('id').limit(1);
    // ANY error means not ready: PGRST106 (schema not exposed) and PGRST205
    // (table not in schema cache) both mean the DB path cannot be trusted.
    return !error;
  } catch (e) { return false; }
}

function initSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false; // not configured yet
  if (typeof window.supabase === 'undefined') { console.warn('[pitara] supabase-js not loaded'); return false; }
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { db: { schema: SCHEMA } });
  return true;
}

/* IST date (site's free-day boundary is IST midnight, same as app.js istToday()) */
function sbIstToday() {
  return new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000).toISOString().slice(0, 10);
}

/* ---------- auth (Supabase Auth holds passwords; we never see them) ---------- */
/* v2.6.4: explicit emailRedirectTo. Without it Supabase falls back to the
 * dashboard Site URL, and the confirmation link landed on the GitHub Pages
 * ROOT (tricksyogi.github.io/ -> 404) instead of the site. The directory
 * of the page the user signed up from IS the site root on Pages
 * (…/tools-ka-pitara/), so the link now lands there. That URL must stay
 * allowlisted in Dashboard -> Authentication -> URL Configuration ->
 * Redirect URLs, or Supabase ignores it and falls back to Site URL. */
async function sbSignUp(email, password, name, callName) {
  const dir = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
  /* NOTE: supabase-js v2.120 takes ONE argument — options nest inside the
     credentials object. The old two-arg form signUp({email,password},
     {emailRedirectTo}) is silently ignored by this version (verified in
     the bundled auth-js: signUp destructures {email,password,options}),
     so a top-level second argument would send NO redirect_to at all. */
  const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: dir } });
  if (error) throw error;
  if (data.user) {
    const { error: pErr } = await sb.from('profiles').upsert({ id: data.user.id, email, name, call_name: callName });
    if (pErr) console.warn('[pitara] profile upsert failed (schema may not be exposed yet)', pErr.message);
  }
  return data.user;
}
async function sbSignIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}
async function sbSignOut() { await sb.auth.signOut(); }
async function sbCurrentUser() { const { data } = await sb.auth.getUser(); return data.user; }
async function sbResetPassword(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname });
  if (error) throw error;
}

/* ---------- per-user data (RLS: a user only ever sees their own rows) ---------- */
async function sbGetFavourites(userId) {
  const { data, error } = await sb.from('favourites').select('tool_id').eq('user_id', userId);
  if (error) throw error;
  return (data || []).map(r => r.tool_id);
}
async function sbToggleFavourite(userId, toolId, on) {
  if (on) {
    const { error } = await sb.from('favourites').upsert({ user_id: userId, tool_id: toolId });
    if (error) throw error;
  } else {
    const { error } = await sb.from('favourites').delete().eq('user_id', userId).eq('tool_id', toolId);
    if (error) throw error;
  }
}
async function sbLogTool(userId, toolId, event) { // event: open | download | fav
  const { error } = await sb.from('tool_events').insert({ user_id: userId || null, tool_id: toolId, event });
  if (error) throw error;
}
async function sbLogRecent(userId, toolId) {
  const { error } = await sb.from('recents').insert({ user_id: userId, tool_id: toolId });
  if (error) throw error;
}
async function sbGetRecents(userId, limit) {
  const { data, error } = await sb.from('recents').select('tool_id').eq('user_id', userId)
    .order('used_at', { ascending: false }).limit(limit || 6);
  if (error) throw error;
  const seen = new Set(); const out = [];
  for (const r of (data || [])) { if (!seen.has(r.tool_id)) { seen.add(r.tool_id); out.push(r.tool_id); } }
  return out;
}
async function sbGetProfile(userId) {
  const { data, error } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}
async function sbUpsertProfile(row) {
  const { error } = await sb.from('profiles').upsert(row);
  if (error) throw error;
}
async function sbPlanOf(userId) {
  try {
    const p = await sbGetProfile(userId);
    return (p && p.plan) || 'free';
  } catch (e) { return 'free'; }
}
async function sbDownloadsLeftToday(userId, freePerDay) {
  const today = sbIstToday();
  const { data, error } = await sb.from('usage_daily').select('downloads').eq('user_id', userId).eq('day', today).maybeSingle();
  if (error) throw error;
  return freePerDay - ((data && data.downloads) || 0);
}
/* Record one download — ATOMIC server-side increment.
 * Calls the pitara.record_download() RPC (see schema.sql): a single
 * INSERT ... ON CONFLICT DO UPDATE SET downloads = downloads + 1 that
 * raises 'free daily limit reached' past the limit. That closes the
 * read-then-write race (two tabs / a double-click could both read used=2
 * and both write 3). Returns downloads left afterwards.
 * If the RPC does not exist yet (schema.sql not re-run since v2.5), falls
 * back to the sequential read-then-upsert path below, which still enforces
 * the limit — it is only racy, not wrong. */
async function sbCountDownload(userId, freePerDay) {
  const today = sbIstToday();
  const plan = await sbPlanOf(userId);
  if (plan === 'pro_monthly' || plan === 'pro_yearly') return freePerDay || 3; // Pro: no quota consumed
  const { data, error } = await sb.rpc('record_download', { p_user: userId, p_day: today, p_limit: freePerDay || 3 });
  if (error) {
    if (error.code === 'PGRST202' || /function|Could not find/i.test(error.message || '')) {
      return sbCountDownloadLegacy(userId, freePerDay, plan);
    }
    throw error;
  }
  return (freePerDay || 3) - data; // data = downloads used after this one
}
/* Sequential fallback (only used when the RPC is missing). Enforces the
 * limit correctly for one-at-a-time use; concurrent tabs can race it. */
async function sbCountDownloadLegacy(userId, freePerDay, plan) {
  const today = sbIstToday();
  const { data, error } = await sb.from('usage_daily').select('downloads').eq('user_id', userId).eq('day', today).maybeSingle();
  if (error) throw error;
  const used = (data && data.downloads) || 0;
  if (plan !== 'pro_monthly' && plan !== 'pro_yearly' && used >= (freePerDay || 3)) {
    throw new Error('free daily limit reached');
  }
  const next = used + 1;
  const { error: uErr } = await sb.from('usage_daily').upsert(
    { user_id: userId, day: today, downloads: next },
    { onConflict: 'user_id,day' }
  );
  if (uErr) throw uErr;
  return (freePerDay || 3) - next;
}
