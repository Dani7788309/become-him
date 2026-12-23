import { S, load, onSaveError, today } from './store.js';
import { $, acts, inputs, refresh, route, setDraw, toast } from './ui.js';
import { renderDay, renderToday } from './today.js';
import { renderSettings } from './settings.js';
import { renderDirection } from './direction.js';
import { renderProgress } from './progress.js';
import { renderReview } from './review.js';
import { hasPin, lock } from './lock.js';
import './backup.js';
import { pauseLabel, renderPause, tick } from './urge.js';

const screens = { today: renderToday, day: renderDay, settings: renderSettings, pause: renderPause, direction: renderDirection, progress: renderProgress, review: renderReview };
const TABS = [
  ['today', 'Today', 'M5 12.5l4.6 4.6L19 7.5'],
  ['direction', 'Direction', 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M15.5 8.5l-2.2 4.8l-4.8 2.2l2.2-4.8z'],
  ['progress', 'Progress', 'M4 17l5-5l4 3l7-8M15 7h5v5'],
  ['review', 'Review', 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4'],
];

function nav() {
  const cur = { day: 'progress', settings: 'today' }[route.name] ?? route.name;
  const tab = ([id, label, path]) => `<button data-act="go" data-to="${id}" ${cur === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${label}</button>`;
  const pause = `<button class="pause-btn" data-act="pause" ${cur === 'pause' ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg><span id="pause-label">${pauseLabel()}</span></button>`;
  $('#nav').innerHTML = [...TABS.slice(0, 2).map(tab), pause, ...TABS.slice(2).map(tab)].join('');
}
let drawnOn;
setDraw(fresh => {
  const main = $('#main'), y = scrollY;
  const open = fresh ? [] : [...main.querySelectorAll('details[open]')].map(d => d.dataset.keep);
  main.innerHTML = screens[route.name]();
  main.className = 's-' + route.name;
  open.forEach(k => { const d = main.querySelector(`details[data-keep="${k}"]`); if (d) d.open = true; });
  nav();
  drawnOn = today();
  if (fresh) {
    scrollTo(0, 0);
    const f = $('.focus', main); if (f) f.scrollIntoView({ block: 'center' });
  } else scrollTo(0, y);
});

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !el.disabled) acts[el.dataset.act]?.(el); });
document.addEventListener('input', e => { const f = e.target.dataset?.input; if (f) inputs[f]?.(e.target); });

// If the app stays open past midnight, or wakes the next morning, move to the new day.
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
const newDay = () => { if (!document.hidden && drawnOn !== today() && !typing()) refresh(); };
document.addEventListener('visibilitychange', newDay);
addEventListener('pageshow', newDay);
setInterval(newDay, 20000);
setInterval(tick, 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

onSaveError(() => toast('Could not save. Your phone may be out of storage.', 6000));
load();
if (hasPin()) lock();
refresh();
tick();
navigator.serviceWorker?.register('sw.js').catch(() => {});
document.addEventListener('click', () => navigator.storage?.persist?.().catch(() => {}), { once: true });
