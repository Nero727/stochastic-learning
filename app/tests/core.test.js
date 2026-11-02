/* Run with: node --test app/tests/ */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', 'js');
const SCRIPTS = [
  'core/random.js',
  'core/stats.js',
  'core/expr.js',
  'core/ui.js',
  'core/charts.js',
  'core/store.js',
  'core/i18n.js',
  'tutor.js',
  'curriculum.js',
  'course.js',
  'widgets.js',
  'lessons/poisson-1-zaehlen.js',
  'lessons/poisson-2-warten.js',
  'lessons/poisson-3-mischen.js',
  'lessons/poisson-4-schaetzen.js',
  'lessons/poisson-5-pruefen.js',
  'CONTENT',
  'player.js',
  'levels.js'
];

// Every file in js/content/ is a level; new levels are picked up without editing this list.
const CONTENT = fs.readdirSync(path.join(ROOT, 'content')).filter((f) => f.endsWith('.js')).sort().map((f) => 'content/' + f);

// Loads all scripts into a fresh context whose stored progress selects the language.
// A content file that fails to load is recorded instead of stopping every other test.
function loadApp(lang) {
  const stored = JSON.stringify({ version: 1, lang });
  const context = { console, localStorage: { getItem: () => stored, setItem() {} } };
  context.window = context;
  vm.createContext(context);
  const failures = {};
  for (const entry of SCRIPTS) {
    for (const file of entry === 'CONTENT' ? CONTENT : [entry]) {
      const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
      if (entry !== 'CONTENT') {
        vm.runInContext(code, context, { filename: file });
        continue;
      }
      try {
        vm.runInContext(code, context, { filename: file });
      } catch (err) {
        failures[file] = err.stack || String(err);
      }
    }
  }
  context.SL.loadFailures = failures;
  return context.SL;
}

const SL = loadApp('de');
const EN = loadApp('en');

for (const file of CONTENT) {
  test(`content file ${file} loads`, () => {
    assert.ok(!SL.loadFailures[file], 'German: ' + SL.loadFailures[file]);
    assert.ok(!EN.loadFailures[file], 'English: ' + EN.loadFailures[file]);
  });
}
const S = SL.stats;

function near(actual, expected, tol, label) {
  assert.ok(Math.abs(actual - expected) <= tol, `${label || ''}: ${actual} not within ${tol} of ${expected}`);
}

test('answer parser accepts German decimals, percent and expressions', () => {
  const cases = [
    ['0,05', 0.05],
    ['5 %', 0.05],
    ['4,3%', 0.043],
    ['1-exp(-1,5)', 1 - Math.exp(-1.5)],
    ['ln2/1.2', Math.LN2 / 1.2],
    ['ln(2)/1,2', Math.LN2 / 1.2],
    ['e^-3', Math.exp(-3)],
    ['2e^-3', 2 * Math.exp(-3)],
    ['1e-3', 0.001],
    ['sqrt(25)/10', 0.5],
    ['1,96·√25/10', 0.98],
    ['2^-1', 0.5],
    ['-3^2', -9],
    ['3(1+2)', 9],
    ['2pi', 2 * Math.PI],
    ['1 − 13·exp(−4)', 1 - 13 * Math.exp(-4)],
    ['13 983 816', 13983816],
    ['3.628.800', 3628800],
    ['3,628,800', 3628800],
    ['1.234,5', 1234.5],
    ['1,234.5', 1234.5],
    ['2 · 1 000', 2000],
    ['1 234,5', 1234.5],
    ['1.000', 1],
    ['0,125', 0.125]
  ];
  for (const [input, expected] of cases) {
    const r = SL.expr.evaluate(input);
    assert.ok(r.ok, `${input}: ${r.error}`);
    near(r.value, expected, 1e-12, input);
  }
  for (const bad of ['', 'abc', '1+', '(2', '1/0', 'exp(', '2 3', '1234 567']) {
    assert.equal(SL.expr.evaluate(bad).ok, false, bad);
  }
});

test('whole-number answers do not accept a neighbouring whole number', () => {
  const close = SL.ui.isClose;
  assert.equal(close(119, 120), false);
  assert.equal(close(119, 120, { abs: 0.01 }), false);
  assert.equal(close(899, 900, { abs: 0.5 }), false);
  assert.equal(close(120.3, 120), true);
  assert.equal(close(0.333, 1 / 3), true);
  assert.equal(close(3630000, 3628800, { abs: 1200.01, rel: 0 }), true, 'an explicit tolerance still applies');
  assert.equal(close(237, 240, { rel: 0.02 }), true, 'an explicit relative tolerance still applies');
});

test('probabilities below 1 do not accept 1, and diagnosed mistakes win over rounding', () => {
  const close = SL.ui.isClose;
  assert.equal(close(1, 0.997), false);
  assert.equal(close(1.005, 0.999), false);
  assert.equal(close(0.997, 0.997), true);
  assert.equal(close(0.5, 0.503), true, 'ordinary rounding still passes');
  const task = { answer: 0.815, mistakes: [{ value: 0.81, message: 'second path missing' }] };
  assert.equal(SL.ui.isCorrect(0.815, task), true);
  assert.equal(SL.ui.isCorrect(0.81, task), false);
  assert.equal(SL.ui.closestMistake(0.81, task).message, 'second path missing');
  assert.equal(SL.ui.isCorrect(0.816, task), true, 'an input nearer the answer counts');
});

test('distribution functions', () => {
  let total = 0;
  for (let k = 0; k < 60; k += 1) total += S.poissonPmf(k, 7.5);
  near(total, 1, 1e-12, 'pmf sums to one');
  near(S.poissonPmf(0, 3), Math.exp(-3), 1e-15, 'P(N=0)');
  near(S.poissonCdf(2, 2.4), Math.exp(-2.4) * (1 + 2.4 + 2.88), 1e-12, 'cdf');
  near(S.binomialPmf(3, 4, 0.75), 4 * 0.75 ** 3 * 0.25, 1e-12, 'binomial');
  near(S.erlangCdf(3, 0.4, 10), 1 - 13 * Math.exp(-4), 1e-12, 'erlang');
  near(S.normalQuantile(0.975), 1.959964, 1e-5, 'z 97.5%');
  near(S.normalQuantile(0.05), -1.644854, 1e-5, 'z 5%');
  near(S.logGamma(10), Math.log(362880), 1e-10, 'logGamma');
  near(S.factorial(8), 40320, 0, 'factorial');
});

test('rate confidence intervals', () => {
  const ci0 = S.poissonRateCI(0, 10, 0.9, 'exact');
  near(ci0.lo, 0, 0, 'exact lower for N=0');
  near(ci0.hi, -Math.log(0.05) / 10, 1e-6, 'exact upper for N=0');
  // Garwood interval for N = 10, T = 1, 95 %: [4.7954, 18.3904].
  const ci = S.poissonRateCI(10, 1, 0.95, 'exact');
  near(ci.lo, 4.7954, 1e-3, 'Garwood lower');
  near(ci.hi, 18.3904, 1e-3, 'Garwood upper');
  const normal = S.poissonRateCI(25, 10, 0.95, 'normal');
  near(normal.hi - 2.5, 1.959964 * 5 / 10, 1e-5, 'normal half width');
});

test('descriptive statistics', () => {
  const xs = [2, 4, 4, 4, 5, 5, 7, 9];
  near(S.mean(xs), 5, 1e-12);
  near(S.variance(xs), 32 / 7, 1e-12);
  near(S.median(xs), 4.5, 1e-12);
  // Arrays from the VM realm have a different prototype, hence Array.from.
  assert.deepEqual(Array.from(S.countsPerWindow([0.1, 0.5, 1.2, 2.9, 3.0], 3, 1)), [2, 1, 1]);
  assert.deepEqual(Array.from(S.gaps([1, 3, 6])), [2, 3]);
  const hist = S.histogram([0.1, 0.5, 0.9, 1.5], 0, 1, 2);
  assert.deepEqual(Array.from(hist.counts), [1, 2]);
  assert.equal(hist.outside, 1);
});

test('random generators reproduce their target moments', () => {
  const rng = SL.random.createRng(123);
  const n = 200000;
  const exps = Array.from({ length: n }, () => rng.exponential(2));
  near(S.mean(exps), 0.5, 0.01, 'exponential mean');
  for (const m of [0.7, 3, 47]) {
    const xs = Array.from({ length: 100000 }, () => rng.poisson(m));
    near(S.mean(xs), m, 0.02 * m + 0.02, 'poisson mean ' + m);
    near(S.variance(xs), m, 0.04 * m + 0.03, 'poisson variance ' + m);
  }
  const gam = Array.from({ length: 100000 }, () => rng.gamma(4, 8));
  near(S.mean(gam), 0.5, 0.01, 'gamma mean');
  near(S.variance(gam), 4 / 64, 0.003, 'gamma variance');
  const a = SL.random.createRng(99);
  const b = SL.random.createRng(99);
  assert.equal(a.uniform(), b.uniform(), 'seeded generators are reproducible');
});

test('arrival processes have the intended long-run rate', () => {
  const rng = SL.random.createRng(7);
  const horizon = 20000;
  near(SL.random.poissonArrivals(rng, 2, horizon).length / horizon, 2, 0.05, 'poisson');
  near(SL.random.hawkesArrivals(rng, 0.8, 0.6, 3, horizon).length / horizon, 2, 0.12, 'hawkes');
  near(SL.random.inhomogeneousArrivals(rng, (t) => 2 * (1 + 0.8 * Math.sin(t / 10)), 3.6, horizon).length / horizon, 2, 0.06, 'inhomogeneous');
  const reg = SL.random.gammaRenewalArrivals(rng, 2, 4, horizon);
  near(reg.length / horizon, 2, 0.05, 'gamma renewal');
  const g = S.gaps(reg);
  near(S.sd(g) / S.mean(g), 0.5, 0.02, 'gamma renewal CV');
});

const lessonIds = Object.keys(SL.lessons);

test('all five Poisson lessons are registered in order', () => {
  assert.deepEqual(Array.from(SL.modules.poisson.lessons), ['poisson-zaehlen', 'poisson-warten', 'poisson-mischen', 'poisson-schaetzen', 'poisson-pruefen']);
});

function checkTask(task, where) {
  const text = [task.prompt, task.solution].concat(task.hints || []).join(' ');
  assert.ok(!/NaN|undefined|Infinity/.test(text), `${where}: text contains NaN/undefined: ${text.slice(0, 200)}`);
  if (task.type === 'choice') {
    assert.ok(task.options.some((o) => o.value === task.answer), `${where}: choice answer not among options`);
    return;
  }
  assert.ok(Number.isFinite(task.answer), `${where}: answer ${task.answer}`);
  // A learner who rounds a non-integer result to three significant digits must pass; counts are exact.
  if (!Number.isInteger(task.answer)) {
    const rounded = Number(task.answer.toPrecision(3));
    assert.ok(SL.ui.isCorrect(rounded, task), `${where}: rounded answer ${rounded} rejected (exact ${task.answer})`);
  }
  assert.ok(SL.ui.isCorrect(task.answer, task), `${where}: exact answer rejected`);
  // A diagnosed mistake is never accepted as correct, however close it lands to the answer,
  // unless both agree to three significant digits.
  for (const m of task.mistakes || []) {
    if (Number(m.value.toPrecision(3)) !== Number(task.answer.toPrecision(3))) {
      assert.ok(!SL.ui.isCorrect(m.value, task), `${where}: mistake value ${m.value} would count as correct (${task.answer})`);
    }
  }
}

for (const id of lessonIds) {
  test(`calculation tasks of ${id} are well-formed`, () => {
    const lesson = SL.lessons[id];
    lesson.calculate.generators.forEach((gen, gi) => {
      for (let seed = 1; seed <= 300; seed += 1) checkTask(gen(SL.random.createRng(seed)), `${id} gen ${gi} seed ${seed}`);
    });
  });

  test(`apply scenario of ${id} is well-formed`, () => {
    const lesson = SL.lessons[id];
    for (let seed = 1; seed <= 100; seed += 1) {
      const built = lesson.apply.build(SL.random.createRng(seed));
      assert.ok(built.tasks.length >= 3, `${id}: at least three tasks`);
      assert.ok(!/NaN|undefined/.test(built.intro), `${id} seed ${seed}: intro`);
      built.tasks.forEach((t, i) => checkTask(t, `${id} apply seed ${seed} task ${i}`));
    }
    for (const key of ['random', 'info', 'assumptions', 'falsify']) assert.ok(lesson.apply.reflection[key], `${id}: reflection ${key}`);
  });

  test(`prediction feedback of ${id} covers every option`, () => {
    const p = SL.lessons[id].predict;
    const values = p.kind === 'slider' ? [p.slider.min, p.slider.value, p.slider.max] : p.options.map((o) => o.value);
    for (const v of values) {
      const html = p.feedback(v);
      assert.ok(html && !/undefined|NaN/.test(html), `${id}: feedback for ${v}`);
    }
  });
}

// ---------- Version 2: areas, levels and card lessons ----------

test('three areas with eight levels each and unique level ids', () => {
  assert.equal(SL.areas.length, 3);
  const ids = new Set();
  for (const area of SL.areas) {
    assert.equal(area.levels.length, 8, area.id);
    area.levels.forEach((level, i) => {
      assert.equal(level.n, i + 1);
      assert.ok(!ids.has(level.id), 'duplicate ' + level.id);
      ids.add(level.id);
      assert.ok(level.week >= 1 && level.week <= 8, level.id + ' week');
      assert.ok(SL.levelBuilt(level) || level.planned.length >= 4, level.id + ' needs content or a plan');
      level.legacy.forEach((id) => assert.ok(SL.lessons[id], level.id + ' legacy ' + id));
    });
  }
  assert.deepEqual(Array.from(SL.levelOf('wahrscheinlichkeit', 1).lessons),
    ['w1-zufall', 'w1-ereignisse', 'w1-gegenereignis', 'w1-und-oder', 'w1-orderbuch']);
});

const CARD_TYPES = ['info', 'choice', 'predict', 'number', 'select', 'estimate', 'sim'];

function checkCard(card, where) {
  assert.ok(CARD_TYPES.includes(card.type), where + ': type ' + card.type);
  const text = [card.given, card.body, card.explain, card.hint, card.title].filter(Boolean).join(' ');
  assert.ok(!/undefined|NaN/.test(text), where + ': text');
  if (card.given !== undefined) assert.ok(typeof card.given === 'string' && card.given.trim().length > 0, where + ': given must be a non-empty string');
  if (card.type === 'choice' || card.type === 'predict') {
    const values = card.options.map((o) => o.value);
    assert.equal(new Set(values).size, values.length, where + ': duplicate option values');
    if (card.type === 'choice') assert.ok(values.includes(card.answer), where + ': answer not among options');
  }
  if (card.scaffold) {
    assert.ok(card.scaffold.options.some((o) => o.value === card.scaffold.answer), where + ': scaffold answer');
    assert.ok(!card.noHelp, where + ': no-help cards must not offer a scaffold');
  }
  if (card.type === 'number') {
    checkTask({ prompt: card.body, solution: card.explain || '', answer: card.answer, tol: card.tol, mistakes: card.mistakes }, where);
  }
  if (card.type === 'select') {
    let n = 0;
    for (let r = 1; r <= 6; r += 1) for (let c = 1; c <= 6; c += 1) if (card.answer(r, c)) n += 1;
    assert.ok(n > 0 && n < 36, where + ': select answer has ' + n + ' cells');
  }
  if (card.type === 'estimate') {
    for (const v of [card.slider.min, card.slider.value, card.slider.max]) {
      assert.ok(typeof card.feedback(v) === 'string' && !/undefined|NaN/.test(card.feedback(v)), where + ': estimate feedback');
    }
  }
  if (card.type === 'sim') assert.equal(typeof card.widget, 'function', where + ': sim needs a widget');
}

// Each lesson and level gets its own tests, so authors can filter by lesson or level id.
for (const id of Object.keys(SL.cardLessons)) {
  test(`cards of ${id} are well-formed`, () => {
    const lesson = SL.cardLessons[id];
    assert.ok(typeof lesson.title === 'string' && lesson.minutes > 0, id + ': title and minutes');
    assert.ok(lesson.cards.length >= 8 && lesson.cards.length <= 14, id + ': ' + lesson.cards.length + ' cards');
    lesson.cards.forEach((card, i) => checkCard(card, id + ' card ' + (i + 1)));
    lesson.cards.forEach((card, i) => {
      if (card.replay) assert.ok(card.type !== 'sim' && lesson.cards.slice(0, i).some((c) => c.type === 'sim'), id + ' card ' + (i + 1) + ': replay needs an earlier simulation');
    });
    assert.ok(lesson.cards.some((c) => c.noHelp), id + ': ends with tasks without help');
    const graded = lesson.cards.filter((c) => ['choice', 'number', 'select'].includes(c.type)).length;
    assert.ok(graded >= lesson.cards.length / 2, id + ': mostly interactive cards');
  });
}

const cardLevels = (app) => app.areas.reduce((all, a) => all.concat(a.levels), []).filter((l) => l.lessons.length);

for (const level of cardLevels(SL)) {
  test(`level ${level.id}: lessons and practice tasks`, () => {
    assert.ok(level.lessons.length >= 5, level.id + ': at least five lessons, has ' + level.lessons.length);
    for (const d of [1, 2, 3]) {
      assert.ok(level.practice.filter((g) => g.difficulty === d).length >= 3, level.id + ': at least three practice generators of difficulty ' + d);
    }
    level.practice.forEach((g, gi) => {
      for (let seed = 1; seed <= 200; seed += 1) checkTask(g.gen(SL.random.createRng(seed)), level.id + ' practice ' + gi + ' seed ' + seed);
    });
  });
}

const BRIDGE_FIELDS = ['title', 'summary', 'situation', 'contributes', 'later'];

for (const level of cardLevels(SL)) {
  test(`level ${level.id}: market-making link`, () => {
    const b = level.bridge;
    assert.ok(b, level.id + ': SL.registerBridge missing');
    for (const f of BRIDGE_FIELDS) assert.ok(typeof b[f] === 'string' && b[f].trim().length > 0, level.id + ': bridge ' + f);
    assert.ok(!/[<\\]/.test(b.title), level.id + ': bridge title is plain text');
    assert.ok(!/undefined|NaN/.test(BRIDGE_FIELDS.map((f) => b[f]).join(' ')), level.id + ': bridge text');
    assert.ok(Array.isArray(b.tasks) && b.tasks.length >= 2 && b.tasks.length <= 3, level.id + ': bridge needs 2–3 market-making tasks');
    b.tasks.forEach((gen, gi) => {
      for (let seed = 1; seed <= 200; seed += 1) checkTask(gen(SL.random.createRng(seed)), level.id + ' bridge task ' + gi + ' seed ' + seed);
    });
  });
}

test('levels with only five-phase lessons reuse their calculation tasks for practice', () => {
  const p3 = SL.levelOf('prozesse', 3);
  if (!p3.lessons.length) assert.ok(SL.practiceGenerators(p3).length >= 15);
});

test('levels and lessons unlock in order; a passed test completes a level', () => {
  SL.store.resetAll();
  const w1 = SL.levelOf('wahrscheinlichkeit', 1);
  assert.equal(SL.levelUnlocked(w1), true);
  assert.equal(SL.itemUnlocked(w1, 0), true);
  assert.equal(SL.itemUnlocked(w1, 1), false);
  SL.store.cardLesson('w1-zufall').completed = true;
  assert.equal(SL.itemUnlocked(w1, 1), true);
  assert.equal(SL.levelComplete(w1), false);
  w1.lessons.forEach((id) => { SL.store.cardLesson(id).completed = true; });
  assert.equal(SL.levelComplete(w1), true);

  const p1 = SL.levelOf('prozesse', 1);
  const p2 = SL.levelOf('prozesse', 2);
  assert.equal(SL.levelUnlocked(p2), false);
  SL.store.level(p1.id).testPassed = true;
  assert.equal(SL.levelComplete(p1), true);
  assert.equal(SL.levelUnlocked(p2), true);
  SL.store.resetAll();
});

test('five-phase lessons become optional deep dives once a level has card lessons', () => {
  SL.store.resetAll();
  const mixed = cardLevels(SL).find((l) => l.legacy.length);
  if (mixed) {
    const items = SL.levelItems(mixed);
    assert.ok(items.filter((it) => it.kind === 'legacy').every((it) => it.optional), mixed.id + ': legacy items optional');
    mixed.lessons.forEach((id) => { SL.store.cardLesson(id).completed = true; });
    assert.equal(SL.levelComplete(mixed), true, mixed.id + ': complete without the deep dive');
  }
  SL.store.resetAll();
});

test('a fresh learner starts with the first lesson of the eight-week plan', () => {
  SL.store.resetAll();
  const first = SL.studyOrder().find((l) => SL.levelBuilt(l));
  const items = SL.requiredItems(first);
  assert.equal(SL.nextUp().href, items[0].href);
  if (items[0].kind === 'cards' && items.length > 1) {
    SL.store.cardLesson(items[0].id).completed = true;
    assert.equal(SL.nextUp().href, items[1].href);
  }
  SL.store.resetAll();
});

test('review queue collects cards answered wrongly or with help', () => {
  SL.store.resetAll();
  const st = SL.store.cardLesson('w1-zufall');
  const lesson = SL.cardLessons['w1-zufall'];
  const graded = lesson.cards.map((c, i) => i).filter((i) => ['choice', 'number', 'select'].includes(lesson.cards[i].type));
  st.done[graded[0]] = true;
  st.first[graded[0]] = false;
  st.done[graded[1]] = true;
  st.first[graded[1]] = true;
  st.help[graded[1]] = true;
  st.done[graded[2]] = true;
  st.first[graded[2]] = true;
  const level = SL.levelOf('wahrscheinlichkeit', 1);
  assert.equal(SL.player.reviewQueue(level).length, 2);
  st.reviewed[graded[0]] = true;
  assert.equal(SL.player.reviewQueue(level).length, 1);
  const stats = SL.player.lessonStats(lesson);
  assert.equal(stats.independent, 1);
  assert.equal(stats.withHelp, 2);
  SL.store.resetAll();
});

test('streak counts consecutive days with activity', () => {
  SL.store.resetAll();
  assert.equal(SL.store.streak(), 0);
  SL.store.logActivity();
  assert.equal(SL.store.streak(), 1);
  SL.store.resetAll();
});

test('store records keep their identity across calls', () => {
  SL.store.resetAll();
  const a = SL.store.cardLesson('w1-zufall');
  a.completed = true;
  const b = SL.store.cardLesson('w1-zufall');
  assert.equal(a, b);
  assert.equal(SL.cardLessonComplete('w1-zufall'), true);
  assert.equal(SL.store.lesson('poisson-zaehlen'), SL.store.lesson('poisson-zaehlen'));
  assert.equal(SL.store.level('prozesse-1'), SL.store.level('prozesse-1'));
  SL.store.resetAll();
});

// ---------- English version ----------

// Signs of untranslated German in English texts.
const GERMAN = /[äöüßÄÖÜ]|\{,\}|coin-[kz]">[KZ]<|\b(und|oder|nicht|der|das|ist|mit|eine|einen|einer|für|wird|sind|auch|bei|werden|kann|gibt|wie|wenn|dass|zwischen|jede|jeder|noch|nach|über|unter|Wahrscheinlichkeit|Würfel|Kopf|Ankunft|Ankünfte)\b/;

function texts(value, out) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => texts(v, out));
  else if (value && typeof value === 'object') Object.keys(value).forEach((k) => texts(value[k], out));
  return out;
}

function assertEnglish(strings, where) {
  for (const s of strings) {
    assert.ok(typeof s === 'string', where + ': missing English text');
    const m = GERMAN.exec(s);
    assert.ok(!m, where + ': German left in English text (' + (m && m[0]) + '): ' + s.slice(0, 160));
    assert.ok(!/undefined|NaN/.test(s), where + ': ' + s.slice(0, 160));
  }
}

function taskTexts(task) {
  return texts([task.prompt, task.solution, task.hints, task.unit, (task.mistakes || []).map((m) => m.message),
    (task.options || []).map((o) => [o.label, o.why])], []);
}

test('English: language detection and number formatting', () => {
  assert.equal(EN.lang, 'en');
  assert.equal(SL.lang, 'de');
  assert.equal(EN.fmt.num(0.5, 2), '0.5');
  assert.equal(SL.fmt.num(0.5, 2), '0,5');
  assert.equal(EN.fmt.tex(0.0498, 4), '0.0498');
  assert.equal(SL.fmt.tex(0.0498, 4), '0{,}0498');
  assert.equal(EN.fmt.pct(0.25, 0), '25%');
  assert.equal(EN.expr.evaluate('1/4').value, 0.25);
  assert.equal(EN.expr.evaluate('0.25').value, 0.25);
});

test('English texts of the interface structure', () => {
  const strings = texts([
    EN.phases.map((p) => [p.label, p.lead]),
    EN.workingStandard.map((w) => w.q),
    EN.checkpoint.map((c) => c.text),
    EN.weeks.map((w) => [w.title, w.topics, w.ready]),
    EN.areas.map((a) => [a.title, a.short, a.blurb, a.levels.map((l) => [l.title, l.planned])]),
    EN.links.mit6041.title
  ], []);
  assertEnglish(strings, 'structure');
});

for (const id of Object.keys(EN.cardLessons)) {
  test(`English texts of ${id}`, () => {
    const lesson = EN.cardLessons[id];
    lesson.cards.forEach((card, i) => {
      const where = id + ' card ' + (i + 1);
      checkCard(card, where);
      const strings = texts([lesson.title, card.title, card.given, card.body, card.explain, card.hint, card.answerText,
        (card.options || []).map((o) => [o.label, o.why]),
        card.scaffold ? [card.scaffold.body, card.scaffold.explain, card.scaffold.options.map((o) => [o.label, o.why])] : [],
        (card.mistakes || []).map((m) => m.message),
        card.slider ? [card.slider.label, card.feedback(card.slider.min), card.feedback(card.slider.value), card.feedback(card.slider.max)] : []], []);
      assertEnglish(strings, where);
    });
  });
}

for (const level of cardLevels(EN)) {
  test(`English market-making link of ${level.id}`, () => {
    if (!level.bridge) return;
    assertEnglish(BRIDGE_FIELDS.map((f) => level.bridge[f]), 'EN ' + level.id + ' bridge');
    (level.bridge.tasks || []).forEach((gen, gi) => {
      for (let seed = 1; seed <= 60; seed += 1) {
        const task = gen(EN.random.createRng(seed));
        checkTask(task, 'EN ' + level.id + ' bridge task ' + gi + ' seed ' + seed);
        assertEnglish(taskTexts(task), 'EN ' + level.id + ' bridge task ' + gi + ' seed ' + seed);
      }
    });
  });

  test(`English practice tasks of ${level.id}`, () => {
    level.practice.forEach((g, gi) => {
      for (let seed = 1; seed <= 60; seed += 1) {
        const task = g.gen(EN.random.createRng(seed));
        checkTask(task, 'EN ' + level.id + ' practice ' + gi + ' seed ' + seed);
        assertEnglish(taskTexts(task), 'EN ' + level.id + ' practice ' + gi + ' seed ' + seed);
      }
    });
  });
}

for (const id of Object.keys(EN.lessons)) {
  test(`English texts of ${id}`, () => {
    const lesson = EN.lessons[id];
    const p = lesson.predict;
    const values = p.kind === 'slider' ? [p.slider.min, p.slider.value, p.slider.max] : p.options.map((o) => o.value);
    const strings = texts([lesson.title, lesson.summary, lesson.objectives, lesson.reading.map((r) => r.note),
      p.prompt, p.slider ? p.slider.label : '', (p.options || []).map((o) => o.label),
      values.map((v) => [p.feedback(v), p.describe ? p.describe(v) : '']),
      lesson.experiment.intro, lesson.explain.selfPrompt, lesson.explain.html,
      lesson.apply.lab.title, lesson.apply.lab.text, lesson.apply.lab.code, lesson.apply.reflection], []);
    assertEnglish(strings, id);
    lesson.calculate.generators.forEach((gen, gi) => {
      for (let seed = 1; seed <= 40; seed += 1) {
        const task = gen(EN.random.createRng(seed));
        checkTask(task, id + ' EN gen ' + gi + ' seed ' + seed);
        assertEnglish(taskTexts(task), id + ' EN gen ' + gi + ' seed ' + seed);
      }
    });
    for (let seed = 1; seed <= 20; seed += 1) {
      const built = lesson.apply.build(EN.random.createRng(seed));
      assertEnglish([built.intro], id + ' EN apply intro');
      built.tasks.forEach((t, i) => {
        checkTask(t, id + ' EN apply ' + seed + '/' + i);
        assertEnglish(taskTexts(t), id + ' EN apply ' + seed + '/' + i);
      });
    }
  });
}

// ---------- Tutor ----------

const helper = require('../../helper/tutor-helper.js');
const T = SL.tutor;

// Texts the tutor must not see before the learner has solved a card or opened its solution.
function hiddenTexts(card) {
  const out = [];
  if (card.explain) out.push(card.explain);
  if (card.hint) out.push(card.hint);
  (card.options || []).forEach((o) => { if (o.why) out.push(o.why); });
  (card.mistakes || []).forEach((m) => out.push(m.message));
  if (card.scaffold) {
    out.push(card.scaffold.body);
    if (card.scaffold.explain) out.push(card.scaffold.explain);
    (card.scaffold.options || []).forEach((o) => { if (o.why) out.push(o.why); });
  }
  // A text that also appears in the question itself is no secret.
  const visible = T.plain(card.body) + ' ' + (card.options || []).map((o) => T.plain(o.label)).join(' ');
  return out.map(T.plain).filter((t) => t.length > 12 && !visible.includes(t));
}

test('tutor: plain text keeps TeX and drops markup', () => {
  assert.equal(T.plain('<p>Wirf <strong>zweimal</strong>: \\(\\tfrac14\\) &amp; mehr</p><p>B</p>'), 'Wirf zweimal: \\(\\tfrac14\\) & mehr\nB');
  assert.equal(T.plain('<span class="coin coin-k">K</span><span class="coin coin-z">Z</span>'), 'KZ');
  assert.equal(T.cellList(new Set(['2-5', '1-6'])), '(1,6), (2,5)');
  assert.equal(T.cellList((r, c) => r === c && r < 3), '(1,1), (2,2)');
});

test('tutor: before solving, no card shows its answer key; afterwards the reference is there', () => {
  for (const id of Object.keys(SL.cardLessons)) {
    SL.cardLessons[id].cards.forEach((card, i) => {
      const where = id + ' card ' + (i + 1);
      const ctx = T.cardContext(card, {}, { mode: 'lesson', where });
      if (card.type !== 'info') {
        assert.equal(ctx.unlocked, false, where);
        assert.equal(ctx.reference, undefined, where);
        const text = T.describe(ctx) + JSON.stringify(ctx);
        for (const secret of hiddenTexts(card)) assert.ok(!text.includes(secret), where + ' leaks: ' + secret.slice(0, 60));
      }
      if (['choice', 'number', 'select'].includes(card.type)) {
        const solved = T.cardContext(card, { solved: true }, { mode: 'lesson', where });
        assert.ok(solved.unlocked && solved.reference && solved.reference.answer, where + ': reference after solving');
        assert.ok(!/undefined|NaN/.test(T.describe(solved)), where);
      }
    });
  }
});

test('tutor: what the learner has already seen is passed on', () => {
  const card = SL.cardLessons['w1-zufall'].cards.find((c) => c.type === 'number' && c.scaffold && c.hint);
  const ctx = T.cardContext(card, { attempts: [{ answer: '6', result: 'wrong', feedback: 'Doubles every toss.' }], hintShown: true, scaffoldShown: true, scaffoldPicks: [] }, { mode: 'lesson', where: 'x' });
  const text = T.describe(ctx);
  assert.ok(text.includes(T.plain(card.hint)));
  assert.ok(text.includes(T.plain(card.scaffold.body)));
  assert.ok(text.includes('"6" → wrong; feedback shown: "Doubles every toss."'));
  assert.ok(ctx.solutionButton);
  assert.equal(ctx.reference, undefined);
});

test('tutor: off during the level test and on unsolved "No help" cards; help counts only before solving', () => {
  const task = SL.practiceGenerators(SL.levelOf('wahrscheinlichkeit', 1))[0].gen(SL.random.createRng(1));
  const during = T.taskContext(task, { solved: true }, { mode: 'test', testFinished: false });
  assert.equal(T.policy(during).available, false);
  assert.equal(during.reference, undefined);
  const after = T.taskContext(task, {}, { mode: 'test', testFinished: true });
  assert.ok(T.policy(after).available && T.policy(after).unlocked && after.reference);
  const practice = T.taskContext(task, {}, { mode: 'practice' });
  assert.equal(T.policy(practice).available, true);
  assert.equal(T.countsAsHelp(practice), true);
  assert.equal(T.countsAsHelp(T.taskContext(task, { solved: true }, { mode: 'practice' })), false);
  assert.equal(T.countsAsHelp(T.taskContext(task, { revealed: true }, { mode: 'practice' })), false);

  const noHelp = Object.values(SL.cardLessons).flatMap((l) => l.cards).find((c) => c.noHelp && c.type === 'number');
  assert.equal(T.policy(T.cardContext(noHelp, {}, { mode: 'lesson' })).available, false);
  const twice = T.cardContext(noHelp, { attempts: [{ answer: '1', result: 'wrong' }, { answer: '2', result: 'wrong' }] }, { mode: 'lesson' });
  assert.equal(T.policy(twice).available, true);
  assert.equal(twice.unlocked, false);
  assert.equal(T.policy(null).available, false);
  assert.equal(T.countsAsHelp(T.phaseContext({ phase: 'Predict' })), false);
});

test('tutor: generated tasks keep hints and the worked solution back until solved', () => {
  const tasks = SL.practiceGenerators(SL.levelOf('wahrscheinlichkeit', 1)).map((g) => g.gen(SL.random.createRng(3)));
  for (const id of lessonIds) {
    SL.lessons[id].calculate.generators.forEach((gen) => tasks.push(gen(SL.random.createRng(3))));
    SL.lessons[id].apply.build(SL.random.createRng(3)).tasks.forEach((t) => tasks.push(t));
  }
  tasks.forEach((task, k) => {
    const text = T.describe(T.taskContext(task, {}, { mode: 'practice' }));
    const prompt = T.plain(task.prompt);
    for (const secret of [task.solution].concat(task.hints || []).map(T.plain).filter((s) => s.length > 12 && !prompt.includes(s))) {
      assert.ok(!text.includes(secret), 'task ' + k + ' leaks: ' + secret.slice(0, 60));
    }
    const solved = T.taskContext(task, { solved: true }, { mode: 'practice' });
    assert.ok(solved.reference && solved.reference.answer && !/undefined|NaN/.test(T.describe(solved)), 'task ' + k + ': reference');
  });
});

test('tutor: the request carries the rules, the language, the state and a capped conversation', () => {
  const ctx = T.cardContext(SL.cardLessons['w1-zufall'].cards[1], {}, { mode: 'lesson', where: 'here' });
  const history = Array.from({ length: 20 }, (_, k) => ({ role: k % 2 ? 'tutor' : 'user', text: 'msg' + k }));
  const req = T.buildRequest(ctx, history, 'Wie fange ich an?');
  assert.ok(req.system.startsWith(T.SYSTEM) && req.system.includes('Reply in German'));
  assert.ok(req.prompt.includes('Discussion locked'));
  assert.ok(req.prompt.includes('Tutor: msg19') && req.prompt.includes('Learner: msg8') && !req.prompt.includes('msg7'));
  assert.ok(req.prompt.endsWith('Wie fange ich an?'));
  const en = EN.tutor.buildRequest(EN.tutor.cardContext(EN.cardLessons['w1-zufall'].cards[1], { solved: true }, {}), [], 'Why?');
  assert.ok(en.system.includes('Reply in English') && en.prompt.includes('Discussion unlocked'));
});

test('tutor: replies are escaped before they are shown', () => {
  const html = T.formatReply('See <img src=x onerror=alert(1)> and **this**:\n\n- one\n- \\(a<b\\)');
  assert.ok(!html.includes('<img') && html.includes('&lt;img'));
  assert.ok(html.includes('<strong>this</strong>'));
  assert.ok(html.includes('<ul><li>one</li><li>\\(a&lt;b\\)</li></ul>'));
  assert.equal(T.formatReply('What about *those*?'), '<p>What about <em>those</em>?</p>');
  assert.equal(T.formatReply('\\(2*3*4\\) and 2 * 3 * 4'), '<p>\\(2*3*4\\) and 2 * 3 * 4</p>');
});

test('cards: values from earlier cards are restated, and the tutor reads them too', () => {
  const card = SL.cardLessons['wz1-zerfall'].cards[2];
  assert.ok(/100 mg/.test(card.given) && /13 %/.test(card.given), card.given);
  const text = T.describe(T.cardContext(card, {}, {}));
  assert.ok(/Given \(from earlier cards[^\n]*: Um 20 Uhr 100 mg/.test(text), text);
  assert.ok(text.indexOf('Given') < text.indexOf('Question'));
});

test('tutor: formulas reach KaTeX in one piece and lists may follow a sentence', () => {
  const S = String.raw;
  // A displayed formula over several lines stays together and stands as its own block.
  assert.equal(T.formatReply(S`After 12 months:
\[
1 \cdot \left(1 + \tfrac{1}{12}\right)^{12}
\approx 2.613
\]
So €1 becomes about **€2.61**.`),
    '<p>After 12 months:</p>' +
    S`<div class="tutor-display">\[1 \cdot \left(1 + \tfrac{1}{12}\right)^{12}` + '\n' + S`\approx 2.613\]</div>` +
    '<p>So €1 becomes about <strong>€2.61</strong>.</p>');
  // A list right below a sentence is still a list, and markdown never reaches into TeX.
  assert.equal(T.formatReply(S`Your attempts were close:
- \(1 \cdot 2^{12}\) treats each month as *doubling*.
- \(a**b\) mixes things up.`),
    '<p>Your attempts were close:</p><ul>' +
    S`<li>\(1 \cdot 2^{12}\) treats each month as <em>doubling</em>.</li><li>\(a**b\) mixes things up.</li></ul>`);
  // $…$, $$…$$ and `code` are understood; a price in dollars is not mistaken for math.
  assert.equal(T.formatReply(S`Use $\frac{1}{2}$ or $$x^2$$ in ` + '`1-exp(-3)`' + ' for $5 and $10.'),
    S`<p>Use \(\frac{1}{2}\) or </p><div class="tutor-display">\[x^2\]</div><p> in <code>1-exp(-3)</code> for $5 and $10.</p>`);
  // Loose lists with blank lines stay one list; a displayed formula can belong to an item.
  assert.equal(T.formatReply(S`1. First

2. Second:
\[ y \]
3. Third`),
    S`<ol><li>First</li><li>Second:<div class="tutor-display">\[y\]</div></li><li>Third</li></ol>`);
});

test('tutor helper: only the app itself may ask, and only project files are served', () => {
  const port = helper.PORT;
  const ok = { host: 'localhost:' + port, origin: 'http://localhost:' + port, 'content-type': 'application/json' };
  const post = (changes) => helper.checkRequest({ method: 'POST', headers: Object.assign({}, ok, changes) }, true);
  assert.equal(post({}), null);
  assert.equal(post({ host: '127.0.0.1:' + port, origin: 'http://127.0.0.1:' + port }), null);
  assert.equal(post({ host: 'evil.example:' + port })[0], 403);
  assert.equal(post({ origin: 'null' })[0], 403);
  assert.equal(post({ origin: 'https://evil.example' })[0], 403);
  assert.equal(post({ origin: undefined })[0], 403);
  assert.equal(post({ 'content-type': 'text/plain' })[0], 415);
  assert.equal(helper.checkRequest({ method: 'GET', headers: { host: 'localhost:' + port } }, false), null);
  assert.equal(helper.checkRequest({ method: 'GET', headers: { host: 'rebound.example' } }, false)[0], 403);
  assert.ok(helper.staticPath('/app/index.html').endsWith(path.join('app', 'index.html')));
  for (const bad of ['/../secret.txt', '/app/../../x', '/%2e%2e/x', '/.git/config', '/app/%2E%2E%2F%2E%2E%2Fx', '/C:/Windows/win.ini', '/%00', '/%E0%A4%A']) {
    assert.equal(helper.staticPath(bad), null, bad);
  }
});

test('tutor helper: the command-line tools get no tools and no project files', () => {
  const claude = helper.cliArgs('claude', 'opus', 'SYS', 'out.txt');
  assert.deepEqual(claude.slice(claude.indexOf('--tools'), claude.indexOf('--tools') + 2), ['--tools', '']);
  for (const flag of ['-p', '--restricted', '--strict-mcp-config', '--no-session-persistence']) assert.ok(claude.includes(flag), flag);
  const codex = helper.cliArgs('codex', 'gpt-6-astra', 'say "hi"\nnow', 'out.txt');
  assert.deepEqual(codex.slice(codex.indexOf('-s'), codex.indexOf('-s') + 2), ['-s', 'read-only']);
  for (const flag of ['--ephemeral', '--ignore-user-config', '--ignore-rules']) assert.ok(codex.includes(flag), flag);
  assert.ok(codex.includes('developer_instructions=' + JSON.stringify('say "hi"\nnow')));
  for (const args of [claude, codex]) assert.ok(!args.some((a) => /dangerously|bypass/.test(a)));
  process.env.ANTHROPIC_API_KEY = 'test-key';
  assert.equal(helper.childEnv().ANTHROPIC_API_KEY, undefined);
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal(helper.parseReply('claude', 0, JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: ' Hi ' }), '', ''), 'Hi');
  assert.throws(() => helper.parseReply('claude', 1, JSON.stringify({ subtype: 'success', is_error: true, result: 'Not logged in' }), '', ''), /Not logged in/);
  assert.throws(() => helper.parseReply('claude', 1, 'garbage', 'boom', ''), /boom/);
  assert.equal(helper.parseReply('codex', 0, '', '', ' Reply \n'), 'Reply');
  assert.throws(() => helper.parseReply('codex', 1, '', 'auth error', ''), /auth error/);
});

test('tutor: five-phase pages show what the page shows and unlock with the revealed explanation', () => {
  const before = T.phaseContext({ phase: 'Explain', question: '<p>Why?</p>', prediction: 'About 5', note: 'my idea' });
  assert.equal(before.unlocked, false);
  assert.equal(before.reference, undefined);
  const text = T.describe(before);
  assert.ok(text.includes('Question: Why?') && text.includes('Learner\'s prediction: About 5') && text.includes('my idea'));
  const after = T.phaseContext({ phase: 'Explain', question: 'Why?', explanation: '<p>Because rates add.</p>' });
  assert.ok(after.unlocked && T.policy(after).unlocked);
  assert.ok(T.describe(after).includes('Because rates add.'));
  assert.equal(T.countsAsHelp(after), false);
});

test('tutor: the current input is passed on unless it repeats the last submitted answer', () => {
  const task = SL.practiceGenerators(SL.levelOf('wahrscheinlichkeit', 1))[0].gen(SL.random.createRng(2));
  const typed = T.taskContext(task, { draft: '1/2+', attempts: [{ answer: '1/2+', result: 'invalid input', feedback: 'Incomplete' }] }, { mode: 'practice' });
  assert.equal(typed.draft, '');
  assert.ok(T.describe(typed).includes('"1/2+" → invalid input; feedback shown: "Incomplete"'));
  assert.equal(typed.wrongAttempts, 0);
  assert.equal(T.taskContext(task, { draft: '0.5', attempts: [{ answer: '1/3', result: 'wrong' }] }, { mode: 'practice' }).draft, '0.5');
  assert.equal(T.taskContext(task, { draft: '0.5', solved: true }, { mode: 'practice' }).draft, '');
});

test('tutor helper: Codex runs with its tool features switched off', () => {
  const codex = helper.cliArgs('codex', 'gpt-6-astra', 'SYS', 'out.txt');
  for (const f of ['shell_tool', 'unified_exec', 'code_mode_host', 'view_image', 'plugins', 'browser_use', 'computer_use', 'multi_agent']) {
    const i = codex.indexOf(f);
    assert.ok(i > 0 && codex[i - 1] === '--disable', f);
  }
  assert.ok(codex.includes('web_search="disabled"'));
  assert.equal(codex[codex.length - 1], '-');
});

test('tutor helper: malformed requests get an error and the helper keeps running', async () => {
  const http = require('node:http');
  const server = http.createServer(helper.handle);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const ask = (method, urlPath, body) => new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      method,
      path: urlPath,
      headers: { Host: 'localhost:' + helper.PORT, Origin: 'http://localhost:' + helper.PORT, 'Content-Type': 'application/json' }
    }, (res) => {
      let data = '';
      res.on('data', (d) => { data += d; });
      res.on('end', () => resolve({ status: res.statusCode, data }));
    });
    req.on('error', reject);
    req.end(body);
  });
  try {
    for (const body of ['null', '[]', '"text"', '{not json', '{"backend":"constructor"}',
      JSON.stringify({ backend: '__proto__', system: 'x'.repeat(20001), prompt: 'p' }),
      JSON.stringify({ backend: 'claude', system: 's', prompt: '   ' })]) {
      const r = await ask('POST', '/api/tutor', body);
      assert.equal(r.status, 400, body.slice(0, 40) + ' → ' + r.status + ' ' + r.data);
    }
    const st = await ask('GET', '/api/tutor/status');
    assert.equal(st.status, 200);
    assert.ok(JSON.parse(st.data).backends.claude);
  } finally {
    server.close();
  }
});

test('tutor: practice and market-making tasks of every level keep their solution back until solved', () => {
  for (const level of cardLevels(SL)) {
    const gens = level.practice.map((g) => g.gen).concat(level.bridge ? level.bridge.tasks : []);
    gens.forEach((gen, k) => {
      const task = gen(SL.random.createRng(5));
      const mode = k < level.practice.length ? 'practice' : 'mm';
      const text = T.describe(T.taskContext(task, {}, { mode, where: level.id }));
      const prompt = T.plain(task.prompt);
      for (const secret of [task.solution].concat(task.hints || []).map(T.plain).filter((s) => s.length > 12 && !prompt.includes(s))) {
        assert.ok(!text.includes(secret), level.id + ' task ' + k + ' leaks: ' + secret.slice(0, 60));
      }
      assert.ok(!/undefined|NaN/.test(text), level.id + ' task ' + k);
    });
  }
});

test('tutor: a "What for?" page is open for discussion, its tasks are locked until solved', () => {
  const level = SL.levelOf('werkzeuge', 4);
  const b = level.bridge;
  const page = Object.assign(T.phaseContext({ where: 'here', phase: 'What for? ' + b.title, lead: b.summary, shown: [b.situation, b.contributes, b.later].join('\n') }), { mode: 'bridge', unlocked: true });
  const req = T.buildRequest(page, [], 'Was heißt Inventarrisiko?');
  assert.ok(req.prompt.includes('Discussion unlocked') && req.prompt.includes('market making'));
  assert.ok(req.prompt.includes(T.plain(b.summary)));
  assert.equal(T.countsAsHelp(page), false);
  const task = T.taskContext(b.tasks[0](SL.random.createRng(1)), {}, { mode: 'mm', where: 'here', scenario: b.situation });
  assert.ok(T.buildRequest(task, [], 'Tipp?').prompt.includes('Discussion locked'));
  assert.ok(T.describe(task).includes('market-making task'));
});

test('answer boxes: the preview writes the input as a formula, and only the needed keys appear', () => {
  const T = String.raw;
  assert.equal(SL.expr.toTex('5*3^5'), T`5 \cdot {3}^{5}`);
  assert.equal(SL.expr.toTex('11/36'), T`\frac{11}{36}`);
  assert.equal(SL.expr.toTex('1-exp(-1,5)'), T`1 - e^{-1{,}5}`);
  assert.equal(SL.expr.toTex('√(25)/10'), T`\frac{\sqrt{25}}{10}`);
  assert.equal(SL.expr.toTex('5*3^'), null, 'incomplete input gives no preview');
  assert.equal(SL.expr.toTex('<b>'), null, 'unknown characters give no preview');
  const keys = (texts, extra) => JSON.parse(JSON.stringify(SL.ui.keysFor(Object.assign({ answer: 1 }, extra), texts)));
  const growth = keys([T`\(5 \cdot 3^5 = 1215\)`]);
  assert.ok(growth.includes('pow') && growth.includes('times') && !growth.includes('sqrt') && !growth.includes('ln'));
  assert.ok(keys([T`\(\tfrac{11}{36}\)`]).includes('frac'));
  assert.ok(keys([T`\(e^{-2}\)`]).includes('exp') && !keys([T`\(e^{-2}\)`]).includes('pow'));
  assert.deepEqual(keys(['Drei Schritte hoch, einer runter: 2.']), [], 'a plain count needs no keys');
  assert.deepEqual(keys(['−2'], { answer: -2 }), ['minus'], 'negative answers get the minus key');
  assert.deepEqual(keys([T`\(x^2\)`], { keys: false }), []);
  assert.deepEqual(keys([], { keys: ['sqrt'] }), ['sqrt']);
});
