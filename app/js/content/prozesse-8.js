/* Stochastische Prozesse, Level 8: SDEs und Simulation. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const S = SL.stats;
  const AREA = 'prozesse';

  // Counts are exact; levels such as prices get an absolute tolerance, because 1 % of 100 is a whole price step.
  const INT = { abs: 0.01, rel: 0 };
  const DEC = { abs: 0.01, rel: 0 };
  // Euler–Maruyama results below 10 in size: three significant digits always land within 0.005.
  const TIGHT = { abs: 0.006, rel: 0 };

  // ---------- Helpers ----------

  // Standard normal distribution function (Abramowitz–Stegun 7.1.26, error below 2e-7).
  function normCdf(x) {
    const t = 1 / (1 + (0.3275911 * Math.abs(x)) / Math.SQRT2);
    const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
    const erf = 1 - poly * Math.exp(-x * x / 2);
    return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
  }

  // TeX for "+ x" or "- |x|" after a previous term, and a number in brackets if negative.
  const plus = (x, d) => (x < 0 ? ' - ' : ' + ') + tex(Math.abs(x), d);
  const br = (x, d) => (x < 0 ? '(' + tex(x, d) + ')' : tex(x, d));
  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  const sub = (k) => String(k).split('').map((c) => SUB[Number(c)]).join('');

  // A small table for a card's `given` box; the first cell of each row is the row label.
  const givenTable = (head, rows) => '<div class="table-scroll"><table class="stat-table"><thead><tr>'
    + head.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map((r) => '<tr><th>' + r[0] + '</th>' + r.slice(1).map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';

  // Keeps diagnosed mistakes that differ from the answer and from each other.
  function mistakesFor(answer, tol, list) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value)) return;
      if (Math.abs(m.value - answer) <= 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) < 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  // A given value would be accepted as the answer (with the task's tolerance); two values agree to three significant digits.
  const repeats = (answer, given, tol) => given.some((x) => SL.ui.isCorrect(x, { answer, tol }));
  const sameRounded = (a, b) => Number(a.toPrecision(3)) === Number(b.toPrecision(3));

  // Draws random parameters until the result is well conditioned.
  function draw(rng, make, ok) {
    let p = make(rng);
    for (let i = 0; i < 50 && !ok(p); i += 1) p = make(rng);
    return p;
  }

  // ---------- Chart helpers ----------

  const THIN = 'stroke-width:1.2;stroke-opacity:0.55';

  // Several lines in one colour; with a style (e.g. THIN) applied to just these lines.
  function lines(chart, list, cls, style) {
    list.forEach((pts) => chart.line(pts, { cls }));
    if (!style || !list.length) return;
    const all = chart.svg.querySelectorAll('path.line');
    for (let i = all.length - list.length; i < all.length; i += 1) all[i].setAttribute('style', style);
  }

  function dashed(chart, pts, cls) {
    chart.line(pts, { cls });
    const all = chart.svg.querySelectorAll('path.line');
    all[all.length - 1].setAttribute('stroke-dasharray', '6 5');
    all[all.length - 1].setAttribute('style', 'stroke-width:1.6');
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

  const TIME = L('Zeit t', 'time t');

  // ---------- Widgets ----------

  // Lesson 1: X_t = μt + σW_t, 20 paths on the same random numbers; sliders for μ and σ.
  function driftFan(el, api) {
    const N = 20;
    const STEPS = 80;
    const HOR = 4;
    const DT = HOR / STEPS;
    let mu = 0.5;
    let sigma = 1;
    let changes = 0;
    let finished = false;
    let Z = normals(api.rng, N, STEPS);
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    const sMu = SL.ui.slider({ label: L('Drift μ', 'Drift μ'), min: -1, max: 1, step: 0.25, value: mu, format: (v) => num(v, 2), onInput: (v) => { mu = v; touch(); } });
    const sSig = SL.ui.slider({ label: L('Diffusion σ', 'Diffusion σ'), min: 0, max: 1.5, step: 0.25, value: sigma, format: (v) => num(v, 2), onInput: (v) => { sigma = v; touch(); } });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('Neue Pfade', 'New paths'), () => { Z = normals(api.rng, N, STEPS); touch(); }, 'btn-primary')),
      h('div', { class: 'controls' }, sMu.el, sSig.el),
      box,
      SL.ui.legend([{ cls: 'c-emp', label: L('20 Pfade', '20 paths') }, { cls: 'c-theory', label: L('Gerade μt, gestrichelt μt ± 2σ√t', 'line μt, dashed μt ± 2σ√t') }]),
      readout, goal);

    function touch() {
      changes += 1;
      render();
      if (changes >= 3 && !finished) {
        finished = true;
        api.done();
        render();
      }
    }

    function render() {
      clear(box);
      const c = SL.Chart(box, { x: [0, HOR], y: [-8, 8], height: 220, xLabel: TIME, xTicks: [0, 1, 2, 3, 4], yTicks: [-8, -4, 0, 4, 8], xFormat: (v) => num(v, 0), yFormat: (v) => num(v, 0) });
      const paths = [];
      const ends = [];
      const kick = sigma * Math.sqrt(DT);
      for (let i = 0; i < N; i += 1) {
        let x = 0;
        const pts = [[0, 0]];
        for (let k = 0; k < STEPS; k += 1) {
          x += mu * DT + kick * Z[i][k];
          pts.push([(k + 1) * DT, x]);
        }
        paths.push(pts);
        ends.push(x);
      }
      lines(c, paths, 'c-emp', THIN);
      c.line([[0, 0], [HOR, mu * HOR]], { cls: 'c-theory' });
      if (sigma > 0) {
        const up = [];
        const lo = [];
        for (let j = 0; j <= 40; j += 1) {
          const t = (HOR * j) / 40;
          up.push([t, mu * t + 2 * sigma * Math.sqrt(t)]);
          lo.push([t, mu * t - 2 * sigma * Math.sqrt(t)]);
        }
        dashed(c, up, 'c-theory');
        dashed(c, lo, 'c-theory');
      }
      const sd = Math.sqrt(Math.max(0, S.variance(ends)));
      readout.textContent = L('Bei t = 4: Mittel der Pfade ', 'At t = 4: mean of the paths ') + num(S.mean(ends), 2) +
        L(' (Theorie μ·4 = ', ' (theory μ·4 = ') + num(mu * HOR, 2) + L('); Standardabweichung ', '); standard deviation ') + num(sd, 2) +
        L(' (Theorie σ·√4 = ', ' (theory σ·√4 = ') + num(2 * sigma, 2) + ')';
      goal.textContent = finished
        ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
        : L('Probiere: Stell σ auf 0. Dann verändere μ.', 'Try this: set σ to 0. Then change μ.');
    }
    render();
  }

  // Lesson 2: four Euler–Maruyama steps with given Z values; the learner may type each new value.
  function eulerStepper(el, api) {
    const X0 = 1;
    const MU = 0.4;
    const SIG = 1;
    const DT = 0.25;
    const ZS = [0.6, -1.4, 0.2, 1.0];
    const KICK = SIG * Math.sqrt(DT);
    const xs = [X0];
    ZS.forEach((z, k) => xs.push(Math.round((xs[k] + MU * DT + KICK * z) * 1e9) / 1e9));
    let k = 0;
    const tbody = h('tbody');
    const prompt = h('p', { class: 'small' });
    const input = h('input', {
      type: 'text', class: 'answer-input', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
      'aria-label': L('Dein Wert', 'Your value'), placeholder: L('z. B. 1,4', 'e.g. 1.4')
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        step();
      }
    });
    const btn = SL.ui.button(L('Schritt prüfen', 'Check step'), () => step(), 'btn-primary');
    const fb = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const box = h('div', { class: 'chart-wrap' });
    el.append(
      h('p', { class: 'sim-stats' }, 'μ = ' + num(MU) + '; σ = ' + num(SIG) + '; Δt = ' + num(DT) + ' → μΔt = ' + num(MU * DT) + '; σ√Δt = ' + num(KICK)),
      h('div', { class: 'table-scroll' }, h('table', { class: 'stat-table' },
        h('thead', null, h('tr', null, ['k', 'Xₖ', 'Zₖ', 'Xₖ₊₁'].map((t) => h('th', null, t)))), tbody)),
      prompt,
      h('div', { class: 'answer-row' }, input, btn),
      fb, box);

    function step() {
      if (k >= ZS.length) return;
      const target = xs[k + 1];
      const calc = 'X' + sub(k + 1) + ' = ' + num(xs[k], 2) + ' + ' + num(MU * DT, 2) + ' + ' + num(KICK, 2) + ' · (' + num(ZS[k], 1) + ') = ' + num(target, 2);
      const raw = input.value.trim();
      if (raw) {
        const r = SL.expr.evaluate(raw);
        if (!r.ok) {
          fb.textContent = r.error;
          return;
        }
        if (Math.abs(r.value - target) > 0.006) {
          let msg = L('Noch nicht. ', 'Not quite. ');
          if (Math.abs(r.value - (xs[k] + MU * DT + SIG * DT * ZS[k])) < 0.006) msg += L('Der Zufallsschritt ist σ·√Δt·Z, nicht σ·Δt·Z. ', 'The random kick is σ·√Δt·Z, not σ·Δt·Z. ');
          else if (Math.abs(r.value - (xs[k] + MU + KICK * ZS[k])) < 0.006) msg += L('Die Drift wirkt nur für die Zeit Δt: μ·Δt = ' + num(MU * DT) + '. ', 'The drift acts only for the time Δt: μ·Δt = ' + num(MU * DT) + '. ');
          fb.textContent = msg + L('Versuche es noch einmal – oder lass das Feld leer, dann wird der Schritt vorgerechnet.', 'Try again – or leave the field empty and the step is worked out for you.');
          return;
        }
        fb.textContent = L('Richtig: ', 'Correct: ') + calc;
      } else {
        fb.textContent = L('Vorgerechnet: ', 'Worked out: ') + calc;
      }
      k += 1;
      input.value = '';
      render();
      if (k === ZS.length) {
        btn.disabled = true;
        input.disabled = true;
        api.done();
      }
    }

    function render() {
      clear(tbody);
      for (let i = 0; i < ZS.length; i += 1) {
        tbody.appendChild(h('tr', null,
          h('th', null, String(i)),
          h('td', null, i <= k ? num(xs[i], 2) : ''),
          h('td', null, num(ZS[i], 1)),
          h('td', null, i < k ? num(xs[i + 1], 2) : i === k ? '?' : '')));
      }
      prompt.textContent = k < ZS.length
        ? L('Schritt ' + (k + 1) + ': ', 'Step ' + (k + 1) + ': ') + 'X' + sub(k + 1) + ' = ' + num(xs[k], 2) + ' + ' + num(MU * DT) + ' + ' + num(KICK) + ' · (' + num(ZS[k], 1) + ') = ?'
        : L('Alle vier Schritte geschafft.', 'All four steps done.');
      clear(box);
      const c = SL.Chart(box, { x: [0, 1], y: [0, 2], height: 170, xLabel: TIME, xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [0, 0.5, 1, 1.5, 2] });
      const pts = xs.slice(0, k + 1).map((x, i) => [i * DT, x]);
      c.line(pts, { cls: 'c-emp' });
      c.dots(pts, { cls: 'c-emp', r: 4 });
    }
    render();
  }

  // Lesson 3: the same Brownian path on a fine grid (256 steps) and on a coarse grid (n steps), with a barrier at 1.
  function coarseFine(el, api) {
    const N = 256;
    const BAR = 1;
    let n = 4;
    let moves = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });

    // The first path crosses the barrier only between the four coarse points, so the effect is visible at once.
    function makePath(special) {
      let p = null;
      for (let a = 0; a < 400; a += 1) {
        p = [0];
        const s = Math.sqrt(1 / N);
        for (let i = 1; i <= N; i += 1) p.push(p[i - 1] + s * api.rng.normal());
        if (!special) return p;
        let fine = -Infinity;
        let coarse = -Infinity;
        for (let i = 0; i <= N; i += 1) {
          fine = Math.max(fine, p[i]);
          if (i % (N / 4) === 0) coarse = Math.max(coarse, p[i]);
        }
        if (fine >= BAR + 0.1 && fine < 2.3 && coarse < BAR - 0.1) return p;
      }
      return p;
    }
    let w = makePath(true);

    const seg = SL.ui.segmented({
      label: L('Grobes Gitter: n Schritte', 'Coarse grid: n steps'),
      options: [4, 16, 64, 256].map((g) => ({ value: g, label: String(g) })),
      value: n,
      onChange: (v) => { n = v; touch(); }
    });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('Neuer Pfad', 'New path'), () => { w = makePath(false); touch(); }, 'btn-primary')),
      seg.el, box,
      SL.ui.legend([{ cls: 'c-muted', label: L('fein: 256 Schritte', 'fine: 256 steps') }, { cls: 'c-emp', label: L('grob: n Schritte', 'coarse: n steps') }, { cls: 'c-bad', label: L('Schranke a = 1', 'barrier a = 1') }]),
      readout);

    function touch() {
      moves += 1;
      render();
      if (moves >= 3 && !finished) {
        finished = true;
        api.done();
      }
    }

    function render() {
      clear(box);
      const c = SL.Chart(box, { x: [0, 1], y: [-2.5, 2.5], height: 220, xLabel: TIME, xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-2, -1, 0, 1, 2] });
      lines(c, [w.map((v, i) => [i / N, v])], 'c-muted', 'stroke-width:1.4');
      const every = N / n;
      const coarse = [];
      for (let i = 0; i <= N; i += every) coarse.push([i / N, w[i]]);
      c.line(coarse, { cls: 'c-emp' });
      if (n <= 16) c.dots(coarse, { cls: 'c-emp', r: 3.5 });
      c.hline(BAR, { cls: 'c-bad' });
      const fineMax = Math.max(...w);
      const coarseMax = Math.max(...coarse.map((p) => p[1]));
      const yes = (b) => (b ? L('ja', 'yes') : L('nein', 'no'));
      readout.textContent = L('Maximum grob (n = ' + n + '): ', 'maximum coarse (n = ' + n + '): ') + num(coarseMax, 2) +
        L('; fein: ', '; fine: ') + num(fineMax, 2) +
        L('; Schranke getroffen? grob ', '; barrier hit? coarse ') + yes(coarseMax >= BAR) + L(', fein ', ', fine ') + yes(fineMax >= BAR) +
        L('; Endwert W(1) auf beiden: ', '; end value W(1) on both: ') + num(w[N], 2);
    }
    render();
  }

  // P(max of W on [0, 1] ≥ 1) = 2 P(W_1 ≥ 1) by the reflection principle.
  const P_ABOVE_1 = 1 - normCdf(1);
  const HIT_EXACT = 2 * P_ABOVE_1;

  // Lesson 3: many days, each checked on four nested grids; share of days on which the barrier is hit.
  function hitRates(el, api) {
    const N = 256;
    const BAR = 1;
    const GRIDS = [4, 16, 64, 256];
    const PER = 200;
    const hits = [0, 0, 0, 0];
    let total = 0;
    let clicks = 0;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('200 Tage simulieren', 'Simulate 200 days'), run, 'btn-primary')),
      box,
      SL.ui.legend([{ cls: 'c-emp', label: L('simulierter Anteil', 'simulated share') }, { cls: 'c-theory', label: L('stetiger Pfad (exakt)', 'continuous path (exact)') }]),
      readout);

    function run() {
      const s = Math.sqrt(1 / N);
      for (let p = 0; p < PER; p += 1) {
        let w = 0;
        const hit = [false, false, false, false];
        for (let i = 1; i <= N; i += 1) {
          w += s * api.rng.normal();
          if (w >= BAR) {
            for (let g = 0; g < 4; g += 1) if (!hit[g] && i % (N / GRIDS[g]) === 0) hit[g] = true;
            // The grids are nested: a hit on the coarsest grid is a hit on all of them.
            if (hit[0]) break;
          }
        }
        hit.forEach((b, g) => { if (b) hits[g] += 1; });
      }
      total += PER;
      clicks += 1;
      render();
      if (clicks === 3) api.done();
    }

    function render() {
      clear(box);
      const c = SL.Chart(box, {
        x: [0.4, 4.6], y: [0, 0.4], height: 200, xTicks: [1, 2, 3, 4], xFormat: (v) => String(GRIDS[Math.round(v) - 1]),
        xLabel: L('Prüfpunkte n pro Tag', 'checkpoints n per day'), yTicks: [0, 0.1, 0.2, 0.3, 0.4], yFormat: (v) => pct(v, 0)
      });
      if (total) c.bars(hits.map((x, g) => ({ x: g + 1, y: x / total })), { cls: 'c-emp', width: 0.6 });
      c.hline(HIT_EXACT, { cls: 'c-theory' });
      readout.textContent = total
        ? total + L(' Tage; getroffen bei n = ', ' days; hit with n = ') + GRIDS.map((g, i) => g + ': ' + pct(hits[i] / total, 1)).join(', ') + L('; exakt: ', '; exact: ') + pct(HIT_EXACT, 1)
        : L('Noch keine Tage simuliert. Exakt (stetig): ', 'No days simulated yet. Exact (continuous): ') + pct(HIT_EXACT, 1);
    }
    render();
  }

  // Lesson 3: the truth switches from σ = 0.5 to σ = 2 at midday; the model keeps σ = 0.5 on ever finer grids.
  const VOL_LOW = 0.5;
  const VOL_HIGH = 2;
  const trueVar = (t) => (t <= 0.5 ? VOL_LOW * VOL_LOW * t : VOL_LOW * VOL_LOW * 0.5 + VOL_HIGH * VOL_HIGH * (t - 0.5));
  const TRUE_SD1 = Math.sqrt(trueVar(1));

  function modelError(el, api) {
    const PATHS = 150;
    const SHOW = 12;
    let n = 4;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const btn = SL.ui.button(L('Gitter verfeinern (n verdoppeln)', 'Refine the grid (double n)'), () => {
      if (n < 256) n *= 2;
      render();
      if (n >= 256) btn.disabled = true;
      if (n >= 64 && !finished) {
        finished = true;
        api.done();
      }
    }, 'btn-primary');
    el.append(h('div', { class: 'sim-buttons' }, btn), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Modell σ = 0,5: Pfade und 95-%-Bereich', 'model σ = 0.5: paths and 95% band') }, { cls: 'c-theory', label: L('wahrer 95-%-Bereich', 'true 95% band') }]),
      readout);

    function render() {
      const dt = 1 / n;
      const kick = VOL_LOW * Math.sqrt(dt);
      const shown = [];
      const ends = [];
      for (let p = 0; p < PATHS; p += 1) {
        let x = 0;
        const pts = p < SHOW ? [[0, 0]] : null;
        for (let k = 1; k <= n; k += 1) {
          x += kick * api.rng.normal();
          if (pts) pts.push([k * dt, x]);
        }
        if (pts) shown.push(pts);
        ends.push(x);
      }
      clear(box);
      const c = SL.Chart(box, { x: [0, 1], y: [-3.5, 3.5], height: 220, xLabel: TIME, xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-3, -2, -1, 0, 1, 2, 3] });
      lines(c, shown, 'c-emp', THIN);
      const band = (f, sign) => Array.from({ length: 41 }, (_, j) => [j / 40, sign * 2 * Math.sqrt(f(j / 40))]);
      dashed(c, band((t) => VOL_LOW * VOL_LOW * t, 1), 'c-emp');
      dashed(c, band((t) => VOL_LOW * VOL_LOW * t, -1), 'c-emp');
      dashed(c, band(trueVar, 1), 'c-theory');
      dashed(c, band(trueVar, -1), 'c-theory');
      c.vline(0.5, { cls: 'c-muted' });
      const sd = Math.sqrt(S.mean(ends.map((x) => x * x)));
      readout.textContent = 'n = ' + n + L(' Schritte; Standardabweichung bei t = 1 aus ', ' steps; standard deviation at t = 1 from ') + PATHS +
        L(' Modellpfaden: ', ' model paths: ') + num(sd, 2) + L('; wahr: ', '; true: ') + num(TRUE_SD1, 2);
    }
    render();
  }

  // Lesson 4: start and slider defaults of the Ornstein–Uhlenbeck fan; its green band is μ ± band · σ/√(2θ).
  const OU = { x0: 3, theta: 1, mu: 0, sigma: 0.5, band: 2 };
  const ouFanMean = (theta, t) => OU.mu + (OU.x0 - OU.mu) * Math.exp(-theta * t);
  const ouFanHalfBand = (theta) => OU.band * OU.sigma / Math.sqrt(2 * theta);

  // Ornstein–Uhlenbeck paths from x0 = 3 with sliders for θ, μ and σ; mean curve, half-life and long-run band.
  function ouFan(el, api) {
    const N = 12;
    const STEPS = 100;
    const HOR = 5;
    const DT = HOR / STEPS;
    const X0 = OU.x0;
    let theta = OU.theta;
    let mu = OU.mu;
    let sigma = OU.sigma;
    let changes = 0;
    let finished = false;
    let Z = normals(api.rng, N, STEPS);
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const sTh = SL.ui.slider({ label: L('Rückstellrate θ', 'Reversion rate θ'), min: 0.25, max: 3, step: 0.25, value: theta, format: (v) => num(v, 2), onInput: (v) => { theta = v; touch(); } });
    const sMu = SL.ui.slider({ label: L('Mittel μ', 'Mean level μ'), min: -2, max: 2, step: 0.5, value: mu, format: (v) => num(v, 1), onInput: (v) => { mu = v; touch(); } });
    const sSig = SL.ui.slider({ label: L('Rauschen σ', 'Noise σ'), min: 0, max: 1.5, step: 0.25, value: sigma, format: (v) => num(v, 2), onInput: (v) => { sigma = v; touch(); } });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('Neue Pfade', 'New paths'), () => { Z = normals(api.rng, N, STEPS); touch(); }, 'btn-primary')),
      h('div', { class: 'controls' }, sTh.el, sMu.el, sSig.el),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('12 Pfade', '12 paths') },
        { cls: 'c-theory', label: L('Mittelwert und Halbwertszeit t½', 'mean and half-life t½') },
        { cls: 'c-alt', label: L('langfristig μ ± 2σ/√(2θ)', 'long run μ ± 2σ/√(2θ)') }]),
      readout);

    function touch() {
      changes += 1;
      render();
      if (changes >= 3 && !finished) {
        finished = true;
        api.done();
      }
    }

    function render() {
      clear(box);
      const c = SL.Chart(box, { x: [0, HOR], y: [-5, 5], height: 230, xLabel: TIME, xTicks: [0, 1, 2, 3, 4, 5], yTicks: [-4, -2, 0, 2, 4], xFormat: (v) => num(v, 0), yFormat: (v) => num(v, 0) });
      const kick = sigma * Math.sqrt(DT);
      const paths = [];
      for (let i = 0; i < N; i += 1) {
        let x = X0;
        const pts = [[0, x]];
        for (let k = 0; k < STEPS; k += 1) {
          x += theta * (mu - x) * DT + kick * Z[i][k];
          pts.push([(k + 1) * DT, x]);
        }
        paths.push(pts);
      }
      lines(c, paths, 'c-emp', THIN);
      const sd = sigma / Math.sqrt(2 * theta);
      if (sigma > 0) {
        c.hline(mu + OU.band * sd, { cls: 'c-alt' });
        c.hline(mu - OU.band * sd, { cls: 'c-alt' });
      }
      const mean = [];
      for (let j = 0; j <= 60; j += 1) {
        const t = (HOR * j) / 60;
        mean.push([t, mu + (X0 - mu) * Math.exp(-theta * t)]);
      }
      c.line(mean, { cls: 'c-theory' });
      const half = Math.LN2 / theta;
      if (half <= HOR) {
        c.vline(half, { cls: 'c-theory', label: 't½' });
        c.dots([[half, mu + (X0 - mu) / 2]], { cls: 'c-theory', r: 4.5 });
      }
      readout.textContent = 't½ = ln 2/θ ≈ ' + num(half, 2) + L('; langfristige Standardabweichung σ/√(2θ) ≈ ', '; long-run standard deviation σ/√(2θ) ≈ ') + num(sd, 2);
    }
    render();
  }

  // Lesson 5: an Avellaneda–Stoikov toy. Distances in cents from the mid; σ²(T − t) is held at 1, so the shift is qγ.
  function asToy(el, api) {
    const A = 0.5;
    const KAPPA = 1;
    const HALF = 1;
    const DT = 0.5;
    const HOR = 60;
    let q = 3;
    let gamma = 0.1;
    let runs = 0;
    let last = null;
    let prev = null;
    const quoteBox = h('div', { class: 'chart-wrap' });
    const invBox = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    const sQ = SL.ui.slider({ label: L('Inventar q zu Beginn', 'Inventory q at the start'), min: -5, max: 5, step: 1, value: q, format: (v) => num(v, 0), onInput: (v) => { q = v; renderQuotes(); } });
    const sG = SL.ui.slider({ label: L('Risikoscheu γ', 'Risk aversion γ'), min: 0, max: 0.2, step: 0.05, value: gamma, format: (v) => num(v, 2), onInput: (v) => { gamma = v; renderQuotes(); } });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('60 Sekunden simulieren', 'Simulate 60 seconds'), run, 'btn-primary')),
      h('div', { class: 'controls' }, sQ.el, sG.el),
      h('div', { class: 'chart-title' }, L('Quotes relativ zum Mittelkurs (Cent)', 'Quotes relative to the mid-price (cents)')),
      quoteBox, readout,
      h('div', { class: 'chart-title' }, L('Inventar über 60 Sekunden', 'Inventory over 60 seconds')),
      invBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('letzter Lauf', 'last run') }, { cls: 'c-muted', label: L('Lauf davor', 'run before') }]),
      goal);

    function quotes(qq, g) {
      const shift = qq * g;
      const bid = -shift - HALF;
      const ask = -shift + HALF;
      return { shift, r: -shift, bid, ask, lb: A * Math.exp(-KAPPA * Math.max(-bid, 0)), la: A * Math.exp(-KAPPA * Math.max(ask, 0)) };
    }

    function run() {
      let qq = q;
      const pts = [[0, qq]];
      for (let t = DT; t <= HOR + 1e-9; t += DT) {
        const z = quotes(qq, gamma);
        if (api.rng.bernoulli(z.lb * DT)) qq += 1;
        if (api.rng.bernoulli(z.la * DT)) qq -= 1;
        pts.push([t, qq]);
      }
      prev = last;
      last = { pts, gamma };
      runs += 1;
      renderInventory();
      if (runs === 2) api.done();
    }

    function renderQuotes() {
      const z = quotes(q, gamma);
      clear(quoteBox);
      const c = SL.Chart(quoteBox, { x: [0, 10], y: [-3.5, 3.5], height: 170, xTicks: [], yTicks: [-3, -2, -1, 0, 1, 2, 3], yFormat: (v) => num(v, 0), grid: false });
      c.hline(0, { cls: 'c-muted' });
      c.text(0.15, 0.32, L('Mitte s', 'mid s'));
      if (Math.abs(z.r) > 0.01) {
        c.hline(z.r, { cls: 'c-alt2' });
        c.text(0.15, z.r + (z.r < 0 ? -0.32 : 0.32), 'r');
      }
      c.segments([{ x1: 3.2, x2: 9.6, y: z.ask, cls: 'c-theory' }, { x1: 3.2, x2: 9.6, y: z.bid, cls: 'c-alt' }]);
      c.text(3.2, z.ask + 0.42, 'Ask: ' + num(z.la, 2) + L(' Fills/s', ' fills/s'));
      c.text(3.2, z.bid - 0.42, 'Bid: ' + num(z.lb, 2) + L(' Fills/s', ' fills/s'));
      readout.textContent = L('Verschiebung qγσ²(T − t) = ', 'shift qγσ²(T − t) = ') + num(z.shift, 2) + '; r = s ' + (z.shift < 0 ? '+ ' : '− ') + num(Math.abs(z.shift), 2) +
        '; Bid ' + num(-z.bid, 2) + L(' unter s, Ask ', ' below s, ask ') + num(z.ask, 2) + (z.ask >= 0 ? L(' über s', ' above s') : L(' unter s', ' below s'));
    }

    function renderInventory() {
      clear(invBox);
      const c = SL.Chart(invBox, { x: [0, HOR], y: [-10, 10], height: 170, xLabel: L('Zeit in Sekunden', 'time in seconds'), xTicks: [0, 15, 30, 45, 60], yTicks: [-10, -5, 0, 5, 10], xFormat: (v) => num(v, 0), yFormat: (v) => num(v, 0) });
      c.hline(0, { cls: 'c-muted' });
      if (prev) {
        c.step(prev.pts, { cls: 'c-muted' });
        const all = c.svg.querySelectorAll('path.line');
        all[all.length - 1].setAttribute('style', 'stroke-width:1.6');
      }
      if (last) c.step(last.pts, { cls: 'c-emp' });
      goal.textContent = runs >= 2
        ? L('Letzter Lauf mit γ = ', 'Last run with γ = ') + num(last.gamma, 2) + (prev ? L(', davor γ = ', ', before that γ = ') + num(prev.gamma, 2) : '') + '.'
        : L('Tipp: einmal mit γ = 0, einmal mit γ = 0,2 simulieren.', 'Tip: simulate once with γ = 0 and once with γ = 0.2.');
    }
    renderQuotes();
    renderInventory();
  }

  // ---------- Lesson 1: drift and diffusion ----------

  const HOOK_MU = 0.1;
  const HOOK_SIG = 2;
  const HOOK_UP = normCdf(HOOK_MU / HOOK_SIG);
  const RACE = Math.round(Math.pow(HOOK_SIG / HOOK_MU, 2));
  const L1 = { x0: 100, mu: 0.4, t: 25, sig: 2 };
  const L1_MEAN = L1.x0 + L1.mu * L1.t;
  const L1_SD = L1.sig * Math.sqrt(L1.t);
  const NH1 = { x0: 50, mu: -1, sig: 3, t: 9 };
  const NH1_MEAN = NH1.x0 + NH1.mu * NH1.t;
  const NH1_SD = NH1.sig * Math.sqrt(NH1.t);
  const band = (lo, hi) => L(T`\([${lo};\ ${hi}]\)`, T`\([${lo}, ${hi}]\)`);

  SL.registerCardLesson({
    id: 'sp8-drift-diffusion',
    area: AREA,
    level: 8,
    order: 1,
    title: L('Drift und Diffusion', 'Drift and diffusion'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Kursindex steigt im Mittel um \(${tex(HOOK_MU)}\) Punkte pro Tag. Von Tag zu Tag schwankt er aber zufällig, mit einer Standardabweichung von \(${HOOK_SIG}\) Punkten. An wie vielen von 100 Tagen schließt er höher als am Vortag?</p>`,
          T`<p>A price index rises by \(${tex(HOOK_MU)}\) points per day on average. From day to day, though, it moves randomly, with a standard deviation of \(${HOOK_SIG}\) points. On how many of 100 days does it close higher than the day before?</p>`),
        options: [
          { value: 'all', label: L('An fast allen', 'On almost all of them'), why: L('Der Trend ist da – aber winzig im Vergleich zur täglichen Schwankung.', 'The trend is there – but it is tiny compared with the daily swings.') },
          { value: 'q75', label: L('An etwa 75', 'On about 75'), why: L('Ein häufiger Tipp. Der Trend hilft aber weniger, als man denkt.', 'A common guess. But the trend helps less than you might think.') },
          { value: 'q52', label: L('An etwa 52', 'On about 52'), why: L('Ein guter Riecher – gleich siehst du, warum.', 'Good instinct – you’ll see why in a moment.') },
          { value: 'q50', label: L('An genau 50 – der Trend spielt keine Rolle', 'On exactly 50 – the trend plays no role'), why: L('Fast: Ein kleiner Vorteil bleibt.', 'Almost: a small edge remains.') }
        ],
        explain: L(T`<p>Der Tagesgewinn ist etwa normalverteilt mit Mittel \(${tex(HOOK_MU)}\) und Standardabweichung \(${HOOK_SIG}\). Positiv ist er mit Wahrscheinlichkeit \(P(Z > ${tex(-HOOK_MU / HOOK_SIG)}) \approx ${tex(HOOK_UP, 2)}\) – an etwa 52 von 100 Tagen. An einem einzelnen Tag geht der Trend im Rauschen unter. Über ein Jahr sieht das anders aus.</p>`,
          T`<p>The daily gain is roughly normal with mean \(${tex(HOOK_MU)}\) and standard deviation \(${HOOK_SIG}\). It is positive with probability \(P(Z > ${tex(-HOOK_MU / HOOK_SIG)}) \approx ${tex(HOOK_UP, 2)}\) – on about 52 of 100 days. On a single day the trend drowns in the noise. Over a year it looks different.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zuerst ganz ohne Zufall: Ein Wert \(X\) startet bei 5 und wächst gleichmäßig um \(\mu = 2\) pro Stunde. Welchen Wert hat er nach 3 Stunden?</p>`,
          T`<p>First with no randomness at all: a value \(X\) starts at 5 and grows steadily by \(\mu = 2\) per hour. What is its value after 3 hours?</p>`),
        answer: 11,
        tol: INT,
        percentHint: false,
        hint: L('Startwert plus Zuwachs pro Stunde mal Stunden.', 'Starting value plus growth per hour times hours.'),
        mistakes: [
          { value: 6, message: L('Das ist nur der Zuwachs – der Startwert 5 fehlt.', 'That is only the growth – the starting value 5 is missing.') },
          { value: 30, message: L('Der Zuwachs wird zum Start addiert, nicht damit multipliziert.', 'The growth is added to the start, not multiplied by it.') }
        ],
        explain: L(T`<p>\(X_t = 5 + 2t\), also \(X_3 = 11\). Das ist eine Gerade mit Steigung \(\mu\): \(X'(t) = \mu\) (Werkzeuge 4). Diesen gleichmäßigen Trend nennen wir <strong>Drift</strong>.</p>`,
          T`<p>\(X_t = 5 + 2t\), so \(X_3 = 11\). This is a straight line with slope \(\mu\): \(X'(t) = \mu\) (Toolkit 4). We call this steady trend the <strong>drift</strong>.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt nur Zufall: \(X_t = \sigma W_t\) mit der Brownschen Bewegung \(W_t\) aus Level 7 und \(\sigma = 3\). Wie groß ist die Standardabweichung von \(X_4\)?</p>`,
          T`<p>Now randomness only: \(X_t = \sigma W_t\) with the Brownian motion \(W_t\) from level 7 and \(\sigma = 3\). What is the standard deviation of \(X_4\)?</p>`),
        answer: 6,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 12, message: L('Die Streuung wächst mit √t, nicht mit t.', 'The spread grows with √t, not with t.') },
          { value: 36, message: L('Das ist die Varianz σ²t. Gefragt ist die Standardabweichung.', 'That is the variance σ²t. The question asks for the standard deviation.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Standardabweichung hat \(W_4\)? (Erinnerung: \(W_t \sim N(0, t)\).)</p>`, T`<p>What is the standard deviation of \(W_4\)? (Reminder: \(W_t \sim N(0, t)\).)</p>`),
          options: [{ value: 2, label: '2' }, { value: 4, label: '4' }, { value: 16, label: '16' }],
          answer: 2,
          explain: L(T`Varianz 4, also Standardabweichung \(\sqrt 4 = 2\).`, T`Variance 4, so standard deviation \(\sqrt 4 = 2\).`)
        },
        explain: L(T`<p>\(W_4\) hat Standardabweichung \(\sqrt 4 = 2\), also hat \(3 W_4\) die Standardabweichung \(3 \cdot 2 = 6\). Allgemein: \(\sigma\sqrt t\). Den Faktor \(\sigma\), der das Rauschen skaliert, nennen wir <strong>Diffusion</strong> (oder Volatilität).</p>`,
          T`<p>\(W_4\) has standard deviation \(\sqrt 4 = 2\), so \(3 W_4\) has standard deviation \(3 \cdot 2 = 6\). In general: \(\sigma\sqrt t\). We call the factor \(\sigma\) that scales the noise the <strong>diffusion</strong> (or volatility).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Beides zusammen: \(X_t = \mu t + \sigma W_t\), Start bei 0. Verschiebe die Regler und ziehe neue Pfade. Beim Verschieben bleiben die Zufallszahlen gleich – so siehst du, was jeder Regler bewirkt.</p>`,
          T`<p>Both together: \(X_t = \mu t + \sigma W_t\), starting at 0. Move the sliders and draw new paths. While you move a slider, the random numbers stay the same – so you see what each slider does.</p>`),
        widget: driftFan,
        explain: L('μ kippt den ganzen Fächer, σ macht ihn breiter oder schmaler.', 'μ tilts the whole fan, σ makes it wider or narrower.')
      },
      {
        type: 'choice',
        given: L(T`Fächer aus vielen Pfaden von \(X_t = \mu t + \sigma W_t\) mit Start bei 0 (\(W_t\): Brownsche Bewegung); die orange Gerade ist \(\mu t\).`,
          T`Fan of many paths of \(X_t = \mu t + \sigma W_t\) starting at 0 (\(W_t\): Brownian motion); the orange line is \(\mu t\).`),
        body: L('<p>Was passiert mit dem Fächer, wenn σ = 0 ist?</p>', '<p>What happens to the fan when σ = 0?</p>'),
        options: [
          { value: 'line', label: L('Alle Pfade fallen auf die orange Gerade μt', 'All paths fall onto the orange line μt') },
          { value: 'flat', label: L('Alle Pfade werden waagrecht', 'All paths become horizontal'), why: L('Waagrecht wird es nur mit μ = 0. Bei σ = 0 bleibt der Trend μt.', 'They only become horizontal with μ = 0. With σ = 0 the trend μt remains.') },
          { value: 'wide', label: L('Die Pfade streuen stärker', 'The paths spread out more'), why: L('σ ist die Stärke des Rauschens – bei 0 gibt es keins.', 'σ is the strength of the noise – at 0 there is none.') }
        ],
        answer: 'line',
        explain: L(T`<p>Ohne Diffusion bleibt nur die Drift: eine Gerade mit Steigung \(\mu\). Ohne Drift (\(\mu = 0\)) schwanken die Pfade dagegen symmetrisch um 0.</p>`,
          T`<p>Without diffusion only the drift is left: a straight line with slope \(\mu\). Without drift (\(\mu = 0\)), on the other hand, the paths swing symmetrically around 0.</p>`)
      },
      {
        type: 'info',
        title: L('Drift und Diffusion', 'Drift and diffusion'),
        body: L(T`<p>Kurz geschrieben:</p>\[dX_t = \mu\,dt + \sigma\,dW_t.\]<p>Lies das als Regel für einen kleinen Zeitschritt \(\Delta t\): \(X\) ändert sich um \(\mu\,\Delta t\) (Drift, der Trend) plus \(\sigma\,\Delta W\) (Diffusion, das Rauschen) mit \(\Delta W \sim N(0, \Delta t)\). So eine Gleichung heißt <strong>stochastische Differentialgleichung</strong> (SDE). Diese hier hat die Lösung \(X_t = X_0 + \mu t + \sigma W_t\).</p>`,
          T`<p>In short:</p>\[dX_t = \mu\,dt + \sigma\,dW_t.\]<p>Read this as a rule for a small time step \(\Delta t\): \(X\) changes by \(\mu\,\Delta t\) (drift, the trend) plus \(\sigma\,\Delta W\) (diffusion, the noise) with \(\Delta W \sim N(0, \Delta t)\). Such an equation is called a <strong>stochastic differential equation</strong> (SDE). This one has the solution \(X_t = X_0 + \mu t + \sigma W_t\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Kurs startet bei \(X_0 = ${L1.x0}\) mit Drift \(\mu = ${tex(L1.mu)}\) pro Tag und \(\sigma = ${L1.sig}\). Welchen Erwartungswert hat \(X_t\) nach \(t = ${L1.t}\) Tagen?</p>`,
          T`<p>A price starts at \(X_0 = ${L1.x0}\) with drift \(\mu = ${tex(L1.mu)}\) per day and \(\sigma = ${L1.sig}\). What is the expected value of \(X_t\) after \(t = ${L1.t}\) days?</p>`),
        answer: L1_MEAN,
        percentHint: false,
        hint: L(T`Das Rauschen hebt sich im Mittel auf: \(E[W_t] = 0\).`, T`The noise cancels out on average: \(E[W_t] = 0\).`),
        mistakes: [
          { value: L1.x0 + L1.mu, message: L('μ wirkt an jedem Tag: Der Zuwachs ist μ · t.', 'μ acts on every day: the growth is μ · t.') },
          { value: L1.mu * L1.t, message: L('Das ist nur der Zuwachs – der Startwert fehlt.', 'That is only the growth – the starting value is missing.') }
        ],
        explain: L(T`<p>\(E[X_t] = X_0 + \mu t + \sigma E[W_t] = ${L1.x0} + ${tex(L1.mu)} \cdot ${L1.t} = ${tex(L1_MEAN)}\). σ spielt für den Erwartungswert keine Rolle.</p>`,
          T`<p>\(E[X_t] = X_0 + \mu t + \sigma E[W_t] = ${L1.x0} + ${tex(L1.mu)} \cdot ${L1.t} = ${tex(L1_MEAN)}\). σ plays no role in the expected value.</p>`)
      },
      {
        type: 'number',
        given: L(T`Kurs \(X_t = X_0 + \mu t + \sigma W_t\) mit Start \(X_0 = ${L1.x0}\) und Drift \(\mu = ${tex(L1.mu)}\) pro Tag; \(W_t\) ist eine Brownsche Bewegung.`,
          T`Price \(X_t = X_0 + \mu t + \sigma W_t\) with start \(X_0 = ${L1.x0}\) and drift \(\mu = ${tex(L1.mu)}\) per day; \(W_t\) is a Brownian motion.`),
        body: L(T`<p>Derselbe Kurs: \(\sigma = ${L1.sig}\) pro \(\sqrt{\text{Tag}}\). Welche Standardabweichung hat \(X_t\) nach \(t = ${L1.t}\) Tagen?</p>`,
          T`<p>The same price: \(\sigma = ${L1.sig}\) per \(\sqrt{\text{day}}\). What is the standard deviation of \(X_t\) after \(t = ${L1.t}\) days?</p>`),
        answer: L1_SD,
        percentHint: false,
        mistakes: [
          { value: L1.sig * L1.t, message: L('Die Streuung wächst mit √t, nicht mit t.', 'The spread grows with √t, not with t.') },
          { value: L1.sig * L1.sig * L1.t, message: L('Das ist die Varianz σ²t. Zieh noch die Wurzel.', 'That is the variance σ²t. Take the square root.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Varianz \(\sigma^2 t\)?</p>`, T`<p>What is the variance \(\sigma^2 t\)?</p>`),
          options: [{ value: 50, label: '50' }, { value: 100, label: '100' }, { value: 625, label: '625' }],
          answer: 100,
          explain: L(T`\(2^2 \cdot 25 = 100\).`, T`\(2^2 \cdot 25 = 100\).`)
        },
        explain: L(T`<p>\(\sigma\sqrt t = ${L1.sig} \cdot \sqrt{${L1.t}} = ${tex(L1_SD)}\). Die Drift verschiebt nur, sie streut nicht.</p>`,
          T`<p>\(\sigma\sqrt t = ${L1.sig} \cdot \sqrt{${L1.t}} = ${tex(L1_SD)}\). The drift only shifts; it doesn’t spread.</p>`)
      },
      {
        type: 'choice',
        given: L(`Nach ${L1.t} Tagen beträgt der Erwartungswert ${num(L1_MEAN)} und die Standardabweichung ${num(L1_SD)}.`,
          `After ${L1.t} days the expected value is ${num(L1_MEAN)} and the standard deviation is ${num(L1_SD)}.`),
        body: L(`<p>Wo liegen nach ${L1.t} Tagen etwa 95 % aller Pfade? (Faustregel: Mittelwert ± 2 Standardabweichungen.)</p>`,
          `<p>Where do about 95% of all paths lie after ${L1.t} days? (Rule of thumb: mean ± 2 standard deviations.)</p>`),
        options: [
          { value: 'right', label: band(L1_MEAN - 2 * L1_SD, L1_MEAN + 2 * L1_SD) },
          { value: 'one', label: band(L1_MEAN - L1_SD, L1_MEAN + L1_SD), why: L('Das ist ±1 Standardabweichung – dort liegen nur etwa 68 %.', 'That is ±1 standard deviation – only about 68% lie there.') },
          { value: 'sigt', label: band(L1_MEAN - 2 * L1.sig * L1.t, L1_MEAN + 2 * L1.sig * L1.t), why: L('Hier wurde σ·t = 50 statt σ√t = 10 verwendet.', 'This uses σ·t = 50 instead of σ√t = 10.') }
        ],
        answer: 'right',
        explain: L(T`<p>\(${tex(L1_MEAN)} \pm 2 \cdot ${tex(L1_SD)}\). Im Fächer-Bild waren das die gestrichelten Linien.</p>`,
          T`<p>\(${tex(L1_MEAN)} \pm 2 \cdot ${tex(L1_SD)}\). In the fan picture these were the dashed lines.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zum Anfang: \(\mu = ${tex(HOOK_MU)}\) pro Tag und \(\sigma = ${HOOK_SIG}\) pro \(\sqrt{\text{Tag}}\). Die Drift wächst wie \(\mu t\), das Rauschen wie \(\sigma\sqrt t\). Nach wie vielen Tagen sind \(\mu t\) und \(\sigma\sqrt t\) gleich groß? Danach ist die Drift größer.</p>`,
          T`<p>Back to the start: \(\mu = ${tex(HOOK_MU)}\) per day and \(\sigma = ${HOOK_SIG}\) per \(\sqrt{\text{day}}\). The drift grows like \(\mu t\), the noise like \(\sigma\sqrt t\). After how many days are \(\mu t\) and \(\sigma\sqrt t\) equal? After that the drift is larger.</p>`),
        answer: RACE,
        tol: INT,
        percentHint: false,
        mistakes: [{ value: HOOK_SIG / HOOK_MU, message: L('Fast: Aus √t = σ/μ folgt t = (σ/μ)².', 'Almost: √t = σ/μ gives t = (σ/μ)².') }],
        scaffold: {
          body: L(T`<p>Quadriere \(\mu t = \sigma\sqrt t\). Was folgt für \(t\)?</p>`, T`<p>Square \(\mu t = \sigma\sqrt t\). What follows for \(t\)?</p>`),
          options: [{ value: 'a', label: T`\(t = \sigma^2/\mu^2\)` }, { value: 'b', label: T`\(t = \sigma/\mu\)` }, { value: 'c', label: T`\(t = \sigma^2\mu^2\)` }],
          answer: 'a',
          explain: L(T`\(\mu^2 t^2 = \sigma^2 t\), teilen durch \(\mu^2 t\).`, T`\(\mu^2 t^2 = \sigma^2 t\); divide by \(\mu^2 t\).`)
        },
        explain: L(T`<p>\(t = (\sigma/\mu)^2 = ${tex(HOOK_SIG / HOOK_MU)}^2 = ${RACE}\) Tage. Über kurze Zeiten gewinnt das Rauschen. Darum modellieren Market Maker den Mittelkurs für die nächsten Sekunden meist ganz ohne Drift: \(\mu = 0\).</p>`,
          T`<p>\(t = (\sigma/\mu)^2 = ${tex(HOOK_SIG / HOOK_MU)}^2 = ${RACE}\) days. Over short times the noise wins. That is why market makers usually model the mid-price for the next few seconds with no drift at all: \(\mu = 0\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(X_0 = ${NH1.x0}\), \(\mu = ${NH1.mu}\) pro Stunde, \(\sigma = ${NH1.sig}\) pro \(\sqrt{\text{Stunde}}\). Wo liegt nach ${NH1.t} Stunden das obere Ende des Bereichs „Mittelwert ± 2 Standardabweichungen“?</p>`,
          T`<p>\(X_0 = ${NH1.x0}\), \(\mu = ${NH1.mu}\) per hour, \(\sigma = ${NH1.sig}\) per \(\sqrt{\text{hour}}\). After ${NH1.t} hours, where is the upper end of the range “mean ± 2 standard deviations”?</p>`),
        answer: NH1_MEAN + 2 * NH1_SD,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: NH1_MEAN + NH1_SD, message: L('Das ist nur eine Standardabweichung über dem Mittel.', 'That is only one standard deviation above the mean.') },
          { value: NH1.x0 + 2 * NH1_SD, message: L('Die Drift ist negativ: Der Mittelwert sinkt auf 41.', 'The drift is negative: the mean falls to 41.') },
          { value: NH1.x0 - NH1.mu * NH1.t + 2 * NH1_SD, message: L('Vorzeichen: μ = −1 lässt den Mittelwert sinken.', 'Sign: μ = −1 makes the mean fall.') },
          { value: NH1_MEAN + 2 * NH1.sig * NH1.t, message: L('Die Streuung ist σ√t, nicht σt.', 'The spread is σ√t, not σt.') }
        ],
        explain: L(T`<p>Mittelwert \(${NH1.x0} - ${NH1.t} = ${NH1_MEAN}\), Standardabweichung \(${NH1.sig}\sqrt{${NH1.t}} = ${NH1_SD}\). Oberes Ende: \(${NH1_MEAN} + 2 \cdot ${NH1_SD} = ${NH1_MEAN + 2 * NH1_SD}\).</p>`,
          T`<p>Mean \(${NH1.x0} - ${NH1.t} = ${NH1_MEAN}\), standard deviation \(${NH1.sig}\sqrt{${NH1.t}} = ${NH1_SD}\). Upper end: \(${NH1_MEAN} + 2 \cdot ${NH1_SD} = ${NH1_MEAN + 2 * NH1_SD}\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Du schaust viermal so weit in die Zukunft. Was passiert mit der Drift \(\mu t\) und mit der Streuung \(\sigma\sqrt t\)?</p>`,
          T`<p>You look four times as far ahead. What happens to the drift \(\mu t\) and to the spread \(\sigma\sqrt t\)?</p>`),
        options: [
          { value: 'a', label: L(T`\(\mu t\) mal 4, \(\sigma\sqrt t\) mal 2`, T`\(\mu t\) times 4, \(\sigma\sqrt t\) times 2`) },
          { value: 'b', label: L('Beide mal 4', 'Both times 4'), why: L('Die Streuung wächst nur mit √t: √4 = 2.', 'The spread grows only with √t: √4 = 2.') },
          { value: 'c', label: L('Beide mal 2', 'Both times 2'), why: L('Die Drift wächst linear: viermal so lange, viermal so viel Trend.', 'The drift grows linearly: four times as long, four times as much trend.') },
          { value: 'd', label: L(T`\(\mu t\) mal 2, \(\sigma\sqrt t\) mal 4`, T`\(\mu t\) times 2, \(\sigma\sqrt t\) times 4`), why: L('Genau umgekehrt.', 'Exactly the other way round.') }
        ],
        answer: 'a',
        explain: L('<p>Darum gewinnt auf lange Sicht die Drift und auf kurze Sicht das Rauschen.</p>', '<p>That is why the drift wins in the long run and the noise in the short run.</p>')
      }
    ]
  });

  // ---------- Lesson 2: Euler–Maruyama ----------

  const E5 = { x: 10, mu: 2, sig: 0.5, dt: 0.25, z: -1.2 };
  const E5_KICK = E5.sig * Math.sqrt(E5.dt) * E5.z;
  const E5_ANS = E5.x + E5.mu * E5.dt + E5_KICK;
  const E9 = { x: 3, a: -2, sig: 1, dt: 0.25, z: 0.4 };
  const E9_ANS = E9.x + E9.a * E9.x * E9.dt + E9.sig * Math.sqrt(E9.dt) * E9.z;
  const E11 = { s: 100, sig: 0.3, dt: 0.25, z: -2 };
  const E11_ANS = E11.s + E11.sig * Math.sqrt(E11.dt) * E11.z;
  const E12 = { x: 0, mu: 1, sig: 2, dt: 0.01, z0: 1.5, z1: -0.5 };
  const E12_X1 = E12.x + E12.mu * E12.dt + E12.sig * Math.sqrt(E12.dt) * E12.z0;
  const E12_ANS = E12_X1 + E12.mu * E12.dt + E12.sig * Math.sqrt(E12.dt) * E12.z1;
  const E12_NOROOT = E12.x + 2 * E12.mu * E12.dt + E12.sig * E12.dt * (E12.z0 + E12.z1);

  SL.registerCardLesson({
    id: 'sp8-euler',
    area: AREA,
    level: 8,
    order: 2,
    title: L('Euler–Maruyama', 'Euler–Maruyama'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Computer kann keinen stetigen Pfad zeichnen – er rechnet in kleinen Zeitschritten \(\Delta t\). Für \(dX = \sigma\,dW\) mit \(\sigma = 1\) und \(\Delta t = ${tex(0.01)}\): Wie groß ist ein typischer Zufallsschritt?</p>`,
          T`<p>A computer cannot draw a continuous path – it computes in small time steps \(\Delta t\). For \(dX = \sigma\,dW\) with \(\sigma = 1\) and \(\Delta t = ${tex(0.01)}\): how large is a typical random step?</p>`),
        options: [
          { value: 'dt', label: L('Etwa 0,01', 'About 0.01'), why: L('Das wäre Δt selbst. Zufallsschritte sind viel größer.', 'That would be Δt itself. Random steps are much larger.') },
          { value: 'root', label: L('Etwa 0,1', 'About 0.1'), why: L('Das passt zu Level 7: Schritte der Größe √Δt.', 'That matches level 7: steps of size √Δt.') },
          { value: 'one', label: L('Etwa 1', 'About 1'), why: L('So stark schwankt der Pfad über eine ganze Zeiteinheit, nicht in einem kleinen Schritt.', 'That is how much the path moves over a whole time unit, not in one small step.') }
        ],
        explain: L(T`<p>\(\Delta W \sim N(0, \Delta t)\) hat die Standardabweichung \(\sqrt{\Delta t} = ${tex(0.1)}\). Daraus bauen wir jetzt eine Rechenregel.</p>`,
          T`<p>\(\Delta W \sim N(0, \Delta t)\) has standard deviation \(\sqrt{\Delta t} = ${tex(0.1)}\). Now we turn this into a rule you can compute with.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zuerst nur Drift: \(dX = \mu\,dt\) mit \(\mu = 3\). Ein Schritt mit \(\Delta t = ${tex(0.1)}\) ab \(X_0 = 2\): Wie groß ist \(X_1 = X_0 + \mu\,\Delta t\)?</p>`,
          T`<p>Drift only, to begin with: \(dX = \mu\,dt\) with \(\mu = 3\). One step of \(\Delta t = ${tex(0.1)}\) from \(X_0 = 2\): what is \(X_1 = X_0 + \mu\,\Delta t\)?</p>`),
        answer: 2.3,
        tol: DEC,
        percentHint: false,
        mistakes: [{ value: 5, message: L('μ = 3 gilt pro Zeiteinheit. In Δt = 0,1 kommt nur μ·Δt dazu.', 'μ = 3 is per time unit. In Δt = 0.1 only μ·Δt is added.') }],
        explain: L(T`<p>\(2 + 3 \cdot ${tex(0.1)} = ${tex(2.3)}\): Steigung mal Zeitschritt. Das ist das <strong>Euler-Verfahren</strong> für gewöhnliche Differentialgleichungen.</p>`,
          T`<p>\(2 + 3 \cdot ${tex(0.1)} = ${tex(2.3)}\): slope times time step. This is <strong>Euler’s method</strong> for ordinary differential equations.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt der Zufallsschritt: \(\Delta W = \sqrt{\Delta t}\,Z\) mit einer standardnormalverteilten Zahl \(Z\). Wie groß ist \(\Delta W\) für \(\Delta t = ${tex(0.04)}\) und \(Z = ${tex(1.5)}\)?</p>`,
          T`<p>Now the random step: \(\Delta W = \sqrt{\Delta t}\,Z\) with a standard normal number \(Z\). What is \(\Delta W\) for \(\Delta t = ${tex(0.04)}\) and \(Z = ${tex(1.5)}\)?</p>`),
        answer: 0.3,
        percentHint: false,
        mistakes: [{ value: 0.06, message: L('Das ist Δt · Z. Der Zufallsschritt skaliert mit √Δt.', 'That is Δt · Z. The random step scales with √Δt.') }],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\sqrt{${tex(0.04)}}\)?</p>`, T`<p>What is \(\sqrt{${tex(0.04)}}\)?</p>`),
          options: [{ value: 'a', label: T`\(${tex(0.02)}\)` }, { value: 'b', label: T`\(${tex(0.2)}\)` }, { value: 'c', label: T`\(${tex(0.4)}\)` }],
          answer: 'b',
          explain: L(T`\(${tex(0.2)}^2 = ${tex(0.04)}\).`, T`\(${tex(0.2)}^2 = ${tex(0.04)}\).`)
        },
        explain: L(T`<p>\(${tex(0.2)} \cdot ${tex(1.5)} = ${tex(0.3)}\). Warum \(\sqrt{\Delta t}\)? \(\operatorname{Var}(\sqrt{\Delta t}\,Z) = \Delta t \cdot 1 = \Delta t\) – genau die Varianz eines Zuwachses der Brownschen Bewegung.</p>`,
          T`<p>\(${tex(0.2)} \cdot ${tex(1.5)} = ${tex(0.3)}\). Why \(\sqrt{\Delta t}\)? \(\operatorname{Var}(\sqrt{\Delta t}\,Z) = \Delta t \cdot 1 = \Delta t\) – exactly the variance of an increment of Brownian motion.</p>`)
      },
      {
        type: 'info',
        title: 'Euler–Maruyama',
        body: L(T`<p>Beides zusammen ergibt die Rechenregel für \(dX = \mu\,dt + \sigma\,dW\):</p>\[\begin{aligned} X_{k+1} = X_k &+ \mu\,\Delta t \\ &+ \sigma\sqrt{\Delta t}\,Z_k \end{aligned}\]<p>mit neuen, unabhängigen standardnormalen \(Z_0, Z_1, \dots\). \(X_k\) ist der Wert zur Zeit \(k\,\Delta t\). Dieses Verfahren heißt <strong>Euler–Maruyama</strong>: Der Pfad entsteht Schritt für Schritt.</p>`,
          T`<p>Together they give the rule for \(dX = \mu\,dt + \sigma\,dW\):</p>\[\begin{aligned} X_{k+1} = X_k &+ \mu\,\Delta t \\ &+ \sigma\sqrt{\Delta t}\,Z_k \end{aligned}\]<p>with fresh, independent standard normal \(Z_0, Z_1, \dots\). \(X_k\) is the value at time \(k\,\Delta t\). This method is called <strong>Euler–Maruyama</strong>: the path is built step by step.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Schritt: \(X_0 = ${E5.x}\), \(\mu = ${E5.mu}\), \(\sigma = ${tex(E5.sig)}\), \(\Delta t = ${tex(E5.dt)}\) und \(Z_0 = ${tex(E5.z)}\). Wie groß ist \(X_1\)?</p>`,
          T`<p>One step: \(X_0 = ${E5.x}\), \(\mu = ${E5.mu}\), \(\sigma = ${tex(E5.sig)}\), \(\Delta t = ${tex(E5.dt)}\) and \(Z_0 = ${tex(E5.z)}\). What is \(X_1\)?</p>`),
        answer: E5_ANS,
        tol: DEC,
        percentHint: false,
        mistakes: [
          { value: E5.x + E5.mu * E5.dt + E5.sig * E5.dt * E5.z, message: L('Der Zufallsteil braucht √Δt = 0,5, nicht Δt = 0,25.', 'The random part needs √Δt = 0.5, not Δt = 0.25.') },
          { value: E5.x + E5.mu + E5_KICK, message: L('Die Drift wirkt nur für Δt: μ·Δt = 0,5.', 'The drift acts only for Δt: μ·Δt = 0.5.') },
          { value: E5.x + E5.mu * E5.dt + Math.sqrt(E5.dt) * E5.z, message: L('σ = 0,5 fehlt im Zufallsteil.', 'σ = 0.5 is missing from the random part.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist der Zufallsteil \(\sigma\sqrt{\Delta t}\,Z_0\)?</p>`, T`<p>What is the random part \(\sigma\sqrt{\Delta t}\,Z_0\)?</p>`),
          options: [{ value: 'a', label: T`\(${tex(E5_KICK)}\)` }, { value: 'b', label: T`\(${tex(E5.sig * E5.dt * E5.z)}\)` }, { value: 'c', label: T`\(${tex(Math.sqrt(E5.dt) * E5.z)}\)` }],
          answer: 'a',
          explain: L(T`\(${tex(E5.sig)} \cdot ${tex(Math.sqrt(E5.dt))} \cdot (${tex(E5.z)}) = ${tex(E5_KICK)}\).`, T`\(${tex(E5.sig)} \cdot ${tex(Math.sqrt(E5.dt))} \cdot (${tex(E5.z)}) = ${tex(E5_KICK)}\).`)
        },
        explain: T`<p>\(X_1 = ${E5.x} + ${E5.mu} \cdot ${tex(E5.dt)} + ${tex(E5.sig)} \cdot ${tex(Math.sqrt(E5.dt))} \cdot (${tex(E5.z)}) = ${E5.x} + ${tex(E5.mu * E5.dt)} - ${tex(-E5_KICK)} = ${tex(E5_ANS)}\).</p>`
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt du: vier Schritte mit \(X_0 = 1\), \(\mu = ${tex(0.4)}\), \(\sigma = 1\), \(\Delta t = ${tex(0.25)}\) und den Zahlen \(Z_k\) aus der Tabelle. Rechne jeden Schritt und trag ihn ein – oder lass das Feld leer, dann wird er vorgerechnet.</p>`,
          T`<p>Your turn: four steps with \(X_0 = 1\), \(\mu = ${tex(0.4)}\), \(\sigma = 1\), \(\Delta t = ${tex(0.25)}\) and the numbers \(Z_k\) from the table. Compute each step and enter it – or leave the field empty and it is worked out for you.</p>`),
        widget: eulerStepper,
        explain: L(T`<p>Jeder Schritt: derselbe kleine Drift-Schub \(\mu\,\Delta t = ${tex(0.1)}\) plus ein zufälliger Schub \(\sigma\sqrt{\Delta t}\,Z_k = ${tex(0.5)}\,Z_k\).</p>`,
          T`<p>Each step: the same small drift push \(\mu\,\Delta t = ${tex(0.1)}\) plus a random push \(\sigma\sqrt{\Delta t}\,Z_k = ${tex(0.5)}\,Z_k\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Euler–Maruyama für \(dX = \mu\,dt + \sigma\,dW\): vier Schritte mit \(X_0 = 1\); \(\mu = ${tex(0.4)}\); \(\sigma = 1\); \(\Delta t = ${tex(0.25)}\).`,
          T`Euler–Maruyama for \(dX = \mu\,dt + \sigma\,dW\): four steps with \(X_0 = 1\); \(\mu = ${tex(0.4)}\); \(\sigma = 1\); \(\Delta t = ${tex(0.25)}\).`),
        body: L(T`<p>Nach vier Schritten stand der Pfad bei \(X_4 = ${tex(1.6)}\), also \(${tex(0.6)}\) über dem Start. Wie viel davon stammt aus der Drift?</p>`,
          T`<p>After four steps the path stood at \(X_4 = ${tex(1.6)}\), that is \(${tex(0.6)}\) above the start. How much of this comes from the drift?</p>`),
        answer: 0.4,
        percentHint: false,
        mistakes: [
          { value: 0.1, message: L('Das ist ein Schritt – es waren vier.', 'That is one step – there were four.') },
          { value: 0.2, message: L('Das ist der Zufallsteil.', 'That is the random part.') }
        ],
        explain: L(T`<p>\(4 \cdot \mu\,\Delta t = \mu \cdot T = ${tex(0.4)}\). Der Zufallsteil ist \(${tex(0.5)} \cdot (${tex(0.6)} - ${tex(1.4)} + ${tex(0.2)} + ${tex(1)}) = ${tex(0.2)}\). Zusammen \(${tex(0.6)}\).</p>`,
          T`<p>\(4 \cdot \mu\,\Delta t = \mu \cdot T = ${tex(0.4)}\). The random part is \(${tex(0.5)} \cdot (${tex(0.6)} - ${tex(1.4)} + ${tex(0.2)} + ${tex(1)}) = ${tex(0.2)}\). Together \(${tex(0.6)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein häufiger Programmierfehler: Jemand schreibt \(\sigma\,\Delta t\,Z_k\) statt \(\sigma\sqrt{\Delta t}\,Z_k\). Was passiert bei \(\Delta t = ${tex(0.01)}\)?</p>`,
          T`<p>A common coding bug: someone writes \(\sigma\,\Delta t\,Z_k\) instead of \(\sigma\sqrt{\Delta t}\,Z_k\). What happens with \(\Delta t = ${tex(0.01)}\)?</p>`),
        options: [
          { value: 'calm', label: L('Die Zufallsschritte sind 10-mal zu klein', 'The random steps are 10 times too small') },
          { value: 'wild', label: L('Die Zufallsschritte sind 10-mal zu groß', 'The random steps are 10 times too large'), why: L('Δt = 0,01 ist kleiner als √Δt = 0,1 – der Fehler macht die Schritte kleiner.', 'Δt = 0.01 is smaller than √Δt = 0.1 – the bug makes the steps smaller.') },
          { value: 'same', label: L('Kein Unterschied', 'No difference'), why: L('Δt · Z und √Δt · Z unterscheiden sich hier um den Faktor 10.', 'Δt · Z and √Δt · Z differ by a factor of 10 here.') }
        ],
        answer: 'calm',
        explain: L(T`<p>Schlimmer noch: Je feiner das Gitter, desto ruhiger würden die Pfade – für \(\Delta t \to 0\) verschwände das Rauschen ganz. Mit \(\sqrt{\Delta t}\) bleibt die Varianz über eine Zeiteinheit \(n \cdot \Delta t = 1\), egal wie fein.</p>`,
          T`<p>Worse still: the finer the grid, the calmer the paths would get – for \(\Delta t \to 0\) the noise would vanish completely. With \(\sqrt{\Delta t}\) the variance over one time unit stays \(n \cdot \Delta t = 1\), however fine the grid.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Drift darf vom aktuellen Wert abhängen: \(dX = a(X)\,dt + \sigma\,dW\). Euler–Maruyama setzt dann \(a(X_k)\) ein. Mit \(a(x) = -2x\), \(X_k = 3\), \(\sigma = 1\), \(\Delta t = ${tex(E9.dt)}\) und \(Z_k = ${tex(E9.z)}\): Wie groß ist \(X_{k+1}\)?</p>`,
          T`<p>The drift may depend on the current value: \(dX = a(X)\,dt + \sigma\,dW\). Euler–Maruyama then uses \(a(X_k)\). With \(a(x) = -2x\), \(X_k = 3\), \(\sigma = 1\), \(\Delta t = ${tex(E9.dt)}\) and \(Z_k = ${tex(E9.z)}\): what is \(X_{k+1}\)?</p>`),
        answer: E9_ANS,
        percentHint: false,
        mistakes: [
          { value: E9.x - E9.a * E9.x * E9.dt + Math.sqrt(E9.dt) * E9.z, message: L('Vorzeichen: a(3) = −2 · 3 = −6, die Drift zieht nach unten.', 'Sign: a(3) = −2 · 3 = −6, the drift pulls down.') },
          { value: E9.x + E9.a * E9.dt + Math.sqrt(E9.dt) * E9.z, message: L('Die Drift ist a(Xₖ) = −2 · 3, nicht −2.', 'The drift is a(Xₖ) = −2 · 3, not −2.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Drift \(a(3)\)?</p>`, T`<p>What is the drift \(a(3)\)?</p>`),
          options: [{ value: -6, label: T`\(-6\)` }, { value: 6, label: T`\(6\)` }, { value: -2, label: T`\(-2\)` }],
          answer: -6,
          explain: T`\(a(3) = -2 \cdot 3 = -6\).`
        },
        explain: L(T`<p>\(3 + (-6) \cdot ${tex(E9.dt)} + 1 \cdot ${tex(0.5)} \cdot ${tex(E9.z)} = 3 - ${tex(1.5)} + ${tex(0.2)} = ${tex(E9_ANS)}\). Diese Drift zieht immer zu 0 zurück: oberhalb von 0 negativ, unterhalb positiv. Das begegnet dir bei Ornstein–Uhlenbeck wieder.</p>`,
          T`<p>\(3 + (-6) \cdot ${tex(E9.dt)} + 1 \cdot ${tex(0.5)} \cdot ${tex(E9.z)} = 3 - ${tex(1.5)} + ${tex(0.2)} = ${tex(E9_ANS)}\). This drift always pulls back towards 0: negative above 0, positive below. You will meet it again with Ornstein–Uhlenbeck.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ohne Rauschen und mit \(a(x) = -x\) wird jeder Schritt zu \(X_{k+1} = X_k(1 - \Delta t)\). Die exakte Lösung von \(x' = -x\) ab 1 ist \(e^{-t}\). Mach zwei Schritte mit \(\Delta t = ${tex(0.5)}\) ab \(X_0 = 1\): Welchen Wert liefert Euler bei \(t = 1\)?</p>`,
          T`<p>Without noise and with \(a(x) = -x\), each step becomes \(X_{k+1} = X_k(1 - \Delta t)\). The exact solution of \(x' = -x\) from 1 is \(e^{-t}\). Take two steps of \(\Delta t = ${tex(0.5)}\) from \(X_0 = 1\): what value does Euler give at \(t = 1\)?</p>`),
        answer: 0.25,
        percentHint: false,
        mistakes: [
          { value: 0.5, message: L('Das ist nach einem Schritt. Bis t = 1 sind es zwei.', 'That is after one step. Two steps are needed to reach t = 1.') },
          { value: Math.exp(-1), message: L('Das ist die exakte Lösung. Euler liefert etwas anderes.', 'That is the exact solution. Euler gives something else.') }
        ],
        explain: L(T`<p>\(1 \cdot ${tex(0.5)} \cdot ${tex(0.5)} = ${tex(0.25)}\), exakt wäre \(e^{-1} \approx ${tex(Math.exp(-1), 3)}\). Hängt die Drift von \(X\) ab, macht das Gitter einen Fehler. Wie man ihn kleiner bekommt – und welche Fehler kein Gitter behebt –, zeigt die nächste Lektion.</p>`,
          T`<p>\(1 \cdot ${tex(0.5)} \cdot ${tex(0.5)} = ${tex(0.25)}\); the exact value is \(e^{-1} \approx ${tex(Math.exp(-1), 3)}\). When the drift depends on \(X\), the grid causes an error. How to make it smaller – and which errors no grid can fix – is the topic of the next lesson.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Mittelkurs liegt bei \(${E11.s}\). Modell: \(\mu = 0\), \(\sigma = ${tex(E11.sig)}\) pro \(\sqrt{\text{Minute}}\). Ein Euler–Maruyama-Schritt mit \(\Delta t = ${tex(E11.dt)}\) Minuten und \(Z = ${E11.z}\): Wo liegt der nächste Mittelkurs?</p>`,
          T`<p>The mid-price is \(${E11.s}\). Model: \(\mu = 0\), \(\sigma = ${tex(E11.sig)}\) per \(\sqrt{\text{minute}}\). One Euler–Maruyama step with \(\Delta t = ${tex(E11.dt)}\) minutes and \(Z = ${E11.z}\): where is the next mid-price?</p>`),
        answer: E11_ANS,
        tol: DEC,
        percentHint: false,
        mistakes: [
          { value: E11.s + E11.sig * E11.dt * E11.z, message: L('Der Zufallsschritt skaliert mit √Δt = 0,5, nicht mit Δt.', 'The random step scales with √Δt = 0.5, not with Δt.') },
          { value: E11.s + E11.sig * E11.z, message: L('√Δt fehlt: Der Schritt dauert nur eine Viertelminute.', '√Δt is missing: the step lasts only a quarter of a minute.') }
        ],
        explain: T`<p>\(${E11.s} + 0 + ${tex(E11.sig)} \cdot ${tex(Math.sqrt(E11.dt))} \cdot (${E11.z}) = ${tex(E11_ANS)}\).</p>`
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwei Schritte: \(X_0 = 0\), \(\mu = ${E12.mu}\), \(\sigma = ${E12.sig}\), \(\Delta t = ${tex(E12.dt)}\), \(Z_0 = ${tex(E12.z0)}\) und \(Z_1 = ${tex(E12.z1)}\). Wie groß ist \(X_2\)?</p>`,
          T`<p>Two steps: \(X_0 = 0\), \(\mu = ${E12.mu}\), \(\sigma = ${E12.sig}\), \(\Delta t = ${tex(E12.dt)}\), \(Z_0 = ${tex(E12.z0)}\) and \(Z_1 = ${tex(E12.z1)}\). What is \(X_2\)?</p>`),
        answer: E12_ANS,
        percentHint: false,
        mistakes: [
          { value: E12_X1, message: L('Das ist X₁ – es fehlt noch ein Schritt.', 'That is X₁ – one more step is missing.') },
          { value: E12_NOROOT, message: L('Der Zufallsteil braucht √Δt = 0,1, nicht Δt.', 'The random part needs √Δt = 0.1, not Δt.') }
        ],
        explain: L(T`<p>\(\sigma\sqrt{\Delta t} = ${tex(0.2)}\). \(X_1 = 0 + ${tex(0.01)} + ${tex(0.2)} \cdot ${tex(1.5)} = ${tex(E12_X1)}\), dann \(X_2 = ${tex(E12_X1)} + ${tex(0.01)} + ${tex(0.2)} \cdot (${tex(-0.5)}) = ${tex(E12_ANS)}\).</p>`,
          T`<p>\(\sigma\sqrt{\Delta t} = ${tex(0.2)}\). \(X_1 = 0 + ${tex(0.01)} + ${tex(0.2)} \cdot ${tex(1.5)} = ${tex(E12_X1)}\), then \(X_2 = ${tex(E12_X1)} + ${tex(0.01)} + ${tex(0.2)} \cdot (${tex(-0.5)}) = ${tex(E12_ANS)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3: finer grid, same model ----------

  const EULER_FINE = Math.pow(0.9, 10);
  const ERR_COARSE = Math.exp(-1) - 0.25;
  const ERR_FINE = Math.exp(-1) - EULER_FINE;
  const NH3 = { s1: 1, t1: 3, s2: 3, t2: 1 };
  const NH3_MODEL = NH3.s1 * Math.sqrt(NH3.t1 + NH3.t2);
  const NH3_TRUE = Math.sqrt(NH3.s1 * NH3.s1 * NH3.t1 + NH3.s2 * NH3.s2 * NH3.t2);

  SL.registerCardLesson({
    id: 'sp8-gitter',
    area: AREA,
    level: 8,
    order: 3,
    title: L('Feinere Gitter, gleiches Modell', 'Finer grid, same model'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Deine Simulation prüft einen Stop-Loss nur an den Gitterpunkten, 10 pro Tag. Ergebnis: An 20 % der Tage wird er ausgelöst. Du verfeinerst auf 1000 Punkte pro Tag – gleiches Modell. Was passiert mit dem Anteil?</p>',
          '<p>Your simulation checks a stop-loss only at the grid points, 10 per day. Result: it is triggered on 20% of days. You refine to 1000 points per day – same model. What happens to the share?</p>'),
        options: [
          { value: 'up', label: L('Er steigt', 'It goes up'), why: L('Mal sehen, ob das stimmt – und warum.', 'Let’s see whether that holds – and why.') },
          { value: 'down', label: L('Er sinkt', 'It goes down'), why: L('Spannend – schauen wir nach.', 'Interesting – let’s check.') },
          { value: 'same', label: L('Er bleibt gleich – es ist ja dasselbe Modell', 'It stays the same – it is the same model'), why: L('Das Modell ist dasselbe. Aber sieht ein grobes Gitter alles, was der Pfad tut?', 'The model is the same. But does a coarse grid see everything the path does?') }
        ],
        explain: L('Wir lösen das mit einem Bild auf.', 'We’ll resolve this with a picture.')
      },
      {
        type: 'choice',
        body: L('<p>Du schaust nur jede volle Stunde auf einen Kurs. Kann er zwischendurch über eine Marke steigen und bis zur nächsten Kontrolle wieder darunter fallen?</p>',
          '<p>You look at a price only on the hour. Can it rise above a level in between and fall back below it before your next check?</p>'),
        options: [
          { value: 'yes', label: L('Ja, das kann passieren', 'Yes, that can happen') },
          { value: 'no', label: L('Nein – sonst hätte ich es gesehen', 'No – otherwise I would have seen it'), why: L('Genau das ist die Lücke: Zwischen zwei Blicken kann der Kurs hin- und herlaufen.', 'That is exactly the gap: between two looks the price can wander up and back.') },
          { value: 'jumps', label: L('Nur wenn der Kurs springt', 'Only if the price jumps'), why: L('Auch ein stetiger Pfad kann hinauf- und wieder hinunterlaufen.', 'A continuous path can also run up and back down.') }
        ],
        answer: 'yes',
        explain: L('<p>Ein grobes Gitter verpasst solche Ausflüge. Ein Fehler, der nur vom zu groben Zeitgitter kommt, heißt <strong>Diskretisierungsfehler</strong>.</p>',
          '<p>A coarse grid misses such excursions. An error that comes only from a time grid that is too coarse is called a <strong>discretisation error</strong>.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Derselbe Pfad einer Brownschen Bewegung, einmal fein (grau, 256 Schritte) und einmal grob (blau, n Schritte). Rot: eine Schranke bei a = 1. Wechsle n und ziehe ein paar neue Pfade.</p>',
          '<p>The same Brownian path, once on a fine grid (grey, 256 steps) and once on a coarse grid (blue, n steps). Red: a barrier at a = 1. Switch n and draw a few new paths.</p>'),
        widget: coarseFine,
        explain: L('Die blauen Punkte liegen genau auf dem grauen Pfad – das grobe Gitter sieht nur weniger davon.', 'The blue points lie exactly on the grey path – the coarse grid just sees fewer of them.')
      },
      {
        type: 'choice',
        given: L(T`Beide Gitter zeigen denselben Brownschen Pfad auf \([0, 1]\). Das grobe Gitter verwendet jeden 64., 16. oder 4. Punkt des feinen Gitters mit 256 gleich langen Schritten.`,
          T`Both grids show the same Brownian path on \([0, 1]\). The coarse grid uses every 64th, 16th or 4th point of the fine grid with 256 equal steps.`),
        body: L('<p>Was gilt für das Maximum auf dem groben Gitter, verglichen mit dem feinen?</p>', '<p>What holds for the maximum on the coarse grid, compared with the fine one?</p>'),
        options: [
          { value: 'le', label: L('Es ist nie größer', 'It is never larger') },
          { value: 'ge', label: L('Es ist nie kleiner', 'It is never smaller'), why: L('Das grobe Gitter sieht nur einen Teil der feinen Punkte – dessen Maximum kann nicht größer sein.', 'The coarse grid sees only some of the fine points – their maximum cannot be larger.') },
          { value: 'either', label: L('Mal größer, mal kleiner', 'Sometimes larger, sometimes smaller'), why: L('Jeder grobe Punkt ist auch ein feiner Punkt.', 'Every coarse point is also a fine point.') }
        ],
        answer: 'le',
        explain: L('<p>Grobe Punkte sind ein Teil der feinen, also ist das Maximum grob ≤ Maximum fein. Ein grobes Gitter unterschätzt darum, wie oft die Schranke getroffen wird. Der Endwert W(1) ist dagegen auf beiden Gittern derselbe.</p>',
          '<p>The coarse points are some of the fine ones, so maximum coarse ≤ maximum fine. A coarse grid therefore underestimates how often the barrier is hit. The end value W(1), on the other hand, is the same on both grids.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Für den stetigen Pfad kennst du die exakte Antwort aus Level 7, das Spiegelungsprinzip: \(P(\max_{s \le 1} W_s \ge 1) = 2\,P(W_1 \ge 1)\). Mit \(P(W_1 \ge 1) \approx ${tex(P_ABOVE_1, 4)}\): Wie groß ist sie?</p>`,
          T`<p>For the continuous path you know the exact answer from level 7, the reflection principle: \(P(\max_{s \le 1} W_s \ge 1) = 2\,P(W_1 \ge 1)\). With \(P(W_1 \ge 1) \approx ${tex(P_ABOVE_1, 4)}\): what is it?</p>`),
        answer: HIT_EXACT,
        answerText: L('2 · 0,1587 ≈ 0,317', '2 · 0.1587 ≈ 0.317'),
        mistakes: [
          { value: P_ABOVE_1, message: L('Das ist P(W₁ ≥ 1). Das Spiegelungsprinzip verdoppelt.', 'That is P(W₁ ≥ 1). The reflection principle doubles it.') },
          { value: 1 - P_ABOVE_1, message: L('Das ist P(W₁ < 1).', 'That is P(W₁ < 1).') }
        ],
        scaffold: {
          body: L('<p>Warum verdoppelt sich die Wahrscheinlichkeit?</p>', '<p>Why does the probability double?</p>'),
          options: [
            { value: 'refl', label: L('Ein Pfad, der 1 erreicht, endet danach mit gleicher Chance darüber oder darunter', 'A path that reaches 1 ends above or below it afterwards with equal chance') },
            { value: 'two', label: L('Weil es zwei Schranken gibt', 'Because there are two barriers'), why: L('Es gibt nur eine Schranke bei 1.', 'There is only one barrier, at 1.') },
            { value: 'time', label: L('Weil der Pfad doppelt so lange läuft', 'Because the path runs twice as long'), why: L('Der Zeitraum bleibt [0, 1].', 'The time span stays [0, 1].') }
          ],
          answer: 'refl',
          explain: L('Spiegelt man den Pfad ab dem ersten Treffer, wird aus „endet darunter“ „endet darüber“.', 'Reflecting the path after the first hit turns “ends below” into “ends above”.')
        },
        explain: L(T`<p>\(2 \cdot ${tex(P_ABOVE_1, 4)} \approx ${tex(HIT_EXACT, 3)}\): Ein stetiger Pfad trifft die Schranke an knapp 32 % der Tage.</p>`,
          T`<p>\(2 \cdot ${tex(P_ABOVE_1, 4)} \approx ${tex(HIT_EXACT, 3)}\): a continuous path hits the barrier on almost 32% of days.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt viele Tage. Jeder simulierte Pfad wird auf vier Gittern geprüft: an 4, 16, 64 und 256 Punkten. Wie oft trifft er die Schranke? Die orange Linie zeigt den exakten Wert \(${tex(100 * HIT_EXACT, 1)}\,\%\).</p>`,
          T`<p>Now many days. Each simulated path is checked on four grids: at 4, 16, 64 and 256 points. How often does it hit the barrier? The orange line shows the exact value \(${tex(100 * HIT_EXACT, 1)}\%\).</p>`),
        widget: hitRates,
        explain: L('Je feiner das Gitter, desto mehr Treffer – auf denselben Pfaden.', 'The finer the grid, the more hits – on the same paths.')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Viele simulierte Tage mit Brownschen Pfaden auf \([0, 1]\); jeder Pfad wird an 4, 16, 64 und 256 Gitterpunkten darauf geprüft, ob er die Schranke \(a = 1\) erreicht; die orange Linie zeigt den exakten Wert für stetige Pfade, \(${tex(100 * HIT_EXACT, 1)}\,\%\).`,
          T`Many simulated days with Brownian paths on \([0, 1]\); each path is checked at 4, 16, 64 and 256 grid points for whether it reaches the barrier \(a = 1\); the orange line shows the exact value for continuous paths, \(${tex(100 * HIT_EXACT, 1)}\%\).`),
        body: L('<p>Was hast du beobachtet, als das Gitter feiner wurde?</p>', '<p>What did you observe as the grid got finer?</p>'),
        options: [
          { value: 'rise', label: L('Der Anteil steigt mit jedem feineren Gitter und rückt an die orange Linie heran', 'The share rises with every finer grid and moves towards the orange line') },
          { value: 'fall', label: L('Der Anteil sinkt, weil die Schritte kleiner werden', 'The share falls because the steps get smaller'), why: L('Kleinere Schritte, aber mehr Prüfpunkte: Ein feineres Gitter prüft alle Punkte des groben und noch mehr. Der Anteil kann nur steigen.', 'Smaller steps, but more checkpoints: a finer grid checks all points of the coarse one and more. The share can only rise.') },
          { value: 'random', label: L('Der Anteil schwankt ohne Richtung', 'The share moves without a direction'), why: L('Die Gitter sind ineinander geschachtelt: Jeder Treffer auf einem groben Gitter ist auch einer auf dem feineren.', 'The grids are nested: every hit on a coarse grid is also a hit on the finer one.') }
        ],
        answer: 'rise',
        explain: L('<p>Das ist typisch für einen Diskretisierungsfehler: Er wird mit feinerem Gitter kleiner. Die Trefferwahrscheinlichkeit jedes Gitters liegt unter dem exakten Wert, denn auch 256 Punkte sehen nicht jeden Ausflug. Der simulierte Anteil kann durch Zufall trotzdem knapp über der orangen Linie landen. Und der Stop-Loss vom Anfang? Er wird mit feinerem Gitter häufiger ausgelöst.</p>',
          '<p>That is typical of a discretisation error: it shrinks as the grid gets finer. The hit probability of every grid lies below the exact value, because even 256 points don’t see every excursion. By chance, the simulated share can still land just above the orange line. And the stop-loss from the start? On a finer grid it is triggered more often.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>In der letzten Lektion lieferte Euler für \(x' = -x\) mit \(\Delta t = ${tex(0.5)}\) den Wert \(${tex(0.25)}\) statt \(e^{-1} \approx ${tex(Math.exp(-1), 3)}\). Jetzt mit \(\Delta t = ${tex(0.1)}\): zehn Schritte, jeder multipliziert mit \(1 - \Delta t = ${tex(0.9)}\). Welcher Wert ergibt sich bei \(t = 1\)?</p>`,
          T`<p>In the last lesson Euler gave \(${tex(0.25)}\) for \(x' = -x\) with \(\Delta t = ${tex(0.5)}\), instead of \(e^{-1} \approx ${tex(Math.exp(-1), 3)}\). Now with \(\Delta t = ${tex(0.1)}\): ten steps, each multiplying by \(1 - \Delta t = ${tex(0.9)}\). What value results at \(t = 1\)?</p>`),
        answer: EULER_FINE,
        answerText: L('0,9^10 ≈ 0,349', '0.9^10 ≈ 0.349'),
        percentHint: false,
        mistakes: [
          { value: 0.9, message: L('Das ist nach einem Schritt. Bis t = 1 sind es zehn.', 'That is after one step. Ten steps are needed to reach t = 1.') },
          { value: Math.exp(-1), message: L('Das ist die exakte Lösung. Euler bleibt knapp darunter.', 'That is the exact solution. Euler stays slightly below it.') },
          { value: 0.1, message: L('Rechne 0,9 hoch 10, nicht 1 − 0,9.', 'Compute 0.9 to the power 10, not 1 − 0.9.') }
        ],
        scaffold: {
          body: L(T`<p>Wie schreibt man „zehnmal mit \(${tex(0.9)}\) multiplizieren“?</p>`, T`<p>How do you write “multiply by \(${tex(0.9)}\) ten times”?</p>`),
          options: [{ value: 'pow', label: T`\(${tex(0.9)}^{10}\)` }, { value: 'mul', label: T`\(10 \cdot ${tex(0.9)}\)` }, { value: 'sub', label: T`\(1 - 10 \cdot ${tex(0.1)}\)` }],
          answer: 'pow',
          explain: L('Eine Potenz: Jeder Schritt multipliziert mit demselben Faktor.', 'A power: each step multiplies by the same factor.')
        },
        explain: L(T`<p>\(${tex(0.9)}^{10} \approx ${tex(EULER_FINE, 3)}\). Der Fehler schrumpft von \(${tex(ERR_COARSE, 3)}\) auf \(${tex(ERR_FINE, 3)}\): fünfmal feineres Gitter, etwa sechsmal kleinerer Fehler.</p>`,
          T`<p>\(${tex(0.9)}^{10} \approx ${tex(EULER_FINE, 3)}\). The error shrinks from \(${tex(ERR_COARSE, 3)}\) to \(${tex(ERR_FINE, 3)}\): a five times finer grid, a roughly six times smaller error.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Nun ein anderer Fehler. Du hast \(\sigma = ${tex(VOL_LOW)}\) an einem ruhigen Vormittag geschätzt und simulierst den Tag mit konstantem \(\sigma = ${tex(VOL_LOW)}\). In Wahrheit steigt \(\sigma\) zur Tagesmitte auf ${VOL_HIGH}. Verfeinere das Gitter.</p>`,
          T`<p>Now a different error. You estimated \(\sigma = ${tex(VOL_LOW)}\) on a calm morning and simulate the day with constant \(\sigma = ${tex(VOL_LOW)}\). In truth \(\sigma\) rises to ${VOL_HIGH} at midday. Refine the grid.</p>`),
        widget: modelError,
        explain: L('Die blauen Pfade werden feiner – aber sie bleiben im schmalen Bereich des Modells.', 'The blue paths get finer – but they stay inside the model’s narrow band.')
      },
      {
        type: 'number',
        body: L(T`<p>Die Simulation ergab bei jedem Gitter eine Standardabweichung von etwa \(${tex(VOL_LOW)}\) bei \(t = 1\). Und die Wahrheit? Die Zuwächse der beiden Tageshälften sind unabhängig, ihre Varianzen addieren sich: \(${tex(VOL_LOW)}^2 \cdot ${tex(0.5)} + ${VOL_HIGH}^2 \cdot ${tex(0.5)}\). Wie groß ist die wahre Standardabweichung?</p>`,
          T`<p>On every grid the simulation gave a standard deviation of about \(${tex(VOL_LOW)}\) at \(t = 1\). And the truth? The increments of the two halves of the day are independent, so their variances add: \(${tex(VOL_LOW)}^2 \cdot ${tex(0.5)} + ${VOL_HIGH}^2 \cdot ${tex(0.5)}\). What is the true standard deviation?</p>`),
        answer: TRUE_SD1,
        percentHint: false,
        mistakes: [
          { value: trueVar(1), message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') },
          { value: (VOL_LOW + VOL_HIGH) / 2, message: L('σ mittelt man nicht – die Varianzen addieren sich.', 'You don’t average σ – the variances add up.') },
          { value: VOL_LOW, message: L('Das ist das Modell, nicht die Wahrheit.', 'That is the model, not the truth.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist die Varianz der ersten Tageshälfte?</p>', '<p>What is the variance of the first half of the day?</p>'),
          options: [{ value: 'a', label: T`\(${tex(0.125)}\)` }, { value: 'b', label: T`\(${tex(0.25)}\)` }, { value: 'c', label: T`\(${tex(0.5)}\)` }],
          answer: 'a',
          explain: T`\(${tex(0.5)}^2 \cdot ${tex(0.5)} = ${tex(0.125)}\).`
        },
        explain: L(T`<p>\(\sqrt{${tex(0.125)} + 2} \approx ${tex(TRUE_SD1, 2)}\) – fast dreimal so viel wie im Modell. Ein feineres Gitter bringt dich nur näher an das, was das <em>Modell</em> sagt. Ist das Modell falsch – hier konstantes σ, obwohl sich die Volatilität ändert –, hilft kein Gitter. Das ist ein <strong>Modellfehler</strong>.</p>`,
          T`<p>\(\sqrt{${tex(0.125)} + 2} \approx ${tex(TRUE_SD1, 2)}\) – almost three times the model’s value. A finer grid only brings you closer to what the <em>model</em> says. If the model is wrong – here constant σ although the volatility changes – no grid helps. That is a <strong>model error</strong>.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Welches Problem kann ein feineres Gitter beheben?</p>', '<p>Which problem can a finer grid fix?</p>'),
        options: [
          { value: 'stop', label: L('Ein Stop-Loss, der nur alle 5 Minuten geprüft wird, verpasst kurze Ausflüge', 'A stop-loss checked only every 5 minutes misses short excursions') },
          { value: 'sigma', label: L('σ wurde an einem ruhigen Tag geschätzt, der Markt ist jetzt unruhig', 'σ was estimated on a calm day, and the market is now turbulent'), why: L('Modellfehler: Das Gitter rechnet nur das falsche σ genauer aus.', 'Model error: the grid only computes the wrong σ more precisely.') },
          { value: 'mr', label: L('Das Modell hat keine Rückstellkraft, obwohl der Prozess zum Mittel zurückkehrt', 'The model has no pull back, although the process returns to its mean'), why: L('Modellfehler: Die fehlende Rückstellkraft fehlt auf jedem Gitter.', 'Model error: the missing pull back is missing on every grid.') }
        ],
        answer: 'stop',
        explain: L('<p>Nur der Diskretisierungsfehler schrumpft mit dem Gitter. Falsches σ und fehlende Rückstellkraft sind Modellfehler: Sie bleiben, egal wie fein du rechnest.</p>',
          '<p>Only the discretisation error shrinks with the grid. A wrong σ and a missing pull back are model errors: they remain however finely you compute.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wahr: \(\sigma = ${NH3.s1}\) in den ersten ${NH3.t1} Stunden, \(\sigma = ${NH3.s2}\) in der letzten Stunde. Modell: konstant \(\sigma = ${NH3.s1}\), \(\mu = 0\). Du simulierst das Modell mit immer feinerem Gitter. Gegen welche Standardabweichung nach ${NH3.t1 + NH3.t2} Stunden strebt das Ergebnis?</p>`,
          T`<p>Truth: \(\sigma = ${NH3.s1}\) in the first ${NH3.t1} hours, \(\sigma = ${NH3.s2}\) in the last hour. Model: constant \(\sigma = ${NH3.s1}\), \(\mu = 0\). You simulate the model on ever finer grids. Which standard deviation after ${NH3.t1 + NH3.t2} hours does the result approach?</p>`),
        answer: NH3_MODEL,
        percentHint: false,
        mistakes: [
          { value: NH3_TRUE, message: L('Das ist die Wahrheit. Die Simulation kennt aber nur das Modell.', 'That is the truth. But the simulation only knows the model.') },
          { value: NH3.s1 * (NH3.t1 + NH3.t2), message: L('Die Streuung wächst mit √t.', 'The spread grows with √t.') }
        ],
        explain: L(T`<p>Gegen \(${NH3.s1} \cdot \sqrt{${NH3.t1 + NH3.t2}} = ${tex(NH3_MODEL)}\), den Wert des Modells. Die Wahrheit wäre \(\sqrt{${NH3.t1} + 9} \approx ${tex(NH3_TRUE, 2)}\). Diese Lücke schließt nur ein besseres Modell.</p>`,
          T`<p>Towards \(${NH3.s1} \cdot \sqrt{${NH3.t1 + NH3.t2}} = ${tex(NH3_MODEL)}\), the model’s value. The truth would be \(\sqrt{${NH3.t1} + 9} \approx ${tex(NH3_TRUE, 2)}\). Only a better model closes this gap.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: Ornstein–Uhlenbeck ----------

  const OU3 = { th: 2, mu: 5, x: 8 };
  const OU3_DRIFT = OU3.th * (OU3.mu - OU3.x);
  const OU5_TH = 0.5;
  const OU5_HALF = Math.LN2 / OU5_TH;
  const OU9 = { sig: 3, th: 2 };
  const OU9_SD = OU9.sig / Math.sqrt(2 * OU9.th);
  const OU10 = { x: 8, mu: 5, th: 2, sig: 1, dt: 0.04, z: 0.5 };
  const OU10_DRIFT = OU10.th * (OU10.mu - OU10.x) * OU10.dt;
  const OU10_KICK = OU10.sig * Math.sqrt(OU10.dt) * OU10.z;
  const OU10_ANS = OU10.x + OU10_DRIFT + OU10_KICK;
  const OU12 = { gap: 12, half: 3, t: 6 };
  const OU12_ANS = OU12.gap * Math.pow(0.5, OU12.t / OU12.half);

  // Fixed values of the fan with its default μ and σ, start 3, for three values of θ.
  const OU_GIVEN = L(T`Feste Vergleichswerte für \(\mu = ${tex(OU.mu)}\); \(\sigma = ${tex(OU.sigma)}\); Start bei ${num(OU.x0)}. Nur \(\theta\) wird verändert:`,
    T`Fixed comparison values for \(\mu = ${tex(OU.mu)}\); \(\sigma = ${tex(OU.sigma)}\); start at ${num(OU.x0)}. Only \(\theta\) is changed:`)
    + givenTable([T`\(\theta\)`, L(T`Mittelwert bei \(t = 1\)`, T`Mean at \(t = 1\)`), L('Halbe Breite des langfristigen 95-%-Bandes (grün)', 'Half width of the long-run 95% band (green)')],
      [0.5, 1, 2].map((th) => [num(th), num(ouFanMean(th, 1), 4), num(ouFanHalfBand(th), 4)]));

  SL.registerCardLesson({
    id: 'sp8-ou',
    area: AREA,
    level: 8,
    order: 4,
    title: 'Ornstein–Uhlenbeck',
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Market-Makerin wird ständig gefüllt, ihr Inventar springt hin und her. Läuft es von 0 weg, verschiebt sie ihre Quotes, um es zurückzuholen. Wächst die Streuung ihres Inventars über einen langen Tag trotzdem immer weiter – wie σ√t bei der Brownschen Bewegung?</p>',
          '<p>A market maker gets filled all the time; her inventory jumps back and forth. When it drifts away from 0, she shifts her quotes to bring it back. Does the spread of her inventory still keep growing over a long day – like σ√t for Brownian motion?</p>'),
        options: [
          { value: 'grow', label: L('Ja, immer weiter', 'Yes, without limit'), why: L('Ohne Gegensteuern wäre das so.', 'Without steering back it would be.') },
          { value: 'level', label: L('Nein, sie pendelt sich auf eine feste Breite ein', 'No, it settles at a fixed width'), why: L('Ein guter Gedanke – gleich prüfen wir ihn.', 'A good thought – we’ll check it shortly.') },
          { value: 'zero', label: L('Sie schrumpft auf 0', 'It shrinks to 0'), why: L('Neue Fills schieben das Inventar immer wieder weg.', 'New fills keep pushing the inventory away.') }
        ],
        explain: L('Rückstellkraft gegen Rauschen – heute lernst du das Modell dafür.', 'Pull back against noise – today you learn the model for it.')
      },
      {
        type: 'number',
        body: L('<p>Zuerst ohne Zufall: Ein Wert liegt 10 über seinem Ziel und schließt pro Stunde die Hälfte der Lücke. Wie weit liegt er nach 2 Stunden über dem Ziel?</p>',
          '<p>First without randomness: a value is 10 above its target and closes half of the gap every hour. How far above the target is it after 2 hours?</p>'),
        answer: 2.5,
        percentHint: false,
        mistakes: [
          { value: 5, message: L('Das ist nach einer Stunde.', 'That is after one hour.') },
          { value: 0, message: L('Jede Stunde schließt sich nur die Hälfte der Lücke: 10 → 5 → 2,5.', 'Each hour only half of the gap closes: 10 → 5 → 2.5.') }
        ],
        explain: L('<p>10 → 5 → 2,5. Die Lücke zerfällt exponentiell mit einer Halbwertszeit von einer Stunde (Werkzeuge 2).</p>',
          '<p>10 → 5 → 2.5. The gap decays exponentially with a half-life of one hour (Toolkit 2).</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Den Zug zum Ziel schreiben wir als Drift \(a(x) = \theta(\mu - x)\): \(\mu\) ist das Ziel, \(\theta\) die Stärke des Zugs. Wie groß ist die Drift für \(\theta = ${OU3.th}\), \(\mu = ${OU3.mu}\) und \(x = ${OU3.x}\)?</p>`,
          T`<p>We write the pull towards the target as a drift \(a(x) = \theta(\mu - x)\): \(\mu\) is the target, \(\theta\) the strength of the pull. What is the drift for \(\theta = ${OU3.th}\), \(\mu = ${OU3.mu}\) and \(x = ${OU3.x}\)?</p>`),
        answer: OU3_DRIFT,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: -OU3_DRIFT, message: L('Vorzeichen: Über dem Ziel zieht die Drift nach unten.', 'Sign: above the target the drift pulls down.') },
          { value: OU3.mu - OU3.x, message: L('θ = 2 fehlt noch als Faktor.', 'The factor θ = 2 is still missing.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\mu - x\)?</p>`, T`<p>What is \(\mu - x\)?</p>`),
          options: [{ value: -3, label: T`\(-3\)` }, { value: 3, label: T`\(3\)` }, { value: 13, label: T`\(13\)` }],
          answer: -3,
          explain: T`\(5 - 8 = -3\).`
        },
        explain: L(T`<p>\(${OU3.th} \cdot (${OU3.mu} - ${OU3.x}) = ${OU3_DRIFT}\). Über dem Ziel ist die Drift negativ, darunter positiv – sie zeigt immer zum Ziel. Je weiter weg, desto stärker der Zug.</p>`,
          T`<p>\(${OU3.th} \cdot (${OU3.mu} - ${OU3.x}) = ${OU3_DRIFT}\). Above the target the drift is negative, below it positive – it always points to the target. The further away, the stronger the pull.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ohne Rauschen gilt \(x'(t) = \theta(\mu - x(t))\). Welche Funktion löst diese Gleichung? Leite ab und prüfe.</p>`,
          T`<p>Without noise, \(x'(t) = \theta(\mu - x(t))\). Which function solves this equation? Differentiate and check.</p>`),
        options: [
          { value: 'exp', label: T`\(x(t) = \mu + (x_0 - \mu)\,e^{-\theta t}\)` },
          { value: 'lin', label: T`\(x(t) = x_0 + \theta(\mu - x_0)\,t\)`, why: L('Das ist ein einziger Euler-Schritt: Die Drift bliebe gleich stark, obwohl x dem Ziel näher kommt – die Gerade schießt übers Ziel hinaus.', 'That is a single Euler step: the drift would stay just as strong although x gets closer to the target – the line overshoots the target.') },
          { value: 'grow', label: T`\(x(t) = \mu + (x_0 - \mu)\,e^{\theta t}\)`, why: L('Die Ableitung wäre θ(x − μ): Die Lücke würde wachsen statt schrumpfen.', 'The derivative would be θ(x − μ): the gap would grow instead of shrinking.') }
        ],
        answer: 'exp',
        scaffold: {
          body: L(T`<p>Was ist die Ableitung von \(e^{-\theta t}\) nach \(t\)?</p>`, T`<p>What is the derivative of \(e^{-\theta t}\) with respect to \(t\)?</p>`),
          options: [{ value: 'a', label: T`\(-\theta e^{-\theta t}\)` }, { value: 'b', label: T`\(e^{-\theta t}\)` }, { value: 'c', label: T`\(-t e^{-\theta t}\)` }],
          answer: 'a',
          explain: L('Kettenregel: Der Faktor −θ kommt nach vorn (Werkzeuge 4).', 'Chain rule: the factor −θ comes to the front (Toolkit 4).')
        },
        explain: L(T`<p>\(x'(t) = -\theta(x_0 - \mu)e^{-\theta t} = \theta(\mu - x(t))\). Die Lücke \(x - \mu\) zerfällt exponentiell mit Rate \(\theta\).</p>`,
          T`<p>\(x'(t) = -\theta(x_0 - \mu)e^{-\theta t} = \theta(\mu - x(t))\). The gap \(x - \mu\) decays exponentially at rate \(\theta\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Lücke halbiert sich, wenn \(e^{-\theta t} = \tfrac12\). Wie lange dauert das bei \(\theta = ${tex(OU5_TH)}\) pro Minute?</p>`,
          T`<p>The gap halves when \(e^{-\theta t} = \tfrac12\). How long does that take for \(\theta = ${tex(OU5_TH)}\) per minute?</p>`),
        answer: OU5_HALF,
        answerText: L('ln(2)/0,5 ≈ 1,39 Minuten', 'ln(2)/0.5 ≈ 1.39 minutes'),
        unit: L('Minuten', 'minutes'),
        percentHint: false,
        hint: L(T`Logarithmieren: \(-\theta t = \ln\tfrac12 = -\ln 2\).`, T`Take logs: \(-\theta t = \ln\tfrac12 = -\ln 2\).`),
        mistakes: [
          { value: 1 / OU5_TH, message: L('1/θ ist die Zeit bis zum Faktor 1/e, nicht 1/2. Es fehlt ln 2.', '1/θ is the time to the factor 1/e, not 1/2. The ln 2 is missing.') },
          { value: OU5_TH * Math.LN2, message: L('Umgekehrt: ln 2 geteilt durch θ.', 'The other way round: ln 2 divided by θ.') }
        ],
        explain: L(T`<p>\(t_{1/2} = \ln 2/\theta \approx ${tex(Math.LN2, 3)}/${tex(OU5_TH)} \approx ${tex(OU5_HALF, 2)}\) Minuten – die <strong>Halbwertszeit</strong> der Rückkehr.</p>`,
          T`<p>\(t_{1/2} = \ln 2/\theta \approx ${tex(Math.LN2, 3)}/${tex(OU5_TH)} \approx ${tex(OU5_HALF, 2)}\) minutes – the <strong>half-life</strong> of the return.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Nach wie vielen Halbwertszeiten ist die Lücke auf ein Achtel geschrumpft?</p>', '<p>After how many half-lives has the gap shrunk to one eighth?</p>'),
        answer: 3,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 8, message: L('Jede Halbwertszeit halbiert: 1/2, 1/4, 1/8 …', 'Each half-life halves: 1/2, 1/4, 1/8 …') },
          { value: 4, message: L('Nach 4 Halbwertszeiten wäre es schon 1/16.', 'After 4 half-lives it would already be 1/16.') }
        ],
        explain: T`<p>\(\tfrac12 \cdot \tfrac12 \cdot \tfrac12 = \tfrac18\).</p>`
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt mit Rauschen:</p>\[dX_t = \theta(\mu - X_t)\,dt + \sigma\,dW_t.\]<p>Das ist der <strong>Ornstein–Uhlenbeck-Prozess</strong>. Alle Pfade starten bei 3. Spiel mit \(\theta\), \(\mu\) und \(\sigma\).</p>`,
          T`<p>Now with noise:</p>\[dX_t = \theta(\mu - X_t)\,dt + \sigma\,dW_t.\]<p>This is the <strong>Ornstein–Uhlenbeck process</strong>. All paths start at 3. Play with \(\theta\), \(\mu\) and \(\sigma\).</p>`),
        widget: ouFan,
        explain: L('Die Pfade folgen der orangen Kurve zum Mittel und pendeln dann im grünen Band.', 'The paths follow the orange curve to the mean and then swing within the green band.')
      },
      {
        type: 'choice',
        given: OU_GIVEN,
        body: L('<p>Was passiert, wenn du θ vergrößerst?</p>', '<p>What happens when you increase θ?</p>'),
        options: [
          { value: 'both', label: L('Die Pfade kehren schneller zurück, und das grüne Band wird schmaler', 'The paths return faster, and the green band gets narrower') },
          { value: 'faster', label: L('Nur schnellere Rückkehr, die Breite bleibt', 'Only a faster return; the width stays'), why: L('Schau auf das grüne Band: Mit stärkerem Zug wird das Rauschen schneller eingefangen.', 'Look at the green band: with a stronger pull the noise is caught more quickly.') },
          { value: 'wider', label: L('Die Pfade streuen stärker', 'The paths spread out more'), why: L('θ ist der Zug zum Mittel – mehr Zug heißt weniger Streuung.', 'θ is the pull to the mean – more pull means less spread.') }
        ],
        answer: 'both',
        explain: L(T`<p>Langfristig halten sich Rauschen (\(\sigma\)) und Zug (\(\theta\)) die Waage. Das Band hat dann eine feste Breite, unabhängig von \(t\) – anders als \(\sigma\sqrt t\) bei der Brownschen Bewegung. Deine Vermutung vom Anfang lässt sich jetzt prüfen.</p>`,
          T`<p>In the long run noise (\(\sigma\)) and pull (\(\theta\)) balance out. The band then has a fixed width, independent of \(t\) – unlike \(\sigma\sqrt t\) for Brownian motion. Now you can check your guess from the start.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Langfristig pendelt sich die Standardabweichung eines Ornstein–Uhlenbeck-Prozesses bei \(\sigma/\sqrt{2\theta}\) ein. Wie groß ist sie für \(\sigma = ${OU9.sig}\) und \(\theta = ${OU9.th}\)?</p>`,
          T`<p>In the long run the standard deviation of an Ornstein–Uhlenbeck process settles at \(\sigma/\sqrt{2\theta}\). What is it for \(\sigma = ${OU9.sig}\) and \(\theta = ${OU9.th}\)?</p>`),
        answer: OU9_SD,
        percentHint: false,
        mistakes: [
          { value: OU9_SD * OU9_SD, message: L('Das ist die Varianz σ²/(2θ).', 'That is the variance σ²/(2θ).') },
          { value: OU9.sig / (2 * OU9.th), message: L('Die Wurzel gehört über 2θ.', 'The square root belongs over 2θ.') },
          { value: OU9.sig / Math.sqrt(OU9.th), message: L('Unter der Wurzel steht 2θ, nicht θ.', 'Under the root is 2θ, not θ.') }
        ],
        explain: L(T`<p>\(${OU9.sig}/\sqrt{4} = ${tex(OU9_SD)}\). Rund 95 % der Zeit liegt der Prozess also in \(\mu \pm 3\) – egal wie lange er läuft.</p>`,
          T`<p>\(${OU9.sig}/\sqrt{4} = ${tex(OU9_SD)}\). So about 95% of the time the process lies within \(\mu \pm 3\) – however long it runs.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Euler–Maruyama-Schritt für Ornstein–Uhlenbeck: \(X_k = ${OU10.x}\), \(\mu = ${OU10.mu}\), \(\theta = ${OU10.th}\), \(\sigma = ${OU10.sig}\), \(\Delta t = ${tex(OU10.dt)}\) und \(Z_k = ${tex(OU10.z)}\). Wie groß ist \(X_{k+1}\)?</p>`,
          T`<p>One Euler–Maruyama step for Ornstein–Uhlenbeck: \(X_k = ${OU10.x}\), \(\mu = ${OU10.mu}\), \(\theta = ${OU10.th}\), \(\sigma = ${OU10.sig}\), \(\Delta t = ${tex(OU10.dt)}\) and \(Z_k = ${tex(OU10.z)}\). What is \(X_{k+1}\)?</p>`),
        answer: OU10_ANS,
        tol: DEC,
        percentHint: false,
        mistakes: [
          { value: OU10.x - OU10_DRIFT + OU10_KICK, message: L('Vorzeichen: Über dem Ziel ist die Drift negativ.', 'Sign: above the target the drift is negative.') },
          { value: OU10.x + OU10_DRIFT + OU10.sig * OU10.dt * OU10.z, message: L('Der Zufallsteil braucht √Δt = 0,2.', 'The random part needs √Δt = 0.2.') },
          { value: OU10.x + OU10.th * (OU10.mu - OU10.x) + OU10_KICK, message: L('Die Drift wirkt nur für Δt: mal 0,04.', 'The drift acts only for Δt: times 0.04.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist der Driftteil \(\theta(\mu - X_k)\,\Delta t\)?</p>`, T`<p>What is the drift part \(\theta(\mu - X_k)\,\Delta t\)?</p>`),
          options: [{ value: 'a', label: T`\(${tex(OU10_DRIFT)}\)` }, { value: 'b', label: T`\(${tex(-OU10_DRIFT)}\)` }, { value: 'c', label: T`\(-6\)` }],
          answer: 'a',
          explain: T`\(2 \cdot (5 - 8) \cdot ${tex(OU10.dt)} = ${tex(OU10_DRIFT)}\).`
        },
        explain: T`<p>\(${OU10.x} ${plus(OU10_DRIFT)} + 1 \cdot ${tex(0.2)} \cdot ${tex(OU10.z)} = ${OU10.x} ${plus(OU10_DRIFT)} ${plus(OU10_KICK)} = ${tex(OU10_ANS)}\).</p>`
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Der Mittelkurs pendelt um einen fairen Wert zurück (Ornstein–Uhlenbeck, Halbwertszeit ein Tag). Du modellierst ihn trotzdem als Brownsche Bewegung mit gleichem σ und simulierst einen Monat mit 100-mal feinerem Gitter. Wie sieht dein 95-%-Bereich nach einem Monat aus?</p>',
          '<p>The mid-price is pulled back towards a fair value (Ornstein–Uhlenbeck, half-life one day). You still model it as Brownian motion with the same σ and simulate a month on a 100 times finer grid. What does your 95% band look like after a month?</p>'),
        options: [
          { value: 'wide', label: L('Viel zu breit – er wächst weiter wie σ√t', 'Far too wide – it keeps growing like σ√t') },
          { value: 'right', label: L('Richtig – das feine Gitter gleicht es aus', 'About right – the fine grid makes up for it'), why: L('Das Gitter rechnet nur das Modell genauer. Die Rückstellkraft fehlt im Modell und damit auf jedem Gitter.', 'The grid only computes the model more precisely. The pull back is missing from the model and therefore from every grid.') },
          { value: 'narrow', label: L('Zu schmal', 'Too narrow'), why: L('Ohne Rückstellkraft streut das Modell mehr, nicht weniger.', 'Without a pull back the model spreads more, not less.') }
        ],
        answer: 'wide',
        explain: L('<p>Ein Modellfehler: Die wahre Streuung bleibt bei σ/√(2θ) stehen, das Modell lässt sie mit √t wachsen. Kein Gitter fügt eine Rückstellkraft hinzu, die im Modell nicht vorkommt.</p>',
          '<p>A model error: the true spread levels off at σ/√(2θ), while the model lets it grow with √t. No grid adds a pull back that the model does not contain.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(`<p>Die Preislücke zwischen zwei verwandten Aktien beträgt ${OU12.gap} Cent. Langfristig pendelt sie um 0, mit einer Halbwertszeit von ${OU12.half} Tagen. Welche Lücke erwartest du nach ${OU12.t} Tagen?</p>`,
          `<p>The price gap between two related shares is ${OU12.gap} cents. In the long run it swings around 0, with a half-life of ${OU12.half} days. Which gap do you expect after ${OU12.t} days?</p>`),
        answer: OU12_ANS,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: OU12.gap / 2, message: L('Das ist nach einer Halbwertszeit. 6 Tage sind zwei.', 'That is after one half-life. 6 days are two.') },
          { value: 0, message: L('Die Lücke schrumpft nur exponentiell, sie verschwindet nicht nach 6 Tagen.', 'The gap only shrinks exponentially; it does not vanish after 6 days.') }
        ],
        explain: L(T`<p>Zwei Halbwertszeiten: \(${OU12.gap} \cdot \tfrac14 = ${tex(OU12_ANS)}\) Cent.</p>`, T`<p>Two half-lives: \(${OU12.gap} \cdot \tfrac14 = ${tex(OU12_ANS)}\) cents.</p>`)
      }
    ]
  });

  // ---------- Lesson 5: outlook on Avellaneda–Stoikov ----------

  const AS3 = { A: 1, k: 0.5, d: 2 };
  const AS3_ANS = AS3.A * Math.exp(-AS3.k * AS3.d);
  const AS4_K = 0.25;
  const AS5 = { q: 5, sig: 2, tau: 4 };
  const AS5_ANS = AS5.q * AS5.sig * Math.sqrt(AS5.tau);
  const AS7 = { s: 100, q: 3, g: 0.1, sig: 2, tau: 0.5 };
  const AS7_SHIFT = AS7.q * AS7.g * AS7.sig * AS7.sig * AS7.tau;
  const AS7_ANS = AS7.s - AS7_SHIFT;
  const AS11 = { s: 20, q: -2, g: 0.2, sig: 0.5, tau: 2 };
  const AS11_SHIFT = AS11.q * AS11.g * AS11.sig * AS11.sig * AS11.tau;
  const AS11_ANS = AS11.s - AS11_SHIFT;

  SL.registerCardLesson({
    id: 'sp8-avellaneda',
    area: AREA,
    level: 8,
    order: 5,
    title: L('Ausblick: Avellaneda–Stoikov', 'Outlook: Avellaneda–Stoikov'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du bist Market Maker und hast gerade 5 Stück gekauft – dein Inventar ist +5. Der Mittelkurs liegt bei 100. Wie setzt du jetzt deine Kauf- und deine Verkaufsquote?</p>',
          '<p>You are a market maker and have just bought 5 units – your inventory is +5. The mid-price is 100. How do you now set your buy and sell quotes?</p>'),
        options: [
          { value: 'down', label: L('Beide etwas tiefer: lieber verkaufen als noch mehr kaufen', 'Both a little lower: rather sell than buy even more'), why: L('So denken die meisten Market Maker – gleich siehst du die Formel dazu.', 'That is how most market makers think – you’ll see the formula shortly.') },
          { value: 'up', label: L('Beide etwas höher', 'Both a little higher'), why: L('Dann kaufst du eher noch mehr, und dein Risiko wächst.', 'Then you are more likely to buy even more, and your risk grows.') },
          { value: 'same', label: L('Symmetrisch um 100, wie immer', 'Symmetric around 100, as always'), why: L('Möglich – dann baut sich dein Inventar aber nur zufällig ab.', 'Possible – but then your inventory only shrinks by chance.') }
        ],
        explain: L('Market Maker verschieben ihre Quotes mit dem Inventar. Diese Lektion zeigt die Formel dahinter – als Ausblick auf das Modell von Avellaneda und Stoikov (2008).',
          'Market makers shift their quotes with their inventory. This lesson shows the formula behind it – as an outlook on the model of Avellaneda and Stoikov (2008).')
      },
      {
        type: 'choice',
        body: L('<p>Deine Verkaufsquote (Ask) liegt entweder 1 Cent oder 5 Cent über dem Mittelkurs. Wann wirst du öfter gefüllt?</p>',
          '<p>Your sell quote (ask) is either 1 cent or 5 cents above the mid-price. When do you get filled more often?</p>'),
        options: [
          { value: 'near', label: L('Bei 1 Cent', 'At 1 cent') },
          { value: 'far', label: L('Bei 5 Cent', 'At 5 cents'), why: L('Weiter weg heißt: Weniger Käufer sind bereit, so viel zu zahlen.', 'Further away means fewer buyers are willing to pay that much.') },
          { value: 'same', label: L('Gleich oft', 'Equally often'), why: L('Käufer vergleichen Preise – ein billigeres Angebot wird eher genommen.', 'Buyers compare prices – a cheaper offer is taken more readily.') }
        ],
        answer: 'near',
        explain: L(T`<p>Aus Level 3 (Ausdünnen): Fills kommen als Poisson-Strom mit der Intensität \(\lambda(\delta) = A e^{-\kappa\delta}\), wobei \(\delta\) der Abstand zum Mittelkurs ist.</p>`,
          T`<p>From level 3 (thinning): fills arrive as a Poisson stream with intensity \(\lambda(\delta) = A e^{-\kappa\delta}\), where \(\delta\) is the distance from the mid-price.</p>`)
      },
      {
        type: 'number',
        given: L(T`Fills kommen als Poisson-Strom mit der Intensität \(\lambda(\delta) = A e^{-\kappa\delta}\); \(\delta\) ist der Abstand der Quote zum Mittelkurs.`,
          T`Fills arrive as a Poisson stream with intensity \(\lambda(\delta) = A e^{-\kappa\delta}\); \(\delta\) is the distance of the quote from the mid-price.`),
        body: L(T`<p>Mit \(A = ${AS3.A}\) Fill pro Sekunde und \(\kappa = ${tex(AS3.k)}\) pro Cent: Welche Fill-Intensität hat eine Quote im Abstand \(\delta = ${AS3.d}\) Cent?</p>`,
          T`<p>With \(A = ${AS3.A}\) fill per second and \(\kappa = ${tex(AS3.k)}\) per cent: what is the fill intensity of a quote at distance \(\delta = ${AS3.d}\) cents?</p>`),
        answer: AS3_ANS,
        unit: L('pro Sekunde', 'per second'),
        percentHint: false,
        mistakes: [
          { value: Math.exp(-AS3.k), message: L('δ = 2 fehlt im Exponenten: −κ·δ = −1.', 'δ = 2 is missing from the exponent: −κ·δ = −1.') },
          { value: 1 - AS3_ANS, message: L('Gefragt ist die Intensität A·e^(−κδ) selbst.', 'The question asks for the intensity A·e^(−κδ) itself.') }
        ],
        explain: L(T`<p>\(1 \cdot e^{-${tex(AS3.k)} \cdot ${AS3.d}} = e^{-1} \approx ${tex(AS3_ANS, 3)}\) Fills pro Sekunde – etwa einer alle \(${tex(1 / AS3_ANS, 1)}\) Sekunden.</p>`,
          T`<p>\(1 \cdot e^{-${tex(AS3.k)} \cdot ${AS3.d}} = e^{-1} \approx ${tex(AS3_ANS, 3)}\) fills per second – about one every \(${tex(1 / AS3_ANS, 1)}\) seconds.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Pro Fill verdienst du \(\delta\), aber Fills werden seltener. In Werkzeuge 4 hast du \(\delta \cdot e^{-${tex(0.5)}\delta}\) maximiert: Das Maximum lag bei \(\delta = 2 = 1/${tex(0.5)}\). Allgemein liegt es bei \(\delta = 1/\kappa\). Welcher Abstand ist für \(\kappa = ${tex(AS4_K)}\) pro Cent am besten?</p>`,
          T`<p>Each fill earns you \(\delta\), but fills get rarer. In Toolkit 4 you maximised \(\delta \cdot e^{-${tex(0.5)}\delta}\): the maximum was at \(\delta = 2 = 1/${tex(0.5)}\). In general it lies at \(\delta = 1/\kappa\). Which distance is best for \(\kappa = ${tex(AS4_K)}\) per cent?</p>`),
        answer: 1 / AS4_K,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [{ value: AS4_K, message: L('Das ist κ selbst – gesucht ist 1/κ.', 'That is κ itself – you need 1/κ.') }],
        scaffold: {
          body: L(T`<p>Wie groß ist \(1/${tex(AS4_K)}\)?</p>`, T`<p>What is \(1/${tex(AS4_K)}\)?</p>`),
          options: [{ value: 4, label: '4' }, { value: 0.25, label: num(0.25) }, { value: 2, label: '2' }],
          answer: 4,
          explain: L(T`Ein Viertel passt viermal in 1.`, T`A quarter fits into 1 four times.`)
        },
        explain: L(T`<p>\(\delta = 1/${tex(AS4_K)} = 4\) Cent. Näher dran: öfter gefüllt, aber weniger pro Fill. Weiter weg: mehr pro Fill, aber seltener.</p>`,
          T`<p>\(\delta = 1/${tex(AS4_K)} = 4\) cents. Closer in: filled more often, but less per fill. Further out: more per fill, but more rarely.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Mittelkurs bewegt sich wie eine Brownsche Bewegung ohne Drift, \(\sigma = ${AS5.sig}\) Cent pro \(\sqrt{\text{Minute}}\). Du hältst \(q = ${AS5.q}\) Stück noch \(T - t = ${AS5.tau}\) Minuten. Welche Standardabweichung hat die Wertänderung deines Inventars?</p>`,
          T`<p>The mid-price moves like a Brownian motion without drift, \(\sigma = ${AS5.sig}\) cents per \(\sqrt{\text{minute}}\). You hold \(q = ${AS5.q}\) units for another \(T - t = ${AS5.tau}\) minutes. What is the standard deviation of the change in your inventory’s value?</p>`),
        answer: AS5_ANS,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: AS5.q * AS5.sig * AS5.tau, message: L('Die Streuung wächst mit √(T − t), nicht mit T − t.', 'The spread grows with √(T − t), not with T − t.') },
          { value: AS5.sig * Math.sqrt(AS5.tau), message: L('Das ist die Streuung eines Stücks. Du hältst fünf.', 'That is the spread of one unit. You hold five.') },
          { value: AS5.q * AS5.sig, message: L('Die Restzeit fehlt: σ gilt pro √Minute.', 'The remaining time is missing: σ is per √minute.') }
        ],
        scaffold: {
          body: L('<p>Wie stark streut der Mittelkurs in 4 Minuten (Standardabweichung)?</p>', '<p>How much does the mid-price spread in 4 minutes (standard deviation)?</p>'),
          options: [{ value: 4, label: L('4 Cent', '4 cents') }, { value: 8, label: L('8 Cent', '8 cents') }, { value: 16, label: L('16 Cent', '16 cents') }],
          answer: 4,
          explain: T`\(2 \cdot \sqrt 4 = 4\).`
        },
        explain: L(T`<p>Der Kurs streut um \(${AS5.sig}\sqrt{${AS5.tau}} = 4\) Cent, dein Inventar fünffach: \(${tex(AS5_ANS)}\) Cent. Das Risiko wächst mit \(q\), mit \(\sigma^2\) und mit der Restzeit.</p>`,
          T`<p>The price spreads by \(${AS5.sig}\sqrt{${AS5.tau}} = 4\) cents, your inventory five times as much: \(${tex(AS5_ANS)}\) cents. The risk grows with \(q\), with \(\sigma^2\) and with the remaining time.</p>`)
      },
      {
        type: 'info',
        title: L('Der Reservationspreis', 'The reservation price'),
        body: L(T`<p>Avellaneda und Stoikov rechnen dieses Risiko in eine Preisverschiebung um:</p>\[r = s - q\,\gamma\,\sigma^2\,(T - t).\]<p>\(s\) ist der Mittelkurs, \(q\) dein Inventar, \(\gamma\) deine Risikoscheu, \(T - t\) die Restzeit. \(r\) heißt <strong>Reservationspreis</strong>. Deine Quotes legst du um \(r\) statt um \(s\): Bid \(r - h\), Ask \(r + h\) mit halber Spanne \(h\).</p>`,
          T`<p>Avellaneda and Stoikov turn this risk into a price shift:</p>\[r = s - q\,\gamma\,\sigma^2\,(T - t).\]<p>\(s\) is the mid-price, \(q\) your inventory, \(\gamma\) your risk aversion, \(T - t\) the remaining time. \(r\) is called the <strong>reservation price</strong>. You place your quotes around \(r\) instead of \(s\): bid \(r - h\), ask \(r + h\) with half-spread \(h\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Mittelkurs \(s = ${AS7.s}\), Inventar \(q = ${AS7.q}\), \(\gamma = ${tex(AS7.g)}\), \(\sigma = ${AS7.sig}\), Restzeit \(T - t = ${tex(AS7.tau)}\). Wie groß ist der Reservationspreis \(r\)?</p>`,
          T`<p>Mid-price \(s = ${AS7.s}\), inventory \(q = ${AS7.q}\), \(\gamma = ${tex(AS7.g)}\), \(\sigma = ${AS7.sig}\), remaining time \(T - t = ${tex(AS7.tau)}\). What is the reservation price \(r\)?</p>`),
        answer: AS7_ANS,
        tol: DEC,
        percentHint: false,
        mistakes: [
          { value: AS7.s - AS7.q * AS7.g * AS7.sig * AS7.tau, message: L('σ steht im Quadrat: σ² = 4.', 'σ is squared: σ² = 4.') },
          { value: AS7.s + AS7_SHIFT, message: L('Vorzeichen: Mit positivem Inventar liegt r unter s.', 'Sign: with positive inventory r lies below s.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Verschiebung \(q\gamma\sigma^2(T - t)\)?</p>`, T`<p>What is the shift \(q\gamma\sigma^2(T - t)\)?</p>`),
          options: [{ value: 'a', label: T`\(${tex(AS7_SHIFT)}\)` }, { value: 'b', label: T`\(${tex(AS7_SHIFT / 2)}\)` }, { value: 'c', label: T`\(${tex(AS7_SHIFT * 2)}\)` }],
          answer: 'a',
          explain: T`\(3 \cdot ${tex(0.1)} \cdot 4 \cdot ${tex(0.5)} = ${tex(AS7_SHIFT)}\).`
        },
        explain: L(T`<p>\(r = ${AS7.s} - ${tex(AS7_SHIFT)} = ${tex(AS7_ANS)}\). Mit Inventar +3 rutschen beide Quotes nach unten: Du verkaufst leichter und kaufst seltener.</p>`,
          T`<p>\(r = ${AS7.s} - ${tex(AS7_SHIFT)} = ${tex(AS7_ANS)}\). With inventory +3 both quotes slide down: you sell more easily and buy more rarely.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Ein Spielzeugmodell: oben deine Quotes relativ zum Mittelkurs, mit Fill-Intensitäten \(A e^{-\kappa\delta}\); unten dein Inventar über 60 Sekunden. Hier ist \(\sigma^2(T - t) = 1\) fest. Simuliere einmal mit \(\gamma = 0\) und einmal mit \(\gamma = ${tex(0.2)}\).</p>`,
          T`<p>A toy model: at the top your quotes relative to the mid-price, with fill intensities \(A e^{-\kappa\delta}\); at the bottom your inventory over 60 seconds. Here \(\sigma^2(T - t) = 1\) is fixed. Simulate once with \(\gamma = 0\) and once with \(\gamma = ${tex(0.2)}\).</p>`),
        widget: asToy,
        explain: L('Mit γ > 0 schiebt jedes Inventar die Quotes so, dass die abbauende Seite öfter gefüllt wird.', 'With γ > 0 any inventory shifts the quotes so that the side that reduces it gets filled more often.')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Verglichen werden Inventarverläufe \(q(t)\) über 60 Sekunden bei \(\gamma = 0\) und \(\gamma \gt 0\), mit sonst gleichen Einstellungen. Ein Bid-Fill erhöht \(q\) um 1, ein Ask-Fill senkt \(q\) um 1.`,
          T`Inventory paths \(q(t)\) over 60 seconds are compared for \(\gamma = 0\) and \(\gamma \gt 0\), with otherwise identical settings. A bid fill raises \(q\) by 1, an ask fill lowers \(q\) by 1.`),
        body: L('<p>Was hast du mit γ > 0 beim Inventar gesehen, verglichen mit γ = 0?</p>', '<p>What did you see in the inventory with γ > 0, compared with γ = 0?</p>'),
        options: [
          { value: 'revert', label: L('Es wird zu 0 zurückgezogen – wie ein Ornstein–Uhlenbeck-Prozess', 'It is pulled back to 0 – like an Ornstein–Uhlenbeck process') },
          { value: 'same', label: L('Kein Unterschied', 'No difference'), why: L('Vergleiche die beiden Läufe: Mit γ = 0 irrt das Inventar umher, mit γ > 0 kehrt es zu 0 zurück.', 'Compare the two runs: with γ = 0 the inventory wanders, with γ > 0 it returns to 0.') },
          { value: 'grow', label: L('Es wächst immer weiter', 'It keeps growing'), why: L('Die Verschiebung der Quotes baut Inventar ab, statt es aufzubauen.', 'The shift of the quotes reduces inventory instead of building it up.') }
        ],
        answer: 'revert',
        explain: L('<p>Das Inventar bekommt eine Rückstellkraft: Je größer |q|, desto stärker die Verschiebung. Mit γ = 0 dagegen ist das Inventar eine Irrfahrt (Level 6).</p>',
          '<p>The inventory gets a pull back: the larger |q|, the stronger the shift. With γ = 0, on the other hand, the inventory is a random walk (level 6).</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Was passiert mit der Verschiebung \(q\gamma\sigma^2(T - t)\) kurz vor dem Ende des Horizonts, wenn \(t\) sich \(T\) nähert?</p>`,
          T`<p>What happens to the shift \(q\gamma\sigma^2(T - t)\) shortly before the end of the horizon, as \(t\) approaches \(T\)?</p>`),
        options: [
          { value: 'zero', label: L('Sie schrumpft gegen 0', 'It shrinks towards 0') },
          { value: 'grow', label: L('Sie wird immer größer', 'It keeps growing'), why: L('Der Faktor T − t wird kleiner, nicht größer.', 'The factor T − t gets smaller, not larger.') },
          { value: 'const', label: L('Sie bleibt gleich', 'It stays the same'), why: L('T − t steckt in der Formel – sie ändert sich mit der Zeit.', 'T − t is part of the formula – it changes over time.') }
        ],
        answer: 'zero',
        explain: L('<p>Im Modell wird das Inventar am Ende zum Mittelkurs bewertet; mit weniger Restzeit bleibt weniger Kursrisiko. Wer in der Praxis zum Schluss flat sein muss, hat ein anderes Ziel – das bildet dieses Modell nicht ab. Ein Modell ist nur so gut wie seine Annahmen.</p>',
          '<p>In the model the inventory is valued at the mid-price at the end; with less time left there is less price risk. A desk that must be flat at the close has a different goal – this model does not capture it. A model is only as good as its assumptions.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(s = ${AS11.s}\), \(q = ${AS11.q}\) (du bist short), \(\gamma = ${tex(AS11.g)}\), \(\sigma = ${tex(AS11.sig)}\), \(T - t = ${AS11.tau}\). Wie groß ist \(r\)?</p>`,
          T`<p>\(s = ${AS11.s}\), \(q = ${AS11.q}\) (you are short), \(\gamma = ${tex(AS11.g)}\), \(\sigma = ${tex(AS11.sig)}\), \(T - t = ${AS11.tau}\). What is \(r\)?</p>`),
        answer: AS11_ANS,
        tol: DEC,
        percentHint: false,
        mistakes: [
          { value: AS11.s + AS11_SHIFT, message: L('Vorzeichen: q ist negativ, also liegt r über s.', 'Sign: q is negative, so r lies above s.') },
          { value: AS11.s - AS11.q * AS11.g * AS11.sig * AS11.tau, message: L('σ steht im Quadrat.', 'σ is squared.') }
        ],
        explain: L(T`<p>\(r = ${AS11.s} - (${AS11.q}) \cdot ${tex(AS11.g)} \cdot ${tex(AS11.sig * AS11.sig)} \cdot ${AS11.tau} = ${AS11.s} + ${tex(-AS11_SHIFT)} = ${tex(AS11_ANS)}\). Short heißt: Quotes nach oben, um zurückzukaufen.</p>`,
          T`<p>\(r = ${AS11.s} - (${AS11.q}) \cdot ${tex(AS11.g)} \cdot ${tex(AS11.sig * AS11.sig)} \cdot ${AS11.tau} = ${AS11.s} + ${tex(-AS11_SHIFT)} = ${tex(AS11_ANS)}\). Short means: quotes up, to buy back.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        title: L('Ein Blick zurück', 'Looking back'),
        body: L('<p>Du hast mit Münzen und dem Würfelgitter begonnen, Ankünfte mit Poisson gezählt, Markov-Ketten ins Gleichgewicht laufen lassen, Martingale als faire Spiele erkannt und Irrfahrten zur Brownschen Bewegung verfeinert. Das Avellaneda–Stoikov-Modell setzt viele dieser Teile zusammen. Welche Annahme steckt <em>nicht</em> darin?</p>',
          '<p>You started with coins and the dice grid, counted arrivals with Poisson, let Markov chains run into equilibrium, recognised martingales as fair games and refined random walks into Brownian motion. The Avellaneda–Stoikov model puts many of these pieces together. Which assumption is <em>not</em> part of it?</p>'),
        options: [
          { value: 'hawkes', label: L('Orders kommen in Schüben, die sich selbst anregen (Hawkes)', 'Orders arrive in self-exciting bursts (Hawkes)') },
          { value: 'poisson', label: L(T`Fills kommen als Poisson-Strom mit Intensität \(A e^{-\kappa\delta}\)`, T`Fills arrive as a Poisson stream with intensity \(A e^{-\kappa\delta}\)`), why: L('Doch – das ist der Fill-Teil des Modells (Level 3).', 'It is – that is the fill part of the model (level 3).') },
          { value: 'bm', label: L('Der Mittelkurs ist eine Brownsche Bewegung mit konstantem σ', 'The mid-price is a Brownian motion with constant σ'), why: L('Doch – das ist der Kurs-Teil des Modells (Level 7 und 8).', 'It is – that is the price part of the model (levels 7 and 8).') }
        ],
        answer: 'hawkes',
        explain: L('<p>Clustering kennt das Modell nicht – obwohl echter Orderflow selten Poisson ist (Level 3). Auch konstantes σ ist nur eine Annahme. Prüfe Annahmen an Daten: Kein noch so feines Gitter repariert ein falsches Modell. Damit hast du den ganzen Kurs geschafft – du bist gut vorbereitet für die Vorlesung.</p>',
          '<p>The model knows nothing about clustering – although real order flow is rarely Poisson (level 3). Constant σ, too, is only an assumption. Check assumptions against data: no grid, however fine, repairs a wrong model. With this you have finished the whole course – you are well prepared for the lecture.</p>')
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Difficulty 1: expected value of arithmetic Brownian motion.
  function abmMean(rng) {
    const x0 = rng.pick([20, 50, 80, 100]);
    const mu = rng.pick([-2, -1, -0.5, 0.25, 0.5, 1.5, 2]);
    const s = rng.pick([0.5, 1, 2]);
    const t = rng.pick([4, 6, 8, 10, 12]);
    const answer = x0 + mu * t;
    return {
      prompt: L(T`<p>Ein Kurs folgt \(dX_t = \mu\,dt + \sigma\,dW_t\) mit \(X_0 = ${x0}\), Drift \(\mu = ${tex(mu)}\) pro Stunde und \(\sigma = ${tex(s)}\). Welchen Erwartungswert hat \(X_t\) nach \(t = ${t}\) Stunden?</p>`,
        T`<p>A price follows \(dX_t = \mu\,dt + \sigma\,dW_t\) with \(X_0 = ${x0}\), drift \(\mu = ${tex(mu)}\) per hour and \(\sigma = ${tex(s)}\). What is the expected value of \(X_t\) after \(t = ${t}\) hours?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Das Rauschen hebt sich im Mittel auf: \(E[W_t] = 0\).`, T`The noise cancels out on average: \(E[W_t] = 0\).`)],
      solution: L(T`\(E[X_t] = X_0 + \mu t = ${x0}${plus(mu)} \cdot ${t} = ${tex(answer)}\). σ spielt keine Rolle.`,
        T`\(E[X_t] = X_0 + \mu t = ${x0}${plus(mu)} \cdot ${t} = ${tex(answer)}\). σ plays no role.`),
      mistakes: mistakesFor(answer, undefined, [
        { value: x0 + mu, message: L('μ wirkt in jeder Stunde: mal t.', 'μ acts in every hour: multiply by t.') },
        { value: mu * t, message: L('Der Startwert fehlt.', 'The starting value is missing.') }
      ])
    };
  }

  // Difficulty 1: standard deviation σ√t.
  function abmSd(rng) {
    let s, t, mu;
    do { // not when the answer would just repeat a given number (σ = √t gives t)
      s = rng.pick([0.5, 1, 1.5, 2, 3]);
      t = rng.pick([4, 9, 16, 25, 0.25, 0.04]);
      mu = rng.pick([-1, 0.5, 2]);
    } while (repeats(s * Math.sqrt(t), [t, mu]));
    const answer = s * Math.sqrt(t);
    return {
      prompt: L(T`<p>\(X_t = X_0 + \mu t + \sigma W_t\) mit \(\mu = ${tex(mu)}\) und \(\sigma = ${tex(s)}\). Welche Standardabweichung hat \(X_t\) zur Zeit \(t = ${tex(t)}\)?</p>`,
        T`<p>\(X_t = X_0 + \mu t + \sigma W_t\) with \(\mu = ${tex(mu)}\) and \(\sigma = ${tex(s)}\). What is the standard deviation of \(X_t\) at time \(t = ${tex(t)}\)?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\(W_t \sim N(0, t)\). Die Drift verschiebt nur.`, T`\(W_t \sim N(0, t)\). The drift only shifts.`)],
      solution: T`\(\sigma\sqrt t = ${tex(s)} \cdot \sqrt{${tex(t)}} = ${tex(s)} \cdot ${tex(Math.sqrt(t))} = ${tex(answer)}\).`,
      mistakes: mistakesFor(answer, undefined, [
        { value: s * t, message: L('Die Streuung wächst mit √t, nicht mit t.', 'The spread grows with √t, not with t.') },
        { value: s * s * t, message: L('Das ist die Varianz σ²t.', 'That is the variance σ²t.') }
      ])
    };
  }

  // Difficulty 1: one Euler–Maruyama step.
  function emStep(rng) {
    const p = draw(rng, (r) => ({
      x: r.pick([1, 2, 5]), mu: r.pick([-1, 0.5, 1, 2]), s: r.pick([0.5, 1, 2]),
      dt: r.pick([0.01, 0.04, 0.25]), z: r.pick([-2, -1.5, -0.8, -0.5, 0.4, 1, 1.2, 1.8])
    }), (q) => {
      const a = q.x + q.mu * q.dt + q.s * Math.sqrt(q.dt) * q.z;
      return Math.abs(a) >= 0.1 && Math.abs(a) < 10 && !repeats(a, [q.x, q.mu, q.s, q.dt, q.z], TIGHT); // drift and kick must not cancel
    });
    const root = Math.sqrt(p.dt);
    const drift = p.mu * p.dt;
    const kick = p.s * root * p.z;
    const answer = p.x + drift + kick;
    return {
      prompt: L(T`<p>Ein Euler–Maruyama-Schritt für \(dX = \mu\,dt + \sigma\,dW\): \(X_k = ${p.x}\), \(\mu = ${tex(p.mu)}\), \(\sigma = ${tex(p.s)}\), \(\Delta t = ${tex(p.dt)}\) und \(Z_k = ${tex(p.z)}\). Wie groß ist \(X_{k+1}\)?</p>`,
        T`<p>One Euler–Maruyama step for \(dX = \mu\,dt + \sigma\,dW\): \(X_k = ${p.x}\), \(\mu = ${tex(p.mu)}\), \(\sigma = ${tex(p.s)}\), \(\Delta t = ${tex(p.dt)}\) and \(Z_k = ${tex(p.z)}\). What is \(X_{k+1}\)?</p>`),
      answer,
      tol: TIGHT,
      percentHint: false,
      hints: [T`\(X_{k+1} = X_k + \mu\,\Delta t + \sigma\sqrt{\Delta t}\,Z_k\).`],
      solution: L(T`Drift \(\mu\,\Delta t = ${tex(drift)}\), Zufallsschritt \(\sigma\sqrt{\Delta t}\,Z_k = ${tex(p.s)} \cdot ${tex(root)} \cdot ${br(p.z)} = ${tex(kick)}\). Also \(X_{k+1} = ${p.x}${plus(drift)}${plus(kick)} = ${tex(answer)}\).`,
        T`Drift \(\mu\,\Delta t = ${tex(drift)}\), random step \(\sigma\sqrt{\Delta t}\,Z_k = ${tex(p.s)} \cdot ${tex(root)} \cdot ${br(p.z)} = ${tex(kick)}\). So \(X_{k+1} = ${p.x}${plus(drift)}${plus(kick)} = ${tex(answer)}\).`),
      mistakes: mistakesFor(answer, TIGHT, [
        { value: p.x + drift + p.s * p.dt * p.z, message: L('Der Zufallsschritt skaliert mit √Δt, nicht mit Δt.', 'The random step scales with √Δt, not with Δt.') },
        { value: p.x + p.mu + kick, message: L('Die Drift wirkt nur für Δt: μ·Δt.', 'The drift acts only for Δt: μ·Δt.') },
        { value: p.x + drift + root * p.z, message: L('σ fehlt im Zufallsschritt.', 'σ is missing from the random step.') }
      ])
    };
  }

  // Difficulty 1: half-life of the mean reversion.
  function ouHalfLife(rng) {
    const th = rng.pick([0.1, 0.2, 0.25, 0.5, 2, 4]);
    const answer = Math.LN2 / th;
    return {
      prompt: L(T`<p>Ein Ornstein–Uhlenbeck-Prozess hat die Rückstellrate \(\theta = ${tex(th)}\) pro Minute. Nach welcher Zeit hat sich der erwartete Abstand zum Mittel \(\mu\) halbiert?</p>`,
        T`<p>An Ornstein–Uhlenbeck process has reversion rate \(\theta = ${tex(th)}\) per minute. After what time has the expected distance to the mean \(\mu\) halved?</p>`),
      answer,
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [L(T`Löse \(e^{-\theta t} = \tfrac12\).`, T`Solve \(e^{-\theta t} = \tfrac12\).`)],
      solution: T`\(t_{1/2} = \frac{\ln 2}{\theta} = \frac{${tex(Math.LN2, 4)}}{${tex(th)}} \approx ${tex(answer, 3)}\).`,
      mistakes: mistakesFor(answer, undefined, [
        { value: 1 / th, message: L('1/θ ist die Zeit bis zum Faktor 1/e. Es fehlt ln 2.', '1/θ is the time to the factor 1/e. The ln 2 is missing.') },
        { value: th * Math.LN2, message: L('Umgekehrt: ln 2 geteilt durch θ.', 'The other way round: ln 2 divided by θ.') }
      ])
    };
  }

  // Difficulty 1: fill intensity A e^{-κδ}.
  function fillRate(rng) {
    const A = rng.pick([0.5, 1, 2, 4]);
    const k = rng.pick([0.2, 0.5, 1]);
    const d = rng.pick([1, 2, 3]);
    const answer = A * Math.exp(-k * d);
    return {
      prompt: L(T`<p>Eine Quote im Abstand \(\delta = ${d}\) Cent vom Mittelkurs wird mit der Intensität \(\lambda(\delta) = A e^{-\kappa\delta}\) gefüllt, mit \(A = ${tex(A)}\) pro Sekunde und \(\kappa = ${tex(k)}\) pro Cent. Wie groß ist \(\lambda(\delta)\)?</p>`,
        T`<p>A quote at distance \(\delta = ${d}\) cents from the mid-price is filled with intensity \(\lambda(\delta) = A e^{-\kappa\delta}\), with \(A = ${tex(A)}\) per second and \(\kappa = ${tex(k)}\) per cent. What is \(\lambda(\delta)\)?</p>`),
      answer,
      unit: L('pro Sekunde', 'per second'),
      percentHint: false,
      hints: [L(T`Exponent: \(-\kappa \cdot \delta\).`, T`Exponent: \(-\kappa \cdot \delta\).`)],
      solution: T`\(${tex(A)} \cdot e^{-${tex(k)} \cdot ${d}} = ${tex(A)} \cdot e^{-${tex(k * d)}} \approx ${tex(answer, 4)}\).`,
      mistakes: mistakesFor(answer, undefined, [
        { value: A * Math.exp(-k), message: L('δ fehlt im Exponenten.', 'δ is missing from the exponent.') },
        { value: A * Math.exp(-d / k), message: L('Im Exponenten steht κ mal δ, nicht δ geteilt durch κ.', 'The exponent has κ times δ, not δ divided by κ.') }
      ])
    };
  }

  // Difficulty 2: an end of the band mean ± 2 standard deviations.
  function bandEnd(rng) {
    const p = draw(rng, (r) => ({ x0: r.pick([20, 50, 100]), mu: r.pick([-1, -0.5, 0.5, 1, 2]), s: r.pick([1, 2, 3]), t: r.pick([4, 9, 16, 25]), up: r.bernoulli(0.5) }),
      (q) => {
        const end = q.x0 + q.mu * q.t + (q.up ? 2 : -2) * q.s * Math.sqrt(q.t);
        return Math.abs(end) >= 1 && !repeats(end, [q.x0]); // drift and two standard deviations must not cancel: the end would be X₀ itself
      });
    const m = p.x0 + p.mu * p.t;
    const sd = p.s * Math.sqrt(p.t);
    const sign = p.up ? 1 : -1;
    const answer = m + sign * 2 * sd;
    return {
      prompt: L(T`<p>\(X_t = X_0 + \mu t + \sigma W_t\) mit \(X_0 = ${p.x0}\), \(\mu = ${tex(p.mu)}\) und \(\sigma = ${p.s}\). Etwa 95 % der Pfade liegen bei \(t = ${p.t}\) im Bereich Mittelwert ± 2 Standardabweichungen. Wo liegt das <strong>${p.up ? 'obere' : 'untere'}</strong> Ende?</p>`,
        T`<p>\(X_t = X_0 + \mu t + \sigma W_t\) with \(X_0 = ${p.x0}\), \(\mu = ${tex(p.mu)}\) and \(\sigma = ${p.s}\). At \(t = ${p.t}\) about 95% of the paths lie within mean ± 2 standard deviations. Where is the <strong>${p.up ? 'upper' : 'lower'}</strong> end?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Mittelwert \(X_0 + \mu t\), Standardabweichung \(\sigma\sqrt t\).`, T`Mean \(X_0 + \mu t\), standard deviation \(\sigma\sqrt t\).`)],
      solution: L(T`Mittelwert \(${p.x0}${plus(p.mu)} \cdot ${p.t} = ${tex(m)}\), Standardabweichung \(${p.s}\sqrt{${p.t}} = ${tex(sd)}\). Ende: \(${tex(m)} ${p.up ? '+' : '-'} 2 \cdot ${tex(sd)} = ${tex(answer)}\).`,
        T`Mean \(${p.x0}${plus(p.mu)} \cdot ${p.t} = ${tex(m)}\), standard deviation \(${p.s}\sqrt{${p.t}} = ${tex(sd)}\). End: \(${tex(m)} ${p.up ? '+' : '-'} 2 \cdot ${tex(sd)} = ${tex(answer)}\).`),
      mistakes: mistakesFor(answer, undefined, [
        { value: m + sign * sd, message: L('Das ist nur eine Standardabweichung vom Mittel.', 'That is only one standard deviation from the mean.') },
        { value: m + sign * 2 * p.s * p.t, message: L('Die Streuung ist σ√t, nicht σt.', 'The spread is σ√t, not σt.') },
        { value: p.x0 + sign * 2 * sd, message: L('Die Drift verschiebt den Mittelwert auf X₀ + μt.', 'The drift moves the mean to X₀ + μt.') }
      ])
    };
  }

  // Difficulty 2: two Euler–Maruyama steps.
  function emTwoSteps(rng) {
    const p = draw(rng, (r) => ({
      x: r.pick([0, 1, 2]), mu: r.pick([0.5, 1, 2]), s: r.pick([0.5, 1, 2]), dt: r.pick([0.01, 0.04, 0.25]),
      z0: r.pick([-1.5, -1, -0.5, 0.5, 1, 2]), z1: r.pick([-2, -1, -0.4, 0.6, 1.5])
    }), (q) => {
      const a = q.x + 2 * q.mu * q.dt + q.s * Math.sqrt(q.dt) * (q.z0 + q.z1);
      const noRoot = q.x + 2 * q.mu * q.dt + q.s * q.dt * (q.z0 + q.z1);
      return Math.abs(a) >= 0.1 && Math.abs(a) < 10 && !repeats(a, [q.x, q.mu, q.s, q.dt, q.z0, q.z1], TIGHT) && !sameRounded(a, noRoot);
    });
    const root = Math.sqrt(p.dt);
    const drift = p.mu * p.dt;
    const k0 = p.s * root * p.z0;
    const k1 = p.s * root * p.z1;
    const x1 = p.x + drift + k0;
    const answer = x1 + drift + k1;
    return {
      prompt: L(T`<p>Zwei Euler–Maruyama-Schritte für \(dX = \mu\,dt + \sigma\,dW\): \(X_0 = ${p.x}\), \(\mu = ${tex(p.mu)}\), \(\sigma = ${tex(p.s)}\), \(\Delta t = ${tex(p.dt)}\), \(Z_0 = ${tex(p.z0)}\) und \(Z_1 = ${tex(p.z1)}\). Wie groß ist \(X_2\)?</p>`,
        T`<p>Two Euler–Maruyama steps for \(dX = \mu\,dt + \sigma\,dW\): \(X_0 = ${p.x}\), \(\mu = ${tex(p.mu)}\), \(\sigma = ${tex(p.s)}\), \(\Delta t = ${tex(p.dt)}\), \(Z_0 = ${tex(p.z0)}\) and \(Z_1 = ${tex(p.z1)}\). What is \(X_2\)?</p>`),
      answer,
      tol: TIGHT,
      percentHint: false,
      hints: [L(T`Erst \(X_1\) berechnen, dann mit \(Z_1\) weiter.`, T`First compute \(X_1\), then continue with \(Z_1\).`), T`\(\sigma\sqrt{\Delta t} = ${tex(p.s * root)}\).`],
      solution: L(T`\(X_1 = ${p.x}${plus(drift)}${plus(k0)} = ${tex(x1)}\), dann \(X_2 = ${tex(x1)}${plus(drift)}${plus(k1)} = ${tex(answer)}\).`,
        T`\(X_1 = ${p.x}${plus(drift)}${plus(k0)} = ${tex(x1)}\), then \(X_2 = ${tex(x1)}${plus(drift)}${plus(k1)} = ${tex(answer)}\).`),
      mistakes: mistakesFor(answer, TIGHT, [
        { value: x1, message: L('Das ist X₁ – ein Schritt fehlt noch.', 'That is X₁ – one more step is missing.') },
        { value: p.x + 2 * drift + p.s * p.dt * (p.z0 + p.z1), message: L('Der Zufallsschritt skaliert mit √Δt.', 'The random step scales with √Δt.') }
      ])
    };
  }

  // Difficulty 2: mean of an OU process after time t.
  function ouMean(rng) {
    const x0 = rng.pick([8, 10, 12, 20]);
    const mu = rng.pick([0, 2, 4, 5]);
    const th = rng.pick([0.2, 0.5, 1]);
    const t = rng.pick([1, 2, 3]);
    const f = Math.exp(-th * t);
    const answer = mu + (x0 - mu) * f;
    return {
      prompt: L(T`<p>Ein Ornstein–Uhlenbeck-Prozess \(dX = \theta(\mu - X)\,dt + \sigma\,dW\) startet bei \(X_0 = ${x0}\), mit \(\mu = ${mu}\), \(\theta = ${tex(th)}\) pro Minute und \(\sigma = 1\). Welchen Erwartungswert hat \(X\) nach \(${t}\) ${t === 1 ? 'Minute' : 'Minuten'}?</p>`,
        T`<p>An Ornstein–Uhlenbeck process \(dX = \theta(\mu - X)\,dt + \sigma\,dW\) starts at \(X_0 = ${x0}\), with \(\mu = ${mu}\), \(\theta = ${tex(th)}\) per minute and \(\sigma = 1\). What is the expected value of \(X\) after \(${t}\) ${t === 1 ? 'minute' : 'minutes'}?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Der Abstand zu \(\mu\) zerfällt wie \(e^{-\theta t}\); σ spielt für den Erwartungswert keine Rolle.`, T`The distance to \(\mu\) decays like \(e^{-\theta t}\); σ plays no role in the expected value.`),
        T`\(E[X_t] = \mu + (X_0 - \mu)\,e^{-\theta t}\).`],
      solution: T`\(${mu} + (${x0} - ${mu}) \cdot e^{-${tex(th * t)}} \approx ${mu} + ${x0 - mu} \cdot ${tex(f, 4)} \approx ${tex(answer, 3)}\).`,
      mistakes: mistakesFor(answer, undefined, [
        { value: (x0 - mu) * f, message: L('Das ist nur der Abstand zu μ – addiere μ.', 'That is only the distance to μ – add μ.') },
        { value: x0 * f, message: L('Der Prozess zerfällt zu μ, nicht zu 0.', 'The process decays towards μ, not towards 0.') },
        { value: mu + (x0 - mu) * (1 - th * t), message: L('Das ist eine Gerade (ein großer Euler-Schritt). Die Lücke zerfällt exponentiell.', 'That is a straight line (one big Euler step). The gap decays exponentially.') }
      ])
    };
  }

  // Difficulty 2: number of steps for a trading day (hours to minutes).
  function stepsCount(rng) {
    const hours = rng.pick([1, 2, 4, 6.5, 8]);
    const dt = rng.pick([0.5, 1, 2, 5, 10, 15]);
    const answer = Math.round((hours * 60) / dt);
    return {
      prompt: L(`<p>Du simulierst einen Handelstag von ${num(hours, 1)} ${hours === 1 ? 'Stunde' : 'Stunden'} mit Euler–Maruyama und dem Zeitschritt Δt = ${num(dt, 1)} ${dt === 1 ? 'Minute' : 'Minuten'}. Wie viele Schritte brauchst du?</p>`,
        `<p>You simulate a trading day of ${num(hours, 1)} ${hours === 1 ? 'hour' : 'hours'} with Euler–Maruyama and the time step Δt = ${num(dt, 1)} ${dt === 1 ? 'minute' : 'minutes'}. How many steps do you need?</p>`),
      answer,
      tol: INT,
      percentHint: false,
      hints: [L('Rechne zuerst die Stunden in Minuten um.', 'First convert the hours into minutes.')],
      solution: L(T`\(${tex(hours)} \cdot 60 = ${tex(hours * 60)}\) Minuten, geteilt durch \(${tex(dt)}\): \(${answer}\) Schritte.`,
        T`\(${tex(hours)} \cdot 60 = ${tex(hours * 60)}\) minutes, divided by \(${tex(dt)}\): \(${answer}\) steps.`),
      mistakes: mistakesFor(answer, INT, [{ value: hours / dt, message: L('Stunden und Minuten gemischt: erst umrechnen.', 'Hours and minutes mixed: convert first.') }])
    };
  }

  // Difficulty 2: long-run standard deviation of OU.
  function ouStationarySd(rng) {
    const s = rng.pick([0.5, 1, 2, 3]);
    const th = rng.pick([0.125, 1.125, 2, 4.5, 8]); // 2θ a square; not θ = 0.5, where the answer would just be σ
    const answer = s / Math.sqrt(2 * th);
    return {
      prompt: L(T`<p>Ein Ornstein–Uhlenbeck-Prozess mit \(\theta = ${tex(th)}\) und \(\sigma = ${tex(s)}\) läuft schon sehr lange. Welche Standardabweichung hat er?</p>`,
        T`<p>An Ornstein–Uhlenbeck process with \(\theta = ${tex(th)}\) and \(\sigma = ${tex(s)}\) has been running for a very long time. What is its standard deviation?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Langfristig: \(\sigma/\sqrt{2\theta}\).`, T`In the long run: \(\sigma/\sqrt{2\theta}\).`)],
      solution: T`\(\sigma/\sqrt{2\theta} = ${tex(s)}/\sqrt{${tex(2 * th)}} = ${tex(s)}/${tex(Math.sqrt(2 * th))} = ${tex(answer)}\).`,
      mistakes: mistakesFor(answer, undefined, [
        { value: (s * s) / (2 * th), message: L('Das ist die Varianz σ²/(2θ).', 'That is the variance σ²/(2θ).') },
        { value: s / (2 * th), message: L('Die Wurzel gehört über 2θ.', 'The square root belongs over 2θ.') },
        { value: s / Math.sqrt(th), message: L('Unter der Wurzel steht 2θ.', 'Under the root is 2θ.') }
      ])
    };
  }

  // Difficulty 2: from when on does the drift beat the noise?
  function raceHorizon(rng) {
    const mu = rng.pick([0.05, 0.1, 0.2, 0.5]);
    const s = rng.pick([1, 2, 3]);
    const answer = Math.round(Math.pow(s / mu, 2) * 1e6) / 1e6;
    return {
      prompt: L(T`<p>\(X_t = \mu t + \sigma W_t\) mit \(\mu = ${tex(mu)}\) pro Tag und \(\sigma = ${s}\) pro \(\sqrt{\text{Tag}}\). Zu welcher Zeit \(t > 0\) (in Tagen) ist die Drift \(\mu t\) genauso groß wie die typische Schwankung \(\sigma\sqrt t\)? Danach ist die Drift größer.</p>`,
        T`<p>\(X_t = \mu t + \sigma W_t\) with \(\mu = ${tex(mu)}\) per day and \(\sigma = ${s}\) per \(\sqrt{\text{day}}\). At which time \(t > 0\) (in days) is the drift \(\mu t\) exactly as large as the typical swing \(\sigma\sqrt t\)? After that the drift is larger.</p>`),
      answer,
      unit: L('Tage', 'days'),
      percentHint: false,
      hints: [L(T`Setze \(\mu t = \sigma\sqrt t\) und quadriere.`, T`Set \(\mu t = \sigma\sqrt t\) and square.`)],
      solution: T`\(t = (\sigma/\mu)^2 = (${s}/${tex(mu)})^2 = ${tex(s / mu)}^2 = ${tex(answer)}\).`,
      mistakes: mistakesFor(answer, undefined, [
        { value: s / mu, message: L('Noch quadrieren: t = (σ/μ)².', 'Still square it: t = (σ/μ)².') },
        { value: Math.pow(mu / s, 2), message: L('Umgekehrt: σ/μ, nicht μ/σ.', 'The other way round: σ/μ, not μ/σ.') }
      ])
    };
  }

  // Difficulty 3: reservation price with a sign for long or short inventory.
  const RES_TOL = { abs: 0.051, rel: 0 };
  function reservationPrice(rng) {
    const p = draw(rng, (r) => ({
      s: r.pick([20, 40, 50, 80]), q: r.pick([-4, -3, -2, 2, 3, 4]), g: r.pick([0.05, 0.1, 0.2]),
      sig: r.pick([1.5, 2, 3]), tau: r.pick([0.25, 0.5, 1])
    }), (c) => {
      const shift = Math.abs(c.q * c.g * c.sig * c.sig * c.tau);
      return shift >= 0.3 && shift <= 4;
    });
    const shift = p.q * p.g * p.sig * p.sig * p.tau;
    const answer = p.s - shift;
    const pos = p.q > 0;
    const story = pos
      ? L(`Du hast ${p.q} Stück gekauft und noch nicht weiterverkauft.`, `You have bought ${p.q} units and not yet sold them on.`)
      : L(`Du hast ${-p.q} Stück leerverkauft (short).`, `You have sold ${-p.q} units short.`);
    return {
      prompt: L(T`<p>${story} Mittelkurs \(s = ${p.s}\), Risikoscheu \(\gamma = ${tex(p.g)}\), Volatilität \(\sigma = ${tex(p.sig)}\), Restzeit \(T - t = ${tex(p.tau)}\). Wie groß ist dein Reservationspreis \(r\) im Avellaneda–Stoikov-Modell?</p>`,
        T`<p>${story} Mid-price \(s = ${p.s}\), risk aversion \(\gamma = ${tex(p.g)}\), volatility \(\sigma = ${tex(p.sig)}\), remaining time \(T - t = ${tex(p.tau)}\). What is your reservation price \(r\) in the Avellaneda–Stoikov model?</p>`),
      answer,
      tol: RES_TOL,
      percentHint: false,
      hints: [T`\(r = s - q\,\gamma\,\sigma^2\,(T - t)\).`, L('Bei Short-Inventar ist q negativ.', 'With a short inventory, q is negative.')],
      solution: L(T`\(q = ${p.q}\): \(r = ${p.s} - (${p.q}) \cdot ${tex(p.g)} \cdot ${tex(p.sig * p.sig)} \cdot ${tex(p.tau)} = ${p.s}${plus(-shift)} = ${tex(answer)}\). ${pos ? 'Long: r liegt unter s.' : 'Short: r liegt über s.'}`,
        T`\(q = ${p.q}\): \(r = ${p.s} - (${p.q}) \cdot ${tex(p.g)} \cdot ${tex(p.sig * p.sig)} \cdot ${tex(p.tau)} = ${p.s}${plus(-shift)} = ${tex(answer)}\). ${pos ? 'Long: r lies below s.' : 'Short: r lies above s.'}`),
      mistakes: mistakesFor(answer, RES_TOL, [
        { value: p.s + shift, message: L('Vorzeichen: Long verschiebt r nach unten, short nach oben.', 'Sign: long shifts r down, short shifts it up.') },
        { value: p.s - p.q * p.g * p.sig * p.tau, message: L('σ steht im Quadrat.', 'σ is squared.') },
        { value: p.s - p.q * p.g * p.sig * p.sig, message: L('Die Restzeit T − t fehlt.', 'The remaining time T − t is missing.') }
      ])
    };
  }

  // Difficulty 3: true spread under changing volatility versus what a refined model simulation approaches.
  function modelErrorSd(rng) {
    const s1 = rng.pick([0.5, 1]);
    const t1 = rng.pick([2, 3, 4]);
    const s2 = rng.pick([2, 3]);
    const t2 = rng.pick([1, 2]);
    const askTruth = rng.bernoulli(0.5);
    const truth = Math.sqrt(s1 * s1 * t1 + s2 * s2 * t2);
    const model = s1 * Math.sqrt(t1 + t2);
    const answer = askTruth ? truth : model;
    const total = t1 + t2;
    const hrs = (n) => L(n === 1 ? 'Stunde' : 'Stunden', n === 1 ? 'hour' : 'hours');
    const ask = askTruth
      ? L(`Wie groß ist die <strong>wahre</strong> Standardabweichung nach ${total} Stunden?`, `What is the <strong>true</strong> standard deviation after ${total} hours?`)
      : L(`Du simulierst das Modell mit immer feinerem Gitter. Gegen welche Standardabweichung nach ${total} Stunden strebt die Simulation?`,
        `You simulate the model on ever finer grids. Which standard deviation after ${total} hours does the simulation approach?`);
    return {
      prompt: L(T`<p>In Wahrheit ist die Volatilität in den ersten ${t1} Stunden \(\sigma = ${tex(s1)}\) und danach ${t2} ${hrs(t2)} lang \(\sigma = ${s2}\). Dein Modell nimmt durchgehend \(\sigma = ${tex(s1)}\) an, \(\mu = 0\). ${ask}</p>`,
        T`<p>In truth the volatility is \(\sigma = ${tex(s1)}\) in the first ${t1} hours and \(\sigma = ${s2}\) for the ${t2} ${hrs(t2)} after that. Your model assumes \(\sigma = ${tex(s1)}\) throughout, \(\mu = 0\). ${ask}</p>`),
      answer,
      percentHint: false,
      hints: [L('Zuwächse in getrennten Zeiträumen sind unabhängig: Ihre Varianzen addieren sich.', 'Increments over separate periods are independent: their variances add.'),
        L('Eine Simulation, egal wie fein, nähert sich dem, was das Modell sagt.', 'A simulation, however fine, approaches what the model says.')],
      solution: L(T`Wahr: \(\sqrt{${tex(s1 * s1)} \cdot ${t1} + ${s2 * s2} \cdot ${t2}} \approx ${tex(truth, 3)}\). Modell: \(${tex(s1)}\sqrt{${total}} \approx ${tex(model, 3)}\). Das feine Gitter strebt gegen den Modellwert – die Lücke zur Wahrheit ist ein Modellfehler.`,
        T`True: \(\sqrt{${tex(s1 * s1)} \cdot ${t1} + ${s2 * s2} \cdot ${t2}} \approx ${tex(truth, 3)}\). Model: \(${tex(s1)}\sqrt{${total}} \approx ${tex(model, 3)}\). The fine grid approaches the model value – the gap to the truth is a model error.`),
      mistakes: mistakesFor(answer, undefined, askTruth
        ? [
          { value: model, message: L('Das ist der Modellwert, nicht die Wahrheit.', 'That is the model value, not the truth.') },
          { value: truth * truth, message: L('Das ist die Varianz. Zieh die Wurzel.', 'That is the variance. Take the square root.') },
          { value: s1 * Math.sqrt(t1) + s2 * Math.sqrt(t2), message: L('Standardabweichungen addieren sich nicht – Varianzen schon.', 'Standard deviations don’t add up – variances do.') }
        ]
        : [
          { value: truth, message: L('Das wäre die Wahrheit. Die Simulation kennt aber nur das Modell.', 'That would be the truth. But the simulation only knows the model.') },
          { value: s1 * total, message: L('Die Streuung wächst mit √t.', 'The spread grows with √t.') }
        ])
    };
  }

  // Difficulty 3: one Euler–Maruyama step for Ornstein–Uhlenbeck.
  function ouEmStep(rng) {
    const p = draw(rng, (r) => ({
      x: r.pick([2, 3, 6, 8]), mu: r.pick([0, 1, 5]), th: r.pick([0.5, 1, 2]), s: r.pick([0.5, 1]),
      dt: r.pick([0.01, 0.04, 0.25]), z: r.pick([-1.5, -1, -0.5, 0.4, 1, 2])
    }), (q) => {
      const drift = q.th * (q.mu - q.x) * q.dt;
      const kick = q.s * Math.sqrt(q.dt) * q.z;
      const a = q.x + drift + kick;
      // The diagnosed slips must not round to the answer (a tiny drift with the wrong sign would),
      // nor may the answer repeat a given number (2 − 1 − 0.75 = 0.25 = Δt).
      const slips = [q.x - drift + kick, q.x + drift + q.s * q.dt * q.z, q.x + q.th * (q.mu - q.x) + kick];
      return Math.abs(a) >= 0.1 && Math.abs(a) < 10 && !slips.some((v) => sameRounded(v, a)) &&
        !repeats(a, [q.x, q.mu, q.th, q.s, q.dt, q.z], TIGHT);
    });
    const root = Math.sqrt(p.dt);
    const drift = p.th * (p.mu - p.x) * p.dt;
    const kick = p.s * root * p.z;
    const answer = p.x + drift + kick;
    return {
      prompt: L(T`<p>Ein Euler–Maruyama-Schritt für \(dX = \theta(\mu - X)\,dt + \sigma\,dW\): \(X_k = ${p.x}\), \(\mu = ${p.mu}\), \(\theta = ${tex(p.th)}\), \(\sigma = ${tex(p.s)}\), \(\Delta t = ${tex(p.dt)}\) und \(Z_k = ${tex(p.z)}\). Wie groß ist \(X_{k+1}\)?</p>`,
        T`<p>One Euler–Maruyama step for \(dX = \theta(\mu - X)\,dt + \sigma\,dW\): \(X_k = ${p.x}\), \(\mu = ${p.mu}\), \(\theta = ${tex(p.th)}\), \(\sigma = ${tex(p.s)}\), \(\Delta t = ${tex(p.dt)}\) and \(Z_k = ${tex(p.z)}\). What is \(X_{k+1}\)?</p>`),
      answer,
      tol: TIGHT,
      percentHint: false,
      hints: [L(T`Setze den aktuellen Wert in die Drift ein: \(\theta(\mu - X_k)\,\Delta t\).`, T`Put the current value into the drift: \(\theta(\mu - X_k)\,\Delta t\).`)],
      solution: L(T`Drift \(${tex(p.th)} \cdot (${p.mu} - ${p.x}) \cdot ${tex(p.dt)} = ${tex(drift)}\), Zufallsschritt \(${tex(p.s)} \cdot ${tex(root)} \cdot ${br(p.z)} = ${tex(kick)}\). Also \(X_{k+1} = ${p.x}${plus(drift)}${plus(kick)} = ${tex(answer)}\).`,
        T`Drift \(${tex(p.th)} \cdot (${p.mu} - ${p.x}) \cdot ${tex(p.dt)} = ${tex(drift)}\), random step \(${tex(p.s)} \cdot ${tex(root)} \cdot ${br(p.z)} = ${tex(kick)}\). So \(X_{k+1} = ${p.x}${plus(drift)}${plus(kick)} = ${tex(answer)}\).`),
      mistakes: mistakesFor(answer, TIGHT, [
        { value: p.x - drift + kick, message: L('Vorzeichen: Die Drift zeigt zum Mittel μ.', 'Sign: the drift points towards the mean μ.') },
        { value: p.x + drift + p.s * p.dt * p.z, message: L('Der Zufallsschritt skaliert mit √Δt.', 'The random step scales with √Δt.') },
        { value: p.x + p.th * (p.mu - p.x) + kick, message: L('Die Drift wirkt nur für Δt.', 'The drift acts only for Δt.') }
      ])
    };
  }

  // Difficulty 3: how much more often the ask is filled than the bid when the quotes are skewed.
  function fillRatio(rng) {
    const HS = 1.5;
    const p = draw(rng, (r) => ({ q: r.pick([1, 2, 3, 4]), g: r.pick([0.05, 0.1]), sig: r.pick([1, 2]), tau: r.pick([0.5, 1, 2]), k: r.pick([0.5, 1]) }),
      (c) => {
        const sh = c.q * c.g * c.sig * c.sig * c.tau;
        // e^0.4 ≈ 1.49 would accept the given half-spread 1.5 as the ratio
        return sh >= 0.2 && sh <= 1.2 && !repeats(Math.exp(2 * c.k * sh), [HS, c.g, c.tau, c.k]);
      });
    const shift = p.q * p.g * p.sig * p.sig * p.tau;
    const da = HS - shift;
    const db = HS + shift;
    const answer = Math.exp(p.k * (db - da));
    return {
      prompt: L(T`<p>Avellaneda–Stoikov: Inventar \(q = ${p.q}\), \(\gamma = ${tex(p.g)}\), \(\sigma = ${p.sig}\) Cent pro \(\sqrt{\text{s}}\), Restzeit \(T - t = ${tex(p.tau)}\) s. Deine Quotes liegen um \(r\) mit halber Spanne \(h = ${tex(HS)}\) Cent. Fills kommen mit \(A e^{-\kappa\delta}\), \(\kappa = ${tex(p.k)}\) pro Cent. Wie viel Mal so oft wird dein Ask gefüllt wie dein Bid?</p>`,
        T`<p>Avellaneda–Stoikov: inventory \(q = ${p.q}\), \(\gamma = ${tex(p.g)}\), \(\sigma = ${p.sig}\) cents per \(\sqrt{\text{s}}\), remaining time \(T - t = ${tex(p.tau)}\) s. Your quotes sit around \(r\) with half-spread \(h = ${tex(HS)}\) cents. Fills arrive with \(A e^{-\kappa\delta}\), \(\kappa = ${tex(p.k)}\) per cent. How many times as often is your ask filled as your bid?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Verschiebung \(q\gamma\sigma^2(T - t)\). Ask-Abstand \(h - \text{Verschiebung}\), Bid-Abstand \(h + \text{Verschiebung}\).`, T`Shift \(q\gamma\sigma^2(T - t)\). Ask distance \(h - \text{shift}\), bid distance \(h + \text{shift}\).`),
        L(T`Das Verhältnis ist \(e^{-\kappa\delta_a}/e^{-\kappa\delta_b} = e^{\kappa(\delta_b - \delta_a)}\); A kürzt sich.`, T`The ratio is \(e^{-\kappa\delta_a}/e^{-\kappa\delta_b} = e^{\kappa(\delta_b - \delta_a)}\); A cancels.`)],
      solution: L(T`Verschiebung \(${p.q} \cdot ${tex(p.g)} \cdot ${p.sig * p.sig} \cdot ${tex(p.tau)} = ${tex(shift)}\). Ask-Abstand \(${tex(da)}\), Bid-Abstand \(${tex(db)}\). Verhältnis \(e^{${tex(p.k)} \cdot ${tex(db - da)}} \approx ${tex(answer, 3)}\).`,
        T`Shift \(${p.q} \cdot ${tex(p.g)} \cdot ${p.sig * p.sig} \cdot ${tex(p.tau)} = ${tex(shift)}\). Ask distance \(${tex(da)}\), bid distance \(${tex(db)}\). Ratio \(e^{${tex(p.k)} \cdot ${tex(db - da)}} \approx ${tex(answer, 3)}\).`),
      mistakes: mistakesFor(answer, undefined, [
        { value: Math.exp(p.k * shift), message: L('Beide Quotes verschieben sich: Der Abstandsunterschied ist 2 · Verschiebung.', 'Both quotes shift: the difference in distance is 2 · shift.') },
        { value: 1 / answer, message: L('Umgekehrt: Der Ask liegt näher am Mittelkurs und wird öfter gefüllt.', 'The other way round: the ask is closer to the mid-price and is filled more often.') }
      ])
    };
  }

  // Difficulty 3: which kind of error is it?
  function diagnosis(rng) {
    const cases = [
      { answer: 'grid', text: L('Mit 10 Prüfpunkten pro Tag löst der simulierte Stop-Loss an 18 % der Tage aus, mit 1000 Prüfpunkten an 30 %.', 'With 10 checkpoints per day the simulated stop-loss triggers on 18% of days, with 1000 checkpoints on 30%.'),
        solution: L('Das Ergebnis hängt stark vom Gitter ab: ein Diskretisierungsfehler. Das grobe Gitter verpasst Ausflüge zwischen den Prüfpunkten.', 'The result depends strongly on the grid: a discretisation error. The coarse grid misses excursions between the checkpoints.') },
      { answer: 'grid', text: L(T`Euler liefert für \(x' = -x\) mit \(\Delta t = ${tex(0.5)}\) den Wert \(${tex(0.25)}\) statt \(${tex(0.368)}\), mit \(\Delta t = ${tex(0.01)}\) fast genau \(${tex(0.368)}\).`, T`For \(x' = -x\), Euler gives \(${tex(0.25)}\) instead of \(${tex(0.368)}\) with \(\Delta t = ${tex(0.5)}\), and almost exactly \(${tex(0.368)}\) with \(\Delta t = ${tex(0.01)}\).`),
        solution: L('Der Fehler verschwindet mit feinerem Gitter: ein Diskretisierungsfehler.', 'The error disappears with a finer grid: a discretisation error.') },
      { answer: 'model', text: L('Mit 100 und mit 10 000 Schritten kommt fast dasselbe heraus (je 100 000 Pfade). An echten Tagen sind große Bewegungen aber dreimal so häufig wie simuliert.', 'With 100 and with 10,000 steps the results are almost the same (100,000 paths each). On real days, though, large moves are three times as frequent as simulated.'),
        solution: L('Gitter und Pfadzahl sind ausgereizt, die Abweichung zur Wirklichkeit bleibt: ein Modellfehler.', 'Grid and number of paths are exhausted, the gap to reality remains: a model error.') },
      { answer: 'model', text: L('Das Modell hat konstantes σ. Nach Nachrichten ist der Markt messbar unruhiger, und die Simulation unterschätzt die Streuung an solchen Tagen – auch mit sehr feinem Gitter.', 'The model has constant σ. After news the market is measurably more turbulent, and the simulation underestimates the spread on such days – even on a very fine grid.'),
        solution: L('Konstantes σ, obwohl sich die Volatilität ändert: ein Modellfehler. Kein Gitter behebt ihn.', 'Constant σ although the volatility changes: a model error. No grid fixes it.') },
      { answer: 'model', text: L('Das Inventar wird als Brownsche Bewegung simuliert, obwohl die Händlerin es aktiv zu 0 zurückholt. Die simulierte Streuung wächst mit der Zeit immer weiter, die echte nicht.', 'The inventory is simulated as Brownian motion, although the trader actively brings it back to 0. The simulated spread keeps growing over time, the real one does not.'),
        solution: L('Die Rückstellkraft fehlt im Modell (Ornstein–Uhlenbeck wäre passender): ein Modellfehler.', 'The model lacks the pull back (Ornstein–Uhlenbeck would fit better): a model error.') },
      { answer: 'paths', text: L('Zwei Läufe mit je 50 Pfaden auf demselben feinen Gitter liefern für dieselbe Wahrscheinlichkeit 0,31 und 0,24.', 'Two runs of 50 paths each on the same fine grid give 0.31 and 0.24 for the same probability.'),
        solution: L('Gleiches Modell, gleiches Gitter, verschiedene Ergebnisse: Zufallsschwankung durch zu wenige Pfade (Gesetz der großen Zahlen). Mehr Pfade helfen.', 'Same model, same grid, different results: random noise from too few paths (law of large numbers). More paths help.') }
    ];
    const c = rng.pick(cases);
    return {
      type: 'choice',
      prompt: L('<p>' + c.text + ' Woran liegt das vor allem?</p>', '<p>' + c.text + ' What is the main cause?</p>'),
      options: [
        { value: 'grid', label: L('Diskretisierungsfehler – ein feineres Gitter hilft', 'Discretisation error – a finer grid helps'), why: L('Ein Diskretisierungsfehler schrumpft, wenn das Gitter feiner wird. Passt das zu den Angaben?', 'A discretisation error shrinks as the grid gets finer. Does that fit the description?') },
        { value: 'model', label: L('Modellfehler – nur ein besseres Modell hilft', 'Model error – only a better model helps'), why: L('Ein Modellfehler bleibt auf jedem Gitter und bei jeder Pfadzahl. Passt das zu den Angaben?', 'A model error remains on every grid and with any number of paths. Does that fit the description?') },
        { value: 'paths', label: L('Zufallsschwankung – mehr Pfade helfen', 'Random noise – more paths help'), why: L('Zu wenige Pfade erzeugen Schwankungen von Lauf zu Lauf. Passt das zu den Angaben?', 'Too few paths cause variation from run to run. Does that fit the description?') }
      ],
      answer: c.answer,
      hints: [L('Frage dich: Was ändert sich, wenn du das Gitter verfeinerst? Und was, wenn du mehr Pfade nimmst?', 'Ask yourself: what changes if you refine the grid? And what if you use more paths?')],
      solution: c.solution
    };
  }

  SL.registerPractice(AREA, 8, [
    { difficulty: 1, gen: abmMean },
    { difficulty: 1, gen: abmSd },
    { difficulty: 1, gen: emStep },
    { difficulty: 1, gen: ouHalfLife },
    { difficulty: 1, gen: fillRate },
    { difficulty: 2, gen: bandEnd },
    { difficulty: 2, gen: emTwoSteps },
    { difficulty: 2, gen: ouMean },
    { difficulty: 2, gen: stepsCount },
    { difficulty: 2, gen: ouStationarySd },
    { difficulty: 2, gen: raceHorizon },
    { difficulty: 3, gen: reservationPrice },
    { difficulty: 3, gen: modelErrorSd },
    { difficulty: 3, gen: ouEmStep },
    { difficulty: 3, gen: fillRatio },
    { difficulty: 3, gen: diagnosis }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results that lie clearly away from the answer (relative or absolute gap).
    const distinctBy = (answer, list, gap) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > gap
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    const PRICE = { abs: 0.051, rel: 0 };
    // Avellaneda–Stoikov inputs with a clearly visible shift q·γ·σ²·(T − t). r stays below 100,
    // so that three significant digits keep its first decimal.
    const AS_CASES = [];
    [20, 50, 100].forEach((s) => [-4, -3, -2, -1, 1, 2, 3, 4, 5].forEach((q) => [0.05, 0.1, 0.2].forEach((g) => [0.5, 1, 2].forEach((sig) => [0.5, 1, 2].forEach((tau) => {
      const shift = Math.round(q * g * sig * sig * tau * 1e6) / 1e6;
      if (Math.abs(shift) >= 0.2 && Math.abs(shift) <= 2 && s - shift < 100) AS_CASES.push({ s, q, g, sig, tau, shift, r: Math.round((s - shift) * 1e6) / 1e6 });
    })))));
    const minutes = (x) => (x === 1 ? L('Minute', 'minute') : L('Minuten', 'minutes'));
    const asText = (c) => L(T`Inventar \(q = ${c.q}\), Mittelkurs \(s = ${c.s}\), \(\sigma = ${tex(c.sig)}\) pro \(\sqrt{\text{Minute}}\), Restzeit \(T - t = ${tex(c.tau)}\) ${minutes(c.tau)}, Risikoscheu \(\gamma = ${tex(c.g)}\).`,
      T`Inventory \(q = ${c.q}\), mid-price \(s = ${c.s}\), \(\sigma = ${tex(c.sig)}\) per \(\sqrt{\text{minute}}\), remaining time \(T - t = ${tex(c.tau)}\) ${minutes(c.tau)}, risk aversion \(\gamma = ${tex(c.g)}\).`);
    const qTex = (q) => (q < 0 ? '(' + tex(q) + ')' : tex(q));

    // Direct application: the fill intensity at a distance.
    const mmIntensity = (rng) => {
      const A = rng.pick([0.5, 1, 2]);
      const k = rng.pick([0.25, 0.5, 1]);
      const d = rng.pick([1, 2, 3, 4]);
      const answer = A * Math.exp(-k * d);
      return {
        prompt: L(T`<p>Im vereinfachten Avellaneda–Stoikov-Modell wird eine Quote im Abstand \(\delta\) vom Mittelkurs mit Intensität \(A\,e^{-\kappa\delta}\) gefüllt (Poisson). Mit \(A = ${tex(A)}\) Fills pro Sekunde und \(\kappa = ${tex(k)}\) pro Cent: Wie viele Fills pro Sekunde bekommt eine Quote ${d} Cent vom Mittelkurs?</p>`,
          T`<p>In the simplified Avellaneda–Stoikov model, a quote at distance \(\delta\) from the mid-price is filled with intensity \(A\,e^{-\kappa\delta}\) (Poisson). With \(A = ${tex(A)}\) fills per second and \(\kappa = ${tex(k)}\) per cent: how many fills per second does a quote ${d} ${d === 1 ? 'cent' : 'cents'} from the mid-price get?</p>`),
        answer,
        unit: L('Fills pro Sekunde', 'fills per second'),
        percentHint: false,
        hints: [
          L(T`Setze \(\delta = ${d}\) in \(A\,e^{-\kappa\delta}\) ein.`, T`Put \(\delta = ${d}\) into \(A\,e^{-\kappa\delta}\).`)
        ],
        solution: L(T`\(${tex(A)}\,e^{-${tex(k)} \cdot ${d}} = ${tex(A)}\,e^{-${tex(k * d)}} \approx ${tex(answer, 3)}\) Fills pro Sekunde.`,
          T`\(${tex(A)}\,e^{-${tex(k)} \cdot ${d}} = ${tex(A)}\,e^{-${tex(k * d)}} \approx ${tex(answer, 3)}\) fills per second.`),
        mistakes: distinctBy(answer, [
          { value: A * Math.exp(-d), message: L('Der Faktor κ fehlt im Exponenten.', 'The factor κ is missing in the exponent.') },
          { value: A * Math.exp(-k), message: L(T`Der Abstand \(\delta\) fehlt im Exponenten.`, T`The distance \(\delta\) is missing in the exponent.`) },
          { value: A * (1 - Math.exp(-k * d)), message: L(T`Die Intensität ist \(A\,e^{-\kappa\delta}\), nicht \(A\,(1 - e^{-\kappa\delta})\): Weiter weg gibt es weniger Fills.`, T`The intensity is \(A\,e^{-\kappa\delta}\), not \(A\,(1 - e^{-\kappa\delta})\): further out there are fewer fills.`) }
        ], 0.02 * answer)
      };
    };

    // Two steps: the reservation price.
    const mmReservation = (rng) => {
      const c = rng.pick(AS_CASES);
      const answer = c.r;
      return {
        prompt: L(T`<p>${asText(c)} Wie groß ist der Reservationspreis \(r = s - q\gamma\sigma^2(T - t)\) im vereinfachten Avellaneda–Stoikov-Modell?</p>`,
          T`<p>${asText(c)} What is the reservation price \(r = s - q\gamma\sigma^2(T - t)\) in the simplified Avellaneda–Stoikov model?</p>`),
        answer,
        tol: PRICE,
        percentHint: false,
        hints: [
          L(T`Erst die Verschiebung \(q\gamma\sigma^2(T - t)\), dann von \(s\) abziehen.`, T`First the shift \(q\gamma\sigma^2(T - t)\), then subtract it from \(s\).`),
          L(T`Achte auf das Vorzeichen von \(q\) und darauf, \(\sigma\) zu quadrieren.`, T`Watch the sign of \(q\) and remember to square \(\sigma\).`)
        ],
        solution: L(T`\(${qTex(c.q)} \cdot ${tex(c.g)} \cdot ${tex(c.sig * c.sig)} \cdot ${tex(c.tau)} = ${tex(c.shift)}\), also \(r = ${c.s} - ${qTex(c.shift)} = ${tex(c.r)}\). ${c.q > 0 ? 'Long: Deine Quotes rutschen nach unten.' : 'Short: Deine Quotes rutschen nach oben.'}`,
          T`\(${qTex(c.q)} \cdot ${tex(c.g)} \cdot ${tex(c.sig * c.sig)} \cdot ${tex(c.tau)} = ${tex(c.shift)}\), so \(r = ${c.s} - ${qTex(c.shift)} = ${tex(c.r)}\). ${c.q > 0 ? 'Long: your quotes slide down.' : 'Short: your quotes slide up.'}`),
        mistakes: distinctBy(answer, [
          { value: c.s + c.shift, message: L('Falsches Vorzeichen: Mit positivem Inventar liegt r unter dem Mittelkurs, mit negativem darüber.', 'Wrong sign: with positive inventory r lies below the mid-price, with negative inventory above it.') },
          { value: c.s - c.q * c.g * c.sig * c.tau, message: L('σ muss quadriert werden: σ²(T − t) ist die Varianz bis zum Horizont.', 'σ must be squared: σ²(T − t) is the variance up to the horizon.') },
          { value: c.s - c.q * c.g * c.sig * c.sig, message: L('Die Restzeit T − t fehlt.', 'The remaining time T − t is missing.') }
        ], 0.15)
      };
    };

    // Small decision: how should the inventory shift your quotes?
    const mmQuoteChoice = (rng) => {
      const c = rng.pick(AS_CASES);
      const hs = rng.pick([0.5, 1, 1.5]);
      const pair = (bid, ask) => L(T`Bid \(${tex(bid, 3)}\), Ask \(${tex(ask, 3)}\)`, T`bid \(${tex(bid, 3)}\), ask \(${tex(ask, 3)}\)`);
      const up = c.q < 0;
      return {
        type: 'choice',
        prompt: L(T`<p>${asText(c)} Im vereinfachten Avellaneda–Stoikov-Modell legst du Bid und Ask mit halber Spanne \(h = ${tex(hs)}\) um den Reservationspreis \(r = s - q\gamma\sigma^2(T - t)\). Welche Quotes stellst du?</p>`,
          T`<p>${asText(c)} In the simplified Avellaneda–Stoikov model you place bid and ask with half-spread \(h = ${tex(hs)}\) around the reservation price \(r = s - q\gamma\sigma^2(T - t)\). Which quotes do you post?</p>`),
        options: [
          { value: 'mid', label: pair(c.s - hs, c.s + hs), why: L('Das ist symmetrisch um den Mittelkurs und ignoriert dein Inventar.', 'That is symmetric around the mid-price and ignores your inventory.') },
          { value: 'r', label: pair(c.r - hs, c.r + hs), why: L('Richtig: um r verschoben.', 'Right: shifted to r.') },
          { value: 'wrong', label: pair(c.s + c.shift - hs, c.s + c.shift + hs),
            why: up ? L('Falsche Richtung: Short willst du eher kaufen, also müssen die Quotes nach oben, nicht nach unten.', 'Wrong direction: when short you want to buy rather than sell, so the quotes must move up, not down.')
              : L('Falsche Richtung: Long willst du eher verkaufen, also müssen die Quotes nach unten, nicht nach oben.', 'Wrong direction: when long you want to sell rather than buy, so the quotes must move down, not up.') }
        ],
        answer: 'r',
        hints: [
          L(T`Verschiebung \(q\gamma\sigma^2(T - t)\) ausrechnen, \(r = s - \text{Verschiebung}\).`, T`Work out the shift \(q\gamma\sigma^2(T - t)\); \(r = s - \text{shift}\).`),
          L(T`Bid \(r - h\), Ask \(r + h\).`, T`Bid \(r - h\), ask \(r + h\).`)
        ],
        solution: L(T`Verschiebung \(${tex(c.shift)}\), \(r = ${tex(c.r)}\), also Bid \(${tex(c.r - hs, 3)}\) und Ask \(${tex(c.r + hs, 3)}\). ${up ? 'Short: Beide Quotes rücken nach oben – du kaufst leichter zurück und verkaufst seltener.' : 'Long: Beide Quotes rücken nach unten – du verkaufst leichter und kaufst seltener.'}`,
          T`Shift \(${tex(c.shift)}\), \(r = ${tex(c.r)}\), so bid \(${tex(c.r - hs, 3)}\) and ask \(${tex(c.r + hs, 3)}\). ${up ? 'Short: both quotes move up – you buy back more easily and sell less often.' : 'Long: both quotes move down – you sell more easily and buy less often.'}`)
      };
    };

    SL.registerBridge(AREA, 8, {
      title: L('Alles zusammen: Avellaneda–Stoikov', 'Putting it together: Avellaneda–Stoikov'),
      summary: L('Das Avellaneda–Stoikov-Modell setzt die Bausteine des Kurses zusammen: ein Brownscher Mittelkurs, Poisson-Fills und eine Verschiebung deiner Quotes gegen das Inventar.',
        'The Avellaneda–Stoikov model puts the building blocks of the course together: a Brownian mid-price, Poisson fills and a shift of your quotes against your inventory.'),
      situation: L(T`<p>Du hast gerade 3 Stück gekauft, dein Inventar ist \(q = 3\). Der Mittelkurs steht bei \(s = 100\) und schwankt mit \(\sigma = 2\) pro \(\sqrt{\text{Minute}}\); bis zum Ende deines Horizonts bleiben \(T - t = 0{,}5\) Minuten. Wo legst du jetzt Bid und Ask?</p>`,
        T`<p>You have just bought 3 shares, so your inventory is \(q = 3\). The mid-price is \(s = 100\) and moves with \(\sigma = 2\) per \(\sqrt{\text{minute}}\); \(T - t = 0.5\) minutes remain until the end of your horizon. Where do you put your bid and ask now?</p>`),
      contributes: L(T`<p>Dieses Level liefert die Sprache: Der Mittelkurs folgt der SDE \(dS = \sigma\,dW\), und Euler–Maruyama simuliert sie. Im vereinfachten Avellaneda–Stoikov-Modell legst du Bid und Ask um den Reservationspreis \[\begin{aligned} r &= s - q\gamma\sigma^2(T-t) \\ &= 100 - 3 \cdot 0{,}1 \cdot 4 \cdot 0{,}5 = ${tex(100 - 3 * 0.1 * 4 * 0.5)} \end{aligned}\] mit Risikoscheu \(\gamma = 0{,}1\). Dein Ask rückt näher an den Mittelkurs und wird bei Fill-Intensität \(A e^{-\kappa\delta}\) öfter gefüllt: Das Inventar wird zur 0 zurückgezogen, ähnlich wie bei einem Ornstein–Uhlenbeck-Prozess – doch anders als dieser stetige Prozess springt es bei jedem Fill.</p>`,
        T`<p>This level supplies the language: the mid-price follows the SDE \(dS = \sigma\,dW\), and Euler–Maruyama simulates it. In the simplified Avellaneda–Stoikov model you place bid and ask around the reservation price \[\begin{aligned} r &= s - q\gamma\sigma^2(T-t) \\ &= 100 - 3 \cdot 0.1 \cdot 4 \cdot 0.5 = ${tex(100 - 3 * 0.1 * 4 * 0.5)} \end{aligned}\] with risk aversion \(\gamma = 0.1\). Your ask moves closer to the mid-price and, with fill intensity \(A e^{-\kappa\delta}\), is filled more often: the inventory is pulled back to 0, much as in an Ornstein–Uhlenbeck process – but unlike that continuous process, it jumps at every fill.</p>`),
      later: L(T`<p>Rückblick: Die Exponentialkurve kommt aus Werkzeuge 1, der beste Abstand \(1/\kappa\) aus Werkzeuge 4, Poisson-Fills und Ausdünnung aus Prozesse 1–3. Prozesse 6 zeigt das Inventar als Irrfahrt und dass dein Vorteil aus dem Spread kommen muss, Prozesse 7 das Kursrisiko \(\sigma\sqrt t\). Was das Grundmodell weglässt – informierte Händler (Wahrscheinlichkeit 3), gebündelte Orders (Prozesse 3), wechselnde Regime (Prozesse 5) –, sind Erweiterungen der Forschung. Prüfe Annahmen an Daten wie in Wahrscheinlichkeit 8: Kein feineres Gitter repariert ein falsches Modell.</p>`,
        T`<p>Looking back: the exponential curve comes from Toolkit 1, the best distance \(1/\kappa\) from Toolkit 4, Poisson fills and thinning from Processes 1–3. Processes 6 shows inventory as a random walk and that your edge has to come from the spread, Processes 7 the price risk \(\sigma\sqrt t\). What the basic model leaves out – informed traders (Probability 3), clustered orders (Processes 3), changing regimes (Processes 5) – are extensions studied in research. Check assumptions against data as in Probability 8: no finer grid repairs a wrong model.</p>`),
      tasks: [mmIntensity, mmReservation, mmQuoteChoice]
    });
  }
})(window.SL = window.SL || {});
