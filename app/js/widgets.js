/* Reusable interactive figures for card lessons. */
(function (SL) {
  'use strict';

  const { h, clear } = SL.ui;
  const { num, pct } = SL.fmt;
  const S = SL.stats;

  const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const L = SL.L;
  let uid = 0;

  // Coin sequences are stored as K (Kopf, heads) and Z (Zahl, tails); English shows H and T.
  const coinLetter = (c) => (c === 'K' ? L('K', 'H') : L('Z', 'T'));

  function coins(seq) {
    return h('div', { class: 'coins' }, seq.split('').map((c) => h('span', { class: 'coin ' + (c === 'K' ? 'coin-k' : 'coin-z') }, coinLetter(c))));
  }

  function dice(values, cls) {
    return h('div', { class: 'die-row' }, values.map((v, i) => h('span', { class: 'die ' + (Array.isArray(cls) ? cls[i] || '' : cls || '') }, FACES[v - 1])));
  }

  function simButtons(items) {
    return h('div', { class: 'sim-buttons' }, items.map(([label, fn, primary]) => SL.ui.button(label, fn, primary ? 'btn-primary' : '')));
  }

  // Coin tossing with the running share of heads. Calls api.done() after `target` tosses.
  function coinFlipper(el, api, opts) {
    const o = Object.assign({ target: 200 }, opts);
    const flips = [];
    let heads = 0;
    const recent = h('div', { class: 'coins coins-recent', 'aria-live': 'polite' });
    const stats = h('div', { class: 'sim-stats' });
    const chartBox = h('div', { class: 'chart-wrap' });
    const goal = h('p', { class: 'sim-goal' });

    function flip(n) {
      for (let i = 0; i < n; i += 1) {
        const head = api.rng.bernoulli(0.5);
        flips.push(head);
        if (head) heads += 1;
      }
      draw();
      if (flips.length >= o.target) api.done();
    }

    el.append(simButtons([[L('1 Wurf', '1 toss'), () => flip(1)], [L('10 Würfe', '10 tosses'), () => flip(10)], [L('100 Würfe', '100 tosses'), () => flip(100), true]]), recent, stats, chartBox, goal);

    function draw() {
      const n = flips.length;
      clear(recent);
      recent.appendChild(coins(flips.slice(-20).map((x) => (x ? 'K' : 'Z')).join('')));
      stats.textContent = n ? n + L(' Würfe · ', ' tosses · ') + heads + L('× Kopf · Anteil Kopf ', '× heads · share of heads ') + pct(heads / n, 1) : L('Noch nicht geworfen.', 'No tosses yet.');
      clear(chartBox);
      const points = [];
      const step = Math.max(1, Math.floor(n / 300));
      let cum = 0;
      for (let i = 0; i < n; i += 1) {
        cum += flips[i] ? 1 : 0;
        if (i % step === 0 || i === n - 1) points.push([i + 1, cum / (i + 1)]);
      }
      SL.Chart(chartBox, { x: [0, Math.max(20, n)], y: [0, 1], height: 180, xLabel: L('Anzahl Würfe', 'Number of tosses'), yFormat: (v) => pct(v, 0) })
        .hline(0.5, { cls: 'c-theory', label: pct(0.5, 0) })
        .line(points, { cls: 'c-emp' });
      goal.textContent = n < o.target ? L('Noch ' + (o.target - n) + ' Würfe bis zum Ziel von ' + o.target + '.', (o.target - n) + ' more tosses to reach the goal of ' + o.target + '.') : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Many series of `flips` coin tosses: how often does the number of heads land in [lo, hi]?
  function seriesHistogram(el, api, opts) {
    const o = Object.assign({ flips: 100, lo: 40, hi: 60, target: 100 }, opts);
    const counts = [];
    let theory = 0;
    for (let k = o.lo; k <= o.hi; k += 1) theory += S.binomialPmf(k, o.flips, 0.5);
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('div', { class: 'sim-stats' });

    function run(m) {
      for (let s = 0; s < m; s += 1) {
        let k = 0;
        for (let i = 0; i < o.flips; i += 1) if (api.rng.bernoulli(0.5)) k += 1;
        counts.push(k);
      }
      draw();
      if (counts.length >= o.target) api.done();
    }

    el.append(simButtons([[L('1 Serie', '1 series'), () => run(1)], [L('100 Serien', '100 series'), () => run(100), true], [L('1000 Serien', '1000 series'), () => run(1000)]]), chartBox,
      SL.ui.legend([{ cls: 'c-alt', label: L('zwischen ' + o.lo + ' und ' + o.hi, 'between ' + o.lo + ' and ' + o.hi) }, { cls: 'c-emp', label: L('außerhalb', 'outside') }]), stats);

    function draw() {
      clear(chartBox);
      const m = counts.length;
      const tallied = S.tally(counts, o.flips);
      const inside = [];
      const outside = [];
      for (let k = 30; k <= 70; k += 1) {
        const item = { x: k, y: m ? tallied.counts[k] / m : 0 };
        (k >= o.lo && k <= o.hi ? inside : outside).push(item);
      }
      const yMax = Math.max(0.1, ...inside.map((b) => b.y), ...outside.map((b) => b.y)) * 1.15;
      SL.Chart(chartBox, { x: [29, 71], y: [0, yMax], height: 190, xLabel: L('Anzahl Kopf in einer Serie von ' + o.flips + ' Würfen', 'Heads in a series of ' + o.flips + ' tosses'), yFormat: (v) => pct(v, 0) })
        .bars(inside, { cls: 'c-alt', width: 0.8 })
        .bars(outside, { cls: 'c-emp', width: 0.8 });
      const share = m ? counts.filter((k) => k >= o.lo && k <= o.hi).length / m : NaN;
      stats.textContent = m
        ? L(m + ' Serien · ' + pct(share, 1) + ' davon zwischen ' + o.lo + ' und ' + o.hi + ' (Theorie: ' + pct(theory, 1) + ')',
          m + ' series · ' + pct(share, 1) + ' of them between ' + o.lo + ' and ' + o.hi + ' (theory: ' + pct(theory, 1) + ')')
        : L('Noch keine Serie.', 'No series yet.');
    }
    draw();
  }

  /*
   * 6×6 grid of outcomes of two dice. Rows: first (red) die, columns: second (blue) die.
   * opts: { mode: 'select' | 'show', label: 'sum' | 'pair' | 'none', highlight(r, c), classFor(r, c), onChange(set) }
   */
  function diceGrid(el, opts) {
    const o = Object.assign({ mode: 'show', label: 'sum' }, opts);
    const selected = new Set();
    const cells = [];
    const grid = h('div', { class: 'dice-grid' + (o.mode === 'select' ? ' is-select' : '') });
    grid.appendChild(h('div', { class: 'dg-corner' }));
    for (let c = 1; c <= 6; c += 1) grid.appendChild(h('div', { class: 'dg-head dg-col' }, FACES[c - 1]));
    for (let r = 1; r <= 6; r += 1) {
      grid.appendChild(h('div', { class: 'dg-head dg-row' }, FACES[r - 1]));
      for (let c = 1; c <= 6; c += 1) {
        const key = r + '-' + c;
        const label = o.label === 'sum' ? String(r + c)
          : o.label === 'pair' ? [h('span', { class: 'pr' }, String(r)), h('span', { class: 'pb' }, String(c))] : '';
        const aria = L('Würfel 1 zeigt ' + r + ', Würfel 2 zeigt ' + c, 'Die 1 shows ' + r + ', die 2 shows ' + c);
        let cell;
        if (o.mode === 'select') {
          cell = h('button', { type: 'button', class: 'dg-cell', 'aria-pressed': 'false', 'aria-label': aria }, label);
          cell.addEventListener('click', () => {
            if (cell.disabled) return;
            if (selected.has(key)) selected.delete(key);
            else selected.add(key);
            cell.classList.toggle('is-on', selected.has(key));
            cell.setAttribute('aria-pressed', String(selected.has(key)));
            if (o.onChange) o.onChange(selected);
          });
        } else {
          const cls = o.classFor ? o.classFor(r, c) : o.highlight && o.highlight(r, c) ? 'is-on' : '';
          cell = h('div', { class: 'dg-cell ' + (cls || ''), 'aria-label': aria }, label);
        }
        cells.push({ r, c, key, cell });
        grid.appendChild(cell);
      }
    }
    el.appendChild(h('div', { class: 'dg-wrap' },
      h('div', { class: 'dg-axis' }, h('span', { class: 'dg-red' }, L('Zeilen: Würfel 1', 'Rows: die 1')), ' · ', h('span', { class: 'dg-blue' }, L('Spalten: Würfel 2', 'Columns: die 2'))),
      grid));
    return {
      selected: () => selected,
      // Marks hits, misses and wrong picks against the correct event, and freezes the grid.
      reveal(pred) {
        cells.forEach(({ r, c, key, cell }) => {
          const should = pred(r, c);
          const has = selected.has(key);
          cell.classList.remove('is-on');
          if (should && has) cell.classList.add('is-hit');
          else if (should) cell.classList.add('is-missed');
          else if (has) cell.classList.add('is-wrong');
          if (cell.tagName === 'BUTTON') cell.disabled = true;
        });
      },
      lock() {
        cells.forEach(({ cell }) => { if (cell.tagName === 'BUTTON') cell.disabled = true; });
      }
    };
  }

  // Two events in a box. shade: 'A' | 'B' | 'AorB' | 'AandB' | 'onlyA' | 'onlyB' | 'neither' | 'none'
  function venn(el, opts) {
    const o = Object.assign({ shade: 'AandB', labels: ['A', 'B'], caption: '' }, opts);
    const id = 'venn' + (uid += 1);
    const NS = 'http://www.w3.org/2000/svg';
    const W = 240;
    const Hh = 150;
    const A = { cx: 95, cy: 78, r: 52 };
    const B = { cx: 145, cy: 78, r: 52 };
    const node = (tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach((k) => { if (attrs[k] !== undefined) n.setAttribute(k, attrs[k]); });
      return n;
    };
    const svg = node('svg', { viewBox: `0 0 ${W} ${Hh}`, class: 'venn', role: 'img', 'aria-label': o.caption || L('Venn-Diagramm', 'Venn diagram') });
    const defs = node('defs', {});
    const rect = () => node('rect', { x: 4, y: 4, width: W - 8, height: Hh - 8, fill: 'white' });
    const circle = (c, fill) => node('circle', { cx: c.cx, cy: c.cy, r: c.r, fill });
    const mask = (name, holes) => {
      const m = node('mask', { id: id + name });
      m.appendChild(rect());
      holes.forEach((c) => m.appendChild(circle(c, 'black')));
      defs.appendChild(m);
    };
    mask('notA', [A]);
    mask('notB', [B]);
    mask('none', [A, B]);
    const clipB = node('clipPath', { id: id + 'clipB' });
    clipB.appendChild(circle(B, 'black'));
    defs.appendChild(clipB);
    svg.appendChild(defs);

    const fill = (shape, extra) => {
      shape.setAttribute('class', 'venn-fill');
      Object.keys(extra || {}).forEach((k) => shape.setAttribute(k, extra[k]));
      svg.appendChild(shape);
    };
    switch (o.shade) {
      case 'A': fill(circle(A)); break;
      case 'B': fill(circle(B)); break;
      case 'AorB': fill(circle(A)); fill(circle(B), { mask: `url(#${id}notA)` }); break;
      case 'AandB': fill(circle(A), { 'clip-path': `url(#${id}clipB)` }); break;
      case 'onlyA': fill(circle(A), { mask: `url(#${id}notB)` }); break;
      case 'onlyB': fill(circle(B), { mask: `url(#${id}notA)` }); break;
      case 'neither': fill(node('rect', { x: 4, y: 4, width: W - 8, height: Hh - 8 }), { mask: `url(#${id}none)` }); break;
      default: break;
    }
    svg.appendChild(node('rect', { x: 4, y: 4, width: W - 8, height: Hh - 8, class: 'venn-line', rx: 6 }));
    svg.appendChild(node('circle', { cx: A.cx, cy: A.cy, r: A.r, class: 'venn-line' }));
    svg.appendChild(node('circle', { cx: B.cx, cy: B.cy, r: B.r, class: 'venn-line' }));
    const label = (x, y, text) => {
      const t = node('text', { x, y, class: 'venn-label', 'text-anchor': 'middle' });
      t.textContent = text;
      svg.appendChild(t);
    };
    label(A.cx - 26, A.cy - 34, o.labels[0]);
    label(B.cx + 26, B.cy - 34, o.labels[1]);
    label(18, 20, 'Ω');
    el.appendChild(h('figure', { class: 'venn-fig' }, svg, o.caption ? h('figcaption', { html: o.caption }) : null));
  }

  // Table of counts, by default with row and column totals. highlight: { row } | { col } | { cell: [r, c] }
  function twoWayTable(el, opts) {
    const o = Object.assign({ totals: true }, opts);
    const rowTotals = o.data.map((row) => row.reduce((a, b) => a + b, 0));
    const colTotals = o.cols.map((_, j) => o.data.reduce((a, row) => a + row[j], 0));
    const total = rowTotals.reduce((a, b) => a + b, 0);
    const hl = o.highlight || {};
    const on = (i, j) => hl.row === i || hl.col === j || (hl.cell && hl.cell[0] === i && hl.cell[1] === j);
    el.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'two-way' },
      h('thead', null, h('tr', null, h('th', null, ''), o.cols.map((c) => h('th', null, c)), o.totals ? h('th', { class: 'tw-total' }, L('gesamt', 'total')) : null)),
      h('tbody', null,
        o.data.map((row, i) => h('tr', null,
          h('th', null, o.rows[i]),
          row.map((v, j) => h('td', { class: on(i, j) ? 'is-hl' : '' }, String(v))),
          o.totals ? h('td', { class: 'tw-total' }, String(rowTotals[i])) : null)),
        o.totals ? h('tr', { class: 'tw-total' }, h('th', null, L('gesamt', 'total')), colTotals.map((v) => h('td', null, String(v))), h('td', null, String(total))) : null))));
  }

  // Repeats a random experiment and compares the share of hits with theory.
  // opts: { trial(rng) -> { hit, view }, theory, target, label, missLabel }
  function repeatTrials(el, api, opts) {
    const o = Object.assign({ target: 500, label: L('Treffer', 'hit'), missLabel: L('kein Treffer', 'no hit') }, opts);
    let runs = 0;
    let hits = 0;
    let lastView = null;
    const lastBox = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const bar = h('div', { class: 'share-bar' });
    const stats = h('div', { class: 'sim-stats' });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const r = o.trial(api.rng);
        runs += 1;
        if (r.hit) hits += 1;
        lastView = r;
      }
      draw();
      if (runs >= o.target) api.done();
    }

    el.append(simButtons([[L('1 Runde', '1 round'), () => run(1)], [L('100 Runden', '100 rounds'), () => run(100), true], [L('1000 Runden', '1000 rounds'), () => run(1000)]]), lastBox, bar, stats);

    function draw() {
      clear(lastBox);
      if (lastView) {
        lastBox.append(h('span', { class: 'muted small' }, L('Letzte Runde: ', 'Last round: ')), lastView.view,
          h('span', { class: 'sim-verdict ' + (lastView.hit ? 'is-hit' : '') }, lastView.hit ? o.label : o.missLabel));
      }
      clear(bar);
      const share = runs ? hits / runs : 0;
      bar.appendChild(h('div', { class: 'share-fill', style: 'width:' + (100 * share) + '%' }));
      if (o.theory !== undefined) bar.appendChild(h('div', { class: 'share-mark', style: 'left:' + (100 * o.theory) + '%', title: L('Theorie', 'Theory') }));
      stats.textContent = runs
        ? runs + L(' Runden · ', ' rounds · ') + hits + '× ' + o.label + L(' · Anteil ', ' · share ') + pct(share, 1) + (o.theory !== undefined ? L(' (Theorie ', ' (theory ') + pct(o.theory, 1) + ')' : '')
        : L('Noch keine Runde.', 'No rounds yet.');
    }
    draw();
  }

  // Number of outcomes for each sum of two dice.
  function sumBars(el, opts) {
    const o = opts || {};
    const items = [];
    for (let s = 2; s <= 12; s += 1) items.push({ x: s, y: 6 - Math.abs(s - 7) });
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    const chart = SL.Chart(box, { x: [1.3, 12.7], y: [0, 6.6], height: 170, integerX: true, xLabel: L('Augensumme', 'Sum of the dice'), yTicks: [0, 2, 4, 6] });
    chart.bars(items.filter((it) => it.x !== o.highlight), { cls: 'c-emp', width: 0.7 });
    if (o.highlight) chart.bars(items.filter((it) => it.x === o.highlight), { cls: 'c-theory', width: 0.7 });
  }

  // Probability scale from 0 to 1 with labelled examples.
  function probabilityScale(el, items) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    const chart = SL.Chart(box, { x: [0, 1], y: [0, 3], height: 120, xTicks: [0, 0.25, 0.5, 0.75, 1], yAxis: false, grid: false, margin: { left: 24, right: 24 } });
    items.forEach((it, i) => {
      const y = i % 2 ? 1.2 : 2.3;
      chart.marks([it.x], { cls: 'c-theory', lo: 0, hi: y - 0.25 });
      chart.dots([[it.x, 0]], { cls: 'c-theory', r: 4 });
      chart.text(it.x, y, it.label, { anchor: it.x < 0.1 ? 'start' : it.x > 0.9 ? 'end' : 'middle' });
    });
  }

  SL.widgets = { FACES, coinLetter, coins, dice, coinFlipper, seriesHistogram, diceGrid, venn, twoWayTable, repeatTrials, sumBars, probabilityScale };
})(window.SL = window.SL || {});
