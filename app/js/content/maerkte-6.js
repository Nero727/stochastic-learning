/* Statistik und Märkte, Level 6: Geometrische Brownsche Bewegung. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'maerkte';

  // Counts and other whole-number answers are exact.
  const COUNT = { abs: 0.01, rel: 0 };
  const round6 = (x) => Math.round(x * 1e6) / 1e6;
  const round4 = (x) => Math.round(x * 1e4) / 1e4;
  const sq = (x) => x * x;

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => m && Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-12
      && mistakes.findIndex((o) => o && Math.abs(o.value - m.value) < 1e-12) === i);
  }

  // Returns, drifts, volatilities and their standard errors are decimals, and "5 %" is read as 0.05;
  // a bare 5 for 5 % gets this message (as in Märkte 4). Such answers set percentHint: false.
  const pctSlip = (answer) => ({
    value: answer * 100,
    message: L('Gib Renditen, Driften und Volatilitäten als Dezimalzahl oder mit Prozentzeichen ein, etwa 0,05 oder 5 %.',
      'Enter returns, drifts and volatilities as a decimal or with a percent sign, e.g. 0.05 or 5%.')
  });

  // Standard normal distribution function: Marsaglia's series, accurate to about 1e-15 for |x| < 8.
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
  // Φ as the learner is given it: four decimals.
  const PHI4 = (z) => round4(Phi(z));

  // Draws parameters until they are well conditioned (or takes the fallback).
  function until(make, ok, fallback) {
    for (let i = 0; i < 60; i += 1) {
      const p = make();
      if (ok(p)) return p;
    }
    return fallback;
  }

  // Money in text: whole euros without decimals, otherwise with cents; the sign follows the language.
  const money = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? num(x, 0) : SL.fmt.fixed(x, 2));
  const eur = (x) => L(money(x) + ' €', '€' + money(x));
  // TeX for "+ x" or "- |x|" after a previous term, and a number in brackets if negative.
  const plus = (x, d) => (x < 0 ? ' - ' : ' + ') + tex(Math.abs(x), d);
  const br = (x, d) => (x < 0 ? '(' + tex(x, d) + ')' : tex(x, d));

  // ---------- Shared widget helpers ----------

  const THIN = 'stroke-width:1.2;stroke-opacity:0.6';

  // A chart container that is already attached, because SL.Chart measures its width.
  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  function simButtons(items) {
    return h('div', { class: 'sim-buttons' }, items.map(([label, fn, primary]) => SL.ui.button(label, fn, primary ? 'btn-primary' : '')));
  }

  // Draws a line and gives it its own style (thin, dashed, …).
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

  function normals(rng, rows, cols) {
    const out = [];
    for (let i = 0; i < rows; i += 1) {
      const row = new Array(cols);
      for (let k = 0; k < cols; k += 1) row[k] = rng.normal();
      out.push(row);
    }
    return out;
  }

  const TIME_Y = L('Zeit t (Jahre)', 'time t (years)');
  const PRICE = L('Kurs (€)', 'price (€)');
  // Ticks at quarters of a year need two decimals (0,25 rather than 0,3).
  const QUARTER = (v) => num(v, 2);

  // ---------- Widgets ----------

  // Lesson 1: 20 additive and 20 percentage paths from €10 on the same random numbers; how many fall below 0?
  const ADD = { n: 20, steps: 200, s0: 10, sig: 0.8 };
  // Probability that the additive model (σ·S₀ = €8 per √year) touches 0 within a year: reflection principle.
  const ADD_HIT = 2 * Phi(-ADD.s0 / (ADD.sig * ADD.s0));

  function additiveVsPercent(el, api) {
    const dt = 1 / ADD.steps;
    const kick = ADD.sig * Math.sqrt(dt);
    let clicks = 0;
    let finished = false;
    let below = 0;
    let shown = 0;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      simButtons([[L('Neue Pfade', 'New paths'), () => { clicks += 1; render(); }, true]]),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('additiv: Rauschen immer 8 € pro √Jahr', 'additive: noise always €8 per √year') },
        { cls: 'c-theory', label: L('prozentual: σ = 0,8 des aktuellen Kurses', 'percentage: σ = 0.8 of the current price') },
        { cls: 'c-bad', label: L('0 €', '€0') }
      ]),
      readout, goal);

    function render() {
      const Z = normals(api.rng, ADD.n, ADD.steps);
      clear(box);
      const c = SL.Chart(box, { x: [0, 1], y: [-20, 40], height: 230, xLabel: TIME_Y, yLabel: PRICE, xTicks: [0, 0.25, 0.5, 0.75, 1], xFormat: QUARTER, yTicks: [-20, -10, 0, 10, 20, 30, 40] });
      let addBelow = 0;
      let gbmMin = Infinity;
      for (let i = 0; i < ADD.n; i += 1) {
        let x = ADD.s0;
        let s = ADD.s0;
        let hit = false;
        const pa = [[0, x]];
        const pg = [[0, s]];
        for (let k = 0; k < ADD.steps; k += 1) {
          // kick = σ√Δt: the additive path moves by σ·S₀·√Δt·Z (always €8 per √year), the GBM by σ·S·√Δt·Z.
          x += ADD.s0 * kick * Z[i][k];
          s *= Math.exp(-0.5 * ADD.sig * ADD.sig * dt + kick * Z[i][k]);
          if (x < 0) hit = true;
          gbmMin = Math.min(gbmMin, s);
          pa.push([(k + 1) * dt, x]);
          pg.push([(k + 1) * dt, s]);
        }
        if (hit) addBelow += 1;
        styled(c, pa, 'c-emp', THIN);
        styled(c, pg, 'c-theory', THIN);
      }
      c.hline(0, { cls: 'c-bad' });
      if (clicks > 0) {
        below += addBelow;
        shown += ADD.n;
      }
      readout.textContent = L('Diese Runde: additiv ' + addBelow + ' von 20 Pfaden zeitweise unter 0 €; prozentual 0 von 20 (kleinster Wert ' + SL.fmt.fixed(gbmMin, 2) + ' €).',
        'This round: additive ' + addBelow + ' of 20 paths below €0 at some point; percentage 0 of 20 (smallest value €' + SL.fmt.fixed(gbmMin, 2) + ').') +
        (shown ? L(' Bisher insgesamt: ' + below + ' von ' + shown + ' additiven Pfaden.', ' So far in total: ' + below + ' of ' + shown + ' additive paths.') : '');
      if (clicks >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goal.textContent = finished
        ? L('Gut. Zieh ruhig weiter – oder weiter zur Frage.', 'Good. Keep drawing – or go on to the question.')
        : L('Zieh mindestens dreimal neue Pfade (' + clicks + '/3).', 'Draw new paths at least three times (' + clicks + '/3).');
    }
    render();
  }

  // Lesson 2: one Brownian path, three curves: the SDE step by step on a fine grid, the formula with −σ²/2, the formula without.
  const ITO = { s0: 100, mu: 0.05, T: 4, steps: 2000 };

  function itoCheck(el, api) {
    const dt = ITO.T / ITO.steps;
    let sigma = 0.5;
    let actions = 0;
    let finished = false;
    let dW = [];
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sSig = SL.ui.slider({ label: L('Volatilität σ', 'volatility σ'), min: 0.1, max: 0.8, step: 0.1, value: sigma, format: (v) => num(v, 1), onInput: (v) => { sigma = Math.round(v * 10) / 10; touch(); } });
    const fresh = () => { dW = []; for (let k = 0; k < ITO.steps; k += 1) dW.push(Math.sqrt(dt) * api.rng.normal()); };
    el.append(
      simButtons([[L('Neuer Pfad', 'New path'), () => { fresh(); touch(); }, true]]),
      h('div', { class: 'controls' }, sSig.el),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('SDE Schritt für Schritt (2000 Schritte)', 'SDE step by step (2000 steps)') },
        { cls: 'c-theory', label: 'S₀·exp((μ − σ²/2)t + σW)' },
        { cls: 'c-alt', label: L('S₀·exp(μt + σW), gestrichelt', 'S₀·exp(μt + σW), dashed') }
      ]),
      readout, goal);

    function touch() {
      actions += 1;
      render();
    }

    function render() {
      const every = 10;
      const euler = [[0, ITO.s0]];
      const ito = [[0, ITO.s0]];
      const naive = [[0, ITO.s0]];
      let s = ITO.s0;
      let w = 0;
      let top = ITO.s0;
      for (let k = 0; k < ITO.steps; k += 1) {
        s *= 1 + ITO.mu * dt + sigma * dW[k];
        w += dW[k];
        if ((k + 1) % every === 0) {
          const t = (k + 1) * dt;
          const a = ITO.s0 * Math.exp((ITO.mu - 0.5 * sigma * sigma) * t + sigma * w);
          const b = ITO.s0 * Math.exp(ITO.mu * t + sigma * w);
          euler.push([t, s]);
          ito.push([t, a]);
          naive.push([t, b]);
          top = Math.max(top, s, a, b);
        }
      }
      clear(box);
      const c = SL.Chart(box, { x: [0, ITO.T], y: [0, niceTop(top * 1.05)], height: 230, xLabel: TIME_Y, yLabel: PRICE, xTicks: [0, 1, 2, 3, 4] });
      styled(c, euler, 'c-emp', 'stroke-width:4;stroke-opacity:0.45');
      styled(c, ito, 'c-theory', 'stroke-width:1.6');
      styled(c, naive, 'c-alt', 'stroke-width:1.6', '6 5');
      const last = ito.length - 1;
      const euros = (x) => SL.fmt.fixed(x, 2);
      readout.textContent = L('Bei t = 4: Schritt für Schritt ' + euros(euler[last][1]) + ' €; mit −σ²/2 ' + euros(ito[last][1]) + ' €; ohne ' + euros(naive[last][1]) + ' € (Faktor e^(σ²·4/2) = ' + num(Math.exp(2 * sigma * sigma), 2) + ').',
        'At t = 4: step by step €' + euros(euler[last][1]) + '; with −σ²/2 €' + euros(ito[last][1]) + '; without €' + euros(naive[last][1]) + ' (factor e^(σ²·4/2) = ' + num(Math.exp(2 * sigma * sigma), 2) + ').');
      if (actions >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goal.textContent = finished
        ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
        : L('Zieh neue Pfade und verändere σ (' + Math.min(actions, 3) + '/3).', 'Draw new paths and change σ (' + Math.min(actions, 3) + '/3).');
    }
    fresh();
    render();
  }

  // Lesson 3: 4000 prices S_t from €100 with μ = 0, as a histogram with the mean and the median.
  const HIST = { s0: 100, n: 4000, hi: 300, bins: 30 };

  function lognormalHist(el, api) {
    let sigma = 0.5;
    let t = 4;
    let actions = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sSig = SL.ui.slider({ label: L('Volatilität σ', 'volatility σ'), min: 0.1, max: 0.8, step: 0.1, value: sigma, format: (v) => num(v, 1), onInput: (v) => { sigma = Math.round(v * 10) / 10; touch(); } });
    const sT = SL.ui.slider({ label: L('Zeit t (Jahre)', 'time t (years)'), min: 1, max: 5, step: 1, value: t, format: (v) => num(v, 0), onInput: (v) => { t = Math.round(v); touch(); } });
    el.append(
      simButtons([[L('Neue Stichprobe', 'New sample'), () => touch(), true]]),
      h('div', { class: 'controls' }, sSig.el, sT.el),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Anteil der Kurse je 10 €', 'fraction of prices per €10') },
        { cls: 'c-alt', label: L('Mittelwert 100 €', 'mean €100') },
        { cls: 'c-theory', label: L('Median', 'median') }
      ]),
      readout, goal);

    function touch() {
      actions += 1;
      render();
    }

    function render() {
      const sd = sigma * Math.sqrt(t);
      const xs = [];
      for (let i = 0; i < HIST.n; i += 1) xs.push(HIST.s0 * Math.exp(-0.5 * sd * sd + sd * api.rng.normal()));
      const hist = S.histogram(xs, 0, HIST.hi, HIST.bins);
      const shares = hist.counts.map((k) => k / HIST.n);
      const median = HIST.s0 * Math.exp(-0.5 * sd * sd);
      clear(box);
      const c = SL.Chart(box, { x: [0, HIST.hi], y: [0, niceTop(Math.max(...shares) * 1.1)], height: 210, xLabel: L('Kurs nach t Jahren (€)', 'price after t years (€)'), xTicks: [0, 50, 100, 150, 200, 250, 300], yFormat: (v) => pct(v, 0) });
      c.hist(hist.edges, shares, { cls: 'c-emp' });
      c.vline(HIST.s0, { cls: 'c-alt' });
      c.vline(median, { cls: 'c-theory' });
      const above = xs.filter((x) => x > HIST.s0).length / HIST.n;
      readout.textContent = L('σ = ' + num(sigma, 1) + '; t = ' + t + ': Median ' + num(median, 1) + ' €; Mittel der Stichprobe ' + num(S.mean(xs), 1) + ' €; Anteil über 100 €: ' + pct(above, 1) + ' (Theorie Φ(−σ√t/2) = ' + pct(Phi(-sd / 2), 1) + '); über 300 € (nicht gezeigt): ' + pct(hist.outside / HIST.n, 1) + '.',
        'σ = ' + num(sigma, 1) + '; t = ' + t + ': median €' + num(median, 1) + '; sample mean €' + num(S.mean(xs), 1) + '; fraction above €100: ' + pct(above, 1) + ' (theory Φ(−σ√t/2) = ' + pct(Phi(-sd / 2), 1) + '); above €300 (not shown): ' + pct(hist.outside / HIST.n, 1) + '.');
      if (actions >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goal.textContent = finished
        ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
        : L('Verändere σ und t oder zieh eine neue Stichprobe (' + Math.min(actions, 3) + '/3).', 'Change σ and t or draw a new sample (' + Math.min(actions, 3) + '/3).');
    }
    render();
  }

  // Lesson 4: ten paths with σ = 1; Euler–Maruyama on a chosen grid against the exact step, both driven by the same Brownian path.
  const EVX = { n: 10, fine: 256, s0: 100, mu: 0, sig: 1, grids: [4, 16, 64, 256] };

  function eulerVsExact(el, api) {
    let grid = 4;
    let actions = 0;
    let finished = false;
    let dW = [];
    const dtFine = 1 / EVX.fine;
    const fresh = () => { dW = normals(api.rng, EVX.n, EVX.fine).map((row) => row.map((z) => Math.sqrt(dtFine) * z)); };
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({
      label: L('Schrittweite Δt', 'step size Δt'),
      options: EVX.grids.map((g) => ({ value: g, label: '1/' + g })),
      value: grid,
      onChange: (v) => { grid = v; touch(); }
    });
    el.append(
      simButtons([[L('Neue Zufallszahlen', 'New random numbers'), () => { fresh(); touch(); }, true]]),
      seg.el, box,
      SL.ui.legend([
        { cls: 'c-theory', label: L('exakt (Punkte: auf dem gewählten Gitter)', 'exact (dots: on the chosen grid)') },
        { cls: 'c-emp', label: L('Euler–Maruyama auf dem gewählten Gitter', 'Euler–Maruyama on the chosen grid') },
        { cls: 'c-bad', label: L('0 €', '€0') }
      ]),
      readout, goal);

    function touch() {
      actions += 1;
      render();
    }

    function render() {
      const per = EVX.fine / grid;
      const dt = 1 / grid;
      clear(box);
      const c = SL.Chart(box, { x: [0, 1], y: [-50, 350], height: 240, xLabel: TIME_Y, yLabel: PRICE, xTicks: [0, 0.25, 0.5, 0.75, 1], xFormat: QUARTER, yTicks: [-50, 0, 50, 100, 150, 200, 250, 300, 350] });
      let negative = 0;
      let devSum = 0;
      for (let i = 0; i < EVX.n; i += 1) {
        const exactFine = [[0, EVX.s0]];
        let w = 0;
        const wAt = [0];
        for (let k = 0; k < EVX.fine; k += 1) {
          w += dW[i][k];
          wAt.push(w);
          exactFine.push([(k + 1) * dtFine, EVX.s0 * Math.exp((EVX.mu - 0.5 * EVX.sig * EVX.sig) * (k + 1) * dtFine + EVX.sig * w)]);
        }
        const exactDots = [];
        const euler = [[0, EVX.s0]];
        let s = EVX.s0;
        let neg = false;
        for (let j = 0; j < grid; j += 1) {
          const inc = wAt[(j + 1) * per] - wAt[j * per];
          s *= 1 + EVX.mu * dt + EVX.sig * inc;
          if (s < 0) neg = true;
          euler.push([(j + 1) * dt, s]);
          exactDots.push([(j + 1) * dt, EVX.s0 * Math.exp((EVX.mu - 0.5 * EVX.sig * EVX.sig) * (j + 1) * dt + EVX.sig * wAt[(j + 1) * per])]);
        }
        if (neg) negative += 1;
        const end = exactDots[exactDots.length - 1][1];
        devSum += Math.abs(s - end) / end;
        styled(c, exactFine, 'c-theory', THIN);
        styled(c, euler, 'c-emp', 'stroke-width:1.8');
        if (grid <= 16) {
          c.dots(exactDots, { cls: 'c-theory', r: 3.5 });
          c.dots(euler.slice(1), { cls: 'c-emp', r: 2.5 });
        }
      }
      c.hline(0, { cls: 'c-bad' });
      readout.textContent = L('Δt = 1/' + grid + ': Euler-Pfade zeitweise unter 0 €: ' + negative + ' von ' + EVX.n + '; mittlere Abweichung am Ende ' + pct(devSum / EVX.n, 1) + '. Exakter Schritt: nie unter 0, an den Gitterpunkten dieselben Werte wie auf dem feinsten Gitter.',
        'Δt = 1/' + grid + ': Euler paths below €0 at some point: ' + negative + ' of ' + EVX.n + '; mean deviation at the end ' + pct(devSum / EVX.n, 1) + '. Exact step: never below 0, and at the grid points the same values as on the finest grid.');
      if (actions >= 3 && !finished) {
        finished = true;
        api.done();
      }
      goal.textContent = finished
        ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
        : L('Wähle verschiedene Δt und zieh neue Zufallszahlen (' + Math.min(actions, 3) + '/3).', 'Choose different Δt and draw new random numbers (' + Math.min(actions, 3) + '/3).');
    }
    fresh();
    render();
  }

  // Lesson 5: 200 simulated years, prices read n times a year; spread of σ̂ and of ν̂ for n = 12, 52, 250, 2000.
  const EST = { years: 200, sig: 0.2, nu: 0.08, ns: [12, 52, 250, 2000] };

  // σ̂ and ν̂ of one year read n times: σ̂ = sample standard deviation of the log returns divided by √Δt, ν̂ = their sum (T = 1).
  function estimateYear(rng, n) {
    const dt = 1 / n;
    const rs = new Array(n);
    for (let i = 0; i < n; i += 1) rs[i] = EST.nu * dt + EST.sig * Math.sqrt(dt) * rng.normal();
    return { sig: S.sd(rs) / Math.sqrt(dt), nu: S.sum(rs) };
  }

  function estimatesByFrequency(el, api) {
    let idx = 0;
    let finished = false;
    const seen = {};
    const boxSig = h('div', { class: 'chart-wrap' });
    const boxNu = h('div', { class: 'chart-wrap' });
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    const finer = SL.ui.button(L('Feiner messen', 'Measure more finely'), () => {
      if (idx < EST.ns.length - 1) idx += 1;
      render();
    }, 'btn-primary');
    el.append(
      h('div', { class: 'sim-buttons' }, finer, SL.ui.button(L('Neu ziehen', 'Draw again'), () => render(), '')),
      h('p', { class: 'small' }, L('Schätzungen von σ (wahr: 0,2)', 'Estimates of σ (true: 0.2)')), boxSig,
      h('p', { class: 'small' }, L('Schätzungen von ν (wahr: 0,08)', 'Estimates of ν (true: 0.08)')), boxNu,
      tableBox, goal);

    function render() {
      const n = EST.ns[idx];
      const sigs = [];
      const nus = [];
      for (let y = 0; y < EST.years; y += 1) {
        const e = estimateYear(api.rng, n);
        sigs.push(e.sig);
        nus.push(e.nu);
      }
      seen[n] = { sig: S.sd(sigs), nu: S.sd(nus) };
      const hs = S.histogram(sigs, 0.05, 0.35, 30);
      const hn = S.histogram(nus, -0.6, 0.8, 28);
      clear(boxSig);
      clear(boxNu);
      // The σ̂ histogram gets taller as it narrows (at n = 2000 two bins hold almost everything), so its axis follows the tallest bar.
      const sigShares = hs.counts.map((k) => k / EST.years);
      const sigTop = Math.min(1, Math.max(0.5, niceTop(Math.max(...sigShares) * 1.05)));
      const cs = SL.Chart(boxSig, { x: [0.05, 0.35], y: [0, sigTop], height: 130, xTicks: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35], yTicks: [0, sigTop / 2, sigTop], yFormat: (v) => pct(v, 0) });
      cs.hist(hs.edges, sigShares, { cls: 'c-emp' });
      cs.vline(EST.sig, { cls: 'c-theory' });
      const cn = SL.Chart(boxNu, { x: [-0.6, 0.8], y: [0, 0.5], height: 130, xTicks: [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8], yTicks: [0, 0.25, 0.5], yFormat: (v) => pct(v, 0) });
      cn.hist(hn.edges, hn.counts.map((k) => k / EST.years), { cls: 'c-alt' });
      cn.vline(EST.nu, { cls: 'c-theory' });
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(
        [L('Messungen pro Jahr n', 'readings per year n'), L('Streuung der Schätzungen von σ (Theorie σ/√(2n))', 'spread of the estimates of σ (theory σ/√(2n))'), L('Streuung der Schätzungen von ν (Theorie σ)', 'spread of the estimates of ν (theory σ)')],
        EST.ns.filter((k) => seen[k]).map((k) => [String(k), num(seen[k].sig, 3) + ' (' + num(EST.sig / Math.sqrt(2 * k), 3) + ')', num(seen[k].nu, 3) + ' (' + num(EST.sig, 1) + ')'])));
      if (idx === EST.ns.length - 1) {
        finer.disabled = true;
        if (!finished) {
          finished = true;
          api.done();
        }
      }
      goal.textContent = finished
        ? L('Alle vier Messfrequenzen gesehen. Zieh ruhig neu – oder weiter zur Frage.', 'All four sampling frequencies seen. Draw again if you like – or go on to the question.')
        : L('Jetzt: n = ' + n + '. Klicke „Feiner messen“ bis n = 2000.', 'Now: n = ' + n + '. Click “Measure more finely” up to n = 2000.');
    }
    render();
  }

  // =====================================================================
  // Lesson 1: Percentage moves
  // =====================================================================

  // A €500 share moving €10 a day is split 1:100.
  const SPLIT = { price: 500, move: 10, ratio: 100 };
  // The additive model: daily change N(0, 10²) euros for a €5 share; a fall below 0 needs Z < −0.5.
  const DAY_DOWN = Phi(-(SPLIT.price / SPLIT.ratio) / SPLIT.move);
  const RET = { from: 40, to: 41 };
  const RET_R = (RET.to - RET.from) / RET.from;
  const DIFF = { s: 80, mu: 0.06, sig: 0.25 };
  const DIFF_SIG = round6(DIFF.sig * DIFF.s);
  const DIFF_MU = round6(DIFF.mu * DIFF.s);
  const FALL = { s: 40, keep: 0.9, n: 10 };
  const FALL_ANS = FALL.s * Math.pow(FALL.keep, FALL.n);
  const FALL_50 = FALL.s * Math.pow(FALL.keep, 50);
  const INV = { q: 200, s: 5, v: 0.02 };
  const INV_SD = round6(INV.q * INV.s * INV.v);
  const NH1A = { s: 120, v: 0.015 };
  const NH1A_ANS = round6(NH1A.s * NH1A.v);
  const NH1B = { s: 50, keep: 0.8, n: 5 };
  const NH1B_ANS = NH1B.s * Math.pow(NH1B.keep, NH1B.n);

  SL.registerCardLesson({
    id: 'm6-prozent',
    area: AREA,
    level: 6,
    order: 1,
    title: L('Prozentuale Schwankungen', 'Percentage moves'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Aktie kostet 500 € und bewegt sich an einem typischen Tag um etwa 10 € (eine Standardabweichung). Das Unternehmen teilt jede Aktie in 100 neue Aktien zu je 5 € auf – ein Aktiensplit. Um wie viel bewegt sich eine neue Aktie an einem typischen Tag?</p>',
          '<p>A share costs €500 and moves by about €10 on a typical day (one standard deviation). The company splits every share into 100 new shares of €5 each – a stock split. By how much does one new share move on a typical day?</p>'),
        options: [
          { value: 'ten', label: L('Um etwa 10 €', 'By about €10'), why: L('Dann bewegten sich die 100 neuen Aktien zusammen um etwa 1000 € – doppelt so viel, wie die alte Aktie überhaupt wert war. Das Unternehmen ist aber dasselbe.', 'Then the 100 new shares together would move by about €1000 – twice what the old share was worth in the first place. But the company is the same.') },
          { value: 'one', label: L('Um etwa 1 €', 'By about €1'), why: L('Dann bewegten sich die 100 neuen Aktien zusammen um etwa 100 € statt um 10 €.', 'Then the 100 new shares together would move by about €100 instead of €10.') },
          { value: 'tenth', label: L('Um etwa 10 Cent', 'By about 10 cents'), why: L('Gut gedacht: 100 neue Aktien zusammen sind eine alte.', 'Well reasoned: 100 new shares together are one old share.') }
        ],
        explain: L('<p>100 neue Aktien zusammen entsprechen genau einer alten und bewegen sich zusammen um etwa 10 €, eine einzelne also um etwa 10 Cent. In Prozent ändert sich nichts: 10 € von 500 € sind 2 %, 10 Cent von 5 € auch. Kurse schwanken in Prozent ihres Niveaus.</p>',
          '<p>100 new shares together are exactly one old share and move together by about €10, so a single one moves by about 10 cents. In per cent nothing changes: €10 of €500 is 2%, and so are 10 cents of €5. Prices move in per cent of their level.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein einfaches Modell wie in Prozesse 8: Der Kurs ändert sich jeden Tag um eine normalverteilte Zahl mit Mittelwert 0 und Standardabweichung 10 € – egal, wo er gerade steht. Was geht schief, wenn eine Aktie in diesem Modell bei 5 € steht?</p>',
          '<p>A simple model as in Processes 8: every day the price changes by a normally distributed amount with mean 0 and standard deviation €10 – wherever it stands. What goes wrong when a share stands at €5 in this model?</p>'),
        options: [
          { value: 'neg', label: L('Schon ein gewöhnlicher Tag kann sie unter 0 € drücken', 'Even an ordinary day can push it below €0') },
          { value: 'fine', label: L('Nichts – 10 € sind 10 €', 'Nothing – €10 is €10'), why: L('Für eine 5-€-Aktie sind 10 € eine Bewegung von 200 % – an einem einzigen Tag.', 'For a €5 share, €10 is a move of 200% – in a single day.') },
          { value: 'up', label: L('Sie kann nur noch steigen', 'It can only go up'), why: L('Das Modell hat keine Drift: Rauf und runter sind gleich wahrscheinlich.', 'The model has no drift: up and down are equally likely.') }
        ],
        answer: 'neg',
        explain: L(T`<p>Ein Rückgang um mehr als 5 € genügt, und das ist nur eine halbe Standardabweichung: \(P(Z < -${tex(0.5)}) \approx ${tex(DAY_DOWN, 2)}\), fast jeder dritte Tag. Ein negativer Aktienkurs ist aber unmöglich: Mehr als ihren Einsatz können Aktionäre nicht verlieren.</p>`,
          T`<p>A fall of more than €5 is enough, and that is only half a standard deviation: \(P(Z < -${tex(0.5)}) \approx ${tex(DAY_DOWN, 2)}\), almost every third day. But a negative share price is impossible: shareholders cannot lose more than they put in.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Kurs steigt von ${RET.from} € auf ${RET.to} €. Die <strong>Rendite</strong> ist die Änderung im Verhältnis zum alten Kurs: \(R = \Delta S/S\). Wie groß ist sie?</p>`,
          T`<p>A price rises from €${RET.from} to €${RET.to}. The <strong>return</strong> is the change relative to the old price: \(R = \Delta S/S\). How large is it?</p>`),
        answer: RET_R,
        answerText: L('0,025 = 2,5 %', '0.025 = 2.5%'),
        percentHint: false,
        hint: L('Änderung in Euro geteilt durch den alten Kurs.', 'Change in euros divided by the old price.'),
        mistakes: distinct(RET_R, [
          { value: RET.to - RET.from, message: L('Das ist die Änderung in Euro. Teile sie noch durch den alten Kurs.', 'That is the change in euros. Now divide it by the old price.') },
          { value: (RET.to - RET.from) / RET.to, message: L('Geteilt wird durch den alten Kurs 40 €, nicht durch den neuen.', 'Divide by the old price €40, not by the new one.') },
          pctSlip(RET_R)
        ]),
        explain: L(T`<p>\(R = (${RET.to} - ${RET.from})/${RET.from} = ${tex(RET_R)} = 2{,}5\,\%\). Dieselben 2,5 % wären bei einer 500-€-Aktie 12,50 €.</p>`,
          T`<p>\(R = (${RET.to} - ${RET.from})/${RET.from} = ${tex(RET_R)} = 2.5\%\). The same 2.5% would be €12.50 for a €500 share.</p>`)
      },
      {
        type: 'info',
        title: L('Geometrische Brownsche Bewegung', 'Geometric Brownian motion'),
        body: L(T`<p>Im Prozent-Modell ist die Rendite eines kurzen Zeitschritts näherungsweise normalverteilt: \(\Delta S/S \approx \mu\,\Delta t + \sigma\,\Delta W\). Mal \(S\) genommen wird daraus</p>\[dS_t = \mu S_t\,dt + \sigma S_t\,dW_t.\]<p>Diese SDE heißt <strong>geometrische Brownsche Bewegung</strong> (GBM). \(\mu\) ist die Drift der Rendite, \(\sigma\) ihre Volatilität. Läuft \(t\) in Jahren, hat die jährliche Drift \(\mu\) die Einheit \(1/\text{Jahr}\), die annualisierte Volatilität \(\sigma\) aber \(1/\sqrt{\text{Jahr}}\), denn \(\Delta W\) wächst mit \(\sqrt{\Delta t}\). Anders als in Prozesse 8 wachsen Drift \(\mu S\) und Diffusion \(\sigma S\) mit dem Kurs.</p>`,
          T`<p>In the percentage model, the return over a short time step is approximately normal: \(\Delta S/S \approx \mu\,\Delta t + \sigma\,\Delta W\). Multiplied by \(S\), this becomes</p>\[dS_t = \mu S_t\,dt + \sigma S_t\,dW_t.\]<p>This SDE is called <strong>geometric Brownian motion</strong> (GBM). \(\mu\) is the drift of the return, \(\sigma\) its volatility. If \(t\) runs in years, the annual drift \(\mu\) has the unit \(1/\text{year}\), but the annualised volatility \(\sigma\) has \(1/\sqrt{\text{year}}\), because \(\Delta W\) grows with \(\sqrt{\Delta t}\). Unlike in Processes 8, the drift \(\mu S\) and the diffusion \(\sigma S\) grow with the price.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Aktie mit \(\mu = ${tex(DIFF.mu)}\) und \(\sigma = ${tex(DIFF.sig)}\) (Zeit in Jahren) steht bei \(S = ${DIFF.s}\) €. Wie groß ist gerade der Faktor \(\sigma S\) vor \(dW\) in \(dS = \mu S\,dt + \sigma S\,dW\)?</p>`,
          T`<p>A share with \(\mu = ${tex(DIFF.mu)}\) and \(\sigma = ${tex(DIFF.sig)}\) (time in years) stands at \(S\) = €${DIFF.s}. What is the factor \(\sigma S\) in front of \(dW\) in \(dS = \mu S\,dt + \sigma S\,dW\) right now?</p>`),
        answer: DIFF_SIG,
        tol: COUNT,
        percentHint: false,
        unit: L('€ pro √Jahr', '€ per √year'),
        mistakes: [
          { value: DIFF.sig, message: L('σ allein ist die Volatilität der Rendite. Vor dW steht σ mal S.', 'σ alone is the volatility of the return. In front of dW stands σ times S.') },
          { value: DIFF_MU, message: L('Das ist die Drift μS, der Faktor vor dt.', 'That is the drift μS, the factor in front of dt.') },
          { value: DIFF.s / DIFF.sig, message: L('Multiplizieren, nicht teilen: σ · S.', 'Multiply, do not divide: σ · S.') }
        ],
        explain: L(T`<p>\(\sigma S = ${tex(DIFF.sig)} \cdot ${DIFF.s} = ${tex(DIFF_SIG)}\), die Drift ist \(\mu S = ${tex(DIFF_MU)}\) € pro Jahr. Fällt der Kurs auf ${DIFF.s / 2} €, halbieren sich beide: Das Rauschen in Euro schrumpft mit dem Kurs.</p>`,
          T`<p>\(\sigma S = ${tex(DIFF.sig)} \cdot ${DIFF.s} = ${tex(DIFF_SIG)}\), and the drift is \(\mu S = ${tex(DIFF_MU)}\) euros per year. If the price falls to €${DIFF.s / 2}, both halve: the noise in euros shrinks with the price.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Je 20 Pfade starten bei 10 € und laufen ein Jahr. Blau additiv: Das Rauschen ist immer so groß wie am Start, 8 € pro √Jahr. Orange prozentual: \(\sigma = ${tex(ADD.sig)}\), also 80 % des <em>aktuellen</em> Kurses pro √Jahr. Beide nutzen dieselben Zufallszahlen. Zieh mindestens dreimal neue Pfade.</p>`,
          T`<p>20 paths of each kind start at €10 and run for a year. Blue, additive: the noise always stays as large as at the start, €8 per √year. Orange, percentage: \(\sigma = ${tex(ADD.sig)}\), so 80% of the <em>current</em> price per √year. Both use the same random numbers. Draw new paths at least three times.</p>`),
        widget: additiveVsPercent,
        explain: L(`<p>Etwa jeder fünfte blaue Pfad fällt zeitweise unter 0 € (die Theorie sagt etwa ${pct(ADD_HIT, 0)}), kein oranger. Die orangen Pfade werden nahe 0 immer ruhiger.</p>`,
          `<p>About one blue path in five falls below €0 at some point (theory says about ${pct(ADD_HIT, 0)}), no orange one does. Near 0 the orange paths get calmer and calmer.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`In der Simulation starteten je 20 Pfade bei 10 €: additiv mit festem Rauschen von 8 € pro √Jahr, prozentual mit \(\sigma = ${tex(ADD.sig)}\).`,
          T`In the simulation, 20 paths of each kind started at €10: additive with a fixed noise of €8 per √year, percentage with \(\sigma = ${tex(ADD.sig)}\).`),
        body: L('<p>Wie viele der prozentualen (orangen) Pfade fielen unter 0 €?</p>', '<p>How many of the percentage (orange) paths fell below €0?</p>'),
        options: [
          { value: 'none', label: L('Keiner', 'None') },
          { value: 'same', label: L('Etwa so viele wie bei den additiven', 'About as many as of the additive ones'), why: L('Schau noch einmal hin: Die orangen Pfade kommen 0 höchstens nahe.', 'Look again: the orange paths come close to 0 at most, never below it.') },
          { value: 'few', label: L('Ein paar wenige', 'A few'), why: L('Nicht einmal einer – und das liegt nicht am Glück.', 'Not a single one – and that is not luck.') }
        ],
        answer: 'none',
        explain: L('<p>Keiner, und mit beliebig vielen Pfaden wäre es nicht anders. Warum, zeigen die nächsten Karten.</p>', '<p>None, and with any number of paths it would be no different. The next cards show why.</p>')
      },
      {
        type: 'number',
        body: L(`<p>Ein Kurs von ${FALL.s} € fällt zehn Tage hintereinander um je 10 %. Wo steht er danach?</p>`,
          `<p>A price of €${FALL.s} falls by 10% on each of ten days in a row. Where does it stand afterwards?</p>`),
        answer: FALL_ANS,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Du hast zehnmal 10 % vom Startkurs abgezogen, also je 4 €. Jeder Rückgang bezieht sich aber auf den aktuellen, schon kleineren Kurs.', 'You subtracted 10% of the starting price ten times, €4 each. But each fall applies to the current, already smaller price.') },
          { value: FALL.s * FALL.keep, message: L('Das ist der Kurs nach einem Tag. Es sind zehn.', 'That is the price after one day. There are ten.') }
        ],
        scaffold: {
          body: L('<p>Was passiert an einem einzelnen Tag mit dem Kurs?</p>', '<p>What happens to the price on a single day?</p>'),
          options: [
            { value: 'mult', label: L('Er wird mit 0,9 multipliziert', 'It is multiplied by 0.9') },
            { value: 'minus4', label: L('Es werden 4 € abgezogen', '€4 is subtracted') },
            { value: 'minus10', label: L('Es werden 10 € abgezogen', '€10 is subtracted') }
          ],
          answer: 'mult',
          explain: L('Minus 10 % des aktuellen Kurses heißt: mal 0,9.', 'Minus 10% of the current price means: times 0.9.')
        },
        explain: L(T`<p>\(${FALL.s} \cdot ${tex(FALL.keep)}^{${FALL.n}} \approx ${tex(FALL_ANS, 2)}\) €. Nach 50 solchen Tagen wären es \(${FALL.s} \cdot ${tex(FALL.keep)}^{50} \approx ${tex(FALL_50, 2)}\) € – winzig, aber nie 0 oder negativ.</p>`,
          T`<p>\(${FALL.s} \cdot ${tex(FALL.keep)}^{${FALL.n}} \approx ${tex(FALL_ANS, 2)}\) euros. After 50 such days it would be \(${FALL.s} \cdot ${tex(FALL.keep)}^{50} \approx ${tex(FALL_50, 2)}\) euros – tiny, but never 0 or negative.</p>`)
      },
      {
        type: 'choice',
        given: L(T`GBM: \(dS = \mu S\,dt + \sigma S\,dW\); in der Simulation war \(\sigma = ${tex(ADD.sig)}\).`, T`GBM: \(dS = \mu S\,dt + \sigma S\,dW\); in the simulation \(\sigma = ${tex(ADD.sig)}\).`),
        body: L('<p>Warum fällt ein Kurs, der einer GBM folgt, nie unter 0?</p>', '<p>Why does a price that follows a GBM never fall below 0?</p>'),
        options: [
          { value: 'shrink', label: L(T`Die Schwankung in Euro ist \(\sigma S\): Nahe 0 wird jede Bewegung winzig`, T`The fluctuation in euros is \(\sigma S\): near 0 every move becomes tiny`) },
          { value: 'drift', label: L('Weil die Drift μ positiv ist', 'Because the drift μ is positive'), why: L('Auch mit μ = 0 oder μ < 0 bleibt der Kurs positiv; μ verschiebt nur den Trend.', 'Even with μ = 0 or μ < 0 the price stays positive; μ only shifts the trend.') },
          { value: 'rare', label: L('Weil große Verluste sehr unwahrscheinlich sind', 'Because large losses are very unlikely'), why: L('Große prozentuale Verluste kommen vor. Aber selbst nach 99 % Verlust ist noch 1 % des Kurses übrig.', 'Large percentage losses do happen. But even after a 99% loss, 1% of the price is left.') }
        ],
        answer: 'shrink',
        explain: L(T`<p>Bei 10 € ist \(\sigma S = 8\) € pro √Jahr, bei 1 € nur noch 0,80 €, bei 1 Cent fast nichts: Die Schwankung schrumpft im selben Verhältnis wie der Kurs. Wie beim fortgesetzten Halbieren kommt der Kurs 0 beliebig nahe, erreicht sie aber nie. Das ist erst die Anschauung; die nächste Lektion zeigt es exakt: \(S_t\) ist eine e-Funktion.</p>`,
          T`<p>At €10, \(\sigma S\) is €8 per √year; at €1 only €0.80; at 1 cent almost nothing: the fluctuation shrinks in proportion to the price. As with halving again and again, the price can come arbitrarily close to 0 but never reaches it. That is the intuition; the next lesson shows it exactly: \(S_t\) is an exponential.</p>`)
      },
      {
        type: 'number',
        body: L(`<p>Als Market Maker hast du ${INV.q} Aktien zu je ${INV.s} € im Inventar. Die Tagesrendite hat eine Standardabweichung von 2 %. Wie groß ist die Standardabweichung deines Gewinns oder Verlusts bis morgen, in Euro?</p>`,
          `<p>As a market maker you hold ${INV.q} shares at €${INV.s} each in inventory. The daily return has a standard deviation of 2%. What is the standard deviation of your profit or loss until tomorrow, in euros?</p>`),
        answer: INV_SD,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: round6(INV.s * INV.v), message: L(`Das ist das Risiko einer einzelnen Aktie. Du hast ${INV.q}.`, `That is the risk of a single share. You have ${INV.q}.`) },
          { value: round6(INV.q * INV.v), message: L('Hier fehlt der Kurs: Die Rendite wirkt auf den Wert in Euro.', 'The price is missing: the return acts on the value in euros.') },
          { value: INV.q * INV.s * 2, message: L('2 % sind 0,02, nicht 2.', '2% is 0.02, not 2.') }
        ],
        scaffold: {
          body: L(T`<p>Dein Inventar ist \(${INV.q} \cdot ${INV.s} = ${INV.q * INV.s}\) € wert; bis morgen ändert sich sein Wert um \(${INV.q * INV.s} \cdot R\) €, wobei \(R\) die Tagesrendite ist. Wie hängt die Standardabweichung dieser Änderung von der der Rendite ab?</p>`,
            T`<p>Your inventory is worth \(${INV.q} \cdot ${INV.s} = ${INV.q * INV.s}\) euros; until tomorrow its value changes by \(${INV.q * INV.s} \cdot R\) euros, where \(R\) is the daily return. How does the standard deviation of this change depend on that of the return?</p>`),
          options: [
            { value: 'times', label: L(`Sie ist ${INV.q * INV.s}-mal so groß`, `It is ${INV.q * INV.s} times as large`) },
            { value: 'div', label: L(`Sie ist durch ${INV.q * INV.s} geteilt`, `It is divided by ${INV.q * INV.s}`) },
            { value: 'same', label: L('Sie ist gleich groß', 'It is the same') }
          ],
          answer: 'times',
          explain: L(T`Für eine Konstante \(a > 0\) ist \(\operatorname{SD}(aR) = a \cdot \operatorname{SD}(R)\) (Wahrscheinlichkeit 5).`, T`For a constant \(a > 0\), \(\operatorname{SD}(aR) = a \cdot \operatorname{SD}(R)\) (Probability 5).`)
        },
        explain: L(T`<p>Die Position ist \(${INV.q} \cdot ${INV.s} = ${INV.q * INV.s}\) € wert, davon 2 %: ${INV_SD} €. Zwei Aktien zu 500 € – ebenfalls 1000 € – hätten genau dasselbe Risiko. Im Prozent-Modell zählt der Wert einer Position, nicht ihre Stückzahl.</p>`,
          T`<p>The position is worth \(${INV.q} \cdot ${INV.s} = ${INV.q * INV.s}\) euros, and 2% of that is €${INV_SD}. Two shares at €500 – also €1000 – would carry exactly the same risk. In the percentage model what counts is the value of a position, not its number of shares.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Eine Aktie kostet ${NH1A.s} €, ihre Tagesrendite hat eine Standardabweichung von 1,5 %. Wie groß ist die Standardabweichung der Kursänderung bis morgen, in Euro?</p>`,
          `<p>A share costs €${NH1A.s}, and its daily return has a standard deviation of 1.5%. What is the standard deviation of the price change until tomorrow, in euros?</p>`),
        answer: NH1A_ANS,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: NH1A.v, message: L('Das ist die Rendite. In Euro: mal Kurs.', 'That is the return. In euros: times the price.') },
          { value: round6(NH1A.s * NH1A.v * 10), message: L('1,5 % sind 0,015, nicht 0,15.', '1.5% is 0.015, not 0.15.') }
        ],
        explain: L(T`<p>\(${NH1A.s} \cdot ${tex(NH1A.v)} = ${tex(NH1A_ANS)}\) €.</p>`, T`<p>\(${NH1A.s} \cdot ${tex(NH1A.v)} = ${tex(NH1A_ANS)}\) euros.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Ein Kurs von ${NH1B.s} € fällt an fünf Tagen hintereinander um je 20 %. Wo steht er danach?</p>`,
          `<p>A price of €${NH1B.s} falls by 20% on each of five days in a row. Where does it stand afterwards?</p>`),
        answer: NH1B_ANS,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Jeder Rückgang bezieht sich auf den aktuellen Kurs: mal 0,8 pro Tag, nicht 10 € weniger.', 'Each fall applies to the current price: times 0.8 per day, not €10 less.') },
          { value: round6(NH1B.s * Math.pow(1 - NH1B.keep, NH1B.n)), message: L('0,2 ist der Verlust; übrig bleiben jeden Tag 80 %.', '0.2 is the loss; 80% remains each day.') },
          { value: NH1B.s * NH1B.keep, message: L('Das ist nach einem Tag. Es sind fünf.', 'That is after one day. There are five.') }
        ],
        explain: L(T`<p>\(${NH1B.s} \cdot ${tex(NH1B.keep)}^{${NH1B.n}} \approx ${tex(NH1B_ANS, 2)}\) €. Jeder Tag multipliziert mit 0,8.</p>`, T`<p>\(${NH1B.s} \cdot ${tex(NH1B.keep)}^{${NH1B.n}} \approx ${tex(NH1B_ANS, 2)}\) euros. Each day multiplies by 0.8.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: The solution
  // =====================================================================

  const SWING_A = round6(1000 * 1.1 * 0.9);
  const SWING_B = round6(1000 * 1.2 * 0.8);
  const LOG_UP = Math.log(1.2);
  const LOG_DOWN = Math.log(0.8);
  const LOG_SUM = Math.log(0.96);
  const SOL = { s0: 100, mu: 0.1, sig: 0.4, w: 0.5 };
  const SOL_EXP = round6(SOL.mu - SOL.sig * SOL.sig / 2 + SOL.sig * SOL.w);
  const SOL_ANS = SOL.s0 * Math.exp(SOL_EXP);
  const NH2A = { s0: 50, mu: 0.05, sig: 0.3, t: 2, w: -1 };
  const NH2A_EXP = round6((NH2A.mu - NH2A.sig * NH2A.sig / 2) * NH2A.t + NH2A.sig * NH2A.w);
  const NH2A_ANS = NH2A.s0 * Math.exp(NH2A_EXP);
  const NH2B_MU = 0.08;
  const NH2B_ANS = Math.sqrt(2 * NH2B_MU);
  const ITO_GIVEN = L(T`Itô (Märkte 5): \(df(X) = f'(X)\,dX + \tfrac12 f''(X)\,(dX)^2\) mit \((dt)^2 = 0\), \(dt\,dW = 0\), \((dW)^2 = dt\).`,
    T`Itô (Markets 5): \(df(X) = f'(X)\,dX + \tfrac12 f''(X)\,(dX)^2\) with \((dt)^2 = 0\), \(dt\,dW = 0\), \((dW)^2 = dt\).`);
  const SOLUTION_GIVEN = L(T`Lösung der GBM: \(S_t = S_0 \exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\).`, T`Solution of the GBM: \(S_t = S_0 \exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\).`);

  SL.registerCardLesson({
    id: 'm6-loesung',
    area: AREA,
    level: 6,
    order: 2,
    title: L('Die Lösung', 'The solution'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Dein Inventar ist 1000 € wert. Am Montag steigt der Kurs um 10 %, am Dienstag fällt er um 10 %. Was ist dein Inventar danach wert?</p>',
          '<p>Your inventory is worth €1000. On Monday the price rises by 10%, on Tuesday it falls by 10%. What is your inventory worth afterwards?</p>'),
        options: [
          { value: 'more', label: L('Mehr als 1000 €', 'More than €1000'), why: L('Der Verlust am Dienstag bezieht sich auf den größeren Betrag.', 'Tuesday’s loss applies to the larger amount.') },
          { value: 'same', label: L('Genau 1000 €', 'Exactly €1000'), why: L('Der häufigste Tipp – aber +10 % und −10 % heben sich nicht auf.', 'The most common guess – but +10% and −10% do not cancel.') },
          { value: 'less', label: L('Weniger als 1000 €', 'Less than €1000'), why: L('Gut gespürt.', 'Good instinct.') }
        ],
        explain: L(T`<p>\(1000 \cdot ${tex(1.1)} \cdot ${tex(0.9)} = ${SWING_A}\) €: Die 10 % Verlust am Dienstag beziehen sich auf 1100 €. Schwanken kostet – auch ganz ohne Trend.</p>`,
          T`<p>\(1000 \cdot ${tex(1.1)} \cdot ${tex(0.9)} = ${SWING_A}\) euros: Tuesday’s 10% loss applies to €1100. Swings cost money – even without any trend.</p>`)
      },
      {
        type: 'number',
        given: L('Dein Inventar ist 1000 € wert.', 'Your inventory is worth €1000.'),
        body: L('<p>Jetzt doppelt so große Schwankungen: Der Kurs steigt um 20 % und fällt dann um 20 %. Was ist das Inventar danach wert?</p>',
          '<p>Now swings twice as large: the price rises by 20% and then falls by 20%. What is the inventory worth afterwards?</p>'),
        answer: SWING_B,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 1000, message: L('+20 % und −20 % heben sich nicht auf: Der Verlust bezieht sich auf 1200 €.', '+20% and −20% do not cancel: the loss applies to €1200.') },
          { value: SWING_A, message: L('Das war bei ±10 %. Größere Schwankungen kosten mehr.', 'That was for ±10%. Larger swings cost more.') },
          { value: 980, message: L('Doppelte Schwankung kostet nicht das Doppelte. Rechne 1000 · 1,2 · 0,8.', 'A double swing does not cost double. Compute 1000 · 1.2 · 0.8.') }
        ],
        explain: L(T`<p>\(1000 \cdot ${tex(1.2)} \cdot ${tex(0.8)} = ${SWING_B}\) €. Allgemein ist \((1 + x)(1 - x) = 1 - x^2\): doppelte Schwankung, vierfacher Verlust. Der Verlust wächst mit dem <em>Quadrat</em> der Schwankung.</p>`,
          T`<p>\(1000 \cdot ${tex(1.2)} \cdot ${tex(0.8)} = ${SWING_B}\) euros. In general \((1 + x)(1 - x) = 1 - x^2\): double the swing, four times the loss. The loss grows with the <em>square</em> of the swing.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die <strong>Log-Rendite</strong> eines Tages ist \(r = \ln(S_\text{neu}/S_\text{alt})\). Für +20 % ist \(r = \ln ${tex(1.2)} \approx ${tex(LOG_UP)}\), für −20 % ist \(r = \ln ${tex(0.8)} \approx ${tex(LOG_DOWN)}\). Wie groß ist die Summe der beiden Log-Renditen?</p>`,
          T`<p>The <strong>log return</strong> of a day is \(r = \ln(S_\text{new}/S_\text{old})\). For +20%, \(r = \ln ${tex(1.2)} \approx ${tex(LOG_UP)}\); for −20%, \(r = \ln ${tex(0.8)} \approx ${tex(LOG_DOWN)}\). What is the sum of the two log returns?</p>`),
        answer: LOG_SUM,
        percentHint: false,
        mistakes: distinct(LOG_SUM, [
          { value: 0, message: L('Als Log-Renditen heben sich +20 % und −20 % nicht auf: ln 1,2 ist kleiner als −ln 0,8.', 'As log returns, +20% and −20% do not cancel: ln 1.2 is smaller than −ln 0.8.') },
          { value: -0.04, message: L('−0,04 ist die einfache Rendite der zwei Tage zusammen (0,96 − 1). Die Summe der Log-Renditen liegt knapp daneben – rechne auf drei geltende Ziffern genau.', '−0.04 is the simple return of the two days together (0.96 − 1). The sum of the log returns lies just beside it – work to three significant digits.') },
          pctSlip(LOG_SUM)
        ]),
        explain: L(T`<p>\(${tex(LOG_UP)}${plus(LOG_DOWN)} = ${tex(LOG_SUM)} = \ln ${tex(0.96)}\): Log-Renditen addieren sich, weil \(\ln(ab) = \ln a + \ln b\) (Werkzeuge 2). Pro Tag sind das im Mittel \(${tex(LOG_SUM / 2)} \approx -${tex(0.2)}^2/2\): Eine Schwankung um \(\sigma\) kostet in der Log-Rendite etwa \(\sigma^2/2\).</p>`,
          T`<p>\(${tex(LOG_UP)}${plus(LOG_DOWN)} = ${tex(LOG_SUM)} = \ln ${tex(0.96)}\): log returns add up, because \(\ln(ab) = \ln a + \ln b\) (Toolkit 2). Per day that is \(${tex(LOG_SUM / 2)} \approx -${tex(0.2)}^2/2\) on average: a swing of \(\sigma\) costs about \(\sigma^2/2\) in log return.</p>`)
      },
      {
        type: 'info',
        title: L('Itô, zur Erinnerung', 'Itô, a reminder'),
        body: L(T`<p>Aus Märkte 5: Für \(dX = a\,dt + b\,dW\) und eine glatte Funktion \(f\) gilt</p>\[df(X) = f'(X)\,dX + \tfrac12 f''(X)\,(dX)^2,\]<p>wobei man \((dX)^2\) mit den Regeln \((dt)^2 = 0\), \(dt\,dW = 0\), \((dW)^2 = dt\) ausrechnet. Das gilt genauso, wenn \(a\) und \(b\) vom aktuellen Wert \(X\) abhängen – wie bei der GBM. Den zweiten Term kennt die gewöhnliche Analysis nicht.</p>`,
          T`<p>From Markets 5: for \(dX = a\,dt + b\,dW\) and a smooth function \(f\),</p>\[df(X) = f'(X)\,dX + \tfrac12 f''(X)\,(dX)^2,\]<p>where \((dX)^2\) is worked out with the rules \((dt)^2 = 0\), \(dt\,dW = 0\), \((dW)^2 = dt\). This holds just the same when \(a\) and \(b\) depend on the current value \(X\) – as in the GBM. Ordinary calculus has no second term.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Regeln: \((dt)^2 = 0\), \(dt\,dW = 0\), \((dW)^2 = dt\).`, T`Rules: \((dt)^2 = 0\), \(dt\,dW = 0\), \((dW)^2 = dt\).`),
        body: L(T`<p>Für die GBM ist \(dS = \mu S\,dt + \sigma S\,dW\). Was ergibt \((dS)^2\) nach den Regeln?</p>`,
          T`<p>For the GBM, \(dS = \mu S\,dt + \sigma S\,dW\). What does \((dS)^2\) give by the rules?</p>`),
        options: [
          { value: 'right', label: T`\(\sigma^2 S^2\,dt\)` },
          { value: 'zero', label: T`\(0\)`, why: L(T`\((dt)^2\) und \(dt\,dW\) fallen weg, \((dW)^2 = dt\) aber nicht.`, T`\((dt)^2\) and \(dt\,dW\) drop out, but \((dW)^2 = dt\) does not.`) },
          { value: 'both', label: T`\((\mu^2 + \sigma^2) S^2\,dt\)`, why: L(T`\(\mu^2 S^2 (dt)^2\) fällt weg, weil \((dt)^2 = 0\).`, T`\(\mu^2 S^2 (dt)^2\) drops out, because \((dt)^2 = 0\).`) },
          { value: 'lin', label: T`\(\sigma S\,dt\)`, why: L(T`Beim Quadrieren wird auch \(\sigma S\) quadriert.`, T`Squaring also squares \(\sigma S\).`) }
        ],
        answer: 'right',
        layout: 'grid',
        explain: L(T`\[\begin{aligned} (dS)^2 &= \mu^2 S^2 (dt)^2 + 2\mu\sigma S^2\,dt\,dW \\ &\quad + \sigma^2 S^2 (dW)^2 = \sigma^2 S^2\,dt. \end{aligned}\]`,
          T`\[\begin{aligned} (dS)^2 &= \mu^2 S^2 (dt)^2 + 2\mu\sigma S^2\,dt\,dW \\ &\quad + \sigma^2 S^2 (dW)^2 = \sigma^2 S^2\,dt. \end{aligned}\]`)
      },
      {
        type: 'choice',
        given: L(T`\(dS = \mu S\,dt + \sigma S\,dW\) und \((dS)^2 = \sigma^2 S^2\,dt\); für \(f(S) = \ln S\) ist \(f'(S) = 1/S\) und \(f''(S) = (S^{-1})' = -1/S^2\) (Werkzeuge 4).`,
          T`\(dS = \mu S\,dt + \sigma S\,dW\) and \((dS)^2 = \sigma^2 S^2\,dt\); for \(f(S) = \ln S\), \(f'(S) = 1/S\) and \(f''(S) = (S^{-1})' = -1/S^2\) (Toolkit 4).`),
        body: L(T`<p>Wende Itô auf \(f(S) = \ln S\) an: Setze in \(df = f'(S)\,dS + \tfrac12 f''(S)\,(dS)^2\) ein. Welche Drift (den Faktor vor \(dt\)) hat \(d(\ln S)\)?</p>`,
          T`<p>Apply Itô to \(f(S) = \ln S\): substitute into \(df = f'(S)\,dS + \tfrac12 f''(S)\,(dS)^2\). What drift (the factor in front of \(dt\)) does \(d(\ln S)\) have?</p>`),
        options: [
          { value: 'ito', label: T`\(\mu - \tfrac12\sigma^2\)` },
          { value: 'mu', label: T`\(\mu\)`, why: L(T`Der Itô-Term \(\tfrac12 f''(S)\,(dS)^2\) fehlt.`, T`The Itô term \(\tfrac12 f''(S)\,(dS)^2\) is missing.`) },
          { value: 'plus', label: T`\(\mu + \tfrac12\sigma^2\)`, why: L(T`\(f''(S) = -1/S^2\) ist negativ.`, T`\(f''(S) = -1/S^2\) is negative.`) },
          { value: 'full', label: T`\(\mu - \sigma^2\)`, why: L('Der Itô-Term hat den Faktor ½.', 'The Itô term has the factor ½.') }
        ],
        answer: 'ito',
        layout: 'grid',
        scaffold: {
          body: L(T`<p>Wie groß ist der Itô-Term \(\tfrac12 f''(S)\,(dS)^2\)?</p>`, T`<p>How large is the Itô term \(\tfrac12 f''(S)\,(dS)^2\)?</p>`),
          options: [
            { value: 'a', label: T`\(-\tfrac12\sigma^2\,dt\)` },
            { value: 'b', label: T`\(+\tfrac12\sigma^2\,dt\)` },
            { value: 'c', label: T`\(-\tfrac12\sigma^2 S^2\,dt\)` }
          ],
          answer: 'a',
          explain: L(T`\(\tfrac12 \cdot (-1/S^2) \cdot \sigma^2 S^2\,dt = -\tfrac12\sigma^2\,dt\): \(S\) kürzt sich weg.`, T`\(\tfrac12 \cdot (-1/S^2) \cdot \sigma^2 S^2\,dt = -\tfrac12\sigma^2\,dt\): \(S\) cancels.`)
        },
        explain: L(T`\[\begin{aligned} d(\ln S) &= \tfrac1S(\mu S\,dt + \sigma S\,dW) - \tfrac12 \cdot \tfrac{1}{S^2}\,\sigma^2 S^2\,dt \\ &= (\mu - \tfrac12\sigma^2)\,dt + \sigma\,dW. \end{aligned}\]<p>Drift und Diffusion hängen nicht mehr von \(S\) ab.</p>`,
          T`\[\begin{aligned} d(\ln S) &= \tfrac1S(\mu S\,dt + \sigma S\,dW) - \tfrac12 \cdot \tfrac{1}{S^2}\,\sigma^2 S^2\,dt \\ &= (\mu - \tfrac12\sigma^2)\,dt + \sigma\,dW. \end{aligned}\]<p>Drift and diffusion no longer depend on \(S\).</p>`)
      },
      {
        type: 'info',
        title: L('Die Lösung', 'The solution'),
        body: L(T`<p>\(d(\ln S) = (\mu - \tfrac12\sigma^2)\,dt + \sigma\,dW\) hat feste Koeffizienten: eine Brownsche Bewegung mit Drift wie in Prozesse 8. Also ist \(\ln S_t = \ln S_0 + (\mu - \tfrac12\sigma^2)t + \sigma W_t\), und mit der e-Funktion:</p>\[S_t = S_0 \exp\!\big((\mu - \tfrac12\sigma^2)\,t + \sigma W_t\big).\]<p>Weil \(e^x > 0\) für jedes \(x\), bleibt \(S_t\) immer positiv.</p>`,
          T`<p>\(d(\ln S) = (\mu - \tfrac12\sigma^2)\,dt + \sigma\,dW\) has constant coefficients: a Brownian motion with drift as in Processes 8. So \(\ln S_t = \ln S_0 + (\mu - \tfrac12\sigma^2)t + \sigma W_t\), and with the exponential:</p>\[S_t = S_0 \exp\!\big((\mu - \tfrac12\sigma^2)\,t + \sigma W_t\big).\]<p>Because \(e^x > 0\) for every \(x\), \(S_t\) always stays positive.</p>`)
      },
      {
        type: 'number',
        given: SOLUTION_GIVEN,
        body: L(T`<p>\(S_0 = ${SOL.s0}\) €, \(\mu = ${tex(SOL.mu)}\), \(\sigma = ${tex(SOL.sig)}\) (Zeit in Jahren). Nach einem Jahr steht die Brownsche Bewegung bei \(W_1 = ${tex(SOL.w)}\). Wo steht der Kurs?</p>`,
          T`<p>\(S_0\) = €${SOL.s0}, \(\mu = ${tex(SOL.mu)}\), \(\sigma = ${tex(SOL.sig)}\) (time in years). After one year the Brownian motion stands at \(W_1 = ${tex(SOL.w)}\). Where does the price stand?</p>`),
        answer: SOL_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(SOL_ANS, [
          { value: SOL.s0 * Math.exp(SOL.mu + SOL.sig * SOL.w), message: L('Die Itô-Korrektur −½σ² = −0,08 fehlt im Exponenten.', 'The Itô correction −½σ² = −0.08 is missing from the exponent.') },
          { value: SOL.s0 * Math.exp(SOL.mu + SOL.sig * SOL.sig / 2 + SOL.sig * SOL.w), message: L('Vorzeichen: −½σ², nicht +½σ².', 'Sign: −½σ², not +½σ².') },
          { value: SOL.s0 * Math.exp(SOL.mu - SOL.sig * SOL.sig + SOL.sig * SOL.w), message: L('Nur die Hälfte von σ² = 0,16 wird abgezogen.', 'Only half of σ² = 0.16 is subtracted.') },
          { value: SOL.s0 * (1 + SOL.mu + SOL.sig * SOL.w), message: L('Das ist ein einziger Euler-Schritt über ein ganzes Jahr, nicht die Lösung. Nimm die e-Funktion.', 'That is a single Euler step over a whole year, not the solution. Use the exponential.') }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist der Exponent \((\mu - \tfrac12\sigma^2) \cdot 1 + \sigma W_1\)?</p>`, T`<p>What is the exponent \((\mu - \tfrac12\sigma^2) \cdot 1 + \sigma W_1\)?</p>`),
          options: [
            { value: 'a', label: T`\(${tex(SOL_EXP)}\)` },
            { value: 'b', label: T`\(${tex(SOL.mu + SOL.sig * SOL.w)}\)` },
            { value: 'c', label: T`\(${tex(SOL.mu + SOL.sig * SOL.sig / 2 + SOL.sig * SOL.w)}\)` }
          ],
          answer: 'a',
          explain: L(T`\(${tex(SOL.mu)} - ${tex(SOL.sig * SOL.sig / 2)} + ${tex(SOL.sig)} \cdot ${tex(SOL.w)} = ${tex(SOL_EXP)}\).`, T`\(${tex(SOL.mu)} - ${tex(SOL.sig * SOL.sig / 2)} + ${tex(SOL.sig)} \cdot ${tex(SOL.w)} = ${tex(SOL_EXP)}\).`)
        },
        explain: L(T`<p>\((${tex(SOL.mu)} - ${tex(SOL.sig * SOL.sig / 2)}) \cdot 1 + ${tex(SOL.sig)} \cdot ${tex(SOL.w)} = ${tex(SOL_EXP)}\), also \(S_1 = ${SOL.s0} \cdot e^{${tex(SOL_EXP)}} \approx ${tex(SOL_ANS, 2)}\) €.</p>`,
          T`<p>\((${tex(SOL.mu)} - ${tex(SOL.sig * SOL.sig / 2)}) \cdot 1 + ${tex(SOL.sig)} \cdot ${tex(SOL.w)} = ${tex(SOL_EXP)}\), so \(S_1 = ${SOL.s0} \cdot e^{${tex(SOL_EXP)}} \approx ${tex(SOL_ANS, 2)}\) euros.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Ein Pfad \(W\), drei Kurven (Start 100 €, \(\mu = ${tex(ITO.mu)}\), 4 Jahre). Blau: die SDE \(dS = \mu S\,dt + \sigma S\,dW\) selbst, Schritt für Schritt auf einem sehr feinen Gitter. Orange: die Formel mit \(-\tfrac12\sigma^2\). Grün gestrichelt: dieselbe Formel ohne \(-\tfrac12\sigma^2\). Zieh neue Pfade und verändere \(\sigma\).</p>`,
          T`<p>One path \(W\), three curves (start €100, \(\mu = ${tex(ITO.mu)}\), 4 years). Blue: the SDE \(dS = \mu S\,dt + \sigma S\,dW\) itself, step by step on a very fine grid. Orange: the formula with \(-\tfrac12\sigma^2\). Green, dashed: the same formula without \(-\tfrac12\sigma^2\). Draw new paths and change \(\sigma\).</p>`),
        widget: itoCheck,
        explain: L('<p>Blau und Orange liegen aufeinander, Grün läuft davon – umso weiter, je größer σ.</p>', '<p>Blue and orange lie on top of each other, green runs away – the further, the larger σ.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Ein Pfad \(W\), drei Kurven: blau die SDE Schritt für Schritt, orange \(S_0\exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\), grün \(S_0\exp(\mu t + \sigma W_t)\).`,
          T`One path \(W\), three curves: blue the SDE step by step, orange \(S_0\exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\), green \(S_0\exp(\mu t + \sigma W_t)\).`),
        body: L('<p>Welche Formel stimmte mit der Schritt-für-Schritt-Lösung der SDE überein?</p>', '<p>Which formula agreed with the step-by-step solution of the SDE?</p>'),
        options: [
          { value: 'ito', label: L('Orange, die Formel mit −σ²/2', 'Orange, the formula with −σ²/2') },
          { value: 'naive', label: L('Grün, die Formel ohne −σ²/2', 'Green, the formula without −σ²/2'), why: L(T`Grün lag stets darüber, am Ende um den Faktor \(e^{\sigma^2 t/2}\).`, T`Green always lay above, at the end by the factor \(e^{\sigma^2 t/2}\).`) },
          { value: 'none', label: L('Keine von beiden', 'Neither'), why: L('Orange und Blau lagen bis auf winzige Gitterfehler aufeinander.', 'Orange and blue lay on top of each other up to tiny grid errors.') }
        ],
        answer: 'ito',
        explain: L(T`<p>Die gewöhnliche Kettenregel ergäbe die grüne Kurve. Der Itô-Term macht den Unterschied: bei \(\sigma = ${tex(0.5)}\) und \(t = 4\) ein Faktor \(e^{${tex(0.5)}} \approx ${tex(Math.exp(0.5), 2)}\).</p>`,
          T`<p>The ordinary chain rule would give the green curve. The Itô term makes the difference: at \(\sigma = ${tex(0.5)}\) and \(t = 4\) a factor of \(e^{${tex(0.5)}} \approx ${tex(Math.exp(0.5), 2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${NH2A.s0}\) €, \(\mu = ${tex(NH2A.mu)}\) und \(\sigma = ${tex(NH2A.sig)}\). Nach \(t = ${NH2A.t}\) Jahren ist \(W_${NH2A.t} = ${tex(NH2A.w)}\). Wo steht der Kurs?</p>`,
          T`<p>A price follows a GBM with \(S_0\) = €${NH2A.s0}, \(\mu = ${tex(NH2A.mu)}\) and \(\sigma = ${tex(NH2A.sig)}\). After \(t = ${NH2A.t}\) years, \(W_${NH2A.t} = ${tex(NH2A.w)}\). Where does the price stand?</p>`),
        answer: NH2A_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(NH2A_ANS, [
          { value: NH2A.s0 * Math.exp(NH2A.mu * NH2A.t + NH2A.sig * NH2A.w), message: L('Die Itô-Korrektur −½σ²t fehlt.', 'The Itô correction −½σ²t is missing.') },
          { value: NH2A.s0 * Math.exp((NH2A.mu + NH2A.sig * NH2A.sig / 2) * NH2A.t + NH2A.sig * NH2A.w), message: L('Vorzeichen: −½σ², nicht +½σ².', 'Sign: −½σ², not +½σ².') },
          { value: NH2A.s0 * Math.exp((NH2A.mu - NH2A.sig * NH2A.sig / 2) * NH2A.t + NH2A.sig * Math.sqrt(NH2A.t) * NH2A.w), message: L('W₂ ist schon der Wert der Brownschen Bewegung – nicht noch mit √t multiplizieren.', 'W₂ already is the value of the Brownian motion – do not multiply it by √t again.') }
        ]),
        explain: L(T`<p>Exponent \((${tex(NH2A.mu)} - ${tex(NH2A.sig * NH2A.sig / 2)}) \cdot ${NH2A.t} + ${tex(NH2A.sig)} \cdot (${tex(NH2A.w)}) = ${tex(NH2A_EXP)}\), also \(S_${NH2A.t} = ${NH2A.s0} \cdot e^{${tex(NH2A_EXP)}} \approx ${tex(NH2A_ANS, 2)}\) €.</p>`,
          T`<p>Exponent \((${tex(NH2A.mu)} - ${tex(NH2A.sig * NH2A.sig / 2)}) \cdot ${NH2A.t} + ${tex(NH2A.sig)} \cdot (${tex(NH2A.w)}) = ${tex(NH2A_EXP)}\), so \(S_${NH2A.t} = ${NH2A.s0} \cdot e^{${tex(NH2A_EXP)}} \approx ${tex(NH2A_ANS, 2)}\) euros.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Kurs \(S\) einer Aktie folgt einer GBM mit der Drift \(\mu = ${tex(NH2B_MU)}\). Bei welcher Volatilität \(\sigma\) hat \(\ln S\) überhaupt keine Drift?</p>`,
          T`<p>The price \(S\) of a share follows a GBM with the drift \(\mu = ${tex(NH2B_MU)}\). At what volatility \(\sigma\) does \(\ln S\) have no drift at all?</p>`),
        answer: NH2B_ANS,
        percentHint: false,
        mistakes: [
          { value: 2 * NH2B_MU, message: L('Das ist σ². Zieh noch die Wurzel.', 'That is σ². Now take the square root.') },
          { value: Math.sqrt(NH2B_MU), message: L('Aus μ = ½σ² folgt σ² = 2μ, nicht σ² = μ.', 'From μ = ½σ² it follows that σ² = 2μ, not σ² = μ.') },
          pctSlip(NH2B_ANS)
        ],
        explain: L(T`<p>\(\mu - \tfrac12\sigma^2 = 0 \iff \sigma^2 = 2\mu = ${tex(2 * NH2B_MU)} \iff \sigma = ${tex(NH2B_ANS)}\). Dann bleibt der typische Kurs auf Dauer stehen, obwohl die Rendite im Mittel 8 % pro Jahr beträgt. Wie das zusammenpasst, zeigt die nächste Lektion.</p>`,
          T`<p>\(\mu - \tfrac12\sigma^2 = 0 \iff \sigma^2 = 2\mu = ${tex(2 * NH2B_MU)} \iff \sigma = ${tex(NH2B_ANS)}\). Then the typical price stays where it is in the long run, although the return is 8% per year on average. The next lesson shows how the two fit together.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: Mean and median
  // =====================================================================

  // Hook: μ = 0, σ = 0.5, t = 4: P(S_4 > S_0) = Φ(−σ√t/2).
  const HOOK3 = { sig: 0.5, t: 4 };
  const HOOK3_UP = Phi(-HOOK3.sig * Math.sqrt(HOOK3.t) / 2);
  // Two years of ×1.5 or ×0.5 from €100.
  const COIN = [1.5 * 1.5, 1.5 * 0.5, 0.5 * 1.5, 0.5 * 0.5].map((f) => round6(100 * f));
  const COIN_MEAN = round6(COIN.reduce((a, x) => a + x, 0) / 4);
  const COIN_ABOVE = COIN.filter((x) => x > 100).length;
  const MED = { s0: 100, mu: 0.1, sig: 0.4, t: 5 };
  const MED_EXP = round6((MED.mu - MED.sig * MED.sig / 2) * MED.t);
  const MED_ANS = MED.s0 * Math.exp(MED_EXP);
  const MEAN_ANS = MED.s0 * Math.exp(MED.mu * MED.t);
  const MED_RATIO_EXP = round6(MED.sig * MED.sig * MED.t / 2);
  // Median of the histogram widget at σ = 0.5, t = 4.
  const HIST_MED = HIST.s0 * Math.exp(-0.5 * 0.25 * 4);
  // P(S_1 > 100) for S_0 = 100, μ = 0.1, σ = 0.2: z = (μ − σ²/2)/σ = 0.4.
  const PROB = { s0: 100, mu: 0.1, sig: 0.2 };
  const PROB_NU = round6(PROB.mu - PROB.sig * PROB.sig / 2);
  const PROB_Z = round6(PROB_NU / PROB.sig);
  const PROB_ANS = PHI4(PROB_Z);
  // Without the Itô term the z-value would be μ/σ = 0.5; its Φ is given too, so the card tests the drift.
  const PROB_NAIVE_Z = round6(PROB.mu / PROB.sig);
  // Market making: mean over median after one day with σ = 0.02 per √day, and after 250 days.
  const MMDAY_SIG = 0.02;
  const MMDAY_EXP = round6(MMDAY_SIG * MMDAY_SIG / 2);
  const MMDAY_ANS = Math.exp(MMDAY_EXP) - 1;
  const MMYEAR = Math.exp(MMDAY_EXP * 250) - 1;
  const NH3A = { s0: 40, mu: 0.06, sig: 0.3, t: 4 };
  const NH3A_EXP = round6((NH3A.mu - NH3A.sig * NH3A.sig / 2) * NH3A.t);
  const NH3A_ANS = NH3A.s0 * Math.exp(NH3A_EXP);
  const NH3A_MEAN = NH3A.s0 * Math.exp(NH3A.mu * NH3A.t);
  const NH3B = { mu: 0.05, sig: 0.5, t: 4 };
  const NH3B_M = round6((NH3B.mu - NH3B.sig * NH3B.sig / 2) * NH3B.t);
  const NH3B_SD = NH3B.sig * Math.sqrt(NH3B.t);
  const NH3B_Z = round6(-NH3B_M / NH3B_SD);
  const NH3B_ANS = round4(1 - PHI4(NH3B_Z));
  // Without the Itô term: ln(S_t/S_0) would have mean μt = 0.2, so P(up) = Φ(0.2).
  const NH3B_NAIVE_Z = round6(NH3B.mu * NH3B.t / NH3B_SD);
  const LOGNORMAL_GIVEN = L(T`\(\ln S_t \sim N\big(\ln S_0 + (\mu - \tfrac12\sigma^2)t,\ \sigma^2 t\big)\).`, T`\(\ln S_t \sim N\big(\ln S_0 + (\mu - \tfrac12\sigma^2)t,\ \sigma^2 t\big)\).`);

  SL.registerCardLesson({
    id: 'm6-lognormal',
    area: AREA,
    level: 6,
    order: 3,
    title: L('Mittelwert und Median', 'Mean and median'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Eine Aktie steht bei 100 €. Im Modell folgt sie einer GBM ohne Drift, \(\mu = 0\): Im Mittel bleibt sie bei 100 €. Ihre Volatilität ist hoch, \(\sigma = ${tex(HOOK3.sig)}\). Welcher Anteil der möglichen Pfade endet nach ${HOOK3.t} Jahren über 100 €?</p>`,
          T`<p>A share stands at €100. In the model it follows a GBM without drift, \(\mu = 0\): on average it stays at €100. Its volatility is high, \(\sigma = ${tex(HOOK3.sig)}\). What fraction of the possible paths ends above €100 after ${HOOK3.t} years?</p>`),
        options: [
          { value: 'more', label: L('Mehr als die Hälfte', 'More than half'), why: L('Ein häufiger Tipp, weil Aktien „im Schnitt steigen“ – hier ist aber μ = 0.', 'A common guess, because shares “rise on average” – but here μ = 0.') },
          { value: 'half', label: L('Etwa die Hälfte – im Mittel bleibt der Kurs ja bei 100 €', 'About half – on average the price stays at €100, after all'), why: L('Das klingt symmetrisch. Prozentuale Schwankungen sind es aber nicht.', 'That sounds symmetric. But percentage moves are not.') },
          { value: 'less', label: L('Deutlich weniger als die Hälfte', 'Clearly less than half'), why: L('Gut gespürt.', 'Good instinct.') }
        ],
        explain: L(`<p>Nur etwa ${pct(HOOK3_UP, 0)}. Wie das zum Mittelwert von 100 € passt, klärt diese Lektion.</p>`,
          `<p>Only about ${pct(HOOK3_UP, 0)}. This lesson explains how that fits with a mean of €100.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein einfacheres Modell: Jedes Jahr wird der Kurs mit Wahrscheinlichkeit ½ mal 1,5 und mit Wahrscheinlichkeit ½ mal 0,5 genommen, unabhängig von den anderen Jahren. Start 100 €. Welchen Erwartungswert hat der Kurs nach zwei Jahren?</p>',
          '<p>A simpler model: each year the price is multiplied by 1.5 with probability ½ and by 0.5 with probability ½, independently of the other years. Start €100. What is the expected price after two years?</p>'),
        answer: COIN_MEAN,
        tol: COUNT,
        unit: '€',
        percentHint: false,
        hint: L('Schreib alle vier gleich wahrscheinlichen Pfade auf.', 'Write down all four equally likely paths.'),
        mistakes: [
          { value: COIN[1], message: L('75 € ist der Pfad „einmal hoch, einmal runter“. Der Erwartungswert mittelt über alle vier Pfade.', '€75 is the path “once up, once down”. The expected value averages over all four paths.') }
        ],
        explain: L(T`<p>Vier gleich wahrscheinliche Pfade: \(${COIN.join(';\\ ')}\) €. Mittel: \((${COIN.join(' + ')})/4 = ${COIN_MEAN}\) €. Jedes Jahr ist der erwartete Faktor \((${tex(1.5)} + ${tex(0.5)})/2 = 1\).</p>`,
          T`<p>Four equally likely paths: \(${COIN.join(',\\ ')}\) euros. Mean: \((${COIN.join(' + ')})/4 = ${COIN_MEAN}\) euros. Each year the expected factor is \((${tex(1.5)} + ${tex(0.5)})/2 = 1\).</p>`)
      },
      {
        type: 'number',
        given: L('Start 100 €; jedes Jahr mal 1,5 oder mal 0,5, je mit Wahrscheinlichkeit ½, unabhängig; nach zwei Jahren ist der Erwartungswert 100 €.',
          'Start €100; each year times 1.5 or times 0.5, each with probability ½, independently; after two years the expected value is €100.'),
        body: L('<p>Wie viele der vier gleich wahrscheinlichen Pfade enden nach zwei Jahren über 100 €?</p>', '<p>How many of the four equally likely paths end above €100 after two years?</p>'),
        answer: COIN_ABOVE,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Einmal hoch und einmal runter ergibt 1,5 · 0,5 = 0,75, also 75 € – unter 100 €.', 'Once up and once down gives 1.5 · 0.5 = 0.75, so €75 – below €100.') }
        ],
        explain: L(`<p>Nur der Pfad „zweimal hoch“ mit ${COIN[0]} € liegt darüber. Der Wert in der Mitte, der <strong>Median</strong>, ist ${COIN[1]} €. Den Mittelwert 100 € trägt ein seltener großer Gewinner – der typische Pfad verliert.</p>`,
          `<p>Only the path “up twice” with €${COIN[0]} lies above. The value in the middle, the <strong>median</strong>, is €${COIN[1]}. The mean of €100 is carried by one rare big winner – the typical path loses.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Lösung der GBM: \(S_t = S_0 \exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\) mit \(W_t \sim N(0, t)\).`,
          T`Solution of the GBM: \(S_t = S_0 \exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\) with \(W_t \sim N(0, t)\).`),
        body: L(T`<p>Welche Verteilung hat \(\ln S_t\)?</p>`, T`<p>What is the distribution of \(\ln S_t\)?</p>`),
        options: [
          { value: 'right', label: T`\(N\big(\ln S_0 + (\mu - \tfrac12\sigma^2)t,\ \sigma^2 t\big)\)` },
          { value: 'vart2', label: T`\(N\big(\ln S_0 + (\mu - \tfrac12\sigma^2)t,\ \sigma^2 t^2\big)\)`, why: L(T`\(W_t\) hat die Varianz \(t\), nicht \(t^2\); mal \(\sigma\) wird daraus \(\sigma^2 t\).`, T`\(W_t\) has variance \(t\), not \(t^2\); times \(\sigma\) this becomes \(\sigma^2 t\).`) },
          { value: 'mu', label: T`\(N\big(\ln S_0 + \mu t,\ \sigma^2 t\big)\)`, why: L(T`Der Itô-Term \(-\tfrac12\sigma^2 t\) gehört zum Mittelwert von \(\ln S_t\).`, T`The Itô term \(-\tfrac12\sigma^2 t\) belongs to the mean of \(\ln S_t\).`) },
          { value: 'S', label: T`\(N\big(S_0 + \mu t,\ \sigma^2 t\big)\)`, why: L(T`Normalverteilt ist \(\ln S_t\), nicht \(S_t\) selbst – \(S_t\) ist ja immer positiv.`, T`It is \(\ln S_t\) that is normal, not \(S_t\) itself – \(S_t\) is always positive, after all.`) }
        ],
        answer: 'right',
        explain: L(T`<p>\(\ln S_t = \ln S_0 + (\mu - \tfrac12\sigma^2)t + \sigma W_t\) ist eine feste Zahl plus \(\sigma\) mal eine \(N(0, t)\)-verteilte Größe. Man sagt: \(S_t\) ist <strong>lognormalverteilt</strong> – sein Logarithmus ist normalverteilt.</p>`,
          T`<p>\(\ln S_t = \ln S_0 + (\mu - \tfrac12\sigma^2)t + \sigma W_t\) is a fixed number plus \(\sigma\) times an \(N(0, t)\) quantity. One says: \(S_t\) is <strong>lognormally distributed</strong> – its logarithm is normal.</p>`)
      },
      {
        type: 'number',
        given: LOGNORMAL_GIVEN,
        body: L(T`<p>\(S_0 = ${MED.s0}\) €, \(\mu = ${tex(MED.mu)}\), \(\sigma = ${tex(MED.sig)}\), \(t = ${MED.t}\) Jahre. Weil \(e^x\) wächst, ist der Median von \(S_t\) gleich \(e^{\text{Median von } \ln S_t}\). Wie groß ist der Median von \(S_${MED.t}\)?</p>`,
          T`<p>\(S_0\) = €${MED.s0}, \(\mu = ${tex(MED.mu)}\), \(\sigma = ${tex(MED.sig)}\), \(t = ${MED.t}\) years. Because \(e^x\) is increasing, the median of \(S_t\) equals \(e^{\text{median of } \ln S_t}\). What is the median of \(S_${MED.t}\)?</p>`),
        answer: MED_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(MED_ANS, [
          { value: MEAN_ANS, message: L('Hier fehlt −½σ²: Das ist 100 · e^(μt).', 'This is missing −½σ²: that is 100 · e^(μt).') },
          { value: MED.s0 * Math.exp((MED.mu - MED.sig * MED.sig) * MED.t), message: L('Abgezogen wird ½σ² = 0,08, nicht σ² = 0,16.', 'Subtract ½σ² = 0.08, not σ² = 0.16.') },
          { value: MED.s0 * Math.exp(MED.mu - MED.sig * MED.sig / 2), message: L('Die Drift wirkt 5 Jahre lang: mal t.', 'The drift acts for 5 years: times t.') }
        ]),
        scaffold: {
          body: L(T`<p>Wo liegt der Median der Normalverteilung von \(\ln S_${MED.t}\)?</p>`, T`<p>Where is the median of the normal distribution of \(\ln S_${MED.t}\)?</p>`),
          options: [
            { value: 'mean', label: L(T`Bei ihrem Mittelwert \(\ln 100 + (\mu - \tfrac12\sigma^2) \cdot 5\)`, T`At its mean \(\ln 100 + (\mu - \tfrac12\sigma^2) \cdot 5\)`) },
            { value: 'start', label: L(T`Bei \(\ln 100\)`, T`At \(\ln 100\)`) },
            { value: 'mu', label: L(T`Bei \(\ln 100 + \mu \cdot 5\)`, T`At \(\ln 100 + \mu \cdot 5\)`) }
          ],
          answer: 'mean',
          explain: L('Eine Normalverteilung ist symmetrisch: Median gleich Mittelwert.', 'A normal distribution is symmetric: the median equals the mean.')
        },
        explain: L(T`<p>Median von \(\ln S_${MED.t}\) = Mittelwert \(= \ln 100 + (${tex(MED.mu)} - ${tex(MED.sig * MED.sig / 2)}) \cdot ${MED.t} = \ln 100 + ${tex(MED_EXP)}\). Also ist der Median von \(S_${MED.t}\) gleich \(100 \cdot e^{${tex(MED_EXP)}} \approx ${tex(MED_ANS, 2)}\) €.</p>`,
          T`<p>Median of \(\ln S_${MED.t}\) = mean \(= \ln 100 + (${tex(MED.mu)} - ${tex(MED.sig * MED.sig / 2)}) \cdot ${MED.t} = \ln 100 + ${tex(MED_EXP)}\). So the median of \(S_${MED.t}\) is \(100 \cdot e^{${tex(MED_EXP)}} \approx ${tex(MED_ANS, 2)}\) euros.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt der Mittelwert \(m(t) = E[S_t]\). Nimm den Erwartungswert von \(dS = \mu S\,dt + \sigma S\,dW\): Der \(dW\)-Teil hat Erwartungswert 0 (Märkte 5: Das Itô-Integral ist ein Martingal). Es bleibt \(m'(t) = \mu\,m(t)\) mit \(m(0) = S_0\). Welche Funktion erfüllt das?</p>`,
          T`<p>Now the mean \(m(t) = E[S_t]\). Take the expectation of \(dS = \mu S\,dt + \sigma S\,dW\): the \(dW\) part has expectation 0 (Markets 5: the Itô integral is a martingale). What remains is \(m'(t) = \mu\,m(t)\) with \(m(0) = S_0\). Which function satisfies this?</p>`),
        options: [
          { value: 'exp', label: T`\(m(t) = S_0 e^{\mu t}\)` },
          { value: 'lin', label: T`\(m(t) = S_0(1 + \mu t)\)`, why: L(T`Ihre Ableitung ist \(S_0\mu\), eine Konstante – nicht \(\mu\,m(t)\).`, T`Its derivative is \(S_0\mu\), a constant – not \(\mu\,m(t)\).`) },
          { value: 'med', label: T`\(m(t) = S_0 e^{(\mu - \sigma^2/2)t}\)`, why: L(T`Das ist der Median. Seine Ableitung ist \((\mu - \tfrac12\sigma^2)\,m(t)\).`, T`That is the median. Its derivative is \((\mu - \tfrac12\sigma^2)\,m(t)\).`) }
        ],
        answer: 'exp',
        explain: L(T`<p>\((S_0 e^{\mu t})' = \mu S_0 e^{\mu t}\) (Werkzeuge 4). Also \(E[S_t] = S_0 e^{\mu t}\): Im Mittel wächst der Kurs mit \(\mu\), der typische Pfad (der Median) nur mit \(\mu - \tfrac12\sigma^2\).</p><p>Mit \(S_0 = ${MED.s0}\) €, \(\mu = ${tex(MED.mu)}\), \(\sigma = ${tex(MED.sig)}\) und \(t = ${MED.t}\): \(E[S_${MED.t}] = ${MED.s0} \cdot e^{${tex(MED.mu * MED.t)}} \approx ${tex(MEAN_ANS, 2)}\) €, der Median nur \(${MED.s0} \cdot e^{${tex(MED_EXP)}} \approx ${tex(MED_ANS, 2)}\) €. Ihr Verhältnis ist \(e^{\sigma^2 t/2} = e^{${tex(MED_RATIO_EXP)}} \approx ${tex(Math.exp(MED_RATIO_EXP), 2)}\): Je größer \(\sigma^2 t\), desto weiter liegen Mittelwert und Median auseinander.</p>`,
          T`<p>\((S_0 e^{\mu t})' = \mu S_0 e^{\mu t}\) (Toolkit 4). So \(E[S_t] = S_0 e^{\mu t}\): on average the price grows at \(\mu\), the typical path (the median) only at \(\mu - \tfrac12\sigma^2\).</p><p>With \(S_0\) = €${MED.s0}, \(\mu = ${tex(MED.mu)}\), \(\sigma = ${tex(MED.sig)}\) and \(t = ${MED.t}\): \(E[S_${MED.t}] = ${MED.s0} \cdot e^{${tex(MED.mu * MED.t)}} \approx ${tex(MEAN_ANS, 2)}\) euros, but the median is only \(${MED.s0} \cdot e^{${tex(MED_EXP)}} \approx ${tex(MED_ANS, 2)}\) euros. Their ratio is \(e^{\sigma^2 t/2} = e^{${tex(MED_RATIO_EXP)}} \approx ${tex(Math.exp(MED_RATIO_EXP), 2)}\): the larger \(\sigma^2 t\), the further apart mean and median lie.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Je 4000 simulierte Kurse \(S_t\) (Start 100 €, \(\mu = 0\)) als Histogramm. Grün: der Mittelwert 100 €, orange: der Median. Verändere \(\sigma\) und \(t\) und beobachte, wo die meisten Kurse landen.</p>`,
          T`<p>4000 simulated prices \(S_t\) (start €100, \(\mu = 0\)) as a histogram. Green: the mean of €100, orange: the median. Change \(\sigma\) and \(t\) and watch where most prices end up.</p>`),
        widget: lognormalHist,
        explain: L(T`<p>Der Mittelwert bleibt bei 100 €, der Median fällt auf \(100 \cdot e^{-\sigma^2 t/2}\). Mit wachsendem \(\sigma^2 t\) landen immer mehr Kurse unter dem Mittelwert.</p>`,
          T`<p>The mean stays at €100, the median falls to \(100 \cdot e^{-\sigma^2 t/2}\). As \(\sigma^2 t\) grows, more and more prices end up below the mean.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Histogramm von \(S_t\) mit Start 100 € und \(\mu = 0\): Der Mittelwert blieb bei 100 €, der Median lag darunter, bei \(\sigma = ${tex(0.5)}\) und \(t = 4\) bei etwa ${num(HIST_MED, 0)} €.`,
          T`Histogram of \(S_t\) with start €100 and \(\mu = 0\): the mean stayed at €100, the median lay below it, at about €${num(HIST_MED, 0)} for \(\sigma = ${tex(0.5)}\) and \(t = 4\).`),
        body: L('<p>Warum liegt der Mittelwert über dem Median?</p>', '<p>Why does the mean lie above the median?</p>'),
        options: [
          { value: 'tail', label: L('Wenige sehr hohe Kurse ziehen den Mittelwert nach oben; nach unten ist bei 0 Schluss', 'A few very high prices pull the mean up; downwards the price stops at 0') },
          { value: 'error', label: L('Die Simulation ist zu ungenau', 'The simulation is too imprecise'), why: L('Auch mit unendlich vielen Pfaden bliebe der Abstand: Mittelwert 100 €, Median 100 · e^(−σ²t/2).', 'Even with infinitely many paths the gap would remain: mean €100, median 100 · e^(−σ²t/2).') },
          { value: 'drift', label: L('Weil μ positiv ist', 'Because μ is positive'), why: L('Hier ist μ = 0. Der Abstand kommt allein von σ.', 'Here μ = 0. The gap comes from σ alone.') }
        ],
        answer: 'tail',
        explain: L('<p>Die Verteilung ist schief: Ein Kurs kann sich verdreifachen, aber höchstens um 100 % fallen. Wenige große Gewinner tragen den Mittelwert, während der typische Pfad darunter endet.</p>',
          '<p>The distribution is skewed: a price can triple, but it can fall by at most 100%. A few big winners carry the mean, while the typical path ends below it.</p>')
      },
      {
        type: 'number',
        given: LOGNORMAL_GIVEN,
        body: L(T`<p>\(S_0 = ${PROB.s0}\) €, \(\mu = ${tex(PROB.mu)}\), \(\sigma = ${tex(PROB.sig)}\). Wie wahrscheinlich steht der Kurs in einem Jahr über 100 €? Es ist \(\Phi(${tex(PROB_Z)}) \approx ${tex(PHI4(PROB_Z))}\) und \(\Phi(${tex(PROB_NAIVE_Z)}) \approx ${tex(PHI4(PROB_NAIVE_Z))}\).</p>`,
          T`<p>\(S_0\) = €${PROB.s0}, \(\mu = ${tex(PROB.mu)}\), \(\sigma = ${tex(PROB.sig)}\). How likely is the price to be above €100 in one year? You have \(\Phi(${tex(PROB_Z)}) \approx ${tex(PHI4(PROB_Z))}\) and \(\Phi(${tex(PROB_NAIVE_Z)}) \approx ${tex(PHI4(PROB_NAIVE_Z))}\).</p>`),
        answer: PROB_ANS,
        mistakes: distinct(PROB_ANS, [
          { value: round4(1 - PROB_ANS), message: L('Das ist die Wahrscheinlichkeit, unter 100 € zu enden.', 'That is the probability of ending below €100.') },
          { value: PHI4(PROB_NAIVE_Z), message: L('Hier fehlt −½σ² in der Drift: Mit μ − ½σ² = 0,08 ist z = −0,4.', 'This is missing −½σ² in the drift: with μ − ½σ² = 0.08, z = −0.4.') },
          { value: 0.5, message: L('Der Median liegt nicht bei 100 €, sondern bei 100 · e^0,08.', 'The median is not at €100 but at 100 · e^0.08.') }
        ]),
        scaffold: {
          body: L(T`<p>\(P(S_1 > 100) = P(\ln S_1 > \ln 100)\), und \(\ln S_1\) hat Mittelwert \(\ln 100 + ${tex(PROB_NU)}\) und Standardabweichung \(${tex(PROB.sig)}\). Welcher z-Wert gehört zu \(\ln 100\)?</p>`,
            T`<p>\(P(S_1 > 100) = P(\ln S_1 > \ln 100)\), and \(\ln S_1\) has mean \(\ln 100 + ${tex(PROB_NU)}\) and standard deviation \(${tex(PROB.sig)}\). Which z-value belongs to \(\ln 100\)?</p>`),
          options: [
            { value: 'a', label: T`\(z = -${tex(PROB_Z)}\)` },
            { value: 'b', label: T`\(z = ${tex(PROB_Z)}\)` },
            { value: 'c', label: T`\(z = -${tex(PROB_NAIVE_Z)}\)` }
          ],
          answer: 'a',
          explain: L(T`\((0 - ${tex(PROB_NU)})/${tex(PROB.sig)} = -${tex(PROB_Z)}\), und \(P(Z > -${tex(PROB_Z)}) = \Phi(${tex(PROB_Z)})\).`, T`\((0 - ${tex(PROB_NU)})/${tex(PROB.sig)} = -${tex(PROB_Z)}\), and \(P(Z > -${tex(PROB_Z)}) = \Phi(${tex(PROB_Z)})\).`)
        },
        explain: L(T`<p>\(\ln S_1\) hat Mittelwert \(\ln 100 + ${tex(PROB_NU)}\) und Standardabweichung \(${tex(PROB.sig)}\). Also \(P(S_1 > 100) = P(Z > -${tex(PROB_NU)}/${tex(PROB.sig)}) = \Phi(${tex(PROB_Z)}) \approx ${tex(PROB_ANS, 3)}\). Allgemein gilt</p>\[P(S_T > K) = \Phi\!\left(\frac{\ln(S_0/K) + (\mu - \tfrac12\sigma^2)T}{\sigma\sqrt T}\right).\]`,
          T`<p>\(\ln S_1\) has mean \(\ln 100 + ${tex(PROB_NU)}\) and standard deviation \(${tex(PROB.sig)}\). So \(P(S_1 > 100) = P(Z > -${tex(PROB_NU)}/${tex(PROB.sig)}) = \Phi(${tex(PROB_Z)}) \approx ${tex(PROB_ANS, 3)}\). In general,</p>\[P(S_T > K) = \Phi\!\left(\frac{\ln(S_0/K) + (\mu - \tfrac12\sigma^2)T}{\sigma\sqrt T}\right).\]`)
      },
      {
        type: 'number',
        given: L(T`Im Modell: \(E[S_t] = S_0 e^{\mu t}\) und Median \(S_0 e^{(\mu - \sigma^2/2)t}\).`, T`In the model: \(E[S_t] = S_0 e^{\mu t}\) and median \(S_0 e^{(\mu - \sigma^2/2)t}\).`),
        body: L(T`<p>Als Market Maker hältst du Inventar höchstens einen Tag. Der Mittelkurs hat im Modell \(\sigma = ${tex(MMDAY_SIG)}\) pro √Tag. Um wie viel Prozent liegt nach \(t = 1\) Tag der Mittelwert über dem Median (als Dezimalzahl oder mit %-Zeichen)?</p>`,
          T`<p>As a market maker you hold inventory for at most one day. In the model the mid-price has \(\sigma = ${tex(MMDAY_SIG)}\) per √day. By how many per cent does the mean lie above the median after \(t = 1\) day (as a decimal or with a % sign)?</p>`),
        answer: MMDAY_ANS,
        tol: { rel: 0.01, abs: 1e-7 },
        percentHint: false,
        answerText: L('≈ 0,0002 = 0,02 %', '≈ 0.0002 = 0.02%'),
        mistakes: [
          { value: Math.exp(2 * MMDAY_EXP) - 1, message: L('Die Exponenten unterscheiden sich um ½σ²t, nicht um σ²t.', 'The exponents differ by ½σ²t, not by σ²t.') },
          pctSlip(MMDAY_ANS)
        ],
        explain: L(T`<p>Mittelwert durch Median: \(e^{\sigma^2 t/2} = e^{${tex(MMDAY_EXP)}}\), also etwa \(${tex(MMDAY_EXP)}\), das sind 0,02 %. Für den Market Maker sind Mittelwert und Median praktisch gleich. Wer ein Jahr (250 Tage) hält, sieht dagegen \(e^{${tex(MMDAY_EXP * 250)}} - 1\), etwa ${pct(MMYEAR, 1)}.</p>`,
          T`<p>Mean over median: \(e^{\sigma^2 t/2} = e^{${tex(MMDAY_EXP)}}\), so about \(${tex(MMDAY_EXP)}\), which is 0.02%. For the market maker, mean and median are practically the same. Someone holding for a year (250 days), however, sees \(e^{${tex(MMDAY_EXP * 250)}} - 1\), about ${pct(MMYEAR, 1)}.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${NH3A.s0}\) €, \(\mu = ${tex(NH3A.mu)}\) und \(\sigma = ${tex(NH3A.sig)}\). Wie groß ist der Median von \(S_${NH3A.t}\), also nach ${NH3A.t} Jahren?</p>`,
          T`<p>A price follows a GBM with \(S_0\) = €${NH3A.s0}, \(\mu = ${tex(NH3A.mu)}\) and \(\sigma = ${tex(NH3A.sig)}\). What is the median of \(S_${NH3A.t}\), that is, after ${NH3A.t} years?</p>`),
        answer: NH3A_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(NH3A_ANS, [
          { value: NH3A_MEAN, message: L('Das ist der Erwartungswert. Der Median wächst nur mit μ − ½σ².', 'That is the expected value. The median grows only at μ − ½σ².') },
          { value: NH3A.s0 * Math.exp((NH3A.mu - NH3A.sig * NH3A.sig) * NH3A.t), message: L('Abgezogen wird ½σ², nicht σ².', 'Subtract ½σ², not σ².') },
          { value: NH3A.s0 * Math.exp(NH3A.mu - NH3A.sig * NH3A.sig / 2), message: L('Die Drift wirkt 4 Jahre lang: mal t.', 'The drift acts for 4 years: times t.') }
        ]),
        explain: L(T`<p>\(${NH3A.s0} \cdot e^{(${tex(NH3A.mu)} - ${tex(NH3A.sig * NH3A.sig / 2)}) \cdot ${NH3A.t}} = ${NH3A.s0} \cdot e^{${tex(NH3A_EXP)}} \approx ${tex(NH3A_ANS, 2)}\) €. Der Mittelwert wäre \(${NH3A.s0} \cdot e^{${tex(NH3A.mu * NH3A.t)}} \approx ${tex(NH3A_MEAN, 2)}\) €.</p>`,
          T`<p>\(${NH3A.s0} \cdot e^{(${tex(NH3A.mu)} - ${tex(NH3A.sig * NH3A.sig / 2)}) \cdot ${NH3A.t}} = ${NH3A.s0} \cdot e^{${tex(NH3A_EXP)}} \approx ${tex(NH3A_ANS, 2)}\) euros. The mean would be \(${NH3A.s0} \cdot e^{${tex(NH3A.mu * NH3A.t)}} \approx ${tex(NH3A_MEAN, 2)}\) euros.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Kurs einer Aktie folgt einer GBM mit \(\mu = ${tex(NH3B.mu)}\) und \(\sigma = ${tex(NH3B.sig)}\). Wie wahrscheinlich steht sie in ${NH3B.t} Jahren über ihrem heutigen Kurs? Es ist \(\Phi(${tex(NH3B_NAIVE_Z)}) \approx ${tex(PHI4(NH3B_NAIVE_Z))}\) und \(\Phi(${tex(NH3B_Z)}) \approx ${tex(PHI4(NH3B_Z))}\).</p>`,
          T`<p>The price of a share follows a GBM with \(\mu = ${tex(NH3B.mu)}\) and \(\sigma = ${tex(NH3B.sig)}\). How likely is it to stand above today’s price in ${NH3B.t} years? You have \(\Phi(${tex(NH3B_NAIVE_Z)}) \approx ${tex(PHI4(NH3B_NAIVE_Z))}\) and \(\Phi(${tex(NH3B_Z)}) \approx ${tex(PHI4(NH3B_Z))}\).</p>`),
        answer: NH3B_ANS,
        mistakes: distinct(NH3B_ANS, [
          { value: PHI4(NH3B_Z), message: L('Das ist die Wahrscheinlichkeit, darunter zu enden.', 'That is the probability of ending below it.') },
          { value: PHI4(NH3B_NAIVE_Z), message: L('Hier fehlt −½σ² in der Drift von ln S: Sie ist μ − ½σ² < 0.', 'This is missing −½σ² in the drift of ln S: it is μ − ½σ² < 0.') },
          { value: 0.5, message: L('Der Median liegt nicht beim heutigen Kurs.', 'The median is not at today’s price.') }
        ]),
        explain: L(T`<p>\(\ln(S_${NH3B.t}/S_0) \sim N\big((${tex(NH3B.mu)} - ${tex(NH3B.sig * NH3B.sig / 2)}) \cdot ${NH3B.t};\ ${tex(NH3B.sig * NH3B.sig)} \cdot ${NH3B.t}\big) = N(${tex(NH3B_M)};\ ${tex(NH3B_SD * NH3B_SD)})\). Also \(P(S_${NH3B.t} > S_0) = P(Z > ${tex(NH3B_Z)}) = 1 - ${tex(PHI4(NH3B_Z))} \approx ${tex(NH3B_ANS, 3)}\) – trotz positiver Drift. Im Mittel steht die Aktie aber beim \(e^{${tex(NH3B.mu * NH3B.t)}} \approx ${tex(Math.exp(NH3B.mu * NH3B.t), 2)}\)-Fachen des heutigen Kurses.</p>`,
          T`<p>\(\ln(S_${NH3B.t}/S_0) \sim N\big((${tex(NH3B.mu)} - ${tex(NH3B.sig * NH3B.sig / 2)}) \cdot ${NH3B.t},\ ${tex(NH3B.sig * NH3B.sig)} \cdot ${NH3B.t}\big) = N(${tex(NH3B_M)},\ ${tex(NH3B_SD * NH3B_SD)})\). So \(P(S_${NH3B.t} > S_0) = P(Z > ${tex(NH3B_Z)}) = 1 - ${tex(PHI4(NH3B_Z))} \approx ${tex(NH3B_ANS, 3)}\) – despite the positive drift. On average, though, the share stands at \(e^{${tex(NH3B.mu * NH3B.t)}} \approx ${tex(Math.exp(NH3B.mu * NH3B.t), 2)}\) times today’s price.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: Simulating GBM
  // =====================================================================

  const STEP = { s: 100, mu: 0.1, sig: 0.4, dt: 0.25, z: 1.5 };
  const STEP_ROOT = Math.sqrt(STEP.dt);
  const STEP_FACTOR = round6(1 + STEP.mu * STEP.dt + STEP.sig * STEP_ROOT * STEP.z);
  const EULER_ANS = round6(STEP.s * STEP_FACTOR);
  const EXACT_EXP = round6((STEP.mu - STEP.sig * STEP.sig / 2) * STEP.dt + STEP.sig * STEP_ROOT * STEP.z);
  const EXACT_ANS = STEP.s * Math.exp(EXACT_EXP);
  // Euler with μ = 0, σ = 0.8, Δt = 1: the factor 1 + 0.8·Z is negative for Z < −1.25.
  const NEG_SIG = 0.8;
  const NEG_Z = round6(-1 / NEG_SIG);
  const NEG_P = round4(1 - PHI4(-NEG_Z));
  const NEG_FINE = round6(-1 / (NEG_SIG * Math.sqrt(0.01)));
  const NH4A = { s: 60, mu: 0.05, sig: 0.3, dt: 0.25, z: -2 };
  const NH4A_EXP = round6((NH4A.mu - NH4A.sig * NH4A.sig / 2) * NH4A.dt + NH4A.sig * Math.sqrt(NH4A.dt) * NH4A.z);
  const NH4A_ANS = NH4A.s * Math.exp(NH4A_EXP);
  const NH4B = { sig: 0.6, k: 10 };
  const NH4B_ROOT = round6(1 / (NH4B.sig * NH4B.k));
  const NH4B_ANS = 1 / sq(NH4B.sig * NH4B.k);

  SL.registerCardLesson({
    id: 'm6-simulieren',
    area: AREA,
    level: 6,
    order: 4,
    title: L('GBM simulieren', 'Simulating GBM'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Programm simuliert eine GBM mit \(\mu = 0\) und \(\sigma = ${tex(NEG_SIG)}\) mit Euler–Maruyama aus Prozesse 8, in groben Schritten von einem Jahr. Kann dabei ein negativer Kurs herauskommen – obwohl eine GBM immer positiv bleibt?</p>`,
          T`<p>A program simulates a GBM with \(\mu = 0\) and \(\sigma = ${tex(NEG_SIG)}\) by Euler–Maruyama from Processes 8, in coarse steps of one year. Can a negative price come out – although a GBM always stays positive?</p>`),
        options: [
          { value: 'no', label: L('Nein – das Programm rechnet ja eine GBM', 'No – the program computes a GBM, after all'), why: L('Es rechnet nur eine Näherung der GBM, Schritt für Schritt.', 'It computes only an approximation of the GBM, step by step.') },
          { value: 'yes', label: L('Ja – die Näherung kann unter 0 springen', 'Yes – the approximation can jump below 0'), why: L('Gut gedacht.', 'Well reasoned.') },
          { value: 'round', label: L('Nur durch Rundungsfehler des Computers', 'Only through rounding errors of the computer'), why: L('Rundungsfehler sind winzig. Hier geht es um etwas Größeres.', 'Rounding errors are tiny. This is about something bigger.') }
        ],
        explain: L(T`<p>Ja. Ein Euler-Schritt multipliziert den Kurs mit einer Zahl, die bei sehr negativem \(Z_k\) selbst negativ ist. Wie oft das passiert, rechnest du gleich aus – und lernst einen Schritt kennen, dem das nie passiert.</p>`,
          T`<p>Yes. An Euler step multiplies the price by a number that is itself negative when \(Z_k\) is very negative. You will work out shortly how often that happens – and meet a step that never does this.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Euler–Maruyama setzt in jedem Schritt die aktuellen Werte ein (Prozesse 8): Für \(dX = a(X)\,dt + b(X)\,dW\) ist \(X_{k+1} = X_k + a(X_k)\,\Delta t + b(X_k)\sqrt{\Delta t}\,Z_k\). Was ist \(b(S_k)\) für die GBM \(dS = \mu S\,dt + \sigma S\,dW\)?</p>`,
          T`<p>Euler–Maruyama plugs in the current values at every step (Processes 8): for \(dX = a(X)\,dt + b(X)\,dW\) it uses \(X_{k+1} = X_k + a(X_k)\,\Delta t + b(X_k)\sqrt{\Delta t}\,Z_k\). What is \(b(S_k)\) for the GBM \(dS = \mu S\,dt + \sigma S\,dW\)?</p>`),
        options: [
          { value: 'sS', label: T`\(\sigma S_k\)` },
          { value: 's', label: T`\(\sigma\)`, why: L('Bei der GBM wächst das Rauschen mit dem Kurs; σ allein wäre das additive Modell.', 'In the GBM the noise grows with the price; σ alone would be the additive model.') },
          { value: 'mS', label: T`\(\mu S_k\)`, why: L(T`Das ist die Drift \(a(S_k)\).`, T`That is the drift \(a(S_k)\).`) },
          { value: 'sqrt', label: T`\(\sigma\sqrt{S_k}\)`, why: L(T`In \(dS\) steht \(\sigma S\), nicht \(\sigma\sqrt S\).`, T`\(dS\) contains \(\sigma S\), not \(\sigma\sqrt S\).`) }
        ],
        answer: 'sS',
        layout: 'grid',
        explain: L(T`<p>\(a(S) = \mu S\) und \(b(S) = \sigma S\). Ausgeklammert:</p>\[S_{k+1} = S_k\,\big(1 + \mu\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k\big).\]`,
          T`<p>\(a(S) = \mu S\) and \(b(S) = \sigma S\). Factored out:</p>\[S_{k+1} = S_k\,\big(1 + \mu\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k\big).\]`)
      },
      {
        type: 'number',
        given: L(T`Euler–Maruyama für die GBM: \(S_{k+1} = S_k\,(1 + \mu\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k)\).`, T`Euler–Maruyama for the GBM: \(S_{k+1} = S_k\,(1 + \mu\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k)\).`),
        body: L(T`<p>\(S_0 = ${STEP.s}\) €, \(\mu = ${tex(STEP.mu)}\), \(\sigma = ${tex(STEP.sig)}\), \(\Delta t = ${tex(STEP.dt)}\) Jahre und \(Z_0 = ${tex(STEP.z)}\). Wie groß ist \(S_1\)?</p>`,
          T`<p>\(S_0\) = €${STEP.s}, \(\mu = ${tex(STEP.mu)}\), \(\sigma = ${tex(STEP.sig)}\), \(\Delta t = ${tex(STEP.dt)}\) years and \(Z_0 = ${tex(STEP.z)}\). What is \(S_1\)?</p>`),
        answer: EULER_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(EULER_ANS, [
          { value: STEP.s * (1 + STEP.mu * STEP.dt + STEP.sig * STEP.dt * STEP.z), message: L('Der Zufallsteil braucht √Δt = 0,5, nicht Δt = 0,25.', 'The random part needs √Δt = 0.5, not Δt = 0.25.') },
          { value: STEP.s * (1 + STEP.mu + STEP.sig * STEP_ROOT * STEP.z), message: L('Die Drift wirkt nur für Δt: μ · Δt = 0,025.', 'The drift acts only for Δt: μ · Δt = 0.025.') },
          { value: STEP.s + STEP.mu * STEP.dt + STEP.sig * STEP_ROOT * STEP.z, message: L('Drift und Rauschen sind proportional zu S: Klammere S aus und multipliziere.', 'Drift and noise are proportional to S: factor out S and multiply.') }
        ]),
        explain: L(T`<p>\(S_1 = ${STEP.s} \cdot (1 + ${tex(STEP.mu * STEP.dt)} + ${tex(STEP.sig)} \cdot ${tex(STEP_ROOT)} \cdot ${tex(STEP.z)}) = ${STEP.s} \cdot ${tex(STEP_FACTOR)} = ${tex(EULER_ANS)}\) €.</p>`,
          T`<p>\(S_1 = ${STEP.s} \cdot (1 + ${tex(STEP.mu * STEP.dt)} + ${tex(STEP.sig)} \cdot ${tex(STEP_ROOT)} \cdot ${tex(STEP.z)}) = ${STEP.s} \cdot ${tex(STEP_FACTOR)} = ${tex(EULER_ANS)}\) euros.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(S_0 = ${STEP.s}\) €, \(\mu = ${tex(STEP.mu)}\), \(\sigma = ${tex(STEP.sig)}\), \(\Delta t = ${tex(STEP.dt)}\) Jahre, \(Z_0 = ${tex(STEP.z)}\); Euler–Maruyama ergab \(S_1 = ${tex(EULER_ANS, 2)}\) €.`,
          T`\(S_0\) = €${STEP.s}, \(\mu = ${tex(STEP.mu)}\), \(\sigma = ${tex(STEP.sig)}\), \(\Delta t = ${tex(STEP.dt)}\) years, \(Z_0 = ${tex(STEP.z)}\); Euler–Maruyama gave \(S_1 = ${tex(EULER_ANS, 2)}\) euros.`),
        body: L(T`<p>Die Lösung aus Lektion 2 gilt ab jedem Zeitpunkt neu, und \(W_{t+\Delta t} - W_t\) ist \(N(0, \Delta t)\)-verteilt, also \(\sqrt{\Delta t}\,Z\):</p>\[S_{t+\Delta t} = S_t\,\exp\!\big((\mu - \tfrac12\sigma^2)\Delta t + \sigma\sqrt{\Delta t}\,Z\big).\]<p>Wie groß ist \(S_1\) mit diesem exakten Schritt?</p>`,
          T`<p>The solution from lesson 2 holds afresh from any point in time, and \(W_{t+\Delta t} - W_t\) is \(N(0, \Delta t)\), so \(\sqrt{\Delta t}\,Z\):</p>\[S_{t+\Delta t} = S_t\,\exp\!\big((\mu - \tfrac12\sigma^2)\Delta t + \sigma\sqrt{\Delta t}\,Z\big).\]<p>What is \(S_1\) with this exact step?</p>`),
        answer: EXACT_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(EXACT_ANS, [
          { value: EULER_ANS, message: L('Das ist der Euler-Schritt. Der exakte Schritt nimmt die e-Funktion.', 'That is the Euler step. The exact step uses the exponential.') },
          { value: STEP.s * Math.exp(STEP.mu * STEP.dt + STEP.sig * STEP_ROOT * STEP.z), message: L('Im Exponenten fehlt −½σ²: Drift (μ − ½σ²)Δt.', 'The exponent is missing −½σ²: drift (μ − ½σ²)Δt.') },
          { value: STEP.s * Math.exp((STEP.mu + STEP.sig * STEP.sig / 2) * STEP.dt + STEP.sig * STEP_ROOT * STEP.z), message: L('Vorzeichen: −½σ², nicht +½σ².', 'Sign: −½σ², not +½σ².') }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist der Exponent \((\mu - \tfrac12\sigma^2)\,\Delta t + \sigma\sqrt{\Delta t}\,Z_0\)?</p>`, T`<p>What is the exponent \((\mu - \tfrac12\sigma^2)\,\Delta t + \sigma\sqrt{\Delta t}\,Z_0\)?</p>`),
          options: [
            { value: 'a', label: T`\(${tex(EXACT_EXP)}\)` },
            { value: 'b', label: T`\(${tex(round6(STEP.mu * STEP.dt + STEP.sig * STEP_ROOT * STEP.z))}\)` },
            { value: 'c', label: T`\(${tex(round6(STEP.sig * STEP_ROOT * STEP.z))}\)` }
          ],
          answer: 'a',
          explain: L(T`\(${tex(STEP.mu - STEP.sig * STEP.sig / 2)} \cdot ${tex(STEP.dt)} + ${tex(STEP.sig)} \cdot ${tex(STEP_ROOT)} \cdot ${tex(STEP.z)} = ${tex(EXACT_EXP)}\).`,
            T`\(${tex(STEP.mu - STEP.sig * STEP.sig / 2)} \cdot ${tex(STEP.dt)} + ${tex(STEP.sig)} \cdot ${tex(STEP_ROOT)} \cdot ${tex(STEP.z)} = ${tex(EXACT_EXP)}\).`)
        },
        explain: L(T`<p>\(S_1 = ${STEP.s} \cdot e^{${tex(EXACT_EXP)}} \approx ${tex(EXACT_ANS, 2)}\) € – gut 3 € mehr als mit Euler. Der exakte Wert ist die Lösung der SDE nach \(\Delta t\), Euler nur eine Näherung.</p>`,
          T`<p>\(S_1 = ${STEP.s} \cdot e^{${tex(EXACT_EXP)}} \approx ${tex(EXACT_ANS, 2)}\) euros – a good €3 more than with Euler. The exact value is the solution of the SDE after \(\Delta t\); Euler is only an approximation.</p>`)
      },
      {
        type: 'info',
        title: L('Der exakte Schritt', 'The exact step'),
        body: L(T`\[S_{k+1} = S_k \cdot \exp\!\big((\mu - \tfrac12\sigma^2)\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k\big)\]<p>Weil die Zuwächse von \(W\) genau \(N(0, \Delta t)\)-verteilt sind, haben die simulierten Kurse an den Gitterzeiten exakt die richtige Verteilung – wie grob das Gitter auch ist. Und weil \(e^x > 0\), wird kein Kurs negativ. Euler–Maruyama ist dagegen eine Näherung, die erst für kleine \(\Delta t\) gut wird.</p>`,
          T`\[S_{k+1} = S_k \cdot \exp\!\big((\mu - \tfrac12\sigma^2)\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k\big)\]<p>Because the increments of \(W\) are exactly \(N(0, \Delta t)\), the simulated prices at the grid times have exactly the right distribution – however coarse the grid. And because \(e^x > 0\), no price becomes negative. Euler–Maruyama, by contrast, is an approximation that only becomes good for small \(\Delta t\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Euler–Maruyama mit \(\mu = 0\), \(\sigma = ${tex(NEG_SIG)}\) und \(\Delta t = 1\): Jeder Schritt multipliziert den Kurs mit \(1 + ${tex(NEG_SIG)}\,Z_k\). Unter welcher Schwelle muss \(Z_k\) liegen, damit dieser Faktor negativ wird?</p>`,
          T`<p>Euler–Maruyama with \(\mu = 0\), \(\sigma = ${tex(NEG_SIG)}\) and \(\Delta t = 1\): every step multiplies the price by \(1 + ${tex(NEG_SIG)}\,Z_k\). Below which threshold must \(Z_k\) lie for this factor to be negative?</p>`),
        answer: NEG_Z,
        percentHint: false,
        mistakes: [
          { value: -NEG_SIG, message: L('Löse 1 + 0,8 · Z = 0 nach Z auf.', 'Solve 1 + 0.8 · Z = 0 for Z.') },
          { value: -NEG_Z, message: L('Vorzeichen: Der Faktor wird nur für negative Z negativ.', 'Sign: the factor only becomes negative for negative Z.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Gleichung legt die Schwelle fest?</p>`, T`<p>Which equation fixes the threshold?</p>`),
          options: [
            { value: 'a', label: T`\(1 + ${tex(NEG_SIG)}\,Z = 0\)` },
            { value: 'b', label: T`\(${tex(NEG_SIG)}\,Z = 0\)` },
            { value: 'c', label: T`\(1 + Z = ${tex(NEG_SIG)}\)` }
          ],
          answer: 'a',
          explain: L('Der Faktor ist genau dort 0, wo er sein Vorzeichen wechselt.', 'The factor is exactly 0 where it changes sign.')
        },
        explain: L(T`<p>\(1 + ${tex(NEG_SIG)}\,Z_k < 0 \iff Z_k < -1/${tex(NEG_SIG)} = ${tex(NEG_Z)}\).</p>`, T`<p>\(1 + ${tex(NEG_SIG)}\,Z_k < 0 \iff Z_k < -1/${tex(NEG_SIG)} = ${tex(NEG_Z)}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Euler–Maruyama mit \(\mu = 0\), \(\sigma = ${tex(NEG_SIG)}\), \(\Delta t = 1\) liefert einen negativen Kurs, sobald \(Z_k < ${tex(NEG_Z)}\); \(Z_k\) ist standardnormalverteilt.`,
          T`Euler–Maruyama with \(\mu = 0\), \(\sigma = ${tex(NEG_SIG)}\), \(\Delta t = 1\) gives a negative price as soon as \(Z_k < ${tex(NEG_Z)}\); \(Z_k\) is standard normal.`),
        body: L(T`<p>Wie wahrscheinlich ist das in einem einzelnen Schritt? Es ist \(\Phi(${tex(-NEG_Z)}) \approx ${tex(PHI4(-NEG_Z))}\).</p>`,
          T`<p>How likely is that in a single step? You have \(\Phi(${tex(-NEG_Z)}) \approx ${tex(PHI4(-NEG_Z))}\).</p>`),
        answer: NEG_P,
        mistakes: [
          { value: PHI4(-NEG_Z), message: L(T`Das ist \(P(Z < ${tex(-NEG_Z)})\). Gefragt ist \(P(Z < ${tex(NEG_Z)})\).`, T`That is \(P(Z < ${tex(-NEG_Z)})\). The question asks for \(P(Z < ${tex(NEG_Z)})\).`) }
        ],
        explain: L(T`<p>\(P(Z_k < ${tex(NEG_Z)}) = 1 - \Phi(${tex(-NEG_Z)}) \approx ${tex(NEG_P)}\): etwa jeder zehnte Schritt. Mit \(\Delta t = ${tex(0.01)}\) läge die Schwelle bei \(-1/(${tex(NEG_SIG)} \cdot ${tex(0.1)}) = ${tex(NEG_FINE)}\) – praktisch nie. Euler taugt also mit kleinen Schritten, der exakte Schritt mit jedem.</p>`,
          T`<p>\(P(Z_k < ${tex(NEG_Z)}) = 1 - \Phi(${tex(-NEG_Z)}) \approx ${tex(NEG_P)}\): about one step in ten. With \(\Delta t = ${tex(0.01)}\) the threshold would be \(-1/(${tex(NEG_SIG)} \cdot ${tex(0.1)}) = ${tex(NEG_FINE)}\) – practically never. So Euler works with small steps, the exact step with any step.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>10 Pfade mit \(\sigma = 1\) (sehr volatil), \(\mu = 0\), Start 100 €. Orange: der exakte Schritt auf dem feinsten Gitter (256 Schritte), die Punkte auf dem gewählten Gitter. Blau: Euler–Maruyama auf dem gewählten Gitter, mit derselben Brownschen Bewegung. Wähle verschiedene \(\Delta t\) und zieh neue Zufallszahlen.</p>`,
          T`<p>10 paths with \(\sigma = 1\) (very volatile), \(\mu = 0\), start €100. Orange: the exact step on the finest grid (256 steps), the dots on the chosen grid. Blue: Euler–Maruyama on the chosen grid, with the same Brownian motion. Choose different \(\Delta t\) and draw new random numbers.</p>`),
        widget: eulerVsExact,
        explain: L('<p>Grob weicht Euler deutlich ab und kann unter 0 fallen; je feiner das Gitter, desto näher kommt er Orange. Die orangen Punkte liegen auf jedem Gitter genau auf der orangen Kurve.</p>',
          '<p>On a coarse grid Euler deviates clearly and can fall below 0; the finer the grid, the closer it gets to orange. On every grid the orange dots lie exactly on the orange curve.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`10 Pfade mit \(\sigma = 1\): Euler–Maruyama auf Gittern mit \(\Delta t = 1/4,\ 1/16,\ 1/64,\ 1/256\) gegen den exakten Schritt, beide mit derselben Brownschen Bewegung.`,
          T`10 paths with \(\sigma = 1\): Euler–Maruyama on grids with \(\Delta t = 1/4,\ 1/16,\ 1/64,\ 1/256\) against the exact step, both with the same Brownian motion.`),
        body: L(T`<p>Was hast du beobachtet, als \(\Delta t\) kleiner wurde?</p>`, T`<p>What did you observe as \(\Delta t\) got smaller?</p>`),
        options: [
          { value: 'conv', label: L('Euler rückte immer näher an die exakten Werte; die exakten Punkte lagen auf jedem Gitter auf derselben Kurve', 'Euler moved closer and closer to the exact values; on every grid the exact dots lay on the same curve') },
          { value: 'both', label: L('Beide Verfahren veränderten sich gleich stark', 'Both methods changed by the same amount'), why: L('Die orangen Punkte blieben, wo sie waren: Der exakte Schritt hat keinen Gitterfehler.', 'The orange dots stayed where they were: the exact step has no grid error.') },
          { value: 'none', label: L('Euler blieb gleich weit weg', 'Euler stayed just as far away'), why: L('Schau auf die Abweichung in der Anzeige: Sie schrumpft mit Δt.', 'Look at the deviation in the readout: it shrinks with Δt.') }
        ],
        answer: 'conv',
        explain: L('<p>Euler hat einen Diskretisierungsfehler, der mit Δt schrumpft (Prozesse 8). Der exakte Schritt hat für die GBM keinen. Ein Modellfehler bliebe trotzdem: Ob der echte Kurs einer GBM folgt, sagt keine Simulation.</p>',
          '<p>Euler has a discretisation error that shrinks with Δt (Processes 8). For the GBM the exact step has none. A model error would remain all the same: no simulation tells you whether the real price follows a GBM.</p>')
      },
      {
        type: 'number',
        body: L('<p>Für deinen Risikobericht schätzt du per Simulation, wie wahrscheinlich der Mittelkurs in 5 Tagen unter deinem Verlustlimit liegt. Modell: GBM. Wie viele exakte Schritte brauchst du pro simuliertem Pfad, wenn nur der Kurs am Ende zählt?</p>',
          '<p>For your risk report you estimate by simulation how likely the mid-price is to be below your loss limit in 5 days. Model: GBM. How many exact steps do you need per simulated path if only the price at the end matters?</p>'),
        answer: 1,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 5, message: L('Der exakte Schritt hat keinen Gitterfehler: Ein Schritt über 5 Tage ist genauso exakt wie fünf Tagesschritte.', 'The exact step has no grid error: one step over 5 days is just as exact as five daily steps.') }
        ],
        explain: L(T`<p>Ein Schritt genügt: \(S_T = S_0 \exp\big((\mu - \tfrac12\sigma^2)T + \sigma\sqrt T\,Z\big)\). Anders bei einer Stop-Loss-Regel, die den ganzen Weg prüft: Dann brauchst du ein feines Gitter, sonst übersiehst du Unterschreitungen zwischen den Gitterpunkten (Prozesse 8).</p>`,
          T`<p>One step is enough: \(S_T = S_0 \exp\big((\mu - \tfrac12\sigma^2)T + \sigma\sqrt T\,Z\big)\). A stop-loss rule that checks the whole path is different: then you need a fine grid, or you miss crossings between the grid points (Processes 8).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Du simulierst eine GBM: \(S_k = ${NH4A.s}\) €, \(\mu = ${tex(NH4A.mu)}\), \(\sigma = ${tex(NH4A.sig)}\), \(\Delta t = ${tex(NH4A.dt)}\) Jahre, \(Z_k = ${tex(NH4A.z)}\). Wie groß ist \(S_{k+1}\) mit dem exakten Schritt?</p>`,
          T`<p>You simulate a GBM: \(S_k\) = €${NH4A.s}, \(\mu = ${tex(NH4A.mu)}\), \(\sigma = ${tex(NH4A.sig)}\), \(\Delta t = ${tex(NH4A.dt)}\) years, \(Z_k = ${tex(NH4A.z)}\). What is \(S_{k+1}\) with the exact step?</p>`),
        answer: NH4A_ANS,
        unit: '€',
        percentHint: false,
        mistakes: distinct(NH4A_ANS, [
          { value: NH4A.s * (1 + NH4A.mu * NH4A.dt + NH4A.sig * Math.sqrt(NH4A.dt) * NH4A.z), message: L('Das ist der Euler-Schritt. Der exakte Schritt nimmt die e-Funktion.', 'That is the Euler step. The exact step uses the exponential.') },
          { value: NH4A.s * Math.exp((NH4A.mu - NH4A.sig * NH4A.sig / 2) * NH4A.dt + NH4A.sig * NH4A.dt * NH4A.z), message: L('Der Zufallsteil braucht √Δt = 0,5, nicht Δt.', 'The random part needs √Δt = 0.5, not Δt.') },
          { value: NH4A.s * Math.exp((NH4A.mu + NH4A.sig * NH4A.sig / 2) * NH4A.dt + NH4A.sig * Math.sqrt(NH4A.dt) * NH4A.z), message: L('Vorzeichen: −½σ², nicht +½σ².', 'Sign: −½σ², not +½σ².') }
        ]),
        explain: L(T`<p>Exponent \((${tex(NH4A.mu)} - ${tex(NH4A.sig * NH4A.sig / 2)}) \cdot ${tex(NH4A.dt)} + ${tex(NH4A.sig)} \cdot ${tex(Math.sqrt(NH4A.dt))} \cdot (${tex(NH4A.z)}) = ${tex(NH4A_EXP, 5)}\), also \(S_{k+1} = ${NH4A.s} \cdot e^{${tex(NH4A_EXP, 5)}} \approx ${tex(NH4A_ANS, 2)}\) €.</p>`,
          T`<p>Exponent \((${tex(NH4A.mu)} - ${tex(NH4A.sig * NH4A.sig / 2)}) \cdot ${tex(NH4A.dt)} + ${tex(NH4A.sig)} \cdot ${tex(Math.sqrt(NH4A.dt))} \cdot (${tex(NH4A.z)}) = ${tex(NH4A_EXP, 5)}\), so \(S_{k+1} = ${NH4A.s} \cdot e^{${tex(NH4A_EXP, 5)}} \approx ${tex(NH4A_ANS, 2)}\) euros.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Euler–Maruyama für eine GBM mit \(\mu = 0\) und \(\sigma = ${tex(NH4B.sig)}\). Wie groß darf \(\Delta t\) (in Jahren) <strong>höchstens</strong> sein, damit ein negativer Kurs nur bei \(Z_k < -${NH4B.k}\) entstehen kann?</p>`,
          T`<p>Euler–Maruyama for a GBM with \(\mu = 0\) and \(\sigma = ${tex(NH4B.sig)}\). What is the <strong>largest</strong> \(\Delta t\) (in years) for which a negative price can arise only when \(Z_k < -${NH4B.k}\)?</p>`),
        answer: NH4B_ANS,
        percentHint: false,
        mistakes: [
          { value: NH4B_ROOT, message: L('Das ist √Δt. Quadriere noch.', 'That is √Δt. Now square it.') },
          { value: sq(NH4B.sig / NH4B.k), message: L('Die Schwelle ist −1/(σ√Δt). Setze σ√Δt = 1/10.', 'The threshold is −1/(σ√Δt). Set σ√Δt = 1/10.') }
        ],
        explain: L(T`<p>Der Faktor \(1 + ${tex(NH4B.sig)}\sqrt{\Delta t}\,Z_k\) wird negativ für \(Z_k < -1/(${tex(NH4B.sig)}\sqrt{\Delta t})\). Aus \(${tex(NH4B.sig)}\sqrt{\Delta t} = 1/${NH4B.k}\) folgt \(\sqrt{\Delta t} = 1/${Math.round(NH4B.sig * NH4B.k)}\), also \(\Delta t = 1/${Math.round(sq(NH4B.sig * NH4B.k))} \approx ${tex(NH4B_ANS, 4)}\) Jahre. Bei jedem kleineren \(\Delta t\) liegt die Schwelle noch weiter draußen, bei jedem größeren schon über \(-${NH4B.k}\).</p>`,
          T`<p>The factor \(1 + ${tex(NH4B.sig)}\sqrt{\Delta t}\,Z_k\) becomes negative for \(Z_k < -1/(${tex(NH4B.sig)}\sqrt{\Delta t})\). From \(${tex(NH4B.sig)}\sqrt{\Delta t} = 1/${NH4B.k}\) it follows that \(\sqrt{\Delta t} = 1/${Math.round(NH4B.sig * NH4B.k)}\), so \(\Delta t = 1/${Math.round(sq(NH4B.sig * NH4B.k))} \approx ${tex(NH4B_ANS, 4)}\) years. For every smaller \(\Delta t\) the threshold lies further out still, for every larger one already above \(-${NH4B.k}\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 5: σ is easy, μ is hard
  // =====================================================================

  const HOOK5 = { sig: 0.2, se: 0.02 };
  const HOOK5_T = Math.round(sq(HOOK5.sig / HOOK5.se));
  const TWO = { s0: 100, s1: 121, T: 2 };
  const NU_HAT = Math.log(TWO.s1 / TWO.s0) / TWO.T;
  const SE5 = { sig: 0.2, T: 4 };
  const SE5_ANS = round6(SE5.sig / Math.sqrt(SE5.T));
  const ANN = { s: 0.012, n: 250 };
  const ANN_ANS = ANN.s * Math.sqrt(ANN.n);
  const SEV = { sig: 0.2, n: 250 };
  const SEV_REL = 1 / Math.sqrt(2 * SEV.n);
  const SEV_ANS = SEV.sig * SEV_REL;
  const MMN_REL = 0.05;
  const MMN_ANS = Math.round(1 / (2 * MMN_REL * MMN_REL));
  const NH5A = { sig: 0.3, se: 0.05 };
  const NH5A_ANS = Math.round(sq(NH5A.sig / NH5A.se));
  const NH5B = { sig: 0.25, n: 208, years: 4 };
  const NH5B_ANS = NH5B.sig / Math.sqrt(2 * NH5B.n);
  const NH5B_DRIFT = round6(NH5B.sig / Math.sqrt(NH5B.years));

  SL.registerCardLesson({
    id: 'm6-schaetzen',
    area: AREA,
    level: 6,
    order: 5,
    title: L('σ ist leicht, μ ist schwer', 'σ is easy, μ is hard'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Eine Aktie hat die Volatilität \(\sigma = ${tex(HOOK5.sig)}\) pro Jahr. Du willst aus vergangenen Kursen schätzen, wie stark sie im Mittel pro Jahr wächst. Wie viele Jahre Kursdaten brauchst du, bis der Standardfehler deiner Schätzung nur noch \(${tex(HOOK5.se)}\) beträgt, also 2 Prozentpunkte? Schätze.</p>`,
          T`<p>A share has the volatility \(\sigma = ${tex(HOOK5.sig)}\) per year. You want to estimate from past prices how fast it grows per year on average. How many years of price data do you need until the standard error of your estimate is only \(${tex(HOOK5.se)}\), that is, 2 percentage points? Estimate.</p>`),
        slider: { label: L('Jahre Kursdaten', 'years of price data'), min: 1, max: 200, step: 1, value: 10, format: (v) => v + (v === 1 ? L(' Jahr', ' year') : L(' Jahre', ' years')) },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + v + (v === 1 ? ' Jahr' : ' Jahre') + '</strong>. Merk sie dir – in dieser Lektion rechnest du nach. Und ob du die Kurse täglich oder jede Minute abliest, spielt eine überraschende Rolle.',
            'Your estimate: <strong>' + v + (v === 1 ? ' year' : ' years') + '</strong>. Remember it – you will work it out in this lesson. And whether you read the prices daily or every minute plays a surprising role.');
        }
      },
      {
        type: 'choice',
        body: L(T`<p>Log-Renditen addieren sich (Lektion 2). Ein Jahr hat 250 Handelstage mit den Log-Renditen \(r_i = \ln(S_i/S_{i-1})\), \(i = 1, \dots, 250\). Was ist ihre Summe?</p>`,
          T`<p>Log returns add up (lesson 2). A year has 250 trading days with the log returns \(r_i = \ln(S_i/S_{i-1})\), \(i = 1, \dots, 250\). What is their sum?</p>`),
        options: [
          { value: 'ends', label: T`\(\ln(S_{250}/S_0)\)` },
          { value: 'diff', label: T`\(S_{250} - S_0\)`, why: L('Das wäre die Summe der Kursänderungen in Euro, nicht der Log-Renditen.', 'That would be the sum of the price changes in euros, not of the log returns.') },
          { value: 'path', label: L('Sie hängt vom ganzen Verlauf dazwischen ab', 'It depends on the whole path in between'), why: L(T`Die Zwischenkurse kürzen sich: \(\ln(S_1/S_0) + \ln(S_2/S_1) = \ln(S_2/S_0)\).`, T`The intermediate prices cancel: \(\ln(S_1/S_0) + \ln(S_2/S_1) = \ln(S_2/S_0)\).`) }
        ],
        answer: 'ends',
        explain: L(T`<p>\((\ln S_1 - \ln S_0) + (\ln S_2 - \ln S_1) + \dots + (\ln S_{250} - \ln S_{249}) = \ln S_{250} - \ln S_0\): Alle Zwischenkurse heben sich weg.</p>`,
          T`<p>\((\ln S_1 - \ln S_0) + (\ln S_2 - \ln S_1) + \dots + (\ln S_{250} - \ln S_{249}) = \ln S_{250} - \ln S_0\): all intermediate prices cancel.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Drift von \(\ln S\) heißt ab jetzt \(\nu = \mu - \tfrac12\sigma^2\) (gelesen „nü“). Wegen \(\ln S_T - \ln S_0 = \nu T + \sigma W_T\) schätzt man \(\hat\nu = (\ln S_T - \ln S_0)/T\). Ein Kurs stieg in \(T = ${TWO.T}\) Jahren von ${TWO.s0} € auf ${TWO.s1} €. Wie groß ist \(\hat\nu\)?</p>`,
          T`<p>From now on the drift of \(\ln S\) is called \(\nu = \mu - \tfrac12\sigma^2\) (read “nu”). Since \(\ln S_T - \ln S_0 = \nu T + \sigma W_T\), one estimates \(\hat\nu = (\ln S_T - \ln S_0)/T\). A price rose from €${TWO.s0} to €${TWO.s1} in \(T = ${TWO.T}\) years. What is \(\hat\nu\)?</p>`),
        answer: NU_HAT,
        percentHint: false,
        mistakes: distinct(NU_HAT, [
          pctSlip(NU_HAT),
          { value: (TWO.s1 / TWO.s0 - 1) / TWO.T, message: L('Das ist die einfache Rendite von 21 % durch 2. Gefragt ist die Log-Rendite pro Jahr.', 'That is the simple return of 21% divided by 2. The question asks for the log return per year.') },
          { value: Math.log(TWO.s1 / TWO.s0), message: L('Das ist die Log-Rendite der zwei Jahre zusammen. Teile durch T = 2.', 'That is the log return of the two years together. Divide by T = 2.') },
          { value: Math.sqrt(TWO.s1 / TWO.s0) - 1, message: L('Das ist die einfache Rendite pro Jahr (1,1 · 1,1 = 1,21). Gefragt ist die Log-Rendite pro Jahr.', 'That is the simple return per year (1.1 · 1.1 = 1.21). The question asks for the log return per year.') }
        ]),
        explain: L(T`<p>\(\hat\nu = \ln(${TWO.s1}/${TWO.s0})/${TWO.T} = \ln ${tex(TWO.s1 / TWO.s0)}/${TWO.T} \approx ${tex(NU_HAT)}\) pro Jahr. Dasselbe wie \(\ln ${tex(1.1)}\), denn \(${TWO.s1} = ${TWO.s0} \cdot ${tex(1.1)}^2\).</p>`,
          T`<p>\(\hat\nu = \ln(${TWO.s1}/${TWO.s0})/${TWO.T} = \ln ${tex(TWO.s1 / TWO.s0)}/${TWO.T} \approx ${tex(NU_HAT)}\) per year. The same as \(\ln ${tex(1.1)}\), because \(${TWO.s1} = ${TWO.s0} \cdot ${tex(1.1)}^2\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Aus Anfangs- und Endkurs über \(T = ${TWO.T}\) Jahre schätzt du \(\hat\nu = (\ln S_T - \ln S_0)/T\); die Summe aller Tages-Log-Renditen ist \(\ln S_T - \ln S_0\).`,
          T`From the first and the last price over \(T = ${TWO.T}\) years you estimate \(\hat\nu = (\ln S_T - \ln S_0)/T\); the sum of all daily log returns is \(\ln S_T - \ln S_0\).`),
        body: L('<p>Eine Kollegin hat zusätzlich jeden Tageskurs der zwei Jahre. Sie schätzt ν aus dem Mittelwert der 500 Tages-Log-Renditen, hochgerechnet aufs Jahr. Wird ihre Schätzung genauer als deine aus Anfangs- und Endkurs?</p>',
          '<p>A colleague also has every daily price of the two years. She estimates ν from the mean of the 500 daily log returns, scaled up to a year. Is her estimate more precise than yours from the first and last price?</p>'),
        options: [
          { value: 'same', label: L('Nein – sie erhält genau denselben Wert', 'No – she gets exactly the same value') },
          { value: 'better', label: L('Ja – mehr Daten, kleinerer Standardfehler', 'Yes – more data, smaller standard error'), why: L('Bei Mittelwerten unabhängiger Daten stimmt das sonst. Hier aber kürzen sich alle Zwischenkurse weg: Übrig bleiben Anfang und Ende.', 'For means of independent data that is usually true. But here all intermediate prices cancel: only the first and the last remain.') },
          { value: 'worse', label: L('Nein – sie wird sogar ungenauer', 'No – it even becomes less precise'), why: L('Sie erhält genau denselben Wert, also auch dieselbe Genauigkeit.', 'She gets exactly the same value, so also the same precision.') }
        ],
        answer: 'same',
        explain: L(T`<p>Mittelwert mal 250 Tage pro Jahr: \(\tfrac{1}{500}\sum r_i \cdot 250 = (\ln S_T - \ln S_0)/2 = \hat\nu\). Für die Drift zählen nur Anfang und Ende – und die Länge \(T\) dazwischen.</p>`,
          T`<p>Mean times 250 days per year: \(\tfrac{1}{500}\sum r_i \cdot 250 = (\ln S_T - \ln S_0)/2 = \hat\nu\). For the drift only the first and the last price count – and the length \(T\) in between.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus \(\ln S_T - \ln S_0 = \nu T + \sigma W_T\) folgt \(\hat\nu = \nu + \sigma W_T/T\). Wie groß ist der Standardfehler von \(\hat\nu\) bei \(\sigma = ${tex(SE5.sig)}\) und \(T = ${SE5.T}\) Jahren?</p>`,
          T`<p>From \(\ln S_T - \ln S_0 = \nu T + \sigma W_T\) it follows that \(\hat\nu = \nu + \sigma W_T/T\). What is the standard error of \(\hat\nu\) for \(\sigma = ${tex(SE5.sig)}\) and \(T = ${SE5.T}\) years?</p>`),
        answer: SE5_ANS,
        percentHint: false,
        mistakes: distinct(SE5_ANS, [
          pctSlip(SE5_ANS),
          { value: SE5.sig / SE5.T, message: L(T`\(W_T\) hat die Standardabweichung \(\sqrt T\), nicht \(T\): \(\sigma\sqrt T/T = \sigma/\sqrt T\).`, T`\(W_T\) has standard deviation \(\sqrt T\), not \(T\): \(\sigma\sqrt T/T = \sigma/\sqrt T\).`) },
          { value: SE5.sig * Math.sqrt(SE5.T), message: L('Geteilt wird noch durch T: σ√T/T.', 'You still divide by T: σ√T/T.') }
        ]),
        scaffold: {
          body: L(T`<p>Welche Standardabweichung hat \(\sigma W_T/T\)?</p>`, T`<p>What is the standard deviation of \(\sigma W_T/T\)?</p>`),
          options: [
            { value: 'a', label: T`\(\sigma\sqrt T/T = \sigma/\sqrt T\)` },
            { value: 'b', label: T`\(\sigma T/T = \sigma\)` },
            { value: 'c', label: T`\(\sigma/T\)` }
          ],
          answer: 'a',
          explain: L(T`\(W_T \sim N(0, T)\) hat die Standardabweichung \(\sqrt T\).`, T`\(W_T \sim N(0, T)\) has standard deviation \(\sqrt T\).`)
        },
        explain: L(T`<p>\(\sigma/\sqrt T = ${tex(SE5.sig)}/${tex(Math.sqrt(SE5.T))} = ${tex(SE5_ANS)}\): 10 Prozentpunkte, bei einer Drift von vielleicht 8 %. Für \(${tex(HOOK5.se)}\) braucht es \(\sqrt T = ${tex(HOOK5.sig)}/${tex(HOOK5.se)} = ${tex(HOOK5.sig / HOOK5.se)}\), also \(T = ${HOOK5_T}\) Jahre – die Antwort auf die Frage vom Anfang, egal wie oft du den Kurs abliest. \(\hat\mu = \hat\nu + \tfrac12\hat\sigma^2\) hat praktisch denselben Standardfehler, denn \(\hat\sigma\) kennt man sehr genau.</p>`,
          T`<p>\(\sigma/\sqrt T = ${tex(SE5.sig)}/${tex(Math.sqrt(SE5.T))} = ${tex(SE5_ANS)}\): 10 percentage points, for a drift of perhaps 8%. For \(${tex(HOOK5.se)}\) you need \(\sqrt T = ${tex(HOOK5.sig)}/${tex(HOOK5.se)} = ${tex(HOOK5.sig / HOOK5.se)}\), so \(T = ${HOOK5_T}\) years – the answer to the question from the start, however often you read the price. \(\hat\mu = \hat\nu + \tfrac12\hat\sigma^2\) has practically the same standard error, because \(\hat\sigma\) is known very precisely.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Tages-Log-Renditen sind \(N(\nu\,\Delta t,\ \sigma^2\Delta t)\)-verteilt mit \(\Delta t = 1/${ANN.n}\) Jahr. Aus einem Jahr Tagesdaten misst du ihre Standardabweichung \(s = ${tex(ANN.s)}\). Wie groß ist die Schätzung \(\hat\sigma\) pro Jahr?</p>`,
          T`<p>Daily log returns are \(N(\nu\,\Delta t,\ \sigma^2\Delta t)\) with \(\Delta t = 1/${ANN.n}\) year. From one year of daily data you measure their standard deviation \(s = ${tex(ANN.s)}\). What is the estimate \(\hat\sigma\) per year?</p>`),
        answer: ANN_ANS,
        percentHint: false,
        mistakes: distinct(ANN_ANS, [
          pctSlip(ANN_ANS),
          { value: ANN.s * ANN.n, message: L('Mit 250 malnehmen skaliert die Varianz, nicht die Standardabweichung: mal √250.', 'Multiplying by 250 scales the variance, not the standard deviation: times √250.') },
          { value: ANN.s, message: L('Das ist die Tages-Volatilität. Pro Jahr: mal √250.', 'That is the daily volatility. Per year: times √250.') },
          { value: ANN.s / Math.sqrt(ANN.n), message: L('Andersherum: σ̂ = s/√Δt = s · √250.', 'The other way round: σ̂ = s/√Δt = s · √250.') }
        ]),
        scaffold: {
          body: L(T`<p>Wie hängt die Standardabweichung einer Tages-Log-Rendite von \(\sigma\) ab?</p>`, T`<p>How does the standard deviation of a daily log return depend on \(\sigma\)?</p>`),
          options: [
            { value: 'a', label: T`\(\sigma\sqrt{\Delta t}\)` },
            { value: 'b', label: T`\(\sigma\,\Delta t\)` },
            { value: 'c', label: T`\(\sigma\)` }
          ],
          answer: 'a',
          explain: L(T`Varianz \(\sigma^2\Delta t\), also Standardabweichung \(\sigma\sqrt{\Delta t}\).`, T`Variance \(\sigma^2\Delta t\), so standard deviation \(\sigma\sqrt{\Delta t}\).`)
        },
        explain: L(T`<p>\(s \approx \sigma\sqrt{\Delta t}\), also \(\hat\sigma = s/\sqrt{\Delta t} = ${tex(ANN.s)} \cdot \sqrt{${ANN.n}} \approx ${tex(ANN_ANS, 3)}\), rund 19 % pro Jahr.</p>`,
          T`<p>\(s \approx \sigma\sqrt{\Delta t}\), so \(\hat\sigma = s/\sqrt{\Delta t} = ${tex(ANN.s)} \cdot \sqrt{${ANN.n}} \approx ${tex(ANN_ANS, 3)}\), about 19% per year.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>200 simulierte Jahre einer GBM mit \(\sigma = ${tex(EST.sig)}\) und \(\nu = ${tex(EST.nu)}\). In jedem Jahr wird der Kurs \(n\)-mal abgelesen; daraus werden \(\hat\sigma\) (oben) und \(\hat\nu\) (unten) geschätzt. Klicke „Feiner messen“: \(n = 12\) (monatlich), 52 (wöchentlich), 250 (täglich), 2000 (etwa stündlich).</p>`,
          T`<p>200 simulated years of a GBM with \(\sigma = ${tex(EST.sig)}\) and \(\nu = ${tex(EST.nu)}\). In each year the price is read \(n\) times; from these readings \(\hat\sigma\) (top) and \(\hat\nu\) (bottom) are estimated. Click “Measure more finely”: \(n = 12\) (monthly), 52 (weekly), 250 (daily), 2000 (about hourly).</p>`),
        widget: estimatesByFrequency,
        explain: L(T`<p>Die Schätzungen von \(\sigma\) ziehen sich mit jedem feineren Gitter enger zusammen. Die Schätzungen von \(\nu\) streuen immer gleich stark, mit Standardabweichung etwa \(\sigma/\sqrt 1 = ${tex(EST.sig)}\).</p>`,
          T`<p>The estimates of \(\sigma\) close in with every finer grid. The estimates of \(\nu\) always spread just as widely, with a standard deviation of about \(\sigma/\sqrt 1 = ${tex(EST.sig)}\).</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`200 simulierte Jahre einer GBM mit \(\sigma = ${tex(EST.sig)}\); Schätzungen von \(\sigma\) und \(\nu\) aus \(n = 12,\ 52,\ 250\) und \(2000\) Messungen pro Jahr.`,
          T`200 simulated years of a GBM with \(\sigma = ${tex(EST.sig)}\); estimates of \(\sigma\) and \(\nu\) from \(n = 12,\ 52,\ 250\) and \(2000\) readings per year.`),
        body: L('<p>Was geschah beim feineren Messen?</p>', '<p>What happened when measuring more finely?</p>'),
        options: [
          { value: 'sig', label: L('Nur die Schätzungen von σ wurden genauer', 'Only the estimates of σ became more precise') },
          { value: 'both', label: L('Beide wurden genauer', 'Both became more precise'), why: L('Die untere Verteilung (ν̂) blieb gleich breit: ν̂ hängt nur von Anfangs- und Endkurs ab.', 'The lower distribution (ν̂) stayed just as wide: ν̂ depends only on the first and the last price.') },
          { value: 'nu', label: L('Nur die Schätzungen von ν wurden genauer', 'Only the estimates of ν became more precise'), why: L('Umgekehrt: Die obere Verteilung (σ̂) zog sich zusammen.', 'The other way round: the upper distribution (σ̂) closed in.') }
        ],
        answer: 'sig',
        explain: L('<p>σ steckt in jeder einzelnen Rendite: mehr Renditen, mehr Information. ν steckt nur in der Gesamtbewegung über die Zeit: Mehr Information über ν gibt nur eine längere Geschichte.</p>',
          '<p>σ is in every single return: more returns, more information. ν is only in the overall move over time: only a longer history gives more information about ν.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Für normalverteilte Renditen gilt: \(\hat\sigma\) aus \(n\) Renditen hat den relativen Standardfehler etwa \(1/\sqrt{2n}\) – das zeigte die Tabelle der Simulation. Wie groß ist der Standardfehler von \(\hat\sigma\) bei \(\sigma = ${tex(SEV.sig)}\) und einem Jahr Tagesdaten, \(n = ${SEV.n}\)?</p>`,
          T`<p>For normal returns, \(\hat\sigma\) from \(n\) returns has a relative standard error of about \(1/\sqrt{2n}\) – the simulation’s table showed it. What is the standard error of \(\hat\sigma\) for \(\sigma = ${tex(SEV.sig)}\) and one year of daily data, \(n = ${SEV.n}\)?</p>`),
        answer: SEV_ANS,
        percentHint: false,
        mistakes: distinct(SEV_ANS, [
          pctSlip(SEV_ANS),
          { value: SEV.sig / Math.sqrt(SEV.n), message: L('Der Faktor 2 fehlt: 1/√(2n), nicht 1/√n.', 'The factor 2 is missing: 1/√(2n), not 1/√n.') },
          { value: SEV_REL, message: L('Das ist der relative Standardfehler. Mal σ = 0,2.', 'That is the relative standard error. Times σ = 0.2.') }
        ]),
        explain: L(T`<p>Relativ \(1/\sqrt{${2 * SEV.n}} \approx ${tex(SEV_REL, 4)}\), also \(${tex(SEV.sig)} \cdot ${tex(SEV_REL, 4)} \approx ${tex(SEV_ANS, 4)}\): Nach einem Jahr kennst du \(\sigma\) auf etwa \(\pm${tex(SEV_ANS, 3)}\), \(\nu\) nur auf \(\pm${tex(SEV.sig)}\). Woher \(1/\sqrt{2n}\)? \(\hat\sigma^2\) ist ein Mittelwert aus \(n\) quadrierten Renditen. Für \(Z \sim N(0, 1)\) ist \(\operatorname{Var}(Z^2) = 2\), also streut \(\hat\sigma^2\) relativ um \(\sqrt{2/n}\) – und die Wurzel halbiert relative Fehler.</p>`,
          T`<p>Relatively \(1/\sqrt{${2 * SEV.n}} \approx ${tex(SEV_REL, 4)}\), so \(${tex(SEV.sig)} \cdot ${tex(SEV_REL, 4)} \approx ${tex(SEV_ANS, 4)}\): after one year you know \(\sigma\) to about \(\pm${tex(SEV_ANS, 3)}\), but \(\nu\) only to \(\pm${tex(SEV.sig)}\). Where does \(1/\sqrt{2n}\) come from? \(\hat\sigma^2\) is a mean of \(n\) squared returns. For \(Z \sim N(0, 1)\), \(\operatorname{Var}(Z^2) = 2\), so \(\hat\sigma^2\) scatters by \(\sqrt{2/n}\) in relative terms – and the square root halves relative errors.</p>`)
      },
      {
        type: 'number',
        given: L(T`Relativer Standardfehler von \(\hat\sigma\) aus \(n\) Renditen: etwa \(1/\sqrt{2n}\).`, T`Relative standard error of \(\hat\sigma\) from \(n\) returns: about \(1/\sqrt{2n}\).`),
        body: L('<p>Du quotierst eine Aktie und willst ihre Volatilität σ für deine Spreads auf 5 % genau kennen (relativer Standardfehler). Wie viele Minuten-Log-Renditen brauchst du ungefähr?</p>',
          '<p>You quote a share and want to know its volatility σ to within 5% for your spreads (relative standard error). About how many one-minute log returns do you need?</p>'),
        answer: MMN_ANS,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: Math.round(1 / sq(MMN_REL)), message: L('Der Faktor 2 in 1/√(2n) fehlt.', 'The factor 2 in 1/√(2n) is missing.') },
          { value: Math.round(1 / (2 * MMN_REL)), message: L('Quadriere: √(2n) = 20, also 2n = 400.', 'Square it: √(2n) = 20, so 2n = 400.') }
        ],
        explain: L(T`<p>\(1/\sqrt{2n} = ${tex(MMN_REL)} \iff \sqrt{2n} = 20 \iff n = ${MMN_ANS}\): gut drei Handelsstunden. Darum schätzen Market Maker \(\sigma\) laufend aus frischen Intraday-Daten. Beliebig fein abzutasten hilft aber nicht: Auf Sekundenebene misst man zunehmend das Springen der Trades zwischen Bid und Ask statt der Bewegung des Mittelkurses (Märkte 4).</p>`,
          T`<p>\(1/\sqrt{2n} = ${tex(MMN_REL)} \iff \sqrt{2n} = 20 \iff n = ${MMN_ANS}\): a good three trading hours. That is why market makers estimate \(\sigma\) continuously from fresh intraday data. Sampling ever more finely does not help without limit, though: at the level of seconds you increasingly measure trades bouncing between bid and ask rather than the move of the mid-price (Markets 4).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Kurs einer Aktie folgt einer GBM mit \(\sigma = ${tex(NH5A.sig)}\). Wie viele Jahre Kursdaten brauchst du, bis der Standardfehler deiner Schätzung \(\hat\nu\) der Drift von \(\ln S\) nur noch \(${tex(NH5A.se)}\) beträgt?</p>`,
          T`<p>The price of a share follows a GBM with \(\sigma = ${tex(NH5A.sig)}\). How many years of price data do you need until the standard error of your estimate \(\hat\nu\) of the drift of \(\ln S\) is only \(${tex(NH5A.se)}\)?</p>`),
        answer: NH5A_ANS,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: Math.round(NH5A.sig / NH5A.se), message: L('Das ist √T. Quadriere noch.', 'That is √T. Now square it.') }
        ],
        explain: L(T`<p>\(\sigma/\sqrt T = ${tex(NH5A.se)} \iff \sqrt T = ${tex(NH5A.sig / NH5A.se)} \iff T = ${NH5A_ANS}\) Jahre – mit Tages-, Minuten- oder Sekundendaten gleichermaßen.</p>`,
          T`<p>\(\sigma/\sqrt T = ${tex(NH5A.se)} \iff \sqrt T = ${tex(NH5A.sig / NH5A.se)} \iff T = ${NH5A_ANS}\) years – with daily, minute or second data alike.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Aus vier Jahren Wochendaten (\(n = ${NH5B.n}\) Renditen) schätzt du \(\hat\sigma = ${tex(NH5B.sig)}\). Wie groß ist ungefähr sein Standardfehler?</p>`,
          T`<p>From four years of weekly data (\(n = ${NH5B.n}\) returns) you estimate \(\hat\sigma = ${tex(NH5B.sig)}\). Roughly what is its standard error?</p>`),
        answer: NH5B_ANS,
        percentHint: false,
        mistakes: distinct(NH5B_ANS, [
          pctSlip(NH5B_ANS),
          { value: NH5B.sig / Math.sqrt(NH5B.n), message: L('Der Faktor 2 fehlt: 1/√(2n).', 'The factor 2 is missing: 1/√(2n).') },
          { value: NH5B_DRIFT, message: L('Das wäre der Standardfehler der Drift über 4 Jahre, nicht der Volatilität.', 'That would be the standard error of the drift over 4 years, not of the volatility.') },
          { value: 1 / Math.sqrt(2 * NH5B.n), message: L('Das ist der relative Standardfehler. Mal σ̂ = 0,25.', 'That is the relative standard error. Times σ̂ = 0.25.') }
        ]),
        explain: L(T`<p>\(${tex(NH5B.sig)}/\sqrt{2 \cdot ${NH5B.n}} = ${tex(NH5B.sig)}/\sqrt{${2 * NH5B.n}} \approx ${tex(NH5B_ANS, 4)}\): \(\sigma\) liegt etwa bei \(${tex(NH5B.sig)} \pm ${tex(NH5B_ANS, 3)}\). Die Drift über dieselben vier Jahre hätte den Standardfehler \(${tex(NH5B.sig)}/2 = ${tex(NH5B_DRIFT)}\) – zehnmal so viel.</p>`,
          T`<p>\(${tex(NH5B.sig)}/\sqrt{2 \cdot ${NH5B.n}} = ${tex(NH5B.sig)}/\sqrt{${2 * NH5B.n}} \approx ${tex(NH5B_ANS, 4)}\): \(\sigma\) lies at about \(${tex(NH5B.sig)} \pm ${tex(NH5B_ANS, 3)}\). The drift over the same four years would have the standard error \(${tex(NH5B.sig)}/2 = ${tex(NH5B_DRIFT)}\) – ten times as much.</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks (difficulty 1–3)
  // =====================================================================

  const PRICES = [8, 12, 20, 25, 40, 60, 80, 120, 250, 400];
  const DAY_VOLS = [0.01, 0.012, 0.015, 0.02, 0.025, 0.03];
  const MUS = [0.04, 0.05, 0.06, 0.08, 0.1, 0.12];
  const SIGS = [0.2, 0.25, 0.3, 0.4, 0.5];
  const YEARS = (t) => (t === 1 ? L('Jahr', 'year') : L('Jahren', 'years'));

  // D1: the euro risk of one share until tomorrow.
  function euroSdTask(rng) {
    const s = rng.pick(PRICES);
    const v = rng.pick(DAY_VOLS);
    const ans = round6(s * v);
    return {
      prompt: L(`<p>Eine Aktie kostet ${s} €. Ihre Tagesrendite hat eine Standardabweichung von ${pct(v, 1)}. Wie groß ist die Standardabweichung ihrer Kursänderung bis morgen, in Euro?</p>`,
        `<p>A share costs €${s}. Its daily return has a standard deviation of ${pct(v, 1)}. What is the standard deviation of its price change until tomorrow, in euros?</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [L(T`Die Kursänderung ist \(\Delta S = S \cdot R\): Ihre Standardabweichung wächst mit dem Kurs.`, T`The price change is \(\Delta S = S \cdot R\): its standard deviation grows with the price.`)],
      solution: L(T`\(${s} \cdot ${tex(v)} = ${tex(ans)}\) €.`, T`\(${s} \cdot ${tex(v)} = ${tex(ans)}\) euros.`),
      mistakes: distinct(ans, [
        { value: v, message: L('Das ist die Standardabweichung der Rendite. In Euro: mal Kurs.', 'That is the standard deviation of the return. In euros: times the price.') },
        { value: round6(s * v * 100), message: L(`${pct(v, 1)} sind ${num(v, 3)}, nicht ${num(v * 100, 1)}.`, `${pct(v, 1)} is ${num(v, 3)}, not ${num(v * 100, 1)}.`) }
      ])
    };
  }

  // D1: the drift of ln S.
  function logDriftTask(rng) {
    const p = until(() => ({ mu: rng.pick([0.02, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15]), sig: rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]) }),
      (q) => Math.abs(q.mu - q.sig * q.sig / 2) >= 0.005, { mu: 0.1, sig: 0.2 });
    const half = round6(p.sig * p.sig / 2);
    const ans = round6(p.mu - half);
    return {
      prompt: L(T`<p>Ein Kurs folgt einer GBM mit \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\) (Zeit in Jahren). Welche Drift pro Jahr hat \(\ln S\)?</p>`,
        T`<p>A price follows a GBM with \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\) (time in years). What drift per year does \(\ln S\) have?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`Itô für \(f(S) = \ln S\): \(f' = 1/S\), \(f'' = -1/S^2\), \((dS)^2 = \sigma^2 S^2\,dt\).`, T`Itô for \(f(S) = \ln S\): \(f' = 1/S\), \(f'' = -1/S^2\), \((dS)^2 = \sigma^2 S^2\,dt\).`)],
      solution: L(T`\(d(\ln S) = (\mu - \tfrac12\sigma^2)\,dt + \sigma\,dW\), also \(${tex(p.mu)} - \tfrac12 \cdot ${tex(p.sig)}^2 = ${tex(p.mu)} - ${tex(half, 5)} = ${tex(ans, 5)}\) pro Jahr.` + (ans < 0 ? ' Negativ: Der typische Kurs fällt, obwohl μ > 0.' : ''),
        T`\(d(\ln S) = (\mu - \tfrac12\sigma^2)\,dt + \sigma\,dW\), so \(${tex(p.mu)} - \tfrac12 \cdot ${tex(p.sig)}^2 = ${tex(p.mu)} - ${tex(half, 5)} = ${tex(ans, 5)}\) per year.` + (ans < 0 ? ' Negative: the typical price falls although μ > 0.' : '')),
      mistakes: distinct(ans, [
        { value: p.mu, message: L('Der Itô-Term −½σ² fehlt.', 'The Itô term −½σ² is missing.') },
        { value: round6(p.mu - p.sig * p.sig), message: L('Abgezogen wird ½σ², nicht σ².', 'Subtract ½σ², not σ².') },
        { value: round6(p.mu + half), message: L('Vorzeichen: f″(S) = −1/S² ist negativ.', 'Sign: f″(S) = −1/S² is negative.') },
        pctSlip(ans)
      ])
    };
  }

  function gbmParams(rng) {
    return { s0: rng.pick([20, 40, 50, 80, 100, 200]), mu: rng.pick(MUS), sig: rng.pick(SIGS), t: rng.int(2, 5) };
  }

  // D1: the median of S_t.
  function medianTask(rng) {
    let p, half, expo, ans;
    do { // drawn again when the median stays within rounding of S_0 (μ = ½σ²): S_0 itself would count as right
      p = gbmParams(rng);
      half = round6(p.sig * p.sig / 2);
      expo = round6((p.mu - half) * p.t);
      ans = p.s0 * Math.exp(expo);
    } while (SL.ui.isCorrect(p.s0, { answer: ans }));
    return {
      prompt: L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${p.s0}\) €, \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\). Wie groß ist der Median von \(S_t\) nach \(t = ${p.t}\) Jahren?</p>`,
        T`<p>A price follows a GBM with \(S_0\) = €${p.s0}, \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\). What is the median of \(S_t\) after \(t = ${p.t}\) years?</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [L(T`\(\ln S_t\) ist normalverteilt mit Mittelwert \(\ln S_0 + (\mu - \tfrac12\sigma^2)t\); der Median von \(S_t\) ist \(e^{\text{dieser Mittelwert}}\).`, T`\(\ln S_t\) is normal with mean \(\ln S_0 + (\mu - \tfrac12\sigma^2)t\); the median of \(S_t\) is \(e^{\text{that mean}}\).`)],
      solution: L(T`\(${p.s0} \cdot e^{(${tex(p.mu)} - ${tex(half, 5)}) \cdot ${p.t}} = ${p.s0} \cdot e^{${tex(expo, 5)}} \approx ${tex(ans, 2)}\) €.`,
        T`\(${p.s0} \cdot e^{(${tex(p.mu)} - ${tex(half, 5)}) \cdot ${p.t}} = ${p.s0} \cdot e^{${tex(expo, 5)}} \approx ${tex(ans, 2)}\) euros.`),
      mistakes: distinct(ans, [
        { value: p.s0 * Math.exp(p.mu * p.t), message: L('Das ist der Erwartungswert. Der Median wächst nur mit μ − ½σ².', 'That is the expected value. The median grows only at μ − ½σ².') },
        { value: p.s0 * Math.exp((p.mu - p.sig * p.sig) * p.t), message: L('Abgezogen wird ½σ², nicht σ².', 'Subtract ½σ², not σ².') },
        { value: p.s0 * Math.exp(p.mu - half), message: L(`Die Drift wirkt ${p.t} Jahre lang: mal t.`, `The drift acts for ${p.t} years: times t.`) }
      ])
    };
  }

  // D1: the mean of S_t.
  function meanTask(rng) {
    const p = gbmParams(rng);
    const ans = p.s0 * Math.exp(p.mu * p.t);
    return {
      prompt: L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${p.s0}\) €, \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\). Wie groß ist der Erwartungswert \(E[S_t]\) nach \(t = ${p.t}\) Jahren?</p>`,
        T`<p>A price follows a GBM with \(S_0\) = €${p.s0}, \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\). What is the expected value \(E[S_t]\) after \(t = ${p.t}\) years?</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [L(T`Der \(dW\)-Teil hat Erwartungswert 0, also \(m'(t) = \mu\,m(t)\).`, T`The \(dW\) part has expectation 0, so \(m'(t) = \mu\,m(t)\).`)],
      solution: L(T`\(E[S_t] = S_0 e^{\mu t} = ${p.s0} \cdot e^{${tex(p.mu * p.t)}} \approx ${tex(ans, 2)}\) € – \(\sigma\) spielt keine Rolle.`,
        T`\(E[S_t] = S_0 e^{\mu t} = ${p.s0} \cdot e^{${tex(p.mu * p.t)}} \approx ${tex(ans, 2)}\) euros – \(\sigma\) plays no role.`),
      mistakes: distinct(ans, [
        { value: p.s0 * Math.exp((p.mu - p.sig * p.sig / 2) * p.t), message: L('Das ist der Median. Der Erwartungswert wächst mit μ, ohne −½σ².', 'That is the median. The expected value grows at μ, without −½σ².') },
        { value: p.s0 * (1 + p.mu * p.t), message: L('Exponentiell, nicht linear: e^(μt), nicht 1 + μt.', 'Exponential, not linear: e^(μt), not 1 + μt.') },
        { value: p.s0 * Math.exp((p.mu + p.sig * p.sig / 2) * p.t), message: L('Auch +½σ² gehört nicht hinein: Der Erwartungswert wächst genau mit μ.', '+½σ² does not belong there either: the expected value grows exactly at μ.') }
      ])
    };
  }

  // D1: the standard error of the drift estimate.
  function driftSeTask(rng) {
    const sig = rng.pick([0.15, 0.2, 0.25, 0.3, 0.4]);
    const years = rng.pick([4, 9, 16, 25, 36, 64, 100]);
    const ans = round6(sig / Math.sqrt(years));
    return {
      prompt: L(T`<p>Ein Kurs folgt einer GBM mit \(\sigma = ${tex(sig)}\). Du schätzt die Drift \(\nu\) von \(\ln S\) aus ${years} Jahren täglicher Kurse. Wie groß ist der Standardfehler von \(\hat\nu\)?</p>`,
        T`<p>A price follows a GBM with \(\sigma = ${tex(sig)}\). You estimate the drift \(\nu\) of \(\ln S\) from ${years} years of daily prices. What is the standard error of \(\hat\nu\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`\(\hat\nu = (\ln S_T - \ln S_0)/T = \nu + \sigma W_T/T\): Nur Anfang und Ende zählen.`, T`\(\hat\nu = (\ln S_T - \ln S_0)/T = \nu + \sigma W_T/T\): only the start and the end count.`)],
      solution: L(T`\(\sigma/\sqrt T = ${tex(sig)}/\sqrt{${years}} = ${tex(ans, 5)}\) – egal, wie oft am Tag der Kurs abgelesen wird.`,
        T`\(\sigma/\sqrt T = ${tex(sig)}/\sqrt{${years}} = ${tex(ans, 5)}\) – however often per day the price is read.`),
      mistakes: distinct(ans, [
        { value: round6(sig / years), message: L('W_T hat die Standardabweichung √T, nicht T.', 'W_T has standard deviation √T, not T.') },
        { value: round6(sig * Math.sqrt(years)), message: L('Geteilt wird noch durch T: σ√T/T = σ/√T.', 'You still divide by T: σ√T/T = σ/√T.') },
        { value: round6(sig / Math.sqrt(250 * years)), message: L('Die Zahl der Tage hilft der Drift nicht: Die Zwischenkurse kürzen sich weg.', 'The number of days does not help the drift: the intermediate prices cancel.') },
        pctSlip(ans)
      ])
    };
  }

  // D2: the price from the solution formula, given W_t.
  function solutionTask(rng) {
    let p, half, expo, ans;
    do { // drawn again when drift and noise cancel and the price stays within rounding of S_0
      p = { s0: rng.pick([50, 80, 100, 120, 200]), mu: rng.pick(MUS), sig: rng.pick([0.2, 0.3, 0.4, 0.5]), t: rng.int(1, 4), w: rng.pick([-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2]) };
      half = round6(p.sig * p.sig / 2);
      expo = round6((p.mu - half) * p.t + p.sig * p.w);
      ans = p.s0 * Math.exp(expo);
    } while (SL.ui.isCorrect(p.s0, { answer: ans }));
    const linear = p.s0 * (1 + p.mu * p.t + p.sig * p.w);
    return {
      prompt: L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${p.s0}\) €, \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\). Nach \(t = ${p.t}\) ${p.t === 1 ? 'Jahr' : 'Jahren'} steht die Brownsche Bewegung bei \(W_t = ${tex(p.w)}\). Wo steht der Kurs?</p>`,
        T`<p>A price follows a GBM with \(S_0\) = €${p.s0}, \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\). After \(t = ${p.t}\) ${p.t === 1 ? 'year' : 'years'} the Brownian motion stands at \(W_t = ${tex(p.w)}\). Where does the price stand?</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [L(T`\(S_t = S_0 \exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\).`, T`\(S_t = S_0 \exp\big((\mu - \tfrac12\sigma^2)t + \sigma W_t\big)\).`)],
      solution: L(T`Exponent \((${tex(p.mu)} - ${tex(half, 5)}) \cdot ${p.t} + ${tex(p.sig)} \cdot ${br(p.w)} = ${tex(expo, 5)}\), also \(S_t = ${p.s0} \cdot e^{${tex(expo, 5)}} \approx ${tex(ans, 2)}\) €.`,
        T`Exponent \((${tex(p.mu)} - ${tex(half, 5)}) \cdot ${p.t} + ${tex(p.sig)} \cdot ${br(p.w)} = ${tex(expo, 5)}\), so \(S_t = ${p.s0} \cdot e^{${tex(expo, 5)}} \approx ${tex(ans, 2)}\) euros.`),
      mistakes: distinct(ans, [
        { value: p.s0 * Math.exp(p.mu * p.t + p.sig * p.w), message: L('Die Itô-Korrektur −½σ²t fehlt im Exponenten.', 'The Itô correction −½σ²t is missing from the exponent.') },
        { value: p.s0 * Math.exp((p.mu + half) * p.t + p.sig * p.w), message: L('Vorzeichen: −½σ², nicht +½σ².', 'Sign: −½σ², not +½σ².') },
        p.t > 1 ? { value: p.s0 * Math.exp((p.mu - half) * p.t + p.sig * Math.sqrt(p.t) * p.w), message: L('W_t ist schon der Wert der Brownschen Bewegung – nicht noch mit √t multiplizieren.', 'W_t already is the value of the Brownian motion – do not multiply it by √t again.') } : null,
        linear > 0 ? { value: linear, message: L('Das ist ein einziger linearer Schritt, nicht die Lösung. Nimm die e-Funktion.', 'That is a single linear step, not the solution. Use the exponential.') } : null
      ])
    };
  }

  // D2: one Euler–Maruyama or one exact step of a GBM.
  function stepTask(rng) {
    const fallback = { s: 100, mu: 0.1, sig: 0.4, dt: 0.25, z: 1.5, exact: true };
    const p = until(() => ({ s: rng.pick([20, 50, 80, 100, 150]), mu: rng.pick([0.05, 0.08, 0.1]), sig: rng.pick([0.3, 0.4, 0.5, 0.6]), dt: rng.pick([0.25, 1]), z: rng.pick([-2, -1.5, -1, 1, 1.5, 2]), exact: rng.bernoulli(0.5) }),
      (q) => {
        const eu = 1 + q.mu * q.dt + q.sig * Math.sqrt(q.dt) * q.z;
        const ex = Math.exp((q.mu - q.sig * q.sig / 2) * q.dt + q.sig * Math.sqrt(q.dt) * q.z);
        return eu > 0.2 && Math.abs(ex - eu) / ex > 0.025;
      }, fallback);
    const root = Math.sqrt(p.dt);
    const half = round6(p.sig * p.sig / 2);
    const factor = round6(1 + p.mu * p.dt + p.sig * root * p.z);
    const euler = round6(p.s * factor);
    const expo = round6((p.mu - half) * p.dt + p.sig * root * p.z);
    const exact = p.s * Math.exp(expo);
    const ans = p.exact ? exact : euler;
    const data = T`\(S_k = ${p.s}\)`;
    const dataEn = T`\(S_k\) = €${p.s}`;
    const rest = T`\(\mu = ${tex(p.mu)}\), \(\sigma = ${tex(p.sig)}\), \(\Delta t = ${tex(p.dt)}\), \(Z_k = ${tex(p.z)}\)`;
    return {
      prompt: p.exact
        ? L(`<p>Ein Kurs folgt einer GBM: ${data} €, ${rest} (Zeit in Jahren). Wie groß ist \\(S_{k+1}\\) mit dem exakten Schritt?</p>`, `<p>A price follows a GBM: ${dataEn}, ${rest} (time in years). What is \\(S_{k+1}\\) with the exact step?</p>`)
        : L(`<p>Ein Kurs folgt einer GBM: ${data} €, ${rest} (Zeit in Jahren). Wie groß ist \\(S_{k+1}\\) mit einem Euler–Maruyama-Schritt?</p>`, `<p>A price follows a GBM: ${dataEn}, ${rest} (time in years). What is \\(S_{k+1}\\) with one Euler–Maruyama step?</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [p.exact
        ? L(T`\(S_{k+1} = S_k \exp\big((\mu - \tfrac12\sigma^2)\Delta t + \sigma\sqrt{\Delta t}\,Z_k\big)\).`, T`\(S_{k+1} = S_k \exp\big((\mu - \tfrac12\sigma^2)\Delta t + \sigma\sqrt{\Delta t}\,Z_k\big)\).`)
        : L(T`\(S_{k+1} = S_k\,(1 + \mu\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k)\).`, T`\(S_{k+1} = S_k\,(1 + \mu\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k)\).`)],
      solution: p.exact
        ? L(T`Exponent \((${tex(p.mu)} - ${tex(half, 5)}) \cdot ${tex(p.dt)} + ${tex(p.sig)} \cdot ${tex(root)} \cdot ${br(p.z)} = ${tex(expo, 5)}\), also \(S_{k+1} = ${p.s} \cdot e^{${tex(expo, 5)}} \approx ${tex(exact, 2)}\) €. Euler gäbe \(${tex(euler, 2)}\) €.`,
          T`Exponent \((${tex(p.mu)} - ${tex(half, 5)}) \cdot ${tex(p.dt)} + ${tex(p.sig)} \cdot ${tex(root)} \cdot ${br(p.z)} = ${tex(expo, 5)}\), so \(S_{k+1} = ${p.s} \cdot e^{${tex(expo, 5)}} \approx ${tex(exact, 2)}\) euros. Euler would give \(${tex(euler, 2)}\) euros.`)
        : L(T`\(S_{k+1} = ${p.s} \cdot (1 + ${tex(p.mu * p.dt)} + ${tex(p.sig)} \cdot ${tex(root)} \cdot ${br(p.z)}) = ${p.s} \cdot ${tex(factor, 5)} = ${tex(euler, 3)}\) €. Der exakte Schritt gäbe \(${tex(exact, 2)}\) €.`,
          T`\(S_{k+1} = ${p.s} \cdot (1 + ${tex(p.mu * p.dt)} + ${tex(p.sig)} \cdot ${tex(root)} \cdot ${br(p.z)}) = ${p.s} \cdot ${tex(factor, 5)} = ${tex(euler, 3)}\) euros. The exact step would give \(${tex(exact, 2)}\) euros.`),
      mistakes: distinct(ans, p.exact ? [
        { value: euler, message: L('Das ist der Euler-Schritt. Der exakte Schritt nimmt die e-Funktion.', 'That is the Euler step. The exact step uses the exponential.') },
        { value: p.s * Math.exp(p.mu * p.dt + p.sig * root * p.z), message: L('Im Exponenten fehlt −½σ²Δt.', 'The exponent is missing −½σ²Δt.') },
        { value: p.s * Math.exp((p.mu - half) * p.dt + p.sig * p.dt * p.z), message: L('Der Zufallsteil braucht √Δt, nicht Δt.', 'The random part needs √Δt, not Δt.') }
      ] : [
        { value: exact, message: L('Das ist der exakte Schritt. Gefragt ist Euler–Maruyama.', 'That is the exact step. The question asks for Euler–Maruyama.') },
        { value: p.s * (1 + p.mu * p.dt + p.sig * p.dt * p.z), message: L('Der Zufallsteil braucht √Δt, nicht Δt.', 'The random part needs √Δt, not Δt.') },
        { value: p.s * (1 + p.mu + p.sig * root * p.z), message: L('Die Drift wirkt nur für Δt: μ · Δt.', 'The drift acts only for Δt: μ · Δt.') }
      ])
    };
  }

  // D2: P(S_T > K) or P(S_T < K) through the normal distribution of ln S_T; z is a clean value whose Φ is given.
  function probTask(rng) {
    const fallback = { s0: 100, mu: 0.06, sig: 0.3, T: 1, z: 0.5, nuT: 0.015, a: 0.165, above: true };
    const answerOf = (q) => {
      const phi = PHI4(Math.abs(q.z));
      const below = q.z > 0 ? phi : round4(1 - phi);
      return q.above ? round4(1 - below) : below;
    };
    const p = until(() => {
      const q = { s0: rng.pick([50, 80, 100, 120, 200]), mu: rng.pick(MUS), sig: rng.pick(SIGS), T: rng.pick([1, 4]), z: rng.pick([-1.5, -1.25, -1, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 1, 1.25, 1.5]), above: rng.bernoulli(0.5) };
      q.nuT = round6((q.mu - q.sig * q.sig / 2) * q.T);
      q.a = round6(q.nuT + q.z * q.sig * Math.sqrt(q.T));
      return q;
    }, (q) => Math.abs(q.a) >= 0.02 && ![q.mu, q.sig, q.a].some((v) => SL.ui.isCorrect(v, { answer: answerOf(q) })), fallback); // not 0.4013 next to σ = 0.4
    const K = Math.round(p.s0 * Math.exp(p.a) * 100) / 100;
    const sd = p.sig * Math.sqrt(p.T);
    const phiAbs = PHI4(Math.abs(p.z));
    const below = p.z > 0 ? phiAbs : round4(1 - phiAbs);
    const ans = p.above ? round4(1 - below) : below;
    const naiveZ = (p.a - p.mu * p.T) / sd;
    const naive = p.above ? 1 - Phi(naiveZ) : Phi(naiveZ);
    const where = p.above ? L('über', 'above') : L('unter', 'below');
    return {
      prompt: L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${p.s0}\) €, \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\). Wie wahrscheinlich liegt er nach ${p.T} ${p.T === 1 ? 'Jahr' : 'Jahren'} <strong>${where}</strong> \(K = ${tex(K, 2)}\) €? Es ist \(\ln(K/S_0) \approx ${tex(p.a, 5)}\) und \(\Phi(${tex(Math.abs(p.z))}) \approx ${tex(phiAbs)}\).</p>`,
        T`<p>A price follows a GBM with \(S_0\) = €${p.s0}, \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\). How likely is it to be <strong>${where}</strong> \(K = ${tex(K, 2)}\) euros after ${p.T} ${p.T === 1 ? 'year' : 'years'}? You have \(\ln(K/S_0) \approx ${tex(p.a, 5)}\) and \(\Phi(${tex(Math.abs(p.z))}) \approx ${tex(phiAbs)}\).</p>`),
      answer: ans,
      hints: [
        L(T`\(\ln(S_T/S_0) \sim N\big((\mu - \tfrac12\sigma^2)T,\ \sigma^2 T\big)\).`, T`\(\ln(S_T/S_0) \sim N\big((\mu - \tfrac12\sigma^2)T,\ \sigma^2 T\big)\).`),
        L(T`Standardisiere \(\ln(K/S_0)\): \(z = \big(\ln(K/S_0) - (\mu - \tfrac12\sigma^2)T\big)/(\sigma\sqrt T)\); es ist \(\Phi(-z) = 1 - \Phi(z)\).`, T`Standardise \(\ln(K/S_0)\): \(z = \big(\ln(K/S_0) - (\mu - \tfrac12\sigma^2)T\big)/(\sigma\sqrt T)\); and remember \(\Phi(-z) = 1 - \Phi(z)\).`)
      ],
      solution: L(T`Mittelwert von \(\ln(S_T/S_0)\): \(${tex(p.nuT, 5)}\), Standardabweichung \(${tex(sd)}\). \(z = (${tex(p.a, 5)}${plus(-p.nuT, 5)})/${tex(sd)} = ${tex(p.z)}\), also \(P(S_T < K) = \Phi(${tex(p.z)}) \approx ${tex(below)}\)` + (p.above ? T` und \(P(S_T > K) \approx 1 - ${tex(below)} = ${tex(ans)}\).` : '.'),
        T`Mean of \(\ln(S_T/S_0)\): \(${tex(p.nuT, 5)}\), standard deviation \(${tex(sd)}\). \(z = (${tex(p.a, 5)}${plus(-p.nuT, 5)})/${tex(sd)} = ${tex(p.z)}\), so \(P(S_T < K) = \Phi(${tex(p.z)}) \approx ${tex(below)}\)` + (p.above ? T` and \(P(S_T > K) \approx 1 - ${tex(below)} = ${tex(ans)}\).` : '.')),
      mistakes: distinct(ans, [
        { value: round4(1 - ans), message: L('Das ist die Gegenwahrscheinlichkeit – die andere Seite von K.', 'That is the complement – the other side of K.') },
        { value: naive, message: L('Hier fehlt −½σ² in der Drift von ln S.', 'This is missing −½σ² in the drift of ln S.') }
      ])
    };
  }

  const FREQS = [{ n: 250, de: 'Tages', en: 'daily' }, { n: 52, de: 'Wochen', en: 'weekly' }, { n: 12, de: 'Monats', en: 'monthly' }];

  // D2: annualising the standard deviation of log returns.
  function annualiseTask(rng) {
    const f = rng.pick(FREQS);
    const sig = rng.pick([0.15, 0.2, 0.25, 0.3, 0.4]);
    const s = round4(sig / Math.sqrt(f.n));
    const ans = s * Math.sqrt(f.n);
    return {
      prompt: L(T`<p>Die ${f.de}-Log-Renditen einer Aktie haben die Standardabweichung \(s = ${tex(s)}\). Ein Jahr hat ${f.n} solcher Perioden. Wie groß ist die geschätzte Volatilität \(\hat\sigma\) pro Jahr?</p>`,
        T`<p>The ${f.en} log returns of a share have the standard deviation \(s = ${tex(s)}\). A year has ${f.n} such periods. What is the estimated volatility \(\hat\sigma\) per year?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`Eine Log-Rendite über \(\Delta t\) hat die Standardabweichung \(\sigma\sqrt{\Delta t}\).`, T`A log return over \(\Delta t\) has standard deviation \(\sigma\sqrt{\Delta t}\).`)],
      solution: L(T`\(\hat\sigma = s/\sqrt{\Delta t} = ${tex(s)} \cdot \sqrt{${f.n}} \approx ${tex(ans, 4)}\).`, T`\(\hat\sigma = s/\sqrt{\Delta t} = ${tex(s)} \cdot \sqrt{${f.n}} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: s * f.n, message: L(`Mal ${f.n} skaliert die Varianz. Die Standardabweichung wächst mit √${f.n}.`, `Times ${f.n} scales the variance. The standard deviation grows with √${f.n}.`) },
        { value: s, message: L('Das ist die Volatilität einer Periode, nicht eines Jahres.', 'That is the volatility of one period, not of a year.') },
        { value: s / Math.sqrt(f.n), message: L('Andersherum: σ̂ = s/√Δt, also mal √n.', 'The other way round: σ̂ = s/√Δt, so times √n.') },
        pctSlip(ans)
      ])
    };
  }

  // D2: the standard error of σ̂ from T years of data at a given frequency.
  function volSeTask(rng) {
    const f = rng.pick(FREQS);
    const years = rng.int(1, 5);
    const sig = rng.pick([0.15, 0.2, 0.25, 0.3, 0.4]);
    const n = years * f.n;
    const ans = sig / Math.sqrt(2 * n);
    return {
      prompt: L(T`<p>Aus ${years} ${years === 1 ? 'Jahr' : 'Jahren'} ${f.de}daten (${f.n} Renditen pro Jahr) schätzt du die Volatilität \(\hat\sigma = ${tex(sig)}\). Wie groß ist ungefähr ihr Standardfehler?</p>`,
        T`<p>From ${years} ${years === 1 ? 'year' : 'years'} of ${f.en} data (${f.n} returns per year) you estimate the volatility \(\hat\sigma = ${tex(sig)}\). Roughly what is its standard error?</p>`),
      answer: ans,
      percentHint: false,
      hints: [
        L(T`Wie viele Renditen \(n\) sind es insgesamt?`, T`How many returns \(n\) are there in total?`),
        L(T`Relativer Standardfehler von \(\hat\sigma\): etwa \(1/\sqrt{2n}\).`, T`Relative standard error of \(\hat\sigma\): about \(1/\sqrt{2n}\).`)
      ],
      solution: L(T`\(n = ${years} \cdot ${f.n} = ${n}\) Renditen, also \(${tex(sig)}/\sqrt{2 \cdot ${n}} \approx ${tex(ans, 5)}\).`, T`\(n = ${years} \cdot ${f.n} = ${n}\) returns, so \(${tex(sig)}/\sqrt{2 \cdot ${n}} \approx ${tex(ans, 5)}\).`),
      mistakes: distinct(ans, [
        { value: sig / Math.sqrt(n), message: L('Der Faktor 2 fehlt: 1/√(2n).', 'The factor 2 is missing: 1/√(2n).') },
        { value: sig / Math.sqrt(years), message: L('Das wäre der Standardfehler der Drift. σ̂ wird mit der Zahl der Renditen genauer.', 'That would be the standard error of the drift. σ̂ gets more precise with the number of returns.') },
        { value: 1 / Math.sqrt(2 * n), message: L('Das ist der relative Standardfehler. Mal σ̂.', 'That is the relative standard error. Times σ̂.') },
        { value: sig / Math.sqrt(2 * f.n), message: L(`Die Daten reichen ${years} Jahre: n = ${years} · ${f.n}.`, `The data span ${years} years: n = ${years} · ${f.n}.`) },
        pctSlip(ans)
      ])
    };
  }

  // D3 (backwards): years of data for a given standard error of ν̂, or until ν is two standard errors large.
  function yearsTask(rng) {
    if (rng.bernoulli(0.5)) {
      const sig = rng.pick([0.15, 0.2, 0.25, 0.3, 0.4, 0.5]);
      const se = rng.pick([0.02, 0.025, 0.04, 0.05, 0.1]);
      const root = round6(sig / se);
      const ans = round6(root * root);
      return {
        prompt: L(T`<p>Eine Aktie hat die Volatilität \(\sigma = ${tex(sig)}\). Wie viele Jahre Kursdaten brauchst du, bis der Standardfehler deiner Schätzung \(\hat\nu\) der Drift von \(\ln S\) nur noch \(${tex(se)}\) beträgt?</p>`,
          T`<p>A share has the volatility \(\sigma = ${tex(sig)}\). How many years of price data do you need until the standard error of your estimate \(\hat\nu\) of the drift of \(\ln S\) is only \(${tex(se)}\)?</p>`),
        answer: ans,
        percentHint: false,
        unit: L('Jahre', 'years'),
        hints: [L(T`\(\operatorname{SE}(\hat\nu) = \sigma/\sqrt T\), unabhängig von der Messfrequenz.`, T`\(\operatorname{SE}(\hat\nu) = \sigma/\sqrt T\), whatever the sampling frequency.`)],
        solution: L(T`\(\sigma/\sqrt T = ${tex(se)} \iff \sqrt T = ${tex(root)} \iff T = ${tex(ans)}\) Jahre.`, T`\(\sigma/\sqrt T = ${tex(se)} \iff \sqrt T = ${tex(root)} \iff T = ${tex(ans)}\) years.`),
        mistakes: distinct(ans, [
          { value: root, message: L('Das ist √T. Quadriere noch.', 'That is √T. Now square it.') },
          { value: round6(sig / (se * se)), message: L('Erst σ/SE bilden, dann quadrieren: T = (σ/SE)².', 'First form σ/SE, then square: T = (σ/SE)².') }
        ])
      };
    }
    const p = until(() => ({ mu: rng.pick([0.06, 0.08, 0.1, 0.12]), sig: rng.pick([0.1, 0.15, 0.2, 0.25, 0.3]) }), (q) => q.mu - q.sig * q.sig / 2 >= 0.02, { mu: 0.1, sig: 0.2 });
    const nu = round6(p.mu - p.sig * p.sig / 2);
    const root = 2 * p.sig / nu;
    const ans = root * root;
    return {
      prompt: L(T`<p>Eine Aktie folgt einer GBM mit \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\). Du schätzt die Drift \(\nu\) von \(\ln S\) aus der Kursgeschichte. Wie viele Jahre Kursdaten brauchst du, bis der Standardfehler von \(\hat\nu\) nur noch halb so groß ist wie der wahre Wert \(\nu\) – bis \(\nu\) also zwei Standardfehler von 0 entfernt liegt?</p>`,
        T`<p>A share follows a GBM with \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\). You estimate the drift \(\nu\) of \(\ln S\) from the price history. How many years of price data do you need until the standard error of \(\hat\nu\) is only half the true value \(\nu\) – so that \(\nu\) lies two standard errors away from 0?</p>`),
      answer: ans,
      percentHint: false,
      unit: L('Jahre', 'years'),
      hints: [
        L(T`Erst \(\nu = \mu - \tfrac12\sigma^2\).`, T`First \(\nu = \mu - \tfrac12\sigma^2\).`),
        L(T`\(\operatorname{SE}(\hat\nu) = \sigma/\sqrt T\); setze \(\nu = 2\sigma/\sqrt T\).`, T`\(\operatorname{SE}(\hat\nu) = \sigma/\sqrt T\); set \(\nu = 2\sigma/\sqrt T\).`)
      ],
      solution: L(T`\(\nu = ${tex(p.mu)} - ${tex(p.sig * p.sig / 2, 5)} = ${tex(nu, 5)}\). Aus \(\nu = 2\sigma/\sqrt T\) folgt \(T = (2\sigma/\nu)^2 = (${tex(2 * p.sig)}/${tex(nu, 5)})^2 \approx ${tex(ans, 1)}\) Jahre.`,
        T`\(\nu = ${tex(p.mu)} - ${tex(p.sig * p.sig / 2, 5)} = ${tex(nu, 5)}\). From \(\nu = 2\sigma/\sqrt T\) it follows that \(T = (2\sigma/\nu)^2 = (${tex(2 * p.sig)}/${tex(nu, 5)})^2 \approx ${tex(ans, 1)}\) years.`),
      mistakes: distinct(ans, [
        { value: sq(2 * p.sig / p.mu), message: L('Gefragt ist die Drift von ln S: ν = μ − ½σ², nicht μ.', 'The question is about the drift of ln S: ν = μ − ½σ², not μ.') },
        { value: root, message: L('Das ist √T. Quadriere noch.', 'That is √T. Now square it.') },
        { value: sq(p.sig / nu), message: L('Zwei Standardfehler: ν = 2σ/√T, nicht σ/√T.', 'Two standard errors: ν = 2σ/√T, not σ/√T.') }
      ])
    };
  }

  // D3 (backwards): the step size at which Euler–Maruyama turns negative only for Z_k < −k.
  function eulerDtTask(rng) {
    const p = until(() => ({ sig: rng.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.8]), k: rng.pick([4, 5, 8, 10]) }), (q) => 1 / sq(q.sig * q.k) <= 0.5, { sig: 0.5, k: 4 });
    const root = 1 / (p.sig * p.k);
    const ans = root * root;
    return {
      prompt: L(T`<p>Euler–Maruyama für eine GBM mit \(\mu = 0\) und \(\sigma = ${tex(p.sig)}\): Jeder Schritt multipliziert mit \(1 + \sigma\sqrt{\Delta t}\,Z_k\). Wie groß darf \(\Delta t\) (in Jahren) <strong>höchstens</strong> sein, damit ein negativer Kurs nur bei \(Z_k < -${p.k}\) entstehen kann?</p>`,
        T`<p>Euler–Maruyama for a GBM with \(\mu = 0\) and \(\sigma = ${tex(p.sig)}\): every step multiplies by \(1 + \sigma\sqrt{\Delta t}\,Z_k\). What is the <strong>largest</strong> \(\Delta t\) (in years) for which a negative price can arise only when \(Z_k < -${p.k}\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`Negativ wird der Faktor für \(Z_k < -1/(\sigma\sqrt{\Delta t})\).`, T`The factor becomes negative for \(Z_k < -1/(\sigma\sqrt{\Delta t})\).`)],
      solution: L(T`\(1/(\sigma\sqrt{\Delta t}) = ${p.k} \iff \sqrt{\Delta t} = 1/(${tex(p.sig)} \cdot ${p.k}) = ${tex(root, 5)} \iff \Delta t \approx ${tex(ans, 5)}\) Jahre. Kleinere Schritte schieben die Schwelle weiter nach außen, größere über \(-${p.k}\) hinaus.`,
        T`\(1/(\sigma\sqrt{\Delta t}) = ${p.k} \iff \sqrt{\Delta t} = 1/(${tex(p.sig)} \cdot ${p.k}) = ${tex(root, 5)} \iff \Delta t \approx ${tex(ans, 5)}\) years. Smaller steps push the threshold further out, larger ones above \(-${p.k}\).`),
      mistakes: distinct(ans, [
        { value: root, message: L('Das ist √Δt. Quadriere noch.', 'That is √Δt. Now square it.') },
        { value: 1 / (p.sig * p.k * p.k), message: L('Quadriere das ganze Produkt σ · k: Δt = 1/(σk)².', 'Square the whole product σ · k: Δt = 1/(σk)².') },
        { value: sq(p.sig / p.k), message: L('Die Schwelle ist −1/(σ√Δt). Löse nach √Δt auf.', 'The threshold is −1/(σ√Δt). Solve for √Δt.') }
      ])
    };
  }

  // D3 (backwards): σ from the mean and the median of S_t.
  function sigmaFromRatioTask(rng) {
    const p = { s0: rng.pick([50, 100, 200]), mu: rng.pick(MUS), sig: rng.pick(SIGS), t: rng.int(1, 5) };
    const mean = Math.round(p.s0 * Math.exp(p.mu * p.t) * 100) / 100;
    const median = Math.round(p.s0 * Math.exp((p.mu - p.sig * p.sig / 2) * p.t) * 100) / 100;
    const lr = Math.log(mean / median);
    const ans = Math.sqrt(2 * lr / p.t);
    return {
      prompt: L(T`<p>Ein Kurs folgt einer GBM. Nach \(t = ${p.t}\) ${p.t === 1 ? 'Jahr' : 'Jahren'} hat \(S_t\) den Erwartungswert ${eur(mean)} und den Median ${eur(median)}. Wie groß ist die Volatilität \(\sigma\)?</p>`,
        T`<p>A price follows a GBM. After \(t = ${p.t}\) ${p.t === 1 ? 'year' : 'years'}, \(S_t\) has the expected value ${eur(mean)} and the median ${eur(median)}. What is the volatility \(\sigma\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`Erwartungswert \(S_0 e^{\mu t}\), Median \(S_0 e^{(\mu - \sigma^2/2)t}\): Ihr Verhältnis hängt nur von \(\sigma^2 t\) ab.`, T`Expected value \(S_0 e^{\mu t}\), median \(S_0 e^{(\mu - \sigma^2/2)t}\): their ratio depends only on \(\sigma^2 t\).`)],
      solution: L(T`\(E[S_t]/\text{Median} = e^{\sigma^2 t/2}\), also \(\sigma^2 = 2\ln(${tex(mean, 2)}/${tex(median, 2)})/${p.t} \approx 2 \cdot ${tex(lr, 5)}/${p.t}\) und \(\sigma \approx ${tex(ans, 4)}\).`,
        T`\(E[S_t]/\text{median} = e^{\sigma^2 t/2}\), so \(\sigma^2 = 2\ln(${tex(mean, 2)}/${tex(median, 2)})/${p.t} \approx 2 \cdot ${tex(lr, 5)}/${p.t}\) and \(\sigma \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: Math.sqrt(lr / p.t), message: L('Der Exponent ist σ²t/2: Der Faktor 2 fehlt.', 'The exponent is σ²t/2: the factor 2 is missing.') },
        { value: 2 * lr / p.t, message: L('Das ist σ². Zieh noch die Wurzel.', 'That is σ². Now take the square root.') },
        { value: lr / p.t, message: L('Der Exponent ist σ²t/2. Löse nach σ auf.', 'The exponent is σ²t/2. Solve for σ.') },
        pctSlip(ans)
      ])
    };
  }

  // D3 (backwards): the price that S_T exceeds (or falls below) only with a given probability.
  function quantileTask(rng) {
    let p, sign, sd, nuT, expo, ans;
    do { // drawn again when drift and z standard deviations cancel and the limit stays within rounding of S_0
      p = { s0: rng.pick([50, 80, 100, 120, 200]), mu: rng.pick(MUS), sig: rng.pick(SIGS), T: rng.pick([1, 4]), z: rng.pick([1, 1.5, 2]), upper: rng.bernoulli(0.5) };
      sign = p.upper ? 1 : -1;
      sd = p.sig * Math.sqrt(p.T);
      nuT = round6((p.mu - p.sig * p.sig / 2) * p.T);
      expo = round6(nuT + sign * p.z * sd);
      ans = p.s0 * Math.exp(expo);
    } while (SL.ui.isCorrect(p.s0, { answer: ans }));
    const phi = PHI4(p.z);
    const prob = round4(1 - phi);
    return {
      prompt: p.upper
        ? L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${p.s0}\) €, \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\). Welchen Kurs überschreitet \(S_T\) nach \(T = ${p.T}\) ${p.T === 1 ? 'Jahr' : 'Jahren'} nur mit Wahrscheinlichkeit ${pct(prob, 2)}? Es ist \(\Phi(${tex(p.z)}) \approx ${tex(phi)}\).</p>`,
          T`<p>A price follows a GBM with \(S_0\) = €${p.s0}, \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\). Which price does \(S_T\) exceed after \(T = ${p.T}\) ${p.T === 1 ? 'year' : 'years'} only with probability ${pct(prob, 2)}? You have \(\Phi(${tex(p.z)}) \approx ${tex(phi)}\).</p>`)
        : L(T`<p>Ein Kurs folgt einer GBM mit \(S_0 = ${p.s0}\) €, \(\mu = ${tex(p.mu)}\) und \(\sigma = ${tex(p.sig)}\). Unter welchen Kurs fällt \(S_T\) nach \(T = ${p.T}\) ${p.T === 1 ? 'Jahr' : 'Jahren'} nur mit Wahrscheinlichkeit ${pct(prob, 2)}? Es ist \(\Phi(${tex(p.z)}) \approx ${tex(phi)}\).</p>`,
          T`<p>A price follows a GBM with \(S_0\) = €${p.s0}, \(\mu = ${tex(p.mu)}\) and \(\sigma = ${tex(p.sig)}\). Below which price does \(S_T\) fall after \(T = ${p.T}\) ${p.T === 1 ? 'year' : 'years'} only with probability ${pct(prob, 2)}? You have \(\Phi(${tex(p.z)}) \approx ${tex(phi)}\).</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`\(\ln S_T\) ist normalverteilt mit Mittelwert \(\ln S_0 + (\mu - \tfrac12\sigma^2)T\) und Standardabweichung \(\sigma\sqrt T\).`, T`\(\ln S_T\) is normal with mean \(\ln S_0 + (\mu - \tfrac12\sigma^2)T\) and standard deviation \(\sigma\sqrt T\).`),
        L(T`Die gesuchte Grenze liegt ${num(p.z)} Standardabweichungen ${p.upper ? 'über' : 'unter'} dem Mittelwert von \(\ln S_T\).`, T`The limit sought lies ${num(p.z)} standard deviations ${p.upper ? 'above' : 'below'} the mean of \(\ln S_T\).`)
      ],
      solution: L(T`\(\ln(K/S_0) = ${tex(nuT, 5)} ${p.upper ? '+' : '-'} ${tex(p.z)} \cdot ${tex(sd)} = ${tex(expo, 5)}\), also \(K = ${p.s0} \cdot e^{${tex(expo, 5)}} \approx ${tex(ans, 2)}\) €.`,
        T`\(\ln(K/S_0) = ${tex(nuT, 5)} ${p.upper ? '+' : '-'} ${tex(p.z)} \cdot ${tex(sd)} = ${tex(expo, 5)}\), so \(K = ${p.s0} \cdot e^{${tex(expo, 5)}} \approx ${tex(ans, 2)}\) euros.`),
      mistakes: distinct(ans, [
        { value: p.s0 * Math.exp(p.mu * p.T + sign * p.z * sd), message: L('Der Mittelwert von ln S_T enthält −½σ²T.', 'The mean of ln S_T contains −½σ²T.') },
        { value: p.s0 * Math.exp(nuT - sign * p.z * sd), message: L(p.upper ? 'Das ist die untere Grenze. Gefragt ist die obere.' : 'Das ist die obere Grenze. Gefragt ist die untere.', p.upper ? 'That is the lower limit. The question asks for the upper one.' : 'That is the upper limit. The question asks for the lower one.') },
        { value: p.s0 * Math.exp(nuT + sign * p.z * p.sig * p.T), message: L('Die Standardabweichung von ln S_T ist σ√T, nicht σT.', 'The standard deviation of ln S_T is σ√T, not σT.') },
        { value: p.s0 * Math.exp(nuT), message: L('Das ist der Median. Die Grenze liegt z Standardabweichungen daneben.', 'That is the median. The limit lies z standard deviations away from it.') }
      ])
    };
  }

  SL.registerPractice(AREA, 6, [
    { difficulty: 1, gen: euroSdTask },
    { difficulty: 1, gen: logDriftTask },
    { difficulty: 1, gen: medianTask },
    { difficulty: 1, gen: meanTask },
    { difficulty: 1, gen: driftSeTask },
    { difficulty: 2, gen: solutionTask },
    { difficulty: 2, gen: stepTask },
    { difficulty: 2, gen: probTask },
    { difficulty: 2, gen: annualiseTask },
    { difficulty: 2, gen: volSeTask },
    { difficulty: 3, gen: yearsTask },
    { difficulty: 3, gen: eulerDtTask },
    { difficulty: 3, gen: sigmaFromRatioTask },
    { difficulty: 3, gen: quantileTask }
  ]);

  // =====================================================================
  // Market-making link
  // =====================================================================

  // The situation: 200 shares at €5 against 2 shares at €500, both 2 % a day; σ from 390 minute returns with sd 0.1 %.
  const MM = { qA: 200, sA: 5, qB: 2, sB: 500, v: 0.02, minutes: 390, sMin: 0.001, spread: 0.002 };
  const MM_RISK = round6(MM.qA * MM.sA * MM.v);
  const MM_DAY = MM.sMin * Math.sqrt(MM.minutes);
  const MM_REL = 1 / Math.sqrt(2 * MM.minutes);

  // Task 1: the euro risk of an inventory over t days.
  function bridgeInventoryRisk(rng) {
    const s = rng.pick([4, 5, 8, 12, 20, 50, 120, 250, 500]);
    const q = rng.pick([20, 50, 100, 200, 400]);
    const v = rng.pick([0.01, 0.015, 0.02, 0.025]);
    const t = rng.pick([1, 4, 9]);
    const value = q * s;
    const ans = round6(value * v * Math.sqrt(t));
    const days = t === 1 ? L('den nächsten Tag', 'the next day') : L(`die nächsten ${t} Tage`, `the next ${t} days`);
    return {
      prompt: L(`<p>Du hast als Market Maker ${q} Aktien zu je ${eur(s)} im Inventar. Vereinfachtes Modell: GBM, die Tagesrendite hat eine Standardabweichung von ${pct(v, 1)}. Wie groß ist die Standardabweichung deines Gewinns oder Verlusts über ${days}, wenn du nicht handelst?</p>`,
        `<p>As a market maker you hold ${q} shares at ${eur(s)} each in inventory. Simplified model: GBM, the daily return has a standard deviation of ${pct(v, 1)}. What is the standard deviation of your profit or loss over ${days} if you do not trade?</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [
        L('Das Risiko in Euro hängt am Wert der Position, nicht an der Stückzahl.', 'The risk in euros depends on the value of the position, not on the number of shares.'),
        L(T`Über \(t\) Tage wächst die Standardabweichung mit \(\sqrt t\).`, T`Over \(t\) days the standard deviation grows with \(\sqrt t\).`)
      ],
      solution: L(T`Positionswert \(${q} \cdot ${tex(s)} = ${value}\) €, Standardabweichung \(${value} \cdot ${tex(v)} \cdot \sqrt{${t}} = ${tex(ans)}\) €. Über kurze Zeit ist die GBM fast eine Brownsche Bewegung mit \(\sigma S\) Euro pro √Tag.`,
        T`Position value \(${q} \cdot ${tex(s)} = ${value}\) euros, standard deviation \(${value} \cdot ${tex(v)} \cdot \sqrt{${t}} = ${tex(ans)}\) euros. Over a short time the GBM is almost a Brownian motion with \(\sigma S\) euros per √day.`),
      mistakes: distinct(ans, [
        { value: round6(value * v * t), message: L('Die Standardabweichung wächst mit √t, nicht mit t.', 'The standard deviation grows with √t, not with t.') },
        { value: round6(s * v * Math.sqrt(t)), message: L(`Das ist das Risiko einer einzelnen Aktie. Du hast ${q}.`, `That is the risk of a single share. You have ${q}.`) },
        { value: round6(q * v * Math.sqrt(t)), message: L('Hier fehlt der Kurs: Die Rendite wirkt auf den Wert in Euro.', 'The price is missing: the return acts on the value in euros.') }
      ])
    };
  }

  // Task 2: σ for a day from one-minute log returns, then the euro risk of a position.
  function bridgeMinuteVol(rng) {
    const sMin = rng.pick([0.0005, 0.0006, 0.0008, 0.001, 0.0012]);
    const value = rng.pick([5000, 10000, 20000, 50000]);
    const day = sMin * Math.sqrt(MM.minutes);
    const ans = round6(value * day);
    return {
      prompt: L(`<p>Ein Handelstag hat ${MM.minutes} Minuten. Die Minuten-Log-Renditen deiner Aktie hatten heute eine Standardabweichung von ${pct(sMin, 2)}. Deine Position ist ${eur(value)} wert. Wie groß ist im Modell GBM die Standardabweichung deines Gewinns oder Verlusts über einen ganzen Tag?</p>`,
        `<p>A trading day has ${MM.minutes} minutes. Today the one-minute log returns of your share had a standard deviation of ${pct(sMin, 2)}. Your position is worth ${eur(value)}. In the GBM model, what is the standard deviation of your profit or loss over a whole day?</p>`),
      answer: ans,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Die Tages-Volatilität ist die Minuten-Volatilität mal \(\sqrt{${MM.minutes}}\).`, T`The daily volatility is the one-minute volatility times \(\sqrt{${MM.minutes}}\).`),
        L('Dann mal den Wert der Position.', 'Then times the value of the position.')
      ],
      solution: L(T`\(\hat\sigma_\text{Tag} = ${tex(sMin)} \cdot \sqrt{${MM.minutes}} \approx ${tex(day, 6)}\), also \(${tex(value)} \cdot ${tex(day, 6)} \approx ${tex(ans, 1)}\) €. Aus ${MM.minutes} Renditen ist \(\hat\sigma\) auf etwa \(1/\sqrt{${2 * MM.minutes}} \approx ${tex(MM_REL * 100, 1)}\,\%\) genau.`,
        T`\(\hat\sigma_\text{day} = ${tex(sMin)} \cdot \sqrt{${MM.minutes}} \approx ${tex(day, 6)}\), so \(${tex(value)} \cdot ${tex(day, 6)} \approx ${tex(ans, 1)}\) euros. From ${MM.minutes} returns, \(\hat\sigma\) is precise to about \(1/\sqrt{${2 * MM.minutes}} \approx ${tex(MM_REL * 100, 1)}\%\).`),
      mistakes: distinct(ans, [
        { value: round6(value * sMin * MM.minutes), message: L(`Mal ${MM.minutes} skaliert die Varianz. Die Standardabweichung wächst mit √${MM.minutes}.`, `Times ${MM.minutes} scales the variance. The standard deviation grows with √${MM.minutes}.`) },
        { value: round6(value * sMin), message: L('Das ist das Risiko einer einzigen Minute.', 'That is the risk of a single minute.') },
        { value: round6(value * sMin / Math.sqrt(MM.minutes)), message: L(`Andersherum: mal √${MM.minutes}, nicht geteilt.`, `The other way round: times √${MM.minutes}, not divided.`) }
      ])
    };
  }

  // Task 3 (decision): which of two inventories carries more risk? The answer is drawn first (A, B or both equal),
  // so that neither the cheap nor the expensive share is the usual answer.
  const riskOf = (x) => round6(x.q * x.s * x.v);
  function bridgeCompare(rng) {
    const want = rng.pick(['A', 'B', 'A', 'B', 'same']);
    const fallback = {
      A: { a: { s: 5, q: 400, v: 0.02 }, b: { s: 500, q: 2, v: 0.02 } },
      B: { a: { s: 5, q: 100, v: 0.02 }, b: { s: 500, q: 4, v: 0.02 } },
      same: { a: { s: 5, q: 200, v: 0.02 }, b: { s: 500, q: 2, v: 0.02 } }
    }[want];
    const drawB = () => ({ s: rng.pick([200, 250, 400, 500]), q: rng.pick([2, 3, 4, 5]), v: rng.pick([0.01, 0.015, 0.02]) });
    const c = want === 'same'
      // Equal risk: A's number of shares is chosen so that its value times volatility matches B's.
      ? until(() => {
        const b = drawB();
        const a = { s: rng.pick([4, 5, 8, 10, 20]), v: rng.pick([0.015, 0.02, 0.03]) };
        a.q = Math.round(riskOf(b) / (a.s * a.v));
        return { a, b };
      }, (x) => x.a.q >= 20 && x.a.q <= 1000 && Math.abs(riskOf(x.a) - riskOf(x.b)) < 1e-9, fallback)
      : until(() => ({ a: { s: rng.pick([4, 5, 8, 10, 20]), q: rng.pick([50, 100, 200, 250, 400, 500]), v: rng.pick([0.015, 0.02, 0.03]) }, b: drawB() }),
        (x) => {
          const ra = riskOf(x.a);
          const rb = riskOf(x.b);
          return Math.max(ra, rb) / Math.min(ra, rb) >= 1.25 && (ra > rb) === (want === 'A');
        }, fallback);
    const ra = riskOf(c.a);
    const rb = riskOf(c.b);
    const answer = Math.abs(ra - rb) < 1e-9 ? 'same' : ra > rb ? 'A' : 'B';
    const row = (k, x) => L(`${k}: ${x.q} Aktien zu je ${eur(x.s)}, Tagesvolatilität ${pct(x.v, 1)}`, `${k}: ${x.q} shares at ${eur(x.s)} each, daily volatility ${pct(x.v, 1)}`);
    const both = L(`A: ${num(c.a.q * c.a.s, 0)} € · ${pct(c.a.v, 1)} = ${money(ra)} €; B: ${num(c.b.q * c.b.s, 0)} € · ${pct(c.b.v, 1)} = ${money(rb)} €.`,
      `A: €${num(c.a.q * c.a.s, 0)} · ${pct(c.a.v, 1)} = €${money(ra)}; B: €${num(c.b.q * c.b.s, 0)} · ${pct(c.b.v, 1)} = €${money(rb)}.`);
    const options = [
      { value: 'A', label: L('Position A', 'Position A'), why: L('Rechne Positionswert mal Volatilität: ', 'Compute position value times volatility: ') + both },
      { value: 'B', label: L('Position B', 'Position B'), why: L('Rechne Positionswert mal Volatilität: ', 'Compute position value times volatility: ') + both },
      { value: 'same', label: L('Beide gleich riskant', 'Both equally risky'), why: L('Rechne Positionswert mal Volatilität: ', 'Compute position value times volatility: ') + both }
    ];
    return {
      type: 'choice',
      prompt: L(`<p>Du quotierst zwei Aktien und hast im Inventar:</p><ul><li>${row('A', c.a)}</li><li>${row('B', c.b)}</li></ul><p>Vereinfachtes Modell: Beide Kurse folgen einer GBM. Welche Position hat die größere Standardabweichung des Tagesgewinns in Euro?</p>`,
        `<p>You quote two shares and hold in inventory:</p><ul><li>${row('A', c.a)}</li><li>${row('B', c.b)}</li></ul><p>Simplified model: both prices follow a GBM. Which position has the larger standard deviation of the day’s profit in euros?</p>`),
      options: options.map((o) => (o.value === answer ? { value: o.value, label: o.label } : o)),
      answer,
      hints: [L('Im Prozent-Modell zählt der Wert einer Position, nicht der Kurs einer Aktie oder die Stückzahl.', 'In the percentage model the value of a position counts, not the price of a share or the number of shares.')],
      solution: L('Standardabweichung in Euro = Positionswert · Tagesvolatilität. ', 'Standard deviation in euros = position value · daily volatility. ') + both +
        (answer === 'same' ? L(' Gleich riskant.', ' Equally risky.') : L(` Position ${answer} ist riskanter, egal wie teuer die einzelne Aktie ist.`, ` Position ${answer} is riskier, however expensive the single share is.`))
    };
  }

  SL.registerBridge(AREA, 6, {
    title: L('Eine 5-€- und eine 500-€-Aktie quotieren', 'Quoting a €5 share and a €500 share'),
    summary: L('Kurse schwanken in Prozent: Mit der geometrischen Brownschen Bewegung misst du Risiko relativ zum Kurs und schätzt die Volatilität σ schnell aus Log-Renditen.',
      'Prices move in per cent: with geometric Brownian motion you measure risk relative to the price and estimate the volatility σ quickly from log returns.'),
    situation: L(`<p>Du quotierst zwei Aktien, eine zu ${MM.sA} €, eine zu ${MM.sB} €; beide schwanken typischerweise um 2 % am Tag. Im Inventar hast du ${MM.qA} Stück der billigen und ${MM.qB} der teuren. Welche Position ist riskanter – und wie breit quotierst du die teure Aktie in Euro?</p>`,
      `<p>You quote a €${MM.sA} share and a €${MM.sB} share; both move by about 2% a day. You hold ${MM.qA} of the cheap one and ${MM.qB} of the expensive one. Which position is riskier – and how wide do you quote the expensive share in euros?</p>`),
    contributes: L(T`<p>Im vereinfachten GBM-Modell ist das Rauschen in Euro \(\sigma S\). Beide Positionen sind ${MM.qA * MM.sA} € wert und tragen dasselbe Tagesrisiko, \(${MM.qA * MM.sA} \cdot ${tex(MM.v)} = ${MM_RISK}\) €. Spreads setzt du daher in Prozent: ${pct(MM.spread, 1)} sind bei der billigen Aktie ${num(MM.spread * MM.sA * 100, 0)} Cent, bei der teuren ${eur(MM.spread * MM.sB)}. \(\sigma\) schätzt du schnell: ${MM.minutes} Minuten-Log-Renditen mit Standardabweichung ${pct(MM.sMin, 1)} ergeben \(\hat\sigma \approx ${tex(MM.sMin * 100)}\,\% \cdot \sqrt{${MM.minutes}} \approx ${tex(MM_DAY * 100, 2)}\,\%\) pro Tag, auf etwa ${pct(MM_REL, 1)} genau; die Drift \(\mu\) bleibt dagegen offen.</p>`,
      T`<p>In the simplified GBM model the noise in euros is \(\sigma S\). Both positions are worth €${MM.qA * MM.sA} and carry the same daily risk, \(${MM.qA * MM.sA} \cdot ${tex(MM.v)} = ${MM_RISK}\) euros. So you set spreads in per cent: ${pct(MM.spread, 1)} is ${num(MM.spread * MM.sA * 100, 0)} cent on the cheap share and ${eur(MM.spread * MM.sB)} on the expensive one. \(\sigma\) is quick to estimate: ${MM.minutes} one-minute log returns with standard deviation ${pct(MM.sMin, 1)} give \(\hat\sigma \approx ${tex(MM.sMin * 100)}\% \cdot \sqrt{${MM.minutes}} \approx ${tex(MM_DAY * 100, 2)}\%\) per day, to within about ${pct(MM_REL, 1)}; the drift \(\mu\) stays unknown.</p>`),
    later: L(T`<p>In Märkte 7 ist \(\sigma\) die einzige Eingabe der Black–Scholes-Formel, die man nicht ablesen kann; die Lognormalverteilung liefert dort \(N(d_2)\). In Märkte 8 rechnet Avellaneda–Stoikov mit dem Risiko des Mittelkurses in Euro – kurzfristig ist das \(\sigma S\).</p>`,
      T`<p>In Markets 7, \(\sigma\) is the only Black–Scholes input that cannot be read off; the lognormal distribution supplies \(N(d_2)\) there. In Markets 8, Avellaneda–Stoikov uses the risk of the mid-price in euros – over a short time, \(\sigma S\).</p>`),
    tasks: [bridgeInventoryRisk, bridgeMinuteVol, bridgeCompare]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // Problem 1: μ = 0, σ = 100 % per year; a bet that pays €100 if the share is up after a year.
  const I1 = { sig: 1, T: 1, pay: 100 };
  const I1_Z = I1.sig * Math.sqrt(I1.T) / 2;
  const I1_PHI = PHI4(I1_Z);
  const I1_ANS = round6(I1.pay * (1 - I1_PHI));
  const I1_DOUBLE = round6(I1.pay * (1 - PHI4(2 * I1_Z)));
  // The drift of ln S is −½σ²T; with σ = 1 and T = 1 it happens to equal z.
  const I1_HALF = round6(I1.sig * I1.sig * I1.T / 2);
  const I1_MEDIAN = Math.exp(-I1_HALF);
  const I1_LOW = { sig: 0.2 };
  const I1_LOW_ANS = round6(I1.pay * (1 - PHI4(I1_LOW.sig / 2)));

  // Problem 2: μ = 7 %, σ = 20 %: years until ν is two standard errors large.
  const I2 = { mu: 0.07, sig: 0.2, t: 2 };
  const I2_HALF = round6(I2.sig * I2.sig / 2);
  const I2_NU = round6(I2.mu - I2_HALF);
  const I2_ROOT = round6(I2.t * I2.sig / I2_NU);
  const I2_ANS = Math.round(I2_ROOT * I2_ROOT);
  const I2_MU = sq(I2.t * I2.sig / I2.mu);
  const I2_ONE = sq(I2.sig / I2_NU);
  const I2_SIGREL = 1 / Math.sqrt(500);
  const I2_SHORT = { T: 0.25, drift: 0.4 };
  const I2_SHORT_SE = round6(I2.sig / Math.sqrt(I2_SHORT.T));

  // Problem 3: leverage L on a GBM with μ = 8 %, σ = 20 % and no interest: growth of ln V is Lμ − ½L²σ².
  const I3 = { mu: 0.08, sig: 0.2 };
  const I3_VAR = round6(I3.sig * I3.sig);
  const I3_ANS = Math.round(I3.mu / I3_VAR * 1e6) / 1e6;
  const growth = (lev) => round6(lev * I3.mu - lev * lev * I3_VAR / 2);
  const I3_G = growth(I3_ANS);
  const I3_G1 = growth(1);
  const I3_ZERO = round6(2 * I3.mu / I3_VAR);

  SL.registerInterview(AREA, 6, [
    {
      id: 'm6-i1',
      title: L('Eine Wette auf den Anstieg', 'A bet on the share going up'),
      difficulty: 1,
      tags: ['brownian', 'distribution', 'market-making'],
      prompt: L(T`<p>Eine Aktie folgt im Modell einer GBM ohne Drift, \(\mu = 0\), mit der Volatilität \(\sigma = 100\,\%\) pro Jahr. Zinsen gibt es keine. Ein Kunde möchte von dir eine Wette kaufen: Sie zahlt ${I1.pay} €, wenn die Aktie in einem Jahr über ihrem heutigen Kurs steht, sonst nichts.</p><p>Was ist die Wette im Modell wert, also ihr Erwartungswert? (\(\Phi(${tex(I1_Z)}) \approx ${tex(I1_PHI)}\) und \(\Phi(${tex(2 * I1_Z)}) \approx ${tex(PHI4(2 * I1_Z))}\).)</p>`,
        T`<p>In the model, a share follows a GBM without drift, \(\mu = 0\), with volatility \(\sigma = 100\%\) per year. There is no interest. A client wants to buy a bet from you: it pays €${I1.pay} if the share stands above today’s price in one year, and nothing otherwise.</p><p>What is the bet worth in the model, that is, what is its expected value? (\(\Phi(${tex(I1_Z)}) \approx ${tex(I1_PHI)}\) and \(\Phi(${tex(2 * I1_Z)}) \approx ${tex(PHI4(2 * I1_Z))}\).)</p>`),
      answer: I1_ANS,
      unit: '€',
      percentHint: false,
      answerText: L(`${num(I1_ANS, 2)} €`, `€${num(I1_ANS, 2)}`),
      mistakes: [
        { value: I1.pay / 2, message: L('μ = 0 macht den Erwartungswert des Kurses fair – nicht die Wahrscheinlichkeit eines Anstiegs zu 50 %.', 'μ = 0 makes the expected price fair – it does not make the probability of a rise 50%.') },
        { value: round6(I1.pay * I1_PHI), message: L('Das ist der Wert der Wette auf einen Rückgang.', 'That is the value of the bet on a fall.') },
        { value: I1_DOUBLE, message: L('Die Drift von ln S ist −½σ², nicht −σ²: z = 0,5.', 'The drift of ln S is −½σ², not −σ²: z = 0.5.') }
      ],
      hints: [
        L(T`Der Wert ist ${I1.pay} € mal \(P(S_1 > S_0)\).`, T`The value is €${I1.pay} times \(P(S_1 > S_0)\).`),
        L(T`\(\ln(S_1/S_0)\) ist normalverteilt. Mit welchem Mittelwert, wenn \(\mu = 0\)?`, T`\(\ln(S_1/S_0)\) is normal. With what mean, if \(\mu = 0\)?`),
        L(T`Mittelwert \(-\tfrac12\sigma^2 = -${tex(I1_HALF)}\), Standardabweichung \(\sigma = 1\).`, T`Mean \(-\tfrac12\sigma^2 = -${tex(I1_HALF)}\), standard deviation \(\sigma = 1\).`)
      ],
      steps: [
        L(T`Wert der Wette = ${I1.pay} € · \(P(S_1 > S_0)\).`, T`Value of the bet = €${I1.pay} · \(P(S_1 > S_0)\).`),
        L(T`\(\ln(S_1/S_0) \sim N(-\tfrac12\sigma^2;\ \sigma^2) = N(-${tex(I1_HALF)};\ 1)\).`, T`\(\ln(S_1/S_0) \sim N(-\tfrac12\sigma^2, \sigma^2) = N(-${tex(I1_HALF)}, 1)\).`),
        L(T`\(P(S_1 > S_0) = P(Z > ${tex(I1_Z)}) = 1 - \Phi(${tex(I1_Z)}) \approx ${tex(1 - I1_PHI)}\).`, T`\(P(S_1 > S_0) = P(Z > ${tex(I1_Z)}) = 1 - \Phi(${tex(I1_Z)}) \approx ${tex(1 - I1_PHI)}\).`),
        L(`Wert etwa ${num(I1_ANS, 2)} €; verkaufen würde man etwas darüber, um einen Spread zu verdienen.`, `Value about €${num(I1_ANS, 2)}; you would sell a little above it to earn a spread.`)
      ],
      solution: L(T`<p>Die Wette zahlt ${I1.pay} € genau dann, wenn \(S_1 > S_0\). Ihr Wert ist also \(${I1.pay} \cdot P(S_1 > S_0)\). Nach der Lösung der GBM ist</p>\[\ln(S_1/S_0) = (\mu - \tfrac12\sigma^2) \cdot 1 + \sigma W_1 \sim N(-${tex(I1_HALF)};\ 1),\]<p>also \(P(S_1 > S_0) = P(Z > ${tex(I1_Z)}) = 1 - ${tex(I1_PHI)} = ${tex(1 - I1_PHI)}\) und der Wert \(${I1.pay} \cdot ${tex(1 - I1_PHI)} = ${tex(I1_ANS)}\) €. Obwohl der Kurs im Mittel fair bleibt (\(E[S_1] = S_0\)), steigt er nur in knapp einem Drittel der Fälle: Wenige große Anstiege gleichen viele Verluste aus. Mit Zins 0 ist \(\mu = 0\) übrigens genau die Annahme der Optionsbewertung in Märkte 7; dort heißt diese Wahrscheinlichkeit \(N(d_2)\).</p>`,
        T`<p>The bet pays €${I1.pay} exactly when \(S_1 > S_0\). So its value is \(${I1.pay} \cdot P(S_1 > S_0)\). By the solution of the GBM,</p>\[\ln(S_1/S_0) = (\mu - \tfrac12\sigma^2) \cdot 1 + \sigma W_1 \sim N(-${tex(I1_HALF)}, 1),\]<p>so \(P(S_1 > S_0) = P(Z > ${tex(I1_Z)}) = 1 - ${tex(I1_PHI)} = ${tex(1 - I1_PHI)}\) and the value is \(${I1.pay} \cdot ${tex(1 - I1_PHI)} = ${tex(I1_ANS)}\) euros. Although the price stays fair on average (\(E[S_1] = S_0\)), it rises in only just under a third of cases: a few large rises make up for many losses. Incidentally, with zero interest \(\mu = 0\) is exactly the assumption of option pricing in Markets 7; there this probability is called \(N(d_2)\).</p>`),
      followUps: [
        {
          q: L('Steht die Aktie in einem Jahr eher höher oder tiefer – und wo liegen Erwartungswert und Median?', 'Is the share more likely to be higher or lower in a year – and where are its mean and median?'),
          a: L(T`Eher tiefer, mit Wahrscheinlichkeit ${pct(I1_PHI, 0)}. Der Erwartungswert bleibt \(S_0\), weil \(\mu = 0\); der Median ist \(S_0 e^{-${tex(I1_HALF)}} \approx ${tex(I1_MEDIAN, 2)}\,S_0\).`,
            T`Lower, with probability ${pct(I1_PHI, 0)}. The mean stays \(S_0\), because \(\mu = 0\); the median is \(S_0 e^{-${tex(I1_HALF)}} \approx ${tex(I1_MEDIAN, 2)}\,S_0\).`)
        },
        {
          q: L(T`Bei welcher Drift \(\mu\) wäre die Wette genau ${I1.pay / 2} € wert?`, T`At what drift \(\mu\) would the bet be worth exactly €${I1.pay / 2}?`),
          a: L(T`Wenn \(\ln(S_1/S_0)\) den Mittelwert 0 hat: \(\mu - \tfrac12\sigma^2 = 0\), also \(\mu = ${tex(I1.sig * I1.sig / 2)}\), 50 % pro Jahr.`, T`When \(\ln(S_1/S_0)\) has mean 0: \(\mu - \tfrac12\sigma^2 = 0\), so \(\mu = ${tex(I1.sig * I1.sig / 2)}\), 50% per year.`)
        },
        {
          q: L(T`Und bei \(\sigma = 20\,\%\)? (\(\Phi(${tex(I1_LOW.sig / 2)}) \approx ${tex(PHI4(I1_LOW.sig / 2))}\).)`, T`And with \(\sigma = 20\%\)? (\(\Phi(${tex(I1_LOW.sig / 2)}) \approx ${tex(PHI4(I1_LOW.sig / 2))}\).)`),
          a: L(T`Dann \(z = ${tex(I1_LOW.sig / 2)}\) und der Wert \(${I1.pay} \cdot (1 - ${tex(PHI4(I1_LOW.sig / 2))}) \approx ${tex(I1_LOW_ANS, 2)}\) €. Je kleiner \(\sigma\), desto näher an ${I1.pay / 2} €.`,
            T`Then \(z = ${tex(I1_LOW.sig / 2)}\) and the value is \(${I1.pay} \cdot (1 - ${tex(PHI4(I1_LOW.sig / 2))}) \approx ${tex(I1_LOW_ANS, 2)}\) euros. The smaller \(\sigma\), the closer to €${I1.pay / 2}.`)
        }
      ]
    },
    {
      id: 'm6-i2',
      title: L('Wie lange bis zum Beweis?', 'How long until it is proven?'),
      difficulty: 2,
      tags: ['estimation', 'statistics', 'brownian'],
      prompt: L(T`<p>Eine Aktie folgt einer GBM mit \(\mu = 7\,\%\) und \(\sigma = 20\,\%\) pro Jahr. Du willst aus ihrer Kursgeschichte zeigen, dass ihr Logarithmus eine positive Drift \(\nu\) hat: Der wahre Wert \(\nu\) soll so groß sein wie zwei Standardfehler deiner Schätzung \(\hat\nu\) – eine t-Statistik von 2.</p><p>Wie viele Jahre Kursdaten brauchst du? Und hilft es, statt Tageskursen Minutenkurse zu nehmen?</p>`,
        T`<p>A share follows a GBM with \(\mu = 7\%\) and \(\sigma = 20\%\) per year. You want to show from its price history that its logarithm has a positive drift \(\nu\): the true value \(\nu\) should be as large as two standard errors of your estimate \(\hat\nu\) – a t-statistic of 2.</p><p>How many years of price data do you need? And does it help to use minute prices instead of daily prices?</p>`),
      answer: I2_ANS,
      tol: COUNT,
      percentHint: false,
      unit: L('Jahre', 'years'),
      answerText: L(`${I2_ANS} Jahre`, `${I2_ANS} years`),
      mistakes: [
        { value: round6(I2_MU), message: L('Gefragt ist die Drift von ln S: ν = μ − ½σ² = 0,05, nicht μ = 0,07.', 'The question is about the drift of ln S: ν = μ − ½σ² = 0.05, not μ = 0.07.') },
        { value: I2_ROOT, message: L('Das ist √T. Quadriere noch.', 'That is √T. Now square it.') },
        { value: Math.round(I2_ONE), message: L('Zwei Standardfehler: ν = 2σ/√T, nicht σ/√T.', 'Two standard errors: ν = 2σ/√T, not σ/√T.') }
      ],
      hints: [
        L(T`Wie hängt der Schätzer \(\hat\nu\) von den Kursen zwischen Anfang und Ende ab?`, T`How does the estimator \(\hat\nu\) depend on the prices between the start and the end?`),
        L(T`\(\hat\nu = (\ln S_T - \ln S_0)/T\) hat den Standardfehler \(\sigma/\sqrt T\) – unabhängig von der Messfrequenz.`, T`\(\hat\nu = (\ln S_T - \ln S_0)/T\) has the standard error \(\sigma/\sqrt T\) – whatever the sampling frequency.`),
        L(T`\(\nu = \mu - \tfrac12\sigma^2\); setze \(\nu = 2\sigma/\sqrt T\).`, T`\(\nu = \mu - \tfrac12\sigma^2\); set \(\nu = 2\sigma/\sqrt T\).`)
      ],
      steps: [
        L(T`\(\nu = \mu - \tfrac12\sigma^2 = ${tex(I2.mu)} - ${tex(I2_HALF)} = ${tex(I2_NU)}\).`, T`\(\nu = \mu - \tfrac12\sigma^2 = ${tex(I2.mu)} - ${tex(I2_HALF)} = ${tex(I2_NU)}\).`),
        L(T`Die Log-Renditen addieren sich, \(\hat\nu\) hängt nur von Anfangs- und Endkurs ab: \(\operatorname{SE}(\hat\nu) = \sigma/\sqrt T\).`, T`Log returns add up, so \(\hat\nu\) depends only on the first and the last price: \(\operatorname{SE}(\hat\nu) = \sigma/\sqrt T\).`),
        L(T`\(\nu\sqrt T/\sigma = 2 \iff T = (2\sigma/\nu)^2 = (${tex(I2.t * I2.sig)}/${tex(I2_NU)})^2 = ${I2_ANS}\) Jahre.`, T`\(\nu\sqrt T/\sigma = 2 \iff T = (2\sigma/\nu)^2 = (${tex(I2.t * I2.sig)}/${tex(I2_NU)})^2 = ${I2_ANS}\) years.`),
        L(T`Minutenkurse helfen für \(\nu\) nicht – nur für \(\sigma\).`, T`Minute prices do not help for \(\nu\) – only for \(\sigma\).`)
      ],
      solution: L(T`<p>Die Drift von \(\ln S\) ist \(\nu = \mu - \tfrac12\sigma^2 = ${tex(I2.mu)} - ${tex(I2_HALF)} = ${tex(I2_NU)}\). Der natürliche Schätzer ist der Mittelwert aller Log-Renditen, aufs Jahr hochgerechnet. Weil sich Log-Renditen addieren, ist das \(\hat\nu = (\ln S_T - \ln S_0)/T = \nu + \sigma W_T/T\): Die Zwischenkurse kürzen sich weg, und der Standardfehler ist \(\sigma/\sqrt T\), ganz gleich, wie oft man abliest.</p><p>Gefordert ist \(\nu = 2\sigma/\sqrt T\), also</p>\[T = \left(\frac{2\sigma}{\nu}\right)^2 = \left(\frac{${tex(I2.t * I2.sig)}}{${tex(I2_NU)}}\right)^2 = ${I2_ANS}\ \text{Jahre}.\]<p>Minutenkurse ändern daran nichts. Sie machen nur \(\hat\sigma\) genauer – darum ist \(\sigma\) leicht und \(\mu\) schwer.</p>`,
        T`<p>The drift of \(\ln S\) is \(\nu = \mu - \tfrac12\sigma^2 = ${tex(I2.mu)} - ${tex(I2_HALF)} = ${tex(I2_NU)}\). The natural estimator is the mean of all log returns, scaled up to a year. Because log returns add up, that is \(\hat\nu = (\ln S_T - \ln S_0)/T = \nu + \sigma W_T/T\): the intermediate prices cancel, and the standard error is \(\sigma/\sqrt T\), however often you read the price.</p><p>We need \(\nu = 2\sigma/\sqrt T\), so</p>\[T = \left(\frac{2\sigma}{\nu}\right)^2 = \left(\frac{${tex(I2.t * I2.sig)}}{${tex(I2_NU)}}\right)^2 = ${I2_ANS}\ \text{years}.\]<p>Minute prices change nothing here. They only make \(\hat\sigma\) more precise – which is why \(\sigma\) is easy and \(\mu\) is hard.</p>`),
      followUps: [
        {
          q: L(T`Wie genau kennst du \(\sigma\) nach einem Jahr Tagesdaten?`, T`How precisely do you know \(\sigma\) after one year of daily data?`),
          a: L(T`250 Renditen: relativer Standardfehler \(1/\sqrt{500} \approx ${tex(I2_SIGREL * 100, 1)}\,\%\), also \(\hat\sigma \approx ${tex(I2.sig)} \pm ${tex(I2.sig * I2_SIGREL, 3)}\).`,
            T`250 returns: relative standard error \(1/\sqrt{500} \approx ${tex(I2_SIGREL * 100, 1)}\%\), so \(\hat\sigma \approx ${tex(I2.sig)} \pm ${tex(I2.sig * I2_SIGREL, 3)}\).`)
        },
        {
          q: L(T`Und wenn du statt \(\nu\) direkt \(\mu > 0\) zeigen willst?`, T`And if you want to show \(\mu > 0\) directly instead of \(\nu\)?`),
          a: L(T`\(\hat\mu = \hat\nu + \tfrac12\hat\sigma^2\) hat praktisch denselben Standardfehler \(\sigma/\sqrt T\), weil \(\hat\sigma\) so genau ist. Aus \(\mu\sqrt T/\sigma = 2\) folgt \(T = (${tex(I2.t * I2.sig)}/${tex(I2.mu)})^2 \approx ${tex(I2_MU, 1)}\) Jahre.`,
            T`\(\hat\mu = \hat\nu + \tfrac12\hat\sigma^2\) has practically the same standard error \(\sigma/\sqrt T\), because \(\hat\sigma\) is so precise. From \(\mu\sqrt T/\sigma = 2\) it follows that \(T = (${tex(I2.t * I2.sig)}/${tex(I2.mu)})^2 \approx ${tex(I2_MU, 1)}\) years.`)
        },
        {
          q: L('Ein Backtest über drei Monate Minutendaten zeigt eine annualisierte Drift von 40 %. Was sagst du?', 'A backtest over three months of minute data shows an annualised drift of 40%. What do you say?'),
          a: L(T`Standardfehler \(\sigma/\sqrt T = ${tex(I2.sig)}/\sqrt{${tex(I2_SHORT.T)}} = ${tex(I2_SHORT_SE)}\), also \(t = ${tex(I2_SHORT.drift / I2_SHORT_SE)}\): Rauschen, egal wie viele Minuten es sind.`,
            T`Standard error \(\sigma/\sqrt T = ${tex(I2.sig)}/\sqrt{${tex(I2_SHORT.T)}} = ${tex(I2_SHORT_SE)}\), so \(t = ${tex(I2_SHORT.drift / I2_SHORT_SE)}\): noise, however many minutes there are.`)
        }
      ]
    },
    {
      id: 'm6-i3',
      title: L('Wie viel Hebel?', 'How much leverage?'),
      difficulty: 3,
      tags: ['calculus', 'brownian', 'expectation'],
      prompt: L(T`<p>Eine Aktie folgt einer GBM mit \(\mu = 8\,\%\) und \(\sigma = 20\,\%\) pro Jahr. Du kannst zum Zins 0 Geld leihen und hältst stets das \(L\)-Fache deines Vermögens \(V\) in der Aktie (bei \(L = 2\) also doppelt so viel, wie du besitzt); du schichtest laufend um.</p><p>Welches \(L\) lässt dein Vermögen auf lange Sicht am schnellsten wachsen – gemessen an der Drift von \(\ln V\), also am Wachstum des typischen Pfads?</p>`,
        T`<p>A share follows a GBM with \(\mu = 8\%\) and \(\sigma = 20\%\) per year. You can borrow money at zero interest and always hold \(L\) times your wealth \(V\) in the share (at \(L = 2\), twice as much as you own); you rebalance continuously.</p><p>Which \(L\) makes your wealth grow fastest in the long run – measured by the drift of \(\ln V\), that is, by the growth of the typical path?</p>`),
      answer: I3_ANS,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      mistakes: [
        { value: I3_ZERO, message: L(T`Bei \(L = ${I3_ZERO}\) ist die Drift von \(\ln V\) gleich \(${I3_ZERO} \cdot ${tex(I3.mu)} - \tfrac12 \cdot ${I3_ZERO * I3_ZERO} \cdot ${tex(I3_VAR)} = 0\): Der typische Pfad wächst gar nicht.`, T`At \(L = ${I3_ZERO}\) the drift of \(\ln V\) is \(${I3_ZERO} \cdot ${tex(I3.mu)} - \tfrac12 \cdot ${I3_ZERO * I3_ZERO} \cdot ${tex(I3_VAR)} = 0\): the typical path does not grow at all.`) },
        { value: round6(I3.mu / (2 * I3_VAR)), message: L('Der Itô-Term ist −½L²σ², nicht −L²σ².', 'The Itô term is −½L²σ², not −L²σ².') },
        { value: round6(I3.mu / I3.sig), message: L('μ/σ ist die Sharpe-Ratio, nicht der beste Hebel. Maximiere Lμ − ½L²σ².', 'μ/σ is the Sharpe ratio, not the best leverage. Maximise Lμ − ½L²σ².') }
      ],
      hints: [
        L(T`Wie sieht \(dV\) aus, wenn \(L \cdot V\) in der Aktie steckt?`, T`What does \(dV\) look like when \(L \cdot V\) is in the share?`),
        L(T`\(dV = L\,V\,dS/S\): \(V\) ist selbst eine GBM. Mit welchem Drift- und Volatilitätsparameter?`, T`\(dV = L\,V\,dS/S\): \(V\) is itself a GBM. With which drift and volatility parameters?`),
        L(T`Die Drift von \(\ln V\) ist \(L\mu - \tfrac12 L^2\sigma^2\). Maximiere über \(L\).`, T`The drift of \(\ln V\) is \(L\mu - \tfrac12 L^2\sigma^2\). Maximise over \(L\).`)
      ],
      steps: [
        L(T`\(dV = L\,V\,(\mu\,dt + \sigma\,dW)\): eine GBM mit Drift \(L\mu\) und Volatilität \(L\sigma\).`, T`\(dV = L\,V\,(\mu\,dt + \sigma\,dW)\): a GBM with drift \(L\mu\) and volatility \(L\sigma\).`),
        L(T`Itô für \(\ln V\): Drift \(g(L) = L\mu - \tfrac12 L^2\sigma^2\).`, T`Itô for \(\ln V\): drift \(g(L) = L\mu - \tfrac12 L^2\sigma^2\).`),
        L(T`\(g'(L) = \mu - L\sigma^2 = 0 \Rightarrow L^* = \mu/\sigma^2 = ${tex(I3.mu)}/${tex(I3_VAR)} = ${tex(I3_ANS)}\).`, T`\(g'(L) = \mu - L\sigma^2 = 0 \Rightarrow L^* = \mu/\sigma^2 = ${tex(I3.mu)}/${tex(I3_VAR)} = ${tex(I3_ANS)}\).`),
        L(T`\(g(${tex(I3_ANS)}) = ${tex(I3_G)}\) gegen \(g(1) = ${tex(I3_G1)}\) ohne Hebel; bei \(L = ${I3_ZERO}\) ist \(g = 0\).`, T`\(g(${tex(I3_ANS)}) = ${tex(I3_G)}\) against \(g(1) = ${tex(I3_G1)}\) without leverage; at \(L = ${I3_ZERO}\), \(g = 0\).`)
      ],
      solution: L(T`<p>Mit \(L\,V\) in der Aktie und dem Rest geliehen (Zins 0) ändert sich das Vermögen um \(dV = L\,V\,dS/S = L\mu\,V\,dt + L\sigma\,V\,dW\). \(V\) ist also eine GBM mit Drift \(L\mu\) und Volatilität \(L\sigma\), und Itô für \(\ln V\) gibt</p>\[d(\ln V) = \big(L\mu - \tfrac12 L^2\sigma^2\big)\,dt + L\sigma\,dW.\]<p>Die Wachstumsrate des typischen Pfads ist \(g(L) = L\mu - \tfrac12 L^2\sigma^2\), eine nach unten offene Parabel. Aus \(g'(L) = \mu - L\sigma^2 = 0\) folgt</p>\[L^* = \frac{\mu}{\sigma^2} = \frac{${tex(I3.mu)}}{${tex(I3_VAR)}} = ${tex(I3_ANS)},\qquad g(L^*) = \frac{\mu^2}{2\sigma^2} = ${tex(I3_G)}.\]<p>Ohne Hebel wären es \(${tex(I3_G1)}\). Mehr Hebel bringt mehr Erwartungswert, aber der Itô-Term \(-\tfrac12 L^2\sigma^2\) wächst quadratisch: Ab \(L = ${I3_ZERO}\) wächst der typische Pfad gar nicht mehr.</p>`,
        T`<p>With \(L\,V\) in the share and the rest borrowed (zero interest), wealth changes by \(dV = L\,V\,dS/S = L\mu\,V\,dt + L\sigma\,V\,dW\). So \(V\) is a GBM with drift \(L\mu\) and volatility \(L\sigma\), and Itô for \(\ln V\) gives</p>\[d(\ln V) = \big(L\mu - \tfrac12 L^2\sigma^2\big)\,dt + L\sigma\,dW.\]<p>The growth rate of the typical path is \(g(L) = L\mu - \tfrac12 L^2\sigma^2\), a parabola opening downwards. From \(g'(L) = \mu - L\sigma^2 = 0\) it follows that</p>\[L^* = \frac{\mu}{\sigma^2} = \frac{${tex(I3.mu)}}{${tex(I3_VAR)}} = ${tex(I3_ANS)},\qquad g(L^*) = \frac{\mu^2}{2\sigma^2} = ${tex(I3_G)}.\]<p>Without leverage it would be \(${tex(I3_G1)}\). More leverage brings more expected value, but the Itô term \(-\tfrac12 L^2\sigma^2\) grows quadratically: from \(L = ${I3_ZERO}\) on, the typical path no longer grows at all.</p>`),
      followUps: [
        {
          q: L(T`Warum maximiert man nicht einfach den Erwartungswert \(E[V_t]\)?`, T`Why not simply maximise the expected value \(E[V_t]\)?`),
          a: L(T`\(E[V_t] = V_0 e^{L\mu t}\) wächst mit jedem \(L\). Getragen wird er von wenigen Pfaden mit riesigem Gewinn; der Median \(V_0 e^{g(L)t}\) schrumpft für \(L > ${I3_ZERO}\) gegen 0.`,
            T`\(E[V_t] = V_0 e^{L\mu t}\) grows with every \(L\). It is carried by a few paths with huge gains; the median \(V_0 e^{g(L)t}\) shrinks towards 0 for \(L > ${I3_ZERO}\).`)
        },
        {
          q: L(T`Was passiert bei \(L = 5\)?`, T`What happens at \(L = 5\)?`),
          a: L(T`\(g(5) = 5 \cdot ${tex(I3.mu)} - \tfrac12 \cdot 25 \cdot ${tex(I3_VAR)} = ${tex(growth(5))}\): Der typische Pfad fällt um 10 % Log-Rendite pro Jahr, obwohl der Erwartungswert mit 40 % pro Jahr wächst.`,
            T`\(g(5) = 5 \cdot ${tex(I3.mu)} - \tfrac12 \cdot 25 \cdot ${tex(I3_VAR)} = ${tex(growth(5))}\): the typical path loses 10% in log return per year, although the expected value grows at 40% per year.`)
        },
        {
          q: L(T`Und mit einem Zins \(r\) auf Geliehenes und auf Bargeld?`, T`And with an interest rate \(r\) on borrowed money and on cash?`),
          a: L(T`Dann \(dV = V\big[(r + L(\mu - r))\,dt + L\sigma\,dW\big]\), also \(g(L) = r + L(\mu - r) - \tfrac12 L^2\sigma^2\) und \(L^* = (\mu - r)/\sigma^2\).`,
            T`Then \(dV = V\big[(r + L(\mu - r))\,dt + L\sigma\,dW\big]\), so \(g(L) = r + L(\mu - r) - \tfrac12 L^2\sigma^2\) and \(L^* = (\mu - r)/\sigma^2\).`)
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
