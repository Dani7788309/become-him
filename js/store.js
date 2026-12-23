// Saves everything on this device only.
import { clean, freshState, key } from './core.js';
const KEY = 'becomehim.data';
export const today = () => key(new Date());
export let S;
let onError = () => {};
export const onSaveError = fn => (onError = fn);

export function load() {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try { S = clean(JSON.parse(raw)); return; }
    catch { localStorage.setItem(KEY + '.damaged', raw); } // keep a copy, never silently lose data
  }
  S = freshState(today());
  save();
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { onError(); }
}
export function replace(state) { S = state; save(); }
export function erase() { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.damaged'); S = freshState(today()); save(); }
