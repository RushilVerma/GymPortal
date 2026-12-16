// POST /api/sync — upload changed rows, download rows changed since the cursor.
//
// Request:  { since: number, changes: [{ table: 'exercises' | 'sets', row: {...} }] }
// Response: { cursor: number, rows: { exercises: [...], sets: [...] } }
//
// The user is the email that Cloudflare Access signed into the request's JWT.
// Conflicts resolve last-write-wins on the row's updated_at.

const COLUMNS = {
  exercises: ['id', 'name', 'category', 'deleted', 'updated_at'],
  sets: ['id', 'exercise_id', 'date', 'weight', 'reps', 'note', 'created_at', 'deleted', 'updated_at'],
};
const MAX_CHANGES = 2000;
const OVERLAP_MS = 5000; // re-send a few seconds of rows so concurrent writes are never skipped

export async function onRequestPost({ request, env }) {
  const user = await authenticate(request, env);
  if (!user) return json({ error: 'unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400); }
  const since = Number.isFinite(body.since) ? body.since : 0;
  const changes = Array.isArray(body.changes) ? body.changes : [];
  if (changes.length > MAX_CHANGES) return json({ error: 'too many changes; send in batches' }, 413);

  const now = Date.now();
  const writes = [];
  for (const { table, row } of changes) {
    const cols = COLUMNS[table];
    const err = cols && validate(table, row);
    if (!cols || err) return json({ error: err || 'unknown table ' + table }, 400);
    const names = ['user_id', ...cols, 'rev'];
    const values = [user, ...cols.map((c) => row[c] ?? defaults[c]), now];
    const updates = [...cols.filter((c) => c !== 'id'), 'rev'].map((c) => `${c} = excluded.${c}`).join(', ');
    writes.push(env.DB.prepare(
      `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})
       ON CONFLICT (user_id, id) DO UPDATE SET ${updates}
       WHERE excluded.updated_at >= ${table}.updated_at`
    ).bind(...values));
  }
  if (writes.length) await env.DB.batch(writes);

  const [ex, st] = await env.DB.batch(Object.keys(COLUMNS).map((t) =>
    env.DB.prepare(`SELECT ${COLUMNS[t].join(', ')} FROM ${t} WHERE user_id = ? AND rev > ?`).bind(user, since)
  ));
  return json({ cursor: Math.max(0, now - OVERLAP_MS), rows: { exercises: ex.results, sets: st.results } });
}

const defaults = { note: '', category: 'Other', deleted: 0 };

function validate(table, r) {
  if (!r || typeof r.id !== 'string' || !r.id || r.id.length > 64) return 'bad id';
  if (!Number.isFinite(r.updated_at)) return 'bad updated_at';
  if (table === 'exercises') {
    if (typeof r.name !== 'string' || !r.name.trim() || r.name.length > 100) return 'bad exercise name';
  } else {
    if (typeof r.exercise_id !== 'string' || !r.exercise_id) return 'bad exercise_id';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return 'bad date';
    if (!Number.isFinite(r.weight) || r.weight < 0 || r.weight > 10000) return 'bad weight';
    if (!Number.isInteger(r.reps) || r.reps < 0 || r.reps > 10000) return 'bad reps';
    if (!Number.isFinite(r.created_at)) return 'bad created_at';
    if (r.note != null && (typeof r.note !== 'string' || r.note.length > 500)) return 'bad note';
  }
  return null;
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/* ---------- Cloudflare Access ---------- */

let certCache = { at: 0, keys: [] };

async function authenticate(request, env) {
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return env.ALLOW_ANON === '1' ? 'local' : null;
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return null;
  try {
    const [h, p, s] = token.split('.');
    const header = JSON.parse(b64text(h));
    const payload = JSON.parse(b64text(p));
    if (header.alg !== 'RS256') return null;
    const jwk = (await accessKeys(env.ACCESS_TEAM_DOMAIN)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64bytes(s), new TextEncoder().encode(h + '.' + p));
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    const fresh = payload.exp * 1000 > Date.now();
    const issuer = payload.iss === 'https://' + env.ACCESS_TEAM_DOMAIN;
    return ok && fresh && issuer && aud.includes(env.ACCESS_AUD) && payload.email ? payload.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

async function accessKeys(team) {
  if (Date.now() - certCache.at < 3600_000 && certCache.keys.length) return certCache.keys;
  const res = await fetch(`https://${team}/cdn-cgi/access/certs`);
  const { keys } = await res.json();
  certCache = { at: Date.now(), keys };
  return keys;
}

function b64bytes(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const b64text = (s) => new TextDecoder().decode(b64bytes(s));
