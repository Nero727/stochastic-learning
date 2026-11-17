/* Wahrscheinlichkeit, Level 4: Zufallsvariablen und Erwartungswert. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';
  const NS = 'http://www.w3.org/2000/svg';
  const CDOT = T` \cdot `;

  // ---------- Helpers ----------

  // Keeps only diagnosed mistakes that differ clearly from the answer and from each other.
  function mistakesFor(answer, list) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value)) return;
      if (Math.abs(m.value - answer) <= 0.015 * Math.abs(answer) + 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  // Amounts of money: "2,50 €" in German, "€2.50" in English, with a real minus sign.
  function euro(x) {
    const a = Math.abs(x);
    const s = Math.abs(a - Math.round(a)) < 1e-9 ? num(Math.round(a), 0) : SL.fmt.fixed(a, 2);
    return (x < -1e-9 ? '−' : '') + L(s + ' €', '€' + s);
  }

  // TeX number in brackets when negative (for products such as 200 · (−1)).
  const texP = (x, d) => (x < 0 ? '(' + tex(x, d) + ')' : tex(x, d));
  // "=" for results with at most four decimals, otherwise "≈" (TeX).
  const eq = (x) => (Math.abs(x * 10000 - Math.round(x * 10000)) < 1e-6 ? '=' : '\\approx');

  const range = (a, b) => {
    const out = [];
    for (let k = a; k <= b; k += 1) out.push(k);
    return out;
  };

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // A distribution as a two-row table: values k and probabilities P(name = k). Cells may hold TeX.
  function pmfTableHtml(name, values, cells) {
    return '<div class="table-scroll"><table class="two-way"><tbody><tr><th>' + T`\(k\)` + '</th>' +
      values.map((v) => '<td>' + v + '</td>').join('') + '</tr><tr><th>' + T`\(P(${name} = k)\)` + '</th>' +
      cells.map((c) => '<td>' + c + '</td>').join('') + '</tr></tbody></table></div>';
  }

  function pmfTable(el, name, values, cells) {
    el.appendChild(h('div', { html: pmfTableHtml(name, values, cells) }));
  }

  // Random variables on the 36 outcomes (red, blue) of two dice.
  const DICE_RV = {
    S: { f: (r, c) => r + c, label: L('S: Summe', 'S: sum') },
    M: { f: (r, c) => Math.max(r, c), label: L('M: Maximum', 'M: maximum') },
    D: { f: (r, c) => Math.abs(r - c), label: L('D: Abstand', 'D: distance') }
  };

  function diceCounts(f) {
    const counts = {};
    for (let r = 1; r <= 6; r += 1) {
      for (let c = 1; c <= 6; c += 1) {
        const v = f(r, c);
        counts[v] = (counts[v] || 0) + 1;
      }
    }
    return counts;
  }

  // ---------- Level widgets ----------

  // The 6×6 outcomes of two dice with the value of a random variable written into every cell.
  function valueGrid(el, f) {
    const grid = h('div', { class: 'dice-grid' }, h('div', { class: 'dg-corner' }));
    for (let c = 1; c <= 6; c += 1) grid.appendChild(h('div', { class: 'dg-head dg-col' }, W.FACES[c - 1]));
    for (let r = 1; r <= 6; r += 1) {
      grid.appendChild(h('div', { class: 'dg-head dg-row' }, W.FACES[r - 1]));
      for (let c = 1; c <= 6; c += 1) {
        const v = f(r, c);
        grid.appendChild(h('div', {
          class: 'dg-cell',
          style: 'font-size:0.95rem;font-weight:700',
          'aria-label': L('Rot ' + r + ', Blau ' + c + ': Wert ' + v, 'Red ' + r + ', blue ' + c + ': value ' + v)
        }, String(v)));
      }
    }
    el.appendChild(h('div', { class: 'dg-wrap' },
      h('div', { class: 'dg-axis' }, h('span', { class: 'dg-red' }, L('Zeilen: roter Würfel', 'Rows: red die')), '; ',
        h('span', { class: 'dg-blue' }, L('Spalten: blauer Würfel', 'Columns: blue die'))),
      grid));
  }

  const maxGrid = (el) => valueGrid(el, DICE_RV.M.f);
  const plainGrid = (el) => W.diceGrid(el, { mode: 'show', label: 'pair' });

  // The same 36 outcomes, switchable between several random variables.
  function variableGrid(el, keys) {
    const holder = h('div');
    const control = SL.ui.segmented({ options: keys.map((k) => ({ value: k, label: DICE_RV[k].label })), value: keys[0], onChange: draw });
    el.append(control.el, holder);
    function draw(k) {
      clear(holder);
      valueGrid(holder, DICE_RV[k].f);
    }
    draw(keys[0]);
  }

  // Bar chart of the distribution of a dice random variable; the number above each bar counts outcomes.
  function dicePmfChart(el, key) {
    const counts = diceCounts(DICE_RV[key].f);
    const xs = Object.keys(counts).map(Number).sort((a, b) => a - b);
    const chart = SL.Chart(chartBox(el), {
      x: [xs[0] - 0.7, xs[xs.length - 1] + 0.7],
      y: [0, 13 / 36],
      height: 190,
      xTicks: xs,
      yTicks: [0, 3 / 36, 6 / 36, 9 / 36, 12 / 36],
      yFormat: (v) => Math.round(v * 36) + '/36',
      xLabel: L('Wert von ', 'value of ') + key,
      yLabel: L('Wahrscheinlichkeit', 'probability')
    });
    chart.bars(xs.map((x) => ({ x, y: counts[x] / 36 })), { cls: 'c-emp', width: 0.6 });
    xs.forEach((x) => chart.text(x, counts[x] / 36 + 0.025, String(counts[x]), { anchor: 'middle' }));
    el.appendChild(h('p', { class: 'muted small' }, L('Über jedem Balken: Anzahl der Ergebnisse (von 36).', 'Above each bar: number of outcomes (out of 36).')));
  }

  function dicePmfSwitch(el, keys) {
    const holder = h('div');
    const control = SL.ui.segmented({ options: keys.map((k) => ({ value: k, label: DICE_RV[k].label })), value: keys[0], onChange: draw });
    el.append(control.el, holder);
    function draw(k) {
      clear(holder);
      dicePmfChart(holder, k);
    }
    draw(keys[0]);
  }

  /*
   * A seesaw: each probability stands as a weight at its value on a beam that rests on a support.
   * The pull to the right minus the pull to the left is the sum of (x − support) · P(X = x) = E[X] − support,
   * so the beam is level exactly when the support stands at E[X].
   * opts: { values, probs, labels?, ticks?, range?, support: { min, max, step, value } }  – the slider moves the support;
   *   or  { values, probs, ticks?, range?, mode?, tail: { index, min, max, value, label, format } } – the slider moves
   *       one value and the support follows E[X]; `mode` marks the most likely value.
   */
  function seesaw(el, opts) {
    const values = opts.values.slice();
    const probs = opts.probs;
    const pMax = Math.max.apply(null, probs);
    let support = opts.support ? opts.support.value : 0;
    if (opts.tail) values[opts.tail.index] = opts.tail.value;
    const control = opts.tail
      ? SL.ui.slider({
        label: opts.tail.label, min: opts.tail.min, max: opts.tail.max, step: 1, value: opts.tail.value, format: opts.tail.format,
        onInput: (v) => { values[opts.tail.index] = v; draw(); }
      })
      : SL.ui.slider({
        label: L('Position der Stütze', 'Position of the support'), min: opts.support.min, max: opts.support.max, step: opts.support.step,
        value: opts.support.value, format: (v) => num(v, 2),
        onInput: (v) => { support = v; draw(); }
      });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    el.append(control.el, box, stats);
    if (opts.tail) {
      el.appendChild(SL.ui.legend([
        { cls: 'c-theory', label: L('Stütze bei E[X]', 'support at E[X]') },
        { cls: 'c-alt', label: L('häufigster Wert', 'most likely value') }
      ]));
    }

    function draw() {
      clear(box);
      const e = values.reduce((s, v, i) => s + v * probs[i], 0);
      const f = opts.tail ? e : support;
      const lo = Math.min.apply(null, values);
      const hi = Math.max.apply(null, values);
      const pad = Math.max(0.6, 0.08 * (hi - lo));
      const xr = opts.range || [lo - pad, hi + pad];
      const chart = SL.Chart(box, {
        x: xr, y: [-0.55 * pMax, 1.45 * pMax], height: 220, xTicks: opts.ticks || values,
        yAxis: false, grid: false, margin: { left: 16, right: 16, top: 8, bottom: 26 }
      });
      const svg = chart.svg;
      const pull = e - f;
      const level = opts.tail ? true : Math.abs(pull) < opts.support.step / 2 - 1e-9;
      const xf = chart.px(f);
      const y0 = chart.py(0);
      const left = chart.px(Math.max(xr[0], Math.min(lo, f) - pad * 0.5));
      const right = chart.px(Math.min(xr[1], Math.max(hi, f) + pad * 0.5));
      // The end of the beam moves at most 28 px, so the weights stay inside the picture.
      const reach = Math.max(xf - left, right - xf, 1);
      const tilt = level ? 0 : Math.sign(pull) * Math.min(1, (4 * Math.abs(pull)) / (xr[1] - xr[0])) * (28 / reach);
      const yAt = (x) => y0 + tilt * (x - xf);
      if (opts.mode !== undefined) chart.vline(opts.mode, { cls: 'c-alt' });
      svg.appendChild(svgEl('line', { class: 'segment c-muted', x1: left, y1: yAt(left), x2: right, y2: yAt(right) }));
      const xs = values.map((v) => chart.px(v));
      let gap = Infinity;
      for (let i = 0; i < xs.length; i += 1) {
        for (let j = i + 1; j < xs.length; j += 1) gap = Math.min(gap, Math.abs(xs[i] - xs[j]));
      }
      const w = Math.max(6, Math.min(26, 0.6 * gap));
      values.forEach((v, i) => {
        const x = xs[i];
        const base = yAt(x);
        const tall = y0 - chart.py(probs[i]);
        svg.appendChild(svgEl('rect', { class: 'bar c-emp', x: x - w / 2, y: base - tall, width: w, height: tall }));
        if (opts.labels) svg.appendChild(svgEl('text', { class: 'chart-note', x, y: base - tall - 5, 'text-anchor': 'middle' }, opts.labels[i]));
      });
      const cls = opts.tail ? 'c-theory' : (level ? 'c-ok' : 'c-theory');
      svg.appendChild(svgEl('polygon', { class: 'dot ' + cls, points: xf + ',' + (y0 + 1) + ' ' + (xf - 10) + ',' + (y0 + 20) + ' ' + (xf + 10) + ',' + (y0 + 20) }));

      if (opts.tail) {
        stats.textContent = L('Seltene Auszahlung ' + euro(values[opts.tail.index]) + '; häufigster Wert ' + euro(opts.mode) + '; Erwartungswert E[X] = ' + euro(e),
          'Rare payout ' + euro(values[opts.tail.index]) + '; most likely value ' + euro(opts.mode) + '; expected value E[X] = ' + euro(e));
      } else if (level) {
        stats.textContent = L('Im Gleichgewicht – die Stütze steht bei ' + num(f, 2) + '.', 'Balanced – the support is at ' + num(f, 2) + '.');
      } else if (pull > 0) {
        stats.textContent = L('Die Wippe kippt nach rechts: Rechts der Stütze ziehen die Gewichte stärker.', 'The seesaw tips to the right: the weights right of the support pull harder.');
      } else {
        stats.textContent = L('Die Wippe kippt nach links: Links der Stütze ziehen die Gewichte stärker.', 'The seesaw tips to the left: the weights left of the support pull harder.');
      }
    }
    draw();
  }

  // Many rolls of two dice: the relative frequencies of M approach the staircase 1/36, 3/36, …, 11/36.
  function maxFrequencies(el, api) {
    const TARGET = 1000;
    const KS = [1, 2, 3, 4, 5, 6];
    const counts = [0, 0, 0, 0, 0, 0, 0];
    let n = 0;
    let last = null;
    const lastBox = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Wurf', '1 roll'), () => roll(1)),
        SL.ui.button(L('100 Würfe', '100 rolls'), () => roll(100), 'btn-primary'),
        SL.ui.button(L('1000 Würfe', '1000 rolls'), () => roll(1000))),
      lastBox, box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('deine relative Häufigkeit', 'your relative frequency') },
        { cls: 'c-theory', label: L('Wahrscheinlichkeit', 'probability') }
      ]),
      stats, goal);

    function roll(m) {
      for (let i = 0; i < m; i += 1) {
        const r = api.rng.int(1, 6);
        const b = api.rng.int(1, 6);
        counts[Math.max(r, b)] += 1;
        last = [r, b];
      }
      n += m;
      draw();
      if (n >= TARGET) api.done();
    }

    function draw() {
      clear(lastBox);
      if (last) {
        lastBox.append(h('span', { class: 'muted small' }, L('Letzter Wurf: ', 'Last roll: ')), W.dice(last, ['die-red', 'die-blue']),
          h('span', { class: 'sim-verdict is-hit' }, 'M = ' + Math.max(last[0], last[1])));
      }
      clear(box);
      const shares = KS.map((k) => (n ? counts[k] / n : 0));
      const top = Math.max(0.4, Math.max.apply(null, shares)) * 1.08;
      const chart = SL.Chart(box, { x: [0.3, 6.7], y: [0, top], height: 190, xTicks: KS, yFormat: (v) => pct(v, 0), xLabel: L('Wert von M', 'value of M') });
      if (n) chart.bars(KS.map((k, i) => ({ x: k, y: shares[i] })), { cls: 'c-emp', width: 0.6 });
      chart.segments(KS.map((k) => ({ x1: k - 0.38, x2: k + 0.38, y: (2 * k - 1) / 36, cls: 'c-theory' })));
      stats.textContent = n
        ? L(n + ' Würfe; Anteil M = 6: ' + pct(counts[6] / n, 1) + ' (Wahrscheinlichkeit ' + pct(11 / 36, 1) + '); Anteil M = 1: ' + pct(counts[1] / n, 1) + ' (' + pct(1 / 36, 1) + ')',
          n + ' rolls; share of M = 6: ' + pct(counts[6] / n, 1) + ' (probability ' + pct(11 / 36, 1) + '); share of M = 1: ' + pct(counts[1] / n, 1) + ' (' + pct(1 / 36, 1) + ')')
        : L('Noch nicht gewürfelt.', 'No rolls yet.');
      goal.textContent = n < TARGET
        ? L('Noch ' + (TARGET - n) + ' Würfe bis zum Ziel von ' + TARGET + '.', (TARGET - n) + ' more rolls to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // The die game: the running average payout per round settles near 3.5.
  function runningAverage(el, api) {
    const TARGET = 300;
    const rolls = [];
    let total = 0;
    const lastBox = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const stats = h('p', { class: 'sim-stats' });
    const box = h('div', { class: 'chart-wrap' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Runde', '1 round'), () => play(1)),
        SL.ui.button(L('10 Runden', '10 rounds'), () => play(10)),
        SL.ui.button(L('100 Runden', '100 rounds'), () => play(100), 'btn-primary')),
      lastBox, stats, box, goal);

    function play(m) {
      for (let i = 0; i < m; i += 1) {
        const v = api.rng.int(1, 6);
        rolls.push(v);
        total += v;
      }
      draw();
      if (rolls.length >= TARGET) api.done();
    }

    function draw() {
      const n = rolls.length;
      clear(lastBox);
      if (n) lastBox.append(h('span', { class: 'muted small' }, L('Letzte Runden: ', 'Latest rounds: ')), W.dice(rolls.slice(-6)));
      stats.textContent = n
        ? L(n + ' Runden; ausgezahlt ' + euro(total) + '; Durchschnitt pro Runde ' + num(total / n, 2) + ' €',
          n + ' rounds; paid out ' + euro(total) + '; average per round €' + num(total / n, 2))
        : L('Noch keine Runde gespielt.', 'No rounds played yet.');
      clear(box);
      const points = [];
      const step = Math.max(1, Math.floor(n / 300));
      let cum = 0;
      for (let i = 0; i < n; i += 1) {
        cum += rolls[i];
        if (i % step === 0 || i === n - 1) points.push([i + 1, cum / (i + 1)]);
      }
      SL.Chart(box, {
        x: [0, Math.max(20, n)], y: [1, 6], height: 190, yTicks: [1, 2, 3, 4, 5, 6],
        xLabel: L('Anzahl Runden', 'number of rounds'), yLabel: L('Durchschnitt in €', 'average in €')
      })
        .hline(3.5, { cls: 'c-theory', label: num(3.5, 1) })
        .line(points, { cls: 'c-emp' });
      goal.textContent = n < TARGET
        ? L('Noch ' + (TARGET - n) + ' Runden bis zum Ziel von ' + TARGET + '.', (TARGET - n) + ' more rounds to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Strategy A: +1 € on 99 % of days, −150 € on 1 %. Whole years of 250 trading days, as running totals.
  const DAYS = 250;
  const YEAR_LOSS = 1 - (Math.pow(0.99, DAYS) + DAYS * 0.01 * Math.pow(0.99, DAYS - 1));

  function strategyYears(el, api) {
    const TARGET = 5;
    const years = [];
    const box = h('div', { class: 'chart-wrap' });
    const lastStats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const allStats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Jahr simulieren', 'Simulate 1 year'), () => run(1), 'btn-primary'),
        SL.ui.button(L('10 Jahre', '10 years'), () => run(10))),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('letztes Jahr', 'latest year') },
        { cls: 'c-muted', label: L('frühere Jahre', 'earlier years') }
      ]),
      lastStats, allStats, goal);

    function year() {
      let total = 0;
      let losses = 0;
      const path = [[0, 0]];
      for (let d = 1; d <= DAYS; d += 1) {
        if (api.rng.bernoulli(0.01)) {
          total -= 150;
          losses += 1;
        } else {
          total += 1;
        }
        path.push([d, total]);
      }
      return { path, losses, total };
    }

    function run(m) {
      for (let i = 0; i < m; i += 1) years.push(year());
      draw();
      if (years.length >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const shown = years.slice(-5);
      let lo = -160;
      let hi = 260;
      shown.forEach((y) => y.path.forEach((p) => {
        lo = Math.min(lo, p[1]);
        hi = Math.max(hi, p[1]);
      }));
      const chart = SL.Chart(box, { x: [0, DAYS], y: [lo - 20, hi + 20], height: 210, xLabel: L('Handelstag', 'trading day'), yLabel: L('Gewinn in €', 'profit in €') });
      chart.hline(0, { cls: 'c-muted' });
      shown.forEach((y, i) => chart.line(y.path, { cls: i === shown.length - 1 ? 'c-emp' : 'c-muted' }));
      if (!years.length) {
        lastStats.textContent = L('Noch kein Jahr simuliert.', 'No year simulated yet.');
        allStats.textContent = '';
      } else {
        const last = years[years.length - 1];
        const neg = years.filter((y) => y.total < 0).length;
        const avg = years.reduce((s, y) => s + y.total, 0) / years.length;
        lastStats.textContent = L('Letztes Jahr: ' + (DAYS - last.losses) + ' Gewinntage, ' + last.losses + (last.losses === 1 ? ' Verlusttag' : ' Verlusttage') + '; Ergebnis ' + euro(last.total),
          'Latest year: ' + (DAYS - last.losses) + ' winning days, ' + last.losses + (last.losses === 1 ? ' losing day' : ' losing days') + '; result ' + euro(last.total));
        allStats.textContent = L(years.length + (years.length === 1 ? ' Jahr' : ' Jahre') + '; davon ' + neg + ' im Minus; Durchschnitt ' + euro(avg) + ' pro Jahr (erwartet: ' + euro(DAYS * -0.51) + ')',
          years.length + (years.length === 1 ? ' year' : ' years') + '; ' + neg + ' of them in the red; average ' + euro(avg) + ' per year (expected: ' + euro(DAYS * -0.51) + ')');
      }
      goal.textContent = years.length < TARGET
        ? L('Noch ' + (TARGET - years.length) + ' Jahre bis zum Ziel von ' + TARGET + '.', (TARGET - years.length) + ' more years to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Fills on the bid (X) and on the ask (Y) in one minute, depending on the state of the market.
  function scenarioTable(el) {
    el.appendChild(h('div', { class: 'table-scroll' }, SL.ui.statTable(
      [L('Markt', 'Market'), L('Wahrsch.', 'Prob.'), 'X', 'Y', 'X + Y'],
      [
        [L('ruhig', 'quiet'), num(0.5), '0', '0', '0'],
        [L('lebhaft', 'busy'), num(0.3), '2', '1', '3'],
        [L('einseitig', 'one-sided'), num(0.2), '0', '3', '3']
      ])));
  }

  const M_CELLS = [1, 3, 5, 7, 9, 11].map((k) => T`\(\tfrac{${k}}{36}\)`);
  const maxTable = (el) => pmfTable(el, 'M', [1, 2, 3, 4, 5, 6], M_CELLS);
  const fillsTable = (cells) => (el) => pmfTable(el, 'N', [0, 1, 2, 3], cells.map((c) => (typeof c === 'number' ? num(c) : c)));

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'w4-zufallsvariable',
    area: AREA,
    level: 4,
    order: 1,
    title: L('Zufallsvariablen', 'Random variables'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Spiel: Du wirfst zwei Würfel, einen <span class="dg-red">roten</span> und einen <span class="dg-blue">blauen</span>. Ausgezahlt wird die <strong>größere</strong> der beiden Augenzahlen in Euro.</p><p>Welche Auszahlung kommt deiner Meinung nach am häufigsten vor?</p>',
          '<p>A game: you roll two dice, a <span class="dg-red">red</span> one and a <span class="dg-blue">blue</span> one. You are paid the <strong>larger</strong> of the two numbers in euros.</p><p>Which payout do you think comes up most often?</p>'),
        options: [
          { value: 'one', label: L('1 €', '€1'), why: L('Eine mutige Wahl – wir zählen gleich nach.', 'A bold choice – we’ll count shortly.') },
          { value: 'middle', label: L('Etwas in der Mitte: 3 € oder 4 €', 'Something in the middle: €3 or €4'), why: L('So tippen viele – bei der Augensumme ist ja auch die 7 in der Mitte am häufigsten. Ob das hier auch so ist, prüfen wir gleich.', 'Many people guess this – after all, with the sum of the dice the 7 in the middle is the most frequent. We’ll check whether that holds here too.') },
          { value: 'six', label: L('6 €', '€6'), why: L('Spannend – prüfen wir es gleich.', 'Interesting – let’s check it shortly.') },
          { value: 'same', label: L('Alle gleich oft', 'All equally often'), why: L('Auf einem Würfel ist jede Augenzahl gleich wahrscheinlich. Ob das auch für die größere von zweien gilt, prüfen wir gleich.', 'On one die every number is equally likely. Whether that also holds for the larger of two, we’ll check shortly.') }
        ],
        explain: L('Um das zu klären, schreiben wir zu jedem der 36 Ergebnisse seine Auszahlung.', 'To settle this, we’ll write down the payout for each of the 36 outcomes.')
      },
      {
        type: 'choice',
        given: L('Spiel: Du wirfst einen roten und einen blauen Würfel; ausgezahlt wird die größere der beiden Augenzahlen in Euro.',
          'Game: you roll a red and a blue die; you are paid the larger of the two numbers in euros.'),
        body: L('<p>Die Würfel zeigen <span class="dg-red">rot 2</span> und <span class="dg-blue">blau 5</span>. Wie viel bekommst du?</p>',
          '<p>The dice show <span class="dg-red">red 2</span> and <span class="dg-blue">blue 5</span>. How much do you get?</p>'),
        widget: (el) => el.appendChild(W.dice([2, 5], ['die-red', 'die-blue'])),
        options: [
          { value: 2, label: L('2 €', '€2'), why: L('Das ist die kleinere Augenzahl. Ausgezahlt wird die größere.', 'That is the smaller number. You are paid the larger one.') },
          { value: 5, label: L('5 €', '€5') },
          { value: 7, label: L('7 €', '€7'), why: L('Das ist die Augensumme. Ausgezahlt wird nur die größere Augenzahl.', 'That is the sum of the dice. You are paid only the larger number.') }
        ],
        answer: 5,
        layout: 'grid',
        explain: L(T`<p>5 €. Jedes Ergebnis legt die Auszahlung eindeutig fest: \((2,5)\) bringt 5 € – und \((5,2)\) ebenfalls.</p>`,
          T`<p>€5. Each outcome fixes the payout completely: \((2,5)\) pays €5 – and so does \((5,2)\).</p>`)
      },
      {
        type: 'select',
        given: L('Spiel: Du wirfst einen roten und einen blauen Würfel; ausgezahlt wird die größere der beiden Augenzahlen in Euro.',
          'Game: you roll a red and a blue die; you are paid the larger of the two numbers in euros.'),
        body: L('<p>Markiere alle Ergebnisse (rot, blau), bei denen du genau <strong>2 €</strong> bekommst.</p>', '<p>Mark all outcomes (red, blue) that pay exactly <strong>€2</strong>.</p>'),
        cellLabel: 'pair',
        answer: (r, c) => Math.max(r, c) === 2,
        hint: L('Kein Würfel darf mehr als 2 zeigen, und mindestens einer muss die 2 zeigen.', 'Neither die may show more than 2, and at least one must show the 2.'),
        explain: L(T`<p>Drei Ergebnisse: \((1,2)\), \((2,1)\) und \((2,2)\).</p>`, T`<p>Three outcomes: \((1,2)\), \((2,1)\) and \((2,2)\).</p>`)
      },
      {
        type: 'choice',
        title: L('Zufallsvariablen', 'Random variables'),
        body: L('<p>Das Gitter zeigt die Auszahlung für jedes der 36 Ergebnisse. Eine Regel, die jedem Ergebnis eine Zahl zuordnet, heißt <strong>Zufallsvariable</strong>. Diese hier nennen wir M (wie Maximum).</p><p>Was ist an M eigentlich zufällig?</p>',
          '<p>The grid shows the payout for each of the 36 outcomes. A rule that attaches a number to each outcome is called a <strong>random variable</strong>. We call this one M (for maximum).</p><p>What is actually random about M?</p>'),
        widget: maxGrid,
        options: [
          { value: 'outcome', label: L('Welches Ergebnis eintritt – die Regel selbst steht fest', 'Which outcome occurs – the rule itself is fixed') },
          { value: 'rule', label: L('Die Regel – mal zählt die größere, mal die kleinere Zahl', 'The rule – sometimes the larger number counts, sometimes the smaller'), why: L('Die Regel ist fest: immer die größere Augenzahl. Zufällig ist nur, welches Feld der Wurf trifft.', 'The rule is fixed: always the larger number. Only which cell the roll lands on is random.') },
          { value: 'nothing', label: L('Nichts – M ist nur eine Tabelle', 'Nothing – M is just a table'), why: L('Die Tabelle steht fest, aber vor dem Wurf weißt du nicht, welches Feld eintritt – also auch nicht, welchen Wert M annimmt.', 'The table is fixed, but before the roll you don’t know which cell will occur – so you don’t know which value M will take.') }
        ],
        answer: 'outcome',
        explain: L('<p>Eine Zufallsvariable ist eine feste Regel „Ergebnis → Zahl“. Der Zufall steckt allein im Ergebnis. Zufallsvariablen bekommen Großbuchstaben: M, S, X, …</p>',
          '<p>A random variable is a fixed rule “outcome → number”. The randomness lies entirely in the outcome. Random variables get capital letters: M, S, X, …</p>')
      },
      {
        type: 'select',
        given: L('M ist die Auszahlung im Würfelspiel: die größere der beiden Augenzahlen (rot, blau) in Euro.',
          'M is the payout in the dice game: the larger of the two numbers (red, blue) in euros.'),
        body: L(T`<p>Das Ereignis „die Auszahlung ist 4 €“ schreibt man kurz \(\{M = 4\}\): die Menge aller Ergebnisse, bei denen M den Wert 4 annimmt.</p><p>Markiere \(\{M = 4\}\).</p>`,
          T`<p>The event “the payout is €4” is written \(\{M = 4\}\) for short: the set of all outcomes for which M takes the value 4.</p><p>Mark \(\{M = 4\}\).</p>`),
        cellLabel: 'pair',
        answer: (r, c) => Math.max(r, c) === 4,
        hint: L('Mindestens ein Würfel zeigt 4, keiner zeigt mehr als 4.', 'At least one die shows 4, neither shows more than 4.'),
        explain: L(T`<p>Sieben Felder, ein Winkel im Gitter: \((4,1), (4,2), (4,3), (4,4)\) und \((1,4), (2,4), (3,4)\).</p>`,
          T`<p>Seven cells, an L-shape in the grid: \((4,1), (4,2), (4,3), (4,4)\) and \((1,4), (2,4), (3,4)\).</p>`)
      },
      {
        type: 'number',
        given: L('M ist die Auszahlung im Würfelspiel: die größere der beiden Augenzahlen (rot, blau) in Euro.',
          'M is the payout in the dice game: the larger of the two numbers (red, blue) in euros.'),
        body: L(T`<p>Wie wahrscheinlich ist \(\{M = 4\}\)? Man schreibt kurz \(P(M = 4)\).</p>`, T`<p>How likely is \(\{M = 4\}\)? For short, we write \(P(M = 4)\).</p>`),
        widget: (el) => W.diceGrid(el, { mode: 'show', label: 'pair', classFor: (r, c) => (Math.max(r, c) === 4 ? 'is-a' : '') }),
        answer: 7 / 36,
        answerText: L('7/36 ≈ 0,194', '7/36 ≈ 0.194'),
        mistakes: [
          { value: 1 / 6, message: L('Die sechs möglichen Auszahlungen sind nicht gleich wahrscheinlich – zähle die Felder.', 'The six possible payouts are not equally likely – count the cells.') },
          { value: 8 / 36, message: L('Das Feld (4,4) gehört zur Zeile und zur Spalte, zählt aber nur einmal.', 'The cell (4,4) belongs to the row and to the column, but counts only once.') }
        ],
        scaffold: {
          body: L(T`<p>Wie viele der 36 gleich wahrscheinlichen Felder gehören zu \(\{M = 4\}\)?</p>`, T`<p>How many of the 36 equally likely cells belong to \(\{M = 4\}\)?</p>`),
          options: [
            { value: 4, label: '4', why: L('Zähle auch die Spalte: (1,4), (2,4), (3,4).', 'Count the column too: (1,4), (2,4), (3,4).') },
            { value: 7, label: '7' },
            { value: 8, label: '8', why: L('(4,4) zählt nur einmal.', '(4,4) counts only once.') }
          ],
          answer: 7,
          explain: L('Sieben Felder von 36.', 'Seven cells out of 36.')
        },
        explain: L(T`<p>\(P(M = 4) = \tfrac{7}{36} \approx 0{,}194\).</p>`, T`<p>\(P(M = 4) = \tfrac{7}{36} \approx 0.194\).</p>`)
      },
      {
        type: 'number',
        given: L('M ist die Auszahlung im Würfelspiel: die größere der beiden Augenzahlen (rot, blau) in Euro.',
          'M is the payout in the dice game: the larger of the two numbers (red, blue) in euros.'),
        body: L(T`<p>Und wie wahrscheinlich ist die höchste Auszahlung, \(P(M = 6)\)?</p>`, T`<p>And how likely is the highest payout, \(P(M = 6)\)?</p>`),
        widget: maxGrid,
        answer: 11 / 36,
        answerText: L('11/36 ≈ 0,306', '11/36 ≈ 0.306'),
        mistakes: [
          { value: 1 / 6, message: L('Das gilt für einen einzelnen Würfel. Hier reicht es, wenn einer der beiden die 6 zeigt.', 'That holds for a single die. Here it is enough if either of the two shows the 6.') },
          { value: 12 / 36, message: L('Das Feld (6,6) zählt nur einmal.', 'The cell (6,6) counts only once.') },
          { value: 1 / 36, message: L('Das ist nur das Feld (6,6). Es reicht, wenn ein Würfel die 6 zeigt.', 'That is only the cell (6,6). It is enough if one die shows the 6.') }
        ],
        explain: L(T`<p>Elf Felder – die letzte Zeile und die letzte Spalte: \(P(M = 6) = \tfrac{11}{36} \approx 0{,}306\).</p><p>Für \(M = 1, 2, \dots, 6\) sind es 1, 3, 5, 7, 9 und 11 Felder. Die 6 ist also die häufigste Auszahlung – hattest du das am Anfang vermutet?</p>`,
          T`<p>Eleven cells – the last row and the last column: \(P(M = 6) = \tfrac{11}{36} \approx 0.306\).</p><p>For \(M = 1, 2, \dots, 6\) there are 1, 3, 5, 7, 9 and 11 cells. So 6 is the most frequent payout – did you guess that at the start?</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Auf denselben 36 Ergebnissen kann man viele Zufallsvariablen festlegen, zum Beispiel die Augensumme S, das Maximum M oder den Abstand D = |rot − blau|. Schalte unten um.</p><p>Welche Werte liefert das Ergebnis (1,6)?</p>',
          '<p>Many random variables can be defined on the same 36 outcomes, for example the sum S, the maximum M or the distance D = |red − blue|. Switch between them below.</p><p>Which values does the outcome (1,6) give?</p>'),
        widget: (el) => variableGrid(el, ['S', 'M', 'D']),
        options: [
          { value: 'right', label: T`\(S = 7,\ M = 6,\ D = 5\)` },
          { value: 'neg', label: T`\(S = 7,\ M = 6,\ D = -5\)`, why: L('Der Abstand hat kein Vorzeichen: |1 − 6| = 5.', 'The distance has no sign: |1 − 6| = 5.') },
          { value: 'min', label: T`\(S = 7,\ M = 1,\ D = 5\)`, why: L('M ist die größere der beiden Augenzahlen, also 6.', 'M is the larger of the two numbers, so 6.') }
        ],
        answer: 'right',
        explain: L('<p>Ein Ergebnis, drei Zahlen. Jede Zufallsvariable fasst das Ergebnis auf ihre Weise zusammen – je nachdem, was dich interessiert.</p>',
          '<p>One outcome, three numbers. Each random variable sums up the outcome in its own way – depending on what you care about.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Eine Zufallsvariable muss nicht von Würfeln kommen. Ein Market Maker kauft eine Aktie für 99 €. Morgen steht der Kurs bei 98 €, 100 € oder 103 €. Sein Gewinn G ist der Kurs von morgen minus 99 €.</p><p>Welche Werte kann G annehmen?</p>',
          '<p>A random variable need not come from dice. A market maker buys a share for €99. Tomorrow the price is €98, €100 or €103. His profit G is tomorrow’s price minus €99.</p><p>Which values can G take?</p>'),
        options: [
          { value: 'g', label: L('−1 €, 1 € und 4 €', '−€1, €1 and €4') },
          { value: 'price', label: L('98 €, 100 € und 103 €', '€98, €100 and €103'), why: L('Das sind die möglichen Kurse. G ist der Gewinn: Kurs minus 99 €.', 'Those are the possible prices. G is the profit: price minus €99.') },
          { value: 'pos', label: L('0 €, 1 € und 4 €', '€0, €1 and €4'), why: L('Bei 98 € macht er Verlust: 98 − 99 = −1. Zufallsvariablen dürfen negativ sein.', 'At €98 he makes a loss: 98 − 99 = −1. Random variables may be negative.') }
        ],
        answer: 'g',
        explain: L('<p>G nimmt die Werte −1, 1 und 4 an; ein negativer Wert ist ein Verlust. Der Gewinn eines Trades ist für einen Market Maker die wichtigste Zufallsvariable überhaupt.</p>',
          '<p>G takes the values −1, 1 and 4; a negative value is a loss. For a market maker, the profit of a trade is the most important random variable of all.</p>')
      },
      {
        type: 'number',
        given: L('Ein Market Maker kauft eine Aktie für 99 €; sein Gewinn G ist der Kurs von morgen minus 99 €.',
          'A market maker buys a share for €99; his profit G is tomorrow’s price minus €99.'),
        body: L(T`<p>Die Kurse 98 €, 100 € und 103 € haben die Wahrscheinlichkeiten 0,3, 0,5 und 0,2. Wie wahrscheinlich macht der Market Maker Gewinn – wie groß ist also \(P(G > 0)\)?</p>`,
          T`<p>The prices €98, €100 and €103 have probabilities 0.3, 0.5 and 0.2. How likely is the market maker to make a profit – that is, what is \(P(G > 0)\)?</p>`),
        answer: 0.7,
        mistakes: [
          { value: 0.2, message: L('Auch bei 100 € gewinnt er: G = 1 > 0.', 'He also gains at €100: G = 1 > 0.') },
          { value: 0.3, message: L(T`Das ist \(P(G < 0)\), die Wahrscheinlichkeit für einen Verlust.`, T`That is \(P(G < 0)\), the probability of a loss.`) },
          { value: 0.5, message: L('Auch bei 103 € gewinnt er.', 'He also gains at €103.') }
        ],
        scaffold: {
          body: L(T`<p>Bei welchen Kursen ist \(G > 0\)?</p>`, T`<p>At which prices is \(G > 0\)?</p>`),
          options: [
            { value: 'both', label: L('100 € und 103 €', '€100 and €103') },
            { value: 'top', label: L('nur 103 €', 'only €103'), why: L('Bei 100 € ist G = 1, also auch positiv.', 'At €100, G = 1, which is positive too.') },
            { value: 'low', label: L('98 € und 100 €', '€98 and €100'), why: L('Bei 98 € ist G = −1 – ein Verlust.', 'At €98, G = −1 – a loss.') }
          ],
          answer: 'both',
          explain: L('Genau – dort ist G = 1 bzw. G = 4.', 'Exactly – there G = 1 and G = 4.')
        },
        explain: L(T`<p>\(\{G > 0\}\) tritt bei 100 € und 103 € ein: \(P(G > 0) = 0{,}5 + 0{,}2 = 0{,}7\). Die Kurse schließen sich gegenseitig aus, darum darf man addieren.</p>`,
          T`<p>\(\{G > 0\}\) happens at €100 and €103: \(P(G > 0) = 0.5 + 0.2 = 0.7\). The prices exclude each other, so you may add.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine faire Münze wird dreimal geworfen. X ist die Anzahl von Kopf. Wie groß ist \(P(X = 2)\)?</p>`,
          T`<p>A fair coin is tossed three times. X is the number of heads. What is \(P(X = 2)\)?</p>`),
        answer: 3 / 8,
        answerText: L('3/8 = 0,375', '3/8 = 0.375'),
        mistakes: [
          { value: 1 / 4, message: L('X kann 0, 1, 2 oder 3 sein – aber diese vier Werte sind nicht gleich wahrscheinlich. Zähle die 8 Folgen.', 'X can be 0, 1, 2 or 3 – but these four values are not equally likely. Count the 8 sequences.') },
          { value: 1 / 8, message: L(T`Das ist eine einzelne Folge. Zu \(\{X = 2\}\) gehören mehrere.`, T`That is a single sequence. Several belong to \(\{X = 2\}\).`) }
        ],
        explain: L(T`<p>\(\{X = 2\} = \{KKZ, KZK, ZKK\}\): 3 von 8 gleich wahrscheinlichen Folgen, also \(\tfrac38\).</p>`,
          T`<p>\(\{X = 2\} = \{HHT, HTH, THH\}\): 3 of 8 equally likely sequences, so \(\tfrac38\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwei Würfel, \(D = |\text{rot} - \text{blau}|\) ist der Abstand der Augenzahlen. Wie groß ist \(P(D = 2)\)?</p>`,
          T`<p>Two dice, \(D = |\text{red} - \text{blue}|\) is the distance between the numbers. What is \(P(D = 2)\)?</p>`),
        widget: plainGrid,
        answer: 8 / 36,
        answerText: L('8/36 = 2/9 ≈ 0,222', '8/36 = 2/9 ≈ 0.222'),
        mistakes: [
          { value: 4 / 36, message: L('(1,3) und (3,1) sind verschiedene Ergebnisse – beide haben den Abstand 2.', '(1,3) and (3,1) are different outcomes – both have distance 2.') },
          { value: 1 / 6, message: L('Die sechs Abstände 0 bis 5 sind nicht gleich wahrscheinlich.', 'The six distances 0 to 5 are not equally likely.') }
        ],
        explain: L(T`<p>\((1,3), (2,4), (3,5), (4,6)\) und umgekehrt \((3,1), (4,2), (5,3), (6,4)\): \(\tfrac{8}{36} \approx 0{,}222\).</p>`,
          T`<p>\((1,3), (2,4), (3,5), (4,6)\) and the other way round \((3,1), (4,2), (5,3), (6,4)\): \(\tfrac{8}{36} \approx 0.222\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2 ----------

  SL.registerCardLesson({
    id: 'w4-verteilung',
    area: AREA,
    level: 4,
    order: 2,
    title: L('Verteilungen als Tabellen und Bilder', 'Distributions as tables and pictures'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Beim Maximum M zweier Würfel kennst du schon zwei Anzahlen: 1 Ergebnis liefert M = 1, und 11 Ergebnisse liefern M = 6.</p><p>Zeichnest du für jeden Wert von M einen Balken, so hoch wie seine Wahrscheinlichkeit – wie sieht das Bild aus?</p>',
          '<p>For the maximum M of two dice you already know two counts: 1 outcome gives M = 1, and 11 outcomes give M = 6.</p><p>If you draw a bar for each value of M, as tall as its probability – what does the picture look like?</p>'),
        options: [
          { value: 'stairs', label: L('Eine Treppe, die nach rechts ansteigt', 'A staircase rising to the right'), why: L('Gute Intuition – wir bauen das Bild gleich Stufe für Stufe.', 'Good intuition – we’ll build the picture step by step.') },
          { value: 'peak', label: L('Ein Berg mit Gipfel in der Mitte, wie bei der Augensumme', 'A hill with its peak in the middle, like the sum of the dice'), why: L('Bei der Augensumme stimmt das. Ob es beim Maximum auch so ist, sehen wir gleich.', 'For the sum that’s true. Whether it holds for the maximum too, we’ll see shortly.') },
          { value: 'flat', label: L('Alle Balken gleich hoch', 'All bars equally tall'), why: L('Dann wären alle Werte gleich wahrscheinlich. Prüfen wir es.', 'Then all values would be equally likely. Let’s check.') }
        ],
        explain: L('Dafür brauchen wir alle sechs Anzahlen.', 'For that we need all six counts.')
      },
      {
        type: 'number',
        body: L('<p>Das Gitter zeigt M für jedes Ergebnis. Wie viele der 36 Ergebnisse liefern M = 5?</p>', '<p>The grid shows M for each outcome. How many of the 36 outcomes give M = 5?</p>'),
        widget: maxGrid,
        answer: 9,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Zähle die Felder, in denen eine 5 steht.', 'Count the cells that show a 5.'),
        mistakes: [
          { value: 10, message: L('Das Feld (5,5) gehört zur Zeile und zur Spalte, zählt aber nur einmal.', 'The cell (5,5) belongs to the row and to the column, but counts only once.') },
          { value: 5, message: L('Das ist nur die Zeile 5. Auch in der Spalte 5 stehen Fünfen.', 'That is only row 5. There are fives in column 5 too.') }
        ],
        explain: L('<p>Neun Felder. Die Anzahlen für M = 1, 2, …, 6 sind also 1, 3, 5, 7, 9, 11 – jede Stufe um 2 höher.</p>',
          '<p>Nine cells. So the counts for M = 1, 2, …, 6 are 1, 3, 5, 7, 9, 11 – each step 2 higher.</p>')
      },
      {
        type: 'number',
        title: L('Die Verteilung', 'The distribution'),
        body: L(T`<p>Die Tabelle listet jeden Wert von M mit seiner Wahrscheinlichkeit. So eine Tabelle heißt <strong>Verteilung</strong> von M.</p><p>Wie groß ist die Summe aller Wahrscheinlichkeiten, \(\sum_{k=1}^{6} P(M = k)\)?</p>`,
          T`<p>The table lists each value of M with its probability. Such a table is called the <strong>distribution</strong> of M.</p><p>What is the sum of all the probabilities, \(\sum_{k=1}^{6} P(M = k)\)?</p>`),
        widget: maxTable,
        answer: 1,
        mistakes: [
          { value: 36, message: L('Das ist die Summe der Anzahlen. Jede Wahrscheinlichkeit ist aber Anzahl geteilt durch 36.', 'That is the sum of the counts. But each probability is the count divided by 36.') },
          { value: 6, message: L('Es gibt sechs Werte – gefragt ist aber die Summe ihrer Wahrscheinlichkeiten.', 'There are six values – but the question asks for the sum of their probabilities.') }
        ],
        explain: L(T`<p>\(\tfrac{1 + 3 + 5 + 7 + 9 + 11}{36} = \tfrac{36}{36} = 1\). Kein Zufall: Jedes der 36 Ergebnisse liefert genau einen Wert von M und wird darum genau einmal gezählt.</p>`,
          T`<p>\(\tfrac{1 + 3 + 5 + 7 + 9 + 11}{36} = \tfrac{36}{36} = 1\). No coincidence: each of the 36 outcomes gives exactly one value of M and is therefore counted exactly once.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Als Bild: ein Balken pro Wert, so hoch wie seine Wahrscheinlichkeit. Beim Maximum M entsteht die Treppe. Schalte um auf die Augensumme S und den Abstand D = |rot − blau|.</p><p>Welcher Wert von D ist am wahrscheinlichsten?</p>',
          '<p>As a picture: one bar per value, as tall as its probability. For the maximum M you get the staircase. Switch to the sum S and the distance D = |red − blue|.</p><p>Which value of D is the most likely?</p>'),
        widget: (el) => dicePmfSwitch(el, ['M', 'S', 'D']),
        options: [
          { value: 0, label: 'D = 0', why: L('D = 0 heißt Pasch – nur 6 Ergebnisse. Schalte auf D und vergleiche die Balken.', 'D = 0 means doubles – only 6 outcomes. Switch to D and compare the bars.') },
          { value: 1, label: 'D = 1' },
          { value: 5, label: 'D = 5', why: L('D = 5 gibt es nur bei (1,6) und (6,1).', 'D = 5 happens only for (1,6) and (6,1).') }
        ],
        answer: 1,
        layout: 'grid',
        explain: L('<p>D = 1 hat 10 Ergebnisse: (1,2), (2,1), (2,3), (3,2), … Jede Zufallsvariable hat ihr eigenes Bild: eine Treppe bei M, ein Dach bei S, bei D ein kurzer Anstieg und ein langer Abfall.</p>',
          '<p>D = 1 has 10 outcomes: (1,2), (2,1), (2,3), (3,2), … Each random variable has its own picture: a staircase for M, a roof for S, and for D a short rise followed by a long fall.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Lies am Bild ab: Wie groß ist \(P(M \le 2)\), die Wahrscheinlichkeit für höchstens 2 €?</p>`, T`<p>Read it off the picture: what is \(P(M \le 2)\), the probability of at most €2?</p>`),
        widget: (el) => dicePmfChart(el, 'M'),
        answer: 4 / 36,
        answerText: L('4/36 = 1/9 ≈ 0,111', '4/36 = 1/9 ≈ 0.111'),
        mistakes: [
          { value: 3 / 36, message: L(T`Das ist nur \(P(M = 2)\). „Höchstens 2“ schließt \(M = 1\) ein.`, T`That is only \(P(M = 2)\). “At most 2” includes \(M = 1\).`) },
          { value: 1 / 36, message: L('Das ist nur M = 1. „Höchstens 2“ umfasst zwei Balken.', 'That is only M = 1. “At most 2” covers two bars.') }
        ],
        scaffold: {
          body: L('<p>Welche Werte von M gehören zu „höchstens 2“?</p>', '<p>Which values of M belong to “at most 2”?</p>'),
          options: [
            { value: 'both', label: L('1 und 2', '1 and 2') },
            { value: 'two', label: L('nur 2', 'only 2'), why: L('„Höchstens 2“ heißt: 2 oder weniger.', '“At most 2” means: 2 or less.') },
            { value: 'up', label: L('2 bis 6', '2 to 6'), why: L('Das wäre „mindestens 2“.', 'That would be “at least 2”.') }
          ],
          answer: 'both',
          explain: L('Zwei Balken: M = 1 und M = 2.', 'Two bars: M = 1 and M = 2.')
        },
        explain: L(T`<p>Zwei Balken: \(P(M = 1) + P(M = 2) = \tfrac{1}{36} + \tfrac{3}{36} = \tfrac{4}{36}\). Verschiedene Werte schließen sich aus – darum darf man Balken addieren.</p>`,
          T`<p>Two bars: \(P(M = 1) + P(M = 2) = \tfrac{1}{36} + \tfrac{3}{36} = \tfrac{4}{36}\). Different values exclude each other – that is why you may add bars.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Eine deiner Quotes bekommt in einer Minute N Fills. Aus langer Beobachtung kennst du fast die ganze Verteilung; mehr als 3 Fills kommen nie vor. Welche Wahrscheinlichkeit fehlt in der Tabelle?</p>',
          '<p>One of your quotes gets N fills in a minute. From long observation you know almost the whole distribution; more than 3 fills never happen. Which probability is missing from the table?</p>'),
        widget: fillsTable([0.5, 0.3, '?', 0.05]),
        answer: 0.15,
        mistakes: [{ value: 0.85, message: L('Das ist die Summe der bekannten Werte. Gesucht ist, was bis 1 fehlt.', 'That is the sum of the known values. You want what is missing up to 1.') }],
        scaffold: {
          body: L('<p>Was ergeben alle Wahrscheinlichkeiten einer Verteilung zusammen?</p>', '<p>What do all the probabilities of a distribution add up to?</p>'),
          options: [
            { value: 1, label: '1' },
            { value: 100, label: '100', why: L('Nur in Prozent: 100 %. Als Zahl ist es 1.', 'Only in percent: 100%. As a number it is 1.') },
            { value: 'dep', label: L('Kommt auf die Tabelle an', 'Depends on the table'), why: L('Bei jeder Verteilung ist es dasselbe: Irgendein Wert tritt sicher ein.', 'It is the same for every distribution: some value is certain to occur.') }
          ],
          answer: 1,
          explain: L('Genau: Irgendein Wert tritt sicher ein.', 'Exactly: some value is certain to occur.')
        },
        explain: L(T`<p>\(P(N = 2) = 1 - (0{,}5 + 0{,}3 + 0{,}05) = 0{,}15\).</p>`, T`<p>\(P(N = 2) = 1 - (0.5 + 0.3 + 0.05) = 0.15\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Jede Zeile gibt die Wahrscheinlichkeiten für die Werte 0, 1 und 2 einer Zufallsvariable an. Welche Zeile kann eine Verteilung sein?</p>',
          '<p>Each row gives the probabilities for the values 0, 1 and 2 of a random variable. Which row can be a distribution?</p>'),
        options: [
          { value: 'over', label: L('0,2; 0,5; 0,4', '0.2; 0.5; 0.4'), why: L('Die Summe ist 1,1 – sicherer als sicher geht nicht.', 'The sum is 1.1 – nothing can be more than certain.') },
          { value: 'neg', label: L('0,6; −0,1; 0,5', '0.6; −0.1; 0.5'), why: L('Die Summe ist 1, aber eine Wahrscheinlichkeit kann nicht negativ sein.', 'The sum is 1, but a probability cannot be negative.') },
          { value: 'ok', label: L('0,25; 0,25; 0,5', '0.25; 0.25; 0.5') }
        ],
        answer: 'ok',
        explain: L('<p>Zwei Regeln für jede Verteilung: Jede Wahrscheinlichkeit liegt zwischen 0 und 1, und alle zusammen ergeben 1.</p>',
          '<p>Two rules for every distribution: each probability lies between 0 and 1, and together they add up to 1.</p>')
      },
      {
        type: 'number',
        body: L('<p>Du hast 200 Minuten lang gezählt: 90-mal 0 Fills, 70-mal 1 Fill, 30-mal 2 Fills und 10-mal 3 Fills. Schätze daraus P(N = 1).</p>',
          '<p>You counted for 200 minutes: 0 fills 90 times, 1 fill 70 times, 2 fills 30 times and 3 fills 10 times. Use this to estimate P(N = 1).</p>'),
        answer: 0.35,
        mistakes: [
          { value: 70, message: L('Das ist die Anzahl der Minuten. Für die Wahrscheinlichkeit teilst du durch alle 200 Minuten.', 'That is the number of minutes. For the probability, divide by all 200 minutes.') },
          { value: 70 / 110, message: L('Teile durch alle 200 Minuten, nicht nur durch die Minuten mit Fills.', 'Divide by all 200 minutes, not only by the minutes with fills.') }
        ],
        explain: L(T`<p>\(\tfrac{70}{200} = 0{,}35\). Relative Häufigkeiten aus vielen Beobachtungen schätzen die Wahrscheinlichkeiten – die Idee aus Level 1. Die ganze geschätzte Verteilung: 0,45; 0,35; 0,15; 0,05.</p>`,
          T`<p>\(\tfrac{70}{200} = 0.35\). Relative frequencies from many observations estimate the probabilities – the idea from level 1. The whole estimated distribution: 0.45; 0.35; 0.15; 0.05.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Umgekehrt geht es auch: Wirf zwei Würfel sehr oft und notiere jedes Mal M. Die blauen Balken zeigen, wie oft jeder Wert bisher vorkam (relative Häufigkeit), die orangen Striche die Wahrscheinlichkeiten. Würfle mindestens 1000-mal.</p>',
          '<p>It works the other way round too: roll two dice very often and note M each time. The blue bars show how often each value has occurred so far (relative frequency), the orange lines show the probabilities. Roll at least 1000 times.</p>'),
        widget: maxFrequencies,
        explain: L('Mit vielen Würfen landen die blauen Balken fast genau auf den orangen Strichen.', 'With many rolls the blue bars end up almost exactly at the orange lines.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Zwei Würfel werden mindestens 1000-mal geworfen, und jedes Mal wird das Maximum M notiert; verglichen werden die relativen Häufigkeiten der Werte 1 bis 6 mit ihren Wahrscheinlichkeiten.',
          'Simulation: two dice are rolled at least 1000 times, and the maximum M is noted each time; the relative frequencies of the values 1 to 6 are compared with their probabilities.'),
        body: L('<p>Was hast du in der Simulation beobachtet?</p>', '<p>What did you observe in the simulation?</p>'),
        options: [
          { value: 'match', label: L('Die Häufigkeiten nähern sich der Treppe 1/36, 3/36, …, 11/36', 'The frequencies approach the staircase 1/36, 3/36, …, 11/36') },
          { value: 'flat', label: L('Die Balken werden mit der Zeit gleich hoch', 'Over time the bars become equally tall'), why: L('Die Treppe bleibt: M = 6 kommt auf Dauer etwa elfmal so oft wie M = 1.', 'The staircase stays: in the long run M = 6 comes up about eleven times as often as M = 1.') },
          { value: 'jump', label: L('Die Balken springen auch nach 1000 Würfen noch stark', 'The bars still jump a lot after 1000 rolls'), why: L('Am Anfang springen sie, doch mit vielen Würfen werden die Ausschläge klein.', 'At first they jump, but with many rolls the swings get small.') }
        ],
        answer: 'match',
        explain: L(T`<p>Die Verteilung sagt voraus, wie oft jeder Wert auf lange Sicht vorkommt – so wie \(P(\text{Kopf}) = \tfrac12\) beim Münzwurf.</p>`,
          T`<p>The distribution predicts how often each value comes up in the long run – just like \(P(\text{heads}) = \tfrac12\) for a coin.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine Zufallsvariable X hat diese Verteilung. Wie groß ist \(P(X \ge 2)\)?</p>`, T`<p>A random variable X has this distribution. What is \(P(X \ge 2)\)?</p>`),
        widget: (el) => pmfTable(el, 'X', [0, 1, 2, 3], [num(0.2), num(0.35), '?', num(0.15)]),
        answer: 0.45,
        mistakes: [
          { value: 0.3, message: L(T`Das ist nur \(P(X = 2)\). „Mindestens 2“ umfasst auch \(X = 3\).`, T`That is only \(P(X = 2)\). “At least 2” includes \(X = 3\) as well.`) },
          { value: 0.15, message: L(T`Das ist nur \(P(X = 3)\). Der fehlende Wert für \(X = 2\) gehört dazu.`, T`That is only \(P(X = 3)\). The missing value for \(X = 2\) belongs to it too.`) },
          { value: 0.55, message: L(T`Das ist \(P(X \le 1)\), das Gegenereignis.`, T`That is \(P(X \le 1)\), the complement.`) }
        ],
        explain: L(T`<p>Fehlender Wert: \(P(X = 2) = 1 - (0{,}2 + 0{,}35 + 0{,}15) = 0{,}3\). Also \(P(X \ge 2) = 0{,}3 + 0{,}15 = 0{,}45\) – oder direkt \(1 - P(X \le 1) = 1 - 0{,}55\).</p>`,
          T`<p>Missing value: \(P(X = 2) = 1 - (0.2 + 0.35 + 0.15) = 0.3\). So \(P(X \ge 2) = 0.3 + 0.15 = 0.45\) – or directly \(1 - P(X \le 1) = 1 - 0.55\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Zwei Würfel. Y ist die <strong>kleinere</strong> der beiden Augenzahlen (das Minimum). Wie groß ist P(Y = 1)?</p>',
          '<p>Two dice. Y is the <strong>smaller</strong> of the two numbers (the minimum). What is P(Y = 1)?</p>'),
        widget: plainGrid,
        answer: 11 / 36,
        answerText: L('11/36 ≈ 0,306', '11/36 ≈ 0.306'),
        mistakes: [
          { value: 1 / 36, message: L('Das ist nur (1,1). Es reicht, wenn ein Würfel die 1 zeigt.', 'That is only (1,1). It is enough if one die shows the 1.') },
          { value: 1 / 6, message: L('Das gilt für einen Würfel. Hier reicht es, wenn einer der beiden die 1 zeigt.', 'That holds for one die. Here it is enough if either of the two shows the 1.') },
          { value: 12 / 36, message: L('(1,1) zählt nur einmal.', '(1,1) counts only once.') }
        ],
        explain: L(T`<p>\(\{Y = 1\}\): erste Zeile und erste Spalte, 11 Felder – das Spiegelbild von \(\{M = 6\}\). Also \(P(Y = 1) = \tfrac{11}{36}\).</p>`,
          T`<p>\(\{Y = 1\}\): first row and first column, 11 cells – the mirror image of \(\{M = 6\}\). So \(P(Y = 1) = \tfrac{11}{36}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3 ----------

  SL.registerCardLesson({
    id: 'w4-schwerpunkt',
    area: AREA,
    level: 4,
    order: 3,
    title: L('Der Erwartungswert als Schwerpunkt', 'Expectation as a centre of mass'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Ein Spiel: Du wirfst einen fairen Würfel und bekommst die Augenzahl in Euro. Du spielst 1000 Runden. Wie viel bekommst du im Schnitt pro Runde? Schätze.</p>',
          '<p>A game: you roll a fair die and get the number shown in euros. You play 1000 rounds. How much do you get per round on average? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 1, max: 6, step: 0.1, value: 3, format: (v) => L(num(v, 1) + ' €', '€' + num(v, 1)) },
        feedback(v) {
          const tip = v >= 5.5 || v <= 1.5
            ? L(' Bedenke: Hohe und niedrige Augenzahlen kommen gleich oft.', ' Keep in mind: high and low numbers come up equally often.')
            : '';
          return L('Deine Schätzung: <strong>' + num(v, 1) + ' €</strong> pro Runde. Gleich prüfst du sie mit einer Simulation.',
            'Your estimate: <strong>€' + num(v, 1) + '</strong> per round. You’ll check it with a simulation shortly.') + tip;
        }
      },
      {
        type: 'number',
        given: L('Spiel: Du wirfst einen fairen Würfel und bekommst die Augenzahl in Euro.', 'Game: you roll a fair die and get the number shown in euros.'),
        body: L('<p>Angenommen, in 6 Runden kommt jede Augenzahl genau einmal: 1, 2, 3, 4, 5, 6. Wie viel hast du dann im Schnitt pro Runde bekommen?</p>',
          '<p>Suppose that in 6 rounds every number comes up exactly once: 1, 2, 3, 4, 5, 6. How much did you get per round on average?</p>'),
        answer: 3.5,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 21, message: L('Das ist die Summe aller sechs Runden. Teile noch durch 6.', 'That is the total of all six rounds. Now divide by 6.') },
          { value: 3, message: L('Die Mitte zwischen 1 und 6 ist nicht 3, sondern (1 + 6)/2.', 'The middle between 1 and 6 is not 3 but (1 + 6)/2.') }
        ],
        explain: L(T`<p>\(\tfrac{1 + 2 + 3 + 4 + 5 + 6}{6} = \tfrac{21}{6} = 3{,}5\) € pro Runde.</p>`, T`<p>\(\tfrac{1 + 2 + 3 + 4 + 5 + 6}{6} = \tfrac{21}{6} = 3.5\) euros per round.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>In echt kommt nicht jede Augenzahl gleich oft. Spiele viele Runden: Die blaue Kurve zeigt deinen bisherigen Durchschnitt pro Runde. Spiele mindestens 300 Runden.</p>',
          '<p>In reality, the numbers don’t come up equally often. Play many rounds: the blue curve shows your average per round so far. Play at least 300 rounds.</p>'),
        widget: runningAverage,
        explain: L('Anfangs schwankt der Durchschnitt stark, dann wird er ruhiger.', 'At first the average swings a lot, then it settles down.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Spiel: Du wirfst einen fairen Würfel und bekommst die Augenzahl in Euro; die Simulation zeigt deinen bisherigen Durchschnitt pro Runde über viele Runden.',
          'Game: you roll a fair die and get the number shown in euros; the simulation shows your average per round so far, over many rounds.'),
        body: L('<p>Wo pendelt sich dein Durchschnitt pro Runde ein, wenn du immer weiterspielst?</p>', '<p>Where does your average per round settle if you keep playing?</p>'),
        options: [
          { value: 3.5, label: L('Bei etwa 3,50 €', 'At about €3.50') },
          { value: 3, label: L('Bei etwa 3 €', 'At about €3'), why: L('Schau noch einmal auf die Kurve: Sie pendelt um 3,5, nicht um 3.', 'Look at the curve again: it settles around 3.5, not 3.') },
          { value: 6, label: L('Immer näher an 6 €', 'Closer and closer to €6'), why: L('6 € ist nur die höchste Auszahlung. Im Durchschnitt mischen sich alle Augenzahlen.', '€6 is only the highest payout. On average, all the numbers mix.') },
          { value: 'never', label: L('Er beruhigt sich nie', 'It never settles'), why: L('Mit mehr Runden werden die Ausschläge kleiner – die Kurve beruhigt sich.', 'With more rounds the swings get smaller – the curve settles down.') }
        ],
        answer: 3.5,
        explain: L(T`<p>Dieser langfristige Durchschnitt heißt <strong>Erwartungswert</strong> der Zufallsvariable X (der Augenzahl). Man schreibt \(E[X]\), hier also \(E[X] = 3{,}5\).</p>`,
          T`<p>This long-run average is called the <strong>expected value</strong> (or expectation) of the random variable X (the number shown). It is written \(E[X]\), so here \(E[X] = 3.5\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein anderes Spiel: Mit Wahrscheinlichkeit ½ bekommst du 0 €, mit ¼ bekommst du 2 € und mit ¼ bekommst du 8 €.</p><p>Du spielst 100 Runden, und jede Auszahlung kommt genau so oft wie erwartet. Wie viel bekommst du <strong>insgesamt</strong>?</p>',
          '<p>Another game: with probability ½ you get €0, with ¼ you get €2 and with ¼ you get €8.</p><p>You play 100 rounds, and each payout comes up exactly as often as expected. How much do you get <strong>in total</strong>?</p>'),
        answer: 250,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: '€',
        hint: L('Etwa 50 Runden bringen 0 €, 25 Runden 2 € und 25 Runden 8 €.', 'About 50 rounds pay €0, 25 rounds pay €2 and 25 rounds pay €8.'),
        mistakes: [
          { value: 10, message: L('Das ist 0 + 2 + 8 – jede Auszahlung einmal. In 100 Runden kommen sie verschieden oft vor.', 'That is 0 + 2 + 8 – each payout once. In 100 rounds they come up different numbers of times.') },
          { value: 50, message: L('Das sind nur die 25 Runden mit 2 €. Die 25 Runden mit 8 € fehlen.', 'That is only the 25 rounds with €2. The 25 rounds with €8 are missing.') },
          { value: 200, message: L('Das sind nur die 25 Runden mit 8 €. Die 25 Runden mit 2 € fehlen.', 'That is only the 25 rounds with €8. The 25 rounds with €2 are missing.') }
        ],
        explain: L(T`<p>\(50 \cdot 0 + 25 \cdot 2 + 25 \cdot 8 = 0 + 50 + 200 = 250\) €.</p>`, T`<p>\(50 \cdot 0 + 25 \cdot 2 + 25 \cdot 8 = 0 + 50 + 200 = 250\) euros.</p>`)
      },
      {
        type: 'number',
        given: L('In den betrachteten 100 Runden beträgt die Gesamtauszahlung 250 €.',
          'In the 100 rounds considered, the total payout is €250.'),
        body: L('<p>Wie viel ist das im Schnitt <strong>pro Runde</strong>?</p>', '<p>How much is that <strong>per round</strong> on average?</p>'),
        answer: 2.5,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 10 / 3, message: L('Das ist der einfache Durchschnitt (0 + 2 + 8)/3. Die Auszahlungen kommen aber verschieden oft vor.', 'That is the plain average (0 + 2 + 8)/3. But the payouts come up different numbers of times.') },
          { value: 250, message: L('Das ist die Summe über 100 Runden. Teile noch durch 100.', 'That is the total over 100 rounds. Now divide by 100.') },
          { value: 2, message: L('2 € ist der mittlere der drei Werte. Die seltene 8 € zieht den Schnitt aber nach oben.', '€2 is the middle one of the three values. But the rare €8 pulls the average up.') }
        ],
        scaffold: {
          body: L('<p>Durch welche Zahl teilst du die 250 €?</p>', '<p>Which number do you divide the €250 by?</p>'),
          options: [
            { value: 100, label: '100' },
            { value: 3, label: '3', why: L('Es gibt drei mögliche Auszahlungen – aber du hast 100 Runden gespielt.', 'There are three possible payouts – but you played 100 rounds.') },
            { value: 10, label: '10', why: L('Teile durch die Anzahl der Runden.', 'Divide by the number of rounds.') }
          ],
          answer: 100,
          explain: L('Durch die 100 Runden.', 'By the 100 rounds.')
        },
        explain: L(T`<p>\(\tfrac{250}{100} = 2{,}5\) €. Die 100 kürzt sich weg – rechne also gleich mit den Wahrscheinlichkeiten:</p>\[E[X] = 0 \cdot \tfrac12 + 2 \cdot \tfrac14 + 8 \cdot \tfrac14 = 2{,}5.\]<p>Allgemein wird jeder Wert mit seiner Wahrscheinlichkeit gewichtet: \(E[X] = \sum_x x \cdot P(X = x)\). Die Summe läuft über alle Werte x, die X annehmen kann.</p>`,
          T`<p>\(\tfrac{250}{100} = 2.5\) euros. The 100 cancels out – so you can work with the probabilities straight away:</p>\[E[X] = 0 \cdot \tfrac12 + 2 \cdot \tfrac14 + 8 \cdot \tfrac14 = 2.5.\]<p>In general, each value is weighted by its probability: \(E[X] = \sum_x x \cdot P(X = x)\). The sum runs over all values x that X can take.</p>`)
      },
      {
        type: 'choice',
        title: L('Der Schwerpunkt', 'The centre of mass'),
        body: L('<p>Dieselbe Verteilung als Wippe: Auf dem Balken stehen die Gewichte ½, ¼ und ¼ an den Stellen 0, 2 und 8. Verschiebe die orange Stütze, bis die Wippe im Gleichgewicht ist.</p><p>Wo liegt der Gleichgewichtspunkt?</p>',
          '<p>The same distribution as a seesaw: the weights ½, ¼ and ¼ stand on the beam at the positions 0, 2 and 8. Move the orange support until the seesaw balances.</p><p>Where is the balance point?</p>'),
        widget: (el) => seesaw(el, { values: [0, 2, 8], probs: [0.5, 0.25, 0.25], labels: ['½', '¼', '¼'], ticks: range(0, 8), support: { min: 0, max: 8, step: 0.1, value: 4 } }),
        options: [
          { value: 2, label: '2', why: L('Bei 2 kippt die Wippe nach rechts: Das Gewicht bei 8 sitzt weit außen und hat einen langen Hebel.', 'At 2 the seesaw tips to the right: the weight at 8 sits far out and has a long lever.') },
          { value: 2.5, label: L('2,5', '2.5') },
          { value: 4, label: '4', why: L('Bei 4, der Mitte zwischen 0 und 8, kippt sie nach links: Das schwere Gewicht ½ steht bei 0.', 'At 4, the middle between 0 and 8, it tips to the left: the heavy weight ½ stands at 0.') }
        ],
        answer: 2.5,
        layout: 'grid',
        explain: L(T`<p>Die Wippe balanciert genau bei \(E[X] = 2{,}5\). Der Erwartungswert ist der <strong>Schwerpunkt</strong> der Verteilung: Weit außen liegende Werte ziehen stark, auch wenn sie selten sind.</p>`,
          T`<p>The seesaw balances exactly at \(E[X] = 2.5\). The expected value is the <strong>centre of mass</strong> of the distribution: values far out pull hard, even when they are rare.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zu den Fills N deiner Quote pro Minute. Wie viele Fills pro Minute bekommst du im Schnitt, also wie groß ist \(E[N]\)?</p>`,
          T`<p>Back to the fills N of your quote per minute. How many fills per minute do you get on average – that is, what is \(E[N]\)?</p>`),
        widget: fillsTable([0.5, 0.3, 0.15, 0.05]),
        answer: 0.75,
        percentHint: false,
        mistakes: [
          { value: 1.5, message: L('Das ist der einfache Durchschnitt von 0, 1, 2 und 3. Die Werte kommen aber verschieden oft vor.', 'That is the plain average of 0, 1, 2 and 3. But the values come up different numbers of times.') },
          { value: 1, message: L('Das ist die Summe der Wahrscheinlichkeiten. Jede muss noch mit ihrem Wert malgenommen werden.', 'That is the sum of the probabilities. Each one still has to be multiplied by its value.') },
          { value: 0, message: L('0 ist der wahrscheinlichste Wert – der Schwerpunkt liegt trotzdem weiter rechts.', '0 is the most likely value – but the centre of mass lies further to the right.') }
        ],
        scaffold: {
          body: L('<p>Welcher Summand gehört zum Wert N = 2?</p>', '<p>Which term belongs to the value N = 2?</p>'),
          options: [
            { value: 'times', label: L(T`\(2 \cdot 0{,}15\)`, T`\(2 \cdot 0.15\)`) },
            { value: 'plus', label: L(T`\(2 + 0{,}15\)`, T`\(2 + 0.15\)`), why: L('Wert und Wahrscheinlichkeit werden multipliziert, nicht addiert.', 'Value and probability are multiplied, not added.') },
            { value: 'only', label: L(T`\(0{,}15\)`, T`\(0.15\)`), why: L('Der Wert 2 fehlt: Er bestimmt, wie stark dieses Gewicht zieht.', 'The value 2 is missing: it decides how hard this weight pulls.') }
          ],
          answer: 'times',
          explain: L('Wert mal Wahrscheinlichkeit.', 'Value times probability.')
        },
        explain: L(T`<p>\(E[N] = 0 \cdot 0{,}5 + 1 \cdot 0{,}3 + 2 \cdot 0{,}15 + 3 \cdot 0{,}05 = 0{,}75\). In 100 Minuten erwartest du also etwa 75 Fills.</p>`,
          T`<p>\(E[N] = 0 \cdot 0.5 + 1 \cdot 0.3 + 2 \cdot 0.15 + 3 \cdot 0.05 = 0.75\). So in 100 minutes you expect about 75 fills.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Beim Würfelspiel ist \(E[X] = 3{,}5\) €. Kann der Erwartungswert ein Wert sein, den X nie annimmt?</p>`,
          T`<p>In the die game, \(E[X] = 3.5\) euros. Can the expected value be a value that X never takes?</p>`),
        options: [
          { value: 'yes', label: L('Ja – 3,50 € wird in keiner einzelnen Runde ausgezahlt', 'Yes – €3.50 is never paid out in a single round') },
          { value: 'no', label: L('Nein – der Erwartungswert ist immer der wahrscheinlichste Wert', 'No – the expected value is always the most likely value'), why: L('Bei den Fills war 0 am wahrscheinlichsten, der Erwartungswert aber 0,75. Und beim Würfel ist 3,5 gar keine Augenzahl.', 'For the fills, 0 was the most likely value, but the expected value was 0.75. And 3.5 is not even a number on a die.') },
          { value: 'unfair', label: L('Nur bei unfairen Würfeln', 'Only with unfair dice'), why: L('Gerade beim fairen Würfel ist E[X] = 3,5 – eine Zahl, die nie oben liegt.', 'It is exactly the fair die that has E[X] = 3.5 – a number that never comes up.') }
        ],
        answer: 'yes',
        explain: L('<p>„Erwartet“ heißt: im Durchschnitt über viele Wiederholungen – nicht: in einer einzelnen Runde zu erwarten. Darum geht es in der letzten Lektion dieses Levels.</p>',
          '<p>“Expected” means: on average over many repetitions – not: to be expected in a single round. That is the topic of the last lesson of this level.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Für das Maximum M zweier Würfel kennst du die Verteilung. Wie groß ist \(E[M]\)?</p>`, T`<p>You know the distribution of the maximum M of two dice. What is \(E[M]\)?</p>`),
        widget: maxTable,
        answer: 161 / 36,
        answerText: L('161/36 ≈ 4,47', '161/36 ≈ 4.47'),
        percentHint: false,
        mistakes: [
          { value: 3.5, message: L('Das ist der Erwartungswert eines einzelnen Würfels. Das Maximum ist im Schnitt größer.', 'That is the expected value of a single die. The maximum is larger on average.') },
          { value: 6, message: L('Das ist der wahrscheinlichste Wert, nicht der Schwerpunkt.', 'That is the most likely value, not the centre of mass.') },
          { value: 1, message: L('Das ist die Summe der Wahrscheinlichkeiten. Jede muss mit ihrem Wert malgenommen werden.', 'That is the sum of the probabilities. Each must be multiplied by its value.') }
        ],
        explain: L(T`<p>\(E[M] = \tfrac{1 \cdot 1 + 2 \cdot 3 + 3 \cdot 5 + 4 \cdot 7 + 5 \cdot 9 + 6 \cdot 11}{36} = \tfrac{161}{36} \approx 4{,}47\). Das Maximum ist im Schnitt fast einen Euro mehr wert als ein einzelner Würfel.</p>`,
          T`<p>\(E[M] = \tfrac{1 \cdot 1 + 2 \cdot 3 + 3 \cdot 5 + 4 \cdot 7 + 5 \cdot 9 + 6 \cdot 11}{36} = \tfrac{161}{36} \approx 4.47\). On average the maximum is worth almost one euro more than a single die.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Gratislos gewinnt 10 € mit Wahrscheinlichkeit 0,05 und 2 € mit Wahrscheinlichkeit 0,2; sonst gibt es nichts. Wie hoch ist der erwartete Gewinn?</p>',
          '<p>A free ticket wins €10 with probability 0.05 and €2 with probability 0.2; otherwise you get nothing. What is the expected win?</p>'),
        answer: 0.9,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 4, message: L('Das ist der einfache Durchschnitt von 0, 2 und 10. Gewichte jeden Wert mit seiner Wahrscheinlichkeit.', 'That is the plain average of 0, 2 and 10. Weight each value by its probability.') },
          { value: 6, message: L('Das ist der Durchschnitt von 2 und 10 – ohne Gewichte.', 'That is the average of 2 and 10 – without weights.') },
          { value: 0.25, message: L('Das ist die Wahrscheinlichkeit, überhaupt etwas zu gewinnen.', 'That is the probability of winning anything at all.') },
          { value: 12, message: L('Das ist die Summe der Gewinne. Gewichte sie mit ihren Wahrscheinlichkeiten.', 'That is the sum of the prizes. Weight them by their probabilities.') }
        ],
        explain: L(T`<p>\(10 \cdot 0{,}05 + 2 \cdot 0{,}2 + 0 \cdot 0{,}75 = 0{,}5 + 0{,}4 = 0{,}9\) €.</p>`, T`<p>\(10 \cdot 0.05 + 2 \cdot 0.2 + 0 \cdot 0.75 = 0.5 + 0.4 = 0.9\) euros.</p>`)
      }
    ]
  });

  // ---------- Lesson 4 ----------

  const SUM_VALUES = range(2, 12);
  const SUM_PROBS = SUM_VALUES.map((s) => (6 - Math.abs(s - 7)) / 36);

  SL.registerCardLesson({
    id: 'w4-linearitaet',
    area: AREA,
    level: 4,
    order: 4,
    title: L('Linearität des Erwartungswerts', 'Linearity of expectation'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Beim Würfelspiel bekommst du X € (die Augenzahl), im Schnitt \(E[X] = 3{,}5\) €. Ein neues Angebot: Du bekommst das <strong>Doppelte</strong> der Augenzahl, zahlst aber 3 € Einsatz. Dein Gewinn ist also \(2X - 3\).</p><p>Welches Spiel bringt im Schnitt mehr?</p>`,
          T`<p>In the die game you get X euros (the number shown), on average \(E[X] = 3.5\) euros. A new offer: you get <strong>double</strong> the number but pay a €3 stake. So your gain is \(2X - 3\).</p><p>Which game pays more on average?</p>`),
        options: [
          { value: 'old', label: L('Das alte Spiel, X', 'The old game, X'), why: L('Der Einsatz schreckt ab – aber das Doppelte lockt. Rechnen wir nach.', 'The stake puts you off – but double the payout is tempting. Let’s work it out.') },
          { value: 'new', label: L('Das neue Spiel, 2X − 3', 'The new game, 2X − 3'), why: L('Doppelt so viel minus 3 € – klingt nach mehr. Rechnen wir nach.', 'Twice as much minus €3 – sounds like more. Let’s work it out.') },
          { value: 'same', label: L('Beide gleich viel', 'Both the same'), why: L('Möglich – rechnen wir nach.', 'Possible – let’s work it out.') }
        ],
        explain: L('Prüfen wir es mit allen sechs Augenzahlen.', 'Let’s check it with all six numbers.')
      },
      {
        type: 'number',
        body: L('<p>Im neuen Spiel bringen die Augenzahlen 1, 2, …, 6 die Gewinne −1, 1, 3, 5, 7 und 9 €. Alle sind gleich wahrscheinlich. Wie hoch ist der erwartete Gewinn?</p>',
          '<p>In the new game the numbers 1, 2, …, 6 bring the gains −1, 1, 3, 5, 7 and 9 euros. All are equally likely. What is the expected gain?</p>'),
        answer: 4,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 3.5, message: L('Das ist das alte Spiel. Rechne mit den neuen Gewinnen.', 'That is the old game. Work with the new gains.') },
          { value: 24, message: L('Das ist die Summe der sechs Gewinne. Jeder kommt nur mit Wahrscheinlichkeit 1/6.', 'That is the sum of the six gains. Each comes up only with probability 1/6.') },
          { value: 7, message: L('Das ist das Doppelte von 3,5 – der Einsatz fehlt noch.', 'That is double 3.5 – the stake is still missing.') }
        ],
        explain: L(T`<p>\(\tfrac{-1 + 1 + 3 + 5 + 7 + 9}{6} = \tfrac{24}{6} = 4\) €. Das neue Spiel bringt im Schnitt 0,50 € mehr.</p>`,
          T`<p>\(\tfrac{-1 + 1 + 3 + 5 + 7 + 9}{6} = \tfrac{24}{6} = 4\) euros. The new game pays €0.50 more on average.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Der Gewinn im neuen Spiel ist \(2X - 3\) Euro; sein zuvor berechneter Erwartungswert beträgt 4 €.`,
          T`The gain in the new game is \(2X - 3\) euros; its expected value, computed before, is €4.`),
        body: L(T`<p>Vergleiche mit \(E[X] = 3{,}5\). Welche Regel liefert die 4 direkt?</p>`, T`<p>Compare with \(E[X] = 3.5\). Which rule gives the 4 directly?</p>`),
        options: [
          { value: 'lin', label: T`\(E[2X - 3] = 2\,E[X] - 3\)` },
          { value: 'bracket', label: T`\(E[2X - 3] = 2\,(E[X] - 3)\)`, why: L('Das ergäbe 2 · 0,5 = 1. Der Einsatz wird nicht verdoppelt.', 'That would give 2 · 0.5 = 1. The stake is not doubled.') },
          { value: 'shift', label: T`\(E[2X - 3] = E[X] - 3\)`, why: L('Das ergäbe 0,5. Die Verdopplung fehlt.', 'That would give 0.5. The doubling is missing.') }
        ],
        answer: 'lin',
        explain: L(T`<p>\(2 \cdot 3{,}5 - 3 = 4\). Allgemein gilt für feste Zahlen a und b:</p>\[E[aX + b] = a\,E[X] + b.\]<p>Grund: Jeder Wert wird mit a malgenommen und um b verschoben – also auch ihr gewichteter Durchschnitt.</p>`,
          T`<p>\(2 \cdot 3.5 - 3 = 4\). In general, for fixed numbers a and b:</p>\[E[aX + b] = a\,E[X] + b.\]<p>Reason: every value is multiplied by a and shifted by b – and so is their weighted average.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dein Gewinn pro Trade G in Ticks hat \(E[G] = 0{,}8\). Ein Tick ist 5 € wert, und jeder Trade kostet 1 € Gebühr. Wie viel Euro verdienst du im Schnitt pro Trade?</p>`,
          T`<p>Your profit per trade G in ticks has \(E[G] = 0.8\). One tick is worth €5, and each trade costs a €1 fee. How many euros do you earn per trade on average?</p>`),
        answer: 3,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 4, message: L('Das ist vor Gebühren. Die 1 € pro Trade fehlt noch.', 'That is before fees. The €1 per trade is still missing.') },
          { value: -1, message: L('Die Gebühr wurde mit 5 malgenommen. Erst in Euro umrechnen, dann 1 € abziehen.', 'The fee was multiplied by 5. First convert to euros, then subtract €1.') },
          { value: -0.2, message: L('Ticks und Euro gemischt: Rechne die 0,8 Ticks zuerst in Euro um.', 'Ticks and euros mixed up: first convert the 0.8 ticks into euros.') }
        ],
        scaffold: {
          body: L('<p>Wie viel Euro sind 0,8 Ticks im Schnitt – vor Gebühren?</p>', '<p>How many euros are 0.8 ticks on average – before fees?</p>'),
          options: [
            { value: 4, label: L('4 €', '€4') },
            { value: 0.8, label: L('0,8 €', '€0.8'), why: L('Ein Tick ist 5 € wert, nicht 1 €.', 'One tick is worth €5, not €1.') },
            { value: 5.8, label: L('5,8 €', '€5.8'), why: L('Umrechnen heißt malnehmen: 5 · 0,8.', 'Converting means multiplying: 5 · 0.8.') }
          ],
          answer: 4,
          explain: L('5 · 0,8 = 4 € vor Gebühren.', '5 · 0.8 = €4 before fees.')
        },
        explain: L(T`<p>Der Gewinn in Euro ist \(5G - 1\), also \(E[5G - 1] = 5 \cdot 0{,}8 - 1 = 3\) €.</p>`, T`<p>The profit in euros is \(5G - 1\), so \(E[5G - 1] = 5 \cdot 0.8 - 1 = 3\) euros.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt zwei Würfel: R ist der rote, B der blaue, und \(S = R + B\) ist die Augensumme. Die Wippe trägt die Verteilung von S. Verschiebe die Stütze, bis sie im Gleichgewicht ist. Wie groß ist \(E[S]\)?</p>`,
          T`<p>Now two dice: R is the red one, B the blue one, and \(S = R + B\) is the sum. The seesaw carries the distribution of S. Move the support until it balances. What is \(E[S]\)?</p>`),
        widget: (el) => seesaw(el, { values: SUM_VALUES, probs: SUM_PROBS, ticks: SUM_VALUES, support: { min: 2, max: 12, step: 0.5, value: 4 } }),
        answer: 7,
        percentHint: false,
        mistakes: [
          { value: 3.5, message: L('Das ist der Erwartungswert eines einzelnen Würfels. S besteht aus zwei Würfeln.', 'That is the expected value of a single die. S is made of two dice.') },
          { value: 12, message: L('Das ist der größte Wert von S, nicht sein Schwerpunkt.', 'That is the largest value of S, not its centre of mass.') }
        ],
        explain: L(T`<p>Die Verteilung ist symmetrisch um 7, also balanciert sie bei 7. Und \(7 = 3{,}5 + 3{,}5 = E[R] + E[B]\).</p>`,
          T`<p>The distribution is symmetric about 7, so it balances at 7. And \(7 = 3.5 + 3.5 = E[R] + E[B]\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zwei Zufallsvariablen, die stark voneinander abhängen: X und Y sind die Fills auf deinem Bid und deinem Ask in einer Minute. Beide hängen davon ab, wie viel im Markt los ist. Berechne \(E[X + Y]\) Zeile für Zeile.</p>`,
          T`<p>Two random variables that depend strongly on each other: X and Y are the fills on your bid and on your ask in one minute. Both depend on how busy the market is. Calculate \(E[X + Y]\) row by row.</p>`),
        widget: scenarioTable,
        answer: 1.5,
        percentHint: false,
        mistakes: [
          { value: 6, message: L('Das ist 0 + 3 + 3 ohne Gewichte. Nimm jede Zeile mit ihrer Wahrscheinlichkeit mal.', 'That is 0 + 3 + 3 without weights. Multiply each row by its probability.') },
          { value: 2, message: L('Das ist der einfache Durchschnitt der drei Zeilen. Die Zeilen sind aber verschieden wahrscheinlich.', 'That is the plain average of the three rows. But the rows have different probabilities.') },
          { value: 0.9, message: L('Das ist nur die Zeile „lebhaft“. Die Zeile „einseitig“ gehört auch dazu.', 'That is only the “busy” row. The “one-sided” row belongs to it too.') }
        ],
        scaffold: {
          body: L('<p>Welcher Beitrag gehört zur Zeile „lebhaft“?</p>', '<p>Which contribution belongs to the “busy” row?</p>'),
          options: [
            { value: 'times', label: L(T`\(0{,}3 \cdot 3\)`, T`\(0.3 \cdot 3\)`) },
            { value: 'plain', label: '3', why: L('Die Zeile kommt nur mit Wahrscheinlichkeit 0,3 vor.', 'The row occurs only with probability 0.3.') },
            { value: 'plus', label: L(T`\(0{,}3 + 3\)`, T`\(0.3 + 3\)`), why: L('Wert und Wahrscheinlichkeit werden multipliziert.', 'Value and probability are multiplied.') }
          ],
          answer: 'times',
          explain: L('Wert mal Wahrscheinlichkeit: 0,3 · 3 = 0,9.', 'Value times probability: 0.3 · 3 = 0.9.')
        },
        explain: L(T`<p>\(E[X + Y] = 0{,}5 \cdot 0 + 0{,}3 \cdot 3 + 0{,}2 \cdot 3 = 1{,}5\) Fills pro Minute.</p>`, T`<p>\(E[X + Y] = 0.5 \cdot 0 + 0.3 \cdot 3 + 0.2 \cdot 3 = 1.5\) fills per minute.</p>`)
      },
      {
        type: 'choice',
        given: L(T`X und Y sind die Fills auf deinem Bid und deinem Ask in einer Minute; beide hängen davon ab, wie viel im Markt los ist; aus der Tabelle berechnet: \(E[X + Y] = 1{,}5\).`,
          T`X and Y are the fills on your bid and on your ask in one minute; both depend on how busy the market is; calculated from the table: \(E[X + Y] = 1.5\).`),
        body: L(T`<p>Aus derselben Tabelle: \(E[X] = 0{,}3 \cdot 2 = 0{,}6\) und \(E[Y] = 0{,}3 \cdot 1 + 0{,}2 \cdot 3 = 0{,}9\). Was fällt dir auf?</p>`,
          T`<p>From the same table: \(E[X] = 0.3 \cdot 2 = 0.6\) and \(E[Y] = 0.3 \cdot 1 + 0.2 \cdot 3 = 0.9\). What do you notice?</p>`),
        widget: scenarioTable,
        options: [
          { value: 'add', label: L(T`\(E[X + Y] = E[X] + E[Y]\), obwohl X und Y abhängig sind`, T`\(E[X + Y] = E[X] + E[Y]\), although X and Y are dependent`) },
          { value: 'luck', label: L('Das passt nur zufällig – bei abhängigen X, Y gilt es nicht', 'That only fits by chance – it fails for dependent X, Y'), why: L(T`Kein Zufall: Jede Zeile lässt sich auseinanderziehen, etwa \(0{,}3 \cdot (2 + 1) = 0{,}3 \cdot 2 + 0{,}3 \cdot 1\). Die Abhängigkeit spielt dabei keine Rolle.`, T`No coincidence: each row can be pulled apart, for example \(0.3 \cdot (2 + 1) = 0.3 \cdot 2 + 0.3 \cdot 1\). The dependence plays no role.`) },
          { value: 'mult', label: T`\(E[X + Y] = E[X] \cdot E[Y]\)`, why: L('0,6 · 0,9 = 0,54, nicht 1,5.', '0.6 · 0.9 = 0.54, not 1.5.') }
        ],
        answer: 'add',
        explain: L(T`<p>\(0{,}6 + 0{,}9 = 1{,}5\). Das ist die <strong>Linearität des Erwartungswerts</strong>:</p>\[E[X + Y] = E[X] + E[Y]\]<p>– immer, ob X und Y voneinander abhängen oder nicht. Bei der Augensumme hieß das eben \(E[S] = 3{,}5 + 3{,}5\).</p>`,
          T`<p>\(0.6 + 0.9 = 1.5\). This is the <strong>linearity of expectation</strong>:</p>\[E[X + Y] = E[X] + E[Y]\]<p>– always, whether X and Y depend on each other or not. For the sum of the dice it meant \(E[S] = 3.5 + 3.5\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Trick, der oft hilft: Du wirfst einen Würfel dreimal. Setze \(I_1 = 1\), wenn der <strong>erste</strong> Wurf eine 6 ist, und sonst \(I_1 = 0\). Wie groß ist \(E[I_1]\)?</p>`,
          T`<p>A trick that often helps: you roll a die three times. Set \(I_1 = 1\) if the <strong>first</strong> roll is a 6, and \(I_1 = 0\) otherwise. What is \(E[I_1]\)?</p>`),
        answer: 1 / 6,
        answerText: L('1/6 ≈ 0,167', '1/6 ≈ 0.167'),
        mistakes: [
          { value: 1, message: L(T`\(I_1\) ist nur manchmal 1 – nämlich mit Wahrscheinlichkeit \(\tfrac16\).`, T`\(I_1\) is only sometimes 1 – namely with probability \(\tfrac16\).`) },
          { value: 0.5, message: L(T`\(I_1\) hat zwei Werte, aber sie sind nicht gleich wahrscheinlich.`, T`\(I_1\) has two values, but they are not equally likely.`) }
        ],
        explain: L(T`<p>\(E[I_1] = 1 \cdot \tfrac16 + 0 \cdot \tfrac56 = \tfrac16\). So eine 0-1-Variable heißt <strong>Indikator</strong>: Ihr Erwartungswert ist die Wahrscheinlichkeit ihres Ereignisses.</p>`,
          T`<p>\(E[I_1] = 1 \cdot \tfrac16 + 0 \cdot \tfrac56 = \tfrac16\). Such a 0–1 variable is called an <strong>indicator</strong>: its expected value is the probability of its event.</p>`)
      },
      {
        type: 'number',
        given: L(T`Du wirfst einen Würfel dreimal; \(I_1 = 1\), wenn der erste Wurf eine 6 ist, sonst \(I_1 = 0\); \(E[I_1] = \tfrac16\).`,
          T`You roll a die three times; \(I_1 = 1\) if the first roll is a 6, otherwise \(I_1 = 0\); \(E[I_1] = \tfrac16\).`),
        body: L(T`<p>Ebenso zeigt \(I_2\) an, ob der zweite Wurf eine 6 ist, und \(I_3\), ob der dritte eine 6 ist. Die Anzahl der Sechsen ist dann \(N = I_1 + I_2 + I_3\). Wie groß ist \(E[N]\)?</p>`,
          T`<p>Likewise, \(I_2\) indicates whether the second roll is a 6, and \(I_3\) whether the third is. The number of sixes is then \(N = I_1 + I_2 + I_3\). What is \(E[N]\)?</p>`),
        answer: 0.5,
        percentHint: false,
        mistakes: [
          { value: 1 / 6, message: L('Das ist nur ein Wurf. N zählt die Sechsen aller drei Würfe.', 'That is only one roll. N counts the sixes of all three rolls.') },
          { value: 91 / 216, message: L('Das ist P(mindestens eine 6) – eine Wahrscheinlichkeit, keine erwartete Anzahl.', 'That is P(at least one 6) – a probability, not an expected count.') },
          { value: 3, message: L('Drei Würfe bringen nicht im Schnitt drei Sechsen. Jeder Indikator hat Erwartungswert 1/6.', 'Three rolls don’t bring three sixes on average. Each indicator has expected value 1/6.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(E[I_2]\)?</p>`, T`<p>What is \(E[I_2]\)?</p>`),
          options: [
            { value: 'sixth', label: '1/6' },
            { value: 'third', label: '2/6', why: L('Der zweite Wurf ist ein ganz normaler Wurf – die 6 hat Wahrscheinlichkeit 1/6.', 'The second roll is a perfectly ordinary roll – the 6 has probability 1/6.') },
            { value: 'half', label: '1/2', why: L('Das ist schon die Antwort auf die ganze Frage – aber nicht für einen Wurf.', 'That is the answer to the whole question – but not for one roll.') }
          ],
          answer: 'sixth',
          explain: L('Jeder Indikator hat Erwartungswert 1/6.', 'Each indicator has expected value 1/6.')
        },
        explain: L(T`<p>\(E[N] = \tfrac16 + \tfrac16 + \tfrac16 = \tfrac12\). Bei 600 Würfen also \(600 \cdot \tfrac16 = 100\) – genau die Rechnung aus Level 1, jetzt mit Begründung.</p>`,
          T`<p>\(E[N] = \tfrac16 + \tfrac16 + \tfrac16 = \tfrac12\). With 600 rolls that gives \(600 \cdot \tfrac16 = 100\) – exactly the calculation from level 1, now with a reason.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>In den nächsten 10 Tagen regnet es an jedem Tag mit Wahrscheinlichkeit 0,3. Regentage kommen oft in Serien – die Tage hängen also voneinander ab. Wie viele Regentage erwartest du?</p>',
          '<p>Over the next 10 days, it rains on each day with probability 0.3. Rainy days often come in runs – so the days depend on each other. How many rainy days do you expect?</p>'),
        options: [
          { value: 'three', label: '3' },
          { value: 'unknown', label: L('Das lässt sich wegen der Abhängigkeit nicht sagen', 'Because of the dependence, you can’t say'), why: L('Für den Erwartungswert einer Summe braucht man keine Unabhängigkeit: zehn Indikatoren mit Erwartungswert 0,3.', 'The expected value of a sum needs no independence: ten indicators with expected value 0.3.') },
          { value: 'small', label: L('0,3', '0.3'), why: L('Das ist der Erwartungswert für einen einzelnen Tag.', 'That is the expected value for a single day.') }
        ],
        answer: 'three',
        explain: L(T`<p>\(10 \cdot 0{,}3 = 3\). Die Abhängigkeit ändert, wie stark die Anzahl schwankt – mal gibt es keinen Regentag, mal acht –, aber nicht den Erwartungswert. Wie man das Schwanken misst, lernst du in Level 5.</p>`,
          T`<p>\(10 \cdot 0.3 = 3\). The dependence changes how much the count varies – sometimes no rainy day, sometimes eight – but not the expected value. How to measure that variation is the topic of level 5.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Es gilt \(E[X] = 2\) und \(E[Y] = 5\). Wie groß ist \(E[3X - Y + 4]\)?</p>`, T`<p>Suppose \(E[X] = 2\) and \(E[Y] = 5\). What is \(E[3X - Y + 4]\)?</p>`),
        answer: 5,
        percentHint: false,
        mistakes: [
          { value: 15, message: L('Vor Y steht ein Minus: −5, nicht +5.', 'There is a minus in front of Y: −5, not +5.') },
          { value: 1, message: L('Die Konstante +4 fehlt.', 'The constant +4 is missing.') }
        ],
        explain: L(T`<p>\(E[3X - Y + 4] = 3 \cdot 2 - 5 + 4 = 5\).</p>`, T`<p>\(E[3X - Y + 4] = 3 \cdot 2 - 5 + 4 = 5\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine faire Münze wird zehnmal geworfen. Wie oft erwartest du zweimal Kopf direkt hintereinander? Gezählt wird jedes Paar benachbarter Würfe (1. und 2., 2. und 3., …), die beide Kopf zeigen.</p>',
          '<p>A fair coin is tossed ten times. How many times do you expect two heads in a row? Every pair of neighbouring tosses (1st and 2nd, 2nd and 3rd, …) that both show heads counts.</p>'),
        answer: 9 / 4,
        answerText: L('9 · 1/4 = 2,25', '9 · 1/4 = 2.25'),
        percentHint: false,
        mistakes: [
          { value: 2.5, message: L('Bei zehn Würfen gibt es nur 9 Paare benachbarter Würfe.', 'Ten tosses have only 9 pairs of neighbouring tosses.') },
          { value: 4.5, message: L('Ein Paar zeigt nur mit Wahrscheinlichkeit 1/4 zweimal Kopf.', 'A pair shows two heads only with probability 1/4.') },
          { value: 5, message: L('Das ist die erwartete Anzahl von Kopf, nicht von Kopf-Kopf-Paaren.', 'That is the expected number of heads, not of heads-heads pairs.') }
        ],
        explain: L(T`<p>Ein Indikator für jedes der 9 Paare, jeder mit Erwartungswert \(\tfrac12 \cdot \tfrac12 = \tfrac14\). Also \(9 \cdot \tfrac14 = 2{,}25\) – obwohl sich die Paare überlappen und darum voneinander abhängen.</p>`,
          T`<p>One indicator for each of the 9 pairs, each with expected value \(\tfrac12 \cdot \tfrac12 = \tfrac14\). So \(9 \cdot \tfrac14 = 2.25\) – even though the pairs overlap and therefore depend on each other.</p>`)
      }
    ]
  });

  // ---------- Lesson 5 ----------

  SL.registerCardLesson({
    id: 'w4-typisch',
    area: AREA,
    level: 4,
    order: 5,
    title: L('Erwartet heißt nicht typisch', 'Expected does not mean typical'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Handelsstrategie A bringt an 99 % aller Tage +1 €. An 1 % der Tage verliert sie 150 €.</p><p>Ist A eine gute Strategie?</p>',
          '<p>A trading strategy A makes +€1 on 99% of all days. On 1% of days it loses €150.</p><p>Is A a good strategy?</p>'),
        options: [
          { value: 'yes', label: L('Ja – sie gewinnt fast immer', 'Yes – it wins almost always'), why: L('So wirkt es: 99 von 100 Tagen sind Gewinntage. Rechnen wir nach.', 'That’s how it looks: 99 of 100 days are winning days. Let’s work it out.') },
          { value: 'no', label: L('Nein', 'No'), why: L('Ein gutes Bauchgefühl? Rechnen wir nach.', 'A good gut feeling? Let’s work it out.') },
          { value: 'depends', label: L('Kommt darauf an', 'It depends'), why: L('Vorsichtig – rechnen wir nach.', 'Cautious – let’s work it out.') }
        ],
        explain: L('Zählen wir 100 typische Tage durch.', 'Let’s go through 100 typical days.')
      },
      {
        type: 'number',
        given: L('Strategie A bringt an 99 % aller Tage +1 € und verliert an 1 % der Tage 150 €.', 'Strategy A makes +€1 on 99% of all days and loses €150 on 1% of days.'),
        body: L('<p>An wie vielen von 100 Tagen erwartest du einen Verlust?</p>', '<p>On how many of 100 days do you expect a loss?</p>'),
        answer: 1,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 99, message: L('Das sind die Gewinntage.', 'Those are the winning days.') },
          { value: 0.01, message: L('Das ist die Wahrscheinlichkeit. Gefragt ist die Anzahl der Tage.', 'That is the probability. The question asks for the number of days.') }
        ],
        explain: L('<p>1 % von 100 Tagen: ein Verlusttag und 99 Gewinntage.</p>', '<p>1% of 100 days: one losing day and 99 winning days.</p>')
      },
      {
        type: 'number',
        given: L('Strategie A bringt an 99 % aller Tage +1 € und verliert an 1 % der Tage 150 €; in 100 Tagen erwartest du also 99 Gewinntage und 1 Verlusttag.',
          'Strategy A makes +€1 on 99% of all days and loses €150 on 1% of days; so in 100 days you expect 99 winning days and 1 losing day.'),
        body: L('<p>Wie viel bringt A in diesen 100 Tagen insgesamt?</p>', '<p>How much does A make over these 100 days in total?</p>'),
        answer: -51,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: '€',
        hint: L('99 Tage mit +1 € und ein Tag mit −150 €.', '99 days with +€1 and one day with −€150.'),
        mistakes: [
          { value: 99, message: L('Der Verlusttag fehlt: −150 €.', 'The losing day is missing: −€150.') },
          { value: 51, message: L('Vorzeichen: 99 − 150 ist negativ.', 'Sign: 99 − 150 is negative.') },
          { value: -150, message: L('Die 99 Gewinntage fehlen.', 'The 99 winning days are missing.') }
        ],
        explain: L(T`<p>\(99 \cdot 1 - 150 = -51\) €. Ein einziger Verlusttag frisst alle 99 Gewinne auf – und noch mehr.</p>`, T`<p>\(99 \cdot 1 - 150 = -51\) euros. A single losing day wipes out all 99 gains – and more.</p>`)
      },
      {
        type: 'number',
        given: L('Für 100 Tage wurde ein erwarteter Gesamtgewinn von −51 € berechnet.',
          'For 100 days, an expected total profit of −€51 was calculated.'),
        body: L(T`<p>Und im Schnitt pro Tag: Wie groß ist \(E[X]\) für den Tagesgewinn X?</p>`, T`<p>And per day on average: what is \(E[X]\) for the daily profit X?</p>`),
        answer: -0.51,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 0.99, message: L('Das ist die Wahrscheinlichkeit eines Gewinntags, kein Erwartungswert.', 'That is the probability of a winning day, not an expected value.') },
          { value: 0.51, message: L('Vorzeichen: A verliert im Schnitt.', 'Sign: A loses on average.') },
          { value: -51, message: L('Das ist die Summe über 100 Tage. Teile noch durch 100.', 'That is the total over 100 days. Now divide by 100.') },
          { value: 1, message: L('Das ist der typische Tag. Der Erwartungswert berücksichtigt auch den Verlusttag.', 'That is the typical day. The expected value also takes the losing day into account.') },
          { value: -1.5, message: L('Das ist nur der Beitrag des Verlusttags. Der Beitrag der Gewinntage, +0,99, fehlt.', 'That is only the contribution of the losing day. The contribution of the winning days, +0.99, is missing.') }
        ],
        scaffold: {
          body: L('<p>Welcher Summand gehört zum Verlusttag?</p>', '<p>Which term belongs to the losing day?</p>'),
          options: [
            { value: 'weighted', label: L(T`\(0{,}01 \cdot (-150) = -1{,}5\)`, T`\(0.01 \cdot (-150) = -1.5\)`) },
            { value: 'raw', label: '−150', why: L('Der Verlust tritt nur mit Wahrscheinlichkeit 0,01 ein – er wird gewichtet.', 'The loss happens only with probability 0.01 – it is weighted.') },
            { value: 'prob', label: L(T`\(0{,}01\)`, T`\(0.01\)`), why: L('Das ist nur die Wahrscheinlichkeit. Sie wird mit dem Wert −150 malgenommen.', 'That is only the probability. It is multiplied by the value −150.') }
          ],
          answer: 'weighted',
          explain: L('Wert mal Wahrscheinlichkeit. Dazu kommt 0,99 · 1 für die Gewinntage.', 'Value times probability. Add 0.99 · 1 for the winning days.')
        },
        explain: L(T`<p>\(E[X] = 0{,}99 \cdot 1 + 0{,}01 \cdot (-150) = 0{,}99 - 1{,}5 = -0{,}51\) €. A gewinnt fast immer – und verliert trotzdem im Schnitt.</p>`,
          T`<p>\(E[X] = 0.99 \cdot 1 + 0.01 \cdot (-150) = 0.99 - 1.5 = -0.51\) euros. A wins almost always – and still loses on average.</p>`)
      },
      {
        type: 'choice',
        given: L('Strategie A bringt an 99 % aller Tage +1 € und verliert an 1 % der Tage 150 €; X ist der Tagesgewinn.', 'Strategy A makes +€1 on 99% of all days and loses €150 on 1% of days; X is the daily profit.'),
        body: L(T`<p>\(E[X] = -0{,}51\) €. Was zeigt A an einem <strong>typischen</strong> Tag?</p>`, T`<p>\(E[X] = -0.51\) euros. What does A show on a <strong>typical</strong> day?</p>`),
        options: [
          { value: 'plus', label: L('+1 €', '+€1') },
          { value: 'mean', label: L('−0,51 €', '−€0.51'), why: L('Diesen Wert gibt es an keinem einzelnen Tag: Jeder Tag bringt +1 € oder −150 €.', 'This value never occurs on a single day: every day brings +€1 or −€150.') },
          { value: 'loss', label: L('−150 €', '−€150'), why: L('Das passiert nur an 1 % der Tage.', 'That happens on only 1% of days.') }
        ],
        answer: 'plus',
        layout: 'grid',
        explain: L('<p>Typisch ist +1 €, erwartet sind −0,51 €. Der Erwartungswert ist ein langfristiger Durchschnitt, kein typischer Tag. Seltene, große Verluste ziehen ihn weit weg vom Alltag.</p>',
          '<p>Typical is +€1, expected is −€0.51. The expected value is a long-run average, not a typical day. Rare, large losses pull it far away from everyday experience.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Simuliere Strategie A über ganze Jahre mit je 250 Handelstagen. Die Kurve zeigt den aufgelaufenen Gewinn im Lauf des Jahres. Simuliere mindestens 5 Jahre.</p>',
          '<p>Simulate strategy A over whole years of 250 trading days each. The curve shows the running total over the year. Simulate at least 5 years.</p>'),
        widget: strategyYears,
        explain: L('<p>Fast jeder Tag ist ein Gewinntag – und trotzdem endet auf lange Sicht etwa ' + pct(YEAR_LOSS, 0) + ' der Jahre im Minus, im Schnitt mit ' + euro(DAYS * -0.51) + ' pro Jahr.</p>',
          '<p>Almost every day is a winning day – and still, in the long run about ' + pct(YEAR_LOSS, 0) + ' of years end in the red, on average with ' + euro(DAYS * -0.51) + ' per year.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Strategie A bringt an 99 % aller Tage +1 € und verliert an 1 % der Tage 150 €; simuliert werden Jahre mit je 250 Handelstagen; die Kurve zeigt den aufgelaufenen Gewinn im Lauf des Jahres.',
          'Strategy A makes +€1 on 99% of all days and loses €150 on 1% of days; the simulation runs years of 250 trading days each; the curve shows the running total over the year.'),
        body: L('<p>Wie sieht ein typischer simulierter Jahresverlauf aus?</p>', '<p>What does a typical simulated year look like?</p>'),
        options: [
          { value: 'steamroller', label: L('Ein langsamer, stetiger Anstieg, unterbrochen von wenigen tiefen Einbrüchen', 'A slow, steady climb, interrupted by a few deep drops') },
          { value: 'zigzag', label: L('Ein Zickzack mit gleich großen Schritten nach oben und unten', 'A zigzag with equally large steps up and down'), why: L('Die Schritte sind sehr ungleich: +1 € an fast jedem Tag, −150 € an seltenen Tagen.', 'The steps are very unequal: +€1 on almost every day, −€150 on rare days.') },
          { value: 'decline', label: L('Ein gleichmäßiger Abstieg um 0,51 € pro Tag', 'A steady decline of €0.51 per day'), why: L('−0,51 € ist der Durchschnitt, aber kein einziger Tag verliert 0,51 €. Die Kurve steigt fast immer und fällt in seltenen Sprüngen.', '−€0.51 is the average, but no single day loses €0.51. The curve rises almost all the time and falls in rare jumps.') }
        ],
        answer: 'steamroller',
        explain: L('<p>Langes, ruhiges Steigen und seltene, tiefe Einbrüche. Man nennt das „Pennys vor der Dampfwalze aufsammeln“: Lange sieht alles gut aus – bis der seltene große Verlust kommt.</p>',
          '<p>Long, calm climbing and rare, deep drops. This is called “picking up pennies in front of a steamroller”: for a long time everything looks fine – until the rare big loss arrives.</p>')
      },
      {
        type: 'number',
        body: L('<p>Ein Los zahlt 1000 € mit Wahrscheinlichkeit 0,001, sonst nichts. Sein Erwartungswert ist 1 €. Welcher Anteil aller Losbesitzer bekommt <strong>weniger</strong> als den Erwartungswert?</p>',
          '<p>A ticket pays €1000 with probability 0.001, otherwise nothing. Its expected value is €1. What share of all ticket holders gets <strong>less</strong> than the expected value?</p>'),
        answer: 0.999,
        mistakes: [
          { value: 0.001, message: L('Das ist der Anteil der Gewinner. Gefragt sind alle, die weniger als 1 € bekommen.', 'That is the share of winners. The question is about everyone who gets less than €1.') },
          { value: 0.5, message: L('Beim Erwartungswert liegen nicht automatisch die Hälfte darüber und die Hälfte darunter.', 'The expected value does not automatically split people into half above and half below.') }
        ],
        scaffold: {
          body: L('<p>Wie viel bekommt jemand, dessen Los nicht gewinnt?</p>', '<p>How much does someone get whose ticket does not win?</p>'),
          options: [
            { value: 0, label: L('0 €', '€0') },
            { value: 1, label: L('1 €', '€1'), why: L('1 € ist nur der Durchschnitt. Ein Los, das nicht gewinnt, bringt nichts.', '€1 is only the average. A ticket that doesn’t win brings nothing.') },
            { value: 999, label: L('999 €', '€999'), why: L('Das wäre der Gewinn abzüglich 1 € – aber nur für den Gewinner.', 'That would be the prize minus €1 – but only for the winner.') }
          ],
          answer: 0,
          explain: L('0 € – weniger als der Erwartungswert von 1 €.', '€0 – less than the expected value of €1.')
        },
        explain: L(T`<p>Alle Nicht-Gewinner, also \(1 - 0{,}001 = 0{,}999\), bekommen 0 € – weniger als den Erwartungswert von 1 €. Der Erwartungswert kann weit weg von dem liegen, was fast alle erleben.</p>`,
          T`<p>All non-winners, that is \(1 - 0.001 = 0.999\), get €0 – less than the expected value of €1. The expected value can lie far from what almost everyone experiences.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Eine Auszahlung ist meist 0 €, 1 € oder 2 €, und mit Wahrscheinlichkeit 5 % gibt es eine seltene große Auszahlung. Verschiebe die seltene Auszahlung nach rechts. Die Stütze steht immer im Gleichgewichtspunkt \(E[X]\).</p><p>Was passiert?</p>`,
          T`<p>A payout is usually €0, €1 or €2, and with probability 5% there is a rare large payout. Move the rare payout to the right. The support always stands at the balance point \(E[X]\).</p><p>What happens?</p>`),
        widget: (el) => seesaw(el, {
          values: [0, 1, 2, 10],
          probs: [0.3, 0.4, 0.25, 0.05],
          range: [-1, 25],
          ticks: [0, 5, 10, 15, 20],
          mode: 1,
          tail: { index: 3, min: 3, max: 24, value: 10, label: L('Seltene Auszahlung (Wahrscheinlichkeit 5 %)', 'Rare payout (probability 5%)'), format: (v) => euro(v) }
        }),
        options: [
          { value: 'mean', label: L(T`\(E[X]\) wandert nach rechts, der häufigste Wert bleibt bei 1 €`, T`\(E[X]\) moves to the right, the most likely value stays at €1`) },
          { value: 'both', label: L('Beide wandern nach rechts', 'Both move to the right'), why: L('Der häufigste Wert gehört zum höchsten Balken – und der bleibt bei 1 €.', 'The most likely value belongs to the tallest bar – and that stays at €1.') },
          { value: 'none', label: L('Nichts – die seltene Auszahlung hat ja nur 5 %', 'Nothing – the rare payout has only 5%'), why: L('Weit außen hat auch ein kleines Gewicht einen langen Hebel: Jeder Euro mehr hebt E[X] um 0,05 €.', 'Far out, even a small weight has a long lever: every extra euro raises E[X] by €0.05.') }
        ],
        answer: 'mean',
        explain: L(T`<p>\(E[X] = 0{,}9 + 0{,}05 \cdot x\) wächst mit der seltenen Auszahlung x, der typische Wert nicht. Eine Verteilung mit einem langen Ausläufer nach rechts heißt <strong>rechtsschief</strong>; bei ihr liegt der Erwartungswert rechts vom typischen Wert. Beispiele: Lotterien, Versicherungsschäden, Optionsauszahlungen.</p>`,
          T`<p>\(E[X] = 0.9 + 0.05 \cdot x\) grows with the rare payout x; the typical value does not. A distribution with a long tail to the right is called <strong>right-skewed</strong>; its expected value lies to the right of the typical value. Examples: lotteries, insurance claims, option payoffs.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zwei Quote-Strategien mit demselben erwarteten Tagesgewinn von 20 €:</p><ul><li>B bringt jeden Tag ziemlich genau +20 €.</li><li>C bringt mit Wahrscheinlichkeit ½ +120 € und mit ½ −80 €.</li></ul><p>Was stimmt?</p>',
          '<p>Two quoting strategies with the same expected daily profit of €20:</p><ul><li>B makes almost exactly +€20 every day.</li><li>C makes +€120 with probability ½ and −€80 with probability ½.</li></ul><p>Which statement is true?</p>'),
        options: [
          { value: 'risk', label: L('Gleicher Erwartungswert, aber C schwankt viel stärker und kann an einem Tag 80 € verlieren', 'Same expected value, but C varies much more and can lose €80 in a day') },
          { value: 'c', label: L('C ist besser, weil sie 120 € gewinnen kann', 'C is better because it can win €120'), why: L('Dafür verliert C an der Hälfte der Tage 80 €. Im Schnitt bringen beide 20 €.', 'In return, C loses €80 on half of the days. On average both make €20.') },
          { value: 'b', label: L('B hat den höheren Erwartungswert', 'B has the higher expected value'), why: L(T`Rechne nach: \(\tfrac12 \cdot 120 + \tfrac12 \cdot (-80) = 20\). Beide sind gleich.`, T`Check: \(\tfrac12 \cdot 120 + \tfrac12 \cdot (-80) = 20\). Both are the same.`) }
        ],
        answer: 'risk',
        explain: L('<p>Der Erwartungswert sagt nichts über das Risiko. Ein Market Maker mit Verlustgrenzen muss beides kennen: den erwarteten Gewinn <em>und</em> wie weit die Ergebnisse davon abweichen. Wie man diese Streuung misst, ist das Thema von Level 5: die Varianz.</p>',
          '<p>The expected value says nothing about risk. A market maker with loss limits needs to know both: the expected profit <em>and</em> how far the results stray from it. How to measure this spread is the topic of level 5: the variance.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Versicherung kassiert für ein Handy jeden Monat 2 € Prämie. Mit Wahrscheinlichkeit 0,05 geht das Handy in einem Monat kaputt; dann zahlt sie 30 €. Wie hoch ist ihr erwarteter Gewinn pro Handy und Monat?</p>',
          '<p>An insurer collects a €2 premium every month for a phone. With probability 0.05 the phone breaks in a given month; then the insurer pays €30. What is its expected profit per phone and month?</p>'),
        answer: 0.5,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Das ist nur die Prämie. Die Schadenszahlungen fehlen.', 'That is only the premium. The claim payments are missing.') },
          { value: -28, message: L('2 − 30 vergisst, dass der Schaden nur in 5 % der Monate eintritt.', '2 − 30 forgets that the damage happens in only 5% of months.') },
          { value: -1.5, message: L('Das ist nur der erwartete Schaden. Die Prämie von 2 € fehlt.', 'That is only the expected claim. The €2 premium is missing.') },
          { value: 0.4, message: L('Die Prämie gibt es jeden Monat, auch im Schadensmonat: 2 − 0,05 · 30.', 'The premium comes every month, including the month with damage: 2 − 0.05 · 30.') }
        ],
        explain: L(T`<p>\(E[\text{Gewinn}] = 2 - 0{,}05 \cdot 30 = 2 - 1{,}5 = 0{,}5\) €. Typisch ist +2 €, erwartet +0,50 €, und in 5 % der Monate sind es −28 €.</p>`,
          T`<p>\(E[\text{profit}] = 2 - 0.05 \cdot 30 = 2 - 1.5 = 0.5\) euros. Typical is +€2, expected +€0.50, and in 5% of months it is −€28.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Los kostet 1 €. Eines von 500 Losen gewinnt 400 €, die übrigen nichts. Wie hoch ist der erwartete <strong>Nettogewinn</strong> pro Los, also Gewinn minus Preis?</p>',
          '<p>A ticket costs €1. One in 500 tickets wins €400, the others nothing. What is the expected <strong>net gain</strong> per ticket, that is, prize minus price?</p>'),
        answer: -0.2,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 0.8, message: L('Der Preis von 1 € fehlt noch.', 'The €1 price is still missing.') },
          { value: 399, message: L('Das ist der Nettogewinn des einen Gewinners, nicht der Erwartungswert.', 'That is the net gain of the one winner, not the expected value.') },
          { value: 0.2, message: L('Vorzeichen: Das Los kostet mehr, als es im Schnitt bringt.', 'Sign: the ticket costs more than it brings on average.') },
          { value: -1, message: L('Das gilt für 499 von 500 Losen – aber der Gewinner zählt mit.', 'That holds for 499 of 500 tickets – but the winner counts too.') }
        ],
        explain: L(T`<p>\(400 \cdot \tfrac{1}{500} - 1 = 0{,}8 - 1 = -0{,}2\) €. Mit Linearität: \(E[X - 1] = E[X] - 1\). Typisch ist −1 €, erwartet −0,20 €.</p>`,
          T`<p>\(400 \cdot \tfrac{1}{500} - 1 = 0.8 - 1 = -0.2\) euros. With linearity: \(E[X - 1] = E[X] - 1\). Typical is −€1, expected −€0.20.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Splits `units` (20 → steps of 0.05) into n whole parts of at least 1.
  function randomParts(rng, n, units) {
    const parts = new Array(n).fill(1);
    for (let i = n; i < units; i += 1) parts[rng.int(0, n - 1)] += 1;
    return parts;
  }

  const fillsIntro = (maxFills) => L('<p>N ist die Anzahl der Fills deiner Quote in einer Minute; mehr als ' + maxFills + ' Fills kommen nicht vor.</p>',
    '<p>N is the number of fills of your quote in one minute; more than ' + maxFills + ' fills never happen.</p>');

  // Difficulty 1: one concept, direct application.

  function pmfMissing(rng) {
    const n = rng.int(3, 5);
    const parts = randomParts(rng, n, 20);
    const miss = rng.int(0, n - 1);
    const answer = parts[miss] / 20;
    const knownSum = (20 - parts[miss]) / 20;
    const fills = rng.bernoulli(0.5);
    const name = fills ? 'N' : 'X';
    const values = fills ? range(0, n - 1) : range(1, n);
    const cells = parts.map((a, i) => (i === miss ? '?' : num(a / 20, 2)));
    const known = parts.filter((_, i) => i !== miss).map((a) => tex(a / 20, 2));
    return {
      prompt: (fills ? fillsIntro(n - 1) : L('<p>Eine Zufallsvariable X hat die folgende Verteilung.</p>', '<p>A random variable X has the following distribution.</p>')) +
        pmfTableHtml(name, values, cells) + L('<p>Welche Wahrscheinlichkeit fehlt in der Tabelle?</p>', '<p>Which probability is missing from the table?</p>'),
      answer,
      hints: [L('Alle Wahrscheinlichkeiten einer Verteilung ergeben zusammen 1.', 'All the probabilities of a distribution add up to 1.')],
      solution: T`\(1 - (${known.join(' + ')}) = 1 - ${tex(knownSum, 2)} = ${tex(answer, 2)}\).`,
      mistakes: mistakesFor(answer, [{ value: knownSum, message: L('Das ist die Summe der bekannten Werte. Gesucht ist, was bis 1 fehlt.', 'That is the sum of the known values. You want what is missing up to 1.') }])
    };
  }

  function expectationTable(rng) {
    const game = rng.bernoulli(0.5);
    const values = game ? rng.shuffle([0, 1, 2, 3, 5, 10]).slice(0, 3).sort((a, b) => a - b) : [0, 1, 2, 3];
    const n = values.length;
    const parts = randomParts(rng, n, 20);
    const probs = parts.map((a) => a / 20);
    const answer = values.reduce((s, v, i) => s + v * parts[i], 0) / 20;
    const name = game ? 'X' : 'N';
    const valueSum = values.reduce((s, v) => s + v, 0);
    let top = 0;
    parts.forEach((a, i) => { if (a > parts[top]) top = i; });
    const mistakes = [
      { value: valueSum / n, message: L('Das ist der einfache Durchschnitt der Werte. Jeder Wert muss mit seiner Wahrscheinlichkeit gewichtet werden.', 'That is the plain average of the values. Each value must be weighted by its probability.') },
      { value: valueSum, message: L('Das ist die Summe der Werte. Nimm jeden Wert mit seiner Wahrscheinlichkeit mal.', 'That is the sum of the values. Multiply each value by its probability.') }
    ];
    if (parts.filter((a) => a === parts[top]).length === 1) {
      mistakes.push({ value: values[top], message: L('Das ist der wahrscheinlichste Wert, nicht der Erwartungswert.', 'That is the most likely value, not the expected value.') });
    }
    return {
      prompt: (game ? L('<p>Bei einem Spiel gewinnst du X Euro mit dieser Verteilung:</p>', '<p>In a game you win X euros with this distribution:</p>') : fillsIntro(3)) +
        pmfTableHtml(name, values, probs.map((p) => num(p, 2))) + L(T`<p>Wie groß ist \(E[${name}]\)?</p>`, T`<p>What is \(E[${name}]\)?</p>`),
      answer,
      unit: game ? '€' : undefined,
      percentHint: false,
      hints: [L(T`\(E[${name}] = \sum_x x \cdot P(${name} = x)\): Nimm jeden Wert mit seiner Wahrscheinlichkeit mal und addiere.`, T`\(E[${name}] = \sum_x x \cdot P(${name} = x)\): multiply each value by its probability and add up.`)],
      solution: T`\(E[${name}] = ${values.map((v, i) => v + CDOT + tex(probs[i], 2)).join(' + ')} = ${tex(answer, 4)}\).`,
      mistakes: mistakesFor(answer, mistakes)
    };
  }

  const DICE_VARS = [
    { name: 'S', f: (r, c) => r + c, def: L('S ist die Augensumme.', 'S is the sum of the dice.') },
    { name: 'M', f: (r, c) => Math.max(r, c), def: L('M ist die größere der beiden Augenzahlen (das Maximum).', 'M is the larger of the two numbers (the maximum).') },
    { name: 'Y', f: (r, c) => Math.min(r, c), def: L('Y ist die kleinere der beiden Augenzahlen (das Minimum).', 'Y is the smaller of the two numbers (the minimum).') },
    { name: 'D', f: (r, c) => Math.abs(r - c), def: L('D = |rot − blau| ist der Abstand der beiden Augenzahlen.', 'D = |red − blue| is the distance between the two numbers.') }
  ];

  function diceVariable(rng) {
    const v = rng.pick(DICE_VARS);
    const counts = diceCounts(v.f);
    const ks = Object.keys(counts).map(Number);
    const k = rng.pick(ks);
    const pairs = [];
    let unordered = 0;
    for (let r = 1; r <= 6; r += 1) {
      for (let c = 1; c <= 6; c += 1) {
        if (v.f(r, c) !== k) continue;
        pairs.push('(' + r + ',' + c + ')');
        if (r <= c) unordered += 1;
      }
    }
    const count = pairs.length;
    const answer = count / 36;
    const ask = T`\(P(${v.name} = ${k})\)`;
    return {
      prompt: L('<p>Zwei faire Würfel (rot, blau) werden geworfen. ' + v.def + ' Wie groß ist ' + ask + '?</p>', '<p>Two fair dice (red, blue) are rolled. ' + v.def + ' What is ' + ask + '?</p>'),
      answer,
      hints: [L(T`Zähle die Paare (rot, blau), für die \(${v.name} = ${k}\) gilt, und teile durch 36.`, T`Count the pairs (red, blue) with \(${v.name} = ${k}\) and divide by 36.`)],
      solution: L(T`Zu \(\{${v.name} = ${k}\}\) ${count === 1 ? 'gehört 1 Paar' : 'gehören ' + count + ' Paare'}: ${pairs.join(', ')}. Also \(\tfrac{${count}}{36} \approx ${tex(answer, 3)}\).`,
        T`\(\{${v.name} = ${k}\}\) contains ${count === 1 ? '1 pair' : count + ' pairs'}: ${pairs.join(', ')}. So \(\tfrac{${count}}{36} \approx ${tex(answer, 3)}\).`),
      mistakes: mistakesFor(answer, [
        { value: 1 / ks.length, message: L('Die ' + ks.length + ' möglichen Werte sind nicht gleich wahrscheinlich – zähle Paare.', 'The ' + ks.length + ' possible values are not equally likely – count pairs.') },
        { value: unordered / 36, message: L('Hast du (a,b) und (b,a) nur einmal gezählt? Rot und Blau sind unterscheidbar.', 'Did you count (a,b) and (b,a) only once? Red and blue can be told apart.') }
      ])
    };
  }

  function linearMean(rng) {
    let mu;
    let a;
    let b;
    let answer;
    do {
      mu = rng.pick([0.8, 1.2, 1.5, 2, 2.5, 3.5, 4]);
      a = rng.pick([2, 3, 4, 5, 10, -1, -2, 0.5]);
      b = rng.pick([-5, -3, -2, -1, 1, 2, 3, 4, 10]);
      answer = a * mu + b;
    } while (Math.abs(answer) < 0.1 || SL.ui.isCorrect(mu, { answer })); // E[−X + 3] = 1.5 for E[X] = 1.5 would just repeat it
    const coef = a === -1 ? '-' : tex(a);
    const sign = b < 0 ? '-' : '+';
    const y = coef + 'X ' + sign + ' ' + tex(Math.abs(b));
    const times = (a < 0 ? '(' + tex(a) + ')' : tex(a)) + CDOT;
    return {
      prompt: L(T`<p>Eine Zufallsvariable X hat den Erwartungswert \(E[X] = ${tex(mu)}\). Wie groß ist \(E[${y}]\)?</p>`,
        T`<p>A random variable X has expected value \(E[X] = ${tex(mu)}\). What is \(E[${y}]\)?</p>`),
      answer,
      percentHint: false,
      hints: [T`\(E[aX + b] = a\,E[X] + b\)`],
      solution: T`\(E[${y}] = ${times}${tex(mu)} ${sign} ${tex(Math.abs(b))} = ${tex(answer, 4)}\).`,
      mistakes: mistakesFor(answer, [
        { value: a * mu, message: L('Die Konstante wurde vergessen.', 'The constant was forgotten.') },
        { value: mu + b, message: L('Der Faktor vor X wurde vergessen.', 'The factor in front of X was forgotten.') },
        { value: a * (mu + b), message: L('Die Konstante wird nicht mit dem Faktor malgenommen.', 'The constant is not multiplied by the factor.') }
      ])
    };
  }

  // Difficulty 2: two steps, a complement, or a unit conversion.

  function pmfAtLeast(rng) {
    const n = rng.int(4, 5);
    const parts = randomParts(rng, n, 20);
    const k = rng.int(1, n - 1);
    const miss = rng.int(k, n - 1);
    const values = range(0, n - 1);
    const p = parts.map((a) => a / 20);
    const tailUnits = parts.slice(k).reduce((s, a) => s + a, 0);
    const answer = tailUnits / 20;
    const strict = (tailUnits - parts[k]) / 20;
    const knownSum = (20 - parts[miss]) / 20;
    const cells = p.map((x, i) => (i === miss ? '?' : num(x, 2)));
    const terms = p.slice(k).map((x) => tex(x, 2)).join(' + ');
    const mistakes = [
      { value: answer - p[miss], message: L('Der fehlende Wert gehört auch dazu. Bestimme ihn zuerst.', 'The missing value belongs to it too. Work it out first.') },
      { value: 1 - answer, message: L(T`Das ist \(P(N < ${k})\), das Gegenereignis.`, T`That is \(P(N < ${k})\), the complement.`) }
    ];
    if (strict > 0) mistakes.push({ value: strict, message: L(T`„Mindestens ${k}“ schließt \(N = ${k}\) ein.`, T`“At least ${k}” includes \(N = ${k}\).`) });
    return {
      prompt: fillsIntro(n - 1) + pmfTableHtml('N', values, cells) + L(T`<p>Wie groß ist \(P(N \ge ${k})\)?</p>`, T`<p>What is \(P(N \ge ${k})\)?</p>`),
      answer,
      hints: [
        L('Bestimme zuerst die fehlende Wahrscheinlichkeit: Alle zusammen ergeben 1.', 'First work out the missing probability: they all add up to 1.'),
        L(T`Addiere dann die Wahrscheinlichkeiten für \(N = ${k}, \dots, ${n - 1}\).`, T`Then add the probabilities for \(N = ${k}, \dots, ${n - 1}\).`)
      ],
      solution: L(T`Fehlender Wert: \(P(N = ${miss}) = 1 - ${tex(knownSum, 2)} = ${tex(p[miss], 2)}\). Dann \(P(N \ge ${k}) = ${terms} = ${tex(answer, 2)}\).`,
        T`Missing value: \(P(N = ${miss}) = 1 - ${tex(knownSum, 2)} = ${tex(p[miss], 2)}\). Then \(P(N \ge ${k}) = ${terms} = ${tex(answer, 2)}\).`),
      mistakes: mistakesFor(answer, mistakes.filter((m) => m.value > 1e-9))
    };
  }

  function expectedCount(rng) {
    const kind = rng.pick(['die', 'quotes', 'orders']);
    let n;
    let p;
    let pTex;
    let prompt;
    if (kind === 'die') {
      const ev = rng.pick([
        [L('eine 6', 'a 6'), 1 / 6, T`\tfrac16`],
        [L('eine 5 oder 6', 'a 5 or a 6'), 1 / 3, T`\tfrac13`],
        [L('eine gerade Zahl', 'an even number'), 1 / 2, T`\tfrac12`]
      ]);
      n = rng.pick([12, 18, 24, 30, 60]);
      p = ev[1];
      pTex = ev[2];
      prompt = L('<p>Ein fairer Würfel wird ' + n + '-mal geworfen. Wie oft erwartest du ' + ev[0] + '?</p>', '<p>A fair die is rolled ' + n + ' times. How many times do you expect ' + ev[0] + '?</p>');
    } else if (kind === 'quotes') {
      n = rng.pick([8, 10, 20, 25, 40]);
      p = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]);
      pTex = tex(p);
      prompt = L('<p>Du stellst heute ' + n + ' Quotes. Jede wird mit Wahrscheinlichkeit ' + num(p) + ' gefüllt; die Fills können voneinander abhängen. Wie viele Fills erwartest du?</p>',
        '<p>Today you post ' + n + ' quotes. Each is filled with probability ' + num(p) + '; the fills may depend on each other. How many fills do you expect?</p>');
    } else {
      n = rng.pick([10, 20, 50]);
      p = rng.pick([0.45, 0.55, 0.6, 0.7]);
      pTex = tex(p);
      prompt = L('<p>Von den nächsten ' + n + ' Orders ist jede mit Wahrscheinlichkeit ' + num(p) + ' ein Kauf. Käufe ziehen oft weitere Käufe nach sich. Wie viele Käufe erwartest du?</p>',
        '<p>Each of the next ' + n + ' orders is a buy with probability ' + num(p) + '. Buys often trigger further buys. How many buys do you expect?</p>');
    }
    const answer = n * p;
    return {
      prompt,
      answer,
      percentHint: false,
      hints: [
        L('Lege für jeden Versuch einen Indikator an: 1 bei Treffer, sonst 0.', 'Set up an indicator for each trial: 1 for a hit, 0 otherwise.'),
        L('Die Anzahl ist die Summe der Indikatoren – und Erwartungswerte addieren sich, auch bei Abhängigkeit.', 'The count is the sum of the indicators – and expected values add up, even with dependence.')
      ],
      solution: L(T`Ein Indikator pro Versuch, jeder mit Erwartungswert \(${pTex}\). Linearität: \(${n} \cdot ${pTex} = ${tex(answer, 4)}\).`,
        T`One indicator per trial, each with expected value \(${pTex}\). Linearity: \(${n} \cdot ${pTex} = ${tex(answer, 4)}\).`),
      mistakes: mistakesFor(answer, [
        { value: p, message: L('Das ist der Erwartungswert für einen einzelnen Versuch. Addiere über alle Versuche.', 'That is the expected value for a single trial. Add over all trials.') },
        { value: 1 - Math.pow(1 - p, n), message: L('Das wäre bei unabhängigen Versuchen die Wahrscheinlichkeit für mindestens einen Treffer. Gefragt ist aber eine erwartete Anzahl.', 'With independent trials that would be the probability of at least one hit. But the question asks for an expected count.') },
        { value: n * (1 - p), message: L('Das ist die erwartete Anzahl der übrigen Fälle.', 'That is the expected number of the other cases.') }
      ])
    };
  }

  function gameNet(rng) {
    let game;
    let stake;
    let net;
    do {
      const kind = rng.pick(['doubles', 'die', 'coins']);
      if (kind === 'doubles') {
        const a = rng.pick([6, 12, 18, 24, 30]);
        game = {
          a,
          gross: a / 6,
          grossTex: a + CDOT + T`\tfrac{6}{36}`,
          text: L('Du wirfst zwei Würfel. Bei einem Pasch bekommst du ' + euro(a) + ', sonst nichts.', 'You roll two dice. Doubles pay ' + euro(a) + ', anything else pays nothing.')
        };
      } else if (kind === 'die') {
        const a = rng.pick([6, 9, 12, 18]);
        const b = rng.pick([3, 6]);
        game = {
          a,
          gross: (a + b) / 6,
          grossTex: T`\tfrac{${a} + ${b}}{6}`,
          text: L('Du wirfst einen Würfel. Eine 6 bringt ' + euro(a) + ', eine 5 bringt ' + euro(b) + ', alles andere nichts.', 'You roll a die. A 6 pays ' + euro(a) + ', a 5 pays ' + euro(b) + ', anything else pays nothing.')
        };
      } else {
        const a = rng.pick([4, 8, 10, 12, 20]);
        game = {
          a,
          gross: a / 4,
          grossTex: a + CDOT + T`\tfrac14`,
          text: L('Du wirfst zwei Münzen. Zweimal Kopf bringt ' + euro(a) + ', sonst gibt es nichts.', 'You toss two coins. Two heads pay ' + euro(a) + ', anything else pays nothing.')
        };
      }
      stake = rng.pick([1, 2, 3, 4, 5]);
      net = game.gross - stake;
    } while (Math.abs(net) < 0.1);
    return {
      prompt: L('<p>' + game.text + ' Der Einsatz pro Runde ist ' + euro(stake) + '. Wie hoch ist dein erwarteter Gewinn pro Runde nach Abzug des Einsatzes?</p>',
        '<p>' + game.text + ' The stake per round is ' + euro(stake) + '. What is your expected gain per round after the stake?</p>'),
      answer: net,
      unit: '€',
      percentHint: false,
      hints: [
        L('Berechne zuerst die erwartete Auszahlung: Betrag mal Wahrscheinlichkeit.', 'First work out the expected payout: amount times probability.'),
        L(T`Dann den Einsatz abziehen: \(E[X - c] = E[X] - c\).`, T`Then subtract the stake: \(E[X - c] = E[X] - c\).`)
      ],
      solution: L(T`Erwartete Auszahlung in €: \(${game.grossTex} ${eq(game.gross)} ${tex(game.gross, 4)}\). Abzüglich Einsatz: \(${tex(game.gross, 4)} - ${stake} ${eq(net)} ${tex(net, 4)}\).`,
        T`Expected payout in €: \(${game.grossTex} ${eq(game.gross)} ${tex(game.gross, 4)}\). Minus the stake: \(${tex(game.gross, 4)} - ${stake} ${eq(net)} ${tex(net, 4)}\).`),
      mistakes: mistakesFor(net, [
        { value: game.gross, message: L('Das ist die erwartete Auszahlung. Der Einsatz fehlt noch.', 'That is the expected payout. The stake is still missing.') },
        { value: game.a - stake, message: L('Die Auszahlung kommt nur mit ihrer Wahrscheinlichkeit.', 'The payout comes only with its probability.') },
        { value: -net, message: L('Vorzeichen prüfen: Auszahlung minus Einsatz.', 'Check the sign: payout minus stake.') }
      ])
    };
  }

  function tradeFees(rng) {
    let mu;
    let value;
    let fee;
    let n;
    let perTrade;
    do {
      mu = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
      value = rng.pick([5, 10, 12.5]);
      fee = rng.pick([0.5, 1, 1.5, 2]);
      n = rng.pick([50, 100, 200]);
      perTrade = value * mu - fee;
    } while (Math.abs(perTrade) < 0.2);
    const answer = n * perTrade;
    return {
      prompt: L(T`<p>Dein Gewinn pro Trade G in Ticks hat \(E[G] = ${tex(mu)}\). Ein Tick ist ${euro(value)} wert, jeder Trade kostet ${euro(fee)} Gebühr, und du machst ${n} Trades am Tag. Wie viel verdienst du im Schnitt pro Tag?</p>`,
        T`<p>Your profit per trade G in ticks has \(E[G] = ${tex(mu)}\). One tick is worth ${euro(value)}, each trade costs a fee of ${euro(fee)}, and you make ${n} trades a day. How much do you earn per day on average?</p>`),
      answer,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Pro Trade in Euro: \(E[${tex(value)}\,G - ${tex(fee)}] = ${tex(value)} \cdot E[G] - ${tex(fee)}\).`, T`Per trade in euros: \(E[${tex(value)}\,G - ${tex(fee)}] = ${tex(value)} \cdot E[G] - ${tex(fee)}\).`),
        L('Dann mit der Anzahl der Trades malnehmen – Erwartungswerte addieren sich.', 'Then multiply by the number of trades – expected values add up.')
      ],
      solution: L(T`Pro Trade in €: \(${tex(value)} \cdot ${tex(mu)} - ${tex(fee)} = ${tex(perTrade, 4)}\). Pro Tag in €: \(${n} \cdot ${texP(perTrade, 4)} = ${tex(answer, 4)}\).`,
        T`Per trade in €: \(${tex(value)} \cdot ${tex(mu)} - ${tex(fee)} = ${tex(perTrade, 4)}\). Per day in €: \(${n} \cdot ${texP(perTrade, 4)} = ${tex(answer, 4)}\).`),
      mistakes: mistakesFor(answer, [
        { value: n * value * mu, message: L('Die Gebühren fehlen.', 'The fees are missing.') },
        { value: perTrade, message: L('Das ist der Erwartungswert pro Trade. Gefragt ist der ganze Tag.', 'That is the expected value per trade. The question asks for the whole day.') },
        { value: n * (mu - fee), message: L('Rechne die Ticks erst in Euro um, bevor du die Gebühr abziehst.', 'Convert the ticks into euros before subtracting the fee.') }
      ])
    };
  }

  // Difficulty 3: work backwards, combine ideas, market-making contexts.

  function solveValue(rng) {
    const a = rng.int(1, 4);
    const x = rng.int(6, 20);
    const parts = randomParts(rng, 3, 20);
    const p = parts.map((u) => u / 20);
    const e = (a * parts[1] + x * parts[2]) / 20;
    const rest = (x * parts[2]) / 20;
    return {
      prompt: L('<p>Ein Spiel zahlt 0 €, ' + euro(a) + ' oder einen unbekannten Betrag x Euro:</p>', '<p>A game pays €0, ' + euro(a) + ' or an unknown amount of x euros:</p>') +
        pmfTableHtml('X', [0, a, 'x'], p.map((q) => num(q, 2))) +
        L('<p>Der erwartete Gewinn ist ' + euro(e) + '. Wie groß ist x?</p>', '<p>The expected win is ' + euro(e) + '. How large is x?</p>'),
      answer: x,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Setze an: \(${tex(e, 4)} = 0 \cdot ${tex(p[0], 2)} + ${a} \cdot ${tex(p[1], 2)} + x \cdot ${tex(p[2], 2)}\).`, T`Set up: \(${tex(e, 4)} = 0 \cdot ${tex(p[0], 2)} + ${a} \cdot ${tex(p[1], 2)} + x \cdot ${tex(p[2], 2)}\).`),
        L('Ziehe den bekannten Beitrag ab und teile durch die Wahrscheinlichkeit von x.', 'Subtract the known contribution and divide by the probability of x.')
      ],
      solution: T`\(x = \dfrac{${tex(e, 4)} - ${a} \cdot ${tex(p[1], 2)}}{${tex(p[2], 2)}} = \dfrac{${tex(rest, 4)}}{${tex(p[2], 2)}} = ${x}\).`,
      mistakes: mistakesFor(x, [
        { value: e / p[2], message: L('Ziehe zuerst den Beitrag der bekannten Auszahlung ab.', 'First subtract the contribution of the known payout.') },
        { value: rest, message: L('Teile noch durch die Wahrscheinlichkeit von x.', 'Now divide by the probability of x.') }
      ])
    };
  }

  const ticks = (k) => k + L(k === 1 ? ' Tick' : ' Ticks', k === 1 ? ' tick' : ' ticks');

  function breakEven(rng) {
    const gain = rng.pick([1, 2, 3]);
    if (rng.bernoulli(0.5)) {
      let loss;
      do { loss = rng.pick([1, 2, 3, 4, 5, 6, 8]); } while (loss === gain); // gain = loss would give ½ at a glance
      const answer = loss / (gain + loss);
      return {
        prompt: L('<p>Bei jedem Fill deiner Quote verdienst du ' + ticks(gain) + ', wenn die Gegenseite uninformiert ist. Ist sie informiert, verlierst du ' + ticks(loss) + '. Wie groß muss die Wahrscheinlichkeit p für „uninformiert“ mindestens sein, damit sich die Quote im Schnitt lohnt (erwarteter Gewinn mindestens 0)?</p>',
          '<p>On each fill of your quote you earn ' + ticks(gain) + ' if the counterparty is uninformed. If it is informed, you lose ' + ticks(loss) + '. How large must the probability p of “uninformed” be at least for the quote to pay off on average (expected profit at least 0)?</p>'),
        answer,
        hints: [
          T`\(E[G] = p \cdot ${gain} - (1 - p) \cdot ${loss}\)`,
          L(T`Setze \(E[G] = 0\) und löse nach p auf.`, T`Set \(E[G] = 0\) and solve for p.`)
        ],
        solution: T`\(p \cdot ${gain} = (1 - p) \cdot ${loss} \;\Rightarrow\; p \cdot ${gain + loss} = ${loss} \;\Rightarrow\; p = \tfrac{${loss}}{${gain + loss}} ${eq(answer)} ${tex(answer, 3)}\).`,
        mistakes: mistakesFor(answer, [
          { value: gain / (gain + loss), message: L('Zähler vertauscht: Je größer der Verlust, desto größer muss p sein.', 'Numerator swapped: the larger the loss, the larger p must be.') },
          { value: loss / gain, message: L(T`Aus \(p \cdot ${gain} = (1 - p) \cdot ${loss}\) folgt \(p \cdot (${gain} + ${loss}) = ${loss}\) – teile durch die Summe.`, T`From \(p \cdot ${gain} = (1 - p) \cdot ${loss}\) you get \(p \cdot (${gain} + ${loss}) = ${loss}\) – divide by the sum.`) }
        ])
      };
    }
    const p = rng.pick([0.6, 0.7, 0.75, 0.8, 0.9]);
    const answer = (p * gain) / (1 - p);
    return {
      prompt: L('<p>Bei jedem Fill deiner Quote verdienst du ' + ticks(gain) + ', wenn die Gegenseite uninformiert ist (Wahrscheinlichkeit ' + num(p) + '). Ist sie informiert, verlierst du L Ticks. Wie groß darf L höchstens sein, damit der erwartete Gewinn pro Fill nicht negativ wird?</p>',
        '<p>On each fill of your quote you earn ' + ticks(gain) + ' if the counterparty is uninformed (probability ' + num(p) + '). If it is informed, you lose L ticks. How large may L be at most so that the expected profit per fill does not turn negative?</p>'),
      answer,
      percentHint: false,
      hints: [
        T`\(E[G] = ${tex(p)} \cdot ${gain} - ${tex(1 - p)} \cdot L\)`,
        L(T`Setze \(E[G] = 0\) und löse nach L auf.`, T`Set \(E[G] = 0\) and solve for L.`)
      ],
      solution: T`\(${tex(p)} \cdot ${gain} = ${tex(1 - p)} \cdot L \;\Rightarrow\; L = \tfrac{${tex(p * gain)}}{${tex(1 - p)}} ${eq(answer)} ${tex(answer, 3)}\).`,
      mistakes: mistakesFor(answer, [
        { value: p * gain, message: L('Teile noch durch die Wahrscheinlichkeit für „informiert“.', 'Now divide by the probability of “informed”.') },
        { value: ((1 - p) * gain) / p, message: L('Die Wahrscheinlichkeiten sind vertauscht.', 'The probabilities are swapped.') }
      ])
    };
  }

  function mmSpread(rng) {
    let n;
    let s;
    let q;
    let loss;
    let perFill;
    do {
      n = rng.pick([40, 50, 80, 100, 120]);
      s = rng.pick([0.5, 1, 1.5, 2]);
      q = rng.pick([0.1, 0.2, 0.25, 0.3]);
      loss = rng.pick([2, 3, 4, 5]);
      perFill = (1 - q) * s - q * loss;
    } while (Math.abs(perFill) < 0.05);
    const answer = n * perFill;
    const note = answer < 0
      ? L(' Negativ: Die informierten Händler fressen den Spread auf – der Market Maker müsste seinen Spread weiter machen.', ' Negative: the informed traders eat up the spread – the market maker would have to widen the spread.')
      : '';
    return {
      prompt: L('<p>Du bekommst heute ' + n + ' Fills. Bei jedem Fill verdienst du den halben Spread von ' + euro(s) + ' – außer die Gegenseite ist informiert (Wahrscheinlichkeit ' + num(q) + '): Dann verlierst du bei diesem Fill stattdessen ' + euro(loss) + '. Wie hoch ist dein erwarteter Gewinn für den Tag?</p>',
        '<p>Today you get ' + n + ' fills. On each fill you earn the half-spread of ' + euro(s) + ' – unless the counterparty is informed (probability ' + num(q) + '): then you lose ' + euro(loss) + ' on that fill instead. What is your expected profit for the day?</p>'),
      answer,
      unit: '€',
      percentHint: false,
      hints: [
        L('Berechne zuerst den erwarteten Gewinn eines einzelnen Fills.', 'First work out the expected profit of a single fill.'),
        L('Dann mit der Anzahl der Fills malnehmen (Linearität).', 'Then multiply by the number of fills (linearity).')
      ],
      solution: L(T`Pro Fill in €: \(${tex(1 - q)} \cdot ${tex(s)} - ${tex(q)} \cdot ${loss} = ${tex(perFill, 4)}\). Pro Tag in €: \(${n} \cdot ${texP(perFill, 4)} = ${tex(answer, 4)}\).`,
        T`Per fill in €: \(${tex(1 - q)} \cdot ${tex(s)} - ${tex(q)} \cdot ${loss} = ${tex(perFill, 4)}\). Per day in €: \(${n} \cdot ${texP(perFill, 4)} = ${tex(answer, 4)}\).`) + note,
      mistakes: mistakesFor(answer, [
        { value: n * s, message: L('Das ist der Gewinn ohne informierte Händler. Die Verluste fehlen.', 'That is the profit without informed traders. The losses are missing.') },
        { value: perFill, message: L('Das ist der Erwartungswert pro Fill. Gefragt ist der ganze Tag.', 'That is the expected value per fill. The question asks for the whole day.') },
        { value: n * (1 - q) * s, message: L('Die Verluste bei informierten Händlern fehlen.', 'The losses against informed traders are missing.') },
        { value: n * (s - q * loss), message: L('Bei einem informierten Fill verdienst du den Spread nicht – der Spread zählt nur mit Wahrscheinlichkeit 1 − q.', 'On an informed fill you don’t earn the spread – the spread counts only with probability 1 − q.') }
      ])
    };
  }

  function neighbourPairs(rng) {
    const kind = rng.pick(['hh', 'same', 'up']);
    const n = rng.int(8, 30);
    const spec = {
      hh: {
        p: 1 / 4,
        pTex: T`\tfrac14`,
        text: L('<p>Eine faire Münze wird ' + n + '-mal geworfen. Wie oft erwartest du zweimal Kopf direkt hintereinander? Gezählt wird jedes Paar benachbarter Würfe, die beide Kopf zeigen.</p>',
          '<p>A fair coin is tossed ' + n + ' times. How many times do you expect two heads in a row? Every pair of neighbouring tosses that both show heads counts.</p>'),
        alt: { value: (n - 1) / 2, message: L('Ein Paar zeigt nur mit Wahrscheinlichkeit 1/4 zweimal Kopf.', 'A pair shows two heads only with probability 1/4.') }
      },
      same: {
        p: 1 / 2,
        pTex: T`\tfrac12`,
        text: L('<p>Eine faire Münze wird ' + n + '-mal geworfen. Wie oft erwartest du, dass zwei benachbarte Würfe dasselbe zeigen?</p>',
          '<p>A fair coin is tossed ' + n + ' times. How many times do you expect two neighbouring tosses to show the same side?</p>'),
        alt: { value: (n - 1) / 4, message: L('„Dasselbe“ heißt zweimal Kopf oder zweimal Zahl: Wahrscheinlichkeit 1/2.', '“The same” means two heads or two tails: probability 1/2.') }
      },
      up: {
        p: 15 / 36,
        pTex: T`\tfrac{15}{36}`,
        text: L('<p>Ein fairer Würfel wird ' + n + '-mal geworfen. Wie oft erwartest du, dass ein Wurf eine höhere Augenzahl zeigt als der Wurf direkt davor?</p>',
          '<p>A fair die is rolled ' + n + ' times. How many times do you expect a roll to show a higher number than the roll just before it?</p>'),
        alt: { value: (n - 1) / 2, message: L('„Höher“ hat nicht Wahrscheinlichkeit 1/2: Bei 6 der 36 Paare sind beide gleich. Es bleiben 15 von 36.', '“Higher” does not have probability 1/2: in 6 of the 36 pairs both are equal. That leaves 15 of 36.') }
      }
    }[kind];
    const answer = (n - 1) * spec.p;
    return {
      prompt: spec.text,
      answer,
      percentHint: false,
      hints: [
        L('Lege für jedes Paar benachbarter Würfe einen Indikator an.', 'Set up an indicator for each pair of neighbouring throws.'),
        L('Wie viele solche Paare gibt es, und wie wahrscheinlich ist ein Treffer pro Paar?', 'How many such pairs are there, and how likely is a hit for each pair?')
      ],
      solution: L(T`${n - 1} Paare, jedes mit Wahrscheinlichkeit \(${spec.pTex}\): \(${n - 1} \cdot ${spec.pTex} ${eq(answer)} ${tex(answer, 4)}\). Die Linearität gilt, obwohl sich die Paare überlappen.`,
        T`${n - 1} pairs, each with probability \(${spec.pTex}\): \(${n - 1} \cdot ${spec.pTex} ${eq(answer)} ${tex(answer, 4)}\). Linearity holds even though the pairs overlap.`),
      mistakes: mistakesFor(answer, [
        { value: n * spec.p, message: L('Bei ' + n + ' Würfen gibt es nur ' + (n - 1) + ' Paare benachbarter Würfe.', n + ' throws have only ' + (n - 1) + ' pairs of neighbouring throws.') },
        spec.alt
      ])
    };
  }

  SL.registerPractice(AREA, 4, [
    { difficulty: 1, gen: pmfMissing },
    { difficulty: 1, gen: expectationTable },
    { difficulty: 1, gen: diceVariable },
    { difficulty: 1, gen: linearMean },
    { difficulty: 2, gen: pmfAtLeast },
    { difficulty: 2, gen: expectedCount },
    { difficulty: 2, gen: gameNet },
    { difficulty: 2, gen: tradeFees },
    { difficulty: 3, gen: solveValue },
    { difficulty: 3, gen: breakEven },
    { difficulty: 3, gen: mmSpread },
    { difficulty: 3, gen: neighbourPairs }
  ]);

  // ---------- Market-making link ----------

  // "0,3 Ticks" / "0.3 ticks" in running text.
  const bridgeTicks = (x) => num(x) + L(x === 1 ? ' Tick' : ' Ticks', x === 1 ? ' tick' : ' ticks');
  const TICKS = L('Ticks', 'ticks');
  const round2 = (x) => Math.round(x * 100) / 100;

  // The informed-counterparty setting of the link: with probability q the price then moves m ticks against you.
  const bridgeInformed = (q, m) => L('Mit Wahrscheinlichkeit ' + num(q) + ' war die Gegenseite informiert; dann läuft der Kurs danach um ' + bridgeTicks(m) + ' gegen dich, sonst bleibt er.',
    'With probability ' + num(q) + ' the counterparty was informed; then the price moves ' + bridgeTicks(m) + ' against you afterwards, otherwise it stays.');

  // Task 1: the edge per trade, by linearity.
  function bridgeEdge(rng) {
    let h;
    let q;
    let m;
    let c;
    let answer;
    do {
      h = rng.pick([1, 1.5, 2, 2.5, 3]);
      q = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3]);
      m = rng.pick([3, 4, 5, 6, 8]);
      c = rng.pick([0.1, 0.2, 0.3, 0.5]);
      answer = round2(h - q * m - c);
    } while (Math.abs(answer) < 0.05 || [h, q, c].some((x) => SL.ui.isCorrect(x, { answer }))); // not a repeat of a given number
    const note = answer < 0
      ? L(' Negativ: Die Informierten fressen den Spread auf – du müsstest breiter quotieren.', ' Negative: the informed traders eat up the spread – you would have to quote wider.')
      : '';
    return {
      prompt: L('<p>Bei jedem Fill verdienst du den halben Spread von ' + bridgeTicks(h) + '. ', '<p>On every fill you earn the half-spread of ' + bridgeTicks(h) + '. ') + bridgeInformed(q, m) +
        L(' Jeder Trade kostet ' + bridgeTicks(c) + ' Gebühr. Wie groß ist dein erwarteter Gewinn \\(E[G]\\) pro Trade? Einen Verlust gibst du negativ ein.</p>',
          ' Each trade costs a fee of ' + bridgeTicks(c) + '. What is your expected profit \\(E[G]\\) per trade? Enter a loss as a negative number.</p>'),
      answer,
      unit: TICKS,
      percentHint: false,
      hints: [
        L(T`\(G = ${tex(h)} - ${tex(c)} - X\), wobei \(X\) die Kursbewegung gegen dich ist: \(${m}\) mit Wahrscheinlichkeit \(${tex(q)}\), sonst 0.`,
          T`\(G = ${tex(h)} - ${tex(c)} - X\), where \(X\) is the price move against you: \(${m}\) with probability \(${tex(q)}\), otherwise 0.`),
        L(T`Linearität: \(E[${tex(h)} - ${tex(c)} - X] = ${tex(h)} - ${tex(c)} - E[X]\).`, T`Linearity: \(E[${tex(h)} - ${tex(c)} - X] = ${tex(h)} - ${tex(c)} - E[X]\).`)
      ],
      solution: L(T`\(E[X] = ${tex(q)} \cdot ${m} = ${tex(q * m)}\), also \(E[G] = ${tex(h)} - ${tex(q * m)} - ${tex(c)} = ${tex(answer)}\) Ticks.`,
        T`\(E[X] = ${tex(q)} \cdot ${m} = ${tex(q * m)}\), so \(E[G] = ${tex(h)} - ${tex(q * m)} - ${tex(c)} = ${tex(answer)}\) ticks.`) + note,
      mistakes: mistakesFor(answer, [
        { value: round2(h - c), message: L('Die erwartete Kursbewegung gegen dich fehlt.', 'The expected price move against you is missing.') },
        { value: round2(h - q * m), message: L('Die Gebühr fehlt.', 'The fee is missing.') },
        { value: round2(h - m - c), message: L('Die Kursbewegung trifft dich nur mit Wahrscheinlichkeit ' + num(q) + '.', 'The price move only hits you with probability ' + num(q) + '.') }
      ])
    };
  }

  // Task 2: the expected profit of a day in euros (linearity with tick value, fee and many trades).
  function bridgeDayProfit(rng) {
    let g;
    let v;
    let f;
    let per;
    do {
      g = rng.pick([0.2, 0.3, 0.4, 0.5, 0.8]);
      v = rng.pick([1, 2, 5, 10]);
      f = rng.pick([0.25, 0.5, 1]);
      per = round2(v * g - f);
    } while (Math.abs(per) < 0.05);
    const n = rng.pick([200, 400, 500, 1000]);
    const answer = round2(n * per);
    return {
      prompt: L('<p>Vor Gebühren hat dein Gewinn pro Trade den Erwartungswert \\(E[G] = ' + tex(g) + '\\) Ticks. Ein Tick ist ' + euro(v) + ' wert, jeder Trade kostet ' + euro(f) + ' Gebühr, und du machst ' + num(n, 0) + ' Trades am Tag. Wie viel Euro Gewinn erwartest du am Tag? Einen Verlust gibst du negativ ein.</p>',
        '<p>Before fees, your profit per trade has expectation \\(E[G] = ' + tex(g) + '\\) ticks. One tick is worth ' + euro(v) + ', each trade costs a fee of ' + euro(f) + ', and you make ' + num(n, 0) + ' trades a day. How many euros of profit do you expect per day? Enter a loss as a negative number.</p>'),
      answer,
      unit: '€',
      percentHint: false,
      hints: [
        L(T`Pro Trade in Euro: \(${tex(v)}G - ${tex(f)}\). Nutze die Linearität.`, T`Per trade in euros: \(${tex(v)}G - ${tex(f)}\). Use linearity.`),
        L('Dann mit der Zahl der Trades malnehmen.', 'Then multiply by the number of trades.')
      ],
      solution: L(T`Pro Trade: \(E[${tex(v)}G - ${tex(f)}] = ${tex(v)} \cdot ${tex(g)} - ${tex(f)} = ${tex(per)}\) €. Pro Tag: \(${n} \cdot ${texP(per)} = ${tex(answer)}\) €.`,
        T`Per trade: \(E[${tex(v)}G - ${tex(f)}] = ${tex(v)} \cdot ${tex(g)} - ${tex(f)} = ${tex(per)}\) €. Per day: \(${n} \cdot ${texP(per)} = ${tex(answer)}\) €.`) +
        (answer < 0 ? L(' Die Gebühren fressen den Vorteil auf.', ' The fees eat up the edge.') : ''),
      mistakes: mistakesFor(answer, [
        { value: round2(n * v * g), message: L('Die Gebühren fehlen.', 'The fees are missing.') },
        { value: per, message: L('Das ist der Erwartungswert pro Trade. Gefragt ist der ganze Tag.', 'That is the expected value per trade. The question asks for the whole day.') },
        { value: round2(n * (g - f)), message: L('Erst die Ticks in Euro umrechnen, dann die Gebühr abziehen.', 'First convert the ticks into euros, then subtract the fee.') }
      ])
    };
  }

  // Task 3 (decision): the smallest half-spread that still pays.
  function bridgeMinHalfSpread(rng) {
    const q = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3]);
    const m = rng.pick([2, 3, 4, 5, 6, 8]);
    const c = rng.pick([0.1, 0.2, 0.3, 0.5]);
    const answer = round2(q * m + c);
    return {
      prompt: '<p>' + bridgeInformed(q, m) +
        L(' Jeder Trade kostet ' + bridgeTicks(c) + ' Gebühr. Welchen <strong>halben Spread</strong> musst du mindestens quotieren, damit sich das Quotieren im Mittel lohnt, also \\(E[G] \\ge 0\\) gilt?</p>',
          ' Each trade costs a fee of ' + bridgeTicks(c) + '. What is the smallest <strong>half-spread</strong> you can quote so that quoting pays on average, that is \\(E[G] \\ge 0\\)?</p>'),
      answer,
      unit: TICKS,
      percentHint: false,
      hints: [L(T`Mit halbem Spread \(h\) ist \(E[G] = h - ${tex(q)} \cdot ${m} - ${tex(c)}\). Setze das auf 0.`,
        T`With half-spread \(h\), \(E[G] = h - ${tex(q)} \cdot ${m} - ${tex(c)}\). Set this to 0.`)],
      solution: L(T`\(h - ${tex(q)} \cdot ${m} - ${tex(c)} \ge 0\) heißt \(h \ge ${tex(q * m)} + ${tex(c)} = ${tex(answer)}\) Ticks. Mehr Informierte oder größere Kursbewegungen zwingen dich zu einem breiteren Spread.`,
        T`\(h - ${tex(q)} \cdot ${m} - ${tex(c)} \ge 0\) means \(h \ge ${tex(q * m)} + ${tex(c)} = ${tex(answer)}\) ticks. More informed traders or larger price moves force you to a wider spread.`),
      mistakes: mistakesFor(answer, [
        { value: round2(q * m), message: L('Die Gebühr muss der halbe Spread auch decken.', 'The half-spread has to cover the fee as well.') },
        { value: round2(m + c), message: L('Die Kursbewegung trifft dich nur mit Wahrscheinlichkeit ' + num(q) + '.', 'The price move only hits you with probability ' + num(q) + '.') },
        { value: round2(2 * answer), message: L('Das ist der ganze Spread. Gefragt ist der halbe.', 'That is the full spread. The question asks for half of it.') }
      ])
    };
  }

  SL.registerBridge(AREA, 4, {
    title: L('Verdienst du im Mittel Geld?', 'Do you make money on average?'),
    summary: L('Der Erwartungswert sagt dir, ob deine Quotes im Schnitt verdienen: halber Spread minus erwartete Kursbewegung gegen dich minus Gebühren – dein Vorteil pro Trade.',
      'Expectation tells you whether your quotes earn money on average: half-spread minus the expected price move against you minus fees – your edge per trade.'),
    situation: L('<p>Bei jedem Fill verdienst du den halben Spread von 2 Ticks. In 20 % der Fälle war die Gegenseite aber informiert, und der Kurs läuft danach um 6 Ticks gegen dich. Dazu kostet jeder Trade 0,3 Ticks Gebühr. Lohnt sich das Quotieren?</p>',
      '<p>On every fill you earn the half-spread of 2 ticks. But in 20% of cases the counterparty was informed, and the price then moves 6 ticks against you. On top of that, each trade costs a fee of 0.3 ticks. Is quoting worth it?</p>'),
    contributes: L(T`<p>Dein Gewinn \(G\) pro Trade ist eine Zufallsvariable: \(+1{,}7\) Ticks mit Wahrscheinlichkeit 0,8 und \(-4{,}3\) Ticks mit 0,2. Mit der Linearität des Erwartungswerts geht es direkt:</p>\[E[G] = 2 - 0{,}2 \cdot 6 - 0{,}3 = 0{,}5 \text{ Ticks}.\]<p>Über 1000 Trades erwartest du also 500 Ticks. Erwartet heißt aber nicht typisch: Kein einzelner Trade bringt 0,5 Ticks.</p>`,
      T`<p>Your profit \(G\) per trade is a random variable: \(+1.7\) ticks with probability 0.8 and \(-4.3\) ticks with 0.2. Linearity of expectation gets you there directly:</p>\[E[G] = 2 - 0.2 \cdot 6 - 0.3 = 0.5 \text{ ticks}.\]<p>Over 1000 trades you therefore expect 500 ticks. But expected does not mean typical: no single trade makes 0.5 ticks.</p>`),
    later: L('<p>Ob ein gemessener Vorteil echt ist oder Glück, prüfst du in Wahrscheinlichkeit 8. In Prozesse 6 siehst du die Kehrseite: Ist der erwartete Gewinn 0 – ein faires Spiel –, macht ihn keine begrenzte Stoppregel positiv.</p>',
      '<p>Whether a measured edge is real or luck, you check in Probability 8. Processes 6 shows the flip side: if the expected profit is 0 – a fair game – no bounded stopping rule makes it positive.</p>'),
    tasks: [bridgeEdge, bridgeDayProfit, bridgeMinHalfSpread]
  });
})(window.SL = window.SL || {});
