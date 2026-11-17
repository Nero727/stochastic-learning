/* Statistik und Märkte, Level 8: Optimales Market Making. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num } = SL.fmt;
  const AREA = 'maerkte';

  // Whole amounts and counts are exact; so are prices with at most one decimal below 100.
  const EXACT = { abs: 0.01, rel: 0 };
  // Prices below 100 with two decimals: three significant digits keep one decimal, so they may be off by 0.05.
  const PRICE = { abs: 0.051, rel: 0 };
  const round6 = (x) => Math.round(x * 1e6) / 1e6;

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => m && Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-9
      && mistakes.findIndex((o) => o && Math.abs(o.value - m.value) < 1e-9) === i);
  }
  // The same with an absolute gap, for prices with an absolute tolerance.
  function distinctAbs(answer, mistakes, gap) {
    return mistakes.filter((m, i) => m && Number.isFinite(m.value) && Math.abs(m.value - answer) > gap
      && mistakes.findIndex((o) => o && Math.abs(o.value - m.value) < 1e-9) === i);
  }

  // Draws parameters until they are well conditioned (or takes the fallback).
  function until(make, ok, fallback) {
    for (let i = 0; i < 80; i += 1) {
      const p = make();
      if (ok(p)) return p;
    }
    return fallback;
  }

  // Money and cents in running text; the minus sign in front.
  const eur = (x, d) => (x < 0 ? '−' : '') + L(num(Math.abs(x), d === undefined ? 2 : d) + ' €', '€' + num(Math.abs(x), d === undefined ? 2 : d));
  const cents = (x, d) => (x < 0 ? '−' : '') + num(Math.abs(x), d === undefined ? 2 : d) + L(' Cent', ' cents');
  const CENT = L('Cent', 'cents');
  // "+ x" or "− |x|" after a previous term in TeX, and a negative number in brackets.
  const plus = (x, d) => (x < 0 ? ' - ' : ' + ') + tex(Math.abs(x), d);
  const br = (x, d) => (x < 0 ? '(' + tex(x, d) + ')' : tex(x, d));

  // ---------- The model in formulas: every answer below is computed from these ----------

  // Exponential utility u(x) = −e^{−γx}; γ > 0 is the risk aversion.
  const util = (x, g) => -Math.exp(-g * x);
  // Certainty equivalent of a bet paying a or b with probability ½ each, exactly: u(CE) = ½u(a) + ½u(b).
  const ceFlip = (a, b, g) => -Math.log((Math.exp(-g * a) + Math.exp(-g * b)) / 2) / g;
  // Certainty equivalent of a normal profit with mean m and variance v: exactly m − (γ/2) v.
  const ceNormal = (m, v, g) => m - (g / 2) * v;
  // Risk deduction of q shares held to the horizon: D(q) = (γ/2) q² σ² (T − t).
  const riskCost = (q, g, sig, tau) => (g / 2) * q * q * sig * sig * tau;
  // Reservation bid and ask: buying or selling one share at these prices leaves the certainty equivalent unchanged.
  const resBid = (s, q, g, sig, tau) => s - (riskCost(q + 1, g, sig, tau) - riskCost(q, g, sig, tau));
  const resAsk = (s, q, g, sig, tau) => s - (riskCost(q, g, sig, tau) - riskCost(q - 1, g, sig, tau));
  // Their midpoint, the reservation price r = s − qγσ²(T − t).
  const resPrice = (s, q, g, sig, tau) => s - q * g * sig * sig * tau;
  // Best edge beyond the reservation prices, (1/γ) ln(1 + γ/κ); 1/κ in the limit γ → 0.
  const markup = (g, k) => (g > 0 ? Math.log(1 + g / k) / g : 1 / k);
  // Total spread δᵃ + δᵇ = γσ²(T − t) + (2/γ) ln(1 + γ/κ).
  const asSpread = (g, sig, tau, k) => g * sig * sig * tau + 2 * markup(g, k);
  // Distances of ask and bid from the mid-price s: ask = rᵃ + δ*, bid = rᵇ − δ* (negative: on the other side of s).
  const askDist = (q, g, sig, tau, k) => resAsk(0, q, g, sig, tau) + markup(g, k);
  const bidDist = (q, g, sig, tau, k) => -resBid(0, q, g, sig, tau) + markup(g, k);

  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const sdev = (xs) => {
    if (xs.length < 2) return 0;
    const m = mean(xs);
    return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1));
  };

  // ---------- The simulation, adapted from Avellaneda and Stoikov (2008), lessons 4 and 5 ----------

  // Their parameters: one day T = 1, mid-price 100 jumping ±σ√Δt 200 times a day (Δt = 0.005) with σ = 2,
  // fill intensity A e^{−κδ} with A = 140 per day and κ = 1.5 per €.
  const AS = { s0: 100, T: 1, steps: 200, sig: 2, A: 140, k: 1.5, g: 0.1 };
  const AS_DT = AS.T / AS.steps;
  // The day's mean of the spread γσ²(T − t) + (2/γ) ln(1 + γ/κ): the constant spread of the paper's symmetric strategy.
  const AS_MEAN_SPREAD = AS.g * AS.sig * AS.sig * AS.T / 2 + 2 * markup(AS.g, AS.k);
  // Lesson 5: share of informed fills and how far the mid then jumps against the market maker;
  // clustered order flow: each side switches between quiet (half the rate) and bursts (three times the rate).
  const WORLD = { pi: 0.3, jump: 0.5, quiet: 0.5, burst: 3, toBurst: 12.5, toQuiet: 50 };
  const P_BURST = WORLD.toBurst / (WORLD.toBurst + WORLD.toQuiet);

  /*
   * One simulated day for several market makers at once, event by event.
   * agents: [{ center: 'mid' | 'r', world: 'model' | 'informed' | 'cluster' }]. 'mid' quotes symmetrically around s,
   * 'r' around the reservation price; both use the optimal spread of the model at every moment (the paper gives its
   * symmetric strategy the day's mean spread instead, AS_MEAN_SPREAD). Fills on each side arrive as a Poisson process
   * with rate A·m·e^{−κδ} for the current distance δ (m = 1, in the clustered world the side's multiplier), and the quotes
   * are set anew after every event: price jump, fill, change of regime. So, unlike the paper's grid (at most one fill per
   * side and step, with probability A e^{−κδ}Δt capped at 1), nothing is capped. What remains of the grid: the mid-price
   * jumps 200 times a day, and between events the quotes stand still (τ is read at the last event).
   * Common random numbers: all agents see the same price jumps and regime switches, and the n-th fill on a side uses
   * the same Exp(1) threshold for the integrated rate and the same uniform for "informed?"; so their differences come
   * from the quotes and the world alone. Returns per agent { pnl, q, fills, path }: profit = cash + q·s_T, final
   * inventory, number of fills and the inventory as [time, q] from the start and after each fill.
   */
  function simulateDay(rng, g, agents) {
    const kick = AS.sig * Math.sqrt(AS_DT);
    const half = markup(g, AS.k);
    const s2 = AS.sig * AS.sig;
    const unit = () => rng.uniform();
    const exp1 = () => -Math.log(1 - rng.uniform());
    const toggle = (m) => (m === WORLD.quiet ? WORLD.burst : WORLD.quiet);
    // The regime path of one side: its start (stationary) and the times it switches.
    function regime() {
      const m0 = rng.uniform() < P_BURST ? WORLD.burst : WORLD.quiet;
      const times = [];
      let m = m0;
      let t = 0;
      for (;;) {
        t += exp1() / (m === WORLD.quiet ? WORLD.toBurst : WORLD.toQuiet);
        if (t >= AS.T) return { m0, times };
        times.push(t);
        m = toggle(m);
      }
    }
    const regB = regime();
    const regA = regime();
    const ups = [];
    for (let i = 0; i < AS.steps; i += 1) ups.push(rng.uniform() < 0.5);
    // Per side, drawn as far as some agent needs them: Exp(1) thresholds and uniforms for "informed?".
    const pool = { eB: [], eA: [], iB: [], iA: [] };
    const nth = (list, n, make) => {
      while (list.length <= n) list.push(make());
      return list[n];
    };
    return agents.map((a) => {
      const cl = a.world === 'cluster';
      const informed = a.world === 'informed';
      let t = 0;
      let i = 0;
      let s = AS.s0;
      let x = 0;
      let q = 0;
      let fills = 0;
      let nB = 0;
      let nA = 0;
      let restB = nth(pool.eB, 0, exp1);
      let restA = nth(pool.eA, 0, exp1);
      let mB = cl ? regB.m0 : 1;
      let mA = cl ? regA.m0 : 1;
      let jB = 0;
      let jA = 0;
      const path = [[0, 0]];
      for (;;) {
        const tau = AS.T - t;
        const r = a.center === 'r' ? s - q * g * s2 * tau : s;
        const hs = (g * s2 * tau + 2 * half) / 2;
        const dB = s - r + hs;
        const dA = r + hs - s;
        const lB = AS.A * mB * Math.exp(-AS.k * dB);
        const lA = AS.A * mA * Math.exp(-AS.k * dA);
        const tJump = (i + 1) * AS_DT;
        const tB = t + restB / lB;
        const tA = t + restA / lA;
        const tSB = cl && jB < regB.times.length ? regB.times[jB] : Infinity;
        const tSA = cl && jA < regA.times.length ? regA.times[jA] : Infinity;
        const next = Math.min(tJump, tB, tA, tSB, tSA);
        restB -= lB * (next - t);
        restA -= lA * (next - t);
        t = next;
        if (next === tJump) {
          s += ups[i] ? kick : -kick;
          i += 1;
          if (i === AS.steps) break;
        } else if (next === tB) {
          q += 1;
          x -= s - dB;
          fills += 1;
          if (informed && nth(pool.iB, nB, unit) < WORLD.pi) s -= WORLD.jump;
          nB += 1;
          restB = nth(pool.eB, nB, exp1);
          path.push([t, q]);
        } else if (next === tA) {
          q -= 1;
          x += s + dA;
          fills += 1;
          if (informed && nth(pool.iA, nA, unit) < WORLD.pi) s += WORLD.jump;
          nA += 1;
          restA = nth(pool.eA, nA, exp1);
          path.push([t, q]);
        } else if (next === tSB) {
          mB = toggle(mB);
          jB += 1;
        } else {
          mA = toggle(mA);
          jA += 1;
        }
      }
      return { pnl: x + q * s, q, fills, path };
    });
  }

  // Reference results of simulateDay over 20 000 days (rounded; the typical value of six independent runs, which
  // differ by up to 0.6 in Anna's SD of profit and by at most 0.4 elsewhere; recomputed by an independent event-based simulation, and for Anna
  // checked against Poisson theory: 91.9 fills a day, SD of the final inventory √91.9 ≈ 9.59, mean profit 68.0 €).
  // A finer price grid (1000 or 2000 jumps a day) changes no figure by more than about 0.15. The paper's
  // grid (at most one fill per side and step, probability capped at 1) gave smaller swings: Anna 13.2 € and 8.4 shares,
  // Ben 6.5 € and 2.9 shares. sym: quotes around s, inv: around r; ce: certainty equivalent computed exactly with u
  // over all days, −(1/γ) ln mean(e^{−γ·profit}). For Ben it is stable (61.3 € to 61.5 € in 20 runs). For Anna it is
  // driven by a few very bad days and jumps from run to run (20 runs: 39.3 € to 53.4 €, 18 of them between 43 € and
  // 54 €), so only that range is quoted.
  const REF = {
    days: 20000,
    sym: { mean: 68, sd: 15.1, sdQ: 9.6, fills: 92, ceLo: 43, ceHi: 54 },
    inv: { mean: 64, sd: 7.3, sdQ: 3.4, fills: 98, ce: 61 },
    g05: { mean: 47.1, sd: 6, sdQ: 2.3 },
    worlds: {
      model: { mean: 64, sd: 7.3, sdQ: 3.4 },
      informed: { mean: 55.7, sd: 7.7, sdQ: 3.4 },
      cluster: { mean: 60.5, sd: 10.6, sdQ: 5.3 }
    }
  };

  // ---------- Shared widget helpers ----------

  function goalText(goal, finished, count, need, todo) {
    goal.textContent = finished
      ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
      : todo + ' (' + Math.min(count, need) + '/' + need + ').';
  }

  // Draws a line and gives it its own style (thick, dashed, …).
  function styled(chart, pts, cls, style, dash) {
    chart.line(pts, { cls });
    const all = chart.svg.querySelectorAll('path.line');
    const last = all[all.length - 1];
    if (style) last.setAttribute('style', style);
    if (dash) last.setAttribute('stroke-dasharray', dash);
  }

  // A histogram as an outline, so several can share one chart.
  function outline(chart, edges, shares, cls) {
    const pts = [[edges[0], 0]];
    shares.forEach((y, i) => pts.push([edges[i], y], [edges[i + 1], y]));
    pts.push([edges[edges.length - 1], 0]);
    styled(chart, pts, cls, 'stroke-width:2');
  }

  // Bin edges of width w that cover all values.
  function binEdges(values, w) {
    const lo = Math.floor(Math.min(...values) / w) * w;
    const hi = Math.max(lo + w, Math.ceil(Math.max(...values) / w) * w);
    const edges = [];
    for (let x = lo; x <= hi + 1e-9; x += w) edges.push(round6(x));
    return edges;
  }
  function shares(values, edges) {
    const out = new Array(edges.length - 1).fill(0);
    values.forEach((v) => {
      let i = Math.floor((v - edges[0]) / (edges[1] - edges[0]));
      i = Math.max(0, Math.min(out.length - 1, i));
      out[i] += 1;
    });
    return out.map((c) => c / values.length);
  }

  const tableBox = (headers, rows) => h('div', { class: 'table-scroll' }, SL.ui.statTable(headers, rows));

  // ---------- Widgets ----------

  // Lesson 1: the coin toss 0 € / 100 € and the utility curve u(x) = −e^{−γx}.
  const FLIP = { lo: 0, hi: 100 };
  const FLIP_MEAN = (FLIP.lo + FLIP.hi) / 2;

  function utilityChart(box, g, withCe) {
    clear(box);
    const u = (x) => util(x, g);
    const c = SL.Chart(box, {
      x: [0, 100], y: [-1, 0], height: 220, xLabel: L('Betrag in €', 'amount in €'),
      xTicks: [0, 25, 50, 75, 100], yTicks: [-1, -0.75, -0.5, -0.25, 0], xFormat: (v) => num(v, 0), yFormat: (v) => num(v, 2)
    });
    const pts = [];
    for (let x = 0; x <= 100; x += 2) pts.push([x, u(x)]);
    styled(c, pts, 'c-emp', 'stroke-width:2.5');
    if (!withCe) {
      c.dots([[FLIP.lo, u(FLIP.lo)], [FLIP_MEAN, u(FLIP_MEAN)], [FLIP.hi, u(FLIP.hi)]], { cls: 'c-emp', r: 5 });
      return null;
    }
    const eu = (u(FLIP.lo) + u(FLIP.hi)) / 2;
    const ce = ceFlip(FLIP.lo, FLIP.hi, g);
    styled(c, [[FLIP.lo, u(FLIP.lo)], [FLIP.hi, u(FLIP.hi)]], 'c-muted', 'stroke-width:1.4', '5 4');
    c.segments([{ x1: ce, x2: FLIP_MEAN, y: eu, cls: 'c-theory' }]);
    c.vline(ce, { cls: 'c-alt' });
    c.vline(FLIP_MEAN, { cls: 'c-muted' });
    c.dots([[FLIP.lo, u(FLIP.lo)], [FLIP.hi, u(FLIP.hi)]], { cls: 'c-emp', r: 4 });
    c.dots([[FLIP_MEAN, eu]], { cls: 'c-theory', r: 5.5 });
    c.dots([[ce, eu]], { cls: 'c-alt', r: 4.5 });
    return { eu, ce };
  }

  const L1_G = 0.02;

  function utilityStatic(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.append(box, SL.ui.legend([{ cls: 'c-emp', label: L('u(x) = −e^(−0,02x) mit Punkten bei 0 €, 50 € und 100 €', 'u(x) = −e^(−0.02x) with points at €0, €50 and €100') }]));
    utilityChart(box, L1_G, false);
  }

  function utilityExplorer(el, api) {
    let g = L1_G;
    let moves = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sG = SL.ui.slider({ label: L('Risikoaversion γ (pro €)', 'Risk aversion γ (per €)'), min: 0.005, max: 0.05, step: 0.005, value: g, format: (v) => num(v, 3), onInput: (v) => { g = v; touch(); } });
    const next = SL.ui.button(L('γ erhöhen', 'Raise γ'), () => {
      g = g >= 0.0499 ? 0.005 : round6(g + 0.005);
      sG.set(g);
      touch();
    }, 'btn-primary');
    el.append(
      h('div', { class: 'sim-buttons' }, next),
      h('div', { class: 'controls' }, sG.el),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Nutzen u(x)', 'utility u(x)') },
        { cls: 'c-theory', label: L('mittlerer Nutzen des Münzwurfs', 'mean utility of the coin toss') },
        { cls: 'c-alt', label: L('Sicherheitsäquivalent CE', 'certainty equivalent CE') }
      ]),
      readout, goal);

    function touch() {
      moves += 1;
      if (moves >= 3 && !finished) {
        finished = true;
        api.done();
      }
      render();
    }

    function render() {
      const r = utilityChart(box, g, true);
      readout.textContent = 'γ = ' + num(g, 3) + L('; mittlerer Nutzen ', '; mean utility ') + num(r.eu, 3) + '; CE = ' + eur(r.ce, 1) +
        L('; Risikoprämie ', '; risk premium ') + eur(FLIP_MEAN - r.ce, 1);
      goalText(goal, finished, moves, 3, L('Verändere γ mindestens dreimal', 'Change γ at least three times'));
    }
    render();
  }

  // Lesson 2: reservation bid, reservation price and reservation ask against the inventory q.
  const R2 = { s: 100, sig: 1, g: 0.1, tau: 4, q: 4 };

  function reservationBand(el, api) {
    let q = R2.q;
    let tau = R2.tau;
    let moves = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sQ = SL.ui.slider({ label: L('Inventar q', 'Inventory q'), min: -5, max: 5, step: 1, value: q, format: (v) => num(v, 0), onInput: (v) => { q = v; touch(); } });
    const sT = SL.ui.slider({ label: L('Restzeit T − t (Minuten)', 'Time left T − t (minutes)'), min: 0, max: 8, step: 1, value: tau, format: (v) => num(v, 0), onInput: (v) => { tau = v; touch(); } });
    // Buying and selling stop at the ends of the picture (a purchase never turns a long book into a short one).
    const buy = SL.ui.button(L('Eine Aktie kaufen (q + 1)', 'Buy one share (q + 1)'), () => {
      q = Math.min(5, q + 1);
      sQ.set(q);
      touch();
    }, 'btn-primary');
    const sell = SL.ui.button(L('Eine verkaufen (q − 1)', 'Sell one (q − 1)'), () => {
      q = Math.max(-5, q - 1);
      sQ.set(q);
      touch();
    });
    el.append(
      h('div', { class: 'sim-buttons' }, buy, sell),
      h('div', { class: 'controls' }, sQ.el, sT.el),
      box,
      SL.ui.legend([
        { cls: 'c-alt', label: L('Reservations-Bid rᵇ', 'reservation bid rᵇ') },
        { cls: 'c-alt2', label: L('Reservationspreis r', 'reservation price r') },
        { cls: 'c-theory', label: L('Reservations-Ask rᵃ', 'reservation ask rᵃ') },
        { cls: 'c-muted', label: L('Mittelkurs s = 100 €', 'mid-price s = €100') }
      ]),
      readout, goal);

    function touch() {
      moves += 1;
      if (moves >= 3 && !finished) {
        finished = true;
        api.done();
      }
      render();
    }

    function render() {
      clear(box);
      // At the longest time left the lines leave the picture only at the outermost inventories.
      const c = SL.Chart(box, {
        x: [-5.5, 5.5], y: [96, 104], height: 240, xLabel: L('Inventar q', 'inventory q'),
        xTicks: [-4, -2, 0, 2, 4], yTicks: [96, 98, 100, 102, 104], xFormat: (v) => num(v, 0), yFormat: (v) => num(v, 0)
      });
      const line = (f) => [[-5, f(-5)], [5, f(5)]];
      c.hline(R2.s, { cls: 'c-muted' });
      c.vline(q, { cls: 'c-muted' });
      // The gap at the current q: between rᵇ and rᵃ you would neither buy nor sell.
      styled(c, [[q, resBid(R2.s, q, R2.g, R2.sig, tau)], [q, resAsk(R2.s, q, R2.g, R2.sig, tau)]], 'c-alt2', 'stroke-width:9;stroke-opacity:0.3;stroke-linecap:round');
      styled(c, line((x) => resBid(R2.s, x, R2.g, R2.sig, tau)), 'c-alt', 'stroke-width:2');
      styled(c, line((x) => resPrice(R2.s, x, R2.g, R2.sig, tau)), 'c-alt2', 'stroke-width:2', '6 4');
      styled(c, line((x) => resAsk(R2.s, x, R2.g, R2.sig, tau)), 'c-theory', 'stroke-width:2');
      const rb = resBid(R2.s, q, R2.g, R2.sig, tau);
      const rr = resPrice(R2.s, q, R2.g, R2.sig, tau);
      const ra = resAsk(R2.s, q, R2.g, R2.sig, tau);
      c.dots([[q, rb]], { cls: 'c-alt', r: 5 });
      c.dots([[q, rr]], { cls: 'c-alt2', r: 4 });
      c.dots([[q, ra]], { cls: 'c-theory', r: 5 });
      readout.textContent = 'q = ' + num(q, 0) + '; T − t = ' + num(tau, 0) + ': rᵇ = ' + num(rb, 2) + '; r = ' + num(rr, 2) + L('; rᵃ = ', '; rᵃ = ') + num(ra, 2) +
        L('; Abstand rᵃ − rᵇ = ', '; gap rᵃ − rᵇ = ') + eur(ra - rb, 2);
      goalText(goal, finished, moves, 3, L('Verändere q oder T − t mindestens dreimal', 'Change q or T − t at least three times'));
    }
    render();
  }

  // Lesson 3: the risk-neutral hill δ e^{−κδ} and the risk-averse one e^{−κδ}(1 − e^{−γδ})/γ (both without the factor A).
  function hills(el, api) {
    let g = 0.5;
    let k = 0.5;
    let moves = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sG = SL.ui.slider({ label: L('Risikoaversion γ (pro Cent)', 'Risk aversion γ (cent⁻¹)'), min: 0, max: 2, step: 0.1, value: g, format: (v) => num(v, 1), onInput: (v) => { g = v; touch(); } });
    const sK = SL.ui.slider({ label: L('κ (pro Cent)', 'κ (cent⁻¹)'), min: 0.25, max: 2, step: 0.25, value: k, format: (v) => num(v, 2), onInput: (v) => { k = v; touch(); } });
    const next = SL.ui.button(L('γ erhöhen', 'Raise γ'), () => {
      g = g >= 1.95 ? 0 : round6(g + 0.1);
      sG.set(g);
      touch();
    }, 'btn-primary');
    el.append(
      h('div', { class: 'sim-buttons' }, next),
      h('div', { class: 'controls' }, sG.el, sK.el),
      box,
      SL.ui.legend([
        { cls: 'c-theory', label: L('risikoneutral: δ·e^(−κδ), Gipfel bei 1/κ', 'risk-neutral: δ·e^(−κδ), peak at 1/κ') },
        { cls: 'c-emp', label: L('risikoavers: e^(−κδ)·(1 − e^(−γδ))/γ, Gipfel bei δ*', 'risk-averse: e^(−κδ)·(1 − e^(−γδ))/γ, peak at δ*') }
      ]),
      readout, goal);

    function touch() {
      moves += 1;
      if (moves >= 3 && !finished) {
        finished = true;
        api.done();
      }
      render();
    }

    function render() {
      clear(box);
      const f0 = (d) => d * Math.exp(-k * d);
      const f1 = (d) => (g > 0 ? Math.exp(-k * d) * (1 - Math.exp(-g * d)) / g : f0(d));
      const top = 1 / k;
      const star = markup(g, k);
      const xMax = 4 / k;
      const yMax = f0(top) * 1.15;
      const c = SL.Chart(box, { x: [0, xMax], y: [0, yMax], height: 220, xLabel: L('Abstand δ in Cent', 'distance δ in cents'), yFormat: (v) => num(v, 2) });
      const p0 = [];
      const p1 = [];
      for (let i = 0; i <= 120; i += 1) {
        const d = (xMax * i) / 120;
        p0.push([d, f0(d)]);
        p1.push([d, f1(d)]);
      }
      styled(c, p0, 'c-theory', 'stroke-width:2', '6 4');
      styled(c, p1, 'c-emp', 'stroke-width:2.5');
      c.vline(top, { cls: 'c-theory' });
      c.vline(star, { cls: 'c-emp' });
      c.dots([[top, f0(top)]], { cls: 'c-theory', r: 4.5 });
      c.dots([[star, f1(star)]], { cls: 'c-emp', r: 4.5 });
      readout.textContent = 'γ = ' + num(g, 1) + '; κ = ' + num(k, 2) + L(': 1/κ = ', ': 1/κ = ') + cents(top, 2) + '; δ* = (1/γ)·ln(1 + γ/κ) = ' + cents(star, 2);
      goalText(goal, finished, moves, 3, L('Verändere γ oder κ mindestens dreimal', 'Change γ or κ at least three times'));
    }
    render();
  }

  // Lesson 4: Anna quotes around s, Ben around r, on the same days; three values of γ.
  const ANNA = L('Anna (um s)', 'Anna (around s)');
  const BEN = L('Ben (um r)', 'Ben (around r)');

  function strategySim(el, api) {
    const GAMMAS = [0.01, 0.1, 0.5];
    const PER = 200;
    let g = AS.g;
    let clicks = 0;
    const data = {};
    GAMMAS.forEach((x) => { data[x] = { days: 0, pnl: [[], []], q: [[], []], fills: [0, 0], last: null }; });
    const invBox = h('div', { class: 'chart-wrap' });
    const histBox = h('div', { class: 'chart-wrap' });
    const table = h('div');
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({ label: L('Risikoaversion γ (beide Strategien)', 'Risk aversion γ (both strategies)'), options: GAMMAS.map((x) => ({ value: x, label: num(x, 2) })), value: g, onChange: (v) => { g = v; render(); } });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L(PER + ' Tage simulieren', 'Simulate ' + PER + ' days'), run, 'btn-primary')),
      seg.el,
      h('div', { class: 'chart-title' }, L('Inventar am letzten simulierten Tag', 'Inventory on the last simulated day')),
      invBox,
      h('div', { class: 'chart-title' }, L('Gewinne aller Tage (Anteil der Tage)', 'Profits of all days (share of days)')),
      histBox,
      SL.ui.legend([{ cls: 'c-theory', label: ANNA }, { cls: 'c-emp', label: BEN }]),
      table, goal);

    function run() {
      const d = data[g];
      for (let i = 0; i < PER; i += 1) {
        const res = simulateDay(api.rng, g, [{ center: 'mid', world: 'model' }, { center: 'r', world: 'model' }]);
        res.forEach((x, j) => {
          d.pnl[j].push(x.pnl);
          d.q[j].push(x.q);
          d.fills[j] += x.fills;
        });
        d.last = res;
      }
      d.days += PER;
      clicks += 1;
      if (clicks === 3) api.done();
      render();
    }

    function render() {
      const d = data[g];
      clear(invBox);
      clear(histBox);
      clear(table);
      const M = d.last ? Math.max(6, Math.ceil(Math.max(...d.last[0].path.map((p) => Math.abs(p[1])), ...d.last[1].path.map((p) => Math.abs(p[1]))) / 2) * 2) : 6;
      const ci = SL.Chart(invBox, { x: [0, 1], y: [-M, M], height: 170, xLabel: L('Zeit (Tag)', 'time (day)'), xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-M, -M / 2, 0, M / 2, M], xFormat: (v) => num(v, 2), yFormat: (v) => num(v, 0) });
      ci.hline(0, { cls: 'c-muted' });
      if (d.last) {
        ci.step(d.last[0].path, { cls: 'c-theory', until: AS.T });
        ci.step(d.last[1].path, { cls: 'c-emp', until: AS.T });
      }
      if (d.days) {
        const all = d.pnl[0].concat(d.pnl[1]);
        const edges = binEdges(all, 5);
        const s0 = shares(d.pnl[0], edges);
        const s1 = shares(d.pnl[1], edges);
        const yTop = Math.max(0.05, Math.ceil(Math.max(...s0, ...s1) * 20) / 20);
        const ch = SL.Chart(histBox, { x: [edges[0], edges[edges.length - 1]], y: [0, yTop], height: 170, xLabel: L('Gewinn am Tagesende in €', 'profit at the end of the day in €'), yFormat: (v) => num(v * 100, 0) + L(' %', '%') });
        outline(ch, edges, s0, 'c-theory');
        outline(ch, edges, s1, 'c-emp');
      } else {
        histBox.appendChild(h('p', { class: 'small muted' }, L('Noch keine Tage simuliert.', 'No days simulated yet.')));
      }
      const cell = (j, f) => (d.days ? f(j) : '–');
      table.appendChild(tableBox(['γ = ' + num(g, 2), ANNA, BEN], [
        [L('Tage', 'days'), String(d.days), String(d.days)],
        [L('mittlerer Gewinn', 'mean profit'), cell(0, (j) => eur(mean(d.pnl[j]), 1)), cell(1, (j) => eur(mean(d.pnl[j]), 1))],
        [L('Standardabw. des Gewinns', 'SD of profit'), cell(0, (j) => eur(sdev(d.pnl[j]), 1)), cell(1, (j) => eur(sdev(d.pnl[j]), 1))],
        [L('mittleres Endinventar', 'mean final inventory'), cell(0, (j) => num(mean(d.q[j]), 2)), cell(1, (j) => num(mean(d.q[j]), 2))],
        [L('Standardabw. des Endinventars', 'SD of final inventory'), cell(0, (j) => num(sdev(d.q[j]), 2)), cell(1, (j) => num(sdev(d.q[j]), 2))],
        [L('Fills pro Tag', 'fills per day'), cell(0, (j) => num(d.fills[j] / d.days, 1)), cell(1, (j) => num(d.fills[j] / d.days, 1))]
      ]));
      const total = GAMMAS.reduce((a, x) => a + data[x].days, 0);
      goalText(goal, clicks >= 3, total, 3 * PER, L('Simuliere mindestens ' + 3 * PER + ' Tage', 'Simulate at least ' + 3 * PER + ' days'));
    }
    render();
  }

  // Lesson 5: Ben's strategy (around r, γ = 0.1) in the model, with informed traders and with clustered orders.
  const WORLDS = [
    { id: 'model', cls: 'c-emp', label: L('Modell', 'model'), short: L('Modell', 'model') },
    { id: 'informed', cls: 'c-bad', label: L('informierte Händler', 'informed traders'), short: L('informiert', 'informed') },
    { id: 'cluster', cls: 'c-alt2', label: L('gebündelte Orders', 'clustered orders'), short: L('gebündelt', 'clustered') }
  ];

  function worldsSim(el, api) {
    const PER = 200;
    let clicks = 0;
    const pnl = WORLDS.map(() => []);
    const qs = WORLDS.map(() => []);
    const fills = WORLDS.map(() => 0);
    const histBox = h('div', { class: 'chart-wrap' });
    const table = h('div');
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L(PER + ' Tage in jeder Welt simulieren', 'Simulate ' + PER + ' days in each world'), run, 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Bens Gewinne (Anteil der Tage)', 'Ben’s profits (share of days)')),
      histBox,
      SL.ui.legend(WORLDS.map((w) => ({ cls: w.cls, label: w.label }))),
      table, goal);

    function run() {
      for (let i = 0; i < PER; i += 1) {
        const res = simulateDay(api.rng, AS.g, WORLDS.map((w) => ({ center: 'r', world: w.id })));
        res.forEach((x, j) => {
          pnl[j].push(x.pnl);
          qs[j].push(x.q);
          fills[j] += x.fills;
        });
      }
      clicks += 1;
      if (clicks === 2) api.done();
      render();
    }

    function render() {
      clear(histBox);
      clear(table);
      const days = pnl[0].length;
      if (days) {
        const edges = binEdges([].concat(...pnl), 4);
        const sh = pnl.map((p) => shares(p, edges));
        const yTop = Math.max(0.05, Math.ceil(Math.max(...[].concat(...sh)) * 20) / 20);
        const ch = SL.Chart(histBox, { x: [edges[0], edges[edges.length - 1]], y: [0, yTop], height: 180, xLabel: L('Gewinn am Tagesende in €', 'profit at the end of the day in €'), yFormat: (v) => num(v * 100, 0) + L(' %', '%') });
        sh.forEach((s, j) => outline(ch, edges, s, WORLDS[j].cls));
      } else {
        histBox.appendChild(h('p', { class: 'small muted' }, L('Noch keine Tage simuliert.', 'No days simulated yet.')));
      }
      // Short labels, so that four columns fit at 320 px.
      const cell = (f) => WORLDS.map((w, j) => (days ? f(j) : '–'));
      table.appendChild(tableBox([L('je Tag', 'per day')].concat(WORLDS.map((w) => w.short)), [
        [L('Gewinn, Mittel', 'mean profit')].concat(cell((j) => eur(mean(pnl[j]), 1))),
        [L('Gewinn, Std.-Abw.', 'SD of profit')].concat(cell((j) => eur(sdev(pnl[j]), 1))),
        [L('Endinventar, Std.-Abw.', 'SD of final inventory')].concat(cell((j) => num(sdev(qs[j]), 2))),
        [L('Fills', 'fills')].concat(cell((j) => num(fills[j] / days, 1)))
      ]));
      goal.textContent = (days ? L(days + ' Tage simuliert. ', days + ' days simulated. ') : '') + (clicks >= 2
        ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
        : L('Simuliere mindestens ' + 2 * PER + ' Tage.', 'Simulate at least ' + 2 * PER + ' days.'));
    }
    render();
  }

  // ---------- Lesson 1: risk aversion ----------

  const L1_CE_LISA = 40;
  const L1_PREMIUM = FLIP_MEAN - L1_CE_LISA;
  const L1_U50 = util(FLIP_MEAN, L1_G);
  const L1_EU = (util(FLIP.lo, L1_G) + util(FLIP.hi, L1_G)) / 2;
  // The coin toss has variance 50² = 2500 €²; the mean–variance rule against the exact certainty equivalent.
  const L1_FLIP_VAR = Math.pow((FLIP.hi - FLIP.lo) / 2, 2);
  const L1_MV = round6(ceNormal(FLIP_MEAN, L1_FLIP_VAR, L1_G));
  const L1_CE = ceFlip(FLIP.lo, FLIP.hi, L1_G);
  const L1_CE_LOW = ceFlip(FLIP.lo, FLIP.hi, 0.005);
  const L1_CE_HIGH = ceFlip(FLIP.lo, FLIP.hi, 0.05);
  const N9 = { m: 200, sd: 100, g: 0.01 };
  const N9_ANS = round6(ceNormal(N9.m, N9.sd * N9.sd, N9.g));
  const INV10 = { q: 10, sig: 0.5, tau: 4, g: 0.1 };
  const INV10_VAR = round6(INV10.q * INV10.q * INV10.sig * INV10.sig * INV10.tau);
  const INV10_ANS = round6(riskCost(INV10.q, INV10.g, INV10.sig, INV10.tau));
  const INV11_Q = 20;
  const INV11_ANS = round6(riskCost(INV11_Q, INV10.g, INV10.sig, INV10.tau));
  const N12 = { m: 30, sd: 20, g: 0.05 };
  const N12_ANS = round6(ceNormal(N12.m, N12.sd * N12.sd, N12.g));

  SL.registerCardLesson({
    id: 'm8-nutzen',
    area: AREA,
    level: 8,
    order: 1,
    title: L('Risikoaversion', 'Risk aversion'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du hast die Wahl: <strong>50 € sicher</strong> – oder einen Münzwurf, der dir <strong>0 € oder 100 €</strong> bringt, je mit Wahrscheinlichkeit ½. Was nimmst du?</p>',
          '<p>You have the choice: <strong>€50 for sure</strong> – or a coin toss that pays you <strong>€0 or €100</strong>, each with probability ½. Which do you take?</p>'),
        options: [
          { value: 'sure', label: L('Die sicheren 50 €', 'The sure €50'), why: L('So entscheiden sich die meisten – obwohl beides im Mittel 50 € bringt.', 'That is what most people choose – although both pay €50 on average.') },
          { value: 'flip', label: L('Den Münzwurf', 'The coin toss'), why: L('Mutig: Du nimmst das Risiko ohne Aufpreis. Die meisten verlangen dafür einen Ausgleich.', 'Bold: you take on the risk without any reward for it. Most people want compensation.') },
          { value: 'same', label: L('Egal – beides bringt im Mittel 50 €', 'It makes no difference – both pay €50 on average'), why: L('So denkt, wen nur der Mittelwert interessiert. Wer Schwankungen nicht mag, entscheidet anders.', 'That is how someone thinks who cares only about the mean. Someone who dislikes swings decides differently.') }
        ],
        explain: L('<p>Wer bei gleichem Mittelwert das Sichere vorzieht, ist <strong>risikoavers</strong>. Für einen Market Maker ist das keine Laune: Ein Inventar, dessen Wert schwankt, ist genau so ein Münzwurf. Diese Lektion macht messbar, was ein Risiko kostet.</p>',
          '<p>Someone who prefers the sure thing at the same mean is <strong>risk-averse</strong>. For a market maker this is no whim: an inventory whose value moves is exactly such a coin toss. This lesson measures what a risk costs.</p>')
      },
      {
        type: 'estimate',
        body: L('<p>Statt 50 € bietet man dir eine kleinere sichere Summe an. Bei welcher sicheren Summe wäre es dir <strong>gleich</strong>, ob du sie nimmst oder den Münzwurf (0 € oder 100 €)?</p>',
          '<p>Instead of €50 you are offered a smaller sure amount. At which sure amount would it make <strong>no difference</strong> to you whether you take it or the coin toss (€0 or €100)?</p>'),
        slider: { label: L('Sichere Summe', 'Sure amount'), min: 0, max: 100, step: 1, value: 50, format: (v) => eur(v, 0) },
        feedback(v) {
          const head = L('Deine Summe: <strong>' + eur(v, 0) + '</strong>. Sie heißt dein <strong>Sicherheitsäquivalent</strong> des Münzwurfs. ',
            'Your amount: <strong>' + eur(v, 0) + '</strong>. It is called your <strong>certainty equivalent</strong> of the coin toss. ');
          if (v < FLIP_MEAN) {
            return head + L('Sie liegt ' + eur(FLIP_MEAN - v, 0) + ' unter dem Mittelwert: So viel ist es dir wert, das Risiko loszuwerden. Du bist risikoavers – wie die meisten.',
              'It lies ' + eur(FLIP_MEAN - v, 0) + ' below the mean: that is what getting rid of the risk is worth to you. You are risk-averse – like most people.');
          }
          if (v === FLIP_MEAN) {
            return head + L('Genau der Mittelwert: Du bist risikoneutral, Schwankungen sind dir egal.', 'Exactly the mean: you are risk-neutral, swings do not matter to you.');
          }
          return head + L('Sie liegt über dem Mittelwert: Du würdest für das Risiko sogar etwas bezahlen – risikofreudig.', 'It lies above the mean: you would even pay something for the risk – risk-seeking.');
        }
      },
      {
        type: 'number',
        body: L('<p>Lisa ist es gleich, ob sie den Münzwurf (0 € oder 100 €, je mit Wahrscheinlichkeit ½) nimmt oder sichere <strong>' + eur(L1_CE_LISA, 0) + '</strong>. Diese Summe heißt ihr <strong>Sicherheitsäquivalent</strong> (kurz CE, englisch <em>certainty equivalent</em>). Mittelwert minus Sicherheitsäquivalent heißt <strong>Risikoprämie</strong>: Sie misst, was das Risiko Lisa kostet. Wie groß ist sie?</p>',
          '<p>Lisa does not mind whether she takes the coin toss (€0 or €100, each with probability ½) or a sure <strong>' + eur(L1_CE_LISA, 0) + '</strong>. This amount is called her <strong>certainty equivalent</strong> (CE). Mean minus certainty equivalent is called the <strong>risk premium</strong>: it measures what the risk costs Lisa. How large is it?</p>'),
        answer: L1_PREMIUM,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: L1_CE_LISA, message: L('Das ist ihr Sicherheitsäquivalent selbst.', 'That is her certainty equivalent itself.') },
          { value: FLIP_MEAN, message: L('Das ist der Mittelwert des Münzwurfs.', 'That is the mean of the coin toss.') }
        ],
        explain: L('<p>' + eur(FLIP_MEAN, 0) + ' − ' + eur(L1_CE_LISA, 0) + ' = ' + eur(L1_PREMIUM, 0) + '. Lisa verzichtet im Mittel auf ' + eur(L1_PREMIUM, 0) + ', um das Risiko los zu sein.</p>',
          '<p>' + eur(FLIP_MEAN, 0) + ' − ' + eur(L1_CE_LISA, 0) + ' = ' + eur(L1_PREMIUM, 0) + '. On average, Lisa gives up ' + eur(L1_PREMIUM, 0) + ' to be rid of the risk.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Zwei Münzwürfe mit demselben Mittelwert 50 €: <strong>A</strong> zahlt 40 € oder 60 €, <strong>B</strong> zahlt 0 € oder 100 €. Bei welchem ist das Sicherheitsäquivalent der risikoaversen Lisa höher?</p>',
          '<p>Two coin tosses with the same mean of €50: <strong>A</strong> pays €40 or €60, <strong>B</strong> pays €0 or €100. For which one is the certainty equivalent of risk-averse Lisa higher?</p>'),
        options: [
          { value: 'A', label: 'A' },
          { value: 'B', label: 'B', why: L('B schwankt viel stärker – für Lisa ein Nachteil, kein Vorteil.', 'B swings much more – for Lisa that is a drawback, not an advantage.') },
          { value: 'same', label: L('gleich', 'the same'), why: L('Der Mittelwert ist gleich, das Risiko nicht. Für einen risikoaversen Menschen hängt das Sicherheitsäquivalent auch von der Streuung ab.', 'The mean is the same, the risk is not. For a risk-averse person the certainty equivalent also depends on the spread.') }
        ],
        answer: 'A',
        layout: 'grid',
        explain: L('<p>Bei A liegt Lisas Sicherheitsäquivalent nahe an 50 €, bei B deutlich darunter. Je größer die Streuung, desto größer die Risikoprämie. Als Nächstes eine Formel dafür.</p>',
          '<p>For A, Lisa’s certainty equivalent lies close to €50, for B clearly below. The larger the spread, the larger the risk premium. Next, a formula for it.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Zum Rechnen gibt man Geld einen <strong>Nutzen</strong>: \(u(x) = -e^{-\gamma x}\) mit der <strong>Risikoaversion</strong> \(\gamma > 0\). \(u\) steigt, aber immer langsamer. Eine unsichere Summe \(X\) bewertet man mit dem mittleren Nutzen \(E[u(X)]\).</p><p>Für \(\gamma = ${tex(L1_G)}\) pro €: Was ist größer?</p>`,
          T`<p>To calculate with this, money is given a <strong>utility</strong>: \(u(x) = -e^{-\gamma x}\) with the <strong>risk aversion</strong> \(\gamma > 0\). \(u\) rises, but ever more slowly. An uncertain amount \(X\) is valued by its mean utility \(E[u(X)]\).</p><p>For \(\gamma = ${tex(L1_G)}\) per €: which is larger?</p>`),
        widget: utilityStatic,
        options: [
          { value: 'sure', label: L(T`\(u(50)\), der Nutzen von 50 € sicher`, T`\(u(50)\), the utility of €50 for sure`) },
          { value: 'flip', label: L(T`\(\tfrac12 u(0) + \tfrac12 u(100)\), der mittlere Nutzen des Münzwurfs`, T`\(\tfrac12 u(0) + \tfrac12 u(100)\), the mean utility of the coin toss`),
            why: L(T`Nachgerechnet: \(u(50) = -e^{-1} \approx ${tex(L1_U50, 3)}\), der mittlere Nutzen ist \(\tfrac12(-1 - e^{-2}) \approx ${tex(L1_EU, 3)}\) – kleiner.`, T`Worked out: \(u(50) = -e^{-1} \approx ${tex(L1_U50, 3)}\), the mean utility is \(\tfrac12(-1 - e^{-2}) \approx ${tex(L1_EU, 3)}\) – smaller.`) },
          { value: 'equal', label: L('Beide sind gleich', 'Both are equal'), why: L('Gleich wären sie nur, wenn u eine Gerade wäre. Die Kurve ist gebogen.', 'They would only be equal if u were a straight line. The curve is bent.') }
        ],
        answer: 'sure',
        explain: L(T`<p>\(u(50) \approx ${tex(L1_U50, 3)}\) liegt über \(\tfrac12 u(0) + \tfrac12 u(100) \approx ${tex(L1_EU, 3)}\). Weil \(u\) nach unten gebogen ist, ist der mittlere Nutzen kleiner als der Nutzen des Mittelwerts: Risikoaversion in einer Formel.</p>`,
          T`<p>\(u(50) \approx ${tex(L1_U50, 3)}\) lies above \(\tfrac12 u(0) + \tfrac12 u(100) \approx ${tex(L1_EU, 3)}\). Because \(u\) bends downwards, the mean utility is smaller than the utility of the mean: risk aversion in one formula.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Das <strong>Sicherheitsäquivalent</strong> ist die sichere Summe mit demselben Nutzen wie der Münzwurf: \(u(\text{CE}) = \tfrac12 u(0) + \tfrac12 u(100)\). Im Bild gehst du vom orangen Punkt waagrecht zur Kurve. Verändere \(\gamma\) mindestens dreimal und beobachte CE.</p>`,
          T`<p>The <strong>certainty equivalent</strong> is the sure amount with the same utility as the coin toss: \(u(\text{CE}) = \tfrac12 u(0) + \tfrac12 u(100)\). In the picture you go from the orange dot horizontally to the curve. Change \(\gamma\) at least three times and watch CE.</p>`),
        widget: utilityExplorer,
        explain: L('<p>Bei γ = 0,005 ist CE ≈ ' + eur(L1_CE_LOW, 1) + ', bei γ = 0,05 nur ≈ ' + eur(L1_CE_HIGH, 1) + '. Je risikoaverser, desto tiefer das Sicherheitsäquivalent – und desto größer die Risikoprämie 50 € − CE.</p>',
          '<p>At γ = 0.005, CE ≈ ' + eur(L1_CE_LOW, 1) + '; at γ = 0.05 only ≈ ' + eur(L1_CE_HIGH, 1) + '. The more risk-averse, the lower the certainty equivalent – and the larger the risk premium €50 − CE.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Münzwurf mit 0 € oder 100 €, Nutzen \(u(x) = -e^{-\gamma x}\); das Sicherheitsäquivalent CE löst \(u(\text{CE}) = \tfrac12 u(0) + \tfrac12 u(100)\).`,
          T`Coin toss paying €0 or €100, utility \(u(x) = -e^{-\gamma x}\); the certainty equivalent CE solves \(u(\text{CE}) = \tfrac12 u(0) + \tfrac12 u(100)\).`),
        body: L(T`<p>Wohin geht das Sicherheitsäquivalent, wenn \(\gamma\) gegen 0 geht?</p>`, T`<p>Where does the certainty equivalent go as \(\gamma\) goes to 0?</p>`),
        options: [
          { value: 'mean', label: L('Gegen den Mittelwert 50 €', 'Towards the mean of €50') },
          { value: 'zero', label: L('Gegen 0 €', 'Towards €0'), why: L('Das passiert bei sehr großem γ: Dann zählt fast nur der schlechteste Fall.', 'That happens for very large γ: then almost only the worst case counts.') },
          { value: 'hundred', label: L('Gegen 100 €', 'Towards €100'), why: L('Über den Mittelwert steigt es bei γ > 0 nie, weil u nach unten gebogen ist.', 'It never rises above the mean for γ > 0, because u bends downwards.') }
        ],
        answer: 'mean',
        explain: L('<p>Mit kleinem γ wird die Kurve auf [0, 100] fast gerade, und CE geht gegen 50 €: Wer risikoneutral ist, sieht nur den Mittelwert. γ ist der Regler zwischen „nur der Mittelwert zählt“ und „nur der schlechteste Fall zählt“.</p>',
          '<p>For small γ the curve is almost straight on [0, 100], and CE goes to €50: someone risk-neutral sees only the mean. γ is the dial between “only the mean counts” and “only the worst case counts”.</p>')
      },
      {
        type: 'choice',
        given: L(T`Aus Märkte 5: \(E[e^{aW_t}] = e^{a^2 t/2}\). Weil \(W_v \sim N(0, v)\), ist \(X = m + W_v\) normalverteilt mit Mittelwert \(m\) und Varianz \(v\).`,
          T`From Markets 5: \(E[e^{aW_t}] = e^{a^2 t/2}\). Because \(W_v \sim N(0, v)\), \(X = m + W_v\) is normally distributed with mean \(m\) and variance \(v\).`),
        body: L(T`<p>Dein Gewinn \(X\) ist normalverteilt mit Mittelwert \(m\) und Varianz \(v\). Wie groß ist \(E[e^{-\gamma X}]\)?</p>`,
          T`<p>Your profit \(X\) is normally distributed with mean \(m\) and variance \(v\). What is \(E[e^{-\gamma X}]\)?</p>`),
        options: [
          { value: 'right', label: T`\(e^{-\gamma m + \gamma^2 v/2}\)` },
          { value: 'mean', label: T`\(e^{-\gamma m}\)`, why: L(T`Das wäre \(e^{-\gamma E[X]}\): Die Streuung fehlt. Weil \(e^x\) nach oben gebogen ist, ziehen Ausschläge den Mittelwert hoch.`, T`That would be \(e^{-\gamma E[X]}\): the spread is missing. Because \(e^x\) bends upwards, swings pull the mean up.`) },
          { value: 'minus', label: T`\(e^{-\gamma m - \gamma^2 v/2}\)`, why: L(T`Mit \(a = -\gamma\) ist \(a^2 = \gamma^2\) positiv: Der Zusatzterm ist \(+\gamma^2 v/2\).`, T`With \(a = -\gamma\), \(a^2 = \gamma^2\) is positive: the extra term is \(+\gamma^2 v/2\).`) }
        ],
        answer: 'right',
        explain: L(T`<p>\(E[e^{-\gamma X}] = e^{-\gamma m}\,E[e^{-\gamma W_v}] = e^{-\gamma m + \gamma^2 v/2} = e^{-\gamma(m - \gamma v/2)}\). Also ist \(E[u(X)] = u\big(m - \tfrac{\gamma}{2}v\big)\):</p>\[\text{CE} = m - \tfrac{\gamma}{2}\,v.\]<p>Für normalverteilte Gewinne gilt das exakt. Für andere Verteilungen ist es eine Näherung, die gut ist, solange \(\gamma\) mal die Streuung klein ist. Beim Münzwurf mit \(\gamma = ${tex(L1_G)}\) gibt die Regel \(${tex(L1_MV)}\) €, exakt sind es \(${tex(L1_CE, 1)}\) €.</p>`,
          T`<p>\(E[e^{-\gamma X}] = e^{-\gamma m}\,E[e^{-\gamma W_v}] = e^{-\gamma m + \gamma^2 v/2} = e^{-\gamma(m - \gamma v/2)}\). So \(E[u(X)] = u\big(m - \tfrac{\gamma}{2}v\big)\):</p>\[\text{CE} = m - \tfrac{\gamma}{2}\,v.\]<p>For normally distributed profits this holds exactly. For other distributions it is an approximation that is good as long as \(\gamma\) times the spread is small. For the coin toss with \(\gamma = ${tex(L1_G)}\) the rule gives €${tex(L1_MV)}, exactly it is €${tex(L1_CE, 1)}.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Position bringt einen normalverteilten Gewinn mit Mittelwert ${eur(N9.m, 0)} und Standardabweichung ${eur(N9.sd, 0)}. Deine Risikoaversion ist \(\gamma = ${tex(N9.g)}\) pro €. Wie groß ist dein Sicherheitsäquivalent?</p>`,
          T`<p>A position brings a normally distributed profit with mean ${eur(N9.m, 0)} and standard deviation ${eur(N9.sd, 0)}. Your risk aversion is \(\gamma = ${tex(N9.g)}\) per €. What is your certainty equivalent?</p>`),
        answer: N9_ANS,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        hint: L(T`\(\text{CE} = m - \tfrac{\gamma}{2}\,v\) mit der Varianz \(v\), nicht der Standardabweichung.`, T`\(\text{CE} = m - \tfrac{\gamma}{2}\,v\) with the variance \(v\), not the standard deviation.`),
        mistakes: [
          { value: round6(N9.m - (N9.g / 2) * N9.sd), message: L('Du hast die Standardabweichung eingesetzt. In die Regel gehört die Varianz.', 'You used the standard deviation. The rule needs the variance.') },
          { value: round6(N9.m - N9.g * N9.sd * N9.sd), message: L('Der Faktor ½ fehlt: CE = m − (γ/2)·v.', 'The factor ½ is missing: CE = m − (γ/2)·v.') },
          { value: N9.m, message: L('Das ist der Mittelwert. Das Risiko kostet etwas.', 'That is the mean. The risk costs something.') }
        ],
        scaffold: {
          body: L('<p>Welche Varianz hat der Gewinn?</p>', '<p>What is the variance of the profit?</p>'),
          options: [
            { value: 'v', label: L('10 000 €²', '10,000 €²') },
            { value: 'sd', label: L('100 €²', '100 €²'), why: L('100 € ist die Standardabweichung. Die Varianz ist ihr Quadrat.', '€100 is the standard deviation. The variance is its square.') },
            { value: 'twice', label: L('200 €²', '200 €²'), why: L('Quadrieren heißt mit sich selbst malnehmen, nicht verdoppeln.', 'Squaring means multiplying by itself, not doubling.') }
          ],
          answer: 'v',
          explain: L('100² = 10 000.', '100² = 10,000.')
        },
        explain: L(T`<p>\(v = 100^2 = 10\,000\) €², also \(\text{CE} = 200 - \tfrac{${tex(N9.g)}}{2} \cdot 10\,000 = ${tex(N9_ANS)}\) €. Das Risiko kostet dich ${eur(N9.m - N9_ANS, 0)}.</p>`,
          T`<p>\(v = 100^2 = 10\,000\) €², so \(\text{CE} = 200 - \tfrac{${tex(N9.g)}}{2} \cdot 10\,000 = ${tex(N9_ANS)}\) euros. The risk costs you ${eur(N9.m - N9_ANS, 0)}.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Du hältst \(q = ${INV10.q}\) Aktien und kannst sie erst in \(T - t = ${INV10.tau}\) Minuten verkaufen. Der Mittelkurs ist eine Brownsche Bewegung ohne Drift mit \(\sigma = ${tex(INV10.sig)}\) € pro \(\sqrt{\text{Minute}}\). Der Wert deiner Aktien ändert sich also um eine normalverteilte Größe mit Mittelwert 0 und Varianz \(q^2\sigma^2(T - t)\). Mit \(\gamma = ${tex(INV10.g)}\) pro €: Um wie viel liegt dein Sicherheitsäquivalent unter dem heutigen Wert \(q\,s\)?</p>`,
          T`<p>You hold \(q = ${INV10.q}\) shares and can only sell them in \(T - t = ${INV10.tau}\) minutes. The mid-price is a Brownian motion without drift with \(\sigma = ${tex(INV10.sig)}\) € per \(\sqrt{\text{minute}}\). So the value of your shares changes by a normal amount with mean 0 and variance \(q^2\sigma^2(T - t)\). With \(\gamma = ${tex(INV10.g)}\) per €: by how much does your certainty equivalent lie below today’s value \(q\,s\)?</p>`),
        answer: INV10_ANS,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: round6(INV10.g * INV10_VAR), message: L('Der Faktor ½ fehlt: Der Abzug ist (γ/2)·Varianz.', 'The factor ½ is missing: the deduction is (γ/2)·variance.') },
          { value: round6((INV10.g / 2) * INV10.q * INV10.sig * INV10.sig * INV10.tau), message: L('Auch q steht im Quadrat: Die Varianz von q·X ist q²·Var(X). Und es zählt die Varianz, nicht die Standardabweichung.', 'q is squared too: the variance of q·X is q²·Var(X). And it is the variance that counts, not the standard deviation.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Varianz \(q^2\sigma^2(T - t)\)?</p>`, T`<p>What is the variance \(q^2\sigma^2(T - t)\)?</p>`),
          options: [
            { value: 'v', label: num(INV10_VAR, 0) + ' €²' },
            { value: 'q', label: num(INV10.q * INV10.sig * INV10.sig * INV10.tau, 0) + ' €²', why: L('Das ist q·σ²·(T − t) – q gehört ins Quadrat.', 'That is q·σ²·(T − t) – q has to be squared.') },
            { value: 'sd', label: num(2 * INV10.q, 0) + ' €²', why: L('Rechne Schritt für Schritt: 10² · 0,5² · 4.', 'Work it out step by step: 10² · 0.5² · 4.') }
          ],
          answer: 'v',
          explain: L(T`\(10^2 \cdot ${tex(0.25)} \cdot 4 = ${INV10_VAR}\).`, T`\(10^2 \cdot ${tex(0.25)} \cdot 4 = ${INV10_VAR}\).`)
        },
        explain: L(T`<p>Varianz \(10^2 \cdot ${tex(INV10.sig)}^2 \cdot ${INV10.tau} = ${INV10_VAR}\) €², Abzug \(\tfrac{${tex(INV10.g)}}{2} \cdot ${INV10_VAR} = ${tex(INV10_ANS)}\) €. Inventar kostet etwas, obwohl der Kurs im Mittel nicht fällt: Für dich sind die Aktien ${eur(INV10_ANS, 0)} weniger wert als \(q\,s\). Dieser Abzug wächst mit \(q^2\).</p>`,
          T`<p>Variance \(10^2 \cdot ${tex(INV10.sig)}^2 \cdot ${INV10.tau} = ${INV10_VAR}\) €², deduction \(\tfrac{${tex(INV10.g)}}{2} \cdot ${INV10_VAR} = ${tex(INV10_ANS)}\) euros. Inventory costs something although the price does not fall on average: to you the shares are worth ${eur(INV10_ANS, 0)} less than \(q\,s\). This deduction grows with \(q^2\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Du hältst \(q = ${INV11_Q}\) Aktien und kannst sie erst in \(T - t = ${INV10.tau}\) Minuten verkaufen; der Mittelkurs ist eine Brownsche Bewegung ohne Drift mit \(\sigma = ${tex(INV10.sig)}\) € pro \(\sqrt{\text{Minute}}\), \(\gamma = ${tex(INV10.g)}\) pro €. Um wie viel liegt dein Sicherheitsäquivalent unter \(q\,s\)?</p>`,
          T`<p>You hold \(q = ${INV11_Q}\) shares and can only sell them in \(T - t = ${INV10.tau}\) minutes; the mid-price is a Brownian motion without drift with \(\sigma = ${tex(INV10.sig)}\) € per \(\sqrt{\text{minute}}\), \(\gamma = ${tex(INV10.g)}\) per €. By how much does your certainty equivalent lie below \(q\,s\)?</p>`),
        answer: INV11_ANS,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: round6(riskCost(INV11_Q, INV10.g, INV10.sig, INV10.tau) / 2), message: L('Der Abzug wächst mit q², nicht mit q: Doppeltes Inventar heißt vierfacher Abzug.', 'The deduction grows with q², not with q: twice the inventory means four times the deduction.') },
          { value: round6(2 * INV11_ANS), message: L('Der Faktor ½ fehlt: Der Abzug ist (γ/2)·Varianz.', 'The factor ½ is missing: the deduction is (γ/2)·variance.') }
        ],
        explain: L(T`<p>\(\tfrac{${tex(INV10.g)}}{2} \cdot ${INV11_Q}^2 \cdot ${tex(INV10.sig)}^2 \cdot ${INV10.tau} = ${tex(INV11_ANS)}\) €: doppeltes Inventar, vierfacher Abzug.</p>`,
          T`<p>\(\tfrac{${tex(INV10.g)}}{2} \cdot ${INV11_Q}^2 \cdot ${tex(INV10.sig)}^2 \cdot ${INV10.tau} = ${tex(INV11_ANS)}\) euros: twice the inventory, four times the deduction.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Handelstag bringt einen normalverteilten Gewinn mit Mittelwert ${eur(N12.m, 0)} und Standardabweichung ${eur(N12.sd, 0)}. Deine Risikoaversion ist \(\gamma = ${tex(N12.g)}\) pro €. Wie groß ist dein Sicherheitsäquivalent für den Tag?</p>`,
          T`<p>A trading day brings a normally distributed profit with mean ${eur(N12.m, 0)} and standard deviation ${eur(N12.sd, 0)}. Your risk aversion is \(\gamma = ${tex(N12.g)}\) per €. What is your certainty equivalent for the day?</p>`),
        answer: N12_ANS,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: round6(N12.m - (N12.g / 2) * N12.sd), message: L('In die Regel gehört die Varianz, nicht die Standardabweichung.', 'The rule needs the variance, not the standard deviation.') },
          { value: round6(N12.m - N12.g * N12.sd * N12.sd), message: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') },
          { value: N12.m, message: L('Das ist der Mittelwert. Das Risiko kostet etwas.', 'That is the mean. The risk costs something.') }
        ],
        explain: L(T`<p>\(${N12.m} - \tfrac{${tex(N12.g)}}{2} \cdot ${N12.sd}^2 = ${N12.m} - ${tex(N12.m - N12_ANS)} = ${tex(N12_ANS)}\) €.</p>`,
          T`<p>\(${N12.m} - \tfrac{${tex(N12.g)}}{2} \cdot ${N12.sd}^2 = ${N12.m} - ${tex(N12.m - N12_ANS)} = ${tex(N12_ANS)}\) euros.</p>`)
      }
    ]
  });

  // ---------- Lesson 2: the reservation price, derived ----------

  // Running example: s = 100 €, σ = 1 € per √minute, T − t = 4 minutes, γ = 0.1 per €, q = 4.
  const R2_VAR = round6(R2.q * R2.q * R2.sig * R2.sig * R2.tau);
  const R2_D = (q) => round6(riskCost(q, R2.g, R2.sig, R2.tau));
  const R2_UNIT = round6(R2.g / 2 * R2.sig * R2.sig * R2.tau);
  const R2_RB = round6(resBid(R2.s, R2.q, R2.g, R2.sig, R2.tau));
  const R2_RA = round6(resAsk(R2.s, R2.q, R2.g, R2.sig, R2.tau));
  const R2_R = round6(resPrice(R2.s, R2.q, R2.g, R2.sig, R2.tau));
  const R2_BAND = round6(R2.g * R2.sig * R2.sig * R2.tau);
  const R11 = { s: 50, q: -3, g: 0.2, sig: 0.5, tau: 2 };
  const R11_ANS = round6(resPrice(R11.s, R11.q, R11.g, R11.sig, R11.tau));
  const R12 = { s: 20, q: 2, g: 0.5, sig: 0.4, tau: 5 };
  const R12_ANS = round6(resAsk(R12.s, R12.q, R12.g, R12.sig, R12.tau));
  const R12_BAND = round6(R12.g * R12.sig * R12.sig * R12.tau);

  SL.registerCardLesson({
    id: 'm8-reservation',
    area: AREA,
    level: 8,
    order: 2,
    title: L('Der Reservationspreis, hergeleitet', 'The reservation price, derived'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Du bist Market Maker und hast 4 Aktien im Inventar (\(q = 4\)). Der Mittelkurs steht bei 100 €. Jemand bietet dir eine fünfte Aktie zu genau 100 € an. Nimmst du sie?</p>`,
          T`<p>You are a market maker with 4 shares in your inventory (\(q = 4\)). The mid-price is €100. Someone offers you a fifth share at exactly €100. Do you take it?</p>`),
        options: [
          { value: 'yes', label: L('Ja – 100 € ist ein fairer Preis', 'Yes – €100 is a fair price'), why: L('Im Mittel schon. Aber die fünfte Aktie vergrößert dein Risiko – ist dir das egal?', 'On average, yes. But the fifth share adds to your risk – do you not mind?') },
          { value: 'cheaper', label: L('Nur, wenn sie billiger ist', 'Only if it is cheaper'), why: L('So denken Market Maker: Mehr Inventar heißt mehr Risiko, dafür willst du einen Abschlag.', 'That is how market makers think: more inventory means more risk, so you want a discount.') },
          { value: 'more', label: L('Ja – ich würde sogar mehr zahlen', 'Yes – I would even pay more'), why: L('Damit würdest du für zusätzliches Risiko auch noch draufzahlen.', 'Then you would pay extra for taking on more risk.') }
        ],
        explain: L('<p>In dieser Lektion rechnest du den Preis aus, bei dem dir der Kauf genau egal ist – und leitest so die Formel für den Reservationspreis her, die Prozesse 8 nur gezeigt hat.</p>',
          '<p>In this lesson you work out the price at which buying makes no difference to you – and so derive the formula for the reservation price that Processes 8 only showed.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Du hast 4 Aktien im Inventar. Welches Geschäft verkleinert dein Risiko?</p>', '<p>You have 4 shares in your inventory. Which trade makes your risk smaller?</p>'),
        options: [
          { value: 'sell', label: L('Eine Aktie verkaufen', 'Selling one share') },
          { value: 'buy', label: L('Eine Aktie kaufen', 'Buying one share'), why: L('Dann hältst du 5 Aktien – ihr Wert schwankt stärker.', 'Then you hold 5 shares – their value swings more.') },
          { value: 'none', label: L('Beide gleich', 'Both the same'), why: L('Das Risiko hängt an der Größe des Inventars: 3 Aktien schwanken weniger als 5.', 'The risk depends on the size of the inventory: 3 shares swing less than 5.') }
        ],
        answer: 'sell',
        explain: L('<p>Verkaufen bringt dich näher an q = 0. Deshalb bist du beim Verkaufen nachgiebiger und beim Kaufen wählerischer – beide Preise, die du akzeptierst, rutschen nach unten. Jetzt rechnen wir das genau aus.</p>',
          '<p>Selling brings you closer to q = 0. So you are more relaxed about selling and pickier about buying – both prices you accept slide down. Now we work it out exactly.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Der Plan: Du hältst deine \(q\) Aktien bis zum Zeitpunkt \(T\), ohne zu handeln. Der Mittelkurs ist eine Brownsche Bewegung ohne Drift (Prozesse 8): \(s_T = s + \sigma(W_T - W_t)\). Mit \(q = ${R2.q}\), \(\sigma = ${R2.sig}\) € pro \(\sqrt{\text{Minute}}\) und \(T - t = ${R2.tau}\) Minuten: Welche Varianz hat der Wert \(q\,s_T\) deiner Aktien?</p>`,
          T`<p>The plan: you hold your \(q\) shares until time \(T\) without trading. The mid-price is a Brownian motion without drift (Processes 8): \(s_T = s + \sigma(W_T - W_t)\). With \(q = ${R2.q}\), \(\sigma = ${R2.sig}\) € per \(\sqrt{\text{minute}}\) and \(T - t = ${R2.tau}\) minutes: what is the variance of the value \(q\,s_T\) of your shares?</p>`),
        answer: R2_VAR,
        tol: EXACT,
        percentHint: false,
        unit: '€²',
        mistakes: [
          { value: round6(R2.q * R2.sig * Math.sqrt(R2.tau)), message: L('Das ist die Standardabweichung. Gefragt ist die Varianz.', 'That is the standard deviation. The question asks for the variance.') },
          { value: round6(R2.q * R2.sig * R2.sig * R2.tau), message: L('Auch q steht im Quadrat: Var(q·X) = q²·Var(X).', 'q is squared too: Var(q·X) = q²·Var(X).') },
          { value: round6(R2.q * R2.q * R2.sig * R2.sig * Math.sqrt(R2.tau)), message: L('Die Varianz der Brownschen Bewegung wächst mit T − t, nicht mit der Wurzel daraus.', 'The variance of Brownian motion grows with T − t, not with its square root.') }
        ],
        explain: L(T`<p>\(\operatorname{Var}(q\,s_T) = q^2\sigma^2(T - t) = ${R2.q * R2.q} \cdot ${R2.sig} \cdot ${R2.tau} = ${R2_VAR}\) €², die Standardabweichung ist ${eur(Math.sqrt(R2_VAR), 0)}. Der Mittelwert ist \(q\,s = ${R2.q * R2.s}\) €.</p>`,
          T`<p>\(\operatorname{Var}(q\,s_T) = q^2\sigma^2(T - t) = ${R2.q * R2.q} \cdot ${R2.sig} \cdot ${R2.tau} = ${R2_VAR}\) €², the standard deviation is ${eur(Math.sqrt(R2_VAR), 0)}. The mean is \(q\,s = ${R2.q * R2.s}\) euros.</p>`)
      },
      {
        type: 'number',
        given: L(T`Du hältst \(q = ${R2.q}\) Aktien bis \(T\); ihr Wert \(q\,s_T\) ist normalverteilt mit Mittelwert \(q\,s\) und Varianz \(q^2\sigma^2(T - t) = ${R2_VAR}\) €²; Risikoaversion \(\gamma = ${tex(R2.g)}\) pro €.`,
          T`You hold \(q = ${R2.q}\) shares until \(T\); their value \(q\,s_T\) is normally distributed with mean \(q\,s\) and variance \(q^2\sigma^2(T - t) = ${R2_VAR}\) €²; risk aversion \(\gamma = ${tex(R2.g)}\) per €.`),
        body: L(T`<p>Mit der Regel aus Lektion 1 ist das Sicherheitsäquivalent deines Buchs (Bargeld \(x\) plus Aktien) \[x + q\,s - \tfrac{\gamma}{2}\,q^2\sigma^2(T - t).\] Wie groß ist der Risikoabzug \(\tfrac{\gamma}{2}\,q^2\sigma^2(T - t)\)?</p>`,
          T`<p>With the rule from lesson 1, the certainty equivalent of your book (cash \(x\) plus shares) is \[x + q\,s - \tfrac{\gamma}{2}\,q^2\sigma^2(T - t).\] How large is the risk deduction \(\tfrac{\gamma}{2}\,q^2\sigma^2(T - t)\)?</p>`),
        answer: R2_D(R2.q),
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: round6(R2.g * R2_VAR), message: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') },
          { value: round6(R2.g / 2 * Math.sqrt(R2_VAR)), message: L('Du hast die Standardabweichung genommen. In den Abzug gehört die Varianz.', 'You used the standard deviation. The deduction needs the variance.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Zahl steht für \(q^2\sigma^2(T - t)\)?</p>`, T`<p>Which number stands for \(q^2\sigma^2(T - t)\)?</p>`),
          options: [
            { value: 'v', label: String(R2_VAR) },
            { value: 'sd', label: String(Math.sqrt(R2_VAR)), why: L('Das ist die Standardabweichung.', 'That is the standard deviation.') },
            { value: 'q', label: String(R2.q * R2.q), why: L('Das ist nur q². σ²(T − t) gehört dazu.', 'That is only q². σ²(T − t) belongs to it.') }
          ],
          answer: 'v',
          explain: L('Die Varianz ' + R2_VAR + ' €² steht im Gegeben-Feld.', 'The variance ' + R2_VAR + ' €² is in the Given box.')
        },
        explain: L(T`<p>\(\tfrac{${tex(R2.g)}}{2} \cdot ${R2_VAR} = ${tex(R2_D(R2.q))}\) €. Wir nennen diesen Abzug \(D(q) = \tfrac{\gamma}{2}\,q^2\sigma^2(T - t)\); hier ist \(D(q) = ${tex(R2_UNIT)}\,q^2\) €.</p>`,
          T`<p>\(\tfrac{${tex(R2.g)}}{2} \cdot ${R2_VAR} = ${tex(R2_D(R2.q))}\) euros. We call this deduction \(D(q) = \tfrac{\gamma}{2}\,q^2\sigma^2(T - t)\); here \(D(q) = ${tex(R2_UNIT)}\,q^2\) euros.</p>`)
      },
      {
        type: 'number',
        given: L(T`Mittelkurs \(s = ${R2.s}\) €; Risikoabzug \(D(q) = ${tex(R2_UNIT)}\,q^2\) €, also \(D(4) = ${tex(R2_D(4))}\) und \(D(5) = ${tex(R2_D(5))}\); Sicherheitsäquivalent des Buchs \(x + q\,s - D(q)\).`,
          T`Mid-price \(s = ${R2.s}\) €; risk deduction \(D(q) = ${tex(R2_UNIT)}\,q^2\) €, so \(D(4) = ${tex(R2_D(4))}\) and \(D(5) = ${tex(R2_D(5))}\); certainty equivalent of the book \(x + q\,s - D(q)\).`),
        body: L(T`<p>Du kaufst die fünfte Aktie zum Preis \(p\): Dein Bargeld sinkt um \(p\), deine Aktien sind im Mittel ${eur(R2.s, 0)} mehr wert, und der Risikoabzug steigt von \(${tex(R2_D(4))}\) auf \(${tex(R2_D(5))}\) €. Bei welchem \(p\) bleibt dein Sicherheitsäquivalent gleich?</p>`,
          T`<p>You buy the fifth share at the price \(p\): your cash falls by \(p\), your shares are worth ${eur(R2.s, 0)} more on average, and the risk deduction rises from \(${tex(R2_D(4))}\) to \(${tex(R2_D(5))}\) euros. At which \(p\) does your certainty equivalent stay the same?</p>`),
        answer: R2_RB,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: R2.s, message: L('Beim Mittelkurs verlierst du an Sicherheitsäquivalent: Der Abzug steigt.', 'At the mid-price you lose certainty equivalent: the deduction rises.') },
          { value: round6(R2.s - R2_D(5)), message: L('Abziehen musst du nur, um wie viel der Abzug steigt, nicht den ganzen neuen Abzug.', 'Subtract only how much the deduction rises, not the whole new deduction.') },
          { value: round6(R2.s - R2_D(4)), message: L('Das ist der alte Abzug. Es zählt, um wie viel er durch die fünfte Aktie wächst.', 'That is the old deduction. What counts is how much the fifth share adds to it.') },
          { value: round6(R2.s + R2_D(5) - R2_D(4)), message: L('Vorzeichen: Die fünfte Aktie bringt Risiko, du zahlst also weniger als den Mittelkurs.', 'Sign: the fifth share brings risk, so you pay less than the mid-price.') }
        ],
        scaffold: {
          body: L('<p>Um wie viel erhöht die fünfte Aktie den Risikoabzug?</p>', '<p>By how much does the fifth share raise the risk deduction?</p>'),
          options: [
            { value: 'd', label: eur(R2_D(5) - R2_D(4), 1) },
            { value: 'new', label: eur(R2_D(5), 1), why: L('Das ist der ganze neue Abzug, nicht der Zuwachs.', 'That is the whole new deduction, not the increase.') },
            { value: 'unit', label: eur(R2_UNIT, 1), why: L('Das ist der Faktor vor q².', 'That is the factor in front of q².') }
          ],
          answer: 'd',
          explain: L(T`\(${tex(R2_D(5))} - ${tex(R2_D(4))} = ${tex(R2_D(5) - R2_D(4))}\).`, T`\(${tex(R2_D(5))} - ${tex(R2_D(4))} = ${tex(R2_D(5) - R2_D(4))}\).`)
        },
        explain: L(T`<p>\(-p + ${R2.s} - (${tex(R2_D(5))} - ${tex(R2_D(4))}) = 0\), also \(p = ${R2.s} - ${tex(R2_D(5) - R2_D(4))} = ${tex(R2_RB)}\) €. Das ist dein <strong>Reservations-Bid</strong> \(r^b\): Unter diesem Preis erhöht ein Kauf dein Sicherheitsäquivalent, darüber senkt er es.</p>`,
          T`<p>\(-p + ${R2.s} - (${tex(R2_D(5))} - ${tex(R2_D(4))}) = 0\), so \(p = ${R2.s} - ${tex(R2_D(5) - R2_D(4))} = ${tex(R2_RB)}\) euros. This is your <strong>reservation bid</strong> \(r^b\): below this price a purchase raises your certainty equivalent, above it lowers it.</p>`)
      },
      {
        type: 'number',
        given: L(T`Mittelkurs \(s = ${R2.s}\) €; du hältst \(q = 4\) Aktien; Risikoabzug \(D(q) = ${tex(R2_UNIT)}\,q^2\) €, also \(D(3) = ${tex(R2_D(3))}\) und \(D(4) = ${tex(R2_D(4))}\).`,
          T`Mid-price \(s = ${R2.s}\) €; you hold \(q = 4\) shares; risk deduction \(D(q) = ${tex(R2_UNIT)}\,q^2\) €, so \(D(3) = ${tex(R2_D(3))}\) and \(D(4) = ${tex(R2_D(4))}\).`),
        body: L(T`<p>Jetzt verkaufst du eine Aktie zum Preis \(p\): Du bekommst \(p\), gibst eine Aktie ab, die im Mittel ${eur(R2.s, 0)} wert ist, und der Risikoabzug fällt von \(${tex(R2_D(4))}\) auf \(${tex(R2_D(3))}\) €. Welchen Preis \(p\) musst du mindestens bekommen?</p>`,
          T`<p>Now you sell one share at the price \(p\): you receive \(p\), give up a share worth ${eur(R2.s, 0)} on average, and the risk deduction falls from \(${tex(R2_D(4))}\) to \(${tex(R2_D(3))}\) euros. What is the lowest price \(p\) you must get?</p>`),
        answer: R2_RA,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: round6(R2.s + R2_D(4) - R2_D(3)), message: L('Vorzeichen: Der Verkauf senkt dein Risiko – dafür gibst du dich mit weniger als dem Mittelkurs zufrieden.', 'Sign: the sale lowers your risk – for that you settle for less than the mid-price.') },
          { value: R2.s, message: L('Der Verkauf senkt den Risikoabzug. Diesen Gewinn darfst du vom Preis abziehen.', 'The sale lowers the risk deduction. You may take this gain off the price.') },
          { value: R2_RB, message: L('Das ist der Reservations-Bid für den Kauf der fünften Aktie. Beim Verkauf zählt der Schritt von 4 auf 3.', 'That is the reservation bid for buying the fifth share. For the sale, the step from 4 to 3 counts.') }
        ],
        explain: L(T`<p>\(p - ${R2.s} + (${tex(R2_D(4))} - ${tex(R2_D(3))}) = 0\), also \(p = ${R2.s} - ${tex(R2_D(4) - R2_D(3))} = ${tex(R2_RA)}\) €: dein <strong>Reservations-Ask</strong> \(r^a\). Bemerkenswert: Beide liegen unter dem Mittelkurs – mit 4 Aktien würdest du sogar unter 100 € verkaufen.</p>`,
          T`<p>\(p - ${R2.s} + (${tex(R2_D(4))} - ${tex(R2_D(3))}) = 0\), so \(p = ${R2.s} - ${tex(R2_D(4) - R2_D(3))} = ${tex(R2_RA)}\) euros: your <strong>reservation ask</strong> \(r^a\). Remarkably, both lie below the mid-price – with 4 shares you would even sell below €100.</p>`)
      },
      {
        type: 'info',
        title: L('Der Reservationspreis', 'The reservation price'),
        body: L(T`<p>Allgemein, mit \(D(q) = \tfrac{\gamma}{2}q^2\sigma^2(T - t)\) und \((q+1)^2 - q^2 = 2q + 1\):</p>\[\begin{aligned} r^b &= s - [D(q+1) - D(q)] = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}, \\ r^a &= s - [D(q) - D(q-1)] = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}. \end{aligned}\]<p>Ihre Mitte ist der <strong>Reservationspreis</strong> \[r = s - q\,\gamma\,\sigma^2\,(T - t),\] im Beispiel \(${R2.s} - ${R2.q} \cdot ${tex(R2_BAND)} = ${tex(R2_R)}\) €. Das ist die Formel aus Prozesse 8, jetzt hergeleitet.</p>`,
          T`<p>In general, with \(D(q) = \tfrac{\gamma}{2}q^2\sigma^2(T - t)\) and \((q+1)^2 - q^2 = 2q + 1\):</p>\[\begin{aligned} r^b &= s - [D(q+1) - D(q)] = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}, \\ r^a &= s - [D(q) - D(q-1)] = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}. \end{aligned}\]<p>Their midpoint is the <strong>reservation price</strong> \[r = s - q\,\gamma\,\sigma^2\,(T - t),\] in the example \(${R2.s} - ${R2.q} \cdot ${tex(R2_BAND)} = ${tex(R2_R)}\) euros. This is the formula from Processes 8, now derived.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Reservations-Bid \(r^b\), Reservationspreis \(r\) und Reservations-Ask \(r^a\) für jedes Inventar \(q\), mit \(s = ${R2.s}\) €, \(\gamma = ${tex(R2.g)}\) pro € und \(\sigma = ${R2.sig}\) € pro \(\sqrt{\text{Minute}}\). Verändere \(q\) und die Restzeit \(T - t\) mindestens dreimal.</p>`,
          T`<p>Reservation bid \(r^b\), reservation price \(r\) and reservation ask \(r^a\) for every inventory \(q\), with \(s = ${R2.s}\) €, \(\gamma = ${tex(R2.g)}\) per € and \(\sigma = ${R2.sig}\) € per \(\sqrt{\text{minute}}\). Change \(q\) and the time left \(T - t\) at least three times.</p>`),
        widget: reservationBand,
        explain: L('<p>Alle drei Linien fallen mit q, mit der Steigung γσ²(T − t). Ihr Abstand rᵃ − rᵇ = γσ²(T − t) hängt nicht von q ab. Bei q = 0 liegen sie symmetrisch um s.</p>',
          '<p>All three lines fall with q, with slope γσ²(T − t). Their gap rᵃ − rᵇ = γσ²(T − t) does not depend on q. At q = 0 they lie symmetrically around s.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`\(r^b = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}\), \(r = s - q\gamma\sigma^2(T - t)\), \(r^a = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}\); im Bild für \(q\) von −5 bis 5 und verschiedene Restzeiten \(T - t\).`,
          T`\(r^b = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}\), \(r = s - q\gamma\sigma^2(T - t)\), \(r^a = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}\); in the picture for \(q\) from −5 to 5 and different times left \(T - t\).`),
        body: L(T`<p>Was passiert mit \(r^b\), \(r\) und \(r^a\), wenn die Restzeit \(T - t\) gegen 0 geht?</p>`, T`<p>What happens to \(r^b\), \(r\) and \(r^a\) as the time left \(T - t\) goes to 0?</p>`),
        options: [
          { value: 'mid', label: L('Alle drei rücken auf den Mittelkurs s', 'All three move onto the mid-price s') },
          { value: 'apart', label: L('Sie laufen auseinander', 'They move apart'), why: L('Ihr Abstand ist γσ²(T − t) – er schrumpft mit der Restzeit.', 'Their gap is γσ²(T − t) – it shrinks with the time left.') },
          { value: 'stay', label: L('Sie bleiben, wo sie sind', 'They stay where they are'), why: L('T − t steht in allen drei Formeln.', 'T − t appears in all three formulas.') }
        ],
        answer: 'mid',
        explain: L('<p>Kurz vor T bleibt kaum Zeit, in der der Kurs dein Inventar bewegen kann: Das Risiko und mit ihm die Verschiebung verschwinden. Im Modell wird das Inventar bei T zum Mittelkurs bewertet; wer in Wirklichkeit zum Schluss ohne Inventar sein muss, hat ein anderes Ziel.</p>',
          '<p>Shortly before T there is hardly any time left for the price to move your inventory: the risk, and with it the shift, disappears. In the model the inventory is valued at the mid-price at T; a desk that really must be flat at the close has a different goal.</p>')
      },
      {
        type: 'choice',
        given: L(T`Herleitung dieser Lektion: \(r^b\) und \(r^a\) sind die Preise, bei denen ein Kauf oder Verkauf einer Aktie das Sicherheitsäquivalent \(x + q\,s - \tfrac{\gamma}{2}q^2\sigma^2(T - t)\) deines Buchs nicht ändert; \(r\) ist ihre Mitte.`,
          T`Derivation of this lesson: \(r^b\) and \(r^a\) are the prices at which buying or selling one share leaves the certainty equivalent \(x + q\,s - \tfrac{\gamma}{2}q^2\sigma^2(T - t)\) of your book unchanged; \(r\) is their midpoint.`),
        body: L('<p>Diese Herleitung ist eine Skizze. Welche Vereinfachung steckt in ihr, die das volle Modell von Avellaneda und Stoikov nicht macht?</p>',
          '<p>This derivation is a sketch. Which simplification does it make that the full model of Avellaneda and Stoikov does not?</p>'),
        options: [
          { value: 'frozen', label: L('Du hältst dein Inventar bis T, ohne weiter zu quotieren', 'You hold your inventory until T without quoting any further') },
          { value: 'drift', label: L('Der Mittelkurs hat keine Drift', 'The mid-price has no drift'), why: L('Das nimmt auch das volle Modell an: Der Kurs ist dort ebenfalls eine Brownsche Bewegung ohne Drift.', 'The full model assumes that too: there the price is also a Brownian motion without drift.') },
          { value: 'normal', label: L('Der Mittelkurs am Ende ist normalverteilt', 'The mid-price at the end is normally distributed'), why: L(T`Das gilt auch im vollen Modell: Der Mittelkurs ist dort dieselbe Brownsche Bewegung, \(s_T\) also ebenfalls normalverteilt.`, T`That holds in the full model too: the mid-price is the same Brownian motion there, so \(s_T\) is normally distributed as well.`) }
        ],
        answer: 'frozen',
        explain: L(T`<p>Weil \(q\) fest bleibt, ist in der Skizze auch dein Endvermögen \(x + q\,s_T\) normalverteilt; nur deshalb gilt die Regel \(\text{CE} = m - \tfrac{\gamma}{2}v\) exakt. Im vollen Modell quotierst du weiter, jeder Fill ändert \(q\), und dein Endvermögen ist nicht mehr normalverteilt. Avellaneda und Stoikov (2008) lösen das mit einer Gleichung für den bestmöglichen erwarteten Nutzen (der Hamilton-Jacobi-Bellman-Gleichung) und einer Näherung in kleinen Potenzen von q. In dieser Näherung finden sie dasselbe r = s − qγσ²(T − t). Die Skizze zeigt, woher die Formel kommt; die volle Herleitung braucht Werkzeug, das dieser Kurs nicht lehrt.</p>`,
          T`<p>Because \(q\) stays fixed, in the sketch your final wealth \(x + q\,s_T\) is normally distributed too; only for that reason does the rule \(\text{CE} = m - \tfrac{\gamma}{2}v\) hold exactly. In the full model you keep quoting, every fill changes \(q\), and your final wealth is no longer normally distributed. Avellaneda and Stoikov (2008) solve this with an equation for the best attainable expected utility (the Hamilton–Jacobi–Bellman equation) and an approximation in small powers of q. In this approximation they find the same r = s − qγσ²(T − t). The sketch shows where the formula comes from; the full derivation needs tools this course does not teach.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Mittelkurs \(s = ${R11.s}\) €, du bist short: \(q = ${R11.q}\). \(\gamma = ${tex(R11.g)}\) pro €, \(\sigma = ${tex(R11.sig)}\) € pro \(\sqrt{\text{Minute}}\), \(T - t = ${R11.tau}\) Minuten. Wie groß ist dein Reservationspreis \(r\)?</p>`,
          T`<p>Mid-price \(s = ${R11.s}\) €, you are short: \(q = ${R11.q}\). \(\gamma = ${tex(R11.g)}\) per €, \(\sigma = ${tex(R11.sig)}\) € per \(\sqrt{\text{minute}}\), \(T - t = ${R11.tau}\) minutes. What is your reservation price \(r\)?</p>`),
        answer: R11_ANS,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: round6(R11.s + R11.q * R11.g * R11.sig * R11.sig * R11.tau), message: L('Vorzeichen: q ist negativ, also liegt r über s.', 'Sign: q is negative, so r lies above s.') },
          { value: round6(R11.s - R11.q * R11.g * R11.sig * R11.tau), message: L('σ steht im Quadrat.', 'σ is squared.') }
        ],
        explain: L(T`<p>\(r = ${R11.s} - (${R11.q}) \cdot ${tex(R11.g)} \cdot ${tex(R11.sig * R11.sig)} \cdot ${R11.tau} = ${R11.s} + ${tex(R11_ANS - R11.s)} = ${tex(R11_ANS)}\) €. Short heißt: Du willst zurückkaufen, deine Quotes rücken nach oben.</p>`,
          T`<p>\(r = ${R11.s} - (${R11.q}) \cdot ${tex(R11.g)} \cdot ${tex(R11.sig * R11.sig)} \cdot ${R11.tau} = ${R11.s} + ${tex(R11_ANS - R11.s)} = ${tex(R11_ANS)}\) euros. Short means: you want to buy back, so your quotes move up.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(s = ${R12.s}\) €, \(q = ${R12.q}\), \(\gamma = ${tex(R12.g)}\) pro €, \(\sigma = ${tex(R12.sig)}\) € pro \(\sqrt{\text{Minute}}\), \(T - t = ${R12.tau}\) Minuten; du hältst bis \(T\). Zu welchem Preis würdest du gerade noch <strong>eine Aktie verkaufen</strong> – wie groß ist dein Reservations-Ask \(r^a\)?</p>`,
          T`<p>\(s = ${R12.s}\) €, \(q = ${R12.q}\), \(\gamma = ${tex(R12.g)}\) per €, \(\sigma = ${tex(R12.sig)}\) € per \(\sqrt{\text{minute}}\), \(T - t = ${R12.tau}\) minutes; you hold until \(T\). At which price would you just still <strong>sell one share</strong> – what is your reservation ask \(r^a\)?</p>`),
        answer: R12_ANS,
        tol: EXACT,
        percentHint: false,
        unit: '€',
        mistakes: [
          { value: round6(resPrice(R12.s, R12.q, R12.g, R12.sig, R12.tau)), message: L('Das ist der Reservationspreis r, die Mitte. Beim Verkauf zählt der Schritt von q auf q − 1.', 'That is the reservation price r, the midpoint. For a sale, the step from q to q − 1 counts.') },
          { value: round6(resBid(R12.s, R12.q, R12.g, R12.sig, R12.tau)), message: L('Das ist der Reservations-Bid für einen Kauf.', 'That is the reservation bid for a purchase.') },
          { value: round6(2 * R12.s - resAsk(R12.s, R12.q, R12.g, R12.sig, R12.tau)), message: L('Vorzeichen: Mit positivem Inventar liegt rᵃ unter s.', 'Sign: with positive inventory rᵃ lies below s.') }
        ],
        explain: L(T`<p>\(\gamma\sigma^2(T - t) = ${tex(R12_BAND)}\), also \(r^a = ${R12.s} - (2 \cdot ${R12.q} - 1) \cdot \tfrac{${tex(R12_BAND)}}{2} = ${tex(R12_ANS)}\) €.</p>`,
          T`<p>\(\gamma\sigma^2(T - t) = ${tex(R12_BAND)}\), so \(r^a = ${R12.s} - (2 \cdot ${R12.q} - 1) \cdot \tfrac{${tex(R12_BAND)}}{2} = ${tex(R12_ANS)}\) euros.</p>`)
      }
    ]
  });

  // ---------- Lesson 3: the optimal spread ----------

  // Distances in cents, γ and κ per cent (cent⁻¹ in English, so that "0.5 per cent" is not read as 0.5 %);
  // σ = 1 cent per √minute and T − t = 4 minutes.
  const S3 = { k: 0.5, g: 0.1, sig: 1, tau: 4 };
  const S3_TOP = 1 / S3.k;
  const S3_UG = (1 - Math.exp(-S3.g * S3_TOP)) / S3.g;
  const S3_STAR = markup(S3.g, S3.k);
  const S3_RATIO = S3.k / (S3.k + S3.g);
  const S3_BAND = round6(S3.g * S3.sig * S3.sig * S3.tau);
  const S3_TOTAL = asSpread(S3.g, S3.sig, S3.tau, S3.k);
  const S3_Q = 3;
  const S3_CENTER = round6(S3_Q * S3_BAND);
  const S3_NH_Q = 2;
  const S3_NH1 = askDist(S3_NH_Q, S3.g, S3.sig, S3.tau, S3.k);
  const S3_NH2 = { g: 0.2, sig: 2, tau: 1, k: 1 };
  const S3_NH2_BAND = round6(S3_NH2.g * S3_NH2.sig * S3_NH2.sig * S3_NH2.tau);
  const S3_NH2_ANS = asSpread(S3_NH2.g, S3_NH2.sig, S3_NH2.tau, S3_NH2.k);

  SL.registerCardLesson({
    id: 'm8-spread',
    area: AREA,
    level: 8,
    order: 3,
    title: L('Der optimale Spread', 'The optimal spread'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ohne Risikoaversion quotierst du auf jeder Seite \(1/\kappa\) vom Mittelkurs entfernt (Werkzeuge 4). Jetzt bist du risikoavers. Was passiert mit deinem Spread?</p>`,
          T`<p>Without risk aversion you quote \(1/\kappa\) away from the mid-price on each side (Toolkit 4). Now you are risk-averse. What happens to your spread?</p>`),
        options: [
          { value: 'wider', label: L('Er wird breiter', 'It gets wider'), why: L('Eine Kraft wirkt so: das Inventarrisiko. Es gibt aber noch eine zweite.', 'One force works this way: inventory risk. But there is a second one.') },
          { value: 'tighter', label: L('Er wird enger', 'It gets tighter'), why: L('Eine Kraft wirkt so: Risikoavers nimmst du lieber öfter kleine Gewinne mit. Es gibt aber noch eine zweite.', 'One force works this way: being risk-averse, you prefer small gains more often. But there is a second one.') },
          { value: 'both', label: L('Zwei Kräfte ziehen in entgegengesetzte Richtungen', 'Two forces pull in opposite directions'), why: L('Genau – die Formel hat zwei Terme, die du gleich kennenlernst.', 'Exactly – the formula has two terms, which you meet next.') }
        ],
        explain: L(T`<p>Die Formel dieser Lektion hat zwei Teile: einen, der mit dem Inventarrisiko wächst, und einen, der etwas kleiner ist als \(2/\kappa\).</p>`,
          T`<p>The formula of this lesson has two parts: one that grows with inventory risk, and one that is a little smaller than \(2/\kappa\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Risikoneutral: Pro Fill verdienst du den Abstand \(\delta\), Fills kommen mit der Intensität \(A e^{-\kappa\delta}\). In Werkzeuge 4 lag das Maximum des erwarteten Gewinns \(\delta \cdot A e^{-\kappa\delta}\) bei \(\delta = 1/\kappa\). Wo liegt es für \(\kappa = ${tex(S3.k)}\) pro Cent?</p>`,
          T`<p>Risk-neutral: each fill earns you the distance \(\delta\), and fills arrive with intensity \(A e^{-\kappa\delta}\). In Toolkit 4 the maximum of the expected profit \(\delta \cdot A e^{-\kappa\delta}\) lay at \(\delta = 1/\kappa\). Where is it for \(\kappa = ${tex(S3.k)}\) cent⁻¹ (distances are in cents, so \(\kappa\) has the unit 1/cent)?</p>`),
        answer: S3_TOP,
        tol: EXACT,
        percentHint: false,
        unit: CENT,
        hint: L(T`Logarithmieren: \(\ln A + \ln\delta - \kappa\delta\); die Ableitung \(\tfrac1\delta - \kappa\) gleich 0 setzen.`, T`Take logs: \(\ln A + \ln\delta - \kappa\delta\); set the derivative \(\tfrac1\delta - \kappa\) to 0.`),
        mistakes: [{ value: S3.k, message: L('Das ist κ selbst – das Maximum liegt bei 1/κ.', 'That is κ itself – the maximum lies at 1/κ.') }],
        explain: L(T`<p>\(\tfrac1\delta - \kappa = 0\) gibt \(\delta = 1/\kappa = ${tex(S3_TOP)}\) Cent – wie in Werkzeuge 4. Näher dran verdienst du zu wenig pro Fill, weiter weg bekommst du zu wenige Fills.</p>`,
          T`<p>\(\tfrac1\delta - \kappa = 0\) gives \(\delta = 1/\kappa = ${tex(S3_TOP)}\) cents – as in Toolkit 4. Closer in you earn too little per fill, further out you get too few fills.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zuerst ganz ohne Inventarrisiko (etwa kurz vor \(T\)): Dein Reservationspreis ist der Mittelkurs \(s\). Ein Käufer nimmt deinen Ask an, \(\delta\) Cent über \(s\). Um wie viel steigt dein Sicherheitsäquivalent?</p>`,
          T`<p>First with no inventory risk at all (for instance just before \(T\)): your reservation price is the mid-price \(s\). A buyer takes your ask, \(\delta\) cents above \(s\). By how much does your certainty equivalent rise?</p>`),
        options: [
          { value: 'delta', label: L(T`Um \(\delta\), den Vorsprung gegenüber \(s\)`, T`By \(\delta\), the edge over \(s\)`) },
          { value: 'zero', label: L('Gar nicht – zum fairen Preis gleicht sich alles aus', 'Not at all – at a fair price everything balances'), why: L(T`Du verkaufst eine Aktie, die \(s\) wert ist, für \(s + \delta\). Der Vorsprung \(\delta\) bleibt dir.`, T`You sell a share worth \(s\) for \(s + \delta\). The edge \(\delta\) stays with you.`) },
          { value: 'price', label: L(T`Um \(s + \delta\), den ganzen Verkaufspreis`, T`By \(s + \delta\), the whole selling price`), why: L(T`Du gibst dafür eine Aktie im Wert \(s\) ab.`, T`In return you give up a share worth \(s\).`) }
        ],
        answer: 'delta',
        explain: L(T`<p>Um \(\delta\). Im Nutzen, mit deinem bisherigen Sicherheitsäquivalent \(c\): \(u = -e^{-\gamma x}\) steigt von \(u(c)\) auf \(u(c + \delta)\), also um \(e^{-\gamma c}\,(1 - e^{-\gamma\delta})\). Der erste Faktor ist für jede Quote derselbe; es kommt also auf \(1 - e^{-\gamma\delta}\) an.</p>`,
          T`<p>By \(\delta\). In utility, with your previous certainty equivalent \(c\): \(u = -e^{-\gamma x}\) rises from \(u(c)\) to \(u(c + \delta)\), that is by \(e^{-\gamma c}\,(1 - e^{-\gamma\delta})\). The first factor is the same for every quote; what matters is \(1 - e^{-\gamma\delta}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Ein Fill mit Vorsprung \(\delta\) erhöht deinen Nutzen \(u = -e^{-\gamma x}\) um einen festen positiven Faktor mal \(1 - e^{-\gamma\delta}\).`,
          T`A fill with edge \(\delta\) raises your utility \(u = -e^{-\gamma x}\) by a fixed positive factor times \(1 - e^{-\gamma\delta}\).`),
        body: L(T`<p>Teilt man durch \(\gamma\), wird \(\tfrac{1 - e^{-\gamma\delta}}{\gamma}\) mit \(\delta\) vergleichbar: Für kleines \(\gamma\) ist es fast \(\delta\). Wie groß ist es für \(\gamma = ${tex(S3.g)}\) pro Cent und \(\delta = ${tex(S3_TOP)}\) Cent?</p>`,
          T`<p>Dividing by \(\gamma\) makes \(\tfrac{1 - e^{-\gamma\delta}}{\gamma}\) comparable with \(\delta\): for small \(\gamma\) it is almost \(\delta\). How large is it for \(\gamma = ${tex(S3.g)}\) cent⁻¹ and \(\delta = ${tex(S3_TOP)}\) cents?</p>`),
        answer: S3_UG,
        percentHint: false,
        unit: CENT,
        mistakes: distinct(S3_UG, [
          { value: S3_TOP, message: L('Etwas weniger als δ: Für γ > 0 ist 1 − e^(−γδ) kleiner als γδ.', 'A little less than δ: for γ > 0, 1 − e^(−γδ) is smaller than γδ.') },
          { value: S3_UG * S3.g, message: L('Noch durch γ = 0,1 teilen.', 'Still divide by γ = 0.1.') }
        ]),
        explain: L(T`<p>\(\tfrac{1 - e^{-${tex(S3.g * S3_TOP)}}}{${tex(S3.g)}} \approx ${tex(S3_UG, 3)}\) – etwas weniger als ${tex(S3_TOP)}. Im Nutzen zählt ein großer Vorsprung relativ weniger als ein kleiner, weil der Nutzen langsamer wächst als das Geld.</p>`,
          T`<p>\(\tfrac{1 - e^{-${tex(S3.g * S3_TOP)}}}{${tex(S3.g)}} \approx ${tex(S3_UG, 3)}\) – a little less than ${tex(S3_TOP)}. In utility a large edge counts relatively less than a small one, because utility grows more slowly than money.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Avellaneda und Stoikov zeigen: Jede Quote maximiert <strong>Fill-Intensität mal Nutzengewinn</strong>, ohne Inventarrisiko also \[A e^{-\kappa\delta} \cdot \frac{1 - e^{-\gamma\delta}}{\gamma}.\] Dass genau das das richtige Ziel ist, folgt aus der Hamilton-Jacobi-Bellman-Gleichung des Modells, die dieser Kurs nicht herleitet. Blau: dieser Hügel; orange: der risikoneutrale \(\delta \cdot A e^{-\kappa\delta}\). Verändere \(\gamma\) und \(\kappa\).</p>`,
          T`<p>Avellaneda and Stoikov show: each quote maximises <strong>fill intensity times utility gain</strong>, so without inventory risk \[A e^{-\kappa\delta} \cdot \frac{1 - e^{-\gamma\delta}}{\gamma}.\] That this is exactly the right target follows from the model’s Hamilton–Jacobi–Bellman equation, which this course does not derive. Blue: this hill; orange: the risk-neutral one, \(\delta \cdot A e^{-\kappa\delta}\). Change \(\gamma\) and \(\kappa\).</p>`),
        widget: hills,
        explain: L('<p>Der blaue Gipfel liegt links vom orangen: Risikoavers quotierst du etwas näher am Mittelkurs. Je größer γ, desto weiter links liegt er.</p>',
          '<p>The blue peak lies to the left of the orange one: being risk-averse, you quote a little closer to the mid-price. The larger γ, the further left it lies.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Blauer Hügel \(e^{-\kappa\delta}\,\tfrac{1 - e^{-\gamma\delta}}{\gamma}\), oranger Hügel \(\delta\,e^{-\kappa\delta}\) mit dem Gipfel bei \(1/\kappa\) (beide ohne den Faktor \(A\)).`,
          T`Blue hill \(e^{-\kappa\delta}\,\tfrac{1 - e^{-\gamma\delta}}{\gamma}\), orange hill \(\delta\,e^{-\kappa\delta}\) with its peak at \(1/\kappa\) (both without the factor \(A\)).`),
        body: L(T`<p>Wohin wandert der blaue Gipfel, wenn \(\gamma\) gegen 0 geht?</p>`, T`<p>Where does the blue peak move as \(\gamma\) goes to 0?</p>`),
        options: [
          { value: 'top', label: L(T`Zum orangen Gipfel bei \(1/\kappa\)`, T`To the orange peak at \(1/\kappa\)`) },
          { value: 'zero', label: L('Gegen 0', 'Towards 0'), why: L('Das passiert bei sehr großem γ.', 'That happens for very large γ.') },
          { value: 'right', label: L('Immer weiter nach rechts, über 1/κ hinaus', 'Further and further right, beyond 1/κ'), why: L('Der blaue Gipfel liegt nie rechts vom orangen.', 'The blue peak never lies to the right of the orange one.') }
        ],
        answer: 'top',
        explain: L(T`<p>Für kleines \(\gamma\) ist \(e^{-\gamma\delta} \approx 1 - \gamma\delta\), also \(\tfrac{1 - e^{-\gamma\delta}}{\gamma} \approx \delta\): Der blaue Hügel wird zum orangen, und sein Gipfel geht nach \(1/\kappa\) – zum risikoneutralen Abstand aus Werkzeuge 4.</p>`,
          T`<p>For small \(\gamma\), \(e^{-\gamma\delta} \approx 1 - \gamma\delta\), so \(\tfrac{1 - e^{-\gamma\delta}}{\gamma} \approx \delta\): the blue hill turns into the orange one, and its peak goes to \(1/\kappa\) – the risk-neutral distance from Toolkit 4.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Gesucht ist das Maximum von \(g(\delta) = e^{-\kappa\delta}\,(1 - e^{-\gamma\delta})\); der konstante Faktor \(A/\gamma\) ändert seine Lage nicht.`,
          T`We want the maximum of \(g(\delta) = e^{-\kappa\delta}\,(1 - e^{-\gamma\delta})\); the constant factor \(A/\gamma\) does not change its position.`),
        body: L(T`<p>Mit Produkt- und Kettenregel (Werkzeuge 4): Welche Gleichung liefert \(g'(\delta) = 0\)?</p>`, T`<p>With the product and chain rules (Toolkit 4): which equation does \(g'(\delta) = 0\) give?</p>`),
        options: [
          { value: 'right', label: T`\(\gamma\,e^{-\gamma\delta} = \kappa\,(1 - e^{-\gamma\delta})\)` },
          { value: 'noproduct', label: T`\(\gamma\,e^{-\gamma\delta} = \kappa\)`, why: L(T`Beim Ableiten von \(e^{-\kappa\delta}\) bleibt der zweite Faktor \(1 - e^{-\gamma\delta}\) stehen (Produktregel).`, T`When you differentiate \(e^{-\kappa\delta}\), the second factor \(1 - e^{-\gamma\delta}\) stays (product rule).`) },
          { value: 'nochain', label: T`\(e^{-\gamma\delta} = 1 - e^{-\gamma\delta}\)`, why: L(T`Die inneren Ableitungen \(-\kappa\) und \(-\gamma\) fehlen (Kettenregel).`, T`The inner derivatives \(-\kappa\) and \(-\gamma\) are missing (chain rule).`) }
        ],
        answer: 'right',
        explain: L(T`<p>\(g'(\delta) = -\kappa e^{-\kappa\delta}(1 - e^{-\gamma\delta}) + e^{-\kappa\delta}\,\gamma e^{-\gamma\delta}\). Durch \(e^{-\kappa\delta} > 0\) teilen und gleich 0 setzen: \(\gamma e^{-\gamma\delta} = \kappa(1 - e^{-\gamma\delta})\), also \(e^{-\gamma\delta}(\gamma + \kappa) = \kappa\).</p>`,
          T`<p>\(g'(\delta) = -\kappa e^{-\kappa\delta}(1 - e^{-\gamma\delta}) + e^{-\kappa\delta}\,\gamma e^{-\gamma\delta}\). Divide by \(e^{-\kappa\delta} > 0\) and set it to 0: \(\gamma e^{-\gamma\delta} = \kappa(1 - e^{-\gamma\delta})\), so \(e^{-\gamma\delta}(\gamma + \kappa) = \kappa\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Am Maximum gilt \(e^{-\gamma\delta}(\gamma + \kappa) = \kappa\).`, T`At the maximum, \(e^{-\gamma\delta}(\gamma + \kappa) = \kappa\).`),
        body: L(T`<p>Löse nach \(\delta\) auf, für \(\kappa = ${tex(S3.k)}\) und \(\gamma = ${tex(S3.g)}\) pro Cent. Wo liegt der beste Abstand \(\delta^*\)?</p>`,
          T`<p>Solve for \(\delta\), with \(\kappa = ${tex(S3.k)}\) and \(\gamma = ${tex(S3.g)}\) cent⁻¹. Where is the best distance \(\delta^*\)?</p>`),
        answer: S3_STAR,
        percentHint: false,
        unit: CENT,
        mistakes: distinct(S3_STAR, [
          { value: S3_TOP, message: L('Das ist der risikoneutrale Abstand 1/κ. Mit γ > 0 liegt er etwas näher.', 'That is the risk-neutral distance 1/κ. With γ > 0 it lies a little closer.') },
          { value: Math.log(1 + S3.g / S3.k), message: L('Noch durch γ teilen: −γδ = ln(κ/(κ + γ)).', 'Still divide by γ: −γδ = ln(κ/(κ + γ)).') },
          { value: -S3_STAR, message: L('Vorzeichen: ln(κ/(κ + γ)) ist negativ, und es gilt −γδ = ln(κ/(κ + γ)).', 'Sign: ln(κ/(κ + γ)) is negative, and −γδ = ln(κ/(κ + γ)).') }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist \(e^{-\gamma\delta^*} = \tfrac{\kappa}{\kappa + \gamma}\) hier?</p>`, T`<p>What is \(e^{-\gamma\delta^*} = \tfrac{\kappa}{\kappa + \gamma}\) here?</p>`),
          options: [
            { value: 'a', label: T`\(\tfrac{${tex(S3.k)}}{${tex(S3.k + S3.g)}} \approx ${tex(S3_RATIO, 3)}\)` },
            { value: 'b', label: T`\(\tfrac{${tex(S3.g)}}{${tex(S3.k + S3.g)}} \approx ${tex(S3.g / (S3.k + S3.g), 3)}\)`, why: L('Im Zähler steht κ.', 'The numerator is κ.') },
            { value: 'c', label: T`\(\tfrac{${tex(S3.k)}}{${tex(S3.g)}} = ${tex(S3.k / S3.g)}\)`, why: L('Im Nenner steht κ + γ.', 'The denominator is κ + γ.') }
          ],
          answer: 'a',
          explain: L(T`Dann \(-\gamma\delta^* = \ln ${tex(S3_RATIO, 3)}\).`, T`Then \(-\gamma\delta^* = \ln ${tex(S3_RATIO, 3)}\).`)
        },
        explain: L(T`<p>\(e^{-\gamma\delta^*} = \tfrac{\kappa}{\kappa + \gamma}\), also \[\delta^* = \tfrac{1}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right) = ${tex(1 / S3.g)}\ln ${tex(1 + S3.g / S3.k)} \approx ${tex(S3_STAR, 3)}\] Cent – etwas weniger als \(1/\kappa = ${tex(S3_TOP)}\).</p>`,
          T`<p>\(e^{-\gamma\delta^*} = \tfrac{\kappa}{\kappa + \gamma}\), so \[\delta^* = \tfrac{1}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right) = ${tex(1 / S3.g)}\ln ${tex(1 + S3.g / S3.k)} \approx ${tex(S3_STAR, 3)}\] cents – a little less than \(1/\kappa = ${tex(S3_TOP)}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Aus Lektion 2: Ein Kauf zum Preis \(p\) erhöht dein Sicherheitsäquivalent um \(r^b - p\), ein Verkauf um \(p - r^a\), und \(r^a - r^b = \gamma\sigma^2(T - t)\). Der Vorsprung zählt also ab \(r^b\) und \(r^a\): Bid \(= r^b - \delta^*\), Ask \(= r^a + \delta^*\), mit \(\delta^* = \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`,
          T`From lesson 2: buying at price \(p\) raises your certainty equivalent by \(r^b - p\), selling by \(p - r^a\), and \(r^a - r^b = \gamma\sigma^2(T - t)\). So the edge counts from \(r^b\) and \(r^a\): bid \(= r^b - \delta^*\), ask \(= r^a + \delta^*\), with \(\delta^* = \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`),
        body: L(T`<p>Der ganze Spread ist also \[\delta^a + \delta^b = \gamma\sigma^2(T - t) + \tfrac{2}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right).\] Wie breit ist er für \(\gamma = ${tex(S3.g)}\) pro Cent, \(\sigma = ${S3.sig}\) Cent pro \(\sqrt{\text{Minute}}\), \(T - t = ${S3.tau}\) Minuten und \(\kappa = ${tex(S3.k)}\) pro Cent?</p>`,
          T`<p>So the whole spread is \[\delta^a + \delta^b = \gamma\sigma^2(T - t) + \tfrac{2}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right).\] How wide is it for \(\gamma = ${tex(S3.g)}\) cent⁻¹, \(\sigma = ${S3.sig}\) cent per \(\sqrt{\text{minute}}\), \(T - t = ${S3.tau}\) minutes and \(\kappa = ${tex(S3.k)}\) cent⁻¹?</p>`),
        answer: S3_TOTAL,
        percentHint: false,
        unit: CENT,
        mistakes: distinct(S3_TOTAL, [
          { value: 2 * S3_STAR, message: L('Der Inventarterm γσ²(T − t) fehlt.', 'The inventory term γσ²(T − t) is missing.') },
          { value: S3_BAND + 2 * S3_TOP, message: L('Mit γ > 0 ist der zweite Term (2/γ)·ln(1 + γ/κ), nicht 2/κ.', 'With γ > 0 the second term is (2/γ)·ln(1 + γ/κ), not 2/κ.') },
          { value: S3_BAND + S3_STAR, message: L('δ* kommt auf beiden Seiten dazu: 2·δ*.', 'δ* is added on both sides: 2·δ*.') },
          { value: 2 * S3_TOP, message: L('Das ist der risikoneutrale Spread 2/κ.', 'That is the risk-neutral spread 2/κ.') }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist der erste Term \(\gamma\sigma^2(T - t)\)?</p>`, T`<p>How large is the first term \(\gamma\sigma^2(T - t)\)?</p>`),
          options: [
            { value: 'a', label: cents(S3_BAND, 1) },
            { value: 'b', label: cents(S3_BAND * 10, 0), why: L('γ = 0,1 fehlt im Produkt.', 'γ = 0.1 is missing from the product.') },
            { value: 'c', label: cents(S3_BAND / 10, 2), why: L('Rechne nach: 0,1 · 1² · 4.', 'Check: 0.1 · 1² · 4.') }
          ],
          answer: 'a',
          explain: L(T`\(${tex(S3.g)} \cdot 1^2 \cdot ${S3.tau} = ${tex(S3_BAND)}\).`, T`\(${tex(S3.g)} \cdot 1^2 \cdot ${S3.tau} = ${tex(S3_BAND)}\).`)
        },
        explain: L(T`<p>\(${tex(S3_BAND)} + ${tex(2 / S3.g)}\ln ${tex(1 + S3.g / S3.k)} \approx ${tex(S3_BAND)} + ${tex(2 * S3_STAR, 3)} = ${tex(S3_TOTAL, 3)}\) Cent – fast genau die risikoneutralen \(2/\kappa = ${tex(2 * S3_TOP)}\) Cent: Hier heben sich die beiden Kräfte fast auf. Bei längerer Restzeit oder größerem \(\sigma\) gewinnt der erste Term.</p>`,
          T`<p>\(${tex(S3_BAND)} + ${tex(2 / S3.g)}\ln ${tex(1 + S3.g / S3.k)} \approx ${tex(S3_BAND)} + ${tex(2 * S3_STAR, 3)} = ${tex(S3_TOTAL, 3)}\) cents – almost exactly the risk-neutral \(2/\kappa = ${tex(2 * S3_TOP)}\) cents: here the two forces nearly cancel. With more time left or a larger \(\sigma\) the first term wins.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Bid \(= r^b - \delta^*\), Ask \(= r^a + \delta^*\), mit \(r^b = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}\) und \(r^a = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}\).`,
          T`Bid \(= r^b - \delta^*\), ask \(= r^a + \delta^*\), with \(r^b = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}\) and \(r^a = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}\).`),
        body: L(T`<p>Du hast \(q = ${S3_Q}\) Aktien, und \(\gamma\sigma^2(T - t) = ${tex(S3_BAND)}\) Cent. Wo liegt die Mitte zwischen deinem Bid und deinem Ask?</p>`,
          T`<p>You hold \(q = ${S3_Q}\) shares, and \(\gamma\sigma^2(T - t) = ${tex(S3_BAND)}\) cents. Where is the midpoint between your bid and your ask?</p>`),
        options: [
          { value: 'mid', label: L('Beim Mittelkurs s', 'At the mid-price s'), why: L('So quotiert, wer das Inventar nicht beachtet. Rechne die Mitte von rᵇ − δ* und rᵃ + δ* aus.', 'That is how someone quotes who ignores the inventory. Work out the midpoint of rᵇ − δ* and rᵃ + δ*.') },
          { value: 'r', label: L(cents(S3_CENTER, 1) + ' unter s – beim Reservationspreis r', cents(S3_CENTER, 1) + ' below s – at the reservation price r') },
          { value: 'above', label: L(cents(S3_CENTER, 1) + ' über s', cents(S3_CENTER, 1) + ' above s'), why: L('Mit positivem Inventar rücken die Quotes nach unten, nicht nach oben.', 'With positive inventory the quotes move down, not up.') },
          { value: 'half', label: L(cents(S3_CENTER / 2, 1) + ' unter s', cents(S3_CENTER / 2, 1) + ' below s'), why: L('Die Mitte von rᵇ und rᵃ ist r = s − qγσ²(T − t), nicht die Hälfte davon.', 'The midpoint of rᵇ and rᵃ is r = s − qγσ²(T − t), not half of it.') }
        ],
        answer: 'r',
        explain: L(T`<p>Die Mitte ist \(\tfrac{r^b + r^a}{2} = s - q\gamma\sigma^2(T - t) = s - ${tex(S3_CENTER)}\) Cent, also genau \(r\). Die Quotes liegen symmetrisch um \(r\), nicht um \(s\). Der Spread hängt nicht von \(q\) ab – nur seine Lage.</p>`,
          T`<p>The midpoint is \(\tfrac{r^b + r^a}{2} = s - q\gamma\sigma^2(T - t) = s - ${tex(S3_CENTER)}\) cents, exactly \(r\). The quotes sit symmetrically around \(r\), not around \(s\). The spread does not depend on \(q\) – only its position does.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(q = ${S3_NH_Q}\), \(\gamma = ${tex(S3.g)}\) pro Cent, \(\sigma = ${S3.sig}\) Cent pro \(\sqrt{\text{Minute}}\), \(T - t = ${S3.tau}\) Minuten, \(\kappa = ${tex(S3.k)}\) pro Cent, also \(\delta^* \approx ${tex(S3_STAR, 2)}\) Cent. Wie weit über dem Mittelkurs \(s\) liegt dein Ask?</p>`,
          T`<p>\(q = ${S3_NH_Q}\), \(\gamma = ${tex(S3.g)}\) cent⁻¹, \(\sigma = ${S3.sig}\) cent per \(\sqrt{\text{minute}}\), \(T - t = ${S3.tau}\) minutes, \(\kappa = ${tex(S3.k)}\) cent⁻¹, so \(\delta^* \approx ${tex(S3_STAR, 2)}\) cents. How far above the mid-price \(s\) is your ask?</p>`),
        answer: S3_NH1,
        percentHint: false,
        unit: CENT,
        mistakes: distinct(S3_NH1, [
          { value: S3_TOTAL / 2, message: L('Das ist der halbe Spread ohne Verschiebung. Mit q = 2 rückt der Ask nach unten.', 'That is half the spread without the shift. With q = 2 the ask moves down.') },
          { value: S3_TOTAL / 2 + S3_NH_Q * S3_BAND, message: L('Vorzeichen: Long verschiebt die Quotes nach unten.', 'Sign: being long shifts the quotes down.') },
          { value: S3_STAR - S3_NH_Q * S3_BAND, message: L('Der Ask liegt bei rᵃ + δ*, und rᵃ liegt γσ²(T − t)/2 über r.', 'The ask sits at rᵃ + δ*, and rᵃ lies γσ²(T − t)/2 above r.') }
        ]),
        explain: L(T`<p>\(r^a = s - (2 \cdot ${S3_NH_Q} - 1) \cdot \tfrac{${tex(S3_BAND)}}{2} = s - ${tex(round6((2 * S3_NH_Q - 1) * S3_BAND / 2))}\) Cent, Ask \(= r^a + \delta^* \approx s + ${tex(S3_NH1, 3)}\) Cent. Ohne Inventar wären es \(${tex(S3_TOTAL / 2, 3)}\) Cent: Long rückt dein Ask näher an \(s\).</p>`,
          T`<p>\(r^a = s - (2 \cdot ${S3_NH_Q} - 1) \cdot \tfrac{${tex(S3_BAND)}}{2} = s - ${tex(round6((2 * S3_NH_Q - 1) * S3_BAND / 2))}\) cents, ask \(= r^a + \delta^* \approx s + ${tex(S3_NH1, 3)}\) cents. Without inventory it would be \(${tex(S3_TOTAL / 2, 3)}\) cents: being long moves your ask closer to \(s\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(\gamma = ${tex(S3_NH2.g)}\) pro Cent, \(\sigma = ${S3_NH2.sig}\) Cent pro \(\sqrt{\text{Minute}}\), \(T - t = ${S3_NH2.tau}\) Minute, \(\kappa = ${S3_NH2.k}\) pro Cent. Wie breit ist der optimale Spread \(\delta^a + \delta^b\)?</p>`,
          T`<p>\(\gamma = ${tex(S3_NH2.g)}\) cent⁻¹, \(\sigma = ${S3_NH2.sig}\) cents per \(\sqrt{\text{minute}}\), \(T - t = ${S3_NH2.tau}\) minute, \(\kappa = ${S3_NH2.k}\) cent⁻¹. How wide is the optimal spread \(\delta^a + \delta^b\)?</p>`),
        answer: S3_NH2_ANS,
        percentHint: false,
        unit: CENT,
        mistakes: distinct(S3_NH2_ANS, [
          { value: S3_NH2_BAND + 2 / S3_NH2.k, message: L('Mit γ > 0 ist der zweite Term (2/γ)·ln(1 + γ/κ), nicht 2/κ.', 'With γ > 0 the second term is (2/γ)·ln(1 + γ/κ), not 2/κ.') },
          { value: 2 * markup(S3_NH2.g, S3_NH2.k), message: L('Der Inventarterm γσ²(T − t) fehlt.', 'The inventory term γσ²(T − t) is missing.') },
          { value: S3_NH2_BAND + markup(S3_NH2.g, S3_NH2.k), message: L('Der zweite Term zählt doppelt: eine Hälfte pro Seite.', 'The second term counts twice: one half per side.') }
        ]),
        explain: L(T`<p>\(${tex(S3_NH2.g)} \cdot ${S3_NH2.sig}^2 \cdot ${S3_NH2.tau} + \tfrac{2}{${tex(S3_NH2.g)}}\ln ${tex(1 + S3_NH2.g / S3_NH2.k)} = ${tex(S3_NH2_BAND)} + ${tex(2 * markup(S3_NH2.g, S3_NH2.k), 3)} \approx ${tex(S3_NH2_ANS, 3)}\) Cent.</p>`,
          T`<p>\(${tex(S3_NH2.g)} \cdot ${S3_NH2.sig}^2 \cdot ${S3_NH2.tau} + \tfrac{2}{${tex(S3_NH2.g)}}\ln ${tex(1 + S3_NH2.g / S3_NH2.k)} = ${tex(S3_NH2_BAND)} + ${tex(2 * markup(S3_NH2.g, S3_NH2.k), 3)} \approx ${tex(S3_NH2_ANS, 3)}\) cents.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: strategy against strategy ----------

  const L4_D = 0.8;
  const L4_P = AS.A * Math.exp(-AS.k * L4_D) * AS_DT;
  const L4_PER_DAY = AS.A * Math.exp(-AS.k * L4_D);
  // Probability of at least one fill in that time, and λΔt for Ben's ask with γ = 0.5 and q = 1 at the start of the day.
  const L4_ANY = 1 - Math.exp(-L4_P);
  const L4_HOT = { q: 1, g: 0.5 };
  const L4_HOT_RATE = AS.A * Math.exp(-AS.k * askDist(L4_HOT.q, L4_HOT.g, AS.sig, AS.T, AS.k)) * AS_DT;
  const L4_Q = 2;
  const L4_TAU = AS.T - 0.5;
  const L4_SHIFT = round6(L4_Q * AS.g * AS.sig * AS.sig * L4_TAU);
  const L4_SPREAD = asSpread(AS.g, AS.sig, L4_TAU, AS.k);
  const L4_ASK = askDist(L4_Q, AS.g, AS.sig, L4_TAU, AS.k);
  const L4_BID = bidDist(L4_Q, AS.g, AS.sig, L4_TAU, AS.k);
  const L4_RATIO = Math.exp(AS.k * (L4_BID - L4_ASK));
  // Certainty equivalents by the rule of lesson 1, from the rounded reference results.
  const L4_CE_A = ceNormal(REF.sym.mean, REF.sym.sd * REF.sym.sd, AS.g);
  const L4_CE_B = ceNormal(REF.inv.mean, REF.inv.sd * REF.inv.sd, AS.g);
  const L4_CE_DIFF = L4_CE_B - L4_CE_A;
  const L4_NH = { ma: 50, sa: 20, mb: 45, sb: 5, g: 0.05 };
  const L4_NH_ANS = ceNormal(L4_NH.mb, L4_NH.sb * L4_NH.sb, L4_NH.g) - ceNormal(L4_NH.ma, L4_NH.sa * L4_NH.sa, L4_NH.g);
  const SIM_GIVEN = L(`Simulation nach Avellaneda und Stoikov, leicht abgewandelt (σ = 2, A = 140, κ = 1,5, γ = 0,1; ein Tag, Fills als Poisson-Ankünfte): Anna quotiert symmetrisch um den Mittelkurs s, Ben um seinen Reservationspreis r, beide stets mit demselben Spread.`,
    'Simulation after Avellaneda and Stoikov, slightly adapted (σ = 2, A = 140, κ = 1.5, γ = 0.1; one day, fills as Poisson arrivals): Anna quotes symmetrically around the mid-price s, Ben around his reservation price r, both always with the same spread.');

  SL.registerCardLesson({
    id: 'm8-simulation',
    area: AREA,
    level: 8,
    order: 4,
    title: L('Strategie gegen Strategie', 'Strategy against strategy'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Market Maker quotieren den ganzen Tag mit demselben Spread. Anna legt ihre Quotes symmetrisch um den Mittelkurs s. Ben legt sie um seinen Reservationspreis r – gegen sein Inventar verschoben. Wer verdient über viele Tage im Mittel mehr?</p>',
          '<p>Two market makers quote all day with the same spread. Anna places her quotes symmetrically around the mid-price s. Ben places them around his reservation price r – shifted against his inventory. Who earns more on average over many days?</p>'),
        options: [
          { value: 'anna', label: 'Anna', why: L('Gute Spur – wir prüfen es. Wichtiger als der Mittelwert wird aber etwas anderes.', 'A good hunch – we will check it. But something other than the mean will matter more.') },
          { value: 'ben', label: 'Ben', why: L('Bens Vorteil liegt woanders – die Simulation zeigt, wo.', 'Ben’s advantage lies elsewhere – the simulation shows where.') },
          { value: 'same', label: L('Etwa gleich viel', 'About the same'), why: L('Nah dran – aber nicht ganz.', 'Close – but not quite.') }
        ],
        explain: L('<p>Wir simulieren beide auf denselben Kursverläufen. Achte nicht nur auf den Mittelwert, sondern auch auf die Schwankungen.</p>',
          '<p>We simulate both on the same price paths. Watch not only the mean but also the swings.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Annas Quotes liegen immer symmetrisch um s, egal wie groß ihr Inventar ist. Ein Fill auf dem Bid (Inventar +1) ist dann genauso wahrscheinlich wie einer auf dem Ask (Inventar −1). Was macht ihr Inventar über den Tag?</p>',
          '<p>Anna’s quotes always sit symmetrically around s, however large her inventory is. A fill on the bid (inventory +1) is then just as likely as one on the ask (inventory −1). What does her inventory do over the day?</p>'),
        options: [
          { value: 'walk', label: L('Es irrt umher wie eine Irrfahrt (Prozesse 6)', 'It wanders about like a random walk (Processes 6)') },
          { value: 'back', label: L('Es kehrt von selbst zu 0 zurück', 'It returns to 0 by itself'), why: L('Dafür bräuchte es eine Kraft zur 0 hin. Bei Anna hängen die Fill-Chancen nicht vom Inventar ab.', 'That would need a pull towards 0. For Anna the fill chances do not depend on the inventory.') },
          { value: 'grow', label: L('Es wächst stetig', 'It grows steadily'), why: L('Beide Richtungen sind gleich wahrscheinlich: Es gibt keinen Trend.', 'Both directions are equally likely: there is no trend.') }
        ],
        answer: 'walk',
        explain: L('<p>Eine Irrfahrt: Nach n Fills liegt das Inventar typisch etwa √n von 0 entfernt. Bei Ben schiebt jedes Inventar die Quotes so, dass die Seite, die es abbaut, öfter gefüllt wird.</p>',
          '<p>A random walk: after n fills the inventory typically lies about √n away from 0. For Ben, any inventory shifts the quotes so that the side that reduces it is filled more often.</p>')
      },
      {
        type: 'info',
        title: L('Die Simulation', 'The simulation'),
        body: L(T`<p>Wir übernehmen, leicht abgewandelt, das Experiment aus dem Aufsatz von Avellaneda und Stoikov (2008). Der Mittelkurs springt ${AS.steps}-mal am Tag um \(\pm\sigma\sqrt{\Delta t}\). Eine Quote im Abstand \(\delta\) wird mit der Rate \(A e^{-\kappa\delta}\) gefüllt, als Poisson-Prozess (Prozesse 1). Nach jedem Fill und jedem Kurssprung setzen beide ihre Quotes neu, mit dem optimalen Spread aus Lektion 3. Am Tagesende zählt Bargeld plus \(q \cdot s_T\).</p>`,
          T`<p>We take over, slightly adapted, the experiment from the paper by Avellaneda and Stoikov (2008). The mid-price jumps ${AS.steps} times a day by \(\pm\sigma\sqrt{\Delta t}\). A quote at distance \(\delta\) is filled at the rate \(A e^{-\kappa\delta}\), as a Poisson process (Processes 1). After every fill and every price jump both set their quotes anew, with the optimal spread from lesson 3. At the end of the day, cash plus \(q \cdot s_T\) counts.</p>`),
        widget: (el) => el.appendChild(tableBox([L('Parameter', 'Parameter'), L('Wert', 'Value')], [
          [L('Mittelkurs zu Beginn', 'mid-price at the start'), eur(AS.s0, 0)],
          [L('Volatilität σ', 'volatility σ'), L(num(AS.sig, 0) + ' € pro √Tag', '€' + num(AS.sig, 0) + ' per √day')],
          [L('Kurssprünge', 'price jumps'), L(AS.steps + ' pro Tag, Δt = ' + num(AS_DT, 3), AS.steps + ' per day, Δt = ' + num(AS_DT, 3))],
          [L('Fill-Intensität', 'fill intensity'), 'A = ' + AS.A + L(' pro Tag, κ = ', ' per day, κ = ') + num(AS.k, 1) + L(' pro €', ' per €')],
          [L('Risikoaversion', 'risk aversion'), 'γ = ' + num(AS.g, 1) + L(' pro €', ' per €')]
        ]))
      },
      {
        type: 'number',
        given: L(T`Simulation: Fills einer Quote im Abstand \(\delta\) kommen als Poisson-Prozess mit der Rate \(A e^{-\kappa\delta}\) pro Tag; \(A = ${AS.A}\), \(\kappa = ${tex(AS.k)}\) pro €. Zwischen zwei Kurssprüngen vergeht \(\Delta t = ${tex(AS_DT)}\) Tag.`,
          T`Simulation: fills of a quote at distance \(\delta\) arrive as a Poisson process with the rate \(A e^{-\kappa\delta}\) per day; \(A = ${AS.A}\), \(\kappa = ${tex(AS.k)}\) per €. Between two price jumps, \(\Delta t = ${tex(AS_DT)}\) day passes.`),
        body: L(T`<p>Eine Quote liegt \(\delta = ${tex(L4_D)}\) € vom Mittelkurs entfernt. Wie viele Fills erwartest du für sie im Mittel zwischen zwei Kurssprüngen?</p>`,
          T`<p>A quote lies \(\delta = ${tex(L4_D)}\) € away from the mid-price. How many fills do you expect for it on average between two price jumps?</p>`),
        answer: L4_P,
        percentHint: false,
        mistakes: distinct(L4_P, [
          { value: L4_PER_DAY, message: L('Das ist die Rate pro Tag. Für die Zeit Δt kommt der Faktor Δt dazu.', 'That is the rate per day. For the time Δt, multiply by Δt.') },
          { value: AS.A * AS_DT, message: L(T`Der Faktor \(e^{-\kappa\delta}\) fehlt.`, T`The factor \(e^{-\kappa\delta}\) is missing.`) }
        ]),
        explain: L(T`<p>\(\lambda\Delta t = ${AS.A} \cdot e^{-${tex(AS.k * L4_D)}} \cdot ${tex(AS_DT)} \approx ${tex(L4_P, 3)}\). Mindestens ein Fill kommt mit Wahrscheinlichkeit \(1 - e^{-\lambda\Delta t} \approx ${tex(L4_ANY, 2)}\) (Prozesse 1) – fast dasselbe, solange \(\lambda\Delta t\) klein ist. Für eine Quote jenseits des Mittelkurses, etwa Bens Ask mit \(\gamma = ${tex(L4_HOT.g)}\) und \(q = ${L4_HOT.q}\) am Morgen, ist aber \(\lambda\Delta t \approx ${tex(L4_HOT_RATE, 2)}\) – als Wahrscheinlichkeit unmöglich. Darum kommen die Fills hier als Poisson-Ankünfte und nicht als ein Münzwurf je Schritt.</p>`,
          T`<p>\(\lambda\Delta t = ${AS.A} \cdot e^{-${tex(AS.k * L4_D)}} \cdot ${tex(AS_DT)} \approx ${tex(L4_P, 3)}\). At least one fill comes with probability \(1 - e^{-\lambda\Delta t} \approx ${tex(L4_ANY, 2)}\) (Processes 1) – almost the same, as long as \(\lambda\Delta t\) is small. For a quote beyond the mid-price, though, say Ben’s ask with \(\gamma = ${tex(L4_HOT.g)}\) and \(q = ${L4_HOT.q}\) in the morning, \(\lambda\Delta t \approx ${tex(L4_HOT_RATE, 2)}\) – impossible as a probability. That is why the fills here arrive as Poisson arrivals and not as one coin toss per step.</p>`)
      },
      {
        type: 'number',
        given: L(T`Simulation mit \(\sigma = ${AS.sig}\) € pro \(\sqrt{\text{Tag}}\), \(\gamma = ${tex(AS.g)}\), \(\kappa = ${tex(AS.k)}\) pro €, \(T = 1\) Tag. Spread \(\gamma\sigma^2(T - t) + \tfrac2\gamma\ln(1 + \gamma/\kappa)\); Bens Quotes liegen symmetrisch um \(r = s - q\gamma\sigma^2(T - t)\).`,
          T`Simulation with \(\sigma = ${AS.sig}\) € per \(\sqrt{\text{day}}\), \(\gamma = ${tex(AS.g)}\), \(\kappa = ${tex(AS.k)}\) per €, \(T = 1\) day. Spread \(\gamma\sigma^2(T - t) + \tfrac2\gamma\ln(1 + \gamma/\kappa)\); Ben’s quotes sit symmetrically around \(r = s - q\gamma\sigma^2(T - t)\).`),
        body: L(T`<p>Mittags (\(t = ${tex(AS.T - L4_TAU)}\)) hat Ben \(q = ${L4_Q}\) Aktien. Wie weit über dem Mittelkurs liegt sein Ask, in €?</p>`,
          T`<p>At midday (\(t = ${tex(AS.T - L4_TAU)}\)) Ben holds \(q = ${L4_Q}\) shares. How far above the mid-price is his ask, in €?</p>`),
        answer: L4_ASK,
        percentHint: false,
        unit: '€',
        mistakes: distinct(L4_ASK, [
          { value: L4_SPREAD / 2, message: L('Das ist der halbe Spread – so quotiert Anna. Ben verschiebt um r − s.', 'That is half the spread – that is how Anna quotes. Ben shifts by r − s.') },
          { value: L4_BID, message: L('Das ist der Abstand seines Bids unter s.', 'That is how far his bid lies below s.') },
          { value: L4_SHIFT, message: L('Das ist die Verschiebung r − s. Dazu kommt der halbe Spread.', 'That is the shift r − s. Half the spread comes on top.') }
        ]),
        scaffold: {
          body: L('<p>Wie weit liegt Bens r unter s?</p>', '<p>How far below s is Ben’s r?</p>'),
          options: [
            { value: 'a', label: eur(L4_SHIFT, 1) },
            { value: 'b', label: eur(2 * L4_SHIFT, 1), why: L('Die Restzeit ist T − t = 0,5, nicht 1.', 'The time left is T − t = 0.5, not 1.') },
            { value: 'c', label: eur(L4_SHIFT / 2, 1), why: L('σ = 2 steht im Quadrat: σ² = 4.', 'σ = 2 is squared: σ² = 4.') }
          ],
          answer: 'a',
          explain: L(T`\(${L4_Q} \cdot ${tex(AS.g)} \cdot 4 \cdot ${tex(L4_TAU)} = ${tex(L4_SHIFT)}\).`, T`\(${L4_Q} \cdot ${tex(AS.g)} \cdot 4 \cdot ${tex(L4_TAU)} = ${tex(L4_SHIFT)}\).`)
        },
        explain: L(T`<p>\(r = s - ${tex(L4_SHIFT)}\); halber Spread \(\tfrac12(${tex(AS.g * AS.sig * AS.sig * L4_TAU)} + ${tex(2 * markup(AS.g, AS.k), 4)}) \approx ${tex(L4_SPREAD / 2, 4)}\). Ask \(\approx s + ${tex(L4_ASK, 3)}\) €, Bid \(\approx s - ${tex(L4_BID, 3)}\) €. Der Ask wird \(e^{${tex(AS.k)} \cdot ${tex(L4_BID - L4_ASK, 3)}} \approx ${tex(L4_RATIO, 2)}\)-mal so oft gefüllt wie der Bid.</p>`,
          T`<p>\(r = s - ${tex(L4_SHIFT)}\); half the spread \(\tfrac12(${tex(AS.g * AS.sig * AS.sig * L4_TAU)} + ${tex(2 * markup(AS.g, AS.k), 4)}) \approx ${tex(L4_SPREAD / 2, 4)}\). Ask \(\approx s + ${tex(L4_ASK, 3)}\) €, bid \(\approx s - ${tex(L4_BID, 3)}\) €. The ask is filled \(e^{${tex(AS.k)} \cdot ${tex(L4_BID - L4_ASK, 3)}} \approx ${tex(L4_RATIO, 2)}\) times as often as the bid.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Anna und Ben sehen dieselben Kursverläufe und dieselben Zufallszahlen für die Fills. Oben: das Inventar am letzten simulierten Tag; darunter: die Gewinne aller Tage; in der Tabelle: Mittelwerte und Streuungen. Simuliere mindestens 600 Tage. Danach kannst du andere Werte von γ ausprobieren.</p>',
          '<p>Anna and Ben see the same price paths and the same random numbers for fills. At the top: the inventory on the last simulated day; below: the profits of all days; in the table: means and spreads. Simulate at least 600 days. Afterwards you can try other values of γ.</p>'),
        widget: strategySim,
        explain: L(T`<p>Bens Gewinne liegen viel enger beisammen, sein Inventar bleibt nahe 0. Im Mittel verdient er etwas weniger. Diese Richtung ist robust; die genauen Zahlen hängen vom Zufall und von den Details der Simulation ab. Abgewandelt gegenüber dem Aufsatz: Dort quotiert Anna mit festem Spread, dem Tagesmittel von Bens Spread (${eur(AS_MEAN_SPREAD, 2)}), und jede Seite wird je Schritt höchstens einmal gefüllt, mit Wahrscheinlichkeit \(A e^{-\kappa\delta}\Delta t\). Das dämpft die Schwankungen; hier streuen Gewinn und Inventar etwas stärker. Keine Aussage über echte Märkte.</p>`,
          T`<p>Ben’s profits lie much closer together, and his inventory stays near 0. On average he earns a little less. This direction is robust; the exact numbers depend on chance and on the details of the simulation. Adapted from the paper: there Anna quotes with a fixed spread, the day’s mean of Ben’s spread (${eur(AS_MEAN_SPREAD, 2)}), and each side is filled at most once per step, with probability \(A e^{-\kappa\delta}\Delta t\). That damps the swings; here profit and inventory spread somewhat more. No claim about real markets.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: SIM_GIVEN,
        body: L('<p>Wessen Tagesgewinn schwankte deutlich weniger?</p>', '<p>Whose daily profit swung clearly less?</p>'),
        options: [
          { value: 'ben', label: L('Bens – seine Standardabweichung ist etwa halb so groß', 'Ben’s – his standard deviation is about half as large') },
          { value: 'anna', label: L('Annas', 'Anna’s'), why: L('Schau auf die Tabelle: Annas Gewinne streuen viel breiter.', 'Look at the table: Anna’s profits spread much more widely.') },
          { value: 'same', label: L('Beide gleich', 'Both the same'), why: L('Die beiden Histogramme sind sehr verschieden breit.', 'The two histograms have very different widths.') }
        ],
        answer: 'ben',
        explain: L('<p>In einem Lauf über ' + num(REF.days, 0) + ' Tage: Standardabweichung ' + eur(REF.sym.sd, 1) + ' bei Anna, ' + eur(REF.inv.sd, 1) + ' bei Ben; das Endinventar streut mit ' + num(REF.sym.sdQ, 1) + ' gegen ' + num(REF.inv.sdQ, 1) + ' Aktien. Annas Inventar irrt umher, und ihr Gewinn schwankt mit dem Kurs mit.</p>',
          '<p>In a run over ' + num(REF.days, 0) + ' days: standard deviation ' + eur(REF.sym.sd, 1) + ' for Anna, ' + eur(REF.inv.sd, 1) + ' for Ben; the final inventory spreads by ' + num(REF.sym.sdQ, 1) + ' against ' + num(REF.inv.sdQ, 1) + ' shares. Anna’s inventory wanders, and her profit swings with the price.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: SIM_GIVEN,
        body: L('<p>Und der mittlere Gewinn pro Tag?</p>', '<p>And the mean profit per day?</p>'),
        options: [
          { value: 'similar', label: L('Bei Ben ähnlich oder etwas niedriger als bei Anna', 'Similar to Anna’s or a little lower for Ben') },
          { value: 'higher', label: L('Bei Ben deutlich höher', 'Clearly higher for Ben'), why: L('Vergleiche die Zeile „mittlerer Gewinn“: Ben liegt nicht darüber.', 'Compare the row “mean profit”: Ben is not above Anna.') },
          { value: 'half', label: L('Bei Ben weniger als halb so hoch', 'Less than half as high for Ben'), why: L('Der Unterschied ist viel kleiner – schau auf die Tabelle.', 'The difference is much smaller – look at the table.') }
        ],
        answer: 'similar',
        explain: L('<p>Im Lauf über ' + num(REF.days, 0) + ' Tage: ' + eur(REF.sym.mean, 1) + ' bei Anna, ' + eur(REF.inv.mean, 1) + ' bei Ben. Ben gibt ein wenig Vorsprung ab, um sein Inventar klein zu halten.</p>',
          '<p>In the run over ' + num(REF.days, 0) + ' days: ' + eur(REF.sym.mean, 1) + ' for Anna, ' + eur(REF.inv.mean, 1) + ' for Ben. Ben gives up a little edge to keep his inventory small.</p>')
      },
      {
        type: 'number',
        given: L('Aus ' + num(REF.days, 0) + ' simulierten Tagen (γ = 0,1 pro €): Anna im Mittel ' + eur(REF.sym.mean, 1) + ' mit Standardabweichung ' + eur(REF.sym.sd, 1) + '; Ben ' + eur(REF.inv.mean, 1) + ' mit Standardabweichung ' + eur(REF.inv.sd, 1) + '.',
          'From ' + num(REF.days, 0) + ' simulated days (γ = 0.1 per €): Anna on average ' + eur(REF.sym.mean, 1) + ' with standard deviation ' + eur(REF.sym.sd, 1) + '; Ben ' + eur(REF.inv.mean, 1) + ' with standard deviation ' + eur(REF.inv.sd, 1) + '.'),
        body: L(T`<p>Rechne mit der Regel \(\text{CE} \approx m - \tfrac{\gamma}{2}v\) aus Lektion 1. Um wie viel ist Bens Sicherheitsäquivalent höher als Annas?</p>`,
          T`<p>Use the rule \(\text{CE} \approx m - \tfrac{\gamma}{2}v\) from lesson 1. By how much is Ben’s certainty equivalent higher than Anna’s?</p>`),
        answer: L4_CE_DIFF,
        percentHint: false,
        unit: '€',
        mistakes: distinct(L4_CE_DIFF, [
          { value: REF.inv.mean - REF.sym.mean, message: L('Das ist der Unterschied der Mittelwerte. Das Sicherheitsäquivalent zieht das Risiko ab.', 'That is the difference of the means. The certainty equivalent takes off the risk.') },
          { value: (REF.inv.mean - AS.g * REF.inv.sd * REF.inv.sd) - (REF.sym.mean - AS.g * REF.sym.sd * REF.sym.sd), message: L('Der Faktor ½ fehlt in der Regel.', 'The factor ½ is missing from the rule.') },
          { value: (REF.inv.mean - AS.g / 2 * REF.inv.sd) - (REF.sym.mean - AS.g / 2 * REF.sym.sd), message: L('In die Regel gehört die Varianz, nicht die Standardabweichung.', 'The rule needs the variance, not the standard deviation.') }
        ]),
        scaffold: {
          body: L('<p>Wie groß ist Annas Sicherheitsäquivalent nach der Regel?</p>', '<p>What is Anna’s certainty equivalent by the rule?</p>'),
          options: [
            { value: 'a', label: eur(L4_CE_A, 2) },
            { value: 'b', label: eur(REF.sym.mean, 1), why: L('Das ist ihr Mittelwert.', 'That is her mean.') },
            { value: 'c', label: eur(REF.sym.mean - AS.g / 2 * REF.sym.sd, 2), why: L('Die Varianz ist das Quadrat der Standardabweichung.', 'The variance is the square of the standard deviation.') }
          ],
          answer: 'a',
          explain: L(T`\(${tex(REF.sym.mean)} - ${tex(AS.g / 2)} \cdot ${tex(REF.sym.sd)}^2 \approx ${tex(L4_CE_A, 2)}\).`, T`\(${tex(REF.sym.mean)} - ${tex(AS.g / 2)} \cdot ${tex(REF.sym.sd)}^2 \approx ${tex(L4_CE_A, 2)}\).`)
        },
        explain: L(T`<p>Anna: \(${tex(REF.sym.mean)} - ${tex(AS.g / 2)} \cdot ${tex(REF.sym.sd)}^2 \approx ${tex(L4_CE_A, 2)}\); Ben: \(${tex(REF.inv.mean)} - ${tex(AS.g / 2)} \cdot ${tex(REF.inv.sd)}^2 \approx ${tex(L4_CE_B, 2)}\); Unterschied \(\approx ${tex(L4_CE_DIFF, 2)}\) €. Anna verdient im Mittel mehr, doch für einen Market Maker mit \(\gamma = ${tex(AS.g)}\) ist Bens Strategie besser: Das Modell maximiert den erwarteten Nutzen, nicht den erwarteten Gewinn. Die Regel ist hier nur eine Näherung, denn die Gewinne sind nicht genau normalverteilt. Direkt mit \(u\) über alle Tage gerechnet liegt Bens Sicherheitsäquivalent bei etwa ${eur(REF.inv.ce, 0)}, Annas noch tiefer als nach der Regel: Wie tief, bestimmen einige wenige sehr schlechte Tage, und die Schätzung springt von Lauf zu Lauf (über ${num(REF.days, 0)} Tage meist zwischen ${eur(REF.sym.ceLo, 0)} und ${eur(REF.sym.ceHi, 0)}).</p>`,
          T`<p>Anna: \(${tex(REF.sym.mean)} - ${tex(AS.g / 2)} \cdot ${tex(REF.sym.sd)}^2 \approx ${tex(L4_CE_A, 2)}\); Ben: \(${tex(REF.inv.mean)} - ${tex(AS.g / 2)} \cdot ${tex(REF.inv.sd)}^2 \approx ${tex(L4_CE_B, 2)}\); difference \(\approx ${tex(L4_CE_DIFF, 2)}\) euros. Anna earns more on average, yet for a market maker with \(\gamma = ${tex(AS.g)}\) Ben’s strategy is better: the model maximises expected utility, not expected profit. Here the rule is only an approximation, as the profits are not exactly normal. Computed directly with \(u\) over all days, Ben’s certainty equivalent is about ${eur(REF.inv.ce, 0)}, and Anna’s is even lower than the rule says: how low is decided by a few very bad days, and the estimate jumps from run to run (over ${num(REF.days, 0)} days mostly between ${eur(REF.sym.ceLo, 0)} and ${eur(REF.sym.ceHi, 0)}).</p>`)
      },
      {
        type: 'choice',
        given: L('Gleicher Spread; Anna quotiert symmetrisch um den Mittelkurs s, Ben um seinen Reservationspreis r. In der Simulation bekommt Ben im Mittel ' + num(REF.inv.fills, 0) + ' Fills pro Tag, Anna ' + num(REF.sym.fills, 0) + '; der Mittelkurs bewegt sich unabhängig von den Quotes.',
          'Same spread; Anna quotes symmetrically around the mid-price s, Ben around his reservation price r. In the simulation Ben gets ' + num(REF.inv.fills, 0) + ' fills per day on average, Anna ' + num(REF.sym.fills, 0) + '; the mid-price moves independently of the quotes.'),
        body: L('<p>Warum verdient Ben im Mittel etwas weniger als Anna?</p>', '<p>Why does Ben earn a little less than Anna on average?</p>'),
        options: [
          { value: 'edge', label: L('Um Inventar abzubauen, handelt er oft zu ungünstigeren Preisen – sein Ask liegt manchmal sogar unter s', 'To reduce inventory he often trades at worse prices – his ask sometimes even lies below s') },
          { value: 'fills', label: L('Er bekommt weniger Fills', 'He gets fewer fills'), why: L('Im Gegenteil: Ben bekommt mehr Fills als Anna.', 'On the contrary: Ben gets more fills than Anna.') },
          { value: 'adverse', label: L('Der Kurs läuft nach seinen Fills gegen ihn', 'The price moves against him after his fills'), why: L('In diesem Modell ist der Kurs unabhängig von den Fills. Das ändert sich erst mit informierten Händlern (Lektion 5).', 'In this model the price is independent of the fills. That changes only with informed traders (lesson 5).') }
        ],
        answer: 'edge',
        explain: L('<p>Ben gibt einen kleinen Teil des Vorsprungs ab, wenn er gegen sein Inventar quotiert. Dafür bleibt sein Inventar klein und mit ihm das Kursrisiko. Diesen Tausch steuert γ.</p>',
          '<p>Ben gives up a small part of his edge when he quotes against his inventory. In return his inventory stays small, and with it the price risk. γ controls this trade-off.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwei Strategien mit normalverteilten Tagesgewinnen: A im Mittel ${eur(L4_NH.ma, 0)} mit Standardabweichung ${eur(L4_NH.sa, 0)}, B im Mittel ${eur(L4_NH.mb, 0)} mit Standardabweichung ${eur(L4_NH.sb, 0)}. Deine Risikoaversion ist \(\gamma = ${tex(L4_NH.g)}\) pro €. Um wie viel ist das Sicherheitsäquivalent von B höher als das von A?</p>`,
          T`<p>Two strategies with normally distributed daily profits: A with mean ${eur(L4_NH.ma, 0)} and standard deviation ${eur(L4_NH.sa, 0)}, B with mean ${eur(L4_NH.mb, 0)} and standard deviation ${eur(L4_NH.sb, 0)}. Your risk aversion is \(\gamma = ${tex(L4_NH.g)}\) per €. By how much is the certainty equivalent of B higher than that of A?</p>`),
        answer: L4_NH_ANS,
        percentHint: false,
        unit: '€',
        mistakes: distinct(L4_NH_ANS, [
          { value: L4_NH.mb - L4_NH.ma, message: L('Das ist der Unterschied der Mittelwerte. Das Risiko fehlt.', 'That is the difference of the means. The risk is missing.') },
          { value: (L4_NH.mb - L4_NH.g * L4_NH.sb * L4_NH.sb) - (L4_NH.ma - L4_NH.g * L4_NH.sa * L4_NH.sa), message: L('Der Faktor ½ fehlt in der Regel.', 'The factor ½ is missing from the rule.') },
          { value: (L4_NH.mb - L4_NH.g / 2 * L4_NH.sb) - (L4_NH.ma - L4_NH.g / 2 * L4_NH.sa), message: L('In die Regel gehört die Varianz, nicht die Standardabweichung.', 'The rule needs the variance, not the standard deviation.') }
        ]),
        explain: L(T`<p>A: \(${L4_NH.ma} - ${tex(L4_NH.g / 2)} \cdot ${L4_NH.sa}^2 = ${tex(ceNormal(L4_NH.ma, L4_NH.sa * L4_NH.sa, L4_NH.g))}\); B: \(${L4_NH.mb} - ${tex(L4_NH.g / 2)} \cdot ${L4_NH.sb}^2 = ${tex(ceNormal(L4_NH.mb, L4_NH.sb * L4_NH.sb, L4_NH.g))}\); B liegt \(${tex(L4_NH_ANS)}\) € vorn – obwohl A im Mittel mehr bringt.</p>`,
          T`<p>A: \(${L4_NH.ma} - ${tex(L4_NH.g / 2)} \cdot ${L4_NH.sa}^2 = ${tex(ceNormal(L4_NH.ma, L4_NH.sa * L4_NH.sa, L4_NH.g))}\); B: \(${L4_NH.mb} - ${tex(L4_NH.g / 2)} \cdot ${L4_NH.sb}^2 = ${tex(ceNormal(L4_NH.mb, L4_NH.sb * L4_NH.sb, L4_NH.g))}\); B is ahead by €${tex(L4_NH_ANS)} – although A pays more on average.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        given: SIM_GIVEN,
        body: L('<p>Ben stellt γ = 0,5 statt 0,1 ein; Spread und Verschiebung ändern sich mit. Was erwartest du für ihn im Vergleich zu γ = 0,1?</p>',
          '<p>Ben sets γ = 0.5 instead of 0.1; the spread and the shift change with it. What do you expect for him compared with γ = 0.1?</p>'),
        options: [
          { value: 'more', label: L('Noch kleinere Inventarschwankungen, aber ein niedrigerer mittlerer Gewinn', 'Even smaller inventory swings, but a lower mean profit') },
          { value: 'better', label: L('Kleinere Schwankungen und ein höherer mittlerer Gewinn', 'Smaller swings and a higher mean profit'), why: L('Inventar abzubauen kostet Vorsprung; mehr Abbau kostet mehr.', 'Reducing inventory costs edge; more reduction costs more.') },
          { value: 'wider', label: L('Größere Inventarschwankungen', 'Larger inventory swings'), why: L('Mit größerem γ ist die Verschiebung qγσ²(T − t) größer: Das Inventar wird stärker zur 0 gezogen.', 'With a larger γ the shift qγσ²(T − t) is larger: the inventory is pulled towards 0 more strongly.') }
        ],
        answer: 'more',
        explain: L('<p>Im Lauf über ' + num(REF.days, 0) + ' Tage mit γ = 0,5: im Mittel ' + eur(REF.g05.mean, 1) + ' bei einer Standardabweichung von ' + eur(REF.g05.sd, 1) + '; das Endinventar streut nur noch um ' + num(REF.g05.sdQ, 1) + ' Aktien. γ ist der Regler zwischen Mittelwert und Risiko.</p>',
          '<p>In the run over ' + num(REF.days, 0) + ' days with γ = 0.5: on average ' + eur(REF.g05.mean, 1) + ' with a standard deviation of ' + eur(REF.g05.sd, 1) + '; the final inventory spreads by only ' + num(REF.g05.sdQ, 1) + ' shares. γ is the dial between mean and risk.</p>')
      }
    ]
  });

  // ---------- Lesson 5: from model to practice ----------

  const K5 = { n1: 50, n3: 10, d1: 1, d3: 3, minutes: 30 };
  const K5_RATIO = K5.n1 / K5.n3;
  const K5_ANS = Math.log(K5_RATIO) / (K5.d3 - K5.d1);
  const SIG5 = { sumSq: 100, minutes: 25 };
  const SIG5_ANS = Math.sqrt(SIG5.sumSq / SIG5.minutes);
  const SENS5 = 0.8;
  const SENS5_ANS = round6(SENS5 * SENS5);
  const ADV5 = { half: 1.5, pi: 0.2, move: 5 };
  const ADV5_LOSS = round6(ADV5.pi * ADV5.move);
  const ADV5_ANS = round6(ADV5.half - ADV5_LOSS);
  const FEE5 = { f: 0.5, k: 1 };
  const FEE5_ANS = round6(FEE5.f + 1 / FEE5.k);

  SL.registerCardLesson({
    id: 'm8-praxis',
    area: AREA,
    level: 8,
    order: 5,
    title: L('Vom Modell zur Praxis', 'From model to practice'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du lässt die Strategie dieses Levels morgen auf eine echte Aktie los. Was macht dir am ehesten zuerst Probleme?</p>',
          '<p>Tomorrow you run the strategy of this level on a real share. What is most likely to cause trouble first?</p>'),
        options: [
          { value: 'inputs', label: L('Die Eingaben σ, A und κ stimmen nicht genau', 'The inputs σ, A and κ are not quite right'), why: L('Gut möglich – sie müssen geschätzt werden.', 'Quite possible – they have to be estimated.') },
          { value: 'informed', label: L('Händler, die mehr wissen als du', 'Traders who know more than you'), why: L('Ein echtes Problem, das das Grundmodell nicht kennt.', 'A real problem the basic model does not know about.') },
          { value: 'nothing', label: L('Nichts – die Quotes sind hergeleitet und optimal', 'Nothing – the quotes are derived and optimal'), why: L('Optimal nur im Modell. Und das Modell lässt einiges weg.', 'Optimal only within the model. And the model leaves out quite a lot.') }
        ],
        explain: L('<p>Die ersten beiden Antworten führen zu dieser Lektion: was das Modell braucht, was es weglässt und wie man es erweitert.</p>',
          '<p>The first two answers lead into this lesson: what the model needs, what it leaves out and how it is extended.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Deine Quotes brauchen \(s\), \(q\), \(T - t\), \(\gamma\), \(\sigma\), \(A\) und \(\kappa\). Welche davon musst du aus Marktdaten <strong>schätzen</strong>?</p>`,
          T`<p>Your quotes need \(s\), \(q\), \(T - t\), \(\gamma\), \(\sigma\), \(A\) and \(\kappa\). Which of them must you <strong>estimate</strong> from market data?</p>`),
        options: [
          { value: 'ska', label: T`\(\sigma\), \(A\), \(\kappa\)` },
          { value: 'gamma', label: L(T`\(\sigma\), \(A\), \(\kappa\) und auch \(\gamma\)`, T`\(\sigma\), \(A\), \(\kappa\) and \(\gamma\) too`), why: L('γ beschreibt nicht den Markt, sondern dich: Wie viel Risiko willst du tragen? Das legst du fest.', 'γ describes you, not the market: how much risk do you want to carry? You set it.') },
          { value: 'sig', label: L(T`Nur \(\sigma\)`, T`Only \(\sigma\)`), why: L('A und κ beschreiben, wie oft deine Quotes gefüllt werden – auch das musst du messen.', 'A and κ describe how often your quotes are filled – you have to measure that too.') }
        ],
        answer: 'ska',
        explain: L('<p>s und q liest du ab, T − t und γ legst du fest. σ schätzt du aus Kursänderungen (Prozesse 7, Märkte 4), A und κ aus Fill-Zählungen in verschiedenen Abständen (Märkte 1) – bei mehr als zwei Abständen als Regression von ln λ̂ auf δ mit Steigung −κ (Märkte 3).</p>',
          '<p>s and q you read off, T − t and γ you set. σ is estimated from price changes (Processes 7, Markets 4), A and κ from fill counts at different distances (Markets 1) – with more than two distances as a regression of ln λ̂ on δ with slope −κ (Markets 3).</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Du quotierst ${K5.minutes} Minuten im Abstand \(\delta = ${K5.d1}\) Cent und bekommst ${K5.n1} Fills, dann ${K5.minutes} Minuten bei \(\delta = ${K5.d3}\) Cent und bekommst ${K5.n3}. Im Modell \(\lambda(\delta) = A e^{-\kappa\delta}\) gilt \(\lambda(${K5.d1})/\lambda(${K5.d3}) = e^{${K5.d3 - K5.d1}\kappa}\). Schätze \(\kappa\), pro Cent, wie in Märkte 1.</p>`,
          T`<p>You quote for ${K5.minutes} minutes at distance \(\delta = ${K5.d1}\) cent and get ${K5.n1} fills, then for ${K5.minutes} minutes at \(\delta = ${K5.d3}\) cents and get ${K5.n3}. In the model \(\lambda(\delta) = A e^{-\kappa\delta}\), \(\lambda(${K5.d1})/\lambda(${K5.d3}) = e^{${K5.d3 - K5.d1}\kappa}\). Estimate \(\kappa\) in cent⁻¹, as in Markets 1.</p>`),
        answer: K5_ANS,
        percentHint: false,
        mistakes: distinct(K5_ANS, [
          { value: K5_RATIO / (K5.d3 - K5.d1), message: L(T`Aus \(e^{2\kappa} = 5\) folgt \(\kappa = \tfrac{\ln 5}{2}\) – der Logarithmus fehlt.`, T`\(e^{2\kappa} = 5\) gives \(\kappa = \tfrac{\ln 5}{2}\) – the logarithm is missing.`) },
          { value: Math.log(K5_RATIO), message: L('Noch durch den Abstandsunterschied 2 teilen.', 'Still divide by the difference in distance, 2.') }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist das Verhältnis der geschätzten Raten \(\hat\lambda(${K5.d1})/\hat\lambda(${K5.d3})\)?</p>`, T`<p>What is the ratio of the estimated rates \(\hat\lambda(${K5.d1})/\hat\lambda(${K5.d3})\)?</p>`),
          options: [
            { value: 'a', label: String(K5_RATIO) },
            { value: 'b', label: String(K5.n1 - K5.n3), why: L('Raten teilt man, statt sie abzuziehen.', 'Divide the rates rather than subtract them.') },
            { value: 'c', label: num(K5.n3 / K5.n1, 1), why: L('Umgekehrt: Bei 1 Cent gibt es mehr Fills.', 'The other way round: at 1 cent there are more fills.') }
          ],
          answer: 'a',
          explain: L(T`Gleiche Zeiten, also \(\tfrac{${K5.n1}}{${K5.n3}} = ${K5_RATIO}\).`, T`Equal times, so \(\tfrac{${K5.n1}}{${K5.n3}} = ${K5_RATIO}\).`)
        },
        explain: L(T`<p>\(e^{2\hat\kappa} = \tfrac{${K5.n1}}{${K5.n3}} = ${K5_RATIO}\), also \(\hat\kappa = \tfrac{\ln ${K5_RATIO}}{2} \approx ${tex(K5_ANS, 3)}\) pro Cent. Mit nur ${K5.n1 + K5.n3} Fills ist die Schätzung aber unsicher (Märkte 1) – und jeder Fehler in \(\kappa\) verschiebt deinen Spread.</p>`,
          T`<p>\(e^{2\hat\kappa} = \tfrac{${K5.n1}}{${K5.n3}} = ${K5_RATIO}\), so \(\hat\kappa = \tfrac{\ln ${K5_RATIO}}{2} \approx ${tex(K5_ANS, 3)}\) cent⁻¹. With only ${K5.n1 + K5.n3} fills, though, the estimate is uncertain (Markets 1) – and every error in \(\kappa\) moves your spread.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>In ${SIG5.minutes} aufeinanderfolgenden Minuten addieren sich die quadrierten Änderungen des Mittelkurses zu ${SIG5.sumSq} Cent². Für eine Brownsche Bewegung ist die Summe der quadrierten Zuwächse etwa \(\sigma^2 t\) (Prozesse 7). Schätze \(\sigma\), in Cent pro \(\sqrt{\text{Minute}}\).</p>`,
          T`<p>Over ${SIG5.minutes} consecutive minutes the squared changes of the mid-price add up to ${SIG5.sumSq} cents². For a Brownian motion, the sum of squared increments is about \(\sigma^2 t\) (Processes 7). Estimate \(\sigma\), in cents per \(\sqrt{\text{minute}}\).</p>`),
        answer: SIG5_ANS,
        tol: EXACT,
        percentHint: false,
        mistakes: [
          { value: SIG5.sumSq / SIG5.minutes, message: L(T`Das ist \(\hat\sigma^2\). Zieh noch die Wurzel.`, T`That is \(\hat\sigma^2\). Take the square root.`) },
          { value: Math.sqrt(SIG5.sumSq), message: L('Erst durch die 25 Minuten teilen, dann die Wurzel ziehen.', 'First divide by the 25 minutes, then take the square root.') }
        ],
        explain: L(T`<p>\(\hat\sigma^2 = ${SIG5.sumSq}/${SIG5.minutes} = ${SIG5.sumSq / SIG5.minutes}\), also \(\hat\sigma = ${SIG5_ANS}\) Cent pro \(\sqrt{\text{Minute}}\). Das ist die realisierte Volatilität aus Märkte 4.</p>`,
          T`<p>\(\hat\sigma^2 = ${SIG5.sumSq}/${SIG5.minutes} = ${SIG5.sumSq / SIG5.minutes}\), so \(\hat\sigma = ${SIG5_ANS}\) cents per \(\sqrt{\text{minute}}\). This is the realised volatility from Markets 4.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dein Schätzwert \(\hat\sigma\) ist 20 % zu niedrig. Um welchen Faktor ist dann die Verschiebung \(q\gamma\sigma^2(T - t)\) deiner Quotes zu klein? Gib berechnete geteilt durch richtige Verschiebung an.</p>`,
          T`<p>Your estimate \(\hat\sigma\) is 20% too low. By what factor is the shift \(q\gamma\sigma^2(T - t)\) of your quotes then too small? Give the computed shift divided by the correct one.</p>`),
        answer: SENS5_ANS,
        percentHint: false,
        mistakes: [
          { value: SENS5, message: L('σ steht im Quadrat: Der Faktor ist 0,8².', 'σ is squared: the factor is 0.8².') },
          { value: round6(1 - SENS5_ANS), message: L('Das ist, um wie viel die Verschiebung zu klein ist – gefragt ist der Faktor.', 'That is how much the shift falls short – the question asks for the factor.') },
          { value: round6(1 - SENS5), message: L('Gefragt ist der Faktor berechnet ÷ richtig, und σ steht im Quadrat.', 'The question asks for computed ÷ correct, and σ is squared.') }
        ],
        explain: L(T`<p>\(${tex(SENS5)}^2 = ${tex(SENS5_ANS)}\): Deine Verschiebung ist ${num(100 * (1 - SENS5_ANS), 0)} % zu klein, du trägst mehr Inventarrisiko, als du glaubst. Weil \(\sigma\) im Quadrat steht, wird aus ${num(100 * (1 - SENS5), 0)} % Fehler in \(\sigma\) fast der doppelte Fehler in der Verschiebung.</p>`,
          T`<p>\(${tex(SENS5)}^2 = ${tex(SENS5_ANS)}\): your shift is ${num(100 * (1 - SENS5_ANS), 0)}% too small, so you carry more inventory risk than you think. Because \(\sigma\) is squared, a ${num(100 * (1 - SENS5), 0)}% error in \(\sigma\) becomes almost twice that error in the shift.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Im Modell bewegt sich der Mittelkurs unabhängig von deinen Fills. In Wirklichkeit kaufen manche Händler, weil sie wissen, dass der Kurs steigen wird (Wahrscheinlichkeit 3). Was tut der Mittelkurs dann im Mittel, nachdem jemand deinen Ask genommen hat?</p>',
          '<p>In the model the mid-price moves independently of your fills. In reality some traders buy because they know the price will rise (Probability 3). What does the mid-price then do on average after someone has taken your ask?</p>'),
        options: [
          { value: 'up', label: L('Er steigt – gegen dich, denn du hast gerade verkauft', 'It rises – against you, as you have just sold') },
          { value: 'down', label: L('Er fällt', 'It falls'), why: L('Ein informierter Käufer kauft, weil er einen Anstieg erwartet.', 'An informed buyer buys because he expects a rise.') },
          { value: 'flat', label: L('Er bleibt im Mittel gleich', 'It stays the same on average'), why: L('Das gilt nur nach uninformierten Orders. Über alle Käufer gemittelt bleibt ein Anstieg.', 'That holds only after uninformed orders. Averaged over all buyers, a rise remains.') }
        ],
        answer: 'up',
        explain: L('<p>Das ist adverse Selektion: Deine Fills kommen besonders oft dann, wenn es für dich schlecht ausgeht. Das Grundmodell kennt das nicht und überschätzt deshalb den Gewinn pro Fill.</p>',
          '<p>This is adverse selection: your fills come especially often when things turn out badly for you. The basic model does not know about it and so overstates the profit per fill.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Dein Ask liegt ${cents(ADV5.half, 1)} über dem Mittelkurs. ${num(100 * ADV5.pi, 0)} % der Käufer, die ihn nehmen, sind informiert: Nach ihrem Kauf steigt der Mittelkurs um ${cents(ADV5.move, 0)}. Nach den übrigen Käufen bleibt er im Mittel gleich. Was verdienst du im Mittel pro Fill, gemessen am Mittelkurs kurz danach?</p>`,
          T`<p>Your ask lies ${cents(ADV5.half, 1)} above the mid-price. ${num(100 * ADV5.pi, 0)}% of the buyers who take it are informed: after their purchase the mid-price rises by ${cents(ADV5.move, 0)}. After the other purchases it stays the same on average. What do you earn on average per fill, measured against the mid-price shortly afterwards?</p>`),
        answer: ADV5_ANS,
        percentHint: false,
        unit: CENT,
        mistakes: [
          { value: ADV5.half, message: L('Das ist der Vorsprung ohne informierte Käufer.', 'That is the edge without informed buyers.') },
          { value: round6(ADV5.half - ADV5.move), message: L('Nur jeder fünfte Fill ist informiert: Der mittlere Anstieg ist 0,2 · 5 Cent.', 'Only one fill in five is informed: the mean rise is 0.2 · 5 cents.') },
          { value: ADV5_LOSS, message: L('Das ist der mittlere Verlust an die Informierten. Zieh ihn vom Vorsprung ab.', 'That is the mean loss to the informed traders. Subtract it from the edge.') }
        ],
        scaffold: {
          body: L('<p>Um wie viel steigt der Mittelkurs im Mittel nach einem Fill?</p>', '<p>By how much does the mid-price rise on average after a fill?</p>'),
          options: [
            { value: 'a', label: cents(ADV5_LOSS, 0) },
            { value: 'b', label: cents(ADV5.move, 0), why: L('Das gilt nur nach informierten Käufen.', 'That holds only after informed purchases.') },
            { value: 'c', label: cents(ADV5.pi, 1), why: L('Das ist der Anteil der Informierten, nicht der Anstieg.', 'That is the share of informed buyers, not the rise.') }
          ],
          answer: 'a',
          explain: L(T`\(${tex(ADV5.pi)} \cdot ${ADV5.move} + ${tex(1 - ADV5.pi)} \cdot 0 = ${tex(ADV5_LOSS)}\).`, T`\(${tex(ADV5.pi)} \cdot ${ADV5.move} + ${tex(1 - ADV5.pi)} \cdot 0 = ${tex(ADV5_LOSS)}\).`)
        },
        explain: L(T`<p>\(${tex(ADV5.half)} - ${tex(ADV5.pi)} \cdot ${ADV5.move} = ${tex(ADV5_ANS)}\) Cent: Zwei Drittel des Vorsprungs gehen an die Informierten. Market Maker messen das, indem sie jeden Fill mit dem Mittelkurs einige Sekunden später vergleichen.</p>`,
          T`<p>\(${tex(ADV5.half)} - ${tex(ADV5.pi)} \cdot ${ADV5.move} = ${tex(ADV5_ANS)}\) cents: two thirds of the edge go to the informed traders. Market makers measure this by comparing each fill with the mid-price a few seconds later.</p>`)
      },
      {
        type: 'sim',
        body: L(`<p>Bens Strategie (Quotes um r, γ = 0,1, Parameter wie in Lektion 4) in drei Welten: im Modell; mit informierten Händlern (${num(100 * WORLD.pi, 0)} % der Fills, danach springt der Mittelkurs um ${eur(WORLD.jump, 2)} gegen Ben); mit gebündelten Orders (jede Seite wechselt zwischen ruhig, halbe Rate, und Schüben, dreifache Rate). Simuliere mindestens 400 Tage.</p>`,
          `<p>Ben’s strategy (quotes around r, γ = 0.1, parameters as in lesson 4) in three worlds: in the model; with informed traders (${num(100 * WORLD.pi, 0)}% of fills, after which the mid-price jumps ${eur(WORLD.jump, 2)} against Ben); with clustered orders (each side switches between quiet, half the rate, and bursts, three times the rate). Simulate at least 400 days.</p>`),
        widget: worldsSim,
        explain: L('<p>Informierte Händler kosten Gewinn, gebündelte Orders vergrößern die Schwankungen von Inventar und Gewinn. Beides kennt das Grundmodell nicht.</p>',
          '<p>Informed traders cost profit, clustered orders enlarge the swings of inventory and profit. The basic model knows about neither.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(`Bens Strategie in drei Welten simuliert: Modell; informierte Händler (${num(100 * WORLD.pi, 0)} % der Fills, danach springt der Kurs ${eur(WORLD.jump, 2)} gegen ihn); gebündelte Orders (jede Seite wechselt zwischen halber und dreifacher Rate).`,
          `Ben’s strategy simulated in three worlds: model; informed traders (${num(100 * WORLD.pi, 0)}% of fills, after which the price jumps ${eur(WORLD.jump, 2)} against him); clustered orders (each side switches between half and three times the rate).`),
        body: L('<p>Was hast du gesehen?</p>', '<p>What did you see?</p>'),
        options: [
          { value: 'right', label: L('Informierte Händler senken vor allem den mittleren Gewinn; gebündelte Orders vergrößern vor allem die Schwankungen von Inventar und Gewinn', 'Informed traders mainly lower the mean profit; clustered orders mainly enlarge the swings of inventory and profit') },
          { value: 'swap', label: L('Umgekehrt: Gebündelte Orders senken vor allem den Gewinn, informierte Händler vergrößern die Schwankungen', 'The other way round: clustered orders mainly lower the profit, informed traders enlarge the swings'), why: L('Vergleiche die Zeilen der Tabelle: Wo ändert sich der Mittelwert am stärksten, wo die Standardabweichung des Endinventars?', 'Compare the rows of the table: where does the mean change most, and where the standard deviation of the final inventory?') },
          { value: 'none', label: L('Kaum ein Unterschied zum Modell', 'Hardly any difference from the model'), why: L('Schau auf die Tabelle: Beide Abweichungen sind deutlich.', 'Look at the table: both deviations are clear.') }
        ],
        answer: 'right',
        explain: L('<p>Im Lauf über ' + num(REF.days, 0) + ' Tage: Modell ' + eur(REF.worlds.model.mean, 1) + ' (Standardabweichung ' + eur(REF.worlds.model.sd, 1) + ', Endinventar ' + num(REF.worlds.model.sdQ, 1) + '); informiert ' + eur(REF.worlds.informed.mean, 1) + ' (' + eur(REF.worlds.informed.sd, 1) + '; ' + num(REF.worlds.informed.sdQ, 1) + '); gebündelt ' + eur(REF.worlds.cluster.mean, 1) + ' (' + eur(REF.worlds.cluster.sd, 1) + '; ' + num(REF.worlds.cluster.sdQ, 1) + '). Hier setzt die Forschung an: Guéant, Lehalle und Fernandez-Tapia (2013) lösen das Modell mit Inventargrenzen, das Lehrbuch von Cartea, Jaimungal und Penalva (2015) ergänzt unter anderem adverse Selektion und kurzfristige Kurssignale, und andere Arbeiten modellieren selbsterregenden Orderflow (Hawkes).</p>',
          '<p>In the run over ' + num(REF.days, 0) + ' days: model ' + eur(REF.worlds.model.mean, 1) + ' (standard deviation ' + eur(REF.worlds.model.sd, 1) + ', final inventory ' + num(REF.worlds.model.sdQ, 1) + '); informed ' + eur(REF.worlds.informed.mean, 1) + ' (' + eur(REF.worlds.informed.sd, 1) + '; ' + num(REF.worlds.informed.sdQ, 1) + '); clustered ' + eur(REF.worlds.cluster.mean, 1) + ' (' + eur(REF.worlds.cluster.sd, 1) + '; ' + num(REF.worlds.cluster.sdQ, 1) + '). This is where research starts: Guéant, Lehalle and Fernandez-Tapia (2013) solve the model with inventory limits, the textbook by Cartea, Jaimungal and Penalva (2015) adds among other things adverse selection and short-term price signals, and other work models self-exciting order flow (Hawkes).</p>')
      },
      {
        type: 'choice',
        body: L('<p>Die Formel sagt: Ask 1,37 Cent über dem Mittelkurs. An der Börse sind Preise aber nur in Ticks von 1 Cent erlaubt, jeder Fill kostet eine Gebühr, und andere Market Maker stehen schon zum selben Preis im Orderbuch. Was stimmt?</p>',
          '<p>The formula says: ask 1.37 cents above the mid-price. On the exchange, however, prices are only allowed in ticks of 1 cent, every fill costs a fee, and other market makers are already in the order book at the same price. Which statement is right?</p>'),
        options: [
          { value: 'ignores', label: L('Das Grundmodell kennt keins der drei: Abstände sind ganze Ticks, der Vorsprung zählt nach Gebühren, und ob du gefüllt wirst, hängt von deinem Platz in der Warteschlange ab', 'The basic model knows none of the three: distances are whole ticks, the edge counts after fees, and whether you are filled depends on your place in the queue') },
          { value: 'kappa', label: L('Gebühren und Warteschlange stecken schon in κ', 'Fees and the queue are already part of κ'), why: L('κ beschreibt, wie schnell die Fill-Rate mit dem Abstand fällt – nicht, was ein Fill kostet, und nicht, wer vor dir steht.', 'κ describes how fast the fill rate falls with the distance – not what a fill costs, nor who stands before you.') },
          { value: 'round', label: L('Ticks sind unwichtig: 1,37 rundet man einfach', 'Ticks do not matter: just round 1.37'), why: L('Bei Spreads von ein, zwei Ticks verändert das Runden Vorsprung und Fill-Rate stark.', 'With spreads of one or two ticks, rounding changes the edge and the fill rate a lot.') }
        ],
        answer: 'ignores',
        explain: L('<p>Bei sehr liquiden Aktien ist der Spread oft nur ein Tick breit. Dann entscheiden Warteschlange und Gebühren mehr als die Formel – auch dazu gibt es eigene Forschung.</p>',
          '<p>For very liquid shares the spread is often only one tick wide. Then the queue and the fees matter more than the formula – there is separate research on that too.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Risikoneutral mit Gebühr: Pro Fill verdienst du \(\delta - f\) mit der Gebühr \(f = ${tex(FEE5.f)}\) Cent; Fills kommen mit \(A e^{-\kappa\delta}\), \(\kappa = ${FEE5.k}\) pro Cent. Bei welchem Abstand \(\delta\) ist \((\delta - f)\,A e^{-\kappa\delta}\) am größten?</p>`,
          T`<p>Risk-neutral with a fee: each fill earns you \(\delta - f\) with the fee \(f = ${tex(FEE5.f)}\) cents; fills arrive with \(A e^{-\kappa\delta}\), \(\kappa = ${FEE5.k}\) cent⁻¹. At which distance \(\delta\) is \((\delta - f)\,A e^{-\kappa\delta}\) largest?</p>`),
        answer: FEE5_ANS,
        tol: EXACT,
        percentHint: false,
        unit: CENT,
        mistakes: [
          { value: 1 / FEE5.k, message: L('Das ist der beste Abstand ohne Gebühr. Die Gebühr schiebt ihn nach außen.', 'That is the best distance without a fee. The fee pushes it outwards.') },
          { value: round6(1 / FEE5.k - FEE5.f), message: L('Vorzeichen: Mit Gebühr musst du weiter weg quotieren, nicht näher.', 'Sign: with a fee you must quote further out, not closer in.') }
        ],
        explain: L(T`<p>Ableitung \(A e^{-\kappa\delta}\,\big(1 - \kappa(\delta - f)\big) = 0\), also \(\delta = f + 1/\kappa = ${tex(FEE5_ANS)}\) Cent: Die Gebühr schiebt den besten Abstand um genau \(f\) nach außen.</p>`,
          T`<p>The derivative \(A e^{-\kappa\delta}\,\big(1 - \kappa(\delta - f)\big) = 0\), so \(\delta = f + 1/\kappa = ${tex(FEE5_ANS)}\) cents: the fee pushes the best distance out by exactly \(f\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Deine Daten zeigen: Marktorders kommen in Schüben, die sich selbst verstärken. Welche Änderung behebt diese Lücke des Modells?</p>',
          '<p>Your data show that market orders arrive in bursts that reinforce themselves. Which change closes this gap in the model?</p>'),
        options: [
          { value: 'hawkes', label: L('Die Ankünfte als selbsterregenden Prozess modellieren (Hawkes, Prozesse 3)', 'Model the arrivals as a self-exciting process (Hawkes, Processes 3)') },
          { value: 'gamma', label: L('Ein größeres γ wählen', 'Choose a larger γ'), why: L('γ ändert, wie viel Risiko du tragen willst – nicht, wie der Markt Orders schickt. Das Modell bliebe falsch.', 'γ changes how much risk you want to carry – not how the market sends orders. The model would stay wrong.') },
          { value: 'grid', label: L('Die Simulation auf einem feineren Zeitgitter rechnen', 'Run the simulation on a finer time grid'), why: L('Ein feineres Gitter verkleinert den Diskretisierungsfehler, nicht den Modellfehler (Prozesse 8).', 'A finer grid reduces the discretisation error, not the model error (Processes 8).') }
        ],
        answer: 'hawkes',
        explain: L('<p>Ein Modellfehler verschwindet nur mit einem besseren Modell. Genau das tut die Forschung seit 2008: Inventargrenzen, adverse Selektion, Signale über künftige Kurse, selbsterregender Orderflow – immer mit der Grundidee dieses Levels: erwarteten Nutzen maximieren und Inventar als Risiko bewerten.</p>',
          '<p>A model error only disappears with a better model. That is exactly what research has done since 2008: inventory limits, adverse selection, signals about future prices, self-exciting order flow – always with the basic idea of this level: maximise expected utility and price inventory as a risk.</p>')
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Inputs of the reservation price with a clearly visible shift; prices stay below 100, so the absolute
  // tolerance PRICE accepts an answer rounded to three significant digits.
  const RES_CASES = [];
  [20, 40, 50, 80].forEach((s) => [-4, -3, -2, -1, 1, 2, 3, 4, 5].forEach((q) => [0.05, 0.1, 0.2, 0.5].forEach((g) => [0.5, 1, 2].forEach((sig) => [0.5, 1, 2, 4].forEach((tau) => {
    const shift = round6(q * g * sig * sig * tau);
    if (Math.abs(shift) >= 0.2 && Math.abs(shift) <= 4) RES_CASES.push({ s, q, g, sig, tau, shift });
  })))));
  const minutes = (x) => (x === 1 ? L('Minute', 'minute') : L('Minuten', 'minutes'));
  const resText = (c) => L(T`Mittelkurs \(s = ${c.s}\) €, Inventar \(q = ${c.q}\), Risikoaversion \(\gamma = ${tex(c.g)}\) pro €, \(\sigma = ${tex(c.sig)}\) € pro \(\sqrt{\text{Minute}}\), Restzeit \(T - t = ${tex(c.tau)}\) ${minutes(c.tau)}.`,
    T`Mid-price \(s = ${c.s}\) €, inventory \(q = ${c.q}\), risk aversion \(\gamma = ${tex(c.g)}\) per €, \(\sigma = ${tex(c.sig)}\) € per \(\sqrt{\text{minute}}\), time left \(T - t = ${tex(c.tau)}\) ${minutes(c.tau)}.`);
  const qTex = (q) => (q < 0 ? '(' + tex(q) + ')' : tex(q));

  // Difficulty 1: certainty equivalent or risk premium of a normal profit.
  function pCeNormal(rng) {
    const p = until(() => ({ m: rng.pick([40, 60, 80, 100, 150, 200]), sd: rng.pick([10, 20, 30, 40, 50]), g: rng.pick([0.01, 0.02, 0.05]), ce: rng.bernoulli(0.5) }),
      (c) => {
        const prem = (c.g / 2) * c.sd * c.sd;
        return prem >= 1 && prem <= 0.7 * c.m;
      }, { m: 100, sd: 20, g: 0.02, ce: true });
    const v = p.sd * p.sd;
    const prem = round6((p.g / 2) * v);
    const ce = round6(p.m - prem);
    const answer = p.ce ? ce : prem;
    const what = p.ce ? L('dein Sicherheitsäquivalent', 'your certainty equivalent') : L('die Risikoprämie, also Mittelwert minus Sicherheitsäquivalent', 'the risk premium, that is mean minus certainty equivalent');
    return {
      prompt: L(T`<p>Eine Position bringt einen normalverteilten Gewinn mit Mittelwert ${eur(p.m, 0)} und Standardabweichung ${eur(p.sd, 0)}. Dein Nutzen ist \(u(x) = -e^{-\gamma x}\) mit \(\gamma = ${tex(p.g)}\) pro €. Wie groß ist ${what}?</p>`,
        T`<p>A position brings a normally distributed profit with mean ${eur(p.m, 0)} and standard deviation ${eur(p.sd, 0)}. Your utility is \(u(x) = -e^{-\gamma x}\) with \(\gamma = ${tex(p.g)}\) per €. What is ${what}?</p>`),
      answer,
      percentHint: false,
      unit: '€',
      hints: [
        L(T`Für normalverteilte Gewinne gilt exakt \(\text{CE} = m - \tfrac{\gamma}{2}\,v\).`, T`For normally distributed profits, exactly \(\text{CE} = m - \tfrac{\gamma}{2}\,v\).`),
        L(T`\(v\) ist die Varianz, das Quadrat der Standardabweichung.`, T`\(v\) is the variance, the square of the standard deviation.`)
      ],
      solution: L(T`\(v = ${p.sd}^2 = ${v}\); Risikoprämie \(\tfrac{${tex(p.g)}}{2} \cdot ${v} = ${tex(prem)}\) €; Sicherheitsäquivalent \(${p.m} - ${tex(prem)} = ${tex(ce)}\) €.`,
        T`\(v = ${p.sd}^2 = ${v}\); risk premium \(\tfrac{${tex(p.g)}}{2} \cdot ${v} = ${tex(prem)}\) euros; certainty equivalent \(${p.m} - ${tex(prem)} = ${tex(ce)}\) euros.`),
      mistakes: distinct(answer, p.ce
        ? [
          { value: p.m - (p.g / 2) * p.sd, message: L('In die Regel gehört die Varianz, nicht die Standardabweichung.', 'The rule needs the variance, not the standard deviation.') },
          { value: p.m - p.g * v, message: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') },
          { value: p.m, message: L('Das ist der Mittelwert. Das Risiko kostet etwas.', 'That is the mean. The risk costs something.') }
        ]
        : [
          { value: p.g * v, message: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') },
          { value: (p.g / 2) * p.sd, message: L('In die Regel gehört die Varianz, nicht die Standardabweichung.', 'The rule needs the variance, not the standard deviation.') },
          { value: ce, message: L('Das ist das Sicherheitsäquivalent selbst, nicht die Prämie.', 'That is the certainty equivalent itself, not the premium.') }
        ])
    };
  }

  // Difficulty 1: the reservation price r = s − qγσ²(T − t).
  function pReservation(rng) {
    const c = rng.pick(RES_CASES);
    const answer = round6(c.s - c.shift);
    return {
      prompt: L(T`<p>${resText(c)} Wie groß ist dein Reservationspreis \(r\)?</p>`, T`<p>${resText(c)} What is your reservation price \(r\)?</p>`),
      answer,
      tol: PRICE,
      percentHint: false,
      unit: '€',
      hints: [L(T`\(r = s - q\,\gamma\,\sigma^2\,(T - t)\); achte auf das Vorzeichen von \(q\).`, T`\(r = s - q\,\gamma\,\sigma^2\,(T - t)\); watch the sign of \(q\).`)],
      solution: L(T`\(r = ${c.s} - ${qTex(c.q)} \cdot ${tex(c.g)} \cdot ${tex(c.sig * c.sig)} \cdot ${tex(c.tau)} = ${c.s}${plus(-c.shift)} = ${tex(answer)}\) €. ${c.q > 0 ? 'Long: r liegt unter s.' : 'Short: r liegt über s.'}`,
        T`\(r = ${c.s} - ${qTex(c.q)} \cdot ${tex(c.g)} \cdot ${tex(c.sig * c.sig)} \cdot ${tex(c.tau)} = ${c.s}${plus(-c.shift)} = ${tex(answer)}\) euros. ${c.q > 0 ? 'Long: r lies below s.' : 'Short: r lies above s.'}`),
      mistakes: distinctAbs(answer, [
        { value: c.s + c.shift, message: L('Vorzeichen: Long verschiebt r nach unten, short nach oben.', 'Sign: long shifts r down, short shifts it up.') },
        { value: c.s - c.q * c.g * c.sig * c.tau, message: L('σ steht im Quadrat.', 'σ is squared.') },
        { value: c.s - c.q * c.g * c.sig * c.sig, message: L('Die Restzeit T − t fehlt.', 'The time left T − t is missing.') }
      ], 0.15)
    };
  }

  // Difficulty 1: the best edge beyond the reservation prices, (1/γ) ln(1 + γ/κ).
  function pMarkup(rng) {
    const g = rng.pick([0.1, 0.2, 0.5, 1]);
    const k = rng.pick([0.25, 0.5, 1, 2]);
    const answer = markup(g, k);
    return {
      prompt: L(T`<p>Im Modell von Avellaneda und Stoikov liegt jede Quote den Abstand \(\delta^* = \tfrac1\gamma\ln\!\left(1 + \tfrac\gamma\kappa\right)\) jenseits deines Reservations-Bids bzw. -Asks. Wie groß ist \(\delta^*\) für \(\gamma = ${tex(g)}\) und \(\kappa = ${tex(k)}\) pro Cent?</p>`,
        T`<p>In the model of Avellaneda and Stoikov each quote lies the distance \(\delta^* = \tfrac1\gamma\ln\!\left(1 + \tfrac\gamma\kappa\right)\) beyond your reservation bid or ask. What is \(\delta^*\) for \(\gamma = ${tex(g)}\) and \(\kappa = ${tex(k)}\) cent⁻¹?</p>`),
      answer,
      percentHint: false,
      unit: CENT,
      hints: [L(T`Erst \(1 + \gamma/\kappa = ${tex(1 + g / k)}\), dann den Logarithmus, dann durch \(\gamma\) teilen.`, T`First \(1 + \gamma/\kappa = ${tex(1 + g / k)}\), then the logarithm, then divide by \(\gamma\).`)],
      solution: L(T`\(\delta^* = \tfrac{1}{${tex(g)}}\ln ${tex(1 + g / k)} \approx ${tex(answer, 4)}\) Cent – etwas weniger als der risikoneutrale Abstand \(1/\kappa = ${tex(1 / k)}\).`,
        T`\(\delta^* = \tfrac{1}{${tex(g)}}\ln ${tex(1 + g / k)} \approx ${tex(answer, 4)}\) cents – a little less than the risk-neutral distance \(1/\kappa = ${tex(1 / k)}\).`),
      mistakes: distinct(answer, [
        { value: 1 / k, message: L('Das ist der risikoneutrale Abstand 1/κ. Mit γ > 0 liegt δ* etwas näher.', 'That is the risk-neutral distance 1/κ. With γ > 0, δ* lies a little closer.') },
        { value: Math.log(1 + g / k), message: L('Noch durch γ teilen.', 'Still divide by γ.') },
        { value: Math.log(1 + k / g) / g, message: L('Im Logarithmus steht 1 + γ/κ, nicht 1 + κ/γ.', 'Inside the logarithm is 1 + γ/κ, not 1 + κ/γ.') }
      ])
    };
  }

  // Difficulty 1: what holding inventory costs, (γ/2) q²σ²(T − t).
  function pInventoryCost(rng) {
    const p = until(() => ({ q: rng.pick([2, 3, 4, 5, 6, 8, 10]), sig: rng.pick([0.5, 1, 2]), tau: rng.pick([1, 4, 9]), g: rng.pick([0.05, 0.1, 0.2]) }),
      (c) => {
        const x = riskCost(c.q, c.g, c.sig, c.tau);
        return x >= 0.5 && x <= 60;
      }, { q: 4, sig: 1, tau: 4, g: 0.1 });
    const v = round6(p.q * p.q * p.sig * p.sig * p.tau);
    const answer = round6(riskCost(p.q, p.g, p.sig, p.tau));
    return {
      prompt: L(T`<p>Du hältst \(q = ${p.q}\) Aktien noch \(T - t = ${p.tau}\) ${minutes(p.tau)}. Der Mittelkurs ist eine Brownsche Bewegung ohne Drift mit \(\sigma = ${tex(p.sig)}\) € pro \(\sqrt{\text{Minute}}\); deine Risikoaversion ist \(\gamma = ${tex(p.g)}\) pro €. Um wie viel liegt dein Sicherheitsäquivalent unter dem heutigen Wert \(q\,s\)?</p>`,
        T`<p>You hold \(q = ${p.q}\) shares for another \(T - t = ${p.tau}\) ${minutes(p.tau)}. The mid-price is a Brownian motion without drift with \(\sigma = ${tex(p.sig)}\) € per \(\sqrt{\text{minute}}\); your risk aversion is \(\gamma = ${tex(p.g)}\) per €. By how much does your certainty equivalent lie below today’s value \(q\,s\)?</p>`),
      answer,
      percentHint: false,
      unit: '€',
      hints: [
        L(T`Die Wertänderung ist normalverteilt mit Varianz \(q^2\sigma^2(T - t)\).`, T`The change in value is normal with variance \(q^2\sigma^2(T - t)\).`),
        L(T`Abzug \(\tfrac{\gamma}{2} \cdot \text{Varianz}\).`, T`Deduction \(\tfrac{\gamma}{2} \cdot \text{variance}\).`)
      ],
      solution: L(T`Varianz \(${p.q}^2 \cdot ${tex(p.sig * p.sig)} \cdot ${p.tau} = ${tex(v)}\) €², Abzug \(\tfrac{${tex(p.g)}}{2} \cdot ${tex(v)} = ${tex(answer)}\) €.`,
        T`Variance \(${p.q}^2 \cdot ${tex(p.sig * p.sig)} \cdot ${p.tau} = ${tex(v)}\) €², deduction \(\tfrac{${tex(p.g)}}{2} \cdot ${tex(v)} = ${tex(answer)}\) euros.`),
      mistakes: distinct(answer, [
        { value: p.g * v, message: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') },
        { value: (p.g / 2) * p.q * p.sig * p.sig * p.tau, message: L('Auch q steht im Quadrat: Var(q·X) = q²·Var(X).', 'q is squared too: Var(q·X) = q²·Var(X).') },
        { value: (p.g / 2) * p.q * p.sig * Math.sqrt(p.tau), message: L('Das rechnet mit der Standardabweichung. In den Abzug gehört die Varianz.', 'That uses the standard deviation. The deduction needs the variance.') }
      ])
    };
  }

  // Difficulty 2: reservation bid or ask, the indifference prices for buying or selling one share.
  // Only cases with γσ²(T − t) ≥ 0.25: then rᵇ and rᵃ lie at least 0.125 € from r and 0.25 € from each other,
  // so that neither r nor the other reservation price is accepted within the tolerance PRICE.
  const BIDASK_CASES = RES_CASES.filter((c) => c.g * c.sig * c.sig * c.tau >= 0.25 - 1e-9);
  function pBidAsk(rng) {
    const c = rng.pick(BIDASK_CASES);
    const buy = rng.bernoulli(0.5);
    const band = round6(c.g * c.sig * c.sig * c.tau);
    const rb = round6(resBid(c.s, c.q, c.g, c.sig, c.tau));
    const ra = round6(resAsk(c.s, c.q, c.g, c.sig, c.tau));
    const answer = buy ? rb : ra;
    const k = buy ? 2 * c.q + 1 : 2 * c.q - 1;
    return {
      prompt: L(T`<p>${resText(c)} Du hältst bis \(T\). ${buy ? 'Bis zu welchem Preis' : 'Ab welchem Preis'} würdest du gerade noch eine Aktie <strong>${buy ? 'kaufen' : 'verkaufen'}</strong> – wie groß ist dein Reservations-${buy ? 'Bid' : 'Ask'}?</p>`,
        T`<p>${resText(c)} You hold until \(T\). ${buy ? 'Up to which price' : 'Down to which price'} would you just still <strong>${buy ? 'buy' : 'sell'}</strong> one share – what is your reservation ${buy ? 'bid' : 'ask'}?</p>`),
      answer,
      tol: PRICE,
      percentHint: false,
      unit: '€',
      hints: [
        L(T`Risikoabzug \(D(q) = \tfrac\gamma2 q^2\sigma^2(T - t)\); der Preis gleicht \(D(${buy ? 'q+1' : 'q'}) - D(${buy ? 'q' : 'q-1'})\) aus.`, T`Risk deduction \(D(q) = \tfrac\gamma2 q^2\sigma^2(T - t)\); the price offsets \(D(${buy ? 'q+1' : 'q'}) - D(${buy ? 'q' : 'q-1'})\).`),
        buy ? T`\(r^b = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}\)` : T`\(r^a = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}\)`
      ],
      solution: L(T`\(\gamma\sigma^2(T - t) = ${tex(band)}\), also \(r^${buy ? 'b' : 'a'} = ${c.s} - ${br(k)} \cdot \tfrac{${tex(band)}}{2} = ${tex(answer)}\) €.`,
        T`\(\gamma\sigma^2(T - t) = ${tex(band)}\), so \(r^${buy ? 'b' : 'a'} = ${c.s} - ${br(k)} \cdot \tfrac{${tex(band)}}{2} = ${tex(answer)}\) euros.`),
      mistakes: distinctAbs(answer, [
        { value: c.s - c.shift, message: L('Das ist der Reservationspreis r, die Mitte zwischen Reservations-Bid und -Ask.', 'That is the reservation price r, the midpoint between reservation bid and ask.') },
        { value: buy ? ra : rb, message: buy ? L('Das ist der Reservations-Ask für einen Verkauf.', 'That is the reservation ask for a sale.') : L('Das ist der Reservations-Bid für einen Kauf.', 'That is the reservation bid for a purchase.') },
        { value: c.s - k * band, message: L('Der Faktor ½ fehlt: D(q) = (γ/2)q²σ²(T − t).', 'The factor ½ is missing: D(q) = (γ/2)q²σ²(T − t).') },
        { value: 2 * c.s - answer, message: L('Vorzeichen prüfen: Long liegen beide Preise unter s, short darüber.', 'Check the sign: long, both prices lie below s; short, above it.') }
      ], 0.12)
    };
  }

  // Difficulty 2: the optimal spread γσ²(T − t) + (2/γ) ln(1 + γ/κ).
  function pSpread(rng) {
    // The risk-neutral 2/κ in place of (2/γ) ln(1 + γ/κ) must not land within the tolerance.
    const p = until(() => ({ g: rng.pick([0.1, 0.2, 0.5]), sig: rng.pick([0.5, 1, 2]), tau: rng.pick([1, 2, 4]), k: rng.pick([0.5, 1, 2]) }),
      (c) => {
        const all = asSpread(c.g, c.sig, c.tau, c.k);
        return Math.abs(2 / c.k - 2 * markup(c.g, c.k)) > 0.02 * all;
      }, { g: 0.2, sig: 1, tau: 2, k: 1 });
    const { g, sig, tau, k } = p;
    const band = round6(g * sig * sig * tau);
    const two = 2 * markup(g, k);
    const answer = band + two;
    return {
      prompt: L(T`<p>Avellaneda–Stoikov: \(\gamma = ${tex(g)}\) pro Cent, \(\sigma = ${tex(sig)}\) Cent pro \(\sqrt{\text{Minute}}\), Restzeit \(T - t = ${tau}\) ${minutes(tau)}, Fill-Intensität \(A e^{-\kappa\delta}\) mit \(\kappa = ${tex(k)}\) pro Cent. Wie breit ist der optimale Spread \(\delta^a + \delta^b\)?</p>`,
        T`<p>Avellaneda–Stoikov: \(\gamma = ${tex(g)}\) cent⁻¹, \(\sigma = ${tex(sig)}\) cents per \(\sqrt{\text{minute}}\), time left \(T - t = ${tau}\) ${minutes(tau)}, fill intensity \(A e^{-\kappa\delta}\) with \(\kappa = ${tex(k)}\) cent⁻¹. How wide is the optimal spread \(\delta^a + \delta^b\)?</p>`),
      answer,
      percentHint: false,
      unit: CENT,
      hints: [L(T`\(\delta^a + \delta^b = \gamma\sigma^2(T - t) + \tfrac{2}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right)\).`, T`\(\delta^a + \delta^b = \gamma\sigma^2(T - t) + \tfrac{2}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right)\).`)],
      solution: L(T`Inventarterm \(${tex(g)} \cdot ${tex(sig * sig)} \cdot ${tau} = ${tex(band)}\), Fill-Term \(\tfrac{2}{${tex(g)}}\ln ${tex(1 + g / k)} \approx ${tex(two, 4)}\); zusammen \(\approx ${tex(answer, 4)}\) Cent.`,
        T`Inventory term \(${tex(g)} \cdot ${tex(sig * sig)} \cdot ${tau} = ${tex(band)}\), fill term \(\tfrac{2}{${tex(g)}}\ln ${tex(1 + g / k)} \approx ${tex(two, 4)}\); together \(\approx ${tex(answer, 4)}\) cents.`),
      mistakes: distinct(answer, [
        { value: two, message: L('Der Inventarterm γσ²(T − t) fehlt.', 'The inventory term γσ²(T − t) is missing.') },
        { value: band + 2 / k, message: L('Mit γ > 0 ist der zweite Term (2/γ)·ln(1 + γ/κ), nicht 2/κ.', 'With γ > 0 the second term is (2/γ)·ln(1 + γ/κ), not 2/κ.') },
        { value: band + two / 2, message: L('Der zweite Term zählt einmal pro Seite: 2·δ*.', 'The second term counts once per side: 2·δ*.') }
      ])
    };
  }

  // Difficulty 2: the exact certainty equivalent of a coin toss with exponential utility.
  function pCeFlip(rng) {
    const a = rng.pick([0, 20, 40]);
    const w = rng.pick([40, 60, 100]);
    const g = rng.pick([0.01, 0.02, 0.05]);
    const b = a + w;
    const answer = ceFlip(a, b, g);
    const m = (a + b) / 2;
    const eu = (Math.exp(-g * a) + Math.exp(-g * b)) / 2;
    return {
      prompt: L(T`<p>Ein Münzwurf zahlt ${eur(a, 0)} oder ${eur(b, 0)}, je mit Wahrscheinlichkeit ½. Dein Nutzen ist \(u(x) = -e^{-\gamma x}\) mit \(\gamma = ${tex(g)}\) pro €. Wie groß ist dein Sicherheitsäquivalent, exakt aus dem Nutzen?</p>`,
        T`<p>A coin toss pays ${eur(a, 0)} or ${eur(b, 0)}, each with probability ½. Your utility is \(u(x) = -e^{-\gamma x}\) with \(\gamma = ${tex(g)}\) per €. What is your certainty equivalent, exactly from the utility?</p>`),
      answer,
      percentHint: false,
      unit: '€',
      hints: [
        L(T`\(u(\text{CE}) = \tfrac12 u(${a}) + \tfrac12 u(${b})\), also \(e^{-\gamma\,\text{CE}} = \tfrac12\big(e^{-\gamma\cdot ${a}} + e^{-\gamma\cdot ${b}}\big)\).`, T`\(u(\text{CE}) = \tfrac12 u(${a}) + \tfrac12 u(${b})\), so \(e^{-\gamma\,\text{CE}} = \tfrac12\big(e^{-\gamma\cdot ${a}} + e^{-\gamma\cdot ${b}}\big)\).`),
        L(T`Logarithmieren und durch \(-\gamma\) teilen.`, T`Take logs and divide by \(-\gamma\).`)
      ],
      solution: L(T`\(\tfrac12\big(e^{-${tex(g * a)}} + e^{-${tex(g * b)}}\big) \approx ${tex(eu, 4)}\), also \(\text{CE} = -\tfrac{1}{${tex(g)}}\ln ${tex(eu, 4)} \approx ${tex(answer, 2)}\) € – unter dem Mittelwert ${eur(m, 0)}.`,
        T`\(\tfrac12\big(e^{-${tex(g * a)}} + e^{-${tex(g * b)}}\big) \approx ${tex(eu, 4)}\), so \(\text{CE} = -\tfrac{1}{${tex(g)}}\ln ${tex(eu, 4)} \approx ${tex(answer, 2)}\) euros – below the mean of ${eur(m, 0)}.`),
      mistakes: distinct(answer, [
        { value: m, message: L('Das ist der Mittelwert. Ein risikoaverser Mensch bewertet den Wurf niedriger.', 'That is the mean. A risk-averse person values the toss lower.') },
        { value: ceNormal(m, (w / 2) * (w / 2), g), message: L('Das ist die Regel Mittelwert − (γ/2)·Varianz. Sie gilt exakt nur für normalverteilte Gewinne; gefragt ist der exakte Wert.', 'That is the rule mean − (γ/2)·variance. It is exact only for normal profits; the question asks for the exact value.') },
        { value: -Math.log(2 * eu) / g, message: L('Der Faktor ½ vor der Summe fehlt.', 'The factor ½ in front of the sum is missing.') }
      ])
    };
  }

  // Difficulty 2: how an error in σ carries over into the shift of the quotes.
  function pSigmaError(rng) {
    const x = rng.pick([0.1, 0.2, 0.25, 0.3, 0.5]);
    const low = rng.bernoulli(0.5);
    const f = low ? 1 - x : 1 + x;
    const answer = round6(f * f);
    const pc = num(100 * x, 0) + L(' %', '%');
    return {
      prompt: L(T`<p>Dein Schätzwert \(\hat\sigma\) ist ${pc} zu ${low ? 'niedrig' : 'hoch'}. Um welchen Faktor weicht dann die Verschiebung \(q\gamma\sigma^2(T - t)\) deiner Quotes ab? Gib berechnete geteilt durch richtige Verschiebung an.</p>`,
        T`<p>Your estimate \(\hat\sigma\) is ${pc} too ${low ? 'low' : 'high'}. By what factor is the shift \(q\gamma\sigma^2(T - t)\) of your quotes then off? Give the computed shift divided by the correct one.</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\(\hat\sigma = ${tex(f)}\,\sigma\), und die Verschiebung enthält \(\sigma^2\).`, T`\(\hat\sigma = ${tex(f)}\,\sigma\), and the shift contains \(\sigma^2\).`)],
      solution: L(T`\(${tex(f)}^2 = ${tex(answer)}\): Die Verschiebung ist ${low ? 'um ' + num(100 * (1 - answer), 0) + ' % zu klein' : 'um ' + num(100 * (answer - 1), 0) + ' % zu groß'}. Weil \(\sigma\) im Quadrat steht, wirkt ein kleiner Fehler in \(\sigma\) ungefähr doppelt.`,
        T`\(${tex(f)}^2 = ${tex(answer)}\): the shift is ${low ? num(100 * (1 - answer), 0) + '% too small' : num(100 * (answer - 1), 0) + '% too large'}. Because \(\sigma\) is squared, a small error in \(\sigma\) roughly doubles.`),
      mistakes: distinct(answer, [
        { value: f, message: L('σ steht im Quadrat: Der Faktor ist (1 ± Fehler)².', 'σ is squared: the factor is (1 ± error)².') },
        { value: low ? 1 - 2 * x : 1 + 2 * x, message: L('Fast – aber genau gerechnet ist es das Quadrat, nicht das Doppelte des Fehlers.', 'Close – but exactly it is the square, not twice the error.') },
        { value: Math.abs(1 - answer), message: L('Gefragt ist der Faktor berechnet ÷ richtig, nicht die Abweichung.', 'The question asks for the factor computed ÷ correct, not the deviation.') }
      ])
    };
  }

  // Difficulty 3: how far from the mid-price the ask or the bid sits.
  function pQuoteDistance(rng) {
    const p = until(() => ({ q: rng.pick([-4, -3, -2, -1, 1, 2, 3, 4]), g: rng.pick([0.1, 0.2, 0.5]), sig: rng.pick([0.5, 1]), tau: rng.pick([1, 2, 4]), k: rng.pick([0.5, 1]), ask: rng.bernoulli(0.5) }),
      (c) => {
        const d = c.ask ? askDist(c.q, c.g, c.sig, c.tau, c.k) : bidDist(c.q, c.g, c.sig, c.tau, c.k);
        // Two slips that cancel – the risk-neutral 1/κ and the missing γσ²(T − t)/2 – must not land within the tolerance.
        const slip = 1 / c.k - markup(c.g, c.k) - (c.g * c.sig * c.sig * c.tau) / 2;
        // Nor may the distance happen to repeat a given number (0.498 next to γ = 0.5).
        return Math.abs(d) >= 0.1 && Math.abs(slip) > 0.02 * Math.abs(d) && ![c.g, c.sig, c.k].some((v) => SL.ui.isCorrect(v, { answer: d }));
      }, { q: 2, g: 0.2, sig: 1, tau: 4, k: 0.5, ask: true });
    const band = round6(p.g * p.sig * p.sig * p.tau);
    const star = markup(p.g, p.k);
    const answer = p.ask ? askDist(p.q, p.g, p.sig, p.tau, p.k) : bidDist(p.q, p.g, p.sig, p.tau, p.k);
    const k2 = p.ask ? 2 * p.q - 1 : 2 * p.q + 1;
    const side = p.ask ? L('über', 'above') : L('unter', 'below');
    const shift = round6(k2 * band / 2);
    return {
      prompt: L(T`<p>Avellaneda–Stoikov: Inventar \(q = ${p.q}\), \(\gamma = ${tex(p.g)}\) pro Cent, \(\sigma = ${tex(p.sig)}\) Cent pro \(\sqrt{\text{Minute}}\), Restzeit \(T - t = ${p.tau}\) ${minutes(p.tau)}, \(\kappa = ${tex(p.k)}\) pro Cent. Wie weit ${side} dem Mittelkurs \(s\) liegt dein ${p.ask ? 'Ask' : 'Bid'}, in Cent? (Negativ, falls er auf der anderen Seite von \(s\) liegt.)</p>`,
        T`<p>Avellaneda–Stoikov: inventory \(q = ${p.q}\), \(\gamma = ${tex(p.g)}\) cent⁻¹, \(\sigma = ${tex(p.sig)}\) cents per \(\sqrt{\text{minute}}\), time left \(T - t = ${p.tau}\) ${minutes(p.tau)}, \(\kappa = ${tex(p.k)}\) cent⁻¹. How far ${side} the mid-price \(s\) is your ${p.ask ? 'ask' : 'bid'}, in cents? (Negative if it lies on the other side of \(s\).)</p>`),
      answer,
      percentHint: false,
      unit: CENT,
      hints: [
        p.ask ? L(T`Ask \(= r^a + \delta^*\) mit \(r^a = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}\).`, T`Ask \(= r^a + \delta^*\) with \(r^a = s - (2q-1)\tfrac{\gamma\sigma^2(T-t)}{2}\).`)
          : L(T`Bid \(= r^b - \delta^*\) mit \(r^b = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}\).`, T`Bid \(= r^b - \delta^*\) with \(r^b = s - (2q+1)\tfrac{\gamma\sigma^2(T-t)}{2}\).`),
        T`\(\delta^* = \tfrac1\gamma\ln(1 + \gamma/\kappa)\)`
      ],
      solution: L(T`\(\gamma\sigma^2(T - t) = ${tex(band)}\), \(\delta^* = \tfrac{1}{${tex(p.g)}}\ln ${tex(1 + p.g / p.k)} \approx ${tex(star, 4)}\). ${p.ask ? T`\(r^a = s - ${br(k2)} \cdot ${tex(band / 2)} = s${plus(-shift)}\), Ask \(\approx s${plus(answer, 4)}\)` : T`\(r^b = s - ${br(k2)} \cdot ${tex(band / 2)} = s${plus(-shift)}\), Bid \(\approx s${plus(-answer, 4)}\)`} Cent.`,
        T`\(\gamma\sigma^2(T - t) = ${tex(band)}\), \(\delta^* = \tfrac{1}{${tex(p.g)}}\ln ${tex(1 + p.g / p.k)} \approx ${tex(star, 4)}\). ${p.ask ? T`\(r^a = s - ${br(k2)} \cdot ${tex(band / 2)} = s${plus(-shift)}\), ask \(\approx s${plus(answer, 4)}\)` : T`\(r^b = s - ${br(k2)} \cdot ${tex(band / 2)} = s${plus(-shift)}\), bid \(\approx s${plus(-answer, 4)}\)`} cents.`),
      mistakes: distinct(answer, [
        { value: band / 2 + star, message: L('Das ist der halbe Spread ohne die Verschiebung durch das Inventar.', 'That is half the spread without the shift caused by the inventory.') },
        { value: p.ask ? band / 2 + star + p.q * band : band / 2 + star - p.q * band, message: L('Vorzeichen: Long verschiebt beide Quotes nach unten, short nach oben.', 'Sign: long shifts both quotes down, short shifts them up.') },
        { value: p.ask ? star - p.q * band : star + p.q * band, message: L('Der halbe Inventarterm γσ²(T − t)/2 fehlt.', 'Half the inventory term, γσ²(T − t)/2, is missing.') }
      ])
    };
  }

  // Difficulty 3 (working backwards): from which inventory on does the ask drop below the mid-price?
  function pCrossing(rng) {
    const make = () => ({ g: rng.pick([0.2, 0.5, 1]), k: rng.pick([0.5, 1, 2]), sig: rng.pick([0.1, 0.2, 0.5]), tau: rng.pick([5, 10, 20]) });
    const solve = (c) => {
      const band = c.g * c.sig * c.sig * c.tau;
      const ratio = (band / 2 + markup(c.g, c.k)) / band;
      return { band, ratio, q: Math.floor(ratio) + 1 };
    };
    const p = until(make, (c) => {
      const s = solve(c);
      const frac = s.ratio - Math.floor(s.ratio);
      // Never the numbers of interview problem m8-i3 (γ = κ = 0.5, σ = 0.2, T − t = 10), whose answer would be given away.
      const interview = c.g === 0.5 && c.k === 0.5 && c.sig === 0.2 && c.tau === 10;
      return !interview && s.q >= 2 && s.q <= 15 && frac > 0.08 && frac < 0.92;
    }, { g: 0.5, k: 1, sig: 0.2, tau: 10 });
    const sol = solve(p);
    const answer = sol.q;
    const band = round6(sol.band);
    const star = markup(p.g, p.k);
    const half = band / 2 + star;
    const cand = [
      { value: answer - 1, message: L('Bei diesem Inventar liegt der Ask noch knapp über s. Gesucht ist das erste q darunter.', 'At this inventory the ask still lies just above s. The question asks for the first q below.') },
      { value: Math.floor(star / band) + 1, message: L('Der halbe Inventarterm γσ²(T − t)/2 gehört zum halben Spread dazu.', 'Half the inventory term, γσ²(T − t)/2, belongs to half the spread.') },
      { value: Math.floor((band / 2 + 1 / p.k) / band) + 1, message: L('Mit γ > 0 ist der Aufschlag (1/γ)·ln(1 + γ/κ), nicht 1/κ.', 'With γ > 0 the mark-up is (1/γ)·ln(1 + γ/κ), not 1/κ.') },
      { value: Math.floor((band + 2 * star) / band) + 1, message: L('Das rechnet mit dem ganzen Spread. Der Ask liegt nur einen halben Spread über r.', 'That uses the whole spread. The ask lies only half a spread above r.') }
    ];
    return {
      prompt: L(T`<p>Du quotierst nach Avellaneda und Stoikov, mit \(\gamma = ${tex(p.g)}\) und \(\kappa = ${tex(p.k)}\) pro Cent, \(\sigma = ${tex(p.sig)}\) Cent pro \(\sqrt{\text{Sekunde}}\) und \(T - t = ${p.tau}\) Sekunden. Dein Inventar wächst Stück für Stück von 0 an. Ab welchem Inventar \(q\) liegt dein Ask zum ersten Mal unter dem Mittelkurs?</p>`,
        T`<p>You quote following Avellaneda and Stoikov, with \(\gamma = ${tex(p.g)}\) and \(\kappa = ${tex(p.k)}\) cent⁻¹, \(\sigma = ${tex(p.sig)}\) cents per \(\sqrt{\text{second}}\) and \(T - t = ${p.tau}\) seconds. Your inventory grows one share at a time from 0. From which inventory \(q\) on does your ask lie below the mid-price for the first time?</p>`),
      answer,
      tol: EXACT,
      percentHint: false,
      hints: [
        L(T`Ask \(- s = -q\gamma\sigma^2(T - t) + \text{halber Spread}\).`, T`Ask \(- s = -q\gamma\sigma^2(T - t) + \text{half the spread}\).`),
        L(T`Halber Spread \(= \tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`, T`Half the spread \(= \tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`)
      ],
      solution: L(T`\(\gamma\sigma^2(T - t) = ${tex(band)}\), halber Spread \(${tex(band / 2)} + \tfrac{1}{${tex(p.g)}}\ln ${tex(1 + p.g / p.k)} \approx ${tex(half, 4)}\). Der Ask liegt unter \(s\), wenn \(${tex(band)}\,q > ${tex(half, 4)}\), also \(q > ${tex(sol.ratio, 2)}\): ab \(q = ${answer}\).`,
        T`\(\gamma\sigma^2(T - t) = ${tex(band)}\), half the spread \(${tex(band / 2)} + \tfrac{1}{${tex(p.g)}}\ln ${tex(1 + p.g / p.k)} \approx ${tex(half, 4)}\). The ask lies below \(s\) when \(${tex(band)}\,q > ${tex(half, 4)}\), that is \(q > ${tex(sol.ratio, 2)}\): from \(q = ${answer}\) on.`),
      mistakes: cand.filter((m, i) => m.value !== answer && m.value > 0 && cand.findIndex((o) => o.value === m.value) === i)
    };
  }

  // Difficulty 3 (choice): which strategy has the higher certainty equivalent?
  function pCeCompare(rng) {
    const p = until(() => {
      const ma = rng.pick([40, 50, 60, 70, 80]);
      return { ma, sa: rng.pick([10, 15, 20, 25]), mb: ma - rng.pick([2, 4, 6, 8, 10]), sb: rng.pick([4, 5, 6, 8]), g: rng.pick([0.02, 0.05, 0.1]) };
    }, (c) => Math.abs(ceNormal(c.mb, c.sb * c.sb, c.g) - ceNormal(c.ma, c.sa * c.sa, c.g)) >= 1, { ma: 60, sa: 20, mb: 54, sb: 5, g: 0.05 });
    const ca = round6(ceNormal(p.ma, p.sa * p.sa, p.g));
    const cb = round6(ceNormal(p.mb, p.sb * p.sb, p.g));
    const better = cb > ca ? 'B' : 'A';
    const nums = L(T`A: \(${p.ma} - \tfrac{${tex(p.g)}}{2} \cdot ${p.sa}^2 = ${tex(ca)}\); B: \(${p.mb} - \tfrac{${tex(p.g)}}{2} \cdot ${p.sb}^2 = ${tex(cb)}\).`,
      T`A: \(${p.ma} - \tfrac{${tex(p.g)}}{2} \cdot ${p.sa}^2 = ${tex(ca)}\); B: \(${p.mb} - \tfrac{${tex(p.g)}}{2} \cdot ${p.sb}^2 = ${tex(cb)}\).`);
    return {
      type: 'choice',
      prompt: L(`<p>Zwei Quotierstrategien mit normalverteilten Tagesgewinnen: A im Mittel ${eur(p.ma, 0)} mit Standardabweichung ${eur(p.sa, 0)}, B im Mittel ${eur(p.mb, 0)} mit Standardabweichung ${eur(p.sb, 0)}. Deine Risikoaversion ist γ = ${num(p.g, 2)} pro €. Welche Strategie wählst du nach dem Sicherheitsäquivalent?</p>`,
        `<p>Two quoting strategies with normally distributed daily profits: A with mean ${eur(p.ma, 0)} and standard deviation ${eur(p.sa, 0)}, B with mean ${eur(p.mb, 0)} and standard deviation ${eur(p.sb, 0)}. Your risk aversion is γ = ${num(p.g, 2)} per €. Which strategy do you choose by the certainty equivalent?</p>`),
      // Only the wrong options get a why.
      options: [
        { value: 'A', label: L('A – mehr Gewinn im Mittel', 'A – more profit on average'), why: better === 'A' ? undefined : L('Nachgerechnet: ', 'Worked out: ') + nums + L(' B hat das höhere Sicherheitsäquivalent.', ' B has the higher certainty equivalent.') },
        { value: 'B', label: L('B – weniger Schwankung', 'B – less fluctuation'), why: better === 'B' ? undefined : L('Nachgerechnet: ', 'Worked out: ') + nums + L(' A hat das höhere Sicherheitsäquivalent.', ' A has the higher certainty equivalent.') },
        { value: 'same', label: L('Beide sind gleich gut', 'Both are equally good'), why: L('Die Sicherheitsäquivalente unterscheiden sich: ', 'The certainty equivalents differ: ') + nums }
      ].map((o) => (o.why ? o : { value: o.value, label: o.label })),
      answer: better,
      hints: [L(T`Für jede Strategie \(\text{CE} = m - \tfrac{\gamma}{2}\,\sigma^2\) ausrechnen und vergleichen.`, T`Work out \(\text{CE} = m - \tfrac{\gamma}{2}\,\sigma^2\) for each strategy and compare.`)],
      solution: nums + ' ' + (better === 'B'
        ? L('B hat das höhere Sicherheitsäquivalent: Die kleinere Schwankung wiegt den kleineren Mittelwert auf.', 'B has the higher certainty equivalent: the smaller fluctuation outweighs the smaller mean.')
        : L('A hat das höhere Sicherheitsäquivalent: Der höhere Mittelwert wiegt die größere Schwankung auf.', 'A has the higher certainty equivalent: the higher mean outweighs the larger fluctuation.'))
    };
  }

  // Difficulty 3: the edge per fill after fees and informed traders, measured against the mid-price shortly after.
  function pNetEdge(rng) {
    // Always a fee (a fee of 0 would leave the step empty); the answer must not repeat a given number.
    const p = until(() => ({ h: rng.pick([1, 1.5, 2, 2.5, 3]), f: rng.pick([0.1, 0.2, 0.3, 0.5]), pi: rng.pick([0.1, 0.2, 0.25, 0.3]), j: rng.pick([2, 4, 5, 6]) }),
      (c) => Math.abs(c.h - c.f - c.pi * c.j) >= 0.1 && ![c.h, c.f, c.pi].some((v) => SL.ui.isCorrect(v, { answer: round6(c.h - c.f - c.pi * c.j) })),
      { h: 2, f: 0.3, pi: 0.2, j: 4 });
    const loss = round6(p.pi * p.j);
    const answer = round6(p.h - p.f - loss);
    const ask = p.h === 1 ? L('1 Cent', '1 cent') : cents(p.h, 1);
    return {
      prompt: L(`<p>Dein Ask liegt ${ask} über dem Mittelkurs; jeder Fill kostet eine Gebühr von ${cents(p.f, 1)}. ${num(100 * p.pi, 0)} % der Käufer sind informiert: Nach ihrem Kauf steigt der Mittelkurs um ${cents(p.j, 0)}, nach den übrigen bleibt er im Mittel gleich. Was verdienst du im Mittel pro Fill, gemessen am Mittelkurs kurz danach? (Ein Verlust ist negativ.)</p>`,
        `<p>Your ask lies ${ask} above the mid-price; each fill costs a fee of ${cents(p.f, 1)}. ${num(100 * p.pi, 0)}% of the buyers are informed: after their purchase the mid-price rises by ${cents(p.j, 0)}, after the others it stays the same on average. What do you earn on average per fill, measured against the mid-price shortly afterwards? (A loss is negative.)</p>`),
      answer,
      percentHint: false,
      unit: CENT,
      hints: [L('Mittlerer Anstieg nach einem Fill: Anteil der Informierten mal Anstieg.', 'Mean rise after a fill: share of informed buyers times the rise.')],
      solution: L(T`\(${tex(p.h)} - ${tex(p.f)} - ${tex(p.pi)} \cdot ${p.j} = ${tex(answer)}\) Cent pro Fill.`, T`\(${tex(p.h)} - ${tex(p.f)} - ${tex(p.pi)} \cdot ${p.j} = ${tex(answer)}\) cents per fill.`),
      mistakes: distinct(answer, [
        { value: p.h - p.f, message: L('Die informierten Käufer fehlen.', 'The informed buyers are missing.') },
        { value: p.h - loss, message: L('Die Gebühr fehlt.', 'The fee is missing.') },
        { value: p.h - p.f - p.j, message: L('Nur ein Teil der Käufer ist informiert: Der mittlere Anstieg ist Anteil mal Anstieg.', 'Only some buyers are informed: the mean rise is share times rise.') }
      ])
    };
  }

  SL.registerPractice(AREA, 8, [
    { difficulty: 1, gen: pCeNormal },
    { difficulty: 1, gen: pReservation },
    { difficulty: 1, gen: pMarkup },
    { difficulty: 1, gen: pInventoryCost },
    { difficulty: 2, gen: pBidAsk },
    { difficulty: 2, gen: pSpread },
    { difficulty: 2, gen: pCeFlip },
    { difficulty: 2, gen: pSigmaError },
    { difficulty: 3, gen: pQuoteDistance },
    { difficulty: 3, gen: pCrossing },
    { difficulty: 3, gen: pCeCompare },
    { difficulty: 3, gen: pNetEdge }
  ]);

  // ---------- Market-making link: the end of the thread ----------

  // The situation of the link: q = 3, distances in cents.
  const MM = { q: 3, g: 0.1, sig: 1, tau: 4, k: 0.5 };
  const MM_SHIFT = round6(MM.q * MM.g * MM.sig * MM.sig * MM.tau);
  const MM_BAND = round6(MM.g * MM.sig * MM.sig * MM.tau);
  const MM_TWO = 2 * markup(MM.g, MM.k);
  const MM_SPREAD = asSpread(MM.g, MM.sig, MM.tau, MM.k);
  const MM_ASK = askDist(MM.q, MM.g, MM.sig, MM.tau, MM.k);
  const MM_BID = bidDist(MM.q, MM.g, MM.sig, MM.tau, MM.k);

  // Direct application: the reservation price after a few fills.
  function bridgeReservation(rng) {
    const c = rng.pick(RES_CASES);
    const answer = round6(c.s - c.shift);
    const story = c.q > 0
      ? L(`Du hast ${c.q} ${c.q === 1 ? 'Aktie' : 'Aktien'} gekauft und noch nicht weiterverkauft.`, `You have bought ${c.q} ${c.q === 1 ? 'share' : 'shares'} and not yet sold ${c.q === 1 ? 'it' : 'them'} on.`)
      : L(`Du hast ${-c.q} ${c.q === -1 ? 'Aktie' : 'Aktien'} leerverkauft (short).`, `You have sold ${-c.q} ${c.q === -1 ? 'share' : 'shares'} short.`);
    return {
      prompt: L(T`<p>${story} ${resText(c)} Um welchen Preis legst du Bid und Ask im Modell von Avellaneda und Stoikov – wie groß ist dein Reservationspreis \(r\)?</p>`,
        T`<p>${story} ${resText(c)} Around which price do you place bid and ask in the model of Avellaneda and Stoikov – what is your reservation price \(r\)?</p>`),
      answer,
      tol: PRICE,
      percentHint: false,
      unit: '€',
      hints: [
        L(T`\(r = s - q\gamma\sigma^2(T - t)\).`, T`\(r = s - q\gamma\sigma^2(T - t)\).`),
        L(T`Achte auf das Vorzeichen von \(q\) und darauf, \(\sigma\) zu quadrieren.`, T`Watch the sign of \(q\) and remember to square \(\sigma\).`)
      ],
      solution: L(T`\(${qTex(c.q)} \cdot ${tex(c.g)} \cdot ${tex(c.sig * c.sig)} \cdot ${tex(c.tau)} = ${tex(c.shift)}\), also \(r = ${c.s} - ${qTex(c.shift)} = ${tex(answer)}\) €. ${c.q > 0 ? 'Long: Deine Quotes rutschen nach unten.' : 'Short: Deine Quotes rutschen nach oben.'}`,
        T`\(${qTex(c.q)} \cdot ${tex(c.g)} \cdot ${tex(c.sig * c.sig)} \cdot ${tex(c.tau)} = ${tex(c.shift)}\), so \(r = ${c.s} - ${qTex(c.shift)} = ${tex(answer)}\) euros. ${c.q > 0 ? 'Long: your quotes slide down.' : 'Short: your quotes slide up.'}`),
      mistakes: distinctAbs(answer, [
        { value: c.s + c.shift, message: L('Falsches Vorzeichen: Mit positivem Inventar liegt r unter dem Mittelkurs, mit negativem darüber.', 'Wrong sign: with positive inventory r lies below the mid-price, with negative inventory above it.') },
        { value: c.s - c.q * c.g * c.sig * c.tau, message: L('σ muss quadriert werden: σ²(T − t) ist die Varianz bis zum Horizont.', 'σ must be squared: σ²(T − t) is the variance up to the horizon.') },
        { value: c.s - c.q * c.g * c.sig * c.sig, message: L('Die Restzeit T − t fehlt.', 'The time left T − t is missing.') }
      ], 0.15)
    };
  }

  // Two steps: where exactly does the ask (or the bid) go?
  function bridgeQuote(rng) {
    const p = until(() => ({ q: rng.pick([-3, -2, -1, 1, 2, 3]), g: rng.pick([0.1, 0.2]), sig: rng.pick([0.5, 1]), tau: rng.pick([2, 4]), k: rng.pick([0.5, 1]), ask: rng.bernoulli(0.5) }),
      (c) => {
        const d = c.ask ? askDist(c.q, c.g, c.sig, c.tau, c.k) : bidDist(c.q, c.g, c.sig, c.tau, c.k);
        // The risk-neutral 1/κ with the shift must not land within the tolerance (two slips that cancel).
        const slip = 1 / c.k - markup(c.g, c.k) - (c.g * c.sig * c.sig * c.tau) / 2;
        return Math.abs(d) >= 0.1 && Math.abs(slip) > 0.02 * Math.abs(d);
      }, { q: 3, g: 0.1, sig: 1, tau: 4, k: 0.5, ask: true });
    const band = round6(p.g * p.sig * p.sig * p.tau);
    const star = markup(p.g, p.k);
    const answer = p.ask ? askDist(p.q, p.g, p.sig, p.tau, p.k) : bidDist(p.q, p.g, p.sig, p.tau, p.k);
    const shift = round6(p.q * band);
    return {
      prompt: L(T`<p>Du bist Market Maker mit Inventar \(q = ${p.q}\). \(\gamma = ${tex(p.g)}\) pro Cent, \(\sigma = ${tex(p.sig)}\) Cent pro \(\sqrt{\text{Minute}}\), \(T - t = ${p.tau}\) Minuten, Fills mit \(A e^{-\kappa\delta}\), \(\kappa = ${tex(p.k)}\) pro Cent. Du quotierst symmetrisch um \(r\) mit dem optimalen Spread. Wie weit ${p.ask ? 'über' : 'unter'} dem Mittelkurs liegt dein ${p.ask ? 'Ask' : 'Bid'}, in Cent? (Negativ, falls auf der anderen Seite.)</p>`,
        T`<p>You are a market maker with inventory \(q = ${p.q}\). \(\gamma = ${tex(p.g)}\) cent⁻¹, \(\sigma = ${tex(p.sig)}\) cents per \(\sqrt{\text{minute}}\), \(T - t = ${p.tau}\) minutes, fills with \(A e^{-\kappa\delta}\), \(\kappa = ${tex(p.k)}\) cent⁻¹. You quote symmetrically around \(r\) with the optimal spread. How far ${p.ask ? 'above' : 'below'} the mid-price is your ${p.ask ? 'ask' : 'bid'}, in cents? (Negative if on the other side.)</p>`),
      answer,
      percentHint: false,
      unit: CENT,
      hints: [
        L(T`\(r - s = -q\gamma\sigma^2(T - t)\); halber Spread \(\tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`, T`\(r - s = -q\gamma\sigma^2(T - t)\); half the spread \(\tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`)
      ],
      solution: L(T`\(r = s${plus(-shift)}\); halber Spread \(${tex(band / 2)} + ${tex(star, 4)} \approx ${tex(band / 2 + star, 4)}\). ${p.ask ? 'Ask' : 'Bid'} \(\approx s${plus(p.ask ? answer : -answer, 4)}\) Cent.`,
        T`\(r = s${plus(-shift)}\); half the spread \(${tex(band / 2)} + ${tex(star, 4)} \approx ${tex(band / 2 + star, 4)}\). ${p.ask ? 'Ask' : 'Bid'} \(\approx s${plus(p.ask ? answer : -answer, 4)}\) cents.`),
      mistakes: distinct(answer, [
        { value: band / 2 + star, message: L('Das ist der halbe Spread um s – das Inventar verschiebt die Mitte nach r.', 'That is half the spread around s – the inventory moves the centre to r.') },
        { value: p.ask ? band / 2 + star + shift : band / 2 + star - shift, message: L('Falsche Richtung: Long rücken beide Quotes nach unten, short nach oben.', 'Wrong direction: long, both quotes move down; short, up.') },
        { value: p.ask ? 1 / p.k - shift : 1 / p.k + shift, message: L('Mit Risikoaversion ist der halbe Spread γσ²(T − t)/2 + (1/γ)·ln(1 + γ/κ), nicht 1/κ.', 'With risk aversion half the spread is γσ²(T − t)/2 + (1/γ)·ln(1 + γ/κ), not 1/κ.') }
      ])
    };
  }

  // Small decision: which pair of quotes do you post?
  function bridgeDecision(rng) {
    const p = until(() => ({ q: rng.pick([-3, -2, 2, 3, 4]), g: rng.pick([0.1, 0.2]), sig: rng.pick([0.5, 1]), tau: rng.pick([2, 4]), k: rng.pick([0.5, 1]) }),
      (c) => {
        const band = c.g * c.sig * c.sig * c.tau;
        return Math.abs(c.q * band) >= 0.3 && Math.abs(band / 2 + markup(c.g, c.k) - 1 / c.k) >= 0.1;
      }, { q: 3, g: 0.1, sig: 1, tau: 4, k: 0.5 });
    const band = round6(p.g * p.sig * p.sig * p.tau);
    const half = band / 2 + markup(p.g, p.k);
    const shift = round6(p.q * band);
    const pair = (lo, hi) => L(T`Bid \(s${plus(lo, 2)}\), Ask \(s${plus(hi, 2)}\) Cent`, T`bid \(s${plus(lo, 2)}\), ask \(s${plus(hi, 2)}\) cents`);
    return {
      type: 'choice',
      prompt: L(T`<p>Avellaneda–Stoikov mit Inventar \(q = ${p.q}\): \(\gamma = ${tex(p.g)}\) pro Cent, \(\sigma = ${tex(p.sig)}\) Cent pro \(\sqrt{\text{Minute}}\), \(T - t = ${p.tau}\) Minuten, \(\kappa = ${tex(p.k)}\) pro Cent. Welche Quotes stellst du, relativ zum Mittelkurs \(s\)?</p>`,
        T`<p>Avellaneda–Stoikov with inventory \(q = ${p.q}\): \(\gamma = ${tex(p.g)}\) cent⁻¹, \(\sigma = ${tex(p.sig)}\) cents per \(\sqrt{\text{minute}}\), \(T - t = ${p.tau}\) minutes, \(\kappa = ${tex(p.k)}\) cent⁻¹. Which quotes do you post, relative to the mid-price \(s\)?</p>`),
      // Shuffled, so that the right pair is not always in the same place.
      options: rng.shuffle([
        { value: 'mid', label: pair(-half, half), why: L('Das ist der optimale Spread, aber symmetrisch um s – das Inventar fehlt.', 'That is the optimal spread, but symmetric around s – the inventory is missing.') },
        { value: 'r', label: pair(-shift - half, -shift + half) },
        { value: 'neutral', label: pair(-shift - 1 / p.k, -shift + 1 / p.k), why: L('Richtig verschoben, aber mit dem risikoneutralen halben Spread 1/κ.', 'Shifted correctly, but with the risk-neutral half-spread 1/κ.') }
      ]),
      answer: 'r',
      hints: [
        L(T`Mitte \(r = s - q\gamma\sigma^2(T - t)\).`, T`Centre \(r = s - q\gamma\sigma^2(T - t)\).`),
        L(T`Halber Spread \(\tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`, T`Half the spread \(\tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln(1 + \gamma/\kappa)\).`)
      ],
      solution: L(T`\(r = s${plus(-shift)}\) Cent, halber Spread \(\approx ${tex(half, 3)}\) Cent: Bid \(\approx s${plus(-shift - half, 2)}\), Ask \(\approx s${plus(-shift + half, 2)}\) Cent. ${p.q > 0 ? 'Long: Beide Quotes rücken nach unten, du verkaufst leichter.' : 'Short: Beide Quotes rücken nach oben, du kaufst leichter zurück.'}`,
        T`\(r = s${plus(-shift)}\) cents, half the spread \(\approx ${tex(half, 3)}\) cents: bid \(\approx s${plus(-shift - half, 2)}\), ask \(\approx s${plus(-shift + half, 2)}\) cents. ${p.q > 0 ? 'Long: both quotes move down, you sell more easily.' : 'Short: both quotes move up, you buy back more easily.'}`)
    };
  }

  SL.registerBridge(AREA, 8, {
    title: L('Wie breit und wie schief quotieren?', 'How wide and how skewed to quote?'),
    summary: L('Bid und Ask liegen symmetrisch um den Reservationspreis, gegen dein Inventar verschoben, und so weit auseinander, wie Kursrisiko und Fill-Intensität es verlangen – jetzt hergeleitet.',
      'Bid and ask sit symmetrically around the reservation price, shifted against your inventory, and as far apart as price risk and fill intensity demand – now derived.'),
    situation: L(T`<p>Du hast gerade 3 Aktien gekauft, \(q = 3\). Der Mittelkurs schwankt mit \(\sigma = 1\) Cent pro \(\sqrt{\text{Minute}}\), dein Horizont endet in 4 Minuten. Fills kommen mit \(A e^{-\kappa\delta}\), \(\kappa = ${tex(MM.k)}\) pro Cent; deine Risikoaversion ist \(\gamma = ${tex(MM.g)}\) pro Cent. Wie breit quotierst du, und wohin?</p>`,
      T`<p>You have just bought 3 shares, \(q = 3\). The mid-price moves with \(\sigma = 1\) cent per \(\sqrt{\text{minute}}\), and your horizon ends in 4 minutes. Fills arrive with \(A e^{-\kappa\delta}\), \(\kappa = ${tex(MM.k)}\) cent⁻¹; your risk aversion is \(\gamma = ${tex(MM.g)}\) cent⁻¹. How wide do you quote, and where?</p>`),
    contributes: L(T`<p>Das Level leitet beides her. Inventar bis \(T\) zu halten kostet \(\tfrac{\gamma}{2}q^2\sigma^2(T - t)\) an Sicherheitsäquivalent; daraus folgt \(r = s - q\gamma\sigma^2(T - t) = s - ${tex(MM_SHIFT)}\) Cent. Der Spread ist \[${tex(MM_BAND)} + \tfrac{2}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right) \approx ${tex(MM_BAND)} + ${tex(MM_TWO, 2)} = ${tex(MM_SPREAD, 2)} \text{ Cent},\] symmetrisch um \(r\): Bid \(s - ${tex(MM_BID, 2)}\), Ask \(s + ${tex(MM_ASK, 2)}\).</p>`,
      T`<p>The level derives both. Holding inventory until \(T\) costs \(\tfrac{\gamma}{2}q^2\sigma^2(T - t)\) of certainty equivalent; from that follows \(r = s - q\gamma\sigma^2(T - t) = s - ${tex(MM_SHIFT)}\) cents. The spread is \[${tex(MM_BAND)} + \tfrac{2}{\gamma}\ln\!\left(1 + \tfrac{\gamma}{\kappa}\right) \approx ${tex(MM_BAND)} + ${tex(MM_TWO, 2)} = ${tex(MM_SPREAD, 2)} \text{ cents},\] symmetric around \(r\): bid \(s - ${tex(MM_BID, 2)}\), ask \(s + ${tex(MM_ASK, 2)}\).</p>`),
    later: L(T`<p>Hier endet der Faden. Rückblick: \(e^{-\kappa\delta}\) (Werkzeuge 1), \(1/\kappa\) (Werkzeuge 4), Poisson-Fills (Prozesse 1–3), Inventar als Irrfahrt (Prozesse 6), \(\sigma\sqrt t\) (Prozesse 7), \(\kappa\) und \(\sigma\) geschätzt (Märkte 1, 4), \(E[e^{aW}]\) (Märkte 5). Was das Modell weglässt – informierte Händler, gebündelte Orders, Ticks, Gebühren –, ist der Anfang der Forschung.</p>`,
      T`<p>The thread ends here. Looking back: \(e^{-\kappa\delta}\) (Toolkit 1), \(1/\kappa\) (Toolkit 4), Poisson fills (Processes 1–3), inventory as a random walk (Processes 6), \(\sigma\sqrt t\) (Processes 7), \(\kappa\) and \(\sigma\) estimated (Markets 1, 4), \(E[e^{aW}]\) (Markets 5). What the model leaves out – informed traders, clustered orders, ticks, fees – is where research begins.</p>`),
    tasks: [bridgeReservation, bridgeQuote, bridgeDecision]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // Problem 1: the most you would pay for a normal bet.
  const I1 = { m: 100, sd: 50, g: 0.02, top: 200 };
  const I1_V = I1.sd * I1.sd;
  const I1_ANS = round6(ceNormal(I1.m, I1_V, I1.g));
  const I1_TWO = round6(ceNormal(2 * I1.m, 2 * I1_V, I1.g));
  const I1_HALF = round6(ceNormal(I1.m / 2, I1_V / 4, I1.g));
  const I1_FLIP = ceFlip(0, I1.top, I1.g);
  const I1_FLIP_MV = round6(ceNormal(I1.top / 2, (I1.top / 2) * (I1.top / 2), I1.g));

  // Problem 2: the sixth share – the reservation bid by indifference.
  const I2 = { s: 50, sig: 0.2, tau: 25, g: 0.2, q: 5 };
  const I2_UNIT = round6(I2.g / 2 * I2.sig * I2.sig * I2.tau);
  const I2_ANS = round6(resBid(I2.s, I2.q, I2.g, I2.sig, I2.tau));
  const I2_ASK = round6(resAsk(I2.s, I2.q, I2.g, I2.sig, I2.tau));
  const I2_R = round6(resPrice(I2.s, I2.q, I2.g, I2.sig, I2.tau));
  const I2_BAND = round6(I2.g * I2.sig * I2.sig * I2.tau);
  const I2_SHORT_BID = round6(resBid(I2.s, -I2.q, I2.g, I2.sig, I2.tau));
  const I2_SHORT_ASK = round6(resAsk(I2.s, -I2.q, I2.g, I2.sig, I2.tau));

  // Problem 3: from which inventory on does the ask drop below the mid-price?
  const I3 = { g: 0.5, k: 0.5, sig: 0.2, tau: 10, tauShort: 1 };
  const I3_BAND = round6(I3.g * I3.sig * I3.sig * I3.tau);
  const I3_STAR = markup(I3.g, I3.k);
  const I3_HALF = I3_BAND / 2 + I3_STAR;
  const I3_RATIO = I3_HALF / I3_BAND;
  const I3_ANS = Math.floor(I3_RATIO) + 1;
  const I3_AT = (q) => I3_HALF - q * I3_BAND;
  const I3_SHORT_BAND = round6(I3.g * I3.sig * I3.sig * I3.tauShort);
  const I3_SHORT = Math.floor((I3_SHORT_BAND / 2 + I3_STAR) / I3_SHORT_BAND) + 1;

  SL.registerInterview(AREA, 8, [
    {
      id: 'm8-i1',
      title: L('Was ist dir die Wette wert?', 'What is the bet worth to you?'),
      difficulty: 1,
      tags: ['expectation', 'variance', 'distribution'],
      prompt: L(T`<p>Ein Händler bietet dir eine Wette an, deren Auszahlung normalverteilt ist: Mittelwert ${eur(I1.m, 0)}, Standardabweichung ${eur(I1.sd, 0)}. Du bewertest Geld mit dem Nutzen \(u(x) = -e^{-\gamma x}\), \(\gamma = ${tex(I1.g)}\) pro €. Wie viel zahlst du höchstens für die Wette?</p>`,
        T`<p>A trader offers you a bet whose payoff is normally distributed: mean ${eur(I1.m, 0)}, standard deviation ${eur(I1.sd, 0)}. You value money with the utility \(u(x) = -e^{-\gamma x}\), \(\gamma = ${tex(I1.g)}\) per €. What is the most you pay for the bet?</p>`),
      answer: I1_ANS,
      tol: EXACT,
      percentHint: false,
      unit: '€',
      mistakes: [
        { value: round6(I1.m - (I1.g / 2) * I1.sd), message: L('In die Formel gehört die Varianz, nicht die Standardabweichung.', 'The formula needs the variance, not the standard deviation.') },
        { value: round6(I1.m - I1.g * I1_V), message: L('Der Faktor ½ fehlt: CE = m − (γ/2)·v.', 'The factor ½ is missing: CE = m − (γ/2)·v.') },
        { value: I1.m, message: L('Das ist der Erwartungswert. Mit γ > 0 kostet das Risiko etwas.', 'That is the expected value. With γ > 0 the risk costs something.') }
      ],
      hints: [
        L('Der Höchstpreis ist der sichere Betrag, der dir genauso viel wert ist wie die Wette.', 'The most you pay is the sure amount that is worth exactly as much to you as the bet.'),
        L(T`Für \(X \sim N(m, v)\) gilt \(E[e^{-\gamma X}] = e^{-\gamma m + \gamma^2 v/2}\).`, T`For \(X \sim N(m, v)\), \(E[e^{-\gamma X}] = e^{-\gamma m + \gamma^2 v/2}\).`)
      ],
      steps: [
        L(T`Höchstpreis = Sicherheitsäquivalent CE mit \(u(\text{CE}) = E[u(X)]\).`, T`Most you pay = certainty equivalent CE with \(u(\text{CE}) = E[u(X)]\).`),
        L(T`Für normales \(X\): \(E[e^{-\gamma X}] = e^{-\gamma(m - \gamma v/2)}\), also \(\text{CE} = m - \tfrac{\gamma}{2}v\).`, T`For normal \(X\): \(E[e^{-\gamma X}] = e^{-\gamma(m - \gamma v/2)}\), so \(\text{CE} = m - \tfrac{\gamma}{2}v\).`),
        L(T`\(v = ${I1_V}\), Abzug \(\tfrac{${tex(I1.g)}}{2} \cdot ${I1_V} = ${tex(I1.m - I1_ANS)}\), CE \(= ${tex(I1_ANS)}\) €.`, T`\(v = ${I1_V}\), deduction \(\tfrac{${tex(I1.g)}}{2} \cdot ${I1_V} = ${tex(I1.m - I1_ANS)}\), CE \(= ${tex(I1_ANS)}\) euros.`)
      ],
      solution: L(T`<p>Du zahlst höchstens den sicheren Betrag, der dir genauso viel Nutzen bringt wie die Wette: das Sicherheitsäquivalent. Für normalverteiltes \(X\) mit Mittelwert \(m\) und Varianz \(v\) ist \(E[e^{-\gamma X}] = e^{-\gamma m + \gamma^2 v/2} = e^{-\gamma(m - \gamma v/2)}\), also \(E[u(X)] = u(m - \tfrac{\gamma}{2}v)\) und \[\text{CE} = m - \tfrac{\gamma}{2}v = ${I1.m} - \tfrac{${tex(I1.g)}}{2} \cdot ${I1_V} = ${tex(I1_ANS)} \text{ €}.\] Das Risiko kostet dich ${eur(I1.m - I1_ANS, 0)}. Dein übriges Vermögen \(w\) spielt dabei keine Rolle: Bei exponentiellem Nutzen kürzt sich der Faktor \(e^{-\gamma w}\) heraus, so dass Höchstpreis und Sicherheitsäquivalent übereinstimmen.</p>`,
        T`<p>You pay at most the sure amount that gives you as much utility as the bet: the certainty equivalent. For normally distributed \(X\) with mean \(m\) and variance \(v\), \(E[e^{-\gamma X}] = e^{-\gamma m + \gamma^2 v/2} = e^{-\gamma(m - \gamma v/2)}\), so \(E[u(X)] = u(m - \tfrac{\gamma}{2}v)\) and \[\text{CE} = m - \tfrac{\gamma}{2}v = ${I1.m} - \tfrac{${tex(I1.g)}}{2} \cdot ${I1_V} = ${tex(I1_ANS)} \text{ euros}.\] The risk costs you ${eur(I1.m - I1_ANS, 0)}. The rest of your wealth \(w\) plays no part: with exponential utility the factor \(e^{-\gamma w}\) cancels, so the most you pay and the certainty equivalent coincide.</p>`),
      followUps: [
        {
          q: L('Du darfst zwei unabhängige solche Wetten kaufen. Was zahlst du höchstens für beide zusammen?', 'You may buy two independent such bets. What is the most you pay for both together?'),
          a: L(T`Mittelwerte und Varianzen addieren sich: \(${2 * I1.m} - \tfrac{${tex(I1.g)}}{2} \cdot ${2 * I1_V} = ${tex(I1_TWO)}\) € – genau das Doppelte. Bei exponentiellem Nutzen addieren sich die Sicherheitsäquivalente unabhängiger Wetten.`,
            T`Means and variances add: \(${2 * I1.m} - \tfrac{${tex(I1.g)}}{2} \cdot ${2 * I1_V} = ${tex(I1_TWO)}\) euros – exactly twice as much. With exponential utility the certainty equivalents of independent bets add up.`)
        },
        {
          q: L('Und für eine halbe Wette, die X/2 auszahlt?', 'And for half a bet that pays X/2?'),
          a: L(T`Mittelwert ${I1.m / 2}, Varianz ${I1_V / 4}: \(${I1.m / 2} - \tfrac{${tex(I1.g)}}{2} \cdot ${I1_V / 4} = ${tex(I1_HALF)}\) € – mehr als die Hälfte von ${eur(I1_ANS, 0)}. Die Risikoprämie fällt quadratisch mit dem Einsatz.`,
            T`Mean ${I1.m / 2}, variance ${I1_V / 4}: \(${I1.m / 2} - \tfrac{${tex(I1.g)}}{2} \cdot ${I1_V / 4} = ${tex(I1_HALF)}\) euros – more than half of ${eur(I1_ANS, 0)}. The risk premium falls with the square of the stake.`)
        },
        {
          q: L(`Die Wette zahlt stattdessen 0 € oder ${eur(I1.top, 0)}, je mit ½ – gleicher Mittelwert. Stimmt die Formel noch?`, `Instead, the bet pays €0 or ${eur(I1.top, 0)}, each with ½ – the same mean. Does the formula still hold?`),
          a: L(T`Nein, sie gilt exakt nur für Normalverteilungen. Sie gäbe \(${I1.top / 2} - \tfrac{${tex(I1.g)}}{2} \cdot ${(I1.top / 2) * (I1.top / 2)} = ${tex(I1_FLIP_MV)}\) €; exakt ist \(\text{CE} = -\tfrac{1}{${tex(I1.g)}}\ln\tfrac{1 + e^{-${tex(I1.g * I1.top)}}}{2} \approx ${tex(I1_FLIP, 2)}\) €. Hier ist \(\gamma\) mal Streuung \(= ${tex(I1.g * I1.top / 2)}\) nicht klein.`,
            T`No, it holds exactly only for normal distributions. It would give \(${I1.top / 2} - \tfrac{${tex(I1.g)}}{2} \cdot ${(I1.top / 2) * (I1.top / 2)} = ${tex(I1_FLIP_MV)}\) euros; exactly, \(\text{CE} = -\tfrac{1}{${tex(I1.g)}}\ln\tfrac{1 + e^{-${tex(I1.g * I1.top)}}}{2} \approx ${tex(I1_FLIP, 2)}\) euros. Here \(\gamma\) times the spread \(= ${tex(I1.g * I1.top / 2)}\) is not small.`)
        }
      ]
    },
    {
      id: 'm8-i2',
      title: L('Die sechste Aktie', 'The sixth share'),
      difficulty: 2,
      tags: ['market-making', 'brownian', 'variance'],
      prompt: L(T`<p>Du machst den Markt in einer Aktie. Der Mittelkurs steht bei \(s = ${I2.s}\) € und bewegt sich wie eine Brownsche Bewegung ohne Drift mit \(\sigma = ${tex(I2.sig)}\) € pro \(\sqrt{\text{Minute}}\). Du hast ${I2.q} Aktien und hältst, was du hast, bis zum Handelsschluss in ${I2.tau} Minuten, ohne weiter zu handeln. Dein Nutzen aus dem Vermögen \(W\) bei Schluss ist \(-e^{-\gamma W}\), \(\gamma = ${tex(I2.g)}\) pro €. Bis zu welchem Preis würdest du jetzt eine sechste Aktie kaufen?</p>`,
        T`<p>You make a market in a share. The mid-price is \(s = ${I2.s}\) € and moves like a Brownian motion without drift with \(\sigma = ${tex(I2.sig)}\) € per \(\sqrt{\text{minute}}\). You hold ${I2.q} shares and keep whatever you have until the close in ${I2.tau} minutes, without trading any further. Your utility from the wealth \(W\) at the close is \(-e^{-\gamma W}\), \(\gamma = ${tex(I2.g)}\) per €. Up to which price would you buy a sixth share now?</p>`),
      answer: I2_ANS,
      tol: EXACT,
      percentHint: false,
      unit: '€',
      mistakes: [
        { value: I2_R, message: L('Das ist der Reservationspreis r, die Mitte zwischen Kauf- und Verkaufsgrenze. Für den Kauf zählt der Schritt von 5 auf 6.', 'That is the reservation price r, the midpoint between the limits for buying and selling. For a purchase, the step from 5 to 6 counts.') },
        { value: I2_ASK, message: L('Das ist die Grenze für einen Verkauf (von 5 auf 4).', 'That is the limit for a sale (from 5 to 4).') },
        { value: round6(I2.s - (2 * I2.q + 1) * I2_BAND), message: L('Der Faktor ½ fehlt: Der Risikoabzug ist (γ/2)·q²σ²(T − t).', 'The factor ½ is missing: the risk deduction is (γ/2)·q²σ²(T − t).') },
        { value: I2.s, message: L('Die sechste Aktie bringt zusätzliches Risiko – du zahlst weniger als den Mittelkurs.', 'The sixth share adds risk – you pay less than the mid-price.') },
        { value: round6(2 * I2.s - I2_ANS), message: L('Vorzeichen: Mit 5 Aktien im Inventar liegt deine Kaufgrenze unter s.', 'Sign: with 5 shares in inventory your buying limit lies below s.') }
      ],
      hints: [
        L('Vergleiche das Sicherheitsäquivalent deines Buchs mit 5 und mit 6 Aktien.', 'Compare the certainty equivalent of your book with 5 and with 6 shares.'),
        L(T`Mit \(q\) Aktien bis zum Schluss: \(\text{CE} = x + q\,s - \tfrac{\gamma}{2}q^2\sigma^2(T - t)\).`, T`With \(q\) shares until the close: \(\text{CE} = x + q\,s - \tfrac{\gamma}{2}q^2\sigma^2(T - t)\).`),
        L(T`Hier ist \(\tfrac{\gamma}{2}\sigma^2(T - t) = ${tex(I2_UNIT)}\) €.`, T`Here \(\tfrac{\gamma}{2}\sigma^2(T - t) = ${tex(I2_UNIT)}\) euros.`)
      ],
      steps: [
        L(T`Wert bei Schluss: \(x + q\,s_T\), normalverteilt mit Mittelwert \(x + q\,s\) und Varianz \(q^2\sigma^2(T - t)\).`, T`Value at the close: \(x + q\,s_T\), normal with mean \(x + q\,s\) and variance \(q^2\sigma^2(T - t)\).`),
        L(T`Sicherheitsäquivalent \(x + q\,s - D(q)\) mit \(D(q) = ${tex(I2_UNIT)}\,q^2\) €.`, T`Certainty equivalent \(x + q\,s - D(q)\) with \(D(q) = ${tex(I2_UNIT)}\,q^2\) euros.`),
        L(T`Indifferenz beim Kauf zum Preis \(p\): \(-p + s - [D(6) - D(5)] = 0\).`, T`Indifference when buying at price \(p\): \(-p + s - [D(6) - D(5)] = 0\).`),
        L(T`\(p = ${I2.s} - ${tex(I2_UNIT)} \cdot (36 - 25) = ${tex(I2_ANS)}\) €.`, T`\(p = ${I2.s} - ${tex(I2_UNIT)} \cdot (36 - 25) = ${tex(I2_ANS)}\) euros.`)
      ],
      solution: L(T`<p>Hältst du \(q\) Aktien bis zum Schluss, ist dein Vermögen \(x + q\,s_T\) normalverteilt mit Mittelwert \(x + q\,s\) und Varianz \(q^2\sigma^2(T - t)\). Sein Sicherheitsäquivalent ist \(x + q\,s - D(q)\) mit \(D(q) = \tfrac{\gamma}{2}q^2\sigma^2(T - t) = ${tex(I2_UNIT)}\,q^2\) €.</p><p>Kaufst du die sechste Aktie zum Preis \(p\), ändert sich das Sicherheitsäquivalent um \(-p + s - [D(6) - D(5)] = -p + ${I2.s} - ${tex(I2_UNIT)} \cdot 11\). Indifferent bist du bei \[p = r^b = ${I2.s} - ${tex(round6(11 * I2_UNIT))} = ${tex(I2_ANS)} \text{ €}.\] Allgemein \(r^b = s - (2q + 1)\tfrac{\gamma\sigma^2(T - t)}{2}\).</p>`,
        T`<p>If you hold \(q\) shares until the close, your wealth \(x + q\,s_T\) is normal with mean \(x + q\,s\) and variance \(q^2\sigma^2(T - t)\). Its certainty equivalent is \(x + q\,s - D(q)\) with \(D(q) = \tfrac{\gamma}{2}q^2\sigma^2(T - t) = ${tex(I2_UNIT)}\,q^2\) euros.</p><p>If you buy the sixth share at price \(p\), the certainty equivalent changes by \(-p + s - [D(6) - D(5)] = -p + ${I2.s} - ${tex(I2_UNIT)} \cdot 11\). You are indifferent at \[p = r^b = ${I2.s} - ${tex(round6(11 * I2_UNIT))} = ${tex(I2_ANS)} \text{ euros}.\] In general \(r^b = s - (2q + 1)\tfrac{\gamma\sigma^2(T - t)}{2}\).</p>`),
      followUps: [
        {
          q: L('Zu welchem Preis würdest du gerade noch eine Aktie verkaufen?', 'At which price would you just still sell one share?'),
          a: L(T`\(r^a = s - [D(5) - D(4)] = ${I2.s} - ${tex(I2_UNIT)} \cdot 9 = ${tex(I2_ASK)}\) € – auch unter dem Mittelkurs: Mit 5 Aktien verkaufst du sogar etwas billiger, um Risiko loszuwerden.`,
            T`\(r^a = s - [D(5) - D(4)] = ${I2.s} - ${tex(I2_UNIT)} \cdot 9 = ${tex(I2_ASK)}\) euros – also below the mid-price: with 5 shares you would even sell a little cheaper to shed risk.`)
        },
        {
          q: L('Wo liegt dein Reservationspreis, und warum hängt der Abstand zwischen Kauf- und Verkaufsgrenze nicht von q ab?', 'Where is your reservation price, and why does the gap between your buying and selling limits not depend on q?'),
          a: L(T`\(r = \tfrac{r^a + r^b}{2} = s - q\gamma\sigma^2(T - t) = ${tex(I2_R)}\) €. Der Abstand \(r^a - r^b = D(q+1) - 2D(q) + D(q-1) = \gamma\sigma^2(T - t) = ${tex(I2_BAND)}\) € ist die zweite Differenz einer Parabel – überall gleich.`,
            T`\(r = \tfrac{r^a + r^b}{2} = s - q\gamma\sigma^2(T - t) = ${tex(I2_R)}\) euros. The gap \(r^a - r^b = D(q+1) - 2D(q) + D(q-1) = \gamma\sigma^2(T - t) = ${tex(I2_BAND)}\) euros is the second difference of a parabola – the same everywhere.`)
        },
        {
          q: L(`Und wenn du ${I2.q} Aktien short bist?`, `And if you are short ${I2.q} shares?`),
          a: L(T`Dann \(q = -${I2.q}\): Kaufgrenze \(${tex(I2_SHORT_BID)}\) €, Verkaufsgrenze \(${tex(I2_SHORT_ASK)}\) € – beide über dem Mittelkurs, spiegelbildlich: Du kaufst gern zurück.`,
            T`Then \(q = -${I2.q}\): buying limit €${tex(I2_SHORT_BID)}, selling limit €${tex(I2_SHORT_ASK)} – both above the mid-price, a mirror image: you are keen to buy back.`)
        }
      ]
    },
    {
      id: 'm8-i3',
      title: L('Wann rutscht dein Ask unter den Mittelkurs?', 'When does your ask drop below the mid?'),
      difficulty: 3,
      tags: ['market-making', 'calculus'],
      prompt: L(T`<p>Du quotierst nach Avellaneda und Stoikov: Reservationspreis \(r = s - q\gamma\sigma^2(T - t)\), Spread \(\gamma\sigma^2(T - t) + \tfrac2\gamma\ln(1 + \gamma/\kappa)\), symmetrisch um \(r\). Es gilt \(\gamma = ${tex(I3.g)}\) und \(\kappa = ${tex(I3.k)}\) pro Cent, \(\sigma = ${tex(I3.sig)}\) Cent pro \(\sqrt{\text{Sekunde}}\) und \(T - t = ${I3.tau}\) Sekunden. Dein Inventar wächst Stück für Stück von 0 an. Ab welchem Inventar \(q\) liegt dein Ask zum ersten Mal unter dem Mittelkurs?</p>`,
        T`<p>You quote following Avellaneda and Stoikov: reservation price \(r = s - q\gamma\sigma^2(T - t)\), spread \(\gamma\sigma^2(T - t) + \tfrac2\gamma\ln(1 + \gamma/\kappa)\), symmetric around \(r\). Here \(\gamma = ${tex(I3.g)}\) and \(\kappa = ${tex(I3.k)}\) cent⁻¹, \(\sigma = ${tex(I3.sig)}\) cents per \(\sqrt{\text{second}}\) and \(T - t = ${I3.tau}\) seconds. Your inventory grows one share at a time from 0. From which inventory \(q\) on does your ask lie below the mid-price for the first time?</p>`),
      answer: I3_ANS,
      tol: EXACT,
      percentHint: false,
      answerText: L('q = ' + I3_ANS, 'q = ' + I3_ANS),
      mistakes: [
        { value: I3_ANS - 1, message: L(T`Bei \(q = ${I3_ANS - 1}\) liegt der Ask noch \(${tex(I3_AT(I3_ANS - 1), 2)}\) Cent über \(s\).`, T`At \(q = ${I3_ANS - 1}\) the ask still lies \(${tex(I3_AT(I3_ANS - 1), 2)}\) cents above \(s\).`) },
        { value: Math.floor((I3_BAND / 2 + 1 / I3.k) / I3_BAND) + 1, message: L('Mit γ > 0 ist der Aufschlag (1/γ)·ln(1 + γ/κ), nicht 1/κ.', 'With γ > 0 the mark-up is (1/γ)·ln(1 + γ/κ), not 1/κ.') },
        { value: Math.floor((I3_BAND + 2 * I3_STAR) / I3_BAND) + 1, message: L('Das rechnet mit dem ganzen Spread. Der Ask liegt nur einen halben Spread über r.', 'That uses the whole spread. The ask lies only half a spread above r.') }
      ],
      hints: [
        L('Schreib den Abstand des Asks vom Mittelkurs als Funktion von q.', 'Write the distance of the ask from the mid-price as a function of q.'),
        L(T`Ask \(- s = -q\gamma\sigma^2(T - t) + \text{halber Spread}\).`, T`Ask \(- s = -q\gamma\sigma^2(T - t) + \text{half the spread}\).`),
        L(T`Mit \(\gamma = \kappa\) ist \(\tfrac1\gamma\ln(1 + \gamma/\kappa) = \tfrac{\ln 2}{\gamma}\).`, T`With \(\gamma = \kappa\), \(\tfrac1\gamma\ln(1 + \gamma/\kappa) = \tfrac{\ln 2}{\gamma}\).`)
      ],
      steps: [
        L(T`\(\gamma\sigma^2(T - t) = ${tex(I3.g)} \cdot ${tex(I3.sig * I3.sig)} \cdot ${I3.tau} = ${tex(I3_BAND)}\) Cent.`, T`\(\gamma\sigma^2(T - t) = ${tex(I3.g)} \cdot ${tex(I3.sig * I3.sig)} \cdot ${I3.tau} = ${tex(I3_BAND)}\) cents.`),
        L(T`Halber Spread \(${tex(I3_BAND / 2)} + 2\ln 2 \approx ${tex(I3_HALF, 3)}\) Cent.`, T`Half the spread \(${tex(I3_BAND / 2)} + 2\ln 2 \approx ${tex(I3_HALF, 3)}\) cents.`),
        L(T`Ask \(- s = ${tex(I3_HALF, 3)} - ${tex(I3_BAND)}\,q < 0 \iff q > ${tex(I3_RATIO, 2)}\).`, T`Ask \(- s = ${tex(I3_HALF, 3)} - ${tex(I3_BAND)}\,q < 0 \iff q > ${tex(I3_RATIO, 2)}\).`),
        L(T`Kleinstes ganzes \(q\): ${I3_ANS}. Probe: bei ${I3_ANS - 1} noch \(+${tex(I3_AT(I3_ANS - 1), 2)}\), bei ${I3_ANS} schon \(${tex(I3_AT(I3_ANS), 2)}\) Cent.`, T`Smallest whole \(q\): ${I3_ANS}. Check: at ${I3_ANS - 1} still \(+${tex(I3_AT(I3_ANS - 1), 2)}\), at ${I3_ANS} already \(${tex(I3_AT(I3_ANS), 2)}\) cents.`)
      ],
      solution: L(T`<p>Der Ask liegt einen halben Spread über \(r\): \[\text{Ask} - s = -q\gamma\sigma^2(T - t) + \tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln\!\left(1 + \tfrac\gamma\kappa\right).\] Hier ist \(\gamma\sigma^2(T - t) = ${tex(I3_BAND)}\) und \(\tfrac1\gamma\ln(1 + \gamma/\kappa) = 2\ln 2 \approx ${tex(I3_STAR, 3)}\), also Ask \(- s \approx ${tex(I3_HALF, 3)} - ${tex(I3_BAND)}\,q\). Das ist negativ für \(q > ${tex(I3_RATIO, 2)}\). Bei \(q = ${I3_ANS - 1}\) liegt der Ask noch \(${tex(I3_AT(I3_ANS - 1), 2)}\) Cent über \(s\), bei \(q = ${I3_ANS}\) schon \(${tex(-I3_AT(I3_ANS), 2)}\) Cent darunter: ab \(q = ${I3_ANS}\).</p>`,
        T`<p>The ask lies half a spread above \(r\): \[\text{Ask} - s = -q\gamma\sigma^2(T - t) + \tfrac12\gamma\sigma^2(T - t) + \tfrac1\gamma\ln\!\left(1 + \tfrac\gamma\kappa\right).\] Here \(\gamma\sigma^2(T - t) = ${tex(I3_BAND)}\) and \(\tfrac1\gamma\ln(1 + \gamma/\kappa) = 2\ln 2 \approx ${tex(I3_STAR, 3)}\), so ask \(- s \approx ${tex(I3_HALF, 3)} - ${tex(I3_BAND)}\,q\). This is negative for \(q > ${tex(I3_RATIO, 2)}\). At \(q = ${I3_ANS - 1}\) the ask still lies \(${tex(I3_AT(I3_ANS - 1), 2)}\) cents above \(s\), at \(q = ${I3_ANS}\) already \(${tex(-I3_AT(I3_ANS), 2)}\) cents below: from \(q = ${I3_ANS}\) on.</p>`),
      followUps: [
        {
          q: L('Was bedeutet ein Ask unter dem Mittelkurs?', 'What does an ask below the mid-price mean?'),
          a: L(T`Du verkaufst unter dem fairen Wert, du zahlst also dafür, Inventar loszuwerden. Im Modell lohnt sich das, weil das Halten mehr kostet: Der Risikoabzug \(\tfrac\gamma2 q^2\sigma^2(T - t)\) wächst mit \(q^2\).`,
            T`You sell below fair value, so you pay to get rid of inventory. In the model this is worth it because holding costs more: the risk deduction \(\tfrac\gamma2 q^2\sigma^2(T - t)\) grows with \(q^2\).`)
        },
        {
          q: L(`Und wenn nur noch ${I3.tauShort} Sekunde bleibt?`, `And if only ${I3.tauShort} second is left?`),
          a: L(T`Dann ist \(\gamma\sigma^2(T - t) = ${tex(I3_SHORT_BAND)}\), und der Ask fällt erst ab \(q = ${I3_SHORT}\) unter \(s\): Kurz vor dem Ende ist Inventar im Modell fast risikolos.`,
            T`Then \(\gamma\sigma^2(T - t) = ${tex(I3_SHORT_BAND)}\), and the ask drops below \(s\) only from \(q = ${I3_SHORT}\) on: shortly before the end, inventory is almost riskless in the model.`)
        },
        {
          q: L('Und für einen risikoneutralen Market Maker (γ → 0)?', 'And for a risk-neutral market maker (γ → 0)?'),
          a: L(T`Die Verschiebung verschwindet, und der halbe Spread wird \(1/\kappa = ${tex(1 / I3.k)}\) Cent: Sein Ask liegt nie unter \(s\), egal wie groß das Inventar ist.`,
            T`The shift vanishes and half the spread becomes \(1/\kappa = ${tex(1 / I3.k)}\) cents: his ask never lies below \(s\), however large the inventory.`)
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
