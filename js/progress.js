import * as C from './core.js';
import { S, save, today } from './store.js';
import { $, acts, ask, esc, fmt, inputs, md, refresh, route, short, toast } from './ui.js';

const lb = n => (Math.round(n * 10) / 10).toFixed(1);
export const parseLb = v => { const n = Number(String(v).replace(',', '.')); return n > 0 && n < 2000 ? Math.round(n * 10) / 10 : null; };
export function saveWeight(date, value) {
  const n = parseLb(value);
  if (n === null) { toast('Enter your weight as a number, like 180.5.'); return false; }
  if (!C.isKey(date) || date > today()) { toast('Pick today or an earlier date.'); return false; }
  S.weight.entries[date] = n; save(); return true;
}

// ---------- Weight ----------
function stats() {
  const w = S.weight, pts = C.weightTrend(w.entries), cur = pts.length ? pts[pts.length - 1].trend : null;
  const start = w.start ?? pts[0]?.lb ?? null, go = C.poundsToGo(start, cur, w.goal), rate = C.weightRate(w.entries);
  const line = rate === null ? 'Your trend appears after 3 weigh-ins.' : Math.abs(rate) < 0.1 ? 'Holding steady' : `${rate < 0 ? 'Down' : 'Up'} about ${lb(Math.abs(rate))} lb a week`;
  const cell = (l, v) => `<div><dt>${l}</dt><dd>${v === null ? '–' : lb(v)}</dd></div>`;
  return `<p class="lead">${line}</p>${go === null ? '' : `<p class="muted">${go === 0 ? 'Goal reached.' : `${lb(go)} pounds to go.`}</p>`}
    <dl class="stats">${cell('Start', start)}${cell('Current', cur)}${cell('Goal', w.goal)}</dl>`;
}
let geo = [];
function chart() {
  const pts = C.weightTrend(S.weight.entries); geo = [];
  if (pts.length < 2) return '';
  const W = 340, H = 180, L = 38, R = 10, T = 10, B = 26;
  const vals = pts.flatMap(p => [p.lb, p.trend]);
  const step = [1, 2, 5, 10, 20, 50, 100].find(s => (Math.max(...vals) - Math.min(...vals)) / s <= 3) ?? 200;
  const lo = Math.floor(Math.min(...vals) / step) * step, hi = Math.max(lo + step, Math.ceil(Math.max(...vals) / step) * step);
  const span = C.daysBetween(pts[0].date, pts[pts.length - 1].date);
  const x = d => L + ((W - L - R) * C.daysBetween(pts[0].date, d)) / span, y = v => T + ((H - T - B) * (hi - v)) / (hi - lo);
  geo = pts.map(p => ({ ...p, x: x(p.date), y: y(p.trend) }));
  let grid = ''; for (let v = lo; v <= hi; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const last = geo[geo.length - 1];
  return `<div class="chart" id="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight trend from ${lb(pts[0].trend)} to ${lb(last.trend)} pounds. Every reading is listed below.">
    <g class="grid">${grid}<text x="${L}" y="${H - 6}">${md(pts[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${md(last.date)}</text></g>
    ${geo.map(p => `<circle class="dot" cx="${p.x}" cy="${y(p.lb)}" r="3"/>`).join('')}
    <polyline class="trend" points="${geo.map(p => `${p.x},${p.y}`).join(' ')}"/>
    <line id="cross" y1="${T}" y2="${H - B}" x1="${last.x}" x2="${last.x}"/><circle id="mark" class="end" cx="${last.x}" cy="${last.y}" r="5"/></svg>
    <p class="muted small" id="read">Line: your trend. Dots: single readings. Touch the chart for details.</p></div>`;
}
document.addEventListener('pointermove', probe); document.addEventListener('pointerdown', probe);
function probe(e) {
  const svg = e.target.closest?.('#chart svg'); if (!svg || !geo.length) return;
  const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) * 340) / r.width;
  const p = geo.reduce((a, b) => (Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a));
  const c = $('#cross'); c.setAttribute('x1', p.x); c.setAttribute('x2', p.x); c.classList.add('show');
  $('#mark').setAttribute('cx', p.x); $('#mark').setAttribute('cy', p.y);
  $('#read').textContent = `${short(p.date)}: trend ${lb(p.trend)} lb, reading ${lb(p.lb)} lb`;
}
inputs.goalWeight = el => {
  const v = el.value.trim() === '' ? null : parseLb(el.value);
  if (v === null && el.value.trim()) return; // still typing
  S.weight[el.dataset.k] = v; save(); $('#wstats').innerHTML = stats();
};
acts.weigh = () => { if (saveWeight($('#wdate').value, $('#wlb').value)) { refresh(); toast('Weigh-in saved.'); } };
acts.delWeight = async el => {
  const d = el.dataset.d;
  if (await ask({ title: 'Delete this weigh-in?', body: `${short(d)}: ${lb(S.weight.entries[d])} lb`, ok: 'Delete' })) { delete S.weight.entries[d]; save(); refresh(); }
};

// ---------- Calendar ----------
acts.month = el => { route.p.m = el.dataset.m; refresh(); };
inputs.calFilter = el => { route.p.f = el.value; refresh(); };
function calendar(t) {
  const m = route.p.m ?? t.slice(0, 7), f = route.p.f ?? 'all', first = m + '-01';
  const shift = n => { const d = C.toDate(first); d.setMonth(d.getMonth() + n); return C.key(d).slice(0, 7); };
  let cells = '<i></i>'.repeat((C.toDate(first).getDay() + 6) % 7);
  for (let d = first; d.slice(0, 7) === m; d = C.addDays(d, 1)) {
    const live = d >= S.start && d <= t; let cls = '', said = 'no data';
    if (live) {
      const st = C.dayStatus(S, d);
      if (f === 'all') { cls = st.level; said = `${st.done} of ${st.n} done`; }
      else if (C.activeOn(S.habits.find(h => h.id === f), d) && !C.isPending(S, d, f, t)) { const v = C.isVote(C.markOf(S, d, f)); cls = v ? 'full' : 'none'; said = v ? 'done' : 'not done'; }
    }
    cells += `<button data-act="go" data-to="day" data-p='{"d":"${d}"}' class="${cls} ${d === t ? 'now' : ''}" ${live ? '' : 'disabled'} aria-label="${fmt(d)}, ${said}">${Number(d.slice(8))}</button>`;
  }
  const b = (n, label, off) => `<button class="btn sm" data-act="month" data-m="${shift(n)}" ${off ? 'disabled' : ''}>${label}</button>`;
  return `<section class="card"><h2>Habit calendar</h2>
    <select data-input="calFilter" aria-label="Show"><option value="all">All habits</option>${S.habits.filter(h => h.on.length).map(h => `<option value="${h.id}" ${f === h.id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select>
    <div class="calhead">${b(-1, 'Back', m <= S.start.slice(0, 7))}<strong>${fmt(first, { month: 'long', year: 'numeric' })}</strong>${b(1, 'Next', m >= t.slice(0, 7))}</div>
    <div class="cal"><b>M</b><b>T</b><b>W</b><b>T</b><b>F</b><b>S</b><b>S</b>${cells}</div>
    <p class="key small muted">${f === 'all' ? '<span><i class="full"></i>All done</span><span><i class="won"></i>Day won</span><span><i class="some"></i>Some done</span>' : '<span><i class="full"></i>Done</span><span><i class="none"></i>Not done</span>'}</p>
    <p class="muted small">Tap a day to edit it.</p></section>`;
}

const counts = (title, list) => { const max = Math.max(...list.map(x => x.n)); return list.length ? `<h3>${title}</h3>${list.map(x => `<div class="count"><span>${x.name[0].toUpperCase() + x.name.slice(1)}</span><b>${x.n}</b><div class="bar"><i style="width:${(100 * x.n) / max}%"></i></div></div>`).join('')}` : ''; };

export function renderProgress() {
  const t = today(), w = S.weight, mon = t.slice(0, 7), n = S.urge.wins.length, pat = C.urgePatterns(S.urge.wins);
  const month = Object.entries(S.days).filter(([d, v]) => d.startsWith(mon) && v.free), free = month.filter(([, v]) => v.free === 'yes').length;
  const dates = Object.keys(w.entries).sort().reverse();
  const num = (label, k) => `<label class="field"><span>${label}</span><input inputmode="decimal" autocomplete="off" data-input="goalWeight" data-k="${k}" value="${w[k] ?? ''}"></label>`;
  return `<h1>Progress</h1>
  <section class="card"><h2>Weight</h2><div id="wstats">${stats()}</div>${chart()}
    <div class="row weigh"><label class="field"><span>Date</span><input type="date" id="wdate" value="${t}" max="${t}"></label><label class="field"><span>Pounds</span><input id="wlb" inputmode="decimal" autocomplete="off"></label></div>
    <button class="btn primary full" data-act="weigh">Save weigh-in</button>
    <details data-keep="w-set"><summary>Start and goal weight</summary><div class="row">${num('Start', 'start')}${num('Goal', 'goal')}</div></details>
    ${dates.length ? `<details data-keep="w-all"><summary>All weigh-ins (${dates.length})</summary><ul class="list">${dates.map(d => `<li><span>${fmt(d, { month: 'short', day: 'numeric', year: 'numeric' })}</span><b>${lb(w.entries[d])}</b><button class="link quiet" data-act="delWeight" data-d="${d}">Delete</button></li>`).join('')}</ul></details>` : ''}</section>
  <section class="card pair"><div><h2>Free days</h2><p class="muted small">${fmt(t, { month: 'long' })}, ${month.length} ${month.length === 1 ? 'day' : 'days'} answered</p></div><span class="big-num">${free}</span></section>
  ${calendar(t)}
  <section class="card"><div class="pair"><div><h2>Urge wins</h2><p class="muted small">In total</p></div><span class="big-num">${n}</span></div>
    ${pat ? counts('Common times', pat.times) + counts('Common triggers', pat.triggers) : `<p class="muted">Times and triggers appear after 10 wins.</p>`}</section>`;
}
