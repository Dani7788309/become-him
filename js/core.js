// All rules live here: dates, votes, wins, direction, trends. No DOM, no storage.

// ---------- Dates (local calendar days as 'YYYY-MM-DD') ----------
const pad = n => String(n).padStart(2, '0');
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k, n) => { const d = toDate(k); d.setDate(d.getDate() + n); return key(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const weekOf = k => addDays(k, -((toDate(k).getDay() + 6) % 7)); // Monday
export const isKey = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && key(toDate(k)) === k;

// ---------- Definitions ----------
export const IDENTITIES = [
  { id: 'faithful', name: 'Faithful', statement: 'I live my faith.' },
  { id: 'free', name: 'Free', statement: 'I choose what gets my attention.' },
  { id: 'strong', name: 'Strong', statement: 'I take care of my body for life.' },
  { id: 'provider', name: 'Provider', statement: 'I build skills and income for my future family.' },
  { id: 'learner', name: 'Learner', statement: 'I learn something every day.' },
];
export const identityName = id => IDENTITIES.find(i => i.id === id).name;

// ease: lower is easier. Used for the "one small vote" button.
export const HABITS = [
  { id: 'pray', name: 'Pray before touching my phone', target: '', small: 'One prayer', votes: ['faithful'], ease: 1, on: true },
  { id: 'phone', name: 'Phone charging outside bedroom', target: 'By 10:30 pm', small: '', votes: ['free'], ease: 3, night: true, on: true },
  { id: 'read', name: 'Read in bed', target: '', small: '2 pages', votes: ['learner'], ease: 2, night: true, on: true },
  { id: 'focus', name: 'Focus block, phone in another room', target: '45 minutes', small: '2 minutes', votes: ['provider'], ease: 4 },
  { id: 'neck', name: 'Neck stretch with audio', target: '20 minutes', small: '5 minutes', votes: ['strong', 'learner'], ease: 5 },
  { id: 'move', name: 'Move: gym, pickleball or a walk', target: '', small: '10-minute walk', votes: ['strong'], ease: 7 },
  { id: 'food', name: 'Food target', target: '', small: 'Just log food', votes: ['strong'], ease: 6 },
];
export const WEEKLY = [
  { id: 'mass', name: 'Mass', cap: 1, votes: ['faithful'] },
  { id: 'sessions', name: 'Side-business sessions', cap: 2, votes: ['provider'] },
];
export const TRIGGERS = ['bored', 'tired', 'stressed', 'lonely', 'other'];
export const HEADLINE = 'A good man, at peace on his own.';

export function freshState(today) {
  return {
    v: 1, start: today, headline: HEADLINE, sound: true, setupHidden: false,
    statements: Object.fromEntries(IDENTITIES.map(i => [i.id, i.statement])),
    habits: HABITS.map(h => ({ id: h.id, name: h.name, target: h.target, small: h.small, on: h.on ? [{ from: today, to: null }] : [] })),
    weekly: Object.fromEntries(WEEKLY.map(w => [w.id, { on: [{ from: today, to: null }] }])),
    days: {},    // date -> { h: {habitId: 'done'|'small'|'no'}, free: 'yes'|'no' }
    weeks: {},   // monday -> { mass: 0|1, sessions: 0..2, friends: bool }
    reviews: {}, // monday -> { well, improve, fix, savedAt }
    urge: { why: '', actions: ['Phone down. Go play guitar.', 'Phone down. Walk outside.', 'Phone down. Do 20 push-ups.'], wins: [], timer: null },
    weight: { start: null, goal: null, entries: {} },
  };
}

// ---------- On / off history ----------
export const activeOn = (item, d) => item.on.some(p => p.from <= d && (!p.to || d < p.to));
export function setActive(item, on, today) {
  const last = item.on[item.on.length - 1];
  if (on === activeOn(item, today)) return;
  if (on) {
    if (last && last.to === today) last.to = null;
    else item.on.push({ from: today, to: null });
  } else {
    last.to = today;
    if (last.from >= last.to) item.on.pop();
  }
}

// ---------- Marks ----------
export const def = id => HABITS.find(h => h.id === id);
export const markOf = (s, d, id) => s.days[d]?.h?.[id] ?? null;
export const freeOf = (s, d) => s.days[d]?.free ?? null;
export const isVote = m => m === 'done' || m === 'small';
const dayFor = (s, d) => { const x = (s.days[d] ??= { h: {} }); x.h ??= {}; return x; };
export function setMark(s, d, id, val) { const x = dayFor(s, d); if (val) x.h[id] = val; else delete x.h[id]; }
export function setFree(s, d, val) { const x = dayFor(s, d); if (val) x.free = val; else delete x.free; }
export const activeHabits = (s, d) => s.habits.filter(h => activeOn(h, d));

// Not answered yet, and still fair to wait: today, or last night's habits until today ends.
export const isPending = (s, d, id, today) =>
  !markOf(s, d, id) && (d >= today || (def(id).night && d === addDays(today, -1)));

export const needsMorning = (s, today) => {
  const y = addDays(today, -1);
  if (y < s.start) return null;
  const habits = activeHabits(s, y).filter(h => def(h.id).night);
  return { date: y, habits, done: habits.every(h => markOf(s, y, h.id)) && !!freeOf(s, y) };
};

export function missedYesterday(s, id, today) {
  const y = addDays(today, -1), h = s.habits.find(x => x.id === id);
  return activeOn(h, y) && !isVote(markOf(s, y, id)) && !isPending(s, y, id, today);
}

// ---------- Day won ----------
// 7 active: 5 wins the day, 7 is full. Fewer: all but one wins (never zero), all is full.
export function dayStatus(s, d) {
  const act = activeHabits(s, d), n = act.length;
  const done = act.filter(h => isVote(markOf(s, d, h.id))).length;
  const need = n >= 7 ? 5 : Math.max(1, n - 1);
  const level = !n ? 'off' : done === n ? 'full' : done >= need ? 'won' : done ? 'some' : 'none';
  return { n, done, need, level };
}

// ---------- Votes ----------
export function totalVotes(s) {
  const t = Object.fromEntries(IDENTITIES.map(i => [i.id, 0]));
  for (const day of Object.values(s.days)) {
    for (const [id, m] of Object.entries(day.h ?? {})) if (isVote(m)) def(id).votes.forEach(v => t[v]++);
    if (day.free === 'yes') t.free++;
  }
  for (const wk of Object.values(s.weeks)) for (const w of WEEKLY) w.votes.forEach(v => (t[v] += Math.min(w.cap, wk[w.id] || 0)));
  return t;
}

// Votes earned / possible for one identity between two dates.
// Weekly items: a week counts in full once it is over, if the item was on all week.
// Before that, only what was actually earned counts.
export function tally(s, id, from, to, today) {
  let earned = 0, possible = 0;
  const dataDays = new Set();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    let any = false;
    for (const h of s.habits) {
      if (!def(h.id).votes.includes(id) || !activeOn(h, d) || isPending(s, d, h.id, today)) continue;
      possible++; any = true;
      if (isVote(markOf(s, d, h.id))) earned++;
    }
    if (id === 'free' && freeOf(s, d)) { possible++; any = true; if (freeOf(s, d) === 'yes') earned++; }
    if (any) dataDays.add(d);
  }
  for (const w of WEEKLY.filter(w => w.votes.includes(id))) {
    for (let mon = weekOf(from); mon <= to; mon = addDays(mon, 7)) {
      const sun = addDays(mon, 6);
      if (sun > to && !(to === today)) continue;
      const got = Math.min(w.cap, s.weeks[mon]?.[w.id] || 0);
      const item = s.weekly[w.id];
      const full = sun < today && activeOn(item, mon) && activeOn(item, sun);
      earned += got;
      possible += full ? w.cap : got;
      if (full) for (let i = 0; i < 7; i++) dataDays.add(addDays(mon, i));
    }
  }
  return { earned, possible, days: dataDays.size };
}

// ---------- Direction ----------
export const LABELS = {
  on: { label: 'On course', msg: 'Your actions match this man.' },
  building: { label: 'Building', msg: 'You are moving this way. Keep showing up.' },
  drifting: { label: 'Drifting', msg: 'One small vote turns this around.' },
  starting: { label: 'Just starting', msg: 'Your direction appears after 7 days.' },
  off: { label: 'Not started yet', msg: 'Turn on a habit when you are ready.' },
};
const band = r => (r >= 0.7 - 1e-9 ? 'on' : r >= 0.4 - 1e-9 ? 'building' : 'drifting');
// Rounded down, so the number shown can never look better than the label.
export const pctText = r => Math.floor(r * 100 + 1e-6) + '%';

export function hasActive(s, id, today) {
  return id === 'free'
    || s.habits.some(h => def(h.id).votes.includes(id) && activeOn(h, today))
    || WEEKLY.some(w => w.votes.includes(id) && activeOn(s.weekly[w.id], today));
}
export function direction(s, id, today) {
  if (!hasActive(s, id, today)) return { status: 'off', ratio: null, earned: 0, possible: 0, days: 0 };
  const t = tally(s, id, addDays(today, -13), today, today);
  if (t.days < 7 || !t.possible) return { status: 'starting', ratio: null, ...t };
  const ratio = t.earned / t.possible;
  return { status: band(ratio), ratio, ...t };
}
export function overall(s, today) {
  const all = IDENTITIES.map(i => direction(s, i.id, today));
  const rated = all.filter(d => d.ratio !== null);
  if (!rated.length) return { status: 'starting', ratio: null, count: 0 };
  const ratio = rated.reduce((a, d) => a + d.ratio, 0) / rated.length;
  return { status: band(ratio), ratio, count: rated.length };
}
export function easiestHabit(s, id, today) {
  return activeHabits(s, today)
    .filter(h => def(h.id).votes.includes(id) && !isVote(markOf(s, today, h.id)))
    .sort((a, b) => def(a.id).ease - def(b.id).ease)[0] ?? null;
}

// ---------- Weekly review ----------
export function weekSummary(s, mon, today) {
  const sun = addDays(mon, 6), to = sun < today ? sun : today;
  const by = IDENTITIES.map(i => ({ id: i.id, name: i.name, active: hasActive(s, i.id, to), ...tally(s, i.id, mon, to, today) }));
  let won = 0, full = 0, free = 0, freeAnswered = 0;
  for (let d = mon; d <= to; d = addDays(d, 1)) {
    const l = dayStatus(s, d).level;
    if (l === 'won' || l === 'full') won++;
    if (l === 'full') full++;
    if (freeOf(s, d)) freeAnswered++;
    if (freeOf(s, d) === 'yes') free++;
  }
  const max = Math.max(...by.map(b => b.earned));
  const most = max ? by.filter(b => b.earned === max) : [];
  const rated = by.filter(b => b.active && b.possible);
  const low = rated.length ? Math.min(...rated.map(b => b.earned / b.possible)) : 1;
  const attention = low < 1 ? rated.filter(b => b.earned / b.possible === low) : [];
  const urges = s.urge.wins.filter(w => weekOf(key(new Date(w.ts))) === mon).length;
  return { by, most, attention, won, full, free, freeAnswered, urges, votes: by.reduce((a, b) => a + b.earned, 0) };
}
// The fix from a review is pinned from the moment it is saved until the end of the next week.
export function pinnedFix(s, today) {
  const wk = weekOf(today);
  return s.reviews[wk]?.fix || s.reviews[addDays(wk, -7)]?.fix || '';
}
export const weighInWeek = (s, mon) => Object.keys(s.weight.entries).filter(d => weekOf(d) === mon).sort().pop() ?? null;

// ---------- Weight ----------
export function weightTrend(entries) {
  let t = null, prev = null;
  return Object.keys(entries).sort().map(d => {
    const lb = entries[d];
    t = t === null ? lb : t + (lb - t) * (1 - Math.exp(-daysBetween(prev, d) / 14));
    prev = d;
    return { date: d, lb, trend: t };
  });
}
// Pounds per week from a straight-line fit of the last 6 weeks of readings.
export function weightRate(entries) {
  const dates = Object.keys(entries).sort();
  const last = dates[dates.length - 1];
  const pts = dates.filter(d => daysBetween(d, last) <= 42).map(d => [daysBetween(dates[0], d) / 7, entries[d]]);
  if (pts.length < 3 || pts[pts.length - 1][0] - pts[0][0] < 1) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
}
export function poundsToGo(start, current, goal) {
  if (goal == null || current == null) return null;
  const losing = (start ?? current) >= goal;
  return Math.max(0, losing ? current - goal : goal - current);
}

// ---------- Urges ----------
export const URGE_MS = 10 * 60 * 1000;
export const timeLeft = (timer, now) => Math.max(0, timer.end - now);
const PARTS = [['Morning (5 am–noon)', 5, 12], ['Afternoon (noon–5 pm)', 12, 17], ['Evening (5–10 pm)', 17, 22], ['Late night (10 pm–5 am)', 22, 29]];
export function urgePatterns(wins) {
  if (wins.length < 10) return null;
  const count = (names, f) => names.map(n => ({ name: n, n: wins.filter(w => f(w) === n).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const part = w => { let h = new Date(w.ts).getHours(); if (h < 5) h += 24; return PARTS.find(p => h >= p[1] && h < p[2])[0]; };
  return { times: count(PARTS.map(p => p[0]), part), triggers: count(TRIGGERS, w => w.trigger) };
}

// ---------- Loading and importing ----------
// Rebuilds a state from untrusted data, keeping only valid fields. Throws if it is not a backup.
export function clean(raw, today) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || !isKey(raw.start) || !Array.isArray(raw.habits)) throw new Error('Not a Become Him backup');
  const s = freshState(raw.start);
  const str = (v, f, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : f);
  const lb = v => (typeof v === 'number' && v > 0 && v < 2000 ? v : null);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const dated = v => Object.entries(obj(v)).filter(([k]) => isKey(k));
  const spans = (v, f) => (Array.isArray(v) ? v.filter(p => p && isKey(p.from) && (p.to === null || isKey(p.to))).map(p => ({ from: p.from, to: p.to })) : f);
  s.headline = str(raw.headline, s.headline);
  s.sound = raw.sound !== false;
  s.setupHidden = raw.setupHidden === true;
  for (const i of IDENTITIES) s.statements[i.id] = str(raw.statements?.[i.id], i.statement);
  for (const h of s.habits) {
    const r = raw.habits.find(x => x?.id === h.id);
    if (!r) { h.on = []; continue; }
    h.name = str(r.name, h.name, 200) || h.name; h.target = str(r.target, h.target, 200); h.small = str(r.small, h.small, 200);
    h.on = spans(r.on, h.on);
  }
  for (const w of WEEKLY) s.weekly[w.id].on = spans(raw.weekly?.[w.id]?.on, s.weekly[w.id].on);
  for (const [d, v] of dated(raw.days)) {
    for (const h of HABITS) if (['done', 'small', 'no'].includes(v?.h?.[h.id])) setMark(s, d, h.id, v.h[h.id]);
    if (['yes', 'no'].includes(v?.free)) setFree(s, d, v.free);
  }
  for (const [d, v] of dated(raw.weeks)) s.weeks[d] = { mass: v?.mass ? 1 : 0, sessions: Math.min(2, Math.max(0, Math.floor(Number(v?.sessions)) || 0)), friends: !!v?.friends };
  for (const [d, v] of dated(raw.reviews)) s.reviews[d] = { well: str(v?.well, ''), improve: str(v?.improve, ''), fix: str(v?.fix, ''), savedAt: Number(v?.savedAt) || 0 };
  const u = obj(raw.urge);
  s.urge.why = str(u.why, '');
  if (Array.isArray(u.actions)) s.urge.actions = u.actions.filter(a => typeof a === 'string' && a.trim()).slice(0, 50).map(a => a.slice(0, 200));
  if (Array.isArray(u.wins)) s.urge.wins = u.wins.filter(w => Number.isFinite(w?.ts)).map(w => ({ ts: w.ts, trigger: TRIGGERS.includes(w.trigger) ? w.trigger : null }));
  if (Number.isFinite(u.timer?.start) && Number.isFinite(u.timer?.end)) s.urge.timer = { start: u.timer.start, end: u.timer.end };
  s.weight.start = lb(raw.weight?.start); s.weight.goal = lb(raw.weight?.goal);
  for (const [d, v] of dated(raw.weight?.entries)) if (lb(v)) s.weight.entries[d] = v;
  return s;
}
