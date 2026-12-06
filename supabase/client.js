/* Tools Ka Pitara — Supabase client (READY TO WIRE, not yet live)
 *
 * Status: written in advance so the moment the owner pastes the Project URL
 * + anon key, wiring is: (1) fill SUPABASE_URL / SUPABASE_ANON_KEY below,
 * (2) add <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
 *     + this file to index.html, (3) replace the localStorage calls listed in
 * WIRING.md, (4) test, review, push.
 *
 * Until keys are filled in, `enabled` is false and the site keeps its current
 * localStorage behaviour — this file changes nothing on its own.
 * Files are NEVER uploaded: PDF/photo work stays in the browser. Only small
 * rows (who used which tool, favourites, download counts) go to the DB.
 */

const SUPABASE_URL = '';      // owner pastes: https://xyzcompany.supabase.co
const SUPABASE_ANON_KEY = ''; // owner pastes: anon public key (eyJ...), NEVER the service_role key
const SCHEMA = 'pitara';      // one schema per website: pitara | kalasha | roastmyresume ...

let sb = null;
const enabled = () => !!sb;

function initSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false; // not configured yet
  if (typeof window.supabase === 'undefined') { console.warn('[pitara] supabase-js not loaded'); return false; }
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { db: { schema: SCHEMA } });
  return true;
}

/* ---------- auth (Supabase Auth holds passwords; we never see them) ---------- */
async function sbSignUp(email, password, name, callName) {
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) throw error;
  if (data.user) await sb.from('profiles').upsert({ id: data.user.id, email, name, call_name: callName });
  return data.user;
}
async function sbSignIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}
async function sbSignOut() { await sb.auth.signOut(); }
async function sbCurrentUser() { const { data } = await sb.auth.getUser(); return data.user; }

/* ---------- per-user data (RLS: a user only ever sees their own rows) ---------- */
async function sbGetFavourites(userId) {
  const { data } = await sb.from('favourites').select('tool_id').eq('user_id', userId);
  return (data || []).map(r => r.tool_id);
}
async function sbToggleFavourite(userId, toolId, on) {
  if (on) await sb.from('favourites').upsert({ user_id: userId, tool_id: toolId });
  else await sb.from('favourites').delete().eq('user_id', userId).eq('tool_id', toolId);
}
async function sbLogTool(userId, toolId, event) { // event: open | download | fav
  await sb.from('tool_events').insert({ user_id: userId || null, tool_id: toolId, event });
}
async function sbDownloadsLeftToday(userId, freePerDay) {
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await sb.from('usage_daily').select('downloads').eq('user_id', userId).eq('day', today).maybeSingle();
  return freePerDay - ((data && data.downloads) || 0);
}
async function sbCountDownload(userId) { // DB trigger blocks the 4th free download
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await sb.from('usage_daily').upsert(
    { user_id: userId, day: today, downloads: 1 },
    { onConflict: 'user_id,day' }
  );
  if (error) throw error;
}
