/* Shared by all test files: loads the app without a browser, and the checks every task and English text must pass. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', 'js');
const STORE_KEY = 'stochastic-learning.v1';

// The load order of app/index.html, without the two files that need a page (tutor-panel.js, app.js).
// A { folder } entry stands for every .js file of that folder in alphabetical order: new levels,
// interview files and features are picked up without editing this list.
const SCRIPTS = [
  'core/random.js',
  'core/stats.js',
  'core/expr.js',
  'core/ui.js',
  'core/charts.js',
  'core/store.js',
  'core/i18n.js',
  'core/registry.js',
  'tutor.js',
  'curriculum.js',
  'course.js',
  'widgets.js',
  'lessons/poisson-1-zaehlen.js',
  'lessons/poisson-2-warten.js',
  'lessons/poisson-3-mischen.js',
  'lessons/poisson-4-schaetzen.js',
  'lessons/poisson-5-pruefen.js',
  { folder: 'content' },
  { folder: 'interview' },
  'player.js',
  'levels.js',
  { folder: 'features' }
];

// The .js files of a folder under app/js, as 'folder/file.js'; other files (.gitkeep, notes) are passed over.
function filesOf(folder) {
  const dir = path.join(ROOT, folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('.')).sort().map((f) => folder + '/' + f);
}

const CONTENT = filesOf('content');
const INTERVIEW = filesOf('interview');
const FEATURES = filesOf('features');

// Every script in load order.
function scriptOrder() {
  return SCRIPTS.reduce((all, entry) => all.concat(typeof entry === 'string' ? [entry] : filesOf(entry.folder)), []);
}

/*
 * Loads all scripts into a fresh context whose stored progress selects the language.
 * options.stored: further fields of the stored progress (cards, levels, extras, …), as an old or a
 * prepared progress file would hold them. What the app saves is kept in memory and can be read back
 * with SL.testStorage.getItem('stochastic-learning.v1').
 * options.skip: file → bool for level, interview and feature files to leave out ('content/maerkte-1.js',
 * 'features/review.js'), for a test that needs the app without them.
 * A level, interview or feature file that fails to load is recorded in SL.loadFailures instead of
 * stopping every other test.
 */
function loadApp(lang, options) {
  const o = options || {};
  const data = {};
  data[STORE_KEY] = JSON.stringify(Object.assign({ version: 1, lang }, o.stored));
  const storage = {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem(key, value) { data[key] = String(value); }
  };
  const context = { console, localStorage: storage };
  context.window = context;
  vm.createContext(context);
  const failures = {};
  for (const entry of SCRIPTS) {
    if (typeof entry === 'string') {
      vm.runInContext(fs.readFileSync(path.join(ROOT, entry), 'utf8'), context, { filename: entry });
      continue;
    }
    for (const file of filesOf(entry.folder)) {
      if (o.skip && o.skip(file)) continue;
      try {
        vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
      } catch (err) {
        failures[file] = err.stack || String(err);
      }
    }
  }
  context.SL.loadFailures = failures;
  context.SL.testStorage = storage;
  return context.SL;
}

function near(actual, expected, tol, label) {
  assert.ok(Math.abs(actual - expected) <= tol, `${label || ''}: ${actual} not within ${tol} of ${expected}`);
}

// A task (practice, test, market-making, interview): texts without NaN, the answer accepted, mistakes rejected.
function checkTask(app, task, where) {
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
    assert.ok(app.ui.isCorrect(rounded, task), `${where}: rounded answer ${rounded} rejected (exact ${task.answer})`);
  }
  assert.ok(app.ui.isCorrect(task.answer, task), `${where}: exact answer rejected`);
  // A diagnosed mistake is never accepted as correct, however close it lands to the answer,
  // unless both agree to three significant digits.
  for (const m of task.mistakes || []) {
    if (Number(m.value.toPrecision(3)) !== Number(task.answer.toPrecision(3))) {
      assert.ok(!app.ui.isCorrect(m.value, task), `${where}: mistake value ${m.value} would count as correct (${task.answer})`);
    }
  }
}

// Signs of untranslated German in English texts.
const GERMAN = /[äöüßÄÖÜ]|\{,\}|coin-[kz]">[KZ]<|\b(und|oder|nicht|der|das|ist|mit|eine|einen|einer|für|wird|sind|auch|bei|werden|kann|gibt|wie|wenn|dass|zwischen|jede|jeder|noch|nach|über|unter|Wahrscheinlichkeit|Würfel|Kopf|Ankunft|Ankünfte)\b/;

// Every string inside a value (nested arrays and objects), collected into out.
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

module.exports = { ROOT, STORE_KEY, CONTENT, INTERVIEW, FEATURES, scriptOrder, loadApp, near, checkTask, GERMAN, texts, assertEnglish, taskTexts };
