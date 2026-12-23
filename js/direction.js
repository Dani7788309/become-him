import * as C from './core.js';
import { S, today } from './store.js';
import { compass, esc } from './ui.js';

function nudge(id, t) {
  const h = C.easiestHabit(S, id, t);
  const btn = (label, to, p = {}) => `<button class="btn primary full" data-act="go" data-to="${to}" data-p='${JSON.stringify(p)}'>${esc(label)}</button>`;
  if (h) return btn(`Do one now: ${h.small || h.name}`, 'today', { focus: h.id });
  const w = C.WEEKLY.find(w => w.votes.includes(id) && C.activeOn(S.weekly[w.id], t) && (S.weeks[C.weekOf(t)]?.[w.id] || 0) < w.cap);
  if (w) return btn(`Next vote: ${w.name}`, 'review');
  return `<p class="calm">Today's vote is already in.</p>`;
}

export function renderDirection() {
  const t = today(), all = C.overall(S, t), votes = C.totalVotes(S), L = C.LABELS[all.status];
  return `<h1 class="headline">${esc(S.headline)}</h1>
  <section class="overall ${all.status}">${compass(all.ratio === null ? null : Math.round((1 - all.ratio) * 150))}
    <h2>${L.label}</h2><p>${L.msg}</p>
    ${all.ratio === null ? '' : `<p class="muted small">${C.pctText(all.ratio)} average across ${all.count} ${all.count === 1 ? 'identity' : 'identities'} with 7 or more days of data.</p>`}</section>
  ${C.IDENTITIES.map(i => {
    const d = C.direction(S, i.id, t), l = C.LABELS[d.status], n = votes[i.id];
    return `<section class="card ident ${d.status}"><div class="head"><h2>${i.name}</h2><span class="tag">${l.label}</span></div>
      <p class="state">${esc(S.statements[i.id])}</p>
      ${d.ratio === null ? '' : `<div class="bar" aria-hidden="true"><i style="width:${d.ratio * 100}%"></i></div><p class="muted small">${C.pctText(d.ratio)}: ${d.earned} of ${d.possible} possible votes in 14 days</p>`}
      <p>${l.msg}</p>${d.status === 'drifting' ? nudge(i.id, t) : ''}
      <p class="muted small total">${n} ${n === 1 ? 'vote' : 'votes'} in total</p></section>`;
  }).join('')}`;
}
