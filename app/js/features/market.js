/* Market-making game: contracts, crowds of traders, the exact expected profit of a quote, and the inventory model. */
(function (SL) {
  'use strict';

  const L = SL.L;
  const KEY = 'market';
  const EPS = 1e-9;

  // Quotes in the modes "Making markets" and "Updating" lie on a grid of half points.
  const TICK = 0.5;
  // Mode 1: traders per round, each one informed with one of these probabilities.
  const TRADERS = 4;
  const SHARES = [0.2, 0.25, 0.3];

  // Conditional means come out of sums of fractions; rounding noise must not decide whether v > ask.
  const snap = (x) => Math.round(x * 1e9) / 1e9;
  const onGrid = (x) => snap(Math.round(x / TICK) * TICK);

  // ---------- Contracts (mode 1) ----------

  // Every ordered result of n dice, e.g. [[1, 1], [1, 2], …] for n = 2.
  function diceTuples(n) {
    let out = [[]];
    for (let i = 0; i < n; i += 1) {
      const next = [];
      out.forEach((t) => { for (let d = 1; d <= 6; d += 1) next.push(t.concat(d)); });
      out = next;
    }
    return out;
  }

  // Ordered draws of k cards from cards 1…n without replacement.
  function cardTuples(n, k) {
    let out = [[]];
    for (let i = 0; i < k; i += 1) {
      const next = [];
      out.forEach((t) => { for (let c = 1; c <= n; c += 1) if (!t.includes(c)) next.push(t.concat(c)); });
      out = next;
    }
    return out;
  }

  const sumOf = (xs) => xs.reduce((a, b) => a + b, 0);

  function choose(n, k) {
    let r = 1;
    for (let i = 1; i <= k; i += 1) r = (r * (n - k + i)) / i;
    return Math.round(r);
  }

  // An outcome of a contract: probability p, settlement value x, the signal s an informed trader may see
  // instead of x, and the parts it is made of (dice, cards), for the settlement text.
  const fromTuples = (tuples, value, signal) => tuples.map((parts) => ({ p: 1 / tuples.length, x: value(parts), s: signal ? signal(parts) : null, parts }));

  const list = (xs) => (xs.length < 2 ? String(xs[0]) : xs.slice(0, -1).join(', ') + L(' und ', ' and ') + xs[xs.length - 1]);

  // Poisson counts are cut off where the rest has probability below 1e-20; that rest is added to the last value.
  const POISSON_MEAN = 4;
  const POISSON_MAX = 40;

  /*
   * A contract: { id, width (the widest market allowed), title, text, en (for the tutor), signal?, outcomes(), show(outcome) }
   * signal: what an informed trader knows in a "signal" round, instead of the outcome itself.
   * Probabilities are computed exactly by listing every outcome.
   */
  const CONTRACTS = [
    {
      id: 'wuerfel', width: 1,
      title: L('Ein Würfel', 'One die'),
      text: L('Der Kontrakt zahlt die Augenzahl eines Würfels.', 'The contract pays the number shown by one die.'),
      en: 'the number shown by one fair die',
      outcomes: () => fromTuples(diceTuples(1), (d) => d[0]),
      show: (o) => L('Der Würfel zeigt ' + o.x + '.', 'The die shows ' + o.x + '.')
    },
    {
      id: 'w20', width: 4,
      title: L('Ein Zwanzigseiter', 'A twenty-sided die'),
      text: L('Der Kontrakt zahlt die Zahl, die ein fairer Würfel mit den Seiten 1 bis 20 zeigt.', 'The contract pays the number shown by a fair die with the faces 1 to 20.'),
      en: 'the number shown by a fair twenty-sided die (faces 1 to 20)',
      outcomes: () => fromTuples(Array.from({ length: 20 }, (_, i) => [i + 1]), (d) => d[0]),
      show: (o) => L('Der Zwanzigseiter zeigt ' + o.x + '.', 'The twenty-sided die shows ' + o.x + '.')
    },
    {
      id: 'summe2', width: 2,
      title: L('Augensumme zweier Würfel', 'Sum of two dice'),
      text: L('Der Kontrakt zahlt die Augensumme zweier Würfel.', 'The contract pays the sum of two dice.'),
      en: 'the sum of two fair dice',
      signal: { text: L('den ersten Würfel', 'the first die'), en: 'the first die' },
      outcomes: () => fromTuples(diceTuples(2), sumOf, (d) => d[0]),
      show: (o) => L('Die Würfel zeigen ' + list(o.parts) + ': Summe ' + o.x + '.', 'The dice show ' + list(o.parts) + ': sum ' + o.x + '.')
    },
    {
      id: 'summe3', width: 3,
      title: L('Augensumme dreier Würfel', 'Sum of three dice'),
      text: L('Der Kontrakt zahlt die Augensumme dreier Würfel.', 'The contract pays the sum of three dice.'),
      en: 'the sum of three fair dice',
      signal: { text: L('den ersten Würfel', 'the first die'), en: 'the first die' },
      outcomes: () => fromTuples(diceTuples(3), sumOf, (d) => d[0]),
      show: (o) => L('Die Würfel zeigen ' + list(o.parts) + ': Summe ' + o.x + '.', 'The dice show ' + list(o.parts) + ': sum ' + o.x + '.')
    },
    {
      id: 'max3', width: 1,
      title: L('Höchste von drei Würfeln', 'Highest of three dice'),
      text: L('Drei Würfel werden geworfen. Der Kontrakt zahlt die höchste Augenzahl.', 'Three dice are rolled. The contract pays the highest number shown.'),
      en: 'the maximum of three fair dice',
      outcomes: () => fromTuples(diceTuples(3), (d) => Math.max(...d)),
      show: (o) => L('Die Würfel zeigen ' + list(o.parts) + ': höchste Zahl ' + o.x + '.', 'The dice show ' + list(o.parts) + ': highest number ' + o.x + '.')
    },
    {
      id: 'kopf10', width: 2,
      title: L('Kopf in zehn Würfen', 'Heads in ten tosses'),
      text: L('Eine faire Münze wird zehnmal geworfen. Der Kontrakt zahlt, wie oft Kopf fällt.', 'A fair coin is tossed ten times. The contract pays the number of heads.'),
      en: 'the number of heads in ten tosses of a fair coin',
      signal: { text: L('die ersten fünf Würfe', 'the first five tosses'), en: 'the number of heads in the first five tosses' },
      // Heads in the first five and in the last five tosses: two independent binomial counts.
      outcomes: () => {
        const out = [];
        for (let a = 0; a <= 5; a += 1) {
          for (let b = 0; b <= 5; b += 1) out.push({ p: (choose(5, a) * choose(5, b)) / 1024, x: a + b, s: a, parts: [a, b] });
        }
        return out;
      },
      show: (o) => L('Kopf fällt ' + o.x + '-mal, davon ' + o.parts[0] + '-mal in den ersten fünf Würfen.', 'Heads come up ' + o.x + ' times, ' + o.parts[0] + ' of them in the first five tosses.')
    },
    {
      id: 'nochmal', width: 1,
      title: L('Ein Würfel mit zweiter Chance', 'A die with a second chance'),
      text: L('Ein Würfel wird geworfen. Zeigt er 1, 2 oder 3, wird einmal neu gewürfelt, und der zweite Wurf zählt. Der Kontrakt zahlt die Augenzahl, die am Ende zählt.',
        'A die is rolled. If it shows 1, 2 or 3, it is rolled once more and the second roll counts. The contract pays the number that counts in the end.'),
      en: 'one die that is rolled again once if the first roll shows 1, 2 or 3 (the second roll then counts)',
      signal: { text: L('den ersten Wurf', 'the first roll'), en: 'the first roll' },
      outcomes: () => {
        const out = [];
        for (let a = 1; a <= 6; a += 1) {
          if (a >= 4) out.push({ p: 1 / 6, x: a, s: a, parts: [a] });
          else for (let b = 1; b <= 6; b += 1) out.push({ p: 1 / 36, x: b, s: a, parts: [a, b] });
        }
        return out;
      },
      show: (o) => (o.parts.length === 1
        ? L('Der erste Wurf zeigt ' + o.x + ' und zählt.', 'The first roll shows ' + o.x + ' and counts.')
        : L('Der erste Wurf zeigt ' + o.parts[0] + ', der zweite ' + o.x + '.', 'The first roll shows ' + o.parts[0] + ', the second ' + o.x + '.'))
    },
    {
      id: 'poisson', width: 2,
      title: L('Ankünfte in zehn Minuten', 'Arrivals in ten minutes'),
      text: L('Kunden kommen als Poisson-Strom, im Mittel ' + POISSON_MEAN + ' in zehn Minuten. Der Kontrakt zahlt die Zahl der Ankünfte in den nächsten zehn Minuten.',
        'Customers arrive as a Poisson stream, on average ' + POISSON_MEAN + ' in ten minutes. The contract pays the number of arrivals in the next ten minutes.'),
      en: 'the number of arrivals in ten minutes of a Poisson stream with mean ' + POISSON_MEAN + ' per ten minutes',
      outcomes: () => {
        const out = [];
        let rest = 1;
        for (let k = 0; k < POISSON_MAX; k += 1) {
          const p = SL.stats.poissonPmf(k, POISSON_MEAN);
          out.push({ p, x: k, s: null, parts: [k] });
          rest -= p;
        }
        out.push({ p: Math.max(0, rest), x: POISSON_MAX, s: null, parts: [POISSON_MAX] });
        return out;
      },
      show: (o) => (o.x === 1 ? L('Es kommt 1 Kunde.', '1 customer arrives.') : L('Es kommen ' + o.x + ' Kunden.', o.x + ' customers arrive.'))
    },
    {
      id: 'produkt', width: 6,
      title: L('Produkt zweier Würfel', 'Product of two dice'),
      text: L('Der Kontrakt zahlt das Produkt der Augenzahlen zweier Würfel.', 'The contract pays the product of the numbers shown by two dice.'),
      en: 'the product of two fair dice',
      signal: { text: L('den ersten Würfel', 'the first die'), en: 'the first die' },
      outcomes: () => fromTuples(diceTuples(2), (d) => d[0] * d[1], (d) => d[0]),
      show: (o) => L('Die Würfel zeigen ' + list(o.parts) + ': Produkt ' + o.x + '.', 'The dice show ' + list(o.parts) + ': product ' + o.x + '.')
    },
    {
      id: 'min2', width: 1,
      title: L('Kleinere von zwei Würfeln', 'Lower of two dice'),
      text: L('Zwei Würfel werden geworfen. Der Kontrakt zahlt die kleinere Augenzahl.', 'Two dice are rolled. The contract pays the lower number shown.'),
      en: 'the minimum of two fair dice',
      outcomes: () => fromTuples(diceTuples(2), (d) => Math.min(...d)),
      show: (o) => L('Die Würfel zeigen ' + list(o.parts) + ': kleinere Zahl ' + o.x + '.', 'The dice show ' + list(o.parts) + ': lower number ' + o.x + '.')
    },
    {
      id: 'abstand', width: 1,
      title: L('Abstand zweier Würfel', 'Gap between two dice'),
      text: L('Zwei Würfel werden geworfen. Der Kontrakt zahlt den Abstand der Augenzahlen, die größere minus die kleinere.', 'Two dice are rolled. The contract pays the gap between the numbers, the higher minus the lower.'),
      en: 'the absolute difference of two fair dice',
      outcomes: () => fromTuples(diceTuples(2), (d) => Math.abs(d[0] - d[1])),
      show: (o) => L('Die Würfel zeigen ' + list(o.parts) + ': Abstand ' + o.x + '.', 'The dice show ' + list(o.parts) + ': gap ' + o.x + '.')
    },
    {
      id: 'karte', width: 2,
      title: L('Höhere von zwei Karten', 'Higher of two cards'),
      text: L('Aus zehn Karten mit den Zahlen 1 bis 10 werden zwei gezogen, ohne Zurücklegen. Der Kontrakt zahlt die höhere Zahl.', 'Two cards are drawn from ten cards numbered 1 to 10, without replacement. The contract pays the higher number.'),
      en: 'the higher of two cards drawn without replacement from ten cards numbered 1 to 10',
      signal: { text: L('die erste Karte', 'the first card'), en: 'the first card drawn' },
      outcomes: () => fromTuples(cardTuples(10, 2), (c) => Math.max(...c), (c) => c[0]),
      show: (o) => L('Gezogen: ' + list(o.parts) + '; die höhere Karte ist ' + o.x + '.', 'Drawn: ' + list(o.parts) + '; the higher card is ' + o.x + '.')
    }
  ];

  const contractById = (id) => CONTRACTS.find((c) => c.id === id) || null;

  // ---------- Exact expectations ----------

  /*
   * The outcomes of a contract as atoms { p, x, v, o }: v is what an informed trader expects the contract
   * to pay – the outcome itself, or in a signal round its conditional mean given the signal.
   */
  function atomsOf(contract, kind) {
    const raw = contract.outcomes();
    const bySignal = {};
    if (kind === 'signal' && contract.signal) {
      raw.forEach((o) => {
        const g = bySignal[o.s] || (bySignal[o.s] = { p: 0, px: 0 });
        g.p += o.p;
        g.px += o.p * o.x;
      });
    }
    return raw.map((o) => ({ p: o.p, x: o.x, v: kind === 'signal' && contract.signal ? snap(bySignal[o.s].px / bySignal[o.s].p) : o.x, o }));
  }

  function mean(atoms) {
    let m = 0;
    let total = 0;
    for (const a of atoms) {
      m += a.p * a.x;
      total += a.p;
    }
    return m / total;
  }

  // P(X = x) for every value, ascending: [{ x, p }].
  function distribution(atoms) {
    const by = new Map();
    atoms.forEach((a) => by.set(a.x, (by.get(a.x) || 0) + a.p));
    return Array.from(by, ([x, p]) => ({ x, p })).sort((a, b) => a.x - b.x);
  }

  // An informed trader buys when the contract is worth more to them than the ask, sells when it is worth
  // less than the bid, and otherwise passes. A noise trader buys or sells with probability 1/2 each.
  const informedAction = (v, bid, ask) => (v > ask + EPS ? 'buy' : v < bid - EPS ? 'sell' : 'pass');

  // P(this action | atom) for one trader who is informed with probability pi.
  function actionProb(atom, pi, action, bid, ask) {
    const informed = informedAction(atom.v, bid, ask) === action ? pi : 0;
    return informed + (action === 'pass' ? 0 : (1 - pi) / 2);
  }

  /*
   * One trader against the market bid/ask, averaged over the outcome. buySide is what the ask earns from
   * buyers, sellSide what the bid earns from sellers; perTrader = buySide + sellSide = noise + informed.
   */
  function sides(atoms, pi, bid, ask) {
    let total = 0;
    let mx = 0;
    let infBuy = 0;
    let infSell = 0;
    let pBuy = 0;
    let pSell = 0;
    for (const a of atoms) {
      total += a.p;
      mx += a.p * a.x;
      const act = informedAction(a.v, bid, ask);
      if (act === 'buy') {
        infBuy += a.p * (ask - a.x);
        pBuy += a.p;
      } else if (act === 'sell') {
        infSell += a.p * (a.x - bid);
        pSell += a.p;
      }
    }
    const mu = mx / total;
    const buySide = ((1 - pi) / 2) * (ask - mu) + pi * (infBuy / total);
    const sellSide = ((1 - pi) / 2) * (mu - bid) + pi * (infSell / total);
    return {
      buySide,
      sellSide,
      perTrader: buySide + sellSide,
      noise: (1 - pi) * (ask - bid) / 2,
      informed: pi * ((infBuy + infSell) / total),
      informedBuys: pBuy / total,
      informedSells: pSell / total
    };
  }

  // The exact expected profit of the market bid/ask against a crowd { traders, informed } (one unit per trader).
  function expected(atoms, crowd, bid, ask) {
    const s = sides(atoms, crowd.informed, bid, ask);
    const n = crowd.traders;
    return Object.assign({}, s, { total: n * s.perTrader, noiseTotal: n * s.noise, informedTotal: n * s.informed });
  }

  /*
   * The best market on the grid that is at most `width` wide (a wider market never earns less here:
   * noise traders pay half the width, informed traders trade less often and less badly).
   * Ties go to the market whose middle lies nearest the fair value, then to the lower one.
   */
  function bestQuote(atoms, crowd, width) {
    const xs = atoms.map((a) => a.x);
    const lo = Math.floor((Math.min(...xs) - width) / TICK) * TICK;
    const hi = Math.ceil(Math.max(...xs) / TICK) * TICK;
    const fair = mean(atoms);
    let best = null;
    for (let b = lo; b <= hi + EPS; b += TICK) {
      const bid = onGrid(b);
      const ask = onGrid(b + width);
      const e = expected(atoms, crowd, bid, ask);
      const off = Math.abs((bid + ask) / 2 - fair);
      if (!best || e.total > best.total + EPS || (Math.abs(e.total - best.total) <= EPS && off < best.off - EPS)) {
        best = { bid, ask, total: e.total, perTrader: e.perTrader, off };
      }
    }
    return best;
  }

  /*
   * The market that just breaks even against one trader (Glosten–Milgrom): the lowest ask that does not lose
   * to buyers on average, and the highest bid that does not lose to sellers. At that ask, ask = E[X | a buy
   * at the ask]. Both sides are piecewise linear and monotone in the price, so each root is found exactly
   * on the piece between two neighbouring values of v.
   */
  function breakEven(atoms, pi) {
    const vs = Array.from(new Set(atoms.map((a) => a.v))).sort((a, b) => a - b);
    const cuts = [-Infinity].concat(vs, [Infinity]);
    let ask = null;
    let bid = null;
    for (let j = 0; j + 1 < cuts.length && ask === null; j += 1) {
      // For an ask between cuts[j] and cuts[j + 1] the informed buy exactly when v >= cuts[j + 1].
      let w = 0;
      let wx = 0;
      for (const a of atoms) {
        const weight = (a.v >= cuts[j + 1] - EPS ? pi : 0) + (1 - pi) / 2;
        w += a.p * weight;
        wx += a.p * weight * a.x;
      }
      const root = wx / w;
      if (root >= cuts[j] - EPS && root <= cuts[j + 1] + EPS) ask = root;
    }
    for (let j = cuts.length - 1; j > 0 && bid === null; j -= 1) {
      // For a bid between cuts[j - 1] and cuts[j] the informed sell exactly when v <= cuts[j - 1].
      let w = 0;
      let wx = 0;
      for (const a of atoms) {
        const weight = (a.v <= cuts[j - 1] + EPS ? pi : 0) + (1 - pi) / 2;
        w += a.p * weight;
        wx += a.p * weight * a.x;
      }
      const root = wx / w;
      if (root >= cuts[j - 1] - EPS && root <= cuts[j] + EPS) bid = root;
    }
    return { bid, ask };
  }

  // The atoms reweighted by what was seen: trades [{ action, bid, ask }] of traders informed with probability pi.
  function posterior(atoms, pi, trades) {
    const out = atoms.map((a) => {
      let w = a.p;
      for (const t of trades) w *= actionProb(a, pi, t.action, t.bid, t.ask);
      return { p: w, x: a.x, v: a.v, o: a.o };
    });
    const total = out.reduce((s, a) => s + a.p, 0);
    if (!(total > 0)) return null;
    out.forEach((a) => { a.p /= total; });
    return out.filter((a) => a.p > 0);
  }

  /*
   * Whether this action of one trader tells anything about the outcome: true when its likelihood
   * P(action | outcome) differs between outcomes still possible. When every possible value lies on the same
   * side of the price, an informed trader acts the same whatever the outcome (or never acts so), and the
   * action leaves the distribution – and the fair value – exactly as it was.
   */
  function informative(atoms, pi, action, bid, ask) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const a of atoms) {
      if (!(a.p > 0)) continue;
      const l = actionProb(a, pi, action, bid, ask);
      if (l < lo) lo = l;
      if (l > hi) hi = l;
    }
    return hi - lo > EPS;
  }

  // P(informed | this action) for one trader: how much a fill should worry you.
  function informedGiven(atoms, pi, action, bid, ask) {
    let inf = 0;
    let all = 0;
    for (const a of atoms) {
      const pInf = informedAction(a.v, bid, ask) === action ? pi : 0;
      inf += a.p * pInf;
      all += a.p * actionProb(a, pi, action, bid, ask);
    }
    return all > 0 ? inf / all : 0;
  }

  // ---------- Mode 1: making markets ----------

  // The atoms of a contract never change, so they are listed once per contract and kind; nothing changes them.
  const atomCache = {};
  function roundAtoms(round) {
    const key = round.contract + ':' + round.kind;
    return atomCache[key] || (atomCache[key] = atomsOf(contractById(round.contract), round.kind));
  }

  // A new round; it differs from the last contract played. The seed fixes the outcome and the crowd.
  function makeRound(rng, previous) {
    const pool = CONTRACTS.filter((c) => c.id !== previous);
    const contract = rng.pick(pool.length ? pool : CONTRACTS);
    return {
      contract: contract.id,
      width: contract.width,
      traders: TRADERS,
      informed: rng.pick(SHARES),
      kind: contract.signal && rng.uniform() < 0.5 ? 'signal' : 'exact',
      seed: rng.int(1, 2147483646)
    };
  }

  // A market the player may quote: on the grid, ask above bid, at most `width` apart. Returns null or a reason.
  function quoteProblem(bid, ask, width) {
    if (!Number.isFinite(bid) || !Number.isFinite(ask)) return 'missing';
    if (Math.abs(onGrid(bid) - bid) > EPS || Math.abs(onGrid(ask) - ask) > EPS) return 'grid';
    if (ask <= bid + EPS) return 'order';
    if (ask - bid > width + EPS) return 'wide';
    return null;
  }

  // Index of the atom that a uniform number u in [0, 1) falls on.
  function pickAtom(atoms, u) {
    let c = 0;
    for (let i = 0; i < atoms.length; i += 1) {
      c += atoms[i].p;
      if (u < c) return i;
    }
    return atoms.length - 1;
  }

  /*
   * What happens to the market bid/ask: the outcome and every trader's type and choice are drawn from the
   * round's seed – the same whatever the player quotes – and each trader trades one unit or passes.
   */
  function settleRound(round, bid, ask) {
    const atoms = roundAtoms(round);
    const rng = SL.random.createRng(round.seed);
    const atom = atoms[pickAtom(atoms, rng.uniform())];
    const trades = [];
    let pnl = 0;
    for (let i = 0; i < round.traders; i += 1) {
      const informed = rng.uniform() < round.informed;
      const coin = rng.uniform() < 0.5;
      const action = informed ? informedAction(atom.v, bid, ask) : coin ? 'buy' : 'sell';
      const profit = action === 'buy' ? ask - atom.x : action === 'sell' ? atom.x - bid : 0;
      pnl += profit;
      trades.push({ informed, action, profit, bid, ask });
    }
    return { x: atom.x, v: atom.v, outcome: atom.o, trades, pnl };
  }

  /*
   * How a quote is judged: the best one; close to it – it earns at least 80 % of what the best market earns,
   * and falls short by at most 15 % of what noise traders pay at full width; or off. The share matters where
   * even the best market earns little: a market that earns nothing is never "close".
   */
  function verdictOf(gap, round, bestTotal) {
    if (gap <= 1e-6) return 'best';
    const scale = round.traders * (1 - round.informed) * round.width / 2;
    const share = bestTotal > 0 ? (bestTotal - gap) / bestTotal : 0;
    return gap <= 0.15 * scale && share >= 0.8 - 1e-9 ? 'close' : 'off';
  }

  // Everything the debrief shows about the decision, computed exactly.
  function analyseRound(round, bid, ask, result) {
    const atoms = roundAtoms(round);
    const crowd = { traders: round.traders, informed: round.informed };
    const yours = expected(atoms, crowd, bid, ask);
    const best = bestQuote(atoms, crowd, round.width);
    const gap = Math.max(0, best.total - yours.total);
    const afterBuy = posterior(atoms, round.informed, [{ action: 'buy', bid, ask }]);
    const afterSell = posterior(atoms, round.informed, [{ action: 'sell', bid, ask }]);
    const afterAll = result ? posterior(atoms, round.informed, result.trades) : null;
    return {
      fair: mean(atoms),
      yours,
      best,
      gap,
      verdict: verdictOf(gap, round, best.total),
      even: breakEven(atoms, round.informed),
      afterBuy: afterBuy ? mean(afterBuy) : null,
      afterSell: afterSell ? mean(afterSell) : null,
      afterAll: afterAll ? mean(afterAll) : null,
      informedIfBuy: informedGiven(atoms, round.informed, 'buy', bid, ask),
      informedIfSell: informedGiven(atoms, round.informed, 'sell', bid, ask),
      distribution: distribution(atoms)
    };
  }

  // ---------- Mode 2: updating ----------

  const UPDATE_SHARE = 0.25;
  const PER_STAGE = 2;

  const UPDATE_GAMES = [
    {
      id: 'wuerfel3', width: 2, parts: 3,
      title: L('Drei Würfel nacheinander', 'Three dice, one at a time'),
      text: L('Der Kontrakt zahlt die Augensumme dreier Würfel. Die Würfel werden einer nach dem anderen aufgedeckt.', 'The contract pays the sum of three dice. The dice are revealed one at a time.'),
      part: L('Würfel', 'Die'),
      en: 'the sum of three fair dice, revealed one die at a time',
      tuples: () => diceTuples(3)
    },
    {
      id: 'karten3', width: 3, parts: 3,
      title: L('Drei Karten aus zehn', 'Three cards out of ten'),
      text: L('Aus zehn Karten mit den Zahlen 1 bis 10 werden drei gezogen, ohne Zurücklegen. Der Kontrakt zahlt ihre Summe. Die Karten werden eine nach der anderen aufgedeckt.',
        'Three cards are drawn from ten cards numbered 1 to 10, without replacement. The contract pays their sum. The cards are revealed one at a time.'),
      part: L('Karte', 'Card'),
      en: 'the sum of three cards drawn without replacement from ten cards numbered 1 to 10, revealed one card at a time',
      tuples: () => cardTuples(10, 3)
    }
  ];

  const gameById = (id) => UPDATE_GAMES.find((g) => g.id === id) || null;
  const tupleCache = {};
  const tuplesOf = (game) => tupleCache[game.id] || (tupleCache[game.id] = game.tuples());

  // A new round of mode 2: the hidden outcome and the six traders are drawn now.
  function startUpdate(rng, previous) {
    const pool = UPDATE_GAMES.filter((g) => g.id !== previous);
    const game = rng.pick(pool.length ? pool : UPDATE_GAMES);
    const tuple = rng.pick(tuplesOf(game)).slice();
    const traders = [];
    for (let i = 0; i < game.parts * PER_STAGE; i += 1) traders.push({ informed: rng.uniform() < UPDATE_SHARE, buy: rng.uniform() < 0.5 });
    return { game: game.id, width: game.width, informed: UPDATE_SHARE, tuple, traders, quotes: [] };
  }

  const quotesInRound = (state) => gameById(state.game).parts * PER_STAGE;
  // Parts shown when quote number `step` (0, 1, …) is made: a reveal after every PER_STAGE traders.
  const revealedAt = (step) => Math.floor(step / PER_STAGE);

  /*
   * What the outcome may still be when `known` parts are shown and the first `seen` quotes have been traded
   * on: every remaining tuple, weighted by how likely it made the trades seen. Informed traders know the sum.
   */
  function updateAtoms(state, known, seen) {
    const game = gameById(state.game);
    const shown = state.tuple.slice(0, known);
    const trades = state.quotes.slice(0, seen);
    const atoms = [];
    for (const t of tuplesOf(game)) {
      let match = true;
      for (let i = 0; i < known; i += 1) if (t[i] !== shown[i]) { match = false; break; }
      if (match) {
        const x = sumOf(t);
        atoms.push({ p: 1, x, v: x });
      }
    }
    return posterior(atoms, state.informed, trades);
  }

  /*
   * The player's market for the next trader: the analysis at that moment (from what the player could know),
   * then the trader's choice. Returns the entry added to state.quotes; besides the numbers before the trade:
   * informative (whether the trade's likelihood depends on the sum, see informative), after (the fair value
   * once the trade is seen, with the same parts shown), bestAfter (the best market at that moment, before
   * any further reveal) and bestStays (whether the best market before the trade still earns the most), so
   * that the debrief says only what this round's numbers show.
   */
  function quoteUpdate(state, bid, ask) {
    const step = state.quotes.length;
    const known = revealedAt(step);
    const before = updateAtoms(state, known, step);
    const crowd = { traders: 1, informed: state.informed };
    const yours = expected(before, crowd, bid, ask);
    const best = bestQuote(before, crowd, state.width);
    const x = sumOf(state.tuple);
    const trader = state.traders[step];
    const action = trader.informed ? informedAction(x, bid, ask) : trader.buy ? 'buy' : 'sell';
    const entry = {
      step, known, bid, ask, action, informed: trader.informed,
      profit: action === 'buy' ? ask - x : action === 'sell' ? x - bid : 0,
      fair: mean(before),
      ev: yours.total,
      best: { bid: best.bid, ask: best.ask, ev: best.total },
      gap: Math.max(0, best.total - yours.total),
      informedIf: informedGiven(before, state.informed, action, bid, ask),
      informative: informative(before, state.informed, action, bid, ask)
    };
    state.quotes.push(entry);
    const afterAtoms = updateAtoms(state, known, step + 1);
    entry.after = mean(afterAtoms);
    const next = bestQuote(afterAtoms, crowd, state.width);
    entry.bestAfter = { bid: next.bid, ask: next.ask, ev: next.total };
    // The best market before the trade, judged after it: if it still earns the most, it stays optimal – a
    // different market from bestQuote is then only an equally good alternative (a tie), not a change.
    entry.bestStays = expected(afterAtoms, crowd, best.bid, best.ask).total >= next.total - EPS;
    return entry;
  }

  /*
   * What the trades of a finished round of mode 2 did to the fair value and to the best market, counted from
   * the entries themselves: { fills, informative, moved, quoteMoved, noise, passes } – fills (buys and sells);
   * of them informative (likelihood depends on the sum), moved (the fair value changed), quoteMoved (the best
   * market before the trade is no longer optimal – a tie with another market is no change); noise: fills that
   * told nothing; passes: traders who passed.
   */
  function updateLessons(state) {
    const fills = state.quotes.filter((q) => q.action !== 'pass');
    const changed = (q) => !q.bestStays;
    return {
      fills: fills.length,
      informative: fills.filter((q) => q.informative).length,
      moved: fills.filter((q) => Math.abs(q.after - q.fair) > 1e-9).length,
      quoteMoved: fills.filter((q) => q.informative && changed(q)).length,
      noise: fills.filter((q) => !q.informative).length,
      passes: state.quotes.length - fills.length
    };
  }

  // The round in numbers once every quote is in.
  function summariseUpdate(state) {
    const qs = state.quotes;
    const ev = sumOf(qs.map((q) => q.ev));
    const best = sumOf(qs.map((q) => q.best.ev));
    const pnl = sumOf(qs.map((q) => q.profit));
    return { ev, best, pnl, gap: Math.max(0, best - ev), share: best > EPS ? ev / best : null, luck: pnl - ev, x: sumOf(state.tuple) };
  }

  // ---------- Mode 3: inventory ----------

  /*
   * Thirty steps around a mid-price that moves up or down by sigma each step. In every step the bid at
   * distance db below the mid is filled with probability 1 − exp(−A e^(−κ db)) – a Poisson stream of
   * intensity A e^(−κδ) over one step, at most one fill per side – and the same for the ask. Fills move the
   * inventory by one unit; at the limit the side that would go beyond it is not quoted.
   */
  const INVENTORY = { start: 100, steps: 30, sigma: 1, A: 1.5, kappa: 1.5, gamma: 0.02, limit: 5, maxDistance: 3, distanceStep: 0.25 };

  const fillChance = (P, delta) => 1 - Math.exp(-P.A * Math.exp(-P.kappa * delta));
  const clampDistance = (P, d) => (d < 0 ? 0 : d > P.maxDistance ? P.maxDistance : d);

  /*
   * The Avellaneda–Stoikov benchmark at step t with inventory q, adapted to this discrete game: the formula's
   * reservation price r = s − q γ σ² (T − t) and total spread γ σ² (T − t) + (2/γ) ln(1 + γ/κ) around it, each
   * distance from the mid then clamped on its own to the range the player has (0 … maxDistance). Once the shift
   * exceeds half the spread, the clamp puts one side at the mid and the quotes are wider than the formula's
   * and no longer centred on r (shift and spread here are the formula's, before clamping). The game also fills
   * each side at most once per step and stops the inventory at the limit, which the formula does not know.
   * The symmetric strategy quotes half the zero-inventory spread on each side of the mid, whatever q.
   */
  function asQuote(P, q, t) {
    const rest = P.steps - t;
    const spread = P.gamma * P.sigma * P.sigma * rest + (2 / P.gamma) * Math.log(1 + P.gamma / P.kappa);
    const shift = q * P.gamma * P.sigma * P.sigma * rest;
    return { shift, spread, bid: clampDistance(P, spread / 2 + shift), ask: clampDistance(P, spread / 2 - shift) };
  }

  function symmetricQuote(P, t) {
    const z = asQuote(P, 0, t);
    return { shift: 0, spread: z.spread, bid: z.bid, ask: z.ask };
  }

  // The random numbers of one run: for each step a uniform for the bid, the ask and the price move.
  function inventoryNoise(P, seed) {
    const rng = SL.random.createRng(seed);
    const u = new Array(3 * P.steps);
    for (let i = 0; i < u.length; i += 1) u[i] = rng.uniform();
    return u;
  }

  function freshRun(P) {
    return { t: 0, s: P.start, q: 0, cash: 0, spread: 0, path: [{ t: 0, s: P.start, q: 0 }], steps: [] };
  }

  /*
   * One step of a run with the distances db and da (in price units below and above the mid). Mutates `run`;
   * the fills use the step's uniforms, so every strategy faces the same order flow and the same prices.
   */
  function inventoryStep(P, run, u, db, da) {
    const t = run.t;
    const bidOn = run.q < P.limit;
    const askOn = run.q > -P.limit;
    const fb = bidOn && u[3 * t] < fillChance(P, db);
    const fa = askOn && u[3 * t + 1] < fillChance(P, da);
    const s = run.s;
    if (fb) {
      run.q += 1;
      run.cash -= s - db;
      run.spread += db;
    }
    if (fa) {
      run.q -= 1;
      run.cash += s + da;
      run.spread += da;
    }
    run.s = s + (u[3 * t + 2] < 0.5 ? P.sigma : -P.sigma);
    run.t = t + 1;
    run.steps.push({ t, s, db: bidOn ? db : null, da: askOn ? da : null, fb, fa });
    run.path.push({ t: run.t, s: run.s, q: run.q });
    return run;
  }

  // Profit with the inventory valued at the mid; spread income plus what the inventory gained or lost.
  const runPnl = (run) => run.cash + run.q * run.s;

  /*
   * The quotes of a strategy ('as' or 'sym') and their fill chances for every step t and inventory q
   * (−limit … limit), at index t · n + q + limit. Worked out once per comparison, so the thousands of runs
   * spend no time on exponentials – the comparison has to stay fast on a phone.
   */
  function strategyTable(P, strategy) {
    const g = P.gamma * P.sigma * P.sigma;
    const base = (2 / P.gamma) * Math.log(1 + P.gamma / P.kappa);
    const skew = strategy === 'as' ? 1 : 0;
    const n = 2 * P.limit + 1;
    const T = { n, db: new Float64Array(P.steps * n), da: new Float64Array(P.steps * n), pb: new Float64Array(P.steps * n), pa: new Float64Array(P.steps * n) };
    for (let t = 0; t < P.steps; t += 1) {
      const rest = P.steps - t;
      const half = (g * rest + base) / 2;
      for (let q = -P.limit; q <= P.limit; q += 1) {
        const i = t * n + q + P.limit;
        const shift = skew * q * g * rest;
        T.db[i] = clampDistance(P, half + shift);
        T.da[i] = clampDistance(P, half - shift);
        T.pb[i] = fillChance(P, T.db[i]);
        T.pa[i] = fillChance(P, T.da[i]);
      }
    }
    return T;
  }

  // A whole run of one strategy ('as' or 'sym'), as inventoryStep would play it, without allocating per
  // step: this runs thousands of times for the comparison. record: true also returns the inventory path;
  // table is strategyTable(P, strategy), made here when it is not given.
  function simulateStrategy(P, strategy, u, record, table) {
    const T = table || strategyTable(P, strategy);
    let s = P.start;
    let q = 0;
    let cash = 0;
    let spread = 0;
    let maxQ = 0;
    const path = record ? [{ t: 0, s, q }] : null;
    for (let t = 0; t < P.steps; t += 1) {
      const i = t * T.n + q + P.limit;
      const db = T.db[i];
      const da = T.da[i];
      const fb = q < P.limit && u[3 * t] < T.pb[i];
      const fa = q > -P.limit && u[3 * t + 1] < T.pa[i];
      if (fb) {
        q += 1;
        cash -= s - db;
        spread += db;
      }
      if (fa) {
        q -= 1;
        cash += s + da;
        spread += da;
      }
      s += u[3 * t + 2] < 0.5 ? P.sigma : -P.sigma;
      if (q > maxQ) maxQ = q;
      else if (-q > maxQ) maxQ = -q;
      if (path) path.push({ t: t + 1, s, q });
    }
    return { pnl: cash + q * s, q, maxQ, spread, path };
  }

  function summary(xs) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const x of xs) {
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    return { mean: SL.stats.mean(xs), sd: SL.stats.sd(xs), min: lo, max: hi };
  }

  /*
   * The two strategies over `runs` simulated runs with common random numbers (each run gives both
   * strategies the same prices and order flow). A few milliseconds for 2000 runs in a browser.
   */
  function compareStrategies(P, seed, runs) {
    const rng = SL.random.createRng(seed);
    const next = rng.uniform;
    const out = { sym: { pnl: [], q: [], maxQ: [] }, as: { pnl: [], q: [], maxQ: [] } };
    const tables = { sym: strategyTable(P, 'sym'), as: strategyTable(P, 'as') };
    const u = new Float64Array(3 * P.steps);
    for (let i = 0; i < runs; i += 1) {
      for (let j = 0; j < u.length; j += 1) u[j] = next();
      for (const key of ['sym', 'as']) {
        const r = simulateStrategy(P, key, u, false, tables[key]);
        out[key].pnl.push(r.pnl);
        out[key].q.push(Math.abs(r.q));
        out[key].maxQ.push(r.maxQ);
      }
    }
    const stats = (o) => ({ pnl: summary(o.pnl), absQ: SL.stats.mean(o.q), maxQ: SL.stats.mean(o.maxQ), values: o.pnl });
    return { runs, sym: stats(out.sym), as: stats(out.as) };
  }

  // Share of the values below x, counting ties half: where one result lies among many simulated ones.
  function rankAmong(values, x) {
    let below = 0;
    for (const v of values) below += v < x - EPS ? 1 : Math.abs(v - x) <= EPS ? 0.5 : 0;
    return values.length ? below / values.length : null;
  }

  // ---------- Stored results ----------

  // Best results per mode. Old or damaged stored values are repaired in place, never thrown away wholesale.
  function freshData() {
    return {
      intro: { solved: {} },
      quote: { rounds: 0, best: 0, close: 0, streak: 0, bestStreak: 0 },
      update: { rounds: 0, bestShare: null, lastShare: null },
      inventory: { runs: 0, best: null, last: null }
    };
  }

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const count = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  const finiteOrNull = (x) => (Number.isFinite(x) ? x : null);

  function repair(d) {
    const f = freshData();
    for (const key of Object.keys(f)) if (!isRecord(d[key])) d[key] = f[key];
    if (!isRecord(d.intro.solved)) d.intro.solved = {};
    for (const key of ['rounds', 'best', 'close', 'streak', 'bestStreak']) d.quote[key] = count(d.quote[key]);
    d.update.rounds = count(d.update.rounds);
    d.update.bestShare = finiteOrNull(d.update.bestShare);
    d.update.lastShare = finiteOrNull(d.update.lastShare);
    d.inventory.runs = count(d.inventory.runs);
    d.inventory.best = finiteOrNull(d.inventory.best);
    d.inventory.last = finiteOrNull(d.inventory.last);
    return d;
  }

  // The stored record, created on first use; fetch it again each time (reset and import replace the state).
  const data = () => repair(SL.store.extra(KEY, freshData));

  // Only looks: the record if one exists (repaired on a copy), else null. For the tool card of a new learner.
  function peek() {
    const d = SL.store.extra(KEY);
    return d ? repair(JSON.parse(JSON.stringify(d))) : null;
  }

  function recordQuote(verdict) {
    const q = data().quote;
    q.rounds += 1;
    if (verdict === 'best') q.best += 1;
    if (verdict === 'close') q.close += 1;
    q.streak = verdict === 'off' ? 0 : q.streak + 1;
    q.bestStreak = Math.max(q.bestStreak, q.streak);
    SL.store.save();
    SL.store.logActivity();
  }

  function recordUpdate(share) {
    const u = data().update;
    u.rounds += 1;
    if (Number.isFinite(share)) {
      u.lastShare = share;
      u.bestShare = u.bestShare === null ? share : Math.max(u.bestShare, share);
    }
    SL.store.save();
    SL.store.logActivity();
  }

  function recordInventory(pnl) {
    const r = data().inventory;
    r.runs += 1;
    r.last = pnl;
    r.best = r.best === null ? pnl : Math.max(r.best, pnl);
    SL.store.save();
    SL.store.logActivity();
  }

  function recordIntro(index) {
    const d = data();
    if (d.intro.solved[index]) return;
    d.intro.solved[index] = true;
    SL.store.save();
    SL.store.logActivity();
  }

  SL.tutor.registerMode('market', 'market-making game: the learner quotes a bid and an ask on a random quantity against simulated noise and informed traders; the debrief judges the decision by its exact expected profit, not by the luck of one round');

  SL.market = {
    KEY,
    TICK,
    TRADERS,
    SHARES,
    PER_STAGE,
    UPDATE_SHARE,
    INVENTORY,
    CONTRACTS,
    UPDATE_GAMES,
    contractById,
    gameById,
    onGrid,
    atomsOf,
    roundAtoms,
    mean,
    distribution,
    informedAction,
    actionProb,
    sides,
    expected,
    bestQuote,
    breakEven,
    posterior,
    informative,
    informedGiven,
    makeRound,
    quoteProblem,
    settleRound,
    verdictOf,
    analyseRound,
    startUpdate,
    quotesInRound,
    revealedAt,
    updateAtoms,
    quoteUpdate,
    summariseUpdate,
    updateLessons,
    fillChance,
    asQuote,
    symmetricQuote,
    inventoryNoise,
    freshRun,
    inventoryStep,
    runPnl,
    strategyTable,
    simulateStrategy,
    compareStrategies,
    rankAmong,
    freshData,
    repair,
    data,
    peek,
    recordQuote,
    recordUpdate,
    recordInventory,
    recordIntro
  };
})(window.SL = window.SL || {});
