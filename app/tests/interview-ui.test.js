/* Interview page (features/interview.js) and the interviewer (tutor.js): the stored record, the checks,
   the level path and the tool card, the addresses, and what the interviewer is given. Run with: node --test app/tests/ */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, assertEnglish, STORE_KEY } = require('./helpers.js');

// The real problem bank is written in parallel and may hold anything: these tests leave it out and
// register their own problems in their own app.
const noBank = (file) => file.startsWith('interview/') || /^content\/maerkte-/.test(file);

function fixtures(X) {
  const L = X.L;
  const base = (extra) => Object.assign({
    hints: [L('Zähle die günstigen Fälle.', 'Count the favourable cases.'), L('Es gibt 36 gleich wahrscheinliche Paare.', 'There are 36 equally likely pairs.')],
    steps: [L('Alle Paare aufzählen.', 'List all pairs.'), L('Günstige durch alle teilen.', 'Divide favourable by all.')],
    solution: L('<p>Die Lösung.</p>', '<p>The solution.</p>'),
    followUps: [{ q: L('Und für drei Würfel?', 'And for three dice?'), a: L('Dieselbe Methode.', 'The same method.') }]
  }, extra);
  X.registerInterview('wahrscheinlichkeit', 4, [
    base({
      id: 'w4-i1', title: L('Augensumme mindestens 9', 'A sum of at least 9'), difficulty: 1, tags: ['counting'],
      prompt: L('<p>Zwei faire Würfel: Wie wahrscheinlich ist eine Augensumme von mindestens 9?</p>', '<p>Two fair dice: how likely is a sum of at least 9?</p>'),
      answer: 10 / 36,
      mistakes: [{ value: 6 / 36, message: L('Das zählt nur 10 und mehr.', 'That counts only 10 or more.') }]
    }),
    base({
      id: 'w4-i2', title: L('Zweimal Kopf in Folge', 'Two heads in a row'), difficulty: 2, tags: ['recursion', 'expectation'],
      prompt: L('<p>Wie viele Würfe bis zweimal Kopf in Folge?</p>', '<p>How many tosses until two heads in a row?</p>'),
      answer: 6, tol: { abs: 0.01, rel: 0 }, percentHint: false, answerText: L('6 Würfe', '6 tosses'),
      mistakes: [{ value: 4, message: L('Ein Zahl nach Kopf beginnt von vorn.', 'A tail after a head starts you over.') }],
      hints: [L('Welche Zustände gibt es?', 'Which states are there?'), L('Eine Gleichung je Zustand.', 'One equation per state.'), L('Bedinge auf den nächsten Wurf.', 'Condition on the next toss.')],
      steps: [L('Zustände benennen.', 'Name the states.'), L('Gleichungen aufstellen.', 'Set up the equations.'), L('Lösen und prüfen.', 'Solve and check.')],
      solution: L('<p>\\(E_0 = 6\\): die Rekursion über Zustände.</p>', '<p>\\(E_0 = 6\\): the recursion over states.</p>'),
      followUps: [{ q: L('Und für dreimal Kopf?', 'And for three heads?'), a: L('Vierzehn Würfe.', 'Fourteen tosses.') },
        { q: L('Und für Kopf, dann Zahl?', 'And for head then tail?'), a: L('Vier Würfe.', 'Four tosses.') }]
    }),
    base({
      id: 'w4-i3', title: L('Einmal neu würfeln', 'One reroll'), difficulty: 3, tags: ['expectation'],
      prompt: L('<p>Welche Regel bringt beim einmaligen Neuwürfeln am meisten?</p>', '<p>Which rule pays most with one reroll?</p>'),
      type: 'choice', answer: 'b',
      options: [
        { value: 'a', label: L('Ab 3 behalten', 'Keep 3 or more'), why: L('Eine 3 liegt unter 3,5.', 'A 3 is below 3.5.') },
        { value: 'b', label: L('Ab 4 behalten', 'Keep 4 or more') }
      ]
    })
  ]);
  X.registerInterview('prozesse', 6, [base({
    id: 'sp6-i1', title: L('Ruin von 3 aus', 'Ruin from 3'), difficulty: 1, tags: ['martingale'],
    prompt: L('<p>Faire Irrfahrt ab 3, Stopp bei 0 oder 10: Wie wahrscheinlich ist 10?</p>', '<p>A fair walk from 3 stops at 0 or 10: how likely is 10?</p>'),
    answer: 0.3,
    mistakes: [{ value: 0.7, message: L('Das ist die Wahrscheinlichkeit für 0.', 'That is the probability of 0.') }]
  })]);
  return X;
}

const app = (lang, stored) => fixtures(loadApp(lang, { skip: noBank, stored }));
const json = (x) => JSON.parse(JSON.stringify(x));
const problem = (X, id) => X.locateInterview(id).problem;
const stored = (X) => JSON.parse(X.testStorage.getItem(STORE_KEY));
const interviewNode = (X, levelId) => X.levelExtras(X.levelById(levelId)).find((n) => n.href === '#/interview/' + levelId) || null;

// ---------- The stored record ----------

test('interview page: the record has the shape the mastery map reads', () => {
  const X = app('de');
  const r = json(X.interview.freshRecord());
  for (const key of ['solved', 'firstTry', 'hints', 'tutorHelp', 'viewed', 'steps', 'date']) assert.ok(key in r, key);
  assert.deepEqual([r.solved, r.firstTry, r.hints, r.tutorHelp, r.viewed, r.steps, r.date], [false, null, 0, false, false, {}, null]);
  // Looking creates nothing: the home page, the area page and the tool card read a learner without data.
  const before = X.testStorage.getItem(STORE_KEY);
  X.interview.recordOf('w4-i1');
  X.interview.summary();
  X.interview.nextProblem();
  X.areas.forEach((a) => a.levels.forEach((l) => X.levelExtras(l)));
  X.tools().forEach((t) => X.toolStatus(t));
  assert.equal(X.store.extra('interview'), null);
  assert.equal(X.testStorage.getItem(STORE_KEY), before);
});

test('interview page: answers are checked like practice tasks, and the first attempt is kept', () => {
  const X = app('de');
  const I = X.interview;
  const p2 = problem(X, 'w4-i2');
  const wrong = I.submit(p2, 4, '4', true);
  assert.equal(wrong.correct, false);
  assert.equal(wrong.message, 'Noch nicht richtig. Ein Zahl nach Kopf beginnt von vorn.');
  assert.deepEqual([wrong.record.solved, wrong.record.firstTry, wrong.record.attempts, wrong.record.input], [false, false, 1, '4']);
  assert.match(I.submit(p2, 7, '7', true).message, /^Noch nicht richtig \(Versuch 2\)\. Ein Hinweis könnte helfen\.$/);
  const right = I.submit(p2, 6, '6', true);
  assert.deepEqual([right.correct, right.message, right.record.solved, right.record.firstTry, right.record.attempts], [true, 'Richtig.', true, false, 3]);
  // A wrong first attempt is no help: solved without help.
  assert.equal(I.statusOf(right.record), 'clean');
  assert.equal(stored(X).extras.interview.problems['w4-i2'].solved, true, 'saved at once');
  assert.equal(stored(X).extras.interview.problems['w4-i2'].date, X.store.dayKey());

  const p1 = problem(X, 'w4-i1');
  assert.equal(I.submit(p1, 27.78, '27,78', true).message, 'Fast: Gib Wahrscheinlichkeiten als Dezimalzahl (z. B. 0,43) oder mit Prozentzeichen (43 %) ein.');
  assert.equal(I.submit(p1, 6 / 36, '6/36', true).message, 'Noch nicht richtig. Das zählt nur 10 und mehr.');
  assert.equal(I.submit(p1, 0.278, '0,278', true).correct, true, 'rounded to three digits');
  assert.equal(I.submit(problem(X, 'sp6-i1'), 0.3, '0,3', true).message, 'Richtig – beim ersten Versuch.');
  const p3 = problem(X, 'w4-i3');
  assert.equal(I.submit(p3, 'a', 'a', true).message, 'Eine 3 liegt unter 3,5.');
  assert.equal(I.submit(p3, 'b', 'b', true).correct, true);
  // The streak: once when a problem is begun, once when it is solved (once for sp6-i1, solved at the first attempt).
  assert.equal(stored(X).activity[X.store.dayKey()], 7);
});

test('interview page: hints, the solution and the interviewer\'s hint count as help only before solving', () => {
  const X = app('de');
  const I = X.interview;
  const p1 = problem(X, 'w4-i1');
  assert.equal(I.statusOf(I.recordOf(p1.id)), 'open');
  assert.equal(I.statusOf(I.saveReasoning(p1, 'Erst die Paare zählen.')), 'tried');
  assert.equal(I.openHint(p1, 1).hints, 1);
  assert.equal(I.openHint(p1, 2).hints, 2);
  assert.equal(I.openHint(p1, 1).hints, 2, 'never counts down');
  assert.equal(I.statusOf(I.submit(p1, 10 / 36, '10/36', true).record), 'helped');
  assert.equal(I.openHint(p1, 3).hints, 2, 'a hint after solving is no help');
  assert.equal(I.reveal(p1).viewed, false, 'the solution after solving is no help');
  assert.equal(I.noteHelp(p1).tutorHelp, false);

  const p2 = problem(X, 'w4-i2');
  assert.equal(I.noteHelp(p2).tutorHelp, true);
  assert.equal(I.statusOf(I.submit(p2, 6, '6', true).record), 'helped', 'a hint from the interviewer: solved with help');

  const p3 = problem(X, 'w4-i3');
  const viewed = I.reveal(p3);
  assert.equal(viewed.viewed, true);
  assert.equal(I.statusOf(viewed), 'viewed');
  assert.equal(I.statusOf(I.submit(p3, 'b', 'b', true).record), 'helped', 'solved after opening the solution');
  assert.deepEqual(json(I.summary()), { total: 4, solved: 3, clean: 0 });
});

test('interview page: stored progress is tidied, unknown fields and other records are kept, a reset clears one problem', () => {
  const X = app('de', {
    extras: {
      interview: { problems: {
        'w4-i1': { solved: 'yes', firstTry: 1, hints: -3, tutorHelp: true, steps: { 0: true, x: true, 2: false }, note: 'mine' },
        'w4-i2': { solved: true, firstTry: true, hints: 0, tutorHelp: false, viewed: false, steps: {}, date: '2026-11-01', attempts: 1 },
        'gone-i1': { solved: true }
      }, later: 1 },
      review: { levels: { 'wahrscheinlichkeit-4': { interval: 4 } } }
    }
  });
  const I = X.interview;
  const r1 = json(I.recordOf('w4-i1'));
  assert.deepEqual([r1.solved, r1.firstTry, r1.hints, r1.tutorHelp, r1.steps], [false, null, 0, true, { 0: true }]);
  assert.equal(I.statusOf(I.recordOf('w4-i2')), 'clean');

  I.tickStep(problem(X, 'w4-i1'), 1, true);
  I.openFollowUp(problem(X, 'w4-i1'), 0);
  const saved = stored(X).extras;
  assert.equal(saved.interview.problems['w4-i1'].note, 'mine', 'a field the page does not know survives');
  assert.deepEqual(saved.interview.problems['w4-i1'].steps, { 0: true, 1: true });
  assert.deepEqual(saved.interview.problems['w4-i1'].followUps, { 0: true });
  assert.deepEqual(saved.interview.problems['w4-i2'], { solved: true, firstTry: true, hints: 0, tutorHelp: false, viewed: false, steps: {}, date: '2026-11-01', attempts: 1 });
  assert.deepEqual(saved.interview.problems['gone-i1'], { solved: true }, 'a record of a problem that no longer exists is left alone');
  assert.equal(saved.interview.later, 1);
  assert.deepEqual(saved.review, { levels: { 'wahrscheinlichkeit-4': { interval: 4 } } });
  assert.equal(I.tickStep(problem(X, 'w4-i1'), 0, false).steps[0], undefined);

  I.reset(problem(X, 'w4-i1'));
  const after = stored(X).extras.interview.problems;
  assert.deepEqual(Object.keys(after).sort(), ['gone-i1', 'w4-i2']);
  assert.equal(I.statusOf(I.recordOf('w4-i1')), 'open');

  // The same progress loads again in a new app, as after a reload.
  const Y = app('en', { extras: stored(X).extras });
  assert.equal(Y.interview.statusOf(Y.interview.recordOf('w4-i2')), 'clean');
});

// ---------- Level path, tool card, addresses ----------

test('interview page: the level path and the tool card show how many problems are solved', () => {
  const X = app('de');
  const I = X.interview;
  assert.deepEqual(json(interviewNode(X, 'wahrscheinlichkeit-4')), {
    href: '#/interview/wahrscheinlichkeit-4', icon: '?', title: 'Interview-Aufgaben',
    meta: 'Optional · wie im Trading-Interview · 0/3 gelöst', state: 'is-extra', order: 100, seq: interviewNode(X, 'wahrscheinlichkeit-4').seq
  });
  const tool = X.tools().find((t) => t.id === 'interview');
  assert.equal(tool.href, '#/interview');
  assert.equal(X.toolStatus(tool), '0 von 4 gelöst');
  // Levels without problems get no node, planned levels included.
  X.areas.forEach((a) => a.levels.forEach((l) => {
    if (!['wahrscheinlichkeit-4', 'prozesse-6'].includes(l.id)) assert.equal(interviewNode(X, l.id), null, l.id);
  }));

  I.submit(problem(X, 'w4-i1'), 10 / 36, '10/36');
  I.noteHelp(problem(X, 'w4-i2'));
  I.submit(problem(X, 'w4-i2'), 6, '6');
  assert.equal(interviewNode(X, 'wahrscheinlichkeit-4').meta, 'Optional · wie im Trading-Interview · 2/3 gelöst, davon 1 mit Hilfe');
  I.submit(problem(X, 'w4-i3'), 'b', 'b');
  const done = interviewNode(X, 'wahrscheinlichkeit-4');
  assert.deepEqual([done.state, done.icon], ['is-done', '✓']);
  assert.equal(X.toolStatus(tool), '3 von 4 gelöst');
  assert.deepEqual(json(I.levelSummary(X.levelById('wahrscheinlichkeit-4'))), { total: 3, solved: 3, clean: 2 });

  // Without any problems the card shows no status and no level gets a node.
  const empty = loadApp('de', { skip: noBank });
  assert.equal(empty.toolStatus(empty.tools().find((t) => t.id === 'interview')), '');
  assert.equal(interviewNode(empty, 'wahrscheinlichkeit-4'), null);
});

test('interview page: addresses of the overview, a level, a problem and a problem id', () => {
  const X = app('de');
  const at = (...parts) => json(X.interview.locate(parts[0], parts[1], parts));
  const level = (r) => r && Object.assign({}, r, { level: r.level && r.level.id });
  assert.deepEqual(json(X.interview.locate(undefined, undefined, [])), { page: 'overview' });
  assert.deepEqual(level(at('wahrscheinlichkeit-4')), { page: 'level', level: 'wahrscheinlichkeit-4' });
  assert.deepEqual(level(at('wahrscheinlichkeit-4', '3')), { page: 'problem', level: 'wahrscheinlichkeit-4', index: 2 });
  assert.deepEqual(level(at('w4-i2')), { page: 'problem', level: 'wahrscheinlichkeit-4', index: 1 });
  assert.deepEqual(level(at('werkzeuge-1')), { page: 'level', level: 'werkzeuge-1' }, 'a level without problems has a page that says so');
  for (const bad of [['wahrscheinlichkeit-4', '0'], ['wahrscheinlichkeit-4', '4'], ['wahrscheinlichkeit-4', '01'], ['wahrscheinlichkeit-4', 'x'],
    ['no-such-level'], ['w4-i9'], ['wahrscheinlichkeit-4', '1', 'more']]) {
    assert.equal(at(...bad), null, bad.join('/'));
  }
  const route = X.routeFor('interview');
  assert.equal(route.title('wahrscheinlichkeit-4', '2'), 'Zweimal Kopf in Folge · Interview-Aufgaben');
  assert.equal(route.nav('wahrscheinlichkeit-4', '2'), 'wahrscheinlichkeit');
  assert.equal(route.nav(), 'training');
});

test('interview page: "up next" prefers a begun problem, then a completed level; the answer line is exact', () => {
  const X = app('de', { levels: { 'prozesse-6': { testPassed: true, testBest: 9, practiceSolved: 0, practiceStage: 1 } } });
  const I = X.interview;
  assert.equal(I.nextProblem().problem.id, 'sp6-i1', 'an open problem of a completed level comes first');
  I.saveReasoning(problem(X, 'w4-i3'), 'Schwelle bei 3,5?');
  assert.equal(I.nextProblem().problem.id, 'w4-i3', 'a begun problem comes before that');
  ['w4-i1', 'w4-i2', 'w4-i3', 'sp6-i1'].forEach((id) => I.reveal(problem(X, id)));
  I.submit(problem(X, 'w4-i1'), 10 / 36, '10/36');
  assert.equal(I.nextProblem().problem.id, 'w4-i2', 'last: a problem whose solution was only viewed');
  ['w4-i2', 'sp6-i1'].forEach((id) => I.submit(problem(X, id), problem(X, id).answer, ''));
  I.submit(problem(X, 'w4-i3'), 'b', 'b');
  assert.equal(I.nextProblem(), null);

  assert.equal(I.answerLine(problem(X, 'w4-i1')), '≈ 0,277778');
  assert.equal(I.answerLine(problem(X, 'w4-i2')), '6 Würfe');
  assert.equal(I.answerLine(problem(X, 'w4-i3')), 'Ab 4 behalten');
  assert.equal(I.answerLine(problem(X, 'sp6-i1')), '0,3');
  assert.equal(app('en').interview.answerLine(problem(app('en'), 'w4-i1')), '≈ 0.277778');
});

test('interview page: the English app shows no German', () => {
  const EN = app('en');
  const I = EN.interview;
  const strings = [].concat(Object.values(I.DIFFICULTY), Object.values(I.TAGS), Object.values(I.STATUS), ...I.HABITS);
  const tool = EN.tools().find((t) => t.id === 'interview');
  strings.push(tool.title, tool.blurb, EN.toolStatus(tool), interviewNode(EN, 'wahrscheinlichkeit-4').meta, interviewNode(EN, 'wahrscheinlichkeit-4').title,
    EN.routeFor('interview').title('wahrscheinlichkeit-4'));
  strings.push(I.submit(problem(EN, 'w4-i1'), 27.78, '27.78', true).message, I.submit(problem(EN, 'w4-i1'), 0.5, '0.5', true).message,
    I.submit(problem(EN, 'w4-i1'), 10 / 36, '10/36', true).message, I.submit(problem(EN, 'sp6-i1'), 0.3, '0.3', true).message);
  assertEnglish(strings, 'interview page');
  // Every tag of the schema has a name in both languages.
  const TAGS = ['counting', 'conditional', 'bayes', 'expectation', 'linearity', 'recursion', 'symmetry', 'variance', 'distribution',
    'markov', 'martingale', 'brownian', 'estimation', 'market-making', 'calculus', 'statistics', 'options'];
  assert.deepEqual(Object.keys(I.TAGS).sort(), TAGS.slice().sort());
});

// ---------- The interviewer ----------

// What only the interviewer's notes may hold before the problem is solved or its solution opened.
function secrets(T, p) {
  return [p.solution].concat(p.hints.slice(1), p.steps, p.followUps.map((f) => f.q), p.followUps.map((f) => f.a)).map(T.plain);
}

test('interviewer: private notes hold the answer, steps, hints, solution and follow-ups from the start', () => {
  const X = app('de');
  const T = X.tutor;
  const p = problem(X, 'w4-i2');
  const ctx = T.interviewContext(p, { hintsShown: 1 }, { where: 'Wahrscheinlichkeit › Level 4 › interview problem 2 of 3' });
  assert.deepEqual([ctx.kind, ctx.mode, ctx.unlocked], ['interview', 'interview', false]);
  assert.deepEqual(json(T.policy(ctx)), { available: true, unlocked: false });
  assert.equal(ctx.notes.answer, '6 Würfe (= 6)');
  assert.deepEqual(json(ctx.notes.followUps), [{ q: 'Und für dreimal Kopf?', a: 'Vierzehn Würfe.' }, { q: 'Und für Kopf, dann Zahl?', a: 'Vier Würfe.' }]);

  const req = T.buildRequest(ctx, [], '');
  assert.ok(req.system.startsWith(T.INTERVIEWER) && !req.system.includes(T.SYSTEM));
  assert.ok(req.system.includes('Reply in German') && req.system.includes('"du"'));
  const notes = req.prompt.slice(req.prompt.indexOf('# Your private notes'), req.prompt.indexOf('# Interview status'));
  assert.ok(notes.includes('Answer: 6 Würfe (= 6)'), notes);
  for (const s of secrets(T, p).concat(T.plain(p.hints[0]))) assert.ok(notes.includes(s), 'notes lack: ' + s);
  assert.ok(notes.includes('- 4: Ein Zahl nach Kopf beginnt von vorn.'));
  // What the page shows is described apart from the notes: only the opened hint, nothing of the solution.
  const shown = T.describe(ctx);
  assert.ok(shown.includes(T.plain(p.hints[0])) && shown.includes('1 of 3 hints opened'));
  for (const s of secrets(T, p)) assert.ok(!shown.includes(s), 'the page record leaks: ' + s);
  assert.ok(shown.includes('Kind: interview problem') && !/undefined|NaN/.test(req.prompt), shown);

  // A choice problem: the right option and why the others are wrong.
  const choice = T.buildRequest(T.interviewContext(problem(X, 'w4-i3'), {}, {}), [], '').prompt;
  assert.ok(choice.includes('Answer: Ab 4 behalten') && choice.includes('Why the other options are wrong: - Ab 3 behalten: Eine 3 liegt unter 3,5.'), choice);
});

test('interviewer: cards, tasks and activity pages keep the tutor\'s role and get no notes', () => {
  const X = app('de');
  const T = X.tutor;
  const p = problem(X, 'w4-i2');
  const card = X.cardLessons['w1-zufall'].cards.find((c) => c.type === 'number');
  const task = X.practiceGenerators(X.levelOf('wahrscheinlichkeit', 1))[0].gen(X.random.createRng(4));
  const contexts = [
    T.cardContext(card, {}, { mode: 'lesson', where: 'x' }),
    T.taskContext(task, {}, { mode: 'practice', where: 'x' }),
    // The same problem handed to a task card is a task like any other: its key waits for solved or revealed.
    T.taskContext(p, {}, { mode: 'practice', where: 'x' }),
    T.activityContext({ title: 'Spiel', unlocked: false, reference: 'Fair value 7' })
  ];
  for (const ctx of contexts) {
    assert.equal(ctx.notes, undefined, ctx.kind);
    assert.equal(ctx.reference, undefined, ctx.kind);
    const req = T.buildRequest(ctx, [], 'Wie fange ich an?');
    assert.ok(req.system.startsWith(T.SYSTEM) && !req.system.includes(T.INTERVIEWER), ctx.kind);
    assert.ok(!/private notes|interviewer/i.test(req.prompt) && req.prompt.includes('Discussion locked'), ctx.kind);
    assert.equal(T.readReply(ctx, '[hint] Try a smaller case.').text, '[hint] Try a smaller case.', 'replies about cards and tasks are not touched');
    assert.equal(T.countsAsHelp(ctx, { hint: false }), T.countsAsHelp(ctx));
  }
  const asTask = T.describe(contexts[2]) + JSON.stringify(contexts[2]);
  for (const s of secrets(T, p).concat(T.plain(p.hints[0]))) assert.ok(!asTask.includes(s), 'the task leaks: ' + s);
  const solved = T.buildRequest(T.taskContext(p, { solved: true }, { mode: 'practice' }), [], 'Warum?');
  assert.ok(solved.system.startsWith(T.SYSTEM) && solved.prompt.includes('Reference for you'));
});

test('interviewer: it opens, carries on, asks the follow-ups and debriefs as the record says', () => {
  const X = app('de');
  const T = X.tutor;
  const p = problem(X, 'w4-i2');
  const open = T.interviewContext(p, {}, {});
  const first = T.buildRequest(open, [], '').prompt;
  assert.ok(first.includes('# Your turn\nThe candidate has just started the interview') && first.includes('(The interview has not begun.)'));
  assert.ok(first.includes('In progress: the candidate has not solved the problem.'));
  const history = Array.from({ length: 40 }, (_, k) => ({ role: k % 2 ? 'tutor' : 'user', text: 'msg' + k, hint: k === 39 }));
  const later = T.buildRequest(open, history, 'Ich glaube, es sind sechs.').prompt;
  assert.ok(later.endsWith("# The candidate's new message\nIch glaube, es sind sechs."));
  assert.ok(later.includes('Interviewer (gave a hint): msg39') && later.includes('Candidate: msg10') && !later.includes('msg9\n'));
  assert.ok(T.buildRequest(open, history, '').prompt.includes('has not written anything new'));

  const solved = T.buildRequest(T.interviewContext(p, { solved: true }, {}), history, '').prompt;
  assert.ok(solved.includes('Then go through the follow-up questions one at a time, then give the debrief.'));
  // A right answer is not enough: the candidate explains how they got there before the follow-ups.
  assert.ok(solved.includes('If they have not yet explained how they got it, ask them to walk you through it first.'));
  assert.ok(solved.includes('Key steps the candidate ticked as "Hatte ich" in the page\'s self-check: none so far'));
  const revealed = T.buildRequest(T.interviewContext(p, { revealed: true, steps: [2, 0, 7] }, {}), [], '').prompt;
  assert.ok(revealed.includes('opened the worked solution without solving') && revealed.includes('walk you through the solution'));
  assert.ok(revealed.includes('self-check: 1, 3 (of 3)'), 'ticked steps, numbered from 1, unknown ones dropped');

  const EN = app('en');
  const en = EN.tutor.buildRequest(EN.tutor.interviewContext(problem(EN, 'w4-i2'), { hintsShown: 2, solved: true, followUps: [1] }, { where: 'Probability › Level 4' }), [], '');
  assert.ok(en.system.includes('Reply in English.') && en.prompt.includes('Follow-up model answers the candidate has opened on the page: 2'));
  assertEnglish([en.system, en.prompt], 'interviewer request');
});

test('interviewer: the record passes on what the candidate did on the page', () => {
  const X = app('de');
  const T = X.tutor;
  const ctx = T.interviewContext(problem(X, 'w4-i2'), {
    attempts: [{ answer: '4', result: 'wrong', feedback: 'Noch nicht richtig.' }],
    earlierAttempts: 2, hintsShown: 9, draft: '5', reasoning: '  Zustände 0, K, KK  ', helped: true
  }, { where: 'hier' });
  const text = T.describe(ctx);
  assert.ok(text.includes('Answers submitted in the answer box: 1. "4" → wrong; feedback shown: "Noch nicht richtig."'), text);
  assert.ok(text.includes('2 answers were submitted on an earlier visit'));
  assert.ok(text.includes('Current unsubmitted input in the answer box: "5"'));
  assert.ok(text.includes('(from the page\'s box "Deine Überlegung"): Zustände 0, K, KK'));
  assert.ok(text.includes('the candidate has had a hint from the interviewer'));
  assert.equal(ctx.hints.length, 3, 'never more hints than the problem has');
  assert.ok(!text.includes('Key steps the candidate ticked'), 'the self-check is not on the page before solving');
  assert.equal(T.interviewContext(problem(X, 'w4-i2'), { draft: '6', solved: true }, {}).draft, '');
});

test('interviewer: small answers and mistakes keep their significant digits in the notes', () => {
  // Rounded to a fixed number of decimals, a tail probability read "0,000123" and its typical mistake "0".
  const X = app('de');
  const L = X.L;
  X.registerInterview('prozesse', 7, [{
    id: 'sp7-i1', title: 'Klein', difficulty: 1, tags: ['counting'], prompt: '<p>?</p>',
    answer: 1 / 8100, mistakes: [{ value: 1 / 24300, message: L('Ein Faktor 3 fehlt.', 'A factor 3 is missing.') }],
    hints: ['a', 'b'], steps: ['a', 'b'], solution: '<p>s</p>', followUps: [{ q: 'q', a: 'a' }]
  }]);
  const notes = X.tutor.buildRequest(X.tutor.interviewContext(problem(X, 'sp7-i1'), {}, {}), [], '').prompt;
  assert.ok(notes.includes('Answer: 0,000123457\n'), notes);
  assert.ok(notes.includes('- 0,0000411523: Ein Faktor 3 fehlt.'), notes);
  const EN = app('en');
  EN.registerInterview('prozesse', 7, [Object.assign({}, problem(X, 'sp7-i1'), { answer: 1234567.891, mistakes: [] })]);
  assert.ok(EN.tutor.buildRequest(EN.tutor.interviewContext(problem(EN, 'sp7-i1'), {}, {}), [], '').prompt.includes('Answer: 1,234,570\n'));
});

test('interviewer: only a reply marked as a hint counts as help, and only before solving', () => {
  const X = app('de');
  const T = X.tutor;
  const ctx = T.interviewContext(problem(X, 'w4-i2'), {}, {});
  assert.deepEqual(json(T.readReply(ctx, '[hint]\nWelche Zustände gibt es?')), { text: 'Welche Zustände gibt es?', hint: true });
  assert.deepEqual(json(T.readReply(ctx, '**[Hint]** Probier einen kleinen Fall.')), { text: 'Probier einen kleinen Fall.', hint: true });
  assert.deepEqual(json(T.readReply(ctx, 'Warum genau sechs?')), { text: 'Warum genau sechs?', hint: false });
  assert.equal(T.countsAsHelp(ctx, { hint: true }), true);
  assert.equal(T.countsAsHelp(ctx, { hint: false }), false, 'questions and probing are no help');
  assert.equal(T.countsAsHelp(ctx), false);
  for (const state of [{ solved: true }, { revealed: true }]) {
    const after = T.interviewContext(problem(X, 'w4-i2'), state, {});
    assert.ok(T.policy(after).available && T.policy(after).unlocked);
    assert.equal(T.countsAsHelp(after, { hint: true }), false);
  }
  // A practice task keeps its rule: any reply before solving counts.
  const task = T.taskContext(X.practiceGenerators(X.levelOf('wahrscheinlichkeit', 1))[0].gen(X.random.createRng(1)), {}, { mode: 'practice' });
  assert.equal(T.countsAsHelp(task), true);
});
