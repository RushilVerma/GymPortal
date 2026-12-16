'use strict';
/* Gym Log: single-page workout log.
 * Data lives in localStorage and is synced to Cloudflare D1 through /api/sync.
 * Every row has a client-made id and updated_at; deletes are soft (deleted = 1). */

const STORE_KEY = 'gymlog.v1';
const TABLES = ['exercises', 'sets'];

const SEED = [
  ['Chest', ['Flat Barbell Bench Press', 'Incline Dumbbell Press', 'Cable Fly', 'Push Up']],
  ['Back', ['Deadlift', 'Pull Up', 'Barbell Row', 'Lat Pulldown', 'Seated Cable Row']],
  ['Legs', ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Leg Curl', 'Leg Extension', 'Calf Raise']],
  ['Shoulders', ['Overhead Press', 'Lateral Raise', 'Face Pull']],
  ['Biceps', ['Barbell Curl', 'Hammer Curl']],
  ['Triceps', ['Tricep Pushdown', 'Skull Crusher', 'Dip']],
  ['Core', ['Plank', 'Hanging Leg Raise', 'Cable Crunch']],
];

/* ---------- storage ---------- */

const db = load();

function load() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { /* corrupt: start fresh */ }
  return {
    exercises: d.exercises || {},
    sets: d.sets || {},
    outbox: d.outbox || {},
    cursor: d.cursor || 0,
    settings: Object.assign({ unit: 'kg', seeded: false }, d.settings),
  };
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }

function uid() {
  return crypto.randomUUID ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function put(table, row) {
  row.updated_at = Date.now();
  row.deleted = row.deleted ? 1 : 0;
  db[table][row.id] = row;
  db.outbox[table + ':' + row.id] = row;
  save();
  scheduleSync();
  return row;
}
function remove(table, id) {
  const row = db[table][id];
  if (row) put(table, { ...row, deleted: 1 });
}

const live = (table) => Object.values(db[table]).filter((r) => !r.deleted);
const exercises = () => live('exercises').sort((a, b) => a.name.localeCompare(b.name));
const setsFor = (exId) => live('sets').filter((s) => s.exercise_id === exId).sort(bySetOrder);
const bySetOrder = (a, b) => a.date.localeCompare(b.date) || a.created_at - b.created_at;

function seedIfEmpty() {
  if (db.settings.seeded || live('exercises').length) return;
  for (const [category, names] of SEED) {
    for (const name of names) {
      // Fixed ids, so two devices that both seed end up with the same rows.
      put('exercises', { id: 'seed-' + name.toLowerCase().replace(/\W+/g, '-'), name, category });
    }
  }
  db.settings.seeded = true;
  save();
}

/* ---------- sync ---------- */

let syncTimer = null;
let syncing = false;
let apiState = 'unknown'; // unknown | ok | offline | local | auth

function scheduleSync(delay = 800) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, delay);
}

async function sync() {
  if (syncing) return scheduleSync(1500);
  syncing = true;
  const sent = Object.entries(db.outbox);
  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        since: db.cursor,
        changes: sent.map(([key, row]) => ({ table: key.split(':')[0], row })),
      }),
    });
    if (res.status === 404 || res.status === 405) { apiState = 'local'; return; }
    if (res.status === 401 || res.status === 403) { apiState = 'auth'; return; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();

    for (const [key, row] of sent) {
      if (db.outbox[key] && db.outbox[key].updated_at === row.updated_at) delete db.outbox[key];
    }
    let changed = false;
    for (const table of TABLES) {
      for (const row of data.rows[table] || []) {
        const pending = db.outbox[table + ':' + row.id];
        const mine = db[table][row.id];
        if (pending) continue; // a newer local edit is waiting to go up
        if (!mine || mine.updated_at <= row.updated_at) { db[table][row.id] = row; changed = true; }
      }
    }
    db.cursor = data.cursor;
    apiState = 'ok';
    save();
    if (changed) render();
  } catch {
    // Offline, or Cloudflare Access redirected the request to its sign-in page.
    apiState = navigator.onLine ? 'auth' : 'offline';
  } finally {
    syncing = false;
    showSync();
  }
}

function showSync() {
  const el = document.getElementById('sync');
  const pending = Object.keys(db.outbox).length;
  const text = {
    unknown: 'Connecting…',
    ok: pending ? `Syncing ${pending}…` : 'Synced',
    offline: pending ? `Offline · ${pending} waiting` : 'Offline',
    local: 'This device only',
    auth: 'Sign in again',
  }[apiState];
  el.textContent = text;
  el.className = 'sync' + (apiState === 'auth' ? ' err' : '');
}

window.addEventListener('online', () => scheduleSync(0));
document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleSync(0); });

/* ---------- helpers ---------- */

const $view = document.getElementById('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const unit = () => db.settings.unit;
const fmtNum = (n) => (Math.round(n * 100) / 100).toString();
const fmtSet = (s) => `${fmtNum(s.weight)} ${unit()} × ${s.reps}`;
const e1rm = (s) => (s.reps <= 1 ? s.weight : s.weight * (1 + s.reps / 30));

function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function shiftDate(iso, days) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function fmtDate(iso, long) {
  if (long) {
    if (iso === todayISO()) return 'Today';
    if (iso === shiftDate(todayISO(), -1)) return 'Yesterday';
    if (iso === shiftDate(todayISO(), 1)) return 'Tomorrow';
  }
  return new Date(iso + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short',
    year: iso.slice(0, 4) === todayISO().slice(0, 4) ? undefined : 'numeric',
  });
}

/** Ids of sets that beat every earlier set of the same exercise on weight (or reps at equal weight). */
function prIds(exId) {
  const ids = new Set();
  let best = null;
  for (const s of setsFor(exId)) {
    if (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps)) {
      ids.add(s.id);
      best = s;
    }
  }
  // The very first set ever is not a meaningful record.
  const first = setsFor(exId)[0];
  if (first) ids.delete(first.id);
  return ids;
}

function setTitle(text, backHref) {
  document.getElementById('title').textContent = text;
  const back = document.getElementById('back');
  back.hidden = !backHref;
  back.onclick = () => { location.hash = backHref; };
}

function setTab(name) {
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === name));
}

/* ---------- views ---------- */

function viewDay(date) {
  setTitle('Workout');
  setTab('day');
  const sets = live('sets').filter((s) => s.date === date).sort((a, b) => a.created_at - b.created_at);
  const order = [...new Set(sets.map((s) => s.exercise_id))];

  let html = `
    <div class="datebar">
      <a class="icon-btn" href="#/day/${shiftDate(date, -1)}" aria-label="Previous day">&#8249;</a>
      <label class="label">${esc(fmtDate(date, true))}
        <input type="date" id="jump" value="${date}"></label>
      <a class="icon-btn" href="#/day/${shiftDate(date, 1)}" aria-label="Next day">&#8250;</a>
    </div>`;

  if (!order.length) {
    html += `<p class="empty">No sets logged ${date === todayISO() ? 'today' : 'on this day'}.<br>Tap + to add an exercise.</p>`;
  }
  for (const exId of order) {
    const ex = db.exercises[exId] || { name: '(deleted exercise)', category: '' };
    const prs = prIds(exId);
    html += `<a class="card" href="#/log/${encodeURIComponent(exId)}/${date}">
      <h3>${esc(ex.name)} <span class="cat">${esc(ex.category)}</span></h3>
      ${sets.filter((s) => s.exercise_id === exId).map((s, i) => `
        <div class="setrow"><span class="n">${i + 1}</span>
          <span class="w">${fmtSet(s)} ${prs.has(s.id) ? '<span class="pr">PR</span>' : ''}</span>
          ${s.note ? `<span class="note">${esc(s.note)}</span>` : ''}</div>`).join('')}
    </a>`;
  }
  html += `<button class="fab" aria-label="Add exercise" onclick="location.hash='#/pick/${date}'">+</button>`;
  $view.innerHTML = html;

  const jump = document.getElementById('jump');
  jump.closest('label').onclick = () => (jump.showPicker ? jump.showPicker() : jump.click());
  jump.onchange = () => { if (jump.value) location.hash = '#/day/' + jump.value; };
}

function viewPick(date, query = '') {
  setTitle('Add exercise', '#/day/' + date);
  setTab('day');
  const cats = [...new Set([...SEED.map((c) => c[0]), ...exercises().map((e) => e.category)])].filter(Boolean);
  $view.innerHTML = `
    <input class="text" id="q" type="search" placeholder="Search or type a new exercise" value="${esc(query)}" autocomplete="off">
    <div id="results"></div>`;
  const q = document.getElementById('q');
  const results = document.getElementById('results');

  const draw = () => {
    const term = q.value.trim().toLowerCase();
    const list = exercises().filter((e) => !term || e.name.toLowerCase().includes(term) || e.category.toLowerCase().includes(term));
    const groups = {};
    list.forEach((e) => (groups[e.category || 'Other'] ||= []).push(e));
    let html = '';
    if (term && !list.some((e) => e.name.toLowerCase() === term)) {
      html += `<div class="card" style="margin-top:14px">
        <div class="field"><label>New exercise</label>
          <input class="text" id="newName" value="${esc(q.value.trim())}"></div>
        <div class="field"><label>Category</label>
          <input class="text" id="newCat" list="cats" placeholder="e.g. Chest"></div>
        <datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
        <button class="btn primary block" id="create">Create and log</button></div>`;
    }
    for (const cat of Object.keys(groups).sort()) {
      html += `<div class="group-title">${esc(cat)}</div><div class="list">` +
        groups[cat].map((e) => `<a href="#/log/${encodeURIComponent(e.id)}/${date}">${esc(e.name)}</a>`).join('') +
        '</div>';
    }
    if (!html) html = '<p class="empty">No exercises yet.</p>';
    results.innerHTML = html;
    const create = document.getElementById('create');
    if (create) {
      create.onclick = () => {
        const name = document.getElementById('newName').value.trim();
        if (!name) return;
        const ex = put('exercises', { id: uid(), name, category: document.getElementById('newCat').value.trim() || 'Other' });
        location.hash = `#/log/${encodeURIComponent(ex.id)}/${date}`;
      };
    }
  };
  q.oninput = draw;
  draw();
}

let selectedSet = null;

function viewLog(exId, date, tab = 'track') {
  const ex = db.exercises[exId];
  if (!ex) {
    if (apiState !== 'unknown') location.hash = '#/day/' + date; // else wait for the first sync
    return;
  }
  setTitle(ex.name, '#/day/' + date);
  setTab('day');
  const base = `#/log/${encodeURIComponent(exId)}/${date}`;
  let html = `<div class="segment">
    <a href="${base}" class="${tab === 'track' ? 'active' : ''}">Track</a>
    <a href="${base}/history" class="${tab === 'history' ? 'active' : ''}">History</a>
    <a href="${base}/graph" class="${tab === 'graph' ? 'active' : ''}">Graph</a></div>`;
  $view.innerHTML = html + '<div id="pane"></div>';
  const pane = document.getElementById('pane');
  if (tab === 'history') return paneHistory(pane, exId);
  if (tab === 'graph') return paneGraph(pane, exId);
  paneTrack(pane, ex, date);
}

function paneTrack(pane, ex, date) {
  const all = setsFor(ex.id);
  const today = all.filter((s) => s.date === date);
  const prs = prIds(ex.id);
  const sel = today.find((s) => s.id === selectedSet) || null;
  const prevDate = [...new Set(all.filter((s) => s.date < date).map((s) => s.date))].pop();
  const last = sel || today[today.length - 1] || all.filter((s) => s.date === prevDate).pop();
  const step = unit() === 'kg' ? 2.5 : 5;

  pane.innerHTML = `
    <div class="field"><label>Weight (${unit()})</label>
      <div class="stepper"><button data-d="-${step}" data-f="w">−</button>
        <input id="w" inputmode="decimal" value="${last ? fmtNum(last.weight) : ''}" placeholder="0">
        <button data-d="${step}" data-f="w">+</button></div></div>
    <div class="field"><label>Reps</label>
      <div class="stepper"><button data-d="-1" data-f="r">−</button>
        <input id="r" inputmode="numeric" value="${last ? last.reps : ''}" placeholder="0">
        <button data-d="1" data-f="r">+</button></div></div>
    <div class="field"><input class="text" id="note" placeholder="Note (optional)" value="${esc(sel ? sel.note : '')}"></div>
    <div class="row">
      <button class="btn primary" id="saveSet">${sel ? 'Update' : 'Save'}</button>
      <button class="btn ${sel ? 'danger' : ''}" id="clearSet">${sel ? 'Delete' : 'Clear'}</button>
    </div>
    <div class="card" style="margin-top:16px">
      ${today.length ? today.map((s, i) => `
        <div class="setrow ${s.id === selectedSet ? 'sel' : ''}" data-id="${s.id}" role="button" tabindex="0">
          <span class="n">${i + 1}</span><span class="w">${fmtSet(s)} ${prs.has(s.id) ? '<span class="pr">PR</span>' : ''}</span>
          ${s.note ? `<span class="note">${esc(s.note)}</span>` : ''}</div>`).join('')
        : '<div class="hint" style="margin:0">No sets yet. Tap a set to edit it.</div>'}
    </div>
    ${prevDate ? `<div class="group-title">Last time · ${esc(fmtDate(prevDate))}</div>
      <div class="card">${all.filter((s) => s.date === prevDate).map((s, i) =>
        `<div class="setrow"><span class="n">${i + 1}</span><span class="w">${fmtSet(s)}</span></div>`).join('')}</div>` : ''}
    <details><summary>Edit exercise</summary>
      <div class="row"><button class="btn" id="rename">Rename</button>
        <button class="btn danger" id="delEx">Delete exercise</button></div></details>`;

  pane.querySelectorAll('.stepper button').forEach((b) => {
    b.onclick = () => {
      const input = document.getElementById(b.dataset.f);
      const v = Math.max(0, (parseFloat(input.value) || 0) + parseFloat(b.dataset.d));
      input.value = fmtNum(v);
    };
  });
  pane.querySelectorAll('.setrow[data-id]').forEach((row) => {
    row.onclick = () => { selectedSet = selectedSet === row.dataset.id ? null : row.dataset.id; paneTrack(pane, ex, date); };
  });
  document.getElementById('saveSet').onclick = () => {
    const weight = parseFloat(document.getElementById('w').value.replace(',', '.'));
    const reps = parseInt(document.getElementById('r').value, 10);
    if (!(weight >= 0) || !(reps > 0)) { alert('Enter a weight and at least 1 rep.'); return; }
    const note = document.getElementById('note').value.trim();
    if (sel) put('sets', { ...sel, weight, reps, note });
    else put('sets', { id: uid(), exercise_id: ex.id, date, weight, reps, note, created_at: Date.now() });
    selectedSet = null;
    paneTrack(pane, ex, date);
  };
  document.getElementById('clearSet').onclick = () => {
    if (sel) remove('sets', sel.id);
    selectedSet = null;
    paneTrack(pane, ex, date);
  };
  document.getElementById('rename').onclick = () => {
    const name = prompt('Exercise name', ex.name);
    if (name && name.trim()) { put('exercises', { ...ex, name: name.trim() }); render(); }
  };
  document.getElementById('delEx').onclick = () => {
    if (!confirm(`Delete "${ex.name}" and all ${all.length} of its sets?`)) return;
    all.forEach((s) => remove('sets', s.id));
    remove('exercises', ex.id);
    location.hash = '#/day/' + date;
  };
}

function paneHistory(pane, exId) {
  const prs = prIds(exId);
  const byDate = {};
  setsFor(exId).forEach((s) => (byDate[s.date] ||= []).push(s));
  const dates = Object.keys(byDate).sort().reverse();
  pane.innerHTML = dates.length ? dates.map((d) => `
    <div class="group-title"><a style="color:inherit" href="#/day/${d}">${esc(fmtDate(d))}</a></div>
    <div class="card">${byDate[d].map((s, i) => `<div class="setrow"><span class="n">${i + 1}</span>
      <span class="w">${fmtSet(s)} ${prs.has(s.id) ? '<span class="pr">PR</span>' : ''}</span>
      ${s.note ? `<span class="note">${esc(s.note)}</span>` : ''}</div>`).join('')}</div>`).join('')
    : '<p class="empty">No history for this exercise yet.</p>';
}

const METRICS = {
  e1rm: { label: 'Estimated 1-rep max', fn: (ss) => Math.max(...ss.map(e1rm)), u: true },
  max: { label: 'Heaviest weight', fn: (ss) => Math.max(...ss.map((s) => s.weight)), u: true },
  volume: { label: 'Volume (weight × reps)', fn: (ss) => ss.reduce((t, s) => t + s.weight * s.reps, 0), u: true },
  reps: { label: 'Total reps', fn: (ss) => ss.reduce((t, s) => t + s.reps, 0), u: false },
};
let graphMetric = 'e1rm';

function paneGraph(pane, exId) {
  const byDate = {};
  setsFor(exId).forEach((s) => (byDate[s.date] ||= []).push(s));
  const m = METRICS[graphMetric];
  const points = Object.keys(byDate).sort().map((d) => ({ d, v: m.fn(byDate[d]) }));
  pane.innerHTML = `
    <div class="field"><select class="text" id="metric">
      ${Object.entries(METRICS).map(([k, v]) => `<option value="${k}" ${k === graphMetric ? 'selected' : ''}>${v.label}</option>`).join('')}
    </select></div>
    ${points.length < 2 ? '<p class="empty">Log this exercise on two or more days to see a graph.</p>'
      : `<div class="chart-wrap"><canvas id="chart" aria-label="${esc(m.label)} over time"></canvas><div class="tip" id="tip" hidden></div></div>`}
    ${points.length ? `<details><summary>Show as table</summary><table class="data">
      <tr><th>Date</th><th>${esc(m.label)}</th></tr>
      ${points.slice().reverse().map((p) => `<tr><td>${esc(fmtDate(p.d))}</td><td>${fmtNum(p.v)}${m.u ? ' ' + unit() : ''}</td></tr>`).join('')}
    </table></details>` : ''}`;
  document.getElementById('metric').onchange = (e) => { graphMetric = e.target.value; paneGraph(pane, exId); };
  if (points.length >= 2) drawChart(document.getElementById('chart'), document.getElementById('tip'), points, m.u ? unit() : '');
}

function drawChart(canvas, tip, points, suffix) {
  const css = getComputedStyle(document.documentElement);
  const color = (n) => css.getPropertyValue(n).trim();
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const pad = { l: 48, r: 14, t: 14, b: 28 };
  const t0 = Date.parse(points[0].d), t1 = Date.parse(points[points.length - 1].d);
  let lo = Math.min(...points.map((p) => p.v)), hi = Math.max(...points.map((p) => p.v));
  if (lo === hi) { lo -= 1; hi += 1; }
  const span = hi - lo; lo -= span * 0.1; hi += span * 0.1;
  const x = (d) => pad.l + ((Date.parse(d) - t0) / (t1 - t0 || 1)) * (W - pad.l - pad.r);
  const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);

  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = color('--muted');
  ctx.strokeStyle = color('--line');
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const v = lo + ((hi - lo) * i) / 3, yy = Math.round(y(v)) + 0.5;
    ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(Math.round(v), pad.l - 6, yy);
  }
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left'; ctx.fillText(fmtDate(points[0].d), pad.l, H - pad.b + 8);
  ctx.textAlign = 'right'; ctx.fillText(fmtDate(points[points.length - 1].d), W - pad.r, H - pad.b + 8);

  ctx.strokeStyle = color('--accent');
  ctx.lineWidth = 2; ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(x(p.d), y(p.v)) : ctx.moveTo(x(p.d), y(p.v))));
  ctx.stroke();
  for (const p of points) {
    ctx.beginPath(); ctx.arc(x(p.d), y(p.v), 4, 0, Math.PI * 2);
    ctx.fillStyle = color('--accent'); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = color('--bg'); ctx.stroke();
  }

  const onMove = (ev) => {
    const r = canvas.getBoundingClientRect();
    const mx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
    const p = points.reduce((a, b) => (Math.abs(x(b.d) - mx) < Math.abs(x(a.d) - mx) ? b : a));
    tip.hidden = false;
    tip.style.left = Math.min(Math.max(x(p.d), 60), W - 60) + 'px';
    tip.style.top = y(p.v) + 'px';
    tip.textContent = `${fmtDate(p.d)} · ${fmtNum(p.v)}${suffix ? ' ' + suffix : ''}`;
  };
  canvas.onpointermove = onMove;
  canvas.onpointerdown = onMove;
  canvas.onpointerleave = () => { tip.hidden = true; };
}

function viewHistory() {
  setTitle('History');
  setTab('history');
  const byDate = {};
  live('sets').forEach((s) => (byDate[s.date] ||= []).push(s));
  const dates = Object.keys(byDate).sort().reverse();
  if (!dates.length) { $view.innerHTML = '<p class="empty">Your workouts will show up here.</p>'; return; }
  let html = '', month = '';
  for (const d of dates) {
    const m = new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (m !== month) { html += (month ? '</div>' : '') + `<div class="group-title">${esc(m)}</div><div class="list">`; month = m; }
    const names = [...new Set(byDate[d].map((s) => db.exercises[s.exercise_id]?.name || '?'))];
    const volume = byDate[d].reduce((t, s) => t + s.weight * s.reps, 0);
    html += `<a href="#/day/${d}"><strong>${esc(fmtDate(d))}</strong>
      <div class="sub">${byDate[d].length} sets · ${fmtNum(volume)} ${unit()} volume</div>
      <div class="sub">${esc(names.join(', '))}</div></a>`;
  }
  $view.innerHTML = html + '</div>';
}

function viewSettings() {
  setTitle('Settings');
  setTab('settings');
  const nSets = live('sets').length, nEx = live('exercises').length;
  const where = {
    ok: 'Saved to Cloudflare D1 and cached on this device.',
    local: 'No server found, so data is saved in this browser only. Export a backup now and then.',
    offline: 'Offline. New sets are kept on this device and uploaded when you reconnect.',
    auth: 'Could not reach the server. Your sign-in may have expired: reload the page to sign in.',
    unknown: 'Checking the server…',
  }[apiState];
  $view.innerHTML = `
    <div class="field"><label>Weight unit</label>
      <div class="segment" style="margin:0">
        <a href="#" data-unit="kg" class="${unit() === 'kg' ? 'active' : ''}">kg</a>
        <a href="#" data-unit="lb" class="${unit() === 'lb' ? 'active' : ''}">lb</a></div>
      <div class="hint">Changes the label only; numbers you logged stay as entered.</div></div>
    <div class="group-title">Data</div>
    <div class="card"><p style="margin-top:0">${esc(where)}</p>
      <p class="hint" style="margin:0">${nEx} exercises · ${nSets} sets · ${Object.keys(db.outbox).length} changes waiting to upload</p></div>
    <div class="row" style="margin-bottom:10px">
      <button class="btn" id="syncNow">Sync now</button>
      <button class="btn" id="export">Export backup</button></div>
    <label class="btn block">Import backup<input type="file" id="import" accept="application/json" hidden></label>`;

  $view.querySelectorAll('[data-unit]').forEach((a) => {
    a.onclick = (e) => { e.preventDefault(); db.settings.unit = a.dataset.unit; save(); viewSettings(); };
  });
  document.getElementById('syncNow').onclick = async () => { await sync(); viewSettings(); };
  document.getElementById('export').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'gym-log', version: 1, exported_at: new Date().toISOString(),
      unit: unit(), exercises: live('exercises'), sets: live('sets') }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gym-log-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  document.getElementById('import').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== 'gym-log') throw new Error('Not a Gym Log backup');
      if (!confirm(`Import ${data.exercises.length} exercises and ${data.sets.length} sets? Rows with the same id are overwritten.`)) return;
      data.exercises.forEach((r) => put('exercises', { ...r }));
      data.sets.forEach((r) => put('sets', { ...r }));
      alert('Imported.');
      viewSettings();
    } catch (err) { alert('Import failed: ' + err.message); }
  };
}

/* ---------- router ---------- */

function render() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  switch (parts[0]) {
    case 'pick': return viewPick(isDate(parts[1]) ? parts[1] : todayISO());
    case 'log': return viewLog(parts[1], isDate(parts[2]) ? parts[2] : todayISO(), parts[3]);
    case 'history': return viewHistory();
    case 'settings': return viewSettings();
    case 'day': return viewDay(isDate(parts[1]) ? parts[1] : todayISO());
    default: return viewDay(todayISO());
  }
}

window.addEventListener('hashchange', () => { selectedSet = null; render(); window.scrollTo(0, 0); });

(async function start() {
  showSync();
  render();
  await sync();
  seedIfEmpty();
  render();
  if (Object.keys(db.outbox).length && apiState === 'ok') scheduleSync(0);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js');
})();
