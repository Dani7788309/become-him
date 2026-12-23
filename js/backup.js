import { clean } from './core.js';
import { S, erase, replace, today } from './store.js';
import { acts, ask, go, short, toast } from './ui.js';
import { extras } from './settings.js';

acts.exportData = async () => {
  const name = `become-him-backup-${today()}.json`;
  const text = JSON.stringify({ ...S, urge: { ...S.urge, timer: null } }, null, 1);
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
export async function importText(text) {
  let next;
  try { next = clean(JSON.parse(text)); } catch { toast('That file is not a Become Him backup. Nothing changed.', 5000); return; }
  next.urge.timer = null;
  const n = Object.keys(next.days).length;
  if (!(await ask({ title: 'Replace your data?', body: `The backup starts ${short(next.start)} and has ${n} ${n === 1 ? 'day' : 'days'}. It replaces everything in the app now.`, ok: 'Replace' }))) return;
  replace(next); go('today'); toast('Backup restored.');
}
acts.importData = () => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = '.json,application/json';
  i.hidden = true;
  i.onchange = async () => { i.remove(); if (i.files[0]) importText(await i.files[0].text()); };
  document.body.append(i); // iOS can ignore a file picker that is not on the page
  i.click();
};
acts.eraseData = async () => {
  if (await ask({ title: 'Erase everything?', body: 'All votes, reviews and weigh-ins on this phone will be deleted. This cannot be undone. Export a backup first if you might want them.', ok: 'Erase everything' })) { erase(); go('today'); toast('Erased.'); }
};
extras.push(() => `<section class="card"><h2>Backup</h2><p class="muted">Your data is only on this phone. Export a backup now and then and keep it somewhere private. Anyone with the file can read it.</p>
  <div class="row"><button class="btn" data-act="exportData">Export</button><button class="btn" data-act="importData">Import</button></div>
  <button class="link quiet" data-act="eraseData">Erase all data</button></section>`);
