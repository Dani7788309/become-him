import * as C from './core.js';
import { S, save, today } from './store.js';
import * as sound from './sound.js';
import { $, acts, celebrate, esc, fmt, go, refresh, route, short, toast } from './ui.js';

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const WHO = 'This is who you are becoming.';
export const SLIP = 'One ends here. Phone away, shower, get outside.';
export const voteLine = ids => `${ids.map(i => '+1 ' + C.identityName(i)).join(', ')}. ${WHO}`;

// ---------- One habit, used on Today, in the morning card and when editing a past day ----------
export function habitRow(h, d, hint) {
  const m = C.markOf(S, d, h.id), on = C.isVote(m), at = `data-d="${d}" data-h="${h.id}"`;
  const b = (val, label) => `<button class="opt ${m === val ? 'sel ' + val : ''}" data-act="mark" ${at} data-v="${val}" aria-pressed="${m === val}">${esc(label)}</button>`;
  return `<li class="habit ${on ? 'on' : ''} ${route.p.focus === h.id && d === today() ? 'focus' : ''}" id="h-${d}-${h.id}">
    <button class="tick" data-act="mark" ${at} data-v="tick" aria-pressed="${on}" aria-label="${esc(h.name)}: done">${CHECK}</button>
    <div class="what"><strong>${esc(h.name)}</strong>${h.target ? `<span class="muted">${esc(h.target)}</span>` : ''}
    ${hint && !m ? `<span class="hint">Yesterday was missed. Start with: ${esc(h.small)}</span>` : ''}
    <div class="opts">${h.small ? b('small', 'Bad day: ' + h.small) : ''}${b('no', 'Not done')}</div></div></li>`;
}
export function freeRow(d, label) {
  const f = C.freeOf(S, d);
  const b = (v, t) => `<button class="opt ${f === v ? 'sel ' + (v === 'yes' ? 'done' : 'no') : ''}" data-act="free" data-d="${d}" data-v="${v}" aria-pressed="${f === v}">${t}</button>`;
  return `<div class="card free"><div class="what"><strong>${label}</strong></div><div class="opts">${b('yes', 'Yes')}${b('no', 'No')}</div>
    ${f === 'no' ? `<p class="calm">${SLIP}</p>` : ''}</div>`;
}

// Celebrate after the vote has shown, unless the check was undone in the meantime.
const later = (d, level, ms, fn) => setTimeout(() => { if (C.dayStatus(S, d).level === level) fn(); }, ms);

acts.mark = el => {
  const { d, h: id } = el.dataset, prev = C.markOf(S, d, id);
  let v = el.dataset.v;
  if (v === 'tick') v = C.isVote(prev) ? null : 'done';
  else if (v === prev) v = null; // tapping the selected answer again clears it
  const before = C.dayStatus(S, d).level;
  C.setMark(S, d, id, v); save();
  const after = C.dayStatus(S, d).level;
  refresh();
  if (!C.isVote(v) || C.isVote(prev)) { if (!C.isVote(v)) toast(''); return; } // undo and switching are silent

  $(`#h-${d}-${id}`)?.classList.add('pop');
  const line = voteLine(C.def(id).votes), editing = route.name === 'day';
  const past = d < today() ? 'Yesterday' : 'Today';
  sound.check();
  if (!editing && after === 'full') {
    toast(line, 1100);
    later(d, 'full', 1000, () => { toast(''); sound.full(); celebrate(`${past}: every habit done.`); });
  } else if (!editing && after === 'won' && before !== 'won') {
    toast(line, 1500);
    later(d, 'won', 1500, () => { sound.dayWon(); toast(past === 'Today' ? 'Day won.' : 'Yesterday: day won.', 2200); });
  } else toast(line);
};
acts.free = el => {
  const { d, v } = el.dataset, next = C.freeOf(S, d) === v ? null : v;
  C.setFree(S, d, next); save(); refresh();
  if (next === 'yes') { sound.calm(); toast(`+1 Free. ${WHO}`); }
  else toast(next === 'no' ? SLIP : '', 5000);
};
acts.go = el => go(el.dataset.to, el.dataset.p ? JSON.parse(el.dataset.p) : {});
acts.hideSetup = () => { S.setupHidden = true; save(); refresh(); };

// ---------- Morning questions ----------
function morning(t) {
  const m = C.needsMorning(S, t);
  if (!m || new Date().getHours() < 4) return ''; // before 4 am it is still "last night"
  if (m.done) {
    const st = C.dayStatus(S, m.date);
    const res = st.level === 'full' ? 'Every habit done.' : st.level === 'won' ? 'Day won.' : `${st.done} of ${st.n} done.`;
    return `<div class="card slim"><span>${short(m.date)}: ${res}</span><button class="link" data-act="go" data-to="day" data-p='{"d":"${m.date}"}'>Edit</button></div>`;
  }
  return `<section class="card morning"><h2>Last night</h2><p class="muted">Saves to ${fmt(m.date)}.</p>
    <ul class="habits">${m.habits.map(h => habitRow(h, m.date)).join('')}</ul>${freeRow(m.date, 'Was yesterday a free day?')}</section>`;
}

export function renderToday() {
  const t = today(), st = C.dayStatus(S, t), act = C.activeHabits(S, t), fix = C.pinnedFix(S, t);
  const row = h => habitRow(h, t, h.small && C.missedYesterday(S, h.id, t));
  const day = act.filter(h => !C.def(h.id).night), night = act.filter(h => C.def(h.id).night);
  const tag = st.level === 'full' ? 'Every habit done' : st.level === 'won' ? 'Day won' : `${st.done} of ${st.n}`;
  const sunday = C.weekOf(t) === C.addDays(t, -6) && !S.reviews[C.weekOf(t)]?.savedAt;
  return `<header class="top"><span class="muted">${fmt(t)}</span><button class="icon" data-act="go" data-to="settings" aria-label="Settings">
      <svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button></header>
    <h1 class="headline">${esc(S.headline)}</h1>
    ${fix ? `<div class="fix"><span>One fix this week</span><strong>${esc(fix)}</strong></div>` : ''}
    ${morning(t)}
    ${sunday ? `<button class="card slim wide" data-act="go" data-to="review"><span>Your Sunday review is ready</span><span class="go">Open</span></button>` : ''}
    ${act.length ? `<div class="progress ${st.level}"><div class="bar"><i style="width:${(100 * st.done) / st.n}%"></i></div><span>${tag}</span></div>` : ''}
    ${day.length ? `<ul class="habits">${day.map(row).join('')}</ul>` : ''}
    ${night.length ? `<h2 class="sub">Tonight</h2><p class="muted small">Leave these blank and I'll ask in the morning.</p><ul class="habits">${night.map(row).join('')}</ul>` : ''}
    <h2 class="sub">Daily check</h2>${freeRow(t, 'Free today')}
    ${act.length < 7 ? `<button class="link block" data-act="go" data-to="settings">Turn on another habit when you're ready</button>` : ''}
    ${S.setupHidden ? '' : `<section class="card setup"><h2>Set up once</h2><p>${navigator.standalone === false ? 'Before you enter anything: tap Share, then Add to Home Screen, and open the app from there. Safari keeps separate data.' : 'Add your "why" and a PIN in Settings, and your weight goal in Progress.'}</p>
      <div class="row"><button class="btn" data-act="hideSetup">Hide</button><button class="btn primary" data-act="go" data-to="settings">Open settings</button></div></section>`}`;
}

export function renderDay() {
  const d = route.p.d, t = today(), act = C.activeHabits(S, d);
  const nav = (n, label) => { const x = C.addDays(d, n); return `<button class="btn" data-act="go" data-to="day" data-p='{"d":"${x}"}' ${x < S.start || x > t ? 'disabled' : ''}>${label}</button>`; };
  return `<header class="top"><button class="link" data-act="go" data-to="progress">Back to Progress</button></header>
    <h1>${fmt(d)}</h1><div class="row">${nav(-1, 'Day before')}${nav(1, 'Day after')}</div>
    ${act.length ? `<ul class="habits">${act.map(h => habitRow(h, d)).join('')}</ul>` : '<p class="muted">No habits were on this day.</p>'}
    ${freeRow(d, 'Free day')}`;
}
