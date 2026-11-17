/* Calibration trainer (#/kalibrierung): intervals that should hold the truth with a chosen confidence, and an honest account of how often they do. */
(function (SL) {
  'use strict';

  const { h, clear, typeset, callout, breadcrumb, button } = SL.ui;
  const L = SL.L;
  const { num, pct, tex } = SL.fmt;

  const KEY = 'calibration';
  const LEVELS = [50, 80, 90];
  const KINDS = ['compute', 'prob', 'random', 'fact'];
  // Questions of each kind in a round of ten.
  const MIX = { compute: 3, prob: 3, random: 2, fact: 2 };
  const ROUND_SIZE = 10;
  // Finished rounds kept one by one; older ones live on as counts.
  const KEEP = 500;
  // Each tail outside the range a well-calibrated player lands in: the range holds at least 90 %.
  const TAIL = 0.05;
  // A clearly overconfident player hits this much less often than the target.
  const GAP = 0.2;

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const count = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);

  // ---------- Numbers in texts ----------

  // Whole number inside TeX with thin spaces between groups of three: 31\,536\,000.
  const texInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');

  // m · 10^k inside TeX, the mantissa with `digits` decimals.
  function sciTex(x, digits) {
    const d = digits === undefined ? 2 : digits;
    const parts = x.toExponential(d).split('e');
    return tex(Number(parts[0]), d) + ' \\cdot 10^{' + Number(parts[1]) + '}';
  }

  // Digits after the decimal point for `sig` significant digits (four by default).
  const sigDigits = (x, sig) => Math.max(0, Math.min(8, (sig || 4) - 1 - Math.floor(Math.log10(Math.abs(x)))));

  // A value in short form, to `sig` significant digits (four by default; six for a typed bound, so it shows
  // as typed). HTML; very large or small numbers as m · 10^k in TeX.
  function short(x, sig) {
    if (!Number.isFinite(x)) return '–';
    const a = Math.abs(x);
    const s = sig || 4;
    if (a !== 0 && (a < 1e-4 || a >= 1e7)) return '\\(' + sciTex(x, s === 4 ? 2 : s - 1) + '\\)';
    return Number.isInteger(x) ? num(x, 0) : num(x, sigDigits(x, s));
  }
  const bound = (x) => short(x, 6);

  // A true value in full: whole numbers with every digit and, from ten million on, also as m · 10^k.
  // exact: a stored fact, shown with all its decimals; sig: significant digits otherwise (four by default).
  function full(x, exact, sig) {
    if (!Number.isFinite(x)) return '–';
    const a = Math.abs(x);
    if (a !== 0 && (a < 1e-4 || a >= 1e21)) return '\\(' + sciTex(x, exact ? 3 : sig > 4 ? sig - 1 : 2) + '\\)';
    const text = Number.isInteger(x) ? num(x, 0) : num(x, exact ? 7 : sigDigits(x, sig));
    return a >= 1e7 ? text + ' \\((\\approx ' + sciTex(x) + ')\\)' : text;
  }

  // ---------- Distributions ----------

  const upTo = (n) => Array.from({ length: n + 1 }, (_, k) => k);

  // P(X = k) for k = 0…n, X binomial(n, p): one exact value at the mode, the others from the ratio of
  // neighbours. Cheap enough for the thousands of questions of a long history (the interval search below
  // needs it about a hundred times per judgement).
  function binomialPmfs(n, p) {
    const out = new Array(n + 1).fill(0);
    if (!(p > 0 && p < 1)) {
      out[p >= 1 ? n : 0] = 1;
      return out;
    }
    const mode = Math.min(n, Math.floor((n + 1) * p));
    const r = p / (1 - p);
    out[mode] = SL.stats.binomialPmf(mode, n, p);
    for (let k = mode; k < n; k += 1) out[k + 1] = out[k] * (n - k) / (k + 1) * r;
    for (let k = mode; k > 0; k -= 1) out[k - 1] = out[k] * k / (n - k + 1) / r;
    return out;
  }

  function binomialCdf(k, n, p) {
    if (k < 0) return 0;
    if (k >= n) return 1;
    const pmf = binomialPmfs(n, p);
    let s = 0;
    for (let i = 0; i <= k; i += 1) s += pmf[i];
    return Math.min(1, s);
  }

  function moments(values, pmf) {
    let m = 0;
    let m2 = 0;
    for (let i = 0; i < values.length; i += 1) {
      m += values[i] * pmf[i];
      m2 += values[i] * values[i] * pmf[i];
    }
    return { mean: m, sd: Math.sqrt(Math.max(0, m2 - m * m)) };
  }

  /*
   * The equal-tailed range of a distribution (values ascending, pmf their probabilities): it leaves at most
   * `tail` outside on either side and is as narrow as that allows. Returns { lo, hi, cover }: the two end
   * values and the exact probability of the range, which is at least 1 − 2·tail.
   */
  function centralRange(values, pmf, tail) {
    const eps = 1e-12;
    let i = 0;
    let below = 0;
    while (i < pmf.length - 1 && below + pmf[i] <= tail + eps) {
      below += pmf[i];
      i += 1;
    }
    let j = pmf.length - 1;
    let above = 0;
    while (j > i && above + pmf[j] <= tail + eps) {
      above += pmf[j];
      j -= 1;
    }
    let cover = 0;
    for (let k = i; k <= j; k += 1) cover += pmf[k];
    return { lo: values[i], hi: values[j], cover: Math.min(1, cover) };
  }

  // The exact probability that lo ≤ X ≤ hi (dist: { values, pmf }).
  function massOf(dist, lo, hi) {
    let m = 0;
    for (let i = 0; i < dist.values.length; i += 1) if (dist.values[i] >= lo && dist.values[i] <= hi) m += dist.pmf[i];
    return Math.min(1, m);
  }

  /*
   * The narrowest range of values (values ascending) that holds at least `level` (0…1); of equally narrow
   * ones the one that holds the most. { lo, hi, cover }. Often narrower than the equal-tailed range, which
   * splits what lies outside evenly between the two sides.
   */
  function narrowestRange(values, pmf, level) {
    const eps = 1e-12;
    let best = null;
    let j = -1;
    let mass = 0;
    for (let i = 0; i < values.length; i += 1) {
      while (mass < level - eps && j < values.length - 1) {
        j += 1;
        mass += pmf[j];
      }
      if (mass < level - eps) break;
      const width = values[j] - values[i];
      if (!best || width < best.width - eps || (Math.abs(width - best.width) <= eps && mass > best.cover + eps)) best = { lo: values[i], hi: values[j], cover: Math.min(1, mass), width };
      mass -= pmf[i];
    }
    return best ? { lo: best.lo, hi: best.hi, cover: best.cover } : null;
  }

  // The sum of n fair dice, exactly (convolution).
  function diceSumDist(n) {
    let pmf = [1];
    for (let d = 0; d < n; d += 1) {
      const next = new Array(pmf.length + 6).fill(0);
      for (let s = 0; s < pmf.length; s += 1) {
        if (!pmf[s]) continue;
        for (let f = 1; f <= 6; f += 1) next[s + f] += pmf[s] / 6;
      }
      pmf = next;
    }
    const values = [];
    for (let s = n; s <= 6 * n; s += 1) values.push(s);
    return { values, pmf: pmf.slice(n, 6 * n + 1) };
  }

  // Rolls of a fair die with f faces until every face has shown: a Markov chain on the number of faces seen.
  function couponDist(f) {
    let seen = new Array(f + 1).fill(0);
    seen[0] = 1;
    const values = [];
    const pmf = [];
    let done = 0;
    for (let t = 1; done < 1 - 1e-13 && t < 20000; t += 1) {
      const next = new Array(f + 1).fill(0);
      for (let d = 0; d < f; d += 1) {
        next[d] += seen[d] * d / f;
        next[d + 1] += seen[d] * (f - d) / f;
      }
      if (t >= f) {
        values.push(t);
        pmf.push(next[f]);
      }
      done += next[f];
      next[f] = 0;
      seen = next;
    }
    return { values, pmf };
  }

  // P(no run of heads longer than r) in n tosses of a fair coin; the state is the current run of heads.
  function noRunLonger(n, r) {
    let run = new Array(r + 1).fill(0);
    run[0] = 1;
    for (let i = 0; i < n; i += 1) {
      const next = new Array(r + 1).fill(0);
      let total = 0;
      for (let j = 0; j <= r; j += 1) total += run[j];
      next[0] = total / 2;
      for (let j = 0; j < r; j += 1) next[j + 1] = run[j] / 2;
      run = next;
    }
    return run.reduce((a, b) => a + b, 0);
  }

  // The longest run of heads in n tosses of a fair coin.
  function longestRunDist(n) {
    const values = [];
    const pmf = [];
    let before = 0;
    for (let r = 0; r <= n; r += 1) {
      const cdf = noRunLonger(n, r);
      values.push(r);
      pmf.push(Math.max(0, cdf - before));
      before = cdf;
      if (cdf > 1 - 1e-13) break;
    }
    return { values, pmf };
  }

  // ---------- Hit rates: what a well-calibrated player would score ----------

  // The hit counts out of n a well-calibrated player (hit probability p) lands in at least 90 % of the time.
  function plausibleRange(n, p) {
    return centralRange(upTo(n), binomialPmfs(n, p), TAIL);
  }

  // The 95 % Clopper–Pearson interval for a true hit rate, from x hits out of n.
  function clopperPearson(x, n, level) {
    const a = (1 - (level === undefined ? 0.95 : level)) / 2;
    const solve = (above) => {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 60; i += 1) {
        const mid = (lo + hi) / 2;
        if (above(mid)) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const lower = x <= 0 ? 0 : solve((q) => 1 - binomialCdf(x - 1, n, q) < a);
    const upper = x >= n ? 1 : solve((q) => binomialCdf(x, n, q) > a);
    return [lower, upper];
  }

  // A binomial(n, p) distribution without the far tails (each cut part below 1e-17): { start, pmf } for start…start + pmf.length − 1.
  function trimmedBinomial(n, p) {
    const pmf = binomialPmfs(n, p);
    let a = 0;
    let b = n;
    while (a < b && pmf[a] < 1e-17) a += 1;
    while (b > a && pmf[b] < 1e-17) b -= 1;
    return { start: a, pmf: pmf.slice(a, b + 1) };
  }

  /*
   * The total of independent binomials, parts [{ n, p }], exactly by convolution: { values, pmf, expected }.
   * A single question with its own hit chance is the part { n: 1, p }.
   */
  function sumOfBinomials(parts) {
    let dist = { start: 0, pmf: [1] };
    let expected = 0;
    parts.forEach((part) => {
      if (!(part.n > 0)) return;
      const b = trimmedBinomial(part.n, part.p);
      const out = new Array(dist.pmf.length + b.pmf.length - 1).fill(0);
      for (let i = 0; i < dist.pmf.length; i += 1) {
        if (!dist.pmf[i]) continue;
        for (let j = 0; j < b.pmf.length; j += 1) out[i + j] += dist.pmf[i] * b.pmf[j];
      }
      dist = { start: dist.start + b.start, pmf: out };
      expected += part.n * part.p;
    });
    return { values: dist.pmf.map((_, i) => dist.start + i), pmf: dist.pmf, expected };
  }

  /*
   * The hit chances of a well-calibrated player for n questions at confidence p, as parts for sumOfBinomials:
   * extra: [{ n, p }] for questions with a hit chance of their own (chance questions, see chanceTarget);
   * every other question hits with probability p.
   */
  function hitParts(n, p, extra) {
    const own = (extra || []).filter((b) => b && b.n > 0 && b.p >= 0 && b.p <= 1);
    const rest = n - own.reduce((s, b) => s + b.n, 0);
    return [{ n: Math.max(0, rest), p }].concat(own);
  }

  /*
   * What `hits` out of `n` intervals at confidence p (0…1) say. A well-calibrated player hits each question
   * with probability p – except the chance questions in extra ([{ n, p }], see chanceTarget), whose exact
   * hit chance is known; without them the hit count is binomial(n, p).
   * Returns { n, hits, rate, p, expected, lo, hi, cover, tail, verdict, ci, weaker, power }:
   * - lo…hi: the hit counts such a player lands in at least 90 % of the time; cover: exactly how often;
   * - verdict: 'narrow' below that range (overconfident), 'wide' above it (underconfident), else 'fits';
   *   tail: the chance of a result at least as far from the target, on that side;
   * - ci: the 95 % interval for the player's true hit rate;
   * - weaker: the true hit rate of a clearly overconfident player (p − 0.2), power: the chance that this
   *   many questions show such a player below the range, inRange: the chance that they land inside it.
   */
  function judgeHits(hits, n, p, extra) {
    const parts = hitParts(n, p, extra);
    let range;
    let tail;
    let expected = n * p;
    if (parts.length === 1) {
      range = plausibleRange(n, p);
      tail = hits < expected ? binomialCdf(hits, n, p) : 1 - binomialCdf(hits - 1, n, p);
    } else {
      const dist = sumOfBinomials(parts);
      expected = dist.expected;
      range = centralRange(dist.values, dist.pmf, TAIL);
      tail = 0;
      dist.pmf.forEach((q, i) => { if (hits < expected ? dist.values[i] <= hits : dist.values[i] >= hits) tail += q; });
    }
    const weaker = Math.max(0.05, p - GAP);
    const power = binomialCdf(range.lo - 1, n, weaker);
    return {
      n,
      hits,
      p,
      expected,
      rate: n ? hits / n : NaN,
      lo: range.lo,
      hi: range.hi,
      cover: range.cover,
      tail: Math.min(1, Math.max(0, tail)),
      verdict: hits < range.lo ? 'narrow' : hits > range.hi ? 'wide' : 'fits',
      ci: clopperPearson(hits, n),
      weaker,
      power,
      inRange: Math.max(0, binomialCdf(range.hi, n, weaker) - power)
    };
  }

  /*
   * All confidence levels together. parts: [{ n, hits, p, extra? }] for each level played (extra as in
   * judgeHits). A well-calibrated player's total is a sum of independent binomials (computed exactly by
   * convolution). Returns { n, hits, expected, lo, hi, cover, tail, verdict } as in judgeHits.
   */
  function judgePooled(parts) {
    let n = 0;
    let hits = 0;
    const all = [];
    parts.forEach((part) => {
      n += part.n;
      hits += part.hits;
      hitParts(part.n, part.p, part.extra).forEach((b) => all.push(b));
    });
    const dist = sumOfBinomials(all);
    const expected = dist.expected;
    const range = centralRange(dist.values, dist.pmf, TAIL);
    let below = 0;
    let above = 0;
    dist.pmf.forEach((q, i) => {
      if (dist.values[i] <= hits) below += q;
      if (dist.values[i] >= hits) above += q;
    });
    return {
      n,
      hits,
      expected,
      lo: range.lo,
      hi: range.hi,
      cover: range.cover,
      tail: Math.min(1, hits < expected ? below : above),
      verdict: hits < range.lo ? 'narrow' : hits > range.hi ? 'wide' : 'fits'
    };
  }

  /*
   * A chance question is judged by the exact probability m that the interval holds the outcome; c is the most
   * a fitting interval holds at the same level – the larger of the probabilities of the equal-tailed reference
   * and of the narrowest interval that reaches the level (at least p, often more: the outcomes are whole
   * numbers). An interval with m from p to c is well calibrated, so a well-calibrated player hits it with
   * probability m; one with m below p is too narrow and is held to p, one with m above c is wider than needed
   * and is held to c. Following the reference therefore never counts as too wide, and any interval that
   * reaches the target never as too narrow. null when m or c is missing (an older entry).
   */
  function chanceTarget(m, c, p) {
    if (!Number.isFinite(m) || !Number.isFinite(c) || m < 0 || m > 1 || c < 0 || c > 1) return null;
    return Math.min(Math.max(m, p), Math.max(p, c));
  }

  // ---------- Questions ----------

  // Stable values of physics, astronomy and geography: id, question (German, English), value, unit (German, English).
  const FACTS = [
    ['light', 'Wie schnell ist Licht im Vakuum?', 'How fast is light in a vacuum?', 299792.458, 'km/s', 'km/s'],
    ['everest', 'Wie hoch ist der Mount Everest über dem Meeresspiegel?', 'How high is Mount Everest above sea level?', 8849, 'm', 'm'],
    ['earth-radius', 'Wie groß ist der mittlere Radius der Erde?', 'What is the mean radius of the Earth?', 6371, 'km', 'km'],
    ['equator', 'Wie lang ist der Äquator?', 'How long is the equator?', 40075, 'km', 'km'],
    ['sun-distance', 'Wie weit ist die Erde im Mittel von der Sonne entfernt?', 'How far is the Earth from the Sun on average?', 149.5978707, 'Millionen km', 'million km'],
    ['moon-distance', 'Wie weit ist der Mond im Mittel von der Erde entfernt?', 'How far is the Moon from the Earth on average?', 384400, 'km', 'km'],
    ['sound', 'Wie schnell ist Schall in trockener Luft bei 20 °C?', 'How fast is sound in dry air at 20 °C?', 343, 'm/s', 'm/s'],
    ['moon-diameter', 'Wie groß ist der Durchmesser des Mondes?', 'What is the diameter of the Moon?', 3474.8, 'km', 'km'],
    ['sun-radius', 'Wie groß ist der Radius der Sonne?', 'What is the radius of the Sun?', 695700, 'km', 'km'],
    ['earth-mass', 'Wie groß ist die Masse der Erde?', 'What is the mass of the Earth?', 5.972e24, 'kg', 'kg'],
    ['iron', 'Bei welcher Temperatur schmilzt Eisen?', 'At what temperature does iron melt?', 1538, '°C', '°C'],
    ['gold', 'Wie groß ist die Dichte von Gold?', 'What is the density of gold?', 19.3, 'g/cm³', 'g/cm³'],
    ['mars-year', 'Wie lange braucht der Mars für einen Umlauf um die Sonne?', 'How long does Mars take to go once round the Sun?', 686.98, 'Tage', 'days'],
    ['jupiter', 'Wie viele Erdmassen hat der Jupiter?', 'How many Earth masses does Jupiter have?', 317.8, 'Erdmassen', 'Earth masses'],
    ['proxima', 'Wie weit ist Proxima Centauri entfernt, der sonnennächste Stern?', 'How far away is Proxima Centauri, the star nearest to the Sun?', 4.2465, 'Lichtjahre', 'light years'],
    ['escape', 'Wie groß ist die Fluchtgeschwindigkeit an der Erdoberfläche?', 'What is the escape velocity at the surface of the Earth?', 11.186, 'km/s', 'km/s'],
    ['sidereal-day', 'Wie lange dauert eine Umdrehung der Erde gegenüber den Sternen (ein Sterntag)?', 'How long does one turn of the Earth relative to the stars take (a sidereal day)?', 86164.1, 'Sekunden', 'seconds'],
    ['pressure', 'Wie groß ist der Normaldruck der Luft auf Meereshöhe?', 'What is standard air pressure at sea level?', 1013.25, 'hPa', 'hPa'],
    ['sun-temperature', 'Wie heiß ist die Oberfläche der Sonne (effektive Temperatur)?', 'How hot is the surface of the Sun (effective temperature)?', 5772, 'Kelvin', 'kelvin'],
    ['earth-area', 'Wie groß ist die Oberfläche der Erde?', 'What is the surface area of the Earth?', 510.1, 'Millionen km²', 'million km²'],
    ['tilt', 'Wie groß ist die Achsneigung der Erde?', "What is the Earth's axial tilt?", 23.44, 'Grad', 'degrees'],
    ['lunar-month', 'Wie lange dauert es von einem Vollmond bis zum nächsten?', 'How long is it from one full moon to the next?', 29.53, 'Tage', 'days']
  ];

  const fact = (id) => FACTS.find((f) => f[0] === id)[3];

  /*
   * A generator: { id, kind, make(rng) → question }. kind: 'compute' (a quantity that can be worked out),
   * 'prob' (a probability from the course), 'random' (an outcome drawn only after the answer), 'fact'.
   * question: { scale, prompt, unit, truth, explain(truth, level) → HTML, exact? }
   * - scale: 'log' (positive quantities over many orders of magnitude), 'prob' (0…1) or 'count' (an outcome);
   * - a random question has no truth but dist: { values, pmf } and simulate(rng) → outcome.
   * prompt and explain are HTML with TeX. Every truth is computed here, except the facts above.
   */
  const COMPUTE = [
    {
      id: 'pow2',
      make(rng) {
        const k = rng.int(24, 50);
        const q = Math.floor(k / 10);
        const r = k - 10 * q;
        const rough = Math.pow(2, r);
        return {
          scale: 'log',
          truth: Math.pow(2, k),
          prompt: L('Wie groß ist \\(2^{' + k + '}\\)?', 'How large is \\(2^{' + k + '}\\)?'),
          explain: () => L('Faustregel: \\(2^{10} = 1024 \\approx 10^3\\). Also ist \\(2^{' + k + '} = 2^{' + r + '} \\cdot (2^{10})^{' + q + '} \\approx ' + rough + ' \\cdot 10^{' + 3 * q + '}\\) – etwas zu wenig, weil \\(1024\\) etwas mehr ist als \\(1000\\).',
            'Rule of thumb: \\(2^{10} = 1024 \\approx 10^3\\). So \\(2^{' + k + '} = 2^{' + r + '} \\cdot (2^{10})^{' + q + '} \\approx ' + rough + ' \\cdot 10^{' + 3 * q + '}\\) – a little low, because \\(1024\\) is a little more than \\(1000\\).')
        };
      }
    },
    {
      id: 'pow3',
      make(rng) {
        const k = rng.int(12, 30);
        const e = k * Math.log10(3);
        return {
          scale: 'log',
          truth: Math.pow(3, k),
          prompt: L('Wie groß ist \\(3^{' + k + '}\\)?', 'How large is \\(3^{' + k + '}\\)?'),
          explain: () => L('Mit \\(\\log_{10} 3 \\approx ' + tex(Math.log10(3), 3) + '\\) ist \\(3^{' + k + '} = 10^{' + k + ' \\cdot \\log_{10} 3} \\approx 10^{' + tex(e, 2) + '}\\), das sind etwa \\(' + sciTex(Math.pow(10, e)) + '\\).',
            'With \\(\\log_{10} 3 \\approx ' + tex(Math.log10(3), 3) + '\\), \\(3^{' + k + '} = 10^{' + k + ' \\cdot \\log_{10} 3} \\approx 10^{' + tex(e, 2) + '}\\), which is about \\(' + sciTex(Math.pow(10, e)) + '\\).')
        };
      }
    },
    {
      id: 'product',
      make(rng) {
        const a = rng.int(1000, 9999);
        const b = rng.int(1000, 9999);
        const ra = Math.round(a / 100) * 100;
        const rb = Math.round(b / 100) * 100;
        return {
          scale: 'log',
          truth: a * b,
          prompt: L('Wie groß ist \\(' + a + ' \\cdot ' + b + '\\)?', 'How large is \\(' + a + ' \\cdot ' + b + '\\)?'),
          explain: () => L('Überschlag mit gerundeten Faktoren: \\(' + texInt(ra) + ' \\cdot ' + texInt(rb) + ' = ' + texInt(ra * rb) + '\\).',
            'Estimate with rounded factors: \\(' + texInt(ra) + ' \\cdot ' + texInt(rb) + ' = ' + texInt(ra * rb) + '\\).')
        };
      }
    },
    {
      id: 'factorial',
      make(rng) {
        const n = rng.int(10, 20);
        let f = 1;
        for (let i = 2; i <= n; i += 1) f *= i;
        const stirling = Math.sqrt(2 * Math.PI * n) * Math.pow(n / Math.E, n);
        return {
          scale: 'log',
          truth: f,
          prompt: L('Wie groß ist \\(' + n + '!\\)?', 'How large is \\(' + n + '!\\)?'),
          explain: () => L('\\(' + n + '! = 1 \\cdot 2 \\cdots ' + n + '\\). Die Stirling-Formel \\(n! \\approx \\sqrt{2\\pi n}\\,(n/e)^n\\) gibt \\(' + sciTex(stirling) + '\\).',
            "\\(" + n + "! = 1 \\cdot 2 \\cdots " + n + "\\). Stirling's formula \\(n! \\approx \\sqrt{2\\pi n}\\,(n/e)^n\\) gives \\(" + sciTex(stirling) + '\\).')
        };
      }
    },
    {
      id: 'binomial',
      make(rng) {
        const n = rng.int(30, 60);
        const k = rng.int(4, 8);
        let c = 1;
        let kf = 1;
        for (let i = 0; i < k; i += 1) {
          c = c * (n - i) / (i + 1);
          kf *= i + 1;
        }
        const mid = n - (k - 1) / 2;
        const rough = Math.pow(mid, k) / kf;
        return {
          scale: 'log',
          truth: c,
          prompt: L('Wie groß ist der Binomialkoeffizient \\(\\binom{' + n + '}{' + k + '}\\)?', 'How large is the binomial coefficient \\(\\binom{' + n + '}{' + k + '}\\)?'),
          explain: () => L('\\(\\binom{' + n + '}{' + k + '} = \\frac{' + n + ' \\cdot ' + (n - 1) + ' \\cdots ' + (n - k + 1) + '}{' + k + '!}\\). Der Zähler hat ' + k + ' Faktoren um ' + num(mid, 1) + ', also etwa \\(' + tex(mid, 1) + '^{' + k + '} / ' + texInt(kf) + ' \\approx ' + sciTex(rough) + '\\).',
            '\\(\\binom{' + n + '}{' + k + '} = \\frac{' + n + ' \\cdot ' + (n - 1) + ' \\cdots ' + (n - k + 1) + '}{' + k + '!}\\). The numerator has ' + k + ' factors around ' + num(mid, 1) + ', so roughly \\(' + tex(mid, 1) + '^{' + k + '} / ' + texInt(kf) + ' \\approx ' + sciTex(rough) + '\\).')
        };
      }
    },
    {
      id: 'growth',
      make(rng) {
        const r = rng.pick([2, 3, 4, 5, 6, 7, 8, 10]);
        const n = rng.int(10, 40);
        const doublings = n * r / 72;
        const rough = Math.round(1000 * Math.pow(2, doublings));
        return {
          scale: 'log',
          unit: '€',
          truth: 1000 * Math.pow(1 + r / 100, n),
          prompt: L('Du legst 1000 € zu ' + r + ' % Zinsen pro Jahr an, mit Zinseszins. Wie viel Geld hast du nach ' + n + ' Jahren?',
            'You invest €1000 at ' + r + '% interest a year, compounded yearly. How much money do you have after ' + n + ' years?'),
          explain: () => L('Faustregel 72: Das Geld verdoppelt sich etwa alle \\(72/' + r + ' = ' + tex(72 / r, 1) + '\\) Jahre, in ' + n + ' Jahren also etwa \\(' + tex(doublings, 2) + '\\)-mal: \\(1000 \\cdot 2^{' + tex(doublings, 2) + '} \\approx ' + texInt(rough) + '\\). Genau ist es \\(1000 \\cdot ' + tex(1 + r / 100, 2) + '^{' + n + '}\\).',
            'Rule of 72: the money doubles about every \\(72/' + r + ' = ' + tex(72 / r, 1) + '\\) years, so about \\(' + tex(doublings, 2) + '\\) times in ' + n + ' years: \\(1000 \\cdot 2^{' + tex(doublings, 2) + '} \\approx ' + texInt(rough) + '\\). Exactly, it is \\(1000 \\cdot ' + tex(1 + r / 100, 2) + '^{' + n + '}\\).')
        };
      }
    },
    {
      id: 'small-rate',
      make(rng) {
        const pair = rng.pick([[0.01, 365], [0.001, 1000], [0.02, 100], [0.005, 365], [-0.01, 365], [-0.02, 100], [0.003, 1000], [0.01, 200]]);
        const x = pair[0];
        const n = pair[1];
        const base = Math.round((1 + x) * 1000) / 1000;
        return {
          scale: 'log',
          truth: Math.pow(base, n),
          prompt: L('Wie groß ist \\(' + tex(base, 3) + '^{' + n + '}\\)?', 'How large is \\(' + tex(base, 3) + '^{' + n + '}\\)?'),
          explain: () => L('Für kleine \\(x\\) ist \\((1 + x)^n \\approx e^{nx}\\), hier \\(e^{' + tex(n * x, 2) + '} \\approx ' + tex(Math.exp(n * x), 3) + '\\). Der genaue Wert weicht davon ab, weil \\(\\ln(1 + x)\\) etwas kleiner ist als \\(x\\).',
            'For small \\(x\\), \\((1 + x)^n \\approx e^{nx}\\), here \\(e^{' + tex(n * x, 2) + '} \\approx ' + tex(Math.exp(n * x), 3) + '\\). The exact value differs because \\(\\ln(1 + x)\\) is a little smaller than \\(x\\).')
        };
      }
    },
    {
      id: 'time',
      make(rng) {
        const row = rng.pick([
          ['Sekunden hat ein Jahr mit 365 Tagen', 'seconds are there in a year of 365 days', [365, 24, 60, 60]],
          ['Minuten hat ein Jahr mit 365 Tagen', 'minutes are there in a year of 365 days', [365, 24, 60]],
          ['Sekunden haben 30 Tage', 'seconds are there in 30 days', [30, 24, 60, 60]],
          ['Stunden haben 10 Jahre mit je 365 Tagen', 'hours are there in 10 years of 365 days each', [10, 365, 24]],
          ['Sekunden hat eine Woche', 'seconds are there in a week', [7, 24, 60, 60]],
          ['Millisekunden hat ein Tag', 'milliseconds are there in a day', [24, 60, 60, 1000]],
          ['Minuten haben 4 Wochen', 'minutes are there in 4 weeks', [4, 7, 24, 60]],
          ['Sekunden haben 100 Jahre mit je 365 Tagen', 'seconds are there in 100 years of 365 days each', [100, 365, 24, 60, 60]]
        ]);
        const truth = row[2].reduce((a, b) => a * b, 1);
        return {
          scale: 'log',
          truth,
          prompt: L('Wie viele ' + row[0] + '?', 'How many ' + row[1] + '?'),
          explain: () => '\\(' + row[2].map(texInt).join(' \\cdot ') + ' = ' + texInt(truth) + '\\).'
        };
      }
    },
    {
      id: 'root',
      make(rng) {
        let n = rng.int(2000, 99999);
        while (Number.isInteger(Math.sqrt(n))) n += 1;
        const a = Math.floor(Math.sqrt(n));
        return {
          scale: 'log',
          truth: Math.sqrt(n),
          prompt: L('Wie groß ist \\(\\sqrt{' + texInt(n) + '}\\)?', 'How large is \\(\\sqrt{' + texInt(n) + '}\\)?'),
          explain: () => L('\\(' + a + '^2 = ' + texInt(a * a) + '\\) und \\(' + (a + 1) + '^2 = ' + texInt((a + 1) * (a + 1)) + '\\), also liegt die Wurzel zwischen ' + a + ' und ' + (a + 1) + '.',
            '\\(' + a + '^2 = ' + texInt(a * a) + '\\) and \\(' + (a + 1) + '^2 = ' + texInt((a + 1) * (a + 1)) + '\\), so the root lies between ' + a + ' and ' + (a + 1) + '.')
        };
      }
    },
    {
      id: 'collector',
      make(rng) {
        const n = rng.int(10, 80);
        let harmonic = 0;
        for (let i = 1; i <= n; i += 1) harmonic += 1 / i;
        return {
          scale: 'log',
          unit: L('Packungen', 'packs'),
          truth: n * harmonic,
          prompt: L('Ein Sammelalbum hat ' + n + ' Bilder. Jede Packung enthält eines, alle gleich wahrscheinlich. Wie viele Packungen kaufst du im Mittel, bis du alle hast?',
            'A sticker album has ' + n + ' stickers. Each pack holds one, all equally likely. How many packs do you buy on average until you have them all?'),
          explain: () => L('Hast du schon \\(k\\) verschiedene, brauchst du für das nächste neue Bild im Mittel \\(n/(n-k)\\) Packungen. Zusammen \\(n \\cdot (1 + \\tfrac12 + \\dots + \\tfrac1n) \\approx n\\,(\\ln n + ' + tex(0.5772, 3) + ') = ' + tex(n * (Math.log(n) + 0.5772), 1) + '\\).',
            'Once you have \\(k\\) different ones, the next new sticker takes \\(n/(n-k)\\) packs on average. Together \\(n \\cdot (1 + \\tfrac12 + \\dots + \\tfrac1n) \\approx n\\,(\\ln n + ' + tex(0.5772, 3) + ') = ' + tex(n * (Math.log(n) + 0.5772), 1) + '\\).')
        };
      }
    },
    {
      id: 'squares',
      make(rng) {
        const n = rng.int(20, 100);
        return {
          scale: 'log',
          truth: n * (n + 1) * (2 * n + 1) / 6,
          prompt: L('Wie groß ist \\(1^2 + 2^2 + \\dots + ' + n + '^2\\)?', 'How large is \\(1^2 + 2^2 + \\dots + ' + n + '^2\\)?'),
          explain: () => L('Die Summe ist ungefähr das Integral \\(\\int_0^{' + n + '} x^2\\,dx = ' + n + '^3/3 \\approx ' + texInt(Math.round(n * n * n / 3)) + '\\); genau gilt \\(\\frac{n(n+1)(2n+1)}{6}\\).',
            'The sum is roughly the integral \\(\\int_0^{' + n + '} x^2\\,dx = ' + n + '^3/3 \\approx ' + texInt(Math.round(n * n * n / 3)) + '\\); exactly, it is \\(\\frac{n(n+1)(2n+1)}{6}\\).')
        };
      }
    },
    {
      id: 'exp',
      make(rng) {
        const x = rng.int(4, 20);
        const e3 = Math.round(Math.exp(3));
        const e10 = Math.round(Math.exp(10) / 1000) * 1000;
        return {
          scale: 'log',
          truth: Math.exp(x),
          prompt: L('Wie groß ist \\(e^{' + x + '}\\)?', 'How large is \\(e^{' + x + '}\\)?'),
          explain: () => L('\\(e^{' + x + '} = 10^{' + x + '/\\ln 10} \\approx 10^{' + tex(x / Math.LN10, 2) + '}\\), mit \\(\\ln 10 \\approx ' + tex(Math.LN10, 3) + '\\). Zum Merken: \\(e^3 \\approx ' + e3 + '\\), \\(e^{10} \\approx ' + texInt(e10) + '\\).',
            '\\(e^{' + x + '} = 10^{' + x + '/\\ln 10} \\approx 10^{' + tex(x / Math.LN10, 2) + '}\\), with \\(\\ln 10 \\approx ' + tex(Math.LN10, 3) + '\\). Worth remembering: \\(e^3 \\approx ' + e3 + '\\), \\(e^{10} \\approx ' + texInt(e10) + '\\).')
        };
      }
    },
    {
      id: 'light-time',
      make() {
        const c = fact('light');
        const au = fact('sun-distance') * 1e6;
        const truth = au / c;
        return {
          scale: 'log',
          unit: L('Sekunden', 'seconds'),
          truth,
          prompt: L('Wie viele Sekunden braucht das Licht von der Sonne bis zur Erde?', 'How many seconds does light take to travel from the Sun to the Earth?'),
          explain: () => L('Entfernung geteilt durch Lichtgeschwindigkeit: \\(' + tex(au / 1e6, 1) + '\\text{ Mio. km} / ' + texInt(Math.round(c)) + '\\,\\text{km/s} \\approx ' + tex(truth, 0) + '\\,\\text{s}\\), gut ' + Math.floor(truth / 60) + ' Minuten.',
            'Distance divided by the speed of light: \\(' + tex(au / 1e6, 1) + '\\text{ million km} / ' + texInt(Math.round(c)) + '\\,\\text{km/s} \\approx ' + tex(truth, 0) + '\\,\\text{s}\\), just over ' + Math.floor(truth / 60) + ' minutes.')
        };
      }
    },
    {
      id: 'light-year',
      make() {
        const c = fact('light');
        const truth = c * 365.25 * 86400;
        return {
          scale: 'log',
          unit: 'km',
          truth,
          prompt: L('Wie viele Kilometer legt das Licht in einem Jahr zurück (ein Lichtjahr)?', 'How many kilometres does light travel in a year (one light year)?'),
          explain: () => '\\(' + texInt(Math.round(c)) + '\\,\\text{km/s} \\cdot ' + tex(365.25, 2) + ' \\cdot ' + texInt(86400) + '\\,\\text{s} \\approx ' + sciTex(truth) + '\\,\\text{km}\\).'
        };
      }
    }
  ];

  // Chance of reaching 2a before 0 from a, winning each round with probability p (gambler's ruin).
  function ruinWin(p, a) {
    const rho = (1 - p) / p;
    return (1 - Math.pow(rho, a)) / (1 - Math.pow(rho, 2 * a));
  }

  const RUIN = [];
  [0.45, 0.47, 0.48, 0.49].forEach((p) => [5, 10, 15, 20].forEach((a) => {
    const v = ruinWin(p, a);
    if (v >= 0.03 && v <= 0.97) RUIN.push([p, a]);
  }));

  const WAITS = [];
  [1, 2, 3, 4, 6].forEach((r) => [10, 15, 20, 30, 45, 60].forEach((t) => {
    if (r * t / 60 >= 0.1 && r * t / 60 <= 3) WAITS.push([r, t]);
  }));

  const PROB = [
    {
      id: 'six',
      make(rng) {
        const n = rng.int(2, 20);
        const none = Math.pow(5 / 6, n);
        return {
          scale: 'prob',
          truth: 1 - none,
          prompt: L('Du würfelst ' + n + '-mal mit einem fairen Würfel. Wie wahrscheinlich ist mindestens eine Sechs dabei?', 'You roll a fair die ' + n + ' times. How likely is at least one six?'),
          explain: () => L('Über das Gegenereignis „keine Sechs“: \\(1 - (5/6)^{' + n + '} = 1 - ' + tex(none, 4) + '\\).', 'Through the complement "no six": \\(1 - (5/6)^{' + n + '} = 1 - ' + tex(none, 4) + '\\).')
        };
      }
    },
    {
      id: 'half-heads',
      make(rng) {
        const n = rng.pick([10, 20, 30, 40, 50, 100]);
        return {
          scale: 'prob',
          truth: SL.stats.binomialPmf(n / 2, n, 0.5),
          prompt: L('Du wirfst ' + n + '-mal eine faire Münze. Wie wahrscheinlich fällt genau ' + (n / 2) + '-mal Kopf?', 'You toss a fair coin ' + n + ' times. How likely are exactly ' + (n / 2) + ' heads?'),
          explain: () => L('\\(\\binom{' + n + '}{' + (n / 2) + '} / 2^{' + n + '}\\). Für große \\(n\\) ist das etwa \\(\\sqrt{2/(\\pi n)} = ' + tex(Math.sqrt(2 / (Math.PI * n)), 4) + '\\): Selbst das wahrscheinlichste Ergebnis ist selten.',
            '\\(\\binom{' + n + '}{' + (n / 2) + '} / 2^{' + n + '}\\). For large \\(n\\) this is about \\(\\sqrt{2/(\\pi n)} = ' + tex(Math.sqrt(2 / (Math.PI * n)), 4) + '\\): even the most likely outcome is rare.')
        };
      }
    },
    {
      id: 'birthday',
      make(rng) {
        const n = rng.int(10, 50);
        let none = 1;
        for (let i = 0; i < n; i += 1) none *= (365 - i) / 365;
        const rough = 1 - Math.exp(-n * (n - 1) / 730);
        return {
          scale: 'prob',
          truth: 1 - none,
          prompt: L('In einem Raum sind ' + n + ' Menschen. Wie wahrscheinlich haben mindestens zwei am selben Tag Geburtstag? (365 gleich wahrscheinliche Tage, ohne den 29. Februar)',
            'There are ' + n + ' people in a room. How likely is it that at least two share a birthday? (365 equally likely days, leaving out 29 February)'),
          explain: () => L('Gegenereignis „alle verschieden“: \\(\\frac{365}{365} \\cdot \\frac{364}{365} \\cdots \\frac{' + (366 - n) + '}{365} = ' + tex(none, 4) + '\\). Faustregel: \\(1 - e^{-n(n-1)/730} = ' + tex(rough, 4) + '\\).',
            'Complement "all different": \\(\\frac{365}{365} \\cdot \\frac{364}{365} \\cdots \\frac{' + (366 - n) + '}{365} = ' + tex(none, 4) + '\\). Rule of thumb: \\(1 - e^{-n(n-1)/730} = ' + tex(rough, 4) + '\\).')
        };
      }
    },
    {
      id: 'arrivals',
      make(rng) {
        const lam = rng.int(2, 6);
        const k = rng.int(Math.max(0, lam - 2), lam + 2);
        return {
          scale: 'prob',
          truth: SL.stats.poissonCdf(k, lam),
          prompt: L('An einer Kasse kommen Kunden als Poisson-Prozess an, im Mittel ' + lam + ' pro Minute. Wie wahrscheinlich kommen in einer bestimmten Minute höchstens ' + k + '?',
            'Customers arrive at a till as a Poisson process, ' + lam + ' a minute on average. How likely is it that at most ' + k + ' arrive in a given minute?'),
          explain: () => '\\(P(N \\le ' + k + ') = e^{-' + lam + '} \\sum_{j=0}^{' + k + '} \\frac{' + lam + '^j}{j!}\\).'
        };
      }
    },
    {
      id: 'no-order',
      make(rng) {
        const pair = rng.pick(WAITS);
        const r = pair[0];
        const t = pair[1];
        return {
          scale: 'prob',
          truth: Math.exp(-r * t / 60),
          prompt: L('Orders treffen als Poisson-Prozess ein, im Mittel ' + r + ' pro Minute. Wie wahrscheinlich kommt in den nächsten ' + t + ' Sekunden keine einzige?',
            'Orders arrive as a Poisson process, ' + r + ' a minute on average. How likely is it that not a single one arrives in the next ' + t + ' seconds?'),
          explain: () => L('Die Wartezeit bis zur nächsten Order ist exponentialverteilt mit Rate ' + r + ' pro Minute: \\(P(T > \\tfrac{' + t + '}{60}) = e^{-' + r + ' \\cdot ' + t + '/60} = e^{-' + tex(r * t / 60, 3) + '}\\).',
            'The waiting time until the next order is exponential with rate ' + r + ' a minute: \\(P(T > \\tfrac{' + t + '}{60}) = e^{-' + r + ' \\cdot ' + t + '/60} = e^{-' + tex(r * t / 60, 3) + '}\\).')
        };
      }
    },
    {
      id: 'bayes',
      make(rng) {
        const sens = rng.pick([90, 95, 99]);
        const spec = rng.pick([90, 95, 99]);
        const prev = rng.pick([0.5, 1, 2, 5]);
        const sick = prev * 1000;
        const truePos = sick * sens / 100;
        const healthy = 100000 - sick;
        const falsePos = healthy * (100 - spec) / 100;
        return {
          scale: 'prob',
          truth: truePos / (truePos + falsePos),
          prompt: L('Eine Krankheit haben ' + num(prev) + ' % der Menschen. Ein Test erkennt sie bei ' + sens + ' % der Kranken und schlägt bei ' + (100 - spec) + ' % der Gesunden fälschlich an. Wie wahrscheinlich ist jemand mit positivem Test krank?',
            'A disease affects ' + num(prev) + '% of people. A test detects it in ' + sens + '% of the sick and wrongly flags ' + (100 - spec) + '% of the healthy. How likely is someone with a positive test to be sick?'),
          explain: () => L('Von 100 000 Menschen sind ' + num(sick) + ' krank; ' + num(truePos) + ' davon testen positiv. Von den ' + num(healthy) + ' Gesunden testen ' + num(falsePos) + ' fälschlich positiv. Also \\(\\frac{' + texInt(truePos) + '}{' + texInt(truePos) + ' + ' + texInt(falsePos) + '}\\).',
            'Of 100,000 people, ' + num(sick) + ' are sick; ' + num(truePos) + ' of them test positive. Of the ' + num(healthy) + ' healthy, ' + num(falsePos) + ' wrongly test positive. So \\(\\frac{' + texInt(truePos) + '}{' + texInt(truePos) + ' + ' + texInt(falsePos) + '}\\).')
        };
      }
    },
    {
      id: 'ruin',
      make(rng) {
        const pair = rng.pick(RUIN);
        const p = pair[0];
        const a = pair[1];
        const rho = (1 - p) / p;
        return {
          scale: 'prob',
          truth: ruinWin(p, a),
          prompt: L('Du spielst Runde um Runde: Mit Wahrscheinlichkeit ' + pct(p, 0) + ' gewinnst du 1 €, sonst verlierst du 1 €. Du startest mit ' + a + ' € und hörst auf, sobald du ' + (2 * a) + ' € hast oder pleite bist. Wie wahrscheinlich erreichst du ' + (2 * a) + ' €?',
            'You play round after round: with probability ' + pct(p, 0) + ' you win €1, otherwise you lose €1. You start with €' + a + ' and stop as soon as you have €' + (2 * a) + ' or are broke. How likely are you to reach €' + (2 * a) + '?'),
          explain: () => L('Ruinproblem mit \\(\\rho = q/p = ' + tex(rho, 4) + '\\): \\(P = \\frac{1 - \\rho^{' + a + '}}{1 - \\rho^{' + (2 * a) + '}}\\). Ein kleiner Nachteil pro Runde wirkt über viele Runden stark.',
            "Gambler's ruin with \\(\\rho = q/p = " + tex(rho, 4) + '\\): \\(P = \\frac{1 - \\rho^{' + a + '}}{1 - \\rho^{' + (2 * a) + '}}\\). A small edge against you per round adds up over many rounds.')
        };
      }
    },
    {
      id: 'three-dice',
      make(rng) {
        const s = rng.int(5, 16);
        let hits = 0;
        for (let a = 1; a <= 6; a += 1) {
          for (let b = 1; b <= 6; b += 1) {
            for (let c = 1; c <= 6; c += 1) if (a + b + c === s) hits += 1;
          }
        }
        return {
          scale: 'prob',
          truth: hits / 216,
          prompt: L('Du würfelst mit drei fairen Würfeln. Wie wahrscheinlich ist die Augensumme genau ' + s + '?', 'You roll three fair dice. How likely is a sum of exactly ' + s + '?'),
          explain: () => L('Von den \\(6^3 = 216\\) gleich wahrscheinlichen Würfen haben ' + hits + ' die Augensumme ' + s + ': \\(' + hits + '/216\\).', 'Of the \\(6^3 = 216\\) equally likely rolls, ' + hits + ' have the sum ' + s + ': \\(' + hits + '/216\\).')
        };
      }
    },
    {
      id: 'coats',
      make(rng) {
        const n = rng.int(4, 10);
        let before = 1;
        let derangements = 0;
        let factorial = 1;
        for (let k = 2; k <= n; k += 1) {
          const next = (k - 1) * (derangements + before);
          before = derangements;
          derangements = next;
        }
        for (let k = 2; k <= n; k += 1) factorial *= k;
        return {
          scale: 'prob',
          truth: derangements / factorial,
          prompt: L(n + ' Personen geben an der Garderobe ihre Jacken ab und bekommen sie rein zufällig zurück. Wie wahrscheinlich bekommt niemand die eigene?',
            n + ' people leave their coats in a cloakroom and get them back completely at random. How likely is it that nobody gets their own?'),
          explain: () => L('Mit dem Prinzip von Inklusion und Exklusion: \\(\\sum_{j=0}^{' + n + '} (-1)^j / j! = ' + texInt(derangements) + '/' + texInt(factorial) + '\\) – schon ab vier Personen fast genau \\(1/e \\approx ' + tex(1 / Math.E, 4) + '\\).',
            'By inclusion–exclusion: \\(\\sum_{j=0}^{' + n + '} (-1)^j / j! = ' + texInt(derangements) + '/' + texInt(factorial) + '\\) – from four people on almost exactly \\(1/e \\approx ' + tex(1 / Math.E, 4) + '\\).')
        };
      }
    },
    {
      id: 'many-sixes',
      make(rng) {
        const n = rng.pick([12, 18, 24, 30]);
        const k = n / 6 + rng.int(1, 3);
        let tail = 0;
        for (let j = k; j <= n; j += 1) tail += SL.stats.binomialPmf(j, n, 1 / 6);
        return {
          scale: 'prob',
          truth: tail,
          prompt: L('Du würfelst ' + n + '-mal. Wie wahrscheinlich fallen mindestens ' + k + ' Sechsen?', 'You roll a die ' + n + ' times. How likely are at least ' + k + ' sixes?'),
          explain: () => L('Die Zahl der Sechsen ist binomialverteilt mit \\(n = ' + n + '\\) und \\(p = 1/6\\), Erwartungswert ' + (n / 6) + ': \\(P(X \\ge ' + k + ') = \\sum_{j=' + k + '}^{' + n + '} \\binom{' + n + '}{j} (\\tfrac16)^j (\\tfrac56)^{' + n + '-j}\\).',
            'The number of sixes is binomial with \\(n = ' + n + '\\) and \\(p = 1/6\\), expected value ' + (n / 6) + ': \\(P(X \\ge ' + k + ') = \\sum_{j=' + k + '}^{' + n + '} \\binom{' + n + '}{j} (\\tfrac16)^j (\\tfrac56)^{' + n + '-j}\\).')
        };
      }
    }
  ];

  /*
   * A chance question with the interval lo…hi at `level` %: { mass, ref, narrowest, allow, target } – the exact
   * probability that the interval holds the outcome, the equal-tailed reference interval, the narrowest
   * interval that reaches the level, the most a fitting interval holds (c of chanceTarget) and the hit chance
   * a well-calibrated player is held to.
   */
  function chanceFacts(dist, lo, hi, level) {
    const p = level / 100;
    const ref = centralRange(dist.values, dist.pmf, (1 - p) / 2);
    const narrowest = narrowestRange(dist.values, dist.pmf, p);
    const allow = Math.max(p, ref.cover, narrowest ? narrowest.cover : 0);
    const mass = Number.isFinite(lo) && Number.isFinite(hi) ? massOf(dist, lo, hi) : null;
    return { mass, ref, narrowest, allow, target: mass === null ? null : chanceTarget(mass, allow, p) };
  }

  // A probability in a sentence, with enough digits that 49.97 % never reads as 50.0 %, and a tiny one
  // that is not 0 never as 0 %.
  function exactPct(x, p) {
    if (x > 0 && x < 0.0005) return L('unter ', 'below ') + pct(0.001, 1);
    return Math.abs(x - p) < 0.0005 && Math.abs(x - p) > 1e-12 ? pct(x, 2) : pct(x, 1);
  }

  /*
   * A random question: what is said about the distribution, the equal-tailed reference interval and its exact
   * probability – and, once the learner's interval lo…hi is known, the exact probability of that interval.
   */
  function randomExplain(dist, text) {
    return (outcome, level, lo, hi) => {
      const raw = moments(dist.values, dist.pmf);
      // The walk's mean is 0 up to rounding (−1e-15), which would read "−0".
      const m = { mean: Math.abs(raw.mean) < 5e-9 ? 0 : raw.mean, sd: raw.sd };
      const p = level / 100;
      const f = chanceFacts(dist, lo, hi, level);
      const ref = f.ref;
      const side = num(50 - level / 2) + L(' %', '%');
      let out = text + ' ' + L('Erwartungswert ' + num(m.mean, 2) + ', Standardabweichung ' + num(m.sd, 2) + '. Das Referenzintervall mit gleichen Rändern (auf jeder Seite liegen höchstens ' + side + ' außerhalb) ist <strong>' + span(num(ref.lo), num(ref.hi)) + '</strong>; es enthält das Ergebnis mit Wahrscheinlichkeit ' + exactPct(ref.cover, p) + '.',
        'Expected value ' + num(m.mean, 2) + ', standard deviation ' + num(m.sd, 2) + '. The equal-tailed reference interval (at most ' + side + ' outside on either side) is <strong>' + span(num(ref.lo), num(ref.hi)) + '</strong>; it holds the outcome with probability ' + exactPct(ref.cover, p) + '.');
      const n = f.narrowest;
      if (n && n.hi - n.lo < ref.hi - ref.lo) {
        out += ' ' + L('Es ist nur eine von mehreren passenden Wahlen: Schon ' + span(num(n.lo), num(n.hi)) + ' enthält es mit Wahrscheinlichkeit ' + exactPct(n.cover, p) + '.',
          'It is only one of several valid choices: ' + span(num(n.lo), num(n.hi)) + ' already holds it with probability ' + exactPct(n.cover, p) + '.');
      }
      if (f.mass !== null) {
        const mass = '<strong>' + exactPct(f.mass, p) + '</strong>';
        let verdict;
        if (f.mass < p - 1e-12) verdict = L('weniger als die ' + level + ' %, die es halten soll: zu eng.', 'less than the ' + level + '% it should hold: too narrow.');
        else if (f.mass > f.allow + 1e-12) verdict = L('genug für ' + level + ' %, sogar mehr als das Referenzintervall – breiter als nötig.', 'enough for ' + level + '%, even more than the reference interval – wider than needed.');
        else verdict = L('genug für ' + level + ' %.', 'enough for ' + level + '%.');
        out += ' ' + L('Dein Intervall enthält das Ergebnis mit Wahrscheinlichkeit ' + mass + ' – ' + verdict, 'Your interval holds the outcome with probability ' + mass + ' – ' + verdict);
      }
      return out;
    };
  }

  const RANDOM = [
    {
      id: 'heads',
      make(rng) {
        const n = rng.pick([50, 100, 200, 400, 1000]);
        const dist = { values: upTo(n), pmf: binomialPmfs(n, 0.5) };
        return {
          scale: 'count',
          dist,
          simulate: (r) => { let k = 0; for (let i = 0; i < n; i += 1) if (r.uniform() < 0.5) k += 1; return k; },
          prompt: L('Gleich wirft die App ' + n + '-mal eine faire Münze. Wie oft fällt Kopf?', 'The app is about to toss a fair coin ' + n + ' times. How many heads will come up?'),
          explain: randomExplain(dist, L('Die Zahl der Köpfe ist binomialverteilt mit \\(n = ' + n + '\\) und \\(p = 1/2\\).', 'The number of heads is binomial with \\(n = ' + n + '\\) and \\(p = 1/2\\).'))
        };
      }
    },
    {
      id: 'orders',
      make(rng) {
        const rate = rng.pick([0.5, 1, 2, 3, 5]);
        const m = 60 * rate;
        const top = Math.ceil(m + 12 * Math.sqrt(m) + 20);
        const values = upTo(top);
        const dist = { values, pmf: values.map((k) => SL.stats.poissonPmf(k, m)) };
        return {
          scale: 'count',
          dist,
          simulate: (r) => SL.random.poissonArrivals(r, rate, 60).length,
          prompt: L('Orders treffen als Poisson-Prozess ein, im Mittel ' + num(rate) + ' pro Sekunde. Wie viele treffen in der nächsten Minute ein? Die App simuliert die Minute, sobald du geantwortet hast.',
            'Orders arrive as a Poisson process, ' + num(rate) + ' a second on average. How many arrive in the next minute? The app simulates the minute once you have answered.'),
          explain: randomExplain(dist, L('Die Anzahl ist Poisson-verteilt mit Mittelwert \\(60 \\cdot ' + tex(rate) + ' = ' + m + '\\).', 'The count is Poisson with mean \\(60 \\cdot ' + tex(rate) + ' = ' + m + '\\).'))
        };
      }
    },
    {
      id: 'walk',
      make(rng) {
        const n = rng.pick([100, 400, 900]);
        const dist = { values: upTo(n).map((k) => 2 * k - n), pmf: binomialPmfs(n, 0.5) };
        return {
          scale: 'count',
          dist,
          simulate: (r) => { let x = 0; for (let i = 0; i < n; i += 1) x += r.uniform() < 0.5 ? 1 : -1; return x; },
          prompt: L('Gleich startet eine Irrfahrt bei 0 und macht ' + n + ' Schritte, jeder mit Wahrscheinlichkeit 1/2 um 1 nach oben oder nach unten. Wo steht sie am Ende?',
            'A random walk is about to start at 0 and take ' + n + ' steps, each up or down by 1 with probability 1/2. Where does it end?'),
          explain: randomExplain(dist, L('Die Position ist \\(2K - ' + n + '\\), wobei \\(K\\) die Zahl der Schritte nach oben ist (binomialverteilt mit \\(n = ' + n + '\\), \\(p = 1/2\\)). Die Standardabweichung wächst wie \\(\\sqrt{n}\\).',
            'The position is \\(2K - ' + n + '\\), where \\(K\\) is the number of steps up (binomial with \\(n = ' + n + '\\), \\(p = 1/2\\)). The standard deviation grows like \\(\\sqrt{n}\\).'))
        };
      }
    },
    {
      id: 'sixes',
      make(rng) {
        const n = rng.pick([60, 120, 300, 600]);
        const dist = { values: upTo(n), pmf: binomialPmfs(n, 1 / 6) };
        return {
          scale: 'count',
          dist,
          simulate: (r) => { let k = 0; for (let i = 0; i < n; i += 1) if (r.int(1, 6) === 6) k += 1; return k; },
          prompt: L('Gleich würfelt die App ' + n + '-mal mit einem fairen Würfel. Wie viele Sechsen fallen?', 'The app is about to roll a fair die ' + n + ' times. How many sixes will there be?'),
          explain: randomExplain(dist, L('Die Zahl der Sechsen ist binomialverteilt mit \\(n = ' + n + '\\) und \\(p = 1/6\\).', 'The number of sixes is binomial with \\(n = ' + n + '\\) and \\(p = 1/6\\).'))
        };
      }
    },
    {
      id: 'dice-sum',
      make(rng) {
        const n = rng.pick([10, 20, 50, 100]);
        const dist = diceSumDist(n);
        return {
          scale: 'count',
          dist,
          simulate: (r) => { let s = 0; for (let i = 0; i < n; i += 1) s += r.int(1, 6); return s; },
          prompt: L('Gleich würfelt die App mit ' + n + ' fairen Würfeln. Wie groß ist die Augensumme?', 'The app is about to roll ' + n + ' fair dice. What will the sum be?'),
          explain: randomExplain(dist, L('Jeder Würfel hat Erwartungswert 3,5 und Varianz \\(35/12\\); die Verteilung der Summe ist hier exakt ausgerechnet.', 'Each die has expected value 3.5 and variance \\(35/12\\); the distribution of the sum is worked out exactly here.'))
        };
      }
    },
    {
      id: 'all-faces',
      make(rng) {
        const f = rng.pick([6, 8, 10, 12]);
        const dist = couponDist(f);
        return {
          scale: 'count',
          dist,
          simulate: (r) => {
            const seen = new Set();
            let t = 0;
            while (seen.size < f) {
              seen.add(r.int(1, f));
              t += 1;
            }
            return t;
          },
          prompt: L('Gleich würfelt die App mit einem fairen Würfel mit ' + f + ' Seiten, bis jede Seite mindestens einmal gefallen ist. Wie viele Würfe braucht sie?',
            'The app is about to roll a fair die with ' + f + ' faces until every face has come up at least once. How many rolls will it take?'),
          explain: randomExplain(dist, L('Hat sie schon \\(k\\) Seiten gesehen, dauert die nächste neue im Mittel \\(' + f + '/(' + f + '-k)\\) Würfe. Die Verteilung hat einen langen rechten Rand: Die letzten Seiten lassen oft lange auf sich warten.',
            'Once it has seen \\(k\\) faces, the next new one takes \\(' + f + '/(' + f + '-k)\\) rolls on average. The distribution has a long right tail: the last faces often keep it waiting.'))
        };
      }
    },
    {
      id: 'longest-run',
      make(rng) {
        const n = rng.pick([50, 100, 200]);
        const dist = longestRunDist(n);
        return {
          scale: 'count',
          dist,
          simulate: (r) => {
            let best = 0;
            let run = 0;
            for (let i = 0; i < n; i += 1) {
              run = r.uniform() < 0.5 ? run + 1 : 0;
              if (run > best) best = run;
            }
            return best;
          },
          prompt: L('Gleich wirft die App ' + n + '-mal eine faire Münze. Wie lang ist die längste Serie von Kopf am Stück?', 'The app is about to toss a fair coin ' + n + ' times. How long will the longest run of heads in a row be?'),
          explain: randomExplain(dist, L('Typisch ist etwa \\(\\log_2 ' + n + ' \\approx ' + tex(Math.log2(n), 1) + '\\) – längere Serien, als die meisten erwarten. Die Verteilung ist hier exakt per Rekursion berechnet.',
            'Typical is about \\(\\log_2 ' + n + ' \\approx ' + tex(Math.log2(n), 1) + '\\) – longer runs than most people expect. The distribution is worked out exactly here by recursion.'))
        };
      }
    }
  ];

  const GENERATORS = []
    .concat(COMPUTE.map((g) => Object.assign({ kind: 'compute' }, g)))
    .concat(PROB.map((g) => Object.assign({ kind: 'prob' }, g)))
    .concat(RANDOM.map((g) => Object.assign({ kind: 'random' }, g)))
    .concat(FACTS.map((f) => ({
      id: 'fact-' + f[0],
      kind: 'fact',
      make: () => ({ scale: 'log', truth: f[3], exact: true, prompt: L(f[1], f[2]), unit: L(f[4], f[5]), explain: () => '' })
    })));

  const BY_ID = {};
  GENERATORS.forEach((g) => { BY_ID[g.id] = g; });

  // The question of a round item, built again from its generator and seed.
  function questionOf(item) {
    const q = BY_ID[item.gen].make(SL.random.createRng(item.seed));
    if (!q.unit) q.unit = '';
    return q;
  }

  // The outcome of a random question is drawn from a second stream, after the answer.
  const outcomeSeed = (seed) => (seed ^ 0x9e3779b9) >>> 0;

  /*
   * A new round: three quantities to compute, three probabilities, two random outcomes and two facts,
   * shuffled, each from a different generator. seen: { factId: times asked } – the least asked facts come first.
   */
  function buildRound(level, rng, seen) {
    const asked = (g) => (isRecord(seen) && Number.isFinite(seen[g.id]) ? seen[g.id] : 0);
    const chosen = [];
    KINDS.forEach((kind) => {
      let pool = rng.shuffle(GENERATORS.filter((g) => g.kind === kind));
      if (kind === 'fact') pool = pool.map((g, i) => ({ g, i })).sort((a, b) => asked(a.g) - asked(b.g) || a.i - b.i).map((x) => x.g);
      pool.slice(0, MIX[kind]).forEach((g) => chosen.push(g));
    });
    return {
      level,
      items: rng.shuffle(chosen).map((g) => ({ gen: g.id, seed: Math.floor(rng.uniform() * 4294967296) >>> 0, lo: null, hi: null, truth: null, hit: null }))
    };
  }

  // ---------- Answers ----------

  /*
   * "8.000" in German or "8,000" in English: the answer parser reads a single such group as a decimal
   * (8), while here it almost always means eight thousand. Returns the group as typed, or null.
   * A leading zero ("0.125"), several groups ("3.628.800") or a mantissa before an exponent ("1.234e5")
   * are not ambiguous.
   */
  function ambiguousGroup(text) {
    const re = SL.lang === 'en' ? /(^|[^\d.,])([1-9]\d{0,2},\d{3})(?![\d.,eE])/ : /(^|[^\d.,])([1-9]\d{0,2}\.\d{3})(?![\d.,eE])/;
    const m = re.exec(typeof text === 'string' ? text : '');
    return m ? m[2] : null;
  }

  function ambiguousText(group) {
    const digits = group.replace(/[.,]/, '');
    return L('„' + group + '“ ist mehrdeutig. Schreib Tausender ohne Punkt (' + digits + ') oder mit Leerzeichen; das Komma trennt Dezimalstellen.',
      '"' + group + '" is ambiguous. Write thousands without a comma (' + digits + ') or with a space; the point separates decimals.');
  }

  /*
   * The two bounds as typed. scale 'prob' wants values from 0 to 1 (a decimal or with a percent sign).
   * Returns { ok: true, lo, hi } or { ok: false, field: 'lo' | 'hi', error }.
   */
  function readBounds(rawLo, rawHi, scale) {
    const read = (raw, field) => {
      const text = typeof raw === 'string' ? raw : '';
      const name = field === 'lo' ? L('Untere Grenze: ', 'Lower bound: ') : L('Obere Grenze: ', 'Upper bound: ');
      const group = ambiguousGroup(text);
      if (group) return { ok: false, field, error: name + ambiguousText(group) };
      const r = SL.expr.evaluate(text);
      if (!r.ok) return { ok: false, field, error: name + r.error };
      if (scale === 'prob') {
        if (!/%/.test(text) && r.value > 1 && r.value <= 100) {
          return { ok: false, field, error: name + L('Gib Wahrscheinlichkeiten als Dezimalzahl (0,25) oder mit Prozentzeichen (25 %) ein.', 'enter probabilities as a decimal (0.25) or with a percent sign (25%).') };
        }
        if (r.value < 0 || r.value > 1) return { ok: false, field, error: name + L('Eine Wahrscheinlichkeit liegt zwischen 0 und 1.', 'a probability lies between 0 and 1.') };
      }
      return { ok: true, value: r.value };
    };
    const lo = read(rawLo, 'lo');
    if (!lo.ok) return lo;
    const hi = read(rawHi, 'hi');
    if (!hi.ok) return hi;
    if (lo.value > hi.value) return { ok: false, field: 'hi', error: L('Die untere Grenze ist größer als die obere.', 'The lower bound is larger than the upper bound.') };
    return { ok: true, lo: lo.value, hi: hi.value };
  }

  const isHit = (lo, hi, truth) => lo <= truth && truth <= hi;

  // Significant digits for the truth shown beside the bounds: six when a bound rounds to the same text as
  // the truth, so an interval that missed by a hair never looks as if it held the truth.
  const truthDigits = (lo, hi, truth) => ([lo, hi].some((b) => short(b) === short(truth)) ? 6 : 4);

  /*
   * How wide an interval was, comparable within its scale: for quantities the factor upper ÷ lower bound
   * (null unless both are positive), for probabilities upper − lower bound, for random outcomes the width
   * relative to the equal-tailed reference interval at the round's level (still stored for older versions of
   * the page; the page now judges a random outcome's interval by its exact probability, chanceFacts). null
   * when it cannot be measured.
   */
  function widthOf(q, lo, hi, level) {
    if (q.scale === 'prob') return hi - lo;
    if (q.scale === 'count') {
      const ref = centralRange(q.dist.values, q.dist.pmf, (1 - level / 100) / 2);
      return ref.hi > ref.lo ? (hi - lo) / (ref.hi - ref.lo) : null;
    }
    return lo > 0 && hi > 0 ? hi / lo : null;
  }

  const roundOff = (x) => (Number.isFinite(x) ? Number(x.toPrecision(4)) : null);

  // ---------- Stored data ----------

  // SL.store.extra('calibration'):
  //   level:  the confidence chosen for the next round (50, 80 or 90)
  //   round:  the round in progress, { day, level, items: [{ gen, seed, lo, hi, truth, hit }] }; gen and seed build
  //           the question again after a reload; lo, hi, truth and hit stay null until it is answered
  //   rounds: finished rounds, oldest first, [{ day, level, items: [{ g, k, h, w, m?, c? }] }]: generator, kind, 1 for a hit,
  //           the width (widthOf); for a random outcome also m, the exact probability that the interval held it, and c,
  //           the most a fitting interval holds (chanceFacts' allow; both missing in entries from before). The last KEEP rounds
  //           are kept one by one
  //   older:  rounds dropped from that list, as counts per level: { '90': { n, hits, kinds: { compute: [n, hits], … },
  //           chance?: [questions, sum of their chanceTarget] } } – chance for the random outcomes that had m and c
  //   facts:  how often each fact was asked, { 'fact-everest': 2, … }

  const stored = () => SL.store.extra(KEY);

  // For writing: creates the object on first use and repairs a damaged one.
  function data() {
    const d = SL.store.extra(KEY, () => ({ level: 90, round: null, rounds: [], older: {}, facts: {} }));
    if (!Array.isArray(d.rounds)) d.rounds = [];
    if (!isRecord(d.older)) d.older = {};
    if (!isRecord(d.facts)) d.facts = {};
    return d;
  }

  const levelOf = (d) => (d && LEVELS.includes(d.level) ? d.level : 90);

  const answered = (it) => it.hit === true || it.hit === false;

  // The stored round if it can be continued: every question still exists and at least one is open.
  function openRound(d) {
    const r = d && d.round;
    if (!isRecord(r) || !LEVELS.includes(r.level) || !Array.isArray(r.items) || r.items.length !== ROUND_SIZE) return null;
    const sound = r.items.every((it) => isRecord(it) && typeof it.gen === 'string' && own(BY_ID, it.gen) && Number.isFinite(it.seed) &&
      (it.hit === null || (answered(it) && Number.isFinite(it.lo) && Number.isFinite(it.hi) && Number.isFinite(it.truth))));
    return sound && r.items.some((it) => it.hit === null) ? r : null;
  }

  // The chance questions folded into a level's counts, [questions, sum of their chanceTarget], or null.
  function olderChance(old) {
    const ch = isRecord(old) ? old.chance : null;
    return Array.isArray(ch) && count(ch[0]) === ch[0] && ch[0] > 0 && Number.isFinite(ch[1]) && ch[1] >= 0 && ch[1] <= ch[0] ? ch : null;
  }

  // Adds a round dropped from the list to the counts of its level.
  function fold(d, entry) {
    if (!isRecord(entry) || !LEVELS.includes(entry.level) || !Array.isArray(entry.items)) return;
    const key = String(entry.level);
    const old = isRecord(d.older[key]) ? d.older[key] : { n: 0, hits: 0, kinds: {} };
    old.n = count(old.n);
    old.hits = count(old.hits);
    if (!isRecord(old.kinds)) old.kinds = {};
    entry.items.forEach((it) => {
      if (!isRecord(it) || !KINDS.includes(it.k) || (it.h !== 0 && it.h !== 1)) return;
      old.n += 1;
      old.hits += it.h;
      const pair = Array.isArray(old.kinds[it.k]) ? old.kinds[it.k] : [0, 0];
      old.kinds[it.k] = [count(pair[0]) + 1, count(pair[1]) + it.h];
      const target = it.k === 'random' ? chanceTarget(it.m, it.c, entry.level / 100) : null;
      if (target !== null) {
        const ch = olderChance(old) || [0, 0];
        old.chance = [ch[0] + 1, ch[1] + target];
      }
    });
    d.older[key] = old;
  }

  // Enters the answered questions of a round into the history (nothing if none was answered).
  function recordRound(d, round, day) {
    const done = round.items.filter(answered);
    if (!done.length) return null;
    const entry = {
      day,
      level: round.level,
      items: done.map((it) => {
        const q = questionOf(it);
        const out = { g: it.gen, k: BY_ID[it.gen].kind, h: it.hit ? 1 : 0, w: roundOff(widthOf(q, it.lo, it.hi, round.level)) };
        if (q.dist) {
          const f = chanceFacts(q.dist, it.lo, it.hi, round.level);
          out.m = roundOff(f.mass);
          out.c = roundOff(f.allow);
        }
        return out;
      })
    };
    d.rounds.push(entry);
    while (d.rounds.length > KEEP) fold(d, d.rounds.shift());
    return entry;
  }

  // Starts a round; a round still open is closed first, its answers kept.
  function startRound(level, day, rng) {
    const d = data();
    const open = openRound(d);
    if (open) recordRound(d, open, typeof open.day === 'string' ? open.day : day);
    const round = buildRound(level, rng || SL.random.createRng(), d.facts);
    round.day = day;
    d.round = round;
    d.level = level;
    SL.store.save();
    return round;
  }

  /*
   * Answers question `index` of the stored round. Returns { q, truth, hit, entry } – entry is the finished
   * round once this was its last open question – or null if the question was answered before.
   */
  function answerItem(round, index, lo, hi, day) {
    const item = round && round.items[index];
    if (!item || item.hit !== null) return null;
    const d = data();
    const q = questionOf(item);
    const truth = q.dist ? q.simulate(SL.random.createRng(outcomeSeed(item.seed))) : q.truth;
    item.lo = lo;
    item.hi = hi;
    item.truth = truth;
    item.hit = isHit(lo, hi, truth);
    if (BY_ID[item.gen].kind === 'fact') d.facts[item.gen] = count(d.facts[item.gen]) + 1;
    let entry = null;
    if (round.items.every(answered)) {
      entry = recordRound(d, round, day);
      if (d.round === round) d.round = null;
    }
    SL.store.save();
    if (entry) SL.store.logActivity();
    return { q, truth, hit: item.hit, entry };
  }

  /*
   * Everything at one confidence level, oldest first: { level, rounds, n, hits, kinds, path, start, extra, chances, olderExtra }.
   * kinds: { compute: { n, hits, widths }, …, random: { …, masses } }; path: [[questions so far, hit rate so far], …]
   * for the rounds kept one by one; start: the questions counted only in the totals. Chance questions with a
   * known probability: extra, their hit chances for judgeHits ([{ n, p }]); chances, the hit chance of every kept
   * question in the order of path (p for the others); olderExtra, the part of extra in the counts (or null);
   * masses, [[m, c], …] of the kept ones (see chanceTarget). Damaged entries are passed over.
   */
  function aggregate(d, level) {
    const p = level / 100;
    const out = { level, rounds: 0, n: 0, hits: 0, kinds: {}, path: [], start: 0, extra: [], chances: [], olderExtra: null };
    KINDS.forEach((k) => { out.kinds[k] = { n: 0, hits: 0, widths: [] }; });
    out.kinds.random.masses = [];
    if (!d) return out;
    const old = isRecord(d.older) && isRecord(d.older[String(level)]) ? d.older[String(level)] : null;
    if (old) {
      out.n = count(old.n);
      out.hits = Math.min(count(old.hits), out.n);
      out.start = out.n;
      if (isRecord(old.kinds)) {
        KINDS.forEach((k) => {
          const pair = old.kinds[k];
          if (Array.isArray(pair)) {
            out.kinds[k].n = count(pair[0]);
            out.kinds[k].hits = Math.min(count(pair[1]), out.kinds[k].n);
          }
        });
      }
      // Folded chance questions: one binomial with their mean hit chance – the same mean as their exact sum
      // of Bernoullis and a little more spread, so the range errs on the generous side.
      const ch = olderChance(old);
      if (ch && ch[0] <= out.n) {
        out.olderExtra = { n: ch[0], p: Math.min(1, Math.max(p, ch[1] / ch[0])) };
        out.extra.push(out.olderExtra);
      }
    }
    (Array.isArray(d.rounds) ? d.rounds : []).forEach((entry) => {
      if (!isRecord(entry) || entry.level !== level || !Array.isArray(entry.items)) return;
      let any = false;
      entry.items.forEach((it) => {
        if (!isRecord(it) || !KINDS.includes(it.k) || (it.h !== 0 && it.h !== 1)) return;
        any = true;
        out.n += 1;
        out.hits += it.h;
        out.kinds[it.k].n += 1;
        out.kinds[it.k].hits += it.h;
        if (Number.isFinite(it.w) && it.w >= 0) out.kinds[it.k].widths.push(it.w);
        const target = it.k === 'random' ? chanceTarget(it.m, it.c, p) : null;
        if (target !== null) {
          out.kinds.random.masses.push([it.m, it.c]);
          out.extra.push({ n: 1, p: target });
        }
        out.chances.push(target === null ? p : target);
        out.path.push([out.n, out.hits / out.n]);
      });
      if (any) out.rounds += 1;
    });
    return out;
  }

  /*
   * The band of the hit-rate chart: for each number of questions x in xs (ascending, each above agg.start), the
   * hit rates [x, lo / x, hi / x] a well-calibrated player stays within with at least 90 % – the distribution
   * of the first x questions, built up question by question, since chance questions have hit chances of their own.
   */
  function funnelBand(agg, xs) {
    const p = agg.level / 100;
    if (!agg.extra.length) return xs.map((x) => { const r = plausibleRange(x, p); return [x, r.lo / x, r.hi / x]; });
    const first = sumOfBinomials(hitParts(agg.start, p, agg.olderExtra ? [agg.olderExtra] : []));
    const start = first.values[0];
    let pmf = first.pmf;
    let done = agg.start;
    return xs.map((x) => {
      while (done < x && done - agg.start < agg.chances.length) {
        const e = agg.chances[done - agg.start];
        const next = new Array(pmf.length + 1).fill(0);
        for (let k = 0; k < pmf.length; k += 1) {
          next[k] += pmf[k] * (1 - e);
          next[k + 1] += pmf[k] * e;
        }
        pmf = next;
        done += 1;
      }
      const r = centralRange(pmf.map((_, i) => start + i), pmf, TAIL);
      return [x, r.lo / x, r.hi / x];
    });
  }

  /*
   * The chance questions over all kept rounds, judged by the exact probability of the intervals (masses as in
   * aggregate), so luck plays no part: { n, median, refMedian, verdict } – 'narrow' when the typical interval
   * held clearly less than the target (more than 10 points below), 'wide' when it missed less than half as
   * often as a fitting interval (refMedian: the typical c of chanceTarget); null with fewer than four questions
   * or in between. Intervals that reach the target are never 'narrow', and fitting ones – the equal-tailed
   * reference, the narrowest – never 'wide'.
   */
  function judgeChance(masses, level) {
    const p = level / 100;
    if (!Array.isArray(masses) || masses.length < 4) return null;
    const med = median(masses.map((x) => x[0]));
    const ref = median(masses.map((x) => Math.max(p, x[1])));
    const verdict = med < p - 0.1 ? 'narrow' : 1 - med < (1 - ref) / 2 ? 'wide' : null;
    return { n: masses.length, median: med, refMedian: ref, verdict };
  }

  // The first question the hit-rate chart shows (aggregate's agg), or null when the kept rounds give it
  // fewer than two points: the questions before it live on only as counts, or are too few to say anything.
  function funnelStart(agg) {
    const first = Math.max(agg.start + 1, ROUND_SIZE);
    return agg.n > first && agg.path.filter((pt) => pt[0] >= first).length >= 2 ? first : null;
  }

  function median(xs) {
    return xs.length ? SL.stats.median(xs) : NaN;
  }

  function statusText() {
    const d = stored();
    if (!d) return null;
    const open = openRound(d);
    if (open) {
      const done = open.items.filter(answered).length;
      return L('Runde offen: ' + done + '/' + open.items.length, 'Round open: ' + done + '/' + open.items.length);
    }
    // The chosen level; if nothing was played there yet, the level with the most answers.
    let agg = aggregate(d, levelOf(d));
    if (!agg.n) agg = LEVELS.map((p) => aggregate(d, p)).reduce((best, a) => (a.n > best.n ? a : best), agg);
    const level = agg.level;
    return agg.n ? L(pct(agg.hits / agg.n, 0) + ' Treffer bei ' + level + ' %', pct(agg.hits / agg.n, 0) + ' hits at ' + level + '%') : null;
  }

  // Positions 0…100 on a line through all the values: logarithmic when they are positive and spread over more than a factor of 4.
  function lineScale(values, allowLog) {
    const xs = values.filter(Number.isFinite);
    const lo = Math.min.apply(null, xs);
    const hi = Math.max.apply(null, xs);
    const log = !!allowLog && lo > 0 && hi / lo > 4;
    const f = log ? Math.log : (x) => x;
    let a = f(lo);
    let b = f(hi);
    if (b - a < 1e-12 * Math.max(1, Math.abs(a))) {
      const pad = log ? 0.1 : Math.max(Math.abs(a) * 0.1, 1);
      a -= pad;
      b += pad;
    }
    const pad = (b - a) * 0.08;
    a -= pad;
    b += pad;
    return { log, pos: (x) => Math.min(100, Math.max(0, 100 * (f(x) - a) / (b - a))) };
  }

  // ---------- Texts ----------

  const TITLE = L('Kalibrierung', 'Calibration');
  const percent = (p) => pct(p / 100, 0);
  // A probability in the text; a tiny or a near-certain one is not rounded to 0 % or 100 %.
  function chance(p, digits) {
    if (p < 0.001) return L('unter ', 'below ') + pct(0.001, 1);
    if (p > 0.999) return L('über ', 'above ') + pct(0.999, 1);
    const shown = Math.round(p * 100 * Math.pow(10, digits)) / Math.pow(10, digits);
    return pct(p, shown <= 0 || shown >= 100 ? 1 : digits);
  }
  // "is only 1.1%" / "is less than 0.1%" (English) – German says "nur mit Wahrscheinlichkeit …" either way.
  const onlyChance = (p) => (p < 0.001 ? L('unter ', 'less than ') + pct(0.001, 1) : L('', 'only ') + chance(p, 1));
  // A hit count at the edge of a tail, for "… has a well-calibrated player only with probability …".
  function hitsDe(k, n, below) {
    if (below) return k === 0 ? 'keinen einzigen Treffer' : 'höchstens ' + k + ' Treffer';
    return k === n ? 'lauter Treffer' : 'mindestens ' + k + ' Treffer';
  }
  function hitsEn(k, n, below) {
    if (below) return k === 0 ? 'missing every time' : 'at most ' + k + (k === 1 ? ' hit' : ' hits');
    return k === n ? 'hitting every time' : 'at least ' + k + ' hits';
  }
  // German dative ("mit 90-%-Intervallen") and nominative ("90-%-Intervalle").
  const intervalsName = (p) => L(p + '-%-Intervallen', p + '% intervals');
  const intervalsNom = (p) => L(p + '-%-Intervalle', p + '% intervals');
  // "Ein 80-%-Intervall", "An 80% interval".
  const anInterval = (p) => L('Ein ' + p + '-%-Intervall', (p === 80 ? 'An ' : 'A ') + p + '% interval');
  const span = (lo, hi) => (lo === hi ? String(lo) : L(lo + ' bis ' + hi, lo + ' to ' + hi));

  const KIND_LABEL = {
    compute: () => L('Rechnen', 'Calculation'),
    prob: () => L('Wahrscheinlichkeit', 'Probability'),
    random: () => L('Zufall', 'Chance outcome'),
    fact: () => L('Wissen', 'Fact')
  };

  const LEAD = L('Wie sicher bist du dir wirklich? Zu jeder Frage gibst du eine untere und eine obere Grenze an, zwischen denen die Wahrheit mit der gewählten Wahrscheinlichkeit liegt. Die meisten Menschen wählen ihre Intervalle zu eng: Von ihren 90-%-Intervallen enthalten deutlich weniger als neun von zehn die Wahrheit. Hier lernst du, das auszugleichen – ohne ins andere Extrem zu fallen, denn ein Intervall, das immer trifft, ist zu breit und sagt wenig.',
    'How sure are you really? For each question you give a lower and an upper bound that should contain the truth with the chosen probability. Most people make their intervals too narrow: far fewer than nine in ten of their 90% intervals contain the truth. Here you learn to correct for that – without swinging to the other extreme, because an interval that always hits is too wide and says little.');

  // What a round's or all rounds' hit count says, honestly (j: judgeHits). scope: 'round' or 'all'.
  function verdictHtml(j, scope) {
    const P = Math.round(j.p * 100);
    const range = span(j.lo, j.hi);
    // Where a well-calibrated player lands, said in every verdict, so "this range" below always has a referent.
    const usual = L('Ein gut kalibrierter Spieler erzielt bei ' + j.n + ' Fragen mit ' + intervalsName(P) + ' ' + range + ' Treffer, und zwar mit Wahrscheinlichkeit ' + pct(j.cover, 1),
      'With ' + j.n + ' questions and ' + intervalsName(P) + ', a well-calibrated player gets ' + range + ' hits with probability ' + pct(j.cover, 1));
    const below = j.verdict === 'narrow';
    const rare = L('; ' + hitsDe(j.hits, j.n, below) + ' hat er nur mit Wahrscheinlichkeit ' + onlyChance(j.tail) + '.',
      '; the chance of ' + hitsEn(j.hits, j.n, below) + ' is ' + onlyChance(j.tail) + ' for such a player.');
    // One round far off can still be bad luck; only the long run settles it.
    const luck = scope === 'round' ? ' ' + L('Eine einzelne Runde kann auch Pech sein; ob es sich wiederholt, zeigt das Bild über alle Runden.', 'A single round can also be bad luck; whether it repeats shows in the picture across all rounds.') : '';
    let html;
    if (j.verdict === 'narrow') {
      html = '<strong>' + L('Zu wenige Treffer: deine Intervalle waren zu eng.', 'Too few hits: your intervals were too narrow.') + '</strong> ' + usual + rare + ' ' +
        L('Das spricht für Überkonfidenz: Mach deine Intervalle breiter – so breit, dass etwa ' + (100 - P) + ' von 100 danebenliegen, nicht so breit, dass sie immer treffen.',
          'That points to overconfidence: make your intervals wider – wide enough that about ' + (100 - P) + ' in 100 miss, not so wide that they always hit.') + luck;
    } else if (j.verdict === 'wide') {
      html = '<strong>' + L('Mehr Treffer als erwartet: deine Intervalle waren zu breit.', 'More hits than expected: your intervals were too wide.') + '</strong> ' + usual + rare + ' ' +
        L(anInterval(P) + ' darf in etwa ' + (100 - P) + ' von 100 Fällen danebenliegen. Mach deine Intervalle enger, aber übertreib es nicht.',
          anInterval(P) + ' may miss in about ' + (100 - P) + ' cases out of 100. Make your intervals narrower, but do not overdo it.') + luck;
    } else {
      html = '<strong>' + L('Das passt zu guter Kalibrierung.', 'That is consistent with good calibration.') + '</strong> ' + usual + '.';
      // What a result in the range cannot rule out: a clearly overconfident player, and (if the range reaches n) one who always hits.
      const q = pct(j.weaker, 0);
      const always = j.hi === j.n;
      if (j.power < 0.8) {
        html += ' ' + L((scope === 'round' ? 'Mehr kann eine Runde nicht zeigen' : 'Mehr können ' + j.n + ' Fragen noch nicht zeigen') + ': Auch wer in Wahrheit nur in ' + q + ' der Fälle trifft, landet mit Wahrscheinlichkeit ' + chance(j.inRange, 0) + ' in diesem Bereich' + (always ? ', und wer mit zu breiten Intervallen immer trifft, sowieso.' : '.'),
          (scope === 'round' ? 'One round cannot show more' : j.n + ' questions cannot show more yet') + ': even a player whose intervals really hit only ' + q + ' of the time lands in this range with probability ' + chance(j.inRange, 0) + (always ? ', and one whose intervals are so wide that they always hit lands there for sure.' : '.'));
      } else if (scope === 'all') {
        html += ' ' + L(j.n + ' Fragen sind schon aussagekräftig: Ein Spieler, dessen Intervalle in Wahrheit nur in ' + q + ' der Fälle treffen, fiele mit Wahrscheinlichkeit ' + chance(j.power, 0) + ' auf.',
          j.n + ' questions already say a lot: a player whose intervals really hit only ' + q + ' of the time would show up with probability ' + chance(j.power, 0) + '.');
      }
    }
    if (scope === 'all') {
      html += ' ' + L('Deine wahre Trefferquote liegt mit 95 % Sicherheit zwischen ' + pct(j.ci[0], 0) + ' und ' + pct(j.ci[1], 0) + '.',
        'With 95% confidence your true hit rate lies between ' + pct(j.ci[0], 0) + ' and ' + pct(j.ci[1], 0) + '.');
    }
    return html;
  }

  const verdictShort = (v) => (v === 'narrow' ? L('zu eng', 'too narrow') : v === 'wide' ? L('zu breit', 'too wide') : L('passt', 'consistent'));

  // The typical width of a kind's intervals as text, or '–'. For random outcomes widths are the masses
  // ([[m, c], …], see aggregate): the typical exact probability that the interval held the outcome.
  function widthText(kind, widths) {
    if (kind === 'random') {
      const held = median((widths || []).map((x) => x[0]));
      return Number.isFinite(held) ? L('hält das Ergebnis mit ' + pct(held, 0), 'holds the outcome with ' + pct(held, 0)) : '–';
    }
    const m = median(widths);
    if (!Number.isFinite(m)) return '–';
    // Two decimals near 1, so a factor of 1.04 does not read as "factor 1".
    const factor = m >= 1e4 ? short(m) : num(m, m < 2 ? 2 : m < 10 ? 1 : 0);
    if (kind === 'prob') {
      // One decimal below one point, so a narrow interval does not read as "0 percentage points".
      const points = num(100 * m, 100 * m < 1 ? 1 : 0);
      return points + (points === '1' ? L(' Prozentpunkt', ' percentage point') : L(' Prozentpunkte', ' percentage points'));
    }
    return L('Faktor ', 'factor ') + factor;
  }

  const WIDTH_NOTE = L('Breite (Median): bei Rechen- und Wissensfragen obere ÷ untere Grenze, bei Wahrscheinlichkeiten obere − untere Grenze, bei Zufallsergebnissen die genaue Wahrscheinlichkeit, mit der dein Intervall das Ergebnis enthielt.',
    'Width (median): for calculations and facts upper ÷ lower bound, for probabilities upper − lower bound, for chance outcomes the exact probability that your interval held the outcome.');

  // What the chance questions say over all rounds (j: judgeChance), or null when they say nothing clear.
  function chanceHtml(j, level) {
    if (!j || !j.verdict) return null;
    const held = pct(j.median, 0);
    const lead = L('Bei den Zufallsfragen kennt die App die genaue Wahrscheinlichkeit, mit der dein Intervall das Ergebnis enthält: typischerweise (Median über ' + j.n + ' Fragen) ' + held + '.',
      'In the chance questions the app knows the exact probability that your interval holds the outcome: typically (median over ' + j.n + ' questions) ' + held + '.');
    return lead + ' ' + (j.verdict === 'narrow'
      ? L('Das ist deutlich weniger als die ' + level + ' %, die es halten soll – ein Zeichen für Überkonfidenz, unabhängig vom Glück der Treffer.',
        'That is clearly less than the ' + level + '% it should hold – a sign of overconfidence that does not depend on lucky hits.')
      : L('Damit lagen sie weniger als halb so oft daneben wie ein passendes Intervall, das hier höchstens ' + pct(j.refMedian, 0) + ' hält: Schmalere Intervalle hätten gereicht.',
        'So they missed less than half as often as a fitting interval, which holds at most ' + pct(j.refMedian, 0) + ' here: narrower intervals would have done.'));
  }

  // ---------- Page ----------

  const stat = (value, label) => h('div', { class: 'calib-stat' }, h('strong', { html: String(value) }), h('span', null, label));

  function render(el, id) {
    if (id !== undefined) return false;
    const today = () => SL.store.dayKey();
    const page = h('div', { class: 'calib-page' });
    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: 'Training', href: '#/training' }, { label: TITLE }]));
    el.appendChild(page);
    let after = [];

    function show(nodes) {
      clear(page);
      nodes.forEach((node) => { if (node) page.appendChild(node); });
      after.forEach((fn) => fn());
      after = [];
      typeset(page);
      window.scrollTo(0, 0);
    }

    // What the tutor sees of the overview and of a finished round: nothing left to protect.
    function focusOverview(title, lines, reference) {
      SL.tutor.setFocus({
        id: 'calibration:overview',
        label: TITLE,
        alive: () => page.isConnected,
        snapshot: () => SL.tutor.activityContext({
          mode: 'calibration',
          where: 'Training › Calibration',
          title,
          description: 'Calibration trainer. In rounds of ten questions the learner gives a lower and an upper bound that should contain the true value with a chosen confidence (50, 80 or 90%). Kinds: quantities to estimate, probabilities from the course, random outcomes simulated after the answer, stable facts. Judged by the hit rate over many questions against the range a well-calibrated player would reach.',
          state: lines,
          unlocked: true,
          reference
        })
      });
    }

    // ----- Long run: every round at one level, honestly judged -----

    // afterRound: shown below a finished round, whose own verdict is already on the page.
    function longRun(level, afterRound) {
      const d = stored();
      const box = h('section', { class: 'calib-section' }, h('h2', null, L('Über alle Runden', 'Across all rounds')));
      const all = LEVELS.map((p) => aggregate(d, p)).filter((a) => a.n > 0);
      if (!all.length) {
        box.appendChild(h('p', { class: 'muted' }, L('Hier erscheint dein Bild über viele Runden, sobald du die erste Runde gespielt hast.', 'Your picture across many rounds appears here once you have played the first round.')));
        return box;
      }
      const agg = aggregate(d, level);
      if (!agg.n) {
        box.appendChild(h('p', { class: 'muted' }, L('Mit ' + intervalsName(level) + ' hast du noch nicht gespielt.', 'You have not played with ' + intervalsName(level) + ' yet.')));
      } else if (afterRound && agg.rounds <= 1 && !agg.start) {
        box.appendChild(h('p', { class: 'muted' }, L('Das war deine erste Runde mit ' + intervalsName(level) + '. Ab der nächsten wächst hier dein Bild über alle Runden – erst damit wird sichtbar, wo du wirklich stehst.',
          'That was your first round with ' + intervalsName(level) + '. From the next one on, your picture across all rounds grows here – only that shows where you really stand.')));
      } else {
        const j = judgeHits(agg.hits, agg.n, level / 100, agg.extra);
        box.appendChild(h('div', { class: 'calib-stats' },
          stat(agg.hits + '/' + agg.n, L('Treffer bei ' + intervalsName(level), 'hits with ' + intervalsName(level))),
          stat(pct(agg.hits / agg.n, 0), L('Trefferquote, Ziel ', 'hit rate, target ') + percent(level)),
          stat(pct(j.lo / j.n, 0) + '–' + pct(j.hi / j.n, 0), L('Bereich eines gut kalibrierten Spielers', 'range of a well-calibrated player'))));
        box.appendChild(callout(j.verdict === 'fits' ? 'info' : 'warn', verdictHtml(j, 'all')));
        if (agg.n >= 2 * ROUND_SIZE && funnelStart(agg) !== null) {
          const chart = h('div', { class: 'chart-wrap calib-chart' });
          box.appendChild(h('p', { class: 'chart-title' }, L('Deine Trefferquote über alle Fragen', 'Your hit rate over all questions')));
          box.appendChild(chart);
          box.appendChild(SL.ui.legend([
            { cls: 'c-emp is-line', label: L('deine Trefferquote bis hierher', 'your hit rate so far') },
            { cls: 'calib-swatch is-band', label: L('hier landet ein gut kalibrierter Spieler mit mindestens 90 % Wahrscheinlichkeit', 'where a well-calibrated player lands with at least 90% probability') },
            { cls: 'c-theory is-line', label: L('Ziel ', 'target ') + percent(level) }]));
          after.push(() => drawFunnel(chart, agg));
        }
        const rows = KINDS.filter((k) => agg.kinds[k].n > 0).map((k) => [KIND_LABEL[k](), agg.kinds[k].hits + '/' + agg.kinds[k].n + ' (' + pct(agg.kinds[k].hits / agg.kinds[k].n, 0) + ')', widthText(k, k === 'random' ? agg.kinds.random.masses : agg.kinds[k].widths)]);
        box.appendChild(h('h3', null, L('Nach Art der Frage', 'By kind of question')));
        box.appendChild(h('div', { class: 'table-scroll calib-table' }, SL.ui.statTable([L('Art', 'Kind'), L('Treffer', 'Hits'), L('typische Breite', 'typical width')], rows)));
        const chance = chanceHtml(judgeChance(agg.kinds.random.masses, level), level);
        if (chance) box.appendChild(h('p', { class: 'small', html: chance }));
        box.appendChild(h('p', { class: 'muted small' }, WIDTH_NOTE));
      }
      if (all.length > 1 || !agg.n) {
        box.appendChild(h('h3', null, L('Alle Sicherheitsstufen', 'Every confidence level')));
        box.appendChild(h('div', { class: 'table-scroll calib-table' }, SL.ui.statTable(
          [L('Sicherheit', 'Confidence'), L('Treffer', 'Hits'), L('wahre Quote (95 %)', 'true rate (95%)'), L('Urteil', 'Verdict')],
          all.map((a) => {
            const j = judgeHits(a.hits, a.n, a.level / 100, a.extra);
            return [percent(a.level), a.hits + '/' + a.n, pct(j.ci[0], 0) + '–' + pct(j.ci[1], 0), verdictShort(j.verdict)];
          }))));
        if (all.length > 1) {
          const pooled = judgePooled(all.map((a) => ({ n: a.n, hits: a.hits, p: a.level / 100, extra: a.extra })));
          box.appendChild(callout(pooled.verdict === 'fits' ? 'info' : 'warn', pooledHtml(pooled)));
        }
      }
      return box;
    }

    // All levels together: a player who switches levels still gets one verdict from every question.
    function pooledHtml(j) {
      let verdict;
      if (j.verdict === 'narrow') {
        verdict = L(' So wenige hat er nur mit Wahrscheinlichkeit ' + onlyChance(j.tail) + ': Zusammen genommen sind deine Intervalle zu eng.',
          ' The chance of so few is ' + onlyChance(j.tail) + ' for such a player: taken together, your intervals are too narrow.');
      } else if (j.verdict === 'wide') {
        verdict = L(' So viele hat er nur mit Wahrscheinlichkeit ' + onlyChance(j.tail) + ': Zusammen genommen sind deine Intervalle zu breit.',
          ' The chance of so many is ' + onlyChance(j.tail) + ' for such a player: taken together, your intervals are too wide.');
      } else {
        verdict = L(' Das passt zu guter Kalibrierung.', ' That is consistent with good calibration.');
      }
      return '<strong>' + L('Alle Stufen zusammen: ' + j.hits + ' Treffer bei ' + j.n + ' Fragen.', 'All levels together: ' + j.hits + ' hits out of ' + j.n + ' questions.') + '</strong>' +
        L(' Ein gut kalibrierter Spieler käme mit denselben Fragen auf ' + span(j.lo, j.hi) + ' Treffer (mit Wahrscheinlichkeit ' + pct(j.cover, 1) + '), im Mittel auf ' + num(j.expected, 1) + '.',
          ' With the same questions, a well-calibrated player would get ' + span(j.lo, j.hi) + ' hits (with probability ' + pct(j.cover, 1) + '), ' + num(j.expected, 1) + ' on average.') + verdict;
    }

    // The hit rate so far against the funnel in which a well-calibrated player stays.
    function drawFunnel(container, agg) {
      const p = agg.level / 100;
      const first = funnelStart(agg);
      if (first === null) return;
      const path = agg.path.filter((pt) => pt[0] >= first);
      const xs = [];
      for (let k = 0; k <= 48; k += 1) {
        const x = Math.round(first + (agg.n - first) * k / 48);
        if (!xs.includes(x)) xs.push(x);
      }
      const band = funnelBand(agg, xs);
      const lowest = Math.min(Math.min.apply(null, band.map((b) => b[1])), Math.min.apply(null, path.map((pt) => pt[1])));
      const y0 = Math.max(0, Math.floor(lowest * 10 - 0.5) / 10);
      const chart = SL.Chart(container, {
        x: [first, agg.n],
        y: [y0, 1],
        height: 220,
        integerX: true,
        xLabel: L('beantwortete Fragen', 'questions answered'),
        yFormat: (v) => pct(v, 0),
        title: L('Trefferquote über alle Fragen', 'Hit rate over all questions')
      });
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('class', 'calib-band');
      poly.setAttribute('points', band.map((b) => chart.px(b[0]).toFixed(1) + ',' + chart.py(b[2]).toFixed(1))
        .concat(band.slice().reverse().map((b) => chart.px(b[0]).toFixed(1) + ',' + chart.py(b[1]).toFixed(1))).join(' '));
      const plot = chart.svg.querySelector('g[clip-path]');
      if (plot) plot.insertBefore(poly, plot.firstChild);
      chart.hline(p, { cls: 'c-theory' });
      chart.line(path, { cls: 'c-emp' });
      chart.dots([path[path.length - 1]], { cls: 'c-emp' });
    }

    // ----- Start: the level, the rules and the picture so far -----

    function drawStart() {
      const d = stored();
      let level = levelOf(d);
      const open = d ? openRound(d) : null;
      const longSlot = h('div');
      const fillLong = () => {
        clear(longSlot);
        longSlot.appendChild(longRun(level));
        after.forEach((fn) => fn());
        after = [];
        typeset(longSlot);
      };
      const choice = SL.ui.segmented({
        label: L('Sicherheit deiner Intervalle', 'Confidence of your intervals'),
        value: level,
        options: LEVELS.map((p) => ({ value: p, label: percent(p) })),
        onChange: (p) => {
          level = p;
          data().level = p;
          SL.store.save();
          startBtn.textContent = L('Runde mit ' + intervalsName(p) + ' starten', 'Start a round with ' + intervalsName(p));
          fillLong();
        }
      });
      const startBtn = button(L('Runde mit ' + intervalsName(level) + ' starten', 'Start a round with ' + intervalsName(level)), () => {
        const round = startRound(level, today());
        drawQuestion(round, 0);
      }, open ? 'btn-ghost' : 'btn-primary');
      const actions = h('div', { class: 'actions' },
        open ? button(L('Runde fortsetzen', 'Continue the round'), () => drawQuestion(open, open.items.findIndex((it) => it.hit === null)), 'btn-primary') : null,
        startBtn);
      const status = open
        ? callout('info', L('<strong>Du hast eine Runde mit ' + intervalsName(open.level) + ' angefangen:</strong> ' + open.items.filter(answered).length + ' von ' + open.items.length + ' Fragen sind beantwortet. Eine neue Runde schließt sie ab; deine Antworten bleiben gezählt.',
          '<strong>You started a round with ' + intervalsName(open.level) + ':</strong> ' + open.items.filter(answered).length + ' of ' + open.items.length + ' questions are answered. A new round closes it; your answers stay counted.'))
        : null;
      const rules = h('section', { class: 'calib-section' },
        h('h2', null, L('So funktioniert es', 'How it works')),
        h('ul', { class: 'calib-rules' },
          h('li', null, h('strong', null, L('Ein Treffer: ', 'A hit: ')), L('Die Wahrheit liegt zwischen deinen Grenzen, die Grenzen eingeschlossen.', 'the truth lies between your bounds, the bounds included.')),
          h('li', null, h('strong', null, L('Danebenliegen gehört dazu: ', 'Missing is part of it: ')), L('Von 90-%-Intervallen soll etwa jedes zehnte danebenliegen, von 50-%-Intervallen jedes zweite. Liegst du nie daneben, sind deine Intervalle zu breit.', 'about one in ten 90% intervals should miss, and one in two 50% intervals. If you never miss, your intervals are too wide.')),
          h('li', null, h('strong', null, L('Vier Arten von Fragen: ', 'Four kinds of question: ')), L('Größen, die man ausrechnen kann; Wahrscheinlichkeiten aus dem Kurs; Zufallsergebnisse, die die App erst nach deiner Antwort auswürfelt; feste Werte aus Physik, Astronomie und Geografie. Rechne im Kopf, ohne Taschenrechner – es geht um dein Gefühl für die eigene Unsicherheit.', 'quantities you can work out; probabilities from the course; chance outcomes that the app draws only after you answer; fixed values from physics, astronomy and geography. Work in your head, without a calculator – the point is your sense of your own uncertainty.')),
          h('li', null, h('strong', null, L('Zufallsfragen: ', 'Chance questions: ')), L('Hier kennt die App die Verteilung genau und sagt dir nach jeder Frage, mit welcher Wahrscheinlichkeit dein Intervall das Ergebnis enthielt. Weil die Ergebnisse ganze Zahlen sind, enthält ein passendes Intervall oft etwas mehr als das Ziel; die Auswertung deiner Treffer rechnet mit genau dieser Wahrscheinlichkeit.', 'here the app knows the distribution exactly and tells you after each question how likely your interval was to hold the outcome. Because the outcomes are whole numbers, a fitting interval often holds a little more than the target; the judgement of your hits counts with exactly that probability.')),
          h('li', null, h('strong', null, L('Zehn Fragen sagen wenig: ', 'Ten questions say little: ')), L('Die Auswertung zeigt, welche Trefferzahlen auch ein gut kalibrierter Spieler erzielt. Ein klares Bild ergeben erst viele Runden zusammen.', 'the summary shows which hit counts a well-calibrated player also gets. A clear picture only comes from many rounds together.')),
          h('li', null, h('strong', null, L('Wozu im Market Making: ', 'Why it matters in market making: ')), L('Wer seine Unsicherheit unterschätzt, stellt zu enge Kurse und wird von besser informierten Händlern ausgenutzt. Wer sie überschätzt, stellt so breite Kurse, dass niemand mit ihm handelt.', 'underrate your uncertainty and you quote too tightly and get picked off by better-informed traders; overrate it and your quotes are so wide that nobody trades with you.'))));
      show([
        h('header', { class: 'page-head' },
          h('p', { class: 'eyebrow' }, 'Training'),
          h('h1', null, TITLE),
          h('p', { class: 'lead' }, LEAD)),
        status,
        h('div', { class: 'calib-choice' }, choice.el),
        actions,
        longSlot,
        rules]);
      fillLong();
      const agg = aggregate(d, level);
      focusOverview('Overview', agg.n
        ? ['Confidence level chosen: ' + level + '%', 'Hits so far at this level: ' + agg.hits + ' of ' + agg.n + ' (' + agg.rounds + ' rounds)']
        : ['Confidence level chosen: ' + level + '%', 'No round played at this level yet'],
      agg.n ? SL.tutor.plain(verdictHtml(judgeHits(agg.hits, agg.n, level / 100, agg.extra), 'all')) : '');
    }

    // ----- One question -----

    // Below an input: the value it was read as, for numbers written with a power of ten or a percent sign.
    // Shown for everything but plain digits, so "1,5e9", "25 %" or "8 000" can be checked before revealing.
    function previewOf(raw) {
      const text = raw.trim();
      if (!text || /^\d+$/.test(text)) return '';
      if (ambiguousGroup(text)) return L('mehrdeutig', 'ambiguous');
      const r = SL.expr.evaluate(text);
      if (!r.ok) return '';
      const value = bound(r.value);
      return value === text ? '' : '= ' + value;
    }

    function boundField(label, onEnter) {
      const preview = h('span', { class: 'calib-preview', 'aria-live': 'polite' });
      const input = h('input', {
        type: 'text',
        class: 'answer-input calib-input',
        inputmode: 'decimal',
        autocomplete: 'off',
        spellcheck: 'false',
        'aria-label': label,
        onInput: () => {
          preview.innerHTML = previewOf(input.value);
          typeset(preview);
        },
        // The key must not go on to the button that gets the focus next ("Next question").
        onKeydown: (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          onEnter();
        }
      });
      return { input, el: h('label', { class: 'calib-field' }, h('span', { class: 'calib-field-label' }, label), input, preview) };
    }

    // Keys a phone's number pad lacks, typed into the field that last had the focus.
    function keyRow(fields, q) {
      let target = fields[0].input;
      fields.forEach((f) => f.input.addEventListener('focus', () => { target = f.input; }));
      // A minus only where the outcome can be negative (the random walk).
      const keys = q.scale === 'prob' ? [['%', '%', L('Prozent', 'percent')]]
        : q.scale === 'count' ? (q.dist.values[0] < 0 ? [['−', '−', L('minus', 'minus')]] : [])
          : [['·10ˣ', '*10^', L('mal zehn hoch', 'times ten to the power of')]];
      if (!keys.length) return null;
      return h('div', { class: 'math-keys calib-keys', role: 'group', 'aria-label': L('Zeichen einfügen', 'Insert symbols') }, keys.map((k) => h('button', {
        type: 'button',
        class: 'math-key',
        title: k[2],
        'aria-label': k[2],
        onMousedown: (e) => e.preventDefault(),
        onClick: () => {
          const input = target;
          if (input.disabled) return;
          const start = input.selectionStart == null ? input.value.length : input.selectionStart;
          const end = input.selectionEnd == null ? start : input.selectionEnd;
          input.value = input.value.slice(0, start) + k[1] + input.value.slice(end);
          input.focus();
          input.setSelectionRange(start + k[1].length, start + k[1].length);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, k[0])));
    }

    // The interval, the truth and, for a random question, the equal-tailed reference interval on one line.
    function numberLine(q, lo, hi, truth, level) {
      const ideal = q.dist ? centralRange(q.dist.values, q.dist.pmf, (1 - level / 100) / 2) : null;
      const scale = lineScale([lo, hi, truth].concat(ideal ? [ideal.lo, ideal.hi] : []), q.scale === 'log');
      const at = (x) => scale.pos(x).toFixed(2) + '%';
      const bar = (cls, a, b) => h('span', { class: cls, style: 'left:' + at(a) + ';width:' + (scale.pos(b) - scale.pos(a)).toFixed(2) + '%' });
      const items = [{ cls: 'calib-swatch', label: L('dein Intervall', 'your interval') }];
      if (ideal) items.push({ cls: 'calib-swatch is-ideal', label: L('Referenz mit gleichen Rändern', 'equal-tailed reference') });
      items.push({ cls: 'calib-swatch is-truth', label: q.dist ? L('Ergebnis', 'outcome') : L('Wahrheit', 'truth') });
      const legend = SL.ui.legend(items);
      if (scale.log) legend.appendChild(h('span', { class: 'legend-item' }, L('(logarithmische Skala)', '(logarithmic scale)')));
      return h('div', { class: 'calib-line-wrap' },
        h('div', { class: 'calib-line', role: 'img', 'aria-label': L('Dein Intervall und die Wahrheit auf einer Zahlengeraden', 'Your interval and the truth on a number line') + (scale.log ? L(' (logarithmisch)', ' (logarithmic)') : '') },
          h('span', { class: 'calib-track' }),
          ideal ? bar('calib-ideal', ideal.lo, ideal.hi) : null,
          bar('calib-range', lo, hi),
          h('span', { class: 'calib-truth', style: 'left:' + at(truth) })),
        legend);
    }

    const unitHtml = (q) => (q.unit ? ' ' + q.unit : '');

    // The result of an answered question: inside or not, the truth, the line and how to get there.
    function resultBox(q, item, level) {
      const truth = item.truth;
      const lead = '<strong>' + (item.hit ? L('Drin.', 'Inside.') : L('Daneben.', 'Outside.')) + '</strong> ' +
        (q.dist ? L('Die Simulation ergab ', 'The simulation gave ') : L('Die Wahrheit: ', 'The truth: ')) + full(truth, q.exact, truthDigits(item.lo, item.hi, truth)) + unitHtml(q) +
        (q.scale === 'prob' ? ' (' + pct(truth, 2) + ')' : '') + '. ' +
        L('Dein Intervall: ', 'Your interval: ') + bound(item.lo) + L(' bis ', ' to ') + bound(item.hi) + unitHtml(q) + '.';
      const explain = q.explain(truth, level, item.lo, item.hi);
      return h('div', { class: 'calib-result' },
        callout(item.hit ? 'ok' : 'warn', lead),
        numberLine(q, item.lo, item.hi, truth, level),
        explain ? h('div', { class: 'calib-explain', html: explain }) : null);
    }

    function pips(round, index) {
      const hits = round.items.filter((it) => it.hit === true).length;
      const misses = round.items.filter((it) => it.hit === false).length;
      return h('div', { class: 'calib-progress' },
        h('div', { class: 'calib-pips', role: 'img', 'aria-label': L(hits + ' Treffer, ' + misses + ' daneben', hits + ' hits, ' + misses + ' misses') },
          // The current question is marked until it is answered; then it shows its hit or miss like the others.
          round.items.map((it, i) => h('span', { class: 'calib-pip' + (it.hit === true ? ' is-hit' : it.hit === false ? ' is-miss' : i === index ? ' is-current' : '') }))),
        h('span', { class: 'calib-count' }, L('Frage ', 'Question ') + (index + 1) + L(' von ', ' of ') + round.items.length));
    }

    function drawQuestion(round, index) {
      if (index < 0 || index >= round.items.length) {
        drawSummary(round);
        return;
      }
      const item = round.items[index];
      const q = questionOf(item);
      const P = round.level;
      const kind = BY_ID[item.gen].kind;
      const last = index === round.items.length - 1;
      const error = h('p', { class: 'calib-error', 'aria-live': 'polite' });
      const outcome = h('div', { 'aria-live': 'polite' });
      const lower = boundField(L('Untere Grenze', 'Lower bound'), () => upper.input.focus());
      const upper = boundField(L('Obere Grenze', 'Upper bound'), () => reveal());
      const fields = [lower, upper];
      const revealBtn = button(L('Auflösen', 'Reveal'), () => reveal(), 'btn-primary');
      const revealRow = h('div', { class: 'actions calib-actions' }, revealBtn);
      const nextBtn = button(last ? L('Zur Auswertung', 'To the summary') : L('Nächste Frage', 'Next question'), () => drawQuestion(round, index + 1), 'btn-primary');
      nextBtn.hidden = true;
      const keys = keyRow(fields, q);

      const focusTarget = {
        id: 'calibration:' + item.gen + ':' + item.seed,
        label: TITLE + ' · ' + L('Frage ', 'Question ') + (index + 1),
        alive: () => page.isConnected,
        snapshot: () => {
          const done = item.hit !== null;
          return SL.tutor.activityContext({
            mode: 'calibration',
            where: 'Training › Calibration › question ' + (index + 1) + ' of ' + round.items.length,
            title: q.prompt,
            description: 'Calibration round at ' + P + '% confidence. For each question the learner gives a lower and an upper bound that should contain the true value with ' + P + '% probability, estimating without a calculator. Only the hit rate over many questions counts, so the learner\'s own judgement is the point.',
            state: done
              ? ['Learner\'s interval: ' + num(item.lo, 6) + ' to ' + num(item.hi, 6) + (q.unit ? ' ' + q.unit : ''), (q.dist ? 'Simulated outcome: ' : 'Truth: ') + num(item.truth, 6), item.hit ? 'Inside the interval' : 'Outside the interval']
              : ['The learner has not given an interval yet'],
            unlocked: done,
            assessment: true,
            reason: L('Bei der Kalibrierung zählt deine eigene Einschätzung. Sobald die Frage aufgelöst ist, bespricht der Tutor sie gern mit dir.', 'In calibration your own judgement is what counts. Once the question is revealed, the tutor will gladly discuss it with you.'),
            reference: done ? 'Truth: ' + num(item.truth, 8) + (q.unit ? ' ' + q.unit : '') + '. ' + SL.tutor.plain(q.explain(item.truth, P, item.lo, item.hi)) : ''
          });
        }
      };

      function showResult() {
        fields.forEach((f) => { f.input.disabled = true; });
        if (keys) keys.hidden = true;
        // The whole row goes, so the answered card leaves no empty strip at its foot.
        revealRow.hidden = true;
        error.textContent = '';
        clear(outcome);
        outcome.appendChild(resultBox(q, item, P));
        typeset(outcome);
        nextBtn.hidden = false;
        progress.replaceWith(progress = pips(round, index));
        SL.tutor.refresh();
      }

      function reveal() {
        if (item.hit !== null) return;
        const r = readBounds(lower.input.value, upper.input.value, q.scale);
        if (!r.ok) {
          error.textContent = r.error;
          (r.field === 'hi' ? upper : lower).input.focus();
          return;
        }
        const res = answerItem(round, index, r.lo, r.hi, today());
        if (!res) return;
        showResult();
        setTimeout(() => { if (nextBtn.isConnected) nextBtn.focus(); }, 0);
      }

      let progress = pips(round, index);
      const card = h('article', { class: 'task calib-card' },
        h('p', { class: 'calib-kind' }, h('span', { class: 'chip' }, KIND_LABEL[kind]()), kind === 'random' ? h('span', { class: 'muted small' }, L('wird erst nach deiner Antwort ausgewürfelt', 'drawn only after you answer')) : null),
        h('div', { class: 'calib-prompt', html: q.prompt }),
        h('p', { class: 'calib-ask' }, L('Zwischen welchen Grenzen liegt ', 'Between which bounds does ') + (q.dist ? L('das Ergebnis', 'the outcome') : L('die Wahrheit', 'the truth')) +
          L(' mit ' + percent(P) + ' Wahrscheinlichkeit?', ' lie with ' + percent(P) + ' probability?') + (q.unit ? L(' (in ', ' (in ') + q.unit + ')' : '') +
          (q.scale === 'prob' ? L(' Als Dezimalzahl oder mit %.', ' As a decimal or with %.') : '')),
        h('div', { class: 'calib-fields' }, lower.el, upper.el),
        keys,
        error,
        revealRow);

      show([
        h('header', { class: 'page-head calib-head' },
          h('p', { class: 'eyebrow' }, TITLE + ' · ' + intervalsNom(P)),
          progress),
        card,
        outcome,
        h('div', { class: 'actions' }, nextBtn, h('a', { class: 'btn btn-ghost', href: '#/kalibrierung', title: L('Die Runde bleibt gespeichert.', 'The round stays saved.'), onClick: (e) => { e.preventDefault(); drawStart(); } }, L('Später weiter', 'Continue later')))]);
      SL.tutor.setFocus(focusTarget);
      if (item.hit !== null) {
        lower.input.value = String(item.lo);
        upper.input.value = String(item.hi);
        showResult();
      } else if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
        lower.input.focus();
      }
    }

    // ----- Summary of a round -----

    function drawSummary(round) {
      const done = round.items.filter(answered);
      const hits = done.filter((it) => it.hit).length;
      const P = round.level;
      const questions = round.items.map(questionOf);
      const widths = {};
      const extra = [];
      done.forEach((it) => {
        const k = BY_ID[it.gen].kind;
        const q = questions[round.items.indexOf(it)];
        if (q.dist) {
          const f = chanceFacts(q.dist, it.lo, it.hi, P);
          (widths.random = widths.random || []).push([f.mass, f.allow]);
          extra.push({ n: 1, p: f.target });
          return;
        }
        const w = widthOf(q, it.lo, it.hi, P);
        if (Number.isFinite(w)) (widths[k] = widths[k] || []).push(w);
      });
      const j = judgeHits(hits, done.length, P / 100, extra);
      const widthLine = KINDS.filter((k) => widths[k]).map((k) => KIND_LABEL[k]() + ': ' + widthText(k, widths[k])).join('; ');
      const list = h('ol', { class: 'calib-list' }, round.items.map((it, i) => {
        if (!answered(it)) return null;
        const q = questions[i];
        return h('li', { class: 'calib-item' + (it.hit ? ' is-hit' : ' is-miss') },
          h('span', { class: 'calib-mark', 'aria-hidden': 'true' }, it.hit ? '✓' : '✗'),
          h('div', { class: 'calib-item-main' },
            h('div', { class: 'calib-item-prompt', html: q.prompt }),
            h('p', { class: 'calib-item-meta', html: L('Dein Intervall ', 'Your interval ') + bound(it.lo) + L(' bis ', ' to ') + bound(it.hi) + ' · ' +
              (q.dist ? L('Ergebnis ', 'outcome ') : L('Wahrheit ', 'truth ')) + short(it.truth, truthDigits(it.lo, it.hi, it.truth)) + unitHtml(q) + ' · ' + (it.hit ? L('drin', 'inside') : L('daneben', 'outside')) })));
      }));
      show([
        h('header', { class: 'page-head' },
          h('p', { class: 'eyebrow' }, TITLE + ' · ' + intervalsNom(P)),
          h('h1', null, L('Runde abgeschlossen', 'Round finished')),
          h('p', { class: 'lead' }, L(hits + ' von ' + done.length + ' Intervallen enthielten die Wahrheit. Das Ziel waren ' + percent(P) + '.', hits + ' of ' + done.length + ' intervals contained the truth. The target was ' + percent(P) + '.'))),
        h('div', { class: 'calib-stats' },
          stat(hits + '/' + done.length, L('Treffer', 'hits')),
          stat(span(j.lo, j.hi), L('Treffer eines gut kalibrierten Spielers (in ' + pct(j.cover, 1) + ' der Runden)', 'hits of a well-calibrated player (in ' + pct(j.cover, 1) + ' of rounds)')),
          stat(percent(P), L('Ziel', 'target'))),
        callout(j.verdict === 'fits' ? 'info' : 'warn', verdictHtml(j, 'round')),
        widthLine ? h('p', { class: 'small' }, h('strong', null, L('Typische Breite: ', 'Typical width: ')), widthLine) : null,
        h('section', { class: 'calib-section' }, h('h2', null, L('Die Fragen', 'The questions')), list),
        longRun(P, true),
        h('div', { class: 'actions' },
          button(L('Neue Runde', 'New round'), () => drawQuestion(startRound(P, today()), 0), 'btn-primary'),
          button(L('Zur Übersicht', 'To the overview'), drawStart, 'btn-ghost'),
          h('a', { class: 'btn btn-ghost', href: '#/training' }, L('Zum Training', 'To training')))]);
      focusOverview('Round finished', ['Round at ' + P + '% confidence: ' + hits + ' of ' + done.length + ' intervals contained the truth'].concat(round.items.filter(answered).map((it, i) =>
        'Q' + (i + 1) + ': ' + SL.tutor.plain(questions[round.items.indexOf(it)].prompt) + ' → interval ' + num(it.lo, 6) + ' to ' + num(it.hi, 6) + ', truth ' + num(it.truth, 6) + (it.hit ? ' (hit)' : ' (miss)'))),
      SL.tutor.plain(verdictHtml(j, 'round')));
    }

    drawStart();
  }

  // ---------- Registration ----------

  SL.tutor.registerMode('calibration', 'calibration trainer: the learner gives intervals meant to contain the true value with a stated confidence; judged only by the hit rate over many questions, so before a question is revealed the tutor gives no hint at its value');

  SL.registerRoute('kalibrierung', { title: () => TITLE, render });

  SL.registerTool({
    id: 'kalibrierung',
    order: 40,
    href: '#/kalibrierung',
    mark: '±',
    title: TITLE,
    blurb: L('Intervalle schätzen, die mit 50, 80 oder 90 % Sicherheit die Wahrheit enthalten – und ehrlich sehen, wie oft sie es tun.', 'Estimate intervals that should hold the truth with 50, 80 or 90% confidence – and see honestly how often they do.'),
    status: statusText
  });

  SL.calibration = {
    KEY,
    LEVELS,
    KINDS,
    MIX,
    ROUND_SIZE,
    KEEP,
    FACTS,
    GENERATORS,
    centralRange,
    massOf,
    narrowestRange,
    chanceFacts,
    chanceTarget,
    judgeChance,
    funnelBand,
    sumOfBinomials,
    diceSumDist,
    couponDist,
    longestRunDist,
    plausibleRange,
    clopperPearson,
    judgeHits,
    judgePooled,
    ambiguousGroup,
    buildRound,
    questionOf,
    outcomeSeed,
    readBounds,
    isHit,
    short,
    full,
    truthDigits,
    widthOf,
    openRound,
    recordRound,
    startRound,
    answerItem,
    aggregate,
    funnelStart,
    lineScale,
    statusText,
    verdictHtml,
    widthText
  };
})(window.SL = window.SL || {});
