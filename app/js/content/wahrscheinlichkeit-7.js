/* Wahrscheinlichkeit, Level 7: Mehrere Zufallsvariablen. Six card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct, fixed } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';

  // ---------- Small helpers ----------

  const f2 = (v) => fixed(v, 2);
  const round6 = (x) => Math.round(x * 1e6) / 1e6;
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const rowSums = (data) => data.map((r) => round6(sum(r)));
  const colSums = (data) => data[0].map((_, j) => round6(sum(data.map((r) => r[j]))));
  const minus = (v) => String(v).replace('-', '−');
  // Thin spaces keep the column headers narrow.
  const xLabels = (xs) => xs.map((x) => 'X\u2009=\u2009' + minus(x));
  const yLabels = (ys) => ys.map((y) => 'Y\u2009=\u2009' + minus(y));
  // Negative numbers inside a TeX product get brackets.
  const texP = (v, d) => (v < 0 ? '(' + tex(v, d) + ')' : tex(v, d));

  // Diagnosed mistakes are only useful if they differ clearly from the answer.
  const distinct = (answer, mistakes) => mistakes.filter((m) => m && Number.isFinite(m.value) &&
    Math.abs(m.value - answer) > 0.015 * Math.abs(answer) + 1e-9);

  /*
   * A table as HTML. rows/cols: header HTML; cells[i][j]: HTML.
   * o: { corner, rowM: [html], colM: [html], total: html (margins are shown when rowM is given),
   *      hl(i, j): highlight a cell, mhl: 'r0' | 'c2' | 't' highlights a margin cell, mLabel }
   * The margin column is headed Σ (narrow); the margin row is labelled “gesamt” / “total”.
   */
  function gridHtml(rows, cols, cells, o) {
    const opt = o || {};
    const word = opt.mLabel || L('gesamt', 'total');
    const attr = (on, extra) => {
      const list = [on ? 'is-hl' : '', extra || ''].filter(Boolean);
      return list.length ? ' class="' + list.join(' ') + '"' : '';
    };
    const margins = !!opt.rowM;
    // Tighter cells than the default table so that five columns fit on a 320 px screen.
    const pad = ' style="padding-left:7px;padding-right:7px"';
    const th = (content, cls) => '<th' + (cls ? ' class="' + cls + '"' : '') + pad + '>' + content + '</th>';
    const td = (content, a) => '<td' + a + pad + '>' + content + '</td>';
    let html = '<div class="table-scroll"><table class="two-way" style="font-size:0.9rem"><thead><tr>' + th(opt.corner || '') +
      cols.map((c) => th(c)).join('') + (margins ? th('Σ', 'tw-total') : '') + '</tr></thead><tbody>';
    rows.forEach((r, i) => {
      html += '<tr>' + th(r) + cells[i].map((v, j) => td(v, attr(opt.hl && opt.hl(i, j)))).join('') +
        (margins ? td(opt.rowM[i], attr(opt.mhl === 'r' + i, 'tw-total')) : '') + '</tr>';
    });
    if (margins) {
      html += '<tr class="tw-total">' + th(word) + opt.colM.map((v, j) => td(v, attr(opt.mhl === 'c' + j))).join('') +
        td(opt.total !== undefined ? opt.total : '', attr(opt.mhl === 't')) + '</tr>';
    }
    return html + '</tbody></table></div>';
  }

  // Joint distribution with two decimals; o.margins adds row and column sums, o.hide(i, j) covers a cell.
  function jointHtml(rows, cols, data, o) {
    const opt = Object.assign({}, o);
    const cells = data.map((r, i) => r.map((v, j) => (opt.hide && opt.hide(i, j) ? '?' : f2(v))));
    if (opt.margins) {
      opt.rowM = rowSums(data).map(f2);
      opt.colM = colSums(data).map(f2);
      opt.total = num(round6(sum(data.map(sum))));
    }
    return gridHtml(rows, cols, cells, opt);
  }

  const showHtml = (html) => (el) => el.appendChild(h('div', { html }));

  // ---------- Shared data ----------

  // 100 trades of market A: direction Y (rows: buy = +1, sell = −1) and size X in lots (columns).
  const BUY = L('Kauf', 'Buy');
  const SELL = L('Verkauf', 'Sell');
  const DIRS = [BUY, SELL];
  const SIZES = [L('1 Lot', '1 lot'), L('2 Lots', '2 lots'), L('3 Lots', '3 lots')];
  // Narrow column headers for tables: the corner names the unit.
  const SIZE_HEAD = ['1', '2', '3'];
  const LOTS = L('Lots →', 'lots →');
  const COUNTS = [[30, 15, 5], [20, 15, 15]];
  const TRADES = COUNTS.map((r) => r.map((c) => c / 100));
  // Market B: the same margins, but size and direction are independent.
  const MARKET_B = [[0.25, 0.15, 0.1], [0.25, 0.15, 0.1]];
  const P_DIR = rowSums(TRADES);
  const P_SIZE = colSums(TRADES);
  const E_SIZE = round6(sum(P_SIZE.map((p, j) => (j + 1) * p)));
  const COND = TRADES.map((r, i) => r.map((v) => round6(v / P_DIR[i])));
  const E_COND = COND.map((r) => round6(sum(r.map((p, j) => (j + 1) * p))));

  // What X and Y mean for the trades of market A, restated for cards that use them without saying so.
  const TRADE_GIVEN = L(T`Trades in Markt A: \(X\) = Größe in Lots (1, 2 oder 3), \(Y\) = Richtung (\(+1\) Kauf, \(-1\) Verkauf).`,
    T`Trades in market A: \(X\) = size in lots (1, 2 or 3), \(Y\) = direction (\(+1\) buy, \(-1\) sell).`);

  const tradeHtml = (data, o) => jointHtml(DIRS, SIZE_HEAD, data, Object.assign({ corner: LOTS }, o));
  const tradeTable = (o) => showHtml(tradeHtml(TRADES, o));
  const countsHtml = (o) => gridHtml(DIRS, SIZE_HEAD, COUNTS.map((r) => r.map(String)), Object.assign({ corner: LOTS }, o));

  // Fills of a quote in one minute (X = 0, 1, 2) and whether the mid-price moves (Y = 1) or not (Y = 0).
  const FILLS = [[0.2, 0.25, 0.1], [0.05, 0.15, 0.25]];
  const FILLS_X = colSums(FILLS);
  const FILLS_EX = round6(sum(FILLS_X.map((p, x) => x * p)));
  const FILLS_PY1 = rowSums(FILLS)[1];
  const FILLS_NUM = round6(sum(FILLS[1].map((p, x) => x * p)));
  const fillsTable = (o) => showHtml(jointHtml(yLabels([0, 1]), xLabels([0, 1, 2]), FILLS, o));

  const plainGrid = (el) => W.diceGrid(el, { mode: 'show', label: 'pair' });

  // ---------- Level widgets ----------

  // Simulated trades from market A: relative frequencies fill the joint table.
  function tradeSim(el, api) {
    const TARGET = 500;
    const counts = TRADES.map((r) => r.map(() => 0));
    const cells = [];
    TRADES.forEach((r, i) => r.forEach((p, j) => cells.push({ i, j, p })));
    let n = 0;
    let last = null;
    const lastBox = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const tableBox = h('div');
    const goal = h('p', { class: 'sim-goal' });

    function drawOne() {
      const u = api.rng.uniform();
      let acc = 0;
      for (const c of cells) {
        acc += c.p;
        if (u < acc) return c;
      }
      return cells[cells.length - 1];
    }

    function run(m) {
      for (let k = 0; k < m; k += 1) {
        const c = drawOne();
        counts[c.i][c.j] += 1;
        last = c;
        n += 1;
      }
      draw();
      if (n >= TARGET) api.done();
    }

    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Trade', '1 trade'), () => run(1)),
        SL.ui.button(L('100 Trades', '100 trades'), () => run(100), 'btn-primary')),
      lastBox, tableBox,
      h('p', { class: 'muted small' }, L('Oben: Anteil in deiner Simulation; darunter klein: Wahrscheinlichkeit', 'Top: share in your simulation; small, below: probability')),
      goal);

    function draw() {
      clear(lastBox);
      if (last) {
        lastBox.append(h('span', { class: 'muted small' }, L('Letzter Trade: ', 'Last trade: ')),
          h('span', { class: 'sim-verdict is-hit' }, DIRS[last.i] + ', ' + SIZES[last.j]));
      }
      const html = TRADES.map((r, i) => r.map((p, j) => (n ? f2(counts[i][j] / n) : '–') + '<br><span class="muted small">' + f2(p) + '</span>'));
      tableBox.innerHTML = gridHtml(DIRS, SIZE_HEAD, html, { corner: LOTS, hl: last ? (i, j) => i === last.i && j === last.j : null });
      goal.textContent = n < TARGET
        ? L(n + ' Trades; noch ' + (TARGET - n) + ' bis zum Ziel von ' + TARGET + '.', n + ' trades; ' + (TARGET - n) + ' more to reach the goal of ' + TARGET + '.')
        : L(n + ' Trades; Ziel erreicht.', n + ' trades; goal reached.');
    }
    draw();
  }

  // Each click adds up one row or column of market A and writes the sum into the margin.
  function marginFill(el, api) {
    const STEPS = ['r0', 'r1', 'c0', 'c1', 'c2', 't'];
    const rs = rowSums(TRADES);
    const cs = colSums(TRADES);
    let k = 0;
    const box = h('div');
    const note = h('p', { class: 'sim-stats' });
    const btn = SL.ui.button(L('Nächste Summe', 'Next sum'), step, 'btn-primary');
    el.append(h('div', { class: 'sim-buttons' }, btn), box, note);

    function step() {
      if (k >= STEPS.length) return;
      k += 1;
      draw();
      if (k >= STEPS.length) {
        btn.disabled = true;
        api.done();
      }
    }

    function draw() {
      const shown = (key) => STEPS.indexOf(key) < k;
      const cur = k ? STEPS[k - 1] : null;
      const hl = cur && cur !== 't' ? (i, j) => (cur[0] === 'r' ? i === Number(cur[1]) : j === Number(cur[1])) : null;
      box.innerHTML = gridHtml(DIRS, SIZE_HEAD, TRADES.map((r) => r.map(f2)), {
        corner: LOTS,
        rowM: rs.map((v, i) => (shown('r' + i) ? f2(v) : '?')),
        colM: cs.map((v, j) => (shown('c' + j) ? f2(v) : '?')),
        total: shown('t') ? num(1) : '?',
        hl,
        mhl: cur
      });
      if (!cur) {
        note.textContent = L('Noch keine Summe gebildet.', 'No sums formed yet.');
      } else if (cur[0] === 'r') {
        const i = Number(cur[1]);
        note.textContent = (i ? L('Zeile „Verkauf“: ', 'Row “Sell”: ') : L('Zeile „Kauf“: ', 'Row “Buy”: ')) +
          TRADES[i].map(f2).join(' + ') + ' = ' + f2(rs[i]) + ' = P(Y = ' + (i ? '−1' : '+1') + ')';
      } else if (cur[0] === 'c') {
        const j = Number(cur[1]);
        note.textContent = L('Spalte „', 'Column “') + SIZES[j] + L('“: ', '”: ') + f2(TRADES[0][j]) + ' + ' + f2(TRADES[1][j]) + ' = ' + f2(cs[j]) + ' = P(X = ' + (j + 1) + ')';
      } else {
        note.textContent = L('Zeilensummen zusammen: ', 'Row sums together: ') + rs.map(f2).join(' + ') + ' = 1; ' +
          L('Spaltensummen zusammen: ', 'column sums together: ') + cs.map(f2).join(' + ') + ' = 1';
      }
    }
    draw();
  }

  // Markets A and B next to each other, both with margins.
  function twoMarkets(el) {
    const part = (name, data) => h('div', { style: 'min-width:0;max-width:100%' },
      h('p', { class: 'small', style: 'margin:6px 0 0;font-weight:700' }, name),
      h('div', { html: tradeHtml(data, { margins: true }) }));
    el.appendChild(h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px 22px' },
      part(L('Markt A', 'Market A'), TRADES), part(L('Markt B', 'Market B'), MARKET_B)));
  }

  // Market B: every cell is the product of its margins (✓).
  function productTable(el) {
    const r = rowSums(MARKET_B);
    const c = colSums(MARKET_B);
    const cells = MARKET_B.map((row) => row.map((v) => f2(v) + '<br><span style="color:var(--ok)">✓</span>'));
    el.append(h('div', { html: gridHtml(DIRS, SIZE_HEAD, cells, { corner: LOTS, rowM: r.map(f2), colM: c.map(f2), total: num(1) }) }),
      h('p', { class: 'muted small' }, L('✓: Zelle = Zeilensumme · Spaltensumme, zum Beispiel (Kauf, 1 Lot): ', '✓: cell = row sum · column sum, for example (buy, 1 lot): ') +
        f2(MARKET_B[0][0]) + ' = ' + f2(r[0]) + ' · ' + f2(c[0])));
  }

  // A slider moves P(buy, 1 lot) while all margins stay fixed; ✓ marks cells that satisfy the product rule.
  function independenceExplorer(el) {
    const tableBox = h('div');
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('P(Kauf, 1 Lot)', 'P(buy, 1 lot)'), min: 0.15, max: 0.35, step: 0.01, value: 0.3, format: f2, onInput: draw });
    el.append(s.el, tableBox, chartBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Größen unter den Käufen', 'sizes among the buys') }, { cls: 'c-theory', label: L('Größen unter den Verkäufen', 'sizes among the sells') }]),
      stats);

    function draw(raw) {
      const v = Math.round(raw * 100) / 100;
      const data = [[v, 0.15, round6(0.35 - v)], [round6(0.5 - v), 0.15, round6(v - 0.15)]];
      const r = rowSums(data);
      const c = colSums(data);
      let fits = 0;
      const cells = data.map((row, i) => row.map((p, j) => {
        const ok = Math.abs(p - r[i] * c[j]) < 1e-9;
        if (ok) fits += 1;
        return f2(p) + '<br><span style="color:var(--' + (ok ? 'ok' : 'bad') + ')">' + (ok ? '✓' : '✗') + '</span>';
      }));
      tableBox.innerHTML = gridHtml(DIRS, SIZE_HEAD, cells, { corner: LOTS, rowM: r.map(f2), colM: c.map(f2), total: num(1) });
      clear(chartBox);
      SL.Chart(chartBox, {
        x: [0.4, 3.6], y: [0, 0.8], height: 170, xTicks: [1, 2, 3], xFormat: (x) => SIZES[x - 1] || '',
        yTicks: [0, 0.2, 0.4, 0.6, 0.8], yFormat: (y) => pct(y, 0), yLabel: L('Anteil', 'share')
      })
        .bars(data[0].map((p, j) => ({ x: j + 1 - 0.18, y: p / r[0] })), { cls: 'c-emp', width: 0.34 })
        .bars(data[1].map((p, j) => ({ x: j + 1 + 0.18, y: p / r[1] })), { cls: 'c-theory', width: 0.34 });
      stats.textContent = fits === 6
        ? L('Alle 6 Zellen erfüllen die Produktregel – die Balken für Käufe und Verkäufe sind gleich hoch.', 'All 6 cells satisfy the product rule – the bars for buys and sells are equally tall.')
        : L(fits + ' von 6 Zellen erfüllen die Produktregel (✓).', fits + ' of 6 cells satisfy the product rule (✓).');
    }
    draw(0.3);
  }

  // Sixty trading days: volume against the size of the price move (fixed seed, positive relation).
  const DAYS = (function () {
    const rng = SL.random.createRng(2718);
    const rho = 0.75;
    const out = [];
    for (let k = 0; k < 60; k += 1) {
      const a = rng.normal();
      const b = rng.normal();
      out.push([50 + 12 * a, 1.2 + 0.35 * (rho * a + Math.sqrt(1 - rho * rho) * b)]);
    }
    return out;
  })();

  function volumeScatter(el, quadrants) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    const chart = SL.Chart(box, {
      x: [10, 90], y: [0, 2.4], height: 220, xFormat: () => '', yFormat: () => '',
      xLabel: L('Handelsvolumen', 'Trading volume'), yLabel: L('Kursbewegung', 'Price move')
    });
    if (!quadrants) {
      chart.dots(DAYS, { cls: 'c-emp', r: 3.5 });
      return;
    }
    const mx = S.mean(DAYS.map((p) => p[0]));
    const my = S.mean(DAYS.map((p) => p[1]));
    let best = null;
    DAYS.forEach((p) => {
      const d = (p[0] - mx) * (p[1] - my);
      if (p[0] > mx && p[1] > my && p[0] < 84 && p[1] < 2.25 && (!best || d > best.d)) best = { p, d };
    });
    if (!best) best = { p: DAYS[0] };
    chart.vline(mx, { cls: 'c-muted', label: 'μX' }).hline(my, { cls: 'c-muted', label: 'μY' });
    chart.dots(DAYS.filter((p) => p !== best.p), { cls: 'c-emp', r: 3.5 });
    chart.dots([best.p], { cls: 'c-theory', r: 7 });
  }

  // Scatter of 150 pairs with a correlation slider; the primary button draws a new sample.
  function correlationLab(el, api) {
    const N = 150;
    const GOAL = 3;
    let rho = 0.5;
    let z = [];
    let samples = 0;
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    const s = SL.ui.slider({
      label: L('Korrelation ρ', 'Correlation ρ'), min: -1, max: 1, step: 0.1, value: rho, format: (v) => num(v, 1),
      onInput: (v) => { rho = Math.round(v * 10) / 10; draw(); }
    });
    const btn = SL.ui.button(L('Neue Stichprobe', 'New sample'), () => {
      fresh();
      samples += 1;
      draw();
      if (samples >= GOAL) api.done();
    }, 'btn-primary');
    el.append(s.el, h('div', { class: 'sim-buttons', style: 'margin-top:10px' }, btn), chartBox, stats, goal);

    function fresh() {
      z = [];
      for (let k = 0; k < N; k += 1) z.push([api.rng.normal(), api.rng.normal()]);
    }

    function draw() {
      const c = Math.sqrt(Math.max(0, 1 - rho * rho));
      const pts = z.map((p) => [p[0], rho * p[0] + c * p[1]]);
      clear(chartBox);
      SL.Chart(chartBox, { x: [-3.5, 3.5], y: [-3.5, 3.5], height: 250, xLabel: 'X', yLabel: 'Y', xTicks: [-3, -2, -1, 0, 1, 2, 3], yTicks: [-3, -2, -1, 0, 1, 2, 3] })
        .dots(pts, { cls: 'c-emp', r: 3 });
      const r = S.correlation(pts.map((p) => p[0]), pts.map((p) => p[1]));
      stats.textContent = L('ρ = ' + num(rho, 1) + '; Korrelation der gezeigten ' + N + ' Punkte: ' + num(r, 2),
        'ρ = ' + num(rho, 1) + '; correlation of the ' + N + ' dots shown: ' + num(r, 2));
      goal.textContent = samples < GOAL
        ? L('Noch ' + (GOAL - samples) + (GOAL - samples === 1 ? ' Stichprobe' : ' Stichproben') + ' bis zum Ziel.', (GOAL - samples) + ' more ' + (GOAL - samples === 1 ? 'sample' : 'samples') + ' to reach the goal.')
        : L('Ziel erreicht – probiere ruhig weitere Werte.', 'Goal reached – feel free to try more values.');
    }
    fresh();
    draw();
  }

  // Distribution of the size X in market A: overall, among buys or among sells, with its balance point.
  function conditionalSizes(el) {
    const VIEWS = {
      all: { label: L('nichts', 'nothing'), dist: P_SIZE, mean: E_SIZE, cls: 'c-muted' },
      buy: { label: L('ein Kauf', 'a buy'), dist: COND[0], mean: E_COND[0], cls: 'c-emp' },
      sell: { label: L('ein Verkauf', 'a sell'), dist: COND[1], mean: E_COND[1], cls: 'c-theory' }
    };
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const control = SL.ui.segmented({
      label: L('Was weißt du über den Trade?', 'What do you know about the trade?'),
      options: Object.keys(VIEWS).map((k) => ({ value: k, label: VIEWS[k].label })),
      value: 'all',
      onChange: draw
    });
    el.append(control.el, box, stats);

    function draw(key) {
      const v = VIEWS[key];
      clear(box);
      SL.Chart(box, { x: [0.4, 3.6], y: [0, 0.7], height: 170, xTicks: [1, 2, 3], xFormat: (x) => SIZES[x - 1] || '', yTicks: [0, 0.2, 0.4, 0.6], yFormat: (y) => pct(y, 0) })
        .bars(v.dist.map((p, j) => ({ x: j + 1, y: p })), { cls: v.cls, width: 0.6 })
        .vline(v.mean, { cls: 'c-alt2', label: L('Schwerpunkt ', 'balance point ') + num(v.mean, 2) });
      if (key === 'all') {
        stats.textContent = L('Randverteilung von X: ', 'Marginal distribution of X: ') + v.dist.map(f2).join('; ') + '; E[X] = ' + num(v.mean, 2);
      } else {
        const i = key === 'buy' ? 0 : 1;
        stats.textContent = (i ? L('Zeile „Verkauf“', 'Row “Sell”') : L('Zeile „Kauf“', 'Row “Buy”')) + ' ÷ ' + f2(P_DIR[i]) + ' = ' + v.dist.map(f2).join('; ') +
          '; E[X | Y = ' + (i ? '−1' : '+1') + '] = ' + num(v.mean, 2);
      }
    }
    draw('all');
  }

  // One die doubled (2X) against the sum of two dice (X1 + X2); optionally with a table of moments.
  const DIE_VAR = 35 / 12;
  const SUM2 = [];
  for (let s = 2; s <= 12; s += 1) SUM2.push((6 - Math.abs(s - 7)) / 36);

  function sumVsDouble(el, withStats) {
    const box = h('div', { class: 'chart-wrap' });
    el.append(box, SL.ui.legend([
      { cls: 'c-theory', label: L('A: 2X (ein Würfel, verdoppelt)', 'A: 2X (one die, doubled)') },
      { cls: 'c-emp', label: L('B: X₁ + X₂ (zwei Würfel)', 'B: X₁ + X₂ (two dice)') }
    ]));
    SL.Chart(box, {
      x: [1.3, 12.7], y: [0, 0.2], height: 180, xTicks: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      yTicks: [0, 0.05, 0.1, 0.15, 0.2], yFormat: (v) => num(v, 2), xLabel: L('Ergebnis', 'Result')
    })
      .bars([2, 4, 6, 8, 10, 12].map((s) => ({ x: s - 0.2, y: 1 / 6 })), { cls: 'c-theory', width: 0.38 })
      .bars(SUM2.map((p, k) => ({ x: k + 2 + 0.2, y: p })), { cls: 'c-emp', width: 0.38 });
    if (withStats) {
      const rows = [[L('ein Würfel X', 'one die X'), 3.5, DIE_VAR], ['A: 2X', 7, 4 * DIE_VAR], ['B: X₁ + X₂', 7, 2 * DIE_VAR]];
      el.appendChild(SL.ui.statTable(['', 'E', 'Var', 'σ'], rows.map((r) => [r[0], num(r[1], 2), num(r[2], 2), num(Math.sqrt(r[2]), 2)])));
    }
  }

  // Inventory after n fills of ±1 lot over many days, for n = 25, 100 and 400 at once.
  function inventorySim(el, api) {
    const NS = [25, 100, 400];
    const DAYS_PER_CLICK = 200;
    const GOAL = 3;
    const finals = { 25: [], 100: [], 400: [] };
    let show = 100;
    let clicks = 0;
    const chartBox = h('div', { class: 'chart-wrap' });
    const tableBox = h('div');
    const goal = h('p', { class: 'sim-goal' });
    const control = SL.ui.segmented({
      label: L('Histogramm anzeigen für', 'Show the histogram for'),
      options: NS.map((n) => ({ value: n, label: 'n = ' + n })),
      value: show,
      onChange: (v) => { show = v; draw(); }
    });
    const btn = SL.ui.button(L(DAYS_PER_CLICK + ' Tage simulieren', 'Simulate ' + DAYS_PER_CLICK + ' days'), run, 'btn-primary');
    el.append(h('div', { class: 'sim-buttons' }, btn), control.el, chartBox, tableBox, goal);

    function run() {
      for (let d = 0; d < DAYS_PER_CLICK; d += 1) {
        NS.forEach((n) => {
          let inv = 0;
          for (let k = 0; k < n; k += 1) inv += api.rng.uniform() < 0.5 ? 1 : -1;
          finals[n].push(inv);
        });
      }
      clicks += 1;
      draw();
      if (clicks >= GOAL) api.done();
    }

    function draw() {
      const n = show;
      const sd = Math.sqrt(n);
      const vals = finals[n];
      const hist = S.histogram(vals, -4 * sd, 4 * sd, 20);
      const shares = hist.counts.map((c) => (vals.length ? c / vals.length : 0));
      clear(chartBox);
      SL.Chart(chartBox, {
        x: [-4 * sd, 4 * sd], y: [0, Math.max(0.1, ...shares) * 1.15], height: 180,
        xLabel: L('Inventar am Abend (Lots), n = ', 'Inventory in the evening (lots), n = ') + n, yFormat: (v) => pct(v, 0)
      })
        .hist(hist.edges, shares, { cls: 'c-emp' })
        .vline(-sd, { cls: 'c-theory' })
        .vline(sd, { cls: 'c-theory', label: '±√n = ±' + num(sd) });
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable(
        ['n', L('Tage', 'days'), L('Std.-Abw. simuliert', 'SD simulated'), '√n'],
        NS.map((m) => [String(m), String(finals[m].length), finals[m].length > 1 ? num(S.sd(finals[m]), 1) : '–', num(Math.sqrt(m))])));
      goal.textContent = clicks < GOAL
        ? L('Noch ' + (GOAL - clicks) + '× simulieren bis zum Ziel.', (GOAL - clicks) + ' more runs to reach the goal.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'w7-gemeinsam',
    area: AREA,
    level: 7,
    order: 1,
    title: L('Gemeinsame Verteilungen', 'Joint distributions'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Market Maker notiert zu jedem Trade zwei Zahlen: die Größe \(X\) in Lots (1, 2 oder 3) und die Richtung \(Y\): \(+1\) für einen Kauf, \(-1\) für einen Verkauf.</p><p>Bekannt ist: Die Hälfte aller Trades sind Käufe, und die Hälfte aller Trades hat 1 Lot. Welcher Anteil der Trades sind dann Käufe mit 1 Lot?</p>`,
          T`<p>A market maker records two numbers for every trade: the size \(X\) in lots (1, 2 or 3) and the direction \(Y\): \(+1\) for a buy, \(-1\) for a sell.</p><p>Suppose half of all trades are buys and half of all trades are 1 lot. What share of the trades are then buys of 1 lot?</p>`),
        options: [
          { value: 'quarter', label: L('25 % – die Hälfte der Hälfte', '25% – half of a half'), why: L('Das stimmt nur, wenn Größe und Richtung nichts miteinander zu tun haben. Ob das so ist, zeigen erst die Daten.', 'That only holds if size and direction have nothing to do with each other. Only the data can tell whether that is so.') },
          { value: 'half', label: L('50 %', '50%'), why: L('Dann wären alle Käufe 1 Lot groß – möglich, aber nicht zwingend.', 'Then every buy would be 1 lot – possible, but not necessary.') },
          { value: 'unknown', label: L('Das lässt sich daraus nicht sagen', 'That cannot be told from this'), why: L('Genau – zwei einzelne Anteile legen den gemeinsamen Anteil nicht fest.', 'Exactly – two separate shares do not pin down the joint share.') }
        ],
        explain: L(T`<p>Um zwei Zufallsvariablen <em>gemeinsam</em> zu beschreiben, reichen ihre einzelnen Verteilungen nicht. Man braucht eine Tabelle mit einem Eintrag für jedes Paar \((x, y)\). Bauen wir sie aus Daten.</p>`,
          T`<p>To describe two random variables <em>together</em>, their separate distributions are not enough. You need a table with one entry for every pair \((x, y)\). Let’s build one from data.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>100 Trades, sortiert nach Richtung (Zeilen) und Größe (Spalten). Was bedeutet die markierte <strong>15</strong>?</p>',
          '<p>100 trades, sorted by direction (rows) and size (columns). What does the marked <strong>15</strong> mean?</p>'),
        widget: showHtml(countsHtml({ hl: (i, j) => i === 0 && j === 1 })),
        options: [
          { value: 'cell', label: L('15 Trades waren Käufe mit 2 Lots', '15 trades were buys of 2 lots') },
          { value: 'col', label: L('15 Trades hatten 2 Lots', '15 trades were 2 lots'), why: L('Trades mit 2 Lots gibt es auch unter den Verkäufen – insgesamt sind es 30.', 'There are 2-lot trades among the sells too – 30 in total.') },
          { value: 'pct', label: L('15 % der Käufe hatten 2 Lots', '15% of the buys were 2 lots'), why: L('Die 15 zählt unter allen 100 Trades. Unter den 50 Käufen wären es 30 %.', 'The 15 counts among all 100 trades. Among the 50 buys it would be 30%.') }
        ],
        answer: 'cell',
        explain: L(T`<p>Jede Zelle zählt die Trades mit beiden Merkmalen: hier \(X = 2\) <em>und</em> \(Y = +1\).</p>`,
          T`<p>Each cell counts the trades with both features: here \(X = 2\) <em>and</em> \(Y = +1\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Du ziehst einen der 100 Trades zufällig. Wie wahrscheinlich ist er ein <strong>Verkauf mit 3 Lots</strong>?</p>',
          '<p>You draw one of the 100 trades at random. How likely is it to be a <strong>sell of 3 lots</strong>?</p>'),
        widget: showHtml(countsHtml({})),
        answer: TRADES[1][2],
        answerText: '15/100 = ' + num(TRADES[1][2]),
        hint: L('Laplace-Regel: passende Trades geteilt durch alle Trades.', 'Laplace rule: matching trades divided by all trades.'),
        mistakes: [
          { value: COUNTS[1][2] / 50, message: L('Du hast durch die 50 Verkäufe geteilt. Gezogen wird aber aus allen 100 Trades.', 'You divided by the 50 sells. But the draw is from all 100 trades.') },
          { value: P_SIZE[2], message: L('Das sind alle Trades mit 3 Lots – auch die Käufe.', 'Those are all trades of 3 lots – including the buys.') }
        ],
        explain: L(T`<p>\(\tfrac{15}{100} = ${tex(TRADES[1][2])}\). Mit Zufallsvariablen geschrieben: \(P(X = 3,\, Y = -1) = ${tex(TRADES[1][2])}\). Das Komma heißt „und“: \(X = 3\) und zugleich \(Y = -1\).</p>`,
          T`<p>\(\tfrac{15}{100} = ${tex(TRADES[1][2])}\). In terms of random variables: \(P(X = 3,\, Y = -1) = ${tex(TRADES[1][2])}\). The comma means “and”: \(X = 3\) and at the same time \(Y = -1\).</p>`)
      },
      {
        type: 'info',
        title: L('Gemeinsame Verteilung', 'Joint distribution'),
        body: L(T`<p>Teilst du jede Zelle durch 100, steht in der Tabelle für jedes Paar die Wahrscheinlichkeit \(P(X = x,\, Y = y)\).</p><p>Diese Tabelle heißt <strong>gemeinsame Verteilung</strong> von \(X\) und \(Y\). Sie funktioniert wie die Verteilungstabellen aus Level 4 – nur mit Paaren statt einzelner Werte.</p>`,
          T`<p>Divide every cell by 100 and the table holds, for each pair, the probability \(P(X = x,\, Y = y)\).</p><p>This table is called the <strong>joint distribution</strong> of \(X\) and \(Y\). It works like the distribution tables of level 4 – just with pairs instead of single values.</p>`),
        widget: tradeTable({})
      },
      {
        type: 'number',
        body: L('<p>Eine andere gemeinsame Verteilung – eine Zelle ist verdeckt. Welcher Wert muss dort stehen?</p>',
          '<p>Another joint distribution – one cell is covered. Which value must go there?</p>'),
        widget: showHtml(jointHtml(yLabels([0, 1]), xLabels([0, 1, 2]), [[0.3, 0.2, 0.05], [0.1, 0.25, 0.1]], { hide: (i, j) => i === 1 && j === 1 })),
        answer: round6(1 - (0.3 + 0.2 + 0.05 + 0.1 + 0.1)),
        hint: L('Irgendein Paar \\((x, y)\\) tritt sicher ein.', 'Some pair \\((x, y)\\) is certain to occur.'),
        mistakes: [{ value: 0.75, message: L('Das ist die Summe der sichtbaren Zellen. Die verdeckte Zelle ergänzt sie zu 1.', 'That is the sum of the visible cells. The covered cell tops it up to 1.') }],
        scaffold: {
          body: L('<p>Was ergeben alle Zellen einer gemeinsamen Verteilung zusammen?</p>', '<p>What do all the cells of a joint distribution add up to?</p>'),
          options: [
            { value: 'one', label: '1' },
            { value: 'six', label: L('6 – eine pro Zelle', '6 – one per cell'), why: L('Jede Zelle ist eine Wahrscheinlichkeit, keine 1.', 'Each cell is a probability, not a 1.') },
            { value: 'any', label: L('Das hängt von der Tabelle ab', 'That depends on the table'), why: L('Nein – bei jeder Verteilung ist es dieselbe Zahl.', 'No – it is the same number for every distribution.') }
          ],
          answer: 'one',
          explain: L('Genau 1 – irgendein Paar tritt sicher ein.', 'Exactly 1 – some pair is certain to occur.')
        },
        explain: L(T`<p>Die sichtbaren Zellen ergeben \(${tex(0.75)}\), also fehlt \(1 - ${tex(0.75)} = ${tex(0.25)}\). Wie jede Verteilung summiert sich auch eine gemeinsame Verteilung zu 1.</p>`,
          T`<p>The visible cells add up to \(${tex(0.75)}\), so \(1 - ${tex(0.75)} = ${tex(0.25)}\) is missing. Like every distribution, a joint distribution adds up to 1.</p>`)
      },
      {
        type: 'select',
        body: L(T`<p>Zwei Würfel: \(X\) = <span class="dg-red">rot</span>, \(Y\) = <span class="dg-blue">blau</span>. Das 6×6-Gitter aus Level 1 ist ihre gemeinsame Verteilung: Jedes Feld hat die Wahrscheinlichkeit \(\tfrac{1}{36}\).</p><p>Markiere das Ereignis \(\{X > Y\}\).</p>`,
          T`<p>Two dice: \(X\) = <span class="dg-red">red</span>, \(Y\) = <span class="dg-blue">blue</span>. The 6×6 grid from level 1 is their joint distribution: each cell has probability \(\tfrac{1}{36}\).</p><p>Mark the event \(\{X > Y\}\).</p>`),
        cellLabel: 'pair',
        answer: (r, c) => r > c,
        hint: L('Rot steht in der Zeile, Blau in der Spalte. Beginne bei Rot 2.', 'Red is the row, blue the column. Start with red 2.'),
        explain: L('<p>15 Felder unterhalb der Diagonale. Ein Ereignis über zwei Zufallsvariablen ist einfach eine Menge von Zellen der gemeinsamen Verteilung.</p>',
          '<p>15 cells below the diagonal. An event about two random variables is simply a set of cells of the joint distribution.</p>')
      },
      {
        type: 'number',
        given: L(T`Zwei faire Würfel: \(X\) = Augenzahl des roten, \(Y\) = Augenzahl des blauen Würfels; jedes der 36 Felder hat die Wahrscheinlichkeit \(\tfrac{1}{36}\).`,
          T`Two fair dice: \(X\) = score of the red die, \(Y\) = score of the blue die; each of the 36 cells has probability \(\tfrac{1}{36}\).`),
        body: L(T`<p>Wie groß ist \(P(X > Y)\)?</p>`, T`<p>What is \(P(X > Y)\)?</p>`),
        widget: (el) => W.diceGrid(el, { mode: 'show', label: 'pair', highlight: (r, c) => r > c }),
        answer: 15 / 36,
        answerText: '15/36 ≈ ' + num(15 / 36, 3),
        mistakes: [
          { value: 0.5, message: L('Nicht ganz die Hälfte: Die 6 Felder der Diagonale gehören weder zu X > Y noch zu X < Y.', 'Not quite half: the 6 cells of the diagonal belong neither to X > Y nor to X < Y.') },
          { value: 21 / 36, message: L(T`Das ist \(P(X \ge Y)\) – die Diagonale gehört nicht dazu.`, T`That is \(P(X \ge Y)\) – the diagonal does not belong to the event.`) }
        ],
        scaffold: {
          body: L(T`<p>Wie viele Felder liegen auf der Diagonale \(X = Y\)?</p>`, T`<p>How many cells lie on the diagonal \(X = Y\)?</p>`),
          options: [{ value: 6, label: '6' }, { value: 12, label: '12' }, { value: 15, label: '15' }],
          answer: 6,
          explain: L(T`6 Felder. Die übrigen 30 teilen sich gleichmäßig auf \(X > Y\) und \(X < Y\) auf.`, T`6 cells. The other 30 split evenly between \(X > Y\) and \(X < Y\).`)
        },
        explain: L(T`<p>\(P(X > Y) = \tfrac{15}{36} \approx ${tex(15 / 36, 3)}\): Man addiert die Wahrscheinlichkeiten aller Zellen, die zum Ereignis gehören.</p>`,
          T`<p>\(P(X > Y) = \tfrac{15}{36} \approx ${tex(15 / 36, 3)}\): you add up the probabilities of all cells that belong to the event.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zu den Trades. Wie groß ist \(P(X \ge 2,\, Y = +1)\) – ein Kauf mit mindestens 2 Lots?</p>`,
          T`<p>Back to the trades. What is \(P(X \ge 2,\, Y = +1)\) – a buy of at least 2 lots?</p>`),
        widget: tradeTable({}),
        answer: round6(TRADES[0][1] + TRADES[0][2]),
        hint: L('Welche Zellen gehören zum Ereignis? Addiere sie.', 'Which cells belong to the event? Add them up.'),
        mistakes: [
          { value: round6(P_SIZE[1] + P_SIZE[2]), message: L('Das sind alle Trades mit mindestens 2 Lots – auch die Verkäufe.', 'Those are all trades of at least 2 lots – including the sells.') },
          { value: TRADES[0][1], message: L(T`Das ist nur \(X = 2\). Zu \(X \ge 2\) gehört auch \(X = 3\).`, T`That is only \(X = 2\). \(X \ge 2\) also includes \(X = 3\).`) }
        ],
        explain: T`<p>\(${tex(TRADES[0][1])} + ${tex(TRADES[0][2])} = ${tex(TRADES[0][1] + TRADES[0][2])}\).</p>`
      },
      {
        type: 'sim',
        body: L('<p>Hält sich der Zufall an die Tabelle? Simuliere mindestens 500 Trades aus dieser gemeinsamen Verteilung.</p>',
          '<p>Does chance stick to the table? Simulate at least 500 trades from this joint distribution.</p>'),
        widget: tradeSim,
        explain: L('Schau dir die Tabelle nach 500 Trades genau an.', 'Take a close look at the table after 500 trades.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simuliert wurden mindestens 500 Trades aus der gemeinsamen Verteilung von Größe und Richtung der 100 gezählten Trades; die Tabelle der Simulation zeigt je Zelle den simulierten Anteil und darunter die Wahrscheinlichkeit der Zelle.',
          'At least 500 trades were simulated from the joint distribution of size and direction of the 100 counted trades; the simulation table shows, for each cell, the simulated share and, below it, the probability of the cell.'),
        body: L('<p>Was zeigt die Tabelle nach vielen simulierten Trades?</p>', '<p>What does the table show after many simulated trades?</p>'),
        options: [
          { value: 'close', label: L('Jeder Anteil liegt nahe an der Wahrscheinlichkeit seiner Zelle', 'Each share lies close to the probability of its cell') },
          { value: 'equal', label: L('Alle sechs Anteile werden ungefähr gleich groß', 'All six shares become roughly equal'), why: L('Die Zellen haben verschiedene Wahrscheinlichkeiten – (Kauf, 1 Lot) kommt sechsmal so oft vor wie (Kauf, 3 Lots).', 'The cells have different probabilities – (buy, 1 lot) occurs six times as often as (buy, 3 lots).') },
          { value: 'exact', label: L('Die Anteile treffen die Wahrscheinlichkeiten genau', 'The shares hit the probabilities exactly'), why: L('Genau treffen sie sie selten – sie schwanken, mit vielen Trades aber immer weniger.', 'They rarely hit them exactly – they fluctuate, but less and less with many trades.') }
        ],
        answer: 'close',
        explain: L(T`<p>Die gemeinsame Verteilung beschreibt, wie oft jedes Paar \((x, y)\) auf lange Sicht vorkommt – so wie die Verteilung einer einzelnen Zufallsvariable beschreibt, wie oft jeder ihrer Werte vorkommt.</p>`,
          T`<p>The joint distribution describes how often each pair \((x, y)\) occurs in the long run – just as the distribution of a single random variable describes how often each of its values occurs.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwei faire Münzwürfe. \(X\) = Anzahl Kopf beim ersten Wurf (0 oder 1), \(Y\) = Anzahl Kopf insgesamt (0, 1 oder 2). Wie groß ist \(P(X = 1,\, Y = 1)\)?</p>`,
          T`<p>Two fair coin tosses. \(X\) = number of heads on the first toss (0 or 1), \(Y\) = total number of heads (0, 1 or 2). What is \(P(X = 1,\, Y = 1)\)?</p>`),
        answer: 0.25,
        answerText: '1/4 = ' + num(0.25),
        mistakes: [
          { value: 0.5, message: L(T`Das ist \(P(X = 1)\) allein. Zusätzlich muss der zweite Wurf Zahl zeigen.`, T`That is \(P(X = 1)\) alone. In addition, the second toss must show tails.`) },
          { value: 1 / 6, message: L(T`Die 6 Paare \((x, y)\) sind nicht gleich wahrscheinlich – manche sind sogar unmöglich.`, T`The 6 pairs \((x, y)\) are not equally likely – some are even impossible.`) }
        ],
        explain: L(T`<p>\(X = 1\) und \(Y = 1\) heißt: erst Kopf, dann Zahl – eine der 4 gleich wahrscheinlichen Folgen, also \(\tfrac14\). Die Paare \((0, 2)\) und \((1, 0)\) haben sogar die Wahrscheinlichkeit 0.</p>`,
          T`<p>\(X = 1\) and \(Y = 1\) means: first heads, then tails – one of the 4 equally likely sequences, so \(\tfrac14\). The pairs \((0, 2)\) and \((1, 0)\) even have probability 0.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die gemeinsame Verteilung von \(X\) und \(Y\) steht in der Tabelle. Wie groß ist \(P(X + Y = 2)\)?</p>`,
          T`<p>The table shows the joint distribution of \(X\) and \(Y\). What is \(P(X + Y = 2)\)?</p>`),
        widget: showHtml(jointHtml(yLabels([0, 1, 2]), xLabels([0, 1]), [[0.1, 0.25], [0.2, 0.15], [0.1, 0.2]])),
        answer: round6(0.1 + 0.15),
        mistakes: [
          { value: 0.1, message: L(T`Nicht nur \((x, y) = (0, 2)\): Auch \(X = 1,\, Y = 1\) ergibt die Summe 2.`, T`Not only \((x, y) = (0, 2)\): \(X = 1,\, Y = 1\) also gives the sum 2.`) },
          { value: round6(0.1 + 0.15 + 0.2), message: L(T`Das ist \(P(X + Y \ge 2)\). Gefragt ist genau 2.`, T`That is \(P(X + Y \ge 2)\). The question asks for exactly 2.`) }
        ],
        explain: L(T`<p>Die Summe 2 entsteht aus \((x, y) = (0, 2)\) und \((1, 1)\): \(${tex(0.1)} + ${tex(0.15)} = ${tex(0.25)}\).</p>`,
          T`<p>The sum 2 arises from \((x, y) = (0, 2)\) and \((1, 1)\): \(${tex(0.1)} + ${tex(0.15)} = ${tex(0.25)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2 ----------

  const SMALL = L('klein', 'small');
  const LARGE = L('groß', 'large');
  // Given margins P(buy) = 0.6, P(large) = 0.3 and the cell P(buy, large) = 0.2.
  const MISS = { buy: 0.6, large: 0.3, buyLarge: 0.2 };
  const MISS_SELL_LARGE = round6(MISS.large - MISS.buyLarge);
  const MISS_SELL_SMALL = round6(1 - MISS.buy - MISS_SELL_LARGE);

  SL.registerCardLesson({
    id: 'w7-rand',
    area: AREA,
    level: 7,
    order: 2,
    title: L('Randverteilungen', 'Marginal distributions'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Kollegin hat von den Trades aus Markt A nur die gemeinsame Verteilung gespeichert – nicht, wie oft insgesamt gekauft wurde. Ist diese Information verloren?</p>',
          '<p>A colleague saved only the joint distribution of the trades in market A – not how often buys occurred overall. Is that information lost?</p>'),
        widget: tradeTable({}),
        options: [
          { value: 'inside', label: L('Nein – sie steckt in der Tabelle', 'No – it is contained in the table'), why: L('Gute Intuition. Wo genau, siehst du gleich.', 'Good intuition. You’ll see exactly where in a moment.') },
          { value: 'lost', label: L('Ja – man müsste neu zählen', 'Yes – you would have to count again'), why: L('Schau genauer hin: Jeder Kauf steht in genau einer Zelle der Zeile „Kauf“.', 'Look closer: every buy sits in exactly one cell of the “Buy” row.') },
          { value: 'rough', label: L('Nur ungefähr', 'Only roughly'), why: L('Es geht sogar exakt – mit einer einfachen Addition.', 'It even works exactly – with a simple addition.') }
        ],
        explain: L('Rechnen wir es aus.', 'Let’s work it out.')
      },
      {
        type: 'number',
        body: L(T`<p>Wie groß ist \(P(Y = +1)\), die Wahrscheinlichkeit für einen Kauf?</p>`, T`<p>What is \(P(Y = +1)\), the probability of a buy?</p>`),
        widget: tradeTable({}),
        answer: P_DIR[0],
        hint: L('Ein Kauf hat 1, 2 oder 3 Lots.', 'A buy is 1, 2 or 3 lots.'),
        mistakes: [{ value: TRADES[0][0], message: L('Das ist nur der Kauf mit 1 Lot. Käufe gibt es in allen drei Größen.', 'That is only the buy of 1 lot. There are buys of all three sizes.') }],
        explain: L(T`<p>\(\{Y = +1\}\) zerfällt in drei disjunkte Zellen. Also addierst du die Zeile: \(${tex(TRADES[0][0])} + ${tex(TRADES[0][1])} + ${tex(TRADES[0][2])} = ${tex(P_DIR[0])}\).</p>`,
          T`<p>\(\{Y = +1\}\) splits into three disjoint cells. So you add up the row: \(${tex(TRADES[0][0])} + ${tex(TRADES[0][1])} + ${tex(TRADES[0][2])} = ${tex(P_DIR[0])}\).</p>`)
      },
      {
        type: 'number',
        given: TRADE_GIVEN,
        body: L(T`<p>Und wie groß ist \(P(X = 3)\)?</p>`, T`<p>And what is \(P(X = 3)\)?</p>`),
        widget: tradeTable({}),
        answer: P_SIZE[2],
        mistakes: [
          { value: TRADES[1][2], message: L('Das ist nur der Verkauf mit 3 Lots. Auch Käufe können 3 Lots haben.', 'That is only the sell of 3 lots. Buys can be 3 lots as well.') },
          { value: TRADES[0][2], message: L('Das ist nur der Kauf mit 3 Lots. Auch Verkäufe können 3 Lots haben.', 'That is only the buy of 3 lots. Sells can be 3 lots as well.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Zellen gehören zum Ereignis \(\{X = 3\}\)?</p>`, T`<p>Which cells belong to the event \(\{X = 3\}\)?</p>`),
          options: [
            { value: 'col', label: L('die ganze Spalte „3 Lots“', 'the whole “3 lots” column') },
            { value: 'row', label: L('die Zeile „Kauf“', 'the “Buy” row'), why: L('Die Zeile gehört zu Y, nicht zu X.', 'The row belongs to Y, not to X.') },
            { value: 'one', label: L('nur die Zelle (Verkauf, 3 Lots)', 'only the cell (sell, 3 lots)'), why: L('Über die Richtung ist nichts gesagt – beide Richtungen zählen.', 'Nothing is said about the direction – both directions count.') }
          ],
          answer: 'col',
          explain: L('Die Richtung ist egal – also beide Zellen der Spalte.', 'The direction does not matter – so both cells of the column.')
        },
        explain: L(T`<p>\(${tex(TRADES[0][2])} + ${tex(TRADES[1][2])} = ${tex(P_SIZE[2])}\) – diesmal die Summe einer Spalte.</p>`,
          T`<p>\(${tex(TRADES[0][2])} + ${tex(TRADES[1][2])} = ${tex(P_SIZE[2])}\) – this time the sum of a column.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Mach das für alle Zeilen und Spalten. Jeder Klick bildet eine Summe und schreibt sie an den Rand der Tabelle.</p>',
          '<p>Do this for every row and column. Each click forms one sum and writes it at the edge of the table.</p>'),
        widget: marginFill,
        explain: L(T`<p>Die Zeilensummen bilden die Verteilung von \(Y\), die Spaltensummen die von \(X\). Weil sie am Rand stehen, heißen sie <strong>Randverteilungen</strong>:</p>\[P(X = x) = \sum_y P(X = x,\, Y = y).\]`,
          T`<p>The row sums form the distribution of \(Y\), the column sums that of \(X\). Because they sit in the margins, they are called <strong>marginal distributions</strong>:</p>\[P(X = x) = \sum_y P(X = x,\, Y = y).\]`)
      },
      {
        type: 'number',
        given: L(T`\(X\) ist die Größe eines Trades in Markt A, mit den Werten 1, 2 und 3 Lots.`,
          T`\(X\) is the size of a trade in market A, with the values 1, 2 and 3 lots.`),
        body: L(T`<p>Mit der Randverteilung von \(X\) – \(${tex(P_SIZE[0])}\), \(${tex(P_SIZE[1])}\), \(${tex(P_SIZE[2])}\) – rechnest du wie in Level 4. Wie groß ist \(E[X]\), die mittlere Größe eines Trades?</p>`,
          T`<p>With the marginal distribution of \(X\) – \(${tex(P_SIZE[0])}\), \(${tex(P_SIZE[1])}\), \(${tex(P_SIZE[2])}\) – you calculate as in level 4. What is \(E[X]\), the mean size of a trade?</p>`),
        answer: E_SIZE,
        unit: L('Lots', 'lots'),
        percentHint: false,
        hint: L('Jeder Wert mal seine Wahrscheinlichkeit, dann addieren.', 'Each value times its probability, then add.'),
        mistakes: [{ value: 2, message: L('Das ist der einfache Mittelwert von 1, 2 und 3. Die Größen sind aber nicht gleich wahrscheinlich.', 'That is the simple average of 1, 2 and 3. But the sizes are not equally likely.') }],
        explain: L(T`<p>\(E[X] = 1 \cdot ${tex(P_SIZE[0])} + 2 \cdot ${tex(P_SIZE[1])} + 3 \cdot ${tex(P_SIZE[2])} = ${tex(E_SIZE)}\) Lots. Für \(E[X]\) genügt die Randverteilung von \(X\).</p>`,
          T`<p>\(E[X] = 1 \cdot ${tex(P_SIZE[0])} + 2 \cdot ${tex(P_SIZE[1])} + 3 \cdot ${tex(P_SIZE[2])} = ${tex(E_SIZE)}\) lots. For \(E[X]\), the marginal distribution of \(X\) is enough.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Und \(E[Y]\), die mittlere Richtung? Ein Kauf zählt \(+1\), ein Verkauf \(-1\).</p>`,
          T`<p>And \(E[Y]\), the mean direction? A buy counts \(+1\), a sell \(-1\).</p>`),
        widget: tradeTable({ margins: true }),
        answer: round6(P_DIR[0] - P_DIR[1]),
        percentHint: false,
        mistakes: [{ value: P_DIR[0], message: L(T`Das ist \(P(Y = +1)\). Im Erwartungswert zählt ein Verkauf mit \(-1\).`, T`That is \(P(Y = +1)\). In the expectation a sell counts as \(-1\).`) }],
        explain: L(T`<p>\(E[Y] = (+1) \cdot ${tex(P_DIR[0])} + (-1) \cdot ${tex(P_DIR[1])} = 0\): Käufe und Verkäufe gleichen sich im Mittel aus.</p>`,
          T`<p>\(E[Y] = (+1) \cdot ${tex(P_DIR[0])} + (-1) \cdot ${tex(P_DIR[1])} = 0\): on average, buys and sells balance out.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zwei Märkte, A und B. Vergleiche ihre Ränder. Lässt sich aus den Randverteilungen die gemeinsame Verteilung zurückgewinnen?</p>',
          '<p>Two markets, A and B. Compare their margins. Can the joint distribution be recovered from the marginal distributions?</p>'),
        widget: twoMarkets,
        options: [
          { value: 'no', label: L('Nein – verschiedene Tabellen können dieselben Ränder haben', 'No – different tables can have the same margins') },
          { value: 'yes', label: L('Ja – die Ränder legen jede Zelle fest', 'Yes – the margins fix every cell'), why: L('A und B haben dieselben Ränder, aber verschiedene Zellen.', 'A and B have the same margins but different cells.') },
          { value: 'product', label: L('Ja – man muss die Ränder nur multiplizieren', 'Yes – you just multiply the margins'), why: L('So entsteht Tabelle B. Für Markt A passt es nicht: ' + num(P_DIR[0]) + ' · ' + num(P_SIZE[0]) + ' = ' + num(P_DIR[0] * P_SIZE[0]) + ', dort steht aber ' + f2(TRADES[0][0]) + '.', 'That gives table B. For market A it fails: ' + num(P_DIR[0]) + ' · ' + num(P_SIZE[0]) + ' = ' + num(P_DIR[0] * P_SIZE[0]) + ', but the cell says ' + f2(TRADES[0][0]) + '.') }
        ],
        answer: 'no',
        explain: L(T`<p>Von der Tabelle zu den Rändern kommst du immer, zurück im Allgemeinen nicht: Die Ränder verraten nicht, wie \(X\) und \(Y\) zusammenhängen. In Markt B passiert etwas Besonderes – mehr dazu in der nächsten Lektion.</p>`,
          T`<p>From the table to the margins always works, the way back in general does not: the margins do not reveal how \(X\) and \(Y\) are related. Something special happens in market B – more on that in the next lesson.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein anderer Markt: Trades sind klein oder groß. Bekannt sind die Ränder und eine Zelle. Wie groß ist \(P(\text{Verkauf}, \text{klein})\)?</p>`,
          T`<p>Another market: trades are small or large. The margins and one cell are known. What is \(P(\text{sell}, \text{small})\)?</p>`),
        widget: showHtml(gridHtml(DIRS, [SMALL, LARGE], [['?', f2(MISS.buyLarge)], ['?', '?']],
          { rowM: [f2(MISS.buy), f2(round6(1 - MISS.buy))], colM: [f2(round6(1 - MISS.large)), f2(MISS.large)], total: num(1) })),
        answer: MISS_SELL_SMALL,
        mistakes: [
          { value: round6((1 - MISS.buy) * (1 - MISS.large)), message: L('Das ist das Produkt der Ränder – das passt nur, wenn Größe und Richtung nichts miteinander zu tun haben. Rechne mit den Rändern und der bekannten Zelle.', 'That is the product of the margins – it only fits if size and direction have nothing to do with each other. Work with the margins and the known cell.') },
          { value: MISS_SELL_LARGE, message: L('Das ist der große Verkauf. Gefragt ist der kleine.', 'That is the large sell. The question asks for the small one.') },
          { value: round6(1 - MISS.buy), message: L('Das ist die ganze Zeile „Verkauf“ – oder der Wert der kleinen Käufe. Gesucht sind die kleinen Verkäufe.', 'That is the whole “Sell” row – or the value of the small buys. The question asks for the small sells.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist zuerst \(P(\text{Verkauf}, \text{groß})\)?</p>`, T`<p>First, what is \(P(\text{sell}, \text{large})\)?</p>`),
          options: [0.1, 0.2, 0.3].map((v) => ({ value: v, label: f2(v) })),
          answer: MISS_SELL_LARGE,
          explain: L(T`Spalte „groß“: \(${tex(MISS.large)} - ${tex(MISS.buyLarge)} = ${tex(MISS_SELL_LARGE)}\).`, T`Column “large”: \(${tex(MISS.large)} - ${tex(MISS.buyLarge)} = ${tex(MISS_SELL_LARGE)}\).`)
        },
        explain: L(T`<p>Spalte „groß“: \(${tex(MISS.large)} - ${tex(MISS.buyLarge)} = ${tex(MISS_SELL_LARGE)}\) große Verkäufe. Zeile „Verkauf“: \(${tex(1 - MISS.buy)} - ${tex(MISS_SELL_LARGE)} = ${tex(MISS_SELL_SMALL)}\).</p>`,
          T`<p>Column “large”: \(${tex(MISS.large)} - ${tex(MISS.buyLarge)} = ${tex(MISS_SELL_LARGE)}\) large sells. Row “Sell”: \(${tex(1 - MISS.buy)} - ${tex(MISS_SELL_LARGE)} = ${tex(MISS_SELL_SMALL)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zu Markt A. Ein Trade hat 3 Lots. Wie wahrscheinlich ist er ein Kauf? Gesucht ist \(P(Y = +1 \mid X = 3)\).</p>`,
          T`<p>Back to market A. A trade is 3 lots. How likely is it to be a buy? We want \(P(Y = +1 \mid X = 3)\).</p>`),
        widget: tradeTable({ margins: true, hl: (i, j) => j === 2 }),
        answer: round6(TRADES[0][2] / P_SIZE[2]),
        hint: L('Bedingte Wahrscheinlichkeit aus Level 2: Zelle geteilt durch die Wahrscheinlichkeit der Bedingung.', 'Conditional probability from level 2: the cell divided by the probability of the condition.'),
        mistakes: [
          { value: TRADES[0][2], message: L(T`Das ist \(P(X = 3,\, Y = +1)\). Teile noch durch \(P(X = 3)\) aus dem Rand.`, T`That is \(P(X = 3,\, Y = +1)\). Divide by \(P(X = 3)\) from the margin.`) },
          { value: P_DIR[0], message: L(T`Das ist \(P(Y = +1)\) ohne Information über die Größe.`, T`That is \(P(Y = +1)\) without any information about the size.`) },
          { value: round6(TRADES[0][2] / P_DIR[0]), message: L(T`Das ist \(P(X = 3 \mid Y = +1)\) – die Bedingung ist vertauscht.`, T`That is \(P(X = 3 \mid Y = +1)\) – the condition is reversed.`) }
        ],
        explain: L(T`<p>\(\dfrac{P(X = 3,\, Y = +1)}{P(X = 3)} = \dfrac{${tex(TRADES[0][2])}}{${tex(P_SIZE[2])}} = ${tex(TRADES[0][2] / P_SIZE[2])}\). Der Rand liefert den Nenner. Große Trades sind hier meist Verkäufe – wer nur den Rand „50 % Käufe“ kennt, übersieht das.</p>`,
          T`<p>\(\dfrac{P(X = 3,\, Y = +1)}{P(X = 3)} = \dfrac{${tex(TRADES[0][2])}}{${tex(P_SIZE[2])}} = ${tex(TRADES[0][2] / P_SIZE[2])}\). The margin supplies the denominator. Large trades here are mostly sells – if you only know the margin “50% buys”, you miss that.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(X\) = Anzahl Fills eines Quotes in einer Minute, \(Y = 1\), wenn sich der Mittelkurs in dieser Minute bewegt, sonst \(Y = 0\). Wie groß ist \(P(X = 1)\)?</p>`,
          T`<p>\(X\) = number of fills of a quote in one minute, \(Y = 1\) if the mid-price moves during that minute, otherwise \(Y = 0\). What is \(P(X = 1)\)?</p>`),
        widget: fillsTable({}),
        answer: FILLS_X[1],
        mistakes: [
          { value: FILLS[0][1], message: L(T`Das ist nur die Zelle \(Y = 0\). Addiere die ganze Spalte.`, T`That is only the cell \(Y = 0\). Add up the whole column.`) },
          { value: FILLS[1][1], message: L(T`Das ist nur die Zelle \(Y = 1\). Addiere die ganze Spalte.`, T`That is only the cell \(Y = 1\). Add up the whole column.`) }
        ],
        explain: L(T`<p>Spaltensumme: \(${tex(FILLS[0][1])} + ${tex(FILLS[1][1])} = ${tex(FILLS_X[1])}\).</p>`,
          T`<p>Column sum: \(${tex(FILLS[0][1])} + ${tex(FILLS[1][1])} = ${tex(FILLS_X[1])}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Gleiche Tabelle: Wie viele Fills erwartest du pro Minute, also \(E[X]\)?</p>`, T`<p>Same table: how many fills do you expect per minute, that is, \(E[X]\)?</p>`),
        widget: fillsTable({}),
        answer: FILLS_EX,
        percentHint: false,
        mistakes: [
          { value: 1, message: L('Die Werte 0, 1 und 2 sind nicht gleich wahrscheinlich – gewichte mit der Randverteilung von X.', 'The values 0, 1 and 2 are not equally likely – weight them with the marginal distribution of X.') },
          { value: FILLS_NUM, message: L(T`Du hast nur die Zeile \(Y = 1\) verwendet. Nimm die Spaltensummen.`, T`You used only the row \(Y = 1\). Use the column sums.`) }
        ],
        explain: L(T`<p>Randverteilung von \(X\): \(${tex(FILLS_X[0])}\), \(${tex(FILLS_X[1])}\), \(${tex(FILLS_X[2])}\). Also \(E[X] = 0 \cdot ${tex(FILLS_X[0])} + 1 \cdot ${tex(FILLS_X[1])} + 2 \cdot ${tex(FILLS_X[2])} = ${tex(FILLS_EX)}\).</p>`,
          T`<p>Marginal distribution of \(X\): \(${tex(FILLS_X[0])}\), \(${tex(FILLS_X[1])}\), \(${tex(FILLS_X[2])}\). So \(E[X] = 0 \cdot ${tex(FILLS_X[0])} + 1 \cdot ${tex(FILLS_X[1])} + 2 \cdot ${tex(FILLS_X[2])} = ${tex(FILLS_EX)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3 ----------

  const B_COLS = colSums(MARKET_B);
  const B_ROWS = rowSums(MARKET_B);
  const IND_X = [0.2, 0.5, 0.3];
  const IND_Y = [0.4, 0.6];
  const FILL = { bid: 0.3, ask: 0.4 };
  const FILL2 = { bid: 0.25, ask: 0.2 };
  const DEP = [[0.1, 0.3, 0.1], [0.1, 0.2, 0.2]];
  const DEP_R = rowSums(DEP);
  const DEP_C = colSums(DEP);

  SL.registerCardLesson({
    id: 'w7-unabhaengig',
    area: AREA,
    level: 7,
    order: 3,
    title: L('Unabhängige Zufallsvariablen', 'Independent random variables'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Markt A und Markt B haben dieselben Ränder. In welchem Markt verrät die <strong>Größe</strong> eines Trades nichts über seine <strong>Richtung</strong>?</p>',
          '<p>Markets A and B have the same margins. In which market does the <strong>size</strong> of a trade reveal nothing about its <strong>direction</strong>?</p>'),
        widget: twoMarkets,
        options: [
          { value: 'A', label: L('Markt A', 'Market A'), why: L('Schau in A auf die Spalte „3 Lots“: Dort sind Verkäufe dreimal so häufig wie Käufe.', 'Look at the “3 lots” column in A: sells are three times as common as buys there.') },
          { value: 'B', label: L('Markt B', 'Market B'), why: L('Gute Intuition – prüfen wir sie gleich nach.', 'Good intuition – let’s check it.') },
          { value: 'both', label: L('In beiden – die Ränder sind ja gleich', 'In both – the margins are the same, after all'), why: L('Gleiche Ränder heißt nicht gleicher Zusammenhang – das hast du in der letzten Lektion gesehen.', 'Equal margins do not mean an equal relationship – you saw that in the last lesson.') }
        ],
        explain: L('Prüfen wir es Spalte für Spalte.', 'Let’s check it column by column.')
      },
      {
        type: 'number',
        body: L(T`<p>Markt B: Unter den Trades mit 3 Lots – welcher Anteil sind Käufe? Gesucht ist \(P(Y = +1 \mid X = 3)\).</p>`,
          T`<p>Market B: among the trades of 3 lots, what share are buys? We want \(P(Y = +1 \mid X = 3)\).</p>`),
        widget: showHtml(tradeHtml(MARKET_B, { margins: true, hl: (i, j) => j === 2 })),
        answer: round6(MARKET_B[0][2] / B_COLS[2]),
        hint: L('Zelle geteilt durch die Spaltensumme.', 'The cell divided by the column sum.'),
        mistakes: [{ value: MARKET_B[0][2], message: L(T`Das ist die Zelle. Teile noch durch \(P(X = 3) = ${tex(B_COLS[2])}\).`, T`That is the cell. Divide by \(P(X = 3) = ${tex(B_COLS[2])}\).`) }],
        explain: L(T`<p>\(\tfrac{${tex(MARKET_B[0][2])}}{${tex(B_COLS[2])}} = ${tex(MARKET_B[0][2] / B_COLS[2])}\) – genauso viel wie \(P(Y = +1) = ${tex(B_ROWS[0])}\) insgesamt. In den anderen Spalten auch: In Markt B verrät die Größe nichts über die Richtung.</p>`,
          T`<p>\(\tfrac{${tex(MARKET_B[0][2])}}{${tex(B_COLS[2])}} = ${tex(MARKET_B[0][2] / B_COLS[2])}\) – just as much as \(P(Y = +1) = ${tex(B_ROWS[0])}\) overall. The same holds in the other columns: in market B the size reveals nothing about the direction.</p>`)
      },
      {
        type: 'number',
        given: TRADE_GIVEN,
        body: L(T`<p>Jetzt Markt A: Wie groß ist \(P(Y = +1 \mid X = 1)\)?</p>`, T`<p>Now market A: what is \(P(Y = +1 \mid X = 1)\)?</p>`),
        widget: tradeTable({ margins: true, hl: (i, j) => j === 0 }),
        answer: round6(TRADES[0][0] / P_SIZE[0]),
        mistakes: [
          { value: TRADES[0][0], message: L(T`Das ist die Zelle. Teile noch durch \(P(X = 1) = ${tex(P_SIZE[0])}\).`, T`That is the cell. Divide by \(P(X = 1) = ${tex(P_SIZE[0])}\).`) },
          { value: P_DIR[0], message: L(T`Das ist \(P(Y = +1)\) ohne Information. In Markt A ändert die Größe diese Wahrscheinlichkeit.`, T`That is \(P(Y = +1)\) without information. In market A the size changes this probability.`) }
        ],
        scaffold: {
          body: L('<p>Durch welche Zahl teilst du die Zelle (Kauf, 1 Lot)?</p>', '<p>Which number do you divide the cell (buy, 1 lot) by?</p>'),
          options: [
            { value: 'col', label: T`\(P(X = 1)\)` },
            { value: 'one', label: '1', why: L('Dann rechnest du mit allen Trades – gegeben ist aber X = 1.', 'Then you work with all trades – but X = 1 is given.') },
            { value: 'row', label: T`\(P(Y = +1)\)`, why: L('Die Bedingung ist X = 1, nicht Y = +1.', 'The condition is X = 1, not Y = +1.') }
          ],
          answer: 'col',
          explain: L(T`Durch die Bedingung \(P(X = 1) = ${tex(P_SIZE[0])}\), die Summe der Spalte.`, T`By the condition \(P(X = 1) = ${tex(P_SIZE[0])}\), the column sum.`)
        },
        explain: L(T`<p>\(\tfrac{${tex(TRADES[0][0])}}{${tex(P_SIZE[0])}} = ${tex(TRADES[0][0] / P_SIZE[0])} \ne ${tex(P_DIR[0])}\). In Markt A verschiebt die Größe die Wahrscheinlichkeit eines Kaufs: Kleine Trades sind eher Käufe.</p>`,
          T`<p>\(\tfrac{${tex(TRADES[0][0])}}{${tex(P_SIZE[0])}} = ${tex(TRADES[0][0] / P_SIZE[0])} \ne ${tex(P_DIR[0])}\). In market A the size shifts the probability of a buy: small trades tend to be buys.</p>`)
      },
      {
        type: 'info',
        title: L('Unabhängige Zufallsvariablen', 'Independent random variables'),
        body: L(T`<p>In Markt B ändert keine Information über \(X\) die Verteilung von \(Y\). Dann heißen \(X\) und \(Y\) <strong>unabhängig</strong>.</p><p>Gleichwertig – und leichter zu prüfen – gilt die Produktregel aus Level 2 in <em>jeder</em> Zelle:</p>\[\begin{aligned} &P(X = x,\, Y = y) \\ &\quad = P(X = x) \cdot P(Y = y). \end{aligned}\]`,
          T`<p>In market B no information about \(X\) changes the distribution of \(Y\). Then \(X\) and \(Y\) are called <strong>independent</strong>.</p><p>Equivalently – and easier to check – the product rule from level 2 holds in <em>every</em> cell:</p>\[\begin{aligned} &P(X = x,\, Y = y) \\ &\quad = P(X = x) \cdot P(Y = y). \end{aligned}\]`),
        widget: productTable
      },
      {
        type: 'number',
        body: L(T`<p>Zwei Würfel: \(X\) = rot, \(Y\) = blau. Sie sind unabhängig. Wie groß ist \(P(X \le 2,\, Y = 6)\)?</p>`,
          T`<p>Two dice: \(X\) = red, \(Y\) = blue. They are independent. What is \(P(X \le 2,\, Y = 6)\)?</p>`),
        widget: plainGrid,
        answer: 2 / 36,
        answerText: '2/36 = 1/18 ≈ ' + num(2 / 36, 3),
        hint: L(T`Produktregel: \(P(X \le 2) \cdot P(Y = 6)\).`, T`Product rule: \(P(X \le 2) \cdot P(Y = 6)\).`),
        mistakes: [
          { value: 1 / 36, message: L(T`Zu \(X \le 2\) gehören zwei Werte: 1 und 2.`, T`\(X \le 2\) covers two values: 1 and 2.`) },
          { value: 2 / 6 + 1 / 6, message: L('Addiert – bei „und“ wird für unabhängige Zufallsvariablen multipliziert.', 'Added – for independent random variables, “and” means multiply.') }
        ],
        explain: L(T`<p>\(P(X \le 2) \cdot P(Y = 6) = \tfrac26 \cdot \tfrac16 = \tfrac{2}{36}\) – genau die 2 Felder \((1, 6)\) und \((2, 6)\). Die Produktregel gilt auch für Ereignisse wie \(\{X \le 2\}\).</p>`,
          T`<p>\(P(X \le 2) \cdot P(Y = 6) = \tfrac26 \cdot \tfrac16 = \tfrac{2}{36}\) – exactly the 2 cells \((1, 6)\) and \((2, 6)\). The product rule also works for events such as \(\{X \le 2\}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Mit dem Regler veränderst du Markt A, ohne die Ränder zu ändern. Bei welchem Wert von \(P(\text{Kauf}, 1\text{ Lot})\) sind Größe und Richtung unabhängig?</p>`,
          T`<p>The slider changes market A without changing its margins. For which value of \(P(\text{buy}, 1\text{ lot})\) are size and direction independent?</p>`),
        widget: independenceExplorer,
        options: [
          { value: 0.15, label: f2(0.15), why: L('Dann sind kleine Trades eher Verkäufe – auch abhängig. Achte auf die ✓ in der Tabelle.', 'Then small trades tend to be sells – dependent as well. Watch the ✓ in the table.') },
          { value: 0.25, label: f2(0.25) },
          { value: 0.3, label: f2(0.3), why: L('Das ist der ursprüngliche Markt A – dort sind kleine Trades eher Käufe.', 'That is the original market A – small trades tend to be buys there.') },
          { value: 0.35, label: f2(0.35), why: L('Hier sind kleine Trades sogar noch häufiger Käufe.', 'Here small trades are buys even more often.') }
        ],
        answer: 0.25,
        layout: 'grid',
        explain: L(T`<p>Bei \(${tex(0.25)} = ${tex(P_DIR[0])} \cdot ${tex(P_SIZE[0])}\) stimmt die Produktregel in allen sechs Zellen, und die Balken für Käufe und Verkäufe sind gleich. Die mittlere Spalte passt übrigens <em>immer</em> – eine einzelne passende Zelle reicht also nicht.</p>`,
          T`<p>At \(${tex(0.25)} = ${tex(P_DIR[0])} \cdot ${tex(P_SIZE[0])}\) the product rule holds in all six cells, and the bars for buys and sells are equal. By the way, the middle column <em>always</em> fits – so a single matching cell is not enough.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>In Markt A gilt \(P(X = 2,\, Y = +1) = ${tex(TRADES[0][1])} = ${tex(P_SIZE[1])} \cdot ${tex(P_DIR[0])}\). Sind \(X\) und \(Y\) in Markt A also unabhängig?</p>`,
          T`<p>In market A, \(P(X = 2,\, Y = +1) = ${tex(TRADES[0][1])} = ${tex(P_SIZE[1])} \cdot ${tex(P_DIR[0])}\). So are \(X\) and \(Y\) independent in market A?</p>`),
        widget: tradeTable({ margins: true }),
        options: [
          { value: 'yes', label: L('Ja – die Produktregel ist erfüllt', 'Yes – the product rule holds'), why: L('Nur in dieser Zelle. Unabhängigkeit verlangt sie in jeder Zelle.', 'Only in this cell. Independence requires it in every cell.') },
          { value: 'no', label: L('Nein – die Regel muss in jeder Zelle gelten', 'No – the rule must hold in every cell') },
          { value: 'data', label: L('Dafür bräuchte man mehr Daten', 'You would need more data for that'), why: L('Die Tabelle reicht: Prüfe zum Beispiel die Zelle (Kauf, 1 Lot).', 'The table is enough: check, for example, the cell (buy, 1 lot).') }
        ],
        answer: 'no',
        scaffold: {
          body: L(T`<p>Prüfe die Zelle (Kauf, 1 Lot): Ist \(${tex(TRADES[0][0])} = ${tex(P_DIR[0])} \cdot ${tex(P_SIZE[0])}\)?</p>`,
            T`<p>Check the cell (buy, 1 lot): is \(${tex(TRADES[0][0])} = ${tex(P_DIR[0])} \cdot ${tex(P_SIZE[0])}\)?</p>`),
          options: [
            { value: 'eq', label: L('ja, gleich', 'yes, equal'), why: L(T`\(${tex(P_DIR[0])} \cdot ${tex(P_SIZE[0])} = ${tex(P_DIR[0] * P_SIZE[0])}\) – rechne nach.`, T`\(${tex(P_DIR[0])} \cdot ${tex(P_SIZE[0])} = ${tex(P_DIR[0] * P_SIZE[0])}\) – check it.`) },
            { value: 'neq', label: L('nein: ', 'no: ') + f2(TRADES[0][0]) + ' ≠ ' + f2(P_DIR[0] * P_SIZE[0]) }
          ],
          answer: 'neq',
          explain: L('Eine Zelle verletzt die Regel – das genügt.', 'One cell breaks the rule – that is enough.')
        },
        explain: L('<p>Eine passende Zelle beweist nichts; eine einzige unpassende Zelle widerlegt die Unabhängigkeit.</p>',
          '<p>One matching cell proves nothing; a single cell that does not match disproves independence.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>\(X\) und \(Y\) sind unabhängig mit \(P(X = 0) = ${tex(IND_X[0])}\), \(P(X = 1) = ${tex(IND_X[1])}\), \(P(X = 2) = ${tex(IND_X[2])}\) und \(P(Y = 0) = ${tex(IND_Y[0])}\), \(P(Y = 1) = ${tex(IND_Y[1])}\). Wie groß ist \(P(X = 1,\, Y = 0)\)?</p>`,
          T`<p>\(X\) and \(Y\) are independent with \(P(X = 0) = ${tex(IND_X[0])}\), \(P(X = 1) = ${tex(IND_X[1])}\), \(P(X = 2) = ${tex(IND_X[2])}\) and \(P(Y = 0) = ${tex(IND_Y[0])}\), \(P(Y = 1) = ${tex(IND_Y[1])}\). What is \(P(X = 1,\, Y = 0)\)?</p>`),
        answer: round6(IND_X[1] * IND_Y[0]),
        hint: L('Produktregel für die Zelle.', 'The product rule for the cell.'),
        mistakes: [
          { value: round6(IND_X[1] + IND_Y[0]), message: L('Bei unabhängigen Zufallsvariablen wird multipliziert, nicht addiert.', 'For independent random variables you multiply, not add.') },
          { value: IND_X[1], message: L(T`Das ist nur \(P(X = 1)\). Es muss zusätzlich \(Y = 0\) gelten.`, T`That is only \(P(X = 1)\). In addition, \(Y = 0\) must hold.`) },
          { value: round6(IND_X[1] * IND_Y[1]), message: L(T`Du hast \(P(Y = 1)\) verwendet – gefragt ist \(Y = 0\).`, T`You used \(P(Y = 1)\) – the question asks for \(Y = 0\).`) }
        ],
        explain: L(T`<p>\(${tex(IND_X[1])} \cdot ${tex(IND_Y[0])} = ${tex(IND_X[1] * IND_Y[0])}\). Bei unabhängigen Zufallsvariablen legen die Ränder die ganze Tabelle fest – sonst nicht.</p>`,
          T`<p>\(${tex(IND_X[1])} \cdot ${tex(IND_Y[0])} = ${tex(IND_X[1] * IND_Y[0])}\). For independent random variables the margins fix the whole table – otherwise they do not.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Market Maker stellt einen Bid und einen Ask. In der nächsten Minute wird der Bid mit Wahrscheinlichkeit ' + num(FILL.bid) + ' gefüllt, der Ask mit ' + num(FILL.ask) + ' – unabhängig voneinander. Nur wenn <strong>beide</strong> gefüllt werden, verdient er den Spread ohne offenes Inventar. Wie wahrscheinlich ist das?</p>',
          '<p>A market maker quotes a bid and an ask. In the next minute the bid is filled with probability ' + num(FILL.bid) + ', the ask with ' + num(FILL.ask) + ' – independently of each other. Only if <strong>both</strong> are filled does the market maker earn the spread without open inventory. How likely is that?</p>'),
        answer: round6(FILL.bid * FILL.ask),
        mistakes: [{ value: round6(FILL.bid + FILL.ask), message: L('Addiert – „beide“ heißt „und“, und bei Unabhängigkeit wird multipliziert.', 'Added – “both” means “and”, and under independence you multiply.') }],
        explain: L(T`<p>Mit \(X = 1\) für „Bid gefüllt“ und \(Y = 1\) für „Ask gefüllt“: \(P(X = 1,\, Y = 1) = ${tex(FILL.bid)} \cdot ${tex(FILL.ask)} = ${tex(FILL.bid * FILL.ask)}\). In echten Märkten sind die Seiten selten ganz unabhängig: Eine starke Kursbewegung füllt oft nur eine Seite.</p>`,
          T`<p>With \(X = 1\) for “bid filled” and \(Y = 1\) for “ask filled”: \(P(X = 1,\, Y = 1) = ${tex(FILL.bid)} \cdot ${tex(FILL.ask)} = ${tex(FILL.bid * FILL.ask)}\). In real markets the two sides are rarely fully independent: a strong price move often fills only one side.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zwei Würfel, \(X\) = rot und \(S\) = Augensumme. Sind \(X\) und \(S\) unabhängig?</p>`, T`<p>Two dice, \(X\) = red and \(S\) = the sum. Are \(X\) and \(S\) independent?</p>`),
        widget: (el) => W.diceGrid(el, { mode: 'show', label: 'sum' }),
        options: [
          { value: 'yes', label: L('Ja – die beiden Würfel sind unabhängig', 'Yes – the two dice are independent'), why: L(T`Die Würfel schon – aber \(S\) enthält \(X\). Prüfe die Zelle \(X = 1,\, S = 12\).`, T`The dice are – but \(S\) contains \(X\). Check the cell \(X = 1,\, S = 12\).`) },
          { value: 'no', label: L(T`Nein – zum Beispiel ist \(P(X = 1,\, S = 12) = 0\)`, T`No – for example, \(P(X = 1,\, S = 12) = 0\)`) },
          { value: 'some', label: L(T`Nur für manche Werte von \(X\)`, T`Only for some values of \(X\)`), why: L('Unabhängigkeit gilt für alle Zellen oder gar nicht – eine Abweichung genügt.', 'Independence holds for all cells or not at all – one exception is enough.') }
        ],
        answer: 'no',
        explain: L(T`<p>\(P(X = 1,\, S = 12) = 0\), aber \(P(X = 1) \cdot P(S = 12) = \tfrac16 \cdot \tfrac{1}{36} > 0\). Eine einzige Zelle genügt, um Unabhängigkeit zu widerlegen. Kein Wunder: \(S\) enthält \(X\).</p>`,
          T`<p>\(P(X = 1,\, S = 12) = 0\), but \(P(X = 1) \cdot P(S = 12) = \tfrac16 \cdot \tfrac{1}{36} > 0\). A single cell is enough to disprove independence. No surprise: \(S\) contains \(X\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Sind \(X\) und \(Y\) unabhängig?</p>`, T`<p>Are \(X\) and \(Y\) independent?</p>`),
        widget: showHtml(jointHtml(yLabels([0, 1]), xLabels([0, 1, 2]), DEP, { margins: true })),
        options: [
          { value: 'dep', label: L('Nein, abhängig', 'No, dependent') },
          { value: 'indep', label: L('Ja, unabhängig', 'Yes, independent'), why: L(T`In der Spalte \(X = 0\) passt die Produktregel – prüfe aber auch \(X = 1\).`, T`In the column \(X = 0\) the product rule fits – but check \(X = 1\) as well.`) },
          { value: 'cant', label: L('Nicht entscheidbar', 'Cannot be decided'), why: L('Die Tabelle mit ihren Rändern reicht für die Prüfung.', 'The table with its margins is enough for the check.') }
        ],
        answer: 'dep',
        explain: L(T`<p>\(P(X = 1,\, Y = 0) = ${tex(DEP[0][1])}\), aber \(P(X = 1) \cdot P(Y = 0) = ${tex(DEP_C[1])} \cdot ${tex(DEP_R[0])} = ${tex(DEP_C[1] * DEP_R[0])}\). Die Spalte \(X = 0\) passt zufällig – das reicht nicht.</p>`,
          T`<p>\(P(X = 1,\, Y = 0) = ${tex(DEP[0][1])}\), but \(P(X = 1) \cdot P(Y = 0) = ${tex(DEP_C[1])} \cdot ${tex(DEP_R[0])} = ${tex(DEP_C[1] * DEP_R[0])}\). The column \(X = 0\) happens to fit – that is not enough.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Bid und Ask werden unabhängig gefüllt: der Bid in der nächsten Minute mit Wahrscheinlichkeit ' + num(FILL2.bid) + ', der Ask mit ' + num(FILL2.ask) + '. Wie wahrscheinlich wird <strong>keine</strong> der beiden Seiten gefüllt?</p>',
          '<p>Bid and ask are filled independently: the bid in the next minute with probability ' + num(FILL2.bid) + ', the ask with ' + num(FILL2.ask) + '. How likely is it that <strong>neither</strong> side is filled?</p>'),
        answer: round6((1 - FILL2.bid) * (1 - FILL2.ask)),
        mistakes: [
          { value: round6(1 - FILL2.bid - FILL2.ask), message: L('So rechnet man nur, wenn beide Fills nie gleichzeitig vorkommen (disjunkt). Bei Unabhängigkeit: die Gegenwahrscheinlichkeiten multiplizieren.', 'That only works if the two fills never happen together (disjoint). Under independence, multiply the complementary probabilities.') },
          { value: round6(1 - FILL2.bid * FILL2.ask), message: L('Das ist „nicht beide“. Gefragt ist „keine“.', 'That is “not both”. The question asks for “neither”.') },
          { value: round6(FILL2.bid * FILL2.ask), message: L('Das ist die Wahrscheinlichkeit, dass beide Seiten gefüllt werden.', 'That is the probability that both sides are filled.') }
        ],
        explain: T`<p>\(P(X = 0,\, Y = 0) = (1 - ${tex(FILL2.bid)}) \cdot (1 - ${tex(FILL2.ask)}) = ${tex(1 - FILL2.bid)} \cdot ${tex(1 - FILL2.ask)} = ${tex((1 - FILL2.bid) * (1 - FILL2.ask))}\).</p>`
      }
    ]
  });

  // ---------- Lesson 4 ----------

  // X = 1 for a buy, Y = 1 if the price rises afterwards (rows Y = 0, 1; columns X = 0, 1).
  const BUYUP = [[0.35, 0.15], [0.15, 0.35]];
  const BU_EX = colSums(BUYUP)[1];
  const BU_EY = rowSums(BUYUP)[1];
  const BU_EXY = BUYUP[1][1];
  const BU_COV = round6(BU_EXY - BU_EX * BU_EY);
  const BU_SD = Math.sqrt(BU_EX * (1 - BU_EX));
  const BU_RHO = round6(BU_COV / (BU_SD * Math.sqrt(BU_EY * (1 - BU_EY))));
  const buyUpTable = showHtml(jointHtml(yLabels([0, 1]), xLabels([0, 1]), BUYUP, { margins: true }));
  // Bid filled (X) and ask filled (Y) in one minute.
  const BIDASK = [[0.4, 0.3], [0.2, 0.1]];
  const BA_EX = colSums(BIDASK)[1];
  const BA_EY = rowSums(BIDASK)[1];
  const BA_EXY = BIDASK[1][1];
  const BA_COV = round6(BA_EXY - BA_EX * BA_EY);

  SL.registerCardLesson({
    id: 'w7-kovarianz',
    area: AREA,
    level: 7,
    order: 4,
    title: L('Kovarianz und Korrelation', 'Covariance and correlation'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Jeder Punkt ist ein Handelstag: waagerecht das Handelsvolumen, senkrecht die Größe der Kursbewegung an diesem Tag. Wie hängen die beiden zusammen?</p>',
          '<p>Each dot is one trading day: horizontally the trading volume, vertically the size of that day’s price move. How are the two related?</p>'),
        widget: (el) => volumeScatter(el, false),
        options: [
          { value: 'up', label: L('Viel Volumen geht eher mit großen Bewegungen einher', 'High volume tends to come with large moves'), why: L('Das sieht man: Die Wolke steigt nach rechts an. Gleich messen wir das mit einer Zahl.', 'You can see it: the cloud rises to the right. Next we measure this with a number.') },
          { value: 'down', label: L('Viel Volumen geht eher mit kleinen Bewegungen einher', 'High volume tends to come with small moves'), why: L('Schau noch einmal hin: Rechts liegen die Punkte eher höher.', 'Look again: on the right the dots tend to sit higher.') },
          { value: 'none', label: L('Kein erkennbarer Zusammenhang', 'No visible relationship'), why: L('Die Punkte streuen stark, aber die Wolke steigt nach rechts an.', 'The dots scatter a lot, but the cloud rises to the right.') }
        ],
        explain: L('Gesucht ist eine Zahl, deren Vorzeichen die Richtung des Zusammenhangs zeigt.', 'We are looking for a number whose sign shows the direction of the relationship.')
      },
      {
        type: 'choice',
        body: L(T`<p>Die gestrichelten Linien liegen bei den Mittelwerten \(\mu_X\) und \(\mu_Y\). Welches Vorzeichen hat für den großen orangen Punkt das Produkt \((x - \mu_X)(y - \mu_Y)\)?</p>`,
          T`<p>The dashed lines sit at the means \(\mu_X\) and \(\mu_Y\). For the large orange dot, what is the sign of the product \((x - \mu_X)(y - \mu_Y)\)?</p>`),
        widget: (el) => volumeScatter(el, true),
        options: [
          { value: 'pos', label: L('positiv', 'positive') },
          { value: 'neg', label: L('negativ', 'negative'), why: L('Der Punkt liegt rechts und oberhalb der Mittelwerte: Beide Abweichungen sind positiv.', 'The dot lies to the right of and above the means: both deviations are positive.') },
          { value: 'zero', label: L('null', 'zero'), why: L('Null wäre es nur auf einer der gestrichelten Linien.', 'It would only be zero on one of the dashed lines.') }
        ],
        answer: 'pos',
        layout: 'grid',
        explain: L(T`<p>Oben rechts sind beide Abweichungen positiv, unten links beide negativ – in beiden Fällen ist das Produkt positiv. In den anderen beiden Ecken ist es negativ.</p><p>Der Mittelwert dieser Produkte heißt <strong>Kovarianz</strong>:</p>\[\operatorname{Cov}(X, Y) = E[(X - \mu_X)(Y - \mu_Y)].\]<p>Hier überwiegen die positiven Produkte, also \(\operatorname{Cov}(X, Y) > 0\).</p>`,
          T`<p>Top right, both deviations are positive; bottom left, both are negative – in both cases the product is positive. In the other two corners it is negative.</p><p>The mean of these products is called the <strong>covariance</strong>:</p>\[\operatorname{Cov}(X, Y) = E[(X - \mu_X)(Y - \mu_Y)].\]<p>Here the positive products dominate, so \(\operatorname{Cov}(X, Y) > 0\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Beispiel zum Rechnen: \(X = 1\), wenn ein Trade ein Kauf ist (sonst 0), und \(Y = 1\), wenn der Kurs danach steigt (sonst 0). Das Produkt \(XY\) ist nur 1, wenn beides eintritt. Wie groß ist \(E[XY]\)?</p>`,
          T`<p>An example to calculate: \(X = 1\) if a trade is a buy (otherwise 0), and \(Y = 1\) if the price rises afterwards (otherwise 0). The product \(XY\) is 1 only if both happen. What is \(E[XY]\)?</p>`),
        widget: buyUpTable,
        answer: BU_EXY,
        mistakes: [{ value: round6(BU_EX * BU_EY), message: L(T`Das ist \(E[X] \cdot E[Y]\). Gesucht ist der Mittelwert des Produkts \(XY\).`, T`That is \(E[X] \cdot E[Y]\). We want the mean of the product \(XY\).`) }],
        scaffold: {
          body: L(T`<p>Welchen Wert hat \(XY\) in der Zelle \(X = 1,\, Y = 0\)?</p>`, T`<p>What is the value of \(XY\) in the cell \(X = 1,\, Y = 0\)?</p>`),
          options: [{ value: 0, label: '0' }, { value: 1, label: '1' }],
          answer: 0,
          explain: L(T`\(1 \cdot 0 = 0\). Nur die Zelle \(X = 1,\, Y = 1\) trägt zu \(E[XY]\) bei.`, T`\(1 \cdot 0 = 0\). Only the cell \(X = 1,\, Y = 1\) contributes to \(E[XY]\).`)
        },
        explain: L(T`<p>\(E[XY] = 1 \cdot P(X = 1,\, Y = 1) = ${tex(BU_EXY)}\); in allen anderen Zellen ist \(XY = 0\).</p>`,
          T`<p>\(E[XY] = 1 \cdot P(X = 1,\, Y = 1) = ${tex(BU_EXY)}\); in every other cell \(XY = 0\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie bei der Varianz gibt es eine Rechenformel:</p>\[\operatorname{Cov}(X, Y) = E[XY] - E[X] \cdot E[Y].\]<p>Berechne die Kovarianz für die Tabelle.</p>`,
          T`<p>As with the variance, there is a shortcut formula:</p>\[\operatorname{Cov}(X, Y) = E[XY] - E[X] \cdot E[Y].\]<p>Calculate the covariance for the table.</p>`),
        widget: buyUpTable,
        answer: BU_COV,
        percentHint: false,
        mistakes: [
          { value: BU_EXY, message: L(T`Das ist erst \(E[XY]\). Zieh noch \(E[X] \cdot E[Y]\) ab.`, T`That is only \(E[XY]\). Subtract \(E[X] \cdot E[Y]\).`) },
          { value: round6(BU_EX * BU_EY), message: L(T`Das ist \(E[X] \cdot E[Y]\) – es fehlt noch \(E[XY]\) davor.`, T`That is \(E[X] \cdot E[Y]\) – \(E[XY]\) is still missing in front.`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(E[X]\)?</p>`, T`<p>What is \(E[X]\)?</p>`),
          options: [BU_EXY, BU_EX, 1].map((v) => ({ value: v, label: num(v) })),
          answer: BU_EX,
          explain: L(T`\(E[X] = P(X = 1) = ${tex(BUYUP[0][1])} + ${tex(BUYUP[1][1])} = ${tex(BU_EX)}\), die Spaltensumme. Ebenso \(E[Y] = ${tex(BU_EY)}\).`,
            T`\(E[X] = P(X = 1) = ${tex(BUYUP[0][1])} + ${tex(BUYUP[1][1])} = ${tex(BU_EX)}\), the column sum. Likewise \(E[Y] = ${tex(BU_EY)}\).`)
        },
        explain: L(T`<p>\(${tex(BU_EXY)} - ${tex(BU_EX)} \cdot ${tex(BU_EY)} = ${tex(BU_COV)} > 0\): Käufe und steigende Kurse treten öfter zusammen auf, als es bei Unabhängigkeit der Fall wäre.</p>`,
          T`<p>\(${tex(BU_EXY)} - ${tex(BU_EX)} \cdot ${tex(BU_EY)} = ${tex(BU_COV)} > 0\): buys and rising prices occur together more often than they would under independence.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Positive Kovarianz heißt hier: Nach einem Kauf steigt der Kurs eher. Du bist Market Maker und hast dem Käufer gerade verkauft. Was bedeutet das für dich?</p>',
          '<p>Positive covariance means here: after a buy the price tends to rise. You are a market maker and have just sold to the buyer. What does that mean for you?</p>'),
        options: [
          { value: 'bad', label: L('Die Kursbewegung danach läuft eher gegen dich: Du bist short, und der Kurs steigt eher', 'The price move afterwards tends to go against you: you are short and the price tends to rise') },
          { value: 'good', label: L('Die Kursbewegung spielt keine Rolle: Käufer zahlen den Ask', 'The price move doesn’t matter: buyers pay the ask'), why: L('Den Spread verdienst du – aber die Kursbewegung nach dem Trade läuft eher gegen dich und kann den Spread aufzehren.', 'You earn the spread – but the price move after the trade tends to go against you and can eat up the spread.') },
          { value: 'none', label: L('Nichts – die Kovarianz sagt nichts über die Richtung', 'Nothing – the covariance says nothing about direction'), why: L('Gerade das Vorzeichen der Kovarianz zeigt die Richtung des Zusammenhangs.', 'The sign of the covariance is exactly what shows the direction of the relationship.') }
        ],
        answer: 'bad',
        explain: L('<p>Das ist die adverse Selektion aus Level 3 in neuer Sprache: Eine positive Kovarianz zwischen Orderrichtung und nächster Kursbewegung kostet den Market Maker Geld. Ob er insgesamt verliert, hängt davon ab, ob der Spread diese Kosten deckt – ein Grund für breitere Spreads.</p>',
          '<p>This is the adverse selection of level 3 in new language: a positive covariance between order direction and the next price move costs the market maker money. Whether they lose overall depends on whether the spread covers this cost – one reason for wider spreads.</p>')
      },
      {
        type: 'number',
        given: L(T`\(X = 1\) bei einem Kauf (sonst 0), \(Y = 1\), wenn der Kurs danach steigt (sonst 0); \(\operatorname{Cov}(X, Y) = ${tex(BU_COV)}\).`,
          T`\(X = 1\) for a buy (otherwise 0), \(Y = 1\) if the price rises afterwards (otherwise 0); \(\operatorname{Cov}(X, Y) = ${tex(BU_COV)}\).`),
        body: L(T`<p>Die Kovarianz hängt von den Einheiten ab: Misst du \(X\) in Aktien statt in Lots (1 Lot = 100 Aktien), wird sie 100-mal so groß. Die <strong>Korrelation</strong> hat dieses Problem nicht:</p>\[\rho = \frac{\operatorname{Cov}(X, Y)}{\sigma_X\, \sigma_Y}.\]<p>Mit \(\sigma_X = \sigma_Y = ${tex(BU_SD)}\): Wie groß ist \(\rho\)?</p>`,
          T`<p>The covariance depends on the units: measure \(X\) in shares instead of lots (1 lot = 100 shares) and it becomes 100 times as large. The <strong>correlation</strong> does not have this problem:</p>\[\rho = \frac{\operatorname{Cov}(X, Y)}{\sigma_X\, \sigma_Y}.\]<p>With \(\sigma_X = \sigma_Y = ${tex(BU_SD)}\): what is \(\rho\)?</p>`),
        answer: BU_RHO,
        percentHint: false,
        mistakes: [
          { value: round6(BU_COV / BU_SD), message: L(T`Teile durch das Produkt \(\sigma_X \sigma_Y = ${tex(BU_SD * BU_SD)}\), nicht nur durch eine Standardabweichung.`, T`Divide by the product \(\sigma_X \sigma_Y = ${tex(BU_SD * BU_SD)}\), not by just one standard deviation.`) },
          { value: BU_COV, message: L('Das ist die Kovarianz selbst. Teile sie noch durch beide Standardabweichungen.', 'That is the covariance itself. Divide it by both standard deviations.') }
        ],
        explain: L(T`<p>\(\rho = \dfrac{${tex(BU_COV)}}{${tex(BU_SD)} \cdot ${tex(BU_SD)}} = ${tex(BU_RHO)}\). Die Korrelation liegt immer zwischen \(-1\) und \(+1\); bei \(\pm 1\) liegen alle Punkte auf einer Geraden.</p>`,
          T`<p>\(\rho = \dfrac{${tex(BU_COV)}}{${tex(BU_SD)} \cdot ${tex(BU_SD)}} = ${tex(BU_RHO)}\). The correlation always lies between \(-1\) and \(+1\); at \(\pm 1\) all points lie on a straight line.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Stelle mit dem Regler die Korrelation \(\rho\) ein und ziehe mindestens drei neue Stichproben. Probiere \(\rho = ${tex(0.9)}\), \(0\) und \(${tex(-0.9)}\).</p>`,
          T`<p>Set the correlation \(\rho\) with the slider and draw at least three new samples. Try \(\rho = ${tex(0.9)}\), \(0\) and \(${tex(-0.9)}\).</p>`),
        widget: correlationLab,
        explain: L('Achte darauf, wie schmal die Wolke wird und in welche Richtung sie zeigt.', 'Notice how narrow the cloud gets and which way it points.')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Die Punktwolke zeigt 150 zufällige Paare \((X, Y)\), \(X\) waagerecht und \(Y\) senkrecht; ihre Korrelation \(\rho\) wird mit dem Regler eingestellt.`,
          T`The cloud shows 150 random pairs \((X, Y)\), \(X\) horizontally and \(Y\) vertically; their correlation \(\rho\) is set with the slider.`),
        body: L(T`<p>Wie sieht die Punktwolke bei \(\rho = ${tex(-0.9)}\) aus?</p>`, T`<p>What does the cloud look like at \(\rho = ${tex(-0.9)}\)?</p>`),
        options: [
          { value: 'down', label: L('Schmal, von links oben nach rechts unten', 'Narrow, from top left to bottom right') },
          { value: 'up', label: L('Schmal, von links unten nach rechts oben', 'Narrow, from bottom left to top right'), why: L('So sieht ρ = +0,9 aus. Das Minus kehrt die Richtung um.', 'That is what ρ = +0.9 looks like. The minus reverses the direction.') },
          { value: 'round', label: L('Rund wie bei ρ = 0', 'Round, as at ρ = 0'), why: L('Der Betrag 0,9 ist groß – die Wolke ist schmal. Rund ist sie nur bei ρ nahe 0.', 'The size 0.9 is large – the cloud is narrow. It is round only for ρ near 0.') }
        ],
        answer: 'down',
        explain: L(T`<p>Das Vorzeichen von \(\rho\) gibt die Richtung an, der Betrag die Stärke: Je näher an \(\pm 1\), desto enger liegen die Punkte an einer Geraden.</p>`,
          T`<p>The sign of \(\rho\) gives the direction, its size the strength: the closer to \(\pm 1\), the more tightly the points hug a straight line.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(X\) ist \(-1\), \(0\) oder \(1\), je mit Wahrscheinlichkeit \(\tfrac13\), und \(Y = X^2\). Es gilt \(E[X] = 0\). Wie groß ist \(\operatorname{Cov}(X, Y)\)?</p>`,
          T`<p>\(X\) is \(-1\), \(0\) or \(1\), each with probability \(\tfrac13\), and \(Y = X^2\). Note \(E[X] = 0\). What is \(\operatorname{Cov}(X, Y)\)?</p>`),
        answer: 0,
        percentHint: false,
        mistakes: [
          { value: 2 / 3, message: L(T`Das ist \(E[Y] = E[X^2]\). Gesucht ist \(E[XY] - E[X]\,E[Y]\).`, T`That is \(E[Y] = E[X^2]\). We want \(E[XY] - E[X]\,E[Y]\).`) },
          { value: 1, message: L(T`Rechne \(E[XY] = E[X^3]\) aus: Positive und negative Werte heben sich auf.`, T`Work out \(E[XY] = E[X^3]\): positive and negative values cancel.`) }
        ],
        scaffold: {
          body: L(T`<p>Es ist \(XY = X^3\). Welche Werte nimmt \(X^3\) an?</p>`, T`<p>We have \(XY = X^3\). Which values does \(X^3\) take?</p>`),
          options: [
            { value: 'sym', label: L(T`\(-1\), \(0\), \(1\) – je mit \(\tfrac13\)`, T`\(-1\), \(0\), \(1\) – each with \(\tfrac13\)`) },
            { value: 'pos', label: L(T`nur \(0\) und \(1\)`, T`only \(0\) and \(1\)`), why: L(T`\((-1)^3 = -1\) – ungerade Potenzen behalten das Vorzeichen.`, T`\((-1)^3 = -1\) – odd powers keep the sign.`) }
          ],
          answer: 'sym',
          explain: L(T`Also \(E[X^3] = 0\).`, T`So \(E[X^3] = 0\).`)
        },
        explain: L(T`<p>\(E[XY] = E[X^3] = 0\) und \(E[X] = 0\), also \(\operatorname{Cov}(X, Y) = 0\). Dabei ist \(Y\) durch \(X\) <em>vollständig bestimmt</em>! <strong>Unkorreliert heißt nicht unabhängig:</strong> Die Kovarianz misst nur, ob die Punkte entlang einer steigenden oder fallenden Geraden liegen – hier liegen sie auf einer Parabel.</p>`,
          T`<p>\(E[XY] = E[X^3] = 0\) and \(E[X] = 0\), so \(\operatorname{Cov}(X, Y) = 0\). Yet \(Y\) is <em>completely determined</em> by \(X\)! <strong>Uncorrelated does not mean independent:</strong> the covariance only measures whether the points follow a rising or falling straight line – here they lie on a parabola.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Im Bild vom Anfang gehen hohes Volumen und große Kursbewegungen zusammen. Folgt daraus, dass hohes Volumen die Kursbewegungen <strong>verursacht</strong>?</p>',
          '<p>In the picture from the start, high volume and large price moves go together. Does it follow that high volume <strong>causes</strong> the price moves?</p>'),
        options: [
          { value: 'no', label: L('Nein – beides kann eine gemeinsame Ursache haben, etwa Nachrichten', 'No – both may have a common cause, such as news') },
          { value: 'yes', label: L('Ja – sonst wäre die Korrelation nicht positiv', 'Yes – otherwise the correlation would not be positive'), why: L('Korrelation misst nur, dass beides zusammen auftritt – nicht, was was auslöst.', 'Correlation only measures that both occur together – not what triggers what.') },
          { value: 'reverse', label: L('Ja, aber umgekehrt: Kursbewegungen verursachen Volumen', 'Yes, but the other way round: price moves cause volume'), why: L('Auch das lässt sich aus der Korrelation allein nicht ablesen.', 'That cannot be read from the correlation alone either.') }
        ],
        answer: 'no',
        explain: L('<p><strong>Korrelation ist nicht Kausalität.</strong> An Nachrichtentagen steigt oft beides: Viele handeln, und der Kurs springt. Ob eine Größe die andere beeinflusst, zeigt erst ein Experiment oder ein Modell des Mechanismus.</p>',
          '<p><strong>Correlation is not causation.</strong> On news days both often rise: many people trade, and the price jumps. Whether one quantity drives the other only an experiment or a model of the mechanism can show.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(X = 1\), wenn der Bid in einer Minute gefüllt wird, \(Y = 1\), wenn der Ask gefüllt wird (sonst jeweils 0). Wie groß ist \(\operatorname{Cov}(X, Y)\)?</p>`,
          T`<p>\(X = 1\) if the bid is filled within a minute, \(Y = 1\) if the ask is filled (otherwise 0 in each case). What is \(\operatorname{Cov}(X, Y)\)?</p>`),
        widget: showHtml(jointHtml(yLabels([0, 1]), xLabels([0, 1]), BIDASK)),
        answer: BA_COV,
        percentHint: false,
        mistakes: [
          { value: BA_EXY, message: L(T`Das ist erst \(E[XY]\).`, T`That is only \(E[XY]\).`) },
          { value: -BA_COV, message: L(T`Achte auf das Vorzeichen: \(E[XY]\) ist hier kleiner als \(E[X] \cdot E[Y]\).`, T`Watch the sign: here \(E[XY]\) is smaller than \(E[X] \cdot E[Y]\).`) },
          { value: round6(BA_EX * BA_EY), message: L(T`Das ist \(E[X] \cdot E[Y]\).`, T`That is \(E[X] \cdot E[Y]\).`) }
        ],
        explain: L(T`<p>\(E[X] = ${tex(BA_EX)}\), \(E[Y] = ${tex(BA_EY)}\), \(E[XY] = ${tex(BA_EXY)}\): \(\operatorname{Cov}(X, Y) = ${tex(BA_EXY)} - ${tex(BA_EX * BA_EY)} = ${tex(BA_COV)}\). Leicht negativ: Wird eine Seite gefüllt, wird die andere etwas seltener gefüllt.</p>`,
          T`<p>\(E[X] = ${tex(BA_EX)}\), \(E[Y] = ${tex(BA_EY)}\), \(E[XY] = ${tex(BA_EXY)}\): \(\operatorname{Cov}(X, Y) = ${tex(BA_EXY)} - ${tex(BA_EX * BA_EY)} = ${tex(BA_COV)}\). Slightly negative: when one side is filled, the other is filled a little less often.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(\operatorname{Cov}(X, Y) = -6\), \(\sigma_X = 4\) und \(\sigma_Y = 2\). Wie groß ist die Korrelation \(\rho\)?</p>`,
          T`<p>\(\operatorname{Cov}(X, Y) = -6\), \(\sigma_X = 4\) and \(\sigma_Y = 2\). What is the correlation \(\rho\)?</p>`),
        answer: -6 / (4 * 2),
        percentHint: false,
        mistakes: [
          { value: -6 / 4, message: L('Teile durch beide Standardabweichungen, nicht nur durch eine.', 'Divide by both standard deviations, not just one.') },
          { value: -6 / 2, message: L('Teile durch beide Standardabweichungen, nicht nur durch eine.', 'Divide by both standard deviations, not just one.') },
          { value: 6 / 8, message: L('Das Vorzeichen der Kovarianz bleibt erhalten.', 'The sign of the covariance carries over.') }
        ],
        explain: L(T`<p>\(\rho = \dfrac{-6}{4 \cdot 2} = ${tex(-0.75)}\): ein deutlicher negativer Zusammenhang.</p>`, T`<p>\(\rho = \dfrac{-6}{4 \cdot 2} = ${tex(-0.75)}\): a clear negative relationship.</p>`)
      }
    ]
  });

  // ---------- Lesson 5 ----------

  const REGIME = { calm: 0.7, calmMean: 4, busyMean: 10 };
  const REGIME_E = round6(REGIME.calm * REGIME.calmMean + (1 - REGIME.calm) * REGIME.busyMean);
  const IMPACT = { buy: 0.6, up: 2, down: -2 };
  const IMPACT_E = round6(IMPACT.buy * IMPACT.up + (1 - IMPACT.buy) * IMPACT.down);
  const FILLS_COND = FILLS_NUM / FILLS_PY1;

  SL.registerCardLesson({
    id: 'w7-bedingt',
    area: AREA,
    level: 7,
    order: 5,
    title: L('Der bedingte Erwartungswert', 'Conditional expectation'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Bei zwei Würfeln ist die Augensumme im Mittel 7. Jetzt siehst du: Der <span class="dg-red">rote</span> Würfel zeigt eine <strong>6</strong>. Welche Augensumme erwartest du nun im Mittel?</p>',
          '<p>With two dice the sum is 7 on average. Now you see that the <span class="dg-red">red</span> die shows a <strong>6</strong>. What sum do you now expect on average?</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 2, max: 12, step: 0.5, value: 7, format: (v) => num(v, 1) },
        feedback(v) {
          const start = L('Deine Schätzung: <strong>' + num(v, 1) + '</strong>. ', 'Your estimate: <strong>' + num(v, 1) + '</strong>. ');
          if (v === 7) return start + L('Ändert die rote 6 gar nichts? Sie liegt deutlich über dem Mittel 3,5 eines Würfels.', 'Does the red 6 change nothing at all? It lies well above the mean of 3.5 for one die.');
          if (v === 12) return start + L('12 gäbe es nur, wenn auch Blau eine 6 zeigt.', '12 would require blue to show a 6 as well.');
          if (v < 7) return start + L('Die rote 6 ist ein hoher Wert – sollte die Summe da kleiner werden?', 'The red 6 is a high value – should the sum get smaller?');
          return start + L('Gleich rechnest du es genau aus.', 'You’ll work it out exactly in a moment.');
        }
      },
      {
        type: 'number',
        body: L(T`<p>Zeigt Rot eine 6, ist die Summe \(7, 8, \dots, 12\) – je nach blauem Würfel, alle gleich wahrscheinlich. Wie groß ist ihr Mittelwert?</p>`,
          T`<p>If red shows a 6, the sum is \(7, 8, \dots, 12\) – depending on the blue die, all equally likely. What is their mean?</p>`),
        answer: (7 + 8 + 9 + 10 + 11 + 12) / 6,
        percentHint: false,
        hint: L('Addiere die sechs Summen und teile durch 6.', 'Add the six sums and divide by 6.'),
        mistakes: [
          { value: 7, message: L('Das ist der Mittelwert ohne Information über Rot.', 'That is the mean without information about red.') },
          { value: 12, message: L('Das ist die größte mögliche Summe, nicht der Mittelwert.', 'That is the largest possible sum, not the mean.') }
        ],
        explain: L(T`<p>\(\tfrac{7 + 8 + \dots + 12}{6} = ${tex(9.5)} = 6 + ${tex(3.5)}\). Mit \(R\) für den roten Würfel und \(S\) für die Summe schreibt man \(E[S \mid R = 6] = ${tex(9.5)}\): der Erwartungswert von \(S\), <em>gegeben</em> \(R = 6\).</p>`,
          T`<p>\(\tfrac{7 + 8 + \dots + 12}{6} = ${tex(9.5)} = 6 + ${tex(3.5)}\). With \(R\) for the red die and \(S\) for the sum, we write \(E[S \mid R = 6] = ${tex(9.5)}\): the expectation of \(S\), <em>given</em> \(R = 6\).</p>`)
      },
      {
        type: 'info',
        title: L('Bedingter Erwartungswert', 'Conditional expectation'),
        body: L(T`<p>\(E[X \mid Y = y]\) ist der Erwartungswert von \(X\), wenn du nur die Fälle mit \(Y = y\) betrachtest. In einer Tabelle: die Zeile \(Y = y\) nehmen, durch ihre Summe teilen, dann wie gewohnt mitteln.</p><p>Wähle unten, was du über einen Trade aus Markt A weißt. Die Linie zeigt den Schwerpunkt.</p>`,
          T`<p>\(E[X \mid Y = y]\) is the expectation of \(X\) when you look only at the cases with \(Y = y\). In a table: take the row \(Y = y\), divide it by its sum, then average as usual.</p><p>Choose below what you know about a trade from market A. The line shows the balance point.</p>`),
        widget: conditionalSizes
      },
      {
        type: 'number',
        given: TRADE_GIVEN,
        body: L(T`<p>Rechnen wir es nach. Gegeben ein Kauf: Wie groß ist \(P(X = 1 \mid Y = +1)\)?</p>`, T`<p>Let’s check it. Given a buy: what is \(P(X = 1 \mid Y = +1)\)?</p>`),
        widget: tradeTable({ margins: true, hl: (i) => i === 0 }),
        answer: COND[0][0],
        mistakes: [
          { value: TRADES[0][0], message: L(T`Das ist die Zelle. Teile noch durch \(P(Y = +1) = ${tex(P_DIR[0])}\).`, T`That is the cell. Divide by \(P(Y = +1) = ${tex(P_DIR[0])}\).`) },
          { value: P_SIZE[0], message: L(T`Das ist \(P(X = 1)\) über alle Trades.`, T`That is \(P(X = 1)\) over all trades.`) }
        ],
        explain: L(T`<p>\(\tfrac{${tex(TRADES[0][0])}}{${tex(P_DIR[0])}} = ${tex(COND[0][0])}\). Ebenso \(P(X = 2 \mid Y = +1) = ${tex(COND[0][1])}\) und \(P(X = 3 \mid Y = +1) = ${tex(COND[0][2])}\) – zusammen wieder 1.</p>`,
          T`<p>\(\tfrac{${tex(TRADES[0][0])}}{${tex(P_DIR[0])}} = ${tex(COND[0][0])}\). Likewise \(P(X = 2 \mid Y = +1) = ${tex(COND[0][1])}\) and \(P(X = 3 \mid Y = +1) = ${tex(COND[0][2])}\) – together 1 again.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie groß ist \(E[X \mid Y = +1]\), die mittlere Größe eines Kaufs?</p>`, T`<p>What is \(E[X \mid Y = +1]\), the mean size of a buy?</p>`),
        widget: tradeTable({ margins: true, hl: (i) => i === 0 }),
        answer: E_COND[0],
        unit: L('Lots', 'lots'),
        percentHint: false,
        mistakes: [
          { value: round6(sum(TRADES[0].map((p, j) => (j + 1) * p))), message: L(T`Du hast mit den Zellen statt mit der bedingten Verteilung gerechnet. Teile noch durch \(P(Y = +1) = ${tex(P_DIR[0])}\).`, T`You used the cells instead of the conditional distribution. Divide by \(P(Y = +1) = ${tex(P_DIR[0])}\).`) },
          { value: E_SIZE, message: L(T`Das ist \(E[X]\) über alle Trades.`, T`That is \(E[X]\) over all trades.`) },
          { value: 2, message: L('Das ist der einfache Mittelwert von 1, 2 und 3.', 'That is the simple average of 1, 2 and 3.') }
        ],
        scaffold: {
          body: L('<p>Welche Gewichte gehören bei einem Kauf zu 1, 2 und 3 Lots?</p>', '<p>Which weights belong to 1, 2 and 3 lots for a buy?</p>'),
          options: [
            { value: 'cond', label: COND[0].map(f2).join('; ') },
            { value: 'cells', label: TRADES[0].map(f2).join('; '), why: L('Das sind die Zellen – sie ergeben zusammen nur 0,5, nicht 1.', 'Those are the cells – together they only add up to 0.5, not 1.') },
            { value: 'marg', label: P_SIZE.map(f2).join('; '), why: L('Das ist die Randverteilung von X über alle Trades.', 'That is the marginal distribution of X over all trades.') }
          ],
          answer: 'cond',
          explain: L('Die Zeile „Kauf“ geteilt durch ihre Summe ' + num(P_DIR[0]) + '.', 'The “Buy” row divided by its sum ' + num(P_DIR[0]) + '.')
        },
        explain: L(T`<p>\(1 \cdot ${tex(COND[0][0])} + 2 \cdot ${tex(COND[0][1])} + 3 \cdot ${tex(COND[0][2])} = ${tex(E_COND[0])}\) Lots.</p>`,
          T`<p>\(1 \cdot ${tex(COND[0][0])} + 2 \cdot ${tex(COND[0][1])} + 3 \cdot ${tex(COND[0][2])} = ${tex(E_COND[0])}\) lots.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Und \(E[X \mid Y = -1]\), die mittlere Größe eines Verkaufs?</p>`, T`<p>And \(E[X \mid Y = -1]\), the mean size of a sell?</p>`),
        widget: tradeTable({ margins: true, hl: (i) => i === 1 }),
        answer: E_COND[1],
        unit: L('Lots', 'lots'),
        percentHint: false,
        mistakes: [
          { value: round6(sum(TRADES[1].map((p, j) => (j + 1) * p))), message: L(T`Teile noch durch \(P(Y = -1) = ${tex(P_DIR[1])}\).`, T`Divide by \(P(Y = -1) = ${tex(P_DIR[1])}\).`) },
          { value: E_SIZE, message: L(T`Das ist \(E[X]\) über alle Trades.`, T`That is \(E[X]\) over all trades.`) }
        ],
        explain: L(T`<p>Bedingte Verteilung: \(${tex(COND[1][0])}\), \(${tex(COND[1][1])}\), \(${tex(COND[1][2])}\). Also \(1 \cdot ${tex(COND[1][0])} + 2 \cdot ${tex(COND[1][1])} + 3 \cdot ${tex(COND[1][2])} = ${tex(E_COND[1])}\) Lots: Verkäufe sind in Markt A im Mittel größer.</p>`,
          T`<p>Conditional distribution: \(${tex(COND[1][0])}\), \(${tex(COND[1][1])}\), \(${tex(COND[1][2])}\). So \(1 \cdot ${tex(COND[1][0])} + 2 \cdot ${tex(COND[1][1])} + 3 \cdot ${tex(COND[1][2])} = ${tex(E_COND[1])}\) lots: in market A, sells are larger on average.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Über alle Trades ist \(E[X] = ${tex(E_SIZE)}\). Wie hängt das mit \(${tex(E_COND[0])}\) (Käufe) und \(${tex(E_COND[1])}\) (Verkäufe) zusammen?</p>`,
          T`<p>Over all trades, \(E[X] = ${tex(E_SIZE)}\). How is that related to \(${tex(E_COND[0])}\) (buys) and \(${tex(E_COND[1])}\) (sells)?</p>`),
        options: [
          { value: 'weighted', label: L(T`\(${tex(E_SIZE)} = ${tex(P_DIR[0])} \cdot ${tex(E_COND[0])} + ${tex(P_DIR[1])} \cdot ${tex(E_COND[1])}\): gewichtet mit \(P(\text{Kauf})\) und \(P(\text{Verkauf})\)`,
            T`\(${tex(E_SIZE)} = ${tex(P_DIR[0])} \cdot ${tex(E_COND[0])} + ${tex(P_DIR[1])} \cdot ${tex(E_COND[1])}\): weighted by \(P(\text{buy})\) and \(P(\text{sell})\)`) },
          { value: 'chance', label: L('Zufall – das passt nur hier', 'Coincidence – it only fits here'), why: L('Das ist kein Zufall, sondern ein Satz, der immer gilt.', 'That is no coincidence but a theorem that always holds.') },
          { value: 'middle', label: L(T`\(E[X]\) liegt immer genau in der Mitte der bedingten Werte`, T`\(E[X]\) always lies exactly halfway between the conditional values`), why: L('Nur hier, weil Käufe und Verkäufe gleich häufig sind. Sonst zählt der häufigere Fall stärker.', 'Only here, because buys and sells are equally common. Otherwise the more common case counts more.') }
        ],
        answer: 'weighted',
        explain: L(T`<p><strong>Satz vom totalen Erwartungswert:</strong></p>\[E[X] = \sum_y E[X \mid Y = y] \cdot P(Y = y).\]<p>Wie die totale Wahrscheinlichkeit aus Level 3 – nur mit Mittelwerten statt Wahrscheinlichkeiten.</p>`,
          T`<p><strong>Law of total expectation:</strong></p>\[E[X] = \sum_y E[X \mid Y = y] \cdot P(Y = y).\]<p>Like the law of total probability from level 3 – just with means instead of probabilities.</p>`)
      },
      {
        type: 'number',
        body: L('<p>' + pct(REGIME.calm, 0) + ' der Handelsminuten sind ruhig, mit im Mittel ' + REGIME.calmMean + ' Trades pro Minute. Die übrigen ' + pct(1 - REGIME.calm, 0) + ' sind hektisch, mit im Mittel ' + REGIME.busyMean + ' Trades. Wie viele Trades erwartest du in einer zufälligen Minute?</p>',
          '<p>' + pct(REGIME.calm, 0) + ' of trading minutes are calm, with ' + REGIME.calmMean + ' trades per minute on average. The other ' + pct(1 - REGIME.calm, 0) + ' are busy, with ' + REGIME.busyMean + ' trades on average. How many trades do you expect in a random minute?</p>'),
        answer: REGIME_E,
        percentHint: false,
        mistakes: [
          { value: (REGIME.calmMean + REGIME.busyMean) / 2, message: L('Der einfache Mittelwert übersieht, dass ruhige Minuten häufiger sind.', 'The simple average ignores that calm minutes are more common.') },
          { value: REGIME.calmMean + REGIME.busyMean, message: L('Die Mittelwerte werden nicht addiert, sondern gewichtet gemittelt.', 'The means are not added but averaged with weights.') }
        ],
        scaffold: {
          body: L('<p>Mit welchem Gewicht zählt der ruhige Mittelwert ' + REGIME.calmMean + '?</p>', '<p>With which weight does the calm mean of ' + REGIME.calmMean + ' count?</p>'),
          options: [REGIME.calm, 0.5, round6(1 - REGIME.calm)].map((v) => ({ value: v, label: num(v) })),
          answer: REGIME.calm,
          explain: L('Mit P(ruhig) = ' + num(REGIME.calm) + ' – ruhige Minuten sind häufiger.', 'With P(calm) = ' + num(REGIME.calm) + ' – calm minutes are more common.')
        },
        explain: T`<p>\(${tex(REGIME.calm)} \cdot ${REGIME.calmMean} + ${tex(1 - REGIME.calm)} \cdot ${REGIME.busyMean} = ${tex(REGIME.calm * REGIME.calmMean)} + ${tex((1 - REGIME.calm) * REGIME.busyMean)} = ${tex(REGIME_E)}\).</p>`
      },
      {
        type: 'select',
        body: L(T`<p>Zwei Würfel, \(R\) = rot, \(S\) = Augensumme. Du erfährst: \(S = 10\). Markiere alle Ergebnisse, die dann noch möglich sind.</p>`,
          T`<p>Two dice, \(R\) = red, \(S\) = the sum. You learn that \(S = 10\). Mark all outcomes that are still possible.</p>`),
        cellLabel: 'pair',
        answer: (r, c) => r + c === 10,
        explain: L(T`<p>\((4, 6)\), \((5, 5)\) und \((6, 4)\) – drei gleich wahrscheinliche Ergebnisse.</p>`, T`<p>\((4, 6)\), \((5, 5)\) and \((6, 4)\) – three equally likely outcomes.</p>`)
      },
      {
        type: 'number',
        given: L(T`Zwei faire Würfel: \(R\) = Augenzahl des roten Würfels, \(S\) = Augensumme.`,
          T`Two fair dice: \(R\) = score of the red die, \(S\) = the sum.`),
        body: L(T`<p>Wie groß ist \(E[R \mid S = 10]\), die mittlere Augenzahl des roten Würfels?</p>`, T`<p>What is \(E[R \mid S = 10]\), the mean score of the red die?</p>`),
        widget: (el) => W.diceGrid(el, { mode: 'show', label: 'pair', highlight: (r, c) => r + c === 10 }),
        answer: (4 + 5 + 6) / 3,
        percentHint: false,
        mistakes: [
          { value: 3.5, message: L(T`Das ist \(E[R]\) ohne Information.`, T`That is \(E[R]\) without information.`) },
          { value: 6, message: L('Rot kann bei Summe 10 auch 4 oder 5 zeigen.', 'With a sum of 10, red can also show 4 or 5.') }
        ],
        explain: L(T`<p>\(\tfrac{4 + 5 + 6}{3} = 5\) – genau die Hälfte von 10, wie es die Symmetrie der beiden Würfel erwarten lässt. Die Information „Summe groß“ hebt den Erwartungswert von \(R\) von \(${tex(3.5)}\) auf 5.</p>`,
          T`<p>\(\tfrac{4 + 5 + 6}{3} = 5\) – exactly half of 10, as the symmetry of the two dice suggests. The information “large sum” lifts the expectation of \(R\) from \(${tex(3.5)}\) to 5.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Nach einem Kauf bewegt sich der Mittelkurs im Mittel um +' + IMPACT.up + ' Cent, nach einem Verkauf um −' + Math.abs(IMPACT.down) + ' Cent. ' + pct(IMPACT.buy, 0) + ' der Trades sind Käufe. Welche Kursbewegung erwartest du nach einem zufälligen Trade?</p>',
          '<p>After a buy the mid-price moves by +' + IMPACT.up + ' cents on average, after a sell by −' + Math.abs(IMPACT.down) + ' cents. ' + pct(IMPACT.buy, 0) + ' of trades are buys. What price move do you expect after a random trade?</p>'),
        answer: IMPACT_E,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Käufe sind häufiger – sie zählen stärker.', 'Buys are more common – they count more.') },
          { value: round6(IMPACT.buy * IMPACT.up), message: L('Die Verkäufe fehlen noch.', 'The sells are still missing.') },
          { value: IMPACT.up, message: L('Das ist nur die Bewegung nach einem Kauf.', 'That is only the move after a buy.') }
        ],
        explain: L(T`<p>\(${tex(IMPACT.buy)} \cdot ${IMPACT.up} + ${tex(1 - IMPACT.buy)} \cdot (${IMPACT.down}) = ${tex(IMPACT_E)}\) Cent. Ein Überhang an Käufen schiebt den Kurs im Mittel nach oben.</p>`,
          T`<p>\(${tex(IMPACT.buy)} \cdot ${IMPACT.up} + ${tex(1 - IMPACT.buy)} \cdot (${IMPACT.down}) = ${tex(IMPACT_E)}\) cents. An excess of buys pushes the price up on average.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(X\) = Anzahl Fills in einer Minute, \(Y = 1\), wenn sich der Mittelkurs in der Minute bewegt, sonst \(Y = 0\). Wie groß ist \(E[X \mid Y = 1]\)?</p>`,
          T`<p>\(X\) = number of fills in one minute, \(Y = 1\) if the mid-price moves during the minute, otherwise \(Y = 0\). What is \(E[X \mid Y = 1]\)?</p>`),
        widget: fillsTable({}),
        answer: FILLS_COND,
        answerText: num(FILLS_NUM) + '/' + num(FILLS_PY1) + ' ≈ ' + num(FILLS_COND, 3),
        percentHint: false,
        mistakes: [
          { value: FILLS_NUM, message: L(T`Teile noch durch \(P(Y = 1) = ${tex(FILLS_PY1)}\).`, T`Divide by \(P(Y = 1) = ${tex(FILLS_PY1)}\).`) },
          { value: FILLS_EX, message: L(T`Das ist \(E[X]\) über alle Minuten.`, T`That is \(E[X]\) over all minutes.`) },
          { value: 1, message: L('Das ist der einfache Mittelwert von 0, 1 und 2.', 'That is the simple average of 0, 1 and 2.') }
        ],
        explain: L(T`<p>\(P(Y = 1) = ${tex(FILLS_PY1)}\), also \(E[X \mid Y = 1] = \dfrac{0 \cdot ${tex(FILLS[1][0])} + 1 \cdot ${tex(FILLS[1][1])} + 2 \cdot ${tex(FILLS[1][2])}}{${tex(FILLS_PY1)}} = \dfrac{${tex(FILLS_NUM)}}{${tex(FILLS_PY1)}} \approx ${tex(FILLS_COND, 3)}\). In Minuten mit Kursbewegung gibt es mehr Fills als im Schnitt (\(${tex(FILLS_EX)}\)).</p>`,
          T`<p>\(P(Y = 1) = ${tex(FILLS_PY1)}\), so \(E[X \mid Y = 1] = \dfrac{0 \cdot ${tex(FILLS[1][0])} + 1 \cdot ${tex(FILLS[1][1])} + 2 \cdot ${tex(FILLS[1][2])}}{${tex(FILLS_PY1)}} = \dfrac{${tex(FILLS_NUM)}}{${tex(FILLS_PY1)}} \approx ${tex(FILLS_COND, 3)}\). Minutes with a price move have more fills than average (\(${tex(FILLS_EX)}\)).</p>`)
      }
    ]
  });

  // ---------- Lesson 6 ----------

  const DIE_SD = Math.sqrt(DIE_VAR);
  const SUM2_SD = Math.sqrt(2 * DIE_VAR);
  const CORR_FILLS = { v: 1, cov: 0.5 };
  const NET = { vx: 4, vy: 9 };
  const HOUR = { n: 36, sd: 1.5 };

  SL.registerCardLesson({
    id: 'w7-summen',
    area: AREA,
    level: 7,
    order: 6,
    title: L('Summen von Zufallsvariablen', 'Sums of random variables'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Variante A: Du würfelst einmal und verdoppelst die Augenzahl, also \(2X\). Variante B: Du würfelst zweimal und addierst, also \(X_1 + X_2\). Beide haben den Erwartungswert 7. Welche Variante streut stärker?</p>`,
          T`<p>Variant A: you roll once and double the score, so \(2X\). Variant B: you roll twice and add, so \(X_1 + X_2\). Both have expectation 7. Which variant is more spread out?</p>`),
        options: [
          { value: 'A', label: L('A: einmal würfeln, verdoppeln', 'A: roll once, double'), why: L('Gute Intuition – gleich siehst du, warum.', 'Good intuition – you’ll see why in a moment.') },
          { value: 'B', label: L('B: zweimal würfeln, addieren', 'B: roll twice, add'), why: L('Zwei Würfel klingen nach „mehr Zufall“. Schau dir gleich die Verteilungen an.', 'Two dice sound like “more chance”. Take a look at the distributions next.') },
          { value: 'same', label: L('Beide gleich', 'Both the same'), why: L('Gleicher Erwartungswert heißt nicht gleiche Streuung.', 'The same expectation does not mean the same spread.') }
        ],
        explain: L('Vergleichen wir die beiden Verteilungen.', 'Let’s compare the two distributions.')
      },
      {
        type: 'choice',
        body: L('<p>Orange: Variante A, blau: Variante B. Wie wahrscheinlich ist das Extrem <strong>12</strong> jeweils?</p>',
          '<p>Orange: variant A, blue: variant B. How likely is the extreme value <strong>12</strong> in each?</p>'),
        widget: (el) => sumVsDouble(el, false),
        options: [
          { value: 'right', label: T`A: \(\tfrac16\), B: \(\tfrac{1}{36}\)` },
          { value: 'same36', label: L(T`beide \(\tfrac{1}{36}\)`, T`both \(\tfrac{1}{36}\)`), why: L('Bei A reicht eine einzige 6.', 'In A a single 6 is enough.') },
          { value: 'same6', label: L(T`beide \(\tfrac16\)`, T`both \(\tfrac16\)`), why: L('Bei B müssen beide Würfel eine 6 zeigen.', 'In B both dice must show a 6.') }
        ],
        answer: 'right',
        explain: L('<p>Bei A genügt eine 6. Bei B müssen beide Würfel hoch ausfallen – meist gleicht ein Würfel den anderen teilweise aus. Deshalb ballt sich B in der Mitte und streut weniger.</p>',
          '<p>In A one 6 is enough. In B both dice must come out high – usually one die partly offsets the other. That is why B bunches up in the middle and is less spread out.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Ein Würfel hat \(\operatorname{Var}(X) = \tfrac{35}{12} \approx ${tex(DIE_VAR, 2)}\). Wie groß ist \(\operatorname{Var}(2X)\), die Varianz von Variante A?</p>`,
          T`<p>One die has \(\operatorname{Var}(X) = \tfrac{35}{12} \approx ${tex(DIE_VAR, 2)}\). What is \(\operatorname{Var}(2X)\), the variance of variant A?</p>`),
        answer: 4 * DIE_VAR,
        answerText: '35/3 ≈ ' + num(4 * DIE_VAR, 2),
        percentHint: false,
        hint: L(T`Level 5: \(\operatorname{Var}(aX) = a^2 \operatorname{Var}(X)\).`, T`Level 5: \(\operatorname{Var}(aX) = a^2 \operatorname{Var}(X)\).`),
        mistakes: [
          { value: 2 * DIE_VAR, message: L('Beim Verdoppeln wird jede Abweichung doppelt so groß – ihr Quadrat also viermal so groß.', 'Doubling makes every deviation twice as large – so its square becomes four times as large.') },
          { value: DIE_VAR, message: L('Die Varianz ändert sich beim Verdoppeln.', 'The variance does change when you double.') }
        ],
        explain: L(T`<p>\(2^2 \cdot \tfrac{35}{12} = \tfrac{35}{3} \approx ${tex(4 * DIE_VAR, 2)}\).</p>`, T`<p>\(2^2 \cdot \tfrac{35}{12} = \tfrac{35}{3} \approx ${tex(4 * DIE_VAR, 2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Die Tabelle zeigt Erwartungswert, Varianz und Standardabweichung für einen Würfel und für beide Varianten. Was fällt bei Variante B auf?</p>',
          '<p>The table shows the expectation, variance and standard deviation for one die and for both variants. What do you notice about variant B?</p>'),
        widget: (el) => sumVsDouble(el, true),
        options: [
          { value: 'add', label: T`\(\operatorname{Var}(X_1 + X_2) = \operatorname{Var}(X_1) + \operatorname{Var}(X_2)\)` },
          { value: 'four', label: T`\(\operatorname{Var}(X_1 + X_2) = 4 \operatorname{Var}(X)\)`, why: L(T`Das gilt für Variante A, \(2X\).`, T`That holds for variant A, \(2X\).`) },
          { value: 'sd', label: L(T`Die Standardabweichungen addieren sich: \(\sigma_{X_1 + X_2} = \sigma_{X_1} + \sigma_{X_2}\)`, T`The standard deviations add: \(\sigma_{X_1 + X_2} = \sigma_{X_1} + \sigma_{X_2}\)`),
            why: L(T`\(2 \cdot ${tex(DIE_SD, 2)} = ${tex(2 * DIE_SD, 2)}\), aber B hat nur \(${tex(SUM2_SD, 2)}\).`, T`\(2 \cdot ${tex(DIE_SD, 2)} = ${tex(2 * DIE_SD, 2)}\), but B has only \(${tex(SUM2_SD, 2)}\).`) }
        ],
        answer: 'add',
        explain: L(T`<p>\(\tfrac{35}{12} + \tfrac{35}{12} = \tfrac{35}{6} \approx ${tex(2 * DIE_VAR, 2)}\) – halb so viel wie bei Variante A.</p>`,
          T`<p>\(\tfrac{35}{12} + \tfrac{35}{12} = \tfrac{35}{6} \approx ${tex(2 * DIE_VAR, 2)}\) – half as much as for variant A.</p>`)
      },
      {
        type: 'info',
        title: L('Varianz einer Summe', 'Variance of a sum'),
        body: L(T`<p>Allgemein gilt</p>\[\begin{aligned} \operatorname{Var}(X + Y) &= \operatorname{Var}(X) + \operatorname{Var}(Y) \\ &\quad + 2\operatorname{Cov}(X, Y). \end{aligned}\]<p>Für unabhängige \(X\) und \(Y\) ist die Kovarianz 0: Dann addieren sich die <strong>Varianzen</strong>. Erwartungswerte addieren sich immer (Level 4), Standardabweichungen im Allgemeinen nicht.</p>`,
          T`<p>In general,</p>\[\begin{aligned} \operatorname{Var}(X + Y) &= \operatorname{Var}(X) + \operatorname{Var}(Y) \\ &\quad + 2\operatorname{Cov}(X, Y). \end{aligned}\]<p>For independent \(X\) and \(Y\) the covariance is 0: then the <strong>variances</strong> add. Expectations always add (level 4); standard deviations in general do not.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(X\) und \(Y\) sind unabhängig mit \(\sigma_X = 3\) und \(\sigma_Y = 4\). Wie groß ist die Standardabweichung von \(X + Y\)?</p>`,
          T`<p>\(X\) and \(Y\) are independent with \(\sigma_X = 3\) and \(\sigma_Y = 4\). What is the standard deviation of \(X + Y\)?</p>`),
        answer: Math.sqrt(3 * 3 + 4 * 4),
        percentHint: false,
        mistakes: [
          { value: 7, message: L('Standardabweichungen addieren sich nicht – erst die Varianzen addieren, dann die Wurzel ziehen.', 'Standard deviations do not add – add the variances first, then take the square root.') },
          { value: 25, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist zuerst \(\operatorname{Var}(X + Y)\)?</p>`, T`<p>First, what is \(\operatorname{Var}(X + Y)\)?</p>`),
          options: [25, 7, 49].map((v) => ({ value: v, label: String(v) })),
          answer: 25,
          explain: T`\(3^2 + 4^2 = 9 + 16 = 25\).`
        },
        explain: L(T`<p>\(\sqrt{3^2 + 4^2} = \sqrt{25} = 5\) – wie beim Satz des Pythagoras.</p>`, T`<p>\(\sqrt{3^2 + 4^2} = \sqrt{25} = 5\) – just like Pythagoras’ theorem.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Market Maker bekommt an einem Tag 100 Fills. Jeder ändert sein Inventar unabhängig um +1 oder −1 Lot, je mit Wahrscheinlichkeit ½. Das Inventar am Abend ist die Summe der Fills. Wie groß ist seine Standardabweichung?</p>',
          '<p>A market maker gets 100 fills in a day. Each changes the inventory independently by +1 or −1 lot, each with probability ½. The inventory in the evening is the sum of the fills. What is its standard deviation?</p>'),
        answer: Math.sqrt(100),
        unit: L('Lots', 'lots'),
        percentHint: false,
        mistakes: [
          { value: 100, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') },
          { value: 0, message: L('Das ist der Erwartungswert. Gefragt ist die Streuung.', 'That is the expectation. The question asks for the spread.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist die Varianz eines einzelnen Fills (±1, je mit ½)?</p>', '<p>What is the variance of a single fill (±1, each with ½)?</p>'),
          options: [0, 0.5, 1].map((v) => ({ value: v, label: num(v) })),
          answer: 1,
          explain: L(T`\(E[F] = 0\) und \(F^2 = 1\), also \(\operatorname{Var}(F) = 1 - 0^2 = 1\).`, T`\(E[F] = 0\) and \(F^2 = 1\), so \(\operatorname{Var}(F) = 1 - 0^2 = 1\).`)
        },
        explain: L(T`<p>\(\operatorname{Var} = 100 \cdot 1 = 100\), also \(\sigma = \sqrt{100} = 10\) Lots. Der Erwartungswert ist 0 – trotzdem landet das Inventar am Abend typischerweise grob 10 Lots über oder unter null. Die Standardabweichung misst diesen typischen Abstand.</p>`,
          T`<p>\(\operatorname{Var} = 100 \cdot 1 = 100\), so \(\sigma = \sqrt{100} = 10\) lots. The expectation is 0 – yet the evening inventory typically ends up roughly 10 lots above or below zero. The standard deviation measures this typical distance.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Simuliere viele Tage mit \(n = 25\), \(100\) und \(400\) Fills. Die Tabelle vergleicht die Standardabweichung des Inventars mit \(\sqrt n\); mit den Schaltern wählst du das Histogramm.</p>`,
          T`<p>Simulate many days with \(n = 25\), \(100\) and \(400\) fills. The table compares the standard deviation of the inventory with \(\sqrt n\); the switches choose the histogram.</p>`),
        widget: inventorySim,
        explain: L('Vergleiche die drei Standardabweichungen in der Tabelle.', 'Compare the three standard deviations in the table.')
      },
      {
        type: 'choice',
        given: L('Jeder Fill ändert das Inventar unabhängig um +1 oder −1 Lot, je mit Wahrscheinlichkeit ½; das Inventar am Abend ist die Summe der Fills.',
          'Each fill changes the inventory independently by +1 or −1 lot, each with probability ½; the inventory in the evening is the sum of the fills.'),
        body: L('<p>Von 100 auf 400 Fills – viermal so viele. Was passiert mit der Standardabweichung des Inventars?</p>',
          '<p>From 100 to 400 fills – four times as many. What happens to the standard deviation of the inventory?</p>'),
        options: [
          { value: 'double', label: L('Sie verdoppelt sich', 'It doubles') },
          { value: 'four', label: L('Sie vervierfacht sich', 'It quadruples'), why: L('Das passiert mit der Varianz. Die Standardabweichung ist ihre Wurzel.', 'That happens to the variance. The standard deviation is its square root.') },
          { value: 'same', label: L('Sie bleibt gleich', 'It stays the same'), why: L('Mehr Fills heißt mehr Zufall: In der Simulation wird das Histogramm breiter.', 'More fills means more chance: in the simulation the histogram gets wider.') }
        ],
        answer: 'double',
        explain: L(T`<p>\(\operatorname{Var} = n\), also \(\sigma = \sqrt n\): \(\sqrt{400} = 20 = 2 \cdot 10\). Die Streuung einer Summe wächst nur mit der Wurzel der Anzahl – die <strong>\(\sqrt n\)-Regel</strong>. Sie begegnet dir in Level 8 und bei der Brownschen Bewegung wieder.</p>`,
          T`<p>\(\operatorname{Var} = n\), so \(\sigma = \sqrt n\): \(\sqrt{400} = 20 = 2 \cdot 10\). The spread of a sum grows only with the square root of the number of terms – the <strong>\(\sqrt n\) rule</strong>. You will meet it again in level 8 and with Brownian motion.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>An hektischen Tagen kommen Fills oft in Serien gleicher Richtung. Für zwei aufeinanderfolgende Fills gelte \(\operatorname{Var}(F_1) = \operatorname{Var}(F_2) = 1\) und \(\operatorname{Cov}(F_1, F_2) = ${tex(CORR_FILLS.cov)}\). Wie groß ist \(\operatorname{Var}(F_1 + F_2)\)?</p>`,
          T`<p>On busy days fills often come in runs of the same direction. For two consecutive fills, let \(\operatorname{Var}(F_1) = \operatorname{Var}(F_2) = 1\) and \(\operatorname{Cov}(F_1, F_2) = ${tex(CORR_FILLS.cov)}\). What is \(\operatorname{Var}(F_1 + F_2)\)?</p>`),
        answer: 2 * CORR_FILLS.v + 2 * CORR_FILLS.cov,
        percentHint: false,
        mistakes: [
          { value: 2 * CORR_FILLS.v, message: L('So wäre es ohne Kovarianz. Die Fills sind hier aber positiv korreliert.', 'That would be the case without covariance. But here the fills are positively correlated.') },
          { value: 2 * CORR_FILLS.v + CORR_FILLS.cov, message: L(T`Die Kovarianz zählt doppelt: \(+\,2\operatorname{Cov}(F_1, F_2)\).`, T`The covariance counts twice: \(+\,2\operatorname{Cov}(F_1, F_2)\).`) }
        ],
        explain: L(T`<p>\(1 + 1 + 2 \cdot ${tex(CORR_FILLS.cov)} = ${tex(2 * CORR_FILLS.v + 2 * CORR_FILLS.cov)}\) statt 2. Positive Korrelation macht das Inventar riskanter, als die \(\sqrt n\)-Regel verspricht.</p>`,
          T`<p>\(1 + 1 + 2 \cdot ${tex(CORR_FILLS.cov)} = ${tex(2 * CORR_FILLS.v + 2 * CORR_FILLS.cov)}\) instead of 2. Positive correlation makes the inventory riskier than the \(\sqrt n\) rule promises.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Nettoposition ist \(X - Y\): gekaufte minus verkaufte Lots. \(X\) und \(Y\) sind unabhängig mit \(\operatorname{Var}(X) = ${NET.vx}\) und \(\operatorname{Var}(Y) = ${NET.vy}\). Wie groß ist \(\operatorname{Var}(X - Y)\)?</p>`,
          T`<p>The net position is \(X - Y\): lots bought minus lots sold. \(X\) and \(Y\) are independent with \(\operatorname{Var}(X) = ${NET.vx}\) and \(\operatorname{Var}(Y) = ${NET.vy}\). What is \(\operatorname{Var}(X - Y)\)?</p>`),
        answer: NET.vx + NET.vy,
        percentHint: false,
        mistakes: [
          { value: NET.vx - NET.vy, message: L(T`Eine Varianz ist nie negativ. \(\operatorname{Var}(-Y) = (-1)^2 \operatorname{Var}(Y) = \operatorname{Var}(Y)\) – auch bei einer Differenz addieren sich die Varianzen.`, T`A variance is never negative. \(\operatorname{Var}(-Y) = (-1)^2 \operatorname{Var}(Y) = \operatorname{Var}(Y)\) – the variances add for a difference too.`) },
          { value: NET.vy - NET.vx, message: L(T`\(\operatorname{Var}(-Y) = \operatorname{Var}(Y)\): Auch bei einer Differenz addieren sich die Varianzen.`, T`\(\operatorname{Var}(-Y) = \operatorname{Var}(Y)\): the variances add for a difference too.`) }
        ],
        explain: L(T`<p>\(\operatorname{Var}(X - Y) = \operatorname{Var}(X) + (-1)^2 \operatorname{Var}(Y) = ${NET.vx} + ${NET.vy} = ${NET.vx + NET.vy}\). Abziehen hebt Zufall nicht auf – es kommt Zufall dazu.</p>`,
          T`<p>\(\operatorname{Var}(X - Y) = \operatorname{Var}(X) + (-1)^2 \operatorname{Var}(Y) = ${NET.vx} + ${NET.vy} = ${NET.vx + NET.vy}\). Subtracting does not cancel randomness – it adds more.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>In einer Stunde kommen ${HOUR.n} unabhängige Fills, jeder mit Erwartungswert 0 und Standardabweichung \(${tex(HOUR.sd)}\) Lots. Wie groß ist die Standardabweichung des Inventars nach dieser Stunde?</p>`,
          T`<p>In one hour ${HOUR.n} independent fills arrive, each with expectation 0 and standard deviation \(${tex(HOUR.sd)}\) lots. What is the standard deviation of the inventory after that hour?</p>`),
        answer: HOUR.sd * Math.sqrt(HOUR.n),
        unit: L('Lots', 'lots'),
        percentHint: false,
        mistakes: [
          { value: HOUR.n * HOUR.sd, message: L('Das addiert Standardabweichungen. Addiere die Varianzen.', 'That adds standard deviations. Add the variances.') },
          { value: HOUR.n * HOUR.sd * HOUR.sd, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') }
        ],
        explain: L(T`<p>\(\operatorname{Var} = ${HOUR.n} \cdot ${tex(HOUR.sd)}^2 = ${tex(HOUR.n * HOUR.sd * HOUR.sd)}\), also \(\sigma = \sqrt{${tex(HOUR.n * HOUR.sd * HOUR.sd)}} = ${tex(HOUR.sd * Math.sqrt(HOUR.n))}\) – oder kurz: \(${tex(HOUR.sd)} \cdot \sqrt{${HOUR.n}}\).</p>`,
          T`<p>\(\operatorname{Var} = ${HOUR.n} \cdot ${tex(HOUR.sd)}^2 = ${tex(HOUR.n * HOUR.sd * HOUR.sd)}\), so \(\sigma = \sqrt{${tex(HOUR.n * HOUR.sd * HOUR.sd)}} = ${tex(HOUR.sd * Math.sqrt(HOUR.n))}\) – or in short: \(${tex(HOUR.sd)} \cdot \sqrt{${HOUR.n}}\).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Random joint distribution: every cell a multiple of 0.05, at least 0.05, all cells summing to 1.
  // Drawn again if all rows agree: then Y would be uniform and independent of X.
  function randomJoint(rng, rows, cols) {
    const n = rows * cols;
    let data;
    do {
      const units = new Array(n).fill(1);
      for (let k = n; k < 20; k += 1) units[rng.int(0, n - 1)] += 1;
      data = [];
      for (let i = 0; i < rows; i += 1) data.push(units.slice(i * cols, (i + 1) * cols).map((u) => u / 20));
    } while (data.every((row) => row.join() === data[0].join()));
    return data;
  }
  // The given value would be accepted as the answer.
  const repeats = (answer, given) => given.some((x) => SL.ui.isCorrect(x, { answer }));

  const ROWS01 = yLabels([0, 1]);
  const COLS012 = xLabels([0, 1, 2]);
  const plus = (terms) => terms.join(' + ');
  // "=" when the three-decimal result is exact, "≈" otherwise.
  const approx = (v) => (Math.abs(v - Math.round(v * 1000) / 1000) < 1e-9 ? '=' : T`\approx`);

  // Difficulty 1: a covered cell from the total 1.
  function missingCellTask(rng) {
    const data = randomJoint(rng, 2, 3);
    const i = rng.int(0, 1);
    const j = rng.int(0, 2);
    const ans = data[i][j];
    const rest = round6(1 - ans);
    return {
      prompt: L('<p>Gemeinsame Verteilung von X und Y, eine Zelle ist verdeckt:</p>', '<p>Joint distribution of X and Y with one cell covered:</p>') +
        jointHtml(ROWS01, COLS012, data, { hide: (a, b) => a === i && b === j }) +
        L('<p>Welcher Wert gehört in die Zelle „?“?</p>', '<p>Which value belongs in the cell “?”?</p>'),
      answer: ans,
      hints: [L('Alle Zellen einer gemeinsamen Verteilung ergeben zusammen 1.', 'All cells of a joint distribution add up to 1.')],
      solution: L(T`Die sichtbaren Zellen ergeben \(${tex(rest)}\), also fehlt \(1 - ${tex(rest)} = ${tex(ans)}\).`,
        T`The visible cells add up to \(${tex(rest)}\), so \(1 - ${tex(rest)} = ${tex(ans)}\) is missing.`),
      mistakes: distinct(ans, [{ value: rest, message: L('Das ist die Summe der sichtbaren Zellen. Die verdeckte Zelle ergänzt sie zu 1.', 'That is the sum of the visible cells. The covered cell tops it up to 1.') }])
    };
  }

  // Difficulty 1: a marginal probability as a row or column sum.
  function marginalTask(rng) {
    const data = randomJoint(rng, 2, 3);
    const table = jointHtml(ROWS01, COLS012, data);
    if (rng.bernoulli(0.5)) {
      const j = rng.int(0, 2);
      const ans = round6(data[0][j] + data[1][j]);
      return {
        prompt: L('<p>Gemeinsame Verteilung von X und Y:</p>', '<p>Joint distribution of X and Y:</p>') + table + T`<p>${L('Wie groß ist', 'What is')} \(P(X = ${j})\)?</p>`,
        answer: ans,
        hints: [L(T`Zu \(\{X = ${j}\}\) gehört die ganze Spalte – egal, welchen Wert Y hat.`, T`The whole column belongs to \(\{X = ${j}\}\) – whatever value Y takes.`)],
        solution: L(T`Spaltensumme: \(${tex(data[0][j])} + ${tex(data[1][j])} = ${tex(ans)}\).`, T`Column sum: \(${tex(data[0][j])} + ${tex(data[1][j])} = ${tex(ans)}\).`),
        mistakes: distinct(ans, [
          { value: data[0][j], message: L('Das ist nur die Zelle Y = 0. Addiere die ganze Spalte.', 'That is only the cell Y = 0. Add up the whole column.') },
          { value: data[1][j], message: L('Das ist nur die Zelle Y = 1. Addiere die ganze Spalte.', 'That is only the cell Y = 1. Add up the whole column.') }
        ])
      };
    }
    const i = rng.int(0, 1);
    const ans = round6(sum(data[i]));
    return {
      prompt: L('<p>Gemeinsame Verteilung von X und Y:</p>', '<p>Joint distribution of X and Y:</p>') + table + T`<p>${L('Wie groß ist', 'What is')} \(P(Y = ${i})\)?</p>`,
      answer: ans,
      hints: [L(T`Zu \(\{Y = ${i}\}\) gehört die ganze Zeile.`, T`The whole row belongs to \(\{Y = ${i}\}\).`)],
      solution: L(T`Zeilensumme: \(${plus(data[i].map((v) => tex(v)))} = ${tex(ans)}\).`, T`Row sum: \(${plus(data[i].map((v) => tex(v)))} = ${tex(ans)}\).`),
      mistakes: distinct(ans, [{ value: data[i][0], message: L('Das ist nur eine Zelle. Addiere die ganze Zeile.', 'That is only one cell. Add up the whole row.') }])
    };
  }

  // Difficulty 1: one cell of an independent pair from its margins.
  function independentCellTask(rng) {
    let px, q, a, b, py, ans;
    do { // drawn again when the cell happens to repeat a given probability (0.5 · 0.4 = 0.2)
      px = rng.pick([[0.2, 0.5, 0.3], [0.1, 0.6, 0.3], [0.3, 0.3, 0.4], [0.5, 0.3, 0.2], [0.4, 0.4, 0.2]]);
      q = rng.pick([0.2, 0.3, 0.4, 0.6, 0.7, 0.8]);
      a = rng.int(0, 2);
      b = rng.int(0, 1);
      py = b ? q : round6(1 - q);
      ans = round6(px[a] * py);
    } while (repeats(ans, px.concat([q])));
    const given = T`\(P(X = 0) = ${tex(px[0])}\), \(P(X = 1) = ${tex(px[1])}\), \(P(X = 2) = ${tex(px[2])}\)`;
    return {
      prompt: L(T`<p>\(X\) und \(Y\) sind unabhängig. Es gilt ${given} und \(P(Y = 1) = ${tex(q)}\). Wie groß ist \(P(X = ${a},\, Y = ${b})\)?</p>`,
        T`<p>\(X\) and \(Y\) are independent, with ${given} and \(P(Y = 1) = ${tex(q)}\). What is \(P(X = ${a},\, Y = ${b})\)?</p>`),
      answer: ans,
      hints: [L(T`Produktregel: \(P(X = x,\, Y = y) = P(X = x) \cdot P(Y = y)\).`, T`Product rule: \(P(X = x,\, Y = y) = P(X = x) \cdot P(Y = y)\).`)]
        .concat(b ? [] : [L(T`\(P(Y = 0) = 1 - P(Y = 1)\).`, T`\(P(Y = 0) = 1 - P(Y = 1)\).`)]),
      solution: (b ? '' : T`\(P(Y = 0) = 1 - ${tex(q)} = ${tex(py)}\). `) + T`\(P(X = ${a},\, Y = ${b}) = ${tex(px[a])} \cdot ${tex(py)} = ${tex(ans)}\).`,
      mistakes: distinct(ans, [
        { value: round6(px[a] + py), message: L('Bei unabhängigen Zufallsvariablen wird multipliziert, nicht addiert.', 'For independent random variables you multiply, not add.') },
        b ? null : { value: round6(px[a] * q), message: L(T`Du hast \(P(Y = 1)\) verwendet – gefragt ist \(Y = 0\).`, T`You used \(P(Y = 1)\) – the question asks for \(Y = 0\).`) }
      ])
    };
  }

  // Difficulty 1: expectations and variances of a sum or a difference.
  function sumRulesTask(rng) {
    const kind = rng.pick(['mean', 'var', 'diff']);
    const ex = rng.int(1, 8);
    const ey = rng.int(-4, 6);
    const vx = rng.int(1, 9);
    const vy = rng.int(1, 9);
    if (kind === 'mean') {
      const ans = ex + ey;
      return {
        prompt: L(T`<p>Es gilt \(E[X] = ${ex}\) und \(E[Y] = ${ey}\). \(X\) und \(Y\) müssen nicht unabhängig sein. Wie groß ist \(E[X + Y]\)?</p>`,
          T`<p>We have \(E[X] = ${ex}\) and \(E[Y] = ${ey}\). \(X\) and \(Y\) need not be independent. What is \(E[X + Y]\)?</p>`),
        answer: ans,
        percentHint: false,
        hints: [L('Erwartungswerte addieren sich immer – auch ohne Unabhängigkeit.', 'Expectations always add – even without independence.')],
        solution: T`\(E[X + Y] = E[X] + E[Y] = ${ex} + ${texP(ey)} = ${ans}\).`,
        mistakes: []
      };
    }
    const diff = kind === 'diff';
    const ans = vx + vy;
    const op = diff ? '-' : '+';
    return {
      prompt: L(T`<p>\(X\) und \(Y\) sind unabhängig mit \(\operatorname{Var}(X) = ${vx}\) und \(\operatorname{Var}(Y) = ${vy}\). Wie groß ist \(\operatorname{Var}(X ${op} Y)\)?</p>`,
        T`<p>\(X\) and \(Y\) are independent with \(\operatorname{Var}(X) = ${vx}\) and \(\operatorname{Var}(Y) = ${vy}\). What is \(\operatorname{Var}(X ${op} Y)\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [diff
        ? L(T`\(\operatorname{Var}(-Y) = (-1)^2 \operatorname{Var}(Y) = \operatorname{Var}(Y)\).`, T`\(\operatorname{Var}(-Y) = (-1)^2 \operatorname{Var}(Y) = \operatorname{Var}(Y)\).`)
        : L('Für unabhängige Zufallsvariablen addieren sich die Varianzen.', 'For independent random variables the variances add.')],
      solution: diff
        ? T`\(\operatorname{Var}(X - Y) = \operatorname{Var}(X) + (-1)^2 \operatorname{Var}(Y) = ${vx} + ${vy} = ${ans}\).`
        : T`\(\operatorname{Var}(X + Y) = ${vx} + ${vy} = ${ans}\).`,
      mistakes: distinct(ans, diff
        ? [{ value: vx - vy, message: L('Auch bei einer Differenz addieren sich die Varianzen: Var(−Y) = Var(Y).', 'The variances add for a difference too: Var(−Y) = Var(Y).') }]
        : [{ value: round6(Math.sqrt(ans)), message: L('Das ist die Standardabweichung. Gefragt ist die Varianz.', 'That is the standard deviation. The question asks for the variance.') }])
    };
  }

  // Difficulty 2: a conditional expectation from a table.
  function condExpTask(rng) {
    const data = randomJoint(rng, 2, 3);
    const xs = rng.pick([[0, 1, 2], [1, 2, 3]]);
    const i = rng.int(0, 1);
    const row = data[i];
    const pY = round6(sum(row));
    const top = round6(sum(row.map((p, j) => xs[j] * p)));
    const ans = top / pY;
    const ex = round6(sum(colSums(data).map((p, j) => xs[j] * p)));
    const terms = plus(row.map((p, j) => xs[j] + T` \cdot ` + tex(p)));
    return {
      prompt: L('<p>Gemeinsame Verteilung von X und Y:</p>', '<p>Joint distribution of X and Y:</p>') + jointHtml(ROWS01, xLabels(xs), data) +
        T`<p>${L('Wie groß ist', 'What is')} \(E[X \mid Y = ${i}]\)?</p>`,
      answer: ans,
      percentHint: false,
      hints: [
        L(T`Nimm nur die Zeile \(Y = ${i}\) und teile sie durch ihre Summe: Das ist die bedingte Verteilung von \(X\).`, T`Take only the row \(Y = ${i}\) and divide it by its sum: that is the conditional distribution of \(X\).`),
        L('Dann wie gewohnt mitteln: jeder Wert mal seine bedingte Wahrscheinlichkeit.', 'Then average as usual: each value times its conditional probability.')
      ],
      solution: T`\(P(Y = ${i}) = ${tex(pY)}\), \(E[X \mid Y = ${i}] = \dfrac{${terms}}{${tex(pY)}} = \dfrac{${tex(top)}}{${tex(pY)}} ${approx(ans)} ${tex(ans, 3)}\).`,
      mistakes: distinct(ans, [
        { value: top, message: L(T`Du hast nicht durch \(P(Y = ${i})\) geteilt.`, T`You did not divide by \(P(Y = ${i})\).`) },
        { value: ex, message: L(T`Das ist \(E[X]\) ohne Bedingung.`, T`That is \(E[X]\) without the condition.`) }
      ])
    };
  }

  // Difficulty 2: the covariance of two indicators.
  function covTask(rng) {
    let data;
    let ex;
    let ey;
    let cov;
    do {
      data = randomJoint(rng, 2, 2);
      ex = round6(data[0][1] + data[1][1]);
      ey = round6(data[1][0] + data[1][1]);
      cov = round6(data[1][1] - ex * ey);
    } while (Math.abs(cov) < 0.01);
    const exy = data[1][1];
    const ctx = rng.pick([
      L('<p>X = 1, wenn der Bid in einer Minute gefüllt wird, Y = 1, wenn der Ask gefüllt wird (sonst jeweils 0):</p>', '<p>X = 1 if the bid is filled within a minute, Y = 1 if the ask is filled (otherwise 0 in each case):</p>'),
      L('<p>X = 1, wenn eine Order ein Kauf ist, Y = 1, wenn der Kurs danach steigt (sonst jeweils 0):</p>', '<p>X = 1 if an order is a buy, Y = 1 if the price rises afterwards (otherwise 0 in each case):</p>')
    ]);
    return {
      prompt: ctx + jointHtml(ROWS01, xLabels([0, 1]), data) + T`<p>${L('Wie groß ist', 'What is')} \(\operatorname{Cov}(X, Y)\)?</p>`,
      answer: cov,
      percentHint: false,
      hints: [
        T`\(\operatorname{Cov}(X, Y) = E[XY] - E[X] \cdot E[Y]\).`,
        L(T`\(XY = 1\) nur in der Zelle \(X = 1,\, Y = 1\); \(E[X] = P(X = 1)\).`, T`\(XY = 1\) only in the cell \(X = 1,\, Y = 1\); \(E[X] = P(X = 1)\).`)
      ],
      solution: T`\(E[X] = ${tex(ex)}\), \(E[Y] = ${tex(ey)}\), \(E[XY] = ${tex(exy)}\). \(\operatorname{Cov}(X, Y) = ${tex(exy)} - ${tex(ex)} \cdot ${tex(ey)} = ${tex(cov, 4)}\).`,
      mistakes: distinct(cov, [
        { value: exy, message: L(T`Das ist erst \(E[XY]\).`, T`That is only \(E[XY]\).`) },
        { value: round6(ex * ey), message: L(T`Das ist \(E[X] \cdot E[Y]\).`, T`That is \(E[X] \cdot E[Y]\).`) },
        { value: -cov, message: L('Prüfe das Vorzeichen.', 'Check the sign.') }
      ])
    };
  }

  // Difficulty 2: the standard deviation of a sum of independent terms.
  function sdSumTask(rng) {
    if (rng.bernoulli(0.5)) {
      const [a, b, c] = rng.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20]]);
      return {
        prompt: L(T`<p>Die Tagesgewinne zweier unabhängiger Handelsstrategien haben die Standardabweichungen ${a} € und ${b} €. Wie groß ist die Standardabweichung ihres gemeinsamen Gewinns?</p>`,
          T`<p>The daily profits of two independent trading strategies have standard deviations of €${a} and €${b}. What is the standard deviation of their combined profit?</p>`),
        answer: c,
        unit: '€',
        percentHint: false,
        hints: [L('Bei Unabhängigkeit addieren sich die Varianzen, nicht die Standardabweichungen.', 'Under independence the variances add, not the standard deviations.')],
        solution: T`\(\sqrt{${a}^2 + ${b}^2} = \sqrt{${a * a + b * b}} = ${c}\).`,
        mistakes: distinct(c, [
          { value: a + b, message: L('Standardabweichungen addieren sich nicht – erst die Varianzen addieren.', 'Standard deviations do not add – add the variances first.') },
          { value: a * a + b * b, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') }
        ])
      };
    }
    const n = rng.pick([16, 25, 36, 49, 64, 100, 144, 400]);
    const q = rng.pick([1, 2, 5]);
    const ans = q * Math.sqrt(n);
    return {
      prompt: L('<p>Ein Market Maker bekommt ' + n + ' unabhängige Fills. Jeder ändert das Inventar um +' + q + ' oder −' + q + (q === 1 ? ' Lot' : ' Lots') + ', je mit Wahrscheinlichkeit ½. Wie groß ist die Standardabweichung des Inventars danach?</p>',
        '<p>A market maker gets ' + n + ' independent fills. Each changes the inventory by +' + q + ' or −' + q + (q === 1 ? ' lot' : ' lots') + ', each with probability ½. What is the standard deviation of the inventory afterwards?</p>'),
      answer: ans,
      unit: L('Lots', 'lots'),
      percentHint: false,
      hints: [
        L(T`Ein Fill hat Erwartungswert 0 und Varianz \(${q}^2 = ${q * q}\).`, T`One fill has expectation 0 and variance \(${q}^2 = ${q * q}\).`),
        L('Varianzen addieren, dann die Wurzel ziehen.', 'Add the variances, then take the square root.')
      ],
      solution: T`\(\operatorname{Var} = ${n} \cdot ${q * q} = ${n * q * q}\), \(\sigma = \sqrt{${n * q * q}} = ${q} \cdot \sqrt{${n}} = ${tex(ans)}\).`,
      mistakes: distinct(ans, [
        { value: n * q, message: L('Das addiert Standardabweichungen. Addiere die Varianzen.', 'That adds standard deviations. Add the variances.') },
        { value: n * q * q, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') }
      ])
    };
  }

  // Difficulty 2: is a table independent? (Sometimes only the middle column fits.)
  function independenceCheckTask(rng) {
    const r0 = rng.pick([0.4, 0.6]); // with 0.5 both rows of an independent table would be equal, the answer visible at a glance
    const c = rng.pick([[0.5, 0.3, 0.2], [0.4, 0.4, 0.2], [0.3, 0.4, 0.3], [0.2, 0.5, 0.3]]);
    const indep = rng.bernoulli(0.5);
    const d = 0.05;
    const data = [c.map((v) => round6(r0 * v)), c.map((v) => round6((1 - r0) * v))];
    if (!indep) {
      data[0][0] = round6(data[0][0] + d);
      data[1][0] = round6(data[1][0] - d);
      data[0][2] = round6(data[0][2] - d);
      data[1][2] = round6(data[1][2] + d);
    }
    const prod = round6(r0 * c[0]);
    const check = T`\(P(X = 0) \cdot P(Y = 0) = ${tex(c[0])} \cdot ${tex(r0)} = ${tex(prod)}\)`;
    return {
      type: 'choice',
      prompt: L('<p>Gemeinsame Verteilung von X und Y:</p>', '<p>Joint distribution of X and Y:</p>') + jointHtml(ROWS01, COLS012, data) +
        L('<p>Sind X und Y unabhängig?</p>', '<p>Are X and Y independent?</p>'),
      options: [
        indep ? { value: 'yes', label: L('Ja, unabhängig', 'Yes, independent') }
          : { value: 'yes', label: L('Ja, unabhängig', 'Yes, independent'), why: L(T`Prüfe die Zelle \(X = 0,\, Y = 0\): Sie ist \(${tex(data[0][0])}\), das Produkt der Ränder aber \(${tex(prod)}\).`, T`Check the cell \(X = 0,\, Y = 0\): it is \(${tex(data[0][0])}\), but the product of the margins is \(${tex(prod)}\).`) },
        indep ? { value: 'no', label: L('Nein, abhängig', 'No, dependent'), why: L('Rechne nach: Jede Zelle ist das Produkt ihrer Zeilen- und Spaltensumme.', 'Check it: every cell is the product of its row and column sums.') }
          : { value: 'no', label: L('Nein, abhängig', 'No, dependent') },
        { value: 'unknown', label: L('Das lässt sich aus der Tabelle nicht entscheiden', 'This cannot be decided from the table'), why: L('Die Tabelle reicht: Bilde die Ränder und prüfe die Produktregel in jeder Zelle.', 'The table is enough: form the margins and check the product rule in every cell.') }
      ],
      answer: indep ? 'yes' : 'no',
      hints: [
        L('Bilde zuerst die Zeilen- und Spaltensummen.', 'First form the row and column sums.'),
        L('Unabhängig heißt: In jeder Zelle steht das Produkt ihrer beiden Ränder.', 'Independent means: every cell holds the product of its two margins.')
      ],
      solution: L(T`Ränder: \(P(Y = 0) = ${tex(r0)}\); \(P(X = 0), P(X = 1), P(X = 2) = ${tex(c[0])}, ${tex(c[1])}, ${tex(c[2])}\). `,
        T`Margins: \(P(Y = 0) = ${tex(r0)}\); \(P(X = 0), P(X = 1), P(X = 2) = ${tex(c[0])}, ${tex(c[1])}, ${tex(c[2])}\). `) +
        (indep
          ? L('Jede Zelle ist das Produkt ihrer Ränder, zum Beispiel ', 'Every cell is the product of its margins, for example ') + check + L(' – unabhängig.', ' – independent.')
          : L(T`Die Zelle \(X = 0,\, Y = 0\) ist \(${tex(data[0][0])}\), aber `, T`The cell \(X = 0,\, Y = 0\) is \(${tex(data[0][0])}\), but `) + check +
            L(' – abhängig. Die mittlere Spalte passt zwar, aber eine passende Spalte reicht nicht.', ' – dependent. The middle column does fit, but one matching column is not enough.'))
    };
  }

  // Difficulty 3: the law of total expectation, forwards (price impact) or backwards (busy share).
  function totalExpTask(rng) {
    if (rng.bernoulli(0.5)) {
      let p;
      let a;
      let b;
      let ans;
      do {
        p = rng.pick([0.55, 0.6, 0.65, 0.7]);
        a = rng.pick([1, 2, 3]);
        b = rng.pick([1, 2, 3, 4]);
        ans = round6(p * a - (1 - p) * b);
      } while (Math.abs(ans) < 0.1 || repeats(ans, [p])); // +3/−3 with 60% buys would give 0.6 again
      return {
        prompt: L('<p>Nach einem Kauf bewegt sich der Mittelkurs im Mittel um +' + a + ' Cent, nach einem Verkauf um −' + b + ' Cent. ' + pct(p, 0) + ' der Trades sind Käufe. Welche Kursbewegung erwartest du nach einem zufälligen Trade?</p>',
          '<p>After a buy the mid-price moves by +' + a + (a === 1 ? ' cent' : ' cents') + ' on average, after a sell by −' + b + (b === 1 ? ' cent' : ' cents') + '. ' + pct(p, 0) + ' of trades are buys. What price move do you expect after a random trade?</p>'),
        answer: ans,
        unit: L('Cent', 'cents'),
        percentHint: false,
        hints: [L('Satz vom totalen Erwartungswert: bedingte Mittelwerte, gewichtet mit den Wahrscheinlichkeiten der Fälle.', 'Law of total expectation: conditional means, weighted with the probabilities of the cases.')],
        solution: T`\(${tex(p)} \cdot ${a} + ${tex(1 - p)} \cdot (-${b}) = ${tex(ans)}\)` + L(' Cent.', Math.abs(ans) === 1 ? ' cent.' : ' cents.'),
        mistakes: distinct(ans, [
          { value: round6((a - b) / 2), message: L('Der einfache Mittelwert übersieht, dass Käufe häufiger sind.', 'The simple average ignores that buys are more common.') },
          { value: round6(p * a + (1 - p) * b), message: L('Nach einem Verkauf fällt der Kurs: Das Gewicht gehört zu −' + b + ', nicht zu +' + b + '.', 'After a sell the price falls: the weight goes with −' + b + ', not +' + b + '.') }
        ])
      };
    }
    const m1 = rng.pick([2, 3, 4, 5]);
    const m2 = rng.pick([8, 10, 12, 15]);
    const p = rng.pick([0.1, 0.2, 0.25, 0.3, 0.4]);
    const e = round6((1 - p) * m1 + p * m2);
    const eq = T`\((1 - x) \cdot ${m1} + x \cdot ${m2} = ${tex(e)}\)`;
    return {
      prompt: L('<p>In ruhigen Handelsminuten gibt es im Mittel ' + m1 + ' Trades, in hektischen ' + m2 + '. Über alle Minuten sind es im Mittel ' + num(e) + ' Trades pro Minute. Welcher Anteil der Minuten ist hektisch?</p>',
        '<p>Calm trading minutes have ' + m1 + ' trades on average, busy ones ' + m2 + '. Over all minutes there are ' + num(e) + ' trades per minute on average. What share of the minutes is busy?</p>'),
      answer: p,
      hints: [
        L('Nenne den gesuchten Anteil x und schreibe den Satz vom totalen Erwartungswert als Gleichung.', 'Call the unknown share x and write the law of total expectation as an equation.'),
        eq
      ],
      solution: L('Aus ', 'From ') + eq + L(' folgt ', ' it follows that ') + T`\(x = \dfrac{${tex(e)} - ${m1}}{${m2} - ${m1}} = ${tex(p)}\).`,
      mistakes: distinct(p, [
        { value: round6(1 - p), message: L('Das ist der Anteil der ruhigen Minuten.', 'That is the share of calm minutes.') },
        { value: round6(e / m2), message: L('Auch die ruhigen Minuten tragen zum Mittel bei – stelle die Gleichung mit beiden Fällen auf.', 'The calm minutes contribute to the mean as well – set up the equation with both cases.') }
      ])
    };
  }

  // Difficulty 3: the standard deviation of a sum of two correlated positions.
  function correlatedSumTask(rng) {
    const sx = rng.pick([2, 3, 4, 5]);
    const sy = rng.pick([2, 3, 4, 6]);
    const rho = rng.pick([-0.5, -0.25, 0.25, 0.5, 0.75]);
    const cov = round6(rho * sx * sy);
    const v = round6(sx * sx + sy * sy + 2 * cov);
    const ans = Math.sqrt(v);
    return {
      prompt: L(T`<p>Ein Market Maker hält zwei Positionen. Ihre Tagesgewinne (in Tausend Euro) haben die Standardabweichungen \(${sx}\) und \(${sy}\) und die Korrelation \(\rho = ${tex(rho)}\). Wie groß ist die Standardabweichung des Gesamtgewinns?</p>`,
        T`<p>A market maker holds two positions. Their daily profits (in thousands of euros) have standard deviations \(${sx}\) and \(${sy}\) and correlation \(\rho = ${tex(rho)}\). What is the standard deviation of the total profit?</p>`),
      answer: ans,
      percentHint: false,
      hints: [
        T`\(\operatorname{Cov}(X, Y) = \rho\, \sigma_X \sigma_Y\).`,
        T`\(\operatorname{Var}(X + Y) = \sigma_X^2 + \sigma_Y^2 + 2 \operatorname{Cov}(X, Y)\).`
      ],
      solution: T`\(\operatorname{Cov} = ${tex(rho)} \cdot ${sx} \cdot ${sy} = ${tex(cov)}\); \(\operatorname{Var}(X + Y) = ${sx * sx} + ${sy * sy} + 2 \cdot ${texP(cov)} = ${tex(v)}\); \(\sigma = \sqrt{${tex(v)}} ${approx(ans)} ${tex(ans, 3)}\).`,
      mistakes: distinct(ans, [
        { value: Math.sqrt(sx * sx + sy * sy), message: L('Die Korrelation fehlt: Es kommt noch 2 Cov(X, Y) dazu.', 'The correlation is missing: 2 Cov(X, Y) still has to be added.') },
        { value: sx + sy, message: L('Standardabweichungen addieren sich nur bei ρ = 1.', 'Standard deviations add only when ρ = 1.') },
        { value: v, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') }
      ])
    };
  }

  // Difficulty 3: inventory as a sum of skewed fills – its expectation or its standard deviation.
  function inventoryTask(rng) {
    const n = rng.pick([25, 100, 400]);
    const q = rng.pick([1, 2, 5]);
    const lots = q === 1 ? L('Lot', 'lot') : L('Lots', 'lots');
    const mean = rng.bernoulli(0.5);
    const p = mean ? rng.pick([0.55, 0.6, 0.7]) : rng.pick([0.5, 0.7, 0.8]);
    const ef = round6(q * (2 * p - 1));
    const varF = round6(q * q - ef * ef);
    const setup = L('<p>Ein Market Maker bekommt ' + n + ' unabhängige Fills. Jeder erhöht sein Inventar mit Wahrscheinlichkeit ' + num(p) + ' um ' + q + ' ' + lots + ' und senkt es sonst um ' + q + ' ' + lots + '. Er startet bei 0. ',
      '<p>A market maker gets ' + n + ' independent fills. Each raises the inventory by ' + q + ' ' + lots + ' with probability ' + num(p) + ' and otherwise lowers it by ' + q + ' ' + lots + '. It starts at 0. ');
    const fill = T`\(E[F] = ${tex(p)} \cdot ${q} + ${tex(1 - p)} \cdot (-${q}) = ${tex(ef)}\)`;
    if (mean) {
      const ans = round6(n * ef);
      return {
        prompt: setup + L('Welches Inventar erwartest du danach?</p>', 'What inventory do you expect afterwards?</p>'),
        answer: ans,
        unit: L('Lots', 'lots'),
        percentHint: false,
        hints: [L('Berechne zuerst den Erwartungswert eines einzelnen Fills.', 'First work out the expectation of a single fill.'), L('Erwartungswerte addieren sich.', 'Expectations add.')],
        solution: fill + T`; \(E[\text{${L('Inventar', 'inventory')}}] = ${n} \cdot ${tex(ef)} = ${tex(ans)}\).`,
        mistakes: distinct(ans, [
          { value: round6(n * q * p), message: L('Die Fills, die das Inventar senken, fehlen.', 'The fills that lower the inventory are missing.') },
          { value: 0, message: L('Mit p ≠ ½ ist der Erwartungswert eines Fills nicht 0.', 'With p ≠ ½ the expectation of a fill is not 0.') }
        ])
      };
    }
    const ans = Math.sqrt(n * varF);
    return {
      prompt: setup + L('Wie groß ist die Standardabweichung des Inventars danach?</p>', 'What is the standard deviation of the inventory afterwards?</p>'),
      answer: ans,
      unit: L('Lots', 'lots'),
      percentHint: false,
      hints: [
        L(T`Varianz eines Fills: \(E[F^2] - E[F]^2\) mit \(E[F^2] = ${q * q}\).`, T`Variance of one fill: \(E[F^2] - E[F]^2\) with \(E[F^2] = ${q * q}\).`),
        L('Varianzen unabhängiger Fills addieren, dann die Wurzel ziehen.', 'Add the variances of the independent fills, then take the square root.')
      ],
      solution: fill + T`; \(\operatorname{Var}(F) = ${q * q} - ${texP(ef)}^2 = ${tex(varF)}\); \(\operatorname{Var} = ${n} \cdot ${tex(varF)} = ${tex(n * varF)}\), \(\sigma = \sqrt{${tex(n * varF)}} ${approx(ans)} ${tex(ans, 3)}\).`,
      mistakes: distinct(ans, [
        { value: q * Math.sqrt(n), message: L('Das gilt nur für p = ½. Bei einseitigen Fills ist die Varianz eines Fills kleiner: E[F²] − E[F]².', 'That only holds for p = ½. With one-sided fills the variance of a fill is smaller: E[F²] − E[F]².') },
        { value: n * q, message: L('Standardabweichungen addieren sich nicht.', 'Standard deviations do not add.') },
        { value: round6(n * varF), message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') }
      ])
    };
  }

  // Difficulty 3: independent fills, worked backwards from P(both).
  function backIndependentTask(rng) {
    let p, q, a, ask;
    do { // drawn again when the answer would repeat a given probability (P(ask) = P(bid), or (1 − 0.5)² = 0.25 = P(both))
      p = rng.pick([0.2, 0.4, 0.5, 0.6, 0.8]);
      q = rng.pick([0.25, 0.3, 0.5, 0.6, 0.75]);
      a = round6(p * q);
      ask = rng.bernoulli(0.5);
    } while (repeats(ask ? q : round6((1 - p) * (1 - q)), [p, a]));
    const setup = L('<p>Bid und Ask eines Market Makers werden unabhängig voneinander gefüllt. In der nächsten Minute wird der Bid mit Wahrscheinlichkeit ' + num(p) + ' gefüllt, beide Seiten mit Wahrscheinlichkeit ' + num(a, 4) + '. ',
      '<p>The bid and ask of a market maker are filled independently of each other. In the next minute the bid is filled with probability ' + num(p) + ', both sides with probability ' + num(a, 4) + '. ');
    const back = T`\(P(\text{${L('Ask', 'ask')}}) = \tfrac{${tex(a, 4)}}{${tex(p)}} = ${tex(q)}\)`;
    if (ask) {
      return {
        prompt: setup + L('Wie wahrscheinlich wird der Ask gefüllt?</p>', 'How likely is the ask to be filled?</p>'),
        answer: q,
        hints: [L('Unabhängig: P(beide) = P(Bid) · P(Ask). Löse nach P(Ask) auf.', 'Independent: P(both) = P(bid) · P(ask). Solve for P(ask).')],
        solution: L('Aus P(beide) = P(Bid) · P(Ask) folgt ', 'From P(both) = P(bid) · P(ask) it follows that ') + back + '.',
        mistakes: distinct(q, [
          { value: round6(a * p), message: L('Multipliziert statt geteilt: Aus a = p · q folgt q = a / p.', 'Multiplied instead of divided: from a = p · q it follows that q = a / p.') },
          { value: a, message: L('Das ist P(beide).', 'That is P(both).') },
          { value: round6(1 - p), message: L('Das ist die Wahrscheinlichkeit, dass der Bid nicht gefüllt wird.', 'That is the probability that the bid is not filled.') }
        ])
      };
    }
    const ans = round6((1 - p) * (1 - q));
    return {
      prompt: setup + L('Wie wahrscheinlich wird <strong>keine</strong> Seite gefüllt?</p>', 'How likely is it that <strong>neither</strong> side is filled?</p>'),
      answer: ans,
      hints: [
        L('Berechne zuerst P(Ask) aus P(beide) = P(Bid) · P(Ask).', 'First work out P(ask) from P(both) = P(bid) · P(ask).'),
        L('Keine Seite: Produkt der beiden Gegenwahrscheinlichkeiten.', 'Neither side: the product of the two complementary probabilities.')
      ],
      solution: back + T`; \(P(\text{${L('keine', 'neither')}}) = (1 - ${tex(p)}) \cdot (1 - ${tex(q)}) = ${tex(ans)}\).`,
      mistakes: distinct(ans, [
        { value: round6(1 - a), message: L('Das ist „nicht beide“. Gefragt ist „keine“.', 'That is “not both”. The question asks for “neither”.') },
        { value: round6(1 - p - q), message: L('So rechnet man nur bei disjunkten Fills, die nie gleichzeitig vorkommen.', 'That only works for disjoint fills that never happen together.') }
      ])
    };
  }

  SL.registerPractice(AREA, 7, [
    { difficulty: 1, gen: missingCellTask },
    { difficulty: 1, gen: marginalTask },
    { difficulty: 1, gen: independentCellTask },
    { difficulty: 1, gen: sumRulesTask },
    { difficulty: 2, gen: condExpTask },
    { difficulty: 2, gen: covTask },
    { difficulty: 2, gen: sdSumTask },
    { difficulty: 2, gen: independenceCheckTask },
    { difficulty: 3, gen: totalExpTask },
    { difficulty: 3, gen: correlatedSumTask },
    { difficulty: 3, gen: inventoryTask },
    { difficulty: 3, gen: backIndependentTask }
  ]);

  // ---------- Market-making link ----------

  const LOT_UNIT = L('Lots', 'lots');
  const COUNT_TOL = { abs: 0.01, rel: 0 };
  // "+2 oder −2 Lots" / "+2 or −2 lots" for the size of one fill.
  const bridgeStep = (s) => L('+' + s + ' oder −' + s + (s === 1 ? ' Lot' : ' Lots'), '+' + s + ' or −' + s + (s === 1 ? ' lot' : ' lots'));

  // Task 1: standard deviation of the evening inventory after n independent fills.
  function bridgeInventorySd(rng) {
    const n = rng.pick([25, 36, 49, 64, 100, 144, 225, 400]);
    const s = rng.pick([1, 2, 3]);
    const root = Math.round(Math.sqrt(n));
    const answer = s * root;
    return {
      prompt: L(`<p>Heute bekommst du ${n} Fills. Jeder ändert dein Inventar um ${bridgeStep(s)}, je mit Wahrscheinlichkeit ½, im Modell unabhängig voneinander. Wie groß ist die <strong>Standardabweichung</strong> deines Inventars am Abend?</p>`,
        `<p>Today you get ${n} fills. Each changes your inventory by ${bridgeStep(s)}, each with probability ½, independently of each other in the model. What is the <strong>standard deviation</strong> of your inventory in the evening?</p>`),
      answer,
      tol: COUNT_TOL,
      percentHint: false,
      unit: LOT_UNIT,
      hints: [
        L(T`Ein Fill hat Erwartungswert 0 und weicht immer um ${s} ab: Varianz \(${s}^2 = ${s * s}\).`, T`One fill has expectation 0 and always deviates by ${s}: variance \(${s}^2 = ${s * s}\).`),
        L('Bei unabhängigen Fills addieren sich die Varianzen, nicht die Standardabweichungen.', 'For independent fills the variances add up, not the standard deviations.')
      ],
      solution: L(T`\(\operatorname{Var} = ${n} \cdot ${s * s} = ${n * s * s}\), also \(\sigma = \sqrt{${n * s * s}} = ${answer}\) Lots – obwohl der Erwartungswert 0 ist.`,
        T`\(\operatorname{Var} = ${n} \cdot ${s * s} = ${n * s * s}\), so \(\sigma = \sqrt{${n * s * s}} = ${answer}\) lots – although the expectation is 0.`),
      mistakes: distinct(answer, [
        { value: n * s, message: L('Standardabweichungen addieren sich nicht – erst die Varianzen addieren, dann die Wurzel ziehen.', 'Standard deviations do not add up – add the variances first, then take the square root.') },
        { value: n * s * s, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root as well.') },
        { value: root, message: L(T`Ein Fill bewegt das Inventar um ${s} Lots – seine Varianz ist \(${s * s}\), nicht 1.`, T`One fill moves the inventory by ${s} lots – its variance is \(${s * s}\), not 1.`) },
        { value: 0, message: L('0 ist der Erwartungswert. Gefragt ist der typische Abstand davon.', '0 is the expectation. The question asks for the typical distance from it.') }
      ]).filter((m, i, all) => all.findIndex((x) => x.value === m.value) === i)
    };
  }

  // Task 2: adverse selection as a positive covariance between a buy and the next price move.
  function bridgeCovariance(rng) {
    const a = rng.pick([0.4, 0.5, 0.6]);
    const b = rng.pick([0.4, 0.5, 0.6]);
    const d = rng.pick([0.04, 0.06, 0.08, 0.1, 0.12]);
    const c = round6(a * b + d);
    const answer = d;
    return {
      prompt: L(T`<p>\(X = 1\), wenn ein Trade ein Kauf ist (sonst 0), und \(Y = 1\), wenn der Kurs danach steigt (sonst 0). Aus deinen Daten: \(P(X = 1) = ${tex(a)}\), \(P(Y = 1) = ${tex(b)}\) und \(P(X = 1,\, Y = 1) = ${tex(c)}\). Wie groß ist \(\operatorname{Cov}(X, Y)\)?</p>`,
        T`<p>\(X = 1\) if a trade is a buy (otherwise 0), and \(Y = 1\) if the price rises afterwards (otherwise 0). From your data: \(P(X = 1) = ${tex(a)}\), \(P(Y = 1) = ${tex(b)}\) and \(P(X = 1,\, Y = 1) = ${tex(c)}\). What is \(\operatorname{Cov}(X, Y)\)?</p>`),
      answer,
      percentHint: false,
      hints: [
        L(T`\(XY = 1\) nur, wenn beides eintritt: \(E[XY] = P(X = 1,\, Y = 1)\).`, T`\(XY = 1\) only if both happen: \(E[XY] = P(X = 1,\, Y = 1)\).`),
        L(T`\(\operatorname{Cov}(X, Y) = E[XY] - E[X] \cdot E[Y]\).`, T`\(\operatorname{Cov}(X, Y) = E[XY] - E[X] \cdot E[Y]\).`)
      ],
      solution: L(T`\(\operatorname{Cov}(X, Y) = ${tex(c)} - ${tex(a)} \cdot ${tex(b)} = ${tex(answer)} > 0\): Nach Käufen steigt der Kurs öfter, als es bei Unabhängigkeit der Fall wäre. Hast du dem Käufer verkauft, läuft der Kurs eher gegen dich – adverse Selektion in Zahlen.`,
        T`\(\operatorname{Cov}(X, Y) = ${tex(c)} - ${tex(a)} \cdot ${tex(b)} = ${tex(answer)} > 0\): after buys the price rises more often than it would under independence. If you sold to the buyer, the price tends to move against you – adverse selection in numbers.`),
      mistakes: distinct(answer, [
        { value: c, message: L(T`Das ist \(E[XY]\). Zieh noch \(E[X] \cdot E[Y]\) ab.`, T`That is \(E[XY]\). You still have to subtract \(E[X] \cdot E[Y]\).`) },
        { value: round6(a * b), message: L(T`Das ist \(E[X] \cdot E[Y]\), der Wert bei Unabhängigkeit. Die Kovarianz ist der Unterschied zu \(E[XY]\).`, T`That is \(E[X] \cdot E[Y]\), the value under independence. The covariance is the difference from \(E[XY]\).`) }
      ])
    };
  }

  // Task 3 (decision): how many fills a day fit a limit on the standard deviation of the inventory?
  function bridgeMaxFills(rng) {
    const s = rng.pick([1, 2]);
    const k = rng.pick([5, 6, 7, 8, 10, 12, 15]);
    const limit = k * s;
    const answer = k * k;
    return {
      prompt: L(`<p>Deine Risikoregel: Die Standardabweichung deines Inventars am Abend soll höchstens ${limit} Lots betragen. Jeder Fill ändert das Inventar um ${bridgeStep(s)}, je mit Wahrscheinlichkeit ½, im Modell unabhängig voneinander. Wie viele Fills darfst du pro Tag <strong>höchstens</strong> annehmen?</p>`,
        `<p>Your risk rule: the standard deviation of your evening inventory should be at most ${limit} lots. Each fill changes the inventory by ${bridgeStep(s)}, each with probability ½, independently of each other in the model. How many fills a day may you take <strong>at most</strong>?</p>`),
      answer,
      tol: COUNT_TOL,
      percentHint: false,
      unit: L('Fills', 'fills'),
      hints: [L(T`Nach \(n\) Fills ist \(\sigma = ${s === 1 ? '' : s}\sqrt n\). Setze das höchstens ${limit}.`, T`After \(n\) fills, \(\sigma = ${s === 1 ? '' : s}\sqrt n\). Set this to at most ${limit}.`)],
      solution: L((s === 1 ? T`\(\sqrt n \le ${k}\) heißt` : T`\(${s} \cdot \sqrt n \le ${limit}\) heißt \(\sqrt n \le ${k}\), also`) + T` \(n \le ${answer}\). Kommen Fills in Serien gleicher Richtung (positive Kovarianz), wächst die Streuung schneller – dann sind es weniger.`,
        (s === 1 ? T`\(\sqrt n \le ${k}\) means` : T`\(${s} \cdot \sqrt n \le ${limit}\) means \(\sqrt n \le ${k}\), so`) + T` \(n \le ${answer}\). If fills come in runs of the same direction (positive covariance), the standard deviation grows faster – then fewer fills fit.`),
      mistakes: distinct(answer, [
        { value: k, message: L(T`Die Standardabweichung wächst mit \(\sqrt n\), nicht mit \(n\) – quadriere.`, T`The standard deviation grows with \(\sqrt n\), not with \(n\) – square it.`) },
        { value: limit * limit, message: L(T`Ein Fill bewegt das Inventar um ${s} Lots: \(\sigma = ${s}\sqrt n\).`, T`One fill moves the inventory by ${s} lots: \(\sigma = ${s}\sqrt n\).`) },
        { value: limit, message: L(T`Die Standardabweichung wächst mit \(\sqrt n\), nicht mit \(n\).`, T`The standard deviation grows with \(\sqrt n\), not with \(n\).`) }
      ]).filter((m, i, all) => all.findIndex((x) => x.value === m.value) === i)
    };
  }

  SL.registerBridge(AREA, 7, {
    title: L('Wie weit läuft dein Inventar?', 'How far can your inventory run?'),
    summary: L('Dein Inventar ist eine Summe vieler Fills: Varianzen von Summen und Kovarianzen zeigen dir, wie weit es typischerweise läuft und wo adverse Selektion steckt.',
      'Your inventory is a sum of many fills: variances of sums and covariances show you how far it typically runs and where adverse selection hides.'),
    situation: L('<p>Du bekommst heute 100 Fills, und jeder ändert dein Inventar um +1 oder −1 Lot. Im Mittel gleicht sich das aus. Doch wie weit liegt dein Inventar am Abend typischerweise neben null? Und was, wenn der Kurs nach Käufen öfter steigt, als es bei Unabhängigkeit der Fall wäre?</p>',
      '<p>Today you get 100 fills, and each changes your inventory by +1 or −1 lot. On average this cancels out. But how far from zero does your inventory typically end the day? And what if the price rises after buys more often than under independence?</p>'),
    contributes: L(T`<p>Sind die Fills unabhängig und je zur Hälfte +1 oder −1 (im Modell), addieren sich die Varianzen:</p>\[\begin{aligned} \operatorname{Var} &= 100 \cdot 1 = 100, \\ \sigma &= \sqrt{100} = 10 \text{ Lots}. \end{aligned}\]<p>Bei 400 Fills sind es nur 20 Lots: die \(\sqrt n\)-Regel. Kommen Fills in Serien gleicher Richtung, ist ihre Kovarianz positiv und das Inventar riskanter. Und eine positive Kovarianz zwischen Orderrichtung und nächster Kursbewegung ist adverse Selektion in Zahlen.</p>`,
      T`<p>If the fills are independent and +1 or −1 with probability ½ each (in the model), the variances add up:</p>\[\begin{aligned} \operatorname{Var} &= 100 \cdot 1 = 100, \\ \sigma &= \sqrt{100} = 10 \text{ lots}. \end{aligned}\]<p>With 400 fills it is only 20 lots: the \(\sqrt n\) rule. Runs of fills in the same direction mean a positive covariance and a riskier inventory. And a positive covariance between order direction and the next price move is adverse selection in numbers.</p>`),
    later: L('<p>In Prozesse 6 wird dein Inventar zur Irrfahrt, die an dein Limit stoßen kann. In Prozesse 8 verschiebt das Avellaneda–Stoikov-Modell deine Quotes gegen das Inventar – umso stärker, je mehr Kursrisiko du damit trägst.</p>',
      '<p>In Processes 6 your inventory becomes a random walk that can hit your limit. In Processes 8 the Avellaneda–Stoikov model shifts your quotes against your inventory – the more strongly, the more price risk you carry with it.</p>'),
    tasks: [bridgeInventorySd, bridgeCovariance, bridgeMaxFills]
  });
})(window.SL = window.SL || {});
