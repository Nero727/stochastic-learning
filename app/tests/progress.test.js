/*
 * Progress kept in a file: the merge rules of two copies (store.js), the pure parts of features/sync.js, the
 * helper's progress endpoints against a live helper on a free port, and the app without the helper as before.
 */
'use strict';

const test = require('node:test');
const { after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const { spawn, spawnSync } = require('node:child_process');
const { loadApp, assertEnglish, STORE_KEY } = require('./helpers.js');

const plain = (x) => JSON.parse(JSON.stringify(x));
const SL = loadApp('de');
const merge = (b, l, r, o) => plain(SL.store.merge(b, l, r, o));

// A stored progress with the given parts; everything else empty, saved at `savedAt`.
function P(parts) {
  return Object.assign({ version: 1, lessons: {}, cards: {}, levels: {}, activity: {}, last: null, checklist: {}, checks: {},
    theme: null, lang: null, extras: {}, epoch: null, resetAt: 0, savedAt: 1000 }, plain(parts || {}));
}

const card = (done, first, extra) => Object.assign({ done, first: first || {}, help: {}, reviewed: {}, completed: false, started: true }, extra);
const level = (extra) => Object.assign({ testPassed: false, testBest: 0, practiceSolved: 0, practiceStage: 1 }, extra);

// ---------- Merge rules ----------

test('merge: two computers – each keeps what it did, counters add up what each added, the higher best score wins', () => {
  const base = P({
    cards: { a: card({ 0: true, 1: true }, { 0: true, 1: true }) },
    activity: { '2026-11-10': 3 },
    levels: { 'werkzeuge-1': level({ practiceSolved: 4, testBest: 6, practiceStage: 2 }) },
    savedAt: 1000
  });
  const local = P({
    cards: { a: card({ 0: true, 1: true, 2: true }, { 0: true, 1: true, 2: false }) },
    activity: { '2026-11-10': 5, '2026-11-11': 1 },
    levels: { 'werkzeuge-1': level({ practiceSolved: 6, testBest: 7, practiceStage: 3 }) },
    last: { kind: 'cards', id: 'a' },
    savedAt: 3000
  });
  const remote = P({
    cards: { a: card({ 0: true, 1: true, 3: true }, { 0: true, 1: true, 3: true }), b: card({ 0: true }, { 0: true }, { completed: true }) },
    activity: { '2026-11-10': 4 },
    levels: { 'werkzeuge-1': level({ practiceSolved: 5, testBest: 8, testPassed: true, practiceStage: 1 }) },
    last: { kind: 'cards', id: 'b' },
    savedAt: 2000
  });
  const m = merge(base, local, remote);
  assert.deepEqual(m.cards.a.done, { 0: true, 1: true, 2: true, 3: true });
  assert.deepEqual(m.cards.a.first, { 0: true, 1: true, 2: false, 3: true });
  assert.deepEqual(m.cards.b, remote.cards.b, 'a lesson only one computer did is kept whole');
  assert.deepEqual(m.activity, { '2026-11-10': 6, '2026-11-11': 1 }, 'three before, two more here, one more there');
  const lv = m.levels['werkzeuge-1'];
  assert.equal(lv.practiceSolved, 7);
  assert.equal(lv.testBest, 8);
  assert.equal(lv.testPassed, true);
  assert.equal(lv.practiceStage, 3, 'a setting both changed: the copy saved last');
  assert.deepEqual(m.last, { kind: 'cards', id: 'a' });
  assert.equal(m.savedAt, 3000);
  // The same two copies without a common past: nothing is lost, counters take the higher (they may share their past).
  const two = merge(null, local, remote);
  assert.deepEqual(two.activity, { '2026-11-10': 5, '2026-11-11': 1 });
  assert.equal(two.levels['werkzeuge-1'].practiceSolved, 6);
  assert.deepEqual(two.cards.a.done, { 0: true, 1: true, 2: true, 3: true });
  // The order of the copies does not change the progress.
  const back = merge(base, remote, local);
  for (const key of ['cards', 'activity']) assert.deepEqual(back[key], m[key], key);
  assert.equal(back.levels['werkzeuge-1'].practiceSolved, 7);
});

test('merge: alike changes on two computers both count; the very same progress (a save whose answer was lost) counts once', () => {
  const day = '2026-11-12';
  const base = P({ extras: { review: { levels: {}, sessions: 2, finished: null, session: null } }, activity: { [day]: 1 } });
  const local = P(Object.assign(plain(base), { cards: { a: card({ 0: true }) }, savedAt: 2000 }));
  local.extras.review.sessions = 3;
  local.activity[day] = 2;
  const remote = P(Object.assign(plain(base), { cards: { b: card({ 0: true }) }, savedAt: 3000 }));
  remote.extras.review.sessions = 3;
  remote.activity[day] = 2;
  const m = merge(base, local, remote);
  assert.equal(m.extras.review.sessions, 4, 'one session on each computer');
  assert.equal(m.activity[day], 3);
  // The file holds exactly what this browser sent, but the answer naming its revision never came back.
  const lost = merge(base, Object.assign(plain(local), { theme: 'dark', savedAt: 2500 }), local);
  assert.equal(lost.extras.review.sessions, 3);
  assert.equal(lost.activity[day], 2);
  assert.equal(lost.theme, 'dark');
});

test('merge: a first attempt that was wrong on either computer stays wrong, so the card comes back for review', () => {
  const l = P({ cards: { a: card({ 0: true }, { 0: true }) } });
  const r = P({ cards: { a: card({ 0: true }, { 0: false }, { help: { 0: true } }) } });
  const m = merge(null, l, r);
  assert.equal(m.cards.a.first[0], false);
  assert.equal(m.cards.a.help[0], true);
  assert.equal(merge(null, r, l).cards.a.first[0], false);
});

test('merge: a stale tab neither undoes nor repeats what happened since it last saw the file', () => {
  const day = '2026-11-12';
  const base = P({
    cards: { a: card({ 0: true }, { 0: true }) },
    extras: { review: { levels: {}, sessions: 2, finished: null, session: { day, slots: [{ level: 'werkzeuge-1', gen: 0, seed: 1, result: null }] } } },
    activity: { [day]: 2 },
    savedAt: 1000
  });
  // The file meanwhile: the lesson finished, the review session finished and cleared.
  const remote = P({
    cards: { a: card({ 0: true, 1: true, 2: true }, { 0: true, 1: true, 2: true }, { completed: true }) },
    extras: { review: { levels: { 'werkzeuge-1': { last: day, due: '2026-11-14', interval: 2, right: 1, wrong: 0 } }, sessions: 3, finished: { day, right: 1, total: 1 }, session: null } },
    activity: { [day]: 6 },
    last: { kind: 'cards', id: 'a' },
    savedAt: 2000
  });
  // The old tab, open since base, answers one card of another lesson.
  const local = P(Object.assign(plain(base), { cards: Object.assign(plain(base.cards), { c: card({ 0: true }, { 0: true }) }), activity: { [day]: 3 }, savedAt: 3000 }));
  const m = merge(base, local, remote);
  assert.deepEqual(m.cards.a, remote.cards.a, 'the lesson finished elsewhere stays finished');
  assert.deepEqual(m.cards.c, local.cards.c);
  assert.equal(m.extras.review.session, null, 'the finished session does not come back');
  assert.equal(m.extras.review.sessions, 3);
  assert.deepEqual(m.extras.review.finished, remote.extras.review.finished);
  assert.deepEqual(m.last, remote.last, 'the old tab did not move on, so the file\'s place counts');
  assert.equal(m.activity[day], 7, 'two before, four there, one here');
  // A tab that changed nothing simply takes the file over.
  const same = merge(base, Object.assign(plain(base), { savedAt: 1500 }), remote);
  for (const key of ['cards', 'extras', 'activity', 'last']) assert.deepEqual(same[key], remote[key], key);
});

test('merge: a reset wins over the progress from before it and is never undone by a merge', () => {
  const X = loadApp('de', { stored: { theme: 'dark', cards: { a: card({ 0: true }, { 0: true }) }, activity: { '2026-11-10': 4 } } });
  const before = plain(X.store.state);
  X.store.resetAll();
  const reset = plain(X.store.state);
  assert.ok(typeof reset.epoch === 'string' && reset.resetAt > 0);
  assert.equal(reset.theme, 'dark', 'theme and language stay');
  assert.deepEqual(reset.cards, {});
  // The file still holds the old progress, and more of it from another computer that has not seen the reset yet.
  const remote = P(Object.assign(plain(before), { cards: { a: card({ 0: true, 1: true }, { 0: true }), b: card({ 0: true }) }, savedAt: reset.resetAt + 5 }));
  const m = merge(before, reset, remote);
  assert.deepEqual(m.cards, {}, 'the reset wins as a whole');
  assert.equal(m.epoch, reset.epoch);
  // The other computer meets the reset file: it takes it over, whatever it has done since.
  const there = merge(before, Object.assign(plain(remote), { theme: 'light' }), m);
  assert.deepEqual(there.cards, {});
  assert.deepEqual(there.activity, {});
  assert.equal(there.epoch, reset.epoch);
  assert.equal(there.theme, 'light', 'its own theme stays');
  // Joining an old copy without a common past (another folder, a carried copy) does not bring it back either.
  assert.deepEqual(merge(null, m, before).cards, {});
  assert.deepEqual(merge(null, m, before, { carry: true }).cards, {});
  // Progress made after the reset is merged as usual.
  const after = P(Object.assign(plain(m), { cards: { z: card({ 0: true }) }, savedAt: reset.resetAt + 50 }));
  const later = merge(m, after, Object.assign(plain(m), { activity: { '2026-11-17': 1 }, savedAt: reset.resetAt + 60 }));
  assert.deepEqual(Object.keys(later.cards), ['z']);
  assert.deepEqual(later.activity, { '2026-11-17': 1 });
});

test('merge: copies without a common past are joined; the reset of one never clears the other', () => {
  // The file of another computer, reset there long ago and worked on since; this browser has never seen it.
  const file = P({ epoch: 'e-there', resetAt: 500, cards: { a: card({ 0: true }) }, savedAt: 4000 });
  const here = P({ epoch: null, resetAt: 0, cards: { b: card({ 0: true }) }, savedAt: 3000 });
  const m = merge(null, here, file);
  assert.deepEqual(Object.keys(m.cards).sort(), ['a', 'b']);
  assert.equal(m.epoch, 'e-there', 'the joined progress belongs to the file');
  // A browser that has only saved a setting since (a theme) does not clear the file's place in the course.
  const fresh = P({ theme: 'dark', savedAt: 9000 });
  assert.deepEqual(merge(null, fresh, P({ last: { kind: 'cards', id: 'a' }, savedAt: 100 })).last, { kind: 'cards', id: 'a' });
  // Here reset after the file's last save: the file's progress is from before the reset and is left out.
  const resetHere = P({ epoch: 'e-here', resetAt: 5000, savedAt: 5000 });
  assert.deepEqual(merge(null, resetHere, file).cards, {});
  assert.equal(merge(null, resetHere, file).epoch, 'e-here');
});

test('merge: carried over from the copy opened as a file – its own reset and epoch do not count, its progress joins', () => {
  const served = P({ epoch: 'e1', resetAt: 100, cards: { a: card({ 0: true }) }, activity: { '2026-11-10': 2 }, theme: 'dark', lang: 'en', savedAt: 3000 });
  const copy = P({ epoch: 'e-file', resetAt: 2000, cards: { b: card({ 0: true }, { 0: true }) }, activity: { '2026-11-10': 1, '2026-11-11': 3 }, theme: 'light', lang: 'de', savedAt: 2500 });
  const m = merge(null, served, copy, { carry: true });
  assert.deepEqual(Object.keys(m.cards).sort(), ['a', 'b']);
  assert.deepEqual(m.activity, { '2026-11-10': 2, '2026-11-11': 3 });
  assert.equal(m.epoch, 'e1');
  assert.equal(m.resetAt, 100);
  assert.equal(m.theme, 'dark');
  assert.equal(m.lang, 'en');
  // Carrying the same copy again changes nothing.
  assert.deepEqual(merge(null, m, copy, { carry: true }).cards, m.cards);
  // A copy that claims to be from the future does not win every later comparison.
  const future = merge(null, served, Object.assign(plain(copy), { savedAt: Date.now() + 1e9 }), { carry: true });
  assert.ok(future.savedAt <= Date.now());
});

test('merge: a five-phase lesson reset by hand stays reset', () => {
  const X = loadApp('de', { stored: { lessons: { 'poisson-1-zaehlen': { prediction: 'b', experimentRuns: 3, calcSolved: 2 } } } });
  const before = plain(X.store.state);
  X.store.resetLesson('poisson-1-zaehlen');
  const local = plain(X.store.state);
  const remote = P(Object.assign(plain(before), { lessons: { 'poisson-1-zaehlen': Object.assign(plain(before.lessons['poisson-1-zaehlen']), { experimentRuns: 5 }) }, savedAt: local.savedAt + 10 }));
  const m = merge(before, local, remote);
  const lesson = m.lessons['poisson-1-zaehlen'];
  assert.equal(lesson.prediction, null);
  assert.equal(lesson.experimentRuns, 0);
  assert.ok(lesson.resetAt > 0);
  // Without a common past the reset lesson still wins over the copy that has not seen the reset.
  assert.equal(merge(null, remote, local).lessons['poisson-1-zaehlen'].prediction, null);
  // Work in the lesson after the reset is kept.
  const after = Object.assign(plain(local), { lessons: { 'poisson-1-zaehlen': Object.assign(plain(lesson), { prediction: 'c' }) }, savedAt: local.savedAt + 20 });
  assert.equal(merge(local, after, remote).lessons['poisson-1-zaehlen'].prediction, 'c');
});

test('merge: the records of every feature (extras)', () => {
  const day1 = '2026-11-10';
  const day2 = '2026-11-12';
  const entry = (day, h) => ({ day, level: 90, items: [{ g: 'fact-everest', k: 'fact', h, w: 0.2 }] });
  const sprintRound = (day, points) => ({ day, cat: 'mixed', dur: 60, points, correct: points, answered: points + 1 });
  const base = P({
    extras: {
      review: { levels: { 'werkzeuge-1': { last: day1, due: day2, interval: 2, right: 1, wrong: 0 } }, sessions: 2, finished: { day: day1, right: 8, total: 10 }, session: null },
      interview: { problems: { 'wz1-i1': { solved: false, firstTry: null, hints: 0, attempts: 0, steps: {}, date: null } } },
      market: { intro: { solved: { a: true } }, quote: { rounds: 5, best: 2, close: 1, streak: 1, bestStreak: 3 }, update: { rounds: 1, bestShare: 0.5, lastShare: 0.5 }, inventory: { runs: 1, best: 10, last: 10 } },
      calibration: { level: 90, round: null, rounds: [entry(day1, 1), entry(day1, 0)], older: {}, facts: { 'fact-everest': 2 } },
      sprint: { stages: { fractions: 2 }, stats: { fractions: { answered: 10, correct: 8, ms: 20000 } }, best: { 'mixed-60': { points: 10, correct: 10, answered: 11, day: day1 } },
        rounds: 2, recent: [sprintRound(day1, 9), sprintRound(day1, 10)], choice: { cat: 'mixed', dur: 60 } },
      sync: { hideFileNote: false },
      demo: { n: 1 }
    }
  });
  const local = P(plain(base));
  const remote = P(plain(base));
  const L = local.extras;
  const R = remote.extras;
  local.savedAt = 2000;
  remote.savedAt = 3000;
  // Mixed review: the level reviewed later counts as a whole; sessions add up.
  L.review.levels['werkzeuge-1'] = { last: day2, due: '2026-11-16', interval: 4, right: 2, wrong: 0 };
  R.review.levels['werkzeuge-1'] = { last: '2026-11-11', due: day2, interval: 1, right: 1, wrong: 1 };
  L.review.sessions = 3;
  R.review.sessions = 3;
  L.review.finished = { day: day2, right: 9, total: 10 };
  // Interview problems: solved and help on either side; a wrong first try stays; attempts add up.
  Object.assign(L.interview.problems['wz1-i1'], { solved: true, firstTry: true, attempts: 1, date: day1, steps: { 0: true } });
  Object.assign(R.interview.problems['wz1-i1'], { firstTry: false, hints: 2, viewed: true, attempts: 2, date: day2, steps: { 1: true } });
  R.interview.problems['wz1-i2'] = { solved: true, firstTry: true, hints: 0, attempts: 1, date: day2 };
  // Market game: counters add up, best values take the higher, intro tasks join.
  L.market.quote = { rounds: 7, best: 3, close: 2, streak: 0, bestStreak: 4 };
  R.market.quote = { rounds: 6, best: 2, close: 3, streak: 2, bestStreak: 3 };
  L.market.intro.solved.b = true;
  R.market.intro.solved.c = true;
  R.market.update = { rounds: 2, bestShare: 0.8, lastShare: 0.8 };
  L.market.inventory = { runs: 2, best: 15, last: 15 };
  R.market.inventory = { runs: 3, best: 12, last: 4 };
  // Calibration: the other side folded its oldest round into the counts; each added a round.
  L.calibration.rounds.push(entry(day2, 1));
  R.calibration.rounds = [entry(day1, 0), entry('2026-11-11', 1)];
  R.calibration.older = { 90: { n: 1, hits: 1, kinds: { fact: [1, 1] } } };
  L.calibration.facts['fact-everest'] = 3;
  R.calibration.facts['fact-everest'] = 4;
  // Number sprint: statistics add up, the best round wins, recent rounds join.
  L.sprint.stats.fractions = { answered: 15, correct: 12, ms: 30000 };
  R.sprint.stats.fractions = { answered: 12, correct: 9, ms: 25000 };
  L.sprint.best['mixed-60'] = { points: 12, correct: 12, answered: 12, day: day2 };
  R.sprint.best['mixed-60'] = { points: 11, correct: 11, answered: 12, day: '2026-11-11' };
  L.sprint.rounds = 3;
  R.sprint.rounds = 3;
  L.sprint.recent.push(sprintRound(day2, 12));
  R.sprint.recent.push(sprintRound('2026-11-11', 11));
  L.sprint.stages.fractions = 3;
  R.sprint.stages.fractions = 1;
  // The note of the copy opened as a file: hidden on either side stays hidden.
  L.sync.hideFileNote = true;
  // A feature without rules of its own: the copy saved last.
  L.demo = { n: 2 };
  R.demo = { n: 3 };

  const m = merge(base, local, remote).extras;
  assert.deepEqual(m.review.levels['werkzeuge-1'], L.review.levels['werkzeuge-1']);
  assert.equal(m.review.sessions, 4);
  assert.deepEqual(m.review.finished, L.review.finished);
  const p = m.interview.problems['wz1-i1'];
  assert.deepEqual([p.solved, p.firstTry, p.hints, p.viewed, p.attempts, p.date], [true, false, 2, true, 3, day2]);
  assert.deepEqual(p.steps, { 0: true, 1: true });
  assert.deepEqual(m.interview.problems['wz1-i2'], R.interview.problems['wz1-i2']);
  assert.deepEqual(m.market.quote, { rounds: 8, best: 3, close: 4, streak: 2, bestStreak: 4 });
  assert.deepEqual(m.market.intro.solved, { a: true, b: true, c: true });
  assert.deepEqual(m.market.update, R.market.update);
  assert.deepEqual(m.market.inventory, { runs: 4, best: 15, last: 4 });
  assert.deepEqual(m.calibration.rounds, [entry(day1, 0), entry('2026-11-11', 1), entry(day2, 1)], 'the folded round is not counted twice');
  assert.deepEqual(m.calibration.older, R.calibration.older);
  assert.equal(m.calibration.facts['fact-everest'], 5);
  assert.deepEqual(m.sprint.stats.fractions, { answered: 17, correct: 13, ms: 35000 });
  assert.deepEqual(m.sprint.best['mixed-60'], L.sprint.best['mixed-60']);
  assert.equal(m.sprint.rounds, 4);
  assert.deepEqual(m.sprint.recent.map((x) => x.points), [9, 10, 11, 12]);
  assert.equal(m.sprint.stages.fractions, 1, 'a setting: the copy saved last');
  assert.equal(m.sync.hideFileNote, true);
  assert.deepEqual(m.demo, { n: 3 });
  // A feature record only one side has is kept.
  const only = merge(null, P({ extras: { market: L.market } }), P({ extras: { sprint: R.sprint } })).extras;
  assert.deepEqual(only.market, L.market);
  assert.deepEqual(only.sprint, R.sprint);
});

test('merge: theme and language belong to this browser; equal copies and one-sided changes come through unchanged', () => {
  const base = P({ cards: { a: card({ 0: true }) }, theme: 'dark', lang: 'de' });
  const local = Object.assign(P(plain(base)), { theme: 'light', lang: 'en', savedAt: 2000 });
  const remote = Object.assign(P(plain(base)), { cards: { a: card({ 0: true, 1: true }) }, theme: 'dark', lang: 'de', savedAt: 3000 });
  const m = merge(base, local, remote);
  assert.equal(m.theme, 'light');
  assert.equal(m.lang, 'en');
  assert.deepEqual(m.cards, remote.cards);
  assert.ok(SL.sync.sameProgress(merge(null, remote, remote), remote));
  assert.ok(SL.sync.sameProgress(merge(base, local, base), local));
  assert.ok(SL.sync.sameProgress(Object.assign(merge(base, base, remote), { theme: 'dark', lang: 'de' }), remote));
  // Progress stored before the upgrade (no epoch, no extras) merges like any other.
  const old = { version: 1, lessons: {}, cards: { a: card({ 2: true }) }, levels: {}, activity: {} };
  assert.deepEqual(merge(null, old, remote).cards.a.done, { 0: true, 1: true, 2: true });
});

// ---------- The store ----------

test('store: a save marks its time and tells the listeners; reset, import and restore start a new epoch', (t) => {
  const X = loadApp('en', { stored: { theme: 'dark', cards: { a: card({ 0: true }) } } });
  const seen = [];
  X.store.onSave((s) => seen.push(s.savedAt));
  X.store.onSave(() => { throw new Error('a broken listener'); });
  const errors = [];
  const original = console.error;
  console.error = (e) => errors.push(e);
  t.after(() => { console.error = original; });
  X.store.save();
  assert.equal(seen.length, 1);
  assert.ok(seen[0] > 0 && seen[0] === X.store.state.savedAt);
  assert.equal(errors.length, 1, 'a listener that throws does not stop the save');
  assert.equal(JSON.parse(X.testStorage.getItem(STORE_KEY)).savedAt, seen[0]);

  const exported = X.store.exportText();
  X.store.resetAll();
  const e1 = X.store.state.epoch;
  assert.ok(e1);
  assert.equal(X.store.state.theme, 'dark');
  X.store.importText(exported);
  assert.ok(X.store.state.epoch && X.store.state.epoch !== e1, 'an import starts its own epoch');
  assert.deepEqual(plain(X.store.state.cards), { a: card({ 0: true }) });
  const e2 = X.store.state.epoch;
  X.store.state.lang = 'en';
  X.store.restore(Object.assign(JSON.parse(exported), { theme: 'light', lang: 'de', cards: {} }));
  assert.notEqual(X.store.state.epoch, e2);
  assert.deepEqual(plain(X.store.state.cards), {});
  assert.equal(X.store.state.theme, 'dark', 'a restored backup keeps this browser\'s theme and language');
  assert.equal(X.store.state.lang, 'en');
  assert.throws(() => X.store.restore({ version: 2 }), /backup/);
});

test('store: a merged progress is taken over in place, so open views keep their records; another epoch replaces it', () => {
  const X = loadApp('de', { stored: { cards: { a: card({ 0: true }) } } });
  const rec = X.store.cardLesson('a');
  const next = plain(X.store.state);
  next.cards.a.done[1] = true;
  next.cards.b = card({ 0: true });
  next.activity = { '2026-11-10': 1 };
  assert.equal(X.store.replace(next), false);
  assert.equal(X.store.cardLesson('a'), rec, 'the same record');
  assert.deepEqual(plain(rec.done), { 0: true, 1: true });
  assert.ok(X.store.state.cards.b);
  assert.deepEqual(JSON.parse(X.testStorage.getItem(STORE_KEY)).activity, { '2026-11-10': 1 }, 'stored in this browser');
  const other = Object.assign(plain(next), { epoch: 'other', cards: {} });
  assert.equal(X.store.replace(other), true);
  assert.deepEqual(plain(X.store.state.cards), {});
});

test('store: the file as last seen is kept with the progress and written with every save', () => {
  const X = loadApp('de');
  assert.equal(X.store.fileBase(), null);
  X.store.save();
  assert.equal(X.testStorage.getItem(STORE_KEY + '.file'), null, 'without the helper nothing besides the progress is stored');
  X.store.setFileBase('0123456789abcdef', P({ cards: { a: card({ 0: true }) } }));
  assert.equal(X.store.fileBase().rev, '0123456789abcdef');
  assert.deepEqual(plain(X.store.fileBase().state.cards), { a: card({ 0: true }) });
  X.testStorage.setItem(STORE_KEY + '.file', 'stale');
  X.store.save();
  assert.equal(JSON.parse(X.testStorage.getItem(STORE_KEY + '.file')).rev, '0123456789abcdef', 'written again with the progress');
});

// ---------- features/sync.js ----------

test('sync: the base of a merge is the version this browser saw, only if the file descends from it', () => {
  const saved = { rev: 'aaaaaaaaaaaaaaaa', state: P() };
  assert.equal(SL.sync.baseFor(saved, { rev: 'aaaaaaaaaaaaaaaa', lineage: [] }), saved.state);
  assert.equal(SL.sync.baseFor(saved, { rev: 'cccccccccccccccc', lineage: ['bbbbbbbbbbbbbbbb', 'aaaaaaaaaaaaaaaa'] }), saved.state);
  assert.equal(SL.sync.baseFor(saved, { rev: 'cccccccccccccccc', lineage: ['bbbbbbbbbbbbbbbb'] }), null);
  assert.equal(SL.sync.baseFor(null, { rev: 'a' }), null);
  assert.equal(SL.sync.baseFor(saved, null), null);
});

test('sync: reconcile says what to keep and whether the file must be written', () => {
  const local = P({ cards: { a: card({ 0: true }) }, theme: 'dark', savedAt: 2000 });
  // No file yet, or a damaged one: this browser's progress goes into it.
  assert.deepEqual(plain(SL.sync.reconcile(local, { rev: null, state: null }, null)).write, true);
  const damaged = plain(SL.sync.reconcile(local, { rev: 'dddddddddddddddd', state: null, damaged: true }, null));
  assert.deepEqual([damaged.changed, damaged.write], [false, true]);
  // The same progress (another theme, another save time): nothing to do.
  const same = plain(SL.sync.reconcile(local, { rev: 'r', state: Object.assign(plain(local), { theme: 'light', savedAt: 1 }), lineage: [] }, null));
  assert.deepEqual([same.changed, same.write], [false, false]);
  // The file has more: taken in, nothing to write back.
  const more = Object.assign(plain(local), { cards: { a: card({ 0: true, 1: true }) }, savedAt: 3000 });
  const ahead = plain(SL.sync.reconcile(local, { rev: 'r2', state: more, lineage: ['r1'] }, { rev: 'r1', state: local }));
  assert.deepEqual([ahead.changed, ahead.write], [true, false]);
  assert.deepEqual(ahead.state.cards, more.cards);
  // Both have something: both change.
  const mine = Object.assign(plain(local), { cards: { a: card({ 0: true }), b: card({ 0: true }) } });
  const both = plain(SL.sync.reconcile(mine, { rev: 'r2', state: more, lineage: ['r1'] }, { rev: 'r1', state: local }));
  assert.deepEqual([both.changed, both.write], [true, true]);
  assert.deepEqual(Object.keys(both.state.cards).sort(), ['a', 'b']);
  // Progress carried over joins as well.
  const carried = P({ cards: { c: card({ 0: true }) }, epoch: 'file-copy', resetAt: 5 });
  const withCarry = plain(SL.sync.reconcile(local, { rev: 'r', state: local, lineage: [] }, null, carried));
  assert.deepEqual([withCarry.changed, withCarry.write, withCarry.carryLeftOut], [true, true, false]);
  assert.deepEqual(Object.keys(withCarry.state.cards).sort(), ['a', 'c']);
  assert.equal(withCarry.state.epoch, null);
  // Carried progress saved before the last reset here is left out, and the app can say so.
  const resetHere = P({ epoch: 'e2', resetAt: 5000, savedAt: 6000 });
  const left = plain(SL.sync.reconcile(resetHere, { rev: 'r', state: resetHere, lineage: [] }, null, P({ cards: { c: card({ 0: true }) }, savedAt: 4000 })));
  assert.deepEqual([left.changed, left.write, left.carryLeftOut], [false, false, true]);
  assert.deepEqual(left.state.cards, {});
  // Without the helper (no file) the carried progress joins this browser's in the same way.
  const noFile = plain(SL.sync.reconcile(local, null, null, carried));
  assert.deepEqual(Object.keys(noFile.state.cards).sort(), ['a', 'c']);
  assert.equal(noFile.carryLeftOut, false);
});

test('sync: progress carried in an address comes back as it went; anything else is refused', async () => {
  const state = P({ cards: { a: card({ 0: true }, { 0: true }) }, extras: { review: { sessions: 1, note: 'Grüße & 50 % / #?' } } });
  const text = await SL.sync.packCarry(state);
  assert.ok(/^[jz]/.test(text));
  assert.ok(!/[#\s&]/.test(text), 'safe in a URL fragment');
  assert.deepEqual(plain(await SL.sync.unpackCarry(text)), state);
  for (const bad of ['', 'x123', 'j%7B', 'j' + encodeURIComponent('{"version":2}'), 'j' + encodeURIComponent('[1]'), 'z!!!']) {
    assert.equal(await SL.sync.unpackCarry(bad), null, bad);
  }
});

test('sync: what counts as progress to carry, and how a folder is named in the footer', () => {
  assert.equal(SL.sync.hasProgress(P()), false);
  assert.equal(SL.sync.hasProgress(P({ extras: { sync: { hideFileNote: true } } })), false);
  assert.equal(SL.sync.hasProgress(P({ activity: { '2026-11-10': 1 } })), true);
  assert.equal(SL.sync.hasProgress(P({ cards: { a: card({ 0: true }) } })), true);
  assert.equal(SL.sync.hasProgress(P({ levels: { 'werkzeuge-1': level({ practiceSolved: 1 }) } })), true);
  assert.equal(SL.sync.hasProgress(P({ checklist: { c1: true } })), true);
  // Only drawn, never used: the home page's empty records of the five-phase lessons and a tool's fresh object do not count.
  const X = loadApp('en');
  Object.keys(X.lessons).forEach((id) => X.store.lesson(id));
  X.store.level('werkzeuge-1');
  X.store.cardLesson('wz1-funktionen');
  X.store.extra('market', () => ({ intro: { solved: {} }, quote: { rounds: 0, best: 0, close: 0, streak: 0, bestStreak: 0 } }));
  assert.equal(X.sync.hasProgress(plain(X.store.state)), false);
  X.store.lesson('poisson-zaehlen').prediction = 3;
  assert.equal(X.sync.hasProgress(plain(X.store.state)), true);
  assert.equal(SL.sync.shortFolder('C:\\Users\\Name\\OneDrive\\Stochastic Learning'), 'OneDrive › Stochastic Learning');
  assert.equal(SL.sync.shortFolder('/home/name/Documents/Stochastic Learning/'), 'Documents › Stochastic Learning');
});

// ---------- Without the helper ----------

test('without the helper: progress lives in this browser as before – save, export, import and reset', () => {
  for (const lang of ['de', 'en']) {
    const old = { cards: { a: card({ 0: true }, { 0: true }) }, levels: { 'werkzeuge-1': level({ testPassed: true }) }, activity: { '2026-11-10': 2 } };
    const X = loadApp(lang, { stored: old });
    assert.deepEqual(Object.keys(X.loadFailures), [], lang);
    assert.equal(X.sync.mode, 'pending', 'nothing starts while the scripts load');
    assert.ok(X.routeFor('fortschritt'));
    // Stored before the upgrade: read as it is.
    assert.deepEqual(plain(X.store.state.cards), old.cards);
    assert.equal(X.store.state.epoch, null);
    X.store.cardLesson('b').done[0] = true;
    X.store.logActivity();
    const stored = JSON.parse(X.testStorage.getItem(STORE_KEY));
    assert.ok(stored.cards.b.done[0]);
    assert.equal(stored.lang, lang);
    const text = X.store.exportText();
    const Y = loadApp(lang);
    Y.store.importText(text);
    assert.deepEqual(plain(Y.store.state.cards), plain(X.store.state.cards));
    assert.deepEqual(plain(Y.store.state.levels), old.levels);
    assert.throws(() => Y.store.importText('{"version":1}'), lang === 'en' ? /Not a valid progress file/ : /Keine gültige Fortschrittsdatei/);
    Y.store.resetAll();
    assert.deepEqual(plain(Y.store.state.cards), {});
    assert.equal(Y.store.state.lang, lang);
    assert.equal(Y.testStorage.getItem(STORE_KEY + '.file'), null);
  }
});

test('progress page and note: English texts are English', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'features', 'sync.js'), 'utf8');
  const english = [];
  // Every L('…', '…') pair of the file: the second string is the English one.
  for (const m of src.matchAll(/L\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\s*,\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g)) {
    english.push(m[2].slice(1, -1));
  }
  assert.ok(english.length > 40, english.length + ' pairs found');
  assertEnglish(english, 'features/sync.js');
});

// ---------- The helper, live on a free port ----------

const HELPER = path.join(__dirname, '..', '..', 'helper', 'tutor-helper.js');
const PROJECT = path.join(__dirname, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-progress-test-'));
const CONFIG = path.join(tmp, 'config.json');
const HOME = path.join(tmp, 'Documents', 'Stochastic Learning');
const OTHER = path.join(tmp, 'OneDrive', 'Stochastic Learning');
let helper = null; // the helper process, from its spawn until it is stopped
let port = 0;
let launch = null; // the latest start of the helper, finished or not
let firstStart = null; // the start shared by the helper tests

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

// The helper is started by the first test that needs it, never by a top-level before(): that hook runs as soon as
// the file is loaded, also when --test-name-pattern leaves no test of this file to run, and the after() hook of
// such a run could finish before the helper was up. That left the helper running and the test runner waiting.
function useHelper() {
  firstStart = firstStart || startHelper();
  return firstStart;
}

function startHelper() {
  launch = launchHelper();
  return launch;
}

const alive = (child) => child.exitCode === null && child.signalCode === null;

async function launchHelper() {
  port = port || await freePort();
  const child = spawn(process.execPath, [HELPER], {
    env: Object.assign({}, process.env, { TUTOR_PORT: String(port), TUTOR_CONFIG: CONFIG, TUTOR_PROGRESS_DIR: HOME }),
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  helper = child;
  // Both outputs are always read, so the helper never waits on a full pipe; they explain a helper that fails.
  let out = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (d) => { out += d; });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('the helper did not start: ' + out)), 15000);
      child.stdout.on('data', (d) => {
        out += d;
        if (out.includes('Keep this window open')) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.once('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.once('exit', (code, signal) => {
        clearTimeout(timer);
        reject(new Error('the helper stopped (' + (signal || code) + '): ' + out));
      });
    });
  } catch (err) {
    if (helper === child) helper = null;
    await stopChild(child);
    throw err;
  }
  // From here on the helper alone does not keep this test process alive; stopChild holds it again while it waits.
  child.unref();
  child.stdout.unref();
  child.stderr.unref();
}

function stopHelper() {
  const child = helper;
  helper = null;
  return stopChild(child);
}

// Stops a helper and waits until it has exited. If it has not exited five seconds after kill(), its whole process
// tree is killed (taskkill /T /F on Windows, SIGKILL elsewhere); five seconds later it is let go in any case.
async function stopChild(child) {
  if (!child) return;
  if (alive(child)) {
    child.ref();
    const exited = new Promise((resolve) => child.once('exit', resolve));
    const exitWithin = (ms) => {
      let timer;
      const late = new Promise((resolve) => { timer = setTimeout(resolve, ms, false); });
      return Promise.race([exited.then(() => true), late]).finally(() => clearTimeout(timer));
    };
    child.kill();
    if (!(await exitWithin(5000)) && alive(child)) {
      if (process.platform === 'win32') {
        const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
        spawnSync(taskkill, ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 10000 });
      } else {
        child.kill('SIGKILL');
      }
      await exitWithin(5000);
    }
  }
  child.unref();
  child.stdout.destroy();
  child.stderr.destroy();
}

// Should this process end without the after() hook (it is stopped from outside), the helper ends with it.
process.on('exit', () => {
  if (helper && alive(helper)) helper.kill();
});

// A request as the app would send it; headers may be changed or removed (undefined).
function ask(method, urlPath, body, headers) {
  const base = { Host: 'localhost:' + port, Origin: 'http://localhost:' + port, 'Content-Type': 'application/json' };
  const all = Object.assign({}, base, headers);
  Object.keys(all).forEach((k) => { if (all[k] === undefined) delete all[k]; });
  if (method === 'GET') delete all['Content-Type'];
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers: all }, (res) => {
      let data = '';
      res.on('data', (d) => { data += d; });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (e) {
          // Static files.
        }
        resolve({ status: res.statusCode, json, data, headers: res.headers });
      });
    });
    req.on('error', reject);
    req.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body));
  });
}

const progressFile = (folder) => path.join(folder, 'progress.json');
const readProgress = (folder) => JSON.parse(fs.readFileSync(progressFile(folder), 'utf8'));
const backupsOf = (folder) => (fs.existsSync(path.join(folder, 'backups')) ? fs.readdirSync(path.join(folder, 'backups')).sort() : []);
const save = (state, base) => ask('POST', '/api/progress', { base, state });

// Only the progress file and its backups are ever written into a progress folder.
function assertOnlyProgress(folder) {
  assert.deepEqual(fs.readdirSync(folder).sort(), ['backups', 'progress.json'].filter((n) => n !== 'backups' || fs.existsSync(path.join(folder, n))));
  backupsOf(folder).forEach((n) => assert.ok(/^(day-\d{4}-\d{2}-\d{2}|save-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})\.json$/.test(n), n));
}

after(async () => {
  // A start still under way (a test cancelled while it waited) ends first, then nothing of the helper is left.
  if (launch) await launch.catch(() => {});
  await stopHelper();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('helper: only the app it serves may read or write the progress', async () => {
  await useHelper();
  const progress = P({ cards: { a: card({ 0: true }) } });
  const refused = [
    ['GET', '/api/progress', undefined, { Host: 'evil.example:' + port }, 403],
    ['GET', '/api/progress', undefined, { Host: 'localhost:9' }, 403],
    ['GET', '/api/progress', undefined, { Origin: 'https://evil.example' }, 403],
    ['GET', '/api/progress', undefined, { Origin: 'null' }, 403],
    ['GET', '/api/progress/backups', undefined, { Origin: 'file://' }, 403],
    ['POST', '/api/progress', { base: null, state: progress }, { Origin: undefined }, 403],
    ['POST', '/api/progress', { base: null, state: progress }, { Origin: 'http://localhost:' + port + '.evil.example' }, 403],
    ['POST', '/api/progress', { base: null, state: progress }, { 'Content-Type': 'text/plain' }, 415],
    ['POST', '/api/progress/folder', { folder: tmp }, { Origin: 'null' }, 403],
    ['POST', '/api/progress', '{not json', {}, 400],
    ['POST', '/api/progress', { base: null, state: { version: 2, lessons: {} } }, {}, 400],
    ['POST', '/api/progress', { base: '../x', state: progress }, {}, 400],
    ['POST', '/api/progress', { state: progress }, {}, 400],
    ['GET', '/api/progress/backups/..%2Fprogress', undefined, {}, 404],
    ['GET', '/api/progress/elsewhere', undefined, {}, 404],
    ['DELETE', '/api/progress', undefined, {}, 404]
  ];
  for (const [method, url, body, headers, status] of refused) {
    const r = await ask(method, url, body, headers);
    assert.equal(r.status, status, method + ' ' + url + ' ' + JSON.stringify(headers) + ' → ' + r.status + ' ' + r.data);
  }
  assert.ok(!fs.existsSync(HOME), 'nothing was written');
  // Reading without an Origin header (a same-origin GET) is the app itself.
  const r = await ask('GET', '/api/progress', undefined, { Origin: undefined });
  assert.equal(r.status, 200);
  assert.equal(path.resolve(r.json.folder), path.resolve(HOME));
  assert.equal(r.json.rev, null);
  assert.equal(r.json.state, null);
  assert.equal(r.json.custom, false);
});

test('helper: a save names the version it is based on; older progress never overwrites newer', async () => {
  await useHelper();
  const s1 = P({ cards: { a: card({ 0: true }) }, savedAt: 1 });
  const first = await save(s1, null);
  assert.equal(first.status, 200, first.data);
  assert.ok(/^[0-9a-f]{16}$/.test(first.json.rev));
  const stored = readProgress(HOME);
  assert.deepEqual(stored.lineage, []);
  delete stored.lineage;
  assert.deepEqual(stored, s1);
  // A second "first" save finds the file there: refused, with the file to merge.
  const again = await save(P({ savedAt: 2 }), null);
  assert.equal(again.status, 200, 'a normal outcome, not an error in the console of the browser');
  assert.equal(again.json.ok, false);
  assert.equal(again.json.conflict, true);
  assert.equal(again.json.rev, first.json.rev);
  assert.deepEqual(again.json.state, s1);
  const s2 = P({ cards: { a: card({ 0: true, 1: true }) }, savedAt: 3 });
  const second = await save(s2, first.json.rev);
  assert.equal(second.status, 200);
  // An old tab still at the first version is refused; the file stays as it is.
  const stale = await save(P({ savedAt: 4 }), first.json.rev);
  assert.equal(stale.json.conflict, true);
  assert.equal(stale.json.rev, second.json.rev);
  assert.deepEqual(stale.json.lineage, [first.json.rev]);
  assert.deepEqual(readProgress(HOME).cards, s2.cards);
  const info = await ask('GET', '/api/progress');
  assert.equal(info.json.rev, second.json.rev);
  assert.deepEqual(info.json.lineage, [first.json.rev]);
  assert.equal(info.json.state.lineage, undefined, 'the lineage belongs to the file, not to the progress');
  assertOnlyProgress(HOME);
});

test('helper: the file is replaced in one step – a reader never sees half of it', async () => {
  await useHelper();
  let rev = (await ask('GET', '/api/progress')).json.rev;
  let reads = 0;
  let running = true;
  const problems = [];
  // Another process reads the file over and over while the helper writes it.
  const reader = (async () => {
    while (running) {
      try {
        JSON.parse(fs.readFileSync(progressFile(HOME), 'utf8'));
        reads += 1;
      } catch (err) {
        if (!['ENOENT', 'EPERM', 'EBUSY', 'EACCES'].includes(err.code)) problems.push(err.message);
      }
      await new Promise((resolve) => setImmediate(resolve));
    }
  })();
  const big = {};
  for (let i = 0; i < 400; i += 1) big['lesson-' + i] = card({ 0: true, 1: true, 2: true }, { 0: true });
  for (let i = 0; i < 25; i += 1) {
    const r = await save(P({ cards: big, activity: { ['2026-11-' + String(10 + (i % 9))]: i }, savedAt: 10 + i }), rev);
    assert.equal(r.status, 200);
    rev = r.json.rev;
  }
  running = false;
  await reader;
  assert.deepEqual(problems, []);
  assert.ok(reads > 10, reads + ' reads');
  assert.equal(readProgress(HOME).lineage.length, 26);
  assertOnlyProgress(HOME);
});

test('helper: backups – the last version of each earlier day (14) and versions in between (10, ten minutes apart, always before a reset)', async () => {
  await useHelper();
  const H = require(HELPER);
  const day = 24 * 3600 * 1000;
  let rev = (await ask('GET', '/api/progress')).json.rev;
  const saveAt = async (mtime, state) => {
    fs.utimesSync(progressFile(HOME), mtime / 1000, mtime / 1000);
    rev = (await ask('GET', '/api/progress')).json.rev;
    const r = await save(state || P({ activity: { ['2026-' + mtime]: 1 }, savedAt: mtime }), rev);
    assert.equal(r.status, 200, r.data);
    rev = r.json.rev;
  };
  const saves = () => backupsOf(HOME).filter((n) => n.startsWith('save-'));
  const dropSaves = () => saves().forEach((n) => fs.rmSync(path.join(HOME, 'backups', n)));
  fs.rmSync(path.join(HOME, 'backups'), { recursive: true, force: true });
  // Noon of an earlier day, so that a change of daylight saving time never puts two of them on one day.
  const today = new Date();
  const noon = (k) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - k, 12).getTime();
  // Twenty days, one save each: a day's backup for every earlier day, the newest 14 kept.
  for (let k = 20; k >= 1; k -= 1) await saveAt(noon(k));
  const days = backupsOf(HOME).filter((n) => n.startsWith('day-'));
  assert.equal(days.length, H.KEEP_DAYS);
  const stamp = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  assert.equal(days[days.length - 1], 'day-' + stamp(noon(1)) + '.json');
  assert.equal(days[0], 'day-' + stamp(noon(14)) + '.json');
  // Saves within ten minutes keep no version in between.
  dropSaves();
  await saveAt(Date.now() - 60 * 1000);
  await saveAt(Date.now() - 30 * 1000);
  assert.equal(saves().length, 1);
  // An import, a reset or a restore (another epoch) always leaves the version it replaces.
  const latest = () => saves().pop();
  const replacedAt = Date.now() - 5 * 1000;
  await saveAt(replacedAt, P({ epoch: 'reset-1', resetAt: Date.now(), savedAt: Date.now() }));
  const d = new Date(replacedAt);
  const p2 = (n) => String(n).padStart(2, '0');
  assert.equal(latest(), 'save-' + stamp(replacedAt) + '_' + p2(d.getHours()) + '-' + p2(d.getMinutes()) + '-' + p2(d.getSeconds()) + '.json');
  assert.equal(saves().length, 2);
  // Versions ten minutes apart are kept, the newest 10.
  dropSaves();
  for (let k = 0; k < 12; k += 1) await saveAt(noon(30) + k * 11 * 60 * 1000);
  assert.equal(saves().length, H.KEEP_SAVES);
  assert.equal(saves()[0], 'save-' + stamp(noon(30)) + '_' + p2(new Date(noon(30)).getHours() + 0) + '-22-00.json', 'the two oldest are gone');
  assertOnlyProgress(HOME);

  // The list for the app, with a summary of each, and one backup to restore.
  const list = await ask('GET', '/api/progress/backups');
  assert.equal(list.status, 200);
  assert.equal(list.json.backups.length, H.KEEP_DAYS + H.KEEP_SAVES);
  const times = list.json.backups.map((b) => b.time);
  assert.deepEqual(times, times.slice().sort((a, b) => b - a), 'newest first');
  const one = list.json.backups.find((b) => b.kind === 'day');
  assert.deepEqual(Object.keys(one.summary).sort(), ['days', 'lessons', 'savedAt']);
  const got = await ask('GET', '/api/progress/backups/' + one.id);
  assert.equal(got.status, 200);
  assert.equal(got.json.state.version, 1);
  assert.equal(got.json.state.lineage, undefined);
  assert.equal((await ask('GET', '/api/progress/backups/day-1999-01-01')).status, 404);
});

test('helper: a damaged file is kept as a backup before it is replaced', async () => {
  await useHelper();
  fs.writeFileSync(progressFile(HOME), '{"version": 1, "lessons": {');
  const info = await ask('GET', '/api/progress');
  assert.equal(info.status, 200);
  assert.equal(info.json.damaged, true);
  assert.equal(info.json.state, null);
  const count = backupsOf(HOME).length;
  const r = await save(P({ savedAt: 5 }), info.json.rev);
  assert.equal(r.status, 200);
  const newest = backupsOf(HOME).filter((n) => n.startsWith('save-')).pop();
  assert.equal(fs.readFileSync(path.join(HOME, 'backups', newest), 'utf8'), '{"version": 1, "lessons": {');
  assert.ok(backupsOf(HOME).length <= count + 1);
});

test('helper: the folder can be changed, is remembered in the config file, and the old file stays', async () => {
  await useHelper();
  const oldText = fs.readFileSync(progressFile(HOME), 'utf8');
  const file = path.join(tmp, 'a-file.txt');
  fs.writeFileSync(file, 'x');
  const wrong = [
    [{ folder: 'relative/folder' }, 'relative'],
    [{ folder: '' }, 'relative'],
    [{ folder: path.join(PROJECT, 'app') }, 'inside'],
    [{ folder: PROJECT }, 'inside'],
    // The project under another name: nothing is created there.
    ...(process.platform === 'win32' ? [[{ folder: '\\\\?\\' + path.join(PROJECT, 'app', 'sl-test-never') }, 'inside']] : []),
    [{ folder: file }, 'not-folder'],
    [{}, 'relative'],
    [[], null]
  ];
  for (const [body, code] of wrong) {
    const r = await ask('POST', '/api/progress/folder', body);
    // A folder that cannot be used is a normal outcome (200, ok: false); a request that is no request is an error.
    assert.equal(r.status, code ? 200 : 400, JSON.stringify(body));
    assert.equal(r.json.ok, false);
    if (code) assert.equal(r.json.code, code, JSON.stringify(body));
  }
  assert.ok(!fs.existsSync(CONFIG), 'no config written for a refused folder');
  const moved = await ask('POST', '/api/progress/folder', { folder: '"' + OTHER + '"' });
  assert.equal(moved.status, 200, moved.data);
  assert.equal(path.resolve(moved.json.folder), path.resolve(OTHER));
  assert.equal(moved.json.custom, true);
  assert.equal(moved.json.state, null, 'nothing there yet');
  assert.equal(path.resolve(JSON.parse(fs.readFileSync(CONFIG, 'utf8')).progressFolder), path.resolve(OTHER));
  const r = await save(P({ cards: { z: card({ 0: true }) }, savedAt: 9 }), null);
  assert.equal(r.status, 200);
  assert.deepEqual(readProgress(OTHER).cards, { z: card({ 0: true }) });
  assert.equal(fs.readFileSync(progressFile(HOME), 'utf8'), oldText, 'the file in the old folder is left as it was');
  // A helper started later remembers the folder.
  await stopHelper();
  await startHelper();
  const info = await ask('GET', '/api/progress');
  assert.equal(path.resolve(info.json.folder), path.resolve(OTHER));
  assert.equal(info.json.rev, r.json.rev);
  // A file the helper cannot read (here a folder in its place) is an error with its code, which the app shows;
  // a folder with such a file is not taken.
  const broken = path.join(tmp, 'Broken');
  fs.mkdirSync(path.join(broken, 'progress.json'), { recursive: true });
  const refusedFolder = await ask('POST', '/api/progress/folder', { folder: broken });
  assert.deepEqual([refusedFolder.status, refusedFolder.json.code], [500, 'EISDIR']);
  assert.equal(path.resolve(JSON.parse(fs.readFileSync(CONFIG, 'utf8')).progressFolder), path.resolve(OTHER));
  fs.writeFileSync(CONFIG, JSON.stringify({ progressFolder: broken }));
  const unreadable = await ask('GET', '/api/progress');
  assert.deepEqual([unreadable.status, unreadable.json.code], [500, 'EISDIR']);
  // Back to the default folder.
  const back = await ask('POST', '/api/progress/folder', { folder: null });
  assert.equal(back.status, 200);
  assert.equal(path.resolve(back.json.folder), path.resolve(HOME));
  assert.equal(back.json.custom, false);
  assert.equal(JSON.parse(fs.readFileSync(CONFIG, 'utf8')).progressFolder, undefined);
  assertOnlyProgress(HOME);
  assertOnlyProgress(OTHER);
  // The app is still served, and only to its own host; its pages say that this server keeps the progress file.
  const page = await ask('GET', '/app/index.html');
  assert.equal(page.status, 200);
  assert.equal(page.headers['x-tutor-helper'], '1');
  assert.equal((await ask('HEAD', '/app/', undefined, { Origin: undefined })).headers['x-tutor-helper'], '1');
  assert.equal((await ask('GET', '/app/index.html', undefined, { Host: 'evil.example' })).status, 403);
});
