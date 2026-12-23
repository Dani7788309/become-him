// PIN screen. It keeps other people out of the app; it does not encrypt the saved data.
import { erase } from './store.js';
import { $, acts, ask, go, refresh, toast } from './ui.js';
import { extras } from './settings.js';

const KEY = 'becomehim.pin', AWAY_MS = 60000, LEN = 4;
const get = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const put = v => localStorage.setItem(KEY, JSON.stringify(v));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200000 }, k, 256));
}
export const hasPin = () => !!localStorage.getItem(KEY);

async function verify(pin) {
  const p = get(), now = Date.now();
  if (p.until > now) return `Too many tries. Wait ${Math.ceil((p.until - now) / 1000)} seconds.`;
  if ((await hash(pin, p.salt)) === p.hash) { put({ ...p, fails: 0, until: 0 }); return ''; }
  const fails = (p.fails || 0) + 1;
  put({ ...p, fails, until: fails >= 5 ? now + 30000 : 0 });
  return fails >= 5 ? 'Too many tries. Wait 30 seconds.' : 'That PIN is not right. Try again.';
}

// ---------- Keypad ----------
let pad = null; // { title, onPin, cancel, forgot, typed, msg, busy }
function show(p) { pad = { typed: '', msg: '', busy: false, ...p }; document.body.classList.add('locked'); draw(); }
function hide() { pad = null; document.body.classList.remove('locked'); $('#layer').innerHTML = ''; }
function draw() {
  const key = n => `<button data-act="pin" data-n="${n}">${n}</button>`;
  $('#layer').innerHTML = `<div class="lock"><h1>${pad.title}</h1><div class="dots" aria-label="${pad.typed.length} of ${LEN} entered">${Array.from({ length: LEN }, (_, i) => `<i class="${i < pad.typed.length ? 'on' : ''}"></i>`).join('')}</div>
    <p class="muted" role="alert">${pad.msg}</p><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key).join('')}
    ${pad.cancel ? '<button class="word" data-act="pinCancel">Cancel</button>' : pad.forgot ? '<button class="word" data-act="pinForgot">Forgot</button>' : '<span></span>'}${key(0)}<button class="word" data-act="pinDel">Delete</button></div></div>`;
}
acts.pin = async el => {
  if (!pad || pad.busy || pad.typed.length >= LEN) return;
  pad.typed += el.dataset.n; pad.msg = ''; draw();
  if (pad.typed.length < LEN) return;
  const p = pad; p.busy = true;
  const msg = await p.onPin(p.typed);
  if (pad === p && msg) { p.typed = ''; p.msg = msg; p.busy = false; draw(); }
};
acts.pinDel = () => { if (pad && !pad.busy) { pad.typed = pad.typed.slice(0, -1); draw(); } };
acts.pinCancel = () => hide();
acts.pinForgot = async () => {
  if (await ask({ title: 'Forgot your PIN?', body: 'It cannot be recovered. You can erase everything on this phone, then import your backup file.', ok: 'Erase', cancel: 'Go back' })
    && await ask({ title: 'Erase everything?', body: 'All votes, reviews and weigh-ins on this phone will be deleted. This cannot be undone.', ok: 'Erase everything' })) {
    localStorage.removeItem(KEY); erase(); hide(); go('settings'); toast('Erased. You can import a backup below.', 4000);
  }
};
document.addEventListener('keydown', e => {
  if (!pad || $('dialog[open]')) return;
  if (/^\d$/.test(e.key)) acts.pin({ dataset: { n: e.key } });
  if (e.key === 'Backspace') acts.pinDel();
});

export function lock() {
  document.querySelectorAll('dialog').forEach(d => d.close(''));
  show({ title: 'Enter your PIN', forgot: true, onPin: async pin => { const m = await verify(pin); if (!m) hide(); return m; } });
}
const isLock = () => pad?.forgot;
let left = 0;
document.addEventListener('visibilitychange', () => {
  if (!hasPin()) return;
  document.body.classList.toggle('covered', document.hidden); // hides the app in the app switcher
  if (document.hidden) left = Date.now();
  else if (left && Date.now() - left >= AWAY_MS && !isLock()) lock();
});

// ---------- Settings ----------
function choose() {
  show({ title: 'Choose a PIN', cancel: true, onPin: async first => {
    show({ title: 'Enter it again', cancel: true, onPin: async again => {
      if (again !== first) { choose(); pad.msg = 'Those did not match. Start again.'; draw(); return ''; }
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      put({ salt, hash: await hash(first, salt), fails: 0, until: 0 });
      hide(); refresh(); toast('PIN is on.'); return '';
    } });
    return '';
  } });
}
const current = next => show({ title: 'Enter your current PIN', cancel: true, onPin: async pin => { const m = await verify(pin); if (!m) next(); return m; } });
acts.pinSet = choose;
acts.pinChange = () => current(choose);
acts.pinOff = () => current(() => { localStorage.removeItem(KEY); hide(); refresh(); toast('PIN is off.'); });

extras.push(() => `<section class="card"><h2>PIN</h2><p class="muted">${hasPin() ? 'On. The app locks when you open it, and after 1 minute away.' : 'Keep the app private with a 4-digit PIN.'} It hides the app from other people but does not encrypt your data.</p>
  <div class="row">${hasPin() ? '<button class="btn" data-act="pinChange">Change PIN</button><button class="btn" data-act="pinOff">Turn off</button>' : '<button class="btn" data-act="pinSet">Set a PIN</button>'}</div></section>`);
