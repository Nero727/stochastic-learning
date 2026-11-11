/* Structural checks for the interview problem bank (schema: docs/AUTHORING.md). Run with: node --test app/tests/ */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, checkTask, texts, assertEnglish } = require('./helpers.js');

const SL = loadApp('de');
const EN = loadApp('en');

const TAGS = ['counting', 'conditional', 'bayes', 'expectation', 'linearity', 'recursion', 'symmetry', 'variance', 'distribution',
  'markov', 'martingale', 'brownian', 'estimation', 'market-making', 'calculus', 'statistics', 'options'];

const allLevels = (app) => app.areas.reduce((all, a) => all.concat(a.levels), []);
const isText = (x) => typeof x === 'string' && x.trim().length > 0;

// Every text of a problem that a learner or the interviewer may read.
function problemTexts(p) {
  return texts([p.title, p.prompt, p.unit, p.answerText, p.hints, p.steps, p.solution,
    (p.mistakes || []).map((m) => m.message), (p.options || []).map((o) => [o.label, o.why]),
    (p.followUps || []).map((f) => [f.q, f.a])], []);
}

function checkProblem(app, level, p, where) {
  const prefix = app.areaById(level.area).prefix + level.n;
  assert.ok(p && typeof p === 'object', where + ': not a problem');
  assert.match(String(p.id), new RegExp('^' + prefix + '-i[1-9]\\d*$'), where + ': the id must read ' + prefix + '-i<k>');

  assert.ok(isText(p.title), where + ': title');
  assert.ok(p.title.length <= 60, where + ': the title has ' + p.title.length + ' characters, at most 60 are allowed');
  assert.ok(!/[<\\]/.test(p.title), where + ': the title is plain text, without HTML or TeX');
  assert.ok([1, 2, 3].includes(p.difficulty), where + ': difficulty must be 1, 2 or 3');
  assert.ok(Array.isArray(p.tags) && p.tags.length >= 1 && p.tags.length <= 3, where + ': one to three tags');
  p.tags.forEach((tag) => assert.ok(TAGS.includes(tag), where + ': unknown tag "' + tag + '"'));
  assert.equal(new Set(p.tags).size, p.tags.length, where + ': a tag is listed twice');
  assert.ok(isText(p.prompt), where + ': prompt');

  if (p.type === 'choice') {
    assert.ok(Array.isArray(p.options) && p.options.length >= 2, where + ': a choice problem needs options');
    const values = p.options.map((o) => o.value);
    assert.equal(new Set(values).size, values.length, where + ': duplicate option values');
    assert.ok(values.includes(p.answer), where + ': the answer is not among the options');
    p.options.forEach((o, i) => {
      assert.ok(isText(o.label), where + ': option ' + (i + 1) + ' needs a label');
      if (o.value !== p.answer) assert.ok(isText(o.why), where + ': wrong option ' + (i + 1) + ' needs a why');
    });
    assert.equal(p.mistakes, undefined, where + ': mistakes belong to numeric problems; a choice problem explains its options with why');
  } else {
    assert.ok(p.type === undefined || p.type === 'number', where + ': type must be "choice", "number" or absent');
    assert.ok(Number.isFinite(p.answer), where + ': the answer must be a finite number, got ' + p.answer);
    if (p.tol !== undefined) {
      assert.ok(p.tol && typeof p.tol === 'object', where + ': tol');
      for (const key of Object.keys(p.tol)) assert.ok(['abs', 'rel'].includes(key) && Number.isFinite(p.tol[key]) && p.tol[key] >= 0, where + ': tol.' + key);
    }
    assert.ok(p.mistakes === undefined || Array.isArray(p.mistakes), where + ': mistakes must be a list');
    (p.mistakes || []).forEach((m, i) => {
      assert.ok(m && Number.isFinite(m.value) && isText(m.message), where + ': mistake ' + (i + 1) + ' needs a value and a message');
      // Also catches a mistake that agrees with the answer to three significant digits, which the checker cannot tell apart.
      assert.ok(!app.ui.isCorrect(m.value, p), where + ': mistake ' + (i + 1) + ' (' + m.value + ') would be accepted as correct (answer ' + p.answer + ')');
    });
  }
  // As for practice tasks: the exact and the rounded answer are accepted, a listed mistake is not.
  checkTask(app, p, where);

  if (p.unit !== undefined) assert.ok(isText(p.unit), where + ': unit');
  if (p.answerText !== undefined) assert.ok(isText(p.answerText), where + ': answerText');
  assert.ok(Array.isArray(p.hints) && p.hints.length >= 2 && p.hints.length <= 3 && p.hints.every(isText), where + ': two or three hints');
  assert.ok(Array.isArray(p.steps) && p.steps.length >= 2 && p.steps.length <= 5 && p.steps.every(isText), where + ': two to five key steps');
  assert.ok(isText(p.solution), where + ': solution');
  assert.ok(Array.isArray(p.followUps) && p.followUps.length >= 1 && p.followUps.length <= 3, where + ': one to three follow-up questions');
  p.followUps.forEach((f, i) => assert.ok(f && isText(f.q) && isText(f.a), where + ': follow-up ' + (i + 1) + ' needs q and a'));
  for (const s of problemTexts(p)) assert.ok(!/undefined|NaN/.test(s), where + ': text contains undefined or NaN: ' + s.slice(0, 120));
}

// What must not depend on the language: ids, answers and the shape of a problem.
const shape = (p) => JSON.stringify([p.id, p.type || 'number', p.answer, p.tol || null, p.difficulty, p.tags,
  (p.options || []).map((o) => o.value), (p.mistakes || []).map((m) => m.value),
  (p.hints || []).length, (p.steps || []).length, (p.followUps || []).length]);

// One test per level, so authors can filter by level id.
for (const level of allLevels(SL).filter((l) => l.interview.length)) {
  test(`interview problems of ${level.id}`, () => {
    const problems = SL.interviewProblems(level);
    assert.ok(problems.length >= 3 && problems.length <= 4, level.id + ': three or four problems per level, has ' + problems.length);
    problems.forEach((p, i) => checkProblem(SL, level, p, level.id + ' problem ' + (i + 1) + ' (' + (p && p.id) + ')'));
    const difficulties = Array.from(problems, (p) => p.difficulty);
    assert.deepEqual(difficulties, difficulties.slice().sort((a, b) => a - b), level.id + ': problems rise in difficulty');
  });

  test(`English interview problems of ${level.id}`, () => {
    const problems = EN.interviewProblems(level.id);
    assert.deepEqual(Array.from(problems, shape), Array.from(SL.interviewProblems(level), shape), level.id + ': German and English differ in more than the texts');
    problems.forEach((p, i) => {
      const where = 'EN ' + level.id + ' problem ' + (i + 1) + ' (' + p.id + ')';
      checkProblem(EN, EN.levelById(level.id), p, where);
      assertEnglish(problemTexts(p), where);
    });
  });
}

test('interview problems: ids are unique across the course', () => {
  for (const app of [SL, EN]) {
    const seen = new Map();
    for (const level of allLevels(app)) {
      for (const p of app.interviewProblems(level)) {
        assert.ok(!seen.has(p.id), 'interview problem id ' + p.id + ' is used in ' + seen.get(p.id) + ' and in ' + level.id);
        seen.set(p.id, level.id);
        assert.equal(app.locateInterview(p.id).level, level);
      }
    }
  }
  assert.deepEqual(allLevels(EN).map((l) => l.interview.length), allLevels(SL).map((l) => l.interview.length));
});

test('interview registry: problems are filed under their level, whenever they are registered', () => {
  const X = loadApp('de');
  const level = X.levelOf('maerkte', 2);
  const before = X.interviewProblems(level).length;
  const problem = (k, extra) => Object.assign({
    id: 'm2-i9' + k,
    title: 'Fixture ' + k,
    difficulty: 2,
    tags: ['statistics'],
    prompt: '<p>How many?</p>',
    answer: 14,
    tol: { abs: 0.01, rel: 0 },
    percentHint: false,
    mistakes: [{ value: 8, message: 'That is the answer for one head.' }],
    hints: ['Think of states.', 'Write one equation per state.'],
    steps: ['Name the states.', 'Solve the equations.'],
    solution: '<p>Fourteen.</p>',
    followUps: [{ q: 'And for three?', a: 'Thirty.' }]
  }, extra);

  X.registerInterview('maerkte', 2, [problem(1), problem(2)]);
  X.registerInterview('maerkte', 2, [problem(3, { type: 'choice', answer: 'b', mistakes: undefined, options: [{ value: 'a', label: 'A', why: 'No.' }, { value: 'b', label: 'B' }] })]);
  const list = X.interviewProblems(level);
  assert.deepEqual(Array.from(list.slice(before), (p) => p.id), ['m2-i91', 'm2-i92', 'm2-i93']);
  assert.deepEqual(X.interviewProblems('maerkte-2').map((p) => p.id), list.map((p) => p.id), 'a level id works as well');
  list.pop();
  assert.equal(X.interviewProblems(level).length, before + 3, 'the list handed out is a copy');
  const found = X.locateInterview('m2-i92');
  assert.equal(found.level, level);
  assert.equal(found.problem.id, 'm2-i92');
  assert.equal(found.index, before + 1);
  assert.equal(X.locateInterview('m2-i999'), null);
  assert.equal(X.interviewProblems('no-such-level').length, 0);
  assert.equal(X.interviewProblems(null).length, 0);
  assert.throws(() => X.registerInterview('maerkte', 9, []), /there is no level maerkte 9/);
  assert.throws(() => X.registerInterview('nirgends', 1, []), /there is no level nirgends 1/);

  // The fixtures pass the checks that real problems get, and a problem is a task: the usual checker applies.
  X.interviewProblems(level).slice(before).forEach((p) => checkProblem(X, level, p, p.id));
  assert.equal(X.ui.isCorrect(14, problem(1)), true);
  assert.equal(X.ui.isCorrect(8, problem(1)), false);

  // What the checks catch.
  const rejects = (extra, pattern) => assert.throws(() => checkProblem(X, level, problem(4, extra), 'fixture'), pattern);
  rejects({ id: 'w2-i1' }, /the id must read m2-i<k>/);
  rejects({ title: 'x'.repeat(61) }, /at most 60/);
  rejects({ title: 'A <b>bold</b> title' }, /plain text/);
  rejects({ difficulty: 4 }, /difficulty/);
  rejects({ tags: [] }, /one to three tags/);
  rejects({ tags: ['dice'] }, /unknown tag/);
  rejects({ answer: NaN }, /finite number/);
  rejects({ answer: 1 / 0 }, /finite number/);
  rejects({ mistakes: [{ value: 14.001, message: 'Too close to tell apart.' }] }, /would be accepted as correct/);
  rejects({ mistakes: [{ value: 14, message: 'The answer itself.' }] }, /would be accepted as correct/);
  rejects({ hints: ['Only one.'] }, /two or three hints/);
  rejects({ steps: ['Only one.'] }, /two to five key steps/);
  rejects({ solution: '' }, /solution/);
  rejects({ followUps: [] }, /follow-up/);
  rejects({ followUps: [{ q: 'Question without an answer?' }] }, /needs q and a/);
  rejects({ type: 'choice', answer: 'c', mistakes: undefined, options: [{ value: 'a', label: 'A', why: 'No.' }, { value: 'b', label: 'B' }] }, /not among the options/);
  rejects({ type: 'choice', answer: 'b', mistakes: undefined, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }, /needs a why/);
  assert.throws(() => assertEnglish(problemTexts(problem(5, { hints: ['Denke an Zustände.', 'One equation per state.'] })), 'fixture'), /German left in English text/);
});
