/* Generated tasks: no seed may give a trivial task – a certain or impossible event, an empty parameter, a choice
   with two equal options, an answer that just repeats a given number, or a diagnosed mistake that gives the answer. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, checkTask } = require('./helpers.js');

const EN = loadApp('en');
const DE = loadApp('de');
const SEEDS = 300;     // every check in English
const DE_SEEDS = 100;  // the German wording

// Every generator of the course: practice tasks and market-making tasks of each level, the calculation tasks and
// the apply scenario of each five-phase lesson. `key` names it for the exceptions below.
function sources(SL) {
  const out = [];
  for (const area of SL.areas) {
    for (const level of area.levels) {
      const group = level.id;
      SL.practiceGenerators(level).forEach((g, i) => out.push({ group, key: level.id + ' practice ' + (g.gen.name || i), gen: g.gen }));
      ((level.bridge && level.bridge.tasks) || []).forEach((gen, i) => out.push({ group, key: level.id + ' bridge ' + (gen.name || i), gen }));
    }
  }
  for (const id of Object.keys(SL.lessons)) {
    const lesson = SL.lessons[id];
    lesson.calculate.generators.forEach((gen, i) => out.push({ group: id, key: id + ' calculate ' + (gen.name || i), gen }));
    out.push({ group: id, key: id + ' apply', build: lesson.apply.build });
  }
  return out;
}

// The tasks one seed gives: one for a generator, all of them for an apply scenario.
function tasksOf(SL, src, seed) {
  const rng = SL.random.createRng(seed);
  return src.build ? Array.from(src.build(rng).tasks) : [src.gen(rng)];
}

// ---------- Reading a prompt ----------

// Only real tags go: a "<" in TeX (\(0 < X \le 2\)) must not swallow the rest of the prompt.
const plain = (html) => String(html || '').replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ').trim();

// Numbers a learner could copy from the prompt instead of calculating (English formatting): decimals, fractions
// \tfrac{a}{b} and percentages as shares. Whole numbers are left out – small counts coincide with answers all the
// time – and so are the entries of tables and matrices (reading an entry is a task of its own) and the values
// after \Phi(z) \approx (a lookup aid; the task is to find z and the side).
function givenNumbers(html) {
  let s = plain(String(html || '')
    .replace(/<table[\s\S]*?<\/table>/g, ' ')
    .replace(/\\begin\{([pbv]?matrix|array)\}[\s\S]*?\\end\{\1\}/g, ' ')).replace(/−/g, '-');
  s = s.replace(/\\Phi\([^)]*\)\s*(\\approx|=)\s*-?\d+(\.\d+)?/g, ' ');
  const out = [];
  s = s.replace(/\\[dt]?frac\{?(-?\d+(?:\.\d+)?)\}?\{?(-?\d+(?:\.\d+)?)\}?/g, (m, a, b) => { out.push(Number(a) / Number(b)); return ' '; });
  s = s.replace(/(\d),(\d{3})/g, '$1$2');
  const re = /(^|[^\w.])(-?\d+(?:\.\d+)?)(\s*%)?/g;
  let m;
  while ((m = re.exec(s))) out.push(m[3] ? parseFloat(m[2]) / 100 : parseFloat(m[2]));
  return out.filter((x) => Number.isFinite(x) && !Number.isInteger(x));
}

// The start value of a process – \(S_0\) = €80, \(X_0 = 20\), \(X_k = 3\) – whole numbers included: an answer within
// rounding of it means that drift and noise cancelled (a GBM with μ = ½σ²), and the start itself would count as right.
const startValues = (html) => [...plain(html).replace(/−/g, '-').matchAll(/\b[SX]_\{?[0k]\}?\s*(?:\\\))?\s*=\s*€?\s*(-?\d+(?:\.\d+)?)/g)]
  .map((m) => Number(m[1]));

// The rows of every matrix and table in a prompt, as numbers; only tables whose cells are all numbers.
function matrices(html) {
  const s = String(html || '').replace(/−/g, '-');
  const num = (cell) => { const m = /-?\d+(?:\.\d+)?/.exec(cell.replace(/<\/?[a-zA-Z][^>]*>/g, '')); return m ? Number(m[0]) : null; };
  const out = [];
  for (const m of s.matchAll(/\\begin\{pmatrix\}([\s\S]*?)\\end\{pmatrix\}/g)) out.push(m[1].split('\\\\').map((row) => row.split('&').map(num)));
  for (const m of s.matchAll(/<table[\s\S]*?<\/table>/g)) {
    out.push([...m[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map((r) => [...r[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => num(c[1])))
      .filter((r) => r.length && r.every((v) => v !== null)));
  }
  return out.filter((rows) => rows.length >= 2 && rows.every((r) => r.length === rows[0].length && r.length >= 2));
}

// TeX around a lone number (or percentage) removed, for the wording checks: "\(1\) minutes" reads as "1 minutes",
// "in \(0\) minutes" as "in 0 minutes", "\(100\%\)" as "100%".
const wording = (html) => plain(html).replace(/\\\(\s*([−-]?\d+(?:[.,]\d+)?)\s*(\\?%)?\s*\\\)/g, (m, n, pc) => n + (pc ? '%' : ''));

// ---------- The checks ----------

const PROBABILITY = /probab|likely|chance|\bshare\b|proportion|\bP\(|P\\left\(|\bpower\b|p-value/i;
// Parameters that make the question empty: no time or no trials, a zero rate or volatility, a certain p.
const ZERO_SPAN = /\b(in|after|for|over|within|during|of) (the (next|last|first) )?0 (minutes?|hours?|seconds?|days?|weeks?|months?|years?|steps?|periods?|rounds?|trades?|tosses|rolls|draws|trials)\b/i;
// A number ends where no digit follows, also at the end of a sentence ("probability 1.").
const ZERO_PARAM = /(\\lambda|λ|\\Delta t|Δt|\bn|\bT|\\sigma|σ|\bp|\\kappa|\\gamma)\s*=\s*0(?![.,]?\d)|\brate (of )?0(?![.,]?\d)|(^|[^\d.,])0 (per|an?|each) (minute|second|hour|day)\b/;
const ZERO_AMOUNT = /(?<!(,|;|and|or|to|–) )(?<![\d.,−-])0 (cents?|ticks?|euros?|lots?)\b/;
const CERTAIN_PARAM = /(^|[^\w\\])p\s*=\s*1(?![.,]?\d|\/)|probability (of )?(0|1)(?![.,]?\d|\/)|probability (of )?(0|100)\s?%/;
const SURE_PERCENT = /(^|[^\d.,])(0|100)\s?%/;
// "1" before a plural noun. List items ("2, 4, 1 orders"), ranges ("0.5 and 1 minutes"), names ("Exchange 1 fills"),
// signed values ("−1 ticks") and units of a variance ("1 cents²") are left out.
const ONE_PLURAL_EN = /(?<!(,|;|and|or|to|–|[A-Z][a-z]*) )(?<![\d.,−+-])1 (minutes|hours|seconds|days|weeks|months|years|steps|times|ticks|cents|lots|orders|trades|fills|units|shares|contracts|periods|euros|rolls|tosses|draws|trials|rounds|arrivals|points)\b(?!²)/;
const ONE_PLURAL_DE = /(?<!(,|;|und|oder|bis|–|[A-Z][a-zäöü]*) )(?<![\d.,−+-])1 (Minuten|Stunden|Sekunden|Tagen|Wochen|Monaten|Jahren|Schritten|Schritte|Würfe|Würfen|Runden|Ticks|Lots|Orders|Trades|Fills|Einheiten|Aktien|Kontrakte|Kontrakten|Ankünfte|Ankünften)(?![\wäöü²])/;

const sameRounded = (a, b) => Number(a.toPrecision(3)) === Number(b.toPrecision(3));

// The problems of one English task, each as [check, detail].
function problemsEn(SL, task) {
  const out = [];
  const prompt = plain(task.prompt);
  if (task.type === 'choice') {
    const values = task.options.map((o) => JSON.stringify(o.value));
    const labels = task.options.map((o) => plain(o.label));
    if (new Set(values).size !== values.length) out.push(['choice with two equal values', values.join(' | ')]);
    if (new Set(labels).size !== labels.length) out.push(['choice with two equal labels', labels.join(' | ')]);
  } else {
    const a = task.answer;
    // An event that covers all outcomes or none ("a sum of at least 2" with two dice) has the probability 1 or 0.
    if (task.percentHint !== false && PROBABILITY.test(prompt)) {
      if (Math.abs(a) <= 1e-9 || Math.abs(a - 1) <= 1e-9) out.push(['probability 0 or 1', String(a)]);
      else if (a > 0 && a < 1 && Number(a.toPrecision(3)) === 1) out.push(['probability 0 or 1', 'rounds to 1: ' + a]);
    }
    const copied = givenNumbers(task.prompt).find((x) => SL.ui.isCorrect(x, task));
    if (copied !== undefined) out.push(['answer repeats a given number', copied + ' is accepted for ' + a]);
    const start = startValues(task.prompt).find((x) => SL.ui.isCorrect(x, task));
    if (start !== undefined) out.push(['answer repeats the start value', start + ' is accepted for ' + a]);
    const slip = (task.mistakes || []).find((m) => sameRounded(m.value, a));
    if (slip) out.push(['a diagnosed mistake gives the answer', slip.value + ' for ' + a]);
  }
  // Each on the prompt as written and with TeX taken off lone numbers ("in \(0\) minutes", "probability \(1\)").
  const words = wording(task.prompt);
  const either = (re) => re.test(prompt) || re.test(words);
  if (either(ZERO_SPAN)) out.push(['no time or no trials', '']);
  if (either(ZERO_PARAM) || either(ZERO_AMOUNT)) out.push(['zero parameter', '']);
  if (either(CERTAIN_PARAM)) out.push(['certain parameter', '']);
  if (either(SURE_PERCENT)) out.push(['0% or 100% given', '']);
  if (ONE_PLURAL_EN.test(words)) out.push(['"1" with a plural', '']);
  for (const rows of matrices(task.prompt)) {
    // A transition matrix with equal rows forgets its state at once; a joint table with equal rows has an independent, uniform Y.
    // Only tables with a fraction in them: integer matrices whose rows happen to add up to 1 are not probabilities.
    const sum = (r) => r.reduce((x, y) => x + y, 0);
    const probabilities = rows.some((r) => r.some((v) => !Number.isInteger(v))) &&
      (rows.every((r) => Math.abs(sum(r) - 1) < 1e-9) || Math.abs(sum(rows.map(sum)) - 1) < 1e-9);
    if (probabilities && rows.every((r) => r.join() === rows[0].join())) { out.push(['probability table with equal rows', '']); break; }
  }
  return out;
}

function problemsDe(task) {
  return ONE_PLURAL_DE.test(wording(task.prompt)) ? [['"1" with a plural (German)', '']] : [];
}

// The rare legitimate exceptions: generator key → { check: reason }.
const EXCEPTIONS = {
  'werkzeuge-1 practice compoundTask': {
    '0% or 100% given': '100% interest compounded ever more often is Bernoulli’s classic road to e; the rate is the point of the task.'
  },
  'maerkte-3 bridge bridgeImpactLow': {
    'zero parameter': 'the balanced minute “(0 lots)” is the reference the buying is compared with, not a parameter of the task.'
  }
};
const used = new Set();

// Problems of a source over all seeds, with up to three English examples per check.
function collect(src, lang, seeds) {
  const SL = lang === 'en' ? EN : DE;
  const found = {};
  for (let seed = 1; seed <= seeds; seed += 1) {
    const tasks = tasksOf(SL, src, seed);
    tasks.forEach((task, i) => {
      for (const [check, detail] of lang === 'en' ? problemsEn(SL, task) : problemsDe(task)) {
        const allowed = EXCEPTIONS[src.key] && EXCEPTIONS[src.key][check];
        if (allowed) { used.add(src.key + ' / ' + check); continue; }
        const f = (found[check] = found[check] || { count: 0, examples: [] });
        f.count += 1;
        if (f.examples.length < 3) {
          // Shown in English, also for a German problem: the same seed gives the same numbers.
          const en = tasksOf(EN, src, seed)[i];
          f.examples.push('seed ' + seed + (src.build ? ', task ' + i : '') + ': ' + plain(en.prompt).slice(0, 300) +
            ' → ' + en.answer + (detail ? ' (' + detail + ')' : '') +
            (lang === 'de' ? ' | DE: ' + plain(task.prompt).slice(0, 200) : ''));
        }
      }
    });
  }
  return Object.keys(found).map((check) => src.key + ' – ' + check + ' in ' + found[check].count + ' of ' + seeds + ' seeds:\n    ' + found[check].examples.join('\n    '));
}

const ALL_EN = sources(EN);
const ALL_DE = sources(DE);
const groups = Array.from(new Set(ALL_EN.map((s) => s.group)));

test('generator sources: every level with content and every five-phase lesson', () => {
  const built = EN.areas.reduce((all, a) => all.concat(a.levels), []).filter((l) => EN.levelBuilt(l));
  for (const level of built) assert.ok(groups.includes(level.id), level.id + ' has no generators');
  assert.equal(ALL_EN.length, ALL_DE.length);
  assert.equal(new Set(ALL_EN.map((s) => s.key)).size, ALL_EN.length, 'generator keys are unique');
});

test('the checks recognise trivial tasks', () => {
  const task = (prompt, answer, extra) => Object.assign({ prompt, answer, hints: [], solution: '' }, extra);
  const checks = (t) => problemsEn(EN, t).map((p) => p[0]);
  assert.deepEqual(checks(task('<p>Two fair dice are rolled. How likely is a sum of at least 2?</p>', 1)), ['probability 0 or 1']);
  assert.deepEqual(checks(task('<p>Suppose \\(P(B) = 0.4\\) and \\(P(A \\cap B) = 0.16\\). What is \\(P(A \\mid B)\\)?</p>', 0.4)), ['answer repeats a given number']);
  assert.deepEqual(checks(task('<p>How likely is no order in 0 minutes?</p>', 0.5)), ['no time or no trials']);
  assert.deepEqual(checks(task('<p>Orders arrive at \\(\\lambda = 0\\) per minute.</p>', 3)), ['zero parameter']);
  assert.deepEqual(checks(task('<p>A coin is tossed 2 times.</p>', 0.25, { mistakes: [{ value: 0.25, message: '' }] })), ['a diagnosed mistake gives the answer']);
  assert.deepEqual(checks(task('<p>\\(P = \\begin{pmatrix}0.6 & 0.4 \\\\ 0.6 & 0.4\\end{pmatrix}\\)</p>', 2)), ['probability table with equal rows']);
  assert.deepEqual(checks(task('<p>Fixed costs of 1 ticks.</p>', 2)), ['"1" with a plural']);
  assert.deepEqual(checks({ type: 'choice', prompt: '<p>Which?</p>', answer: 'a', options: [{ value: 'a', label: 'x' }, { value: 'b', label: 'x' }] }), ['choice with two equal labels']);
  // Numbers in TeX count as well, and a "<" in TeX does not hide the rest of the prompt.
  assert.deepEqual(checks(task('<p>Fills arrive at \\(\\lambda = 2\\) per minute. How many fills do you expect in \\(0\\) minutes?</p>', 0)), ['no time or no trials']);
  assert.deepEqual(checks(task('<p>Each order hits with probability \\(1\\). How many fills do 20 orders bring?</p>', 20)), ['certain parameter']);
  assert.deepEqual(checks(task('<p>A fill rate of \\(100\\%\\). How many fills do 20 orders bring?</p>', 20)), ['0% or 100% given']);
  assert.deepEqual(checks(task('<p>\\(X\\) is uniform on \\([0, 1]\\). What is \\(P(0 < X \\le 0.4)\\)?</p>', 0.4)), ['answer repeats a given number']);
  // A whole-number start value counts: with μ = ½σ² the median of a GBM stays at S_0, and 101.005 is within rounding of 100.
  assert.deepEqual(checks(task('<p>A price follows a GBM with \\(S_0\\) = €80, \\(\\mu = 0.08\\) and \\(\\sigma = 0.4\\). What is the median of \\(S_t\\) after \\(t = 4\\) years?</p>', 80)), ['answer repeats the start value']);
  assert.deepEqual(checks(task('<p>A price follows a GBM with \\(S_0\\) = €100, \\(\\mu = 0.05\\) and \\(\\sigma = 0.3\\). What is the median of \\(S_t\\) after \\(t = 2\\) years?</p>', 101.005)), ['answer repeats the start value']);
  assert.deepEqual(checks(task('<p>\\(X_t = X_0 + \\mu t + \\sigma W_t\\) with \\(X_0 = 20\\), \\(\\mu = -1\\) and \\(\\sigma = 1\\). At \\(t = 4\\), where is the upper end of the band?</p>', 20)), ['answer repeats the start value']);
  assert.deepEqual(checks(task('<p>\\(X_t = X_0 + \\mu t + \\sigma W_t\\) with \\(X_0 = 20\\), \\(\\mu = 1\\) and \\(\\sigma = 1\\). At \\(t = 4\\), where is the upper end of the band?</p>', 28)), []);
  // An integer matrix whose rows happen to add up to 1 is no probability table.
  assert.deepEqual(checks(task('<p>\\(A = \\begin{pmatrix}0 & 1 \\\\ 0 & 1\\end{pmatrix}\\), \\(B = \\begin{pmatrix}4 & 0 \\\\ -1 & 3\\end{pmatrix}\\). What is \\((AB)_{21}\\)?</p>', -1)), []);
  // Not trivial: a table entry to read, a Φ value to use, a whole number that coincides, a list of counts.
  assert.deepEqual(checks(task('<p>Use \\(\\Phi(2) \\approx 0.9772\\).</p>', 0.9772)), []);
  assert.deepEqual(checks(task('<p>In 5 minutes you count 4, 2, 1 orders.</p>', 2.333)), []);
  assert.deepEqual(checks(task('<p>Let \\(f(x) = 4x - 2\\). What is \\(f(1)\\)?</p>', 2)), []);
});

for (const group of groups) {
  test(`generators of ${group} give no trivial tasks`, () => {
    const problems = [];
    ALL_EN.filter((s) => s.group === group).forEach((src) => problems.push(...collect(src, 'en', SEEDS)));
    ALL_DE.filter((s) => s.group === group).forEach((src) => problems.push(...collect(src, 'de', DE_SEEDS)));
    assert.ok(!problems.length, problems.length + ' kind(s) of trivial task:\n  ' + problems.join('\n  '));
  });
}

// Stand-in generators with the faults this file looks for, run through the same seeds and checks as the real ones.
test('a degenerate stand-in generator is caught', () => {
  const standIns = [
    // The task the owner met: with s = 2 the event covers every outcome.
    { check: 'probability 0 or 1', gen(rng) {
      const s = rng.int(2, 12);
      let count = 0;
      for (let r = 1; r <= 6; r += 1) for (let c = 1; c <= 6; c += 1) if (r + c >= s) count += 1;
      return { prompt: `<p>Two fair dice are thrown. How likely is a sum of at least ${s}?</p>`, answer: count / 36, hints: [], solution: '' };
    } },
    { check: 'no time or no trials', gen(rng) {
      const t = rng.int(0, 3);
      return { prompt: `<p>Fills arrive at \\(\\lambda = 2\\) per minute. How many fills do you expect in \\(${t}\\) minutes?</p>`, answer: 2 * t, hints: [], solution: '' };
    } },
    // P(A | B) = q repeats P(B) whenever q happens to equal it.
    { check: 'answer repeats a given number', gen(rng) {
      const pB = rng.pick([0.2, 0.4, 0.5]);
      const q = rng.pick([0.2, 0.4, 0.5]);
      return { prompt: `<p>Suppose \\(P(B) = ${pB}\\) and \\(P(A \\cap B) = ${Math.round(pB * q * 1000) / 1000}\\). What is \\(P(A \\mid B)\\)?</p>`, answer: q, hints: [], solution: '' };
    } },
    // A GBM whose log drift vanishes for μ = ½σ² = 0.08: the median stays at S_0.
    { check: 'answer repeats the start value', gen(rng) {
      const s0 = rng.pick([50, 80, 100]);
      const mu = rng.pick([0.04, 0.08]);
      const sig = rng.pick([0.2, 0.4]);
      const t = rng.int(2, 5);
      return { prompt: `<p>A price follows a GBM with \\(S_0\\) = €${s0}, \\(\\mu = ${mu}\\) and \\(\\sigma = ${sig}\\). What is the median of \\(S_t\\) after \\(t = ${t}\\) years?</p>`,
        answer: s0 * Math.exp((mu - sig * sig / 2) * t), hints: [], solution: '' };
    } },
    { check: 'choice with two equal values', gen(rng) {
      const a = rng.int(1, 3);
      const b = rng.int(1, 3);
      return { type: 'choice', prompt: '<p>Which spread is wider?</p>', answer: a, options: [{ value: a, label: 'A' }, { value: b, label: 'B' }], hints: [], solution: '' };
    } }
  ];
  for (const s of standIns) {
    const found = collect({ key: 'stand-in', gen: s.gen }, 'en', SEEDS);
    assert.ok(found.some((f) => f.includes(' – ' + s.check + ' in ')), s.check + ' not caught: ' + found.join('\n'));
  }
});

const byKey = (key) => {
  const src = ALL_EN.find((s) => s.key === key);
  assert.ok(src, 'no generator ' + key);
  return src;
};
// Every number written in a prompt, whole numbers included.
const numbersIn = (html) => (plain(html).replace(/−/g, '-').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);

// Found by reading tasks: a symmetric set-up answers itself (equal rates, bounds equally far, equally sticky states,
// gain = loss), and a factor or coefficient must not be the answer. The generators draw such parameters again.
test('no generator answers itself by symmetry', () => {
  const HALF = ['prozesse-3 practice nextBuy', 'poisson-mischen calculate nextType', 'prozesse-6 practice ruinBasic', 'prozesse-6 practice ruinTwoStep',
    'prozesse-6 practice inventoryLimits', 'prozesse-5 practice twoStateStationaryTask', 'werkzeuge-8 practice fixed2Task', 'wahrscheinlichkeit-4 practice breakEven'];
  const COPIED = ['werkzeuge-4 practice optimalQuote', 'maerkte-5 practice martRateTask'];
  const bad = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    for (const key of HALF) {
      const task = tasksOf(EN, byKey(key), seed)[0];
      const p = plain(task.prompt);
      if (Math.abs(task.answer - 0.5) < 1e-9 || /currently at 0\b/.test(p) || /You have €(\d+) .* won €\1\b/.test(p)) bad.push(key + ', seed ' + seed + ': ' + p);
    }
    for (const key of COPIED) {
      const task = tasksOf(EN, byKey(key), seed)[0];
      if (numbersIn(task.prompt).includes(task.answer)) bad.push(key + ', seed ' + seed + ': ' + plain(task.prompt) + ' → ' + task.answer);
    }
    // A run of k bid fills: with equal rates each fill is a bid fill with ½, and the level-3 task becomes a coin-toss run.
    for (const key of ['prozesse-3 practice sameSideRun', 'poisson-mischen calculate sameSideRun']) {
      const run = tasksOf(EN, byKey(key), seed)[0];
      const rates = numbersIn(run.prompt);
      if (rates[0] === rates[1]) bad.push(key + ', seed ' + seed + ': ' + plain(run.prompt));
    }
  }
  assert.deepEqual(bad, []);
});

// Coincidences rare enough to slip through 300 seeds, found with 2000: they stay out.
test('generators fixed after a run with 2000 seeds stay clean', () => {
  const RARE = ['werkzeuge-7 practice weightedSum', 'prozesse-8 practice ouEmStep', 'maerkte-3 practice ciTask', 'maerkte-3 bridge bridgeImpactLow',
    'maerkte-7 practice binomialTask', 'maerkte-7 practice arbitrageTask', 'poisson-schaetzen calculate intervalBound',
    'maerkte-6 practice solutionTask', 'maerkte-6 practice quantileTask'];
  const problems = [];
  for (const key of RARE) problems.push(...collect(byKey(key), 'en', 2000));
  assert.ok(!problems.length, problems.join('\n  '));
});

// A rate is no probability: an upper bound of 0.9994 per minute (21 orders in 30 minutes) must accept 0.999, which the
// tolerance for answers between 0 and 1 refused. The answers and their three-digit roundings over many seeds.
test('rate bounds just below 1 accept their rounded value', () => {
  const bad = [];
  for (const key of ['prozesse-3 practice intervalBound', 'poisson-schaetzen calculate intervalBound', 'prozesse-3 bridge mmRateInterval']) {
    for (let seed = 1; seed <= 3000; seed += 1) {
      const task = tasksOf(EN, byKey(key), seed)[0];
      try { checkTask(EN, task, key + ', seed ' + seed); } catch (e) { if (bad.length < 5) bad.push(e.message); }
    }
  }
  assert.deepEqual(bad, []);
  const g = byKey('prozesse-3 practice intervalBound').gen;
  const task = Object.assign(g(EN.random.createRng(1)), { answer: 0.7 + 1.96 * Math.sqrt(21) / 30 });
  assert.ok(EN.ui.isCorrect(0.999, task));
});

test('every exception is still needed', () => {
  const unused = [];
  for (const key of Object.keys(EXCEPTIONS)) {
    assert.ok(ALL_EN.some((s) => s.key === key), 'exception for an unknown generator: ' + key);
    for (const check of Object.keys(EXCEPTIONS[key])) {
      if (used.has(key + ' / ' + check)) continue;
      // The group test may not have run (a name pattern); look for yourself.
      const src = ALL_EN.find((s) => s.key === key);
      collect(src, 'en', SEEDS);
      if (!used.has(key + ' / ' + check)) unused.push(key + ' / ' + check);
    }
  }
  assert.deepEqual(unused, [], 'exceptions that no task needs any more');
});
