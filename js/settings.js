import * as C from './core.js';
import { S, save, today } from './store.js';
import { acts, esc, inputs, refresh, toast } from './ui.js';

export const extras = []; // later sections (PIN, backup) add themselves here
const field = (label, path, val, area) => `<label class="field"><span>${label}</span>${area
  ? `<textarea rows="${area}" data-input="set" data-k="${path}">${esc(val)}</textarea>`
  : `<input type="text" data-input="set" data-k="${path}" value="${esc(val)}" autocomplete="off">`}</label>`;
const toggle = (label, act, id, on) => `<button class="switch" role="switch" aria-checked="${on}" data-act="${act}" data-id="${id}"><span>${esc(label)}</span><i></i></button>`;

inputs.set = el => {
  const [a, b, c] = el.dataset.k.split('.'), v = el.value.trim();
  if (a === 'headline') S.headline = v || C.HEADLINE;
  if (a === 'statement') S.statements[b] = v || C.IDENTITIES.find(i => i.id === b).statement;
  if (a === 'why') S.urge.why = v;
  if (a === 'actions') S.urge.actions = v.split('\n').map(x => x.trim()).filter(Boolean);
  if (a === 'habit') S.habits.find(h => h.id === b)[c] = v || (c === 'name' ? C.def(b).name : '');
  save();
};
acts.toggleHabit = el => { const h = S.habits.find(x => x.id === el.dataset.id); C.setActive(h, !C.activeOn(h, today()), today()); save(); refresh(); };
acts.toggleWeekly = el => { const w = S.weekly[el.dataset.id]; C.setActive(w, !C.activeOn(w, today()), today()); save(); refresh(); };
acts.toggleSound = () => { S.sound = !S.sound; save(); refresh(); toast(S.sound ? 'Sound is on.' : 'Sound is off.'); };

export function renderSettings() {
  const t = today();
  return `<header class="top"><button class="link" data-act="go" data-to="today">Back to Today</button></header><h1>Settings</h1>
  <section class="card"><h2>Habits</h2><p class="muted">Days before you turn a habit on never count against you.</p>
    ${S.habits.map(h => `<div class="set">${toggle(h.name, 'toggleHabit', h.id, C.activeOn(h, t))}
      <details data-keep="${h.id}"><summary>Edit</summary>${field('Name', `habit.${h.id}.name`, h.name)}${field('Target', `habit.${h.id}.target`, h.target)}${field('Bad-day version (blank for none)', `habit.${h.id}.small`, h.small)}</details></div>`).join('')}
    <h3>Weekly</h3>${C.WEEKLY.map(w => toggle(w.id === 'sessions' ? '2 side-business sessions' : w.name, 'toggleWeekly', w.id, C.activeOn(S.weekly[w.id], t))).join('')}</section>
  <section class="card"><h2>Who I'm becoming</h2>${field('Headline', 'headline', S.headline, 2)}
    ${C.IDENTITIES.map(i => field(i.name, 'statement.' + i.id, S.statements[i.id], 2)).join('')}</section>
  <section class="card"><h2>Pause</h2>${field('My why', 'why', S.urge.why, 4)}${field('Offline actions, one per line', 'actions', S.urge.actions.join('\n'), 4)}</section>
  <section class="card"><h2>Sound</h2>${toggle('Sounds', 'toggleSound', 'sound', S.sound)}<p class="muted">Your iPhone's silent mode also mutes them.</p></section>
  ${extras.map(f => f()).join('')}`;
}
