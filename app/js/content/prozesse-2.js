/* Prozesse, Level 2: Poisson: Wartezeiten. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const S = SL.stats;
  const AREA = 'prozesse';

  const ex = Math.exp;
  const LN2 = Math.LN2;
  const TIME_MIN = L('Zeit in Minuten', 'Time in minutes');
  const MINUTES = L('Minuten', 'minutes');
  const SECONDS = L('Sekunden', 'seconds');

  // ---------- Helpers ----------

  // Keeps only diagnosed mistakes that clearly differ from the answer and from each other (generated tasks).
  function keep(list, answer) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value)) return;
      if (Math.abs(m.value - answer) <= 0.03 * Math.abs(answer) + 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  const SUBS = '₀₁₂₃₄₅₆₇₈₉';
  const sub = (n) => String(n).split('').map((d) => SUBS[Number(d)]).join('');
  const ord = (k) => k + (k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th');
  // A power inside TeX; decimals get brackets so that (1,5)² is not read as 1,5².
  const pw = (x, k) => (Number.isInteger(x) ? tex(x) : '(' + tex(x) + ')') + '^{' + k + '}';
  const minutesWord = (t) => num(t) + ' ' + (t === 1 ? L('Minute', 'minute') : L('Minuten', 'minutes'));

  // Contexts for generated tasks (German articles differ between Order, Fill and Trade).
  function contexts() {
    return [
      {
        many: L('Marktorders', 'Market orders'),
        first: L('die erste Order', 'the first order'),
        firstNom: L('die erste Order', 'the first order'),
        next: L('die nächste Order', 'the next order'),
        second: L('die zweite Order', 'the second order'),
        atLeast: L('mindestens eine Order', 'at least one order'),
        lastNext: L('der letzten und der nächsten Order', 'the last and the next order')
      },
      {
        many: L('Fills auf deine Quote', 'Fills on your quote'),
        first: L('den ersten Fill', 'the first fill'),
        firstNom: L('der erste Fill', 'the first fill'),
        next: L('den nächsten Fill', 'the next fill'),
        second: L('der zweite Fill', 'the second fill'),
        atLeast: L('mindestens ein Fill', 'at least one fill'),
        lastNext: L('dem letzten und dem nächsten Fill', 'the last and the next fill')
      },
      {
        many: 'Trades',
        first: L('den ersten Trade', 'the first trade'),
        firstNom: L('der erste Trade', 'the first trade'),
        next: L('den nächsten Trade', 'the next trade'),
        second: L('der zweite Trade', 'the second trade'),
        atLeast: L('mindestens ein Trade', 'at least one trade'),
        lastNext: L('dem letzten und dem nächsten Trade', 'the last and the next trade')
      }
    ];
  }

  // ---------- Static pictures ----------

  // Lesson 1: an example path whose first arrival comes after 1.3 minutes.
  const FIRST_PATH = [1.3, 1.55, 2.25, 3.1, 3.4];

  function firstArrivalPicture(el) {
    const c = SL.Chart(chartBox(el), { x: [0, 4], y: [0, 1], height: 110, xLabel: TIME_MIN, yAxis: false, grid: false, margin: { left: 16 } });
    c.segments([{ x1: 0, x2: FIRST_PATH[0], y: 0.5, cls: 'c-theory' }])
      .marks(FIRST_PATH, { cls: 'c-emp', lo: 0.15, hi: 0.85 })
      .vline(1, { cls: 'c-muted', label: '1 min' })
      .text(FIRST_PATH[0] / 2, 0.72, 'T₁', { anchor: 'middle' });
    el.appendChild(SL.ui.legend([
      { cls: 'c-emp', label: L('Ankünfte', 'Arrivals') },
      { cls: 'c-theory', label: L('Wartezeit T₁ bis zur ersten Ankunft', 'Waiting time T₁ until the first arrival') }
    ]));
  }

  // Lesson 2 hook: a steady beat (Gamma renewal, shape 30) and a Poisson path, both simulated at 2 per minute.
  const HOOK_REGULAR = [0.51, 1.01, 1.42, 1.97, 2.45, 2.84, 3.2, 3.68, 4.1, 4.58];
  const HOOK_POISSON = [0.5, 0.58, 1.27, 1.52, 1.73, 1.74, 3.13, 3.49, 3.59, 4.95];

  function hookTimelines(el) {
    SL.timeline(chartBox(el), [
      { times: HOOK_REGULAR, cls: 'c-emp', label: 'A' },
      { times: HOOK_POISSON, cls: 'c-emp', label: 'B' }
    ], 5, { xLabel: TIME_MIN, labelWidth: 36, rowHeight: 40 });
  }

  // Lesson 2: arrival times with the gaps between them as coloured pieces.
  const GAP_TIMES = [0.4, 0.5, 1.3, 2.0];

  function gapPicture(el) {
    const c = SL.Chart(chartBox(el), { x: [0, 2.4], y: [0, 1], height: 110, xLabel: TIME_MIN, yAxis: false, grid: false, margin: { left: 16 } });
    const starts = GAP_TIMES.map((t, i) => (i ? GAP_TIMES[i - 1] : 0));
    c.segments(GAP_TIMES.map((t, i) => ({ x1: starts[i], x2: t, y: 0.42, cls: i % 2 ? 'c-alt' : 'c-theory' })))
      .marks(GAP_TIMES, { cls: 'c-emp', lo: 0.12, hi: 0.72 });
    GAP_TIMES.forEach((t, i) => c.text((starts[i] + t) / 2, 0.86, 'T' + sub(i + 1), { anchor: 'middle' }));
  }

  // Lesson 4: a bus that alternates gaps of 2 and 18 minutes.
  const BUS_STOPS = [0, 2, 20, 22, 40, 42, 60];

  function busPicture(el) {
    const segs = [];
    for (let i = 1; i < BUS_STOPS.length; i += 1) {
      const long = BUS_STOPS[i] - BUS_STOPS[i - 1] > 5;
      segs.push({ x1: BUS_STOPS[i - 1], x2: BUS_STOPS[i], y: 0.5, cls: long ? 'c-theory' : 'c-emp' });
    }
    SL.Chart(chartBox(el), { x: [0, 60], y: [0, 1], height: 110, xLabel: TIME_MIN, xTicks: [0, 10, 20, 30, 40, 50, 60], yAxis: false, grid: false, margin: { left: 16 } })
      .segments(segs)
      .marks(BUS_STOPS, { cls: 'c-muted', lo: 0.22, hi: 0.78 });
    el.appendChild(SL.ui.legend([
      { cls: 'c-emp', label: L('kurze Lücke: 2 min', 'short gap: 2 min') },
      { cls: 'c-theory', label: L('lange Lücke: 18 min', 'long gap: 18 min') },
      { cls: 'c-muted', label: L('Bus', 'bus') }
    ]));
  }

  // Lesson 5: a path of fills; the third fill comes before t = 3 although N(3) = 4.
  const UNWIND_PATH = [0.6, 1.4, 2.3, 2.8, 3.6];

  function unwindPicture(el) {
    const pts = [[0, 0]].concat(UNWIND_PATH.map((t, i) => [t, i + 1]));
    SL.Chart(chartBox(el), { x: [0, 4], y: [0, 5.6], height: 190, xLabel: TIME_MIN, yLabel: 'N(t)', yTicks: [0, 1, 2, 3, 4, 5], yFormat: (v) => String(v) })
      .step(pts, { cls: 'c-emp', until: 4 })
      .hline(3, { cls: 'c-muted', label: L('3 Einheiten', '3 units') })
      .vline(3, { cls: 'c-theory', label: 't = 3' })
      .dots([[UNWIND_PATH[2], 3]], { cls: 'c-alt', r: 5 })
      .text(UNWIND_PATH[2] - 0.08, 3.5, 'S₃', { anchor: 'end' });
  }

  // ---------- Interactive widgets ----------

  // Lesson 1: the curves P(T1 > t) and P(T1 <= t) with sliders for the rate and the time.
  function survivalExplorer(el) {
    let lam = 2;
    let t = 1;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const sl = SL.ui.slider({ label: L('Rate λ pro Minute', 'Rate λ per minute'), min: 0.5, max: 4, step: 0.5, value: lam, format: (v) => num(v, 1), onInput: (v) => { lam = v; draw(); } });
    const st = SL.ui.slider({ label: L('Zeit t in Minuten', 'Time t in minutes'), min: 0, max: 3, step: 0.1, value: t, format: (v) => num(v, 1), onInput: (v) => { t = v; draw(); } });
    el.append(h('div', { class: 'controls' }, sl.el, st.el), box, SL.ui.legend([
      { cls: 'c-emp', label: 'P(T₁ > t) = e^(−λt)' },
      { cls: 'c-theory', label: 'P(T₁ ≤ t) = 1 − e^(−λt)' }
    ]), readout);

    function draw() {
      clear(box);
      const surv = [];
      const cdf = [];
      for (let i = 0; i <= 150; i += 1) {
        const x = (3 * i) / 150;
        surv.push([x, ex(-lam * x)]);
        cdf.push([x, 1 - ex(-lam * x)]);
      }
      const p = ex(-lam * t);
      SL.Chart(box, { x: [0, 3], y: [0, 1.05], height: 210, xLabel: TIME_MIN, yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (v) => num(v, 2) })
        .line(cdf, { cls: 'c-theory' })
        .line(surv, { cls: 'c-emp' })
        .vline(t, { cls: 'c-alt' })
        .dots([[t, p]], { cls: 'c-emp', r: 5 })
        .dots([[t, 1 - p]], { cls: 'c-theory', r: 5 });
      readout.innerHTML = 'P(T₁ &gt; ' + num(t, 1) + ') ≈ <strong>' + num(p, 3) + '</strong>; P(T₁ ≤ ' + num(t, 1) + ') ≈ <strong>' + num(1 - p, 3) +
        '</strong>; E[T₁] = 1/λ = <strong>' + num(1 / lam, 2) + ' min</strong>';
    }
    draw();
  }

  // Lesson 1: many restarts of the stopwatch; does the first order come within 30 seconds?
  function firstWithin30(el, api) {
    W.repeatTrials(el, api, {
      target: 500,
      label: L('innerhalb von 30 s', 'within 30 s'),
      missLabel: L('später', 'later'),
      trial(rng) {
        const t = rng.exponential(2);
        return { hit: t <= 0.5, view: h('strong', null, 'T₁ = ' + num(60 * t, 1) + ' s') };
      }
    });
  }

  // Lesson 2: a path built gap by gap; the horizontal steps of N(t) are the gaps. Calls api.done() after `target` arrivals.
  function pathBuilder(el, api) {
    const rate = 2;
    const target = 8;
    let arrivals = [];
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });

    function add() {
      const last = arrivals.length ? arrivals[arrivals.length - 1] : 0;
      arrivals.push(last + api.rng.exponential(rate));
      draw();
      if (arrivals.length >= target) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('Nächsten Abstand ziehen', 'Draw the next gap'), add, 'btn-primary'),
      SL.ui.button(L('Neu beginnen', 'Start again'), () => { arrivals = []; draw(); })),
    box,
    SL.ui.legend([
      { cls: 'c-muted', label: 'N(t)' },
      { cls: 'c-theory', label: L('Abstände T₁, T₃, …', 'gaps T₁, T₃, …') },
      { cls: 'c-alt', label: L('Abstände T₂, T₄, …', 'gaps T₂, T₄, …') },
      { cls: 'c-emp', label: L('Ankünfte', 'arrivals') }
    ]),
    stats, tableBox, goal);

    function draw() {
      clear(box);
      clear(tableBox);
      const n = arrivals.length;
      const last = n ? arrivals[n - 1] : 0;
      const xMax = Math.max(4, Math.ceil(last + 0.5));
      const yMax = Math.max(target, n) + 1;
      const pts = [[0, 0]].concat(arrivals.map((t, i) => [t, i + 1]));
      const c = SL.Chart(box, { x: [0, xMax], y: [0, yMax], height: 220, xLabel: TIME_MIN, yLabel: 'N(t)', yFormat: (v) => String(v) })
        .step(pts, { cls: 'c-muted', until: xMax });
      c.segments(arrivals.map((t, i) => ({ x1: i ? arrivals[i - 1] : 0, x2: t, y: i, cls: i % 2 ? 'c-alt' : 'c-theory' })));
      c.marks(arrivals, { cls: 'c-emp', lo: 0, hi: yMax * 0.05 });
      if (n) {
        const rows = arrivals.map((t, i) => [String(i + 1), num(t - (i ? arrivals[i - 1] : 0), 3), num(t, 3)]);
        tableBox.appendChild(SL.ui.statTable(['k', L('Abstand T<sub>k</sub> (min)', 'Gap T<sub>k</sub> (min)'), L('Ankunft S<sub>k</sub> (min)', 'Arrival S<sub>k</sub> (min)')], rows.slice(-10)));
      }
      stats.textContent = n
        ? L(n + (n === 1 ? ' Ankunft' : ' Ankünfte') + '; mittlerer Abstand bisher ' + num(last / n, 2) + ' min (Theorie: 1/λ = 0,5 min)',
          n + (n === 1 ? ' arrival' : ' arrivals') + '; mean gap so far ' + num(last / n, 2) + ' min (theory: 1/λ = 0.5 min)')
        : L('Noch kein Abstand gezogen.', 'No gap drawn yet.');
      goal.textContent = n < target
        ? L('Noch ' + (target - n) + ' bis zum Ziel von ' + target + ' Abständen.', (target - n) + ' more to reach the goal of ' + target + ' gaps.')
        : L('Ziel erreicht – du kannst weiter ziehen.', 'Goal reached – feel free to keep drawing.');
    }
    draw();
  }

  // Lesson 2: arrivals from tiny independent time slots (no exponential in the code); histogram of the measured gaps.
  function slotGapSim(el, api) {
    const rate = 2;
    const dt = 0.001;
    const p = rate * dt;
    const target = 2000;
    const hi = 2.5;
    const bins = 25;
    const gaps = [];
    let since = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      let got = 0;
      while (got < m) {
        since += 1;
        if (api.rng.uniform() < p) {
          gaps.push(since * dt);
          since = 0;
          got += 1;
        }
      }
      draw();
      if (gaps.length >= target) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('500 Abstände messen', 'Measure 500 gaps'), () => run(500), 'btn-primary'),
      SL.ui.button(L('50 Abstände', '50 gaps'), () => run(50))),
    box,
    SL.ui.legend([
      { cls: 'c-emp', label: L('gemessene Abstände (Fläche 1)', 'measured gaps (area 1)') },
      { cls: 'c-theory', label: L('Dichte 2 · e^(−2t)', 'density 2 · e^(−2t)') }
    ]),
    stats, goal);

    function draw() {
      clear(box);
      const n = gaps.length;
      const hist = S.histogram(gaps, 0, hi, bins);
      const dens = Array.from(hist.counts, (k) => (n ? k / (n * hist.width) : 0));
      const curve = [];
      for (let i = 0; i <= 120; i += 1) {
        const x = (hi * i) / 120;
        curve.push([x, rate * ex(-rate * x)]);
      }
      const yMax = Math.max(rate, ...dens) * 1.12;
      SL.Chart(box, { x: [0, hi], y: [0, yMax], height: 210, xLabel: L('Abstand in Minuten', 'Gap in minutes'), yLabel: L('Dichte', 'Density') })
        .hist(hist.edges, dens, { cls: 'c-emp' })
        .line(curve, { cls: 'c-theory' })
        .vline(1 / rate, { cls: 'c-muted', label: L('Mittel', 'mean') });
      const share = n ? gaps.filter((g) => g < 1 / rate).length / n : NaN;
      stats.textContent = n
        ? L(n + ' Abstände; Mittelwert ' + num(60 * S.mean(gaps), 1) + ' s; kürzer als der Mittelwert: ' + pct(share, 1),
          n + ' gaps; mean ' + num(60 * S.mean(gaps), 1) + ' s; shorter than the mean: ' + pct(share, 1))
        : L('Noch keine Abstände gemessen.', 'No gaps measured yet.');
      goal.textContent = n < target
        ? L('Noch ' + (target - n) + ' bis zum Ziel von ' + target + '.', (target - n) + ' more to reach the goal of ' + target + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Lesson 3: all waiting times next to the remaining waiting times T − s of the cases with T > s.
  function memorySim(el, api) {
    const rate = 0.5;
    const hi = 8;
    const bins = 32;
    let waits = null;
    let s = 3;
    const pair = h('div', { class: 'two-col' });
    const tableBox = h('div', { class: 'table-scroll' });
    const slider = SL.ui.slider({ label: L('Schon gewartet: s', 'Already waited: s'), min: 0, max: 6, step: 0.5, value: s, format: (v) => num(v, 1) + ' min', onInput: (v) => { s = v; draw(); } });

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('10 000 Wartezeiten simulieren', 'Simulate 10,000 waiting times'), () => {
        waits = Array.from({ length: 10000 }, () => api.rng.exponential(rate));
        draw();
        api.done();
      }, 'btn-primary')),
    h('div', { class: 'controls' }, slider.el),
    pair,
    SL.ui.legend([
      { cls: 'c-emp', label: L('alle Wartezeiten T', 'all waiting times T') },
      { cls: 'c-alt', label: L('Restwartezeit T − s, falls T > s', 'remaining wait T − s, if T > s') },
      { cls: 'c-theory', label: L('Dichte 0,5 · e^(−0,5t)', 'density 0.5 · e^(−0.5t)') }
    ]),
    tableBox);

    function panel(holder, values, cls, title) {
      holder.appendChild(h('div', { class: 'chart-title' }, title));
      const box = chartBox(holder);
      const hist = S.histogram(values, 0, hi, bins);
      const dens = Array.from(hist.counts, (k) => (values.length ? k / (values.length * hist.width) : 0));
      const curve = [];
      for (let i = 0; i <= 120; i += 1) {
        const x = (hi * i) / 120;
        curve.push([x, rate * ex(-rate * x)]);
      }
      const yMax = Math.max(rate, ...dens) * 1.15;
      SL.Chart(box, { x: [0, hi], y: [0, yMax], height: 180, xLabel: L('Minuten', 'Minutes'), yFormat: (v) => num(v, 2) })
        .hist(hist.edges, dens, { cls })
        .line(curve, { cls: 'c-theory' });
    }

    function draw() {
      clear(pair);
      clear(tableBox);
      const all = waits || [];
      const rest = all.filter((w) => w > s).map((w) => w - s);
      const left = h('div');
      const right = h('div');
      pair.append(left, right);
      panel(left, all, 'c-emp', L('Alle Wartezeiten T', 'All waiting times T'));
      panel(right, rest, 'c-alt', L('Restwartezeit T − s, falls schon s gewartet', 'Remaining wait T − s, given s already waited'));
      if (!all.length) return;
      const within = (xs) => (xs.length ? xs.filter((x) => x <= 1).length / xs.length : NaN);
      tableBox.appendChild(SL.ui.statTable(['', L('alle T', 'all T'), L('Rest T − s', 'rest T − s')], [
        [L('Anzahl Fälle', 'Number of cases'), num(all.length, 0), num(rest.length, 0)],
        [L('Mittelwert (min)', 'Mean (min)'), num(S.mean(all), 2), rest.length ? num(S.mean(rest), 2) : '–'],
        [L('Fill innerhalb 1 min', 'Fill within 1 min'), pct(within(all), 1), pct(within(rest), 1)]
      ]));
    }
    draw();
  }

  // Lesson 4: random observers on a long Poisson path (2 per minute). Calls api.done() after `target` observers.
  function observerSim(el, api) {
    const rate = 2;
    const target = 500;
    const times = SL.random.poissonArrivals(api.rng, rate, 1200);
    const end = times[times.length - 1];
    const typical = end / times.length;
    const waits = [];
    const covers = [];
    const backs = [];
    let last = null;
    const zoom = h('div', { class: 'chart-wrap' });
    const note = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });

    function place(m) {
      for (let i = 0; i < m; i += 1) {
        const t = api.rng.uniform() * end;
        let lo = 0;
        let hi = times.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (times[mid] < t) lo = mid + 1;
          else hi = mid;
        }
        const prev = lo > 0 ? times[lo - 1] : 0;
        waits.push(times[lo] - t);
        covers.push(times[lo] - prev);
        backs.push(t - prev);
        last = { t, next: times[lo], prev };
      }
      draw();
      if (waits.length >= target) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('100 Beobachter setzen', 'Place 100 observers'), () => place(100), 'btn-primary'),
      SL.ui.button(L('1 Beobachter', '1 observer'), () => place(1))),
    zoom,
    SL.ui.legend([
      { cls: 'c-emp', label: L('Orders', 'orders') },
      { cls: 'c-theory', label: L('letzter Beobachter', 'last observer') },
      { cls: 'c-alt2', label: L('seine Lücke', 'their gap') },
      { cls: 'c-alt', label: L('seine Wartezeit', 'their wait') }
    ]),
    note, tableBox, goal);

    function draw() {
      clear(zoom);
      clear(tableBox);
      const c = SL.Chart(zoom, { x: [-90, 90], y: [0, 1], height: 120, xLabel: L('Sekunden relativ zum Beobachter', 'Seconds relative to the observer'), yAxis: false, grid: false, margin: { left: 16 } });
      if (last) {
        const near = times.filter((x) => Math.abs(x - last.t) * 60 <= 95).map((x) => (x - last.t) * 60);
        c.marks(near, { cls: 'c-emp', lo: 0.1, hi: 0.9 })
          .segments([
            { x1: (last.prev - last.t) * 60, x2: (last.next - last.t) * 60, y: 0.7, cls: 'c-alt2' },
            { x1: 0, x2: (last.next - last.t) * 60, y: 0.35, cls: 'c-alt' }
          ])
          .dots([[0, 0.35]], { cls: 'c-theory', r: 5 });
        note.textContent = L('Letzter Beobachter: Lücke ' + num(60 * (last.next - last.prev), 0) + ' s, Wartezeit ' + num(60 * (last.next - last.t), 0) + ' s; ' + waits.length + ' Beobachter insgesamt',
          'Last observer: gap ' + num(60 * (last.next - last.prev), 0) + ' s, wait ' + num(60 * (last.next - last.t), 0) + ' s; ' + waits.length + ' observers in total');
      } else {
        note.textContent = L('Noch keine Beobachter.', 'No observers yet.');
      }
      if (waits.length) {
        tableBox.appendChild(SL.ui.statTable(['', L('Mittelwert', 'Average')], [
          [L('Länge aller Lücken des Pfads', 'Length of all gaps in the path'), num(60 * typical, 1) + ' s'],
          [L('Länge der Lücke, in der ein Beobachter landet', 'Length of the gap an observer lands in'), num(60 * S.mean(covers), 1) + ' s'],
          [L('Zeit seit der letzten Order', 'Time since the last order'), num(60 * S.mean(backs), 1) + ' s'],
          [L('Wartezeit bis zur nächsten Order', 'Wait until the next order'), num(60 * S.mean(waits), 1) + ' s']
        ]));
      }
      goal.textContent = waits.length < target
        ? L('Noch ' + (target - waits.length) + ' Beobachter bis zum Ziel von ' + target + '.', (target - waits.length) + ' more observers to reach the goal of ' + target + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Lesson 5: the time S_n of the n-th fill (rate 1 per minute) for several n; green = done by t = 3.
  function erlangSim(el, api) {
    const rate = 1;
    const t = 3;
    const hi = 12;
    const bins = 48;
    const target = 2000;
    const NS = [1, 2, 3, 5];
    const data = { 1: [], 2: [], 3: [], 5: [] };
    let n = 3;
    let total = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const seg = SL.ui.segmented({ label: L('Anzahl der Fills n', 'Number of fills n'), options: NS.map((k) => ({ value: k, label: 'n = ' + k })), value: n, onChange: (v) => { n = v; draw(); } });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        let s = 0;
        for (let k = 0; k < n; k += 1) s += api.rng.exponential(rate);
        data[n].push(s);
      }
      total += m;
      draw();
      if (total >= target) api.done();
    }

    el.append(h('div', { class: 'controls' }, seg.el),
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('1000 Abbauten simulieren', 'Simulate 1000 unwinds'), () => run(1000), 'btn-primary')),
      box,
      SL.ui.legend([
        { cls: 'c-alt', label: L('fertig bis 3 min', 'done by 3 min') },
        { cls: 'c-emp', label: L('später fertig', 'done later') },
        { cls: 'c-theory', label: L('Dichte von Sₙ', 'density of Sₙ') }
      ]),
      stats, goal);

    const pdf = (x) => (Math.pow(rate, n) * Math.pow(x, n - 1) * ex(-rate * x)) / S.factorial(n - 1);

    function draw() {
      clear(box);
      const xs = data[n];
      const m = xs.length;
      const hist = S.histogram(xs, 0, hi, bins);
      const dens = Array.from(hist.counts, (k) => (m ? k / (m * hist.width) : 0));
      const curve = [];
      for (let i = 0; i <= 160; i += 1) {
        const x = (hi * i) / 160;
        curve.push([x, pdf(x)]);
      }
      const peak = n === 1 ? rate : pdf((n - 1) / rate);
      const yMax = Math.max(peak, ...dens) * 1.15;
      const cut = Math.round(t / hist.width);
      SL.Chart(box, { x: [0, hi], y: [0, yMax], height: 210, xLabel: L('Zeit bis zum n-ten Fill (min)', 'Time until the n-th fill (min)'), yLabel: L('Dichte', 'Density') })
        .hist(hist.edges.slice(0, cut + 1), dens.slice(0, cut), { cls: 'c-alt' })
        .hist(hist.edges.slice(cut), dens.slice(cut), { cls: 'c-emp' })
        .line(curve, { cls: 'c-theory' })
        .vline(t, { cls: 'c-muted', label: 't = 3' });
      const theory = S.erlangCdf(n, rate, t);
      if (m) {
        const share = xs.filter((x) => x <= t).length / m;
        stats.textContent = L('n = ' + n + ': ' + m + ' Abbauten; fertig bis 3 min: ' + pct(share, 1) + ' (Theorie P(N(3) ≥ ' + n + ') = ' + pct(theory, 1) + '); Mittelwert ' + num(S.mean(xs), 2) + ' min (Theorie n/λ = ' + n + ')',
          'n = ' + n + ': ' + m + ' unwinds; done by 3 min: ' + pct(share, 1) + ' (theory P(N(3) ≥ ' + n + ') = ' + pct(theory, 1) + '); mean ' + num(S.mean(xs), 2) + ' min (theory n/λ = ' + n + ')');
      } else {
        stats.textContent = L('Für n = ' + n + ' noch keine Runde.', 'No rounds yet for n = ' + n + '.');
      }
      goal.textContent = total < target
        ? L('Noch ' + (target - total) + ' Runden bis zum Ziel von ' + target + ' (über alle n).', (target - total) + ' more rounds to reach the goal of ' + target + ' (over all n).')
        : L('Ziel erreicht – vergleiche die vier Werte von n.', 'Goal reached – compare the four values of n.');
    }
    draw();
  }

  // ---------- Lesson 1: Die erste Ankunft ----------

  const P_OVER_1 = ex(-2);
  const P_WITHIN_HALF = 1 - ex(-1);
  const P_OVER_1_FAST = ex(-4);
  const P_MM_FILL = ex(-0.5 * 3);
  const P_HOUR = 1 - ex(-9 * (20 / 60));

  SL.registerCardLesson({
    id: 'sp2-erste',
    area: AREA,
    level: 2,
    order: 1,
    title: L('Die erste Ankunft', 'The first arrival'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Marktorders treffen zufällig ein, im Mittel <strong>2 pro Minute</strong> – also etwa alle 30 Sekunden eine. Du startest die Stoppuhr. Wie oft musst du <strong>länger als eine Minute</strong> auf die erste Order warten? Schätze den Anteil.</p>',
          '<p>Market orders arrive at random, on average <strong>2 per minute</strong> – roughly one every 30 seconds. You start the stopwatch. How often do you have to wait <strong>longer than a minute</strong> for the first order? Estimate the share.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 25, format: (v) => v + L(' %', '%') },
        feedback: (v) => L('Deine Schätzung: <strong>' + v + ' %</strong>. Gleich rechnest du es genau aus – mit einem Trick aus Level 1: Wartezeiten in Anzahlen übersetzen.',
          'Your estimate: <strong>' + v + '%</strong>. You’ll work it out exactly in a moment – with a trick from level 1: translating waiting times into counts.')
      },
      {
        type: 'choice',
        body: L(T`<p>Nenne die Wartezeit bis zur ersten Order \(T_1\). Im Bild kommt sie nach 1,3 Minuten. Welche Aussage bedeutet <strong>genau dasselbe</strong> wie „\(T_1 > 1\) Minute“?</p>`,
          T`<p>Call the waiting time until the first order \(T_1\). In the picture it comes after 1.3 minutes. Which statement means <strong>exactly the same</strong> as “\(T_1 > 1\) minute”?</p>`),
        widget: firstArrivalPicture,
        options: [
          { value: 'none', label: L('In der ersten Minute kommt keine Order.', 'No order arrives in the first minute.') },
          { value: 'one', label: L('In der ersten Minute kommt genau eine Order.', 'Exactly one order arrives in the first minute.'), why: L(T`Dann wäre die erste Order schon vor Ablauf der Minute da – also \(T_1 \le 1\).`, T`Then the first order would already be there before the minute is up – so \(T_1 \le 1\).`) },
          { value: 'some', label: L('In der ersten Minute kommt mindestens eine Order.', 'At least one order arrives in the first minute.'), why: L(T`Das ist das Gegenteil: Mindestens eine Order in der ersten Minute heißt \(T_1 \le 1\).`, T`That is the opposite: at least one order in the first minute means \(T_1 \le 1\).`) }
        ],
        answer: 'none',
        explain: L(T`<p>Die erste Order kommt genau dann später als nach einer Minute, wenn die erste Minute leer bleibt. Mit dem Zählprozess \(N(t)\) aus Level 1:</p>\[\{T_1 > 1\} = \{N(1) = 0\}.\]`,
          T`<p>The first order comes later than one minute exactly when the first minute stays empty. With the counting process \(N(t)\) from level 1:</p>\[\{T_1 > 1\} = \{N(1) = 0\}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus Level 1 weißt du: Die Anzahl \(N(1)\) der Orders in der ersten Minute ist Poisson-verteilt mit Mittelwert \(\lambda \cdot 1 = 2\). Wie wahrscheinlich ist \(N(1) = 0\) – und damit \(T_1 > 1\)?</p>`,
          T`<p>From level 1 you know: the number \(N(1)\) of orders in the first minute is Poisson with mean \(\lambda \cdot 1 = 2\). How likely is \(N(1) = 0\) – and hence \(T_1 > 1\)?</p>`),
        answer: P_OVER_1,
        answerText: L('e^(−2) ≈ 0,135', 'e^(−2) ≈ 0.135'),
        hint: L(T`Für eine Poisson-Anzahl mit Mittelwert \(\mu\) ist \(P(N = 0) = e^{-\mu}\).`, T`For a Poisson count with mean \(\mu\), \(P(N = 0) = e^{-\mu}\).`),
        mistakes: [
          { value: 1 - P_OVER_1, message: L(T`Das ist die Wahrscheinlichkeit für mindestens eine Order – also für \(T_1 \le 1\).`, T`That is the probability of at least one order – that is, of \(T_1 \le 1\).`) },
          { value: ex(-1), message: L(T`Der Mittelwert der Anzahl ist \(\lambda t = 2\), nicht 1.`, T`The mean count is \(\lambda t = 2\), not 1.`) }
        ],
        scaffold: {
          body: L(T`<p>Welchen Mittelwert \(\mu\) hat \(N(1)\)?</p>`, T`<p>What is the mean \(\mu\) of \(N(1)\)?</p>`),
          options: [{ value: 0.5, label: '1/2' }, { value: 1, label: '1' }, { value: 2, label: '2' }],
          answer: 2,
          explain: T`\(\mu = \lambda t = 2 \cdot 1 = 2\).`
        },
        explain: L(T`<p>\(P(T_1 > 1) = P(N(1) = 0) = e^{-2} \approx ${tex(P_OVER_1, 3)}\): In etwa ${pct(P_OVER_1, 1)} der Fälle wartest du länger als eine Minute. Vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(P(T_1 > 1) = P(N(1) = 0) = e^{-2} \approx ${tex(P_OVER_1, 3)}\): in about ${pct(P_OVER_1, 1)} of cases you wait longer than a minute. Compare with your estimate.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Dasselbe Argument funktioniert für jede Zeit \(t\): \(T_1 > t\) heißt „bis \(t\) keine Ankunft“, und \(N(t)\) ist Poisson-verteilt mit Mittelwert \(\lambda t\). Was folgt für \(P(T_1 > t)\)?</p>`,
          T`<p>The same argument works for any time \(t\): \(T_1 > t\) means “no arrival by \(t\)”, and \(N(t)\) is Poisson with mean \(\lambda t\). What follows for \(P(T_1 > t)\)?</p>`),
        options: [
          { value: 'exp', label: T`\(e^{-\lambda t}\)` },
          { value: 'cdf', label: T`\(1 - e^{-\lambda t}\)`, why: L(T`Das ist die Wahrscheinlichkeit für mindestens eine Ankunft bis \(t\) – also für \(T_1 \le t\).`, T`That is the probability of at least one arrival by \(t\) – that is, of \(T_1 \le t\).`) },
          { value: 'one', label: T`\(\lambda t\, e^{-\lambda t}\)`, why: L(T`Das ist \(P(N(t) = 1)\): genau eine Ankunft. Gefragt ist keine Ankunft.`, T`That is \(P(N(t) = 1)\): exactly one arrival. The question is about no arrival.`) }
        ],
        answer: 'exp',
        layout: 'grid',
        explain: L(T`<p>\[\begin{aligned} P(T_1 > t) &= P(N(t) = 0) \\ &= e^{-\lambda t}. \end{aligned}\] Diese Übersetzung zwischen Wartezeit und Anzahl ist der Schlüssel des ganzen Levels.</p>`,
          T`<p>\[\begin{aligned} P(T_1 > t) &= P(N(t) = 0) \\ &= e^{-\lambda t}. \end{aligned}\] This translation between waiting time and count is the key to the whole level.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Probier es aus: Jede Runde startet die Stoppuhr neu und wartet auf die erste Order (2 pro Minute). Gezählt wird, ob sie <strong>innerhalb von 30 Sekunden</strong> kommt – der mittleren Zeit zwischen zwei Orders. Simuliere mindestens 500 Runden.</p>',
          '<p>Try it: each round restarts the stopwatch and waits for the first order (2 per minute). It counts whether the order comes <strong>within 30 seconds</strong> – the average time between two orders. Simulate at least 500 rounds.</p>'),
        widget: firstWithin30,
        explain: L('Schau auf den Anteil der Runden, in denen die Order innerhalb von 30 Sekunden kam.', 'Look at the share of rounds in which the order came within 30 seconds.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Jede Runde startet die Stoppuhr neu und wartet auf die erste Order; Orders kommen als Poisson-Prozess, im Mittel 2 pro Minute.',
          'Simulation: each round restarts the stopwatch and waits for the first order; orders arrive as a Poisson process, 2 per minute on average.'),
        body: L('<p>In welchem Anteil der Runden kam die erste Order innerhalb von 30 Sekunden?</p>', '<p>In what share of the rounds did the first order come within 30 seconds?</p>'),
        options: [
          { value: 'p50', label: L('etwa 50 %', 'about 50%'), why: L('Schau noch einmal auf den Anteil – er liegt deutlich über der Hälfte.', 'Look at the share again – it is clearly above one half.') },
          { value: 'p63', label: L('etwa 63 %', 'about 63%') },
          { value: 'p37', label: L('etwa 37 %', 'about 37%'), why: L('Das ist ungefähr der Anteil der Runden, in denen die Order später kam.', 'That is roughly the share of rounds in which the order came later.') }
        ],
        answer: 'p63',
        layout: 'grid',
        explain: L('<p>Rund 63 % – mehr als die Hälfte, obwohl im Mittel nur alle 30 Sekunden eine Order kommt. Kurze Wartezeiten sind häufig; wenige sehr lange ziehen den Mittelwert nach oben.</p>',
          '<p>Around 63% – more than half, even though an order comes only every 30 seconds on average. Short waits are common; a few very long ones pull the mean up.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Rechne nach: Wie groß ist \(P(T_1 \le 0{,}5)\) bei \(\lambda = 2\) pro Minute? (30 Sekunden sind eine halbe Minute.)</p>`,
          T`<p>Check it by calculation: what is \(P(T_1 \le 0.5)\) at \(\lambda = 2\) per minute? (30 seconds are half a minute.)</p>`),
        answer: P_WITHIN_HALF,
        answerText: L('1 − e^(−1) ≈ 0,632', '1 − e^(−1) ≈ 0.632'),
        mistakes: [
          { value: ex(-1), message: L(T`Das ist \(P(T_1 > 0{,}5)\): Die Order kommt später.`, T`That is \(P(T_1 > 0.5)\): the order comes later.`) },
          { value: 1, message: L(T`Hast du \(\lambda\) mit 30 Sekunden multipliziert? \(\lambda\) gilt pro Minute, also \(t = 0{,}5\).`, T`Did you multiply \(\lambda\) by 30 seconds? \(\lambda\) is per minute, so \(t = 0.5\).`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\lambda t\) für \(t = 0{,}5\) Minuten?</p>`, T`<p>What is \(\lambda t\) for \(t = 0.5\) minutes?</p>`),
          options: [{ value: 0.5, label: L('0,5', '0.5') }, { value: 1, label: '1' }, { value: 60, label: '60' }],
          answer: 1,
          explain: L(T`\(\lambda t = 2 \cdot 0{,}5 = 1\), also \(P(T_1 > 0{,}5) = e^{-1}\).`, T`\(\lambda t = 2 \cdot 0.5 = 1\), so \(P(T_1 > 0.5) = e^{-1}\).`)
        },
        explain: L(T`<p>\(P(T_1 \le 0{,}5) = 1 - e^{-1} \approx ${tex(P_WITHIN_HALF, 3)}\) – genau der Anteil aus der Simulation.</p>`,
          T`<p>\(P(T_1 \le 0.5) = 1 - e^{-1} \approx ${tex(P_WITHIN_HALF, 3)}\) – exactly the share from the simulation.</p>`)
      },
      {
        type: 'info',
        title: L('Die Exponentialverteilung', 'The exponential distribution'),
        body: L(T`<p>Die Wartezeit \(T_1\) hat die Verteilungsfunktion \(P(T_1 \le t) = 1 - e^{-\lambda t}\). Das ist die <strong>Exponentialverteilung</strong> \(\mathrm{Exp}(\lambda)\) aus Wahrscheinlichkeit 6: Dichte \(\lambda e^{-\lambda t}\), Erwartungswert \(1/\lambda\), Median \(\ln 2/\lambda\).</p><p>Spiel mit den Reglern: Was macht eine größere Rate mit der Kurve?</p>`,
          T`<p>The waiting time \(T_1\) has the distribution function \(P(T_1 \le t) = 1 - e^{-\lambda t}\). That is the <strong>exponential distribution</strong> \(\mathrm{Exp}(\lambda)\) from Probability 6: density \(\lambda e^{-\lambda t}\), mean \(1/\lambda\), median \(\ln 2/\lambda\).</p><p>Play with the sliders: what does a larger rate do to the curve?</p>`),
        widget: survivalExplorer
      },
      {
        type: 'number',
        body: L(T`<p>Bei \(\lambda = 2\) pro Minute: Wie lange wartest du im Mittel auf die erste Order – in <strong>Sekunden</strong>?</p>`,
          T`<p>At \(\lambda = 2\) per minute: how long do you wait for the first order on average – in <strong>seconds</strong>?</p>`),
        answer: 30,
        unit: SECONDS,
        percentHint: false,
        mistakes: [
          { value: 2, message: L(T`\(\lambda = 2\) ist die Rate (Orders pro Minute), nicht die mittlere Wartezeit. Die ist \(1/\lambda\).`, T`\(\lambda = 2\) is the rate (orders per minute), not the mean wait. That is \(1/\lambda\).`) },
          { value: 120, message: L(T`Die mittlere Wartezeit ist \(1/\lambda\) Minuten, also \(60/\lambda\) Sekunden – nicht \(60 \cdot \lambda\).`, T`The mean wait is \(1/\lambda\) minutes, i.e. \(60/\lambda\) seconds – not \(60 \cdot \lambda\).`) },
          { value: 0.5, message: L('Das stimmt in Minuten – gefragt sind Sekunden.', 'That is right in minutes – the question asks for seconds.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(E[T_1]\) in Minuten?</p>`, T`<p>What is \(E[T_1]\) in minutes?</p>`),
          options: [{ value: 'half', label: '1/2' }, { value: 'two', label: '2' }, { value: 'thirty', label: '30' }],
          answer: 'half',
          explain: L(T`\(E[T_1] = 1/\lambda = 1/2\) Minute.`, T`\(E[T_1] = 1/\lambda = 1/2\) minute.`)
        },
        explain: L(T`<p>\(E[T_1] = 1/\lambda = \tfrac12\) Minute \(= 30\) Sekunden – passend zu „im Mittel alle 30 Sekunden eine Order“.</p>`,
          T`<p>\(E[T_1] = 1/\lambda = \tfrac12\) minute \(= 30\) seconds – matching “one order every 30 seconds on average”.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Rate verdoppelt sich auf \(\lambda = 4\) pro Minute. Bei \(\lambda = 2\) war \(P(T_1 > 1) \approx\) ${pct(P_OVER_1, 1)}. Was gilt jetzt?</p>`,
          T`<p>The rate doubles to \(\lambda = 4\) per minute. At \(\lambda = 2\), \(P(T_1 > 1) \approx\) ${pct(P_OVER_1, 1)}. What holds now?</p>`),
        options: [
          { value: 'half', label: L('Sie halbiert sich auf etwa ' + pct(P_OVER_1 / 2, 1) + '.', 'It halves to about ' + pct(P_OVER_1 / 2, 1) + '.'), why: L(T`Die Rate steht im Exponenten: \(e^{-4} = (e^{-2})^2\). Die Wahrscheinlichkeit wird quadriert, nicht halbiert.`, T`The rate sits in the exponent: \(e^{-4} = (e^{-2})^2\). The probability is squared, not halved.`) },
          { value: 'square', label: L('Sie fällt auf etwa ' + pct(P_OVER_1_FAST, 1) + '.', 'It falls to about ' + pct(P_OVER_1_FAST, 1) + '.') },
          { value: 'same', label: L('Sie bleibt gleich – eine Minute bleibt eine Minute.', 'It stays the same – a minute is still a minute.'), why: L('Mit doppelter Rate kommen doppelt so viele Orders – eine leere Minute wird viel seltener.', 'With twice the rate, twice as many orders arrive – an empty minute becomes much rarer.') }
        ],
        answer: 'square',
        explain: L(T`<p>\(P(T_1 > 1) = e^{-4} \approx ${tex(P_OVER_1_FAST, 4)}\). Die mittlere Wartezeit halbiert sich auf 15 Sekunden, lange Wartezeiten werden aber viel seltener: \(e^{-4} = (e^{-2})^2\).</p>`,
          T`<p>\(P(T_1 > 1) = e^{-4} \approx ${tex(P_OVER_1_FAST, 4)}\). The mean wait halves to 15 seconds, but long waits become much rarer: \(e^{-4} = (e^{-2})^2\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Deine Quote im Orderbuch bekommt Fills mit \(\lambda = 0{,}5\) pro Minute. Wie wahrscheinlich wartest du <strong>länger als 3 Minuten</strong> auf den ersten Fill?</p>`,
          T`<p>Your quote in the order book gets fills at \(\lambda = 0.5\) per minute. How likely is it that you wait <strong>longer than 3 minutes</strong> for the first fill?</p>`),
        answer: P_MM_FILL,
        answerText: L('e^(−1,5) ≈ 0,223', 'e^(−1.5) ≈ 0.223'),
        mistakes: [
          { value: 1 - P_MM_FILL, message: L(T`Das ist \(P(T_1 \le 3)\) – gefragt ist, dass du länger wartest.`, T`That is \(P(T_1 \le 3)\) – the question asks for a longer wait.`) },
          { value: ex(-3 / 0.5), message: L(T`Multipliziere Rate und Zeit: \(\lambda t = 0{,}5 \cdot 3\), nicht \(3 / 0{,}5\).`, T`Multiply rate and time: \(\lambda t = 0.5 \cdot 3\), not \(3 / 0.5\).`) }
        ],
        explain: L(T`<p>\(\lambda t = ${tex(0.5)} \cdot 3 = ${tex(1.5)}\), also \(P(T_1 > 3) = e^{-${tex(1.5)}} \approx ${tex(P_MM_FILL, 3)}\). In gut jedem fünften Fall wartest du länger als drei Minuten.</p>`,
          T`<p>\(\lambda t = ${tex(0.5)} \cdot 3 = ${tex(1.5)}\), so \(P(T_1 > 3) = e^{-${tex(1.5)}} \approx ${tex(P_MM_FILL, 3)}\). In just over one case in five you wait longer than three minutes.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>In einem ruhigen Markt kommen im Mittel <strong>9 Orders pro Stunde</strong>. Wie wahrscheinlich trifft die erste Order innerhalb von <strong>20 Minuten</strong> ein?</p>',
          '<p>In a quiet market, <strong>9 orders per hour</strong> arrive on average. How likely is it that the first order arrives within <strong>20 minutes</strong>?</p>'),
        answer: P_HOUR,
        answerText: L('1 − e^(−3) ≈ 0,950', '1 − e^(−3) ≈ 0.950'),
        mistakes: [
          { value: 1 - P_HOUR, message: L('Das ist die Wahrscheinlichkeit, dass die ersten 20 Minuten leer bleiben.', 'That is the probability that the first 20 minutes stay empty.') },
          { value: 1, message: L(T`Rechne zuerst um: 20 Minuten sind \(\tfrac13\) Stunde, also \(\lambda t = 3\).`, T`Convert first: 20 minutes are \(\tfrac13\) hour, so \(\lambda t = 3\).`) }
        ],
        explain: L(T`<p>20 Minuten sind \(\tfrac13\) Stunde: \(\lambda t = 9 \cdot \tfrac13 = 3\). Also \(P(T_1 \le 20\text{ min}) = 1 - e^{-3} \approx ${tex(P_HOUR, 3)}\).</p>`,
          T`<p>20 minutes are \(\tfrac13\) hour: \(\lambda t = 9 \cdot \tfrac13 = 3\). So \(P(T_1 \le 20\text{ min}) = 1 - e^{-3} \approx ${tex(P_HOUR, 3)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2: Abstände zwischen Ankünften ----------

  const P_TWO_GAPS = ex(-2 / 3) * ex(-2 / 3);
  const P_GAP_10S = ex(-3 / 6);

  SL.registerCardLesson({
    id: 'sp2-abstaende',
    area: AREA,
    level: 2,
    order: 2,
    title: L('Abstände zwischen Ankünften', 'Gaps between arrivals'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Aufzeichnungen von je 5 Minuten, beide mit 10 Ankünften. Eine stammt aus einem Poisson-Prozess, die andere aus einem Takt mit kleinen Schwankungen. Welche ist vermutlich der Poisson-Prozess?</p>',
          '<p>Two recordings of 5 minutes each, both with 10 arrivals. One comes from a Poisson process, the other from a steady beat with small fluctuations. Which one is probably the Poisson process?</p>'),
        widget: hookTimelines,
        options: [
          { value: 'A', label: L('Zeile A', 'Row A'), why: L('So tippen viele: Gleichmäßig verteilt wirkt „zufällig“. Echte Zufallsankünfte klumpen aber.', 'Many people pick this: evenly spread looks “random”. But truly random arrivals clump.') },
          { value: 'B', label: L('Zeile B', 'Row B'), why: L('Gutes Auge – die Klumpen und Lücken verraten den Zufall.', 'Good eye – the clumps and gaps give the randomness away.') },
          { value: 'none', label: L('Lässt sich nicht sagen', 'Impossible to tell'), why: L('Beweisen lässt es sich an einer kurzen Aufzeichnung nicht – aber die Abstände geben einen starken Hinweis. Dazu gleich mehr.', 'One short recording can’t prove it – but the gaps give a strong hint. More on that shortly.') }
        ],
        explain: L('<p>B wurde mit dem Poisson-Modell erzeugt. Zufällige Ankünfte haben viele kurze Abstände und einige lange – deshalb sehen sie geklumpt aus. In dieser Lektion schaust du dir diese Abstände genauer an.</p>',
          '<p>B was generated with the Poisson model. Random arrivals have many short gaps and a few long ones – that is why they look clumped. In this lesson you take a closer look at these gaps.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Orders kommen nach 0,4 – 0,5 – 1,3 – 2,0 Minuten. Die Zeit zwischen zwei aufeinanderfolgenden Ankünften heißt <strong>Abstand</strong> (Zwischenankunftszeit). Wir schreiben \(T_1 = 0{,}4\) (ab dem Start), \(T_2 = 0{,}1\), … Wie groß ist \(T_3\)?</p>`,
          T`<p>Orders arrive after 0.4 – 0.5 – 1.3 – 2.0 minutes. The time between two consecutive arrivals is called a <strong>gap</strong> (inter-arrival time). We write \(T_1 = 0.4\) (from the start), \(T_2 = 0.1\), … What is \(T_3\)?</p>`),
        widget: gapPicture,
        answer: 0.8,
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 1.3, message: L('Das ist der Zeitpunkt der 3. Ankunft. Der Abstand ist die Differenz zur 2. Ankunft.', 'That is the time of the 3rd arrival. The gap is the difference to the 2nd arrival.') },
          { value: 0.1, message: L(T`Das ist \(T_2\), zwischen der 1. und der 2. Ankunft.`, T`That is \(T_2\), between the 1st and the 2nd arrival.`) }
        ],
        explain: L(T`<p>\(T_3 = 1{,}3 - 0{,}5 = 0{,}8\) Minuten. Ebenso \(T_4 = 2{,}0 - 1{,}3 = 0{,}7\).</p>`,
          T`<p>\(T_3 = 1.3 - 0.5 = 0.8\) minutes. Likewise \(T_4 = 2.0 - 1.3 = 0.7\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Umgekehrt bekommst du aus den Abständen die Ankunftszeiten: Die \(n\)-te Ankunft passiert zur Zeit \(S_n = T_1 + T_2 + \dots + T_n\). Die Abstände sind \(T_1 = 0{,}3\), \(T_2 = 0{,}5\), \(T_3 = 0{,}2\) Minuten. Wann passiert die dritte Ankunft, \(S_3\)?</p>`,
          T`<p>Conversely, the gaps give you the arrival times: the \(n\)-th arrival happens at time \(S_n = T_1 + T_2 + \dots + T_n\). The gaps are \(T_1 = 0.3\), \(T_2 = 0.5\), \(T_3 = 0.2\) minutes. When does the third arrival happen, \(S_3\)?</p>`),
        answer: 1,
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 0.2, message: L(T`Das ist nur der dritte Abstand. \(S_3\) addiert alle Abstände bis zur 3. Ankunft.`, T`That is only the third gap. \(S_3\) adds up all gaps up to the 3rd arrival.`) },
          { value: 1 / 3, message: L('Das ist der mittlere Abstand. Die Abstände werden addiert, nicht gemittelt.', 'That is the mean gap. The gaps are added, not averaged.') }
        ],
        explain: L(T`<p>\(S_3 = 0{,}3 + 0{,}5 + 0{,}2 = 1{,}0\) Minuten.</p>`, T`<p>\(S_3 = 0.3 + 0.5 + 0.2 = 1.0\) minutes.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Poisson-Prozess mit Rate \(\lambda\): Die erste Ankunft ist gerade passiert, zur Zeit \(S_1\). Wie ist der nächste Abstand \(T_2\) verteilt?</p>`,
          T`<p>A Poisson process with rate \(\lambda\): the first arrival has just happened, at time \(S_1\). How is the next gap \(T_2\) distributed?</p>`),
        options: [
          { value: 'fresh', label: L(T`Wie \(T_1\): \(\mathrm{Exp}(\lambda)\) – ab \(S_1\) beginnt alles von vorn`, T`Like \(T_1\): \(\mathrm{Exp}(\lambda)\) – from \(S_1\) on, everything starts afresh`) },
          { value: 'short', label: L('Kürzer – Ankünfte kommen gern in Klumpen', 'Shorter – arrivals like to come in clumps'), why: L('Die Klumpen entstehen durch Zufall, nicht weil eine Ankunft die nächste anlockt. Im Poisson-Modell weiß die Zukunft nichts von der Vergangenheit.', 'The clumps arise by chance, not because one arrival attracts the next. In the Poisson model the future knows nothing of the past.') },
          { value: 'long', label: L('Länger – nach einer Ankunft ist erst einmal Pause', 'Longer – after an arrival there is a pause first'), why: L(T`Ein Poisson-Prozess kennt keine Pause: Direkt nach einer Ankunft ist die Rate wieder \(\lambda\).`, T`A Poisson process has no pause: right after an arrival the rate is \(\lambda\) again.`) }
        ],
        answer: 'fresh',
        scaffold: {
          body: L(T`<p>Hängt die Zahl der Ankünfte im Zeitfenster direkt nach \(S_1\) davon ab, was vor \(S_1\) passiert ist?</p>`, T`<p>Does the number of arrivals in the window right after \(S_1\) depend on what happened before \(S_1\)?</p>`),
          options: [
            { value: 'no', label: L('Nein – Zuwächse in disjunkten Fenstern sind unabhängig', 'No – increments in disjoint windows are independent') },
            { value: 'yes', label: L('Ja – die letzte Ankunft wirkt nach', 'Yes – the last arrival has an after-effect'), why: L('Nicht im Poisson-Modell: Disjunkte Zeitfenster sind unabhängig (Level 1).', 'Not in the Poisson model: disjoint time windows are independent (level 1).') }
          ],
          answer: 'no',
          explain: L('Genau: unabhängige und stationäre Zuwächse aus Level 1.', 'Exactly: independent and stationary increments from level 1.')
        },
        explain: L(T`<p>Nach jeder Ankunft beginnt der Prozess von vorn. Deshalb sind alle Abstände \(T_1, T_2, T_3, \dots\) <strong>unabhängig</strong> und jeder ist \(\mathrm{Exp}(\lambda)\)-verteilt. Umgekehrt gilt auch: Unabhängige \(\mathrm{Exp}(\lambda)\)-Abstände hintereinandergelegt ergeben einen Poisson-Prozess.</p>`,
          T`<p>After each arrival the process starts afresh. That is why all gaps \(T_1, T_2, T_3, \dots\) are <strong>independent</strong> and each one follows \(\mathrm{Exp}(\lambda)\). The converse also holds: independent \(\mathrm{Exp}(\lambda)\) gaps laid end to end produce a Poisson process.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Bau dir einen Pfad: Jeder Klick zieht einen neuen Abstand aus \(\mathrm{Exp}(2)\) und hängt ihn an. Die Treppe zeigt \(N(t)\), die farbigen Stufen sind die Abstände. Ziehe mindestens 8 Abstände.</p>`,
          T`<p>Build a path: each click draws a new gap from \(\mathrm{Exp}(2)\) and appends it. The staircase shows \(N(t)\); the coloured steps are the gaps. Draw at least 8 gaps.</p>`),
        widget: pathBuilder,
        explain: L('Jeder Abstand ist eine waagerechte Stufe, jede Ankunft ein Sprung um eins.', 'Each gap is a horizontal step, each arrival a jump by one.')
      },
      {
        type: 'choice',
        body: L(T`<p>In deinem Pfad liegt die Treppe zwischen der 2. und der 3. Ankunft auf Höhe \(N(t) = 2\). Wie lang ist diese waagerechte Stufe?</p>`,
          T`<p>In your path, between the 2nd and the 3rd arrival the staircase sits at height \(N(t) = 2\). How long is this horizontal step?</p>`),
        options: [
          { value: 'T2', label: T`\(T_2\)`, why: L(T`\(T_2\) liegt zwischen der 1. und der 2. Ankunft – auf Höhe 1.`, T`\(T_2\) lies between the 1st and the 2nd arrival – at height 1.`) },
          { value: 'T3', label: T`\(T_3\)` },
          { value: 'S3', label: T`\(S_3\)`, why: L(T`\(S_3\) ist der Zeitpunkt der 3. Ankunft, gemessen ab 0 – keine Stufenlänge.`, T`\(S_3\) is the time of the 3rd arrival, measured from 0 – not the length of a step.`) }
        ],
        answer: 'T3',
        layout: 'grid',
        explain: L(T`<p>Auf Höhe \(k\) wartet der Prozess auf die \((k+1)\)-te Ankunft. Diese Stufe ist \(T_{k+1}\) lang.</p>`,
          T`<p>At height \(k\) the process waits for the \((k+1)\)-th arrival. This step is \(T_{k+1}\) long.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt ein Test ohne Exponentialverteilung im Code: Die App teilt die Zeit in winzige Abschnitte von 0,06 Sekunden. In jedem kommt mit Wahrscheinlichkeit 0,002 eine Order, unabhängig von allen anderen – das Münzwurf-Bild aus Level 1. Gemessen werden die Abstände. Miss mindestens 2000.</p>',
          '<p>Now a test without the exponential distribution in the code: the app splits time into tiny slots of 0.06 seconds. In each one an order arrives with probability 0.002, independently of all the others – the coin-toss picture from level 1. The gaps are measured. Measure at least 2000.</p>'),
        widget: slotGapSim,
        explain: L(T`<p>Die Balken (auf Fläche 1 skaliert) liegen auf der Kurve \(2e^{-2t}\) – der Dichte von \(\mathrm{Exp}(2)\).</p>`,
          T`<p>The bars (scaled to area 1) lie on the curve \(2e^{-2t}\) – the density of \(\mathrm{Exp}(2)\).</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L('Die Zeit ist in Abschnitte von 0,06 Sekunden geteilt; in jedem kommt unabhängig mit Wahrscheinlichkeit 0,002 eine Order, im Mittel also 2 pro Minute; gemessen wurden die Abstände zwischen den Orders.',
          'Time is split into slots of 0.06 seconds; in each one an order arrives independently with probability 0.002, so 2 per minute on average; the gaps between the orders were measured.'),
        body: L('<p>Welche Abstände kamen in deiner Messung am häufigsten vor?</p>', '<p>Which gaps were the most frequent in your measurement?</p>'),
        options: [
          { value: 'short', label: L('Die ganz kurzen, nahe 0', 'The very short ones, near 0') },
          { value: 'mean', label: L('Die um den Mittelwert von 30 Sekunden', 'Those around the mean of 30 seconds'), why: L('Schau auf die Balken: Der höchste steht ganz links, nicht bei 0,5 Minuten.', 'Look at the bars: the tallest one is at the far left, not at 0.5 minutes.') },
          { value: 'flat', label: L('Alle Längen etwa gleich oft', 'All lengths about equally often'), why: L('Die Balken fallen von links nach rechts deutlich ab.', 'The bars fall clearly from left to right.') }
        ],
        answer: 'short',
        explain: L(T`<p>Die Dichte \(\lambda e^{-\lambda t}\) ist bei 0 am größten. Viele kurze Abstände erzeugen die Klumpen, wenige lange die Lücken – genau das Bild von Zeile B am Anfang.</p>`,
          T`<p>The density \(\lambda e^{-\lambda t}\) is largest at 0. Many short gaps create the clumps, a few long ones the holes – exactly the picture of row B at the start.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Weil die Abstände unabhängig sind, darfst du multiplizieren. Bei \(\lambda = 2\) pro Minute: Wie wahrscheinlich sind die <strong>nächsten zwei</strong> Abstände beide länger als 20 Sekunden?</p>`,
          T`<p>Because the gaps are independent, you may multiply. At \(\lambda = 2\) per minute: how likely is it that the <strong>next two</strong> gaps are both longer than 20 seconds?</p>`),
        answer: P_TWO_GAPS,
        answerText: L('e^(−2/3) · e^(−2/3) ≈ 0,264', 'e^(−2/3) · e^(−2/3) ≈ 0.264'),
        mistakes: [
          { value: ex(-2 / 3), message: L('Das gilt für einen Abstand. Beide müssen länger sein – multipliziere.', 'That holds for one gap. Both must be longer – multiply.') },
          { value: 1 - P_TWO_GAPS, message: L('Das ist das Gegenereignis: Mindestens einer der beiden ist kürzer.', 'That is the complement: at least one of the two is shorter.') }
        ],
        scaffold: {
          body: L(T`<p>Wie wahrscheinlich ist <strong>ein</strong> Abstand länger als 20 Sekunden, also \(t = \tfrac13\) Minute?</p>`, T`<p>How likely is <strong>one</strong> gap longer than 20 seconds, i.e. \(t = \tfrac13\) minute?</p>`),
          options: [{ value: 'a', label: T`\(e^{-2/3}\)` }, { value: 'b', label: T`\(e^{-1/3}\)` }, { value: 'c', label: T`\(e^{-40}\)` }],
          answer: 'a',
          explain: T`\(\lambda t = 2 \cdot \tfrac13 = \tfrac23\).`
        },
        explain: L(T`<p>\(e^{-2/3} \cdot e^{-2/3} = e^{-4/3} \approx ${tex(P_TWO_GAPS, 3)}\).</p>`, T`<p>\(e^{-2/3} \cdot e^{-2/3} = e^{-4/3} \approx ${tex(P_TWO_GAPS, 3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Du willst einen Poisson-Prozess mit \(\lambda = 2\) pro Minute am Computer simulieren. Welches Rezept ist richtig?</p>`,
          T`<p>You want to simulate a Poisson process with \(\lambda = 2\) per minute on a computer. Which recipe is right?</p>`),
        options: [
          { value: 'exp', label: L(T`Unabhängige Abstände aus \(\mathrm{Exp}(2)\) ziehen und aufaddieren`, T`Draw independent gaps from \(\mathrm{Exp}(2)\) and add them up`) },
          { value: 'grid', label: L('Alle 30 Sekunden eine Ankunft setzen', 'Place an arrival every 30 seconds'), why: L('Das ist ein starrer Takt – die Rate stimmt, aber der Zufall fehlt.', 'That is a rigid beat – the rate is right, but the randomness is missing.') },
          { value: 'unif', label: L('Abstände gleichverteilt zwischen 0 und 1 Minute ziehen', 'Draw gaps uniformly between 0 and 1 minute'), why: L('Der Mittelwert von 30 s stimmt, die Form aber nicht: Kurze Abstände müssen häufiger sein als lange.', 'The mean of 30 s is right, but not the shape: short gaps must be more common than long ones.') }
        ],
        answer: 'exp',
        explain: L(T`<p>Genau so arbeitet der Simulator dieser App. Achtung in Python: NumPy erwartet <code>rng.exponential(scale=1/lam)</code>, also den Mittelwert \(1/\lambda\) – nicht die Rate.</p>`,
          T`<p>That is exactly how the simulator in this app works. Careful in Python: NumPy expects <code>rng.exponential(scale=1/lam)</code>, i.e. the mean \(1/\lambda\) – not the rate.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Deine Quote wird mit \(\lambda = 3\) Fills pro Minute ausgeführt. Wie wahrscheinlich vergehen zwischen dem 4. und dem 5. Fill <strong>mehr als 10 Sekunden</strong>?</p>`,
          T`<p>Your quote is filled at \(\lambda = 3\) fills per minute. How likely is it that <strong>more than 10 seconds</strong> pass between the 4th and the 5th fill?</p>`),
        answer: P_GAP_10S,
        answerText: L('e^(−0,5) ≈ 0,607', 'e^(−0.5) ≈ 0.607'),
        mistakes: [
          { value: 1 - P_GAP_10S, message: L('Das ist die Wahrscheinlichkeit für höchstens 10 Sekunden.', 'That is the probability of at most 10 seconds.') }
        ],
        explain: L(T`<p>Jeder Abstand ist \(\mathrm{Exp}(3)\) – egal, der wievielte. 10 Sekunden sind \(\tfrac16\) Minute: \(e^{-3/6} = e^{-0{,}5} \approx ${tex(P_GAP_10S, 3)}\).</p>`,
          T`<p>Every gap is \(\mathrm{Exp}(3)\) – no matter which one. 10 seconds are \(\tfrac16\) minute: \(e^{-3/6} = e^{-0.5} \approx ${tex(P_GAP_10S, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Abstände sind \(T_1 = 0{,}7\), \(T_2 = 0{,}1\), \(T_3 = 1{,}1\), \(T_4 = 0{,}4\) Minuten. Wie viele Ankünfte gab es bis zur Zeit \(t = 2\), wie groß ist also \(N(2)\)?</p>`,
          T`<p>The gaps are \(T_1 = 0.7\), \(T_2 = 0.1\), \(T_3 = 1.1\), \(T_4 = 0.4\) minutes. How many arrivals were there by time \(t = 2\) – that is, what is \(N(2)\)?</p>`),
        answer: 3,
        tol: { abs: 0.01, rel: 0 },
        percentHint: false,
        mistakes: [
          { value: 4, message: L(T`\(S_4 = 2{,}3\) liegt schon nach \(t = 2\).`, T`\(S_4 = 2.3\) already lies after \(t = 2\).`) },
          { value: 2, message: L(T`\(S_3 = 1{,}9\) liegt noch vor \(t = 2\) – zähle sie mit.`, T`\(S_3 = 1.9\) still lies before \(t = 2\) – count it.`) }
        ],
        explain: L(T`<p>Ankunftszeiten: \(S_1 = 0{,}7\), \(S_2 = 0{,}8\), \(S_3 = 1{,}9\), \(S_4 = 2{,}3\). Bis \(t = 2\) sind es drei: \(N(2) = 3\).</p>`,
          T`<p>Arrival times: \(S_1 = 0.7\), \(S_2 = 0.8\), \(S_3 = 1.9\), \(S_4 = 2.3\). By \(t = 2\) there are three: \(N(2) = 3\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3: Gedächtnislosigkeit ----------

  const MEM_RATE = 0.5;
  const P_FIRST_MINUTE = 1 - ex(-MEM_RATE);
  const STILL_5 = Math.round(10000 * ex(-MEM_RATE * 5));
  const STILL_6 = Math.round(10000 * ex(-MEM_RATE * 6));
  const P_STAY = ex(-MEM_RATE);
  const P_NEXT3 = 1 - ex(-0.2 * 3);

  SL.registerCardLesson({
    id: 'sp2-gedaechtnislos',
    area: AREA,
    level: 2,
    order: 3,
    title: L('Gedächtnislosigkeit', 'Memorylessness'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Deine Quote bekommt Fills im Mittel alle 2 Minuten (Poisson, \(\lambda = 0{,}5\) pro Minute). Seit <strong>5 Minuten</strong> kam kein Fill. Ein Kollege sagt: „Jetzt ist einer überfällig.“ Wie wahrscheinlich ist ein Fill in der <strong>nächsten Minute</strong> – verglichen mit der allerersten Minute?</p>`,
          T`<p>Your quote gets fills every 2 minutes on average (Poisson, \(\lambda = 0.5\) per minute). There has been no fill for <strong>5 minutes</strong>. A colleague says: “One is overdue by now.” How likely is a fill in the <strong>next minute</strong> – compared with the very first minute?</p>`),
        options: [
          { value: 'higher', label: L('Höher – er ist überfällig', 'Higher – it is overdue'), why: L('Die häufigste Intuition. Gleich prüfst du sie nach.', 'The most common intuition. You’ll check it shortly.') },
          { value: 'same', label: L('Genauso hoch wie am Anfang', 'Just as high as at the start'), why: L('Ein mutiger Tipp – gleich siehst du, ob er stimmt.', 'A bold guess – you’ll soon see whether it holds.') },
          { value: 'lower', label: L('Niedriger – die Quote ist wohl unattraktiv', 'Lower – the quote is probably unattractive'), why: L('In echten Märkten ein ernstzunehmender Gedanke. Im Poisson-Modell gibt es diesen Effekt aber nicht – gleich mehr.', 'In real markets a serious thought. But the Poisson model has no such effect – more on that shortly.') }
        ],
        explain: L('<p>Wir rechnen es in kleinen Schritten aus.</p>', '<p>We’ll work it out in small steps.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Erinnerung an Level 1: Ein Poisson-Prozess verhält sich wie ein Münzwurf in jedem winzigen Zeitabschnitt – mit winziger Erfolgswahrscheinlichkeit und unabhängig von allen anderen Abschnitten. In den letzten 300 Abschnitten kam kein Fill. Wie wahrscheinlich ist ein Fill im nächsten Abschnitt?</p>',
          '<p>A reminder from level 1: a Poisson process behaves like a coin toss in every tiny time slot – with a tiny chance of success and independently of all other slots. In the last 300 slots there was no fill. How likely is a fill in the next slot?</p>'),
        options: [
          { value: 'same', label: L('Genauso wahrscheinlich wie in jedem anderen Abschnitt', 'Just as likely as in any other slot') },
          { value: 'higher', label: L('Wahrscheinlicher – nach so vielen Nieten', 'More likely – after so many misses'), why: L('Das ist der Spielerfehlschluss aus Wahrscheinlichkeit 1: Unabhängige Würfe holen nichts nach.', 'That is the gambler’s fallacy from Probability 1: independent tosses don’t catch up.') },
          { value: 'lower', label: L('Unwahrscheinlicher – es läuft gerade schlecht', 'Less likely – things are going badly right now'), why: L('Bei unabhängigen Abschnitten setzt sich keine Pechsträhne fort.', 'With independent slots, no losing streak carries on.') }
        ],
        answer: 'same',
        explain: L(T`<p>Jeder Abschnitt ist ein neuer, unabhängiger Münzwurf: Die Vergangenheit ändert nichts an der Zukunft. Jetzt prüfst du dasselbe mit der Wartezeit \(T\) bis zum Fill.</p>`,
          T`<p>Every slot is a new, independent coin toss: the past changes nothing about the future. Now you check the same with the waiting time \(T\) until the fill.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zuerst die allererste Minute: Die Wartezeit \(T\) bis zum ersten Fill ist \(\mathrm{Exp}(0{,}5)\)-verteilt. Wie wahrscheinlich kommt in der ersten Minute ein Fill, also \(P(T \le 1)\)?</p>`,
          T`<p>First the very first minute: the waiting time \(T\) until the first fill follows \(\mathrm{Exp}(0.5)\). How likely is a fill in the first minute, i.e. \(P(T \le 1)\)?</p>`),
        answer: P_FIRST_MINUTE,
        answerText: L('1 − e^(−0,5) ≈ 0,393', '1 − e^(−0.5) ≈ 0.393'),
        mistakes: [
          { value: P_STAY, message: L(T`Das ist \(P(T > 1)\): kein Fill in der ersten Minute.`, T`That is \(P(T > 1)\): no fill in the first minute.`) },
          { value: 0.5, message: L(T`\(\lambda t = 0{,}5\) ist die erwartete Anzahl Fills pro Minute, keine Wahrscheinlichkeit.`, T`\(\lambda t = 0.5\) is the expected number of fills per minute, not a probability.`) }
        ],
        explain: L(T`<p>\(P(T \le 1) = 1 - e^{-0{,}5} \approx ${tex(P_FIRST_MINUTE, 3)}\).</p>`, T`<p>\(P(T \le 1) = 1 - e^{-0.5} \approx ${tex(P_FIRST_MINUTE, 3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Stell dir 10 000 solche Quotes vor. Nach 5 Minuten warten noch \(10\,000 \cdot e^{-2{,}5} \approx ${STILL_5}\) auf ihren ersten Fill, nach 6 Minuten noch \(10\,000 \cdot e^{-3} \approx ${STILL_6}\). Welcher Anteil der ${STILL_5} wartet auch nach 6 Minuten noch?</p>`,
          T`<p>Imagine 10,000 such quotes. After 5 minutes, \(10\,000 \cdot e^{-2.5} \approx ${STILL_5}\) are still waiting for their first fill; after 6 minutes, \(10\,000 \cdot e^{-3} \approx ${STILL_6}\). What share of the ${STILL_5} is still waiting after 6 minutes?</p>`),
        answer: P_STAY,
        answerText: L(STILL_6 + '/' + STILL_5 + ' ≈ 0,607', STILL_6 + '/' + STILL_5 + ' ≈ 0.607'),
        mistakes: [
          { value: ex(-3), message: L('Das ist der Anteil an allen 10 000 Quotes. Gefragt ist der Anteil unter denen, die schon 5 Minuten warten.', 'That is the share of all 10,000 quotes. The question asks for the share among those that have already waited 5 minutes.') },
          { value: P_FIRST_MINUTE, message: L('Das ist der Anteil, der in Minute 6 einen Fill bekommt. Gefragt ist, wer weiter wartet.', 'That is the share that gets a fill in minute 6. The question asks who keeps waiting.') }
        ],
        scaffold: {
          body: L(T`<p>Der Anteil ist \(\frac{${STILL_6}}{${STILL_5}} \approx \frac{e^{-3}}{e^{-2{,}5}}\). Welche Potenz ist das?</p>`, T`<p>The share is \(\frac{${STILL_6}}{${STILL_5}} \approx \frac{e^{-3}}{e^{-2.5}}\). Which power is that?</p>`),
          options: [
            { value: 'a', label: L(T`\(e^{-0{,}5}\)`, T`\(e^{-0.5}\)`) },
            { value: 'b', label: L(T`\(e^{-5{,}5}\)`, T`\(e^{-5.5}\)`) },
            { value: 'c', label: L(T`\(e^{1{,}2}\)`, T`\(e^{1.2}\)`) }
          ],
          answer: 'a',
          explain: L(T`\(e^{-3}/e^{-2{,}5} = e^{-3 + 2{,}5} = e^{-0{,}5}\).`, T`\(e^{-3}/e^{-2.5} = e^{-3 + 2.5} = e^{-0.5}\).`)
        },
        explain: L(T`<p>\(\frac{${STILL_6}}{${STILL_5}} \approx e^{-3}/e^{-2{,}5} = e^{-0{,}5} \approx ${tex(P_STAY, 3)}\). Also bekommen \(1 - ${tex(P_STAY, 3)} \approx ${tex(P_FIRST_MINUTE, 3)}\) von ihnen in Minute 6 ihren Fill – genau so viel wie in der ersten Minute!</p>`,
          T`<p>\(\frac{${STILL_6}}{${STILL_5}} \approx e^{-3}/e^{-2.5} = e^{-0.5} \approx ${tex(P_STAY, 3)}\). So \(1 - ${tex(P_STAY, 3)} \approx ${tex(P_FIRST_MINUTE, 3)}\) of them get their fill in minute 6 – exactly as many as in the first minute!</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Prüfe es allgemein: Simuliere 10 000 Wartezeiten \(T\) mit \(\lambda = 0{,}5\). Links siehst du alle, rechts nur die Fälle mit \(T > s\) – und davon die <strong>Restwartezeit</strong> \(T - s\). Verschiebe danach den Regler \(s\).</p>`,
          T`<p>Check it in general: simulate 10,000 waiting times \(T\) with \(\lambda = 0.5\). On the left you see all of them, on the right only the cases with \(T > s\) – and of those the <strong>remaining wait</strong> \(T - s\). Then move the slider \(s\).</p>`),
        widget: memorySim,
        explain: L('Vergleiche die grünen Balken rechts mit den blauen links – für verschiedene Werte von s.', 'Compare the green bars on the right with the blue ones on the left – for different values of s.')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`10 000 simulierte Wartezeiten \(T\) bis zum Fill, \(\mathrm{Exp}(0{,}5)\)-verteilt; die Restwartezeit \(T - s\) zählt nur die Fälle mit \(T > s\), also wenn schon \(s\) Minuten ohne Fill vergangen sind.`,
          T`10,000 simulated waiting times \(T\) until the fill, following \(\mathrm{Exp}(0.5)\); the remaining wait \(T - s\) counts only the cases with \(T > s\), i.e. when \(s\) minutes have already passed without a fill.`),
        body: L(T`<p>Wie sieht die Verteilung der Restwartezeit \(T - s\) im Vergleich zu allen Wartezeiten aus?</p>`,
          T`<p>How does the distribution of the remaining wait \(T - s\) compare with that of all waiting times?</p>`),
        options: [
          { value: 'same', label: L('Gleich – sie folgt derselben Exponentialkurve', 'The same – it follows the same exponential curve') },
          { value: 'shorter', label: L('Nach links gerückt: Der Rest ist kürzer', 'Shifted to the left: the rest is shorter'), why: L('Dann wäre ein Fill „überfällig“. Die grünen Balken folgen aber derselben Kurve wie die blauen.', 'Then a fill would be “overdue”. But the green bars follow the same curve as the blue ones.') },
          { value: 'longer', label: L('Flacher: Der Rest ist länger', 'Flatter: the rest is longer'), why: L('Rechts bleiben nur weniger Fälle übrig – die Form der Balken ist aber dieselbe.', 'Fewer cases remain on the right – but the shape of the bars is the same.') }
        ],
        answer: 'same',
        explain: L(T`<p>Wer schon \(s\) Minuten gewartet hat, steht genauso da wie jemand, der gerade anfängt. Diese Eigenschaft heißt <strong>Gedächtnislosigkeit</strong>.</p>`,
          T`<p>Someone who has already waited \(s\) minutes is in exactly the same position as someone who is just starting. This property is called <strong>memorylessness</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Welche Gleichung drückt die Gedächtnislosigkeit aus? (\(s\): schon gewartet, \(u\): weitere Zeit)</p>`,
          T`<p>Which equation expresses memorylessness? (\(s\): already waited, \(u\): further time)</p>`),
        options: [
          { value: 'a', label: T`\(P(T > s + u \mid T > s) = P(T > u)\)` },
          { value: 'b', label: T`\(P(T > s + u \mid T > s) = P(T > s + u)\)`, why: L(T`Rechts fehlt die Bedingung: Das wäre die Chance, von Anfang an \(s + u\) zu warten.`, T`The condition is missing on the right: that would be the chance of waiting \(s + u\) from the very start.`) },
          { value: 'c', label: T`\(P(T > s + u) = P(T > s) + P(T > u)\)`, why: L(T`Hier wird nicht addiert, sondern multipliziert: \(e^{-\lambda(s+u)} = e^{-\lambda s}\, e^{-\lambda u}\).`, T`Nothing is added here – it is multiplied: \(e^{-\lambda(s+u)} = e^{-\lambda s}\, e^{-\lambda u}\).`) }
        ],
        answer: 'a',
        explain: L(T`<p>\[\begin{aligned} P(T > s + u \mid T > s) &= \frac{e^{-\lambda (s+u)}}{e^{-\lambda s}} \\ &= e^{-\lambda u} = P(T > u). \end{aligned}\] Die schon gewartete Zeit \(s\) kürzt sich heraus.</p>`,
          T`<p>\[\begin{aligned} P(T > s + u \mid T > s) &= \frac{e^{-\lambda (s+u)}}{e^{-\lambda s}} \\ &= e^{-\lambda u} = P(T > u). \end{aligned}\] The time \(s\) already waited cancels out.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Du wartest schon 5 Minuten auf einen Fill (\(\lambda = 0{,}5\) pro Minute). Wie lange wartest du ab jetzt im Mittel noch?</p>`,
          T`<p>You have already waited 5 minutes for a fill (\(\lambda = 0.5\) per minute). How long do you still wait on average from now on?</p>`),
        answer: 1 / MEM_RATE,
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('„Überfällig“ heißt nicht „sofort“: Im Poisson-Modell holt die Wartezeit nichts nach.', '“Overdue” does not mean “immediately”: in the Poisson model the wait does not catch up.') },
          { value: -3, message: L('Wartezeiten sind nie negativ. Die schon gewarteten 5 Minuten werden nicht abgezogen.', 'Waiting times are never negative. The 5 minutes already waited are not subtracted.') },
          { value: 7, message: L('7 Minuten ist die mittlere Gesamtwartezeit ab dem Start (5 + 2). Gefragt ist die Zeit ab jetzt.', '7 minutes is the mean total wait counted from the start (5 + 2). The question asks for the time from now.') }
        ],
        scaffold: {
          body: L('<p>Wie ist die Restwartezeit ab jetzt verteilt?</p>', '<p>How is the remaining wait from now on distributed?</p>'),
          options: [
            { value: 'exp', label: L(T`\(\mathrm{Exp}(0{,}5)\) – wie am Anfang`, T`\(\mathrm{Exp}(0.5)\) – as at the start`) },
            { value: 'less', label: L(T`\(\mathrm{Exp}(0{,}5)\), aber um 5 Minuten verkürzt`, T`\(\mathrm{Exp}(0.5)\), but shortened by 5 minutes`), why: L('Dann wäre die Gedächtnislosigkeit verletzt.', 'Then memorylessness would be violated.') },
            { value: 'zero', label: L('Gar nicht – der Fill ist überfällig', 'Not at all – the fill is overdue'), why: L('Das ist der Spielerfehlschluss.', 'That is the gambler’s fallacy.') }
          ],
          answer: 'exp',
          explain: L('Genau – gedächtnislos.', 'Exactly – memoryless.')
        },
        explain: L(T`<p>Die Restwartezeit ist wieder \(\mathrm{Exp}(0{,}5)\), im Mittel \(1/\lambda = 2\) Minuten – genau wie ganz am Anfang.</p>`,
          T`<p>The remaining wait is again \(\mathrm{Exp}(0.5)\), on average \(1/\lambda = 2\) minutes – just as at the very start.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zum Vergleich ein Bus, der <strong>exakt alle 10 Minuten</strong> fährt. Du stehst schon 8 Minuten an der Haltestelle. Was gilt?</p>',
          '<p>For comparison, a bus that runs <strong>exactly every 10 minutes</strong>. You have already been at the stop for 8 minutes. What holds?</p>'),
        options: [
          { value: 'soon', label: L('Er kommt spätestens in 2 Minuten', 'It comes within 2 minutes at the latest') },
          { value: 'fresh', label: L('Im Mittel wartest du noch 5 Minuten – wie am Anfang', 'On average you still wait 5 minutes – as at the start'), why: L('Beim Takt ist die Wartezeit nicht gedächtnislos: Nach 8 Minuten bleiben höchstens 2.', 'With a fixed timetable the wait is not memoryless: after 8 minutes at most 2 remain.') },
          { value: 'ten', label: L('Du wartest noch volle 10 Minuten', 'You still wait a full 10 minutes'), why: L('Dann wäre der Bus gerade erst abgefahren – aber du stehst schon 8 Minuten da, und er war nicht da.', 'Then the bus would have just left – but you have been there for 8 minutes and it hasn’t come.') }
        ],
        answer: 'soon',
        explain: L('<p>Beim Bus „erinnert“ sich die Wartezeit: Je länger du wartest, desto näher ist er. Die Exponentialverteilung hat kein Gedächtnis – sie ist sogar die einzige stetige Verteilung mit dieser Eigenschaft.</p>',
          '<p>With the bus, the wait “remembers”: the longer you wait, the closer it is. The exponential distribution has no memory – it is in fact the only continuous distribution with this property.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Realitätscheck: Deine Limit-Order steht in einer Warteschlange. Gefüllt wird sie erst, wenn die Orders vor dir ausgeführt oder storniert sind. Nach 5 Minuten ohne Fill sind viele davon weg. Ist ein Fill in der nächsten Minute jetzt …</p>',
          '<p>Reality check: your limit order sits in a queue. It is only filled once the orders ahead of you have been executed or cancelled. After 5 minutes without a fill, many of them are gone. Is a fill in the next minute now …</p>'),
        options: [
          { value: 'more', label: L('wahrscheinlicher – du bist in der Schlange nach vorn gerückt', 'more likely – you have moved up the queue') },
          { value: 'same', label: L('genauso wahrscheinlich – Fills sind gedächtnislos', 'just as likely – fills are memoryless'), why: L('Das gilt im Poisson-Modell. Hier trägt die verstrichene Zeit aber Information: deine Position in der Schlange.', 'That holds in the Poisson model. Here, though, the elapsed time carries information: your position in the queue.') },
          { value: 'less', label: L('unwahrscheinlicher – die lange Wartezeit ist ein schlechtes Zeichen', 'less likely – the long wait is a bad sign'), why: L('Möglich, wenn sich der Markt von deinem Preis wegbewegt hat. In diesem Szenario rückst du aber nach vorn.', 'Possible if the market has moved away from your price. In this scenario, though, you are moving up.') }
        ],
        answer: 'more',
        explain: L('<p>Gedächtnislosigkeit ist eine Modellannahme, kein Naturgesetz. Queue-Modelle im Market Making verfolgen deshalb die Position in der Schlange. Das Poisson-Modell bleibt der Referenzpunkt, an dem man solche Effekte misst.</p>',
          '<p>Memorylessness is a model assumption, not a law of nature. Queue models in market making therefore track the position in the queue. The Poisson model remains the reference point against which such effects are measured.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Orders kommen als Poisson-Prozess mit \(\lambda = 0{,}2\) pro Minute. Seit 10 Minuten kam keine. Wie wahrscheinlich kommt in den <strong>nächsten 3 Minuten</strong> mindestens eine Order?</p>`,
          T`<p>Orders arrive as a Poisson process at \(\lambda = 0.2\) per minute. None has arrived for 10 minutes. How likely is it that at least one order arrives in the <strong>next 3 minutes</strong>?</p>`),
        answer: P_NEXT3,
        answerText: L('1 − e^(−0,6) ≈ 0,451', '1 − e^(−0.6) ≈ 0.451'),
        mistakes: [
          { value: 1 - ex(-0.2 * 13), message: L('Die 10 schon verstrichenen Minuten zählen im Poisson-Modell nicht mit.', 'The 10 minutes that have already passed do not count in the Poisson model.') },
          { value: 1 - P_NEXT3, message: L('Das ist die Wahrscheinlichkeit, dass auch die nächsten 3 Minuten leer bleiben.', 'That is the probability that the next 3 minutes stay empty too.') }
        ],
        explain: L(T`<p>Gedächtnislos: \(1 - e^{-0{,}2 \cdot 3} = 1 - e^{-0{,}6} \approx ${tex(P_NEXT3, 3)}\). Die 10 Minuten spielen keine Rolle.</p>`,
          T`<p>Memoryless: \(1 - e^{-0.2 \cdot 3} = 1 - e^{-0.6} \approx ${tex(P_NEXT3, 3)}\). The 10 minutes play no role.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Fills kommen mit \(\lambda = 4\) pro <strong>Stunde</strong>. Du wartest schon 30 Minuten. Wie viele Minuten wartest du ab jetzt im Mittel noch?</p>`,
          T`<p>Fills arrive at \(\lambda = 4\) per <strong>hour</strong>. You have already waited 30 minutes. How many minutes do you still wait on average from now on?</p>`),
        answer: 15,
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Kein Fill ist „fällig“ – die Restwartezeit ist wieder exponentialverteilt.', 'No fill is “due” – the remaining wait is exponential again.') },
          { value: 45, message: L('45 Minuten ist die mittlere Gesamtwartezeit ab dem Start. Gefragt ist die Zeit ab jetzt.', '45 minutes is the mean total wait from the start. The question asks for the time from now.') },
          { value: -15, message: L('Wartezeiten sind nie negativ – die 30 Minuten werden nicht abgezogen.', 'Waiting times are never negative – the 30 minutes are not subtracted.') },
          { value: 0.25, message: L('Das stimmt in Stunden – gefragt sind Minuten.', 'That is right in hours – the question asks for minutes.') }
        ],
        explain: L(T`<p>Die Restwartezeit ist wieder \(\mathrm{Exp}(4)\) pro Stunde: im Mittel \(\tfrac14\) Stunde \(= 15\) Minuten.</p>`,
          T`<p>The remaining wait is again \(\mathrm{Exp}(4)\) per hour: on average \(\tfrac14\) hour \(= 15\) minutes.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: Das Wartezeit-Paradoxon ----------

  const SHARE_LONG = 18 / 20;
  const BUS_WAIT = SHARE_LONG * 9 + (1 - SHARE_LONG) * 1;
  const SHUTTLE_WAIT = (1 * 1 + 5 * 5) / (2 * (1 + 5));

  SL.registerCardLesson({
    id: 'sp2-paradoxon',
    area: AREA,
    level: 2,
    order: 4,
    title: L('Das Wartezeit-Paradoxon', 'The inspection paradox'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Marktorders kommen als Poisson-Prozess mit 2 pro Minute – im Mittel alle 30 Sekunden eine. Du öffnest das Orderbuch zu einem <strong>zufälligen Zeitpunkt</strong>. Wie lange wartest du im Mittel auf die nächste Order?</p>',
          '<p>Market orders arrive as a Poisson process at 2 per minute – on average one every 30 seconds. You open the order book at a <strong>random moment</strong>. How long do you wait for the next order on average?</p>'),
        options: [
          { value: '15', label: L('Etwa 15 Sekunden – man landet im Mittel in der Mitte einer Lücke', 'About 15 seconds – on average you land in the middle of a gap'), why: L('Die häufigste Antwort. Sie wäre richtig, wenn alle Lücken gleich lang wären – das sind sie aber nicht.', 'The most common answer. It would be right if all gaps were equally long – but they aren’t.') },
          { value: '30', label: L('Etwa 30 Sekunden', 'About 30 seconds'), why: L('Merk dir deine Begründung – gleich prüfst du sie.', 'Remember your reasoning – you’ll test it shortly.') },
          { value: '60', label: L('Etwa 60 Sekunden', 'About 60 seconds'), why: L('Interessant – auch 60 Sekunden spielen gleich eine Rolle.', 'Interesting – 60 seconds will also play a role shortly.') }
        ],
        explain: L('<p>Wir nähern uns der Antwort in kleinen Schritten – erst mit Bussen nach Fahrplan.</p>', '<p>We’ll approach the answer in small steps – first with buses that run to a timetable.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Bus fährt <strong>exakt alle 10 Minuten</strong>. Du kommst zu einem zufälligen Zeitpunkt an die Haltestelle. Wie lange wartest du im Mittel?</p>',
          '<p>A bus runs <strong>exactly every 10 minutes</strong>. You arrive at the stop at a random moment. How long do you wait on average?</p>'),
        options: [
          { value: 5, label: L('5 Minuten', '5 minutes') },
          { value: 10, label: L('10 Minuten', '10 minutes'), why: L('So lange wartest du nur, wenn der Bus gerade weg ist. Im Mittel landest du in der Mitte der Lücke.', 'You only wait that long if the bus has just left. On average you land in the middle of the gap.') },
          { value: 0, label: L('fast gar nicht', 'hardly at all'), why: L('Das passiert nur, wenn du kurz vor dem Bus ankommst.', 'That only happens if you arrive just before the bus.') }
        ],
        answer: 5,
        layout: 'grid',
        explain: L('<p>Deine Wartezeit ist gleichverteilt zwischen 0 und 10 Minuten, im Mittel 5. Bei gleich langen Lücken stimmt „die halbe Lücke“.</p>',
          '<p>Your wait is uniform between 0 and 10 minutes, 5 on average. With gaps of equal length, “half a gap” is right.</p>')
      },
      {
        type: 'number',
        body: L('<p>Jetzt fährt der Bus abwechselnd nach 2 und nach 18 Minuten – im Mittel also immer noch alle 10 Minuten. Du kommst zu einem zufälligen Zeitpunkt. Wie wahrscheinlich landest du in einer <strong>langen</strong> Lücke?</p>',
          '<p>Now the bus alternates gaps of 2 and 18 minutes – still every 10 minutes on average. You arrive at a random moment. How likely is it that you land in a <strong>long</strong> gap?</p>'),
        widget: busPicture,
        answer: SHARE_LONG,
        answerText: L('18/20 = 0,9', '18/20 = 0.9'),
        hint: L('Schau auf eine Runde von 20 Minuten: Wie viele Minuten davon gehören zu einer langen Lücke?', 'Look at one cycle of 20 minutes: how many of those minutes belong to a long gap?'),
        mistakes: [{ value: 0.5, message: L('Die Hälfte der Lücken ist lang – aber sie bedecken viel mehr Zeit. Zähle Minuten, nicht Lücken.', 'Half of the gaps are long – but they cover much more time. Count minutes, not gaps.') }],
        explain: L(T`<p>Von je 20 Minuten gehören 18 zu einer langen Lücke: \(\tfrac{18}{20} = 0{,}9\).</p>`, T`<p>Of every 20 minutes, 18 belong to a long gap: \(\tfrac{18}{20} = 0.9\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Allgemein: Eine Lücke, die doppelt so lang ist wie eine andere, enthält deinen zufälligen Ankunftszeitpunkt …</p>',
          '<p>In general: a gap that is twice as long as another one contains your random arrival moment …</p>'),
        options: [
          { value: 'twice', label: L('doppelt so oft', 'twice as often') },
          { value: 'same', label: L('genauso oft – jede Lücke zählt einmal', 'just as often – each gap counts once'), why: L('Dein Zeitpunkt ist gleichmäßig über die Zeit verteilt, nicht über die Lücken. Lange Lücken bedecken mehr Zeit.', 'Your moment is spread evenly over time, not over the gaps. Long gaps cover more time.') },
          { value: 'half', label: L('halb so oft', 'half as often'), why: L('Umgekehrt: Je länger die Lücke, desto eher fällt dein Zeitpunkt hinein.', 'The other way round: the longer the gap, the more likely your moment falls into it.') }
        ],
        answer: 'twice',
        explain: L('<p>Zufällige Beobachter landen bevorzugt in langen Lücken. Diese Verzerrung heißt <strong>Längenverzerrung</strong>.</p>',
          '<p>Random observers tend to land in long gaps. This distortion is called <strong>length bias</strong>.</p>')
      },
      {
        type: 'number',
        given: L('Die beiden Lücken wechseln sich ab; zu einem zufälligen Zeitpunkt landest du mit Wahrscheinlichkeit ' + num(SHARE_LONG, 1) + ' in einer langen Lücke.',
          'The two gaps alternate; at a random moment you land in a long gap with probability ' + num(SHARE_LONG, 1) + '.'),
        body: L('<p>Zurück zum Bus mit Lücken von 2 und 18 Minuten. Wie lange wartest du im Mittel, wenn du zu einem zufälligen Zeitpunkt kommst?</p>',
          '<p>Back to the bus with gaps of 2 and 18 minutes. How long do you wait on average if you arrive at a random moment?</p>'),
        answer: BUS_WAIT,
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 5, message: L('Die halbe mittlere Lücke stimmt nur, wenn alle Lücken gleich lang sind. Meist landest du in einer langen.', 'Half the mean gap is only right if all gaps are equally long. Mostly you land in a long one.') },
          { value: 10, message: L('Das ist die mittlere Lücke, nicht deine Wartezeit.', 'That is the mean gap, not your wait.') },
          { value: 9, message: L('Das ist die Wartezeit in einer langen Lücke. In 10 % der Fälle landest du in einer kurzen und wartest im Mittel nur 1 Minute.', 'That is the wait in a long gap. In 10% of cases you land in a short one and wait only 1 minute on average.') }
        ],
        scaffold: {
          body: L('<p>Du landest in einer 18-Minuten-Lücke. Wie lange wartest du dann im Mittel?</p>', '<p>You land in an 18-minute gap. How long do you then wait on average?</p>'),
          options: [{ value: 9, label: '9 min' }, { value: 18, label: '18 min' }, { value: 10, label: '10 min' }],
          answer: 9,
          explain: L('Die halbe Lücke: 9 Minuten. In einer 2-Minuten-Lücke wäre es 1 Minute.', 'Half the gap: 9 minutes. In a 2-minute gap it would be 1 minute.')
        },
        explain: L(T`<p>\(0{,}9 \cdot 9 + 0{,}1 \cdot 1 = ${tex(BUS_WAIT, 2)}\) Minuten – viel mehr als die „halbe mittlere Lücke“ von 5 Minuten.</p>`,
          T`<p>\(0.9 \cdot 9 + 0.1 \cdot 1 = ${tex(BUS_WAIT, 2)}\) minutes – much more than “half the mean gap” of 5 minutes.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt der Poisson-Fall mit 2 Orders pro Minute. Die App simuliert einen langen Pfad und setzt Beobachter zu zufälligen Zeitpunkten darauf. Jeder misst seine Wartezeit bis zur nächsten Order und die Länge seiner Lücke. Setze mindestens 500 Beobachter.</p>',
          '<p>Now the Poisson case with 2 orders per minute. The app simulates a long path and places observers on it at random moments. Each one measures their wait until the next order and the length of their gap. Place at least 500 observers.</p>'),
        widget: observerSim,
        explain: L('Lies die Mittelwerte in der Tabelle ab.', 'Read off the averages in the table.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Orders als Poisson-Prozess mit 2 pro Minute; Beobachter zu zufälligen Zeitpunkten messen ihre Wartezeit bis zur nächsten Order und die Länge ihrer Lücke.',
          'Simulation: orders as a Poisson process at 2 per minute; observers at random moments measure their wait until the next order and the length of their gap.'),
        body: L('<p>Wie lange haben die Beobachter im Mittel auf die nächste Order gewartet?</p>', '<p>How long did the observers wait for the next order on average?</p>'),
        options: [
          { value: 15, label: L('etwa 15 s', 'about 15 s'), why: L('Schau noch einmal in die Tabelle: Die mittlere Wartezeit liegt deutlich höher.', 'Look at the table again: the mean wait is clearly higher.') },
          { value: 30, label: L('etwa 30 s', 'about 30 s') },
          { value: 60, label: L('etwa 60 s', 'about 60 s'), why: L('Etwa 60 s ist die Länge der Lücke, nicht die Wartezeit.', 'About 60 s is the length of the gap, not the wait.') }
        ],
        answer: 30,
        layout: 'grid',
        explain: L(T`<p>Etwa 30 Sekunden – also \(1/\lambda\), genauso viel wie die Wartezeit ab dem Start.</p>`, T`<p>About 30 seconds – that is \(1/\lambda\), just as much as the wait from the start.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Orders als Poisson-Prozess mit 2 pro Minute; Beobachter zu zufälligen Zeitpunkten; ihre Wartezeit bis zur nächsten Order war im Mittel etwa 30 s.',
          'Simulation: orders as a Poisson process at 2 per minute; observers at random moments; their wait until the next order was about 30 s on average.'),
        body: L('<p>Und wie lang war im Mittel die Lücke, in der ein Beobachter gelandet ist – verglichen mit der typischen Lücke von 30 Sekunden?</p>',
          '<p>And how long, on average, was the gap an observer landed in – compared with the typical gap of 30 seconds?</p>'),
        options: [
          { value: 30, label: L('auch etwa 30 s', 'also about 30 s'), why: L('Denk an die Busse: Beobachter landen bevorzugt in langen Lücken.', 'Think of the buses: observers tend to land in long gaps.') },
          { value: 60, label: L('etwa 60 s – doppelt so lang', 'about 60 s – twice as long') },
          { value: 45, label: L('etwa 45 s', 'about 45 s'), why: L('Schau noch einmal in die Tabelle.', 'Look at the table again.') }
        ],
        answer: 60,
        scaffold: {
          body: L('<p>Die Lücke eines Beobachters hat zwei Teile: die Zeit seit der letzten Order und die Wartezeit bis zur nächsten. Der zweite Teil war im Mittel etwa 30 s lang. Rückwärts geschaut sieht der erste Teil genauso aus. Wie lang ist er im Mittel?</p>',
            '<p>An observer’s gap has two parts: the time since the last order and the wait until the next one. The second part was about 30 s on average. Looking backwards, the first part behaves the same way. How long is it on average?</p>'),
          options: [{ value: 15, label: '15 s' }, { value: 30, label: '30 s' }, { value: 60, label: '60 s' }],
          answer: 30,
          explain: L('Ja: rückwärts wie vorwärts etwa 30 s.', 'Yes: backwards as forwards, about 30 s.')
        },
        explain: L(T`<p>Etwa 60 Sekunden \(= 2/\lambda\): rund 30 s zurück bis zur letzten Order plus rund 30 s vorwärts bis zur nächsten. Lange Lücken fangen die meisten Beobachter.</p>`,
          T`<p>About 60 seconds \(= 2/\lambda\): roughly 30 s back to the last order plus roughly 30 s forward to the next. Long gaps catch most observers.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Warum wartet ein zufälliger Beobachter im Mittel \(1/\lambda\) und nicht die halbe mittlere Lücke?</p>`,
          T`<p>Why does a random observer wait \(1/\lambda\) on average and not half the mean gap?</p>`),
        options: [
          { value: 'memory', label: L(T`Gedächtnislosigkeit: Ab jedem Zeitpunkt ist die Restwartezeit wieder \(\mathrm{Exp}(\lambda)\).`, T`Memorylessness: from any moment on, the remaining wait is again \(\mathrm{Exp}(\lambda)\).`) },
          { value: 'luck', label: L('Die Beobachter hatten Pech – mit mehr Beobachtern sinkt der Wert auf 15 s.', 'The observers were unlucky – with more observers the value drops to 15 s.'), why: L('Mit Hunderten Beobachtern ist der Mittelwert schon stabil – er wandert nicht zu 15 s.', 'With hundreds of observers the average is already stable – it does not drift to 15 s.') },
          { value: 'slow', label: L('Wer zuschaut, bremst den Prozess.', 'Watching slows the process down.'), why: L(T`Der Prozess weiß nicht, dass jemand zuschaut. Die Rate bleibt \(\lambda\).`, T`The process doesn’t know anyone is watching. The rate stays \(\lambda\).`) }
        ],
        answer: 'memory',
        explain: L(T`<p>Beide Sichten passen zusammen: Die getroffene Lücke ist im Mittel doppelt so lang (\(2/\lambda\)), und der Beobachter sitzt im Mittel in ihrer Mitte – das ergibt \(1/\lambda\). Das ist das <strong>Wartezeit-Paradoxon</strong> (englisch <em>inspection paradox</em>).</p>`,
          T`<p>Both views fit together: the gap that is hit is twice as long on average (\(2/\lambda\)), and the observer sits on average in its middle – which gives \(1/\lambda\). This is the <strong>inspection paradox</strong>.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Eine Analystin prüft das Orderbuch zu zufälligen Zeitpunkten und misst jeweils die Lücke zwischen dem letzten und dem nächsten Trade. Trades kommen als Poisson-Prozess mit 4 pro Minute. Welchen Mittelwert misst sie, in Sekunden?</p>',
          '<p>An analyst checks the order book at random moments and each time measures the gap between the last and the next trade. Trades arrive as a Poisson process at 4 per minute. What average does she measure, in seconds?</p>'),
        answer: 30,
        unit: SECONDS,
        percentHint: false,
        hint: L(T`Die getroffene Lücke ist im Mittel \(2/\lambda\) lang.`, T`The gap that is hit is \(2/\lambda\) long on average.`),
        mistakes: [
          { value: 15, message: L(T`Das ist die typische Lücke \(1/\lambda\). Zufällige Zeitpunkte landen aber bevorzugt in langen Lücken.`, T`That is the typical gap \(1/\lambda\). But random moments tend to land in long gaps.`) },
          { value: 7.5, message: L('Das ist eine halbe typische Lücke.', 'That is half a typical gap.') }
        ],
        explain: L(T`<p>\(2/\lambda = 2/4 = 0{,}5\) Minuten \(= 30\) Sekunden – doppelt so viel wie die typische Lücke von 15 Sekunden. Wer Lücken so misst, überschätzt die Zeit zwischen Trades um den Faktor 2.</p>`,
          T`<p>\(2/\lambda = 2/4 = 0.5\) minutes \(= 30\) seconds – twice the typical gap of 15 seconds. Measuring gaps this way overstates the time between trades by a factor of 2.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Fills auf deine Quotes kommen mit 1,5 pro Minute. Du schaust zu einem zufälligen Zeitpunkt auf den Bildschirm. Wie viele Sekunden dauert es im Mittel bis zum nächsten Fill?</p>',
          '<p>Fills on your quotes arrive at 1.5 per minute. You look at the screen at a random moment. How many seconds does it take on average until the next fill?</p>'),
        answer: 60 / 1.5,
        unit: SECONDS,
        percentHint: false,
        mistakes: [
          { value: 30 / 1.5, message: L('Das ist eine halbe typische Lücke. Ab einem zufälligen Zeitpunkt ist die Restwartezeit aber wieder exponentialverteilt.', 'That is half a typical gap. But from a random moment on, the remaining wait is exponential again.') },
          { value: 120 / 1.5, message: L(T`Das ist die mittlere Länge der Lücke, in der du landest (\(2/\lambda\)), nicht deine Wartezeit.`, T`That is the mean length of the gap you land in (\(2/\lambda\)), not your wait.`) },
          { value: 1 / 1.5, message: L('Das stimmt in Minuten – gefragt sind Sekunden.', 'That is right in minutes – the question asks for seconds.') }
        ],
        explain: L(T`<p>Gedächtnislos: \(1/\lambda = 1/1{,}5\) Minuten \(= ${tex(60 / 1.5)}\) Sekunden.</p>`, T`<p>Memoryless: \(1/\lambda = 1/1.5\) minutes \(= ${tex(60 / 1.5)}\) seconds.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Shuttle fährt abwechselnd nach 1 und nach 5 Minuten. Du kommst zu einem zufälligen Zeitpunkt. Wie viele Minuten wartest du im Mittel?</p>',
          '<p>A shuttle alternates gaps of 1 and 5 minutes. You arrive at a random moment. How many minutes do you wait on average?</p>'),
        answer: SHUTTLE_WAIT,
        answerText: L('13/6 ≈ 2,17', '13/6 ≈ 2.17'),
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 1.5, message: L('Das ist die halbe mittlere Lücke – dabei landest du meistens in der langen Lücke.', 'That is half the mean gap – but you usually land in the long gap.') },
          { value: 2.5, message: L(T`Das ist die Wartezeit in der langen Lücke. In \(\tfrac16\) der Fälle landest du in der kurzen.`, T`That is the wait in the long gap. In \(\tfrac16\) of the cases you land in the short one.`) },
          { value: 3, message: L('Das ist die mittlere Lücke, nicht deine Wartezeit.', 'That is the mean gap, not your wait.') }
        ],
        explain: L(T`<p>Lange Lücke mit Wahrscheinlichkeit \(\tfrac56\), Wartezeit dort im Mittel \(2{,}5\); kurze mit \(\tfrac16\), Wartezeit \(0{,}5\): \[\begin{aligned} &\tfrac56 \cdot 2{,}5 + \tfrac16 \cdot 0{,}5 \\ &= \tfrac{13}{6} \approx ${tex(SHUTTLE_WAIT, 2)} \text{ Minuten.} \end{aligned}\]</p>`,
          T`<p>Long gap with probability \(\tfrac56\), mean wait there \(2.5\); short gap with \(\tfrac16\), mean wait \(0.5\): \[\begin{aligned} &\tfrac56 \cdot 2.5 + \tfrac16 \cdot 0.5 \\ &= \tfrac{13}{6} \approx ${tex(SHUTTLE_WAIT, 2)} \text{ minutes.} \end{aligned}\]</p>`)
      }
    ]
  });

  // ---------- Lesson 5: Die n-te Ankunft ----------

  const UNW_LE2 = S.poissonCdf(2, 3);
  const UNW_DONE = S.erlangCdf(3, 1, 3);
  const SECOND_BY_1 = S.erlangCdf(2, 2, 1);
  const TWO_BY_6 = S.erlangCdf(2, 0.5, 6);

  SL.registerCardLesson({
    id: 'sp2-erlang',
    area: AREA,
    level: 2,
    order: 5,
    title: L('Die n-te Ankunft', 'The n-th arrival'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Du willst eine Position von <strong>3 Einheiten</strong> abbauen. Jeder Fill baut eine Einheit ab, Fills kommen als Poisson-Prozess mit <strong>1 pro Minute</strong>. Wie wahrscheinlich bist du nach <strong>3 Minuten</strong> fertig? Schätze.</p>',
          '<p>You want to unwind a position of <strong>3 units</strong>. Each fill unwinds one unit; fills arrive as a Poisson process at <strong>1 per minute</strong>. How likely are you to be done after <strong>3 minutes</strong>? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback: (v) => L('Deine Schätzung: <strong>' + v + ' %</strong>. Merk sie dir – in ein paar Karten rechnest du es genau aus.',
          'Your estimate: <strong>' + v + '%</strong>. Remember it – a few cards from now you’ll work it out exactly.')
      },
      {
        type: 'number',
        body: L(T`<p>Die Zeit bis zum \(n\)-ten Fill ist \(S_n = T_1 + T_2 + \dots + T_n\), eine Summe von \(n\) Wartezeiten. Bei 1 Fill pro Minute dauert jede im Mittel 1 Minute. Wie lange dauert es im Mittel bis zum 3. Fill?</p>`,
          T`<p>The time until the \(n\)-th fill is \(S_n = T_1 + T_2 + \dots + T_n\), a sum of \(n\) waiting times. At 1 fill per minute each one takes 1 minute on average. How long does it take on average until the 3rd fill?</p>`),
        answer: 3,
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 1, message: L(T`Das ist eine einzelne Wartezeit. \(S_3\) addiert drei davon.`, T`That is a single waiting time. \(S_3\) adds up three of them.`) },
          { value: 1 / 3, message: L('Erwartungswerte addieren sich: 1 + 1 + 1.', 'Expectations add up: 1 + 1 + 1.') }
        ],
        explain: L(T`<p>Erwartungswerte addieren sich: \(E[S_3] = E[T_1] + E[T_2] + E[T_3] = 3 \cdot \tfrac1\lambda = 3\) Minuten. Allgemein gilt \(E[S_n] = n/\lambda\).</p>`,
          T`<p>Expectations add up: \(E[S_3] = E[T_1] + E[T_2] + E[T_3] = 3 \cdot \tfrac1\lambda = 3\) minutes. In general, \(E[S_n] = n/\lambda\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Im Bild kommen bis \(t = 3\) vier Fills. Die Position ist abgebaut, sobald der 3. Fill da ist. Wann gilt \(S_3 \le t\)?</p>`,
          T`<p>In the picture, four fills arrive by \(t = 3\). The position is unwound as soon as the 3rd fill is in. When does \(S_3 \le t\) hold?</p>`),
        widget: unwindPicture,
        options: [
          { value: 'ge', label: L(T`Genau dann, wenn \(N(t) \ge 3\)`, T`Exactly when \(N(t) \ge 3\)`) },
          { value: 'eq', label: L(T`Genau dann, wenn \(N(t) = 3\)`, T`Exactly when \(N(t) = 3\)`), why: L(T`Im Bild ist \(N(3) = 4\) – und trotzdem kam der 3. Fill vor \(t = 3\). Mehr Fills schaden nicht.`, T`In the picture \(N(3) = 4\) – and still the 3rd fill came before \(t = 3\). More fills do no harm.`) },
          { value: 'le', label: L(T`Genau dann, wenn \(N(t) \le 3\)`, T`Exactly when \(N(t) \le 3\)`), why: L(T`Das gilt auch für \(N(t) = 0\) – dann ist noch gar nichts abgebaut.`, T`That also holds for \(N(t) = 0\) – when nothing has been unwound yet.`) }
        ],
        answer: 'ge',
        scaffold: {
          body: L(T`<p>Angenommen, bis \(t\) kamen 5 Fills. Ist der 3. Fill dann schon da?</p>`, T`<p>Suppose 5 fills arrived by \(t\). Has the 3rd fill arrived then?</p>`),
          options: [
            { value: 'yes', label: L('Ja', 'Yes') },
            { value: 'no', label: L('Nein', 'No'), why: L('Die Fills kommen nacheinander: Vor dem 4. und 5. kam der 3.', 'The fills come one after another: the 3rd came before the 4th and 5th.') }
          ],
          answer: 'yes',
          explain: L('Ja – der 3. kam vor dem 4. und dem 5.', 'Yes – the 3rd came before the 4th and the 5th.')
        },
        explain: L(T`<p>\[\{S_3 \le t\} = \{N(t) \ge 3\}.\] Wieder die Übersetzung zwischen Zeitpunkten und Anzahlen – wie bei \(T_1\) in der ersten Lektion.</p>`,
          T`<p>\[\{S_3 \le t\} = \{N(t) \ge 3\}.\] Once more the translation between times and counts – as with \(T_1\) in the first lesson.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Rechne über das Gegenereignis: Bei 1 Fill pro Minute ist \(N(3)\) Poisson-verteilt mit Mittelwert 3. Wie groß ist \(P(N(3) \le 2)\)?</p>`,
          T`<p>Work via the complement: at 1 fill per minute, \(N(3)\) is Poisson with mean 3. What is \(P(N(3) \le 2)\)?</p>`),
        answer: UNW_LE2,
        answerText: L('e^(−3) · (1 + 3 + 4,5) ≈ 0,423', 'e^(−3) · (1 + 3 + 4.5) ≈ 0.423'),
        hint: L(T`\(P(N = k) = e^{-\mu}\mu^k/k!\) mit \(\mu = 3\).`, T`\(P(N = k) = e^{-\mu}\mu^k/k!\) with \(\mu = 3\).`),
        mistakes: [
          { value: S.poissonPmf(2, 3), message: L(T`Das ist nur \(P(N(3) = 2)\). „Höchstens 2“ umfasst auch 0 und 1.`, T`That is only \(P(N(3) = 2)\). “At most 2” also includes 0 and 1.`) },
          { value: S.poissonCdf(3, 3), message: L('Darin steckt auch N = 3. Höchstens 2 heißt 0, 1 oder 2.', 'That also includes N = 3. At most 2 means 0, 1 or 2.') }
        ],
        scaffold: {
          body: L('<p>Welche Werte umfasst „höchstens 2“?</p>', '<p>Which values does “at most 2” cover?</p>'),
          options: [{ value: 'a', label: '0, 1, 2' }, { value: 'b', label: '1, 2' }, { value: 'c', label: L('nur 2', 'only 2') }],
          answer: 'a',
          explain: L(T`Also \(P(N=0) + P(N=1) + P(N=2)\).`, T`So \(P(N=0) + P(N=1) + P(N=2)\).`)
        },
        explain: L(T`<p>\(P(N(3) \le 2) = e^{-3}\big(1 + 3 + \tfrac{3^2}{2}\big) = ${tex(8.5)}\, e^{-3} \approx ${tex(UNW_LE2, 4)}\).</p>`,
          T`<p>\(P(N(3) \le 2) = e^{-3}\big(1 + 3 + \tfrac{3^2}{2}\big) = ${tex(8.5)}\, e^{-3} \approx ${tex(UNW_LE2, 4)}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Die Position ist beim dritten Fill abgebaut; \(N(3)\) zählt die Fills in drei Minuten. Zuvor berechnet: \(P(N(3) \le 2) \approx ${tex(UNW_LE2, 4)}\).`,
          T`The position is unwound at the third fill; \(N(3)\) counts the fills in three minutes. Calculated earlier: \(P(N(3) \le 2) \approx ${tex(UNW_LE2, 4)}\).`),
        body: L(T`<p>Wie wahrscheinlich ist die Position also nach 3 Minuten vollständig abgebaut, \(P(S_3 \le 3)\)?</p>`,
          T`<p>So how likely is the position fully unwound after 3 minutes, \(P(S_3 \le 3)\)?</p>`),
        answer: UNW_DONE,
        answerText: L('1 − 0,423 ≈ 0,577', '1 − 0.423 ≈ 0.577'),
        mistakes: [
          { value: UNW_LE2, message: L('Das ist die Wahrscheinlichkeit, noch nicht fertig zu sein.', 'That is the probability of not being done yet.') },
          { value: S.poissonPmf(3, 3), message: L(T`Das ist \(P(N(3) = 3)\). Fertig bist du auch mit mehr als 3 Fills.`, T`That is \(P(N(3) = 3)\). You are also done with more than 3 fills.`) },
          { value: 0.5, message: L('Der Abbau dauert im Mittel 3 Minuten – das heißt aber nicht, dass die Chance genau 50 % ist.', 'The unwind takes 3 minutes on average – but that does not make the chance exactly 50%.') }
        ],
        explain: L(T`<p>\(P(S_3 \le 3) = P(N(3) \ge 3) = 1 - ${tex(UNW_LE2, 4)} \approx ${tex(UNW_DONE, 3)}\). Etwas mehr als die Hälfte – obwohl der Abbau im Mittel genau 3 Minuten dauert. Vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(P(S_3 \le 3) = P(N(3) \ge 3) = 1 - ${tex(UNW_LE2, 4)} \approx ${tex(UNW_DONE, 3)}\). A bit more than half – even though the unwind takes exactly 3 minutes on average. Compare with your estimate.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Simuliere viele Abbauten: Jede Runde addiert \(n\) Wartezeiten zu \(S_n\). Grün heißt: fertig bis 3 Minuten. Vergleiche \(n = 1, 2, 3\) und \(5\) – insgesamt mindestens 2000 Runden.</p>`,
          T`<p>Simulate many unwinds: each round adds \(n\) waiting times to get \(S_n\). Green means: done by 3 minutes. Compare \(n = 1, 2, 3\) and \(5\) – at least 2000 rounds in total.</p>`),
        widget: erlangSim,
        explain: L('Für n = 3 passt der grüne Anteil zur Rechnung. Achte beim Umschalten auf die Form der Verteilung.', 'For n = 3 the green share matches the calculation. When you switch, watch the shape of the distribution.')
      },
      {
        type: 'choice',
        body: L(T`<p>Wie verändert sich die Verteilung von \(S_n\), wenn \(n\) wächst?</p>`, T`<p>How does the distribution of \(S_n\) change as \(n\) grows?</p>`),
        options: [
          { value: 'wider', label: L('Sie rückt nach rechts und wird breiter', 'It moves to the right and gets wider') },
          { value: 'narrower', label: L('Sie rückt nach rechts und wird schmaler', 'It moves to the right and gets narrower'), why: L(T`Die Streuung wächst mit: Die Standardabweichung ist \(\sqrt n/\lambda\). Nur im Verhältnis zum Mittelwert wird sie kleiner.`, T`The spread grows too: the standard deviation is \(\sqrt n/\lambda\). Only relative to the mean does it shrink.`) },
          { value: 'zero', label: L('Sie bleibt bei 0 am höchsten, wie die Exponentialverteilung', 'It stays highest at 0, like the exponential'), why: L('Nur für n = 1. Ab n = 2 liegt der Gipfel rechts von 0: Mehrere Wartezeiten sind selten alle kurz.', 'Only for n = 1. From n = 2 on, the peak lies to the right of 0: several waiting times are rarely all short.') }
        ],
        answer: 'wider',
        explain: L(T`<p>Der Gipfel wandert nach rechts, der Mittelwert ist \(n/\lambda\), und die Kurve wird breiter. \(S_n\) hat die <strong>Erlang-Verteilung</strong> – zum Rechnen brauchst du aber nur \(P(S_n \le t) = P(N(t) \ge n)\).</p>`,
          T`<p>The peak moves to the right, the mean is \(n/\lambda\), and the curve gets wider. \(S_n\) has the <strong>Erlang distribution</strong> – but to calculate you only need \(P(S_n \le t) = P(N(t) \ge n)\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Du baust 5 Einheiten ab, Fills kommen mit \(\lambda = 2\) pro Minute. Wie lange dauert der Abbau im Mittel, in Minuten?</p>`,
          T`<p>You unwind 5 units; fills arrive at \(\lambda = 2\) per minute. How long does the unwind take on average, in minutes?</p>`),
        answer: 5 / 2,
        unit: MINUTES,
        percentHint: false,
        mistakes: [
          { value: 10, message: L(T`\(n \cdot \lambda\) multipliziert die Rate. Jeder Fill dauert im Mittel \(1/\lambda = 0{,}5\) Minuten.`, T`\(n \cdot \lambda\) multiplies the rate. Each fill takes \(1/\lambda = 0.5\) minutes on average.`) },
          { value: 0.4, message: L(T`Andersherum: \(E[S_n] = n/\lambda\), nicht \(\lambda/n\).`, T`The other way round: \(E[S_n] = n/\lambda\), not \(\lambda/n\).`) },
          { value: 0.5, message: L('Das ist die Wartezeit auf einen einzigen Fill.', 'That is the wait for a single fill.') }
        ],
        explain: L(T`<p>\(E[S_5] = 5/\lambda = 5/2 = ${tex(2.5)}\) Minuten.</p>`, T`<p>\(E[S_5] = 5/\lambda = 5/2 = ${tex(2.5)}\) minutes.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Orders kommen mit \(\lambda = 2\) pro Minute. Wie wahrscheinlich ist die <strong>2. Order</strong> innerhalb der ersten Minute da, also \(P(S_2 \le 1)\)?</p>`,
          T`<p>Orders arrive at \(\lambda = 2\) per minute. How likely is the <strong>2nd order</strong> to arrive within the first minute, i.e. \(P(S_2 \le 1)\)?</p>`),
        answer: SECOND_BY_1,
        answerText: L('1 − e^(−2) · (1 + 2) ≈ 0,594', '1 − e^(−2) · (1 + 2) ≈ 0.594'),
        mistakes: [
          { value: S.poissonPmf(2, 2), message: L(T`Das ist \(P(N(1) = 2)\). Auch mehr als 2 Orders zählen.`, T`That is \(P(N(1) = 2)\). More than 2 orders count as well.`) },
          { value: Math.pow(1 - ex(-2), 2), message: L('Das würde verlangen, dass jede Wartezeit für sich kürzer als 1 Minute ist. Sie addieren sich aber: Zusammen müssen sie in 1 Minute passen.', 'That would require each waiting time on its own to be shorter than 1 minute. But they add up: together they must fit into 1 minute.') },
          { value: 1 - SECOND_BY_1, message: L(T`Das ist das Gegenereignis \(P(N(1) \le 1)\).`, T`That is the complement \(P(N(1) \le 1)\).`) }
        ],
        scaffold: {
          body: L(T`<p>Was ist das Gegenereignis von \(N(1) \ge 2\)?</p>`, T`<p>What is the complement of \(N(1) \ge 2\)?</p>`),
          options: [{ value: 'le1', label: T`\(N(1) \le 1\)` }, { value: 'eq0', label: T`\(N(1) = 0\)` }, { value: 'eq1', label: T`\(N(1) = 1\)` }],
          answer: 'le1',
          explain: L(T`Also \(P(N(1) \le 1) = e^{-2}(1 + 2)\).`, T`So \(P(N(1) \le 1) = e^{-2}(1 + 2)\).`)
        },
        explain: L(T`<p>\(P(S_2 \le 1) = P(N(1) \ge 2) = 1 - e^{-2}(1 + 2) \approx ${tex(SECOND_BY_1, 3)}\).</p>`,
          T`<p>\(P(S_2 \le 1) = P(N(1) \ge 2) = 1 - e^{-2}(1 + 2) \approx ${tex(SECOND_BY_1, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Du musst noch 2 Einheiten loswerden, Fills kommen mit \(\lambda = 0{,}5\) pro Minute. Wie wahrscheinlich bist du innerhalb von <strong>6 Minuten</strong> fertig?</p>`,
          T`<p>You still have to get rid of 2 units; fills arrive at \(\lambda = 0.5\) per minute. How likely are you to be done within <strong>6 minutes</strong>?</p>`),
        answer: TWO_BY_6,
        answerText: L('1 − e^(−3) · (1 + 3) ≈ 0,801', '1 − e^(−3) · (1 + 3) ≈ 0.801'),
        mistakes: [
          { value: S.poissonPmf(2, 3), message: L(T`Das ist \(P(N(6) = 2)\). Fertig bist du auch mit mehr Fills.`, T`That is \(P(N(6) = 2)\). You are also done with more fills.`) },
          { value: Math.pow(1 - ex(-3), 2), message: L('Die beiden Wartezeiten addieren sich – sie müssen zusammen in 6 Minuten passen.', 'The two waiting times add up – together they must fit into 6 minutes.') },
          { value: 1 - ex(-3), message: L('Das gilt nur für den ersten Fill.', 'That only holds for the first fill.') },
          { value: 1 - TWO_BY_6, message: L('Das ist die Wahrscheinlichkeit, noch nicht fertig zu sein.', 'That is the probability of not being done yet.') }
        ],
        explain: L(T`<p>\(\mu = 0{,}5 \cdot 6 = 3\): \(P(S_2 \le 6) = P(N(6) \ge 2) = 1 - e^{-3}(1 + 3) \approx ${tex(TWO_BY_6, 3)}\).</p>`,
          T`<p>\(\mu = 0.5 \cdot 6 = 3\): \(P(S_2 \le 6) = P(N(6) \ge 2) = 1 - e^{-3}(1 + 3) \approx ${tex(TWO_BY_6, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Trades kommen mit 3 pro Minute. Nach wie vielen <strong>Sekunden</strong> kommt im Mittel der 6. Trade?</p>',
          '<p>Trades arrive at 3 per minute. After how many <strong>seconds</strong> does the 6th trade arrive on average?</p>'),
        answer: 120,
        unit: SECONDS,
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Das stimmt in Minuten – gefragt sind Sekunden.', 'That is right in minutes – the question asks for seconds.') },
          { value: 18, message: L(T`\(n \cdot \lambda\) passt nicht: Gesucht ist \(n/\lambda\).`, T`\(n \cdot \lambda\) does not fit: you need \(n/\lambda\).`) },
          { value: 20, message: L('Das ist die mittlere Wartezeit auf einen einzigen Trade.', 'That is the mean wait for a single trade.') }
        ],
        explain: L(T`<p>\(E[S_6] = 6/\lambda = 6/3 = 2\) Minuten \(= 120\) Sekunden.</p>`, T`<p>\(E[S_6] = 6/\lambda = 6/3 = 2\) minutes \(= 120\) seconds.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Difficulty 1: P(T1 > t) = e^{-λt}.
  function survivalTask(rng) {
    let lam;
    let t;
    let mu;
    do {
      lam = rng.pick([0.5, 1, 1.5, 2, 3, 4]);
      t = rng.pick([0.5, 1, 1.5, 2, 3]);
      mu = lam * t;
    } while (mu < 0.25 || mu > 3);
    const c = rng.pick(contexts());
    const ans = ex(-mu);
    return {
      prompt: L(T`<p>${c.many} kommen als Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Wie wahrscheinlich musst du <strong>länger als ${minutesWord(t)}</strong> auf ${c.first} warten?</p>`,
        T`<p>${c.many} arrive as a Poisson process at \(\lambda = ${tex(lam)}\) per minute. How likely is it that you have to wait <strong>longer than ${minutesWord(t)}</strong> for ${c.first}?</p>`),
      answer: ans,
      hints: [L(T`Länger als \(t\) warten heißt: bis \(t\) keine Ankunft. \(P(T_1 > t) = P(N(t) = 0) = e^{-\lambda t}\).`,
        T`Waiting longer than \(t\) means: no arrival by \(t\). \(P(T_1 > t) = P(N(t) = 0) = e^{-\lambda t}\).`)],
      solution: L(T`\(\lambda t = ${tex(lam)} \cdot ${tex(t)} = ${tex(mu)}\), also \(P(T_1 > ${tex(t)}) = e^{-${tex(mu)}} \approx ${tex(ans, 4)}\).`,
        T`\(\lambda t = ${tex(lam)} \cdot ${tex(t)} = ${tex(mu)}\), so \(P(T_1 > ${tex(t)}) = e^{-${tex(mu)}} \approx ${tex(ans, 4)}\).`),
      mistakes: keep([
        { value: 1 - ans, message: L(T`Das ist \(P(T_1 \le t)\) – gefragt ist, dass du länger wartest.`, T`That is \(P(T_1 \le t)\) – the question asks for a longer wait.`) },
        { value: ex(-t / lam), message: L(T`\(\lambda\) ist eine Rate: Multipliziere mit \(t\), statt zu teilen.`, T`\(\lambda\) is a rate: multiply by \(t\) instead of dividing.`) }
      ], ans)
    };
  }

  // Difficulty 1: P(T1 <= t) = 1 − e^{-λt}.
  function withinTask(rng) {
    let lam;
    let t;
    let mu;
    do {
      lam = rng.pick([0.5, 1, 1.5, 2, 3, 4]);
      t = rng.pick([0.5, 1, 1.5, 2, 3]);
      mu = lam * t;
    } while (mu < 0.25 || mu > 3);
    const c = rng.pick(contexts());
    const ans = 1 - ex(-mu);
    const list = [{ value: ex(-mu), message: L('Das ist die Wahrscheinlichkeit, dass nichts ankommt.', 'That is the probability that nothing arrives.') }];
    if (mu < 1) list.push({ value: mu, message: L(T`\(\lambda t = ${tex(mu)}\) ist die erwartete Anzahl, keine Wahrscheinlichkeit.`, T`\(\lambda t = ${tex(mu)}\) is the expected number, not a probability.`) });
    return {
      prompt: L(T`<p>${c.many} kommen als Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Wie wahrscheinlich kommt <strong>innerhalb von ${minutesWord(t)}</strong> ${c.atLeast}?</p>`,
        T`<p>${c.many} arrive as a Poisson process at \(\lambda = ${tex(lam)}\) per minute. How likely is it that ${c.atLeast} arrives <strong>within ${minutesWord(t)}</strong>?</p>`),
      answer: ans,
      hints: [L(T`Gegenereignis: bis \(t\) keine Ankunft, \(P(N(t) = 0) = e^{-\lambda t}\).`, T`Complement: no arrival by \(t\), \(P(N(t) = 0) = e^{-\lambda t}\).`)],
      solution: L(T`\(\lambda t = ${tex(mu)}\), also \(P(T_1 \le ${tex(t)}) = 1 - e^{-${tex(mu)}} \approx ${tex(ans, 4)}\).`,
        T`\(\lambda t = ${tex(mu)}\), so \(P(T_1 \le ${tex(t)}) = 1 - e^{-${tex(mu)}} \approx ${tex(ans, 4)}\).`),
      mistakes: keep(list, ans)
    };
  }

  // Difficulty 1: mean waiting time 1/λ in a smaller unit.
  function meanWaitTask(rng) {
    const perMinute = rng.bernoulli(0.5);
    const lam = perMinute ? rng.pick([1, 2, 3, 4, 5, 6, 10, 12]) : rng.pick([2, 3, 4, 5, 6, 10, 12, 15, 20, 30]);
    const c = rng.pick(contexts());
    const per = perMinute ? L('Minute', 'minute') : L('Stunde', 'hour');
    const unit = perMinute ? SECONDS : MINUTES;
    const big = perMinute ? L('Minuten', 'minutes') : L('Stunden', 'hours');
    const ans = 60 / lam;
    return {
      prompt: L(T`<p>${c.many} kommen als Poisson-Prozess mit \(\lambda = ${lam}\) pro ${per}. Wie lange wartest du im Mittel auf ${c.first} – in <strong>${unit}</strong>?</p>`,
        T`<p>${c.many} arrive as a Poisson process at \(\lambda = ${lam}\) per ${per}. How long do you wait for ${c.first} on average – in <strong>${unit}</strong>?</p>`),
      answer: ans,
      unit,
      percentHint: false,
      hints: [L(T`Die Wartezeit ist \(\mathrm{Exp}(\lambda)\) mit Mittelwert \(1/\lambda\).`, T`The waiting time is \(\mathrm{Exp}(\lambda)\) with mean \(1/\lambda\).`)],
      solution: L(T`\(E[T_1] = 1/\lambda = \tfrac{1}{${lam}}\) ${per} \(= ${tex(ans, 2)}\) ${unit}.`, T`\(E[T_1] = 1/\lambda = \tfrac{1}{${lam}}\) ${per} \(= ${tex(ans, 2)}\) ${unit}.`),
      mistakes: keep([
        { value: lam, message: L(T`\(\lambda\) ist die Rate, nicht die mittlere Wartezeit.`, T`\(\lambda\) is the rate, not the mean wait.`) },
        { value: 60 * lam, message: L(T`Die mittlere Wartezeit ist \(1/\lambda\), nicht \(\lambda\) – teile 60 durch \(\lambda\).`, T`The mean wait is \(1/\lambda\), not \(\lambda\) – divide 60 by \(\lambda\).`) },
        { value: 1 / lam, message: L('Das stimmt in ' + big + ' – rechne noch in ' + unit + ' um.', 'That is right in ' + big + ' – now convert to ' + unit + '.') }
      ], ans)
    };
  }

  // Difficulty 1: from gaps to arrival times and counts.
  function gapsTask(rng) {
    const k = rng.int(3, 5);
    const tenths = [];
    for (let i = 0; i < k; i += 1) tenths.push(rng.int(1, 12));
    const cum = [];
    tenths.reduce((s, x) => { cum.push(s + x); return s + x; }, 0);
    const list = tenths.map((x, i) => T`\(T_{${i + 1}} = ${tex(x / 10)}\)`).join(', ');
    const arrivals = cum.map((x, i) => T`\(S_{${i + 1}} = ${tex(x / 10)}\)`).join(', ');
    if (rng.bernoulli(0.5)) {
      const ans = cum[k - 1] / 10;
      return {
        prompt: L(T`<p>Die ersten ${k} Abstände eines Poisson-Pfads sind ${list} Minuten. Zu welcher Zeit passiert die ${k}. Ankunft, also \(S_{${k}}\)?</p>`,
          T`<p>The first ${k} gaps of a Poisson path are ${list} minutes. At what time does the ${ord(k)} arrival happen, i.e. \(S_{${k}}\)?</p>`),
        answer: ans,
        unit: MINUTES,
        percentHint: false,
        hints: [L(T`\(S_n = T_1 + T_2 + \dots + T_n\).`, T`\(S_n = T_1 + T_2 + \dots + T_n\).`)],
        solution: L(T`Aufaddieren: ${arrivals}. Also \(S_{${k}} = ${tex(ans)}\) Minuten.`, T`Add up: ${arrivals}. So \(S_{${k}} = ${tex(ans)}\) minutes.`),
        mistakes: keep([
          { value: tenths[k - 1] / 10, message: L('Das ist nur der letzte Abstand. Addiere alle Abstände.', 'That is only the last gap. Add up all the gaps.') },
          { value: ans / k, message: L('Das ist der mittlere Abstand. Gefragt ist die Summe.', 'That is the mean gap. The question asks for the sum.') }
        ], ans)
      };
    }
    const j = rng.int(1, k - 1);
    const t = (cum[j - 1] + 0.5) / 10;
    return {
      prompt: L(T`<p>Die ersten ${k} Abstände eines Poisson-Pfads sind ${list} Minuten. Wie viele Ankünfte gab es bis \(t = ${tex(t)}\), wie groß ist also \(N(${tex(t)})\)?</p>`,
        T`<p>The first ${k} gaps of a Poisson path are ${list} minutes. How many arrivals were there by \(t = ${tex(t)}\) – that is, what is \(N(${tex(t)})\)?</p>`),
      answer: j,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      hints: [L('Berechne die Ankunftszeiten durch Aufaddieren der Abstände und zähle, wie viele vor t liegen.', 'Compute the arrival times by adding up the gaps and count how many lie before t.')],
      solution: L(T`Ankunftszeiten: ${arrivals}. Vor \(t = ${tex(t)}\) ${j === 1 ? 'liegt nur die erste' : 'liegen die ersten ' + j}, also \(N(${tex(t)}) = ${j}\).`,
        T`Arrival times: ${arrivals}. ${j === 1 ? 'Only the first one lies' : 'The first ' + j + ' lie'} before \(t = ${tex(t)}\), so \(N(${tex(t)}) = ${j}\).`),
      mistakes: keep([
        { value: k, message: L('Nicht alle Ankünfte liegen vor t – vergleiche die Ankunftszeiten mit t.', 'Not all arrivals lie before t – compare the arrival times with t.') },
        { value: j + 1, message: L(T`Die ${j + 1}. Ankunft kommt erst bei \(S_{${j + 1}} = ${tex(cum[j] / 10)}\), also nach \(t\).`, T`The ${ord(j + 1)} arrival only comes at \(S_{${j + 1}} = ${tex(cum[j] / 10)}\), after \(t\).`) }
      ], j)
    };
  }

  // Difficulty 2: a rate per hour with minutes, or per minute with seconds.
  function unitsTask(rng) {
    const perHour = rng.bernoulli(0.5);
    let lam;
    let tv;
    let mu;
    do {
      lam = perHour ? rng.pick([3, 4, 6, 9, 12, 15, 20, 30]) : rng.pick([0.5, 1, 2, 3, 4, 6]);
      tv = perHour ? rng.pick([5, 10, 12, 15, 20, 30]) : rng.pick([10, 15, 20, 30, 45]);
      mu = (lam * tv) / 60;
    } while (mu < 0.2 || mu > 3);
    const over = rng.bernoulli(0.5);
    const c = rng.pick(contexts());
    const per = perHour ? L('Stunde', 'hour') : L('Minute', 'minute');
    const small = perHour ? MINUTES : SECONDS;
    const big = perHour ? L('Stunden', 'hours') : L('Minuten', 'minutes');
    const ans = over ? ex(-mu) : 1 - ex(-mu);
    const raw = over ? ex(-lam * tv) : 1 - ex(-lam * tv);
    return {
      prompt: L(T`<p>${c.many} kommen als Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro ${per}. Wie wahrscheinlich wartest du <strong>${over ? 'länger als' : 'höchstens'} ${tv} ${small}</strong> auf ${c.first}?</p>`,
        T`<p>${c.many} arrive as a Poisson process at \(\lambda = ${tex(lam)}\) per ${per}. How likely is it that you wait <strong>${over ? 'longer than' : 'at most'} ${tv} ${small}</strong> for ${c.first}?</p>`),
      answer: ans,
      hints: [
        L('Rechne die Zeit zuerst in die Einheit der Rate um.', 'First convert the time into the unit of the rate.'),
        L(T`\(P(T_1 > t) = e^{-\lambda t}\).`, T`\(P(T_1 > t) = e^{-\lambda t}\).`)
      ],
      solution: L(T`${tv} ${small} sind \(\tfrac{${tv}}{60}\) ${big}, also \(\lambda t = ${tex(lam)} \cdot \tfrac{${tv}}{60} = ${tex(mu, 4)}\). ${over ? T`\(P(T_1 > t) = e^{-${tex(mu, 4)}}` : T`\(P(T_1 \le t) = 1 - e^{-${tex(mu, 4)}}`} \approx ${tex(ans, 4)}\).`,
        T`${tv} ${small} are \(\tfrac{${tv}}{60}\) ${big}, so \(\lambda t = ${tex(lam)} \cdot \tfrac{${tv}}{60} = ${tex(mu, 4)}\). ${over ? T`\(P(T_1 > t) = e^{-${tex(mu, 4)}}` : T`\(P(T_1 \le t) = 1 - e^{-${tex(mu, 4)}}`} \approx ${tex(ans, 4)}\).`),
      mistakes: keep([
        { value: 1 - ans, message: L('Das ist die Wahrscheinlichkeit des Gegenereignisses.', 'That is the probability of the complement.') },
        { value: raw, message: L('Hast du die Zeit umgerechnet? Rate und Zeit brauchen dieselbe Einheit.', 'Did you convert the time? Rate and time need the same unit.') }
      ], ans)
    };
  }

  // Difficulty 2: memorylessness – the time already waited does not count.
  function memorylessTask(rng) {
    let lam;
    let u;
    do {
      lam = rng.pick([0.2, 0.25, 0.4, 0.5, 1, 2]);
      u = rng.pick([1, 2, 3]);
    } while (lam * u < 0.2 || lam * u > 3);
    const s = rng.pick([3, 4, 5, 8, 10]);
    const c = rng.pick(contexts());
    const intro = L(T`<p>${c.many} kommen als Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Seit <strong>${s} Minuten</strong> kam nichts.`,
      T`<p>${c.many} arrive as a Poisson process at \(\lambda = ${tex(lam)}\) per minute. Nothing has arrived for <strong>${s} minutes</strong>.`);
    if (rng.bernoulli(0.35)) {
      const ans = 1 / lam;
      return {
        prompt: intro + L(' Wie viele Minuten wartest du ab jetzt im Mittel noch?</p>', ' How many minutes do you still wait on average from now on?</p>'),
        answer: ans,
        unit: MINUTES,
        percentHint: false,
        hints: [L('Gedächtnislosigkeit: Die Restwartezeit ist wieder exponentialverteilt mit derselben Rate.', 'Memorylessness: the remaining wait is exponential again, with the same rate.')],
        solution: L(T`Die Restwartezeit ist wieder \(\mathrm{Exp}(${tex(lam)})\): im Mittel \(1/\lambda = ${tex(ans, 3)}\) Minuten. Die ${s} Minuten spielen keine Rolle.`,
          T`The remaining wait is again \(\mathrm{Exp}(${tex(lam)})\): on average \(1/\lambda = ${tex(ans, 3)}\) minutes. The ${s} minutes play no role.`),
        mistakes: keep([
          { value: 0, message: L('Nichts ist „überfällig“ – die Restwartezeit beginnt von vorn.', 'Nothing is “overdue” – the remaining wait starts afresh.') },
          { value: ans + s, message: L('Das ist die mittlere Gesamtwartezeit ab dem Start. Gefragt ist die Zeit ab jetzt.', 'That is the mean total wait from the start. The question asks for the time from now.') },
          { value: ans - s, message: L('Die schon gewartete Zeit wird nicht abgezogen.', 'The time already waited is not subtracted.') }
        ], ans)
      };
    }
    const ans = 1 - ex(-lam * u);
    const window = u === 1 ? L('in der nächsten Minute', 'in the next minute') : L('in den nächsten ' + u + ' Minuten', 'in the next ' + u + ' minutes');
    return {
      prompt: intro + L(' Wie wahrscheinlich kommt <strong>' + window + '</strong> ' + c.atLeast + '?</p>', ' How likely is it that ' + c.atLeast + ' arrives <strong>' + window + '</strong>?</p>'),
      answer: ans,
      hints: [L(T`Gedächtnislosigkeit: \(P(T \le s + u \mid T > s) = P(T \le u)\).`, T`Memorylessness: \(P(T \le s + u \mid T > s) = P(T \le u)\).`)],
      solution: L(T`Die bisherige Wartezeit zählt nicht: \(1 - e^{-${tex(lam)} \cdot ${u}} \approx ${tex(ans, 4)}\).`,
        T`The time waited so far does not count: \(1 - e^{-${tex(lam)} \cdot ${u}} \approx ${tex(ans, 4)}\).`),
      mistakes: keep([
        { value: 1 - ex(-lam * (s + u)), message: L('Die schon verstrichenen Minuten zählen im Poisson-Modell nicht mit.', 'The minutes that have already passed do not count in the Poisson model.') },
        { value: ex(-lam * s) - ex(-lam * (s + u)), message: L(T`Das ist \(P(s < T \le s + u)\) ohne Bedingung. Du weißt aber schon, dass \(T > s\) – teile durch \(P(T > s)\).`, T`That is \(P(s < T \le s + u)\) without the condition. But you already know that \(T > s\) – divide by \(P(T > s)\).`) },
        { value: ex(-lam * u), message: L('Das ist die Wahrscheinlichkeit, weiter leer auszugehen.', 'That is the probability of still getting nothing.') }
      ], ans)
    };
  }

  // Difficulty 2: P(a < T <= b) as a difference of two survival probabilities.
  function betweenTask(rng) {
    const lam = rng.pick([0.5, 1, 2, 3]);
    const a = rng.pick([0.25, 0.5, 1]);
    const b = a + rng.pick([0.5, 1, 1.5]);
    const c = rng.pick(contexts());
    const ans = ex(-lam * a) - ex(-lam * b);
    return {
      prompt: L(T`<p>${c.many} kommen mit \(\lambda = ${tex(lam)}\) pro Minute. Wie wahrscheinlich liegt die Wartezeit auf ${c.first} <strong>zwischen \(${tex(a)}\) und \(${tex(b)}\) Minuten</strong>?</p>`,
        T`<p>${c.many} arrive at \(\lambda = ${tex(lam)}\) per minute. How likely is it that the wait for ${c.first} lies <strong>between \(${tex(a)}\) and \(${tex(b)}\) minutes</strong>?</p>`),
      answer: ans,
      hints: [T`\(P(a < T \le b) = P(T > a) - P(T > b)\).`],
      solution: T`\[\begin{aligned} P(${tex(a)} < T \le ${tex(b)}) &= e^{-${tex(lam * a)}} - e^{-${tex(lam * b)}} \\ &\approx ${tex(ex(-lam * a), 4)} - ${tex(ex(-lam * b), 4)} \\ &= ${tex(ans, 4)}. \end{aligned}\]`,
      mistakes: keep([
        { value: ex(-lam * (b - a)), message: L(T`Das ist \(P(T > b - a)\). Bilde die Differenz zweier Überlebenswahrscheinlichkeiten.`, T`That is \(P(T > b - a)\). Take the difference of two survival probabilities.`) },
        { value: 1 - ex(-lam * (b - a)), message: L('Das wäre richtig, wenn die Wartezeit erst bei a beginnen würde. Rechne mit beiden Grenzen ab 0.', 'That would be right if the wait only started at a. Work with both bounds measured from 0.') }
      ], ans)
    };
  }

  // Difficulty 2: the median waiting time ln 2/λ in seconds.
  function medianTask(rng) {
    const lam = rng.pick([0.5, 1, 1.5, 2, 3, 4, 5, 6]);
    const c = rng.pick(contexts());
    const ans = (60 * LN2) / lam;
    return {
      prompt: L(T`<p>${c.many} kommen mit \(\lambda = ${tex(lam)}\) pro Minute. Nach wie vielen <strong>Sekunden</strong> ist ${c.firstNom} mit Wahrscheinlichkeit \(\tfrac12\) da? (Das ist der Median der Wartezeit.)</p>`,
        T`<p>${c.many} arrive at \(\lambda = ${tex(lam)}\) per minute. After how many <strong>seconds</strong> has ${c.firstNom} arrived with probability \(\tfrac12\)? (That is the median waiting time.)</p>`),
      answer: ans,
      unit: SECONDS,
      percentHint: false,
      hints: [T`\(e^{-\lambda m} = \tfrac12 \;\Rightarrow\; m = \ln 2/\lambda\).`],
      solution: L(T`\(m = \ln 2/\lambda = ${tex(LN2, 4)}/${tex(lam)} \approx ${tex(LN2 / lam, 4)}\) Minuten \(\approx ${tex(ans, 1)}\) Sekunden. Der Median liegt unter dem Mittelwert \(1/\lambda = ${tex(60 / lam, 1)}\) s.`,
        T`\(m = \ln 2/\lambda = ${tex(LN2, 4)}/${tex(lam)} \approx ${tex(LN2 / lam, 4)}\) minutes \(\approx ${tex(ans, 1)}\) seconds. The median lies below the mean \(1/\lambda = ${tex(60 / lam, 1)}\) s.`),
      mistakes: keep([
        { value: 60 / lam, message: L(T`Das ist der Mittelwert \(1/\lambda\). Der Median ist kleiner.`, T`That is the mean \(1/\lambda\). The median is smaller.`) },
        { value: 30 / lam, message: L('Das ist der halbe Mittelwert. Löse e^(−λm) = 1/2.', 'That is half the mean. Solve e^(−λm) = 1/2.') },
        { value: LN2 / lam, message: L('Das ist das Ergebnis in Minuten – gefragt sind Sekunden.', 'That is the result in minutes – the question asks for seconds.') }
      ], ans)
    };
  }

  // Difficulty 2: the second arrival, P(S2 <= t) = 1 − e^{-μ}(1 + μ).
  function secondArrivalTask(rng) {
    let lam;
    let t;
    let mu;
    do {
      lam = rng.pick([0.5, 1, 1.5, 2, 3]);
      t = rng.pick([0.5, 1, 1.5, 2, 3]);
      mu = lam * t;
    } while (mu < 0.5 || mu > 4);
    const c = rng.pick(contexts());
    const ans = S.erlangCdf(2, lam, t);
    return {
      prompt: L(T`<p>${c.many} kommen mit \(\lambda = ${tex(lam)}\) pro Minute. Wie wahrscheinlich ist ${c.second} innerhalb von ${minutesWord(t)} da, also \(P(S_2 \le ${tex(t)})\)?</p>`,
        T`<p>${c.many} arrive at \(\lambda = ${tex(lam)}\) per minute. How likely is it that ${c.second} has arrived within ${minutesWord(t)}, i.e. \(P(S_2 \le ${tex(t)})\)?</p>`),
      answer: ans,
      hints: [
        T`\(P(S_2 \le t) = P(N(t) \ge 2)\).`,
        L(T`Gegenereignis: höchstens eine Ankunft, \(e^{-\mu}(1 + \mu)\) mit \(\mu = \lambda t\).`, T`Complement: at most one arrival, \(e^{-\mu}(1 + \mu)\) with \(\mu = \lambda t\).`)
      ],
      solution: T`\(\mu = ${tex(lam)} \cdot ${tex(t)} = ${tex(mu)}\). \[\begin{aligned} P(S_2 \le ${tex(t)}) &= P(N(${tex(t)}) \ge 2) \\ &= 1 - e^{-${tex(mu)}}(1 + ${tex(mu)}) \\ &\approx ${tex(ans, 4)}. \end{aligned}\]`,
      mistakes: keep([
        { value: Math.pow(1 - ex(-mu), 2), message: L('Die zwei Wartezeiten addieren sich – sie müssen nicht einzeln kürzer als t sein, sondern zusammen.', 'The two waiting times add up – they don’t each have to be shorter than t; together they do.') },
        { value: S.poissonPmf(2, mu), message: L(T`Das ist \(P(N(t) = 2)\). Auch mit mehr als zwei Ankünften ist die zweite da.`, T`That is \(P(N(t) = 2)\). With more than two arrivals the second one is there too.`) },
        { value: 1 - ex(-mu), message: L('Das gilt für die erste Ankunft.', 'That holds for the first arrival.') },
        { value: 1 - ans, message: L('Das ist das Gegenereignis: höchstens eine Ankunft.', 'That is the complement: at most one arrival.') }
      ], ans)
    };
  }

  // Difficulty 3: unwinding a position of n units, P(S_n <= t).
  function unwindTask(rng) {
    let n;
    let lam;
    let t;
    let ans;
    do {
      n = rng.pick([3, 4]);
      lam = rng.pick([0.5, 1, 1.5, 2]);
      t = rng.pick([2, 3, 4, 5, 6, 8]);
      ans = S.erlangCdf(n, lam, t);
    } while (ans < 0.08 || ans > 0.92);
    const mu = lam * t;
    let terms = T`1 + ${tex(mu)} + \tfrac{${pw(mu, 2)}}{2}`;
    if (n === 4) terms += T` + \tfrac{${pw(mu, 3)}}{6}`;
    return {
      prompt: L(T`<p>Du baust eine Position von <strong>${n} Einheiten</strong> ab; jeder Fill baut eine ab. Fills kommen als Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Wie wahrscheinlich ist die Position nach <strong>${t} Minuten</strong> vollständig abgebaut?</p>`,
        T`<p>You are unwinding a position of <strong>${n} units</strong>; each fill unwinds one. Fills arrive as a Poisson process at \(\lambda = ${tex(lam)}\) per minute. How likely is the position fully unwound after <strong>${t} minutes</strong>?</p>`),
      answer: ans,
      hints: [
        T`\(P(S_${n} \le t) = P(N(t) \ge ${n})\).`,
        L(T`Gegenereignis: höchstens ${n - 1} Fills, mit \(\mu = \lambda t\).`, T`Complement: at most ${n - 1} fills, with \(\mu = \lambda t\).`)
      ],
      solution: T`\(\mu = ${tex(lam)} \cdot ${t} = ${tex(mu)}\). \[\begin{aligned} P(S_${n} \le ${t}) &= P(N(${t}) \ge ${n}) \\ &= 1 - e^{-${tex(mu)}}\Big(${terms}\Big) \\ &\approx ${tex(ans, 4)}. \end{aligned}\]`,
      mistakes: keep([
        { value: S.poissonPmf(n, mu), message: L(T`Das ist \(P(N(t) = ${n})\). Mit mehr als ${n} Fills bist du ebenfalls fertig.`, T`That is \(P(N(t) = ${n})\). With more than ${n} fills you are done as well.`) },
        { value: Math.pow(1 - ex(-mu), n), message: L('Die Wartezeiten addieren sich – sie müssen zusammen in t passen, nicht einzeln.', 'The waiting times add up – together they must fit into t, not each one on its own.') },
        { value: S.erlangCdf(n - 1, lam, t), message: L(T`Das ist \(P(N(t) \ge ${n - 1})\) – ein Fill zu wenig.`, T`That is \(P(N(t) \ge ${n - 1})\) – one fill short.`) },
        { value: 1 - ans, message: L('Das ist die Wahrscheinlichkeit, noch nicht fertig zu sein.', 'That is the probability of not being done yet.') }
      ], ans)
    };
  }

  // Difficulty 3: working backwards – how long until at least one arrival with probability p?
  function quantileTask(rng) {
    const lam = rng.pick([0.5, 1, 2, 4]);
    const p = rng.pick([0.5, 0.75, 0.9, 0.95, 0.99]);
    const c = rng.pick(contexts());
    const q = 1 - p;
    const ans = -Math.log(q) / lam;
    return {
      prompt: L(T`<p>${c.many} kommen mit \(\lambda = ${tex(lam)}\) pro Minute. Wie lange (in Minuten) musst du warten, damit mit Wahrscheinlichkeit <strong>${pct(p, 0)}</strong> ${c.atLeast} angekommen ist?</p>`,
        T`<p>${c.many} arrive at \(\lambda = ${tex(lam)}\) per minute. How long (in minutes) must you wait so that ${c.atLeast} has arrived with probability <strong>${pct(p, 0)}</strong>?</p>`),
      answer: ans,
      tol: { rel: 0.01, abs: 0.002 },
      unit: MINUTES,
      percentHint: false,
      hints: [L(T`Löse \(1 - e^{-\lambda t} = ${tex(p)}\) nach \(t\) auf.`, T`Solve \(1 - e^{-\lambda t} = ${tex(p)}\) for \(t\).`)],
      solution: L(T`\(e^{-\lambda t} = ${tex(q, 2)} \Rightarrow t = -\ln(${tex(q, 2)})/\lambda = ${tex(-Math.log(q), 4)}/${tex(lam)} \approx ${tex(ans, 3)}\) Minuten.`,
        T`\(e^{-\lambda t} = ${tex(q, 2)} \Rightarrow t = -\ln(${tex(q, 2)})/\lambda = ${tex(-Math.log(q), 4)}/${tex(lam)} \approx ${tex(ans, 3)}\) minutes.`),
      mistakes: keep([
        { value: -Math.log(p) / lam, message: L(T`Du hast \(e^{-\lambda t} = ${tex(p)}\) gelöst. Gesucht ist \(1 - e^{-\lambda t} = ${tex(p)}\).`, T`You solved \(e^{-\lambda t} = ${tex(p)}\). You need \(1 - e^{-\lambda t} = ${tex(p)}\).`) },
        { value: p / lam, message: L('Die Wahrscheinlichkeit wächst nicht linear mit der Zeit – nutze den Logarithmus.', 'The probability does not grow linearly with time – use the logarithm.') },
        { value: 1 / lam, message: L(T`Das ist die mittlere Wartezeit \(1/\lambda\); nach ihr ist erst mit ${pct(1 - ex(-1), 0)} etwas da.`, T`That is the mean wait \(1/\lambda\); by then something has arrived with only ${pct(1 - ex(-1), 0)}.`) }
      ], ans)
    };
  }

  // Difficulty 3: random observers – the inspection paradox.
  function inspectionTask(rng) {
    const kind = rng.pick(['wait', 'gap', 'bus']);
    const c = rng.pick(contexts());
    if (kind === 'bus') {
      const a = rng.pick([1, 2, 3, 4]);
      const b = rng.pick([6, 8, 10, 12, 15]);
      const ans = (a * a + b * b) / (2 * (a + b));
      const rel = Math.abs(ans * 1000 - Math.round(ans * 1000)) < 1e-9 ? '=' : T`\approx`;
      return {
        prompt: L('<p>Ein Shuttle fährt abwechselnd nach ' + a + ' und nach ' + b + ' Minuten. Du kommst zu einem zufälligen Zeitpunkt. Wie viele Minuten wartest du im Mittel?</p>',
          '<p>A shuttle alternates gaps of ' + a + ' and ' + b + ' minutes. You arrive at a random moment. How many minutes do you wait on average?</p>'),
        answer: ans,
        unit: MINUTES,
        percentHint: false,
        hints: [
          L(T`Du landest mit Wahrscheinlichkeit \(\tfrac{${b}}{${a + b}}\) in der langen Lücke.`, T`You land in the long gap with probability \(\tfrac{${b}}{${a + b}}\).`),
          L('In einer Lücke wartest du im Mittel ihre halbe Länge.', 'Within a gap you wait half its length on average.')
        ],
        solution: T`\[\begin{aligned} &\tfrac{${b}}{${a + b}} \cdot \tfrac{${b}}{2} + \tfrac{${a}}{${a + b}} \cdot \tfrac{${a}}{2} \\ &= \tfrac{${a * a + b * b}}{${2 * (a + b)}} ${rel} ${tex(ans, 3)}. \end{aligned}\]`,
        mistakes: keep([
          { value: (a + b) / 4, message: L('Das ist die halbe mittlere Lücke – dabei landest du meist in der langen.', 'That is half the mean gap – but you mostly land in the long one.') },
          { value: b / 2, message: L('Das ist die Wartezeit in der langen Lücke. Manchmal landest du auch in der kurzen.', 'That is the wait in the long gap. Sometimes you land in the short one too.') },
          { value: (a + b) / 2, message: L('Das ist die mittlere Lücke, nicht deine Wartezeit.', 'That is the mean gap, not your wait.') }
        ], ans)
      };
    }
    const lam = rng.pick([1, 1.5, 2, 3, 4, 5, 6]);
    if (kind === 'wait') {
      const ans = 60 / lam;
      return {
        prompt: L(T`<p>${c.many} kommen als Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Du schaust zu einem <strong>zufälligen Zeitpunkt</strong> hin. Wie viele Sekunden wartest du im Mittel auf ${c.next}?</p>`,
          T`<p>${c.many} arrive as a Poisson process at \(\lambda = ${tex(lam)}\) per minute. You look at a <strong>random moment</strong>. How many seconds do you wait for ${c.next} on average?</p>`),
        answer: ans,
        unit: SECONDS,
        percentHint: false,
        hints: [L('Gedächtnislosigkeit: Ab jedem Zeitpunkt ist die Restwartezeit exponentialverteilt.', 'Memorylessness: from any moment on, the remaining wait is exponential.')],
        solution: L(T`Die Restwartezeit ist \(\mathrm{Exp}(${tex(lam)})\): im Mittel \(1/\lambda\) Minuten \(= ${tex(ans, 2)}\) Sekunden – nicht die halbe Lücke.`,
          T`The remaining wait is \(\mathrm{Exp}(${tex(lam)})\): on average \(1/\lambda\) minutes \(= ${tex(ans, 2)}\) seconds – not half a gap.`),
        mistakes: keep([
          { value: 30 / lam, message: L('Das ist eine halbe typische Lücke. Zufällige Zeitpunkte landen aber bevorzugt in langen Lücken.', 'That is half a typical gap. But random moments tend to land in long gaps.') },
          { value: 120 / lam, message: L(T`Das ist die mittlere Länge der getroffenen Lücke, \(2/\lambda\), nicht deine Wartezeit.`, T`That is the mean length of the gap that is hit, \(2/\lambda\), not your wait.`) },
          { value: 1 / lam, message: L('Das ist das Ergebnis in Minuten – gefragt sind Sekunden.', 'That is the result in minutes – the question asks for seconds.') }
        ], ans)
      };
    }
    const ans = 120 / lam;
    return {
      prompt: L(T`<p>${c.many} kommen als Poisson-Prozess mit \(\lambda = ${tex(lam)}\) pro Minute. Eine Analystin wählt zufällige Zeitpunkte und misst jeweils die Lücke zwischen ${c.lastNext}. Welchen Mittelwert misst sie, in Sekunden?</p>`,
        T`<p>${c.many} arrive as a Poisson process at \(\lambda = ${tex(lam)}\) per minute. An analyst picks random moments and each time measures the gap between ${c.lastNext}. What average does she measure, in seconds?</p>`),
      answer: ans,
      unit: SECONDS,
      percentHint: false,
      hints: [L(T`Zurück bis zur letzten Ankunft und vorwärts bis zur nächsten sind es im Mittel je \(1/\lambda\).`, T`Back to the last arrival and forward to the next one, each part averages \(1/\lambda\).`)],
      solution: L(T`Die getroffene Lücke ist im Mittel \(2/\lambda = 2/${tex(lam)}\) Minuten \(= ${tex(ans, 2)}\) Sekunden – doppelt so lang wie eine typische Lücke.`,
        T`The gap that is hit averages \(2/\lambda = 2/${tex(lam)}\) minutes \(= ${tex(ans, 2)}\) seconds – twice as long as a typical gap.`),
      mistakes: keep([
        { value: 60 / lam, message: L(T`Das ist die typische Lücke \(1/\lambda\). Zufällige Zeitpunkte treffen bevorzugt lange Lücken.`, T`That is the typical gap \(1/\lambda\). Random moments tend to hit long gaps.`) },
        { value: 30 / lam, message: L('Das ist eine halbe typische Lücke.', 'That is half a typical gap.') },
        { value: 2 / lam, message: L('Das ist das Ergebnis in Minuten – gefragt sind Sekunden.', 'That is the result in minutes – the question asks for seconds.') }
      ], ans)
    };
  }

  // Difficulty 3: working backwards – the rate from a measured median.
  function rateFromMedianTask(rng) {
    const m = rng.pick([10, 15, 20, 30, 40, 45, 60]);
    const c = rng.pick(contexts());
    const ans = (60 * LN2) / m;
    return {
      prompt: L(T`<p>Du misst viele Wartezeiten auf ${c.next}: Die Hälfte davon ist kürzer als <strong>${m} Sekunden</strong>. Welche Rate \(\lambda\) pro Minute passt dazu, wenn die Wartezeiten exponentialverteilt sind?</p>`,
        T`<p>You measure many waiting times for ${c.next}: half of them are shorter than <strong>${m} seconds</strong>. Which rate \(\lambda\) per minute fits, if the waiting times are exponential?</p>`),
      answer: ans,
      unit: L('pro Minute', 'per minute'),
      percentHint: false,
      hints: [
        L(T`Der Median \(m\) erfüllt \(e^{-\lambda m} = \tfrac12\), also \(\lambda = \ln 2/m\).`, T`The median \(m\) satisfies \(e^{-\lambda m} = \tfrac12\), so \(\lambda = \ln 2/m\).`),
        L('Rechne m zuerst in Minuten um.', 'First convert m into minutes.')
      ],
      solution: L(T`\(m = ${m}\) s \(= ${tex(m / 60, 4)}\) min, \(\lambda = \ln 2/m = ${tex(LN2, 4)}/${tex(m / 60, 4)} \approx ${tex(ans, 3)}\) pro Minute.`,
        T`\(m = ${m}\) s \(= ${tex(m / 60, 4)}\) min, \(\lambda = \ln 2/m = ${tex(LN2, 4)}/${tex(m / 60, 4)} \approx ${tex(ans, 3)}\) per minute.`),
      mistakes: keep([
        { value: 60 / m, message: L(T`Das wäre richtig, wenn ${m} s der Mittelwert wäre. Für den Median gilt \(\lambda = \ln 2/m\).`, T`That would be right if ${m} s were the mean. For the median, \(\lambda = \ln 2/m\).`) },
        { value: LN2 / m, message: L('Das ist die Rate pro Sekunde – gefragt ist pro Minute.', 'That is the rate per second – the question asks per minute.') }
      ], ans)
    };
  }

  SL.registerPractice(AREA, 2, [
    { difficulty: 1, gen: survivalTask },
    { difficulty: 1, gen: withinTask },
    { difficulty: 1, gen: meanWaitTask },
    { difficulty: 1, gen: gapsTask },
    { difficulty: 2, gen: unitsTask },
    { difficulty: 2, gen: memorylessTask },
    { difficulty: 2, gen: betweenTask },
    { difficulty: 2, gen: medianTask },
    { difficulty: 2, gen: secondArrivalTask },
    { difficulty: 3, gen: unwindTask },
    { difficulty: 3, gen: quantileTask },
    { difficulty: 3, gen: inspectionTask },
    { difficulty: 3, gen: rateFromMedianTask }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results; near misses (within 2 %) and repeats are left out, so that a rounded answer still counts.
    const distinct = (answer, list) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer)
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    // P(N >= k) for N ~ Poisson(m), i.e. P(S_k <= t) for m = lambda t.
    const atLeast = (m, k) => {
      let below = 0;
      let term = Math.exp(-m);
      for (let j = 0; j < k; j += 1) { below += term; term *= m / (j + 1); }
      return 1 - below;
    };
    const fact = (k) => (k <= 1 ? 1 : k * fact(k - 1));
    const mins = (d) => (d === 1 ? L('1 Minute', '1 minute') : L(d + ' Minuten', d + ' minutes'));

    // Direct application: memorylessness after a long wait.
    const mmOverdue = (rng) => {
      const lam = rng.pick([0.2, 0.25, 0.4, 0.5]);
      const s = rng.pick([3, 4, 5, 6, 8]);
      const u = rng.pick([1, 2]);
      const answer = 1 - Math.exp(-lam * u);
      return {
        prompt: L(T`<p>Deine Quote bekommt Fills im Poisson-Modell mit \(\lambda = ${tex(lam)}\) pro Minute. Seit ${mins(s)} kam keiner, und ein Kollege hält einen Fill für „überfällig“. Wie wahrscheinlich kommt ${u === 1 ? 'in der nächsten Minute' : 'in den nächsten ' + u + ' Minuten'} mindestens ein Fill?</p>`,
          T`<p>In the Poisson model, your quote gets fills at \(\lambda = ${tex(lam)}\) per minute. None has come for ${mins(s)}, and a colleague thinks a fill is “overdue”. How likely is at least one fill in the next ${u === 1 ? 'minute' : u + ' minutes'}?</p>`),
        answer,
        hints: [
          L('Die Wartezeit ist exponentialverteilt und gedächtnislos: Die schon gewartete Zeit spielt keine Rolle.', 'The waiting time is exponential and memoryless: the time already waited does not matter.'),
          L(T`\(P(T \le u) = 1 - e^{-\lambda u}\) mit \(u = ${u}\).`, T`\(P(T \le u) = 1 - e^{-\lambda u}\) with \(u = ${u}\).`)
        ],
        solution: L(T`Gedächtnislos: \(1 - e^{-${tex(lam)} \cdot ${u}} \approx ${tex(answer, 3)}\) – genau so viel wie ganz am Anfang. „Überfällig“ gibt es im Modell nicht.`,
          T`Memoryless: \(1 - e^{-${tex(lam)} \cdot ${u}} \approx ${tex(answer, 3)}\) – exactly as much as at the very start. In the model nothing is “overdue”.`),
        mistakes: distinct(answer, [
          { value: 1 - Math.exp(-lam * (s + u)), message: L('Die schon gewarteten Minuten zählen nicht mit: Die Wartezeit ist gedächtnislos.', 'The minutes already waited do not count: the waiting time is memoryless.') },
          { value: Math.exp(-lam * u), message: L('Das ist P(kein Fill in dieser Zeit). Gesucht ist das Gegenereignis.', 'That is P(no fill in this time). You want the complement.') },
          { value: Math.exp(-lam * s) * (1 - Math.exp(-lam * u)), message: L('Das ist die Wahrscheinlichkeit vom Start aus, erst zu warten und dann gefüllt zu werden. Du weißt aber schon, dass bisher kein Fill kam.', 'That is the probability, seen from the start, of first waiting and then being filled. But you already know that no fill has come so far.') }
        ])
      };
    };

    // Two steps: the time until the n-th fill when you unwind a position.
    const mmUnwind = (rng) => {
      const combos = [];
      [2, 3].forEach((n) => [0.5, 1, 1.5, 2].forEach((lam) => [2, 3, 4].forEach((t) => {
        const p = atLeast(lam * t, n);
        if (p >= 0.1 && p <= 0.95) combos.push({ n, lam, t, p });
      })));
      const c = rng.pick(combos);
      const m = c.lam * c.t;
      const answer = c.p;
      const base = Number.isInteger(m) ? tex(m) : '(' + tex(m) + ')';
      const terms = Array.from({ length: c.n }, (_, k) => (k === 0 ? '1' : k === 1 ? tex(m) : T`\tfrac{${base}^{${k}}}{${fact(k)}}`)).join(' + ');
      return {
        prompt: L(T`<p>Du willst eine Position von ${c.n} Stück abbauen. Jeder Fill baut ein Stück ab, Fills kommen im Poisson-Modell mit \(\lambda = ${tex(c.lam)}\) pro Minute. Wie wahrscheinlich bist du nach ${mins(c.t)} fertig?</p>`,
          T`<p>You want to unwind a position of ${c.n} shares. Each fill removes one share, and in the Poisson model fills arrive at \(\lambda = ${tex(c.lam)}\) per minute. How likely are you to be done after ${mins(c.t)}?</p>`),
        answer,
        hints: [
          L(T`Fertig heißt: Der ${c.n}. Fill ist bis \(t = ${c.t}\) da, also \(N(${c.t}) \ge ${c.n}\).`, T`Done means: fill number ${c.n} has arrived by \(t = ${c.t}\), so \(N(${c.t}) \ge ${c.n}\).`),
          L(T`\(N(${c.t})\) ist Poisson-verteilt mit Mittelwert \(${tex(m)}\). Rechne über das Gegenereignis \(N(${c.t}) \le ${c.n - 1}\).`, T`\(N(${c.t})\) is Poisson with mean \(${tex(m)}\). Work via the complement \(N(${c.t}) \le ${c.n - 1}\).`)
        ],
        solution: L(T`\(P(S_${c.n} \le ${c.t}) = P(N(${c.t}) \ge ${c.n}) = 1 - e^{-${tex(m)}}\left(${terms}\right) \approx ${tex(answer, 3)}\).`,
          T`\(P(S_${c.n} \le ${c.t}) = P(N(${c.t}) \ge ${c.n}) = 1 - e^{-${tex(m)}}\left(${terms}\right) \approx ${tex(answer, 3)}\).`),
        mistakes: distinct(answer, [
          { value: Math.pow(m, c.n) / fact(c.n) * Math.exp(-m), message: L(T`Das ist \(P(N = ${c.n})\). Mit mehr Fills bist du auch fertig.`, T`That is \(P(N = ${c.n})\). With more fills you are done too.`) },
          { value: 1 - Math.exp(-m), message: L('Das ist nur die Chance auf den ersten Fill. Du brauchst alle Fills bis zum Ende der Zeit.', 'That is only the chance of the first fill. You need all the fills by the end of the time.') },
          { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit, noch nicht fertig zu sein.', 'That is the probability of not being done yet.') }
        ])
      };
    };

    // Small decision: the furthest quote that still unwinds in time.
    const mmUnwindChoice = (rng) => {
      const combos = [];
      [[3, 1.5, 0.75], [2, 1, 0.5], [2.4, 1.2, 0.6], [4, 2, 1]].forEach((rates) => [2, 3].forEach((n) => [3, 4, 5].forEach((t) => {
        const p = rates.map((lam) => atLeast(lam * t, n));
        if (p[0] >= 0.8 && p.every((x) => Math.abs(x - 0.8) >= 0.03)) combos.push({ rates, n, t, p });
      })));
      const c = rng.pick(combos);
      const best = Math.max(...c.p.map((x, i) => (x >= 0.8 ? i + 1 : 0)));
      const ticks = (d) => (d === 1 ? L('1 Tick', '1 tick') : L(d + ' Ticks', d + ' ticks'));
      return {
        type: 'choice',
        prompt: L(T`<p>Du musst ${c.n} Stück innerhalb von ${mins(c.t)} loswerden, mit mindestens 80 % Wahrscheinlichkeit. Je weiter deine Quote vom Mittelkurs steht, desto mehr verdienst du pro Fill, desto seltener wirst du aber gefüllt. Im Poisson-Modell kommen Fills mit ${num(c.rates[0])} (1 Tick entfernt), ${num(c.rates[1])} (2 Ticks) oder ${num(c.rates[2])} (3 Ticks) pro Minute. Welchen Abstand wählst du?</p>`,
          T`<p>You must get rid of ${c.n} shares within ${mins(c.t)}, with probability at least 80%. The further your quote is from the mid-price, the more you earn per fill, but the less often you are filled. In the Poisson model, fills arrive at ${num(c.rates[0])} (1 tick away), ${num(c.rates[1])} (2 ticks) or ${num(c.rates[2])} (3 ticks) per minute. Which distance do you choose?</p>`),
        options: [1, 2, 3].map((d) => ({
          value: String(d),
          label: ticks(d),
          why: d === best
            ? L('Der weiteste Abstand, der die 80 % noch schafft.', 'The furthest distance that still reaches 80%.')
            : c.p[d - 1] < 0.8
            ? L(T`Fertig mit \(P(N(${c.t}) \ge ${c.n}) \approx ${tex(c.p[d - 1], 3)}\) – unter 80 %.`, T`Done with \(P(N(${c.t}) \ge ${c.n}) \approx ${tex(c.p[d - 1], 3)}\) – below 80%.`)
            : L(T`Mit \(${tex(c.p[d - 1], 3)}\) sicher genug, aber eine weitere Quote verdient mehr pro Fill und reicht auch.`, T`Safe enough at \(${tex(c.p[d - 1], 3)}\), but a quote further out earns more per fill and is enough too.`)
        })),
        answer: String(best),
        hints: [
          L(T`Fertig bis \(t\) heißt \(N(t) \ge ${c.n}\); \(N(t)\) ist Poisson-verteilt mit Mittelwert \(\lambda t\).`, T`Done by \(t\) means \(N(t) \ge ${c.n}\); \(N(t)\) is Poisson with mean \(\lambda t\).`),
          L('Rechne die Wahrscheinlichkeit für jeden Abstand aus und nimm den weitesten, der 80 % schafft.', 'Work out the probability for each distance and take the furthest one that reaches 80%.')
        ],
        solution: L(c.p.map((x, i) => T`${ticks(i + 1)}: \(${tex(x, 3)}\)`).join(', ') + '. ' + T`Der weiteste Abstand mit mindestens 0,8 ist ${ticks(best)}.`,
          c.p.map((x, i) => T`${ticks(i + 1)}: \(${tex(x, 3)}\)`).join(', ') + '. ' + T`The furthest distance with at least 0.8 is ${ticks(best)}.`)
      };
    };

    SL.registerBridge(AREA, 2, {
      title: L('Ist ein Fill irgendwann überfällig?', 'Is a fill ever overdue?'),
      summary: L('Wartezeiten im Poisson-Modell sind gedächtnislos: Langes Warten macht einen Fill nicht wahrscheinlicher – eine Annahme, die du kennen und an Daten prüfen solltest.',
        'Waiting times in the Poisson model are memoryless: a long wait does not make a fill more likely – an assumption you should know and check against data.'),
      situation: L(T`<p>Deine Quote bekommt im Mittel alle 2 Minuten einen Fill, also \(\lambda = 0{,}5\) pro Minute. Seit 5 Minuten kam keiner. Ein Kollege meint: „Jetzt ist einer überfällig – lass die Quote stehen.“ Hat er recht?</p>`,
        T`<p>Your quote gets a fill every 2 minutes on average, so \(\lambda = 0.5\) per minute. None has come for 5 minutes. A colleague says: “One is overdue now – leave the quote where it is.” Is he right?</p>`),
      contributes: L(T`<p>Im Poisson-Modell ist die Wartezeit exponentialverteilt und gedächtnislos. Die Chance auf einen Fill in der nächsten Minute ist nach 5 Minuten Warten dieselbe wie am Anfang, \[1 - e^{-0{,}5} \approx ${tex(1 - Math.exp(-0.5), 3)},\] und im Mittel wartest du noch \(1/\lambda = 2\) Minuten. „Überfällig“ gibt es im Modell nicht. In einem echten Orderbuch rückst du allerdings in der Warteschlange nach vorn; das Modell ist der Maßstab, an dem du solche Effekte misst.</p>`,
        T`<p>In the Poisson model the waiting time is exponential and memoryless. After 5 minutes of waiting, the chance of a fill in the next minute is the same as at the start, \[1 - e^{-0.5} \approx ${tex(1 - Math.exp(-0.5), 3)},\] and on average you still wait \(1/\lambda = 2\) minutes. In the model nothing is “overdue”. In a real order book, though, you move up the queue; the model is the benchmark against which you measure such effects.</p>`),
      later: L(T`<p>In Prozesse 3 legst du die Fills von Bid und Ask zu einem Strom zusammen. Im Avellaneda–Stoikov-Modell in Prozesse 8 ist die Wartezeit auf den nächsten Fill exponentialverteilt, solange der Abstand deiner Quote zum Mittelkurs fest bleibt; verschiebst du die Quote, ändert sich die Fill-Rate.</p>`,
        T`<p>In Processes 3 you merge the fills at bid and ask into one stream. In the Avellaneda–Stoikov model in Processes 8, the waiting time for the next fill is exponential as long as your quote’s distance from the mid-price stays fixed; if you move the quote, the fill rate changes.</p>`),
      tasks: [mmOverdue, mmUnwind, mmUnwindChoice]
    });
  }
})(window.SL = window.SL || {});
