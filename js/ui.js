// Shared screen helpers.
import { toDate } from './core.js';
import { S } from './store.js';
export const $ = (q, el = document) => el.querySelector(q);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const fmt = (k, o = { weekday: 'long', month: 'long', day: 'numeric' }) => toDate(k).toLocaleDateString('en-US', o);
export const short = k => fmt(k, { weekday: 'short', month: 'short', day: 'numeric' });
export const md = k => fmt(k, { month: 'short', day: 'numeric' });

// Every screen registers what its buttons (data-act) and fields (data-input) do.
export const acts = {}, inputs = {};
export const route = { name: 'today', p: {} };
let draw = () => {};
export const setDraw = fn => (draw = fn);
export const refresh = () => draw(false);
export function go(name, p = {}) { route.name = name; route.p = p; toast(''); draw(true); }

let timer;
export function toast(text, ms = 2600) {
  const t = $('#toast');
  clearTimeout(timer);
  t.innerHTML = text ? `<div>${esc(text)}</div>` : '';
  if (text) timer = setTimeout(() => (t.innerHTML = ''), ms);
}

export function ask({ title, body = '', ok = 'OK', cancel = 'Cancel' }) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="row"><button class="btn" value="">${esc(cancel)}</button><button class="btn primary" value="y">${esc(ok)}</button></div>`;
    const finish = yes => { d.remove(); res(yes); };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) finish(b.value === 'y'); });
    d.addEventListener('close', () => finish(false)); // Escape, or the PIN screen taking over
    document.body.append(d);
    d.showModal();
  });
}

export function compass(angle = 0, cls = '') {
  const ticks = Array.from({ length: 24 }, (_, i) => `<line x1="100" y1="${i % 6 ? 16 : 12}" x2="100" y2="${i % 6 ? 21 : 25}" transform="rotate(${i * 15} 100 100)"/>`).join('');
  return `<svg class="compass ${cls}" viewBox="0 0 200 200" aria-hidden="true"><circle class="ring" cx="100" cy="100" r="94"/><g class="ticks">${ticks}</g>
  ${angle === null ? '' : `<g class="needle" style="transform:rotate(${angle}deg)"><path class="n" d="M100 34 L113 100 L87 100Z"/><path class="s" d="M100 166 L113 100 L87 100Z"/></g>`}<circle class="hub" cx="100" cy="100" r="6"/></svg>`;
}

export function celebrate(line) {
  const el = document.createElement('div');
  el.className = 'celebrate'; el.setAttribute('role', 'status');
  el.innerHTML = `${compass(0)}<p class="big">${esc(S.headline)}</p><p>${esc(line)}</p>`;
  const done = () => el.remove();
  el.addEventListener('click', done);
  document.body.append(el);
  setTimeout(done, 2700);
}
