import * as C from './core.js';
import { S, save, today } from './store.js';
import * as sound from './sound.js';
import { $, acts, esc, go, inputs, md, refresh, route, toast } from './ui.js';
import { voteLine } from './today.js';
import { saveWeight } from './progress.js';

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const shown = () => route.p.w ?? C.weekOf(today());
const range = mon => `${md(mon)} to ${md(C.addDays(mon, 6))}`;
const names = list => new Intl.ListFormat('en-US').format(list.map(x => x.name));
const QS = [['well', 'What went well?'], ['improve', 'What can be improved?'], ['fix', 'What is my one fix?']];

acts.week = el => {
  const mon = shown(), k = el.dataset.k, wk = (S.weeks[mon] ??= { mass: 0, sessions: 0, friends: false });
  let added;
  if (k === 'friends') added = wk.friends = !wk.friends;
  else {
    const i = Number(el.dataset.i); added = i > wk[k];
    wk[k] += added ? 1 : -1;
  }
  save(); refresh();
  if (!added) return toast('');
  sound.check();
  const w = C.WEEKLY.find(x => x.id === k);
  toast(w ? voteLine(w.votes) : 'Good. Time with friends counts.');
};
acts.reviewWeigh = () => {
  const mon = shown(), sun = C.addDays(mon, 6), t = today();
  if (saveWeight(sun < t ? sun : t, $('#rlb').value)) { refresh(); sound.check(); toast('Weigh-in saved.'); }
};
inputs.answer = el => { (S.reviews[shown()] ??= { well: '', improve: '', fix: '', savedAt: 0 })[el.dataset.k] = el.value.trim(); save(); };
acts.saveReview = () => {
  const mon = shown(), r = S.reviews[mon];
  if (!r || !QS.some(([k]) => r[k])) return toast('Answer at least one question first.');
  r.savedAt = Date.now(); save(); sound.calm();
  const pinned = r.fix && C.pinnedFix(S, today()) === r.fix;
  go(pinned ? 'today' : 'review');
  toast(pinned ? 'Review saved. Your one fix is pinned here.' : 'Review saved.');
};

function summary(mon, t) {
  const s = C.weekSummary(S, mon, t);
  if (!s.votes && !s.freeAnswered && !s.urges) return '<p class="muted">No votes yet this week.</p>';
  return `<p class="lead">${s.votes} ${s.votes === 1 ? 'vote' : 'votes'} for the man you are becoming</p>
    ${s.most.length ? `<p><b>Most votes:</b> ${names(s.most)} (${s.most[0].earned})</p>` : ''}
    <p><b>Needs attention:</b> ${s.attention.length ? `${names(s.attention)} (${s.attention.map(a => `${a.earned} of ${a.possible}`).join(', ')})` : 'Nothing this week.'}</p>
    <ul class="list">${s.by.filter(b => b.active || b.earned).map(b => `<li><span>${b.name}</span><b>${b.earned} of ${b.possible}</b></li>`).join('')}
      <li><span>Days won</span><b>${s.won}</b></li><li><span>Free days</span><b>${s.free} of ${s.freeAnswered} answered</b></li><li><span>Urge wins</span><b>${s.urges}</b></li></ul>`;
}

export function renderReview() {
  const t = today(), now = C.weekOf(t), mon = shown(), prev = C.addDays(mon, -7), next = C.addDays(mon, 7), first = C.weekOf(S.start);
  const wk = S.weeks[mon] ?? { mass: 0, sessions: 0, friends: false }, r = S.reviews[mon] ?? {}, end = C.addDays(mon, 6) < t ? C.addDays(mon, 6) : t;
  const tick = (k, i, on, label) => `<button class="tick" data-act="week" data-k="${k}" data-i="${i}" aria-pressed="${on}" aria-label="${label}">${CHECK}</button>`;
  const item = (title, ticks, on, sub = '') => `<li class="habit ${on ? 'on' : ''}"><div class="what"><strong>${title}</strong>${sub ? `<span class="muted">${sub}</span>` : ''}</div>${ticks}</li>`;
  const show = id => C.activeOn(S.weekly[id], end) || wk[id];
  const wd = C.weighInWeek(S, mon);
  const past = Object.keys(S.reviews).filter(k => S.reviews[k].savedAt && k !== mon).sort().reverse();
  const lastWeek = C.addDays(now, -7), late = mon === now && t <= C.addDays(now, 2) && lastWeek >= first && !S.reviews[lastWeek]?.savedAt;
  const nav = (w, label, off) => `<button class="btn sm" data-act="go" data-to="review" data-p='{"w":"${w}"}' ${off ? 'disabled' : ''}>${label}</button>`;
  return `<h1>Sunday review</h1>
  <div class="calhead">${nav(prev, 'Back', prev < first)}<strong>${mon === now ? 'This week' : range(mon)}</strong>${nav(next, 'Next', next > now)}</div>
  ${mon === now ? `<p class="muted center">${range(mon)}</p>` : ''}
  ${late ? `<button class="card slim wide" data-act="go" data-to="review" data-p='{"w":"${lastWeek}"}'><span>Last week's review is not done</span><span class="go">Open</span></button>` : ''}
  <ul class="habits week">
    ${show('mass') ? item('Mass', tick('mass', 1, !!wk.mass, 'Mass'), wk.mass) : ''}
    ${show('sessions') ? item('Side-business sessions', `<span class="on-${wk.sessions >= 1}">${tick('sessions', 1, wk.sessions >= 1, 'Session 1')}</span><span class="on-${wk.sessions >= 2}">${tick('sessions', 2, wk.sessions >= 2, 'Session 2')}</span>`, false, `${wk.sessions} of 2`) : ''}
    ${item('Time with friends', tick('friends', 1, wk.friends, 'Time with friends'), wk.friends)}
    ${wd ? item('Weigh-in', `<span class="tick" role="img" aria-label="Done">${CHECK}</span>`, true, `${S.weight.entries[wd]} lb on ${md(wd)}`)
      : `<li class="habit"><div class="what"><strong>Weigh-in</strong><div class="row in"><input id="rlb" inputmode="decimal" autocomplete="off" aria-label="Weight in pounds" placeholder="Pounds"><button class="btn" data-act="reviewWeigh">Save</button></div></div></li>`}
  </ul>
  <section class="card"><h2>The week so far</h2>${summary(mon, t)}</section>
  <section class="card"><h2>Three questions</h2>${QS.map(([k, q]) => `<label class="field"><span>${q}</span><textarea rows="3" data-input="answer" data-k="${k}">${esc(r[k])}</textarea></label>`).join('')}
    <button class="btn primary full" data-act="saveReview">Save review</button></section>
  ${past.length ? `<h2 class="sub">Past reviews</h2>${past.map(k => `<details class="card" data-keep="r-${k}"><summary>${range(k)}</summary>${QS.map(([f, q]) => (S.reviews[k][f] ? `<h3>${q}</h3><p class="pre">${esc(S.reviews[k][f])}</p>` : '')).join('')}
    <button class="link" data-act="go" data-to="review" data-p='{"w":"${k}"}'>Open this week</button></details>`).join('')}` : ''}`.replace('The week so far', mon === now ? 'The week so far' : 'The week');
}
