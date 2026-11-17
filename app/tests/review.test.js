/* Mixed review and mastery map: scheduling, the choice of levels and generators, sessions, mastery levels and stored data. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, assertEnglish, STORE_KEY } = require('./helpers.js');

const plain = (x) => JSON.parse(JSON.stringify(x));
const DAY = '2026-11-11';

// The levels of the new area are written one by one, and the interview page may or may not be there. A test
// that needs a fixed state leaves these files out (loadApp's skip) and registers what it needs itself; every
// other expectation is derived from the course as it stands.
const NEW_AREA_FILES = (file) => /^content\/maerkte-\d+\.js$/.test(file);
const INTERVIEW_PAGE = (file) => file === 'features/interview.js';
const allLevels = (SL) => SL.areas.reduce((all, a) => all.concat(a.levels), []);
const builtCount = (SL) => allLevels(SL).filter((l) => SL.levelBuilt(l)).length;

const REF = loadApp('de');
const lessonsOf = (levelId) => Array.from(REF.levelById(levelId).lessons);

// Stored card-lesson records: every lesson of the level completed, or only the first `count`.
function completed(levelId, count) {
  const cards = {};
  lessonsOf(levelId).slice(0, count === undefined ? undefined : count).forEach((id) => {
    cards[id] = { done: { 0: true, 1: true }, first: { 0: true }, help: {}, reviewed: {}, completed: true, started: true };
  });
  return cards;
}

// A lesson with some cards done but not completed.
function begun(levelId) {
  const cards = {};
  cards[lessonsOf(levelId)[0]] = { done: { 0: true }, first: {}, help: {}, reviewed: {}, completed: false, started: true };
  return cards;
}

const passed = (best) => ({ testPassed: true, testBest: best || 9, practiceSolved: 0, practiceStage: 1 });
const reviewRecord = (last, interval, due, right, wrong) => ({ last, interval, due, right: right || 0, wrong: wrong || 0 });

// ---------- Days and scheduling ----------

test('review: day arithmetic works across months, years and leap days', () => {
  const R = REF.review;
  assert.equal(R.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(R.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(R.addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(R.addDays('2026-11-11', 32), '2026-12-13');
  assert.equal(R.daysBetween('2026-03-28', '2026-03-30'), 2);   // across the change to summer time
  assert.equal(R.daysBetween('2026-11-11', '2026-11-10'), -1);
  assert.ok(Number.isNaN(R.dayNumber('2026-02-30')));
  assert.ok(Number.isNaN(R.dayNumber('11.11.2026')));
  assert.ok(Number.isNaN(R.dayNumber(null)));
});

test('review: a right first attempt doubles the interval up to 32 days, a wrong one resets it to 1', () => {
  const R = REF.review;
  assert.deepEqual(Array.from(R.INTERVALS), [1, 2, 4, 8, 16, 32]);
  assert.equal(R.nextInterval(1, true), 2);
  assert.equal(R.nextInterval(2, true), 4);
  assert.equal(R.nextInterval(4, true), 8);
  assert.equal(R.nextInterval(8, true), 16);
  assert.equal(R.nextInterval(16, true), 32);
  assert.equal(R.nextInterval(32, true), 32);
  for (const i of R.INTERVALS) assert.equal(R.nextInterval(i, false), 1);
});

test('review: due means never reviewed, due today or overdue', () => {
  const R = REF.review;
  assert.equal(R.isDue(null, DAY), true);
  assert.equal(R.isDue(R.cleanRecord(reviewRecord('2026-11-09', 2, '2026-11-11')), DAY), true);
  assert.equal(R.isDue(R.cleanRecord(reviewRecord('2026-11-01', 4, '2026-11-05')), DAY), true);
  assert.equal(R.isDue(R.cleanRecord(reviewRecord('2026-11-10', 2, '2026-11-12')), DAY), false);
});

test('review: applyAttempt moves the record on and leaves its input alone', () => {
  const R = REF.review;
  // Never reviewed: due at once.
  assert.deepEqual(plain(R.applyAttempt(null, true, DAY)), { last: DAY, due: '2026-11-13', interval: 2, right: 1, wrong: 0 });
  assert.deepEqual(plain(R.applyAttempt(null, false, DAY)), { last: DAY, due: '2026-11-12', interval: 1, right: 0, wrong: 1 });
  // Due: right doubles, wrong resets.
  const due = reviewRecord('2026-11-07', 4, '2026-11-11', 2, 0);
  const copy = plain(due);
  assert.deepEqual(plain(R.applyAttempt(due, true, DAY)), { last: DAY, due: '2026-11-19', interval: 8, right: 3, wrong: 0 });
  assert.deepEqual(plain(R.applyAttempt(due, false, DAY)), { last: DAY, due: '2026-11-12', interval: 1, right: 2, wrong: 1 });
  assert.deepEqual(plain(due), copy);
  // Overdue counts like due.
  assert.equal(R.applyAttempt(reviewRecord('2026-10-01', 16, '2026-10-17'), true, DAY).interval, 32);
  assert.equal(R.applyAttempt(reviewRecord('2026-10-01', 32, '2026-11-02'), true, DAY).interval, 32);
  assert.equal(R.applyAttempt(reviewRecord('2026-10-01', 32, '2026-11-02'), true, DAY).due, '2026-12-13');
  // Not due yet: a right answer changes nothing in the schedule, a wrong one still resets.
  const early = reviewRecord('2026-11-10', 4, '2026-11-14', 1, 0);
  assert.deepEqual(plain(R.applyAttempt(early, true, DAY)), { last: DAY, due: '2026-11-14', interval: 4, right: 2, wrong: 0 });
  assert.deepEqual(plain(R.applyAttempt(early, false, DAY)), { last: DAY, due: '2026-11-12', interval: 1, right: 1, wrong: 1 });
});

test('review: a session ends with the same interval whatever the order of its answers', () => {
  const R = REF.review;
  const start = reviewRecord('2026-11-09', 2, '2026-11-11');
  const run = (answers) => answers.reduce((r, ok) => R.applyAttempt(r, ok, DAY), start);
  assert.equal(run([true, true, true]).interval, 4);
  assert.equal(run([true, false, true]).interval, 1);
  assert.equal(run([false, true, true]).interval, 1);
  assert.equal(run([true, true, false]).interval, 1);
  assert.equal(run([true, false, true]).due, '2026-11-12');
});

test('review: damaged records start over instead of breaking the schedule', () => {
  const R = REF.review;
  const fresh = { last: null, due: null, interval: 1, right: 0, wrong: 0 };
  assert.deepEqual(plain(R.cleanRecord(null)), fresh);
  assert.deepEqual(plain(R.cleanRecord('x')), fresh);
  assert.deepEqual(plain(R.cleanRecord([1, 2])), fresh);
  assert.deepEqual(plain(R.cleanRecord({ last: 'gestern', interval: 8, right: 3, wrong: -2 })), { last: null, due: null, interval: 1, right: 3, wrong: 0 });
  assert.deepEqual(plain(R.cleanRecord({ last: DAY, interval: 3 })), { last: DAY, due: '2026-11-12', interval: 1, right: 0, wrong: 0 });
  assert.deepEqual(plain(R.cleanRecord({ last: DAY, interval: 8, due: 'bald', right: 1.7 })), { last: DAY, due: '2026-11-19', interval: 8, right: 1, wrong: 0 });
});

// ---------- Choice of levels and generators ----------

test('review: due levels come first, the most overdue first; the rest are the levels reviewed longest ago', () => {
  const R = REF.review;
  const candidates = [
    { id: 'never', record: null },
    { id: 'recent', record: reviewRecord('2026-11-10', 4, '2026-11-14') },
    { id: 'overdue', record: reviewRecord('2026-11-01', 2, '2026-11-03') },
    { id: 'today', record: reviewRecord('2026-11-09', 2, '2026-11-11') },
    { id: 'older', record: reviewRecord('2026-11-06', 8, '2026-11-14') }
  ];
  const plan = Array.from(R.planSession(candidates, DAY, 10));
  assert.deepEqual(plan.map((s) => s.id), ['overdue', 'today', 'never', 'older', 'recent', 'overdue', 'today', 'never', 'older', 'recent']);
  assert.deepEqual(plan.slice(0, 5).map((s) => s.due), [true, true, true, false, false]);
  assert.deepEqual(plan.slice(0, 5).map((s) => s.interval), [2, 2, 1, 8, 4]);
  assert.equal(R.SESSION_SIZE, 10);
  assert.equal(R.planSession(candidates, DAY).length, 10);
  assert.equal(R.planSession([], DAY, 10).length, 0);
  // More levels than tasks: the first ten in the order of the weekly plan (ties keep the given order).
  const many = Array.from({ length: 14 }, (_, i) => ({ id: 'l' + i, record: null }));
  assert.deepEqual(Array.from(R.planSession(many, DAY, 10)).map((s) => s.id), many.slice(0, 10).map((c) => c.id));
  // The same day gives the same plan: nothing reads the clock.
  assert.deepEqual(plain(R.planSession(candidates, DAY, 10)), plain(R.planSession(candidates, DAY, 10)));
  // A day later the recent level is still not due, but the older one is nearer to it than before.
  assert.deepEqual(Array.from(R.planSession(candidates, '2026-11-14', 5)).map((s) => s.due), [true, true, true, true, true]);
});

test('review: later intervals draw harder generators', () => {
  const R = REF.review;
  const first = (interval) => R.difficultyFor(interval, 0);
  assert.deepEqual(Array.from(R.INTERVALS).map(first), [1, 2, 2, 3, 3, 3]);
  const mean = (interval) => [0, 1, 2].reduce((s, k) => s + R.difficultyFor(interval, k), 0) / 3;
  for (let i = 1; i < R.INTERVALS.length; i += 1) assert.ok(mean(R.INTERVALS[i]) >= mean(R.INTERVALS[i - 1]));
  // One level alone walks along its row, so the session is not ten times the same stage.
  const one = Array.from(R.planSession([{ id: 'a', record: null }], DAY, 10));
  assert.deepEqual(one.map((s) => s.difficulty), [1, 1, 2, 1, 1, 2, 1, 1, 2, 1]);
  const kept = Array.from(R.planSession([{ id: 'a', record: reviewRecord('2026-11-01', 16, '2026-11-17') }], DAY, 3));
  assert.deepEqual(kept.map((s) => s.difficulty), [3, 3, 3]);
});

test('review: the session order mixes the levels and never repeats one twice in a row', () => {
  const R = REF.review;
  for (let levels = 1; levels <= 12; levels += 1) {
    const candidates = Array.from({ length: levels }, (_, i) => ({ id: 'l' + i, record: null }));
    const plan = Array.from(R.planSession(candidates, DAY, 10));
    for (let seed = 1; seed <= 40; seed += 1) {
      const order = Array.from(R.interleave(plan, REF.random.createRng(seed)));
      assert.deepEqual(order.map((s) => s.id).sort(), plan.map((s) => s.id).sort(), 'same tasks');
      assert.ok(order.every((s) => plan.includes(s)), 'the planned slots themselves');
      if (levels > 1) {
        for (let i = 1; i < order.length; i += 1) assert.notEqual(order[i].id, order[i - 1].id, levels + ' levels, seed ' + seed + ': ' + order.map((s) => s.id));
      }
      // Each level's tasks keep their round: its k-th task has the k-th difficulty of its row.
      const seen = {};
      order.forEach((s) => {
        const k = seen[s.id] = (seen[s.id] || 0);
        assert.equal(s.difficulty, R.difficultyFor(1, k));
        seen[s.id] += 1;
      });
    }
  }
  // The order really changes with the seed.
  const ten = Array.from(R.planSession(Array.from({ length: 10 }, (_, i) => ({ id: 'l' + i, record: null })), DAY, 10));
  const orders = new Set(Array.from({ length: 20 }, (_, s) => Array.from(R.interleave(ten, REF.random.createRng(s + 1))).map((x) => x.id).join()));
  assert.ok(orders.size > 10);
});

test('review: pickGenerator takes the wanted difficulty, avoids repeats and falls back sensibly', () => {
  const R = REF.review;
  const gens = [{ difficulty: 1 }, { difficulty: 2 }, { difficulty: 2 }, { difficulty: 3 }];
  for (let seed = 1; seed <= 30; seed += 1) {
    const rng = REF.random.createRng(seed);
    assert.ok([1, 2].includes(R.pickGenerator(gens, 2, rng, [])));
    assert.equal(R.pickGenerator(gens, 2, rng, [1]), 2);
    assert.ok([1, 2].includes(R.pickGenerator(gens, 2, rng, [1, 2])));   // all used: repeats are allowed
    assert.equal(R.pickGenerator(gens, 3, rng, []), 3);
  }
  // A level with only stage-2 tasks (five-phase lessons) draws from all of them.
  const flat = [{ difficulty: 2 }, { difficulty: 2 }];
  assert.ok([0, 1].includes(R.pickGenerator(flat, 3, REF.random.createRng(5), [])));
  assert.equal(R.pickGenerator([], 1, REF.random.createRng(5), []), -1);
});

// ---------- Levels worked on ----------

test('review: without completed lessons or passed tests there is nothing to review', () => {
  const SL = loadApp('de', { stored: { cards: begun('werkzeuge-1'), levels: { 'werkzeuge-2': { testPassed: false, testBest: 5, practiceSolved: 12, practiceStage: 2 } } } });
  assert.equal(SL.review.workedLevels().length, 0);
  assert.equal(SL.review.statusText(DAY), null);
  assert.equal(SL.review.startSession(DAY), null);
  assert.equal(SL.review.buildSession(DAY, SL.random.createRng(1)).slots.length, 0);
  assert.equal(SL.store.extra('review') && SL.store.extra('review').session, null);
});

test('review: all lessons completed or a passed level test bring a level into review', () => {
  const SL = loadApp('de', { stored: { cards: completed('werkzeuge-2'), levels: { 'prozesse-4': passed() } } });
  assert.deepEqual(Array.from(SL.review.workedLevels()).map((l) => l.id), ['werkzeuge-2', 'prozesse-4']);
  assert.equal(SL.review.statusText(DAY), '2 Level fällig');
  const EN = loadApp('en', { stored: { cards: completed('werkzeuge-2') } });
  assert.equal(EN.review.statusText(DAY), '1 level due');
  const tool = Array.from(EN.tools()).find((t) => t.id === 'mix');
  assert.equal(EN.toolStatus(tool), '1 level due');
});

test('review: a level of the new area joins as soon as it has content', () => {
  // Pinned: the new area without its level files, so its first level is still planned until the test fills it.
  const lesson = 'm1-review-probe';
  const done = { done: { 0: true }, first: {}, help: {}, reviewed: {}, completed: true, started: true };
  const cards = {};
  cards[lesson] = done;
  const SL = loadApp('de', { stored: { cards }, skip: NEW_AREA_FILES });
  assert.equal(SL.levelBuilt(SL.levelById('maerkte-1')), false);
  assert.equal(SL.review.workedLevels().length, 0);
  SL.registerCardLesson({ id: lesson, area: 'maerkte', level: 1, order: 1, title: 'Probe', minutes: 5, cards: [{}] });
  assert.equal(SL.review.workedLevels().length, 0, 'no practice tasks yet');
  SL.registerPractice('maerkte', 1, [{ difficulty: 1, gen: () => ({ prompt: '<p>1 + 1?</p>', answer: 2, solution: '<p>2</p>' }) }]);
  assert.deepEqual(Array.from(SL.review.workedLevels()).map((l) => l.id), ['maerkte-1']);
  const session = SL.review.buildSession(DAY, SL.random.createRng(3));
  assert.equal(session.slots.length, 10);
  assert.ok(session.slots.every((s) => s.level === 'maerkte-1' && s.gen === 0));

  // The course as it stands: each level of the new area that has lessons joins once all of them are completed –
  // if it has practice tasks to draw from. One app, one level at a time, so a level file saved meanwhile cannot interfere.
  const NOW = loadApp('de');
  NOW.areaById('maerkte').levels.filter((lvl) => lvl.lessons.length > 0).forEach((lvl) => {
    lvl.lessons.forEach((id) => { NOW.store.state.cards[id] = done; });
    const joins = NOW.practiceGenerators(lvl).length > 0;
    assert.deepEqual(Array.from(NOW.review.workedLevels()).map((l) => l.id), joins ? [lvl.id] : [], lvl.id);
    lvl.lessons.forEach((id) => { delete NOW.store.state.cards[id]; });
  });
});

test('review: a level with an open lesson waits – review never asks for what a later lesson teaches', () => {
  // The reviewer's case: only the first lesson of the variance level done. Its practice tasks reach as far as the
  // Poisson distribution, taught four lessons later; none of them may come up yet.
  const id = 'wahrscheinlichkeit-5';
  const lessons = lessonsOf(id);
  assert.equal(lessons[0], 'w5-streuung');
  for (let k = 1; k < lessons.length; k += 1) {
    const SL = loadApp('de', { stored: { cards: completed(id, k) } });
    assert.equal(SL.review.workedLevels().length, 0, k + ' of ' + lessons.length + ' lessons');
    assert.equal(SL.review.workedOn(SL.levelById(id)), false);
    assert.equal(SL.review.buildSession(DAY, SL.random.createRng(1)).slots.length, 0, 'seed 1 used to ask for Poisson arrivals');
    assert.equal(SL.mastery.describe(SL.levelById(id), DAY).inReview, false);
  }
  // Complete, or the level test passed: it joins.
  assert.deepEqual(Array.from(loadApp('de', { stored: { cards: completed(id) } }).review.workedLevels()).map((l) => l.id), [id]);
  assert.deepEqual(Array.from(loadApp('de', { stored: { cards: completed(id, 1), levels: { [id]: passed() } } }).review.workedLevels()).map((l) => l.id), [id]);
  // Five-phase lessons of a level with card lessons are optional: they neither block nor admit a level.
  const legacyOnly = loadApp('de', { stored: { cards: completed('prozesse-1', 4) } });
  assert.equal(legacyOnly.review.workedOn(legacyOnly.levelById('prozesse-1')), false);
  assert.equal(loadApp('de', { stored: { cards: completed('prozesse-1') } }).review.workedOn(REF.levelById('prozesse-1')), true);

  // A schedule stored when one lesson was enough is kept: the level waits, unchanged, and comes back with it.
  const record = reviewRecord('2026-11-01', 8, '2026-11-09', 3, 0);
  const stored = { cards: completed(id, 1), extras: { review: { levels: { [id]: record }, sessions: 4, finished: null, session: null } } };
  const W = loadApp('de', { stored });
  assert.equal(W.review.workedLevels().length, 0);
  assert.deepEqual(Array.from(W.review.waitingLevels()).map((l) => l.id), [id]);
  assert.equal(W.review.statusText(DAY), null);
  assert.equal(W.review.startSession(DAY, W.random.createRng(1)), null);
  assert.deepEqual(plain(W.review.recordOf(id)), plain(record));
  assert.deepEqual(JSON.parse(W.testStorage.getItem(STORE_KEY)).extras.review.levels[id], record, 'the stored record is untouched');
  W.store.state.cards = Object.assign({}, W.store.state.cards, completed(id));
  assert.deepEqual(Array.from(W.review.workedLevels()).map((l) => l.id), [id]);
  assert.deepEqual(Array.from(W.review.waitingLevels()), []);
  assert.equal(W.review.recordOf(id).interval, 8, 'back with its stored interval');
  assert.equal(W.review.statusText(DAY), '1 Level fällig', 'overdue since 9 November');
});

// ---------- Sessions ----------

// The progress as the app holds it once the pages have looked at it. The unlock rules of the course give
// five-phase lessons an empty record when they are first asked about (as the area page does); those
// records hold no progress, so they are part of the starting point.
function settled(SL) {
  SL.review.workedLevels();
  SL.mastery.summary(DAY);
  return plain(SL.store.state);
}

function sessionApp(lang, extra) {
  const cards = Object.assign({}, completed('werkzeuge-1'), completed('wahrscheinlichkeit-2'), completed('prozesse-1'));
  return loadApp(lang || 'de', { stored: Object.assign({ cards, levels: { 'werkzeuge-1': passed(10) }, activity: { '2026-11-10': 3 } }, extra) });
}

test('review: a session holds ten tasks with stored generators and seeds, so a reload shows the same tasks', () => {
  const SL = sessionApp();
  const session = SL.review.buildSession(DAY, SL.random.createRng(11));
  assert.equal(session.day, DAY);
  assert.equal(session.slots.length, 10);
  const counts = {};
  session.slots.forEach((slot) => {
    counts[slot.level] = (counts[slot.level] || 0) + 1;
    const gens = SL.practiceGenerators(SL.levelById(slot.level));
    assert.ok(Number.isInteger(slot.gen) && slot.gen >= 0 && slot.gen < gens.length);
    assert.ok(Number.isInteger(slot.seed) && slot.seed >= 0 && slot.seed < 4294967296);
    assert.equal(slot.result, null);
    const a = SL.review.taskOf(slot);
    const b = SL.review.taskOf(plain(slot));
    assert.equal(a.prompt, b.prompt);
    assert.equal(a.answer, b.answer);
  });
  assert.deepEqual(Object.keys(counts).sort(), ['prozesse-1', 'wahrscheinlichkeit-2', 'werkzeuge-1']);
  assert.deepEqual(Object.values(counts).sort(), [3, 3, 4]);
  // Never reviewed: interval 1, so the stages run 1, 1, 2 for each level.
  session.slots.forEach((slot) => assert.ok([1, 2].includes(SL.practiceGenerators(SL.levelById(slot.level))[slot.gen].difficulty)));
  // No two tasks in one session from the same generator of a level while others of its stage are unused.
  const pairs = session.slots.map((s) => s.level + '#' + s.gen);
  assert.equal(new Set(pairs).size, pairs.length);
});

test('review: harder generators for a level with a long interval', () => {
  const SL = sessionApp('de', { extras: { review: { levels: { 'werkzeuge-1': reviewRecord('2026-10-20', 16, '2026-11-05') } } } });
  for (let seed = 1; seed <= 10; seed += 1) {
    const session = SL.review.buildSession(DAY, SL.random.createRng(seed));
    session.slots.filter((s) => s.level === 'werkzeuge-1').forEach((s) => {
      assert.equal(SL.practiceGenerators(SL.levelById('werkzeuge-1'))[s.gen].difficulty, 3);
    });
  }
});

test('review: first attempts move the schedule on, count once, and a finished session counts for the streak', () => {
  const SL = sessionApp();
  const today = SL.store.dayKey();
  const before = settled(SL);
  const session = SL.review.startSession(today, SL.random.createRng(4));
  assert.ok(session);
  assert.equal(SL.review.openSession(today), session);
  assert.equal(SL.review.openSession(SL.review.addDays(today, 1)), null, 'a session belongs to its day');

  const first = session.slots[0];
  const change = SL.review.recordResult(session, 0, true, today);
  assert.deepEqual(plain(change), { before: 1, after: 2, due: SL.review.addDays(today, 2), finished: false });
  assert.equal(SL.review.recordResult(session, 0, false, today), null, 'a second judgement does not count');
  assert.deepEqual(plain(SL.review.recordOf(first.level)), { last: today, due: SL.review.addDays(today, 2), interval: 2, right: 1, wrong: 0 });

  // Stored at once: a reload continues the same session.
  const stored = JSON.parse(SL.testStorage.getItem(STORE_KEY));
  assert.equal(stored.extras.review.session.slots[0].result, true);
  assert.equal(stored.extras.review.session.slots.length, 10);

  // The rest: the second level answered wrong once.
  const wrongLevel = session.slots.find((s) => s.level !== first.level).level;
  let wrongDone = false;
  for (let i = 1; i < session.slots.length; i += 1) {
    const wrong = !wrongDone && session.slots[i].level === wrongLevel;
    if (wrong) wrongDone = true;
    const c = SL.review.recordResult(session, i, !wrong, today);
    assert.equal(c.finished, i === session.slots.length - 1);
  }
  const after = JSON.parse(SL.testStorage.getItem(STORE_KEY));
  assert.equal(after.extras.review.session, null);
  assert.equal(after.extras.review.sessions, 1);
  assert.deepEqual(after.extras.review.finished, { day: today, right: 9, total: 10 });
  assert.ok(after.activity[today] >= 1, 'counted for the streak');
  assert.equal(after.activity['2026-11-10'], 3);
  assert.equal(SL.review.openSession(today), null);

  // The summary, level by level.
  const rows = Array.from(SL.review.summarise(session));
  assert.equal(rows.length, 3);
  assert.equal(rows.reduce((s, r) => s + r.total, 0), 10);
  const weak = rows.find((r) => r.id === wrongLevel);
  assert.equal(weak.weak, true);
  assert.equal(weak.right, weak.total - 1);
  assert.equal(weak.after, 1);
  assert.equal(weak.due, SL.review.addDays(today, 1));
  rows.filter((r) => r.id !== wrongLevel).forEach((r) => {
    assert.equal(r.weak, false);
    assert.equal(r.before, 1);
    assert.equal(r.after, 2);
    assert.equal(r.wasDue, true);
  });
  assert.equal(SL.review.recordOf(wrongLevel).wrong, 1);
  assert.equal(SL.review.statusText(today), null, 'nothing due any more today');
  assert.equal(SL.review.statusText(SL.review.addDays(today, 1)), '1 Level fällig');
  assert.equal(SL.review.statusText(SL.review.addDays(today, 2)), '3 Level fällig');

  // Nothing but the review record and the activity log changed.
  ['lessons', 'cards', 'levels', 'checks', 'checklist', 'last', 'theme', 'lang'].forEach((key) => assert.deepEqual(after[key], before[key], key));
});

test('review: a stored session is continued only if it is sound', () => {
  const SL = sessionApp();
  const session = SL.review.startSession(DAY, SL.random.createRng(9));
  const d = SL.store.extra('review');
  const keep = plain(session);
  const broken = [
    (s) => { s.slots[2].gen = 999; },
    (s) => { s.slots[2].level = 'nirgendwo-1'; },
    (s) => { s.slots[2].seed = 'x'; },
    (s) => { s.slots[2].result = 'yes'; },
    (s) => { s.slots = []; },
    (s) => { s.slots = 'none'; },
    (s) => { s.slots.forEach((slot) => { slot.result = true; }); },
    (s) => { s.day = '2026-11-10'; }
  ];
  broken.forEach((spoil, k) => {
    d.session = plain(keep);
    spoil(d.session);
    assert.equal(SL.review.openSession(DAY), null, 'case ' + k);
  });
  d.session = plain(keep);
  assert.ok(SL.review.openSession(DAY));
});

// Bug: an imported or damaged record of the last session ({ day } alone) was shown as "undefined of undefined".
test('review: the last finished session is shown only if its record is sound', () => {
  const R = REF.review;
  assert.deepEqual(plain(R.finishedOn({ finished: { day: DAY, right: 7, total: 10 } }, DAY)), { day: DAY, right: 7, total: 10 });
  assert.deepEqual(plain(R.finishedOn({ finished: { day: DAY, right: 0, total: 3 } }, DAY)), { day: DAY, right: 0, total: 3 });
  const broken = [
    null, 'x', {}, { finished: null }, { finished: 'gestern' }, { finished: { day: DAY } },
    { finished: { day: DAY, right: '7', total: 10 } }, { finished: { day: DAY, right: 7, total: 0 } },
    { finished: { day: DAY, right: 11, total: 10 } }, { finished: { day: DAY, right: -1, total: 10 } },
    { finished: { day: DAY, right: 2.5, total: 10 } }, { finished: { day: '2026-11-10', right: 7, total: 10 } }
  ];
  broken.forEach((s, k) => assert.equal(R.finishedOn(s, DAY), null, 'case ' + k));
  // What a finished session stores passes the check.
  const SL = sessionApp();
  const today = SL.store.dayKey();
  const session = SL.review.startSession(today, SL.random.createRng(6));
  session.slots.forEach((slot, i) => SL.review.recordResult(session, i, i % 3 !== 0, today));
  assert.deepEqual(plain(SL.review.finishedOn(SL.store.extra('review'), today)), { day: today, right: 6, total: 10 });
});

test('review: damaged stored data never throws and never touches the rest of the progress', () => {
  const damaged = [
    'kaputt',
    [1, 2, 3],
    { levels: [], sessions: 'viele', finished: 7, session: { day: DAY, slots: 'x' } },
    { levels: { 'werkzeuge-1': 'bad', 'wahrscheinlichkeit-2': { last: 5, interval: 'lang' }, 'gibt-es-nicht-3': { last: DAY } } },
    { levels: null, session: [] }
  ];
  damaged.forEach((review, k) => {
    const SL = sessionApp('de', { extras: { review, interview: { problems: 'x' } } });
    const before = settled(SL);
    assert.equal(SL.review.workedLevels().length, 3, 'case ' + k);
    assert.equal(SL.review.dueLevels(DAY).length, 3, 'case ' + k);
    assert.equal(SL.review.statusText(DAY), '3 Level fällig');
    assert.equal(SL.review.openSession(DAY), null);
    const session = SL.review.startSession(DAY, SL.random.createRng(2));
    assert.equal(session.slots.length, 10);
    SL.review.recordResult(session, 0, true, DAY);
    const after = JSON.parse(SL.testStorage.getItem(STORE_KEY));
    ['lessons', 'cards', 'levels', 'activity', 'checks', 'checklist', 'last'].forEach((key) => assert.deepEqual(after[key], before[key], 'case ' + k + ': ' + key));
    assert.deepEqual(after.extras.interview, { problems: 'x' }, 'another feature’s record stays as it was');
    assert.equal(after.extras.review.levels[session.slots[0].level].right, 1);
    assert.doesNotThrow(() => SL.mastery.summary(DAY));
    assert.doesNotThrow(() => SL.toolStatus(Array.from(SL.tools()).find((t) => t.id === 'stand')));
  });
});

test('review: progress from before the upgrade (no extras) loads and works', () => {
  const SL = loadApp('de', { stored: { cards: completed('werkzeuge-1'), extras: undefined } });
  assert.equal(SL.store.extra('review'), null);
  assert.equal(SL.review.statusText(DAY), '1 Level fällig');
  assert.equal(SL.store.extra('review'), null, 'looking creates nothing');
  assert.equal(SL.mastery.describe(SL.levelById('werkzeuge-1'), DAY).mastery, 2);
});

// ---------- Mastery ----------

test('mastery: the levels 0 to 5 follow the recorded evidence', () => {
  const M = REF.mastery;
  const cases = [
    [{}, 0],
    [{ started: true }, 1],
    [{ started: true, lessonsDone: true }, 2],
    [{ started: true, lessonsDone: true, interval: 32, interviewClean: 3 }, 2],
    [{ started: true, testPassed: true }, 3],
    [{ started: true, testPassed: true, interval: 2 }, 3],
    [{ started: true, testPassed: true, interval: 4 }, 4],
    [{ started: true, testPassed: true, interval: 8, interviewClean: 4 }, 4],
    [{ started: true, testPassed: true, interval: 16, interviewClean: 1 }, 4],
    [{ started: true, testPassed: true, interval: 16, interviewClean: 2 }, 5],
    [{ started: true, testPassed: true, interval: 32, interviewClean: 3 }, 5],
    [{ started: true, testPassed: true, interval: 1, interviewClean: 3 }, 3],
    [{ testPassed: true, interval: 0, interviewClean: 2 }, 3]
  ];
  cases.forEach(([facts, expected]) => assert.equal(M.level(facts), expected, JSON.stringify(facts)));
  assert.equal(M.level(null), 0);
  assert.equal(M.RETAINED, 4);
  assert.equal(M.MASTERED, 16);
  assert.equal(M.INTERVIEW_NEEDED, 2);
});

// Stub interview problems for werkzeuge-1 (three unless `ids` says otherwise), as the interview bank would
// register them – in place of any the bank registered, so the counts do not depend on whether it is written.
function withInterview(SL, ids) {
  const list = SL.levelById('werkzeuge-1').interview;
  list.splice(0, list.length);
  SL.registerInterview('werkzeuge', 1, (ids || ['wz1-i1', 'wz1-i2', 'wz1-i3']).map((id) => ({ id })));
  return SL;
}

const clean = { solved: true, firstTry: true, hints: 0, tutorHelp: false, viewed: false, steps: {}, date: DAY };

test('mastery: a learner without any data stands at 0 everywhere', () => {
  // The course as it stands, and pinned with the new area still planned.
  const apps = [loadApp('en'), loadApp('en', { skip: NEW_AREA_FILES })];
  apps.forEach((SL, k) => {
    const where = k ? 'without the new area' : 'as it stands';
    const s = SL.mastery.summary(DAY);
    assert.deepEqual(plain(s), { built: builtCount(SL), started: 0, passed: 0, retained: 0, due: 0, average: 0 }, where);
    assert.equal(SL.mastery.statusText(DAY), null, where);
    allLevels(SL).forEach((lvl) => {
      const f = SL.mastery.describe(lvl, DAY);
      assert.equal(f.mastery, 0, where + ': ' + lvl.id);
      assert.equal(f.step, !SL.levelBuilt(lvl) ? 'planned' : SL.levelUnlocked(lvl) ? 'lesson' : 'locked', where + ': ' + lvl.id);
    });
    assert.equal(JSON.parse(SL.testStorage.getItem(STORE_KEY)).extras, undefined, where + ': the page only looks');
  });
  const pinned = apps[1];
  assert.equal(pinned.mastery.summary(DAY).built, 24);
  pinned.areaById('maerkte').levels.forEach((lvl) => assert.equal(pinned.mastery.describe(lvl, DAY).step, 'planned', lvl.id));
});

test('mastery: lessons, the level test, mixed review and interview problems raise a level step by step', () => {
  const id = 'werkzeuge-1';
  // Pinned: the interview page is left out, and unless `page` is false the test registers a stand-in for it;
  // the level gets the stub problems `problems` (default three). Loading the app takes the time, so there is
  // one app per such setting, and each case replaces its progress as an import does.
  const apps = {};
  const describe = (stored, page, problems) => {
    const key = (page !== false) + '|' + (problems ? problems.join() : 'default');
    if (!apps[key]) {
      apps[key] = withInterview(loadApp('de', { skip: INTERVIEW_PAGE }), problems);
      if (page !== false) apps[key].registerRoute('interview', { render: () => false });
    }
    const SL = apps[key];
    SL.store.importText(JSON.stringify(Object.assign({ version: 1, lessons: {} }, stored)));
    return SL.mastery.describe(SL.levelById(id), DAY);
  };

  let f = describe({ cards: begun(id) });
  assert.equal(f.mastery, 1);
  assert.equal(f.step, 'lesson');
  assert.equal(f.lessonsCompleted, 0);
  assert.equal(f.nextLesson.href, '#/l/' + lessonsOf(id)[0]);

  f = describe({ cards: completed(id, 2) });
  assert.equal(f.mastery, 1);
  assert.equal(f.lessonsCompleted, 2);
  assert.equal(f.nextLesson.href, '#/l/' + lessonsOf(id)[2]);

  f = describe({ cards: completed(id) });
  assert.equal(f.mastery, 2);
  assert.equal(f.step, 'test');
  assert.equal(f.inReview, true);
  assert.equal(f.due, true);

  f = describe({ cards: completed(id), levels: { [id]: passed(9) } });
  assert.equal(f.mastery, 3);
  assert.equal(f.step, 'review', 'never reviewed: due');

  // Passed test alone stands in for the lessons.
  f = describe({ levels: { [id]: passed(8) } });
  assert.equal(f.mastery, 3);
  assert.equal(f.lessonsDone, false);

  const review = (interval, last, due) => ({ review: { levels: { [id]: reviewRecord(last, interval, due, 3, 0) } } });
  const retained = { cards: completed(id), levels: { [id]: passed() }, extras: review(4, '2026-11-09', '2026-11-13') };
  f = describe(retained);
  assert.equal(f.mastery, 4);
  assert.equal(f.due, false);
  assert.equal(f.dueIn, 2);
  assert.equal(f.interviewPage, true);
  assert.equal(f.step, 'interview', 'interview problems are missing on the way to 5');
  // Without the interview page, or with fewer than two problems for the level, there is nothing to link to:
  // the level waits for its next review.
  f = describe(retained, false);
  assert.equal(f.interviewPage, false);
  assert.equal(f.mastery, 4);
  assert.equal(f.step, 'wait');
  [[], ['wz1-i1']].forEach((ids) => {
    const g = describe(retained, true, ids);
    assert.equal(g.interviewTotal, ids.length);
    assert.equal(g.step, 'wait', ids.length + ' problems');
  });

  f = describe({ cards: completed(id), levels: { [id]: passed() }, extras: review(4, '2026-11-01', '2026-11-05') });
  assert.equal(f.mastery, 4);
  assert.equal(f.due, true);
  assert.equal(f.dueIn, -6);
  assert.equal(f.step, 'review');

  const interview = (problems) => ({ problems });
  const extras = (problems) => Object.assign(review(16, '2026-11-01', '2026-11-17'), { interview: interview(problems) });
  f = describe({ cards: completed(id), levels: { [id]: passed() }, extras: extras({ 'wz1-i1': clean, 'wz1-i3': clean }) });
  assert.equal(f.interviewTotal, 3);
  assert.equal(f.interviewClean, 2);
  assert.equal(f.mastery, 5);
  assert.equal(f.step, 'wait');

  // Help of any kind, an opened solution or an unsolved problem does not count.
  [{ hints: 1 }, { viewed: true }, { tutorHelp: true }, { solved: false }, { hints: undefined }].forEach((spoil) => {
    const g = describe({ cards: completed(id), levels: { [id]: passed() }, extras: extras({ 'wz1-i1': clean, 'wz1-i3': Object.assign({}, clean, spoil) }) });
    assert.equal(g.interviewClean, 1, JSON.stringify(spoil));
    assert.equal(g.mastery, 4, JSON.stringify(spoil));
  });
  // Records of other levels' problems or of unknown ids do not count for this level.
  f = describe({ cards: completed(id), levels: { [id]: passed() }, extras: extras({ 'wz1-i1': clean, 'wz2-i1': clean, 'w1-i1': clean }) });
  assert.equal(f.interviewClean, 1);
  // No interview record at all, or a damaged one: the map still works.
  f = describe({ cards: completed(id), levels: { [id]: passed() }, extras: review(16, '2026-11-01', '2026-11-17') });
  assert.equal(f.interviewClean, 0);
  assert.equal(f.mastery, 4);
  ['x', null, [], { problems: [] }, { problems: { 'wz1-i1': 'solved' } }].forEach((bad) => {
    const g = describe({ cards: completed(id), levels: { [id]: passed() }, extras: Object.assign(review(16, '2026-11-01', '2026-11-17'), { interview: bad }) });
    assert.equal(g.mastery, 4, JSON.stringify(bad));
  });
});

test('mastery: a failed review takes a retained level back to 3', () => {
  const id = 'werkzeuge-1';
  const SL = withInterview(loadApp('de', { stored: {
    cards: completed(id),
    levels: { [id]: passed() },
    extras: { review: { levels: { [id]: reviewRecord('2026-10-26', 16, '2026-11-11', 4, 0) } }, interview: { problems: { 'wz1-i1': clean, 'wz1-i2': clean } } }
  } }));
  const lvl = SL.levelById(id);
  assert.equal(SL.mastery.describe(lvl, DAY).mastery, 5);
  const session = { day: DAY, slots: [{ level: id, gen: 0, seed: 1, due: true, interval: 16, result: null }] };
  SL.review.recordResult(session, 0, false, DAY);
  const f = SL.mastery.describe(lvl, DAY);
  assert.equal(f.interval, 1);
  assert.equal(f.mastery, 3);
  assert.equal(f.dueIn, 1);
  // It climbs back only through due reviews: 1 → 2 → 4.
  let day = DAY;
  for (const expected of [2, 4]) {
    day = SL.review.addDays(day, SL.review.recordOf(id).interval);
    SL.review.recordResult({ day, slots: [{ level: id, gen: 0, seed: 1, due: true, interval: 1, result: null }] }, 0, true, day);
    assert.equal(SL.review.recordOf(id).interval, expected);
  }
  assert.equal(SL.mastery.describe(lvl, day).mastery, 4);
});

test('mastery: the summary counts what the rows show', () => {
  const stored = {
    cards: Object.assign({}, completed('werkzeuge-1'), completed('werkzeuge-2'), begun('wahrscheinlichkeit-1')),
    levels: { 'werkzeuge-1': passed(), 'prozesse-4': passed(8) },
    extras: { review: { levels: { 'werkzeuge-1': reviewRecord('2026-11-09', 4, '2026-11-13') } } }
  };
  // The course as it stands, and pinned with the new area still planned: the summary is over the levels with content.
  const apps = [loadApp('de', { stored }), loadApp('de', { stored, skip: NEW_AREA_FILES })].map((SL) => withInterview(SL));
  apps.forEach((SL, k) => {
    const where = k ? 'without the new area' : 'as it stands';
    const built = builtCount(SL);
    const rows = allLevels(SL).map((l) => SL.mastery.describe(l, DAY)).filter((f) => f.built);
    const s = SL.mastery.summary(DAY);
    assert.equal(s.built, built, where);
    assert.equal(rows.length, built, where);
    assert.equal(s.started, 4, where);
    assert.equal(s.passed, 2, where);
    assert.equal(s.retained, 1, where);
    assert.equal(s.due, 2, where + ': werkzeuge-2 and prozesse-4 were never reviewed');
    assert.equal(s.average, rows.reduce((t, f) => t + f.mastery, 0) / built, where);
    assert.equal(s.average, (4 + 2 + 1 + 3) / built, where);
    assert.equal(SL.mastery.statusText(DAY), 'Ø ' + SL.fmt.fixed(10 / built, 1) + ' von 5', where);
    assert.equal(SL.review.dueLevels(DAY).length, s.due, where + ': the same count as mixed review');
  });
  assert.equal(apps[1].mastery.summary(DAY).built, 24);
  assert.equal(apps[1].mastery.statusText(DAY), 'Ø 0,4 von 5');
});

// ---------- Registration and texts ----------

test('review and mastery: pages, tools and the tutor mode are registered', () => {
  const SL = loadApp('de');
  assert.ok(SL.routeFor('mix'));
  assert.ok(SL.routeFor('stand'));
  const tools = Array.from(SL.tools());
  const mix = tools.find((t) => t.id === 'mix');
  const stand = tools.find((t) => t.id === 'stand');
  assert.equal(mix.order, 10);
  assert.equal(mix.href, '#/mix');
  assert.equal(stand.order, 60);
  assert.equal(stand.href, '#/stand');
  assert.ok(mix.mark.length <= 3 && stand.mark.length <= 3);
  assert.equal(SL.toolStatus(mix), '');
  assert.equal(SL.toolStatus(stand), '');
  assert.throws(() => SL.tutor.registerMode('mix', 'again'), /already defined/);
  // Only the first attempt is measured: the tutor stays off until then.
  const task = REF.practiceGenerators(REF.levelById('werkzeuge-1'))[0].gen(REF.random.createRng(1));
  const off = SL.tutor.taskContext(task, { attempts: [] }, { mode: 'mix', where: 'Mixed review', assessment: true, assessed: false });
  assert.equal(SL.tutor.policy(off).available, false);
  const on = SL.tutor.taskContext(task, { attempts: [{ answer: '1', result: 'wrong' }] }, { mode: 'mix', where: 'Mixed review', assessment: true, assessed: true });
  assert.equal(SL.tutor.policy(on).available, true);
  assert.equal(on.reference, undefined, 'no answer key before solved or revealed');
});

test('review and mastery: English texts contain no German', () => {
  const EN = withInterview(sessionApp('en', { extras: {
    review: { levels: { 'werkzeuge-1': reviewRecord('2026-10-20', 16, '2026-11-05', 5, 1), 'prozesse-1': reviewRecord('2026-11-10', 2, '2026-11-12') } },
    interview: { problems: { 'wz1-i1': clean } }
  } }));
  const R = EN.review;
  const M = EN.mastery;
  const out = [R.statusText(DAY), M.statusText(DAY)];
  ['2026-11-01', '2026-11-10', DAY, '2026-11-12', '2026-11-20'].forEach((due) => out.push(R.dueText(due, DAY)));
  const change = (before, after, due) => ({ before, after, due, finished: false });
  out.push(R.outcomeText('Toolkit 1', change(1, 2, '2026-11-13'), true, false, DAY));
  out.push(R.outcomeText('Toolkit 1', change(4, 4, '2026-11-12'), true, false, DAY));
  out.push(R.outcomeText('Toolkit 1', change(4, 1, '2026-11-12'), false, false, DAY));
  out.push(R.outcomeText('Toolkit 1', change(1, 1, '2026-11-12'), false, true, DAY));
  [{ weak: true, before: 4 }, { weak: true, before: 1 }, { weak: false, before: 2, after: 4 }, { weak: false, before: 32, after: 32, wasDue: true },
    { weak: false, before: 4, after: 4, wasDue: false }].forEach((row) => out.push(R.changeText(row)));
  EN.areas.forEach((area) => area.levels.forEach((lvl) => {
    const f = M.describe(lvl, DAY);
    M.evidence(f).forEach((t) => out.push(t));
  }));
  EN.tools().forEach((t) => out.push(t.title, t.blurb));
  assertEnglish(out.filter((t) => t !== null), 'review/mastery');
  assert.ok(out.includes('overdue by 10 days'));
  assert.ok(out.some((t) => /^interval 16 days, overdue by 6 days$/.test(t)));
});

test('review and mastery: German texts read as intended', () => {
  const R = REF.review;
  assert.equal(R.dueText('2026-11-10', DAY), 'seit gestern fällig');
  assert.equal(R.dueText('2026-11-08', DAY), 'seit 3 Tagen fällig');
  assert.equal(R.dueText(DAY, DAY), 'heute fällig');
  assert.equal(R.dueText('2026-11-12', DAY), 'morgen fällig');
  assert.equal(R.dueText('2026-11-15', DAY), 'fällig in 4 Tagen');
  assert.equal(R.changeText({ weak: false, before: 2, after: 4 }), 'Intervall 2 → 4 Tage');
  assert.equal(R.changeText({ weak: false, before: 1, after: 2 }), 'Intervall 1 → 2 Tage');
  assert.equal(R.changeText({ weak: true, before: 8, after: 1 }), 'Intervall zurück auf 1 Tag');
  assert.equal(R.changeText({ weak: false, before: 4, after: 4, wasDue: false }), 'Intervall bleibt bei 4 Tagen (war noch nicht fällig)');
});

test('review: a session saved before a level had to be complete never shows or grades that level', () => {
  // The reviewer's case: saved by the earlier rule – Probability 1 passed, only the first lesson of Probability 5 –
  // the session holds tasks of both. Probability 5 had a schedule of 8 days.
  const w5 = 'wahrscheinlichkeit-5';
  const w1 = 'wahrscheinlichkeit-1';
  const record = reviewRecord('2026-11-03', 8, '2026-11-11', 3, 0);
  const slot = (level, gen, result) => ({ level, gen, seed: 1000 + gen, due: true, interval: 1, result });
  const slots = [slot(w1, 0, true), slot(w5, 0, null), slot(w1, 1, null), slot(w5, 1, null), slot(w1, 2, null)];
  const stored = { cards: completed(w5, 1), levels: { [w1]: passed() },
    extras: { review: { levels: { [w5]: record }, sessions: 2, finished: null, session: { day: DAY, slots } } } };
  const SL = loadApp('de', { stored: plain(stored) });
  const R = SL.review;
  const session = R.openSession(DAY);
  assert.ok(session, 'it can be continued: a task of Probability 1 is open');
  assert.deepEqual(plain(session.slots.map((s) => R.deferred(s))), [false, true, false, true, false]);
  // Grading the old task is refused, and the 8-day schedule stays.
  assert.equal(R.recordResult(session, 1, false, DAY), null);
  assert.deepEqual(plain(R.recordOf(w5)), plain(record));
  assert.equal(session.slots[1].result, null);
  // Continuing leaves the deferred tasks out and keeps the answered one.
  R.resumeSession(session, DAY);
  assert.deepEqual(plain(session.slots.map((s) => s.level + '#' + s.gen)), [w1 + '#0', w1 + '#1', w1 + '#2']);
  assert.equal(session.slots[0].result, true);
  const saved = JSON.parse(SL.testStorage.getItem(STORE_KEY)).extras.review;
  assert.equal(saved.session.slots.length, 3);
  assert.deepEqual(saved.levels[w5], record, 'the schedule of the waiting level is untouched');
  assert.equal(saved.sessions, 2, 'nothing counted as finished');
  const change = R.recordResult(session, 1, true, DAY);
  assert.ok(change && !change.finished);
  assert.equal(R.recordResult(session, 2, true, DAY).finished, true);
  assert.deepEqual(JSON.parse(SL.testStorage.getItem(STORE_KEY)).extras.review.levels[w5], record);

  // Only tasks of the waiting level open: nothing to continue, and looking does not change what is stored.
  const only = plain(stored);
  only.extras.review.session.slots = [slot(w1, 0, true), slot(w5, 0, null), slot(w5, 1, null)];
  const O = loadApp('de', { stored: only });
  const before = O.testStorage.getItem(STORE_KEY);
  assert.equal(O.review.openSession(DAY), null);
  assert.equal(O.testStorage.getItem(STORE_KEY), before);
  // Once the level is complete, its old tasks are no longer deferred.
  O.store.state.cards = Object.assign({}, O.store.state.cards, completed(w5));
  assert.ok(O.review.openSession(DAY));
  assert.equal(O.review.deferred(O.review.openSession(DAY).slots[1]), false);
});
