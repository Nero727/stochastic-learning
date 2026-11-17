/* Statistik und Märkte, Level 7: Optionen und Black–Scholes. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'maerkte';

  // Whole euros and counts are exact.
  const COUNT = { abs: 0.01, rel: 0 };
  // Prices in euros: 1 % even when a computed price happens to be a whole number (no neighbour rule).
  const MONEY = { rel: 0.01, abs: 0.01 };
  const round2 = (x) => Math.round(x * 100) / 100;
  const round4 = (x) => Math.round(x * 1e4) / 1e4;
  const round6 = (x) => Math.round(x * 1e6) / 1e6;

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => m && Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-9
      && mistakes.findIndex((o) => o && Math.abs(o.value - m.value) < 1e-9) === i);
  }

  // Standard normal distribution function (Marsaglia's series, accurate to about 1e-15 for |x| < 8).
  // In finance it is written N(x); the course wrote Φ(x).
  function Phi(x) {
    if (x < -8) return 0;
    if (x > 8) return 1;
    const x2 = x * x;
    let term = x;
    let sum = x;
    for (let i = 3; sum + term !== sum; i += 2) {
      term *= x2 / i;
      sum += term;
    }
    return 0.5 + sum * Math.exp(-x2 / 2 - 0.91893853320467274178);
  }
  // N(x) as the learner is given it: four decimals. Answers that use a given value are computed from it.
  const N4 = (x) => round4(Phi(x));
  const density = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);

  // Black–Scholes for a European call and put on a share without dividends; theta per year.
  function bs(p) {
    const root = p.sig * Math.sqrt(p.T);
    const d1 = (Math.log(p.S / p.K) + (p.r + p.sig * p.sig / 2) * p.T) / root;
    const d2 = d1 - root;
    const disc = Math.exp(-p.r * p.T);
    const call = p.S * Phi(d1) - p.K * disc * Phi(d2);
    const f = density(d1);
    return {
      d1, d2, disc, call,
      put: call - p.S + p.K * disc,
      delta: Phi(d1),
      gamma: f / (p.S * root),
      vega: p.S * f * Math.sqrt(p.T),
      theta: -p.S * f * p.sig / (2 * Math.sqrt(p.T)) - p.r * p.K * disc * Phi(d2)
    };
  }

  // Draws parameters until they are well conditioned (or takes the fallback).
  function until(make, ok, fallback) {
    for (let i = 0; i < 80; i += 1) {
      const p = make();
      if (ok(p)) return p;
    }
    return fallback;
  }

  // Money in text: whole euros without decimals, otherwise with cents; the sign in front.
  const money = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? num(Math.abs(x), 0) : SL.fmt.fixed(Math.abs(x), 2));
  const eur = (x) => (x < 0 ? '−' : '') + L(money(x) + ' €', '€' + money(x));
  const eur2 = (x) => (x < 0 ? '−' : '') + L(SL.fmt.fixed(Math.abs(x), 2) + ' €', '€' + SL.fmt.fixed(Math.abs(x), 2));
  // A TeX label for an option button.
  const texLabel = (s) => '\\(' + s + '\\)';

  // ---------- Shared widget helpers ----------

  function simButtons(items) {
    return h('div', { class: 'sim-buttons' }, items.map(([label, fn, primary]) => SL.ui.button(label, fn, primary ? 'btn-primary' : '')));
  }

  // Draws a line and gives it its own style (thick, dashed, …).
  function styled(chart, pts, cls, style, dash) {
    chart.line(pts, { cls });
    const all = chart.svg.querySelectorAll('path.line');
    const last = all[all.length - 1];
    if (style) last.setAttribute('style', style);
    if (dash) last.setAttribute('stroke-dasharray', dash);
  }

  // A round upper end for a chart axis.
  function niceTop(x) {
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-9))));
    const f = x / mag;
    const step = f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10;
    return step * mag;
  }

  function goalText(goal, finished, count, need, todo) {
    goal.textContent = finished
      ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
      : todo + ' (' + Math.min(count, need) + '/' + need + ').';
  }

  const callPay = (st, K) => Math.max(st - K, 0);
  const putPay = (st, K) => Math.max(K - st, 0);

  // ---------- Widgets ----------

  // Lesson 1: payoff and profit of a call or a put at expiry; random final prices as dots.
  const PAY = { lo: 40, hi: 160 };

  function payoffDiagram(el, api) {
    let kind = 'call';
    let K = 100;
    let prem = 6;
    let st = null;
    let clicks = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({ label: L('Option', 'Option'), options: [{ value: 'call', label: 'Call' }, { value: 'put', label: 'Put' }], value: kind, onChange: (v) => { kind = v; render(); } });
    const sK = SL.ui.slider({ label: L('Ausübungspreis K', 'strike K'), min: 60, max: 140, step: 5, value: K, format: (v) => eur(v), onInput: (v) => { K = Math.round(v); render(); } });
    const sP = SL.ui.slider({ label: L('Prämie', 'premium'), min: 0, max: 20, step: 1, value: prem, format: (v) => eur(v), onInput: (v) => { prem = Math.round(v); render(); } });
    el.append(
      simButtons([[L('Zufälliger Endkurs', 'Random final price'), () => { st = api.rng.int(PAY.lo + 5, PAY.hi - 5); clicks += 1; render(); }, true]]),
      h('div', { class: 'controls' }, seg.el, sK.el, sP.el),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Auszahlung', 'payoff') },
        { cls: 'c-theory', label: L('Gewinn = Auszahlung − Prämie (gestrichelt)', 'profit = payoff − premium (dashed)') },
        { cls: 'c-alt', label: 'Break-even' }
      ]),
      readout, goal);

    const payoff = (s) => (kind === 'call' ? callPay(s, K) : putPay(s, K));

    function render() {
      clear(box);
      const c = SL.Chart(box, { x: [PAY.lo, PAY.hi], y: [-25, 105], height: 240, xLabel: L('Endkurs S_T (€)', 'final price S_T (€)'), yLabel: '€', xTicks: [40, 60, 80, 100, 120, 140, 160], yTicks: [-20, 0, 20, 40, 60, 80, 100] });
      const xs = [PAY.lo, K, PAY.hi];
      const be = kind === 'call' ? K + prem : K - prem;
      c.hline(0, { cls: 'c-muted' });
      c.vline(K, { cls: 'c-muted', label: 'K' });
      c.vline(be, { cls: 'c-alt' });
      c.line(xs.map((s) => [s, payoff(s)]), { cls: 'c-emp' });
      styled(c, xs.map((s) => [s, payoff(s) - prem]), 'c-theory', null, '7 5');
      const beText = L('Break-even bei S_T = ' + eur(be) + '.', 'Break-even at S_T = ' + eur(be) + '.');
      if (st !== null) {
        const pay = payoff(st);
        c.dots([[st, pay]], { cls: 'c-emp', r: 5 });
        c.dots([[st, pay - prem]], { cls: 'c-theory', r: 5 });
        readout.textContent = L('S_T = ' + eur(st) + ': Auszahlung ' + eur(pay) + '; Gewinn ' + eur(pay) + ' − ' + eur(prem) + ' = ' + eur(pay - prem) + '. ',
          'S_T = ' + eur(st) + ': payoff ' + eur(pay) + '; profit ' + eur(pay) + ' − ' + eur(prem) + ' = ' + eur(pay - prem) + '. ') + beText;
      } else {
        readout.textContent = beText;
      }
      if (clicks >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goalText(goal, finished, clicks, 3, L('Zieh mindestens dreimal einen zufälligen Endkurs', 'Draw a random final price at least three times'));
    }
    render();
  }

  // Lesson 2: portfolio A (call + an investment paying K) against B (put + one share), for every final price.
  const PARW = { K: 100, lo: 40, hi: 160 };

  function parityPortfolios(el, api) {
    let st = 120;
    let clicks = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    const sS = SL.ui.slider({ label: L('Endkurs S_T', 'final price S_T'), min: PARW.lo, max: PARW.hi, step: 1, value: st, format: (v) => eur(v), onInput: (v) => { st = Math.round(v); render(); } });
    el.append(
      simButtons([[L('Zufälliger Endkurs', 'Random final price'), () => {
        clicks += 1;
        // Alternately below and above K, so both sides are seen.
        st = clicks % 2 === 1 ? api.rng.int(PARW.lo + 5, PARW.K - 5) : api.rng.int(PARW.K + 5, PARW.hi - 5);
        sS.set(st);
        render();
      }, true]]),
      h('div', { class: 'controls' }, sS.el),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('A: Call + Anlage, die K = 100 € zahlt', 'A: call + an investment paying K = €100') },
        { cls: 'c-theory', label: L('B: Put + eine Aktie (gestrichelt)', 'B: put + one share (dashed)') }
      ]),
      tableBox, goal);

    function render() {
      const call = callPay(st, PARW.K);
      const put = putPay(st, PARW.K);
      clear(box);
      const c = SL.Chart(box, { x: [PARW.lo, PARW.hi], y: [0, 170], height: 220, xLabel: L('Endkurs S_T (€)', 'final price S_T (€)'), yLabel: L('Wert am Ende (€)', 'value at expiry (€)'), xTicks: [40, 60, 80, 100, 120, 140, 160], yTicks: [0, 40, 80, 120, 160] });
      const pts = [PARW.lo, PARW.K, PARW.hi].map((s) => [s, Math.max(s, PARW.K)]);
      c.vline(PARW.K, { cls: 'c-muted', label: 'K' });
      styled(c, pts.map((p) => [p[0], callPay(p[0], PARW.K) + PARW.K]), 'c-emp', 'stroke-width:7;stroke-opacity:0.4');
      styled(c, pts.map((p) => [p[0], putPay(p[0], PARW.K) + p[0]]), 'c-theory', 'stroke-width:2.4', '8 6');
      c.dots([[st, Math.max(st, PARW.K)]], { cls: 'c-alt2', r: 5 });
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(
        ['S_T = ' + eur(st), 'A', 'B'],
        [
          [L('Option', 'Option'), L('Call ', 'call ') + eur(call), L('Put ', 'put ') + eur(put)],
          [L('dazu', 'plus'), L('Anlage ', 'investment ') + eur(PARW.K), L('Aktie ', 'share ') + eur(st)],
          [L('Summe', 'total'), '<strong>' + eur(call + PARW.K) + '</strong>', '<strong>' + eur(put + st) + '</strong>']
        ]));
      if (clicks >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goalText(goal, finished, clicks, 3, L('Zieh mindestens dreimal einen zufälligen Endkurs', 'Draw a random final price at least three times'));
    }
    render();
  }

  // Lesson 3: one-step model; the price by replication against the expected payoff under a chosen probability p.
  const REP_SCEN = [
    { s: 100, up: 120, down: 90, K: 100 },
    { s: 100, up: 130, down: 80, K: 100 },
    { s: 100, up: 110, down: 95, K: 100 },
    { s: 50, up: 60, down: 45, K: 50 },
    { s: 100, up: 125, down: 85, K: 105 }
  ];

  // Δ shares and a bank amount (negative: borrowed) that pay exactly the call in both states.
  function replicate(sc, R) {
    const cu = callPay(sc.up, sc.K);
    const cd = callPay(sc.down, sc.K);
    const delta = (cu - cd) / (sc.up - sc.down);
    const bank = (cd - delta * sc.down) / R;
    return { cu, cd, delta, bank, price: delta * sc.s + bank, q: (R * sc.s - sc.down) / (sc.up - sc.down) };
  }

  function replicationWidget(el, api) {
    let idx = 0;
    let R = 1;
    let p = 0.5;
    let actions = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('div', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sP = SL.ui.slider({ label: L('Wahrscheinlichkeit p für „hoch“', 'probability p of “up”'), min: 0.05, max: 0.95, step: 0.05, value: p, format: (v) => pct(v, 0), onInput: (v) => { p = Math.round(v * 100) / 100; touch(); } });
    const seg = SL.ui.segmented({ label: L('Zins', 'interest'), options: [{ value: 1, label: L('Zins 0', 'zero') }, { value: 1.05, label: 'R = ' + num(1.05, 2) }], value: R, onChange: (v) => { R = v; touch(); } });
    el.append(
      simButtons([[L('Neues Szenario', 'New scenario'), () => { idx = (idx + 1) % REP_SCEN.length; touch(); }, true]]),
      h('div', { class: 'controls' }, sP.el, seg.el),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Preis durch Nachbau', 'price by replication') },
        { cls: 'c-theory', label: L('Erwartungswert der Auszahlung mit p (abgezinst)', 'expected payoff with p (discounted)') },
        { cls: 'c-alt', label: L('Schnittpunkt bei p = q', 'crossing at p = q') }
      ]),
      readout, goal);

    function touch() {
      actions += 1;
      render();
    }

    function render() {
      const sc = REP_SCEN[idx];
      const x = replicate(sc, R);
      const expected = (p * x.cu + (1 - p) * x.cd) / R;
      const top = niceTop(Math.max(x.cu / R, x.price) * 1.15);
      clear(box);
      const c = SL.Chart(box, { x: [0, 1], y: [0, top], height: 210, xLabel: L('Wahrscheinlichkeit p für „hoch“', 'probability p of “up”'), yLabel: '€', xTicks: [0, 0.25, 0.5, 0.75, 1], xFormat: (v) => pct(v, 0) });
      c.line([[0, x.price], [1, x.price]], { cls: 'c-emp' });
      c.line([[0, x.cd / R], [1, x.cu / R]], { cls: 'c-theory' });
      c.vline(p, { cls: 'c-muted' });
      c.dots([[p, expected]], { cls: 'c-theory', r: 5 });
      c.dots([[x.q, x.price]], { cls: 'c-alt', r: 5 });
      c.text(x.q, x.price + top * 0.08, 'q', { anchor: 'middle' });
      const loan = x.bank < 0;
      readout.innerHTML = L(
        `<p>Heute ${eur(sc.s)}; am Ende ${eur(sc.up)} („hoch“) oder ${eur(sc.down)} („runter“); Call mit K = ${eur(sc.K)} zahlt ${eur(x.cu)} oder ${eur(x.cd)}.</p>` +
        `<p>Nachbau: Δ = ${num(x.delta, 3)} Aktien und ${loan ? 'Kredit' : 'Anlage'} ${eur2(Math.abs(x.bank))}: Preis <strong>${eur2(x.price)}</strong>. Erwartungswert mit p = ${pct(p, 0)}: ${eur2(expected)}. q = ${num(x.q, 3)}.</p>`,
        `<p>Today ${eur(sc.s)}; at the end ${eur(sc.up)} (“up”) or ${eur(sc.down)} (“down”); a call with K = ${eur(sc.K)} pays ${eur(x.cu)} or ${eur(x.cd)}.</p>` +
        `<p>Replication: Δ = ${num(x.delta, 3)} shares and ${loan ? 'a loan of' : 'an investment of'} ${eur2(Math.abs(x.bank))}: price <strong>${eur2(x.price)}</strong>. Expected payoff with p = ${pct(p, 0)}: ${eur2(expected)}. q = ${num(x.q, 3)}.</p>`);
      if (actions >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goalText(goal, finished, actions, 3, L('Verschiebe p, wechsle das Szenario oder den Zins', 'Move p, change the scenario or the interest'));
    }
    render();
  }

  // Lesson 4: the Black–Scholes price of a call (K = €100) over today's price S, above the payoff at expiry.
  const CURVE = { K: 100, lo: 60, hi: 140 };

  function yearsText(t) {
    if (Math.abs(t - 1) < 1e-9) return L('1 Jahr', '1 year');
    return L(num(t, 4) + ' Jahre (≈ ' + Math.max(1, Math.round(t * 365)) + ' Tage)', num(t, 4) + ' years (≈ ' + Math.max(1, Math.round(t * 365)) + ' days)');
  }

  function bsCurve(el, api) {
    let sig = 0.2;
    let r = 0.05;
    let years = 1;
    let actions = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sSig = SL.ui.slider({ label: L('Volatilität σ', 'volatility σ'), min: 0.05, max: 0.6, step: 0.05, value: sig, format: (v) => pct(v, 0), onInput: (v) => { sig = Math.round(v * 100) / 100; touch(); } });
    const sR = SL.ui.slider({ label: L('Zins r', 'interest rate r'), min: 0, max: 0.1, step: 0.01, value: r, format: (v) => pct(v, 0), onInput: (v) => { r = Math.round(v * 100) / 100; touch(); } });
    el.append(
      simButtons([
        [L('Laufzeit halbieren', 'Halve the time to expiry'), () => { years = Math.max(years / 2, 1 / 256); touch(); }, true],
        [L('Laufzeit: 1 Jahr', 'Time to expiry: 1 year'), () => { years = 1; touch(); }, false]
      ]),
      h('div', { class: 'controls' }, sSig.el, sR.el),
      box,
      SL.ui.legend([
        { cls: 'c-theory', label: L('Black–Scholes-Preis C heute', 'Black–Scholes price C today') },
        { cls: 'c-muted', label: L('Auszahlung max(S − K, 0) bei Fälligkeit', 'payoff max(S − K, 0) at expiry') }
      ]),
      readout, goal);

    function touch() {
      actions += 1;
      render();
    }

    function render() {
      clear(box);
      const c = SL.Chart(box, { x: [CURVE.lo, CURVE.hi], y: [0, 70], height: 230, xLabel: L('Kurs heute S (€)', 'price today S (€)'), yLabel: '€', xTicks: [60, 80, 100, 120, 140], yTicks: [0, 10, 20, 30, 40, 50, 60, 70] });
      styled(c, [[CURVE.lo, 0], [CURVE.K, 0], [CURVE.hi, CURVE.hi - CURVE.K]], 'c-muted', 'stroke-width:5;stroke-opacity:0.5');
      const pts = [];
      for (let s = CURVE.lo; s <= CURVE.hi; s += 1) pts.push([s, bs({ S: s, K: CURVE.K, r, sig, T: years }).call]);
      c.line(pts, { cls: 'c-theory' });
      const at = bs({ S: CURVE.K, K: CURVE.K, r, sig, T: years });
      c.dots([[CURVE.K, at.call]], { cls: 'c-theory', r: 5 });
      readout.textContent = L('T = ' + yearsText(years) + '; σ = ' + pct(sig, 0) + '; r = ' + pct(r, 0) + ': C(100 €) = ' + eur2(at.call) + '; N(d₁) = ' + num(at.delta, 3) + '; N(d₂) = ' + num(Phi(at.d2), 3) + '; Put (Parität) ' + eur2(at.put) + '.',
        'T = ' + yearsText(years) + '; σ = ' + pct(sig, 0) + '; r = ' + pct(r, 0) + ': C(€100) = ' + eur2(at.call) + '; N(d₁) = ' + num(at.delta, 3) + '; N(d₂) = ' + num(Phi(at.d2), 3) + '; put (parity) ' + eur2(at.put) + '.');
      if (actions >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goalText(goal, finished, actions, 3, L('Halbiere die Laufzeit und verändere σ und r', 'Halve the time to expiry and change σ and r'));
    }
    render();
  }

  // Lesson 5: 100 calls sold at the model price, unhedged against hedged with delta once per trading day.
  const DH = { s0: 100, K: 100, sig: 0.2, T: 0.25, days: 63, n: 100 };
  const DH_PREMIUM = bs({ S: DH.s0, K: DH.K, r: 0, sig: DH.sig, T: DH.T }).call;

  function deltaHedge(el, api) {
    let real = 0.2;
    let clicks = 0;
    let finished = false;
    const seen = {};
    const boxS = h('div', { class: 'chart-wrap' });
    const boxP = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({
      label: L('Tatsächliche Volatilität der Aktie', 'actual volatility of the share'),
      options: [0.1, 0.2, 0.3].map((v) => ({ value: v, label: pct(v, 0) })),
      value: real,
      onChange: (v) => { real = v; draw(); }
    });
    el.append(
      simButtons([[L('Neuer Kurspfad', 'New price path'), () => { clicks += 1; draw(); }, true]]),
      seg.el,
      h('p', { class: 'small' }, L('Aktienkurs (€)', 'share price (€)')), boxS,
      h('p', { class: 'small' }, L('Gewinn aus 100 verkauften Calls (€)', 'profit from 100 calls sold (€)')), boxP,
      SL.ui.legend([
        { cls: 'c-emp', label: L('ungesichert', 'unhedged') },
        { cls: 'c-theory', label: L('mit Delta-Hedge (täglich)', 'delta-hedged (daily)') }
      ]),
      readout, goal);

    function path() {
      const dt = DH.T / DH.days;
      let s = DH.s0;
      let hedge = 0;
      const sp = [[0, s]];
      const un = [[0, 0]];
      const he = [[0, 0]];
      for (let k = 0; k < DH.days; k += 1) {
        const delta = bs({ S: s, K: DH.K, r: 0, sig: DH.sig, T: DH.T - k * dt }).delta;
        const next = s * Math.exp(-0.5 * real * real * dt + real * Math.sqrt(dt) * api.rng.normal());
        hedge += DH.n * delta * (next - s);
        s = next;
        const value = k + 1 < DH.days ? bs({ S: s, K: DH.K, r: 0, sig: DH.sig, T: DH.T - (k + 1) * dt }).call : callPay(s, DH.K);
        const u = DH.n * (DH_PREMIUM - value);
        sp.push([k + 1, s]);
        un.push([k + 1, u]);
        he.push([k + 1, u + hedge]);
      }
      return { sp, un, he, end: s };
    }

    function draw() {
      const x = path();
      const key = String(real);
      if (!seen[key]) seen[key] = { un: [], he: [] };
      seen[key].un.push(x.un[DH.days][1]);
      seen[key].he.push(x.he[DH.days][1]);
      const prices = x.sp.map((p) => p[1]);
      const lo = Math.min(80, Math.floor(Math.min(...prices) / 10) * 10);
      const hi = Math.max(120, Math.ceil(Math.max(...prices) / 10) * 10);
      clear(boxS);
      clear(boxP);
      const cs = SL.Chart(boxS, { x: [0, DH.days], y: [lo, hi], height: 150, xTicks: [0, 21, 42, 63] });
      cs.hline(DH.K, { cls: 'c-muted', label: 'K' });
      cs.line(x.sp, { cls: 'c-alt2' });
      const m = niceTop(Math.max(100, ...x.un.map((p) => Math.abs(p[1])), ...x.he.map((p) => Math.abs(p[1]))) * 1.05);
      const cp = SL.Chart(boxP, { x: [0, DH.days], y: [-m, m], height: 200, xLabel: L('Handelstag', 'trading day'), xTicks: [0, 21, 42, 63], yTicks: [-m, -m / 2, 0, m / 2, m] });
      cp.hline(0, { cls: 'c-muted' });
      cp.line(x.un, { cls: 'c-emp' });
      cp.line(x.he, { cls: 'c-theory' });
      const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
      const sd = (xs) => Math.sqrt(xs.reduce((a, b) => a + (b - mean(xs)) * (b - mean(xs)), 0) / Math.max(1, xs.length - 1));
      const all = seen[key];
      let text = L('Prämie 100 · ' + eur2(DH_PREMIUM) + ' = ' + eur2(DH.n * DH_PREMIUM) + '. Endkurs ' + eur2(x.end) + ': ungesichert ' + eur2(x.un[DH.days][1]) + '; mit Delta-Hedge ' + eur2(x.he[DH.days][1]) + '.',
        'Premium 100 · ' + eur2(DH_PREMIUM) + ' = ' + eur2(DH.n * DH_PREMIUM) + '. Final price ' + eur2(x.end) + ': unhedged ' + eur2(x.un[DH.days][1]) + '; delta-hedged ' + eur2(x.he[DH.days][1]) + '.');
      if (all.un.length >= 2) {
        text += L(' Bisher ' + all.un.length + ' Pfade mit ' + pct(real, 0) + ': Mittel ungesichert ' + eur2(mean(all.un)) + ', abgesichert ' + eur2(mean(all.he)) + '; Standardabweichung ' + eur2(sd(all.un)) + ' gegen ' + eur2(sd(all.he)) + '.',
          ' So far ' + all.un.length + ' paths at ' + pct(real, 0) + ': mean unhedged ' + eur2(mean(all.un)) + ', hedged ' + eur2(mean(all.he)) + '; standard deviation ' + eur2(sd(all.un)) + ' against ' + eur2(sd(all.he)) + '.');
      }
      readout.textContent = text;
      if (clicks >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goalText(goal, finished, clicks, 3, L('Zieh mindestens drei neue Kurspfade', 'Draw at least three new price paths'));
      // The question after the simulation compares the volatilities: point there until both others were tried.
      if (finished && !(seen['0.1'] && seen['0.3'])) {
        goal.textContent = L('Gut. Probiere jetzt auch 10 % und 30 % – die Frage danach vergleicht sie.', 'Good. Now try 10% and 30% as well – the next question compares them.');
      }
    }
    draw();
  }

  // =====================================================================
  // Lesson 1: Calls, puts and payoffs
  // =====================================================================

  const L1 = {
    hook: { K: 100, prem: 5, st: 104 },
    down: 90,
    call: { K: 100, st: 112 },
    put: { K: 100, st: 92 },
    be: { K: 100, prem: 6 },
    putLoss: { K: 100, prem: 4, st: 110 },
    sold: { K: 100, prem: 5, n: 10, st: 108 },
    nhPut: { K: 50, prem: 3, st: 44 },
    nhStraddle: { K: 100, cost: 9, st: 93 }
  };
  const HOOK1_PAY = callPay(L1.hook.st, L1.hook.K);
  const HOOK1_PROFIT = HOOK1_PAY - L1.hook.prem;
  const CALL1 = callPay(L1.call.st, L1.call.K);
  const PUT1 = putPay(L1.put.st, L1.put.K);
  const BE1 = L1.be.K + L1.be.prem;
  const PUTLOSS = putPay(L1.putLoss.st, L1.putLoss.K) - L1.putLoss.prem;
  const SOLD_PAY = callPay(L1.sold.st, L1.sold.K);
  const SOLD_PER = L1.sold.prem - SOLD_PAY;
  const SOLD = L1.sold.n * SOLD_PER;
  const NH1A_PAY = putPay(L1.nhPut.st, L1.nhPut.K);
  const NH1A = NH1A_PAY - L1.nhPut.prem;
  const NH1B_CALL = callPay(L1.nhStraddle.st, L1.nhStraddle.K);
  const NH1B_PUT = putPay(L1.nhStraddle.st, L1.nhStraddle.K);
  const NH1B = NH1B_CALL + NH1B_PUT - L1.nhStraddle.cost;
  // The seller's loss at two high final prices, for the explanation.
  const SELLER_AT = [200, 300].map((s) => L1.sold.prem - callPay(s, L1.sold.K));

  SL.registerCardLesson({
    id: 'm7-auszahlung',
    area: AREA,
    level: 7,
    order: 1,
    title: L('Calls, Puts und Auszahlungen', 'Calls, puts and payoffs'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L(`<p>Du kaufst für ${eur(L1.hook.prem)} einen Schein mit diesem Recht: In drei Monaten darfst du eine Aktie zum Preis von ${eur(L1.hook.K)} kaufen – musst aber nicht. In drei Monaten steht die Aktie bei ${eur(L1.hook.st)}. Hast du mit dem Schein unterm Strich Geld verdient?</p>`,
          `<p>For ${eur(L1.hook.prem)} you buy a contract with this right: in three months you may buy a share at a price of ${eur(L1.hook.K)} – but you do not have to. In three months the share stands at ${eur(L1.hook.st)}. Have you made money with the contract overall?</p>`),
        options: [
          { value: 'gain', label: L(`Ja, ${eur(HOOK1_PAY)}: zu ${eur(L1.hook.K)} kaufen, zu ${eur(L1.hook.st)} verkaufen`, `Yes, ${eur(HOOK1_PAY)}: buy at ${eur(L1.hook.K)}, sell at ${eur(L1.hook.st)}`),
            why: L(`Die ${eur(HOOK1_PAY)} bringt das Ausüben – aber der Schein hat vorher ${eur(L1.hook.prem)} gekostet.`, `Exercising brings ${eur(HOOK1_PAY)} – but the contract cost ${eur(L1.hook.prem)} beforehand.`) },
          { value: 'loss', label: L(`Nein, unterm Strich ${eur(-HOOK1_PROFIT)} Verlust`, `No, a loss of ${eur(-HOOK1_PROFIT)} overall`), why: L('Genau gerechnet.', 'Carefully worked out.') },
          { value: 'zero', label: L('Weder noch: genau 0 €', 'Neither: exactly €0'),
            why: L(`Fast: Das Ausüben bringt ${eur(HOOK1_PAY)}, der Schein kostete ${eur(L1.hook.prem)}.`, `Almost: exercising brings ${eur(HOOK1_PAY)}, the contract cost ${eur(L1.hook.prem)}.`) }
        ],
        explain: L(`<p>Du übst aus: kaufen zu ${eur(L1.hook.K)}, sofort verkaufen zu ${eur(L1.hook.st)}, also +${eur(HOOK1_PAY)}. Abzüglich der ${eur(L1.hook.prem)} für den Schein bleiben ${eur(HOOK1_PROFIT)}. Solche Scheine heißen <strong>Optionen</strong>; Market Maker stellen täglich Preise für sie.</p>`,
          `<p>You exercise: buy at ${eur(L1.hook.K)}, sell at once at ${eur(L1.hook.st)}, so +${eur(HOOK1_PAY)}. Minus the ${eur(L1.hook.prem)} for the contract, ${eur(HOOK1_PROFIT)} remains. Such contracts are called <strong>options</strong>; market makers quote prices for them every day.</p>`)
      },
      {
        type: 'choice',
        given: L(`Der Schein gibt das Recht, in drei Monaten eine Aktie zu ${eur(L1.hook.K)} zu kaufen – keine Pflicht.`, `The contract gives the right to buy a share at ${eur(L1.hook.K)} in three months – not an obligation.`),
        body: L(`<p>Diesmal steht die Aktie in drei Monaten bei ${eur(L1.down)}. Was tust du mit deinem Recht?</p>`, `<p>This time the share stands at ${eur(L1.down)} in three months. What do you do with your right?</p>`),
        options: [
          { value: 'skip', label: L(`Ich verzichte – am Markt kostet die Aktie nur ${eur(L1.down)}`, `I let it go – on the market the share costs only ${eur(L1.down)}`) },
          { value: 'must', label: L(`Ich muss sie zu ${eur(L1.hook.K)} kaufen`, `I have to buy it at ${eur(L1.hook.K)}`), why: L('Der Schein gibt ein Recht, keine Pflicht. Du musst nichts tun.', 'The contract gives a right, not an obligation. You do not have to do anything.') },
          { value: 'buy', label: L(`Ich kaufe trotzdem zu ${eur(L1.hook.K)}, damit der Schein nicht verfällt`, `I buy at ${eur(L1.hook.K)} anyway, so that the contract does not expire unused`),
            why: L(`Dann zahlst du ${eur(L1.hook.K)} für etwas, das ${eur(L1.down)} wert ist: ${eur(L1.hook.K - L1.down)} zusätzlicher Verlust.`, `Then you pay ${eur(L1.hook.K)} for something worth ${eur(L1.down)}: an extra loss of ${eur(L1.hook.K - L1.down)}.`) }
        ],
        answer: 'skip',
        explain: L(T`<p>Du lässt das Recht verfallen; der Schein zahlt 0 €. Er heißt <strong>Call</strong> (Kaufoption), die ${eur(L1.hook.K)} sind sein <strong>Ausübungspreis</strong> \(K\), die ${eur(L1.hook.prem)} seine <strong>Prämie</strong>. Wir betrachten europäische Optionen: Ausgeübt wird nur am Ende der Laufzeit.</p>`,
          T`<p>You let the right lapse; the contract pays €0. It is called a <strong>call</strong> (call option), the ${eur(L1.hook.K)} is its <strong>strike</strong> \(K\), the ${eur(L1.hook.prem)} its <strong>premium</strong>. We look at European options: they are exercised only at the end of their life.</p>`)
      },
      {
        type: 'number',
        given: L('Call: das Recht, am Ende der Laufzeit eine Aktie zum Ausübungspreis K zu kaufen, ohne Pflicht.', 'Call: the right to buy a share at the strike K at the end of its life, without an obligation.'),
        body: L(T`<p>Schreib \(S_T\) für den Kurs am Ende der Laufzeit \(T\). Ein Call zahlt dann \(S_T - K\), falls \(S_T > K\), sonst 0 – kurz \(\max(S_T - K,\ 0)\). Wie viel zahlt ein Call mit \(K = ${L1.call.K}\) € bei \(S_T = ${L1.call.st}\) €?</p>`,
          T`<p>Write \(S_T\) for the price at the end of the life \(T\). A call then pays \(S_T - K\) if \(S_T > K\), and 0 otherwise – in short \(\max(S_T - K,\ 0)\). How much does a call with \(K\) = €${L1.call.K} pay at \(S_T\) = €${L1.call.st}?</p>`),
        answer: CALL1,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: L1.call.st, message: L(`Beim Ausüben zahlst du ja K = ${eur(L1.call.K)} für die Aktie.`, `When exercising you pay K = ${eur(L1.call.K)} for the share.`) },
          { value: 0, message: L('Der Kurs liegt über K: Das Recht ist etwas wert.', 'The price is above K: the right is worth something.') }
        ],
        explain: L(T`<p>\(\max(${L1.call.st} - ${L1.call.K},\ 0) = ${CALL1}\) €. Dieser Betrag heißt <strong>Auszahlung</strong> (Payoff) – ohne die Prämie, die am Anfang bezahlt wurde. Eine Option, die gerade etwas auszahlen würde, heißt <strong>im Geld</strong>, sonst <strong>aus dem Geld</strong>.</p>`,
          T`<p>\(\max(${L1.call.st} - ${L1.call.K},\ 0) = ${CALL1}\) euros. This amount is called the <strong>payoff</strong> – without the premium paid at the start. An option that would pay something right now is called <strong>in the money</strong>, otherwise <strong>out of the money</strong>.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Das Gegenstück zum Call ist der <strong>Put</strong> (Verkaufsoption): das Recht, die Aktie am Ende zum Ausübungspreis \(K\) zu <em>verkaufen</em>. Wie viel zahlt ein Put mit \(K = ${L1.put.K}\) € bei \(S_T = ${L1.put.st}\) € aus?</p>`,
          T`<p>The counterpart of the call is the <strong>put</strong> (put option): the right to <em>sell</em> the share at the strike \(K\) at the end. How much does a put with \(K\) = €${L1.put.K} pay at \(S_T\) = €${L1.put.st}?</p>`),
        answer: PUT1,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        hint: L(`Du verkaufst zu ${eur(L1.put.K)}, was am Markt ${eur(L1.put.st)} kostet.`, `You sell at ${eur(L1.put.K)} what costs ${eur(L1.put.st)} on the market.`),
        mistakes: [
          { value: 0, message: L('Ein Put zahlt gerade dann, wenn der Kurs unter K liegt.', 'A put pays exactly when the price is below K.') },
          { value: -PUT1, message: L('Eine Auszahlung ist nie negativ – im schlimmsten Fall verzichtest du.', 'A payoff is never negative – at worst you let the right lapse.') }
        ],
        scaffold: {
          body: L(`<p>Wann ist das Recht, eine Aktie zu ${eur(L1.put.K)} zu verkaufen, etwas wert?</p>`, `<p>When is the right to sell a share at ${eur(L1.put.K)} worth something?</p>`),
          options: [
            { value: 'below', label: L(`Wenn der Kurs unter ${eur(L1.put.K)} liegt`, `When the price is below ${eur(L1.put.K)}`) },
            { value: 'above', label: L(`Wenn der Kurs über ${eur(L1.put.K)} liegt`, `When the price is above ${eur(L1.put.K)}`) },
            { value: 'always', label: L('Immer', 'Always') }
          ],
          answer: 'below',
          explain: L('Dann verkaufst du teurer, als die Aktie am Markt wert ist.', 'Then you sell for more than the share is worth on the market.')
        },
        explain: L(T`<p>\(\max(K - S_T,\ 0) = \max(${L1.put.K} - ${L1.put.st},\ 0) = ${PUT1}\) €. Ein Put gewinnt, wenn der Kurs fällt; mit ihm sichert man sich gegen fallende Kurse ab.</p>`,
          T`<p>\(\max(K - S_T,\ 0) = \max(${L1.put.K} - ${L1.put.st},\ 0) = ${PUT1}\) euros. A put gains when the price falls; it protects against falling prices.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Das <strong>Auszahlungsdiagramm</strong> zeigt für jeden Endkurs \(S_T\) die Auszahlung (blau) und den Gewinn nach Abzug der Prämie (orange). Wähle Call oder Put, verschiebe \(K\) und die Prämie, und zieh mindestens dreimal einen zufälligen Endkurs.</p>`,
          T`<p>The <strong>payoff diagram</strong> shows, for every final price \(S_T\), the payoff (blue) and the profit after the premium (orange). Choose call or put, move \(K\) and the premium, and draw a random final price at least three times.</p>`),
        widget: payoffDiagram,
        explain: L(T`<p>Der Call ist links von \(K\) flach bei 0 und steigt rechts davon mit Steigung 1, der Put umgekehrt. Die Gewinnlinie liegt um die Prämie tiefer; wo sie die Null kreuzt, liegt der <strong>Break-even</strong>.</p>`,
          T`<p>The call is flat at 0 left of \(K\) and rises with slope 1 to its right; the put the other way round. The profit line lies lower by the premium; where it crosses zero is the <strong>break-even</strong>.</p>`)
      },
      {
        type: 'number',
        given: L(`Call mit K = ${eur(L1.be.K)} und Prämie ${eur(L1.be.prem)}; Gewinn = Auszahlung − Prämie.`, `Call with K = ${eur(L1.be.K)} and premium ${eur(L1.be.prem)}; profit = payoff − premium.`),
        body: L(T`<p>Bei welchem Endkurs \(S_T\) macht der Käufer dieses Calls weder Gewinn noch Verlust – wo kreuzt seine Gewinnlinie die Null?</p>`, T`<p>At which final price \(S_T\) does the buyer of this call make neither a profit nor a loss – where does his profit line cross zero?</p>`),
        answer: BE1,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: L1.be.K - L1.be.prem, message: L('Das wäre der Break-even eines Puts: K − Prämie.', 'That would be the break-even of a put: K − premium.') },
          { value: L1.be.K, message: L('Bei S_T = K zahlt der Call 0 – die Prämie ist dann ganz verloren.', 'At S_T = K the call pays 0 – the premium is then lost entirely.') }
        ],
        scaffold: {
          body: L('<p>Wie groß muss die Auszahlung am Break-even sein?</p>', '<p>How large must the payoff be at the break-even?</p>'),
          options: [{ value: 'prem', label: eur(L1.be.prem) }, { value: 'zero', label: eur(0) }, { value: 'K', label: eur(L1.be.K) }],
          answer: 'prem',
          explain: L('Sie muss genau die Prämie zurückbringen.', 'It must bring back exactly the premium.')
        },
        explain: L(T`<p>\(S_T - ${L1.be.K} = ${L1.be.prem}\), also \(S_T = ${BE1}\) €. Darüber gewinnt der Käufer, darunter verliert er – höchstens die ${eur(L1.be.prem)} Prämie.</p>`,
          T`<p>\(S_T - ${L1.be.K} = ${L1.be.prem}\), so \(S_T\) = €${BE1}. Above it the buyer gains, below it he loses – at most the ${eur(L1.be.prem)} premium.</p>`)
      },
      {
        type: 'number',
        given: L(`Put mit K = ${eur(L1.putLoss.K)} und Prämie ${eur(L1.putLoss.prem)}.`, `Put with K = ${eur(L1.putLoss.K)} and premium ${eur(L1.putLoss.prem)}.`),
        body: L(`<p>Am Ende steht die Aktie bei ${eur(L1.putLoss.st)}. Wie groß ist der Gewinn des Put-Käufers (negativ bei Verlust)?</p>`, `<p>At the end the share stands at ${eur(L1.putLoss.st)}. What is the put buyer’s profit (negative for a loss)?</p>`),
        answer: PUTLOSS,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: (L1.putLoss.K - L1.putLoss.st) - L1.putLoss.prem, message: L('Der Put zahlt nicht K − S_T < 0: Du verzichtest einfach. Verloren ist nur die Prämie.', 'The put does not pay K − S_T < 0: you simply let it lapse. Only the premium is lost.') },
          { value: (L1.putLoss.st - L1.putLoss.K) - L1.putLoss.prem, message: L('So rechnet man den Gewinn eines Calls. Ein Put zahlt bei steigendem Kurs nichts.', 'That is how a call’s profit works. A put pays nothing when the price rises.') },
          { value: -PUTLOSS, message: L('Vorzeichen: Der Käufer hat die Prämie bezahlt und bekommt nichts zurück.', 'Sign: the buyer paid the premium and gets nothing back.') }
        ],
        explain: L(`<p>Der Put verfällt wertlos (Auszahlung 0 €); verloren ist die Prämie: ${eur(PUTLOSS)}. Mehr kann der Käufer einer Option nie verlieren.</p>`,
          `<p>The put expires worthless (payoff €0); the premium is lost: ${eur(PUTLOSS)}. The buyer of an option can never lose more than that.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Als Market Maker verkaufst du einem Kunden einen Call mit \(K = ${L1.sold.K}\) € für ${eur(L1.sold.prem)}. Am Ende zahlst du ihm \(\max(S_T - ${L1.sold.K},\ 0)\). Wie viel kannst du mit diesem Geschäft höchstens verlieren?</p>`,
          T`<p>As a market maker you sell a client a call with \(K\) = €${L1.sold.K} for ${eur(L1.sold.prem)}. At the end you pay him \(\max(S_T - ${L1.sold.K},\ 0)\). How much can you lose at most on this trade?</p>`),
        options: [
          { value: 'prem', label: L(`${eur(L1.sold.prem)}, die Prämie`, `${eur(L1.sold.prem)}, the premium`), why: L('Die Prämie ist dein Gewinn im besten Fall. Verlieren kannst du, wenn die Aktie steigt.', 'The premium is your profit in the best case. You lose when the share rises.') },
          { value: 'put', label: eur(L1.sold.K - L1.sold.prem), why: L(`Das wäre der größte Verlust eines Put-Verkäufers, wenn die Aktie auf 0 fällt (${L1.sold.K} − ${L1.sold.prem}). Ein Call-Verkäufer verliert bei steigenden Kursen.`, `That would be the largest loss of a put seller, if the share falls to 0 (${L1.sold.K} − ${L1.sold.prem}). A call seller loses when prices rise.`) },
          { value: 'inf', label: L('Unbegrenzt viel', 'Without limit') },
          { value: 'K', label: eur(L1.sold.K), why: L(`Nach oben hat der Kurs keine Grenze – bei ${eur(300)} zahlst du schon ${eur(callPay(300, L1.sold.K))} aus.`, `There is no upper limit for the price – at ${eur(300)} you already pay out ${eur(callPay(300, L1.sold.K))}.`) }
        ],
        answer: 'inf',
        explain: L(`<p>Steigt die Aktie auf ${eur(200)}, zahlst du ${eur(callPay(200, L1.sold.K))} aus und hast ${eur(L1.sold.prem)} eingenommen: ${eur(SELLER_AT[0])}; bei ${eur(300)} sind es ${eur(SELLER_AT[1])}. Der Verkäufer eines Calls trägt ein unbegrenztes Risiko – deshalb sichert ein Market Maker es ab. Wie, zeigen die Lektionen 3 und 5.</p>`,
          `<p>If the share rises to ${eur(200)}, you pay out ${eur(callPay(200, L1.sold.K))} and took in ${eur(L1.sold.prem)}: ${eur(SELLER_AT[0])}; at ${eur(300)} it is ${eur(SELLER_AT[1])}. The seller of a call carries an unlimited risk – which is why a market maker hedges it. Lessons 3 and 5 show how.</p>`)
      },
      {
        type: 'number',
        given: L(`Du hast als Market Maker ${L1.sold.n} Calls mit K = ${eur(L1.sold.K)} zu je ${eur(L1.sold.prem)} verkauft; jeder Call bezieht sich auf eine Aktie.`, `As a market maker you sold ${L1.sold.n} calls with K = ${eur(L1.sold.K)} at ${eur(L1.sold.prem)} each; each call is on one share.`),
        body: L(`<p>Am Ende steht die Aktie bei ${eur(L1.sold.st)}. Wie groß ist dein Gewinn aus den ${L1.sold.n} Calls (negativ bei Verlust)?</p>`, `<p>At the end the share stands at ${eur(L1.sold.st)}. What is your profit from the ${L1.sold.n} calls (negative for a loss)?</p>`),
        answer: SOLD,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: -SOLD, message: L('Du bist Verkäufer: Die Auszahlung zahlst du, die Prämie hast du bekommen.', 'You are the seller: you pay the payoff and received the premium.') },
          { value: L1.sold.n * L1.sold.prem, message: L('Die Prämien hast du eingenommen, aber die Calls sind im Geld: Du zahlst pro Stück aus.', 'You took in the premiums, but the calls are in the money: you pay out on each one.') },
          { value: -L1.sold.n * SOLD_PAY, message: L(`Die Prämien von ${L1.sold.n} · ${eur(L1.sold.prem)} hast du schon eingenommen.`, `You already took in premiums of ${L1.sold.n} · ${eur(L1.sold.prem)}.`) },
          { value: SOLD_PER, message: L(`Das ist der Gewinn pro Call; du hast ${L1.sold.n} verkauft.`, `That is the profit per call; you sold ${L1.sold.n}.`) }
        ],
        scaffold: {
          body: L('<p>Wie viel zahlst du pro Call am Ende aus?</p>', '<p>How much do you pay out per call at the end?</p>'),
          options: [{ value: 'pay', label: eur(SOLD_PAY) }, { value: 'net', label: eur(Math.abs(SOLD_PER)) }, { value: 'zero', label: eur(0) }],
          answer: 'pay',
          explain: L(T`\(\max(${L1.sold.st} - ${L1.sold.K},\ 0) = ${SOLD_PAY}\) € pro Call.`, T`\(\max(${L1.sold.st} - ${L1.sold.K},\ 0) = ${SOLD_PAY}\) euros per call.`)
        },
        explain: L(`<p>Pro Call: +${eur(L1.sold.prem)} Prämie, −${eur(SOLD_PAY)} Auszahlung, also ${eur(SOLD_PER)}. Für ${L1.sold.n} Calls: ${eur(SOLD)}.</p>`,
          `<p>Per call: +${eur(L1.sold.prem)} premium, −${eur(SOLD_PAY)} payoff, so ${eur(SOLD_PER)}. For ${L1.sold.n} calls: ${eur(SOLD)}.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Ein Put mit Ausübungspreis ${eur(L1.nhPut.K)} kostet ${eur(L1.nhPut.prem)}. Am Ende steht die Aktie bei ${eur(L1.nhPut.st)}. Wie groß ist der Gewinn des Käufers?</p>`,
          `<p>A put with a strike of ${eur(L1.nhPut.K)} costs ${eur(L1.nhPut.prem)}. At the end the share stands at ${eur(L1.nhPut.st)}. What is the buyer’s profit?</p>`),
        answer: NH1A,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: NH1A_PAY, message: L('Das ist die Auszahlung; die Prämie fehlt noch.', 'That is the payoff; the premium is still missing.') },
          { value: -L1.nhPut.prem, message: L('Der Kurs liegt unter K: Der Put zahlt aus.', 'The price is below K: the put pays out.') },
          { value: NH1A_PAY + L1.nhPut.prem, message: L('Die Prämie wird abgezogen, nicht addiert.', 'The premium is subtracted, not added.') }
        ],
        explain: L(T`<p>Auszahlung \(\max(${L1.nhPut.K} - ${L1.nhPut.st},\ 0) = ${NH1A_PAY}\) €, minus ${eur(L1.nhPut.prem)} Prämie: ${eur(NH1A)} Gewinn.</p>`,
          T`<p>Payoff \(\max(${L1.nhPut.K} - ${L1.nhPut.st},\ 0) = ${NH1A_PAY}\) euros, minus the ${eur(L1.nhPut.prem)} premium: a profit of ${eur(NH1A)}.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Du kaufst einen Call und einen Put, beide mit K = ${eur(L1.nhStraddle.K)} und gleicher Laufzeit, für zusammen ${eur(L1.nhStraddle.cost)}. Am Ende steht die Aktie bei ${eur(L1.nhStraddle.st)}. Wie groß ist dein Gewinn (negativ bei Verlust)?</p>`,
          `<p>You buy a call and a put, both with K = ${eur(L1.nhStraddle.K)} and the same expiry, for ${eur(L1.nhStraddle.cost)} together. At the end the share stands at ${eur(L1.nhStraddle.st)}. What is your profit (negative for a loss)?</p>`),
        answer: NH1B,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: NH1B_CALL + NH1B_PUT, message: L('Das ist die Auszahlung; die Prämie fehlt noch.', 'That is the payoff; the premium is still missing.') },
          { value: -L1.nhStraddle.cost, message: L('Der Put ist im Geld und zahlt aus.', 'The put is in the money and pays out.') },
          { value: -NH1B_PUT - L1.nhStraddle.cost, message: L(`Die ${eur(NH1B_PUT)} aus dem Put bekommst du; abgezogen wird nur die Prämie von ${eur(L1.nhStraddle.cost)}.`, `You receive the ${eur(NH1B_PUT)} from the put; only the premium of ${eur(L1.nhStraddle.cost)} is subtracted.`) }
        ],
        explain: L(`<p>Call: 0 €; Put: ${eur(L1.nhStraddle.K)} − ${eur(L1.nhStraddle.st)} = ${eur(NH1B_PUT)}. Gewinn ${eur(NH1B_PUT)} − ${eur(L1.nhStraddle.cost)} = ${eur(NH1B)}. Diese Kombination heißt Straddle: Sie gewinnt, wenn sich der Kurs weit von K entfernt, egal in welche Richtung – eine Wette auf Schwankung.</p>`,
          `<p>Call: €0; put: ${eur(L1.nhStraddle.K)} − ${eur(L1.nhStraddle.st)} = ${eur(NH1B_PUT)}. Profit ${eur(NH1B_PUT)} − ${eur(L1.nhStraddle.cost)} = ${eur(NH1B)}. This combination is called a straddle: it gains when the price moves far from K, in either direction – a bet on movement.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: No arbitrage and put–call parity
  // =====================================================================

  const L2 = {
    hook: { buy: 99, sell: 101 },
    pair: { a: 50, b: 48 },
    disc: { r: 0.05, T: 1, pay: 100 },
    K: 100, up: 130, down: 80,
    par: { S: 100, K: 100, r: 0.05, T: 1, C: 10.45 },
    arb: { C: 12, P: 5.57 },
    nh: { S: 50, K: 55, r: 0.04, T: 0.5, P: 6.1 },
    atm: 80
  };
  const DISC1 = Math.exp(-L2.disc.r * L2.disc.T);
  const PV100 = L2.disc.pay * DISC1;
  const PAR_KD = L2.par.K * Math.exp(-L2.par.r * L2.par.T);
  const PAR_P = L2.par.C - L2.par.S + PAR_KD;
  const ARB_LHS = L2.arb.C - L2.arb.P;
  const ARB_RHS = L2.par.S - PAR_KD;
  const ARB_GAIN = L2.arb.C - L2.arb.P - L2.par.S + PAR_KD;
  const NH2_KD = L2.nh.K * Math.exp(-L2.nh.r * L2.nh.T);
  const NH2_C = L2.nh.P + L2.nh.S - NH2_KD;
  // The no-arbitrage relation, restated on the cards that use it.
  const PARITY_GIVEN = L(T`Put-Call-Parität für europäische Optionen auf eine Aktie ohne Dividende: \(C - P = S - K e^{-rT}\).`,
    T`Put–call parity for European options on a share without dividends: \(C - P = S - K e^{-rT}\).`);

  SL.registerCardLesson({
    id: 'm7-paritaet',
    area: AREA,
    level: 7,
    order: 2,
    title: L('Kein Arbitrage und Put-Call-Parität', 'No arbitrage and put–call parity'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(`<p>Händlerin A verkauft dir eine Aktie für ${eur(L2.hook.buy)}. Händler B kauft dir dieselbe Aktie im selben Moment für ${eur(L2.hook.sell)} ab. Was tust du?</p>`,
          `<p>Dealer A sells you a share for ${eur(L2.hook.buy)}. Dealer B buys the same share from you at the same moment for ${eur(L2.hook.sell)}. What do you do?</p>`),
        options: [
          { value: 'both', label: L('Bei A kaufen und sofort an B verkaufen', 'Buy from A and sell to B at once'), why: L(`Genau: ${eur(L2.hook.sell - L2.hook.buy)} ohne Risiko und ohne eigenes Geld.`, `Exactly: ${eur(L2.hook.sell - L2.hook.buy)} without risk and without money of your own.`) },
          { value: 'wait', label: L('Bei A kaufen und abwarten, ob die Aktie steigt', 'Buy from A and wait to see whether the share rises'), why: L('Möglich – aber dann trägst du Risiko. Es gibt etwas Besseres.', 'Possible – but then you carry risk. There is something better.') },
          { value: 'none', label: L('Nichts – zwei Preise für eine Aktie sind normal', 'Nothing – two prices for one share are normal'), why: L('Normal ist ein kleiner Abstand zwischen Geld- und Briefkurs desselben Händlers. Hier verkauft A aber billiger, als B kauft.', 'What is normal is a small gap between one dealer’s bid and ask. Here, though, A sells for less than B buys.') }
        ],
        explain: L(`<p>Kaufen zu ${eur(L2.hook.buy)}, verkaufen zu ${eur(L2.hook.sell)}: ${eur(L2.hook.sell - L2.hook.buy)} Gewinn, sicher und ohne eigenes Kapital. Das heißt <strong>Arbitrage</strong>. In einem funktionierenden Markt verschwindet sie sofort – alle handeln so, bis die Preise passen. Die Bewertung von Optionen beruht auf dieser Annahme: <strong>keine Arbitrage</strong>.</p>`,
          `<p>Buy at ${eur(L2.hook.buy)}, sell at ${eur(L2.hook.sell)}: a profit of ${eur(L2.hook.sell - L2.hook.buy)}, certain and without capital of your own. This is called <strong>arbitrage</strong>. In a working market it vanishes at once – everyone trades like this until the prices fit. Option pricing rests on this assumption: <strong>no arbitrage</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L(`<p>Zwei Portfolios A und B zahlen in einem Jahr in jedem denkbaren Fall genau denselben Betrag. Heute kostet A ${eur(L2.pair.a)}, B ${eur(L2.pair.b)}. Du darfst auch verkaufen, was du nicht besitzt (leerverkaufen). Wie verdienst du ohne Risiko?</p>`,
          `<p>Two portfolios A and B pay exactly the same amount in one year, in every conceivable case. Today A costs ${eur(L2.pair.a)}, B ${eur(L2.pair.b)}. You may also sell what you do not own (short selling). How do you earn without risk?</p>`),
        options: [
          { value: 'sellA', label: L(`B kaufen, A verkaufen: heute +${eur(L2.pair.a - L2.pair.b)}, in einem Jahr heben sich die Zahlungen auf`, `Buy B, sell A: +${eur(L2.pair.a - L2.pair.b)} today, in one year the payments cancel`) },
          { value: 'buyA', label: L('A kaufen, B verkaufen', 'Buy A, sell B'), why: L(`Dann zahlst du heute ${eur(L2.pair.a - L2.pair.b)} drauf – und in einem Jahr gleicht es sich nur aus.`, `Then you pay ${eur(L2.pair.a - L2.pair.b)} extra today – and in one year it merely cancels.`) },
          { value: 'both', label: L('Beide kaufen', 'Buy both'), why: L(`Dann zahlst du ${eur(L2.pair.a + L2.pair.b)} für zwei gleiche Zahlungen – kein sicherer Gewinn.`, `Then you pay ${eur(L2.pair.a + L2.pair.b)} for two equal payments – no certain profit.`) }
        ],
        answer: 'sellA',
        explain: L('<p>Was in jedem Fall dasselbe zahlt, muss heute dasselbe kosten – sonst gibt es Arbitrage. Mit dieser einen Regel leiten wir gleich eine Beziehung zwischen Call und Put her, ganz ohne Wahrscheinlichkeiten.</p>',
          '<p>What pays the same in every case must cost the same today – otherwise there is arbitrage. With this one rule we shall now derive a relation between call and put, without any probabilities.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Die Bank verzinst Geld stetig mit dem Zins \(r\): Aus 1 € werden in \(T\) Jahren \(e^{rT}\) €. Wie viel musst du heute anlegen, damit du bei \(r = ${tex(L2.disc.r * 100)}\,\%\) in einem Jahr genau ${eur(L2.disc.pay)} hast?</p>`,
          T`<p>The bank pays continuous interest at the rate \(r\): €1 grows to \(e^{rT}\) euros in \(T\) years. How much must you invest today to have exactly ${eur(L2.disc.pay)} in one year at \(r = ${tex(L2.disc.r * 100)}\%\)?</p>`),
        answer: PV100,
        tol: { rel: 0.002, abs: 0.01 },
        unit: '€',
        percentHint: false,
        answerText: L(`≈ ${num(PV100, 2)} €`, `≈ €${num(PV100, 2)}`),
        mistakes: [
          { value: L2.disc.pay * (1 - L2.disc.r), message: L(T`\(100 \cdot (1 - r)\) ist nur eine Näherung. Gesucht ist \(x\) mit \(x \cdot e^{0{,}05} = 100\).`, T`\(100 \cdot (1 - r)\) is only an approximation. You want \(x\) with \(x \cdot e^{0.05} = 100\).`) },
          { value: L2.disc.pay / (1 + L2.disc.r), message: L('Das wäre jährliche Verzinsung. Hier wird stetig verzinst: mal e^(−0,05).', 'That would be annual compounding. Here interest is continuous: times e^(−0.05).') },
          { value: L2.disc.pay / DISC1, message: L('Das ist, was 100 € heute in einem Jahr wert sind. Gefragt ist der umgekehrte Weg.', 'That is what €100 today is worth in one year. The question asks for the other direction.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Gleichung beschreibt den gesuchten Betrag \(x\)?</p>`, T`<p>Which equation describes the amount \(x\) you are looking for?</p>`),
          options: [
            { value: 'right', label: texLabel(T`x \cdot e^{${tex(L2.disc.r)}} = ${L2.disc.pay}`) },
            { value: 'times', label: texLabel(T`x = ${L2.disc.pay} \cdot e^{${tex(L2.disc.r)}}`) },
            { value: 'minus', label: texLabel(T`x = ${L2.disc.pay} - ${tex(L2.disc.r * 100)}`) }
          ],
          answer: 'right',
          explain: L(T`Angelegt wächst \(x\) auf \(x\,e^{${tex(L2.disc.r)}}\); das soll 100 sein.`, T`Invested, \(x\) grows to \(x\,e^{${tex(L2.disc.r)}}\); that should be 100.`)
        },
        explain: L(T`<p>\(x \cdot e^{${tex(L2.disc.r)}} = ${L2.disc.pay}\), also \(x = ${L2.disc.pay}\,e^{-${tex(L2.disc.r)}} \approx ${tex(PV100, 2)}\) €. Das ist der <strong>Barwert</strong> von ${eur(L2.disc.pay)} in einem Jahr. Allgemein ist ein Betrag \(K\), der zur Zeit \(T\) gezahlt wird, heute \(K e^{-rT}\) wert.</p>`,
          T`<p>\(x \cdot e^{${tex(L2.disc.r)}} = ${L2.disc.pay}\), so \(x = ${L2.disc.pay}\,e^{-${tex(L2.disc.r)}} \approx ${tex(PV100, 2)}\) euros. This is the <strong>present value</strong> of ${eur(L2.disc.pay)} in one year. In general, an amount \(K\) paid at time \(T\) is worth \(K e^{-rT}\) today.</p>`)
      },
      {
        type: 'number',
        given: L(`Call mit K = ${eur(L2.K)}; eine Anlage, die am Ende genau K = ${eur(L2.K)} zahlt (heute kostet sie K e^(−rT)).`, `Call with K = ${eur(L2.K)}; an investment that pays exactly K = ${eur(L2.K)} at the end (today it costs K e^(−rT)).`),
        body: L(T`<p>Portfolio A besteht aus dem Call und der Anlage. Was ist A am Ende wert, wenn \(S_T = ${L2.up}\) €?</p>`, T`<p>Portfolio A consists of the call and the investment. What is A worth at the end if \(S_T\) = €${L2.up}?</p>`),
        answer: callPay(L2.up, L2.K) + L2.K,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: callPay(L2.up, L2.K), message: L(`Die ${eur(L2.K)} aus der Anlage gehören auch zu A.`, `The ${eur(L2.K)} from the investment belong to A as well.`) },
          { value: L2.up + L2.K, message: L(`Der Call zahlt S_T − K = ${eur(callPay(L2.up, L2.K))}, nicht ${eur(L2.up)}.`, `The call pays S_T − K = ${eur(callPay(L2.up, L2.K))}, not ${eur(L2.up)}.`) }
        ],
        explain: L(`<p>Call ${eur(callPay(L2.up, L2.K))} + Anlage ${eur(L2.K)} = ${eur(callPay(L2.up, L2.K) + L2.K)}, also genau S_T. Bei S_T = ${eur(L2.down)} dagegen: Call 0 € + ${eur(L2.K)} = ${eur(L2.K)}, also K. Allgemein ist A am Ende max(S_T, K) wert.</p>`,
          `<p>Call ${eur(callPay(L2.up, L2.K))} + investment ${eur(L2.K)} = ${eur(callPay(L2.up, L2.K) + L2.K)}, exactly S_T. At S_T = ${eur(L2.down)}, on the other hand: call €0 + ${eur(L2.K)} = ${eur(L2.K)}, that is K. In general, A is worth max(S_T, K) at the end.</p>`)
      },
      {
        type: 'number',
        given: L(`Put mit K = ${eur(L2.K)}, gleiche Laufzeit wie der Call.`, `Put with K = ${eur(L2.K)}, the same expiry as the call.`),
        body: L(T`<p>Portfolio B besteht aus dem Put und einer Aktie. Was ist B am Ende wert, wenn \(S_T = ${L2.down}\) €?</p>`, T`<p>Portfolio B consists of the put and one share. What is B worth at the end if \(S_T\) = €${L2.down}?</p>`),
        answer: putPay(L2.down, L2.K) + L2.down,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: L2.down, message: L(`Der Put zahlt bei ${eur(L2.down)} noch ${eur(putPay(L2.down, L2.K))} aus.`, `At ${eur(L2.down)} the put still pays out ${eur(putPay(L2.down, L2.K))}.`) },
          { value: putPay(L2.down, L2.K), message: L(`Die Aktie selbst ist auch noch ${eur(L2.down)} wert.`, `The share itself is still worth ${eur(L2.down)} too.`) }
        ],
        explain: L(`<p>Put ${eur(putPay(L2.down, L2.K))} + Aktie ${eur(L2.down)} = ${eur(L2.K)}, also K. Bei S_T = ${eur(L2.up)}: Put 0 € + Aktie ${eur(L2.up)} = ${eur(L2.up)}, also S_T. Auch B ist am Ende max(S_T, K) wert – genau wie A.</p>`,
          `<p>Put ${eur(putPay(L2.down, L2.K))} + share ${eur(L2.down)} = ${eur(L2.K)}, that is K. At S_T = ${eur(L2.up)}: put €0 + share ${eur(L2.up)} = ${eur(L2.up)}, that is S_T. B, too, is worth max(S_T, K) at the end – just like A.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Prüfe es für alle Endkurse: Die breite blaue Linie ist der Wert von A (Call + Anlage, die K zahlt), die orange gestrichelte der Wert von B (Put + Aktie). Zieh mindestens dreimal einen zufälligen Endkurs oder verschiebe ihn.</p>',
          '<p>Check it for every final price: the wide blue line is the value of A (call + an investment paying K), the dashed orange one the value of B (put + share). Draw a random final price at least three times or move it.</p>'),
        widget: parityPortfolios,
        explain: L('<p>Die beiden Linien liegen für jeden Endkurs genau übereinander: A und B zahlen immer max(S_T, K).</p>', '<p>The two lines lie exactly on top of each other for every final price: A and B always pay max(S_T, K).</p>')
      },
      {
        type: 'choice',
        given: L(T`A = Call + Anlage, die \(K\) zahlt (heute \(K e^{-rT}\)); B = Put + eine Aktie; gleiches \(K\), gleiche Laufzeit; beide zahlen am Ende in jedem Fall \(\max(S_T, K)\).`,
          T`A = call + an investment paying \(K\) (today \(K e^{-rT}\)); B = put + one share; the same \(K\) and expiry; both pay \(\max(S_T, K)\) at the end in every case.`),
        body: L(T`<p>Was folgt daraus für die heutigen Preise \(C\) (Call), \(P\) (Put) und \(S\) (Aktie)?</p>`, T`<p>What follows for today’s prices \(C\) (call), \(P\) (put) and \(S\) (share)?</p>`),
        options: [
          { value: 'parity', label: texLabel(T`C + K e^{-rT} = P + S`) },
          { value: 'nodisc', label: texLabel(T`C + K = P + S`), why: L(T`Die \(K\) Euro kommen erst am Ende; heute kostet die Anlage nur \(K e^{-rT}\).`, T`The \(K\) euros arrive only at the end; today the investment costs only \(K e^{-rT}\).`) },
          { value: 'equal', label: texLabel(T`C = P`), why: L(T`Das gälte nur, wenn \(S = K e^{-rT}\). Im Allgemeinen unterscheiden sich Call und Put.`, T`That would hold only if \(S = K e^{-rT}\). In general call and put differ.`) },
          { value: 'prob', label: L('Nichts – dazu braucht man die Wahrscheinlichkeiten der Endkurse', 'Nothing – that needs the probabilities of the final prices'), why: L('Gerade nicht: A und B zahlen in jedem Fall dasselbe, ganz egal, wie wahrscheinlich welcher Kurs ist.', 'Precisely not: A and B pay the same in every case, however likely each price is.') }
        ],
        answer: 'parity',
        explain: L(T`<p>Gleiche Auszahlung in jedem Fall heißt gleicher Preis heute: \(C + K e^{-rT} = P + S\). Umgestellt ist das die <strong>Put-Call-Parität</strong></p>\[C - P = S - K e^{-rT}.\]<p>Sie gilt für europäische Optionen auf eine Aktie ohne Dividende – ohne jedes Modell für den Kurs.</p>`,
          T`<p>The same payoff in every case means the same price today: \(C + K e^{-rT} = P + S\). Rearranged, this is <strong>put–call parity</strong></p>\[C - P = S - K e^{-rT}.\]<p>It holds for European options on a share without dividends – without any model for the price.</p>`)
      },
      {
        type: 'number',
        given: PARITY_GIVEN,
        body: L(T`<p>\(S = ${L2.par.S}\) €, \(K = ${L2.par.K}\) €, \(r = ${tex(L2.par.r * 100)}\,\%\), \(T = ${L2.par.T}\) Jahr. Der Call kostet ${eur(L2.par.C)}. Was muss der Put kosten?</p>`,
          T`<p>\(S\) = €${L2.par.S}, \(K\) = €${L2.par.K}, \(r = ${tex(L2.par.r * 100)}\%\), \(T = ${L2.par.T}\) year. The call costs ${eur(L2.par.C)}. What must the put cost?</p>`),
        answer: PAR_P,
        unit: '€',
        percentHint: false,
        mistakes: distinct(PAR_P, [
          { value: L2.par.C, message: L(T`Mit \(K\) statt \(K e^{-rT}\) käme \(P = C\) heraus. Aber \(K\) wird erst in einem Jahr gezahlt: abzinsen.`, T`With \(K\) instead of \(K e^{-rT}\) you would get \(P = C\). But \(K\) is paid only in a year: discount it.`) },
          { value: -PAR_P, message: L(T`Vorzeichen: \(P = C - S + K e^{-rT}\).`, T`Sign: \(P = C - S + K e^{-rT}\).`) },
          { value: L2.par.C + L2.par.S - PAR_KD, message: L(T`Umgestellt ist \(P = C - (S - K e^{-rT})\), nicht plus.`, T`Rearranged, \(P = C - (S - K e^{-rT})\), not plus.`) }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist \(K e^{-rT}\) hier?</p>`, T`<p>What is \(K e^{-rT}\) here?</p>`),
          options: [{ value: 'right', label: eur2(PAR_KD) }, { value: 'K', label: eur2(L2.par.K) }, { value: 'up', label: eur2(L2.par.K / Math.exp(-L2.par.r * L2.par.T)) }],
          answer: 'right',
          explain: L(T`\(${L2.par.K}\,e^{-${tex(L2.par.r)}} \approx ${tex(PAR_KD, 2)}\) €.`, T`\(${L2.par.K}\,e^{-${tex(L2.par.r)}} \approx ${tex(PAR_KD, 2)}\) euros.`)
        },
        explain: L(T`<p>\(P = C - S + K e^{-rT} = ${tex(L2.par.C)} - ${L2.par.S} + ${tex(PAR_KD, 2)} \approx ${tex(PAR_P, 2)}\) €.</p>`,
          T`<p>\(P = C - S + K e^{-rT} = ${tex(L2.par.C)} - ${L2.par.S} + ${tex(PAR_KD, 2)} \approx ${tex(PAR_P, 2)}\) euros.</p>`)
      },
      {
        type: 'choice',
        given: L(`S = ${eur(L2.par.S)}, K = ${eur(L2.par.K)}, K e^(−rT) = ${eur2(PAR_KD)}; Call und Put mit gleicher Laufzeit.`, `S = ${eur(L2.par.S)}, K = ${eur(L2.par.K)}, K e^(−rT) = ${eur2(PAR_KD)}; call and put with the same expiry.`) + ' ' + PARITY_GIVEN,
        body: L(`<p>Am Markt kostet der Call ${eur2(L2.arb.C)}, der Put ${eur2(L2.arb.P)}. Wie sicherst du dir einen risikolosen Gewinn?</p>`, `<p>On the market the call costs ${eur2(L2.arb.C)}, the put ${eur2(L2.arb.P)}. How do you lock in a riskless profit?</p>`),
        options: [
          { value: 'sellC', label: L(`Call verkaufen; Put und Aktie kaufen; ${eur2(PAR_KD)} leihen`, `Sell the call; buy the put and the share; borrow ${eur2(PAR_KD)}`) },
          { value: 'buyC', label: L(`Call kaufen; Put und Aktie verkaufen; ${eur2(PAR_KD)} anlegen`, `Buy the call; sell the put and the share; invest ${eur2(PAR_KD)}`), why: L('Das ist die Gegenrichtung: Du kaufst das zu teure Paket und verlierst den Unterschied.', 'That is the opposite direction: you buy the overpriced package and lose the difference.') },
          { value: 'callOnly', label: L('Nur den Call verkaufen und abwarten', 'Only sell the call and wait'), why: L('Ohne Gegengeschäfte trägst du das volle Risiko eines Call-Verkäufers – unbegrenzt.', 'Without the offsetting trades you carry the full risk of a call seller – without limit.') }
        ],
        answer: 'sellC',
        explain: L(T`<p>Die linke Seite \(C - P = ${tex(ARB_LHS, 2)}\) € ist größer als \(S - K e^{-rT} \approx ${tex(ARB_RHS, 2)}\) €: Der Call ist im Vergleich zum Put zu teuer. Also verkaufst du A (Call + Anlage) und kaufst B (Put + Aktie); die Anlage verkaufen heißt: \(K e^{-rT}\) leihen. Am Ende heben sich alle Zahlungen auf – was du heute einnimmst, bleibt.</p>`,
          T`<p>The left side \(C - P = ${tex(ARB_LHS, 2)}\) euros is larger than \(S - K e^{-rT} \approx ${tex(ARB_RHS, 2)}\) euros: the call is too expensive relative to the put. So you sell A (call + investment) and buy B (put + share); selling the investment means borrowing \(K e^{-rT}\). At the end all payments cancel – what you take in today stays.</p>`)
      },
      {
        type: 'number',
        given: L(`Am Markt: Call ${eur2(L2.arb.C)}, Put ${eur2(L2.arb.P)}, Aktie ${eur(L2.par.S)}; K e^(−rT) = ${eur2(PAR_KD)}. Du verkaufst den Call, kaufst Put und Aktie und leihst ${eur2(PAR_KD)}.`,
          `On the market: call ${eur2(L2.arb.C)}, put ${eur2(L2.arb.P)}, share ${eur(L2.par.S)}; K e^(−rT) = ${eur2(PAR_KD)}. You sell the call, buy the put and the share and borrow ${eur2(PAR_KD)}.`),
        body: L('<p>Wie viel Euro nimmst du dabei heute pro Satz netto ein – risikolos, weil sich am Ende alles aufhebt?</p>', '<p>How many euros do you take in net today per set – without risk, because everything cancels at the end?</p>'),
        answer: ARB_GAIN,
        unit: '€',
        percentHint: false,
        mistakes: distinct(ARB_GAIN, [
          { value: ARB_LHS, message: L(`Das ist nur C − P. Die Aktie kostet ${eur(L2.par.S)}, geliehen hast du ${eur2(PAR_KD)}.`, `That is only C − P. The share costs ${eur(L2.par.S)}; you borrowed ${eur2(PAR_KD)}.`) },
          { value: -ARB_GAIN, message: L('Vorzeichen: Den Call verkaufst du (Einnahme), Put und Aktie kaufst du (Ausgabe).', 'Sign: you sell the call (income) and buy the put and the share (spending).') },
          { value: L2.arb.C - L2.arb.P - L2.par.S + L2.par.K, message: L(`Geliehen werden heute ${eur2(PAR_KD)}, nicht ${eur(L2.par.K)}.`, `Today you borrow ${eur2(PAR_KD)}, not ${eur(L2.par.K)}.`) }
        ]),
        explain: L(T`<p>\(${tex(L2.arb.C, 2)} - ${tex(L2.arb.P, 2)} - ${L2.par.S} + ${tex(PAR_KD, 2)} \approx ${tex(ARB_GAIN, 2)}\) €. Options-Market-Maker halten ihre Call- und Put-Quotes über die Parität konsistent – sonst bauen andere genau dieses Geschäft gegen sie.</p>`,
          T`<p>\(${tex(L2.arb.C, 2)} - ${tex(L2.arb.P, 2)} - ${L2.par.S} + ${tex(PAR_KD, 2)} \approx ${tex(ARB_GAIN, 2)}\) euros. Options market makers keep their call and put quotes consistent through parity – otherwise others build exactly this trade against them.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(S = ${L2.nh.S}\) €, \(K = ${L2.nh.K}\) €, \(r = ${tex(L2.nh.r * 100)}\,\%\), \(T = \tfrac12\) Jahr. Der Put kostet ${eur2(L2.nh.P)}. Was kostet der europäische Call mit gleichem \(K\) und gleicher Laufzeit (Aktie ohne Dividende)?</p>`,
          T`<p>\(S\) = €${L2.nh.S}, \(K\) = €${L2.nh.K}, \(r = ${tex(L2.nh.r * 100)}\%\), \(T = \tfrac12\) year. The put costs ${eur2(L2.nh.P)}. What does the European call with the same \(K\) and expiry cost (share without dividends)?</p>`),
        answer: NH2_C,
        unit: '€',
        percentHint: false,
        mistakes: distinct(NH2_C, [
          { value: L2.nh.P + L2.nh.S - L2.nh.K, message: L('K wird erst in einem halben Jahr gezahlt: abzinsen.', 'K is paid only in half a year: discount it.') },
          { value: L2.nh.P - L2.nh.S + NH2_KD, message: L(T`Umgestellt: \(C = P + S - K e^{-rT}\).`, T`Rearranged: \(C = P + S - K e^{-rT}\).`) },
          { value: L2.nh.P + L2.nh.S - L2.nh.K * Math.exp(-L2.nh.r), message: L(T`Die Laufzeit ist ein halbes Jahr: \(rT = ${tex(L2.nh.r * L2.nh.T)}\).`, T`The time to expiry is half a year: \(rT = ${tex(L2.nh.r * L2.nh.T)}\).`) }
        ]),
        explain: L(T`<p>\(C = P + S - K e^{-rT} = ${tex(L2.nh.P, 2)} + ${L2.nh.S} - ${L2.nh.K}\,e^{-${tex(L2.nh.r * L2.nh.T)}} \approx ${tex(L2.nh.P, 2)} + ${L2.nh.S} - ${tex(NH2_KD, 2)} \approx ${tex(NH2_C, 2)}\) €.</p>`,
          T`<p>\(C = P + S - K e^{-rT} = ${tex(L2.nh.P, 2)} + ${L2.nh.S} - ${L2.nh.K}\,e^{-${tex(L2.nh.r * L2.nh.T)}} \approx ${tex(L2.nh.P, 2)} + ${L2.nh.S} - ${tex(NH2_KD, 2)} \approx ${tex(NH2_C, 2)}\) euros.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Der Zins ist 0, und die Aktie steht genau beim Ausübungspreis: \(S = K = ${L2.atm}\) €. Wie verhalten sich die Preise eines europäischen Calls und Puts mit diesem \(K\) und gleicher Laufzeit (Aktie ohne Dividende)?</p>`,
          T`<p>The interest rate is 0 and the share stands exactly at the strike: \(S = K\) = €${L2.atm}. How do the prices of a European call and put with this \(K\) and the same expiry compare (share without dividends)?</p>`),
        options: [
          { value: 'eq', label: L('Gleich teuer', 'Equally expensive') },
          { value: 'call', label: L('Der Call ist teurer', 'The call is more expensive'), why: L(T`Mit \(r = 0\) und \(S = K\) ist \(S - K e^{-rT} = 0\), also \(C - P = 0\).`, T`With \(r = 0\) and \(S = K\), \(S - K e^{-rT} = 0\), so \(C - P = 0\).`) },
          { value: 'put', label: L('Der Put ist teurer', 'The put is more expensive'), why: L(T`Mit \(r = 0\) und \(S = K\) ist \(S - K e^{-rT} = 0\), also \(C - P = 0\).`, T`With \(r = 0\) and \(S = K\), \(S - K e^{-rT} = 0\), so \(C - P = 0\).`) },
          { value: 'sig', label: L('Das hängt von der Volatilität ab', 'That depends on the volatility'), why: L(T`Die Volatilität bestimmt die Höhe beider Preise – aber nicht ihre Differenz: \(C - P = S - K e^{-rT}\).`, T`The volatility sets the level of both prices – but not their difference: \(C - P = S - K e^{-rT}\).`) }
        ],
        answer: 'eq',
        explain: L(T`<p>\(C - P = S - K e^{-rT} = ${L2.atm} - ${L2.atm} = 0\). Ob die Aktie stark oder schwach schwankt: Call und Put kosten dann gleich viel.</p>`,
          T`<p>\(C - P = S - K e^{-rT} = ${L2.atm} - ${L2.atm} = 0\). Whether the share moves a lot or a little: call and put then cost the same.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: Replicating instead of guessing
  // =====================================================================

  const L3 = {
    base: REP_SCEN[0],   // today €100; €120 or €90 at the end; call with K = €100 (also the widget's first scenario)
    offer: 10,           // the client's bid: the mean payoff at 50 : 50
    R: 1.05,
    wide: REP_SCEN[1],   // €130 or €80
    nhPut: { s: 50, up: 60, down: 45, K: 50 },
    nhN: 1000
  };
  const BASE = replicate(L3.base, 1);
  const BASE_SWING_S = L3.base.up - L3.base.down;
  const BASE_SWING_C = BASE.cu - BASE.cd;
  const BASE_DOWN_VALUE = round6(BASE.delta * L3.base.down);
  const BASE_UP_VALUE = round6(BASE.delta * L3.base.up);
  const BASE_LOAN = round6(-BASE.bank);
  const BASE_SHARES = round6(BASE.delta * L3.base.s);
  const HALF_MEAN = 0.5 * BASE.cu + 0.5 * BASE.cd;
  // Your result at the end after selling the call at the client's bid and buying h shares (cash at zero interest).
  const resultWith = (hs, st) => round6(L3.offer - hs * L3.base.s + hs * st - callPay(st, L3.base.K));
  const RATE = replicate(L3.base, L3.R);
  const RATE_LOAN = round6(-RATE.bank);
  const WIDE = replicate(L3.wide, 1);
  const NH3_Q = (L3.nhPut.s - L3.nhPut.down) / (L3.nhPut.up - L3.nhPut.down);
  const NH3_PU = putPay(L3.nhPut.up, L3.nhPut.K);
  const NH3_PD = putPay(L3.nhPut.down, L3.nhPut.K);
  const NH3 = NH3_Q * NH3_PU + (1 - NH3_Q) * NH3_PD;
  const NH3_DELTA = (NH3_PU - NH3_PD) / (L3.nhPut.up - L3.nhPut.down);
  const NH3_BANK = round6(NH3_PD - NH3_DELTA * L3.nhPut.down);
  const NH3_HEDGE = Math.round(L3.nhN * WIDE.delta);
  // Fractions of a share for the hedge-ratio question: [value, TeX, swing in euros].
  const SHARE_FRACTIONS = [[1 / 3, T`\tfrac13`], [1 / 2, T`\tfrac12`], [2 / 3, T`\tfrac23`], [1, '1'], [3 / 2, T`\tfrac32`]];
  const BASE_GIVEN = L(`Aktie heute ${eur(L3.base.s)}, in einem Jahr ${eur(L3.base.up)} oder ${eur(L3.base.down)}; Zins 0; der Call mit K = ${eur(L3.base.K)} zahlt ${eur(BASE.cu)} oder 0 €.`,
    `Share today ${eur(L3.base.s)}, in one year ${eur(L3.base.up)} or ${eur(L3.base.down)}; zero interest; the call with K = ${eur(L3.base.K)} pays ${eur(BASE.cu)} or €0.`);

  SL.registerCardLesson({
    id: 'm7-replikation',
    area: AREA,
    level: 7,
    order: 3,
    title: L('Nachbauen statt Raten', 'Replicating instead of guessing'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L(`<p>Vereinfachtes Modell: Eine Aktie steht heute bei ${eur(L3.base.s)}. In einem Jahr steht sie bei ${eur(L3.base.up)} oder bei ${eur(L3.base.down)} – sonst nichts. Ein Call mit K = ${eur(L3.base.K)} zahlt dann ${eur(BASE.cu)} oder 0 €. Zinsen gibt es keine, und du hältst beide Fälle für gleich wahrscheinlich. Was ist der Call heute wert? Schätze.</p>`,
          `<p>Simplified model: a share stands at ${eur(L3.base.s)} today. In one year it stands at ${eur(L3.base.up)} or at ${eur(L3.base.down)} – nothing else. A call with K = ${eur(L3.base.K)} then pays ${eur(BASE.cu)} or €0. There is no interest, and you think both cases are equally likely. What is the call worth today? Estimate.</p>`),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 20, step: 0.5, value: 10, format: (v) => eur(v) },
        feedback(v) {
          return L(`Deine Schätzung: <strong>${eur(v)}</strong>. Naheliegend sind ${eur(HALF_MEAN)}, die mittlere Auszahlung bei 50 : 50. In dieser Lektion findest du den Preis, gegen den niemand ohne Risiko gewinnen kann – und er hängt von den 50 : 50 gar nicht ab.`,
            `Your estimate: <strong>${eur(v)}</strong>. The obvious answer is ${eur(HALF_MEAN)}, the mean payoff at 50 : 50. In this lesson you find the price against which nobody can win without risk – and it does not depend on the 50 : 50 at all.`);
        }
      },
      {
        type: 'choice',
        body: L(`<p>Zwischen den beiden Fällen schwankt die Aktie um ${eur(BASE_SWING_S)} (von ${eur(L3.base.down)} auf ${eur(L3.base.up)}), der Call um ${eur(BASE_SWING_C)} (von 0 € auf ${eur(BASE.cu)}). Wie viele Aktien schwanken um genau so viel wie der Call?</p>`,
          `<p>Between the two cases the share swings by ${eur(BASE_SWING_S)} (from ${eur(L3.base.down)} to ${eur(L3.base.up)}), the call by ${eur(BASE_SWING_C)} (from €0 to ${eur(BASE.cu)}). How many shares swing by exactly as much as the call?</p>`),
        options: SHARE_FRACTIONS.map(([x, t]) => {
          const o = { value: t, label: texLabel(t.replace('tfrac', 'dfrac')) };
          if (Math.abs(x - BASE.delta) > 1e-9) {
            o.why = L(T`\(${t}\) Aktie schwankt um \(${t} \cdot ${BASE_SWING_S} = ${tex(x * BASE_SWING_S)}\) €, der Call aber um ${eur(BASE_SWING_C)}.`,
              T`\(${t}\) share swings by \(${t} \cdot ${BASE_SWING_S} = ${tex(x * BASE_SWING_S)}\) euros, but the call by ${eur(BASE_SWING_C)}.`);
          }
          return o;
        }),
        answer: T`\tfrac23`,
        layout: 'grid',
        explain: L(T`<p>\(\tfrac23 \cdot ${BASE_SWING_S} = ${BASE_SWING_C}\) €, genau wie der Call. Dieses Verhältnis heißt <strong>Hedge-Ratio</strong> \(\Delta\) (Delta): Schwankung der Option geteilt durch Schwankung der Aktie, hier \(\Delta = \tfrac{${BASE_SWING_C}}{${BASE_SWING_S}} = \tfrac23\).</p>`,
          T`<p>\(\tfrac23 \cdot ${BASE_SWING_S} = ${BASE_SWING_C}\) euros, just like the call. This ratio is called the <strong>hedge ratio</strong> \(\Delta\) (delta): the swing of the option divided by the swing of the share, here \(\Delta = \tfrac{${BASE_SWING_C}}{${BASE_SWING_S}} = \tfrac23\).</p>`)
      },
      {
        type: 'number',
        given: BASE_GIVEN + L(T` Hedge-Ratio \(\Delta = \tfrac23\).`, T` Hedge ratio \(\Delta = \tfrac23\).`),
        body: L(T`<p>Du hältst \(\tfrac23\) Aktie. Wie viel ist sie am Ende wert, wenn die Aktie bei ${eur(L3.base.down)} steht?</p>`,
          T`<p>You hold \(\tfrac23\) of a share. What is it worth at the end if the share stands at ${eur(L3.base.down)}?</p>`),
        answer: BASE_DOWN_VALUE,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: L3.base.down, message: L(T`Das wäre eine ganze Aktie; du hältst \(\tfrac23\).`, T`That would be a whole share; you hold \(\tfrac23\).`) },
          { value: BASE_UP_VALUE, message: L(`Das ist der Wert im oberen Fall, bei ${eur(L3.base.up)}.`, `That is the value in the upper case, at ${eur(L3.base.up)}.`) },
          { value: 0, message: L('0 € zahlt der Call. Die Aktie ist trotzdem etwas wert.', 'The call pays €0. The share is still worth something.') }
        ],
        explain: L(T`<p>\(\tfrac23 \cdot ${L3.base.down} = ${BASE_DOWN_VALUE}\) €. Im oberen Fall sind es \(\tfrac23 \cdot ${L3.base.up} = ${BASE_UP_VALUE}\) €, und der Call zahlt ${eur(BASE.cu)}. In <em>beiden</em> Fällen ist \(\tfrac23\) Aktie also genau ${eur(BASE_LOAN)} mehr wert als der Call.</p>`,
          T`<p>\(\tfrac23 \cdot ${L3.base.down} = ${BASE_DOWN_VALUE}\) euros. In the upper case it is \(\tfrac23 \cdot ${L3.base.up} = ${BASE_UP_VALUE}\) euros, and the call pays ${eur(BASE.cu)}. So in <em>both</em> cases \(\tfrac23\) of a share is worth exactly ${eur(BASE_LOAN)} more than the call.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(\tfrac23\) Aktie ist am Ende in beiden Fällen genau ${eur(BASE_LOAN)} mehr wert als der Call (bei ${eur(L3.base.up)}: ${eur(BASE_UP_VALUE)} gegen ${eur(BASE.cu)}; bei ${eur(L3.base.down)}: ${eur(BASE_DOWN_VALUE)} gegen 0 €). Die Aktie kostet heute ${eur(L3.base.s)}; Zins 0.`,
          T`\(\tfrac23\) of a share is worth exactly ${eur(BASE_LOAN)} more than the call at the end in both cases (at ${eur(L3.base.up)}: ${eur(BASE_UP_VALUE)} against ${eur(BASE.cu)}; at ${eur(L3.base.down)}: ${eur(BASE_DOWN_VALUE)} against €0). The share costs ${eur(L3.base.s)} today; zero interest.`),
        body: L(T`<p>Also zahlt dieses Paket am Ende genau so viel wie der Call: \(\tfrac23\) Aktie kaufen und dafür ${eur(BASE_LOAN)} leihen, die du am Ende zurückzahlst. Was kostet das Paket heute?</p>`,
          T`<p>So this package pays exactly as much as the call at the end: buy \(\tfrac23\) of a share and borrow ${eur(BASE_LOAN)} for it, which you repay at the end. What does the package cost today?</p>`),
        answer: BASE.price,
        unit: '€',
        percentHint: false,
        answerText: L(`20/3 ≈ ${num(BASE.price, 2)} €`, `20/3 ≈ €${num(BASE.price, 2)}`),
        mistakes: [
          { value: BASE_SHARES, message: L(`Die geliehenen ${eur(BASE_LOAN)} zahlst du heute nicht – sie fließen dir zu.`, `You do not pay the borrowed ${eur(BASE_LOAN)} today – you receive it.`) },
          { value: HALF_MEAN, message: L('Das ist die mittlere Auszahlung bei 50 : 50. Gefragt ist, was das Paket heute kostet.', 'That is the mean payoff at 50 : 50. The question asks what the package costs today.') },
          { value: BASE_SHARES + BASE_LOAN, message: L('Den Kredit bekommst du heute: abziehen, nicht addieren.', 'You receive the loan today: subtract it, do not add it.') }
        ],
        scaffold: {
          body: L(T`<p>Was kostet \(\tfrac23\) Aktie heute?</p>`, T`<p>What does \(\tfrac23\) of a share cost today?</p>`),
          options: [{ value: 'shares', label: eur2(BASE_SHARES) }, { value: 'loan', label: eur(BASE_LOAN) }, { value: 'up', label: eur(BASE_UP_VALUE) }],
          answer: 'shares',
          explain: L(T`\(\tfrac23 \cdot ${L3.base.s} \approx ${tex(BASE_SHARES, 2)}\) €. Davon gehen die geliehenen ${eur(BASE_LOAN)} ab.`, T`\(\tfrac23 \cdot ${L3.base.s} \approx ${tex(BASE_SHARES, 2)}\) euros. The borrowed ${eur(BASE_LOAN)} comes off that.`)
        },
        explain: L(T`<p>\(\tfrac23 \cdot ${L3.base.s} - ${BASE_LOAN} \approx ${tex(BASE.price, 2)}\) €. Das Paket zahlt in jedem Fall dasselbe wie der Call, also muss der Call heute ebenfalls ${eur2(BASE.price)} kosten – sonst gibt es Arbitrage (Lektion 2). Das heißt <strong>Replikation</strong>: die Option aus Aktie und Kredit nachbauen.</p>`,
          T`<p>\(\tfrac23 \cdot ${L3.base.s} - ${BASE_LOAN} \approx ${tex(BASE.price, 2)}\) euros. The package pays the same as the call in every case, so the call must also cost ${eur2(BASE.price)} today – otherwise there is arbitrage (lesson 2). This is called <strong>replication</strong>: building the option from shares and a loan.</p>`)
      },
      {
        type: 'choice',
        given: BASE_GIVEN + L(T` Nachbau: \(\tfrac23\) Aktie und ein Kredit von ${eur(BASE_LOAN)}; das Paket kostet ${eur2(BASE.price)}.`,
          T` Replication: \(\tfrac23\) of a share and a loan of ${eur(BASE_LOAN)}; the package costs ${eur2(BASE.price)}.`),
        body: L(`<p>Ein Kunde rechnet mit 50 : 50 und bietet dir für den Call ${eur(L3.offer)}. Du verkaufst ihn. Wie machst du daraus einen sicheren Gewinn?</p>`,
          `<p>A client reckons with 50 : 50 and bids ${eur(L3.offer)} for the call. You sell it to him. How do you turn this into a certain profit?</p>`),
        options: [
          { value: 'hedge', label: L(T`\(\tfrac23\) Aktie kaufen und ${eur(BASE_LOAN)} leihen`, T`Buy \(\tfrac23\) of a share and borrow ${eur(BASE_LOAN)}`) },
          { value: 'none', label: L('Nichts weiter tun', 'Do nothing more'),
            why: L(`Dann hast du am Ende ${eur(resultWith(0, L3.base.up))} (Aktie bei ${eur(L3.base.up)}) oder +${eur(resultWith(0, L3.base.down))} (bei ${eur(L3.base.down)}) – eine Wette, kein sicherer Gewinn.`,
              `Then you end with ${eur(resultWith(0, L3.base.up))} (share at ${eur(L3.base.up)}) or +${eur(resultWith(0, L3.base.down))} (at ${eur(L3.base.down)}) – a bet, not a certain profit.`) },
          { value: 'one', label: L('Eine ganze Aktie kaufen', 'Buy a whole share'),
            why: L(`Das sichert zu viel ab: Am Ende hast du ${eur(resultWith(1, L3.base.up))} oder ${eur(resultWith(1, L3.base.down))}, je nach Fall.`,
              `That hedges too much: at the end you have ${eur(resultWith(1, L3.base.up))} or ${eur(resultWith(1, L3.base.down))}, depending on the case.`) }
        ],
        answer: 'hedge',
        explain: L(`<p>Verkauf +${eur(L3.offer)}, Paket −${eur2(BASE.price)}: In beiden Fällen bleiben ${eur2(resultWith(BASE.delta, L3.base.up))}, denn das Paket zahlt dem Kunden genau seine Auszahlung. So arbeitet ein Options-Market-Maker: Er verkauft über dem Nachbaupreis und sichert sich mit Δ Aktien ab – ob die Aktie steigt, ist ihm dann egal.</p>`,
          `<p>Sale +${eur(L3.offer)}, package −${eur2(BASE.price)}: in both cases ${eur2(resultWith(BASE.delta, L3.base.up))} remains, because the package pays the client exactly his payoff. This is how an options market maker works: he sells above the replication price and hedges with Δ shares – then he does not care whether the share rises.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Allgemein ist \[\Delta = \frac{\text{Auszahlung oben} - \text{Auszahlung unten}}{\text{Kurs oben} - \text{Kurs unten}}.\] Eine andere Aktie steht bei ${eur(L3.wide.s)} und im Modell am Ende bei ${eur(L3.wide.up)} oder ${eur(L3.wide.down)}. Wie groß ist \(\Delta\) für einen Call mit K = ${eur(L3.wide.K)}?</p>`,
          T`<p>In general, \[\Delta = \frac{\text{payoff up} - \text{payoff down}}{\text{price up} - \text{price down}}.\] Another share stands at ${eur(L3.wide.s)} and, in the model, at ${eur(L3.wide.up)} or ${eur(L3.wide.down)} at the end. What is \(\Delta\) for a call with K = ${eur(L3.wide.K)}?</p>`),
        answer: WIDE.delta,
        percentHint: false,
        mistakes: [
          { value: 1, message: L(`Eine ganze Aktie schwankt um ${eur(L3.wide.up - L3.wide.down)}, der Call nur um ${eur(WIDE.cu - WIDE.cd)}.`, `A whole share swings by ${eur(L3.wide.up - L3.wide.down)}, the call only by ${eur(WIDE.cu - WIDE.cd)}.`) },
          { value: WIDE.cu / L3.wide.up, message: L('Teile die Schwankungen, nicht die Werte im oberen Fall.', 'Divide the swings, not the values in the upper case.') },
          { value: (WIDE.cu - WIDE.cd) / L3.wide.s, message: L(`Im Nenner steht die Schwankung der Aktie, ${L3.wide.up} − ${L3.wide.down}, nicht ihr heutiger Kurs.`, `The denominator is the swing of the share, ${L3.wide.up} − ${L3.wide.down}, not its price today.`) }
        ],
        scaffold: {
          body: L('<p>Was zahlt der Call in den beiden Fällen?</p>', '<p>What does the call pay in the two cases?</p>'),
          options: [
            { value: 'pay', label: L(`${eur(WIDE.cu)} oder 0 €`, `${eur(WIDE.cu)} or €0`) },
            { value: 'price', label: L(`${eur(L3.wide.up)} oder ${eur(L3.wide.down)}`, `${eur(L3.wide.up)} or ${eur(L3.wide.down)}`) },
            { value: 'both', label: L(`${eur(WIDE.cu)} oder ${eur(L3.wide.K - L3.wide.down)}`, `${eur(WIDE.cu)} or ${eur(L3.wide.K - L3.wide.down)}`) }
          ],
          answer: 'pay',
          explain: L(T`\(\max(${L3.wide.up} - ${L3.wide.K},\ 0) = ${WIDE.cu}\) und \(\max(${L3.wide.down} - ${L3.wide.K},\ 0) = 0\).`, T`\(\max(${L3.wide.up} - ${L3.wide.K},\ 0) = ${WIDE.cu}\) and \(\max(${L3.wide.down} - ${L3.wide.K},\ 0) = 0\).`)
        },
        explain: L(T`<p>\(\Delta = \dfrac{${WIDE.cu} - 0}{${L3.wide.up} - ${L3.wide.down}} = ${tex(WIDE.delta)}\) Aktien je Call. Kurz schreibt man \(\Delta = \dfrac{C_u - C_d}{S_u - S_d}\), mit u für „up“ (oben) und d für „down“ (unten).</p>`,
          T`<p>\(\Delta = \dfrac{${WIDE.cu} - 0}{${L3.wide.up} - ${L3.wide.down}} = ${tex(WIDE.delta)}\) shares per call. In short, \(\Delta = \dfrac{C_u - C_d}{S_u - S_d}\), with u for “up” and d for “down”.</p>`)
      },
      {
        type: 'sim',
        body: L(`<p>Und wenn man doch mit Wahrscheinlichkeiten rechnet? Im Widget ist p die Wahrscheinlichkeit für „hoch“. Orange: die mittlere Auszahlung des Calls bei p, abgezinst; blau: der Preis durch Nachbau. Mit R = ${num(L3.R, 2)} wird 1 € bis zum Ende zu ${eur2(L3.R)} (in Lektion 2 war das e<sup>rT</sup>). Verschiebe p, wechsle Szenario und Zins.</p>`,
          `<p>And what if you do reckon with probabilities? In the widget, p is the probability of “up”. Orange: the call’s mean payoff at p, discounted; blue: the price by replication. With R = ${num(L3.R, 2)}, €1 grows to ${eur2(L3.R)} by the end (in lesson 2 that was e<sup>rT</sup>). Move p, change the scenario and the interest.</p>`),
        widget: replicationWidget,
        explain: L('<p>Die blaue Linie bleibt, wo sie ist, wie auch immer du p verschiebst. Die orange Linie kreuzt sie bei genau einem p; das Widget nennt es q.</p>',
          '<p>The blue line stays where it is, however you move p. The orange line crosses it at exactly one p; the widget calls it q.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Im Widget: blau der Preis des Calls durch Nachbau, orange die mittlere Auszahlung des Calls bei der Wahrscheinlichkeit p für „hoch“ (abgezinst).',
          'In the widget: blue the call’s price by replication, orange the call’s mean payoff at the probability p of “up” (discounted).'),
        body: L('<p>Was geschah mit dem Preis durch Nachbau, als du p verschoben hast?</p>', '<p>What happened to the price by replication when you moved p?</p>'),
        options: [
          { value: 'same', label: L('Er blieb gleich', 'It stayed the same') },
          { value: 'up', label: L('Er stieg mit p', 'It rose with p'),
            why: L('Das tat die orange Linie, die mittlere Auszahlung. Der Nachbau braucht keine Wahrscheinlichkeit: Δ und der Kredit hängen nur von den beiden Kursen, K und dem Zins ab.', 'That was the orange line, the mean payoff. Replication needs no probability: Δ and the loan depend only on the two prices, K and the interest.') },
          { value: 'down', label: L('Er fiel mit p', 'It fell with p'),
            why: L('Die blaue Linie war waagerecht: Δ und der Kredit hängen nur von den beiden Kursen, K und dem Zins ab.', 'The blue line was flat: Δ and the loan depend only on the two prices, K and the interest.') }
        ],
        answer: 'same',
        explain: L('<p>Er blieb gleich. Wer an 90 % „hoch“ glaubt und wer an 10 %, müssen sich trotzdem auf denselben Preis einigen – sonst handelt einer von beiden gegen ein Paket, das ihm sicher etwas abnimmt. Die echte Wahrscheinlichkeit geht in den Preis nicht ein.</p>',
          '<p>It stayed the same. Someone who believes in 90% “up” and someone who believes in 10% must still agree on the same price – otherwise one of them trades against a package that takes money off him for certain. The real probability does not enter the price.</p>')
      },
      {
        type: 'number',
        given: BASE_GIVEN + L(` Durch Nachbau kostet der Call 20/3 ≈ ${eur2(BASE.price)}.`, ` By replication the call costs 20/3 ≈ ${eur2(BASE.price)}.`),
        body: L(T`<p>Für welche Wahrscheinlichkeit \(p\) ist die Aktie ein faires Spiel, bringt also im Mittel genau ihren heutigen Preis: \(p \cdot ${L3.base.up} + (1 - p) \cdot ${L3.base.down} = ${L3.base.s}\)?</p>`,
          T`<p>For which probability \(p\) is the share a fair game, that is, brings exactly today’s price on average: \(p \cdot ${L3.base.up} + (1 - p) \cdot ${L3.base.down} = ${L3.base.s}\)?</p>`),
        answer: BASE.q,
        answerText: L(`1/3 ≈ ${num(BASE.q, 3)}`, `1/3 ≈ ${num(BASE.q, 3)}`),
        mistakes: [
          { value: 0.5, message: L(`Bei 50 : 50 bringt die Aktie im Mittel ${eur(0.5 * L3.base.up + 0.5 * L3.base.down)}, mehr als heute.`, `At 50 : 50 the share brings ${eur(0.5 * L3.base.up + 0.5 * L3.base.down)} on average, more than today.`) },
          { value: 1 - BASE.q, message: L(`Vertauscht: p gehört zum oberen Fall, ${eur(L3.base.up)}.`, `Swapped: p belongs to the upper case, ${eur(L3.base.up)}.`) }
        ],
        explain: L(T`<p>\(${BASE_SWING_S}p + ${L3.base.down} = ${L3.base.s}\), also \(p = \tfrac13\). Dieses p heißt <strong>risikoneutrale Wahrscheinlichkeit</strong> \(q\). Mit ihr ist die mittlere Auszahlung des Calls genau sein Preis: \(\tfrac13 \cdot ${BASE.cu} + \tfrac23 \cdot 0 \approx ${tex(BASE.price, 2)}\) € – der Schnittpunkt im Widget.</p>`,
          T`<p>\(${BASE_SWING_S}p + ${L3.base.down} = ${L3.base.s}\), so \(p = \tfrac13\). This p is called the <strong>risk-neutral probability</strong> \(q\). With it, the call’s mean payoff is exactly its price: \(\tfrac13 \cdot ${BASE.cu} + \tfrac23 \cdot 0 \approx ${tex(BASE.price, 2)}\) euros – the crossing in the widget.</p>`)
      },
      {
        type: 'number',
        given: BASE_GIVEN.replace(L('Zins 0; ', 'zero interest; '), ''),
        body: L(T`<p>Jetzt mit Zins: 1 € wird bis zum Ende zu \(R = ${tex(L3.R)}\) €. Risikoneutral bringt die Aktie im Mittel so viel wie die Bank: \(q \cdot ${L3.base.up} + (1 - q) \cdot ${L3.base.down} = ${L3.base.s} \cdot ${tex(L3.R)}\). Der Preis ist die mittlere Auszahlung unter \(q\), abgezinst: \(\big(q \cdot ${BASE.cu} + (1 - q) \cdot 0\big)/R\). Was kostet der Call?</p>`,
          T`<p>Now with interest: €1 grows to \(R = ${tex(L3.R)}\) euros by the end. Risk-neutrally, the share brings as much as the bank on average: \(q \cdot ${L3.base.up} + (1 - q) \cdot ${L3.base.down} = ${L3.base.s} \cdot ${tex(L3.R)}\). The price is the mean payoff under \(q\), discounted: \(\big(q \cdot ${BASE.cu} + (1 - q) \cdot 0\big)/R\). What does the call cost?</p>`),
        answer: RATE.price,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: RATE.q * RATE.cu, message: L(`Die Auszahlung kommt erst am Ende: noch durch R = ${num(L3.R, 2)} teilen.`, `The payoff comes only at the end: divide by R = ${num(L3.R, 2)}.`) },
          { value: BASE.price, message: L('Das ist der Preis ohne Zins. Mit Zins ändert sich q.', 'That is the price without interest. With interest, q changes.') },
          { value: BASE.price / L3.R, message: L(T`\(q = \tfrac13\) gilt nur ohne Zins. Löse die Gleichung für \(q\) mit \(${L3.base.s} \cdot ${tex(L3.R)}\) neu.`, T`\(q = \tfrac13\) holds only without interest. Solve the equation for \(q\) again with \(${L3.base.s} \cdot ${tex(L3.R)}\).`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(q\) jetzt?</p>`, T`<p>What is \(q\) now?</p>`),
          options: [
            { value: 'half', label: texLabel(tex(RATE.q)) },
            { value: 'third', label: texLabel(T`\tfrac13`) },
            { value: 'twothirds', label: texLabel(T`\tfrac23`) }
          ],
          answer: 'half',
          explain: L(T`\(${BASE_SWING_S}q + ${L3.base.down} = ${tex(L3.base.s * L3.R)}\), also \(q = ${tex(RATE.q)}\).`, T`\(${BASE_SWING_S}q + ${L3.base.down} = ${tex(L3.base.s * L3.R)}\), so \(q = ${tex(RATE.q)}\).`)
        },
        explain: L(T`<p>\(q = \dfrac{${tex(L3.base.s * L3.R)} - ${L3.base.down}}{${BASE_SWING_S}} = ${tex(RATE.q)}\), Preis \(${tex(RATE.q)} \cdot ${BASE.cu} / ${tex(L3.R)} \approx ${tex(RATE.price, 2)}\) €. Probe durch Nachbau: wieder \(\tfrac23\) Aktie; für die ${eur(BASE_LOAN)}, die du am Ende zurückzahlst, bekommst du heute nur \(${BASE_LOAN}/${tex(L3.R)} \approx ${tex(RATE_LOAN, 2)}\) € Kredit: \(${tex(BASE_SHARES, 2)} - ${tex(RATE_LOAN, 2)} \approx ${tex(RATE.price, 2)}\) €. Allgemein: \(q = \dfrac{R - d}{u - d}\) mit \(u = S_u/S\) und \(d = S_d/S\).</p>`,
          T`<p>\(q = \dfrac{${tex(L3.base.s * L3.R)} - ${L3.base.down}}{${BASE_SWING_S}} = ${tex(RATE.q)}\), price \(${tex(RATE.q)} \cdot ${BASE.cu} / ${tex(L3.R)} \approx ${tex(RATE.price, 2)}\) euros. Check by replication: again \(\tfrac23\) of a share; for the ${eur(BASE_LOAN)} you repay at the end you can borrow only \(${BASE_LOAN}/${tex(L3.R)} \approx ${tex(RATE_LOAN, 2)}\) euros today: \(${tex(BASE_SHARES, 2)} - ${tex(RATE_LOAN, 2)} \approx ${tex(RATE.price, 2)}\) euros. In general, \(q = \dfrac{R - d}{u - d}\) with \(u = S_u/S\) and \(d = S_d/S\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Eine Aktie steht bei ${eur(L3.nhPut.s)}; in einem Jahr steht sie bei ${eur(L3.nhPut.up)} oder ${eur(L3.nhPut.down)}. Zinsen gibt es keine. Was kostet ein Put mit K = ${eur(L3.nhPut.K)}?</p>`,
          `<p>A share stands at ${eur(L3.nhPut.s)}; in one year it stands at ${eur(L3.nhPut.up)} or ${eur(L3.nhPut.down)}. There is no interest. What does a put with K = ${eur(L3.nhPut.K)} cost?</p>`),
        answer: NH3,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 0.5 * NH3_PU + 0.5 * NH3_PD, message: L(T`Das ist 50 : 50. Risikoneutral ist \(q = \dfrac{S - S_d}{S_u - S_d}\).`, T`That is 50 : 50. Risk-neutrally, \(q = \dfrac{S - S_d}{S_u - S_d}\).`) },
          { value: NH3_Q * NH3_PD, message: L('q gehört zum oberen Fall; der Put zahlt aber im unteren.', 'q belongs to the upper case; but the put pays in the lower one.') },
          { value: NH3_PD, message: L('Das ist die Auszahlung im unteren Fall, nicht der Preis.', 'That is the payoff in the lower case, not the price.') }
        ],
        explain: L(T`<p>\(q = \dfrac{${L3.nhPut.s} - ${L3.nhPut.down}}{${L3.nhPut.up} - ${L3.nhPut.down}} = \tfrac13\). Der Put zahlt oben 0 €, unten ${eur(NH3_PD)}: \(\tfrac13 \cdot 0 + \tfrac23 \cdot ${NH3_PD} \approx ${tex(NH3, 2)}\) €. Probe durch Nachbau: \(\Delta = \dfrac{0 - ${NH3_PD}}{${L3.nhPut.up} - ${L3.nhPut.down}} = -\tfrac13\), also \(\tfrac13\) Aktie leerverkaufen und ${eur(NH3_BANK)} anlegen: \(-${tex(-NH3_DELTA * L3.nhPut.s, 2)} + ${NH3_BANK} \approx ${tex(NH3, 2)}\) €.</p>`,
          T`<p>\(q = \dfrac{${L3.nhPut.s} - ${L3.nhPut.down}}{${L3.nhPut.up} - ${L3.nhPut.down}} = \tfrac13\). The put pays €0 up and ${eur(NH3_PD)} down: \(\tfrac13 \cdot 0 + \tfrac23 \cdot ${NH3_PD} \approx ${tex(NH3, 2)}\) euros. Check by replication: \(\Delta = \dfrac{0 - ${NH3_PD}}{${L3.nhPut.up} - ${L3.nhPut.down}} = -\tfrac13\), so sell \(\tfrac13\) of a share short and invest ${eur(NH3_BANK)}: \(-${tex(-NH3_DELTA * L3.nhPut.s, 2)} + ${NH3_BANK} \approx ${tex(NH3, 2)}\) euros.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Du hast als Market Maker ${num(L3.nhN, 0)} Calls mit K = ${eur(L3.wide.K)} verkauft. Die Aktie steht bei ${eur(L3.wide.s)} und im Modell am Ende bei ${eur(L3.wide.up)} oder ${eur(L3.wide.down)}. Wie viele Aktien kaufst du, damit dein Ergebnis in beiden Fällen gleich ist?</p>`,
          `<p>As a market maker you have sold ${num(L3.nhN, 0)} calls with K = ${eur(L3.wide.K)}. The share stands at ${eur(L3.wide.s)} and, in the model, at ${eur(L3.wide.up)} or ${eur(L3.wide.down)} at the end. How many shares do you buy so that your result is the same in both cases?</p>`),
        answer: NH3_HEDGE,
        tol: COUNT,
        percentHint: false,
        unit: L('Aktien', 'shares'),
        mistakes: [
          { value: L3.nhN, message: L(`Eine Aktie je Call schwankt um ${eur(L3.wide.up - L3.wide.down)}, ein Call nur um ${eur(WIDE.cu)}.`, `One share per call swings by ${eur(L3.wide.up - L3.wide.down)}, a call only by ${eur(WIDE.cu)}.`) },
          { value: L3.nhN - NH3_HEDGE, message: L('Δ ist Schwankung des Calls durch Schwankung der Aktie, nicht 1 minus das.', 'Δ is the call’s swing over the share’s swing, not 1 minus that.') },
          { value: WIDE.delta, message: L(`Das ist Δ je Call; du hast ${num(L3.nhN, 0)} verkauft.`, `That is Δ per call; you sold ${num(L3.nhN, 0)}.`) }
        ],
        explain: L(T`<p>\(\Delta = \dfrac{${WIDE.cu}}{${L3.wide.up - L3.wide.down}} = ${tex(WIDE.delta)}\) je Call, also ${num(NH3_HEDGE, 0)} Aktien. Probe: Bei ${eur(L3.wide.up)} sind die Aktien ${eur(NH3_HEDGE * L3.wide.up)} wert, und du zahlst ${eur(L3.nhN * WIDE.cu)} aus: ${eur(NH3_HEDGE * L3.wide.up - L3.nhN * WIDE.cu)}. Bei ${eur(L3.wide.down)} sind sie ${eur(NH3_HEDGE * L3.wide.down)} wert, und du zahlst nichts.</p>`,
          T`<p>\(\Delta = \dfrac{${WIDE.cu}}{${L3.wide.up - L3.wide.down}} = ${tex(WIDE.delta)}\) per call, so ${num(NH3_HEDGE, 0)} shares. Check: at ${eur(L3.wide.up)} the shares are worth ${eur(NH3_HEDGE * L3.wide.up)} and you pay out ${eur(L3.nhN * WIDE.cu)}: ${eur(NH3_HEDGE * L3.wide.up - L3.nhN * WIDE.cu)}. At ${eur(L3.wide.down)} they are worth ${eur(NH3_HEDGE * L3.wide.down)} and you pay nothing.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: Reading the Black–Scholes formula
  // =====================================================================

  // The σ at which the formula gives the price (bisection; the call price rises with σ).
  function impliedVol(p, price) {
    let lo = 0.001;
    let hi = 3;
    for (let i = 0; i < 80; i += 1) {
      const mid = (lo + hi) / 2;
      if (bs(Object.assign({}, p, { sig: mid })).call > price) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  }
  const with_ = (p, change) => Object.assign({}, p, change);

  // The at-the-money call of lessons 4 and 5: S = K = €100, r = 0, σ = 20 %, one year.
  const F = { S: 100, K: 100, r: 0, sig: 0.2, T: 1 };
  const F_BS = bs(F);
  const F_ROOT = round6(F.sig * Math.sqrt(F.T));
  const F_D1 = round6(F_BS.d1);
  const F_D2 = round6(F_BS.d2);
  const F_N1 = N4(F_D1);
  const F_N2 = N4(F_D2);
  // The price from the given four-decimal values (the exact one is F_BS.call).
  const F_C = round6(F.S * F_N1 - F.K * Math.exp(-F.r * F.T) * F_N2);
  const VOL_PAIR = [0.1, 0.4].map((sig) => bs(with_(F, { sig })).call);
  // Implied volatility from the at-the-money rule of thumb C ≈ 0.4 S σ √T.
  const IV = { S: 100, T: 1, C: 12, bid: 0.29, ask: 0.31 };
  const IV_RULE = round6(IV.C / (0.4 * IV.S * Math.sqrt(IV.T)));
  const IV_EXACT = impliedVol({ S: IV.S, K: IV.S, r: 0, T: IV.T }, IV.C);
  const IV_CHECK = round6(0.4 * F.S * F.sig * Math.sqrt(F.T));
  // The call of lesson 2 (r = 5 %), now computed; and a bet that pays €100 if the share ends above K.
  const R5 = { S: 100, K: 100, r: 0.05, sig: 0.2, T: 1 };
  const R5_BS = bs(R5);
  const R5_D1 = round6(R5_BS.d1);
  const R5_D2 = round6(R5_BS.d2);
  const R5_N1 = N4(R5_D1);
  const R5_N2 = N4(R5_D2);
  const R5_DISC = round4(Math.exp(-R5.r * R5.T));
  const R5_KD = round6(R5.K * R5_DISC);
  const R5_C = round6(R5.S * R5_N1 - R5_KD * R5_N2);
  const DIG_PAY = 100;
  const DIG = round6(DIG_PAY * R5_DISC * R5_N2);
  const BS_GIVEN = L(T`Black–Scholes: \(C = S\,N(d_1) - K e^{-rT} N(d_2)\), mit \(d_1 = \dfrac{\ln(S/K) + (r + \tfrac12\sigma^2)T}{\sigma\sqrt T}\) und \(d_2 = d_1 - \sigma\sqrt T\); \(N = \Phi\).`,
    T`Black–Scholes: \(C = S\,N(d_1) - K e^{-rT} N(d_2)\), with \(d_1 = \dfrac{\ln(S/K) + (r + \tfrac12\sigma^2)T}{\sigma\sqrt T}\) and \(d_2 = d_1 - \sigma\sqrt T\); \(N = \Phi\).`);
  const RULE_GIVEN = L(T`Faustregel für einen Call am Geld (\(S = K\), \(r = 0\)): \(C \approx 0{,}4\,S\,\sigma\sqrt T\).`, T`Rule of thumb for an at-the-money call (\(S = K\), \(r = 0\)): \(C \approx 0.4\,S\,\sigma\sqrt T\).`);

  SL.registerCardLesson({
    id: 'm7-formel',
    area: AREA,
    level: 7,
    order: 4,
    title: L('Die Black–Scholes-Formel lesen', 'Reading the Black–Scholes formula'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Eine Aktie steht bei ${eur(F.S)} und schwankt mit \(\sigma = ${tex(F.sig * 100)}\,\%\) pro Jahr (GBM, Märkte 6). Ein Call mit K = ${eur(F.K)} läuft ein Jahr; Zinsen gibt es keine. Was ist er wert? Schätze.</p>`,
          T`<p>A share stands at ${eur(F.S)} and moves with \(\sigma = ${tex(F.sig * 100)}\%\) per year (GBM, Markets 6). A call with K = ${eur(F.K)} runs for one year; there is no interest. What is it worth? Estimate.</p>`),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 25, step: 0.5, value: 10, format: (v) => eur(v) },
        feedback(v) {
          return L(`Deine Schätzung: <strong>${eur(v)}</strong>. Zum Vergleich: Im Einstufenmodell mit ${eur(L3.base.up)} oder ${eur(L3.base.down)} kostete der Call ${eur2(BASE.price)}. Vier Karten weiter rechnest du diesen Call mit der Formel aus.`,
            `Your estimate: <strong>${eur(v)}</strong>. For comparison: in the one-step model with ${eur(L3.base.up)} or ${eur(L3.base.down)} the call cost ${eur2(BASE.price)}. Four cards on you work this call out with the formula.`);
        }
      },
      {
        type: 'choice',
        body: L(T`<p>Zwei Aktien stehen bei ${eur(F.S)}. Die eine schwankt mit \(\sigma = 10\,\%\) pro Jahr, die andere mit \(\sigma = 40\,\%\). Auf welche ist ein Call mit K = ${eur(F.K)} und einem Jahr Laufzeit mehr wert?</p>`,
          T`<p>Two shares stand at ${eur(F.S)}. One moves with \(\sigma = 10\%\) per year, the other with \(\sigma = 40\%\). On which one is a call with K = ${eur(F.K)} and one year to expiry worth more?</p>`),
        options: [
          { value: 'high', label: L('Auf die stark schwankende', 'On the one that moves a lot') },
          { value: 'low', label: L('Auf die ruhige', 'On the calm one'),
            why: L(`Die ruhige landet nah bei ${eur(F.S)}: wenig Chance auf eine große Auszahlung.`, `The calm one ends up close to ${eur(F.S)}: little chance of a large payoff.`) },
          { value: 'same', label: L('Gleich viel – im Mittel landen beide bei 100 €', 'The same – on average both end up at €100'),
            why: L('Im Mittel vielleicht, aber der Call zahlt nur nach oben: Große Verluste der Aktie kosten seinen Käufer nichts, große Gewinne zahlen voll.', 'On average perhaps, but the call only pays upwards: large losses of the share cost its buyer nothing, large gains pay in full.') }
        ],
        answer: 'high',
        explain: L(`<p>Ein Call profitiert von Schwankung: Nach unten verliert sein Käufer höchstens die Prämie, nach oben zählt jeder Euro. Mit der Formel dieser Lektion: ${eur2(VOL_PAIR[0])} gegen ${eur2(VOL_PAIR[1])}. Für Puts gilt dasselbe.</p>`,
          `<p>A call profits from movement: downwards its buyer loses at most the premium, upwards every euro counts. With this lesson’s formula: ${eur2(VOL_PAIR[0])} against ${eur2(VOL_PAIR[1])}. The same holds for puts.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Black und Scholes bewerteten 1973 einen Call durch Nachbau wie in Lektion 3 – nur in stetiger Zeit, mit laufend angepasstem \(\Delta\). Im Modell der GBM ergibt das \[C = S\,N(d_1) - K e^{-rT} N(d_2).\] Dabei ist \(N = \Phi\) die Verteilungsfunktion der Standardnormalverteilung, und \(d_1, d_2\) hängen von \(S, K, r, \sigma, T\) ab. Welche Eingabe kann ein Händler <em>nicht</em> am Bildschirm ablesen?</p>`,
          T`<p>In 1973 Black and Scholes priced a call by replication as in lesson 3 – only in continuous time, with \(\Delta\) adjusted all the time. In the GBM model this gives \[C = S\,N(d_1) - K e^{-rT} N(d_2).\] Here \(N = \Phi\) is the distribution function of the standard normal distribution, and \(d_1, d_2\) depend on \(S, K, r, \sigma, T\). Which input can a trader <em>not</em> read off a screen?</p>`),
        options: [
          { value: 'S', label: texLabel('S'), why: L('Den Kurs der Aktie zeigt jeder Bildschirm.', 'Every screen shows the share price.') },
          { value: 'K', label: texLabel('K'), why: L('Der Ausübungspreis steht im Vertrag.', 'The strike is in the contract.') },
          { value: 'r', label: texLabel('r'), why: L('Den Zins für die Laufzeit liest man am Geldmarkt ab.', 'The interest rate for the period can be read off the money market.') },
          { value: 'T', label: texLabel('T'), why: L('Die Laufzeit steht im Vertrag.', 'The time to expiry is in the contract.') },
          { value: 'sig', label: texLabel(T`\sigma`) }
        ],
        answer: 'sig',
        layout: 'grid',
        explain: L(T`<p>\(\sigma\) ist die Volatilität bis zum Ende der Laufzeit – sie liegt in der Zukunft und muss geschätzt werden (Märkte 6). Darum handelt man mit Optionen eigentlich Volatilität. Auffällig ist auch, was fehlt: die Drift \(\mu\). Wie in Lektion 3 geht die echte Wahrscheinlichkeit nicht ein.</p>`,
          T`<p>\(\sigma\) is the volatility up to expiry – it lies in the future and has to be estimated (Markets 6). This is why trading options really means trading volatility. Also striking is what is missing: the drift \(\mu\). As in lesson 3, the real probability does not enter.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>In der Formel ist \[d_1 = \frac{\ln(S/K) + (r + \tfrac12\sigma^2)\,T}{\sigma\sqrt T}, \qquad d_2 = d_1 - \sigma\sqrt T.\] Wie groß ist \(d_1\) für S = K = ${eur(F.S)}, \(r = 0\), \(\sigma = ${tex(F.sig)}\) und \(T = 1\) Jahr?</p>`,
          T`<p>In the formula, \[d_1 = \frac{\ln(S/K) + (r + \tfrac12\sigma^2)\,T}{\sigma\sqrt T}, \qquad d_2 = d_1 - \sigma\sqrt T.\] What is \(d_1\) for S = K = ${eur(F.S)}, \(r = 0\), \(\sigma = ${tex(F.sig)}\) and \(T = 1\) year?</p>`),
        answer: F_D1,
        percentHint: false,
        mistakes: [
          { value: round6(F.sig * F.sig * F.T / F_ROOT), message: L(T`\(\tfrac12\sigma^2 = ${tex(F.sig * F.sig / 2)}\), nicht \(\sigma^2 = ${tex(F.sig * F.sig)}\).`, T`\(\tfrac12\sigma^2 = ${tex(F.sig * F.sig / 2)}\), not \(\sigma^2 = ${tex(F.sig * F.sig)}\).`) },
          { value: round6(F.sig * F.sig / 2 * F.T), message: L(T`Noch durch \(\sigma\sqrt T = ${tex(F_ROOT)}\) teilen.`, T`Still divide by \(\sigma\sqrt T = ${tex(F_ROOT)}\).`) },
          { value: F_D2, message: L(T`Das ist \(d_2 = d_1 - \sigma\sqrt T\).`, T`That is \(d_2 = d_1 - \sigma\sqrt T\).`) },
          { value: 0, message: L(T`Mit \(r = 0\) bleibt im Zähler der Term \(\tfrac12\sigma^2 T\) – er ist nicht 0.`, T`With \(r = 0\) the numerator still holds the term \(\tfrac12\sigma^2 T\) – it is not 0.`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\ln(S/K)\) hier?</p>`, T`<p>What is \(\ln(S/K)\) here?</p>`),
          options: [{ value: 'zero', label: texLabel('0') }, { value: 'one', label: texLabel('1') }, { value: 'hundred', label: texLabel(T`\ln 100 \approx ${tex(Math.log(100), 1)}`) }],
          answer: 'zero',
          explain: L(T`\(S/K = 1\) und \(\ln 1 = 0\).`, T`\(S/K = 1\) and \(\ln 1 = 0\).`)
        },
        explain: L(T`<p>\(d_1 = \dfrac{0 + (0 + ${tex(F.sig * F.sig / 2)}) \cdot 1}{${tex(F.sig)} \cdot 1} = ${tex(F_D1)}\) und \(d_2 = ${tex(F_D1)} - ${tex(F_ROOT)} = ${tex(F_D2)}\).</p>`,
          T`<p>\(d_1 = \dfrac{0 + (0 + ${tex(F.sig * F.sig / 2)}) \cdot 1}{${tex(F.sig)} \cdot 1} = ${tex(F_D1)}\) and \(d_2 = ${tex(F_D1)} - ${tex(F_ROOT)} = ${tex(F_D2)}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`\(C = S\,N(d_1) - K e^{-rT} N(d_2)\) mit S = K = ${eur(F.S)}, \(r = 0\), \(\sigma = ${tex(F.sig)}\), \(T = 1\); hier ist \(d_1 = ${tex(F_D1)}\) und \(d_2 = ${tex(F_D2)}\).`,
          T`\(C = S\,N(d_1) - K e^{-rT} N(d_2)\) with S = K = ${eur(F.S)}, \(r = 0\), \(\sigma = ${tex(F.sig)}\), \(T = 1\); here \(d_1 = ${tex(F_D1)}\) and \(d_2 = ${tex(F_D2)}\).`),
        body: L(T`<p>Mit \(N(${tex(F_D1)}) \approx ${tex(F_N1)}\) und \(N(${tex(F_D2)}) \approx ${tex(F_N2)}\): Was ist der Call wert? Vergleiche mit deiner Schätzung vom Anfang.</p>`,
          T`<p>With \(N(${tex(F_D1)}) \approx ${tex(F_N1)}\) and \(N(${tex(F_D2)}) \approx ${tex(F_N2)}\): what is the call worth? Compare with your estimate from the start.</p>`),
        answer: F_C,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: round6(F.S * F_N1), message: L(T`Der zweite Teil fehlt: minus \(K e^{-rT} N(d_2)\).`, T`The second part is missing: minus \(K e^{-rT} N(d_2)\).`) },
          { value: round6(F.S * F_N1 + F.K * F_N2), message: L('Minus, nicht plus: Den Ausübungspreis zahlst du.', 'Minus, not plus: you pay the strike.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(K e^{-rT}\) bei \(r = 0\)?</p>`, T`<p>What is \(K e^{-rT}\) at \(r = 0\)?</p>`),
          options: [{ value: 'K', label: eur(F.K) }, { value: 'zero', label: eur(0) }, { value: 'e', label: eur2(F.K * Math.E) }],
          answer: 'K',
          explain: L(T`\(e^{0} = 1\), also \(K e^{-rT} = K\).`, T`\(e^{0} = 1\), so \(K e^{-rT} = K\).`)
        },
        explain: L(T`<p>\(${F.S} \cdot ${tex(F_N1)} - ${F.K} \cdot ${tex(F_N2)} = ${tex(F_C, 2)}\) € (mit genaueren Werten von \(N\): ${eur2(F_BS.call)}). Das Recht, ein Jahr lang an Kursgewinnen teilzuhaben, kostet hier also knapp 8 % des Kurses.</p>`,
          T`<p>\(${F.S} \cdot ${tex(F_N1)} - ${F.K} \cdot ${tex(F_N2)} = ${tex(F_C, 2)}\) euros (with more precise values of \(N\): ${eur2(F_BS.call)}). So one year of upside here costs just under 8% of the price.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Märkte 6: In der GBM mit Drift \(\mu\) ist \(P(S_T > K) = \Phi\Big(\dfrac{\ln(S/K) + (\mu - \tfrac12\sigma^2)\,T}{\sigma\sqrt T}\Big)\).`,
          T`Markets 6: in the GBM with drift \(\mu\), \(P(S_T > K) = \Phi\Big(\dfrac{\ln(S/K) + (\mu - \tfrac12\sigma^2)\,T}{\sigma\sqrt T}\Big)\).`),
        body: L(T`<p>Risikoneutral wächst die Aktie im Mittel wie Geld auf der Bank – wie mit \(q\) in Lektion 3. Für \(\mu\) steht dann der Zins \(r\). Welcher Teil der Black–Scholes-Formel ist dann diese Wahrscheinlichkeit?</p>`,
          T`<p>Risk-neutrally, the share grows on average like money in the bank – as with \(q\) in lesson 3. Then the interest rate \(r\) takes the place of \(\mu\). Which part of the Black–Scholes formula is this probability then?</p>`),
        options: [
          { value: 'd2', label: texLabel('N(d_2)') },
          { value: 'd1', label: texLabel('N(d_1)'), why: L(T`In \(d_1\) steht \(+\tfrac12\sigma^2\), hier \(-\tfrac12\sigma^2\). Ziehst du \(\sigma\sqrt T\) von \(d_1\) ab, erhältst du den Ausdruck.`, T`\(d_1\) contains \(+\tfrac12\sigma^2\), this has \(-\tfrac12\sigma^2\). Subtract \(\sigma\sqrt T\) from \(d_1\) and you get the expression.`) },
          { value: 'disc', label: texLabel('e^{-rT}'), why: L(T`Das ist der Abzinsfaktor für \(K\), keine Wahrscheinlichkeit.`, T`That is the discount factor for \(K\), not a probability.`) },
          { value: 'none', label: L('Keiner – die Formel enthält keine Wahrscheinlichkeit', 'None – the formula contains no probability'), why: L('Doch, eine risikoneutrale: die mit r statt μ.', 'It does, a risk-neutral one: the one with r instead of μ.') }
        ],
        answer: 'd2',
        explain: L(T`<p>\(\dfrac{\ln(S/K) + (r - \tfrac12\sigma^2)T}{\sigma\sqrt T} = d_1 - \sigma\sqrt T = d_2\). Also ist \(N(d_2)\) die <strong>risikoneutrale</strong> Wahrscheinlichkeit, dass der Call im Geld endet. Der zweite Teil der Formel liest sich: \(K\) zahlen, abgezinst, mal die Wahrscheinlichkeit, dass du ausübst. Im Beispiel ist \(N(${tex(F_D2)}) \approx ${tex(F_N2, 2)}\) – nicht die echte Wahrscheinlichkeit, denn \(\mu\) fehlt.</p>`,
          T`<p>\(\dfrac{\ln(S/K) + (r - \tfrac12\sigma^2)T}{\sigma\sqrt T} = d_1 - \sigma\sqrt T = d_2\). So \(N(d_2)\) is the <strong>risk-neutral</strong> probability that the call finishes in the money. The second part of the formula reads: pay \(K\), discounted, times the probability that you exercise. In the example \(N(${tex(F_D2)}) \approx ${tex(F_N2, 2)}\) – not the real probability, because \(\mu\) is missing.</p>`)
      },
      {
        type: 'sim',
        body: L(`<p>Orange: der Black–Scholes-Preis eines Calls mit K = ${eur(CURVE.K)} für jeden heutigen Kurs S; grau: die Auszahlung am Ende. Halbiere die Laufzeit mehrmals und verändere σ und r. Wie bewegt sich die Kurve?</p>`,
          `<p>Orange: the Black–Scholes price of a call with K = ${eur(CURVE.K)} for every price S today; grey: the payoff at expiry. Halve the time to expiry several times and change σ and r. How does the curve move?</p>`),
        widget: bsCurve,
        explain: L('<p>Je kürzer die Laufzeit, desto enger schmiegt sich die Kurve an den Knick der Auszahlung. Mehr σ hebt sie überall an, mehr r ein wenig.</p>',
          '<p>The shorter the time to expiry, the more closely the curve hugs the kink of the payoff. More σ lifts it everywhere, more r a little.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(`Im Widget: Black–Scholes-Preis eines Calls mit K = ${eur(CURVE.K)} über dem heutigen Kurs S; einstellbar waren die Laufzeit, σ und r.`,
          `In the widget: the Black–Scholes price of a call with K = ${eur(CURVE.K)} against today’s price S; you could set the time to expiry, σ and r.`),
        body: L('<p>Welche Änderung machte den Call billiger, bei gleichem heutigem Kurs?</p>', '<p>Which change made the call cheaper, at the same price today?</p>'),
        options: [
          { value: 'time', label: L('Eine kürzere Laufzeit', 'A shorter time to expiry') },
          { value: 'sig', label: L('Ein größeres σ', 'A larger σ'), why: L('Mehr σ hebt die Kurve: mehr Chance auf eine große Auszahlung.', 'More σ lifts the curve: more chance of a large payoff.') },
          { value: 'r', label: L('Ein höherer Zins r', 'A higher interest rate r'),
            why: L(T`Mit höherem Zins ist der Betrag \(K\), den du am Ende zahlst, heute weniger wert: Der Call wird teurer.`, T`With a higher rate, the amount \(K\) you pay at the end is worth less today: the call becomes more expensive.`) }
        ],
        answer: 'time',
        explain: L(T`<p>Weniger Zeit heißt weniger Gelegenheit für große Bewegungen: Der Teil des Preises über der Auszahlung, der <strong>Zeitwert</strong>, schmilzt. Am Ende bleibt nur \(\max(S - K,\ 0)\). In Lektion 5 heißt diese Abnahme Theta.</p>`,
          T`<p>Less time means less opportunity for large moves: the part of the price above the payoff, the <strong>time value</strong>, melts away. At expiry only \(\max(S - K,\ 0)\) remains. Lesson 5 calls this decline theta.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Die Formel gilt im Modell. Welche Annahme braucht Black–Scholes <em>nicht</em>?</p>', '<p>The formula holds within the model. Which assumption does Black–Scholes <em>not</em> need?</p>'),
        options: [
          { value: 'mu', label: L('Man kennt die Drift μ der Aktie', 'The drift μ of the share is known') },
          { value: 'sig', label: L('σ bleibt bis zum Ende konstant', 'σ stays constant until expiry'),
            why: L('Doch: Im Modell folgt der Kurs einer GBM mit festem σ. In echten Märkten schwankt σ – eine der größten Schwächen des Modells.', 'It does: in the model the price follows a GBM with a fixed σ. In real markets σ changes – one of the model’s biggest weaknesses.') },
          { value: 'hedge', label: L('Man handelt jederzeit ohne Kosten und passt Δ laufend an', 'You can trade at any time without costs and adjust Δ continuously'),
            why: L('Doch: Der Nachbau braucht ständiges Umschichten ohne Gebühren und Spread. In der Praxis sichert man in Schritten und mit Kosten ab – Lektion 5 zeigt, was das bedeutet.', 'It does: replication needs constant rebalancing without fees or spread. In practice you hedge in steps and with costs – lesson 5 shows what that means.') },
          { value: 'rate', label: L('Der Zins r ist fest und bekannt', 'The interest rate r is fixed and known'),
            why: L('Doch, im Modell ist r fest – bei kurzen Laufzeiten meist eine harmlose Annahme.', 'It does: in the model r is fixed – for short expiries usually a harmless assumption.') }
        ],
        answer: 'mu',
        explain: L(T`<p>\(\mu\) kommt in der Formel nicht vor – der Nachbau braucht es nicht. Die Annahmen sind: Der Kurs folgt einer GBM mit konstantem \(\sigma\); der Zins ist fest; die Aktie zahlt keine Dividende; Leerverkauf ist erlaubt; man handelt jederzeit und ohne Kosten. Echte Märkte verletzen vor allem die erste und die letzte.</p>`,
          T`<p>\(\mu\) does not appear in the formula – replication does not need it. The assumptions are: the price follows a GBM with constant \(\sigma\); the interest rate is fixed; the share pays no dividend; short selling is allowed; you can trade at any time and without costs. Real markets break above all the first and the last.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Händler quotieren Optionen oft in \(\sigma\): als <strong>implizite Volatilität</strong>, mit der die Formel den Marktpreis ergibt. Für \(S = K\) und \(r = 0\) gilt die Faustregel \(C \approx 0{,}4\,S\,\sigma\sqrt T\). Ein Call mit S = K = ${eur(IV.S)} und \(T = 1\) kostet am Markt ${eur(IV.C)}. Welche implizite Volatilität ergibt die Faustregel?</p>`,
          T`<p>Traders often quote options in \(\sigma\): as the <strong>implied volatility</strong> at which the formula gives the market price. For \(S = K\) and \(r = 0\) the rule of thumb is \(C \approx 0.4\,S\,\sigma\sqrt T\). A call with S = K = ${eur(IV.S)} and \(T = 1\) costs ${eur(IV.C)} on the market. Which implied volatility does the rule of thumb give?</p>`),
        answer: IV_RULE,
        percentHint: false,
        mistakes: [
          { value: IV_RULE * 100, message: L('Gib σ als Dezimalzahl oder mit Prozentzeichen ein, etwa 0,25 oder 25 %.', 'Enter σ as a decimal or with a percent sign, e.g. 0.25 or 25%.') },
          { value: round6(IV.C / IV.S), message: L(T`Das ist \(C/S\). Teile noch durch \(0{,}4\sqrt T\).`, T`That is \(C/S\). Still divide by \(0.4\sqrt T\).`) },
          { value: round6(0.4 * IV.C / IV.S), message: L('Durch 0,4 teilen, nicht mit 0,4 malnehmen.', 'Divide by 0.4, do not multiply by it.') }
        ],
        scaffold: {
          body: L(T`<p>Was ergibt die Faustregel für \(\sigma = 20\,\%\)?</p>`, T`<p>What does the rule of thumb give for \(\sigma = 20\%\)?</p>`),
          options: [{ value: 'eight', label: eur(IV_CHECK) }, { value: 'tiny', label: eur2(IV_CHECK / 100) }, { value: 'twenty', label: eur(20) }],
          answer: 'eight',
          explain: L(T`\(0{,}4 \cdot ${F.S} \cdot ${tex(F.sig)} \cdot 1 = ${IV_CHECK}\) € – nah an den genauen ${eur2(F_BS.call)}. Für ${eur(IV.C)} muss \(\sigma\) also größer sein.`,
            T`\(0.4 \cdot ${F.S} \cdot ${tex(F.sig)} \cdot 1 = ${IV_CHECK}\) euros – close to the exact ${eur2(F_BS.call)}. For ${eur(IV.C)}, \(\sigma\) must therefore be larger.`)
        },
        explain: L(T`<p>\(\sigma \approx \dfrac{${IV.C}}{0{,}4 \cdot ${IV.S} \cdot 1} = ${tex(IV_RULE)}\), also ${pct(IV_RULE, 0)} (mit der genauen Formel ${pct(IV_EXACT, 1)}). Die 0,4 ist die Höhe der Glockenkurve bei 0, \(1/\sqrt{2\pi} \approx 0{,}4\): Für \(S = K\), \(r = 0\) ist \(C = S\,(N(d_1) - N(d_2))\), die Fläche über der Breite \(\sigma\sqrt T\) um 0. Ein Options-Market-Maker stellt Geld- und Briefkurs oft in Volatilität, etwa ${pct(IV.bid, 0)} / ${pct(IV.ask, 0)}, und rechnet sie mit der Formel in Euro um.</p>`,
          T`<p>\(\sigma \approx \dfrac{${IV.C}}{0.4 \cdot ${IV.S} \cdot 1} = ${tex(IV_RULE)}\), so ${pct(IV_RULE, 0)} (with the exact formula ${pct(IV_EXACT, 1)}). The 0.4 is the height of the bell curve at 0, \(1/\sqrt{2\pi} \approx 0.4\): for \(S = K\), \(r = 0\), \(C = S\,(N(d_1) - N(d_2))\), the area over the width \(\sigma\sqrt T\) around 0. An options market maker often quotes bid and ask in volatility, say ${pct(IV.bid, 0)} / ${pct(IV.ask, 0)}, and converts them into euros with the formula.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>S = K = ${eur(R5.S)}, \(r = ${tex(R5.r * 100)}\,\%\), \(\sigma = ${tex(R5.sig * 100)}\,\%\), \(T = 1\) Jahr. Was kostet der Call nach Black–Scholes? Es ist \(N(${tex(R5_D2)}) \approx ${tex(R5_N2)}\), \(N(${tex(R5_D1)}) \approx ${tex(R5_N1)}\) und \(e^{-${tex(R5.r * R5.T)}} \approx ${tex(R5_DISC)}\).</p>`,
          T`<p>S = K = ${eur(R5.S)}, \(r = ${tex(R5.r * 100)}\%\), \(\sigma = ${tex(R5.sig * 100)}\%\), \(T = 1\) year. What does the call cost according to Black–Scholes? You have \(N(${tex(R5_D2)}) \approx ${tex(R5_N2)}\), \(N(${tex(R5_D1)}) \approx ${tex(R5_N1)}\) and \(e^{-${tex(R5.r * R5.T)}} \approx ${tex(R5_DISC)}\).</p>`),
        answer: R5_C,
        unit: '€',
        percentHint: false,
        mistakes: distinct(R5_C, [
          { value: round6(R5.S * R5_N1 - R5.K * R5_N2), message: L(T`\(K\) wird erst am Ende gezahlt: \(K e^{-rT}\), nicht \(K\).`, T`\(K\) is paid only at the end: \(K e^{-rT}\), not \(K\).`) },
          { value: round6(R5.S * R5_N2 - R5_KD * R5_N1), message: L(T`Vertauscht: \(d_1\) ist der größere Wert, \(d_2 = d_1 - \sigma\sqrt T\).`, T`Swapped: \(d_1\) is the larger value, \(d_2 = d_1 - \sigma\sqrt T\).`) },
          { value: round6(R5.S * R5_N1), message: L(T`Der zweite Teil fehlt: minus \(K e^{-rT} N(d_2)\).`, T`The second part is missing: minus \(K e^{-rT} N(d_2)\).`) }
        ]),
        explain: L(T`<p>\(d_1 = \dfrac{0 + (${tex(R5.r)} + ${tex(R5.sig * R5.sig / 2)}) \cdot 1}{${tex(R5.sig)}} = ${tex(R5_D1)}\), \(d_2 = ${tex(R5_D2)}\). \(C = ${R5.S} \cdot ${tex(R5_N1)} - ${R5.K} \cdot ${tex(R5_DISC)} \cdot ${tex(R5_N2)} \approx ${tex(R5_C, 2)}\) €. Das ist der Call aus Lektion 2 – dort stand sein Preis einfach da.</p>`,
          T`<p>\(d_1 = \dfrac{0 + (${tex(R5.r)} + ${tex(R5.sig * R5.sig / 2)}) \cdot 1}{${tex(R5.sig)}} = ${tex(R5_D1)}\), \(d_2 = ${tex(R5_D2)}\). \(C = ${R5.S} \cdot ${tex(R5_N1)} - ${R5.K} \cdot ${tex(R5_DISC)} \cdot ${tex(R5_N2)} \approx ${tex(R5_C, 2)}\) euros. This is the call of lesson 2 – there its price was simply given.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine Wette zahlt ${eur(DIG_PAY)}, wenn eine Aktie in einem Jahr über ${eur(R5.K)} steht, sonst nichts. Heute steht sie bei ${eur(R5.S)}; \(r = ${tex(R5.r * 100)}\,\%\), \(\sigma = ${tex(R5.sig * 100)}\,\%\), also \(d_2 = ${tex(R5_D2)}\) mit \(N(${tex(R5_D2)}) \approx ${tex(R5_N2)}\); \(e^{-${tex(R5.r)}} \approx ${tex(R5_DISC)}\). Was ist die Wette im Modell wert?</p>`,
          T`<p>A bet pays ${eur(DIG_PAY)} if a share stands above ${eur(R5.K)} in one year, and nothing otherwise. Today it stands at ${eur(R5.S)}; \(r = ${tex(R5.r * 100)}\%\), \(\sigma = ${tex(R5.sig * 100)}\%\), so \(d_2 = ${tex(R5_D2)}\) with \(N(${tex(R5_D2)}) \approx ${tex(R5_N2)}\); \(e^{-${tex(R5.r)}} \approx ${tex(R5_DISC)}\). What is the bet worth in the model?</p>`),
        answer: DIG,
        unit: '€',
        percentHint: false,
        mistakes: distinct(DIG, [
          { value: round6(DIG_PAY * R5_N2), message: L('Die 100 € kommen erst in einem Jahr: noch abzinsen.', 'The €100 comes only in one year: discount it.') },
          { value: DIG_PAY / 2, message: L('50 : 50 ist hier nicht die risikoneutrale Wahrscheinlichkeit.', '50 : 50 is not the risk-neutral probability here.') },
          { value: round6(DIG_PAY * R5_DISC / 2), message: L(T`Die risikoneutrale Wahrscheinlichkeit ist \(N(d_2)\), nicht ½.`, T`The risk-neutral probability is \(N(d_2)\), not ½.`) }
        ]),
        explain: L(T`<p>Risikoneutral bewertet: abgezinste mittlere Auszahlung \(e^{-rT} \cdot ${DIG_PAY} \cdot N(d_2) = ${tex(R5_DISC)} \cdot ${tex(DIG_PAY * R5_N2, 2)} \approx ${tex(DIG, 2)}\) €. Das ist genau der zweite Teil der Formel, mit ${eur(DIG_PAY)} statt \(K\). Es zählt die risikoneutrale Wahrscheinlichkeit, nicht die echte.</p>`,
          T`<p>Priced risk-neutrally: the discounted mean payoff \(e^{-rT} \cdot ${DIG_PAY} \cdot N(d_2) = ${tex(R5_DISC)} \cdot ${tex(DIG_PAY * R5_N2, 2)} \approx ${tex(DIG, 2)}\) euros. This is exactly the second part of the formula, with ${eur(DIG_PAY)} instead of \(K\). What counts is the risk-neutral probability, not the real one.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 5: Delta, gamma, vega, theta
  // =====================================================================

  // The same call as in lesson 4: S = K = €100, r = 0, σ = 20 %, one year.
  const G_UP = bs(with_(F, { S: F.S + 1 })).call - F_BS.call;
  const G_DELTA = F_N1;
  const G_N = 100;
  const G_HEDGE = round6(G_N * G_DELTA);
  const G_PUT = round6(G_DELTA - 1);
  // Deltas at €90, €100 and €110 as the learner is given them (two decimals); rebalancing in whole shares.
  const DELTA_AT = [90, 100, 110].map((s) => round2(bs(with_(F, { S: s })).delta));
  const G_HOLD = Math.round(G_N * DELTA_AT[1]);
  const G_NEED = Math.round(G_N * DELTA_AT[2]);
  const G_LOW = Math.round(G_N * DELTA_AT[0]);
  const G_REB = G_NEED - G_HOLD;
  const GIVEN_F = L(T`S = K = ${eur(F.S)}, \(r = 0\), \(\sigma = ${tex(F.sig * 100)}\,\%\), \(T = 1\) Jahr`, T`S = K = ${eur(F.S)}, \(r = 0\), \(\sigma = ${tex(F.sig * 100)}\%\), \(T = 1\) year`);
  // Vega and theta by the rule of thumb, and exactly.
  const VEGA_STEP = 0.01;
  const VEGA_RULE = round6(0.4 * F.S * Math.sqrt(F.T) * VEGA_STEP);
  const VEGA_EXACT = bs(with_(F, { sig: F.sig + VEGA_STEP })).call - F_BS.call;
  const VEGA_BOOK = round6(G_N * VEGA_RULE);
  const THETA_T = 0.25;
  const THETA_FULL = round6(0.4 * F.S * F.sig * Math.sqrt(F.T));
  const THETA_RULE = round6(0.4 * F.S * F.sig * Math.sqrt(THETA_T));
  const THETA_EXACT = bs(with_(F, { T: THETA_T })).call;
  // Bought puts: the call's N(d1) is given.
  const PUTS = { n: 200, nd1: 0.62 };
  const PUTS_DELTA = round6(PUTS.nd1 - 1);
  const PUTS_BUY = Math.round(-PUTS.n * PUTS_DELTA);
  const JUMP = { n: 500, move: 0.08 };
  // P&L decomposition of a hedged book of bought calls (the call F): the book's Greeks as given (two decimals;
  // theta per calendar day, vega per percentage point), a night with a price move and a fall in implied volatility.
  const PNL = { n: 100, move: 5, days: 1, pts: -1 };
  const PNL_GAMMA = round2(PNL.n * F_BS.gamma);
  const PNL_THETA = round2(PNL.n * F_BS.theta / 365);
  const PNL_VEGA = round2(PNL.n * F_BS.vega * 0.01);
  const PNL_G = round6(0.5 * PNL_GAMMA * PNL.move * PNL.move);
  const PNL_T = round6(PNL_THETA * PNL.days);
  const PNL_V = round6(PNL_VEGA * PNL.pts);
  const PNL_ANS = round6(PNL_G + PNL_T + PNL_V);
  const PNL_EXACT = PNL.n * (bs(with_(F, { S: F.S + PNL.move, T: F.T - PNL.days / 365, sig: F.sig + PNL.pts / 100 })).call - F_BS.call - F_BS.delta * PNL.move);

  SL.registerCardLesson({
    id: 'm7-greeks',
    area: AREA,
    level: 7,
    order: 5,
    title: L('Delta, Gamma, Vega, Theta', 'Delta, gamma, vega, theta'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(`<p>Du hast einen Call verkauft: ${GIVEN_F}; Preis nach Black–Scholes ${eur2(F_BS.call)}. Gleich darauf steigt die Aktie um 1 €. Um wie viel ändert sich der Preis des Calls ungefähr?</p>`,
          `<p>You have sold a call: ${GIVEN_F}; Black–Scholes price ${eur2(F_BS.call)}. Right afterwards the share rises by €1. By roughly how much does the call’s price change?</p>`),
        options: [
          { value: 'one', label: L('Um etwa 1 €', 'By about €1'), why: L('So viel bewegt sich ein Call, der fast sicher ausgeübt wird. Hier ist das offen.', 'That is how much a call moves that is almost certain to be exercised. Here that is open.') },
          { value: 'half', label: L('Um etwa 0,50 €', 'By about €0.50'), why: L('Gut geschätzt.', 'Well estimated.') },
          { value: 'zero', label: L('Fast gar nicht – erst am Ende zählt der Kurs', 'Hardly at all – only the price at expiry counts'),
            why: L('Der Preis heute hängt am Kurs heute: Steigt S, steigt die Chance, im Geld zu enden.', 'The price today depends on the price today: if S rises, so does the chance of finishing in the money.') }
        ],
        explain: L(T`<p>Mit der Formel steigt der Preis von ${eur2(F_BS.call)} auf ${eur2(F_BS.call + G_UP)}, also um ${eur2(G_UP)}. Diese Empfindlichkeit heißt <strong>Delta</strong> \(\Delta\) – die Hedge-Ratio aus Lektion 3, jetzt für kleine Bewegungen. Im Modell ist \(\Delta = N(d_1)\), hier \(N(${tex(F_D1)}) \approx ${tex(G_DELTA, 2)}\).</p>`,
          T`<p>With the formula the price rises from ${eur2(F_BS.call)} to ${eur2(F_BS.call + G_UP)}, that is by ${eur2(G_UP)}. This sensitivity is called <strong>delta</strong> \(\Delta\) – the hedge ratio of lesson 3, now for small moves. In the model \(\Delta = N(d_1)\), here \(N(${tex(F_D1)}) \approx ${tex(G_DELTA, 2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(`<p>Ein Call mit K = ${eur(100)} steht tief im Geld: Die Aktie steht bei ${eur(150)}, und bis zum Ende ist es nicht mehr lang. Die Aktie steigt um 1 €. Um wie viel steigt der Call ungefähr?</p>`,
          `<p>A call with K = ${eur(100)} is deep in the money: the share stands at ${eur(150)}, and expiry is not far off. The share rises by €1. By roughly how much does the call rise?</p>`),
        options: [
          { value: 'one', label: L('Um fast 1 €', 'By almost €1') },
          { value: 'half', label: L('Um etwa 0,50 €', 'By about €0.50'),
            why: L('So viel ist es am Geld (S ≈ K), wo offen ist, ob ausgeübt wird. Hier wird der Call fast sicher ausgeübt.', 'That is the amount at the money (S ≈ K), where it is open whether it will be exercised. Here the call is almost certain to be exercised.') },
          { value: 'zero', label: L('Um fast 0 €', 'By almost €0'),
            why: L(`So verhält sich ein Call tief aus dem Geld, etwa bei S = ${eur(50)}: Er verfällt fast sicher wertlos.`, `That is how a call deep out of the money behaves, say at S = ${eur(50)}: it almost certainly expires worthless.`) }
        ],
        answer: 'one',
        explain: L(T`<p>Fast sicher ausgeübt, zahlt der Call etwa \(S_T - K\): Er bewegt sich wie die Aktie. \(\Delta\) eines Calls liegt immer zwischen 0 und 1 – fast 0 tief aus dem Geld, um ½ am Geld, fast 1 tief im Geld.</p>`,
          T`<p>Almost certain to be exercised, the call pays about \(S_T - K\): it moves like the share. The \(\Delta\) of a call always lies between 0 and 1 – almost 0 deep out of the money, around ½ at the money, almost 1 deep in the money.</p>`)
      },
      {
        type: 'number',
        given: L(T`${GIVEN_F}; Delta des Calls \(\Delta = N(d_1) = N(${tex(F_D1)}) \approx ${tex(G_DELTA)}\).`, T`${GIVEN_F}; delta of the call \(\Delta = N(d_1) = N(${tex(F_D1)}) \approx ${tex(G_DELTA)}\).`),
        body: L(`<p>Du hast als Market Maker ${G_N} dieser Calls verkauft. Wie viele Aktien kaufst du, damit kleine Kursbewegungen dein Ergebnis nicht ändern?</p>`,
          `<p>As a market maker you have sold ${G_N} of these calls. How many shares do you buy so that small price moves do not change your result?</p>`),
        answer: G_HEDGE,
        unit: L('Aktien', 'shares'),
        percentHint: false,
        mistakes: [
          { value: G_N, message: L('Eine Aktie je Call wäre der Hedge für Calls tief im Geld. Hier bewegt sich ein Call nur um Δ je Euro.', 'One share per call would hedge calls deep in the money. Here a call moves only by Δ per euro.') },
          { value: round6(G_N * (1 - G_DELTA)), message: L('Das ist 1 − Δ je Call. Der Call bewegt sich um Δ.', 'That is 1 − Δ per call. The call moves by Δ.') },
          { value: G_DELTA, message: L(`Das ist Δ je Call; du hast ${G_N} verkauft.`, `That is Δ per call; you sold ${G_N}.`) }
        ],
        explain: L(T`<p>\(${G_N} \cdot ${tex(G_DELTA)} \approx ${Math.round(G_HEDGE)}\) Aktien. Steigt die Aktie um 1 €, gewinnen die Aktien etwa ${eur(Math.round(G_HEDGE))}, und die verkauften Calls kosten dich etwa ${eur(Math.round(G_HEDGE))} – zusammen fast nichts. So ein Bestand heißt <strong>delta-neutral</strong>.</p>`,
          T`<p>\(${G_N} \cdot ${tex(G_DELTA)} \approx ${Math.round(G_HEDGE)}\) shares. If the share rises by €1, the shares gain about ${eur(Math.round(G_HEDGE))} and the calls you sold cost you about ${eur(Math.round(G_HEDGE))} – together almost nothing. Such a book is called <strong>delta-neutral</strong>.</p>`)
      },
      {
        type: 'number',
        given: L(T`Put-Call-Parität: \(C - P = S - K e^{-rT}\). Delta des Calls hier: \(N(${tex(F_D1)}) \approx ${tex(G_DELTA)}\).`, T`Put–call parity: \(C - P = S - K e^{-rT}\). Delta of the call here: \(N(${tex(F_D1)}) \approx ${tex(G_DELTA)}\).`),
        body: L('<p>Steigt S um 1 €, steigt die rechte Seite der Parität um genau 1 €. Wie groß ist dann das Delta des Puts mit gleichem K und gleicher Laufzeit?</p>',
          '<p>If S rises by €1, the right-hand side of parity rises by exactly €1. What, then, is the delta of the put with the same K and expiry?</p>'),
        answer: G_PUT,
        percentHint: false,
        mistakes: [
          { value: -G_PUT, message: L('Ein Put verliert, wenn die Aktie steigt: Sein Delta ist negativ.', 'A put loses when the share rises: its delta is negative.') },
          { value: round6(G_DELTA + 1), message: L('C − P steigt um 1 €. Also Put-Delta = Call-Delta − 1.', 'C − P rises by €1. So put delta = call delta − 1.') },
          { value: -G_DELTA, message: L('Das ist das Call-Delta mit Minus. Rechne Call-Delta − 1.', 'That is the call delta with a minus sign. Work out call delta − 1.') }
        ],
        scaffold: {
          body: L('<p>Um wie viel steigt C − P, wenn S um 1 € steigt?</p>', '<p>By how much does C − P rise when S rises by €1?</p>'),
          options: [{ value: 'one', label: eur(1) }, { value: 'zero', label: eur(0) }, { value: 'delta', label: eur2(G_DELTA) }],
          answer: 'one',
          explain: L(T`Um genau 1 €, weil \(S - K e^{-rT}\) um 1 € steigt.`, T`By exactly €1, because \(S - K e^{-rT}\) rises by €1.`)
        },
        explain: L(T`<p>\(\Delta_C - \Delta_P = 1\), also \(\Delta_P = ${tex(G_DELTA)} - 1 = ${tex(G_PUT)}\). Allgemein ist das Put-Delta \(N(d_1) - 1\), zwischen −1 und 0. Wer Puts verkauft hat, sichert sich daher mit Leerverkäufen ab.</p>`,
          T`<p>\(\Delta_C - \Delta_P = 1\), so \(\Delta_P = ${tex(G_DELTA)} - 1 = ${tex(G_PUT)}\). In general the put delta is \(N(d_1) - 1\), between −1 and 0. Someone who has sold puts therefore hedges with short sales.</p>`)
      },
      {
        type: 'choice',
        given: L(`${G_N} Calls verkauft (${GIVEN_F}), abgesichert mit ${G_HOLD} Aktien. Delta eines Calls: bei S = ${eur(90)} ≈ ${num(DELTA_AT[0], 2)}; bei ${eur(100)} ≈ ${num(DELTA_AT[1], 2)}; bei ${eur(110)} ≈ ${num(DELTA_AT[2], 2)}.`,
          `${G_N} calls sold (${GIVEN_F}), hedged with ${G_HOLD} shares. Delta of one call: at S = ${eur(90)} ≈ ${num(DELTA_AT[0], 2)}; at ${eur(100)} ≈ ${num(DELTA_AT[1], 2)}; at ${eur(110)} ≈ ${num(DELTA_AT[2], 2)}.`),
        body: L(`<p>Die Aktie steigt von ${eur(100)} auf ${eur(110)}. Was tust du, um wieder delta-neutral zu sein?</p>`, `<p>The share rises from ${eur(100)} to ${eur(110)}. What do you do to be delta-neutral again?</p>`),
        options: [
          { value: 'buy', label: L(`Etwa ${G_REB} Aktien dazukaufen`, `Buy about ${G_REB} more shares`) },
          { value: 'sell', label: L(`Etwa ${G_REB} Aktien verkaufen`, `Sell about ${G_REB} shares`),
            why: L(`Nach dem Anstieg brauchst du mehr Aktien: ${G_N} · ${num(DELTA_AT[2], 2)} = ${G_NEED} statt ${G_HOLD}.`, `After the rise you need more shares: ${G_N} · ${num(DELTA_AT[2], 2)} = ${G_NEED} instead of ${G_HOLD}.`) },
          { value: 'none', label: L('Nichts – der Hedge gilt bis zum Ende', 'Nothing – the hedge holds until expiry'),
            why: L('Δ ändert sich mit dem Kurs; ein Hedge muss nachgeführt werden.', 'Δ changes with the price; a hedge has to be adjusted.') }
        ],
        answer: 'buy',
        explain: L(T`<p>Du brauchst jetzt ${G_NEED} Aktien und hast ${G_HOLD}: also ${G_REB} dazukaufen. Nach einem Rückgang auf ${eur(90)} müsstest du dagegen auf ${G_LOW} Aktien verkaufen. Wie schnell sich \(\Delta\) mit S ändert, heißt <strong>Gamma</strong> \(\Gamma\); für gekaufte Calls und Puts ist \(\Gamma > 0\). Als Verkäufer kaufst du nach Anstiegen und verkaufst nach Rückgängen – teuer kaufen, billig verkaufen. Was das kostet, zeigt die Simulation.</p>`,
          T`<p>You now need ${G_NEED} shares and have ${G_HOLD}: so buy ${G_REB} more. After a fall to ${eur(90)} you would instead have to sell down to ${G_LOW} shares. How fast \(\Delta\) changes with S is called <strong>gamma</strong> \(\Gamma\); for bought calls and puts, \(\Gamma > 0\). As the seller you buy after rises and sell after falls – buy high, sell low. The simulation shows what this costs.</p>`)
      },
      {
        type: 'sim',
        body: L(`<p>Du verkaufst ${DH.n} Calls (S = K = ${eur(DH.s0)}, 3 Monate, Zins 0) zum Black–Scholes-Preis mit σ = ${pct(DH.sig, 0)} und passt den Delta-Hedge einmal pro Handelstag an. Blau: dein Gewinn ohne Absicherung; orange: mit Delta-Hedge. Zieh mindestens drei Kurspfade – auch mit einer tatsächlichen Volatilität der Aktie von 10 % und 30 %.</p>`,
          `<p>You sell ${DH.n} calls (S = K = ${eur(DH.s0)}, 3 months, zero interest) at the Black–Scholes price with σ = ${pct(DH.sig, 0)} and adjust the delta hedge once per trading day. Blue: your profit without a hedge; orange: with the delta hedge. Draw at least three price paths – also with an actual volatility of the share of 10% and 30%.</p>`),
        widget: deltaHedge,
        explain: L('<p>Ohne Hedge schwankt der Gewinn um Hunderte Euro. Mit Hedge bleibt er nah an einem Wert – und dieser Wert hängt von der tatsächlichen Volatilität ab. Vergleiche 10 %, 20 % und 30 %.</p>',
          '<p>Without a hedge the profit swings by hundreds of euros. With the hedge it stays close to one value – and that value depends on the actual volatility. Compare 10%, 20% and 30%.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(`Simulation: ${DH.n} Calls zum Preis mit σ = ${pct(DH.sig, 0)} verkauft und täglich delta-abgesichert; die tatsächliche Volatilität der Aktie war 10 %, 20 % oder 30 %.`,
          `Simulation: ${DH.n} calls sold at the price for σ = ${pct(DH.sig, 0)} and delta-hedged daily; the actual volatility of the share was 10%, 20% or 30%.`),
        body: L('<p>Bei welcher tatsächlichen Volatilität verlor der abgesicherte Verkäufer im Mittel Geld?</p>', '<p>At which actual volatility did the hedged seller lose money on average?</p>'),
        options: [
          { value: 'hi', label: L('Bei 30 %', 'At 30%') },
          { value: 'lo', label: L('Bei 10 %', 'At 10%'), why: L('Bei 10 % schwankt die Aktie weniger, als der Preis annimmt: Der Verkäufer behält einen Teil der Prämie.', 'At 10% the share moves less than the price assumes: the seller keeps part of the premium.') },
          { value: 'mid', label: L('Bei 20 %', 'At 20%'), why: L('Bei 20 % stimmt der Preis: Im Mittel bleibt fast genau null; die Pfade streuen nur wenig um null.', 'At 20% the price is right: on average almost exactly zero is left; the paths scatter only a little around zero.') },
          { value: 'none', label: L('Bei keiner – der Hedge schützt vollständig', 'At none – the hedge protects completely'),
            why: L('Der Hedge schützt vor der Richtung der Bewegung, nicht vor ihrer Stärke.', 'The hedge protects against the direction of the move, not against its size.') }
        ],
        answer: 'hi',
        explain: L('<p>Bei 30 % schwankt die Aktie stärker, als der Preis annimmt: Das Nachkaufen nach Anstiegen und Verkaufen nach Rückgängen (Gamma) kostet mehr, als die Prämie über die Zeit einbringt (Theta, gleich mehr). Ein abgesicherter Optionsverkäufer verkauft also Volatilität: Er gewinnt, wenn die Aktie ruhiger ist, als der Preis sagt.</p>',
          '<p>At 30% the share moves more than the price assumes: buying after rises and selling after falls (gamma) costs more than the premium brings in over time (theta, more on that shortly). So a hedged option seller is selling volatility: he gains if the share is calmer than the price says.</p>')
      },
      {
        type: 'number',
        given: RULE_GIVEN,
        body: L(T`<p><strong>Vega</strong> misst, wie stark der Preis auf \(\sigma\) reagiert. Um wie viel steigt nach der Faustregel ein Call mit S = K = ${eur(F.S)} und \(T = 1\), wenn \(\sigma\) von 20 % auf 21 % steigt?</p>`,
          T`<p><strong>Vega</strong> measures how strongly the price reacts to \(\sigma\). By how much does a call with S = K = ${eur(F.S)} and \(T = 1\) rise by the rule of thumb if \(\sigma\) rises from 20% to 21%?</p>`),
        answer: VEGA_RULE,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: round6(0.4 * F.S * Math.sqrt(F.T)), message: L(T`Ein Prozentpunkt ist \(\Delta\sigma = 0{,}01\), nicht 1.`, T`One percentage point is \(\Delta\sigma = 0.01\), not 1.`) },
          { value: round6(0.4 * F.S * (F.sig + VEGA_STEP) * Math.sqrt(F.T)), message: L('Das ist der neue Preis. Gefragt ist die Änderung.', 'That is the new price. The question asks for the change.') },
          { value: round6(0.4 * F.S * Math.sqrt(F.T) * 0.1), message: L(T`Ein Prozentpunkt ist \(0{,}01\), nicht \(0{,}1\).`, T`One percentage point is \(0.01\), not \(0.1\).`) }
        ],
        explain: L(T`<p>\(0{,}4 \cdot ${F.S} \cdot ${tex(VEGA_STEP)} \cdot 1 = ${tex(VEGA_RULE, 2)}\) € je Prozentpunkt (Black–Scholes genau: ${eur2(VEGA_EXACT)}). Vega ist für gekaufte Optionen positiv. Wer ${G_N} Calls verkauft hat, verliert also etwa ${eur(VEGA_BOOK)}, wenn die implizite Volatilität um einen Punkt steigt – auch wenn sich die Aktie nicht bewegt.</p>`,
          T`<p>\(0.4 \cdot ${F.S} \cdot ${tex(VEGA_STEP)} \cdot 1 = ${tex(VEGA_RULE, 2)}\) euros per percentage point (Black–Scholes exactly: ${eur2(VEGA_EXACT)}). Vega is positive for bought options. Someone who has sold ${G_N} calls therefore loses about ${eur(VEGA_BOOK)} if the implied volatility rises by one point – even if the share does not move.</p>`)
      },
      {
        type: 'number',
        given: RULE_GIVEN,
        body: L(T`<p>S = K = ${eur(F.S)}, \(\sigma = ${tex(F.sig * 100)}\,\%\), Zins 0. Mit einem Jahr Laufzeit ist der Call nach der Faustregel ${eur(THETA_FULL)} wert. Was ist er wert, wenn nur noch 3 Monate bleiben und der Kurs unverändert ist?</p>`,
          T`<p>S = K = ${eur(F.S)}, \(\sigma = ${tex(F.sig * 100)}\%\), zero interest. With one year to expiry the call is worth ${eur(THETA_FULL)} by the rule of thumb. What is it worth when only 3 months remain and the price is unchanged?</p>`),
        answer: THETA_RULE,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: round6(THETA_FULL * THETA_T), message: L(T`Der Preis wächst mit \(\sqrt T\), nicht mit \(T\).`, T`The price grows with \(\sqrt T\), not with \(T\).`) }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(\sqrt{${tex(THETA_T)}}\)?</p>`, T`<p>What is \(\sqrt{${tex(THETA_T)}}\)?</p>`),
          options: [{ value: 'root', label: texLabel(tex(Math.sqrt(THETA_T))) }, { value: 'same', label: texLabel(tex(THETA_T)) }, { value: 'square', label: texLabel(tex(THETA_T * THETA_T)) }],
          answer: 'root',
          explain: L(T`\(${tex(Math.sqrt(THETA_T))}^2 = ${tex(THETA_T)}\).`, T`\(${tex(Math.sqrt(THETA_T))}^2 = ${tex(THETA_T)}\).`)
        },
        explain: L(T`<p>\(0{,}4 \cdot ${F.S} \cdot ${tex(F.sig)} \cdot \sqrt{${tex(THETA_T)}} = ${tex(THETA_RULE)}\) € (Black–Scholes genau: ${eur2(THETA_EXACT)}). In den ersten neun Monaten verliert der Call die Hälfte seines Werts, in den letzten drei die andere Hälfte: Der Zeitwert schmilzt zum Ende immer schneller. Wie schnell sich der Wert mit der Zeit ändert, meist in Euro pro Tag, heißt <strong>Theta</strong> \(\Theta\); für gekaufte Optionen ist \(\Theta\) meist negativ. Diesen Zeitwertverlust verdient der Verkäufer.</p>`,
          T`<p>\(0.4 \cdot ${F.S} \cdot ${tex(F.sig)} \cdot \sqrt{${tex(THETA_T)}} = ${tex(THETA_RULE)}\) euros (Black–Scholes exactly: ${eur2(THETA_EXACT)}). In the first nine months the call loses half its value, in the last three the other half: the time value melts ever faster towards expiry. How fast the value changes with time, usually in euros per day, is called <strong>theta</strong> \(\Theta\); for bought options \(\Theta\) is usually negative. The seller earns this time decay.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Options-Market-Maker hat Calls verkauft und sichert Δ täglich ab. Welche Aussage über seinen Tag stimmt?</p>', '<p>An options market maker has sold calls and hedges Δ daily. Which statement about his day is right?</p>'),
        options: [
          { value: 'trade', label: L('Er verdient den Spread und den Zeitwertverlust (Theta) und zahlt für große Kursbewegungen (Gamma)', 'He earns the spread and the time decay (theta) and pays for large price moves (gamma)') },
          { value: 'safe', label: L('Mit dem Delta-Hedge trägt er kein Risiko mehr', 'With the delta hedge he carries no risk any more'),
            why: L('Δ schützt nur vor kleinen Bewegungen. Gamma (große Bewegungen) und Vega (Änderungen der impliziten Volatilität) bleiben.', 'Δ protects only against small moves. Gamma (large moves) and vega (changes in implied volatility) remain.') },
          { value: 'moves', label: L('Er hofft auf große Kursbewegungen', 'He hopes for large price moves'),
            why: L('Das ist die Lage des Käufers: Wer Optionen hält, hat Γ > 0 und gewinnt an großen Bewegungen.', 'That is the buyer’s position: whoever holds options has Γ > 0 and gains from large moves.') },
          { value: 'dir', label: L('Er gewinnt, wenn die Aktie steigt', 'He gains if the share rises'),
            why: L('Delta-neutral heißt: Die Richtung allein ist ihm egal.', 'Delta-neutral means: the direction alone does not matter to him.') }
        ],
        answer: 'trade',
        explain: L('<p>So sieht sein Tag aus: Quotes stellen und den Spread verdienen, Δ mit Aktien glattstellen und Gamma und Vega im Blick behalten – sie sind sein eigentliches Inventar. Für sie setzt er Grenzen wie ein Aktien-Market-Maker für seine Position (Märkte 8).</p>',
          '<p>This is his day: quote prices and earn the spread, flatten Δ with shares, and keep an eye on gamma and vega – they are his real inventory. He sets limits for them as a share market maker does for his position (Markets 8).</p>')
      },
      {
        type: 'number',
        title: L('Den Gewinn zerlegen', 'Breaking down the profit'),
        body: L(T`<p>Für kleine Änderungen zerlegt man den Gewinn eines Optionsbuchs (\(\Delta t\) in Tagen, \(\Delta\sigma\) in Prozentpunkten): \[\begin{aligned} \text{Gewinn} \approx{}& \Delta \cdot \Delta S + \tfrac12\Gamma\,(\Delta S)^2 \\ &+ \Theta \cdot \Delta t + \text{Vega} \cdot \Delta\sigma. \end{aligned}\] Ein delta-neutrales Buch aus ${PNL.n} gekauften Calls hat \(\Gamma = ${tex(PNL_GAMMA)}\) Aktien je €, \(\Theta = ${tex(PNL_THETA)}\) € pro Tag und \(\text{Vega} = ${tex(PNL_VEGA)}\) € je Punkt. Über Nacht steigt die Aktie um ${eur(PNL.move)}, und die implizite Volatilität fällt um ${-PNL.pts} Punkt. Wie groß ist der Gewinn?</p>`,
          T`<p>For small changes, the profit of an options book breaks down as follows (\(\Delta t\) in days, \(\Delta\sigma\) in percentage points): \[\begin{aligned} \text{profit} \approx{}& \Delta \cdot \Delta S + \tfrac12\Gamma\,(\Delta S)^2 \\ &+ \Theta \cdot \Delta t + \text{vega} \cdot \Delta\sigma. \end{aligned}\] A delta-neutral book of ${PNL.n} bought calls has \(\Gamma = ${tex(PNL_GAMMA)}\) shares per €, \(\Theta = ${tex(PNL_THETA)}\) € per day and \(\text{vega} = ${tex(PNL_VEGA)}\) € per point. Overnight the share rises by ${eur(PNL.move)}, and the implied volatility falls by ${-PNL.pts} point. How large is the profit?</p>`),
        answer: PNL_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(PNL_ANS, [
          { value: PNL_G, message: L('Das ist nur der Gamma-Teil. Eine Nacht Theta und der Vega-Teil gehören dazu.', 'That is only the gamma part. One night of theta and the vega part belong to it too.') },
          { value: round6(2 * PNL_G + PNL_T + PNL_V), message: L(T`Der Gamma-Teil ist \(\tfrac12\Gamma\,(\Delta S)^2\) – mit dem Faktor ½.`, T`The gamma part is \(\tfrac12\Gamma\,(\Delta S)^2\) – with the factor ½.`) },
          { value: round6(PNL_G + PNL_T - PNL_V), message: L('Vorzeichen: Gekaufte Optionen verlieren, wenn die implizite Volatilität fällt.', 'Sign: bought options lose when the implied volatility falls.') },
          { value: round6(PNL_G + PNL_V), message: L('Theta fehlt: Auch über Nacht verliert das Buch einen Tag Zeitwert.', 'Theta is missing: overnight, too, the book loses one day of time value.') },
          { value: round6(PNL_ANS + PNL.n * G_DELTA * PNL.move), message: L('Das Buch ist delta-neutral: Sein Δ ist 0, der Delta-Teil also auch.', 'The book is delta-neutral: its Δ is 0, and so is the delta part.') }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist der Gamma-Teil \(\tfrac12\Gamma\,(\Delta S)^2\)?</p>`, T`<p>How large is the gamma part \(\tfrac12\Gamma\,(\Delta S)^2\)?</p>`),
          options: [
            { value: 'g', label: eur2(PNL_G) },
            { value: 'sq', label: eur2(0.5 * PNL_GAMMA * PNL.move), why: L(T`\(\Delta S\) steht im Quadrat.`, T`\(\Delta S\) is squared.`) },
            { value: 'half', label: eur2(2 * PNL_G), why: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') }
          ],
          answer: 'g',
          explain: L(T`\(\tfrac12 \cdot ${tex(PNL_GAMMA)} \cdot ${PNL.move}^2 = ${tex(PNL_G)}\) €.`, T`\(\tfrac12 \cdot ${tex(PNL_GAMMA)} \cdot ${PNL.move}^2 = ${tex(PNL_G)}\) euros.`)
        },
        explain: L(T`<p>Delta-Teil 0; Gamma \(\tfrac12 \cdot ${tex(PNL_GAMMA)} \cdot ${PNL.move}^2 = ${tex(PNL_G)}\); Theta \(${tex(PNL_T)}\); Vega \(${tex(PNL_VEGA)} \cdot (${tex(PNL.pts)}) = ${tex(PNL_V)}\). Zusammen \(\approx ${tex(PNL_ANS)}\) € (Black–Scholes genau, für ${GIVEN_F}: ${eur2(PNL_EXACT)}). Der Kurssprung hat dem Buch genützt, der Rückgang der impliziten Volatilität hat mehr gekostet: \(\Gamma > 0\) allein garantiert keinen Gewinn. Jeder Teil ist ein eigenes Risiko.</p>`,
          T`<p>Delta part 0; gamma \(\tfrac12 \cdot ${tex(PNL_GAMMA)} \cdot ${PNL.move}^2 = ${tex(PNL_G)}\); theta \(${tex(PNL_T)}\); vega \(${tex(PNL_VEGA)} \cdot (${tex(PNL.pts)}) = ${tex(PNL_V)}\). Together \(\approx ${tex(PNL_ANS)}\) euros (Black–Scholes exactly, for ${GIVEN_F}: ${eur2(PNL_EXACT)}). The jump in the price helped the book, the fall in implied volatility cost more: \(\Gamma > 0\) alone guarantees no profit. Each part is a risk of its own.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Du hast ${PUTS.n} Puts gekauft. Für den Call mit gleichem K und gleicher Laufzeit ist \(N(d_1) \approx ${tex(PUTS.nd1)}\). Wie viele Aktien musst du kaufen, um delta-neutral zu sein (negativ bei Verkauf)?</p>`,
          T`<p>You have bought ${PUTS.n} puts. For the call with the same K and expiry, \(N(d_1) \approx ${tex(PUTS.nd1)}\). How many shares must you buy to be delta-neutral (negative for a sale)?</p>`),
        answer: PUTS_BUY,
        tol: COUNT,
        percentHint: false,
        unit: L('Aktien', 'shares'),
        mistakes: [
          { value: -PUTS_BUY, message: L(`Deine Puts haben zusammen Δ = ${num(PUTS.n * PUTS_DELTA, 0)}. Zum Ausgleich brauchst du ein positives Delta.`, `Your puts have Δ = ${num(PUTS.n * PUTS_DELTA, 0)} together. To offset it you need a positive delta.`) },
          { value: Math.round(PUTS.n * PUTS.nd1), message: L('Das wäre der Hedge für Calls. Das Put-Delta ist N(d₁) − 1.', 'That would be the hedge for calls. The put delta is N(d₁) − 1.') },
          { value: -Math.round(PUTS.n * PUTS.nd1), message: L('Das Put-Delta ist N(d₁) − 1, nicht −N(d₁).', 'The put delta is N(d₁) − 1, not −N(d₁).') }
        ],
        explain: L(T`<p>Put-Delta \(${tex(PUTS.nd1)} - 1 = ${tex(PUTS_DELTA)}\); ${PUTS.n} Puts zusammen \(${num(PUTS.n * PUTS_DELTA, 0)}\). Zum Ausgleich kaufst du ${PUTS_BUY} Aktien.</p>`,
          T`<p>Put delta \(${tex(PUTS.nd1)} - 1 = ${tex(PUTS_DELTA)}\); ${PUTS.n} puts together \(${num(PUTS.n * PUTS_DELTA, 0)}\). To offset this you buy ${PUTS_BUY} shares.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(`<p>Eine Kollegin hat ${JUMP.n} Calls gekauft und delta-neutral abgesichert. Plötzlich springt die Aktie um ${pct(JUMP.move, 0)} – nach oben oder nach unten. Der Sprung dauert nur einen Augenblick: Es vergeht keine Zeit, und die implizite Volatilität bleibt gleich. Was bedeutet er für ihre abgesicherte Position?</p>`,
          `<p>A colleague has bought ${JUMP.n} calls and hedged them delta-neutrally. Suddenly the share jumps by ${pct(JUMP.move, 0)} – up or down. The jump takes only an instant: no time passes, and the implied volatility stays the same. What does it mean for her hedged position?</p>`),
        options: [
          { value: 'gain', label: L('Sie gewinnt in beiden Fällen', 'She gains in both cases') },
          { value: 'lose', label: L('Sie verliert in beiden Fällen', 'She loses in both cases'), why: L('So erginge es dem Verkäufer der Calls (Γ < 0).', 'That is what would happen to the seller of the calls (Γ < 0).') },
          { value: 'up', label: L('Sie gewinnt nur nach oben', 'She gains only if it goes up'),
            why: L('Delta-neutral: Die Richtung allein zählt nicht. Mit Γ > 0 wächst ihr Δ nach einem Anstieg und schrumpft nach einem Fall – beides zu ihren Gunsten.', 'Delta-neutral: the direction alone does not count. With Γ > 0 her Δ grows after a rise and shrinks after a fall – both in her favour.') },
          { value: 'zero', label: L('Nichts – sie ist ja delta-neutral', 'Nothing – she is delta-neutral after all'),
            why: L(`Delta-neutral schützt nur vor kleinen Bewegungen; ein Sprung um ${pct(JUMP.move, 0)} ist groß.`, `Delta-neutral protects only against small moves; a jump of ${pct(JUMP.move, 0)} is large.`) },
          { value: 'depends', label: L('Das hängt von Theta und Vega ab', 'That depends on theta and vega'),
            why: L('In einem Augenblick vergeht keine Zeit (kein Theta), und die implizite Volatilität bleibt gleich (kein Vega). Über Nacht wäre das anders.', 'In an instant no time passes (no theta), and the implied volatility stays the same (no vega). Overnight it would be different.') }
        ],
        answer: 'gain',
        explain: L(T`<p>Gekaufte Optionen haben \(\Gamma > 0\): Die abgesicherte Position gewinnt an großen Bewegungen in jede Richtung, etwa \(\tfrac12\Gamma\,(\Delta S)^2\) je Option – wie der Itô-Term \(\tfrac12 f''\,(dX)^2\) aus Märkte 5. Über Nacht kämen ein Tag Theta und eine mögliche Änderung der impliziten Volatilität (Vega) dazu; ob sie dann insgesamt gewinnt, hängt davon ab, welcher Teil überwiegt. Gamma gegen Theta: Das ist der Kern des Optionshandels.</p>`,
          T`<p>Bought options have \(\Gamma > 0\): the hedged position gains from large moves in either direction, about \(\tfrac12\Gamma\,(\Delta S)^2\) per option – like the Itô term \(\tfrac12 f''\,(dX)^2\) of Markets 5. Overnight, one day of theta and a possible change in implied volatility (vega) would come on top; whether she then gains overall depends on which part is larger. Gamma against theta: that is the core of options trading.</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks
  // =====================================================================

  const kindName = (kind) => (kind === 'call' ? L('Call', 'call') : L('Put', 'put'));
  const kindPlural = (kind) => (kind === 'call' ? L('Calls', 'calls') : L('Puts', 'puts'));
  const payOf = (kind, st, K) => (kind === 'call' ? callPay(st, K) : putPay(st, K));
  const payTex = (kind, st, K) => (kind === 'call' ? T`\max(${tex(st)} - ${tex(K)},\ 0)` : T`\max(${tex(K)} - ${tex(st)},\ 0)`);
  // Times to expiry in words: "mit einer Laufzeit von …" / "with … to expiry".
  const LIFE = { 0.25: ['drei Monaten', 'three months'], 0.5: ['einem halben Jahr', 'half a year'], 1: ['einem Jahr', 'one year'], 2: ['zwei Jahren', 'two years'], 4: ['vier Jahren', 'four years'] };
  const lifeText = (t) => L(LIFE[t][0], LIFE[t][1]);
  // "T = 1 Jahr", "T = 4 Jahre".
  const yearsWord = (t) => (t === 1 ? L('Jahr', 'year') : L('Jahre', 'years'));
  // TeX for "+ x" or "- |x|" after a previous term, and a number in brackets if negative.
  const plus = (x, d) => (x < 0 ? ' - ' : ' + ') + tex(Math.abs(x), d);
  const br = (x, d) => (x < 0 ? '(' + tex(x, d) + ')' : tex(x, d));
  const rateText = (r) => (r === 0 ? L('Zinsen gibt es keine', 'there is no interest') : L(`der Zins ist ${pct(r, 0)} pro Jahr (stetig)`, `the interest rate is ${pct(r, 0)} per year (continuous)`));

  // Difficulty 1: profit of a bought call or put at expiry.
  function payoffTask(rng) {
    const kind = rng.pick(['call', 'put']);
    const K = rng.pick([40, 50, 60, 80, 100, 120]);
    const prem = rng.int(2, Math.round(K / 10));
    const st = until(() => K + rng.pick([-1, 1]) * rng.int(1, Math.round(K * 0.3)),
      (s) => Math.abs(payOf(kind, s, K) - prem) > 0.5, kind === 'call' ? K + 2 * prem + 1 : K - 2 * prem - 1);
    const pay = payOf(kind, st, K);
    const ans = pay - prem;
    const other = kind === 'call' ? 'put' : 'call';
    const raw = kind === 'call' ? st - K : K - st;
    return {
      prompt: L(`<p>Du kaufst einen ${kindName(kind)} mit Ausübungspreis ${eur(K)} für ${eur(prem)}. Am Ende der Laufzeit steht die Aktie bei ${eur(st)}. Wie groß ist dein Gewinn (negativ bei Verlust)?</p>`,
        `<p>You buy a ${kindName(kind)} with a strike of ${eur(K)} for ${eur(prem)}. At expiry the share stands at ${eur(st)}. What is your profit (negative for a loss)?</p>`),
      answer: ans,
      tol: COUNT,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Auszahlung: Call \(\max(S_T - K,\ 0)\), Put \(\max(K - S_T,\ 0)\).`, T`Payoff: call \(\max(S_T - K,\ 0)\), put \(\max(K - S_T,\ 0)\).`),
        L('Gewinn = Auszahlung − Prämie.', 'Profit = payoff − premium.')
      ],
      solution: L(T`Auszahlung \(${payTex(kind, st, K)} = ${pay}\) €, minus die Prämie von ${eur(prem)}: ${eur(ans)}.`,
        T`Payoff \(${payTex(kind, st, K)} = ${pay}\) euros, minus the premium of ${eur(prem)}: ${eur(ans)}.`),
      mistakes: distinct(ans, [
        { value: pay, message: L('Das ist die Auszahlung; die Prämie fehlt noch.', 'That is the payoff; the premium is still missing.') },
        { value: pay + prem, message: L('Die Prämie wird abgezogen, nicht addiert.', 'The premium is subtracted, not added.') },
        { value: payOf(other, st, K) - prem, message: L(`So rechnet man beim ${kindName(other)}.`, `That is how a ${kindName(other)} works.`) },
        { value: raw - prem, message: L('Eine Option zahlt nie weniger als 0 €: Du übst dann einfach nicht aus.', 'An option never pays less than €0: you simply do not exercise.') }
      ])
    };
  }

  // Difficulty 1: break-even of a bought call or put.
  function breakEvenTask(rng) {
    const kind = rng.pick(['call', 'put']);
    const K = rng.pick([40, 50, 60, 80, 100, 120]);
    const prem = rng.int(2, Math.round(K / 8));
    const be = kind === 'call' ? K + prem : K - prem;
    const other = kind === 'call' ? 'put' : 'call';
    return {
      prompt: L(T`<p>Ein ${kindName(kind)} mit Ausübungspreis ${eur(K)} kostet ${eur(prem)}. Bei welchem Endkurs \(S_T\) macht sein Käufer weder Gewinn noch Verlust?</p>`,
        T`<p>A ${kindName(kind)} with a strike of ${eur(K)} costs ${eur(prem)}. At which final price \(S_T\) does its buyer make neither a profit nor a loss?</p>`),
      answer: be,
      tol: COUNT,
      unit: '€',
      percentHint: false,
      hints: [L('Am Break-even bringt die Auszahlung genau die Prämie zurück.', 'At the break-even the payoff brings back exactly the premium.')],
      solution: kind === 'call'
        ? L(T`\(S_T - ${K} = ${prem}\), also \(S_T = ${be}\) €. Darüber gewinnt der Käufer.`, T`\(S_T - ${K} = ${prem}\), so \(S_T\) = €${be}. Above it the buyer gains.`)
        : L(T`\(${K} - S_T = ${prem}\), also \(S_T = ${be}\) €. Darunter gewinnt der Käufer.`, T`\(${K} - S_T = ${prem}\), so \(S_T\) = €${be}. Below it the buyer gains.`),
      mistakes: [
        { value: kind === 'call' ? K - prem : K + prem, message: L(`Das wäre der Break-even eines ${kind === 'call' ? 'Puts' : 'Calls'}.`, `That would be the break-even of a ${kindName(other)}.`) },
        { value: K, message: L(T`Bei \(S_T = K\) zahlt die Option 0 €: Die Prämie ist ganz verloren.`, T`At \(S_T = K\) the option pays €0: the premium is lost entirely.`) }
      ]
    };
  }

  // Difficulty 1: the other price from put–call parity, the discount factor given.
  function parityTask(rng) {
    const p = until(() => {
      const S = rng.pick([40, 50, 80, 100, 120]);
      const x = { S, K: Math.round(S * (1 + rng.pick([-0.1, -0.05, 0, 0.05, 0.1]))), r: rng.pick([0.02, 0.03, 0.04, 0.05]), T: rng.pick([0.5, 1, 2]), sig: rng.pick([0.2, 0.25, 0.3]) };
      const b = bs(x);
      x.disc = round4(Math.exp(-x.r * x.T));
      x.KD = round6(x.K * x.disc);
      x.C = round2(b.call);
      x.P = round2(b.put);
      return x;
    }, (x) => x.C >= 1 && x.P >= 1, { S: 100, K: 100, r: 0.05, T: 1, sig: 0.2, disc: 0.9512, KD: 95.12, C: 10.45, P: 5.57 });
    const askPut = rng.bernoulli(0.5);
    const ans = askPut ? round6(p.C - p.S + p.KD) : round6(p.P + p.S - p.KD);
    const known = askPut ? L(`Ein europäischer Call mit K = ${eur(p.K)} und einer Laufzeit von ${lifeText(p.T)} kostet ${eur2(p.C)}.`, `A European call with K = ${eur(p.K)} and ${lifeText(p.T)} to expiry costs ${eur2(p.C)}.`)
      : L(`Ein europäischer Put mit K = ${eur(p.K)} und einer Laufzeit von ${lifeText(p.T)} kostet ${eur2(p.P)}.`, `A European put with K = ${eur(p.K)} and ${lifeText(p.T)} to expiry costs ${eur2(p.P)}.`);
    const target = askPut ? 'put' : 'call';
    return {
      prompt: L(T`<p>Eine Aktie ohne Dividende steht bei ${eur(p.S)}; ${rateText(p.r)}, und \(e^{-rT} \approx ${tex(p.disc)}\). ${known} Was kostet der europäische ${kindName(target)} mit gleichem K und gleicher Laufzeit?</p>`,
        T`<p>A share without dividends stands at ${eur(p.S)}; ${rateText(p.r)}, and \(e^{-rT} \approx ${tex(p.disc)}\). ${known} What does the European ${kindName(target)} with the same K and expiry cost?</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Put-Call-Parität: \(C - P = S - K e^{-rT}\).`, T`Put–call parity: \(C - P = S - K e^{-rT}\).`),
        L(T`\(K e^{-rT} = ${p.K} \cdot ${tex(p.disc)} \approx ${tex(p.KD, 2)}\) €.`, T`\(K e^{-rT} = ${p.K} \cdot ${tex(p.disc)} \approx ${tex(p.KD, 2)}\) euros.`)
      ],
      solution: askPut
        ? L(T`\(P = C - S + K e^{-rT} = ${tex(p.C)} - ${p.S} + ${tex(p.KD, 2)} \approx ${tex(ans, 2)}\) €.`, T`\(P = C - S + K e^{-rT} = ${tex(p.C)} - ${p.S} + ${tex(p.KD, 2)} \approx ${tex(ans, 2)}\) euros.`)
        : L(T`\(C = P + S - K e^{-rT} = ${tex(p.P)} + ${p.S} - ${tex(p.KD, 2)} \approx ${tex(ans, 2)}\) €.`, T`\(C = P + S - K e^{-rT} = ${tex(p.P)} + ${p.S} - ${tex(p.KD, 2)} \approx ${tex(ans, 2)}\) euros.`),
      mistakes: distinct(ans, askPut ? [
        { value: round6(p.C - p.S + p.K), message: L(T`\(K\) wird erst am Ende gezahlt: \(K e^{-rT}\), nicht \(K\).`, T`\(K\) is paid only at the end: \(K e^{-rT}\), not \(K\).`) },
        { value: round6(p.C + p.S - p.KD), message: L(T`Umgestellt ist \(P = C - S + K e^{-rT}\).`, T`Rearranged, \(P = C - S + K e^{-rT}\).`) }
      ] : [
        { value: round6(p.P + p.S - p.K), message: L(T`\(K\) wird erst am Ende gezahlt: \(K e^{-rT}\), nicht \(K\).`, T`\(K\) is paid only at the end: \(K e^{-rT}\), not \(K\).`) },
        { value: round6(p.P - p.S + p.KD), message: L(T`Umgestellt ist \(C = P + S - K e^{-rT}\).`, T`Rearranged, \(C = P + S - K e^{-rT}\).`) }
      ])
    };
  }

  // A one-step model in whole euros: today S, at the end S·(1 + a) or S·(1 − b); K close to S.
  function oneStep(rng) {
    const S = rng.pick([40, 80, 100, 200]);
    return {
      S,
      up: Math.round(S * (1 + rng.pick([0.1, 0.15, 0.2, 0.25, 0.3]))),
      down: Math.round(S * (1 - rng.pick([0.1, 0.15, 0.2]))),
      K: Math.round(S * (1 + rng.pick([-0.05, 0, 0.05]))),
      kind: rng.pick(['call', 'put'])
    };
  }
  const oneStepText = (m) => L(`Einstufenmodell: Eine Aktie steht heute bei ${eur(m.S)}; am Ende der Periode steht sie bei ${eur(m.up)} oder ${eur(m.down)}.`,
    `One-step model: a share stands at ${eur(m.S)} today; at the end of the period it stands at ${eur(m.up)} or ${eur(m.down)}.`);

  // Difficulty 1: the hedge ratio in the one-step model.
  function hedgeRatioTask(rng) {
    const m = oneStep(rng);
    const vu = payOf(m.kind, m.up, m.K);
    const vd = payOf(m.kind, m.down, m.K);
    const delta = round6((vu - vd) / (m.up - m.down));
    return {
      prompt: L(`<p>${oneStepText(m)} Ein ${kindName(m.kind)} mit K = ${eur(m.K)} läuft am Ende der Periode aus. Wie viele Aktien je Option braucht ihr Nachbau (negativ: leerverkaufen)?</p>`,
        `<p>${oneStepText(m)} A ${kindName(m.kind)} with K = ${eur(m.K)} expires at the end of the period. How many shares per option does its replication need (negative: sell short)?</p>`),
      answer: delta,
      percentHint: false,
      hints: [
        L(T`\(\Delta = \dfrac{\text{Auszahlung oben} - \text{Auszahlung unten}}{\text{Kurs oben} - \text{Kurs unten}}\).`, T`\(\Delta = \dfrac{\text{payoff up} - \text{payoff down}}{\text{price up} - \text{price down}}\).`),
        L(`Auszahlungen: oben ${eur(vu)}, unten ${eur(vd)}.`, `Payoffs: ${eur(vu)} up, ${eur(vd)} down.`)
      ],
      solution: L(T`\(\Delta = \dfrac{${vu} - ${vd}}{${m.up} - ${m.down}} \approx ${tex(delta)}\) Aktien je Option.${m.kind === 'put' ? ' Negativ: Der Put fällt, wenn die Aktie steigt; nachgebaut wird er mit einem Leerverkauf.' : ''}`,
        T`\(\Delta = \dfrac{${vu} - ${vd}}{${m.up} - ${m.down}} \approx ${tex(delta)}\) shares per option.${m.kind === 'put' ? ' Negative: the put falls when the share rises; it is replicated with a short sale.' : ''}`),
      mistakes: distinct(delta, [
        { value: round6((vu - vd) / m.S), message: L(`Im Nenner steht die Schwankung der Aktie, ${m.up} − ${m.down}, nicht ihr heutiger Kurs.`, `The denominator is the swing of the share, ${m.up} − ${m.down}, not its price today.`) },
        { value: -delta, message: m.kind === 'put'
          ? L('Vorzeichen: Ein Put fällt, wenn die Aktie steigt – Δ ist negativ.', 'Sign: a put falls when the share rises – Δ is negative.')
          : L('Vorzeichen: Ein Call steigt mit der Aktie – Δ ist positiv.', 'Sign: a call rises with the share – Δ is positive.') },
        { value: m.kind === 'put' ? -1 : 1, message: L('Eine ganze Aktie je Option sichert zu viel ab: Die Option schwankt weniger als die Aktie.', 'A whole share per option hedges too much: the option swings less than the share.') }
      ])
    };
  }

  // Difficulty 2: the price in the one-step model, with or without interest.
  function binomialTask(rng) {
    const x = until(() => {
      const m = oneStep(rng);
      m.R = rng.pick([1, 1, 1.01, 1.02, 1.03, 1.05]);
      m.vu = payOf(m.kind, m.up, m.K);
      m.vd = payOf(m.kind, m.down, m.K);
      m.q = (m.R * m.S - m.down) / (m.up - m.down);
      m.price = (m.q * m.vu + (1 - m.q) * m.vd) / m.R;
      return m;
    }, (m) => m.price >= 0.5 && // and the price must not repeat a given number (€1.02 next to R = 1.02)
      ![m.R, m.S, m.up, m.down, m.K].some((v) => SL.ui.isCorrect(v, { answer: round6(m.price), tol: MONEY })),
    { S: 100, up: 120, down: 90, K: 100, kind: 'call', R: 1, vu: 20, vd: 0, q: 1 / 3, price: 20 / 3 });
    const delta = (x.vu - x.vd) / (x.up - x.down);
    const bank = (x.vd - delta * x.down) / x.R;
    const rate = x.R === 1 ? L('Zinsen gibt es keine.', 'There is no interest.') : L(`Aus 1 € werden bis dahin ${eur2(x.R)} (R = ${num(x.R, 2)}).`, `€1 grows to ${eur2(x.R)} by then (R = ${num(x.R, 2)}).`);
    const ans = round6(x.price);
    return {
      prompt: L(`<p>${oneStepText(x)} ${rate} Was kostet ein ${kindName(x.kind)} mit K = ${eur(x.K)}, der am Ende der Periode ausläuft?</p>`,
        `<p>${oneStepText(x)} ${rate} What does a ${kindName(x.kind)} with K = ${eur(x.K)} cost that expires at the end of the period?</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Risikoneutrale Wahrscheinlichkeit: \(q = \dfrac{R S - S_d}{S_u - S_d}\).`, T`Risk-neutral probability: \(q = \dfrac{R S - S_d}{S_u - S_d}\).`),
        L(T`Preis \(= \big(q \cdot \text{Auszahlung oben} + (1 - q) \cdot \text{Auszahlung unten}\big)/R\).`, T`Price \(= \big(q \cdot \text{payoff up} + (1 - q) \cdot \text{payoff down}\big)/R\).`)
      ],
      solution: L(T`\(q = \dfrac{${tex(x.R * x.S)} - ${x.down}}{${x.up} - ${x.down}} \approx ${tex(x.q)}\). Auszahlung oben ${eur(x.vu)}, unten ${eur(x.vd)}. Preis \(\dfrac{${tex(x.q)} \cdot ${x.vu} + ${tex(1 - x.q)} \cdot ${x.vd}}{${tex(x.R)}} \approx ${tex(ans, 2)}\) €. Probe durch Nachbau: \(\Delta \approx ${tex(delta)}\) Aktien und ${bank < 0 ? 'ein Kredit' : 'eine Anlage'} von ${eur2(Math.abs(bank))}: \(${tex(delta * x.S, 2)}${plus(bank, 2)} \approx ${tex(ans, 2)}\) €.`,
        T`\(q = \dfrac{${tex(x.R * x.S)} - ${x.down}}{${x.up} - ${x.down}} \approx ${tex(x.q)}\). Payoff ${eur(x.vu)} up, ${eur(x.vd)} down. Price \(\dfrac{${tex(x.q)} \cdot ${x.vu} + ${tex(1 - x.q)} \cdot ${x.vd}}{${tex(x.R)}} \approx ${tex(ans, 2)}\) euros. Check by replication: \(\Delta \approx ${tex(delta)}\) shares and ${bank < 0 ? 'a loan' : 'an investment'} of ${eur2(Math.abs(bank))}: \(${tex(delta * x.S, 2)}${plus(bank, 2)} \approx ${tex(ans, 2)}\) euros.`),
      mistakes: distinct(ans, [
        { value: round6((0.5 * x.vu + 0.5 * x.vd) / x.R), message: L('Das ist 50 : 50. Der Preis rechnet mit der risikoneutralen Wahrscheinlichkeit q.', 'That is 50 : 50. The price uses the risk-neutral probability q.') },
        { value: round6(x.q * x.vu + (1 - x.q) * x.vd), message: L('Die Auszahlung kommt erst am Ende: noch durch R teilen.', 'The payoff comes only at the end: still divide by R.') },
        { value: round6(((1 - x.q) * x.vu + x.q * x.vd) / x.R), message: L('Vertauscht: q gehört zum oberen Fall.', 'Swapped: q belongs to the upper case.') }
      ])
    };
  }

  // Difficulty 2: the risk-neutral probability.
  function riskNeutralTask(rng) {
    const x = until(() => {
      const m = oneStep(rng);
      m.R = rng.pick([1, 1.01, 1.02, 1.03, 1.05]);
      m.q = (m.R * m.S - m.down) / (m.up - m.down);
      return m;
    }, (m) => Math.abs(m.q - 0.5) > 0.03, { S: 100, up: 120, down: 90, R: 1, q: 1 / 3 });
    const rate = x.R === 1 ? L('Zinsen gibt es keine.', 'There is no interest.') : L(`Aus 1 € werden bis dahin ${eur2(x.R)}.`, `€1 grows to ${eur2(x.R)} by then.`);
    const ans = round6(x.q);
    return {
      prompt: L(`<p>${oneStepText(x)} ${rate} Unter welcher Wahrscheinlichkeit q für „hoch“ bringt die Aktie im Mittel genau so viel wie Geld auf der Bank – wie groß ist die risikoneutrale Wahrscheinlichkeit?</p>`,
        `<p>${oneStepText(x)} ${rate} Under which probability q of “up” does the share bring exactly as much as money in the bank on average – what is the risk-neutral probability?</p>`),
      answer: ans,
      hints: [L(T`Setze \(q \cdot ${x.up} + (1 - q) \cdot ${x.down} = ${x.S} \cdot ${tex(x.R)}\).`, T`Set \(q \cdot ${x.up} + (1 - q) \cdot ${x.down} = ${x.S} \cdot ${tex(x.R)}\).`)],
      solution: L(T`\(q = \dfrac{R S - S_d}{S_u - S_d} = \dfrac{${tex(x.R * x.S)} - ${x.down}}{${x.up} - ${x.down}} \approx ${tex(ans)}\). Die echte Wahrscheinlichkeit spielt dafür keine Rolle.`,
        T`\(q = \dfrac{R S - S_d}{S_u - S_d} = \dfrac{${tex(x.R * x.S)} - ${x.down}}{${x.up} - ${x.down}} \approx ${tex(ans)}\). The real probability plays no part in it.`),
      mistakes: distinct(ans, [
        { value: 0.5, message: L('50 : 50 ist nicht die risikoneutrale Wahrscheinlichkeit: Die Aktie soll im Mittel genau wie die Bank wachsen.', '50 : 50 is not the risk-neutral probability: the share must grow exactly like the bank on average.') },
        { value: round6(1 - x.q), message: L('Vertauscht: q gehört zum oberen Kurs.', 'Swapped: q belongs to the upper price.') },
        { value: round6((x.S - x.down) / (x.up - x.down)), message: L(`Der Zins fehlt: Rechts steht ${x.S} · ${num(x.R, 2)}, nicht ${x.S}.`, `The interest is missing: the right-hand side is ${x.S} · ${num(x.R, 2)}, not ${x.S}.`) }
      ])
    };
  }

  // Black–Scholes inputs: strike near S, whole euros.
  function bsDraw(rng) {
    const S = rng.pick([40, 50, 80, 100, 120, 200]);
    return { S, K: Math.round(S * (1 + rng.pick([-0.1, -0.05, 0, 0.05, 0.1]))), r: rng.pick([0, 0.02, 0.03, 0.05]), sig: rng.pick([0.15, 0.2, 0.25, 0.3, 0.4]), T: rng.pick([0.25, 0.5, 1, 2]) };
  }
  const bsText = (p) => L(T`S = ${eur(p.S)}, K = ${eur(p.K)}, \(\sigma = ${tex(p.sig * 100)}\,\%\), Laufzeit von ${lifeText(p.T)} (\(T = ${tex(p.T)}\)); ${rateText(p.r)}`,
    T`S = ${eur(p.S)}, K = ${eur(p.K)}, \(\sigma = ${tex(p.sig * 100)}\%\), ${lifeText(p.T)} to expiry (\(T = ${tex(p.T)}\)); ${rateText(p.r)}`);

  // Difficulty 2: the price from given values of N(d1), N(d2) and the discount factor; a put via parity.
  function bsPriceTask(rng) {
    const kind = rng.pick(['call', 'call', 'put']);
    const p = until(() => {
      const x = bsDraw(rng);
      const b = bs(x);
      x.n1 = N4(b.d1);
      x.n2 = N4(b.d2);
      x.disc = round4(Math.exp(-x.r * x.T));
      x.KD = round6(x.K * x.disc);
      x.C = round6(x.S * x.n1 - x.KD * x.n2);
      x.P = round6(x.C - x.S + x.KD);
      x.exact = kind === 'call' ? b.call : b.put;
      return x;
    }, (x) => {
      const v = kind === 'call' ? x.C : x.P;
      return v >= 2 && Math.abs(x.exact - v) < 0.004 * v;
    }, null) || (() => {
      const x = Object.assign({}, R5);
      x.n1 = R5_N1; x.n2 = R5_N2; x.disc = R5_DISC; x.KD = R5_KD; x.C = R5_C; x.P = round6(R5_C - R5.S + R5_KD);
      return x;
    })();
    const useCall = kind === 'call' || p.P < 2;
    const ans = useCall ? p.C : p.P;
    const target = useCall ? 'call' : 'put';
    const callSol = T`C = ${p.S} \cdot ${tex(p.n1)} - ${p.K} \cdot ${tex(p.disc)} \cdot ${tex(p.n2)} \approx ${tex(p.C, 2)}`;
    return {
      prompt: L(T`<p>Black–Scholes für eine Aktie ohne Dividende: ${bsText(p)}. Gegeben sind \(N(d_1) \approx ${tex(p.n1)}\), \(N(d_2) \approx ${tex(p.n2)}\) und \(e^{-rT} \approx ${tex(p.disc)}\). Was kostet der europäische ${kindName(target)}?</p>`,
        T`<p>Black–Scholes for a share without dividends: ${bsText(p)}. You are given \(N(d_1) \approx ${tex(p.n1)}\), \(N(d_2) \approx ${tex(p.n2)}\) and \(e^{-rT} \approx ${tex(p.disc)}\). What does the European ${kindName(target)} cost?</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: useCall
        ? [L(T`\(C = S\,N(d_1) - K e^{-rT} N(d_2)\).`, T`\(C = S\,N(d_1) - K e^{-rT} N(d_2)\).`)]
        : [L(T`Berechne zuerst den Call: \(C = S\,N(d_1) - K e^{-rT} N(d_2)\).`, T`First compute the call: \(C = S\,N(d_1) - K e^{-rT} N(d_2)\).`), L(T`Dann die Parität: \(P = C - S + K e^{-rT}\).`, T`Then parity: \(P = C - S + K e^{-rT}\).`)],
      solution: useCall
        ? L(T`\(${callSol}\) €.`, T`\(${callSol}\) euros.`)
        : L(T`\(${callSol}\) €, dann \(P = C - S + K e^{-rT} \approx ${tex(p.C, 2)} - ${p.S} + ${tex(p.KD, 2)} \approx ${tex(p.P, 2)}\) €.`, T`\(${callSol}\) euros, then \(P = C - S + K e^{-rT} \approx ${tex(p.C, 2)} - ${p.S} + ${tex(p.KD, 2)} \approx ${tex(p.P, 2)}\) euros.`),
      mistakes: distinct(ans, useCall ? [
        { value: round6(p.S * p.n1 - p.K * p.n2), message: L(T`\(K\) wird erst am Ende gezahlt: \(K e^{-rT}\), nicht \(K\).`, T`\(K\) is paid only at the end: \(K e^{-rT}\), not \(K\).`) },
        { value: round6(p.S * p.n1), message: L(T`Der zweite Teil fehlt: minus \(K e^{-rT} N(d_2)\).`, T`The second part is missing: minus \(K e^{-rT} N(d_2)\).`) },
        { value: round6(p.S * p.n2 - p.KD * p.n1), message: L(T`Vertauscht: \(N(d_1)\) gehört zu \(S\), \(N(d_2)\) zu \(K e^{-rT}\).`, T`Swapped: \(N(d_1)\) goes with \(S\), \(N(d_2)\) with \(K e^{-rT}\).`) }
      ] : [
        { value: p.C, message: L('Das ist der Call. Den Put bekommst du über die Parität.', 'That is the call. You get the put through parity.') },
        { value: round6(p.C + p.S - p.KD), message: L(T`Umgestellt ist \(P = C - S + K e^{-rT}\).`, T`Rearranged, \(P = C - S + K e^{-rT}\).`) }
      ])
    };
  }

  // Difficulty 2: shares that make a book of options delta-neutral.
  function deltaHedgeTask(rng) {
    const n = rng.pick([100, 200, 300, 500]);
    const kind = rng.pick(['call', 'put']);
    const long = rng.bernoulli(0.5);
    const nd1 = rng.int(25, 85) / 100;
    const per = kind === 'call' ? nd1 : round6(nd1 - 1);
    const book = Math.round((long ? 1 : -1) * n * per);
    const ans = -book;
    const verb = long ? L('gekauft', 'bought') : L('verkauft', 'sold');
    return {
      prompt: L(T`<p>Du hast ${n} ${kindPlural(kind)} ${verb}. Für den Call mit gleichem K und gleicher Laufzeit ist \(N(d_1) \approx ${tex(nd1)}\). Wie viele Aktien musst du kaufen, um delta-neutral zu sein (negativ bei Verkauf)?</p>`,
        T`<p>You have ${verb} ${n} ${kindPlural(kind)}. For the call with the same K and expiry, \(N(d_1) \approx ${tex(nd1)}\). How many shares must you buy to be delta-neutral (negative for a sale)?</p>`),
      answer: ans,
      tol: COUNT,
      percentHint: false,
      unit: L('Aktien', 'shares'),
      hints: [
        L(T`Delta je Option: Call \(N(d_1)\), Put \(N(d_1) - 1\); verkaufte Optionen zählen negativ.`, T`Delta per option: call \(N(d_1)\), put \(N(d_1) - 1\); sold options count negatively.`),
        L('Die Aktien müssen das Delta deines Bestands genau ausgleichen.', 'The shares must exactly offset the delta of your book.')
      ],
      solution: L(T`Delta je ${kindName(kind)}: \(${tex(per)}\). Dein Bestand: \(${long ? '' : '-'}${n} \cdot ${br(per)} = ${book}\). Zum Ausgleich ${ans >= 0 ? `kaufst du ${ans} Aktien` : `verkaufst du ${-ans} Aktien`}.`,
        T`Delta per ${kindName(kind)}: \(${tex(per)}\). Your book: \(${long ? '' : '-'}${n} \cdot ${br(per)} = ${book}\). To offset it you ${ans >= 0 ? `buy ${ans} shares` : `sell ${-ans} shares`}.`),
      mistakes: distinct(ans, [
        { value: -ans, message: L('Vorzeichen: Die Aktien sollen das Delta deines Bestands aufheben, nicht verdoppeln.', 'Sign: the shares should cancel the delta of your book, not double it.') },
        { value: Math.round((long ? -1 : 1) * n * (kind === 'call' ? nd1 - 1 : nd1)), message: kind === 'call'
          ? L(T`Das Call-Delta ist \(N(d_1)\), nicht \(N(d_1) - 1\).`, T`The call delta is \(N(d_1)\), not \(N(d_1) - 1\).`)
          : L(T`Das Put-Delta ist \(N(d_1) - 1\), nicht \(N(d_1)\).`, T`The put delta is \(N(d_1) - 1\), not \(N(d_1)\).`) }
      ])
    };
  }

  // Difficulty 2: an at-the-money call or straddle by the rule of thumb.
  const MONTHS = [[1, 1 / 12], [3, 0.25], [6, 0.5], [12, 1]];
  const monthsText = (m) => (m === 12 ? L('einem Jahr', 'one year') : m === 1 ? L('einem Monat', 'one month') : L(`${m} Monaten`, `${m} months`));
  const tTex = (m, t) => (m === 1 ? T`\tfrac{1}{12}` : tex(t));
  function atmRuleTask(rng) {
    const x = until(() => ({ S: rng.pick([20, 50, 80, 100, 200, 400]), sig: rng.pick([0.15, 0.2, 0.25, 0.3, 0.4]), m: rng.pick(MONTHS) }),
      (v) => v.sig * Math.sqrt(v.m[1]) <= 0.25, { S: 100, sig: 0.2, m: MONTHS[1] });
    const [months, t] = x.m;
    const straddle = rng.bernoulli(0.4);
    const one = round6(0.4 * x.S * x.sig * Math.sqrt(t));
    const ans = straddle ? round6(2 * one) : one;
    const exact = (straddle ? 2 : 1) * bs({ S: x.S, K: x.S, r: 0, sig: x.sig, T: t }).call;
    const what = straddle
      ? L(`ein Straddle – ein Call und ein Put, beide mit K = ${eur(x.S)} und einer Laufzeit von ${monthsText(months)}`, `a straddle – a call and a put, both with K = ${eur(x.S)} and ${monthsText(months)} to expiry`)
      : L(`ein Call mit K = ${eur(x.S)} und einer Laufzeit von ${monthsText(months)}`, `a call with K = ${eur(x.S)} and ${monthsText(months)} to expiry`);
    return {
      prompt: L(T`<p>${RULE_GIVEN} Eine Aktie steht bei ${eur(x.S)}, \(\sigma = ${tex(x.sig * 100)}\,\%\), Zins 0. Was kostet nach der Faustregel ${what}?</p>`,
        T`<p>${RULE_GIVEN} A share stands at ${eur(x.S)}, \(\sigma = ${tex(x.sig * 100)}\%\), zero interest. By the rule of thumb, what does ${what} cost?</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: straddle
        ? [L(T`Mit \(r = 0\) und \(S = K\) sind Call und Put nach der Parität gleich teuer.`, T`With \(r = 0\) and \(S = K\), parity makes the call and the put equally expensive.`), L(T`\(T\) in Jahren: \(T = ${tTex(months, t)}\).`, T`\(T\) in years: \(T = ${tTex(months, t)}\).`)]
        : [L(T`\(T\) in Jahren: \(T = ${tTex(months, t)}\).`, T`\(T\) in years: \(T = ${tTex(months, t)}\).`)],
      solution: L(T`\(0{,}4 \cdot ${x.S} \cdot ${tex(x.sig)} \cdot \sqrt{${tTex(months, t)}} \approx ${tex(one, 2)}\) €${straddle ? T`; der Put kostet nach der Parität dasselbe, zusammen \(${tex(ans, 2)}\) €` : ''}. Black–Scholes genau: ${eur2(exact)}.`,
        T`\(0.4 \cdot ${x.S} \cdot ${tex(x.sig)} \cdot \sqrt{${tTex(months, t)}} \approx ${tex(one, 2)}\) euros${straddle ? T`; by parity the put costs the same, together \(${tex(ans, 2)}\) euros` : ''}. Black–Scholes exactly: ${eur2(exact)}.`),
      mistakes: distinct(ans, [
        { value: round6((straddle ? 2 : 1) * 0.4 * x.S * x.sig * t), message: L(T`Der Preis wächst mit \(\sqrt T\), nicht mit \(T\).`, T`The price grows with \(\sqrt T\), not with \(T\).`) },
        { value: round6((straddle ? 2 : 1) * 0.4 * x.S * x.sig * Math.sqrt(months)), message: L('T wird in Jahren gemessen, nicht in Monaten.', 'T is measured in years, not in months.') },
        straddle ? { value: one, message: L('Das ist nur der Call. Der Straddle enthält auch den Put.', 'That is only the call. The straddle also contains the put.') } : null
      ])
    };
  }

  // Difficulty 3: a parity violation and the riskless profit per set.
  function arbitrageTask(rng) {
    const p = until(() => {
      const S = rng.pick([40, 50, 80, 100]);
      const x = { S, K: Math.round(S * (1 + rng.pick([-0.1, 0, 0.1]))), r: rng.pick([0.02, 0.03, 0.04, 0.05]), T: rng.pick([0.5, 1]), sig: 0.25 };
      const b = bs(x);
      const gap = rng.pick([-1, 1]) * rng.pick([0.4, 0.6, 0.8, 1, 1.2, 1.5]);
      const onCall = rng.bernoulli(0.5);
      x.disc = round4(Math.exp(-x.r * x.T));
      x.KD = round6(x.K * x.disc);
      x.C = round2(b.call + (onCall ? gap : 0));
      x.P = round2(b.put + (onCall ? 0 : gap));
      x.diff = round6(x.C - x.P - x.S + x.KD);
      return x;
    }, (x) => x.C >= 0.5 && x.P >= 0.5 && Math.abs(x.diff) >= 0.3 && // the profit must not repeat a given number (€1.50 next to a put at €1.51)
      ![x.disc, x.C, x.P, x.r].some((v) => SL.ui.isCorrect(v, { answer: Math.abs(x.diff), tol: MONEY })), { S: 100, K: 100, r: 0.05, T: 1, disc: 0.9512, KD: 95.12, C: 12, P: 5.57, diff: round6(12 - 5.57 - 100 + 95.12) });
    const ans = round6(Math.abs(p.diff));
    const rich = p.diff > 0;
    const trade = rich
      ? L(T`Call verkaufen, Put und Aktie kaufen, \(K e^{-rT} \approx ${tex(p.KD, 2)}\) € leihen`, T`sell the call, buy the put and the share, borrow \(K e^{-rT} \approx ${tex(p.KD, 2)}\) euros`)
      : L(T`Call kaufen, Put verkaufen, Aktie leerverkaufen, \(K e^{-rT} \approx ${tex(p.KD, 2)}\) € anlegen`, T`buy the call, sell the put, sell the share short, invest \(K e^{-rT} \approx ${tex(p.KD, 2)}\) euros`);
    return {
      prompt: L(T`<p>Eine Aktie ohne Dividende steht bei ${eur(p.S)}; der Zins ist ${pct(p.r, 0)} pro Jahr (stetig), \(e^{-rT} \approx ${tex(p.disc)}\). Am Markt kosten ein europäischer Call und ein Put, beide mit K = ${eur(p.K)} und einer Laufzeit von ${lifeText(p.T)}, ${eur2(p.C)} und ${eur2(p.P)}. Wie viel Euro nimmst du pro Satz (eine Option jeder Art, eine Aktie, Geld leihen oder anlegen) heute risikolos ein?</p>`,
        T`<p>A share without dividends stands at ${eur(p.S)}; the interest rate is ${pct(p.r, 0)} per year (continuous), \(e^{-rT} \approx ${tex(p.disc)}\). On the market a European call and a put, both with K = ${eur(p.K)} and ${lifeText(p.T)} to expiry, cost ${eur2(p.C)} and ${eur2(p.P)}. How many euros do you take in today without risk per set (one option of each kind, one share, borrowing or investing money)?</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Vergleiche \(C - P\) mit \(S - K e^{-rT}\).`, T`Compare \(C - P\) with \(S - K e^{-rT}\).`),
        L('Verkaufe die zu teure Seite der Parität, kaufe die zu billige; am Ende heben sich alle Zahlungen auf.', 'Sell the overpriced side of parity, buy the cheap one; at the end all payments cancel.')
      ],
      solution: L(T`\(C - P = ${tex(round6(p.C - p.P), 2)}\) €, \(S - K e^{-rT} \approx ${tex(round6(p.S - p.KD), 2)}\) €. ${rich ? 'Der Call ist im Vergleich zu teuer' : 'Der Call ist im Vergleich zu billig'}: ${trade}. Heute bleiben \(|${tex(p.C)} - ${tex(p.P)} - ${p.S} + ${tex(p.KD, 2)}| \approx ${tex(ans, 2)}\) €; am Ende heben sich alle Zahlungen auf.`,
        T`\(C - P = ${tex(round6(p.C - p.P), 2)}\) euros, \(S - K e^{-rT} \approx ${tex(round6(p.S - p.KD), 2)}\) euros. ${rich ? 'The call is too expensive relative to the put' : 'The call is too cheap relative to the put'}: ${trade}. Today \(|${tex(p.C)} - ${tex(p.P)} - ${p.S} + ${tex(p.KD, 2)}| \approx ${tex(ans, 2)}\) euros remain; at the end all payments cancel.`),
      mistakes: distinct(ans, [
        { value: round6(Math.abs(p.C - p.P - p.S + p.K)), message: L(T`\(K\) wird erst am Ende gezahlt: Rechne mit \(K e^{-rT}\).`, T`\(K\) is paid only at the end: use \(K e^{-rT}\).`) },
        { value: round6(Math.abs(p.C - p.P)), message: L(T`Das ist nur \(C - P\). Vergleiche mit \(S - K e^{-rT}\).`, T`That is only \(C - P\). Compare it with \(S - K e^{-rT}\).`) }
      ])
    };
  }

  // At-the-money inputs (S = K) for which d1 is a two-decimal number, so a table of N values fits exactly.
  function cleanInputs(rng) {
    return until(() => ({ S: rng.pick([50, 80, 100, 200]), r: rng.pick([0, 0, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08]), sig: rng.pick([0.2, 0.25, 0.3, 0.4]), T: rng.pick([0.25, 1, 4]) }),
      (x) => {
        const d1 = (x.r + x.sig * x.sig / 2) * x.T / (x.sig * Math.sqrt(x.T));
        return Math.abs(d1 * 100 - Math.round(d1 * 100)) < 1e-9 && d1 <= 0.8;
      }, { S: 100, r: 0.05, sig: 0.2, T: 1 });
  }
  function cleanSetup(x) {
    const p = Object.assign({ K: x.S }, x);
    const root = round6(p.sig * Math.sqrt(p.T));
    const d1 = round2((p.r + p.sig * p.sig / 2) * p.T / root);
    const d2 = round2(d1 - root);
    // The learner who forgets ½σ² lands here.
    const w1 = round2(p.r * p.T / root);
    const w2 = round2(w1 - root);
    // The learner who adds σ√T instead of subtracting it lands here.
    const up = round2(d1 + root);
    return Object.assign(p, { root, d1, d2, w1, w2, up, n1: N4(d1), n2: N4(d2), disc: round4(Math.exp(-p.r * p.T)) });
  }
  // A small table of N values, the needed ones among decoys, in increasing order.
  const nTable = (values) => values.filter((v, i, all) => all.indexOf(v) === i).sort((a, b) => a - b)
    .map((v) => T`\(N(${tex(v)}) \approx ${tex(N4(v))}\)`).join('; ');
  const d1Tex = (p) => T`d_1 = \dfrac{0 + (${tex(p.r)} + ${tex(p.sig * p.sig / 2)}) \cdot ${tex(p.T)}}{${tex(p.sig)} \cdot \sqrt{${tex(p.T)}}} = ${tex(p.d1)},\ d_2 = ${tex(p.d1)} - ${tex(p.root)} = ${tex(p.d2)}`;

  // Difficulty 3: the whole formula, d1 and d2 first; a table of N values with decoys.
  // The values without ½σ² join the table only where the price they give is clearly off: at the money
  // that slip often moves the price by less than the tolerance, and a decoy must never lead to "correct".
  function bsFullTask(rng) {
    const p = cleanSetup(cleanInputs(rng));
    const KD = round6(p.K * p.disc);
    const ans = round6(p.S * p.n1 - KD * p.n2);
    const forgot = round6(p.S * N4(p.w1) - KD * N4(p.w2));
    const showForgot = Math.abs(forgot - ans) > 0.025 * ans;
    const table = nTable([p.d1, p.d2, p.up].concat(showForgot ? [p.w1, p.w2] : []));
    return {
      prompt: L(T`<p>Black–Scholes für eine Aktie ohne Dividende: S = K = ${eur(p.S)}, \(\sigma = ${tex(p.sig * 100)}\,\%\), \(T = ${tex(p.T)}\) ${yearsWord(p.T)}; ${rateText(p.r)}${p.r ? T`, \(e^{-rT} \approx ${tex(p.disc)}\)` : ''}. Was kostet der europäische Call? Tabelle: ${table}.</p>`,
        T`<p>Black–Scholes for a share without dividends: S = K = ${eur(p.S)}, \(\sigma = ${tex(p.sig * 100)}\%\), \(T = ${tex(p.T)}\) ${yearsWord(p.T)}; ${rateText(p.r)}${p.r ? T`, \(e^{-rT} \approx ${tex(p.disc)}\)` : ''}. What does the European call cost? Table: ${table}.</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: [BS_GIVEN, L(T`Mit \(S = K\) ist \(\ln(S/K) = 0\).`, T`With \(S = K\), \(\ln(S/K) = 0\).`)],
      solution: L(T`\(${d1Tex(p)}\). \(C = ${p.S} \cdot ${tex(p.n1)} - ${p.K} \cdot ${tex(p.disc)} \cdot ${tex(p.n2)} \approx ${tex(ans, 2)}\) €.`,
        T`\(${d1Tex(p)}\). \(C = ${p.S} \cdot ${tex(p.n1)} - ${p.K} \cdot ${tex(p.disc)} \cdot ${tex(p.n2)} \approx ${tex(ans, 2)}\) euros.`),
      mistakes: distinct(ans, [
        { value: round6(p.S * p.n2 - KD * p.n1), message: L(T`Vertauscht: \(d_1\) ist der größere Wert, \(d_2 = d_1 - \sigma\sqrt T\).`, T`Swapped: \(d_1\) is the larger value, \(d_2 = d_1 - \sigma\sqrt T\).`) },
        { value: round6(p.S * p.n1 - p.K * p.n2), message: L(T`\(K\) wird erst am Ende gezahlt: \(K e^{-rT}\), nicht \(K\).`, T`\(K\) is paid only at the end: \(K e^{-rT}\), not \(K\).`) },
        { value: round6(p.S * p.n1 - KD * N4(p.up)), message: L(T`\(d_2 = d_1 - \sigma\sqrt T\): abziehen, nicht addieren.`, T`\(d_2 = d_1 - \sigma\sqrt T\): subtract, do not add.`) },
        showForgot ? { value: forgot, message: L(T`In \(d_1\) steht \(r + \tfrac12\sigma^2\), nicht nur \(r\).`, T`\(d_1\) contains \(r + \tfrac12\sigma^2\), not just \(r\).`) } : null
      ])
    };
  }

  // Difficulty 3: implied volatility from an at-the-money price by the rule of thumb.
  function impliedVolTask(rng) {
    // No σ = 0.4: the answer would repeat the 0.4 of the rule of thumb.
    const x = until(() => ({ S: rng.pick([20, 50, 80, 100, 200]), sig: rng.pick([0.15, 0.18, 0.2, 0.22, 0.25, 0.3, 0.35, 0.45, 0.5]), m: rng.pick(MONTHS) }),
      (v) => v.sig * Math.sqrt(v.m[1]) <= 0.25, { S: 100, sig: 0.2, m: MONTHS[1] });
    const [months, t] = x.m;
    const C = round2(0.4 * x.S * x.sig * Math.sqrt(t));
    const ans = round6(C / (0.4 * x.S * Math.sqrt(t)));
    const exact = impliedVol({ S: x.S, K: x.S, r: 0, T: t }, C);
    return {
      prompt: L(T`<p>${RULE_GIVEN} Eine Aktie steht bei ${eur(x.S)}; ein Call mit K = ${eur(x.S)} und einer Laufzeit von ${monthsText(months)} kostet am Markt ${eur2(C)}; Zins 0. Welche implizite Volatilität quotiert der Markt nach der Faustregel?</p>`,
        T`<p>${RULE_GIVEN} A share stands at ${eur(x.S)}; a call with K = ${eur(x.S)} and ${monthsText(months)} to expiry costs ${eur2(C)} on the market; zero interest. Which implied volatility is the market quoting, by the rule of thumb?</p>`),
      answer: ans,
      percentHint: false,
      hints: [
        L(T`Löse \(C = 0{,}4\,S\,\sigma\sqrt T\) nach \(\sigma\) auf.`, T`Solve \(C = 0.4\,S\,\sigma\sqrt T\) for \(\sigma\).`),
        L(T`\(T\) in Jahren: \(T = ${tTex(months, t)}\).`, T`\(T\) in years: \(T = ${tTex(months, t)}\).`)
      ],
      solution: L(T`\(\sigma \approx \dfrac{${tex(C)}}{0{,}4 \cdot ${x.S} \cdot \sqrt{${tTex(months, t)}}} \approx ${tex(ans, 3)}\), also etwa ${pct(ans, 1)} (mit der genauen Formel ${pct(exact, 1)}).`,
        T`\(\sigma \approx \dfrac{${tex(C)}}{0.4 \cdot ${x.S} \cdot \sqrt{${tTex(months, t)}}} \approx ${tex(ans, 3)}\), so about ${pct(ans, 1)} (with the exact formula ${pct(exact, 1)}).`),
      mistakes: distinct(ans, [
        { value: round6(ans * 100), message: L('Gib σ als Dezimalzahl oder mit Prozentzeichen ein, etwa 0,25 oder 25 %.', 'Enter σ as a decimal or with a percent sign, e.g. 0.25 or 25%.') },
        { value: round6(C / (0.4 * x.S * t)), message: L(T`Im Nenner steht \(\sqrt T\), nicht \(T\).`, T`The denominator contains \(\sqrt T\), not \(T\).`) },
        { value: round6(C / (0.4 * x.S)), message: L(T`Die Laufzeit fehlt: noch durch \(\sqrt T\) teilen.`, T`The time to expiry is missing: still divide by \(\sqrt T\).`) }
      ])
    };
  }

  // Difficulty 3: rebalancing a delta hedge after a move (gamma).
  function rebalanceParams(raw) {
    const x = Object.assign({}, raw);
    x.S1 = round2(x.S0 * (1 + x.move));
    x.D0 = round2(bs({ S: x.S0, K: x.S0, r: 0, sig: x.sig, T: x.T }).delta);
    x.D1 = round2(bs({ S: x.S1, K: x.S0, r: 0, sig: x.sig, T: x.T }).delta);
    return x;
  }
  function rebalanceTask(rng) {
    const p = until(() => rebalanceParams({ S0: rng.pick([50, 80, 100, 200]), sig: rng.pick([0.2, 0.25, 0.3]), T: rng.pick([0.25, 0.5, 1]), n: rng.pick([100, 200, 500]), move: rng.pick([-0.1, -0.05, 0.05, 0.1]), short: rng.bernoulli(0.6) }),
      (x) => Math.abs(x.D1 - x.D0) >= 0.03,
      rebalanceParams({ S0: 100, sig: 0.2, T: 0.25, n: 100, move: 0.05, short: true }));
    const sign = p.short ? 1 : -1;
    const hold = Math.round(sign * p.n * p.D0);
    const need = Math.round(sign * p.n * p.D1);
    const ans = need - hold;
    const verb = p.short ? L('verkauft', 'sold') : L('gekauft', 'bought');
    const posText = (v) => (v >= 0 ? L(`${v} Aktien`, `${v} shares`) : L(`${-v} Aktien leerverkauft`, `${-v} shares short`));
    return {
      prompt: L(`<p>Du hast ${p.n} Calls mit K = ${eur(p.S0)} ${verb} (Zins 0) und dich delta-neutral abgesichert, als die Aktie bei ${eur(p.S0)} stand; das Delta eines Calls war dort ≈ ${num(p.D0, 2)}. Jetzt steht die Aktie bei ${eur2(p.S1)}, das Delta ist ≈ ${num(p.D1, 2)}. Wie viele Aktien musst du kaufen, um wieder delta-neutral zu sein (negativ bei Verkauf)?</p>`,
        `<p>You have ${verb} ${p.n} calls with K = ${eur(p.S0)} (zero interest) and hedged delta-neutrally when the share stood at ${eur(p.S0)}; the delta of one call was ≈ ${num(p.D0, 2)} there. Now the share stands at ${eur2(p.S1)} and the delta is ≈ ${num(p.D1, 2)}. How many shares must you buy to be delta-neutral again (negative for a sale)?</p>`),
      answer: ans,
      tol: COUNT,
      percentHint: false,
      unit: L('Aktien', 'shares'),
      hints: [
        L(p.short ? 'Verkaufte Calls sichert man mit gekauften Aktien ab: so viele wie Anzahl mal Delta.' : 'Gekaufte Calls sichert man mit Leerverkäufen ab: so viele wie Anzahl mal Delta.',
          p.short ? 'Sold calls are hedged with bought shares: as many as number times delta.' : 'Bought calls are hedged with short sales: as many as number times delta.'),
        L('Vergleiche die Absicherung vorher und jetzt.', 'Compare the hedge before and now.')
      ],
      solution: L(`Vorher: ${posText(hold)} (${p.n} · ${num(p.D0, 2)}), jetzt nötig: ${posText(need)} (${p.n} · ${num(p.D1, 2)}). Also ${ans >= 0 ? `${ans} Aktien kaufen` : `${-ans} Aktien verkaufen`}. ${p.short ? 'Als Verkäufer (Γ < 0) kaufst du nach Anstiegen und verkaufst nach Rückgängen.' : 'Als Käufer (Γ > 0) verkaufst du nach Anstiegen und kaufst nach Rückgängen.'}`,
        `Before: ${posText(hold)} (${p.n} · ${num(p.D0, 2)}), now needed: ${posText(need)} (${p.n} · ${num(p.D1, 2)}). So ${ans >= 0 ? `buy ${ans} shares` : `sell ${-ans} shares`}. ${p.short ? 'As a seller (Γ < 0) you buy after rises and sell after falls.' : 'As a buyer (Γ > 0) you sell after rises and buy after falls.'}`),
      mistakes: distinct(ans, [
        { value: -ans, message: L('Vorzeichen: Prüfe, ob du nach dieser Bewegung mehr oder weniger Aktien brauchst.', 'Sign: check whether you need more or fewer shares after this move.') },
        { value: need, message: L('Das ist der ganze nötige Bestand. Gefragt ist, wie viel du dazukaufst.', 'That is the whole position you need. The question asks how many you add.') },
        { value: hold, message: L('Das ist die Absicherung vor der Bewegung.', 'That is the hedge before the move.') }
      ])
    };
  }

  // Difficulty 3: a bet that pays a fixed amount above (or below) K: e^(−rT) · A · N(d2) or e^(−rT) · A · (1 − N(d2)).
  function digitalTask(rng) {
    const p = cleanSetup(cleanInputs(rng));
    const A = rng.pick([100, 1000]);
    const above = rng.bernoulli(0.6);
    const prob = above ? p.n2 : round4(1 - p.n2);
    const ans = round6(A * p.disc * prob);
    const table = nTable([p.d1, p.d2, p.w1, p.w2]);
    // Without ½σ² the learner uses N(w2) for the probability.
    const forgot = round6(A * p.disc * (above ? N4(p.w2) : round4(1 - N4(p.w2))));
    const where = above ? L('über', 'above') : L('unter', 'below');
    return {
      prompt: L(T`<p>Eine Wette zahlt ${eur(A)}, wenn eine Aktie ohne Dividende am Ende ${where} ${eur(p.K)} steht, sonst nichts. Heute steht sie bei ${eur(p.S)}; \(\sigma = ${tex(p.sig * 100)}\,\%\), \(T = ${tex(p.T)}\) ${yearsWord(p.T)}; ${rateText(p.r)}${p.r ? T`, \(e^{-rT} \approx ${tex(p.disc)}\)` : ''}. Was ist die Wette nach Black–Scholes wert? Tabelle: ${table}.</p>`,
        T`<p>A bet pays ${eur(A)} if a share without dividends ends ${where} ${eur(p.K)}, and nothing otherwise. Today it stands at ${eur(p.S)}; \(\sigma = ${tex(p.sig * 100)}\%\), \(T = ${tex(p.T)}\) ${yearsWord(p.T)}; ${rateText(p.r)}${p.r ? T`, \(e^{-rT} \approx ${tex(p.disc)}\)` : ''}. What is the bet worth according to Black–Scholes? Table: ${table}.</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Risikoneutral endet die Aktie mit Wahrscheinlichkeit \(N(d_2)\) über \(K\).`, T`Risk-neutrally the share ends above \(K\) with probability \(N(d_2)\).`),
        L(T`Wert = \(e^{-rT}\) · Betrag · risikoneutrale Wahrscheinlichkeit.`, T`Value = \(e^{-rT}\) · amount · risk-neutral probability.`)
      ],
      solution: L(T`\(${d1Tex(p)}\). Risikoneutral ist ${above ? T`\(P(S_T > K) = N(${tex(p.d2)}) \approx ${tex(prob)}\)` : T`\(P(S_T < K) = 1 - N(${tex(p.d2)}) \approx ${tex(prob)}\)`}; Wert \(${p.r ? tex(p.disc) + T` \cdot ` : ''}${A} \cdot ${tex(prob)} \approx ${tex(ans, 2)}\) €.`,
        T`\(${d1Tex(p)}\). Risk-neutrally, ${above ? T`\(P(S_T > K) = N(${tex(p.d2)}) \approx ${tex(prob)}\)` : T`\(P(S_T < K) = 1 - N(${tex(p.d2)}) \approx ${tex(prob)}\)`}; value \(${p.r ? tex(p.disc) + T` \cdot ` : ''}${A} \cdot ${tex(prob)} \approx ${tex(ans, 2)}\) euros.`),
      mistakes: distinct(ans, [
        { value: forgot, message: L(T`In \(d_1\) steht \(r + \tfrac12\sigma^2\), nicht nur \(r\); damit ist \(d_2 = ${tex(p.d2)}\).`, T`\(d_1\) contains \(r + \tfrac12\sigma^2\), not just \(r\); so \(d_2 = ${tex(p.d2)}\).`) },
        { value: round6(A * p.disc * (above ? p.n1 : 1 - p.n1)), message: L(T`\(N(d_1)\) ist nicht die Wahrscheinlichkeit des Ausübens – das ist \(N(d_2)\).`, T`\(N(d_1)\) is not the probability of exercise – that is \(N(d_2)\).`) },
        { value: round6(A * p.disc * (above ? 1 - p.n2 : p.n2)), message: L(`Das ist die Wette auf die andere Seite: ${above ? 'unter' : 'über'} K.`, `That is the bet on the other side: ${above ? 'below' : 'above'} K.`) },
        { value: round6(A * prob), message: L('Die Auszahlung kommt erst am Ende: noch abzinsen.', 'The payout comes only at the end: still discount it.') }
      ])
    };
  }

  SL.registerPractice(AREA, 7, [
    { difficulty: 1, gen: payoffTask },
    { difficulty: 1, gen: breakEvenTask },
    { difficulty: 1, gen: parityTask },
    { difficulty: 1, gen: hedgeRatioTask },
    { difficulty: 2, gen: binomialTask },
    { difficulty: 2, gen: riskNeutralTask },
    { difficulty: 2, gen: bsPriceTask },
    { difficulty: 2, gen: deltaHedgeTask },
    { difficulty: 2, gen: atmRuleTask },
    { difficulty: 3, gen: arbitrageTask },
    { difficulty: 3, gen: bsFullTask },
    { difficulty: 3, gen: impliedVolTask },
    { difficulty: 3, gen: rebalanceTask },
    { difficulty: 3, gen: digitalTask }
  ]);

  // =====================================================================
  // Market-making link
  // =====================================================================

  // The situation: 100 calls with S = K = €100, one year, r = 0, σ estimated at 20 %; quoted 7.80 / 8.10.
  const MM = { n: 100, bid: 7.8, ask: 8.1 };
  const MM_EDGE = round6(MM.n * (MM.ask - F_C));
  const MM_HEDGE = Math.round(MM.n * F_N1);

  // Task 1: the premium taken in for n calls at the ask, fair value from given N(d1), N(d2).
  function bridgeQuote(rng) {
    const p = cleanSetup(cleanInputs(rng));
    const n = rng.pick([10, 50, 100, 200]);
    const half = rng.pick([0.05, 0.1, 0.15, 0.2]);
    const KD = round6(p.K * p.disc);
    const C = round6(p.S * p.n1 - KD * p.n2);
    const askP = round6(C + half);
    const ans = round6(n * askP);
    return {
      prompt: L(T`<p>Ein Kunde will ${n} Calls von dir kaufen: S = K = ${eur(p.S)}, \(\sigma = ${tex(p.sig * 100)}\,\%\) (deine Schätzung), \(T = ${tex(p.T)}\) ${yearsWord(p.T)}; ${rateText(p.r)}${p.r ? T`, \(e^{-rT} \approx ${tex(p.disc)}\)` : ''}. Es ist \(N(d_1) \approx ${tex(p.n1)}\) und \(N(d_2) \approx ${tex(p.n2)}\). Du quotierst den Black–Scholes-Wert plus ${eur2(half)} je Call. Wie viel Prämie nimmst du für alle ${n} Calls ein?</p>`,
        T`<p>A client wants to buy ${n} calls from you: S = K = ${eur(p.S)}, \(\sigma = ${tex(p.sig * 100)}\%\) (your estimate), \(T = ${tex(p.T)}\) ${yearsWord(p.T)}; ${rateText(p.r)}${p.r ? T`, \(e^{-rT} \approx ${tex(p.disc)}\)` : ''}. You have \(N(d_1) \approx ${tex(p.n1)}\) and \(N(d_2) \approx ${tex(p.n2)}\). You quote the Black–Scholes value plus ${eur2(half)} per call. How much premium do you take in for all ${n} calls?</p>`),
      answer: ans,
      tol: MONEY,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Fairer Wert je Call: \(C = S\,N(d_1) - K e^{-rT} N(d_2)\).`, T`Fair value per call: \(C = S\,N(d_1) - K e^{-rT} N(d_2)\).`),
        L(`Dein Briefkurs ist C + ${eur2(half)}; dann mal ${n}.`, `Your ask is C + ${eur2(half)}; then times ${n}.`)
      ],
      solution: L(T`\(C = ${p.S} \cdot ${tex(p.n1)} - ${p.K} \cdot ${tex(p.disc)} \cdot ${tex(p.n2)} \approx ${tex(C, 2)}\) €, Briefkurs \(${tex(askP, 2)}\) €, für ${n} Calls \(\approx ${tex(ans, 2)}\) €. Davon sind \(${n} \cdot ${tex(half)} = ${tex(round6(n * half), 2)}\) € dein Vorsprung – sicher ist er nur mit Delta-Hedge, und nur, wenn deine σ-Schätzung stimmt.`,
        T`\(C = ${p.S} \cdot ${tex(p.n1)} - ${p.K} \cdot ${tex(p.disc)} \cdot ${tex(p.n2)} \approx ${tex(C, 2)}\) euros, ask \(${tex(askP, 2)}\) euros, for ${n} calls \(\approx ${tex(ans, 2)}\) euros. Of this, \(${n} \cdot ${tex(half)} = ${tex(round6(n * half), 2)}\) euros is your edge – safe only with a delta hedge, and only if your estimate of σ is right.`),
      mistakes: distinct(ans, [
        { value: round6(n * C), message: L('Das ist der faire Wert ohne deinen Aufschlag.', 'That is the fair value without your mark-up.') },
        { value: askP, message: L(`Das ist der Preis je Call; der Kunde kauft ${n}.`, `That is the price per call; the client buys ${n}.`) },
        { value: round6(n * (C - half)), message: L('Der Kunde kauft: Er zahlt deinen Briefkurs, Wert plus Aufschlag.', 'The client buys: he pays your ask, the value plus the mark-up.') }
      ])
    };
  }

  // Task 2: the overnight profit of delta-hedged at-the-money calls when the implied volatility moves (vega).
  function bridgeVega(rng) {
    const x = until(() => ({ S: rng.pick([50, 100, 200]), sig: rng.pick([0.2, 0.25, 0.3, 0.4]), m: rng.pick(MONTHS), d: rng.pick([-3, -2, -1, 1, 2, 3, 5]) / 100, n: rng.pick([50, 100, 200, 500]), short: rng.bernoulli(0.6) }),
      (v) => v.sig * Math.sqrt(v.m[1]) <= 0.25 && v.sig + v.d >= 0.1, { S: 100, sig: 0.2, m: MONTHS[1], d: 0.02, n: 100, short: true });
    const [months, t] = x.m;
    const sign = x.short ? -1 : 1;
    const vegaPt = 0.4 * x.S * Math.sqrt(t) * 0.01;
    const points = Math.round(x.d * 100);
    const ans = round6(sign * x.n * vegaPt * points);
    const exact = sign * x.n * (bs({ S: x.S, K: x.S, r: 0, sig: x.sig + x.d, T: t }).call - bs({ S: x.S, K: x.S, r: 0, sig: x.sig, T: t }).call);
    const verb = x.short ? L('verkauft', 'sold') : L('gekauft', 'bought');
    const moveText = x.d > 0 ? L('steigt', 'rises') : L('fällt', 'falls');
    return {
      prompt: L(T`<p>${RULE_GIVEN} Du hast ${x.n} Calls am Geld ${verb}: S = K = ${eur(x.S)}, Laufzeit von ${monthsText(months)}, Zins 0; die Position ist delta-neutral abgesichert. Über Nacht ${moveText} die implizite Volatilität von ${pct(x.sig, 0)} auf ${pct(x.sig + x.d, 0)}; die Aktie steht wieder bei ${eur(x.S)}. Wie groß ist nach der Faustregel dein Gewinn (negativ bei Verlust)? Den Zeitwertverlust einer Nacht vernachlässigst du.</p>`,
        T`<p>${RULE_GIVEN} You have ${verb} ${x.n} at-the-money calls: S = K = ${eur(x.S)}, ${monthsText(months)} to expiry, zero interest; the position is delta-hedged. Overnight the implied volatility ${moveText} from ${pct(x.sig, 0)} to ${pct(x.sig + x.d, 0)}; the share stands at ${eur(x.S)} again. By the rule of thumb, what is your profit (negative for a loss)? Ignore one night’s time decay.</p>`),
      answer: ans,
      tol: { rel: 0.02, abs: 0.01 },
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Vega je Call und Prozentpunkt: \(0{,}4 \cdot S \cdot \sqrt T \cdot 0{,}01\).`, T`Vega per call and percentage point: \(0.4 \cdot S \cdot \sqrt T \cdot 0.01\).`),
        L('Gekaufte Optionen gewinnen, wenn die implizite Volatilität steigt; verkaufte verlieren.', 'Bought options gain when the implied volatility rises; sold ones lose.')
      ],
      solution: L(T`Vega je Call: \(0{,}4 \cdot ${x.S} \cdot \sqrt{${tTex(months, t)}} \cdot 0{,}01 \approx ${tex(vegaPt, 3)}\) € je Punkt. \(${x.short ? '-' : ''}${x.n} \cdot ${tex(vegaPt, 3)} \cdot ${br(points)} \approx ${tex(ans, 2)}\) € (Black–Scholes genau: ${eur2(exact)}). Der Delta-Hedge schützt nicht davor: Vega ist ein eigenes Risiko.`,
        T`Vega per call: \(0.4 \cdot ${x.S} \cdot \sqrt{${tTex(months, t)}} \cdot 0.01 \approx ${tex(vegaPt, 3)}\) euros per point. \(${x.short ? '-' : ''}${x.n} \cdot ${tex(vegaPt, 3)} \cdot ${br(points)} \approx ${tex(ans, 2)}\) euros (Black–Scholes exactly: ${eur2(exact)}). The delta hedge does not protect against this: vega is a risk of its own.`),
      mistakes: distinct(ans, [
        { value: -ans, message: L(x.short ? 'Vorzeichen: Verkaufte Optionen verlieren, wenn die implizite Volatilität steigt.' : 'Vorzeichen: Gekaufte Optionen gewinnen, wenn die implizite Volatilität steigt.',
          x.short ? 'Sign: sold options lose when the implied volatility rises.' : 'Sign: bought options gain when the implied volatility rises.') },
        { value: round6(ans * 100), message: L('Ein Prozentpunkt ist 0,01, nicht 1.', 'One percentage point is 0.01, not 1.') },
        { value: round6(ans / x.n), message: L(`Das ist der Betrag je Call; du hast ${x.n}.`, `That is the amount per call; you have ${x.n}.`) },
        { value: round6(sign * x.n * 0.4 * x.S * t * x.d), message: L(T`Vega wächst mit \(\sqrt T\), nicht mit \(T\).`, T`Vega grows with \(\sqrt T\), not with \(T\).`) }
      ])
    };
  }

  // Task 3 (decision): sell, buy or leave the market's volatility, given your forecast. The answer is drawn first.
  function bridgeDecision(rng) {
    const want = rng.pick(['sell', 'buy', 'none']);
    const bid = rng.int(16, 32) / 100;
    const ask = round2(bid + 0.02);
    const fc = want === 'sell' ? round2(bid - rng.int(3, 6) / 100) : want === 'buy' ? round2(ask + rng.int(3, 6) / 100) : round2(bid + 0.01);
    const S = rng.pick([50, 100, 200]);
    const m = MONTHS[1];
    const vegaPt = round6(0.4 * S * Math.sqrt(m[1]) * 0.01);
    const sellEdge = round6(vegaPt * Math.round((bid - fc) * 100));
    const buyEdge = round6(vegaPt * Math.round((fc - ask) * 100));
    const numbers = L(`Verkauf zu ${pct(bid, 0)}: im Mittel ${eur2(sellEdge)} je Call; Kauf zu ${pct(ask, 0)}: im Mittel ${eur2(buyEdge)} je Call (Faustregel, abgesichert, wenn die Aktie mit ${pct(fc, 0)} schwankt).`,
      `Selling at ${pct(bid, 0)}: on average ${eur2(sellEdge)} per call; buying at ${pct(ask, 0)}: on average ${eur2(buyEdge)} per call (rule of thumb, hedged, if the share moves with ${pct(fc, 0)}).`);
    const options = [
      { value: 'sell', label: L(`Calls zu ${pct(bid, 0)} verkaufen und täglich delta-hedgen`, `Sell calls at ${pct(bid, 0)} and delta-hedge daily`) },
      { value: 'buy', label: L(`Calls zu ${pct(ask, 0)} kaufen und täglich delta-hedgen`, `Buy calls at ${pct(ask, 0)} and delta-hedge daily`) },
      { value: 'none', label: L('Nicht handeln', 'Not trade') },
      { value: 'any', label: L('Egal – mit Delta-Hedge ist das Ergebnis ohnehin null', 'It does not matter – with a delta hedge the result is zero anyway'),
        why: L('Der Hedge entfernt die Richtung, nicht die Volatilität: Gewinn oder Verlust hängt davon ab, wie stark die Aktie tatsächlich schwankt.', 'The hedge removes the direction, not the volatility: profit or loss depends on how much the share actually moves.') }
    ].map((o) => (o.why || o.value === want ? o : Object.assign(o, { why: numbers })));
    return {
      type: 'choice',
      prompt: L(`<p>Am Markt wird der Call am Geld (S = K = ${eur(S)}, drei Monate, Zins 0) zu impliziten Volatilitäten von ${pct(bid, 0)} (Geld) und ${pct(ask, 0)} (Brief) gehandelt. Du schätzt, dass die Aktie bis zum Ende mit ${pct(fc, 0)} schwankt. Was tust du?</p>`,
        `<p>On the market the at-the-money call (S = K = ${eur(S)}, three months, zero interest) trades at implied volatilities of ${pct(bid, 0)} (bid) and ${pct(ask, 0)} (ask). You estimate that the share will move with ${pct(fc, 0)} until expiry. What do you do?</p>`),
      options,
      answer: want,
      hints: [L('Ein abgesicherter Verkäufer gewinnt, wenn die Aktie ruhiger ist als die Volatilität im Preis; ein abgesicherter Käufer, wenn sie stärker schwankt.', 'A hedged seller gains if the share is calmer than the volatility in the price; a hedged buyer if it moves more.')],
      solution: numbers + ' ' + (want === 'sell'
        ? L('Deine Schätzung liegt unter dem Geldkurs: verkaufen und absichern.', 'Your estimate lies below the bid: sell and hedge.')
        : want === 'buy'
          ? L('Deine Schätzung liegt über dem Briefkurs: kaufen und absichern.', 'Your estimate lies above the ask: buy and hedge.')
          : L('Deine Schätzung liegt zwischen Geld- und Briefkurs: Beide Geschäfte verlieren im Mittel – nicht handeln.', 'Your estimate lies between bid and ask: both trades lose on average – do not trade.'))
    };
  }

  SL.registerBridge(AREA, 7, {
    title: L('Ein Kunde fragt nach einem Call', 'A client asks for a price on a call'),
    summary: L('Optionen bewertet man durch Nachbau: Black–Scholes liefert den fairen Preis, der Delta-Hedge nimmt die Kursrichtung heraus, und Gamma gegen Theta entscheidet, ob der Spread bleibt.',
      'Options are priced by replication: Black–Scholes gives the fair price, the delta hedge removes the direction, and gamma against theta decides whether the spread stays.'),
    situation: L(`<p>Ein Kunde fragt nach einem Preis für ${MM.n} Calls auf eine Aktie, die bei ${eur(F.S)} steht: Ausübungspreis ${eur(F.K)}, ein Jahr Laufzeit, Zins 0. Die Volatilität schätzt du auf ${pct(F.sig, 0)} pro Jahr (Märkte 6). Welchen Preis nennst du – und was tust du, nachdem du verkauft hast?</p>`,
      `<p>A client asks for a price on ${MM.n} calls on a share that stands at ${eur(F.S)}: strike ${eur(F.K)}, one year to expiry, zero interest. You estimate the volatility at ${pct(F.sig, 0)} per year (Markets 6). Which price do you quote – and what do you do after selling?</p>`),
    contributes: L(T`<p>Im Modell ist der Call \(C = S\,N(d_1) - K\,N(d_2) = ${F.S} \cdot (${tex(F_N1)} - ${tex(F_N2)}) \approx ${tex(F_C, 2)}\) € wert – den Preis bestimmt der Nachbau, nicht deine Meinung über die Richtung. Du quotierst etwa ${eur2(MM.bid)} / ${eur2(MM.ask)} und verkaufst zu ${eur2(MM.ask)}: rund ${eur(Math.round(MM_EDGE))} Vorsprung auf ${MM.n} Calls. Dann kaufst du \(${MM.n} \cdot N(d_1) \approx ${MM_HEDGE}\) Aktien und passt den Hedge täglich an. Ob der Vorsprung bleibt, entscheidet die tatsächliche Volatilität: Schwankt die Aktie stärker als ${pct(F.sig, 0)}, kostet das Nachsichern (Gamma) mehr, als der Zeitwert (Theta) einbringt.</p>`,
      T`<p>In the model the call is worth \(C = S\,N(d_1) - K\,N(d_2) = ${F.S} \cdot (${tex(F_N1)} - ${tex(F_N2)}) \approx ${tex(F_C, 2)}\) euros – replication sets the price, not your view on the direction. You quote about ${eur2(MM.bid)} / ${eur2(MM.ask)} and sell at ${eur2(MM.ask)}: an edge of about ${eur(Math.round(MM_EDGE))} on ${MM.n} calls. Then you buy \(${MM.n} \cdot N(d_1) \approx ${MM_HEDGE}\) shares and adjust the hedge daily. Whether the edge stays is decided by the actual volatility: if the share moves more than ${pct(F.sig, 0)}, re-hedging (gamma) costs more than the time value (theta) brings in.</p>`),
    later: L(T`<p>In Märkte 8 kehrt dieselbe Rechnung für Aktien zurück: den Spread verdienen und gegen das Inventar quotieren, mit dem dort hergeleiteten Reservationspreis \(s - q\gamma\sigma^2(T - t)\). Für einen Options-Market-Maker sind Delta, Gamma und Vega dieses Inventar.</p>`,
      T`<p>In Markets 8 the same calculation returns for shares: earn the spread and quote against the inventory, with the reservation price \(s - q\gamma\sigma^2(T - t)\) derived there. For an options market maker, delta, gamma and vega are that inventory.</p>`),
    tasks: [bridgeQuote, bridgeVega, bridgeDecision]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // Problem 1: parity with zero interest; follow-ups with interest and with a dividend.
  const I1 = { S: 50, K: 50, C: 6, P: 4, r: 0.05, div: 1 };
  const I1_ANS = I1.C - I1.P - (I1.S - I1.K);
  const I1_KD = round6(I1.K * Math.exp(-I1.r));
  const I1_RATE = round6(-(I1.C - I1.P) + (I1.S - I1_KD));
  const I1_DIV = round6(I1.C - I1.P - (I1.S - I1.div - I1.K));

  // Problem 2: selling 25 % implied volatility when you expect 20 %: S = K = €200, three months, 100 calls.
  const I2 = { S: 200, T: 0.25, sigM: 0.25, sigF: 0.2, n: 100, sigHi: 0.3 };
  const I2_ROOT = Math.sqrt(I2.T);
  const I2_VEGA = round6(0.4 * I2.S * I2_ROOT * 0.01);
  const I2_PTS = Math.round((I2.sigM - I2.sigF) * 100);
  const I2_CM = round6(0.4 * I2.S * I2.sigM * I2_ROOT);
  const I2_CF = round6(0.4 * I2.S * I2.sigF * I2_ROOT);
  const I2_ANS = round6(I2.n * (I2_CM - I2_CF));
  const I2_EXACT = I2.n * (bs({ S: I2.S, K: I2.S, r: 0, sig: I2.sigM, T: I2.T }).call - bs({ S: I2.S, K: I2.S, r: 0, sig: I2.sigF, T: I2.T }).call);
  const I2_D1 = round6(I2.sigF * I2_ROOT / 2);
  const I2_N1 = N4(I2_D1);
  const I2_HI = round6(0.4 * I2.S * I2.sigHi * I2_ROOT);
  const I2_PUT = bs({ S: I2.S, K: I2.S, r: 0, sig: I2.sigM, T: I2.T }).put;

  // Problem 3: a two-step tree, ±10 % per step, zero interest, call with K = €100.
  const I3 = { S: 100, u: 1.1, d: 0.9, K: 100, real: 0.7, R2: 1.02 };
  const I3_PRICES = [round6(I3.S * I3.u * I3.u), round6(I3.S * I3.u * I3.d), round6(I3.S * I3.d * I3.d)];
  const I3_PAY = I3_PRICES.map((s) => callPay(s, I3.K));
  const I3_Q = (1 - I3.d) / (I3.u - I3.d);
  const I3_UP = round6(I3_Q * I3_PAY[0] + (1 - I3_Q) * I3_PAY[1]);
  const I3_DOWN = round6(I3_Q * I3_PAY[1] + (1 - I3_Q) * I3_PAY[2]);
  const I3_ANS = round6(I3_Q * I3_UP + (1 - I3_Q) * I3_DOWN);
  const I3_SU = round6(I3.S * I3.u);
  const I3_SD = round6(I3.S * I3.d);
  const I3_D0 = round6((I3_UP - I3_DOWN) / (I3_SU - I3_SD));
  const I3_DU = (I3_PAY[0] - I3_PAY[1]) / (I3_PRICES[0] - I3_PRICES[1]);
  const I3_REAL = round6(I3.real * I3.real * I3_PAY[0]);
  const I3_ONE_Q = (I3.S - I3_PRICES[2]) / (I3_PRICES[0] - I3_PRICES[2]);
  const I3_ONE = round6(I3_ONE_Q * I3_PAY[0]);
  const I3_PUTPAY = I3_PRICES.map((s) => putPay(s, I3.K));
  const I3_PUT = round6(I3_Q * I3_Q * I3_PUTPAY[0] + 2 * I3_Q * (1 - I3_Q) * I3_PUTPAY[1] + (1 - I3_Q) * (1 - I3_Q) * I3_PUTPAY[2]);
  const I3_QR = (I3.R2 - I3.d) / (I3.u - I3.d);
  const I3_RATE = round6(I3_QR * I3_QR * I3_PAY[0] / (I3.R2 * I3.R2));

  SL.registerInterview(AREA, 7, [
    {
      id: 'm7-i1',
      title: L('Call und Put passen nicht zusammen', 'A call and a put that do not fit'),
      difficulty: 1,
      tags: ['options', 'market-making'],
      prompt: L(`<p>Eine Aktie ohne Dividende steht bei ${eur(I1.S)}; Zinsen gibt es keine. Ein europäischer Call mit Ausübungspreis ${eur(I1.K)} und einem Jahr Laufzeit kostet ${eur(I1.C)}, der Put mit gleichem Ausübungspreis und gleicher Laufzeit ${eur(I1.P)}. Siehst du eine Arbitrage? Wenn ja: Welche Geschäfte machst du, und wie viel Euro gewinnst du pro Satz sicher?</p>`,
        `<p>A share without dividends stands at ${eur(I1.S)}; there is no interest. A European call with a strike of ${eur(I1.K)} and one year to expiry costs ${eur(I1.C)}, the put with the same strike and expiry ${eur(I1.P)}. Do you see an arbitrage? If so: which trades do you make, and how many euros do you gain per set for certain?</p>`),
      answer: I1_ANS,
      tol: COUNT,
      percentHint: false,
      unit: '€',
      answerText: L(`${eur(I1_ANS)} pro Satz`, `${eur(I1_ANS)} per set`),
      mistakes: [
        { value: 0, message: L(T`Es gibt eine: Die Parität verlangt hier \(C - P = S - K = 0\), am Markt ist aber \(C - P = ${I1.C - I1.P}\).`, T`There is one: parity requires \(C - P = S - K = 0\) here, but on the market \(C - P = ${I1.C - I1.P}\).`) },
        { value: I1.C + I1.P, message: L('C + P ist der Preis eines Straddles, keine Arbitrage. Vergleiche C − P mit S − K.', 'C + P is the price of a straddle, not an arbitrage. Compare C − P with S − K.') }
      ],
      hints: [
        L('Welche zwei Portfolios zahlen am Ende in jedem Fall dasselbe?', 'Which two portfolios pay the same at the end in every case?'),
        L(T`Call + ${eur(I1.K)} in bar gegen Put + Aktie: Put-Call-Parität \(C - P = S - K e^{-rT}\), mit \(r = 0\) also \(C - P = S - K\).`, T`Call + ${eur(I1.K)} in cash against put + share: put–call parity \(C - P = S - K e^{-rT}\), with \(r = 0\) that is \(C - P = S - K\).`),
        L(T`Hier ist \(C - P = ${I1.C - I1.P}\) €, aber \(S - K = ${I1.S - I1.K}\) €: Verkaufe die teure Seite, kaufe die billige.`, T`Here \(C - P\) = €${I1.C - I1.P}, but \(S - K\) = €${I1.S - I1.K}: sell the expensive side, buy the cheap one.`)
      ],
      steps: [
        L(T`Parität mit \(r = 0\): \(C - P\) muss \(S - K = ${I1.S - I1.K}\) € sein.`, T`Parity with \(r = 0\): \(C - P\) must equal \(S - K\) = €${I1.S - I1.K}.`),
        L(T`Am Markt ist \(C - P = ${I1.C - I1.P}\) €: Call + Bargeld ist ${eur(I1_ANS)} teurer als Put + Aktie.`, T`On the market \(C - P\) = €${I1.C - I1.P}: call + cash is ${eur(I1_ANS)} dearer than put + share.`),
        L(`Call verkaufen (+${eur(I1.C)}), Put kaufen (−${eur(I1.P)}), Aktie kaufen (−${eur(I1.S)}), ${eur(I1.K)} leihen (+${eur(I1.K)}): heute +${eur(I1_ANS)}.`, `Sell the call (+${eur(I1.C)}), buy the put (−${eur(I1.P)}), buy the share (−${eur(I1.S)}), borrow ${eur(I1.K)} (+${eur(I1.K)}): +${eur(I1_ANS)} today.`),
        L(`Am Ende geht die Aktie in jedem Fall für ${eur(I1.K)} weg (an den Call-Käufer oder über den Put), und damit wird der Kredit getilgt.`, `At the end the share goes for ${eur(I1.K)} in every case (to the call buyer or through the put), which repays the loan.`)
      ],
      solution: L(T`<p>Call + ${eur(I1.K)} in bar und Put + Aktie zahlen am Ende beide \(\max(S_T, K)\). Mit Zins 0 muss also \(C + K = P + S\) gelten, \(C - P = S - K = ${I1.S - I1.K}\) €. Am Markt ist \(C - P = ${I1.C - I1.P}\) €: Die Call-Seite ist ${eur(I1_ANS)} zu teuer.</p><p>Also: Call verkaufen (+${I1.C} €), Put kaufen (−${I1.P} €), Aktie kaufen (−${I1.S} €) und ${I1.K} € leihen. Heute bleiben \(${I1.C} - ${I1.P} - ${I1.S} + ${I1.K} = ${I1_ANS}\) €. Am Ende: Steht die Aktie über ${eur(I1.K)}, übt der Kunde den Call aus und bekommt sie für ${eur(I1.K)}; steht sie darunter, verkaufst du sie über den Put für ${eur(I1.K)}. In beiden Fällen tilgen die ${eur(I1.K)} den Kredit – die ${eur(I1_ANS)} von heute sind sicher.</p>`,
        T`<p>Call + ${eur(I1.K)} in cash and put + share both pay \(\max(S_T, K)\) at the end. With zero interest, therefore, \(C + K = P + S\) must hold, \(C - P = S - K\) = €${I1.S - I1.K}. On the market \(C - P\) = €${I1.C - I1.P}: the call side is ${eur(I1_ANS)} too expensive.</p><p>So: sell the call (+€${I1.C}), buy the put (−€${I1.P}), buy the share (−€${I1.S}) and borrow €${I1.K}. Today \(${I1.C} - ${I1.P} - ${I1.S} + ${I1.K} = ${I1_ANS}\) euros remain. At the end: if the share stands above ${eur(I1.K)}, the client exercises the call and gets it for ${eur(I1.K)}; if it stands below, you sell it through the put for ${eur(I1.K)}. In both cases the ${eur(I1.K)} repays the loan – today’s ${eur(I1_ANS)} is certain.</p>`),
      followUps: [
        {
          q: L(`Und wenn der Zins ${pct(I1.r, 0)} pro Jahr ist (stetig)?`, `And if the interest rate is ${pct(I1.r, 0)} per year (continuous)?`),
          a: L(T`Dann muss \(C - P = ${I1.S} - ${I1.K}\,e^{-${tex(I1.r)}} \approx ${tex(I1.S - I1_KD, 2)}\) € sein. Am Markt sind es ${eur(I1.C - I1.P)}: Jetzt ist der Call zu billig. Call kaufen, Put verkaufen, Aktie leerverkaufen und ${eur2(I1_KD)} anlegen: heute etwa ${eur2(I1_RATE)} pro Satz.`,
            T`Then \(C - P = ${I1.S} - ${I1.K}\,e^{-${tex(I1.r)}} \approx ${tex(I1.S - I1_KD, 2)}\) euros must hold. On the market it is ${eur(I1.C - I1.P)}: now the call is too cheap. Buy the call, sell the put, sell the share short and invest ${eur2(I1_KD)}: about ${eur2(I1_RATE)} per set today.`)
        },
        {
          q: L(`Die Aktie zahlt vor Ablauf eine Dividende von ${eur(I1.div)} (Zins 0). Was ändert sich?`, `The share pays a dividend of ${eur(I1.div)} before expiry (zero interest). What changes?`),
          a: L(T`Die Dividende bekommt, wer die Aktie hält: Put + Aktie zahlt dann \(\max(S_T, K) + ${I1.div}\). Also muss \(C - P = S - ${I1.div} - K\) = ${eur(I1.S - I1.div - I1.K)} sein; dasselbe Geschäft bringt jetzt ${eur(I1_DIV)} pro Satz: ${eur(I1_ANS)} heute und die Dividende.`,
            T`Whoever holds the share receives the dividend: put + share then pays \(\max(S_T, K) + ${I1.div}\). So \(C - P = S - ${I1.div} - K\) = ${eur(I1.S - I1.div - I1.K)} must hold; the same trade now brings ${eur(I1_DIV)} per set: ${eur(I1_ANS)} today and the dividend.`)
        },
        {
          q: L('Du stellst als Market Maker Quotes für beide Optionen. Wie verhinderst du, dass jemand dieses Geschäft gegen dich macht?', 'As a market maker you quote both options. How do you stop someone doing this trade against you?'),
          a: L('Indem du Call und Put aus derselben Volatilität bewertest: Dann erfüllen deine Mittelkurse die Parität, und jede Abweichung bleibt kleiner als Spreads und Kosten.', 'By pricing the call and the put from the same volatility: then your mid-prices satisfy parity, and any deviation stays smaller than the spreads and costs.')
        }
      ]
    },
    {
      id: 'm7-i2',
      title: L('Volatilität verkaufen', 'Selling volatility'),
      difficulty: 2,
      tags: ['options', 'market-making'],
      prompt: L(`<p>Eine Aktie steht bei ${eur(I2.S)}; Zinsen gibt es keine. Der Markt handelt den Call mit Ausübungspreis ${eur(I2.S)} und drei Monaten Laufzeit zu einer impliziten Volatilität von ${pct(I2.sigM, 0)}. Du bist überzeugt, dass die Aktie bis dahin nur mit ${pct(I2.sigF, 0)} schwankt, und verkaufst ${I2.n} dieser Calls zum Marktpreis. Rechne im Kopf: Wie viel Euro Vorsprung hast du gegenüber dem fairen Wert, für alle ${I2.n} Calls zusammen? Und was musst du tun, um ihn zu sichern?</p>`,
        `<p>A share stands at ${eur(I2.S)}; there is no interest. The market trades the call with a strike of ${eur(I2.S)} and three months to expiry at an implied volatility of ${pct(I2.sigM, 0)}. You are convinced that the share will move with only ${pct(I2.sigF, 0)} until then, and you sell ${I2.n} of these calls at the market price. Work it out in your head: how many euros of edge over the fair value do you have, for all ${I2.n} calls together? And what must you do to secure it?</p>`),
      answer: I2_ANS,
      tol: { rel: 0.01, abs: 0.01 },
      percentHint: false,
      unit: '€',
      answerText: L(`etwa ${eur(I2_ANS)}`, `about ${eur(I2_ANS)}`),
      mistakes: [
        { value: round6(I2.n * 0.4 * I2.S * (I2.sigM - I2.sigF) * I2.T), message: L(T`Der Preis wächst mit \(\sqrt T = ${tex(I2_ROOT)}\), nicht mit \(T = ${tex(I2.T)}\).`, T`The price grows with \(\sqrt T = ${tex(I2_ROOT)}\), not with \(T = ${tex(I2.T)}\).`) },
        { value: round6(I2.n * 0.4 * I2.S * (I2.sigM - I2.sigF)), message: L('Die Laufzeit ist drei Monate, nicht ein Jahr.', 'The time to expiry is three months, not one year.') },
        { value: round6(I2_CM - I2_CF), message: L(`Das ist der Vorsprung je Call; du verkaufst ${I2.n}.`, `That is the edge per call; you sell ${I2.n}.`) },
        { value: round6(I2.n * I2_CM), message: L('Das ist die ganze Prämie. Gefragt ist der Unterschied zum fairen Wert.', 'That is the whole premium. The question asks for the difference from the fair value.') }
      ],
      hints: [
        L(T`Für einen Call am Geld mit Zins 0 gilt \(C \approx 0{,}4\,S\,\sigma\sqrt T\): Der Preis ist linear in \(\sigma\).`, T`For an at-the-money call with zero interest, \(C \approx 0.4\,S\,\sigma\sqrt T\): the price is linear in \(\sigma\).`),
        L(T`Je Prozentpunkt Volatilität: \(0{,}4 \cdot ${I2.S} \cdot \sqrt{${tex(I2.T)}} \cdot 0{,}01\) €.`, T`Per percentage point of volatility: \(0.4 \cdot ${I2.S} \cdot \sqrt{${tex(I2.T)}} \cdot 0.01\) euros.`)
      ],
      steps: [
        L(T`Faustregel am Geld: \(C \approx 0{,}4\,S\,\sigma\sqrt T\).`, T`Rule of thumb at the money: \(C \approx 0.4\,S\,\sigma\sqrt T\).`),
        L(T`Vega je Call: \(0{,}4 \cdot ${I2.S} \cdot ${tex(I2_ROOT)} \cdot 0{,}01 = ${tex(I2_VEGA, 2)}\) € je Prozentpunkt.`, T`Vega per call: \(0.4 \cdot ${I2.S} \cdot ${tex(I2_ROOT)} \cdot 0.01 = ${tex(I2_VEGA, 2)}\) euros per percentage point.`),
        L(`${I2_PTS} Punkte: ${eur(round6(I2_CM - I2_CF))} je Call, ${eur(I2_ANS)} für ${I2.n} Calls.`, `${I2_PTS} points: ${eur(round6(I2_CM - I2_CF))} per call, ${eur(I2_ANS)} for ${I2.n} calls.`),
        L(`Sichern nur mit laufendem Delta-Hedge – und nur, wenn die Aktie wirklich mit ${pct(I2.sigF, 0)} schwankt.`, `Secure it only with a running delta hedge – and only if the share really moves with ${pct(I2.sigF, 0)}.`)
      ],
      solution: L(T`<p>Am Geld mit Zins 0 ist \(C \approx 0{,}4\,S\,\sigma\sqrt T\). Zum Marktpreis (\(\sigma = ${tex(I2.sigM)}\)): \(0{,}4 \cdot ${I2.S} \cdot ${tex(I2.sigM)} \cdot ${tex(I2_ROOT)} = ${tex(I2_CM)}\) €; fair nach deiner Schätzung (\(\sigma = ${tex(I2.sigF)}\)): ${eur(I2_CF)}. Vorsprung ${eur(round6(I2_CM - I2_CF))} je Call, ${eur(I2_ANS)} für ${I2.n} Calls (Black–Scholes genau: ${eur2(I2_EXACT)}).</p><p>Den Vorsprung bekommst du nur, wenn du die Calls laufend delta-neutral absicherst; ohne Hedge wettest du auf die Richtung. Und er ist nur so gut wie deine Schätzung: Schwankt die Aktie stärker, zahlst du ihn beim Nachsichern (Gamma) wieder zurück.</p>`,
        T`<p>At the money with zero interest, \(C \approx 0.4\,S\,\sigma\sqrt T\). At the market price (\(\sigma = ${tex(I2.sigM)}\)): \(0.4 \cdot ${I2.S} \cdot ${tex(I2.sigM)} \cdot ${tex(I2_ROOT)} = ${tex(I2_CM)}\) euros; fair by your estimate (\(\sigma = ${tex(I2.sigF)}\)): ${eur(I2_CF)}. Edge ${eur(round6(I2_CM - I2_CF))} per call, ${eur(I2_ANS)} for ${I2.n} calls (Black–Scholes exactly: ${eur2(I2_EXACT)}).</p><p>You get the edge only if you keep the calls delta-hedged; without a hedge you are betting on the direction. And it is only as good as your estimate: if the share moves more, you pay it back when re-hedging (gamma).</p>`),
      followUps: [
        {
          q: L(T`Wie viele Aktien kaufst du zu Beginn? (\(N(${tex(I2_D1)}) \approx ${tex(I2_N1)}\))`, T`How many shares do you buy at the start? (\(N(${tex(I2_D1)}) \approx ${tex(I2_N1)}\))`),
          a: L(T`Mit deiner Volatilität ist \(d_1 = \sigma\sqrt T/2 = ${tex(I2_D1)}\), also \(\Delta = N(${tex(I2_D1)}) \approx ${tex(I2_N1, 2)}\): etwa ${Math.round(I2.n * I2_N1)} Aktien für ${I2.n} Calls.`,
            T`With your volatility, \(d_1 = \sigma\sqrt T/2 = ${tex(I2_D1)}\), so \(\Delta = N(${tex(I2_D1)}) \approx ${tex(I2_N1, 2)}\): about ${Math.round(I2.n * I2_N1)} shares for ${I2.n} calls.`)
        },
        {
          q: L(`Und wenn die Aktie tatsächlich mit ${pct(I2.sigHi, 0)} schwankt?`, `And if the share actually moves with ${pct(I2.sigHi, 0)}?`),
          a: L(`Dann ist der faire Wert etwa ${eur(I2_HI)} je Call, ${eur(round6(I2_HI - I2_CM))} über deinem Verkaufspreis: Mit Delta-Hedge verlierst du im Mittel etwa ${eur(round6(I2.n * (I2_HI - I2_CM)))}.`,
            `Then the fair value is about ${eur(I2_HI)} per call, ${eur(round6(I2_HI - I2_CM))} above your selling price: with the delta hedge you lose about ${eur(round6(I2.n * (I2_HI - I2_CM)))} on average.`)
        },
        {
          q: L('Was kostet der Put mit gleichem Ausübungspreis und gleicher Laufzeit?', 'What does the put with the same strike and expiry cost?'),
          a: L(T`Mit \(r = 0\) und \(S = K\) verlangt die Parität \(C - P = 0\): ebenfalls etwa ${eur(I2_CM)} (genau ${eur2(I2_PUT)}).`, T`With \(r = 0\) and \(S = K\), parity requires \(C - P = 0\): also about ${eur(I2_CM)} (exactly ${eur2(I2_PUT)}).`)
        }
      ]
    },
    {
      id: 'm7-i3',
      title: L('Ein Call im Zweistufenbaum', 'A call in a two-step tree'),
      difficulty: 3,
      tags: ['options', 'recursion', 'market-making'],
      prompt: L(`<p>Eine Aktie steht bei ${eur(I3.S)}. In jedem von zwei Schritten steigt sie um 10 % oder fällt um 10 %; Zinsen gibt es keine. Ein Kunde will einen europäischen Call mit Ausübungspreis ${eur(I3.K)}, der nach den zwei Schritten ausläuft. Dein Analyst hält einen Anstieg in jedem Schritt für ${pct(I3.real, 0)} wahrscheinlich. Was ist der Call wert (Eingabe in Euro)? Und wie sicherst du einen verkauften Call ab?</p>`,
        `<p>A share stands at ${eur(I3.S)}. In each of two steps it rises by 10% or falls by 10%; there is no interest. A client wants a European call with a strike of ${eur(I3.K)} that expires after the two steps. Your analyst thinks a rise in each step is ${pct(I3.real, 0)} likely. What is the call worth (enter it in euros)? And how do you hedge a call you have sold?</p>`),
      answer: I3_ANS,
      unit: '€',
      percentHint: false,
      mistakes: [
        { value: I3_REAL, message: L(`Mit den ${pct(I3.real, 0)} des Analysten gerechnet. Der Preis folgt aus dem Nachbau: q = ½ in jedem Schritt.`, `Computed with the analyst’s ${pct(I3.real, 0)}. The price follows from replication: q = ½ in each step.`) },
        { value: I3_ONE, message: L(T`Das behandelt den Baum wie einen einzigen Schritt von ${eur(I3.S)} nach ${eur(I3_PRICES[0])} oder ${eur(I3_PRICES[2])} – der mittlere Endkurs ${eur(I3_PRICES[1])} fehlt.`, T`That treats the tree as a single step from ${eur(I3.S)} to ${eur(I3_PRICES[0])} or ${eur(I3_PRICES[2])} – the middle final price ${eur(I3_PRICES[1])} is missing.`) },
        { value: I3_UP, message: L('Das ist der Wert nach einem Anstieg. Noch einen Schritt zurückrechnen.', 'That is the value after a rise. Work back one more step.') }
      ],
      hints: [
        L('Arbeite rückwärts: Was ist der Call nach dem ersten Schritt wert, in beiden Fällen?', 'Work backwards: what is the call worth after the first step, in both cases?'),
        L(T`In jedem Schritt ist \(q = \dfrac{1 - ${tex(I3.d)}}{${tex(I3.u)} - ${tex(I3.d)}} = \tfrac12\) – die ${pct(I3.real, 0)} spielen keine Rolle.`, T`In each step \(q = \dfrac{1 - ${tex(I3.d)}}{${tex(I3.u)} - ${tex(I3.d)}} = \tfrac12\) – the ${pct(I3.real, 0)} plays no part.`),
        L(`Nach einem Anstieg (${eur(I3_SU)}) endet die Aktie bei ${eur(I3_PRICES[0])} oder ${eur(I3_PRICES[1])}; der Call zahlt ${eur(I3_PAY[0])} oder 0 €.`, `After a rise (${eur(I3_SU)}) the share ends at ${eur(I3_PRICES[0])} or ${eur(I3_PRICES[1])}; the call pays ${eur(I3_PAY[0])} or €0.`)
      ],
      steps: [
        L(T`\(q = \dfrac{R - d}{u - d} = \tfrac12\) in jedem Schritt; die echte Wahrscheinlichkeit geht nicht ein.`, T`\(q = \dfrac{R - d}{u - d} = \tfrac12\) in each step; the real probability does not enter.`),
        L(`Endkurse ${eur(I3_PRICES[0])}, ${eur(I3_PRICES[1])}, ${eur(I3_PRICES[2])}; Auszahlungen ${eur(I3_PAY[0])}, 0 €, 0 €.`, `Final prices ${eur(I3_PRICES[0])}, ${eur(I3_PRICES[1])}, ${eur(I3_PRICES[2])}; payoffs ${eur(I3_PAY[0])}, €0, €0.`),
        L(`Rückwärts: nach einem Anstieg ${eur2(I3_UP)}, nach einem Rückgang 0 €; heute ${eur2(I3_ANS)}.`, `Backwards: ${eur2(I3_UP)} after a rise, €0 after a fall; ${eur2(I3_ANS)} today.`),
        L(T`Hedge heute: \(\Delta = \dfrac{${tex(I3_UP, 2)} - 0}{${I3_SU} - ${I3_SD}} = ${tex(I3_D0, 3)}\) Aktien je Call; nach einem Anstieg \(${I3_PAY[0]}/${I3_PRICES[0] - I3_PRICES[1]} \approx ${tex(I3_DU, 2)}\), nach einem Rückgang 0.`,
          T`Hedge today: \(\Delta = \dfrac{${tex(I3_UP, 2)} - 0}{${I3_SU} - ${I3_SD}} = ${tex(I3_D0, 3)}\) shares per call; after a rise \(${I3_PAY[0]}/${I3_PRICES[0] - I3_PRICES[1]} \approx ${tex(I3_DU, 2)}\), after a fall 0.`)
      ],
      solution: L(T`<p>Ohne Zins ist \(R = 1\), also in jedem Schritt \(q = \dfrac{1 - ${tex(I3.d)}}{${tex(I3.u)} - ${tex(I3.d)}} = \tfrac12\). Die ${pct(I3.real, 0)} des Analysten spielen keine Rolle: Der Preis folgt aus dem Nachbau.</p><p>Endkurse: ${eur(I3_PRICES[0])}, ${eur(I3_PRICES[1])} und ${eur(I3_PRICES[2])}; der Call zahlt ${eur(I3_PAY[0])}, 0 € und 0 €. Rückwärts: Nach einem Anstieg ist er \(\tfrac12 \cdot ${I3_PAY[0]} + \tfrac12 \cdot 0 = ${tex(I3_UP, 2)}\) € wert, nach einem Rückgang 0 €. Heute: \(\tfrac12 \cdot ${tex(I3_UP, 2)} + \tfrac12 \cdot 0 = ${tex(I3_ANS, 2)}\) €.</p><p>Absicherung eines verkauften Calls: heute \(\Delta = \dfrac{${tex(I3_UP, 2)} - 0}{${I3_SU} - ${I3_SD}} = ${tex(I3_D0, 3)}\) Aktien je Call. Nach einem Anstieg steigt \(\Delta\) auf \(${I3_PAY[0]}/${I3_PRICES[0] - I3_PRICES[1]} \approx ${tex(I3_DU, 2)}\) – du kaufst nach –, nach einem Rückgang fällt es auf 0, und du verkaufst alle Aktien.</p>`,
        T`<p>Without interest \(R = 1\), so in each step \(q = \dfrac{1 - ${tex(I3.d)}}{${tex(I3.u)} - ${tex(I3.d)}} = \tfrac12\). The analyst’s ${pct(I3.real, 0)} plays no part: the price follows from replication.</p><p>Final prices: ${eur(I3_PRICES[0])}, ${eur(I3_PRICES[1])} and ${eur(I3_PRICES[2])}; the call pays ${eur(I3_PAY[0])}, €0 and €0. Backwards: after a rise it is worth \(\tfrac12 \cdot ${I3_PAY[0]} + \tfrac12 \cdot 0 = ${tex(I3_UP, 2)}\) euros, after a fall €0. Today: \(\tfrac12 \cdot ${tex(I3_UP, 2)} + \tfrac12 \cdot 0 = ${tex(I3_ANS, 2)}\) euros.</p><p>Hedging a sold call: today \(\Delta = \dfrac{${tex(I3_UP, 2)} - 0}{${I3_SU} - ${I3_SD}} = ${tex(I3_D0, 3)}\) shares per call. After a rise \(\Delta\) climbs to \(${I3_PAY[0]}/${I3_PRICES[0] - I3_PRICES[1]} \approx ${tex(I3_DU, 2)}\) – you buy more –, after a fall it drops to 0 and you sell all the shares.</p>`),
      followUps: [
        {
          q: L('Warum ändert sich der Hedge nach dem ersten Schritt so stark?', 'Why does the hedge change so much after the first step?'),
          a: L(T`\(\Delta\) hängt vom Kurs ab: Nach einem Anstieg auf ${eur(I3_SU)} schwankt der Call im letzten Schritt um ${eur(I3_PAY[0])}, die Aktie um ${eur(I3_PRICES[0] - I3_PRICES[1])} – er bewegt sich fast wie die Aktie (\(\Delta \approx ${tex(I3_DU, 2)}\)). Nach einem Rückgang ist er sicher wertlos (\(\Delta = 0\)). Wer den Call verkauft hat, kauft nach Anstiegen nach und verkauft nach Rückgängen – das ist Gamma.`,
            T`\(\Delta\) depends on the price: after a rise to ${eur(I3_SU)} the call swings by ${eur(I3_PAY[0])} in the last step and the share by ${eur(I3_PRICES[0] - I3_PRICES[1])} – it moves almost like the share (\(\Delta \approx ${tex(I3_DU, 2)}\)). After a fall it is certainly worthless (\(\Delta = 0\)). Whoever sold the call buys after rises and sells after falls – that is gamma.`)
        },
        {
          q: L(`Was kostet der Put mit Ausübungspreis ${eur(I3.K)}?`, `What does the put with a strike of ${eur(I3.K)} cost?`),
          a: L(T`Auszahlungen ${eur(I3_PUTPAY[0])}, ${eur(I3_PUTPAY[1])} und ${eur(I3_PUTPAY[2])} mit den Gewichten \(\tfrac14, \tfrac12, \tfrac14\): \(\tfrac12 \cdot ${I3_PUTPAY[1]} + \tfrac14 \cdot ${I3_PUTPAY[2]} = ${tex(I3_PUT, 2)}\) € – genau wie der Call, wie es die Parität mit Zins 0 und \(S = K\) verlangt.`,
            T`Payoffs ${eur(I3_PUTPAY[0])}, ${eur(I3_PUTPAY[1])} and ${eur(I3_PUTPAY[2])} with weights \(\tfrac14, \tfrac12, \tfrac14\): \(\tfrac12 \cdot ${I3_PUTPAY[1]} + \tfrac14 \cdot ${I3_PUTPAY[2]} = ${tex(I3_PUT, 2)}\) euros – just like the call, as parity with zero interest and \(S = K\) requires.`)
        },
        {
          q: L(T`Und wenn Geld je Schritt um 2 % wächst (\(R = ${tex(I3.R2)}\))?`, T`And if money grows by 2% per step (\(R = ${tex(I3.R2)}\))?`),
          a: L(T`Dann ist \(q = \dfrac{${tex(I3.R2)} - ${tex(I3.d)}}{${tex(I3.u - I3.d)}} = ${tex(I3_QR)}\), und der Call ist \(${tex(I3_QR)}^2 \cdot ${I3_PAY[0]} / ${tex(I3.R2)}^2 \approx ${tex(I3_RATE, 2)}\) € wert: Nur der Pfad „zweimal hoch“ zahlt etwas.`,
            T`Then \(q = \dfrac{${tex(I3.R2)} - ${tex(I3.d)}}{${tex(I3.u - I3.d)}} = ${tex(I3_QR)}\), and the call is worth \(${tex(I3_QR)}^2 \cdot ${I3_PAY[0]} / ${tex(I3.R2)}^2 \approx ${tex(I3_RATE, 2)}\) euros: only the path “up twice” pays anything.`)
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
