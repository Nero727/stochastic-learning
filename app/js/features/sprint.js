/* Number sprint (#/sprint): timed mental arithmetic in six categories, with a number pad on phones and the keyboard on a desktop. */
(function (SL) {
  'use strict';

  const { h, clear, typeset, callout, breadcrumb, button } = SL.ui;
  const L = SL.L;
  const { num, pct } = SL.fmt;

  const KEY = 'sprint';
  const DURATIONS = [60, 120];
  const STAGES = 5;
  // Three right answers in a row make a category one stage harder; a wrong or skipped one makes it one stage easier.
  const UP_AFTER = 3;
  const RECENT = 50;
  const MAX_ENTRY = 16;
  // Milliseconds after the end of a round before the buttons of the result page take input.
  const COOLDOWN = 1000;

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const count = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);

  // ---------- Numbers ----------

  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup = (n) => String(n).split('').map((c) => SUP[Number(c)]).join('');

  // A terminating decimal with at most four places: such an answer is asked for exactly.
  const isShort = (x) => Math.abs(x * 1e4 - Math.round(x * 1e4)) < 1e-6;

  // n/d in lowest terms ("5/36", "−1/6", "3").
  function fracText(n, d) {
    const g = gcd(n, d) || 1;
    const a = n / g;
    const b = d / g;
    return (a < 0 ? '−' : '') + Math.abs(a) + (b === 1 ? '' : '/' + b);
  }

  // A ratio as the answer is shown afterwards: "5/36 ≈ 0,139", "3/8 = 0,375" or "4".
  function ratioShow(n, d) {
    const x = n / d;
    const t = fracText(n, d);
    if (t.indexOf('/') < 0) return num(x, 4);
    return t + (isShort(x) ? ' = ' + num(x, 4) : ' ≈ ' + num(x, 3));
  }

  // "12,50 €" or "€12.50"; a loss as "−3 €" or "−€3".
  const money = (x, digits) => {
    const text = num(Math.abs(x), digits === undefined ? 2 : digits);
    return (x < 0 ? '−' : '') + L(text + ' €', '€' + text);
  };

  // An expected value in euros as shown afterwards: "13/2 = 6,5 €", "161/36 ≈ 4,472 €", "35 €".
  function moneyShow(n, d) {
    const x = n / d;
    const t = fracText(n, d);
    const m = money(x, 3);
    if (t.indexOf('/') < 0) return m;
    return t + (isShort(x) ? ' = ' : ' ≈ ') + m;
  }
  const signed = (p) => (p > 0 ? '+' : '−') + Math.abs(p) + L(' %', '%');

  // ---------- Tasks ----------

  /*
   * A task: { cat, stage, prompt, answer, kind, format, tol, unit, note, show }.
   * - kind: 'number'; 'percent' (the answer is a number of percent, so "35" and "35 %" are both right);
   *   'prob' (a probability: a fraction, a decimal or a percentage).
   * - format: null, or the form a conversion task asks for – 'decimal' (no fraction bar, no percent sign) or
   *   'percent' (no fraction bar): typing the fraction from the prompt must not count as the conversion.
   * - tol: the distance an answer may have from the exact one. 0 for a terminating decimal; otherwise
   *   half a unit of the asked rounding (three decimal places, one for a percentage), or the stated
   *   tolerance of an estimate.
   * - note: what the answer box accepts, where that needs saying; show: the right answer as text.
   */
  function task(cat, stage, prompt, answer, opts) {
    const o = opts || {};
    const kind = o.kind || 'number';
    let tol = o.tol;
    let note = o.note || '';
    if (tol === undefined) {
      if (isShort(answer)) {
        tol = 0;
      } else {
        tol = kind === 'percent' ? 0.05 : 0.0005;
        if (!note) note = kind === 'percent' ? L('auf eine Nachkommastelle', 'to one decimal place') : L('als Bruch oder auf drei Nachkommastellen', 'as a fraction or to three decimal places');
      }
    }
    return {
      cat,
      stage,
      prompt,
      answer,
      kind,
      format: o.format || null,
      tol,
      unit: o.unit || (kind === 'percent' ? '%' : ''),
      note,
      show: o.show || (o.unit === '€' ? money(answer) : num(answer, 4) + (kind === 'percent' ? L(' %', '%') : o.unit ? ' ' + o.unit : ''))
    };
  }

  /*
   * "1.024" typed on a German keyboard or "1,024" in English: the answer parser reads a single such group
   * as a decimal (1.024), though it is as likely meant as 1024, so check() accepts either reading.
   * Returns the group, or null. A leading zero ("0.125") or several groups are not ambiguous.
   */
  function ambiguousGroup(text) {
    const re = SL.lang === 'en' ? /(^|[^\d.,])([1-9]\d{0,2},\d{3})(?![\d.,])/ : /(^|[^\d.,])([1-9]\d{0,2}\.\d{3})(?![\d.,])/;
    const m = re.exec(text);
    return m ? m[2] : null;
  }

  /*
   * Why an entry is not an answer in the form the task wants, or null. An answer is one number – a minus only in
   * front, so "1/2 − 1/3" typed from the prompt is no answer – and a conversion task wants its format.
   */
  function formError(t, text) {
    if (/[−-]/.test(text.replace(/^\s*[−-]/, ''))) return L('Gib eine einzelne Zahl ein, keine Rechnung.', 'Enter a single number, not a calculation.');
    if (t.format === 'decimal' && /[\/%]/.test(text)) return L('Gib das Ergebnis als Dezimalzahl ein, ohne / und %.', 'Give the result as a decimal, without / or %.');
    if (t.format === 'percent' && /\//.test(text)) return L('Gib das Ergebnis in Prozent ein, ohne /.', 'Give the result as a percentage, without /.');
    return null;
  }

  /*
   * Checks a typed answer with the app's parser, so fractions and percentages work. Returns
   * { valid: false, error } for an entry that cannot be read or is not in the form asked for (it does not count),
   * else { valid: true, value, correct }.
   */
  function check(t, raw) {
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) return { valid: false, error: L('Gib zuerst eine Zahl ein.', 'Type a number first.') };
    const wrongForm = formError(t, text);
    if (wrongForm) return { valid: false, error: wrongForm };
    const r = SL.expr.evaluate(text);
    if (!r.ok) return { valid: false, error: r.error };
    const hasPct = text.indexOf('%') >= 0;
    const read = (x) => (t.kind === 'percent' && hasPct ? x * 100 : x);
    let v = read(r.value);
    if (t.kind === 'prob' && !hasPct && v > 1 && v <= 100) {
      return { valid: false, error: L('Eine Wahrscheinlichkeit bitte als Bruch, Dezimalzahl oder mit %.', 'Please give a probability as a fraction, a decimal or with %.') };
    }
    const slack = 1e-9 * Math.max(1, Math.abs(t.answer));
    const near = (x) => Math.abs(x - t.answer) <= t.tol + slack;
    // "1.024" may be 1,024 or 1024: either reading counts.
    const group = ambiguousGroup(text);
    if (group && !near(v)) {
      const alt = SL.expr.evaluate(text.replace(group, group.replace(/[.,]/, '')));
      if (alt.ok && near(read(alt.value))) v = read(alt.value);
    }
    return { valid: true, value: v, correct: near(v) };
  }

  function coprimeTo(rng, d) {
    const options = [];
    for (let n = 1; n < d; n += 1) if (gcd(n, d) === 1) options.push(n);
    return rng.pick(options);
  }

  function fractionTask(rng, stage) {
    const cat = 'fractions';
    const asDecimal = (dens) => {
      const d = rng.pick(dens);
      const n = coprimeTo(rng, d);
      return task(cat, stage, L(n + '/' + d + ' als Dezimalzahl', n + '/' + d + ' as a decimal'), n / d, { format: 'decimal' });
    };
    const asPercent = (dens) => {
      const d = rng.pick(dens);
      const n = coprimeTo(rng, d);
      return task(cat, stage, L(n + '/' + d + ' in Prozent', n + '/' + d + ' as a percentage'), 100 * n / d, { kind: 'percent', format: 'percent' });
    };
    // a/b ± c/d over the common denominator b·d. A difference puts the larger fraction first; for two
    // equal fractions it becomes a sum, so the answer is never negative or zero.
    const combine = (dens, minus) => {
      const d1 = rng.pick(dens);
      const d2 = rng.pick(dens);
      let x = [coprimeTo(rng, d1), d1];
      let y = [coprimeTo(rng, d2), d2];
      if (minus && x[0] * y[1] < y[0] * x[1]) {
        const swap = x;
        x = y;
        y = swap;
      }
      const sub = minus && x[0] * y[1] !== y[0] * x[1];
      const top = x[0] * y[1] + (sub ? -1 : 1) * y[0] * x[1];
      const den = x[1] * y[1];
      const value = top / den;
      return task(cat, stage, x[0] + '/' + x[1] + (sub ? ' − ' : ' + ') + y[0] + '/' + y[1], value,
        { show: ratioShow(top, den), note: isShort(value) ? L('als Bruch oder Dezimalzahl', 'as a fraction or a decimal') : '' });
    };
    const of = () => {
      const d1 = rng.pick([2, 3, 4, 5]);
      const d2 = rng.pick([2, 3, 4, 5]);
      const n1 = coprimeTo(rng, d1);
      const n2 = coprimeTo(rng, d2);
      const value = (n1 * n2) / (d1 * d2);
      return task(cat, stage, L(n1 + '/' + d1 + ' von ' + n2 + '/' + d2, n1 + '/' + d1 + ' of ' + n2 + '/' + d2), value,
        { show: ratioShow(n1 * n2, d1 * d2), note: isShort(value) ? L('als Bruch oder Dezimalzahl', 'as a fraction or a decimal') : '' });
    };
    if (stage === 1) return rng.uniform() < 0.5 ? asDecimal([2, 4, 5, 10]) : asPercent([2, 4, 5, 10]);
    if (stage === 2) return rng.uniform() < 0.5 ? asDecimal([8, 20, 25, 50]) : asPercent([8, 20, 25, 50]);
    if (stage === 3) return rng.uniform() < 0.5 ? asDecimal([16, 40, 125]) : combine([2, 4, 8], false);
    if (stage === 4) return rng.pick([() => combine([3, 4, 6, 12], false), () => combine([3, 4, 6, 12], true), of])();
    return rng.uniform() < 0.5 ? asPercent([3, 6, 7, 9, 12, 15]) : combine([3, 5, 7, 9], rng.uniform() < 0.5);
  }

  function productTask(rng, stage) {
    const cat = 'products';
    let a;
    let b;
    if (stage === 1) {
      a = rng.int(3, 9);
      b = rng.int(6, 12);
    } else if (stage === 2) {
      if (rng.uniform() < 0.5) {
        a = rng.int(12, 19);
        b = rng.int(3, 9);
      } else {
        a = rng.int(21, 49);
        b = rng.int(2, 5);
      }
    } else if (stage === 3) {
      if (rng.uniform() < 0.5) {
        a = rng.int(21, 99);
        b = rng.int(3, 9);
      } else {
        a = rng.int(11, 19);
        b = rng.int(11, 19);
      }
    } else if (stage === 4) {
      a = rng.int(21, 79);
      b = rng.int(21, 79);
    } else if (rng.uniform() < 0.6) {
      a = rng.int(101, 399);
      b = rng.int(11, 39);
    } else {
      // A decimal factor: 4,7 · 6.
      a = rng.int(11, 99);
      if (a % 10 === 0) a += 1;
      b = rng.int(2, 9);
      return task(cat, stage, num(a / 10, 1) + ' · ' + b, a * b / 10);
    }
    return task(cat, stage, a + ' · ' + b, a * b);
  }

  function percentTask(rng, stage) {
    const cat = 'percent';
    const base = () => 20 * rng.int(2, 20);
    const share = (ps) => {
      const p = rng.pick(ps);
      const b = base();
      return task(cat, stage, L(p + ' % von ' + money(b), p + '% of ' + money(b)), p * b / 100, { unit: '€' });
    };
    const raised = () => {
      const p = rng.pick([10, 15, 20, 25, 50]);
      const b = base();
      return task(cat, stage, L(money(b) + ' plus ' + p + ' %', money(b) + ' plus ' + p + '%'), b * (100 + p) / 100, { unit: '€' });
    };
    // Two changes in a row, as one change in percent; computed in whole numbers.
    const twice = () => {
      const a = rng.pick([10, 20, 25, 50]) * (rng.uniform() < 0.5 ? 1 : -1);
      const b = rng.pick([10, 20, 25, 50]) * (a > 0 ? -1 : rng.uniform() < 0.5 ? 1 : -1);
      const total = ((100 + a) * (100 + b) - 10000) / 100;
      return task(cat, stage, L(signed(a) + ', danach ' + signed(b) + ': Änderung insgesamt?', signed(a) + ', then ' + signed(b) + ': overall change?'),
        total, { kind: 'percent', show: (total > 0 ? '+' : '') + num(total, 2) + L(' %', '%') });
    };
    const change = (up) => {
      const p = rng.pick(up ? [5, 10, 15, 20, 25, 30, 40, 50] : [5, 10, 15, 20, 25, 30, 40, 60]);
      const x = base();
      const y = x * (100 + (up ? p : -p)) / 100;
      return task(cat, stage, up
        ? L('Von ' + num(x) + ' auf ' + num(y) + ': um wie viel Prozent mehr?', 'From ' + num(x) + ' to ' + num(y) + ': a rise of how many percent?')
        : L('Von ' + num(x) + ' auf ' + num(y) + ': um wie viel Prozent weniger?', 'From ' + num(x) + ' to ' + num(y) + ': a fall of how many percent?'), p, { kind: 'percent' });
    };
    const discount = () => {
      const p = rng.pick([10, 20, 25, 40, 50]);
      const x = base();
      const y = x * (100 - p) / 100;
      return task(cat, stage, L('Nach ' + p + ' % Rabatt kostet es ' + money(y) + '. Wie viel vorher?', 'After a ' + p + '% discount it costs ' + money(y) + '. How much before?'), x, { unit: '€' });
    };
    const doubling = () => {
      const r = rng.pick([2, 3, 4, 6, 8, 9, 12]);
      const years = Math.log(2) / Math.log(1 + r / 100);
      return task(cat, stage, L('Bei ' + r + ' % Zinsen pro Jahr: nach wie vielen Jahren hat sich das Geld verdoppelt?', 'At ' + r + '% interest a year: after how many years has the money doubled?'), years, {
        tol: 1,
        unit: L('Jahre', 'years'),
        note: L('auf ein Jahr genau', 'to within one year'),
        show: num(years, 1) + L(' Jahre (Faustregel: 72/' + r + ' = ' + num(72 / r, 1) + ')', ' years (rule of thumb: 72/' + r + ' = ' + num(72 / r, 1) + ')')
      });
    };
    if (stage === 1) return share([10, 25, 50]);
    if (stage === 2) return share([5, 15, 20, 30, 75]);
    if (stage === 3) return rng.uniform() < 0.6 ? share([12, 35, 45, 60, 8]) : raised();
    if (stage === 4) return rng.uniform() < 0.5 ? twice() : change(true);
    return rng.pick([() => change(false), discount, doubling])();
  }

  function powerTask(rng, stage) {
    const cat = 'powers';
    const square = (lo, hi) => {
      const n = rng.int(lo, hi);
      return task(cat, stage, n + '²', n * n);
    };
    const two = (lo, hi) => {
      const k = rng.int(lo, hi);
      return task(cat, stage, '2' + sup(k), Math.pow(2, k));
    };
    const cube = () => {
      const n = rng.int(2, 10);
      return task(cat, stage, n + '³', n * n * n);
    };
    const log2 = () => {
      const k = rng.int(5, 12);
      return task(cat, stage, '2ˣ = ' + num(Math.pow(2, k)) + ', x = ?', k);
    };
    const decimalSquare = () => {
      const n = rng.pick([2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
      return task(cat, stage, num(n / 10, 1) + '²', n * n / 100);
    };
    const root = () => {
      let n = rng.int(10, 200);
      while (Number.isInteger(Math.sqrt(n))) n += 1;
      return task(cat, stage, '√' + n, Math.sqrt(n), { tol: 0.05, note: L('auf eine Nachkommastelle (±0,05)', 'to one decimal place (±0.05)'), show: num(Math.sqrt(n), 3) });
    };
    if (stage === 1) return rng.uniform() < 0.5 ? square(2, 12) : two(1, 8);
    if (stage === 2) return rng.uniform() < 0.5 ? square(13, 20) : two(9, 12);
    if (stage === 3) return rng.pick([() => square(21, 30), () => two(13, 16), log2, cube])();
    if (stage === 4) return rng.pick([() => square(31, 60), () => two(17, 20), decimalSquare])();
    return rng.pick([root, () => two(21, 24), () => square(61, 99)])();
  }

  // The sum of f over all 36 outcomes of two dice.
  function overTwoDice(f) {
    let s = 0;
    for (let i = 1; i <= 6; i += 1) {
      for (let j = 1; j <= 6; j += 1) s += f(i, j);
    }
    return s;
  }

  function evTask(rng, stage) {
    const cat = 'ev';
    const ask = L(' Erwartungswert?', ' Expected value?');
    // An expected value n/d in euros.
    const ev = (prompt, n, d) => task(cat, stage, prompt + ask, n / d, { unit: '€', show: moneyShow(n, d) });
    if (stage === 1) {
      if (rng.uniform() < 0.5) {
        const m = rng.pick([1, 2, 3, 4, 10]);
        return ev(m === 1 ? L('Ein fairer Würfel zahlt die Augenzahl in €.', 'A fair die pays its face value in €.')
          : L('Ein fairer Würfel zahlt die Augenzahl mal ' + money(m) + '.', 'A fair die pays its face value times ' + money(m) + '.'), 21 * m, 6);
      }
      const a = rng.int(2, 20);
      return ev(L('Münzwurf: Kopf zahlt ' + money(a) + ', Zahl nichts.', 'Coin toss: heads pays ' + money(a) + ', tails nothing.'), a, 2);
    }
    if (stage === 2) {
      if (rng.uniform() < 0.5) {
        const p = rng.pick([10, 20, 25, 50]);
        const a = 4 * rng.int(1, 25);
        return ev(L('Mit ' + p + ' % Wahrscheinlichkeit gewinnst du ' + money(a) + ', sonst nichts.', 'With probability ' + p + '% you win ' + money(a) + ', otherwise nothing.'), p * a, 100);
      }
      const a = rng.int(1, 20);
      const b = rng.int(1, 20);
      return ev(L('Münzwurf: Kopf +' + money(a) + ', Zahl −' + money(b) + '.', 'Coin toss: heads +' + money(a) + ', tails −' + money(b) + '.'), a - b, 2);
    }
    if (stage === 3) {
      const p = rng.pick([10, 20, 25, 30, 40]);
      const a = rng.int(5, 50);
      const b = rng.int(1, 20);
      return ev(L('Mit ' + p + ' % gewinnst du ' + money(a) + ', sonst verlierst du ' + money(b) + '.', 'With ' + p + '% you win ' + money(a) + ', otherwise you lose ' + money(b) + '.'), p * a - (100 - p) * b, 100);
    }
    if (stage === 4) {
      if (rng.uniform() < 0.5) {
        const a = rng.int(6, 40);
        const b = rng.int(1, 5);
        return ev(L('Würfel: Bei einer Sechs gewinnst du ' + money(a) + ', sonst verlierst du ' + money(b) + '.', 'A die: on a six you win ' + money(a) + ', otherwise you lose ' + money(b) + '.'), a - 5 * b, 6);
      }
      // A fair price: the payout times the chance; the payout is chosen so that the price is a whole number of euros.
      const bet = rng.pick([
        [L('eine Sechs', 'a six'), 1, 6],
        [L('einen Pasch mit zwei Würfeln', 'doubles with two dice'), 6, 36],
        [L('die Augensumme 7 mit zwei Würfeln', 'a sum of 7 with two dice'), 6, 36],
        [L('zweimal Kopf bei zwei Münzwürfen', 'two heads in two coin tosses'), 1, 4],
        [L('die Augensumme 12 mit zwei Würfeln', 'a sum of 12 with two dice'), 1, 36]
      ]);
      const g = gcd(bet[1], bet[2]);
      const pay = (bet[2] / g) * rng.int(1, 10);
      return task(cat, stage, L('Eine Wette zahlt ' + money(pay) + ' auf ' + bet[0] + '. Fairer Preis?', 'A bet pays ' + money(pay) + ' on ' + bet[0] + '. Fair price?'), pay * bet[1] / bet[2], { unit: '€', show: money(pay * bet[1] / bet[2]) });
    }
    const pick = rng.pick([
      () => ev(L('Du bekommst die höhere Augenzahl von zwei Würfeln in €.', 'You get the higher of two dice in €.'), overTwoDice(Math.max), 36),
      () => ev(L('Du bekommst die niedrigere Augenzahl von zwei Würfeln in €.', 'You get the lower of two dice in €.'), overTwoDice(Math.min), 36),
      () => ev(L('Du bekommst das Produkt zweier Würfel in €.', 'You get the product of two dice in €.'), overTwoDice((i, j) => i * j), 36),
      () => ev(L('Du bekommst den Abstand zweier Würfel in €.', 'You get the difference between two dice in €.'), overTwoDice((i, j) => Math.abs(i - j)), 36),
      () => {
        // Keep the first roll when it beats the 3,5 that a new roll is worth on average: twice the value, to stay in whole numbers.
        let twice = 0;
        for (let f = 1; f <= 6; f += 1) twice += Math.max(2 * f, 7);
        return ev(L('Du würfelst und darfst einmal neu würfeln; dann zählt der neue Wurf. Du bekommst die Augenzahl in € und spielst optimal.', 'You roll a die and may roll once more; then the new roll counts. You get the face value in € and play optimally.'), twice, 12);
      },
      () => {
        const n = rng.pick([12, 18, 30, 42, 60]);
        return task(cat, stage, L('Wie viele Sechsen erwartest du bei ' + n + ' Würfen?', 'How many sixes do you expect in ' + n + ' rolls?'), n / 6);
      }
    ]);
    return pick();
  }

  function diceTask(rng, stage) {
    const cat = 'dice';
    const prob = (prompt, hits, total) => task(cat, stage, prompt, hits / total, { kind: 'prob', show: ratioShow(hits, total) });
    const twoDice = (pred) => overTwoDice((i, j) => (pred(i, j) ? 1 : 0));
    // Outcomes of n tosses with a given number of heads, out of 2^n.
    const coins = (n, pred) => {
      let k = 0;
      for (let m = 0; m < Math.pow(2, n); m += 1) {
        let heads = 0;
        for (let b = 0; b < n; b += 1) if ((m >> b) & 1) heads += 1;
        if (pred(heads)) k += 1;
      }
      return k;
    };
    const exactly = (n, k) => prob(L(n + ' Münzwürfe: P(genau ' + k + '-mal Kopf)', n + ' coin tosses: P(exactly ' + k + (k === 1 ? ' head)' : ' heads)')), coins(n, (x) => x === k), Math.pow(2, n));
    // Rolls of n dice whose faces satisfy pred, out of 6^n.
    const rolls = (n, pred) => {
      let k = 0;
      const faces = [];
      const walk = (i) => {
        if (i === n) {
          if (pred(faces)) k += 1;
          return;
        }
        for (let f = 1; f <= 6; f += 1) {
          faces[i] = f;
          walk(i + 1);
        }
      };
      walk(0);
      return k;
    };
    if (stage === 1) {
      return rng.pick([
        () => {
          const k = rng.int(2, 6);
          return prob(L('Ein Würfel: P(mindestens ' + k + ')', 'One die: P(at least ' + k + ')'), 7 - k, 6);
        },
        () => prob(L('Ein Würfel: P(gerade Zahl)', 'One die: P(even number)'), 3, 6),
        () => prob(L('Zwei Münzwürfe: P(zweimal Kopf)', 'Two coin tosses: P(two heads)'), coins(2, (x) => x === 2), 4)
      ])();
    }
    if (stage === 2) {
      return rng.pick([
        () => {
          const s = rng.int(2, 12);
          return prob(L('Zwei Würfel: P(Augensumme ' + s + ')', 'Two dice: P(sum ' + s + ')'), twoDice((i, j) => i + j === s), 36);
        },
        () => prob(L('Zwei Würfel: P(Pasch)', 'Two dice: P(doubles)'), twoDice((i, j) => i === j), 36),
        () => prob(L('Zwei Münzwürfe: P(mindestens einmal Kopf)', 'Two coin tosses: P(at least one head)'), coins(2, (x) => x >= 1), 4)
      ])();
    }
    if (stage === 3) {
      return rng.pick([
        () => {
          const n = rng.int(3, 6);
          return prob(L(n + ' Münzwürfe: P(mindestens einmal Kopf)', n + ' coin tosses: P(at least one head)'), coins(n, (x) => x >= 1), Math.pow(2, n));
        },
        () => exactly(4, rng.int(0, 4)),
        () => {
          const s = rng.int(3, 11);
          return prob(L('Zwei Würfel: P(Augensumme höchstens ' + s + ')', 'Two dice: P(sum at most ' + s + ')'), twoDice((i, j) => i + j <= s), 36);
        }
      ])();
    }
    if (stage === 4) {
      return rng.pick([
        () => {
          const m = rng.int(2, 5);
          return prob(L('Zwei Würfel: P(beide höchstens ' + m + ')', 'Two dice: P(both at most ' + m + ')'), twoDice((i, j) => i <= m && j <= m), 36);
        },
        () => {
          const n = rng.int(2, 3);
          return prob(L(n + ' Würfe mit einem Würfel: P(keine Sechs)', n + ' rolls of a die: P(no six)'), rolls(n, (f) => f.indexOf(6) < 0), Math.pow(6, n));
        },
        () => {
          const s = rng.int(4, 11);
          return prob(L('Zwei Würfel: P(Augensumme mindestens ' + s + ')', 'Two dice: P(sum at least ' + s + ')'), twoDice((i, j) => i + j >= s), 36);
        },
        () => exactly(5, rng.int(0, 5))
      ])();
    }
    return rng.pick([
      () => prob(L('3 Würfe mit einem Würfel: P(mindestens eine Sechs)', '3 rolls of a die: P(at least one six)'), rolls(3, (f) => f.indexOf(6) >= 0), 216),
      () => prob(L('Drei Würfel: P(alle verschieden)', 'Three dice: P(all different)'), rolls(3, (f) => f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2]), 216),
      () => exactly(6, rng.int(0, 6)),
      () => {
        const s = rng.int(4, 9);
        return prob(L('Drei Würfel: P(Augensumme ' + s + ')', 'Three dice: P(sum ' + s + ')'), rolls(3, (f) => f[0] + f[1] + f[2] === s), 216);
      },
      () => {
        const m = rng.int(2, 5);
        return prob(L('Zwei Würfel: P(beide mindestens ' + m + ')', 'Two dice: P(both at least ' + m + ')'), twoDice((i, j) => i >= m && j >= m), 36);
      }
    ])();
  }

  const CATEGORIES = [
    { id: 'fractions', title: () => L('Brüche, Dezimalzahlen, Prozente', 'Fractions, decimals, percentages'), gen: fractionTask },
    { id: 'products', title: () => L('Produkte', 'Products'), gen: productTask },
    { id: 'percent', title: () => L('Prozent von Beträgen', 'Percentages of amounts'), gen: percentTask },
    { id: 'powers', title: () => L('Quadrate und Potenzen', 'Squares and powers'), gen: powerTask },
    { id: 'ev', title: () => L('Erwartungswerte von Wetten', 'Expected values of bets'), gen: evTask },
    { id: 'dice', title: () => L('Würfel und Münzen', 'Dice and coins'), gen: diceTask }
  ];
  const CAT_IDS = CATEGORIES.map((c) => c.id);
  const catTitle = (id) => (id === 'mixed' ? L('Gemischt', 'Mixed') : CATEGORIES.find((c) => c.id === id).title());

  function makeTask(cat, stage, rng) {
    return CATEGORIES.find((c) => c.id === cat).gen(rng, stage);
  }

  // ---------- Rounds and scoring ----------

  // The stage after an answer: three right ones in a row raise it, a wrong or skipped one lowers it.
  function nextStage(stage, run, correct) {
    if (!correct) return { stage: Math.max(1, stage - 1), run: 0 };
    const r = run + 1;
    if (r < UP_AFTER) return { stage, run: r };
    return { stage: Math.min(STAGES, stage + 1), run: 0 };
  }

  // SL.store.extra('sprint'):
  //   stages: { fractions: 1…5, … } – the stage each category has reached
  //   stats:  { fractions: { answered, correct, ms }, … } – every finished round; ms: time spent on the answers
  //   best:   { 'mixed-60': { points, correct, answered, day }, 'products-120': …, … } – per category (or mixed) and length
  //   rounds: finished rounds; recent: the last RECENT of them, [{ day, cat, dur, points, correct, answered }]
  //   choice: { cat, dur } – the settings of the last round

  const stored = () => SL.store.extra(KEY);

  // Before writing: parts that are not of the right type (damaged data) start empty.
  function repair(d) {
    ['stages', 'stats', 'best', 'choice'].forEach((k) => { if (!isRecord(d[k])) d[k] = {}; });
    if (!Array.isArray(d.recent)) d.recent = [];
    return d;
  }

  // For writing: creates the object on first use.
  const data = () => repair(SL.store.extra(KEY, () => ({ stages: {}, stats: {}, best: {}, rounds: 0, recent: [], choice: { cat: 'mixed', dur: 60 } })));

  function stageOf(d, cat) {
    const s = d && isRecord(d.stages) ? d.stages[cat] : null;
    return Number.isInteger(s) && s >= 1 && s <= STAGES ? s : 1;
  }

  function statOf(d, cat) {
    const s = d && isRecord(d.stats) && isRecord(d.stats[cat]) ? d.stats[cat] : {};
    const answered = count(s.answered);
    return { answered, correct: Math.min(count(s.correct), answered), ms: count(s.ms) };
  }

  function bestOf(d, key) {
    const b = d && isRecord(d.best) ? d.best[key] : null;
    if (!isRecord(b) || !Number.isFinite(b.points)) return null;
    return { points: count(b.points), correct: count(b.correct), answered: count(b.answered), day: typeof b.day === 'string' ? b.day : null };
  }

  function choiceOf(d) {
    const c = d && isRecord(d.choice) ? d.choice : {};
    return { cat: c.cat === 'mixed' || CAT_IDS.includes(c.cat) ? c.cat : 'mixed', dur: DURATIONS.includes(c.dur) ? c.dur : 60 };
  }

  // A round as it starts: the stages of every category as stored, nothing answered yet.
  function newRound(cat, dur, d, now) {
    const round = { cat, dur, end: now + dur * 1000, stages: {}, before: {}, runs: {}, results: [], last: null };
    CAT_IDS.forEach((c) => {
      round.stages[c] = stageOf(d, c);
      round.before[c] = round.stages[c];
      round.runs[c] = 0;
    });
    return round;
  }

  // The next task: of the round's category, or in a mixed round of any other category than the last one,
  // and never the same prompt twice in a row.
  function nextTask(round, rng) {
    const cat = round.cat === 'mixed' ? rng.pick(CAT_IDS.filter((c) => c !== round.last)) : round.cat;
    const previous = round.results.length ? round.results[round.results.length - 1].prompt : null;
    let t = makeTask(cat, round.stages[cat], rng);
    for (let i = 0; i < 6 && t.prompt === previous; i += 1) t = makeTask(cat, round.stages[cat], rng);
    return t;
  }

  // Enters an answer (or a skip) into the round: the result is kept and the category's stage moves.
  function enter(round, t, given, correct, skipped, ms) {
    const before = round.stages[t.cat];
    const next = nextStage(before, round.runs[t.cat] || 0, !!correct);
    round.stages[t.cat] = next.stage;
    round.runs[t.cat] = next.run;
    round.last = t.cat;
    round.results.push({ cat: t.cat, stage: t.stage, prompt: t.prompt, show: t.show, given: given || '', correct: !!correct, skipped: !!skipped, ms: Math.max(0, Math.round(ms || 0)) });
    return { points: correct ? t.stage : 0, before, after: next.stage };
  }

  /*
   * The score of a round: points (each right answer counts its stage), right, wrong and skipped answers,
   * accuracy (right ÷ answered, skipped ones included), time, and the same per category.
   */
  function summarise(results) {
    const s = { points: 0, correct: 0, wrong: 0, skipped: 0, answered: 0, accuracy: NaN, ms: 0, byCat: {} };
    results.forEach((r) => {
      const c = s.byCat[r.cat] || (s.byCat[r.cat] = { answered: 0, correct: 0, ms: 0 });
      s.answered += 1;
      c.answered += 1;
      s.ms += r.ms;
      c.ms += r.ms;
      if (r.correct) {
        s.correct += 1;
        c.correct += 1;
        s.points += r.stage;
      } else if (r.skipped) {
        s.skipped += 1;
      } else {
        s.wrong += 1;
      }
    });
    if (s.answered) s.accuracy = s.correct / s.answered;
    return s;
  }

  /*
   * Stores a finished round: stages, statistics, the best result and the list of recent rounds. A round
   * without a single answer is not stored. Returns { summary, recorded, key, previous, best, first }:
   * previous is the best before this round, best whether this round beat it.
   */
  function recordRound(d, round, day) {
    const s = summarise(round.results);
    const key = round.cat + '-' + round.dur;
    const previous = bestOf(d, key);
    if (!s.answered) return { summary: s, recorded: false, key, previous, best: false, first: false };
    repair(d);
    CAT_IDS.forEach((c) => { d.stages[c] = round.stages[c]; });
    Object.keys(s.byCat).forEach((c) => {
      const old = statOf(d, c);
      const add = s.byCat[c];
      d.stats[c] = { answered: old.answered + add.answered, correct: old.correct + add.correct, ms: old.ms + add.ms };
    });
    const best = !previous || s.points > previous.points;
    if (best) d.best[key] = { points: s.points, correct: s.correct, answered: s.answered, day };
    d.rounds = count(d.rounds) + 1;
    d.recent.push({ day, cat: round.cat, dur: round.dur, points: s.points, correct: s.correct, answered: s.answered });
    while (d.recent.length > RECENT) d.recent.shift();
    return { summary: s, recorded: true, key, previous, best: best && s.points > 0, first: !previous };
  }

  function statusText() {
    const d = stored();
    if (!d) return null;
    const best = bestOf(d, 'mixed-60');
    if (best && best.points) return L('Bestwert ' + best.points + ' Punkte (60 s)', 'Best ' + best.points + ' points (60 s)');
    const rounds = count(d.rounds);
    return rounds ? L(rounds + (rounds === 1 ? ' Runde' : ' Runden') + ' gespielt', rounds + (rounds === 1 ? ' round' : ' rounds') + ' played') : null;
  }

  const clockText = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  const seconds = (ms) => num(ms / 1000, 1) + ' s';

  // ---------- Texts ----------

  const TITLE = L('Zahlensprint', 'Number sprint');
  const LEAD = L('Kopfrechnen gegen die Uhr: Brüche und Prozente, Produkte, Potenzen, Erwartungswerte und Wahrscheinlichkeiten mit Würfeln und Münzen. Wer schnell und sicher überschlägt, erkennt ein gutes oder schlechtes Geschäft, bevor es weg ist.',
    'Mental arithmetic against the clock: fractions and percentages, products, powers, expected values and probabilities with dice and coins. If you estimate quickly and reliably, you spot a good or a bad trade before it is gone.');

  // The number pad: [key, label, German name, English name].
  const PAD = [
    ['7', '7'], ['8', '8'], ['9', '9'], ['back', '⌫', 'Zeichen löschen', 'Delete a character'],
    ['4', '4'], ['5', '5'], ['6', '6'], ['/', '/', 'Bruchstrich', 'Fraction bar'],
    ['1', '1'], ['2', '2'], ['3', '3'], ['%', '%', 'Prozent', 'Percent'],
    ['−', '−', 'Minus', 'Minus'], ['0', '0'], ['dec', null, 'Komma', 'Decimal point'], ['ok', 'OK', 'Prüfen', 'Check']
  ];

  /*
   * The line under the entry: the value it is read as ("= 0,139" for 5/36; both readings of "1.024") – but never
   * for an entry in a form the task does not take, where it would do the asked conversion or calculation for
   * the learner; the line then says which form is wanted. A percentage task shows no value at all: "70 %" read
   * as "= 0,7" would only confuse.
   */
  function previewText(t, entry) {
    if (!entry) return '';
    if (formError(t, entry)) {
      if (t.format === 'decimal' && /[\/%]/.test(entry)) return L('als Dezimalzahl, ohne / und %', 'as a decimal, without / or %');
      if (t.format === 'percent' && /\//.test(entry)) return L('in Prozent, ohne /', 'as a percentage, without /');
      return L('eine einzelne Zahl, keine Rechnung', 'a single number, not a calculation');
    }
    const r = SL.expr.evaluate(entry);
    const group = ambiguousGroup(entry);
    const alt = group ? SL.expr.evaluate(entry.replace(group, group.replace(/[.,]/, ''))) : null;
    if (r.ok && alt && alt.ok) return '= ' + num(r.value, 6) + L(' oder ', ' or ') + num(alt.value, 6);
    if (r.ok && t.format !== 'percent' && num(r.value, 6) !== entry.replace(/^-/, '−')) return '= ' + num(r.value, 6);
    return '';
  }

  // ---------- Page ----------

  const stat = (value, label, extra) => h('div', { class: 'sprint-stat' }, h('strong', null, String(value)), h('span', null, label), extra || null);

  // What a category's card says below its name: the stage, how it went so far and the best results.
  function catMeta(d, c) {
    const lines = [];
    if (c === 'mixed') {
      lines.push(L('alle sechs Kategorien', 'all six categories'));
    } else {
      const s = statOf(d, c);
      lines.push(L('Stufe ', 'Stage ') + stageOf(d, c) + (s.answered ? ' · ' + pct(s.correct / s.answered, 0) + L(' richtig', ' right') + ' · ' + seconds(s.ms / s.answered) : ''));
    }
    const b60 = bestOf(d, c + '-60');
    const b120 = bestOf(d, c + '-120');
    if (b60 || b120) lines.push(L('Bestwert ', 'Best ') + (b60 ? b60.points : '–') + ' / ' + (b120 ? b120.points : '–') + ' (60 / 120 s)');
    return lines.map((t) => h('span', { class: 'sprint-cat-meta' }, t));
  }

  // The last finished rounds, newest first, as stored (damaged entries are left out): [{ day, cat, dur, points, correct, answered }].
  function recentRounds(d, max) {
    const list = d && Array.isArray(d.recent) ? d.recent : [];
    return list.filter((r) => isRecord(r) && (r.cat === 'mixed' || CAT_IDS.includes(r.cat)) && DURATIONS.includes(r.dur) && typeof r.day === 'string')
      .map((r) => ({ day: r.day, cat: r.cat, dur: r.dur, points: count(r.points), answered: count(r.answered), correct: Math.min(count(r.correct), count(r.answered)) }))
      .slice(-max).reverse();
  }

  // '2026-11-11' as "11. Nov." or "11 Nov".
  function dayText(day) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!m) return day;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(SL.lang === 'en' ? 'en-GB' : 'de-DE', { day: 'numeric', month: 'short' });
  }

  function render(el, id) {
    if (id !== undefined) return false;
    const crumbs = breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: 'Training', href: '#/training' }, { label: TITLE }]);
    const page = h('div', { class: 'sprint-page' });
    el.append(crumbs, page);
    // Stops the running round's clock and key handling; null while no round runs.
    let stop = null;
    const fine = () => !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);

    function show(nodes) {
      clear(page);
      nodes.forEach((node) => { if (node) page.appendChild(node); });
      typeset(page);
      window.scrollTo(0, 0);
    }

    function focusPage(title, lines, reference) {
      SL.tutor.setFocus({
        id: 'sprint:' + title,
        label: TITLE,
        alive: () => page.isConnected,
        snapshot: () => SL.tutor.activityContext({
          mode: 'sprint',
          where: 'Training › Number sprint',
          title,
          description: 'Number sprint: timed rounds of 60 or 120 seconds of mental arithmetic in six categories (fractions, decimals and percentages; products; percentages of amounts; squares and powers; expected values of simple bets; probabilities with dice and coins). Each category has a stage from 1 to 5 that adapts: three right answers in a row raise it, a wrong or skipped one lowers it. Points: each right answer counts its stage.',
          state: lines,
          unlocked: true,
          reference
        })
      });
    }

    // ----- Start: settings, records, the rules -----

    function drawStart() {
      const d = stored();
      let choice = choiceOf(d);
      const recent = recentRounds(d, 5);
      const tiles = h('div', { class: 'sprint-stats' });
      const drawTiles = () => {
        clear(tiles);
        const best = bestOf(d, choice.cat + '-' + choice.dur);
        const total = CAT_IDS.reduce((acc, c) => {
          const s = statOf(d, c);
          return { answered: acc.answered + s.answered, correct: acc.correct + s.correct };
        }, { answered: 0, correct: 0 });
        tiles.append(
          stat(best ? best.points : '–', L('Bestwert: ', 'Best: ') + catTitle(choice.cat) + ', ' + choice.dur + ' s'),
          stat(count(d && d.rounds), L('Runden gespielt', 'rounds played')),
          stat(total.answered ? pct(total.correct / total.answered, 0) : '–', L('Genauigkeit über alle Runden', 'accuracy over all rounds')));
      };
      const duration = SL.ui.segmented({
        label: L('Dauer', 'Duration'),
        value: choice.dur,
        options: DURATIONS.map((s) => ({ value: s, label: s + ' s' })),
        onChange: (v) => {
          choice = { cat: choice.cat, dur: v };
          drawTiles();
        }
      });
      const catButtons = ['mixed'].concat(CAT_IDS).map((c) => h('button', {
        type: 'button',
        class: 'sprint-cat' + (c === choice.cat ? ' is-active' : ''),
        'aria-pressed': String(c === choice.cat),
        onClick: () => {
          choice = { cat: c, dur: choice.dur };
          catButtons.forEach((b, i) => {
            const on = (i === 0 ? 'mixed' : CAT_IDS[i - 1]) === c;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', String(on));
          });
          drawTiles();
        }
      }, h('span', { class: 'sprint-cat-title' }, catTitle(c)), catMeta(d, c)));
      drawTiles();

      show([
        h('header', { class: 'page-head' },
          h('p', { class: 'eyebrow' }, 'Training'),
          h('h1', null, TITLE),
          h('p', { class: 'lead' }, LEAD)),
        h('section', { class: 'sprint-setup' },
          duration.el,
          h('div', { class: 'control' },
            h('span', { class: 'control-head' }, h('span', { class: 'control-label' }, L('Kategorie', 'Category'))),
            h('div', { class: 'sprint-cats', role: 'group', 'aria-label': L('Kategorie', 'Category') }, catButtons))),
        h('div', { class: 'actions' }, button(L('Sprint starten', 'Start the sprint'), () => run(choice.cat, choice.dur), 'btn-primary btn-large')),
        tiles,
        recent.length ? h('section', { class: 'sprint-section' },
          h('h2', null, L('Letzte Runden', 'Recent rounds')),
          h('div', { class: 'table-scroll' }, SL.ui.statTable([L('Tag', 'Day'), L('Kategorie', 'Category'), L('Punkte', 'Points'), L('Richtig', 'Right')],
            recent.map((r) => [dayText(r.day), catTitle(r.cat) + ', ' + r.dur + ' s', String(r.points), r.correct + '/' + r.answered])))) : null,
        h('section', { class: 'sprint-section' },
          h('h2', null, L('So wird gezählt', 'How it is scored')),
          h('ul', { class: 'sprint-rules' },
            h('li', null, h('strong', null, L('Punkte: ', 'Points: ')), L('Jede richtige Antwort zählt so viel wie ihre Stufe, 1 bis 5. Falsche und übersprungene Antworten bringen keine Punkte, senken aber die Genauigkeit.', 'each right answer counts as much as its stage, 1 to 5. Wrong and skipped answers score nothing but lower your accuracy.')),
            h('li', null, h('strong', null, L('Die Stufe passt sich an: ', 'The stage adapts: ')), L('Drei richtige Antworten in Folge machen eine Kategorie eine Stufe schwerer, eine falsche oder übersprungene eine Stufe leichter. Die Stufen bleiben von Runde zu Runde erhalten.', 'three right answers in a row make a category one stage harder, a wrong or skipped one one stage easier. The stages carry over from round to round.')),
            h('li', null, h('strong', null, L('Genau oder mit Toleranz: ', 'Exact or within a tolerance: ')), L('Die meisten Aufgaben wollen das exakte Ergebnis; Brüche wie 5/36 und Prozente wie 12,5 % sind erlaubt. Fragt eine Aufgabe nach einer Dezimalzahl oder nach Prozent, zählt nur diese Form – 7/10 als Dezimalzahl ist 0,7, nicht 7/10. Eine Antwort ist eine Zahl, keine Rechnung. Wo gerundet oder geschätzt wird, steht die Toleranz unter der Aufgabe.', 'most tasks want the exact result; fractions such as 5/36 and percentages such as 12.5% are fine. Where a task asks for a decimal or a percentage, only that form counts – 7/10 as a decimal is 0.7, not 7/10. An answer is a number, not a calculation. Where you round or estimate, the tolerance is shown below the task.')),
            h('li', null, h('strong', null, L('Eingabe: ', 'Input: ')), L('Tippe auf den Ziffernblock oder nimm die Tastatur: Ziffern, Komma, / und %, Minus. Enter prüft, die Rücktaste löscht ein Zeichen, Esc die ganze Eingabe.', 'tap the number pad or use the keyboard: digits, decimal point, / and %, minus. Enter checks, Backspace deletes a character, Esc the whole entry.')),
            h('li', null, h('strong', null, L('Abbrechen: ', 'Stopping: ')), L('Eine abgebrochene Runde zählt nicht.', 'a round you stop early does not count.'))))]);

      const lines = [catTitle(choice.cat) + ', ' + choice.dur + ' s selected'].concat(CATEGORIES.map((c) => {
        const s = statOf(d, c.id);
        return c.id + ': stage ' + stageOf(d, c.id) + (s.answered ? ', ' + s.correct + ' of ' + s.answered + ' right so far' : ', not played yet');
      }));
      focusPage('Start', lines, '');
    }

    // ----- A running round -----

    function run(cat, dur) {
      const d = data();
      d.choice = { cat, dur };
      SL.store.save();
      const rng = SL.random.createRng();
      const round = newRound(cat, dur, d, Date.now());
      let current = null;
      let entry = '';
      let timer = null;

      const clock = h('div', { class: 'sprint-clock', role: 'timer', 'aria-label': L('Verbleibende Zeit', 'Time left') }, clockText(dur * 1000));
      const score = h('div', { class: 'sprint-score' });
      const fill = h('div', { class: 'sprint-time-fill' });
      const meta = h('p', { class: 'sprint-meta' });
      const prompt = h('p', { class: 'sprint-prompt' });
      const note = h('p', { class: 'sprint-note' });
      const display = h('output', { class: 'sprint-display', 'aria-label': L('Deine Eingabe', 'Your entry') });
      const unit = h('span', { class: 'sprint-unit' });
      const preview = h('p', { class: 'sprint-preview' });
      const feedback = h('p', { class: 'sprint-feedback', 'aria-live': 'polite' });
      const card = h('div', { class: 'sprint-task' }, meta, prompt, note, h('div', { class: 'sprint-entry' }, display, unit), preview);
      const keys = {};
      const pad = h('div', { class: 'sprint-pad', role: 'group', 'aria-label': L('Ziffernblock', 'Number pad') }, PAD.map((k) => {
        const label = k[0] === 'dec' ? L(',', '.') : k[1];
        const b = h('button', {
          type: 'button',
          class: 'sprint-key' + (k[0] === 'ok' ? ' is-ok' : /^\d$/.test(k[0]) ? '' : ' is-op'),
          'aria-label': k[2] ? L(k[2], k[3]) : label,
          onMousedown: (e) => e.preventDefault(),
          onClick: () => press(k[0])
        }, label);
        keys[k[0]] = b;
        return b;
      }));
      const skipBtn = h('button', { type: 'button', class: 'btn btn-small btn-ghost sprint-skip', onMousedown: (e) => e.preventDefault(), onClick: () => skip() }, L('Überspringen', 'Skip'));
      const quitBtn = h('button', { type: 'button', class: 'btn btn-small btn-ghost', onMousedown: (e) => e.preventDefault(), onClick: () => quit() }, L('Runde abbrechen', 'Stop the round'));

      function drawScore() {
        const s = summarise(round.results);
        score.innerHTML = '<strong>' + s.points + '</strong> ' + L('Punkte', 'points') + ' · ' + s.correct + ' ✓' + (s.wrong + s.skipped ? ' · ' + (s.wrong + s.skipped) + ' ✗' : '');
      }

      function drawEntry() {
        display.textContent = entry;
        preview.textContent = current ? previewText(current.task, entry) : '';
      }

      function setFeedback(kind, text) {
        feedback.className = 'sprint-feedback is-' + kind;
        feedback.textContent = text;
      }

      // The task card lights up green or red; a fresh animation for every answer.
      function flash(ok) {
        card.classList.remove('is-ok', 'is-bad');
        void card.offsetWidth;
        card.classList.add(ok ? 'is-ok' : 'is-bad');
      }

      function showTask() {
        const t = nextTask(round, rng);
        current = { task: t, shown: Date.now() };
        entry = '';
        meta.textContent = catTitle(t.cat) + ' · ' + L('Stufe ', 'Stage ') + t.stage;
        prompt.textContent = t.prompt;
        note.textContent = t.note;
        unit.textContent = t.unit;
        drawEntry();
      }

      function answer(given, correct, skipped) {
        const t = current.task;
        const moved = enter(round, t, given, correct, skipped, Date.now() - current.shown);
        const stageNote = moved.after > moved.before ? L(' · jetzt Stufe ', ' · now stage ') + moved.after
          : moved.after < moved.before ? L(' · jetzt Stufe ', ' · now stage ') + moved.after : '';
        if (correct) setFeedback('ok', '✓ ' + L('Richtig', 'Right') + ' +' + t.stage + stageNote);
        else if (skipped) setFeedback('bad', L('Übersprungen – richtig: ', 'Skipped – answer: ') + t.show + stageNote);
        else setFeedback('bad', '✗ ' + L('Richtig: ', 'Answer: ') + t.show + L(' · deine Antwort: ', ' · yours: ') + given + stageNote);
        flash(correct);
        drawScore();
        showTask();
      }

      function submit() {
        if (!current || !entry) return;
        const res = check(current.task, entry);
        if (!res.valid) {
          setFeedback('warn', res.error);
          return;
        }
        answer(entry, res.correct, false);
      }

      function skip() {
        if (!current) return;
        answer('', false, true);
        // Reached with Tab and Enter: give the focus back, so the next Enter checks the next answer.
        if (document.activeElement === skipBtn) skipBtn.blur();
      }

      function press(k) {
        if (!current) return;
        if (k === 'ok') {
          submit();
          return;
        }
        if (k === 'back') entry = entry.slice(0, -1);
        else if (k === 'clear') entry = '';
        else if (entry.length < MAX_ENTRY) entry += k === 'dec' ? L(',', '.') : k;
        drawEntry();
      }

      // Keys anywhere on the page, except in a text field (the tutor panel has one).
      function onKey(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target;
        if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''))) return;
        // Enter on a button reached with Tab (Skip, Stop, a pad key) belongs to that button.
        if (e.key === 'Enter' && target && /^(BUTTON|A)$/.test(target.tagName || '')) return;
        let k = null;
        let typed = null;
        if (/^[0-9]$/.test(e.key)) k = e.key;
        else if (e.key === ',' || e.key === '.') {
          k = 'dec';
          typed = e.key;
        } else if (e.key === '/' || e.key === '%') k = e.key;
        else if (e.key === '-' || e.key === '−') k = '−';
        else if (e.key === 'Backspace') k = 'back';
        else if (e.key === 'Escape' || e.key === 'Delete') k = 'clear';
        else if (e.key === 'Enter') k = 'ok';
        if (!k) return;
        e.preventDefault();
        if (typed && entry.length < MAX_ENTRY) {
          entry += typed;
          drawEntry();
        } else {
          press(k);
        }
        const b = keys[k];
        if (b) {
          b.classList.remove('is-pressed');
          void b.offsetWidth;
          b.classList.add('is-pressed');
        }
      }

      function tick() {
        const left = round.end - Date.now();
        if (left <= 0) {
          finish();
          return;
        }
        clock.textContent = clockText(left);
        clock.classList.toggle('is-low', left <= 10000);
        fill.style.width = (100 * left / (dur * 1000)).toFixed(2) + '%';
      }

      function finish() {
        if (stop) stop();
        current = null;
        const rec = recordRound(data(), round, SL.store.dayKey());
        if (rec.recorded) {
          SL.store.save();
          SL.store.logActivity();
        }
        drawEnd(round, rec);
      }

      function quit() {
        if (stop) stop();
        current = null;
        drawStart();
      }

      crumbs.hidden = true;
      show([h('div', { class: 'sprint-run' },
        h('div', { class: 'sprint-bar' }, clock, score, skipBtn),
        h('div', { class: 'sprint-time', 'aria-hidden': 'true' }, fill),
        card,
        feedback,
        pad,
        h('div', { class: 'sprint-foot' }, quitBtn, fine() ? h('span', { class: 'muted small' }, L('Tastatur: Ziffern, Enter prüft, Esc leert', 'Keyboard: digits, Enter checks, Esc clears')) : null))]);
      // No tutor while the clock runs (its button would also cover the number pad on a phone).
      SL.tutor.setFocus(null);
      document.addEventListener('keydown', onKey);
      timer = setInterval(tick, 100);
      stop = () => {
        clearInterval(timer);
        document.removeEventListener('keydown', onKey);
        crumbs.hidden = false;
        stop = null;
      };
      drawScore();
      showTask();
      tick();
    }

    // ----- After the round -----

    function drawEnd(round, rec) {
      const s = rec.summary;
      const missed = round.results.filter((r) => !r.correct);
      const record = rec.best
        ? h('span', { class: 'chip chip-ok sprint-record' }, rec.first ? L('erster Bestwert', 'first best') : L('neuer Bestwert', 'new best'))
        : null;
      const bestNow = bestOf(stored(), rec.key);
      const used = CAT_IDS.filter((c) => s.byCat[c]);
      const rows = used.map((c) => {
        const b = s.byCat[c];
        const before = round.before[c];
        const after = round.stages[c];
        return [catTitle(c), b.correct + '/' + b.answered, before === after ? String(after) : before + ' → ' + after];
      });
      const again = button(L('Noch eine Runde', 'Another round'), () => run(round.cat, round.dur), 'btn-primary');
      const actions = h('div', { class: 'actions sprint-cooldown' },
        again,
        button(L('Einstellungen ändern', 'Change the settings'), drawStart, 'btn-ghost'),
        h('a', { class: 'btn btn-ghost', href: '#/training' }, L('Zum Training', 'To training')));
      // An Enter or a tap meant for the last task must not start the next round or leave the page:
      // the buttons wait a moment before they take input (and the focus).
      const buttons = Array.from(actions.querySelectorAll('button'));
      buttons.forEach((b) => { b.disabled = true; });
      setTimeout(() => {
        actions.classList.remove('sprint-cooldown');
        buttons.forEach((b) => { b.disabled = false; });
        if (fine() && again.isConnected && (!document.activeElement || document.activeElement === document.body)) again.focus();
      }, COOLDOWN);
      show([
        h('header', { class: 'page-head' },
          h('p', { class: 'eyebrow' }, TITLE + ' · ' + catTitle(round.cat) + ' · ' + round.dur + ' s'),
          h('h1', null, L('Zeit!', 'Time!')),
          h('p', { class: 'lead' }, rec.recorded
            ? L(s.correct + ' von ' + s.answered + ' Aufgaben richtig, ' + s.points + ' Punkte.', s.correct + ' of ' + s.answered + ' tasks right, ' + s.points + ' points.') +
              (rec.best && !rec.first ? L(' Das ist dein neuer Bestwert – vorher ' + rec.previous.points + '.', ' That is your new best – before, it was ' + rec.previous.points + '.') : '')
            : L('In dieser Runde hast du keine Aufgabe beantwortet; sie zählt nicht.', 'You answered no task in this round, so it does not count.'))),
        rec.recorded ? h('div', { class: 'sprint-stats' },
          stat(s.points, L('Punkte', 'points'), record),
          stat(pct(s.accuracy, 0), L('Genauigkeit (' + s.correct + ' von ' + s.answered + ')', 'accuracy (' + s.correct + ' of ' + s.answered + ')')),
          stat(seconds(s.ms / s.answered), L('Zeit pro Aufgabe', 'time per task')),
          stat(bestNow ? bestNow.points : '–', L('Bestwert in dieser Einstellung', 'best with these settings'))) : null,
        rows.length ? h('section', { class: 'sprint-section' },
          h('h2', null, L('Nach Kategorie', 'By category')),
          h('div', { class: 'table-scroll' }, SL.ui.statTable([L('Kategorie', 'Category'), L('Richtig', 'Right'), L('Stufe', 'Stage')], rows))) : null,
        missed.length ? h('section', { class: 'sprint-section' },
          h('h2', null, L('Zum Nachrechnen', 'Worth a second look')),
          h('ul', { class: 'sprint-missed' }, missed.map((r) => h('li', { class: 'sprint-miss' },
            h('span', { class: 'sprint-miss-prompt' }, r.prompt),
            h('span', { class: 'sprint-miss-answer' }, L('richtig: ', 'answer: ') + r.show + (r.skipped ? L(' (übersprungen)', ' (skipped)') : L(' · deine Antwort: ', ' · yours: ') + r.given)))))) : null,
        actions]);
      focusPage('Round finished', [
        catTitle(round.cat) + ', ' + round.dur + ' s: ' + s.points + ' points, ' + s.correct + ' of ' + s.answered + ' right, ' + s.skipped + ' skipped'
      ].concat(rows.map((r) => r[0] + ': ' + r[1] + ' right, stage ' + r[2])),
      missed.length ? 'Tasks answered wrongly or skipped: ' + missed.map((r) => r.prompt + ' = ' + r.show + (r.skipped ? ' (skipped)' : ' (learner typed ' + r.given + ')')).join('; ') : 'Every answer was right.');
    }

    drawStart();
    return () => { if (stop) stop(); };
  }

  // ---------- Registration ----------

  SL.tutor.registerMode('sprint', 'number sprint: timed mental arithmetic; the tutor is off while the clock runs and goes through the mistakes afterwards, with quick mental shortcuts');

  SL.registerRoute('sprint', { title: () => TITLE, render });

  SL.registerTool({
    id: 'sprint',
    order: 50,
    href: '#/sprint',
    mark: '×÷',
    title: TITLE,
    blurb: L('60 oder 120 Sekunden Kopfrechnen: Brüche, Prozente, Potenzen, Erwartungswerte und Würfel – mit Stufen, die sich dir anpassen.', '60 or 120 seconds of mental arithmetic: fractions, percentages, powers, expected values and dice – with stages that adapt to you.'),
    status: statusText
  });

  SL.sprint = {
    KEY,
    DURATIONS,
    STAGES,
    UP_AFTER,
    CATEGORIES,
    makeTask,
    check,
    previewText,
    nextStage,
    newRound,
    nextTask,
    enter,
    summarise,
    recordRound,
    stageOf,
    bestOf,
    statOf,
    choiceOf,
    recentRounds,
    ambiguousGroup,
    statusText,
    clockText
  };
})(window.SL = window.SL || {});
