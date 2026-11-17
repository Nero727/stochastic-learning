/* Market-making game (features/market.js, market-view.js): exact expectations against simulation, the three modes, stored results. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, checkTask, assertEnglish, near, STORE_KEY } = require('./helpers.js');

const SL = loadApp('de');
const EN = loadApp('en');
const M = SL.market;
const plain = (x) => JSON.parse(JSON.stringify(x));

// Exact means, worked out by hand.
const MEANS = {
  wuerfel: 3.5,
  w20: 10.5,
  summe2: 7,
  summe3: 10.5,
  max3: 1071 / 216,
  kopf10: 5,
  nochmal: 0.5 * 5 + 0.5 * 3.5,
  poisson: 4,
  produkt: 12.25,
  min2: 91 / 36,
  abstand: 70 / 36,
  karte: 330 / 45
};

test('market: both files load in both languages and register page, tool and tutor mode', () => {
  for (const app of [SL, EN]) {
    assert.deepEqual(plain(app.loadFailures), {});
    assert.ok(app.market && app.marketView);
    assert.ok(app.routeFor('markt'));
    const tool = app.tools().find((t) => t.id === 'markt');
    assert.equal(tool.order, 30);
    assert.equal(tool.href, '#/markt');
  }
  // The tutor names the game in its request; the reference reaches it only once the round is settled.
  const ctx = (unlocked) => SL.tutor.activityContext({ mode: 'market', where: 'Training › Market-making game', title: 'Round 1', description: 'd', state: ['s'], unlocked, reference: 'Fair value 7.' });
  assert.match(SL.tutor.describe(ctx(false)), /market-making game: the learner quotes/);
  assert.doesNotMatch(SL.tutor.buildRequest(ctx(false), [], 'hi').prompt, /Fair value 7/);
  assert.match(SL.tutor.buildRequest(ctx(true), [], 'hi').prompt, /Fair value 7/);
});

test('market: at least ten contracts, each a probability distribution with the right mean', () => {
  assert.ok(M.CONTRACTS.length >= 10);
  assert.equal(new Set(M.CONTRACTS.map((c) => c.id)).size, M.CONTRACTS.length);
  for (const c of M.CONTRACTS) {
    for (const kind of c.signal ? ['exact', 'signal'] : ['exact']) {
      const atoms = M.atomsOf(c, kind);
      near(atoms.reduce((s, a) => s + a.p, 0), 1, 1e-12, c.id + ' total probability');
      assert.ok(atoms.every((a) => a.p >= 0 && Number.isFinite(a.x) && Number.isFinite(a.v)), c.id);
      near(M.mean(atoms), MEANS[c.id], 1e-9, c.id + ' mean');
      // An informed trader's value averages to the fair value as well (tower property).
      near(atoms.reduce((s, a) => s + a.p * a.v, 0), MEANS[c.id], 1e-9, c.id + ' ' + kind + ' mean of v');
    }
  }
  // Two dice with the first one known: v = first die + 3.5.
  const two = M.atomsOf(M.contractById('summe2'), 'signal');
  assert.ok(two.every((a) => a.v === a.o.parts[0] + 3.5));
  // The die with a second chance: P(1) = 1/12, P(6) = 1/4.
  const re = M.distribution(M.atomsOf(M.contractById('nochmal'), 'exact'));
  near(re[0].p, 1 / 12, 1e-12, 'reroll 1');
  near(re[5].p, 1 / 4, 1e-12, 'reroll 6');
});

test('market: every round setting has a best market that earns money', () => {
  for (const c of M.CONTRACTS) {
    for (const kind of c.signal ? ['exact', 'signal'] : ['exact']) {
      for (const informed of M.SHARES) {
        const best = M.bestQuote(M.atomsOf(c, kind), { traders: M.TRADERS, informed }, c.width);
        assert.ok(best.total > 0.1, c.id + ' ' + kind + ' ' + informed + ': ' + best.total);
        near(best.ask - best.bid, c.width, 1e-12, c.id + ' best width');
      }
    }
  }
});

test('market: the best market beats every other market on the grid, narrower ones included', () => {
  for (const id of ['wuerfel', 'max3', 'nochmal', 'produkt', 'karte']) {
    const c = M.contractById(id);
    for (const kind of ['exact', 'signal']) {
      const atoms = M.atomsOf(c, kind);
      const crowd = { traders: 4, informed: 0.25 };
      const best = M.bestQuote(atoms, crowd, c.width);
      for (let bid = -2; bid <= 40; bid += 0.5) {
        for (let w = 0.5; w <= c.width; w += 0.5) {
          assert.ok(M.expected(atoms, crowd, bid, bid + w).total <= best.total + 1e-9, id + ' ' + bid + ' ' + w);
        }
      }
    }
  }
  // Symmetric contracts: the best market is centred on the fair value.
  const crowd = { traders: 4, informed: 0.25 };
  assert.deepEqual([M.bestQuote(M.atomsOf(M.contractById('wuerfel'), 'exact'), crowd, 1)].map((b) => [b.bid, b.ask])[0], [3, 4]);
  assert.deepEqual([M.bestQuote(M.atomsOf(M.contractById('summe2'), 'exact'), crowd, 2)].map((b) => [b.bid, b.ask])[0], [6, 8]);
  assert.deepEqual([M.bestQuote(M.atomsOf(M.contractById('w20'), 'exact'), crowd, 4)].map((b) => [b.bid, b.ask])[0], [8.5, 12.5]);
});

test('market: expected profit by hand for one die, and by its parts', () => {
  const atoms = M.atomsOf(M.contractById('wuerfel'), 'exact');
  // Market 3 at 4, 25 % informed: noise 0.75 · 1/2 per trader; informed buy at X = 5, 6 (−1 − 2) and sell at X = 1, 2 (−2 − 1), each /6.
  const e = M.expected(atoms, { traders: 4, informed: 0.25 }, 3, 4);
  near(e.noise, 0.375, 1e-12, 'noise');
  near(e.informed, 0.25 * (-6 / 6), 1e-12, 'informed');
  near(e.total, 4 * (0.375 - 0.25), 1e-12, 'total');
  near(e.perTrader, e.buySide + e.sellSide, 1e-12, 'sides');
  near(e.informedBuys, 2 / 6, 1e-12, 'P(informed buy)');
});

test('market: the exact expected profit agrees with a Monte Carlo simulation of the game', () => {
  const rng = SL.random.createRng(20261111);
  const cases = [
    { contract: 'summe2', kind: 'exact', informed: 0.3, bid: 6, ask: 8 },
    { contract: 'summe2', kind: 'signal', informed: 0.25, bid: 6.5, ask: 8.5 },
    { contract: 'max3', kind: 'exact', informed: 0.2, bid: 4, ask: 5 },
    { contract: 'nochmal', kind: 'signal', informed: 0.3, bid: 3.5, ask: 4.5 },
    { contract: 'poisson', kind: 'exact', informed: 0.25, bid: 3, ask: 5 },
    { contract: 'karte', kind: 'signal', informed: 0.2, bid: 6, ask: 8 }
  ];
  for (const c of cases) {
    const round = { contract: c.contract, kind: c.kind, informed: c.informed, traders: 4, width: 2 };
    const exact = M.expected(M.roundAtoms(round), round, c.bid, c.ask).total;
    const n = 20000;
    let s = 0;
    let s2 = 0;
    for (let i = 0; i < n; i += 1) {
      const r = M.settleRound(Object.assign({}, round, { seed: rng.int(1, 2147483646) }), c.bid, c.ask);
      s += r.pnl;
      s2 += r.pnl * r.pnl;
    }
    const m = s / n;
    const se = Math.sqrt((s2 / n - m * m) / n);
    assert.ok(Math.abs(m - exact) < 4.5 * se, c.contract + ' ' + c.kind + ': simulated ' + m + ', exact ' + exact + ', se ' + se);
  }
});

test('market: break-even prices and Bayes match the lesson on informed traders', () => {
  // Wahrscheinlichkeit 3: worth 110 or 90, 20 % informed → P(110 | buy) = 0.6, quote 98 to 102.
  const atoms = [{ p: 0.5, x: 110, v: 110 }, { p: 0.5, x: 90, v: 90 }];
  const after = M.posterior(atoms, 0.2, [{ action: 'buy', bid: 100, ask: 100 }]);
  near(after.find((a) => a.x === 110).p, 0.6, 1e-12, 'P(110 | buy)');
  const even = M.breakEven(atoms, 0.2);
  near(even.ask, 102, 1e-9, 'ask');
  near(even.bid, 98, 1e-9, 'bid');
  near(M.informedGiven(atoms, 0.2, 'buy', 98, 102), 0.2, 1e-12, 'P(informed | buy)');
  const even2 = M.breakEven([{ p: 0.5, x: 55, v: 55 }, { p: 0.5, x: 45, v: 45 }], 0.2);
  near(even2.ask, 51, 1e-9, 'ask 55/45');
  // In general the break-even ask earns nothing from buyers and equals E[X | a buy at that ask].
  for (const id of ['summe2', 'max3', 'produkt', 'poisson']) {
    for (const kind of ['exact', 'signal']) {
      const a = M.atomsOf(M.contractById(id), kind);
      for (const pi of [0.1, 0.25, 0.4]) {
        const e = M.breakEven(a, pi);
        near(M.sides(a, pi, e.bid, e.ask).buySide, 0, 1e-9, id + ' buy side at the break-even ask');
        near(M.sides(a, pi, e.bid, e.ask).sellSide, 0, 1e-9, id + ' sell side at the break-even bid');
        near(M.mean(M.posterior(a, pi, [{ action: 'buy', bid: e.bid, ask: e.ask }])), e.ask, 1e-9, id + ' ask = E[X | buy]');
        assert.ok(e.bid <= M.mean(a) + 1e-9 && e.ask >= M.mean(a) - 1e-9, id + ' break-even market around the fair value');
      }
    }
  }
});

test('market: a round is fixed by its seed, whatever the player quotes', () => {
  const round = M.makeRound(SL.random.createRng(5));
  assert.ok(M.contractById(round.contract));
  const a = M.settleRound(round, 3, 4);
  const b = M.settleRound(round, 3, 4);
  assert.deepEqual(plain(a), plain(b));
  const c = M.settleRound(round, 1, 2);
  assert.equal(c.x, a.x);
  assert.deepEqual(plain(c.trades.map((t) => t.informed)), plain(a.trades.map((t) => t.informed)));
  // Noise traders trade whatever the price, informed ones only when it pays them.
  for (const t of c.trades) {
    if (t.informed) assert.equal(t.action, M.informedAction(c.v, 1, 2));
    else assert.notEqual(t.action, 'pass');
  }
  near(a.pnl, a.trades.reduce((s, t) => s + t.profit, 0), 1e-12, 'pnl');
  // Rounds do not repeat the contract just played.
  const rng = SL.random.createRng(8);
  let prev = null;
  for (let i = 0; i < 50; i += 1) {
    const r = M.makeRound(rng, prev);
    assert.notEqual(r.contract, prev);
    assert.ok(M.SHARES.includes(r.informed));
    if (r.kind === 'signal') assert.ok(M.contractById(r.contract).signal);
    prev = r.contract;
  }
});

test('market: which markets are allowed', () => {
  assert.equal(M.quoteProblem(6, 8, 2), null);
  assert.equal(M.quoteProblem(6.5, 7, 2), null);
  assert.equal(M.quoteProblem(NaN, 8, 2), 'missing');
  assert.equal(M.quoteProblem(6.3, 8, 2), 'grid');
  assert.equal(M.quoteProblem(8, 8, 2), 'order');
  assert.equal(M.quoteProblem(8, 6, 2), 'order');
  assert.equal(M.quoteProblem(5.5, 8, 2), 'wide');
  assert.equal(M.onGrid(6.3), 6.5);
  assert.equal(M.onGrid(6.2), 6);
});

test('market: the debrief of a round is complete and judges the best market best', () => {
  const rng = SL.random.createRng(77);
  for (let i = 0; i < 30; i += 1) {
    const round = M.makeRound(rng);
    const best = M.bestQuote(M.roundAtoms(round), round, round.width);
    const res = M.settleRound(round, best.bid, best.ask);
    const A = M.analyseRound(round, best.bid, best.ask, res);
    assert.equal(A.verdict, 'best', round.contract);
    for (const k of ['fair', 'gap', 'afterBuy', 'afterSell', 'afterAll', 'informedIfBuy', 'informedIfSell']) assert.ok(Number.isFinite(A[k]), round.contract + ' ' + k);
    assert.ok(A.afterBuy >= A.fair - 1e-9 && A.afterSell <= A.fair + 1e-9, 'a buy raises the fair value, a sell lowers it');
    const off = M.analyseRound(round, best.bid - 2, best.ask - 2, null);
    assert.ok(off.gap > 0 && off.verdict !== 'best');
  }
});

test('market: updating – fair values after reveals and after trades', () => {
  const dice = { game: 'wuerfel3', width: 2, informed: 0.25, tuple: [4, 2, 6], traders: [], quotes: [] };
  near(M.mean(M.updateAtoms(dice, 0, 0)), 10.5, 1e-12, 'three dice');
  near(M.mean(M.updateAtoms(dice, 1, 0)), 4 + 7, 1e-12, 'first die 4');
  near(M.mean(M.updateAtoms(dice, 2, 0)), 6 + 3.5, 1e-12, 'dice 4 and 2');
  const cards = { game: 'karten3', width: 3, informed: 0.25, tuple: [9, 1, 5], traders: [], quotes: [] };
  near(M.mean(M.updateAtoms(cards, 0, 0)), 16.5, 1e-12, 'three cards');
  near(M.mean(M.updateAtoms(cards, 1, 0)), 9 + 2 * (55 - 9) / 9, 1e-12, 'first card 9');
  near(M.mean(M.updateAtoms(cards, 2, 0)), 10 + (55 - 10) / 8, 1e-12, 'cards 9 and 1');
  // A lift raises the fair value; enumeration against simulation of the first trader.
  const rng = SL.random.createRng(11);
  const n = 12000;
  let buys = 0;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const st = M.startUpdate(rng, 'karten3');
    const e = M.quoteUpdate(st, 10, 12);
    if (e.action === 'buy') {
      buys += 1;
      sum += st.tuple.reduce((s, x) => s + x, 0);
    }
  }
  const lifted = Object.assign({}, dice, { quotes: [{ bid: 10, ask: 12, action: 'buy' }] });
  const exact = M.mean(M.updateAtoms(lifted, 0, 1));
  assert.ok(exact > 10.5);
  assert.ok(Math.abs(sum / buys - exact) < 4.5 * 3 / Math.sqrt(buys), 'E[X | lift at 12]: simulated ' + sum / buys + ', exact ' + exact);
});

test('market: updating – a whole round adds up', () => {
  const rng = SL.random.createRng(3);
  for (let r = 0; r < 20; r += 1) {
    const st = M.startUpdate(rng);
    const total = M.quotesInRound(st);
    assert.equal(total, 6);
    for (let i = 0; i < total; i += 1) {
      assert.equal(M.revealedAt(i), Math.floor(i / 2));
      const fair = M.mean(M.updateAtoms(st, M.revealedAt(i), i));
      const bid = M.onGrid(fair - st.width / 2 + rng.pick([-1, -0.5, 0, 0.5, 1]));
      const e = M.quoteUpdate(st, bid, bid + st.width);
      near(e.fair, fair, 1e-12, 'fair before');
      assert.ok(e.best.ev >= e.ev - 1e-9 && e.best.ev > 0, 'best market');
      assert.ok(['buy', 'sell', 'pass'].includes(e.action));
      if (!e.informed) assert.notEqual(e.action, 'pass');
    }
    const S = M.summariseUpdate(st);
    near(S.pnl, st.quotes.reduce((s, q) => s + q.profit, 0), 1e-12, 'pnl');
    near(S.luck, S.pnl - S.ev, 1e-12, 'luck');
    assert.ok(S.share <= 1 + 1e-9);
  }
});

test('market: inventory – the Avellaneda–Stoikov quotes', () => {
  const P = M.INVENTORY;
  const g = P.gamma * P.sigma * P.sigma;
  for (const [q, t] of [[0, 0], [2, 0], [-3, 10], [1, 29]]) {
    const z = M.asQuote(P, q, t);
    near(z.shift, q * g * (P.steps - t), 1e-12, 'shift');
    near(z.spread, g * (P.steps - t) + (2 / P.gamma) * Math.log(1 + P.gamma / P.kappa), 1e-12, 'spread');
    const clamp = (d) => Math.min(P.maxDistance, Math.max(0, d));
    near(z.bid, clamp(z.spread / 2 + z.shift), 1e-12, 'bid distance');
    near(z.ask, clamp(z.spread / 2 - z.shift), 1e-12, 'ask distance');
    const s = M.symmetricQuote(P, t);
    near(s.bid, s.ask, 1e-12, 'symmetric');
  }
  near(M.fillChance(P, 0), 1 - Math.exp(-P.A), 1e-12, 'fill chance at the mid');
  near(M.fillChance(P, 1), 1 - Math.exp(-P.A * Math.exp(-P.kappa)), 1e-12, 'fill chance at 1');
});

test('market: inventory – a strategy run is the player run with the strategy quotes', () => {
  const P = M.INVENTORY;
  for (let seed = 1; seed <= 25; seed += 1) {
    const u = M.inventoryNoise(P, seed);
    for (const key of ['as', 'sym']) {
      const fast = M.simulateStrategy(P, key, u, true);
      const run = M.freshRun(P);
      let inventoryGain = 0;
      while (run.t < P.steps) {
        const z = key === 'as' ? M.asQuote(P, run.q, run.t) : M.symmetricQuote(P, run.t);
        const before = run.s;
        M.inventoryStep(P, run, u, z.bid, z.ask);
        inventoryGain += run.q * (run.s - before);
        assert.ok(Math.abs(run.q) <= P.limit, 'inventory limit');
      }
      near(fast.pnl, M.runPnl(run), 1e-9, key + ' pnl');
      assert.equal(fast.q, run.q);
      assert.deepEqual(plain(fast.path), plain(run.path));
      // Profit = spread earned on fills + what the inventory gained while the mid moved.
      near(M.runPnl(run), run.spread + inventoryGain, 1e-9, 'decomposition');
    }
  }
});

test('market: inventory – inventory-aware quotes keep similar profit with far smaller swings', () => {
  const P = M.INVENTORY;
  const a = M.compareStrategies(P, 4242, 2000);
  const b = M.compareStrategies(P, 4242, 2000);
  assert.deepEqual(plain(a.as.pnl), plain(b.as.pnl));
  assert.equal(a.sym.values.length, 2000);
  assert.ok(a.as.pnl.sd < 0.7 * a.sym.pnl.sd, 'sd ' + a.as.pnl.sd + ' vs ' + a.sym.pnl.sd);
  assert.ok(Math.abs(a.as.pnl.mean - a.sym.pnl.mean) < 0.1 * a.sym.pnl.mean, 'means ' + a.as.pnl.mean + ' vs ' + a.sym.pnl.mean);
  assert.ok(a.as.absQ < a.sym.absQ && a.as.maxQ < a.sym.maxQ);
  near(M.rankAmong([1, 2, 3, 4], 2.5), 0.5, 1e-12, 'rank');
  near(M.rankAmong([1, 2, 3, 4], 2), 0.375, 1e-12, 'rank with a tie');
});

test('market: stored results – fresh, recorded, repaired, never touching other data', () => {
  const app = loadApp('en', { stored: { extras: { review: { levels: { a: 1 } } } } });
  const tool = app.tools().find((t) => t.id === 'markt');
  assert.equal(app.toolStatus(tool), '');
  assert.equal(app.market.peek(), null);
  assert.equal(app.store.extra('market'), null, 'looking does not create the record');
  app.market.recordQuote('best');
  app.market.recordQuote('close');
  app.market.recordQuote('off');
  app.market.recordQuote('best');
  app.market.recordUpdate(0.8);
  app.market.recordUpdate(0.6);
  app.market.recordInventory(12.5);
  app.market.recordInventory(-3);
  app.market.recordIntro(1);
  const d = plain(app.market.data());
  assert.deepEqual(d.quote, { rounds: 4, best: 2, close: 1, streak: 1, bestStreak: 2 });
  assert.deepEqual(d.update, { rounds: 2, bestShare: 0.8, lastShare: 0.6 });
  assert.deepEqual(d.inventory, { runs: 2, best: 12.5, last: -3 });
  assert.deepEqual(d.intro.solved, { 1: true });
  assert.equal(app.toolStatus(tool), '8 rounds');
  const saved = JSON.parse(app.testStorage.getItem(STORE_KEY));
  assert.deepEqual(saved.extras.market, d);
  assert.deepEqual(saved.extras.review, { levels: { a: 1 } });
  assert.ok(Object.keys(saved.activity).length === 1, 'counts for the streak');

  // Damaged or old records are repaired field by field instead of failing.
  const broken = loadApp('de', { stored: { extras: { market: { quote: { rounds: '7', best: -2, streak: 3, bestStreak: 5 }, update: [], inventory: { runs: 2, best: 'x', last: 4 }, intro: { solved: [true] } } } } });
  const r = plain(broken.market.data());
  assert.deepEqual(r.quote, { rounds: 0, best: 0, close: 0, streak: 3, bestStreak: 5 });
  assert.deepEqual(r.update, { rounds: 0, bestShare: null, lastShare: null });
  assert.deepEqual(r.inventory, { runs: 2, best: null, last: 4 });
  assert.deepEqual(r.intro.solved, {});
  assert.equal(broken.toolStatus(broken.tools().find((t) => t.id === 'markt')), '2 Runden');
});

test('market: introduction questions are well-formed tasks in both languages', () => {
  for (const app of [SL, EN]) {
    const tasks = app.marketView.introTasks();
    assert.equal(tasks.length, 3);
    tasks.forEach((t, i) => checkTask(app, t, 'intro ' + (i + 1)));
  }
  const en = EN.marketView.introTasks();
  const de = SL.marketView.introTasks();
  assertEnglish(en.flatMap((t) => [t.prompt, t.solution].concat(t.hints || [], (t.options || []).flatMap((o) => [o.label, o.why || '']), (t.mistakes || []).map((m) => m.message))), 'market intro');
  assert.notEqual(de[0].prompt, en[0].prompt);
});

test('market: English texts of contracts, games and settlements have no German', () => {
  const strings = [];
  const rng = EN.random.createRng(1);
  for (const c of EN.market.CONTRACTS) {
    strings.push(c.title, c.text, c.en);
    if (c.signal) strings.push(c.signal.text, c.signal.en);
    for (let i = 0; i < 5; i += 1) {
      const atoms = EN.market.atomsOf(c, 'exact');
      strings.push(c.show(atoms[Math.floor(rng.uniform() * atoms.length)].o));
    }
  }
  for (const g of EN.market.UPDATE_GAMES) strings.push(g.title, g.text, g.part, g.en);
  for (const m of EN.marketView.MODES) strings.push(m.title, m.blurb);
  assertEnglish(strings, 'market');
  // The German app says it in German.
  assert.notEqual(SL.market.contractById('summe2').text, EN.market.contractById('summe2').text);
});

// A few DOM nodes, enough to build the market form outside a browser and send it events.
function fakeDom(app) {
  const realm = app.ui.h.constructor('return this')();
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.className = '';
      this.children = [];
      this.attrs = {};
      this.listeners = {};
      this.value = '';
      this.textContent = '';
    }
    appendChild(child) { this.children.push(child); return child; }
    setAttribute(key, value) { this.attrs[key] = String(value); }
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
    fire(type, extra) { (this.listeners[type] || []).forEach((fn) => fn(Object.assign({ type, preventDefault() {} }, extra))); }
    focus() { realm.document.activeElement = this; }
    select() {}
    all(test, out) {
      const list = out || [];
      if (test(this)) list.push(this);
      this.children.forEach((c) => c.all(test, list));
      return list;
    }
  }
  realm.Node = FakeNode;
  realm.document = { activeElement: null, createElement: (tag) => new FakeNode(tag), createTextNode: (text) => Object.assign(new FakeNode('#text'), { textContent: String(text) }) };
}

test('market: Enter keeps the reason a market was refused, and sends a typed price on the grid', () => {
  const app = loadApp('en');
  fakeDom(app);
  const sent = [];
  const form = app.marketView.quoteForm({ width: 2, start: () => 7, onSubmit: (bid, ask, byKey) => sent.push([bid, ask, byKey]) });
  const [bid, ask] = form.el.all((n) => n.tagName === 'input');
  const problem = form.el.all((n) => n.className === 'market-problem')[0];
  const go = form.el.all((n) => n.className === 'btn btn-primary')[0];
  bid.value = '1';
  bid.fire('input');
  ask.value = '30';
  ask.fire('input');
  // The browser fires "change" right after the keydown of Enter: the reason must still be there.
  ask.fire('keydown', { key: 'Enter' });
  ask.fire('change');
  assert.match(problem.textContent, /Too wide/);
  go.fire('click', { detail: 1 });
  assert.match(problem.textContent, /Too wide/);
  assert.equal(sent.length, 0);
  // A changed price takes the reason away.
  ask.value = '3';
  ask.fire('input');
  assert.equal(problem.textContent, '');
  // Enter puts 1.3 on the grid (1.5) before the market is sent, and says it came from the keyboard.
  bid.value = '1.3';
  bid.fire('input');
  bid.fire('keydown', { key: 'Enter' });
  bid.fire('change');
  assert.equal(bid.value, '1.5');
  go.fire('click', { detail: 1 });
  assert.deepEqual(plain(sent), [[1.5, 3, true], [1.5, 3, false]]);
  form.focus();
  assert.equal(app.ui.h.constructor('return this')().document.activeElement, bid);
});

test('market: inventory – the strategy tables hold the Avellaneda–Stoikov quotes and their fill chances', () => {
  const P = M.INVENTORY;
  for (const key of ['as', 'sym']) {
    const T = M.strategyTable(P, key);
    for (let t = 0; t < P.steps; t += 1) {
      for (let q = -P.limit; q <= P.limit; q += 1) {
        const i = t * T.n + q + P.limit;
        const z = key === 'as' ? M.asQuote(P, q, t) : M.symmetricQuote(P, t);
        near(T.db[i], z.bid, 1e-12, key + ' bid distance');
        near(T.da[i], z.ask, 1e-12, key + ' ask distance');
        assert.equal(T.pb[i], M.fillChance(P, T.db[i]));
        assert.equal(T.pa[i], M.fillChance(P, T.da[i]));
      }
    }
  }
});

test('market: a fill on a side where every informed trader acts alike leaves the fair value', () => {
  // Highest of three dice, market 6.5 at 7: no informed trader buys, every one of them sells.
  const round = { contract: 'max3', kind: 'exact', informed: 0.3, traders: 4, width: 1 };
  const A = M.analyseRound(round, 6.5, 7, null);
  assert.equal(A.yours.informedBuys, 0);
  near(A.yours.informedSells, 1, 1e-12, 'all informed sell');
  near(A.afterBuy, A.fair, 1e-12, 'a buy tells nothing');
  near(A.afterSell, A.fair, 1e-12, 'a sell tells nothing');
  assert.equal(A.informedIfBuy, 0);
});

test('market: the overview counts one best market as once', () => {
  const d = M.freshData();
  d.quote = { rounds: 3, best: 1, close: 0, streak: 1, bestStreak: 1 };
  assert.match(EN.marketView.recordLine('stellen', d), /the best market once;/);
  assert.match(SL.marketView.recordLine('stellen', d), /einmal der beste Markt/);
  d.quote.best = 2;
  assert.match(EN.marketView.recordLine('stellen', d), /the best market 2 times;/);
});

test('market: a market that earns a fraction of the best one is not called close', () => {
  // One die, 30 % informed: the best market 3 at 4 earns 0.2; 4 at 5 earns nothing and is off.
  const round = { contract: 'wuerfel', kind: 'exact', informed: 0.3, traders: 4, width: 1 };
  const A = M.analyseRound(round, 4, 5, null);
  near(A.best.total, 0.2, 1e-12, 'best');
  near(A.yours.total, 0, 1e-12, 'yours');
  assert.equal(A.verdict, 'off');
  // Three dice, informed traders know the first die, 20 % informed: 11 at 14 earns 88 % of the best market 9 at 12.
  const near3 = M.analyseRound({ contract: 'summe3', kind: 'signal', informed: 0.2, traders: 4, width: 3 }, 11, 14, null);
  assert.equal(near3.verdict, 'close');
  assert.equal(M.verdictOf(0.2, round, 2), 'close');
  assert.equal(M.verdictOf(0.2, round, 0.5), 'off');
});

test('market: the overview has words for no best market yet', () => {
  const d = M.freshData();
  d.quote.rounds = 2;
  assert.match(EN.marketView.recordLine('stellen', d), /no best market yet/);
  assert.match(SL.marketView.recordLine('stellen', d), /noch kein bester Markt/);
});

// ---------- Review findings: what a fill tells, and the inventory benchmark as played ----------

test('market: updating – a buy that every informed trader would pass on tells nothing, and the debrief says so', () => {
  // The reviewer's case: three dice, 10 at 12, a pass; then 10 at 12 again and a buy.
  const state = { game: 'wuerfel3', width: 2, informed: 0.25, tuple: [4, 3, 4], quotes: [],
    traders: [{ informed: true, buy: false }, { informed: false, buy: true }] };
  const pass = M.quoteUpdate(state, 10, 12);
  const buy = M.quoteUpdate(state, 10, 12);
  assert.equal(pass.action, 'pass');
  assert.equal(buy.action, 'buy');
  // Independently: noise traders never pass, so the pass leaves the sums 10, 11 and 12 with their 27, 27 and 25 ways.
  near(pass.after, (10 * 27 + 11 * 27 + 12 * 25) / 79, 1e-12, 'fair value after the pass');
  near(867 / 79, pass.after, 1e-12, '867/79');
  assert.equal(pass.informative, true);
  assert.equal(buy.informative, false);
  assert.equal(buy.informedIf, 0);
  near(buy.after, buy.fair, 1e-12, 'the buy leaves the fair value');
  near(buy.fair, 867 / 79, 1e-12, 'still 867/79');
  // The best market against one trader, by trying every market of width 2 on the half-point grid.
  const w = { 10: 27, 11: 27, 12: 25 };
  const ev = (bid, ask) => Object.keys(w).reduce((s, x) => {
    const v = Number(x);
    const informed = v > ask ? ask - v : v < bid ? v - bid : 0;
    return s + w[x] / 79 * (0.375 * (ask - v) + 0.375 * (v - bid) + 0.25 * informed);
  }, 0);
  let top = -Infinity;
  for (let b = 6; b <= 14; b += 0.5) top = Math.max(top, ev(b, b + 2));
  near(ev(10, 12), top, 1e-12, '10 at 12 is best');
  assert.deepEqual([buy.best.bid, buy.best.ask, buy.bestAfter.bid, buy.bestAfter.ask], [10, 12, 10, 12]);
  for (const app of [SL, EN]) {
    const note = app.marketView.tradeNote(buy);
    assert.match(note, app === EN ? /noise trader.*tells you nothing.*stays at 10\.97/ : /Zufallshändler.*verrät nichts.*bleibt 10,97/);
    assert.ok(!/afterwards|Danach fairer Wert/.test(note), note);
  }
  assertEnglish([EN.marketView.tradeNote(buy), EN.marketView.tradeNote(pass)], 'trade notes');
});

test('market: updating – every sentence of the debrief holds for what happened in the round', () => {
  const rng = SL.random.createRng(20261117);
  let quiet = 0;
  let stayed = 0;
  let movedQuote = 0;
  let ties = 0;
  for (let round = 0; round < 150; round += 1) {
    const state = M.startUpdate(rng, null);
    for (let step = 0; step < M.quotesInRound(state); step += 1) {
      // Markets near the fair value, sometimes exactly the last one again.
      const known = M.revealedAt(step);
      const fair = M.mean(M.updateAtoms(state, known, step));
      const mid = M.onGrid(fair + (rng.int(-2, 2) * 0.5));
      const bid = M.onGrid(mid - state.width / 2);
      const q = M.quoteUpdate(state, bid, bid + state.width);
      const atoms = M.updateAtoms(state, known, step);
      const likes = atoms.map((a) => M.actionProb(a, state.informed, q.action, q.bid, q.ask));
      const varies = Math.max(...likes) - Math.min(...likes) > 1e-9;
      assert.equal(q.informative, varies);
      const after = M.updateAtoms(state, known, step + 1);
      near(q.after, M.mean(after), 1e-12, 'fair value after');
      const best = M.bestQuote(after, { traders: 1, informed: state.informed }, state.width);
      assert.deepEqual([q.bestAfter.bid, q.bestAfter.ask], [best.bid, best.ask]);
      const note = EN.marketView.tradeNote(q);
      if (!q.informative) {
        near(q.after, q.fair, 1e-9, 'nothing learnt, nothing moved');
        assert.match(note, /tells you nothing/);
        quiet += q.action === 'pass' ? 0 : 1;
      } else if (q.action !== 'pass') {
        assert.ok(q.action === 'buy' ? q.after > q.fair : q.after < q.fair, 'a lift raises, a hit lowers');
        assert.ok(!/tells you nothing/.test(note));
        const same = q.bestAfter.bid === q.best.bid && q.bestAfter.ask === q.best.ask;
        // The best market before the trade, judged after it: optimal still if it reaches the maximum.
        const crowd = { traders: 1, informed: state.informed };
        const stays = M.expected(after, crowd, q.best.bid, q.best.ask).total >= best.total - 1e-9;
        assert.equal(q.bestStays, stays);
        assert.equal(/still stays/.test(note), stays && same);
        assert.equal(/remains optimal.*equally good alternative/.test(note), stays && !same);
        assert.equal(/moves from/.test(note), !stays);
        if (stays && !same) ties += 1;
        if (stays) stayed += 1;
        else movedQuote += 1;
      }
    }
    const n = M.updateLessons(state);
    const fills = state.quotes.filter((q) => q.action !== 'pass');
    assert.equal(n.fills, fills.length);
    assert.equal(n.informative + n.noise, n.fills);
    assert.equal(n.moved, n.informative, 'exactly the fills that tell something move the fair value');
    assert.equal(n.quoteMoved, fills.filter((q) => q.informative && !q.bestStays).length, 'a tie is no change');
    const text = EN.marketView.roundLesson(state);
    assert.ok(text.includes(n.fills === 1 ? '1 fill' : n.fills + ' fills') || !n.fills, text);
    assertEnglish([text], 'round lesson');
    assert.ok(!/NaN|undefined/.test(SL.marketView.roundLesson(state)));
  }
  // The round shows all three cases the debrief explains.
  assert.ok(quiet > 0 && stayed > 0 && movedQuote > 0, quiet + ' / ' + stayed + ' / ' + movedQuote);
});

test('market: inventory – the benchmark is described as the game plays it', () => {
  const P = M.INVENTORY;
  // The reviewer's state t = 3, q = 3: the formula's ask distance is negative, so the clamp sets it to 0.
  const z = M.asQuote(P, 3, 3);
  near(z.spread, 1.864523, 1e-6, 'spread');
  near(z.shift, 1.62, 1e-12, 'shift');
  near(z.bid, 2.552261, 1e-6, 'bid distance');
  assert.equal(z.ask, 0);
  const sym = M.symmetricQuote(P, 3);
  assert.ok(z.bid + z.ask > sym.bid + sym.ask + 0.5, 'the clamped quotes are wider than the symmetric ones');
  const r = -z.shift;
  assert.ok(Math.abs((z.ask - z.bid) / 2 - r) > 0.3, 'and not centred on the reservation price');
  for (const app of [SL, EN]) {
    const V = app.marketView;
    const text = V.benchmarkText(P) + ' ' + V.symmetricText(P);
    assert.ok(!/same width|dieselbe Breite|only without the shift|nur ohne Verschiebung/.test(text), text);
    assert.match(text, app === EN ? /clamps each distance on its own.*at most once per step.*benchmark/ : /jeder Abstand für sich.*höchstens einmal pro Schritt.*Maßstab/);
    assert.match(V.symmetricText(P), app === EN ? /0\.96/ : /0\{,\}96/);
  }
  near(M.symmetricQuote(P, 0).bid, 0.96, 0.005, 'the half width named in the text');
  assertEnglish([EN.marketView.benchmarkText(P), EN.marketView.symmetricText(P)], 'inventory texts');
  // The comparison says only what the numbers show.
  const many = (sym, as, symQ, asQ) => ({ many: { sym: { pnl: { mean: sym, sd: 10 }, absQ: symQ }, as: { pnl: { mean: as, sd: 5 }, absQ: asQ } } });
  const say = (E, ratio) => EN.marketView.compareText(E, ratio);
  assert.match(say(many(17, 16.2, 2.4, 1.3), 0.5), /almost the same.*only 50% as large.*closer to 0.*Less risk for almost the same pay/);
  assert.match(say(many(17, 12, 2.4, 1.3), 0.5), /– less\..*for which you give up some pay/);
  const worse = say(many(17, 16.5, 1.2, 1.3), 1.1);
  assert.match(worse, /is not smaller/);
  assert.ok(!/closer to 0|Less risk/.test(worse), worse);
  assertEnglish([say(many(17, 16.2, 2.4, 1.3), 0.5), worse], 'comparison');
  assert.ok(!/NaN|undefined/.test(SL.marketView.compareText(many(17, 12, 2.4, 1.3), 0.5)));
});

test('market: updating – a tie with another market is not a change of the best market', () => {
  // The reviewer's case: seed 14, markets 8 at 10, 8.5 at 10.5, then 7 at 9 four times.
  const state = M.startUpdate(SL.random.createRng(14), null);
  assert.equal(state.game, 'wuerfel3');
  assert.deepEqual(plain(state.tuple), [3, 4, 2]);
  [[8, 10], [8.5, 10.5], [7, 9], [7, 9], [7, 9], [7, 9]].forEach(([bid, ask]) => M.quoteUpdate(state, bid, ask));
  const last = state.quotes[5];
  assert.equal(last.action, 'buy');
  // Independently: dice 3 and 4 shown, the pass at 8.5 at 10.5 leaves 9 and 10; then a sell at 7 and three buys
  // at 9, which only a sum of 10 makes likelier (0.625 against 0.375 each): P(10) = 125/152.
  const after = M.updateAtoms(state, 2, 6);
  const p10 = after.filter((a) => a.x === 10).reduce((s, a) => s + a.p, 0);
  assert.deepEqual(Array.from(new Set(after.map((a) => a.x))).sort((a, b) => a - b), [9, 10]);
  near(p10, 125 / 152, 1e-12, 'P(10)');
  const crowd = { traders: 1, informed: state.informed };
  near(M.expected(after, crowd, 8.5, 10.5).total, 0.75, 1e-12, 'the previous best');
  near(M.expected(after, crowd, 9, 11).total, 0.75, 1e-12, 'the other one');
  assert.deepEqual([last.best.bid, last.best.ask, last.bestAfter.bid, last.bestAfter.ask], [8.5, 10.5, 9, 11]);
  assert.equal(last.bestStays, true);
  const en = EN.marketView.tradeNote(last);
  // Markets are written with non-breaking spaces around "at".
  assert.match(en, /8\.5\sat\s10\.5 remains optimal.*\+0\.75.*9\sat\s11 is now an equally good alternative/);
  assert.ok(!/moves from/.test(en), en);
  assert.match(SL.marketView.tradeNote(last), /8,5\sat\s10,5 bleibt optimal.*9\sat\s11 ist jetzt eine gleich gute Alternative/);
  assertEnglish([en], 'tie note');
  // Counted as staying: only the first buy (9.5 at 11.5 to 10 at 12, a real change) moved the best market.
  assert.equal(M.updateLessons(state).quoteMoved, 1);
  assert.match(EN.marketView.roundLesson(state), /After 1 of the fills that told you something the best market changed; after 3 it stayed the same\./);
});
