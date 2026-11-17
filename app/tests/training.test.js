/* Calibration trainer and number sprint: question generators against independent computations, scoring, and stored progress. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, assertEnglish, near, STORE_KEY } = require('./helpers.js');

const SL = loadApp('de');
const EN = loadApp('en');
const C = SL.calibration;
const S = SL.sprint;

const plain = (x) => JSON.parse(JSON.stringify(x));
const fresh = (stored) => loadApp('de', { stored });
const savedExtras = (app) => JSON.parse(app.testStorage.getItem(STORE_KEY)).extras;

// ---------- Exact arithmetic for the checks ----------

const big = (n) => BigInt(n);
function bigFactorial(n) {
  let f = 1n;
  for (let i = 2n; i <= big(n); i += 1n) f *= i;
  return f;
}
function bigChoose(n, k) {
  return bigFactorial(n) / (bigFactorial(k) * bigFactorial(n - k));
}
// A ratio of big integers as a number, to about 15 digits.
function ratio(a, b) {
  const scale = 10n ** 30n;
  return Number((a * scale) / b) / 1e30;
}
function choose(n, k) {
  return Number(bigChoose(n, k));
}
// Ways three dice show the sum s, by inclusion–exclusion over the faces above 6.
function threeDiceWays(s) {
  let ways = 0;
  for (let k = 0; k <= 3; k += 1) {
    const m = s - 3 - 6 * k;
    if (m >= 0) ways += (k % 2 ? -1 : 1) * choose(3, k) * ((m + 2) * (m + 1) / 2);
  }
  return ways;
}
const twoDiceSum = (s) => (s < 2 || s > 12 ? 0 : 6 - Math.abs(s - 7));
const deNumber = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const texNumber = (s) => Number(String(s).replace(/\\,/g, '').replace('{,}', '.'));

// ---------- Calibration: statistics ----------

test('calibration: the range of a well-calibrated player and its exact probability', () => {
  // 10 questions at 90 %: P(X ≤ 6) = 1.28 % ≤ 5 %, P(X ≤ 7) = 7.02 % > 5 %, so 7 to 10.
  const r = C.plausibleRange(10, 0.9);
  assert.equal(r.lo, 7);
  assert.equal(r.hi, 10);
  let cover = 0n;
  for (let k = 7; k <= 10; k += 1) cover += bigChoose(10, k) * 9n ** big(k);
  near(r.cover, ratio(cover, 10n ** 10n), 1e-12, 'cover at 90 %');
  // 10 questions at 50 %: 11/1024 ≤ 5 % < 56/1024 on each side, so 2 to 8 with 1 − 22/1024.
  const half = C.plausibleRange(10, 0.5);
  assert.deepEqual([half.lo, half.hi], [2, 8]);
  near(half.cover, 1 - 22 / 1024, 1e-12, 'cover at 50 %');
  // Every range leaves at most 5 % on either side, and moving either end inwards would leave more.
  for (const [n, p] of [[10, 0.8], [30, 0.9], [57, 0.5], [200, 0.8], [400, 0.9]]) {
    const x = C.plausibleRange(n, p);
    const tenths = Math.round(p * 10);
    const pmf = [];
    let row = 1n;
    for (let k = 0; k <= n; k += 1) {
      pmf.push(ratio(row * big(tenths) ** big(k) * big(10 - tenths) ** big(n - k), 10n ** big(n)));
      row = row * big(n - k) / big(k + 1);
    }
    const sum = (a, b) => pmf.slice(a, b + 1).reduce((s, v) => s + v, 0);
    const below = sum(0, x.lo - 1);
    const above = sum(x.hi + 1, n);
    assert.ok(below <= 0.05 + 1e-9 && above <= 0.05 + 1e-9, n + ', ' + p + ': tails ' + below + ', ' + above);
    if (x.lo > 0 || x.lo < n) assert.ok(sum(0, x.lo) > 0.05, n + ', ' + p + ': the lower end could move up');
    if (x.hi < n) assert.ok(sum(x.hi, n) > 0.05, n + ', ' + p + ': the upper end could move down');
    near(x.cover, 1 - below - above, 1e-9, n + ', ' + p + ': cover');
  }
});

test('calibration: Clopper–Pearson intervals match known values', () => {
  const a = C.clopperPearson(9, 10);
  near(a[0], 0.5550, 1e-4, 'lower 9/10');
  near(a[1], 0.9975, 1e-4, 'upper 9/10');
  const b = C.clopperPearson(0, 10);
  assert.equal(b[0], 0);
  near(b[1], 1 - Math.pow(0.025, 1 / 10), 1e-9, 'upper 0/10');
  const c = C.clopperPearson(10, 10);
  near(c[0], Math.pow(0.025, 1 / 10), 1e-9, 'lower 10/10');
  assert.equal(c[1], 1);
  const d = C.clopperPearson(45, 100);
  near(d[0], 0.3503, 2e-4, 'lower 45/100');
  near(d[1], 0.5527, 2e-4, 'upper 45/100');
});

test('calibration: hit counts are judged honestly', () => {
  const fits = C.judgeHits(7, 10, 0.9);
  assert.equal(fits.verdict, 'fits');
  // An overconfident player with a true rate of 70 % still lands in 7…10 with probability P(Bin(10, 0.7) ≥ 7).
  let inRange = 0n;
  for (let k = 7; k <= 10; k += 1) inRange += bigChoose(10, k) * 7n ** big(k) * 3n ** big(10 - k);
  near(1 - fits.power, ratio(inRange, 10n ** 10n), 1e-12, 'power');
  const narrow = C.judgeHits(5, 10, 0.9);
  assert.equal(narrow.verdict, 'narrow');
  let tail = 0n;
  for (let k = 0; k <= 5; k += 1) tail += bigChoose(10, k) * 9n ** big(k);
  near(narrow.tail, ratio(tail, 10n ** 10n), 1e-12, 'tail');
  const wide = C.judgeHits(10, 10, 0.5);
  assert.equal(wide.verdict, 'wide');
  near(wide.tail, 1 / 1024, 1e-12, 'tail of 10/10 at 50 %');
  assert.equal(C.judgeHits(100, 100, 0.9).verdict, 'wide', 'never missing at 90 % is too wide in the long run');
  assert.equal(C.judgeHits(78, 100, 0.9).verdict, 'narrow');
  assert.equal(C.judgeHits(88, 100, 0.9).verdict, 'fits');
  for (const j of [fits, narrow, wide]) {
    for (const scope of ['round', 'all']) {
      const de = C.verdictHtml(j, scope);
      assert.ok(!/NaN|undefined/.test(de), de);
      const en = EN.calibration.verdictHtml(EN.calibration.judgeHits(j.hits, j.n, j.p), scope);
      assertEnglish([en], 'verdict ' + j.verdict + ' ' + scope);
    }
  }
});

test('calibration: a long history is judged exactly and quickly', () => {
  // 500 rounds of ten questions: the judgement used to take seconds (it ran on the page several times per drawing).
  const started = Date.now();
  const j = C.judgeHits(4480, 5000, 0.9);
  assert.ok(Date.now() - started < 400, 'judging 5000 questions took ' + (Date.now() - started) + ' ms');
  // The Clopper–Pearson ends solve their defining equations, computed here term by term in log space.
  const logPmf = (k, n, q) => SL.stats.logFactorial(n) - SL.stats.logFactorial(k) - SL.stats.logFactorial(n - k) + k * Math.log(q) + (n - k) * Math.log(1 - q);
  const cdf = (x, n, q) => { let s = 0; for (let k = 0; k <= x; k += 1) s += Math.exp(logPmf(k, n, q)); return s; };
  near(1 - cdf(4479, 5000, j.ci[0]), 0.025, 1e-7, 'lower end');
  near(cdf(4480, 5000, j.ci[1]), 0.025, 1e-7, 'upper end');
  near(j.tail, cdf(4480, 5000, 0.9), 1e-9, 'tail');
  // The range of a well-calibrated player: at most 5 % below and above, and no narrower range does that.
  assert.ok(cdf(j.lo - 1, 5000, 0.9) <= 0.05 && cdf(j.lo, 5000, 0.9) > 0.05);
  assert.ok(1 - cdf(j.hi, 5000, 0.9) <= 0.05 + 1e-12 && 1 - cdf(j.hi - 1, 5000, 0.9) > 0.05);
});

test('calibration: all levels together are judged by the exact distribution of the total', () => {
  // Every question on its own, one after another: an independent way to the same distribution.
  const byQuestion = (parts) => {
    let d = [1];
    parts.forEach((part) => {
      for (let i = 0; i < part.n; i += 1) {
        const next = new Array(d.length + 1).fill(0);
        d.forEach((q, k) => { next[k] += q * (1 - part.p); next[k + 1] += q * part.p; });
        d = next;
      }
    });
    return d;
  };
  // Thirty hits out of thirty at 50, 80 and 90 %: each level alone fits at 80 and 90 %, together it is clearly too wide.
  const always = [{ n: 10, hits: 10, p: 0.5 }, { n: 10, hits: 10, p: 0.8 }, { n: 10, hits: 10, p: 0.9 }];
  const j = C.judgePooled(always);
  assert.equal(C.judgeHits(10, 10, 0.9).verdict, 'fits');
  assert.equal(j.verdict, 'wide');
  near(j.tail, Math.pow(0.5, 10) * Math.pow(0.8, 10) * Math.pow(0.9, 10), 1e-15, 'tail of 30/30');
  near(j.expected, 22, 1e-12, 'expected hits');
  for (const parts of [always, [{ n: 30, hits: 20, p: 0.9 }, { n: 20, hits: 15, p: 0.5 }], [{ n: 50, hits: 30, p: 0.8 }, { n: 10, hits: 5, p: 0.5 }]]) {
    const d = byQuestion(parts);
    const r = C.judgePooled(parts);
    const below = d.slice(0, r.lo).reduce((a, b) => a + b, 0);
    const above = d.slice(r.hi + 1).reduce((a, b) => a + b, 0);
    assert.ok(below <= 0.05 + 1e-12 && above <= 0.05 + 1e-12 && below + d[r.lo] > 0.05 && above + d[r.hi] > 0.05, JSON.stringify(r));
    near(r.cover, 1 - below - above, 1e-12, 'cover');
  }
  assert.equal(C.judgePooled([{ n: 30, hits: 20, p: 0.9 }, { n: 20, hits: 15, p: 0.5 }]).verdict, 'fits');
  assert.equal(C.judgePooled([{ n: 30, hits: 15, p: 0.9 }, { n: 20, hits: 5, p: 0.5 }]).verdict, 'narrow');
});

test('calibration: the verdict texts say what they refer to, in correct German and English', () => {
  const cases = [[1, 10, 0.9], [0, 10, 0.8], [10, 10, 0.5], [10, 10, 0.9], [7, 10, 0.9], [5, 10, 0.5], [180, 200, 0.9], [150, 200, 0.9]];
  for (const [hits, n, p] of cases) {
    for (const scope of ['round', 'all']) {
      const de = C.verdictHtml(C.judgeHits(hits, n, p), scope);
      const en = EN.calibration.verdictHtml(EN.calibration.judgeHits(hits, n, p), scope);
      const where = hits + '/' + n + ' at ' + p + ' (' + scope + ')';
      // The range of a well-calibrated player is named in every verdict, so "this range" never stands alone.
      const range = C.plausibleRange(n, p);
      assert.ok(de.includes(range.lo + ' bis ' + range.hi) && en.includes(range.lo + ' to ' + range.hi), where + ': range named');
      assert.ok(!/\b1 hits\b|\b0 hits or|or more out of|just below|oder weniger Treffer|oder mehr Treffer/.test(de + en), where + ': ' + en);
      const j = C.judgeHits(hits, n, p);
      // What a result in the range cannot rule out is said only for a result in the range.
      if (j.verdict !== 'fits') assert.ok(!/in diesem Bereich/.test(de) && !/this range/.test(en), where + ': ' + en);
      assertEnglish([en], where);
    }
  }
  const fits = C.judgeHits(7, 10, 0.9);
  let inRange = 0n;
  for (let k = 7; k <= 10; k += 1) inRange += bigChoose(10, k) * 7n ** big(k) * 3n ** big(10 - k);
  near(fits.inRange, ratio(inRange, 10n ** 10n), 1e-12, 'a 70 % player inside 7…10');
  assert.match(C.verdictHtml(fits, 'round'), /65\s%\sin diesem Bereich, und wer mit zu breiten Intervallen immer trifft, sowieso/);
});

test('calibration: a single group like 8.000 is not silently read as 8', () => {
  const de = C.readBounds('8.000', '9000', 'log');
  assert.equal(de.ok, false);
  assert.equal(de.field, 'lo');
  assert.match(de.error, /mehrdeutig.*8000/);
  assert.equal(EN.calibration.readBounds('5000', '8,000', 'log').field, 'hi');
  for (const text of ['8000', '8 000', '3.628.800', '9.000,5', '0,125', '0.125', '1,5e3', '12,5']) assert.ok(C.readBounds(text, '1e9', 'log').ok, text);
  near(C.readBounds('8 000', '9.000.000', 'log').hi, 9e6, 1e-9, 'several groups');
  for (const text of ['8000', '3,628,800', '0,125', '1.5e3', '12.5']) assert.ok(EN.calibration.readBounds(text, '1e9', 'log').ok, 'en ' + text);
  assert.equal(C.widthText('compute', [1.04, 1.05, 1.04]), 'Faktor 1,04');
  assert.equal(EN.calibration.widthText('fact', [1.5]), 'factor 1.5');
});

test('calibration: a mantissa before an exponent ("1.234e5") is not taken for a thousands group', () => {
  // A German learner writing scientific notation with a point used to be told to write "1234".
  const de = C.readBounds('1.234e5', '2e5', 'log');
  assert.ok(de.ok, JSON.stringify(de));
  near(de.lo, 123400, 1e-6, 'mantissa with a point');
  assert.equal(C.ambiguousGroup('1.234E5'), null);
  assert.equal(C.ambiguousGroup('1.234'), '1.234', 'a lone group stays ambiguous');
  assert.ok(EN.calibration.readBounds('1.234e5', '2e5', 'log').ok);
});

test('calibration: a bound shows as typed, and a miss by a hair never looks like a hit', () => {
  // A lower bound of 156.617 used to be previewed and reported as "156,6".
  assert.equal(C.short(156.617, 6), '156,617');
  assert.equal(C.short(156.617), '156,6');
  assert.equal(EN.calibration.short(0.123456, 6), '0.123456');
  // Truth 130.5144…, interval from 130.52: both would read "130,5", so the truth gets six digits.
  const truth = Math.sqrt(17034);
  assert.equal(C.truthDigits(130.52, 140, truth), 6);
  assert.equal(C.full(truth, false, 6), '130,514');
  assert.notEqual(C.short(130.52, 6), C.full(truth, false, 6));
  assert.equal(C.truthDigits(120, 140, truth), 4);
  assert.equal(C.full(truth), '130,5');
  // Large values keep their form: every digit of an integer, m · 10^k beyond.
  assert.equal(C.full(Math.pow(2, 48), false, 4), '281.474.976.710.656 \\((\\approx 2{,}81 \\cdot 10^{14})\\)');
  assert.equal(C.short(2.815e14, 6), '\\(2{,}815 \\cdot 10^{14}\\)');
  assert.equal(C.short(2.815e14), '\\(2{,}82 \\cdot 10^{14}\\)');
});

test('calibration: probability widths are counted in percentage points, singular and below one point', () => {
  // The summary used to say "1 Prozentpunkte", and a width of 0.4 points read as "0 percentage points".
  assert.equal(C.widthText('prob', [0.01]), '1 Prozentpunkt');
  assert.equal(EN.calibration.widthText('prob', [0.01]), '1 percentage point');
  assert.equal(C.widthText('prob', [0.004, 0.004]), '0,4 Prozentpunkte');
  assert.equal(EN.calibration.widthText('prob', [0.2]), '20 percentage points');
  assert.equal(C.widthText('prob', [0, 0]), '0 Prozentpunkte');
  assert.equal(C.widthText('prob', []), '–');
});

// ---------- Calibration: questions ----------

const ROUNDS_PER_GENERATOR = 40;
const seedsFor = (g) => (g.kind === 'random' ? 6 : g.kind === 'fact' ? 1 : ROUNDS_PER_GENERATOR);

test('calibration: every generator gives a well-formed question for every seed, in both languages', () => {
  for (const [app, lang] of [[SL, 'de'], [EN, 'en']]) {
    for (const g of app.calibration.GENERATORS) {
      for (let seed = 1; seed <= seedsFor(g); seed += 1) {
        const q = app.calibration.questionOf({ gen: g.id, seed });
        const where = lang + ' ' + g.id + ' seed ' + seed;
        assert.ok(['log', 'prob', 'count'].includes(q.scale), where + ': scale');
        let truth = q.truth;
        if (g.kind === 'random') {
          assert.ok(q.dist && typeof q.simulate === 'function', where + ': distribution');
          truth = q.simulate(app.random.createRng(seed));
          assert.ok(Number.isInteger(truth), where + ': outcome ' + truth);
          assert.ok(q.dist.values.includes(truth), where + ': outcome outside the support');
        } else if (q.scale === 'prob') {
          assert.ok(truth > 0.02 && truth < 0.98, where + ': probability ' + truth + ' is badly conditioned');
        } else {
          assert.ok(Number.isFinite(truth) && truth > 0, where + ': truth ' + truth);
        }
        const strings = [q.prompt, q.unit, q.explain(truth, 90), q.explain(truth, 50)];
        strings.forEach((s) => assert.ok(typeof s === 'string' && !/NaN|undefined|Infinity/.test(s), where + ': ' + s));
        assert.ok(q.prompt.length > 10, where + ': prompt');
        if (lang === 'en') assertEnglish(strings.filter(Boolean), where);
      }
    }
  }
});

const TIME = {
  'Sekunden hat ein Jahr mit 365 Tagen': 365 * 86400,
  'Minuten hat ein Jahr mit 365 Tagen': 365 * 1440,
  'Sekunden haben 30 Tage': 30 * 86400,
  'Stunden haben 10 Jahre mit je 365 Tagen': 87600,
  'Sekunden hat eine Woche': 604800,
  'Millisekunden hat ein Tag': 86400000,
  'Minuten haben 4 Wochen': 40320,
  'Sekunden haben 100 Jahre mit je 365 Tagen': 3153600000
};

// The truth of a question, worked out again from what its prompt says, by a different method.
function oracle(id, q) {
  const p = q.prompt;
  const m = (re) => {
    const r = re.exec(p);
    assert.ok(r, id + ': prompt not understood: ' + p);
    return r;
  };
  switch (id) {
    case 'pow2': return Number(2n ** big(m(/2\^\{(\d+)\}/)[1]));
    case 'pow3': return Number(3n ** big(m(/3\^\{(\d+)\}/)[1]));
    case 'product': { const r = m(/\\\((\d+) \\cdot (\d+)\\\)/); return Number(big(r[1]) * big(r[2])); }
    case 'factorial': return Number(bigFactorial(Number(m(/\\\((\d+)!\\\)/)[1])));
    case 'binomial': { const r = m(/\\binom\{(\d+)\}\{(\d+)\}/); return Number(bigChoose(Number(r[1]), Number(r[2]))); }
    case 'growth': {
      const r = m(/zu (\d+) % Zinsen pro Jahr.*nach (\d+) Jahren/);
      let money = 1000;
      for (let i = 0; i < Number(r[2]); i += 1) money += money * Number(r[1]) / 100;
      return money;
    }
    case 'small-rate': {
      const r = m(/\\\(([\d{},]+)\^\{(\d+)\}\\\)/);
      let x = 1;
      for (let i = 0; i < Number(r[2]); i += 1) x *= texNumber(r[1]);
      return x;
    }
    case 'time': return TIME[m(/^Wie viele (.+)\?$/)[1]];
    case 'root': { const n = texNumber(m(/\\sqrt\{([\d\\,]+)\}/)[1]); return Math.exp(Math.log(n) / 2); }
    case 'collector': {
      // The mean of the number of packs, from its exact distribution (a Markov chain), not from the harmonic sum.
      const n = Number(m(/hat (\d+) Bilder/)[1]);
      const dist = C.couponDist(n);
      return dist.values.reduce((s, v, i) => s + v * dist.pmf[i], 0);
    }
    case 'squares': { const n = Number(m(/\\dots \+ (\d+)\^2/)[1]); let s = 0; for (let k = 1; k <= n; k += 1) s += k * k; return s; }
    case 'exp': return Math.pow(Math.E, Number(m(/e\^\{(\d+)\}/)[1]));
    case 'light-time': return 499.00478383615643;
    case 'light-year': return 9460730472580.8;
    case 'six': { const n = Number(m(/(\d+)-mal mit einem fairen/)[1]); return ratio(6n ** big(n) - 5n ** big(n), 6n ** big(n)); }
    case 'half-heads': { const r = m(/(\d+)-mal eine faire Münze.*genau (\d+)-mal/); return ratio(bigChoose(Number(r[1]), Number(r[2])), 2n ** big(r[1])); }
    case 'birthday': {
      const n = Number(m(/sind (\d+) Menschen/)[1]);
      let all = 1n;
      for (let i = 0; i < n; i += 1) all *= big(365 - i);
      return 1 - ratio(all, 365n ** big(n));
    }
    case 'arrivals': {
      const r = m(/im Mittel (\d+) pro Minute.*höchstens (\d+)/);
      let term = Math.exp(-Number(r[1]));
      let s = term;
      for (let j = 1; j <= Number(r[2]); j += 1) {
        term *= Number(r[1]) / j;
        s += term;
      }
      return s;
    }
    case 'no-order': { const r = m(/im Mittel (\d+) pro Minute.*nächsten (\d+) Sekunden/); return Math.pow(Math.E, -Number(r[1]) * Number(r[2]) / 60); }
    case 'bayes': {
      const r = m(/haben ([\d,]+) % der Menschen.*bei (\d+) % der Kranken.*bei (\d+) % der Gesunden/);
      const prev = deNumber(r[1]) / 100;
      const sens = Number(r[2]) / 100;
      const fp = Number(r[3]) / 100;
      return sens * prev / (sens * prev + fp * (1 - prev));
    }
    case 'ruin': {
      // Solve P(k) = p·P(k+1) + q·P(k−1) with P(0) = 0, P(2a) = 1 by iteration rather than by the closed form.
      const r = m(/Wahrscheinlichkeit (\d+)\s% gewinnst.*startest mit (\d+) €/);
      const p = Number(r[1]) / 100;
      const a = Number(r[2]);
      let v = new Array(2 * a + 1).fill(0);
      v[2 * a] = 1;
      for (let it = 0; it < 200000; it += 1) {
        const next = v.slice();
        let change = 0;
        for (let k = 1; k < 2 * a; k += 1) {
          next[k] = p * v[k + 1] + (1 - p) * v[k - 1];
          change = Math.max(change, Math.abs(next[k] - v[k]));
        }
        v = next;
        if (change < 1e-15) break;
      }
      return v[a];
    }
    case 'three-dice': return threeDiceWays(Number(m(/genau (\d+)\?/)[1])) / 216;
    case 'coats': { const n = Number(m(/^(\d+) Personen/)[1]); let s = 0; let f = 1; for (let j = 0; j <= n; j += 1) { if (j) f *= j; s += (j % 2 ? -1 : 1) / f; } return s; }
    case 'many-sixes': {
      const r = m(/(\d+)-mal\. Wie wahrscheinlich fallen mindestens (\d+) Sechsen/);
      const n = Number(r[1]);
      let hits = 0n;
      for (let j = Number(r[2]); j <= n; j += 1) hits += bigChoose(n, j) * 5n ** big(n - j);
      return ratio(hits, 6n ** big(n));
    }
    default: return undefined;
  }
}

test('calibration: every computed truth agrees with an independent computation', () => {
  for (const g of C.GENERATORS.filter((x) => x.kind === 'compute' || x.kind === 'prob')) {
    const seeds = g.id === 'collector' ? 8 : ROUNDS_PER_GENERATOR;
    for (let seed = 1; seed <= seeds; seed += 1) {
      const q = C.questionOf({ gen: g.id, seed });
      const expected = oracle(g.id, q);
      assert.ok(Number.isFinite(expected), g.id + ': no independent value');
      near(q.truth, expected, 1e-9 * Math.max(1, Math.abs(expected)), g.id + ' seed ' + seed + ' (' + q.prompt + ')');
    }
  }
  for (const f of C.FACTS) {
    const q = C.questionOf({ gen: 'fact-' + f[0], seed: 1 });
    assert.equal(q.truth, f[3]);
    assert.ok(q.unit, f[0] + ': unit');
  }
  assert.ok(C.FACTS.length <= 25, 'at most 25 facts');
  assert.equal(new Set(C.FACTS.map((f) => f[0])).size, C.FACTS.length, 'fact ids are unique');
});

test('calibration: the distributions of the random questions are exact', () => {
  const total = (d) => d.pmf.reduce((a, b) => a + b, 0);
  const mean = (d) => d.values.reduce((s, v, i) => s + v * d.pmf[i], 0);
  const variance = (d) => d.values.reduce((s, v, i) => s + v * v * d.pmf[i], 0) - mean(d) * mean(d);
  // Dice sums: convolution against enumeration for three dice; mean 3.5n and variance 35n/12.
  const three = C.diceSumDist(3);
  three.values.forEach((s, i) => near(three.pmf[i], threeDiceWays(s) / 216, 1e-15, 'three dice ' + s));
  for (const n of [10, 50, 100]) {
    const d = C.diceSumDist(n);
    near(total(d), 1, 1e-12, 'dice sum mass');
    near(mean(d), 3.5 * n, 1e-9, 'dice sum mean');
    near(variance(d), 35 * n / 12, 1e-7, 'dice sum variance');
  }
  // All faces of a die: the mean is f · (1 + 1/2 + … + 1/f).
  for (const f of [6, 8, 10, 12]) {
    const d = C.couponDist(f);
    let harmonic = 0;
    for (let i = 1; i <= f; i += 1) harmonic += 1 / i;
    near(total(d), 1, 1e-12, 'coupon mass');
    near(mean(d), f * harmonic, 1e-8, 'coupon mean ' + f);
    assert.equal(d.values[0], f);
  }
  // Longest run: the recursion against all 2^12 sequences.
  const run = C.longestRunDist(12);
  const counts = new Array(13).fill(0);
  for (let m = 0; m < 4096; m += 1) {
    let best = 0;
    let cur = 0;
    for (let b = 0; b < 12; b += 1) {
      cur = (m >> b) & 1 ? cur + 1 : 0;
      best = Math.max(best, cur);
    }
    counts[best] += 1;
  }
  run.values.forEach((r, i) => near(run.pmf[i], counts[r] / 4096, 1e-14, 'longest run ' + r));
  near(total(C.longestRunDist(200)), 1, 1e-12, 'longest run mass');
});

test('calibration: the simulated outcomes follow the stated distributions (Monte Carlo)', () => {
  for (const id of ['heads', 'orders', 'walk', 'sixes', 'dice-sum', 'all-faces', 'longest-run']) {
    const q = C.questionOf({ gen: id, seed: 3 });
    const mu = q.dist.values.reduce((s, v, i) => s + v * q.dist.pmf[i], 0);
    const sd = Math.sqrt(q.dist.values.reduce((s, v, i) => s + v * v * q.dist.pmf[i], 0) - mu * mu);
    const rng = SL.random.createRng(20261111);
    const runs = 2000;
    let sum = 0;
    let inside = 0;
    const ideal = C.centralRange(q.dist.values, q.dist.pmf, 0.05);
    for (let i = 0; i < runs; i += 1) {
      const x = q.simulate(rng);
      sum += x;
      if (x >= ideal.lo && x <= ideal.hi) inside += 1;
    }
    near(sum / runs, mu, 4.5 * sd / Math.sqrt(runs), id + ': simulated mean');
    near(inside / runs, ideal.cover, 4.5 * Math.sqrt(ideal.cover * (1 - ideal.cover) / runs) + 1e-9, id + ': share inside the ideal interval');
    assert.ok(ideal.cover >= 0.9 - 1e-12, id + ': the ideal 90 % interval holds at least 90 %');
  }
});

test('calibration: the random walk is said to have expected value 0, not "−0"', () => {
  for (const app of [SL, EN]) {
    for (let seed = 1; seed <= 12; seed += 1) {
      const q = app.calibration.questionOf({ gen: 'walk', seed });
      const text = q.explain(0, 90);
      assert.match(text, /(Erwartungswert|Expected value) 0,/, text);
      // A negative zero anywhere, outside TeX exponents such as e^{-0{,}5}.
      assert.ok(!/[−-]0(?![\d,.{])/.test(text), text);
    }
  }
});

test('calibration: a round holds three, three, two and two questions of different generators; facts least asked first', () => {
  const kinds = {};
  C.GENERATORS.forEach((g) => { kinds[g.id] = g.kind; });
  for (let seed = 1; seed <= 50; seed += 1) {
    const round = C.buildRound(80, SL.random.createRng(seed), {});
    assert.equal(round.items.length, 10);
    const ids = round.items.map((it) => it.gen);
    assert.equal(new Set(ids).size, 10, 'different generators');
    const n = (k) => ids.filter((id) => kinds[id] === k).length;
    assert.deepEqual([n('compute'), n('prob'), n('random'), n('fact')], [3, 3, 2, 2]);
    round.items.forEach((it) => assert.ok(Number.isInteger(it.seed) && it.seed >= 0 && it.hit === null));
  }
  const seen = {};
  C.FACTS.forEach((f, i) => { seen['fact-' + f[0]] = i < C.FACTS.length - 2 ? 3 : 0; });
  const round = C.buildRound(90, SL.random.createRng(5), seen);
  const facts = round.items.filter((it) => kinds[it.gen] === 'fact').map((it) => it.gen).sort();
  assert.deepEqual(facts, C.FACTS.slice(-2).map((f) => 'fact-' + f[0]).sort());
});

test('calibration: bounds are read with the answer parser', () => {
  const ok = C.readBounds('1,4e11', '2*10^11', 'log');
  assert.ok(ok.ok);
  near(ok.lo, 1.4e11, 1, 'lower');
  near(ok.hi, 2e11, 1, 'upper');
  assert.equal(C.readBounds('5', '3', 'log').field, 'hi');
  assert.equal(C.readBounds('', '3', 'log').field, 'lo');
  assert.equal(C.readBounds('2', 'x', 'count').field, 'hi');
  const pct = C.readBounds('5 %', '0,3', 'prob');
  assert.ok(pct.ok);
  near(pct.lo, 0.05, 1e-12, 'percent');
  assert.equal(C.readBounds('5', '30', 'prob').ok, false, '5 for a probability needs a percent sign');
  assert.equal(C.readBounds('-0,1', '0,3', 'prob').ok, false);
  assert.ok(C.readBounds('-30', '-10', 'count').ok, 'a random walk may end below 0');
  assert.ok(C.isHit(3, 5, 5) && C.isHit(3, 5, 3) && !C.isHit(3, 5, 5.0001), 'the bounds count as inside');
});

test('calibration: widths compare within a kind; the ideal interval has width 1', () => {
  near(C.widthOf({ scale: 'log' }, 100, 400, 90), 4, 1e-12, 'factor');
  assert.equal(C.widthOf({ scale: 'log' }, 0, 400, 90), null);
  near(C.widthOf({ scale: 'prob' }, 0.1, 0.35, 90), 0.25, 1e-12, 'probability');
  const q = C.questionOf({ gen: 'heads', seed: 2 });
  const ideal = C.centralRange(q.dist.values, q.dist.pmf, 0.05);
  near(C.widthOf(q, ideal.lo, ideal.hi, 90), 1, 1e-12, 'ideal');
  const line = C.lineScale([1, 1e6, 300], true);
  assert.ok(line.log);
  assert.ok(line.pos(1) > 0 && line.pos(1e6) < 100 && line.pos(300) > line.pos(1));
  const flat = C.lineScale([5, 5, 5], false);
  near(flat.pos(5), 50, 1e-9, 'a single value sits in the middle');
});

// ---------- Calibration: stored progress ----------

function playRound(app, level, day, answerFor) {
  const K = app.calibration;
  const round = K.startRound(level, day, app.random.createRng(11));
  round.items.forEach((item, i) => {
    const q = K.questionOf(item);
    const [lo, hi] = answerFor(q, i);
    K.answerItem(round, i, lo, hi, day);
  });
  return round;
}

// An interval that hits (or misses) the truth on purpose.
const hitting = (q) => (q.dist ? [q.dist.values[0], q.dist.values[q.dist.values.length - 1]] : [q.truth / 2, q.truth * 2 > 1 && q.scale === 'prob' ? 1 : q.truth * 2]);

test('calibration: a round is stored as it is played and survives a reload', () => {
  const app = fresh();
  const K = app.calibration;
  assert.equal(K.statusText(), null, 'no status without data');
  const round = K.startRound(90, '2026-11-11', app.random.createRng(4));
  assert.match(K.statusText(), /Runde offen: 0\/10/);
  const q0 = K.questionOf(round.items[0]);
  K.answerItem(round, 0, ...hitting(q0), '2026-11-11');
  assert.equal(K.answerItem(round, 0, 0, 0, '2026-11-11'), null, 'an answered question cannot be answered again');
  // A reload rebuilds the same questions and continues at the first open one.
  const again = fresh(JSON.parse(app.testStorage.getItem(STORE_KEY)));
  const open = again.calibration.openRound(again.store.extra('calibration'));
  assert.ok(open);
  assert.equal(open.items[0].hit, true);
  assert.equal(again.calibration.questionOf(open.items[3]).prompt, K.questionOf(round.items[3]).prompt);
  // The rest of the round: hits on even questions, misses on odd ones.
  for (let i = 1; i < 10; i += 1) {
    const q = K.questionOf(round.items[i]);
    const res = K.answerItem(round, i, ...(i % 2 ? [-2, -1] : hitting(q)), '2026-11-11');
    if (q.dist && i % 2 === 0) assert.equal(res.hit, true);
    if (i === 9) assert.ok(res.entry, 'the last answer finishes the round');
  }
  const stored = savedExtras(app).calibration;
  assert.equal(stored.round, null);
  assert.equal(stored.rounds.length, 1);
  assert.equal(stored.rounds[0].level, 90);
  assert.equal(stored.rounds[0].items.length, 10);
  assert.equal(stored.rounds[0].items.filter((it) => it.h === 1).length, 5);
  // The streak counts the day the round is played (today), whatever day the round itself carries.
  assert.ok(JSON.parse(app.testStorage.getItem(STORE_KEY)).activity[app.store.dayKey()] >= 1, 'a finished round counts for the streak');
  const agg = K.aggregate(app.store.extra('calibration'), 90);
  assert.equal(agg.n, 10);
  assert.equal(agg.hits, 5);
  assert.equal(agg.path.length, 10);
  assert.match(K.statusText(), /^50\s%\sTreffer bei 90\s%$/);
  assertEnglish([EN.calibration.statusText() || ''], 'status');
});

test('calibration: a new round keeps the answers of the one left open', () => {
  const app = fresh();
  const K = app.calibration;
  const first = K.startRound(50, '2026-11-10', app.random.createRng(1));
  for (let i = 0; i < 3; i += 1) K.answerItem(first, i, ...hitting(K.questionOf(first.items[i])), '2026-11-10');
  K.startRound(50, '2026-11-11', app.random.createRng(2));
  const d = app.store.extra('calibration');
  assert.equal(d.rounds.length, 1);
  assert.equal(d.rounds[0].items.length, 3);
  assert.equal(d.rounds[0].day, '2026-11-10');
  assert.equal(K.aggregate(d, 50).n, 3);
  assert.equal(K.aggregate(d, 90).n, 0);
});

test('calibration: damaged stored data never breaks the page and is not thrown away', () => {
  const damaged = { extras: { calibration: { level: 'x', round: { level: 90, items: [{ gen: 'gone', seed: 1 }] }, rounds: [{ level: 90, items: [{ k: 'compute', h: 1 }, { k: 'nope', h: 7 }, null] }, 'junk', { level: 75, items: [] }], older: { 90: { n: 'a', hits: 3 } }, facts: [] } } };
  const app = fresh(damaged);
  const K = app.calibration;
  assert.match(K.statusText(), /^100\s%\sTreffer bei 90\s%$/);
  assert.equal(K.openRound(app.store.extra('calibration')), null);
  const agg = K.aggregate(app.store.extra('calibration'), 90);
  assert.deepEqual([agg.n, agg.hits, agg.rounds], [1, 1, 1]);
  K.startRound(90, '2026-11-11', app.random.createRng(3));
  const d = savedExtras(app).calibration;
  assert.equal(d.rounds.length, 3, 'stored rounds are kept, even those that cannot be read');
  assert.ok(Array.isArray(d.round.items) && d.round.items.length === 10);
  assert.ok(app.loadFailures && !Object.keys(app.loadFailures).length);
});

test('calibration: the tool status shows the rounds played even when another level is chosen', () => {
  // Played at 50 %, then switched the selector to 90 % without playing: the card used to show nothing.
  const items = [{ g: 'pow2', k: 'compute', h: 1, w: 2 }, { g: 'six', k: 'prob', h: 0, w: 0.2 }, { g: 'heads', k: 'random', h: 1, w: 1 }, { g: 'fact-everest', k: 'fact', h: 1, w: 1.1 }];
  const app = fresh({ extras: { calibration: { level: 90, round: null, rounds: [{ day: '2026-11-11', level: 50, items }], older: {}, facts: {} } } });
  assert.match(app.calibration.statusText(), /^75\s%\sTreffer bei 50\s%$/);
  const en = loadApp('en', { stored: { extras: { calibration: { level: 80, rounds: [{ day: '2026-11-11', level: 90, items }] } } } });
  assert.equal(en.calibration.statusText(), '75% hits at 90%');
});

test('calibration: the hit-rate chart is offered only when the kept rounds give it a path', () => {
  const items = (h) => Array.from({ length: 10 }, (_, i) => ({ g: 'pow2', k: 'compute', h: i < h ? 1 : 0, w: 2 }));
  const two = fresh({ extras: { calibration: { level: 90, rounds: [{ day: 'd', level: 90, items: items(9) }, { day: 'd', level: 90, items: items(8) }] } } });
  const agg = two.calibration.aggregate(two.store.extra('calibration'), 90);
  assert.equal(two.calibration.funnelStart(agg), 10);
  // Every question at 90 % lives on only as counts (its rounds were folded away): no chart, so no empty frame.
  const folded = fresh({ extras: { calibration: { level: 90, rounds: [{ day: 'd', level: 50, items: items(5) }], older: { 90: { n: 40, hits: 35, kinds: { compute: [40, 35] } } } } } });
  const agg2 = folded.calibration.aggregate(folded.store.extra('calibration'), 90);
  assert.equal(agg2.n, 40);
  assert.equal(folded.calibration.funnelStart(agg2), null);
  // A single kept question after the folded ones is no path either.
  const one = fresh({ extras: { calibration: { level: 90, rounds: [{ day: 'd', level: 90, items: items(1).slice(0, 1) }], older: { 90: { n: 40, hits: 35, kinds: {} } } } } });
  assert.equal(one.calibration.funnelStart(one.calibration.aggregate(one.store.extra('calibration'), 90)), null);
});

test('calibration: beyond the kept rounds the oldest live on as counts, so no answer is lost', () => {
  const rounds = [];
  for (let i = 0; i < C.KEEP; i += 1) rounds.push({ day: '2026-01-01', level: 80, items: [{ g: 'pow2', k: 'compute', h: i % 2, w: 2 }, { g: 'six', k: 'prob', h: 1, w: 0.2 }] });
  const app = fresh({ extras: { calibration: { level: 80, round: null, rounds, older: {}, facts: {} } } });
  const K = app.calibration;
  const before = K.aggregate(app.store.extra('calibration'), 80);
  playRound(app, 80, '2026-11-11', (q) => hitting(q));
  const d = app.store.extra('calibration');
  assert.equal(d.rounds.length, C.KEEP);
  assert.deepEqual(plain(d.older['80']), { n: 2, hits: 1, kinds: { compute: [1, 0], prob: [1, 1] } });
  const after = K.aggregate(d, 80);
  assert.equal(after.n, before.n + 10);
  assert.equal(after.start, 2);
  assert.equal(after.kinds.compute.n, before.kinds.compute.n + 3);
});

// ---------- Sprint: tasks ----------

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const fromSup = (s) => Number(s.split('').map((c) => SUP.indexOf(c)).join(''));
const BETS = { 'eine Sechs': 1 / 6, 'einen Pasch mit zwei Würfeln': 1 / 6, 'die Augensumme 7 mit zwei Würfeln': 1 / 6, 'zweimal Kopf bei zwei Münzwürfen': 1 / 4, 'die Augensumme 12 mit zwei Würfeln': 1 / 36 };

// The answer of a sprint task, worked out again from its German prompt.
function sprintOracle(t) {
  const p = t.prompt;
  let r;
  const is = (re) => (r = re.exec(p));
  const sign = (s) => (s === '+' ? 1 : -1);
  const twoSumAtMost = (s) => { let k = 0; for (let x = 2; x <= s; x += 1) k += twoDiceSum(x); return k; };
  // fractions
  if (is(/^(\d+)\/(\d+) als Dezimalzahl$/)) return r[1] / r[2];
  if (is(/^(\d+)\/(\d+) in Prozent$/)) return 100 * r[1] / r[2];
  if (is(/^(\d+)\/(\d+) ([+−]) (\d+)\/(\d+)$/)) return (r[3] === '+' ? 1 : -1) * (r[4] / r[5]) + r[1] / r[2];
  if (is(/^(\d+)\/(\d+) von (\d+)\/(\d+)$/)) return (r[1] / r[2]) * (r[3] / r[4]);
  // products
  if (is(/^([\d,]+) · (\d+)$/)) return deNumber(r[1]) * Number(r[2]);
  // percentages
  if (is(/^(\d+) % von ([\d.]+) €$/)) return Number(r[1]) / 100 * deNumber(r[2]);
  if (is(/^([\d.]+) € plus (\d+) %$/)) return deNumber(r[1]) * (1 + r[2] / 100);
  if (is(/^([+−])(\d+) %, danach ([+−])(\d+) %: Änderung insgesamt\?$/)) return ((1 + sign(r[1]) * r[2] / 100) * (1 + sign(r[3]) * r[4] / 100) - 1) * 100;
  if (is(/^Von ([\d.]+) auf ([\d.]+): um wie viel Prozent mehr\?$/)) return (deNumber(r[2]) / deNumber(r[1]) - 1) * 100;
  if (is(/^Von ([\d.]+) auf ([\d.]+): um wie viel Prozent weniger\?$/)) return (1 - deNumber(r[2]) / deNumber(r[1])) * 100;
  if (is(/^Nach (\d+) % Rabatt kostet es ([\d.,]+) €\. Wie viel vorher\?$/)) return deNumber(r[2]) / (1 - r[1] / 100);
  if (is(/^Bei (\d+) % Zinsen pro Jahr: nach wie vielen Jahren hat sich das Geld verdoppelt\?$/)) {
    // Bisection on the compounding itself.
    let lo = 0;
    let hi = 200;
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (Math.pow(1 + r[1] / 100, mid) < 2) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  // powers
  if (is(/^(\d+)²$/)) return Number(r[1]) * Number(r[1]);
  if (is(/^(\d+)³$/)) return Math.pow(Number(r[1]), 3);
  if (is(/^2([⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/)) return Number(2n ** big(fromSup(r[1])));
  if (is(/^2ˣ = ([\d.]+), x = \?$/)) return Math.round(Math.log2(deNumber(r[1])));
  if (is(/^(\d+,\d)²$/)) return deNumber(r[1]) * deNumber(r[1]);
  if (is(/^√(\d+)$/)) return Math.pow(Number(r[1]), 0.5);
  // expected values
  if (p === 'Ein fairer Würfel zahlt die Augenzahl in €. Erwartungswert?') return 3.5;
  if (is(/^Ein fairer Würfel zahlt die Augenzahl mal (\d+) €\. Erwartungswert\?$/)) return 3.5 * r[1];
  if (is(/^Münzwurf: Kopf zahlt (\d+) €, Zahl nichts\. Erwartungswert\?$/)) return r[1] / 2;
  if (is(/^Mit (\d+) % Wahrscheinlichkeit gewinnst du (\d+) €, sonst nichts\. Erwartungswert\?$/)) return r[1] / 100 * r[2];
  if (is(/^Münzwurf: Kopf \+(\d+) €, Zahl −(\d+) €\. Erwartungswert\?$/)) return (r[1] - r[2]) / 2;
  if (is(/^Mit (\d+) % gewinnst du (\d+) €, sonst verlierst du (\d+) €\. Erwartungswert\?$/)) return r[1] / 100 * r[2] - (1 - r[1] / 100) * r[3];
  if (is(/^Würfel: Bei einer Sechs gewinnst du (\d+) €, sonst verlierst du (\d+) €\. Erwartungswert\?$/)) return r[1] / 6 - 5 * r[2] / 6;
  if (is(/^Eine Wette zahlt (\d+) € auf (.+)\. Fairer Preis\?$/)) return r[1] * BETS[r[2]];
  if (/höhere Augenzahl/.test(p)) return 161 / 36;
  if (/niedrigere Augenzahl/.test(p)) return 91 / 36;
  if (/Produkt zweier Würfel/.test(p)) return 3.5 * 3.5;
  if (/Abstand zweier Würfel/.test(p)) return 35 / 18;
  if (/einmal neu würfeln/.test(p)) return 4.25;
  if (is(/^Wie viele Sechsen erwartest du bei (\d+) Würfen\?$/)) return r[1] / 6;
  // dice and coins
  if (is(/^Ein Würfel: P\(mindestens (\d)\)$/)) return (7 - r[1]) / 6;
  if (p === 'Ein Würfel: P(gerade Zahl)') return 0.5;
  if (p === 'Zwei Münzwürfe: P(zweimal Kopf)') return 0.25;
  if (p === 'Zwei Münzwürfe: P(mindestens einmal Kopf)') return 0.75;
  if (is(/^Zwei Würfel: P\(Augensumme (\d+)\)$/)) return twoDiceSum(Number(r[1])) / 36;
  if (p === 'Zwei Würfel: P(Pasch)') return 1 / 6;
  if (is(/^(\d) Münzwürfe: P\(mindestens einmal Kopf\)$/)) return 1 - Math.pow(0.5, r[1]);
  if (is(/^(\d) Münzwürfe: P\(genau (\d)-mal Kopf\)$/)) return choose(Number(r[1]), Number(r[2])) / Math.pow(2, r[1]);
  if (is(/^Zwei Würfel: P\(Augensumme höchstens (\d+)\)$/)) return twoSumAtMost(Number(r[1])) / 36;
  if (is(/^Zwei Würfel: P\(Augensumme mindestens (\d+)\)$/)) return 1 - twoSumAtMost(Number(r[1]) - 1) / 36;
  if (is(/^Zwei Würfel: P\(beide höchstens (\d)\)$/)) return r[1] * r[1] / 36;
  if (is(/^Zwei Würfel: P\(beide mindestens (\d)\)$/)) return (7 - r[1]) * (7 - r[1]) / 36;
  if (is(/^(\d) Würfe mit einem Würfel: P\(keine Sechs\)$/)) return Math.pow(5 / 6, r[1]);
  if (p === '3 Würfe mit einem Würfel: P(mindestens eine Sechs)') return 1 - Math.pow(5 / 6, 3);
  if (p === 'Drei Würfel: P(alle verschieden)') return 6 * 5 * 4 / 216;
  if (is(/^Drei Würfel: P\(Augensumme (\d+)\)$/)) return threeDiceWays(Number(r[1])) / 216;
  return undefined;
}

const SEEDS = 150;

test('sprint: every task answer agrees with an independent computation, for every category, stage and seed', () => {
  for (const cat of S.CATEGORIES) {
    for (let stage = 1; stage <= S.STAGES; stage += 1) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const t = S.makeTask(cat.id, stage, SL.random.createRng(seed));
        const where = cat.id + ' stage ' + stage + ' seed ' + seed + ' (' + t.prompt + ')';
        assert.equal(t.cat, cat.id);
        assert.equal(t.stage, stage);
        const expected = sprintOracle(t);
        assert.ok(Number.isFinite(expected), where + ': prompt not understood');
        near(t.answer, expected, 1e-9 * Math.max(1, Math.abs(expected)), where);
        if (t.kind === 'prob') assert.ok(t.answer > 0 && t.answer < 1, where + ': probability');
        [t.prompt, t.show, t.note, t.unit].forEach((s) => assert.ok(typeof s === 'string' && !/NaN|undefined|Infinity/.test(s), where + ': ' + s));
      }
    }
  }
});

test('sprint: right answers are accepted in every form, wrong ones are not', () => {
  for (const cat of S.CATEGORIES) {
    for (let stage = 1; stage <= S.STAGES; stage += 1) {
      for (let seed = 1; seed <= 60; seed += 1) {
        const t = S.makeTask(cat.id, stage, SL.random.createRng(seed));
        const where = cat.id + ' ' + stage + ' ' + seed + ' (' + t.prompt + ')';
        const ok = (raw) => {
          const r = S.check(t, raw);
          return r.valid && r.correct;
        };
        assert.ok(ok(String(t.answer).replace('.', ',')), where + ': exact answer');
        const fraction = /^(−?\d+\/\d+)/.exec(t.show);
        if (fraction) assert.ok(ok(fraction[1]), where + ': the fraction ' + fraction[1]);
        if (t.kind === 'prob') {
          assert.ok(ok(String(t.answer * 100).replace('.', ',') + ' %'), where + ': as a percentage');
          assert.equal(S.check(t, String(Math.max(2, Math.round(t.answer * 100)))).valid, false, where + ': a bare percentage is not read');
        }
        if (t.kind === 'percent') assert.ok(ok(String(t.answer) + '%'), where + ': with a percent sign');
        if (t.tol > 0 && !t.note.includes('±') && t.tol < 1) {
          // Rounded as the note says: three decimal places, or one for a percentage.
          const places = t.kind === 'percent' ? 1 : 3;
          assert.ok(ok(t.answer.toFixed(places)), where + ': rounded to ' + places + ' places');
        }
        const step = Math.max(2 * t.tol, Math.abs(t.answer) * 0.02, t.kind === 'prob' ? 0.01 : 1);
        const wrong = t.answer + step;
        if (!(t.kind === 'prob' && wrong > 1)) assert.equal(ok(String(wrong)), false, where + ': ' + wrong + ' must be wrong');
        if (t.tol === 0) assert.equal(ok(String(t.answer + (t.answer >= 1 ? 1 : 0.001))), false, where + ': an exact answer allows no slack');
      }
    }
  }
  const prob = S.makeTask('dice', 2, SL.random.createRng(1));
  assert.equal(S.check(prob, '').valid, false);
  assert.equal(S.check(prob, '3/').valid, false);
});

test('sprint: "1.024" typed on a German keyboard counts as 1024 where that is the answer', () => {
  // Find a task whose answer is 1024 (2¹⁰) and one whose answer is a decimal with three places.
  let power = null;
  for (let seed = 1; !power && seed < 500; seed += 1) {
    const t = S.makeTask('powers', 2, SL.random.createRng(seed));
    if (t.answer === 1024) power = t;
  }
  assert.ok(power, 'a task 2¹⁰');
  const ok = (app, t, raw) => { const r = app.sprint.check(t, raw); return r.valid && r.correct; };
  for (const raw of ['1024', '1.024', '1 024']) assert.ok(ok(SL, power, raw), raw);
  assert.equal(ok(SL, power, '1,024'), false, 'a decimal comma is a decimal');
  assert.equal(ok(SL, power, '1.025'), false);
  const decimal = { cat: 'ev', stage: 5, prompt: '', answer: 161 / 36, kind: 'number', tol: 0.0005, unit: '€', note: '', show: '' };
  for (const raw of ['4,472', '4.472', '161/36']) assert.ok(ok(SL, decimal, raw), raw);
  const enPower = Object.assign({}, power);
  for (const raw of ['1024', '1,024']) assert.ok(ok(EN, enPower, raw), 'en ' + raw);
  assert.equal(S.ambiguousGroup('0.125'), null);
  assert.equal(S.ambiguousGroup('3.628.800'), null);
});

test('sprint: the recent rounds are listed newest first and survive damaged data', () => {
  const app = fresh({ extras: { sprint: { recent: [{ day: '2026-11-09', cat: 'dice', dur: 60, points: 12, correct: 9, answered: 10 }, 'junk', { day: '2026-11-10', cat: 'nope', dur: 60 }, { day: '2026-11-10', cat: 'mixed', dur: 120, points: 'x', correct: 30, answered: 20 }, null] } } });
  const K = app.sprint;
  const list = plain(K.recentRounds(app.store.extra('sprint'), 5));
  assert.deepEqual(list, [{ day: '2026-11-10', cat: 'mixed', dur: 120, points: 0, answered: 20, correct: 20 }, { day: '2026-11-09', cat: 'dice', dur: 60, points: 12, answered: 10, correct: 9 }]);
  assert.deepEqual(plain(K.recentRounds(null, 5)), []);
  assert.deepEqual(plain(K.recentRounds({ recent: 'x' }, 5)), []);
});

test('sprint: English tasks are English', () => {
  for (const cat of EN.sprint.CATEGORIES) {
    for (let stage = 1; stage <= 5; stage += 1) {
      for (let seed = 1; seed <= 40; seed += 1) {
        const t = EN.sprint.makeTask(cat.id, stage, EN.random.createRng(seed));
        assertEnglish([t.prompt, t.show, t.note, t.unit, cat.title()], 'en ' + cat.id + ' ' + stage + ' ' + seed);
      }
    }
  }
});

// ---------- Sprint: rounds and scoring ----------

test('sprint: three right answers in a row raise the stage, one wrong answer lowers it', () => {
  assert.deepEqual(plain(S.nextStage(1, 0, true)), { stage: 1, run: 1 });
  assert.deepEqual(plain(S.nextStage(1, 2, true)), { stage: 2, run: 0 });
  assert.deepEqual(plain(S.nextStage(5, 2, true)), { stage: 5, run: 0 });
  assert.deepEqual(plain(S.nextStage(3, 2, false)), { stage: 2, run: 0 });
  assert.deepEqual(plain(S.nextStage(1, 1, false)), { stage: 1, run: 0 });
  assert.equal(S.clockText(60000), '1:00');
  assert.equal(S.clockText(59001), '1:00');
  assert.equal(S.clockText(59000), '0:59');
  assert.equal(S.clockText(-5), '0:00');
});

test('sprint: a round scores the stage of every right answer and stores stages, statistics and bests', () => {
  const app = fresh();
  const K = app.sprint;
  assert.equal(K.statusText(), null);
  const d = app.store.extra('sprint', () => ({}));
  const round = K.newRound('mixed', 60, d, 0);
  const rng = app.random.createRng(8);
  let last = null;
  for (let i = 0; i < 12; i += 1) {
    const t = K.nextTask(round, rng);
    assert.notEqual(t.cat, last, 'a mixed round changes the category every time');
    last = t.cat;
    K.enter(round, t, String(t.answer), i % 4 !== 3, false, 1500);
  }
  const t = K.nextTask(round, rng);
  K.enter(round, t, '', false, true, 800);
  const s = K.summarise(round.results);
  assert.equal(s.answered, 13);
  assert.equal(s.correct, 9);
  assert.equal(s.wrong, 3);
  assert.equal(s.skipped, 1);
  assert.equal(s.points, round.results.filter((r) => r.correct).reduce((a, r) => a + r.stage, 0));
  near(s.accuracy, 9 / 13, 1e-12, 'accuracy');
  const rec = K.recordRound(app.store.extra('sprint'), round, '2026-11-11');
  assert.ok(rec.recorded && rec.best && rec.first);
  const stored = app.store.extra('sprint');
  assert.equal(stored.rounds, 1);
  assert.equal(K.bestOf(stored, 'mixed-60').points, s.points);
  const answered = Object.keys(stored.stats).reduce((a, c) => a + stored.stats[c].answered, 0);
  assert.equal(answered, 13);
  Object.keys(round.stages).forEach((c) => assert.equal(stored.stages[c], round.stages[c]));
  // A worse round leaves the best as it was; an empty round is not stored.
  const worse = K.newRound('mixed', 60, stored, 0);
  K.enter(worse, K.nextTask(worse, rng), '0', false, false, 900);
  const rec2 = K.recordRound(stored, worse, '2026-11-12');
  assert.equal(rec2.best, false);
  assert.equal(K.bestOf(stored, 'mixed-60').points, s.points);
  const empty = K.recordRound(stored, K.newRound('products', 120, stored, 0), '2026-11-12');
  assert.equal(empty.recorded, false);
  assert.equal(stored.rounds, 2);
  assert.match(K.statusText(), /Bestwert \d+ Punkte/);
});

test('sprint: a single-category round stays in its category and never repeats a prompt directly', () => {
  const round = S.newRound('powers', 60, null, 0);
  const rng = SL.random.createRng(2);
  let previous = null;
  for (let i = 0; i < 40; i += 1) {
    const t = S.nextTask(round, rng);
    assert.equal(t.cat, 'powers');
    assert.notEqual(t.prompt, previous);
    previous = t.prompt;
    S.enter(round, t, String(t.answer), true, false, 500);
  }
  assert.equal(round.stages.powers, 5, 'forty right answers reach the top stage');
});

test('sprint: damaged stored data is read safely', () => {
  const app = fresh({ extras: { sprint: { stages: { products: 9, dice: 'x', powers: 3 }, stats: 'junk', best: { 'mixed-60': { points: 'a' }, 'dice-60': { points: 12, day: 5 } }, rounds: -3, recent: {}, choice: { cat: 'nope', dur: 30 } } } });
  const K = app.sprint;
  const d = app.store.extra('sprint');
  assert.equal(K.stageOf(d, 'products'), 1);
  assert.equal(K.stageOf(d, 'dice'), 1);
  assert.equal(K.stageOf(d, 'powers'), 3);
  assert.equal(K.bestOf(d, 'mixed-60'), null);
  assert.equal(K.bestOf(d, 'dice-60').points, 12);
  assert.deepEqual(plain(K.choiceOf(d)), { cat: 'mixed', dur: 60 });
  assert.deepEqual(plain(K.statOf(d, 'ev')), { answered: 0, correct: 0, ms: 0 });
  assert.equal(K.statusText(), null);
  const round = K.newRound('dice', 60, d, 0);
  K.enter(round, K.nextTask(round, app.random.createRng(1)), '1', true, false, 1000);
  assert.ok(K.recordRound(app.store.extra('sprint', () => ({})), round, '2026-11-11').recorded);
});

test('training: both tools and pages are registered, with English texts', () => {
  for (const app of [SL, EN]) {
    assert.ok(app.routeFor('kalibrierung') && app.routeFor('sprint'));
    const ids = app.tools().map((t) => t.id);
    assert.ok(ids.includes('kalibrierung') && ids.includes('sprint'));
  }
  const tools = EN.tools().filter((t) => t.id === 'kalibrierung' || t.id === 'sprint');
  assertEnglish(tools.map((t) => t.title + ' ' + t.blurb), 'tools');
});

// ---------- Review findings: chance questions by their exact probability, sprint formats ----------

// Binary sequences of length n whose longest run of ones is at most r, counted exactly (state: the current run).
function bigNoRunLonger(n, r) {
  let state = new Array(r + 1).fill(0n);
  state[0] = 1n;
  for (let i = 0; i < n; i += 1) {
    const next = new Array(r + 1).fill(0n);
    next[0] = state.reduce((a, b) => a + b, 0n);
    for (let j = 0; j < r; j += 1) next[j + 1] = state[j];
    state = next;
  }
  return state.reduce((a, b) => a + b, 0n);
}

// Every variant of every chance question (each generator picks from a short list), found through the seeds.
function chanceVariants(app) {
  const out = [];
  app.calibration.GENERATORS.filter((g) => g.kind === 'random').forEach((g) => {
    const seen = new Set();
    for (let seed = 1; seed <= 40; seed += 1) {
      const q = app.calibration.questionOf({ gen: g.id, seed });
      if (!seen.has(q.prompt)) {
        seen.add(q.prompt);
        out.push({ id: g.id, seed, q });
      }
    }
  });
  return out;
}

test('calibration: a chance question is judged by the exact probability of its interval, not by its width', () => {
  // The reviewer's case: the longest run of heads in 50 tosses at 50 %. The equal-tailed reference is 4 to 6;
  // 4 to 5 is half as wide and still holds 577385783693163 / 2^50 = 51.28 %.
  let seed = 1;
  while (!/ 50-mal /.test(C.questionOf({ gen: 'longest-run', seed }).prompt)) seed += 1;
  const q = C.questionOf({ gen: 'longest-run', seed });
  const exact45 = ratio(bigNoRunLonger(50, 5) - bigNoRunLonger(50, 3), 2n ** 50n);
  near(exact45, 577385783693163 / 2 ** 50, 1e-15, 'independent count');
  const f = C.chanceFacts(q.dist, 4, 5, 50);
  near(f.mass, exact45, 1e-12, 'mass of 4 to 5');
  assert.deepEqual([f.ref.lo, f.ref.hi], [4, 6]);
  near(f.ref.cover, ratio(bigNoRunLonger(50, 6) - bigNoRunLonger(50, 3), 2n ** 50n), 1e-12, 'reference');
  assert.deepEqual([f.narrowest.lo, f.narrowest.hi], [4, 5], 'the narrowest interval with at least 50 %');
  near(f.target, f.mass, 1e-15, 'a valid interval is held to its own probability');
  // The result says so, and calls the equal-tailed interval a reference, not ideal.
  const de = q.explain(5, 50, 4, 5);
  const en = EN.calibration.questionOf({ gen: 'longest-run', seed }).explain(5, 50, 4, 5);
  assert.match(de, /Referenzintervall mit gleichen Rändern/);
  assert.match(de, /Schon 4 bis 5 enthält es mit Wahrscheinlichkeit 51,3\s%/);
  assert.match(de, /Dein Intervall enthält das Ergebnis mit Wahrscheinlichkeit <strong>51,3\s%<\/strong> – genug für 50\s%/);
  assert.match(en, /equal-tailed reference interval/);
  assert.match(en, /holds the outcome with probability <strong>51\.3%<\/strong> – enough for 50%/);
  assertEnglish([en], 'chance explain');
  assert.match(q.explain(5, 50, 5, 5), /zu eng/);
  assert.match(q.explain(5, 50, 3, 7), /breiter als nötig/);
  // Four such intervals are no sign of overconfidence any more (the width ratio 0.5 used to say they were).
  const four = (pair) => [pair, pair, pair, pair];
  assert.equal(C.judgeChance(four([f.mass, f.ref.cover]), 50).verdict, null);
  assert.equal(C.judgeChance(four([f.ref.cover, f.ref.cover]), 50).verdict, null);
  assert.equal(C.judgeChance(four([0.3, f.ref.cover]), 50).verdict, 'narrow');
  assert.equal(C.judgeChance(four([0.9, f.ref.cover]), 50).verdict, 'wide');
  assert.equal(C.judgeChance(four([0.3, f.ref.cover]).slice(1), 50), null, 'three questions say nothing');
});

test('calibration: the reference and every interval that reaches the target are judged consistently', () => {
  for (const { id, seed, q } of chanceVariants(SL)) {
    for (const level of C.LEVELS) {
      const p = level / 100;
      const where = id + ' seed ' + seed + ' at ' + level;
      const ref = C.centralRange(q.dist.values, q.dist.pmf, (1 - p) / 2);
      const narrow = C.narrowestRange(q.dist.values, q.dist.pmf, p);
      // Independent: the narrowest interval by trying every pair of ends.
      let best = Infinity;
      for (let i = 0; i < q.dist.values.length; i += 1) {
        let m = 0;
        for (let j = i; j < q.dist.values.length; j += 1) {
          m += q.dist.pmf[j];
          if (m >= p - 1e-12) {
            best = Math.min(best, q.dist.values[j] - q.dist.values[i]);
            break;
          }
        }
      }
      assert.equal(narrow.hi - narrow.lo, best, where + ': narrowest');
      assert.ok(narrow.cover >= p - 1e-12 && ref.cover >= p - 1e-12, where);
      near(C.massOf(q.dist, narrow.lo, narrow.hi), narrow.cover, 1e-12, where + ': mass');
      // Both fitting choices – the reference and the narrowest interval – are never too wide or too narrow,
      // and a well-calibrated player is expected to hit them with their own probability.
      const allow = C.chanceFacts(q.dist, ref.lo, ref.hi, level).allow;
      near(allow, Math.max(ref.cover, narrow.cover), 1e-15, where + ': allowance');
      const many = (m) => Array.from({ length: 6 }, () => [m, allow]);
      assert.equal(C.judgeChance(many(ref.cover), level).verdict, null, where + ': reference');
      assert.equal(C.judgeChance(many(narrow.cover), level).verdict, null, where + ': narrowest');
      near(C.chanceTarget(ref.cover, allow, p), ref.cover, 1e-15, where);
      near(C.chanceTarget(narrow.cover, allow, p), narrow.cover, 1e-15, where);
      assert.ok(!/breiter als nötig/.test(q.explain(0, level, narrow.lo, narrow.hi)) && !/breiter als nötig/.test(q.explain(0, level, ref.lo, ref.hi)), where + ': not called too wide');
      assert.equal(C.chanceTarget(p / 2, allow, p), p, where + ': too narrow is held to the target');
      near(C.chanceTarget(1, allow, p), allow, 1e-15, where + ': too wide is held to the allowance');
    }
  }
});

test('calibration: hits on chance questions are expected with their exact probability', () => {
  // The hit count of a well-calibrated player, question by question, as an independent check of judgeHits.
  const byQuestion = (chances) => {
    let d = [1];
    chances.forEach((e) => {
      const next = new Array(d.length + 1).fill(0);
      d.forEach((x, k) => { next[k] += x * (1 - e); next[k + 1] += x * e; });
      d = next;
    });
    return d;
  };
  const extra = [0.6621, 0.5128, 0.55, 0.7].map((p) => ({ n: 1, p }));
  const chances = extra.map((b) => b.p).concat(new Array(16).fill(0.5));
  const d = byQuestion(chances);
  for (const hits of [3, 8, 12, 17]) {
    const j = C.judgeHits(hits, 20, 0.5, extra);
    const below = d.slice(0, j.lo).reduce((a, b) => a + b, 0);
    const above = d.slice(j.hi + 1).reduce((a, b) => a + b, 0);
    assert.ok(below <= 0.05 + 1e-12 && above <= 0.05 + 1e-12 && below + d[j.lo] > 0.05 && above + d[j.hi] > 0.05, JSON.stringify(j));
    near(j.cover, 1 - below - above, 1e-12, 'cover');
    near(j.expected, chances.reduce((a, b) => a + b, 0), 1e-12, 'expected');
    const tail = hits < j.expected ? d.slice(0, hits + 1) : d.slice(hits);
    near(j.tail, tail.reduce((a, b) => a + b, 0), 1e-12, 'tail at ' + hits);
  }
  // Someone who always gives the reference of a coarse chance question hits more often than 50 %; the nominal
  // judgement would in the long run call that too wide, the exact one does not.
  const many = Array.from({ length: 1000 }, () => ({ n: 1, p: 0.6621 }));
  assert.equal(C.judgeHits(662, 1000, 0.5).verdict, 'wide');
  assert.equal(C.judgeHits(662, 1000, 0.5, many).verdict, 'fits');
  assert.equal(C.judgeHits(520, 1000, 0.5, many).verdict, 'narrow', 'fewer hits than its intervals promise');
  // All levels together, with chance questions inside.
  const pooled = C.judgePooled([{ n: 20, hits: 12, p: 0.5, extra }, { n: 10, hits: 9, p: 0.9 }]);
  const dp = byQuestion(chances.concat(new Array(10).fill(0.9)));
  near(pooled.cover, 1 - dp.slice(0, pooled.lo).reduce((a, b) => a + b, 0) - dp.slice(pooled.hi + 1).reduce((a, b) => a + b, 0), 1e-12, 'pooled cover');
  // A round played with the reference stores, for each chance question, its exact probability and the reference's.
  const app = fresh();
  const K = app.calibration;
  const round = playRound(app, 50, '2026-11-11', (qq) => (qq.dist ? (() => { const r = K.centralRange(qq.dist.values, qq.dist.pmf, 0.25); return [r.lo, r.hi]; })() : hitting(qq)));
  const entry = app.store.extra('calibration').rounds[0];
  const randoms = entry.items.filter((it) => it.k === 'random');
  assert.equal(randoms.length, 2);
  round.items.forEach((it) => {
    const qq = K.questionOf(it);
    if (!qq.dist) return;
    const stored = entry.items[round.items.indexOf(it)];
    const f = K.chanceFacts(qq.dist, it.lo, it.hi, 50);
    near(stored.m, f.mass, 5e-4 * f.mass, 'stored mass');
    near(stored.c, f.allow, 5e-4, 'stored allowance');
    assert.ok(stored.m <= stored.c + 1e-12, 'the reference is a fitting interval');
    near(K.chanceTarget(stored.m, stored.c, 0.5), stored.m, 1e-15, 'held to its own probability');
  });
  const agg = K.aggregate(app.store.extra('calibration'), 50);
  assert.equal(agg.extra.length, 2);
  assert.equal(agg.kinds.random.masses.length, 2);
  assert.equal(agg.chances.length, 10);
});

test('calibration: chance entries from before keep counting, and folded ones keep their chance', () => {
  const old = { g: 'heads', k: 'random', h: 1, w: 1 };
  const now = { g: 'heads', k: 'random', h: 1, w: 1, m: 0.62, c: 0.66 };
  const plainItem = { g: 'pow2', k: 'compute', h: 0, w: 2 };
  const rounds = [];
  for (let i = 0; i < C.KEEP; i += 1) rounds.push({ day: '2026-01-01', level: 50, items: [i % 2 ? now : old, plainItem] });
  const app = fresh({ extras: { calibration: { level: 50, round: null, rounds, older: {}, facts: {} } } });
  const K = app.calibration;
  const before = K.aggregate(app.store.extra('calibration'), 50);
  assert.equal(before.extra.length, C.KEEP / 2, 'only entries with m and c have a chance of their own');
  assert.ok(before.extra.every((b) => b.n === 1 && b.p === 0.62));
  assert.equal(before.kinds.random.masses.length, C.KEEP / 2);
  assert.equal(K.widthText('random', before.kinds.random.masses), 'hält das Ergebnis mit ' + app.fmt.pct(0.62, 0));
  // Two more rounds: the two oldest entries (one without, one with m and c) are folded into the counts.
  playRound(app, 50, '2026-11-11', (q) => hitting(q));
  playRound(app, 50, '2026-11-12', (q) => hitting(q));
  const d = app.store.extra('calibration');
  assert.equal(d.rounds.length, C.KEEP);
  assert.deepEqual(plain(d.older['50'].chance), [1, 0.62]);
  const after = K.aggregate(d, 50);
  assert.deepEqual(plain(after.olderExtra), { n: 1, p: 0.62 });
  assert.equal(after.n, before.n + 20);
  // The band of the chart is the distribution of the first x questions, built here independently.
  const xs = [after.start + 1, after.start + 40, after.n];
  const band = K.funnelBand(after, xs);
  // The counts: three questions at 50 % and the folded chance question at 62 %; then the kept ones.
  assert.equal(after.start, 4);
  const chances = [0.5, 0.5, 0.5, 0.62].concat(Array.from(after.chances));
  let dist = [1];
  let done = 0;
  xs.forEach((x, i) => {
    while (done < x) {
      const e = chances[done];
      const next = new Array(dist.length + 1).fill(0);
      dist.forEach((v, k) => { next[k] += v * (1 - e); next[k + 1] += v * e; });
      dist = next;
      done += 1;
    }
    const r = K.centralRange(dist.map((_, k) => k), dist, 0.05);
    near(band[i][1], r.lo / x, 1e-12, 'band low at ' + x);
    near(band[i][2], r.hi / x, 1e-12, 'band high at ' + x);
  });
  // Damaged chance counts are passed over, never thrown away.
  const broken = fresh({ extras: { calibration: { level: 50, rounds: [], older: { 50: { n: 4, hits: 2, kinds: {}, chance: ['x', 3] } } } } });
  const agg = broken.calibration.aggregate(broken.store.extra('calibration'), 50);
  assert.equal(agg.olderExtra, null);
  assert.deepEqual(plain(broken.store.extra('calibration').older['50'].chance), ['x', 3]);
});

test('calibration: no text calls the equal-tailed interval ideal', () => {
  for (const app of [SL, EN]) {
    for (const { q } of chanceVariants(app)) {
      for (const level of app.calibration.LEVELS) {
        const text = q.explain(q.dist.values[0], level, q.dist.values[0], q.dist.values[q.dist.values.length - 1]);
        assert.ok(!/ideal/i.test(text), text);
        assert.ok(!/NaN|undefined/.test(text), text);
      }
    }
    assert.ok(!/ideal/i.test(app.calibration.widthText('random', [[0.5, 0.6]])));
  }
});

test('sprint: a conversion task wants its format, and the preview never does the conversion', () => {
  const find = (app, cat, stage, re) => {
    for (let seed = 1; seed < 2000; seed += 1) {
      const t = app.sprint.makeTask(cat, stage, app.random.createRng(seed));
      if (re.test(t.prompt)) return t;
    }
    return null;
  };
  const ok = (app, t, raw) => { const r = app.sprint.check(t, raw); return r.valid && r.correct; };
  // The reviewer's case: 7/10 as a decimal, answered by typing 7/10.
  const dec = find(SL, 'fractions', 1, /^7\/10 als Dezimalzahl$/);
  assert.ok(dec, 'a task 7/10 as a decimal');
  assert.equal(dec.format, 'decimal');
  assert.equal(S.check(dec, '7/10').valid, false, 'the fraction from the prompt does not count');
  assert.match(S.check(dec, '7/10').error, /Dezimalzahl/);
  assert.equal(S.check(dec, '70 %').valid, false);
  assert.ok(ok(SL, dec, '0,7'));
  assert.equal(ok(SL, dec, '0,8'), false);
  for (const entry of ['7/10', '7/1', '70%']) {
    const shown = S.previewText(dec, entry);
    assert.ok(!/\d/.test(shown), entry + ': ' + shown);
    assert.match(shown, /Dezimalzahl/);
  }
  assert.equal(S.previewText(dec, '0,7'), '');
  // A percentage: the fraction (or a fraction worked out to the percentage) does not count either.
  const per = find(SL, 'fractions', 1, /^\d+\/\d+ in Prozent$/);
  assert.equal(per.format, 'percent');
  const [n, d] = per.prompt.split(' ')[0].split('/').map(Number);
  assert.equal(S.check(per, n + '/' + d).valid, false);
  assert.equal(S.check(per, (100 * n) + '/' + d).valid, false);
  assert.ok(ok(SL, per, String(100 * n / d).replace('.', ',')));
  assert.ok(ok(SL, per, String(100 * n / d).replace('.', ',') + ' %'));
  assert.ok(!/\d/.test(S.previewText(per, (100 * n) + '/' + d)), 'no evaluated preview');
  assert.equal(S.previewText(per, '25 %'), '', 'a percentage is not shown as 0.25');
  // An answer is one number: the difference typed from the prompt is no answer.
  const diff = find(SL, 'fractions', 4, / − /);
  assert.ok(diff);
  const typed = diff.prompt.replace(/ /g, '');
  assert.equal(S.check(diff, typed).valid, false);
  assert.ok(!/=/.test(S.previewText(diff, typed)));
  const frac = /^(−?\d+\/\d+)/.exec(diff.show);
  if (frac) assert.ok(ok(SL, diff, frac[1]), 'the result as a fraction still counts where no format is asked');
  // A negative answer keeps its sign in front.
  const neg = { cat: 'ev', stage: 2, prompt: '', answer: -1.5, kind: 'number', format: null, tol: 0, unit: '€', note: '', show: '' };
  assert.ok(ok(SL, neg, '−1,5') && ok(SL, neg, '-3/2'));
  // Probabilities still take every form.
  const prob = find(SL, 'dice', 2, /Pasch/);
  assert.equal(prob.format, null);
  for (const raw of ['1/6', '6/36', '16,6667 %']) assert.equal(S.check(prob, raw).valid, true, raw);
  assert.equal(S.previewText(prob, '6/36'), '= 0,166667');
  // English.
  const en = find(EN, 'fractions', 1, /^7\/10 as a decimal$/);
  assert.equal(EN.sprint.check(en, '7/10').valid, false);
  assertEnglish([EN.sprint.check(en, '7/10').error, EN.sprint.previewText(en, '7/10'), EN.sprint.check(diff, '1/2−1/3').error], 'sprint format');
});
