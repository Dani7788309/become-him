// The urge button ("Pause"). The timer stores its end time, so locking the phone or closing the app cannot break it.
import * as C from './core.js';
import { S, save, today } from './store.js';
import * as sound from './sound.js';
import { $, acts, esc, go, refresh, route, toast } from './ui.js';
import { SLIP } from './today.js';

const clock = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const CIRC = 2 * Math.PI * 110;
export const pauseLabel = () => (S.urge.timer ? clock(C.timeLeft(S.urge.timer, Date.now())) : 'Pause');

export function tick() {
  const t = S.urge.timer; if (!t) return;
  const left = C.timeLeft(t, Date.now());
  if (left <= 0) {
    S.urge.timer = null;
    S.urge.wins.push({ ts: t.start, trigger: null });
    save(); sound.calm();
    go('pause', { done: t.start });
    return;
  }
  const n = $('#pause-label'); if (n) n.textContent = clock(left);
  const c = $('#clock'); if (c) { c.textContent = clock(left); $('#arc').style.strokeDashoffset = CIRC * (1 - left / C.URGE_MS); }
}

acts.pause = () => { if (route.name !== 'pause' || route.p.slip) go('pause'); };
acts.startTimer = () => { const now = Date.now(); S.urge.timer = { start: now, end: now + C.URGE_MS }; save(); sound.calm(); refresh(); tick(); };
acts.stopTimer = () => { S.urge.timer = null; save(); refresh(); };
acts.nextAction = () => { route.p.a = (route.p.a ?? S.urge.wins.length) + 1; refresh(); };
acts.trigger = el => {
  const w = S.urge.wins.find(x => x.ts === route.p.done); if (!w) return;
  w.trigger = el.dataset.v; save(); go('today'); toast('Urge win saved.');
};
acts.slip = () => {
  if (route.p.done) S.urge.wins = S.urge.wins.filter(w => w.ts !== route.p.done);
  S.urge.timer = null; C.setFree(S, today(), 'no'); save(); go('pause', { slip: true });
};

export function renderPause() {
  const { done, slip } = route.p, u = S.urge, n = u.wins.length;
  if (slip) return `<div class="pause"><p class="big">${SLIP}</p><p class="muted">Free today is marked No. Your other votes still stand.</p><button class="btn full" data-act="go" data-to="today">Close</button></div>`;
  if (done) return `<div class="pause"><h1>You outlasted it.</h1><p class="big-num">${n}</p><p class="muted">urge ${n === 1 ? 'win' : 'wins'} in total</p>
    <h2>What set it off?</h2><div class="grid">${C.TRIGGERS.map(t => `<button class="btn" data-act="trigger" data-v="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <button class="link quiet" data-act="slip">I slipped</button></div>`;
  const action = u.actions.length ? u.actions[(route.p.a ?? n) % u.actions.length] : 'Phone down. Get outside.';
  return `<div class="pause">
    ${u.why ? `<p class="why">${esc(u.why)}</p>` : `<button class="link" data-act="go" data-to="settings">Add your why</button>`}
    <div class="do"><h1>${esc(action)}</h1>${u.actions.length > 1 ? '<button class="link" data-act="nextAction">Show another</button>' : ''}</div>
    ${u.timer
      ? `<div class="dial"><svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="110"/><circle id="arc" cx="120" cy="120" r="110" stroke-dasharray="${CIRC}"/></svg><span id="clock" role="timer">${pauseLabel()}</span></div>
         <p class="muted">Lock your phone and go. The time keeps counting. Open the app afterwards to log the win.</p><button class="btn full" data-act="stopTimer">Cancel timer</button>`
      : `<button class="btn primary full huge" data-act="startTimer">Start 10 minutes</button>`}
    <button class="link quiet" data-act="slip">I slipped</button></div>`;
}
