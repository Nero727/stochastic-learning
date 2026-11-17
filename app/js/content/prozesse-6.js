/* Stochastische Prozesse, Level 6: Irrfahrten und Martingale. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'prozesse';
  const NS = 'http://www.w3.org/2000/svg';

  // Counts and positions are exact: no relative tolerance.
  const INT = { abs: 0.01, rel: 0 };

  // ---------- Helpers ----------

  // Sequences are stored as K/Z; the displayed letters follow the language (H/T in English).
  const coinHtml = (seq) => '<span class="coins coins-inline">' +
    seq.split('').map((c) => '<span class="coin coin-' + (c === 'K' ? 'k' : 'z') + '">' + W.coinLetter(c) + '</span>').join('') + '</span>';

  // Keeps only diagnosed mistakes that differ clearly from the answer and from each other.
  // Exact (whole-number) answers keep every other whole number, however close.
  function mistakesFor(answer, list, exact) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value)) return;
      if (Math.abs(m.value - answer) <= (exact ? 0.5 : 0.015 * Math.abs(answer) + 1e-9)) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  function binom(n, k) {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i += 1) r = (r * (n - k + i)) / i;
    return Math.round(r);
  }

  function range(a, b, step) {
    const out = [];
    for (let v = a; v <= b + 1e-9; v += step || 1) out.push(v);
    return out;
  }

  // Stop as soon as the gain is +1, at the latest after m rounds: probability of ending with +1.
  function stopAheadWin(m) {
    let dist = new Map([[0, 1]]);
    let win = 0;
    for (let t = 0; t < m; t += 1) {
      const next = new Map();
      dist.forEach((p, x) => {
        if (x + 1 === 1) win += p / 2;
        else next.set(x + 1, (next.get(x + 1) || 0) + p / 2);
        next.set(x - 1, (next.get(x - 1) || 0) + p / 2);
      });
      dist = next;
    }
    return win;
  }

  // "=" if x is shown exactly with d decimals, otherwise "≈" (as TeX).
  const eq = (x, d) => (Math.abs(x - Number(x.toFixed(d))) < 1e-9 ? '=' : '\\approx');

  // "+ 0,2" or "- 0,2" for adding a signed number in TeX.
  const plusTex = (x) => (x < 0 ? '- ' + tex(-x) : '+ ' + tex(x));
  // A square in TeX with brackets around negative bases: (-3)^2.
  const sqTex = (x) => (x < 0 ? '(' + x + ')' : String(x)) + '^2';

  // A whole number with a real minus sign, for plain text and tick labels.
  const signed = (x) => (x < 0 ? '−' + num(Math.abs(x), 2) : num(x, 2));

  // Two decimals with a real minus sign; tiny values show as 0.
  function fixed2(x) {
    const r = Math.round(x * 100) / 100;
    if (r === 0) return SL.fmt.fixed(0, 2);
    return (r < 0 ? '−' : '') + SL.fmt.fixed(Math.abs(r), 2);
  }

  // Euro amounts: "−3 €" / "−€3", with "+" on request.
  function euro(x, plus) {
    const sign = x < 0 ? '−' : plus && x > 0 ? '+' : '';
    const a = num(Math.abs(x), 2);
    return L(sign + a + ' €', sign + '€' + a);
  }

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  // Even tick marks from −top to top.
  function evenTicks(lim) {
    const step = lim <= 5 ? 2 : 4;
    const top = step * Math.floor(lim / step);
    return range(-top, top, step);
  }

  // A polyline in data coordinates, clipped to the plot, with an optional inline style.
  function polyline(chart, pts, cls, style) {
    const node = document.createElementNS(NS, 'path');
    node.setAttribute('class', 'line ' + cls);
    node.setAttribute('d', pts.map((p, i) => (i ? 'L' : 'M') + chart.px(p[0]).toFixed(1) + ' ' + chart.py(p[1]).toFixed(1)).join(''));
    if (style) node.setAttribute('style', style);
    chart.svg.querySelector('g[clip-path]').appendChild(node);
  }

  // A light filled shape (data coordinates) behind the axes and the data.
  function shadeShape(chart, pts, cls, opacity) {
    const node = document.createElementNS(NS, 'path');
    node.setAttribute('class', 'bar ' + cls);
    node.setAttribute('style', 'fill-opacity:' + opacity);
    node.setAttribute('d', 'M' + pts.map((p) => chart.px(p[0]).toFixed(1) + ' ' + chart.py(p[1]).toFixed(1)).join('L') + 'Z');
    chart.svg.insertBefore(node, chart.svg.childNodes[1]);
  }

  function bigText(chart, x, y, str) {
    const node = document.createElementNS(NS, 'text');
    node.setAttribute('class', 'tick');
    node.setAttribute('style', 'font-size:22px;font-weight:700');
    node.setAttribute('x', chart.px(x));
    node.setAttribute('y', chart.py(y));
    node.setAttribute('text-anchor', 'middle');
    node.setAttribute('dominant-baseline', 'middle');
    node.textContent = str;
    chart.svg.appendChild(node);
  }

  // Positions S_0 = 0, S_1, … from steps ±1.
  function cumulate(steps) {
    const path = [0];
    steps.forEach((x) => path.push(path[path.length - 1] + x));
    return path;
  }

  function randomWalk(rng, n) {
    const path = [0];
    for (let i = 0; i < n; i += 1) path.push(path[i] + (rng.bernoulli(0.5) ? 1 : -1));
    return path;
  }

  // Legend whose labels may contain TeX (typeset with the card).
  function texLegend(items) {
    return h('div', { class: 'legend' }, items.map((it) =>
      h('span', { class: 'legend-item' }, h('span', { class: 'swatch ' + it.cls }), h('span', { html: it.label }))));
  }

  // ---------- Level widgets ----------

  /*
   * A walk drawn from its steps on the time axis 0 … horizon.
   * Steps not yet taken are shaded with a question mark; o.labels writes the positions above the dots.
   */
  function pathChart(el, steps, horizon, o) {
    const opt = o || {};
    const path = cumulate(steps);
    const n = steps.length;
    const lim = Math.max(3, ...path.map(Math.abs)) + 1;
    const chart = SL.Chart(chartBox(el), {
      x: [0, horizon],
      y: [-lim, lim],
      height: opt.height || 170,
      xLabel: L('Schritt n', 'Step n'),
      xTicks: range(0, horizon, horizon > 10 ? 5 : horizon > 6 ? 2 : 1),
      yTicks: evenTicks(lim),
      yFormat: signed
    });
    if (n < horizon) {
      shadeShape(chart, [[n, -lim], [horizon, -lim], [horizon, lim], [n, lim]], 'c-muted', 0.18);
      bigText(chart, (n + horizon) / 2, 0, '?');
    }
    const pts = path.map((y, i) => [i, y]);
    chart.line(pts, { cls: 'c-emp' }).dots(pts, { cls: 'c-emp', r: 3.5 });
    if (opt.labels) pts.forEach(([x, y]) => chart.text(x, y + 0.8, signed(y), { anchor: 'middle' }));
    return chart;
  }

  // Lesson 1: many walks of 100 steps and the band from −√n to +√n.
  const BAND_SHARE = range(45, 55).reduce((s, k) => s + S.binomialPmf(k, 100, 0.5), 0);

  function manyPaths(el, api) {
    const N = 100;
    const TARGET = 60;
    const KEEP = 150;
    const shown = [];
    const ends = [];
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('+20 Wege', '+20 paths'), () => run(20), 'btn-primary'),
        SL.ui.button(L('+1 Weg', '+1 path'), () => run(1))),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Wege (der neueste kräftig)', 'Paths (the newest in bold)') },
        { cls: 'c-theory', label: L('Band von −√n bis +√n', 'Band from −√n to +√n') }
      ]),
      stats, goal);

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const path = randomWalk(api.rng, N);
        shown.push(path);
        ends.push(path[N]);
      }
      while (shown.length > KEEP) shown.shift();
      draw();
      if (ends.length >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const chart = SL.Chart(box, {
        x: [0, N], y: [-30, 30], height: 230, xLabel: L('Schritt n', 'Step n'),
        xTicks: [0, 25, 50, 75, 100], yTicks: [-30, -20, -10, 0, 10, 20, 30], yFormat: signed
      });
      const upper = range(0, N).map((i) => [i, Math.sqrt(i)]);
      const lower = upper.map(([i, y]) => [i, -y]);
      shadeShape(chart, upper.concat(lower.slice().reverse()), 'c-theory', 0.16);
      shown.forEach((path, i) => {
        const newest = i === shown.length - 1;
        polyline(chart, path.map((y, k) => [k, y]), 'c-emp', newest ? 'stroke-width:1.8' : 'stroke-width:1;stroke-opacity:0.3');
      });
      chart.line(upper, { cls: 'c-theory' }).line(lower, { cls: 'c-theory' });
      const n = ends.length;
      if (!n) {
        stats.textContent = L('Noch keine Wege.', 'No paths yet.');
      } else {
        const inside = ends.filter((e) => Math.abs(e) <= 10).length / n;
        const spread = n > 1 ? L('; Standardabweichung der Endpunkte: ', '; standard deviation of the end points: ') + num(S.sd(ends), 1) : '';
        stats.textContent = L(n + ' Wege; nach 100 Schritten im Band ±10: ' + pct(inside, 0) + ' (Theorie ' + pct(BAND_SHARE, 0) + ')',
          n + ' paths; inside the band ±10 after 100 steps: ' + pct(inside, 0) + ' (theory ' + pct(BAND_SHARE, 0) + ')') + spread;
      }
      const left = TARGET - n;
      goal.textContent = left > 0
        ? L('Noch ' + left + (left === 1 ? ' Weg' : ' Wege') + ' bis zum Ziel.', left + (left === 1 ? ' more path' : ' more paths') + ' to reach the goal.')
        : L('Ziel erreicht – erzeuge ruhig weitere.', 'Goal reached – feel free to add more.');
    }
    draw();
  }

  // Lesson 2: a walk revealed one step at a time; only the past is visible.
  function stepWalk(el, api) {
    const H = 20;
    const TARGET = 8;
    let path = [0];
    let steps = 0;
    const box = h('div', { class: 'chart-wrap' });
    const info = h('div', { class: 'callout callout-info', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('Nächster Schritt', 'Next step'), next, 'btn-primary'),
        SL.ui.button(L('Neue Irrfahrt', 'New walk'), () => { path = [0]; draw(); })),
      box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('bisheriger Weg', 'path so far') },
        { cls: 'c-theory', label: L('jetzt', 'now') },
        { cls: 'c-muted', label: L('Zukunft – noch unbekannt', 'future – still unknown') }
      ]),
      info, goal);

    function next() {
      if (path.length > H) path = [0];
      path.push(path[path.length - 1] + (api.rng.bernoulli(0.5) ? 1 : -1));
      steps += 1;
      draw();
      if (steps >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const n = path.length - 1;
      const s = path[n];
      const lim = Math.max(6, ...path.map(Math.abs)) + 1;
      const chart = SL.Chart(box, {
        x: [0, H], y: [-lim, lim], height: 190, xLabel: L('Schritt n', 'Step n'),
        xTicks: [0, 5, 10, 15, 20], yTicks: evenTicks(lim), yFormat: signed
      });
      if (n < H) {
        shadeShape(chart, [[n, -lim], [H, -lim], [H, lim], [n, lim]], 'c-muted', 0.18);
        bigText(chart, (n + H) / 2, 0, '?');
      }
      const pts = path.map((y, i) => [i, y]);
      chart.line(pts, { cls: 'c-emp' }).dots(pts, { cls: 'c-emp', r: 3 });
      chart.vline(n, { cls: 'c-theory' });

      const sub = (k) => 'S<sub>' + k + '</sub>';
      if (n === 0) {
        info.innerHTML = L('<strong>Zeit 0:</strong> noch kein Schritt. Du weißt nur ' + sub(0) + ' = 0.',
          '<strong>Time 0:</strong> no step yet. All you know is ' + sub(0) + ' = 0.');
      } else {
        const arrows = path.slice(1).map((y, i) => (y > path[i] ? '↑' : '↓')).join('');
        const top = Math.max(...path);
        const known = L('<strong>Bekannt zur Zeit ' + n + ':</strong> der ganze Weg ' + arrows + ', also ' + sub(n) + ' = ' + signed(s) + ' und der bisherige Höchststand ' + signed(top) + '.',
          '<strong>Known at time ' + n + ':</strong> the whole path ' + arrows + ', so ' + sub(n) + ' = ' + signed(s) + ' and the highest point so far, ' + signed(top) + '.');
        const unknown = n < H
          ? L('<br><strong>Unbekannt:</strong> die Schritte ' + (n + 1) + ' bis ' + H + '. Als Nächstes ist ' + sub(n + 1) + ' = ' + signed(s + 1) + ' oder ' + signed(s - 1) + ', je mit 50 %.',
            '<br><strong>Unknown:</strong> steps ' + (n + 1) + ' to ' + H + '. Next, ' + sub(n + 1) + ' is ' + signed(s + 1) + ' or ' + signed(s - 1) + ', each with 50%.')
          : L('<br>Die Irrfahrt ist vollständig – der nächste Klick startet eine neue.', '<br>The walk is complete – the next click starts a new one.');
        info.innerHTML = known + unknown;
      }
      const left = TARGET - steps;
      goal.textContent = left > 0
        ? L('Noch ' + left + (left === 1 ? ' Schritt' : ' Schritte') + ' bis zum Ziel.', left + (left === 1 ? ' more step' : ' more steps') + ' to reach the goal.')
        : L('Ziel erreicht – mach ruhig weiter.', 'Goal reached – feel free to carry on.');
    }
    draw();
  }

  // Lesson 3: the fair-game check for S_n, S_n² and S_n² − n.
  function fairCheck(el, api) {
    const N = 20;
    const TARGET = 600;
    let paths = 0;
    const sumS = new Array(N + 1).fill(0);
    const sumQ = new Array(N + 1).fill(0);
    // One-step changes, grouped by the current position: below 0, at 0, above 0.
    const cnt = [0, 0, 0];
    const dS = [0, 0, 0];
    const dQ = [0, 0, 0];
    const dM = [0, 0, 0];
    const box = h('div', { class: 'chart-wrap' });
    const tableBox = h('div', { class: 'table-scroll' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('+200 Wege', '+200 paths'), () => run(200), 'btn-primary')),
      h('div', { class: 'chart-title' }, L('Mittelwert über alle Wege', 'Average over all paths')),
      box,
      texLegend([{ cls: 'c-emp', label: T`\(S_n\)` }, { cls: 'c-alt2', label: T`\(S_n^2\)` }, { cls: 'c-alt', label: L(T`\(S_n^2 - n\) (gestrichelt)`, T`\(S_n^2 - n\) (dashed)`) }]),
      h('div', { class: 'chart-title' }, L('Mittlerer Zuwachs im nächsten Schritt, je nach aktueller Lage', 'Average change in the next step, by current position')),
      tableBox, stats, goal);

    function run(m) {
      for (let p = 0; p < m; p += 1) {
        let s = 0;
        for (let n = 0; n < N; n += 1) {
          const x = api.rng.bernoulli(0.5) ? 1 : -1;
          const g = s < 0 ? 0 : s === 0 ? 1 : 2;
          cnt[g] += 1;
          dS[g] += x;
          dQ[g] += 2 * s * x + 1;
          dM[g] += 2 * s * x;
          s += x;
          sumS[n + 1] += s;
          sumQ[n + 1] += s * s;
        }
      }
      paths += m;
      draw();
      if (paths >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const chart = SL.Chart(box, {
        x: [0, N], y: [-4, 22], height: 200, xLabel: L('Schritt n', 'Step n'),
        xTicks: [0, 5, 10, 15, 20], yTicks: [0, 5, 10, 15, 20], yFormat: signed
      });
      chart.hline(0, { cls: 'c-muted' });
      if (paths) {
        const ns = range(0, N);
        chart.line(ns.map((n) => [n, sumS[n] / paths]), { cls: 'c-emp' });
        chart.line(ns.map((n) => [n, sumQ[n] / paths]), { cls: 'c-alt2' });
        polyline(chart, ns.map((n) => [n, sumQ[n] / paths - n]), 'c-alt', 'stroke-dasharray:7 4');
      }
      clear(tableBox);
      const cell = (sum, g) => (cnt[g] ? fixed2(sum[g] / cnt[g]) : '–');
      tableBox.appendChild(SL.ui.statTable(['', T`\(S_n \lt 0\)`, T`\(S_n = 0\)`, T`\(S_n \gt 0\)`], [
        [T`\(S_n\)`, cell(dS, 0), cell(dS, 1), cell(dS, 2)],
        [T`\(S_n^2\)`, cell(dQ, 0), cell(dQ, 1), cell(dQ, 2)],
        [T`\(S_n^2 - n\)`, cell(dM, 0), cell(dM, 1), cell(dM, 2)]
      ]));
      SL.ui.typeset(tableBox);
      stats.textContent = paths
        ? L(paths + ' Wege mit je ' + N + ' Schritten', paths + ' paths of ' + N + ' steps each')
        : L('Noch keine Wege simuliert.', 'No paths simulated yet.');
      goal.textContent = paths < TARGET
        ? L('Noch ' + (TARGET - paths) + ' Wege bis zum Ziel.', (TARGET - paths) + ' more paths to reach the goal.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // Lesson 4: sort stopping rules into allowed (stopping times) and forbidden (they peek ahead).
  const RULES = [
    { ok: true, text: L('Hör auf, sobald du 3 € vorne liegst.', 'Stop as soon as you are €3 up.'),
      why: L('Ob du jetzt 3 € vorne liegst, siehst du an den bisherigen Runden.', 'Whether you are €3 up now you can see from the rounds so far.') },
    { ok: false, text: L('Hör in der Runde auf, in der dein Gewinn unter den ersten 20 Runden am höchsten ist.', 'Stop in the round where your gain is highest among the first 20 rounds.'),
      why: L('Ob das der Höchststand war, zeigt sich erst nach Runde 20.', 'Whether it was the peak only shows after round 20.') },
    { ok: true, text: L('Hör nach genau 10 Runden auf.', 'Stop after exactly 10 rounds.'),
      why: L('Ein fester Zeitpunkt braucht gar keine Information.', 'A fixed time needs no information at all.') },
    { ok: false, text: L('Hör eine Runde vor deinem ersten Verlust auf.', 'Stop one round before your first loss.'),
      why: L('Dafür müsstest du den Ausgang der nächsten Runde kennen.', 'For that you would need to know the outcome of the next round.') },
    { ok: true, text: L('Hör auf, sobald du dreimal hintereinander verloren hast.', 'Stop as soon as you have lost three times in a row.'),
      why: L('Die letzten drei Runden hast du gesehen.', 'You have seen the last three rounds.') },
    { ok: false, text: L('Hör bei deinem letzten Besuch bei 0 vor Runde 20 auf.', 'Stop at your last visit to 0 before round 20.'),
      why: L('Ob es der letzte Besuch war, weißt du erst bei Runde 20.', 'Whether it was the last visit you only know at round 20.') },
    { ok: true, text: L('Hör auf, sobald du 5 € vorne oder 5 € hinten liegst.', 'Stop as soon as you are €5 up or €5 down.'),
      why: L('Beides siehst du am aktuellen Stand.', 'You can see both from the current score.') }
  ];

  function ruleSorter(el, api) {
    let i = 0;
    let right = 0;
    const ruleBox = h('div', { class: 'callout callout-info', 'aria-live': 'polite' });
    const allowBtn = SL.ui.button(L('Erlaubt', 'Allowed'), () => answer(true), 'btn-primary');
    const forbidBtn = SL.ui.button(L('Verboten', 'Forbidden'), () => answer(false));
    const stats = h('p', { class: 'sim-stats' });
    const log = h('div');
    el.append(ruleBox, h('div', { class: 'sim-buttons' }, allowBtn, forbidBtn), stats, log);

    function answer(saysAllowed) {
      if (i >= RULES.length) return;
      const r = RULES[i];
      const ok = saysAllowed === r.ok;
      if (ok) right += 1;
      const verdict = r.ok ? L('erlaubt', 'allowed') : L('verboten', 'forbidden');
      log.insertBefore(h('div', {
        class: 'callout callout-' + (ok ? 'ok' : 'bad'),
        html: '<strong>' + (ok ? '✓ ' : '✗ ') + verdict + ':</strong> ' + r.text + '<br><span class="small">' + r.why + '</span>'
      }), log.firstChild);
      i += 1;
      draw();
      if (i >= RULES.length) api.done();
    }

    function draw() {
      if (i < RULES.length) {
        ruleBox.innerHTML = L('Regel ', 'Rule ') + (i + 1) + L(' von ', ' of ') + RULES.length + ':<br><strong>' + RULES[i].text + '</strong>';
      } else {
        ruleBox.innerHTML = L('Alle Regeln sortiert.', 'All rules sorted.');
        allowBtn.disabled = true;
        forbidBtn.disabled = true;
      }
      stats.textContent = i ? L(right + ' von ' + i + ' richtig', right + ' of ' + i + ' correct') : '';
    }
    draw();
  }

  // Lesson 4: "stop as soon as you are €1 up", at the latest after three rounds – all outcomes.
  const STOP3 = [['K', 1, 1 / 2, T`\(\tfrac12\)`], ['ZKK', 1, 1 / 8, T`\(\tfrac18\)`], ['ZKZ', -1, 1 / 8, T`\(\tfrac18\)`], ['ZZK', -1, 1 / 8, T`\(\tfrac18\)`], ['ZZZ', -3, 1 / 8, T`\(\tfrac18\)`]];
  const STOP3_WIN = STOP3.filter((r) => r[1] === 1).reduce((s, r) => s + r[2], 0);
  const STOP3_MEAN = STOP3.reduce((s, r) => s + r[1] * r[2], 0);
  const STOP3_LOSSES = STOP3.filter((r) => r[1] < 0).reduce((s, r) => s + r[1] * r[2], 0);

  function stop3Table(el) {
    el.appendChild(h('div', {
      class: 'table-scroll',
      html: '<table class="two-way"><thead><tr><th>' + L('Würfe', 'Tosses') + '</th><th>' + L('Ergebnis', 'Result') + '</th><th>' + L('Wahrsch.', 'Prob.') + '</th></tr></thead><tbody>' +
        STOP3.map((r) => '<tr><th>' + coinHtml(r[0]) + '</th><td>' + euro(r[1], true) + '</td><td>' + r[3] + '</td></tr>').join('') + '</tbody></table>'
    }));
  }

  // Lesson 4: the strategy "stop at +1, at the latest after N rounds", played many times.
  const HOOK_WIN = stopAheadWin(10);
  const HOOK_LOSS = Math.round((10 * HOOK_WIN) / (1 - HOOK_WIN)) / 10;
  const WIN100 = stopAheadWin(100);
  const LOSS100 = Math.round((10 * WIN100) / (1 - WIN100)) / 10;

  function stopAheadSim(el, api) {
    const TARGET = 1000;
    let cap = 20;
    let results = [];
    let total = 0;
    const slider = SL.ui.slider({
      label: L('Obergrenze N (Runden)', 'Limit N (rounds)'), min: 5, max: 100, step: 5, value: cap, format: (v) => String(v),
      onInput: (v) => { cap = v; results = []; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('+500 Spiele', '+500 plays'), () => run(500), 'btn-primary')),
      slider.el, box,
      SL.ui.legend([
        { cls: 'c-alt', label: L('mit +1 € beendet (Balken gekappt)', 'ended at +€1 (bar cut off)') },
        { cls: 'c-emp', label: L('übrige Spiele', 'other plays') }
      ]),
      stats, goal);

    function play() {
      let s = 0;
      for (let k = 0; k < cap; k += 1) {
        s += api.rng.bernoulli(0.5) ? 1 : -1;
        if (s === 1) return 1;
      }
      return s;
    }

    function run(m) {
      for (let i = 0; i < m; i += 1) results.push(play());
      total += m;
      draw();
      if (total >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const n = results.length;
      const lo = -Math.max(8, Math.ceil(3 * Math.sqrt(cap)));
      const counts = new Map();
      results.forEach((v) => {
        const k = Math.max(lo, v);
        counts.set(k, (counts.get(k) || 0) + 1);
      });
      const others = [];
      for (let v = lo; v <= 0; v += 1) if (counts.get(v)) others.push({ x: v, y: counts.get(v) / n });
      const winShare = n ? (counts.get(1) || 0) / n : 0;
      const yMax = Math.max(0.05, ...others.map((it) => it.y)) * 1.35;
      const chart = SL.Chart(box, {
        x: [lo - 1, 2.5], y: [0, yMax], height: 190, integerX: true,
        xLabel: L('Ergebnis eines Spiels in €', 'Result of one play in €'), xFormat: signed, yFormat: (v) => pct(v, 0)
      });
      chart.bars(others, { cls: 'c-emp', width: 0.8 });
      if (winShare) {
        chart.bars([{ x: 1, y: winShare }], { cls: 'c-alt', width: 0.8 });
        chart.text(0.5, yMax * 0.88, pct(winShare, 0), { anchor: 'end' });
      }
      const theory = stopAheadWin(cap);
      if (!n) {
        stats.textContent = L('Noch keine Spiele mit N = ' + cap + '.', 'No plays with N = ' + cap + ' yet.');
      } else {
        const mean = results.reduce((a, b) => a + b, 0) / n;
        const rest = results.filter((v) => v !== 1);
        const restMean = rest.length ? rest.reduce((a, b) => a + b, 0) / rest.length : 0;
        stats.textContent = L(n + ' Spiele mit N = ' + cap + '; mit +1 € beendet: ' + pct(winShare, 1) + ' (Theorie ' + pct(theory, 1) + '); Mittel der übrigen: ' + euro(restMean) +
          '; schlimmstes Ergebnis: ' + euro(Math.min(...results)) + '; Mittelwert aller Spiele: ' + euro(mean),
        n + ' plays with N = ' + cap + '; ended at +€1: ' + pct(winShare, 1) + ' (theory ' + pct(theory, 1) + '); average of the others: ' + euro(restMean) +
          '; worst result: ' + euro(Math.min(...results)) + '; average of all plays: ' + euro(mean));
      }
      goal.textContent = total < TARGET
        ? L('Noch ' + (TARGET - total) + ' Spiele bis zum Ziel.', (TARGET - total) + ' more plays to reach the goal.')
        : L('Ziel erreicht – probiere ruhig andere N.', 'Goal reached – feel free to try other values of N.');
    }
    draw();
  }

  // Lesson 5: gambler's ruin with adjustable bounds +b and −a.
  function ruinSim(el, api) {
    const TARGET = 300;
    let a = 3;
    let b = 6;
    let runs = 0;
    let hits = 0;
    let steps = 0;
    let totalRuns = 0;
    let share = [];
    let lastPath = [0];
    const reset = () => {
      runs = 0;
      hits = 0;
      steps = 0;
      share = [];
      lastPath = [0];
      draw();
    };
    const sa = SL.ui.slider({ label: L('Untere Grenze −a: a =', 'Lower bound −a: a ='), min: 1, max: 10, step: 1, value: a, format: (v) => String(v), onInput: (v) => { a = v; reset(); } });
    const sb = SL.ui.slider({ label: L('Obere Grenze +b: b =', 'Upper bound +b: b ='), min: 1, max: 10, step: 1, value: b, format: (v) => String(v), onInput: (v) => { b = v; reset(); } });
    const pathBox = h('div', { class: 'chart-wrap' });
    const shareBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('+100 Läufe', '+100 runs'), () => run(100), 'btn-primary'),
        SL.ui.button(L('1 Lauf', '1 run'), () => run(1))),
      sa.el, sb.el,
      h('div', { class: 'chart-title' }, L('Letzter Lauf', 'Last run')), pathBox,
      h('div', { class: 'chart-title' }, L('Anteil der Läufe, die zuerst +b erreichen', 'Share of runs that reach +b first')), shareBox,
      stats, goal);

    function once() {
      const path = [0];
      let s = 0;
      while (s < b && s > -a) {
        s += api.rng.bernoulli(0.5) ? 1 : -1;
        path.push(s);
      }
      return path;
    }

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const path = once();
        runs += 1;
        totalRuns += 1;
        if (path[path.length - 1] === b) hits += 1;
        steps += path.length - 1;
        share.push(hits / runs);
        lastPath = path;
      }
      draw();
      if (totalRuns >= TARGET) api.done();
    }

    function draw() {
      const theory = a / (a + b);
      clear(pathBox);
      const len = lastPath.length - 1;
      const pc = SL.Chart(pathBox, {
        x: [0, Math.max(10, len)], y: [-a - 1, b + 1], height: 160, integerX: true,
        xLabel: L('Schritt', 'Step'), yTicks: [-a, 0, b], yFormat: signed
      });
      pc.hline(b, { cls: 'c-alt', label: '+' + b }).hline(-a, { cls: 'c-bad', label: signed(-a) });
      const pts = lastPath.map((y, i) => [i, y]);
      pc.line(pts, { cls: 'c-emp' });
      if (len <= 40) pc.dots(pts, { cls: 'c-emp', r: 2.5 });

      clear(shareBox);
      const sc = SL.Chart(shareBox, {
        x: [0, Math.max(10, runs)], y: [0, 1], height: 150, integerX: true,
        xLabel: L('Anzahl Läufe', 'Number of runs'), yTicks: [0, 0.5, 1], yFormat: (v) => pct(v, 0)
      });
      sc.hline(theory, { cls: 'c-theory', label: 'a/(a+b) = ' + pct(theory, 0) });
      const every = Math.max(1, Math.ceil(share.length / 300));
      const line = [];
      share.forEach((v, i) => { if (i % every === 0 || i === share.length - 1) line.push([i + 1, v]); });
      if (line.length) sc.line(line, { cls: 'c-emp' });

      stats.textContent = runs
        ? L(runs + ' Läufe; zuerst +' + b + ': ' + pct(hits / runs, 1) + ' (Theorie a/(a+b) = ' + pct(theory, 1) + '); mittlere Dauer: ' + num(steps / runs, 1) + ' Schritte (Theorie a·b = ' + a * b + ')',
          runs + ' runs; +' + b + ' first: ' + pct(hits / runs, 1) + ' (theory a/(a+b) = ' + pct(theory, 1) + '); mean duration: ' + num(steps / runs, 1) + ' steps (theory a·b = ' + a * b + ')')
        : L('Noch keine Läufe mit a = ' + a + ' und b = ' + b + '.', 'No runs with a = ' + a + ' and b = ' + b + ' yet.');
      goal.textContent = totalRuns < TARGET
        ? L('Noch ' + (TARGET - totalRuns) + ' Läufe bis zum Ziel.', (TARGET - totalRuns) + ' more runs to reach the goal.')
        : L('Ziel erreicht – probiere ruhig andere Grenzen.', 'Goal reached – feel free to try other bounds.');
    }
    draw();
  }

  // ---------- Lesson 1: the simple random walk ----------

  const HOOK_PATH = [1, 1, -1, 1];
  const ZERO4 = binom(4, 2);
  const ZERO6 = binom(6, 3) / 64;

  SL.registerCardLesson({
    id: 'sp6-irrfahrt',
    area: AREA,
    level: 6,
    order: 1,
    title: L('Die einfache Irrfahrt', 'The simple random walk'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du wirfst 100-mal eine faire Münze. Bei Kopf gehst du einen Schritt nach oben, bei Zahl einen nach unten. Wie weit von deinem Startpunkt landest du typischerweise?</p>',
          '<p>You toss a fair coin 100 times. On heads you take one step up, on tails one step down. How far from your starting point do you typically end up?</p>'),
        options: [
          { value: 'zero', label: L('Ganz nah bei 0 – Auf und Ab gleichen sich aus', 'Very close to 0 – the ups and downs cancel out'),
            why: L('Im Mittel gleichen sie sich aus – aber selten genau. Wie groß die typische Abweichung ist, findest du gleich heraus.', 'On average they cancel – but rarely exactly. You’ll soon find out how large the typical deviation is.') },
          { value: 'ten', label: L('Etwa 10 Schritte daneben', 'About 10 steps away'),
            why: L('Ein guter Riecher – woher die 10 kommt, rechnest du in dieser Lektion aus.', 'Good instinct – you’ll work out where the 10 comes from in this lesson.') },
          { value: 'fifty', label: L('Etwa 50 Schritte daneben', 'About 50 steps away'),
            why: L('Dafür müssten drei Viertel der Würfe gleich ausfallen. Das ist extrem unwahrscheinlich.', 'For that, three quarters of the tosses would have to come out the same. That is extremely unlikely.') }
        ],
        explain: L('Wir bauen die Antwort in kleinen Schritten auf – zuerst mit nur wenigen Würfen.', 'We’ll build up the answer in small steps – first with just a few tosses.')
      },
      {
        type: 'number',
        body: L('<p>Du startest bei 0. Die Münze zeigt nacheinander ' + coinHtml('KKZK') + '. Wo stehst du nach diesen vier Schritten?</p>',
          '<p>You start at 0. The coin shows ' + coinHtml('KKZK') + ' in this order. Where are you after these four steps?</p>'),
        answer: 2,
        tol: INT,
        percentHint: false,
        hint: L('Jeder Kopf: +1. Jede Zahl: −1.', 'Each heads: +1. Each tails: −1.'),
        mistakes: [
          { value: 3, message: L('Du hast nur die Köpfe gezählt. Die Zahl führt einen Schritt nach unten.', 'You only counted the heads. The tails takes you one step down.') },
          { value: 4, message: L('Nicht jeder Wurf geht nach oben – der dritte war Zahl.', 'Not every toss goes up – the third one was tails.') }
        ],
        explain: L(T`<p>Drei Schritte hoch, einer runter: \(3 - 1 = 2\). Wir schreiben \(S_n\) für die Position nach n Schritten, hier also \(S_4 = 2\). Die ganze Folge \(S_0 = 0, S_1, S_2, \dots\) heißt <strong>Irrfahrt</strong>.</p>`,
          T`<p>Three steps up, one down: \(3 - 1 = 2\). We write \(S_n\) for the position after n steps, so here \(S_4 = 2\). The whole sequence \(S_0 = 0, S_1, S_2, \dots\) is called a <strong>random walk</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Hier ist dein Weg als Bild. Jeder Schritt \(X_i\) ist \(+1\) (Kopf) oder \(-1\) (Zahl), und die Position ist die Summe der Schritte: \(S_n = X_1 + \dots + X_n\).</p><p>Welche Werte kann \(S_3\) annehmen?</p>`,
          T`<p>Here is your path as a picture. Each step \(X_i\) is \(+1\) (heads) or \(-1\) (tails), and the position is the sum of the steps: \(S_n = X_1 + \dots + X_n\).</p><p>Which values can \(S_3\) take?</p>`),
        widget: (el) => pathChart(el, HOOK_PATH, 4, { labels: true, height: 160 }),
        options: [
          { value: 'odd', label: T`\(-3,\ -1,\ 1,\ 3\)` },
          { value: 'all', label: T`\(-3,\ -2,\ -1,\ 0,\ 1,\ 2,\ 3\)`,
            why: L('Jeder Schritt ändert die Position um 1, also wechselt sie bei jedem Schritt zwischen gerade und ungerade. Nach drei Schritten ist sie ungerade.', 'Each step changes the position by 1, so it switches between even and odd at every step. After three steps it is odd.') },
          { value: 'pos', label: T`\(0,\ 1,\ 2,\ 3\)`, why: L('Es geht auch nach unten: Dreimal Zahl ergibt −3.', 'The walk can go down too: three tails give −3.') }
        ],
        answer: 'odd',
        explain: L(T`<p>\(S_3\) ist \(3, 1, -1\) oder \(-3\) – je nachdem, wie viele der drei Schritte nach oben gehen. Nach einer geraden Zahl von Schritten ist die Position gerade, nach einer ungeraden ungerade.</p>`,
          T`<p>\(S_3\) is \(3, 1, -1\) or \(-3\) – depending on how many of the three steps go up. After an even number of steps the position is even, after an odd number it is odd.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei vier Würfen gibt es \(2^4 = 16\) gleich wahrscheinliche Wege. Wie viele davon enden wieder bei 0?</p>`,
          T`<p>With four tosses there are \(2^4 = 16\) equally likely paths. How many of them end at 0 again?</p>`),
        answer: ZERO4,
        tol: INT,
        percentHint: false,
        hint: L('Ein Weg endet bei 0, wenn er gleich oft nach oben wie nach unten geht.', 'A path ends at 0 if it goes up as often as down.'),
        mistakes: [
          { value: 2, message: L('KKZZ und ZZKK sind nicht die einzigen – auch KZKZ, KZZK, ZKKZ und ZKZK enden bei 0.', 'HHTT and TTHH are not the only ones – HTHT, HTTH, THHT and THTH end at 0 too.') },
          { value: 4, message: L('Zähle noch einmal: Die zwei Schritte nach oben können an jeder von 4 · 3 / 2 Stellenpaaren liegen.', 'Count again: the two up-steps can sit at any of 4 · 3 / 2 pairs of places.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Schritte nach oben hat ein Weg, der nach vier Schritten bei 0 endet?</p>', '<p>How many up-steps does a path have that ends at 0 after four steps?</p>'),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 4, label: '4' }],
          answer: 2,
          explain: L('Zweimal hoch, zweimal runter. Zähle jetzt, an welchen zwei der vier Stellen die Schritte nach oben liegen können.', 'Twice up, twice down. Now count in how many ways the two up-steps can sit among the four places.')
        },
        explain: L(T`<p>Zwei der vier Schritte gehen nach oben: \(\binom{4}{2} = ${ZERO4}\) Wege. Also \(P(S_4 = 0) = \tfrac{${ZERO4}}{16} = ${tex(ZERO4 / 16)}\) – selbst die häufigste Endposition hat weniger als die Hälfte.</p>`,
          T`<p>Two of the four steps go up: \(\binom{4}{2} = ${ZERO4}\) paths. So \(P(S_4 = 0) = \tfrac{${ZERO4}}{16} = ${tex(ZERO4 / 16)}\) – even the most likely end position has less than half.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein einzelner Schritt hat \(E[X_i] = \tfrac12 \cdot (+1) + \tfrac12 \cdot (-1) = 0\). Wie groß ist dann \(E[S_{10}]\)?</p>`,
          T`<p>A single step has \(E[X_i] = \tfrac12 \cdot (+1) + \tfrac12 \cdot (-1) = 0\). So what is \(E[S_{10}]\)?</p>`),
        options: [
          { value: 0, label: '0' },
          { value: 5, label: '5', why: L('5 ist die erwartete Anzahl Köpfe. Jedem erwarteten Kopf steht aber eine erwartete Zahl gegenüber.', '5 is the expected number of heads. But each expected head is matched by an expected tail.') },
          { value: 10, label: '10', why: L('10 wäre richtig, wenn jeder Schritt nach oben ginge.', '10 would be right if every step went up.') }
        ],
        answer: 0,
        layout: 'grid',
        explain: L(T`<p>Linearität: \(E[S_{10}] = E[X_1] + \dots + E[X_{10}] = 0\). Allgemein ist \(E[S_n] = 0\) für jedes n – im Mittel bleibt die Irrfahrt am Start.</p>`,
          T`<p>Linearity: \(E[S_{10}] = E[X_1] + \dots + E[X_{10}] = 0\). In general \(E[S_n] = 0\) for every n – on average the walk stays at the start.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jeder Schritt ist \(\pm 1\), also ist immer \(X_i^2 = 1\) und \(\operatorname{Var}(X_i) = E[X_i^2] - 0^2 = 1\). Die Schritte sind unabhängig. Wie groß ist \(\operatorname{Var}(S_{100})\)?</p>`,
          T`<p>Each step is \(\pm 1\), so always \(X_i^2 = 1\) and \(\operatorname{Var}(X_i) = E[X_i^2] - 0^2 = 1\). The steps are independent. What is \(\operatorname{Var}(S_{100})\)?</p>`),
        answer: 100,
        tol: INT,
        percentHint: false,
        hint: L('Bei unabhängigen Zufallsvariablen addieren sich die Varianzen (Wahrscheinlichkeit 7).', 'For independent random variables the variances add (Probability 7).'),
        mistakes: [
          { value: 10, message: L('10 ist die Standardabweichung. Gefragt ist die Varianz.', '10 is the standard deviation. The question asks for the variance.') },
          { value: 0, message: L('Der Erwartungswert ist 0, die Streuung aber nicht.', 'The expectation is 0, but the spread is not.') },
          { value: 10000, message: L(T`Die Varianzen addieren sich: \(100 \cdot 1\), nicht \(100^2\).`, T`The variances add: \(100 \cdot 1\), not \(100^2\).`) }
        ],
        scaffold: {
          body: L(T`<p>Fang klein an: Wie groß ist \(\operatorname{Var}(S_2) = \operatorname{Var}(X_1 + X_2)\)?</p>`, T`<p>Start small: what is \(\operatorname{Var}(S_2) = \operatorname{Var}(X_1 + X_2)\)?</p>`),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 4, label: '4' }],
          answer: 2,
          explain: L(T`\(\operatorname{Var}(X_1) + \operatorname{Var}(X_2) = 1 + 1 = 2\).`, T`\(\operatorname{Var}(X_1) + \operatorname{Var}(X_2) = 1 + 1 = 2\).`)
        },
        explain: L(T`<p>\(\operatorname{Var}(S_{100}) = 100 \cdot 1 = 100\). Allgemein ist \(\operatorname{Var}(S_n) = n\).</p>`,
          T`<p>\(\operatorname{Var}(S_{100}) = 100 \cdot 1 = 100\). In general \(\operatorname{Var}(S_n) = n\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Faire Irrfahrt: \(S_{100}\) ist die Position nach 100 unabhängigen Schritten \(\pm 1\); \(E[S_{100}] = 0\) und \(\operatorname{Var}(S_{100}) = 100\).`,
          T`Fair random walk: \(S_{100}\) is the position after 100 independent steps \(\pm 1\); \(E[S_{100}] = 0\) and \(\operatorname{Var}(S_{100}) = 100\).`),
        body: L(T`<p>Die Standardabweichung misst den typischen Abstand vom Mittelwert. Wie groß ist sie für \(S_{100}\)?</p>`,
          T`<p>The standard deviation measures the typical distance from the mean. What is it for \(S_{100}\)?</p>`),
        answer: 10,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 100, message: L('Das ist die Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the variance. The standard deviation is its square root.') },
          { value: 50, message: L('Die Hälfte der Schritte wäre viel zu weit – die Schritte heben sich zum größten Teil auf.', 'Half the steps would be far too much – most of the steps cancel each other out.') }
        ],
        explain: L(T`<p>\(\sqrt{100} = 10\) – die 10 vom Anfang. Allgemein hat \(S_n\) die Standardabweichung \(\sqrt n\): Die Irrfahrt entfernt sich typischerweise \(\sqrt n\) Schritte vom Start, nicht n.</p>`,
          T`<p>\(\sqrt{100} = 10\) – the 10 from the start. In general \(S_n\) has standard deviation \(\sqrt n\): the walk typically moves \(\sqrt n\) steps away from the start, not n.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Prüfe es an vielen Wegen mit je 100 Schritten. Das orange Band reicht von \(-\sqrt n\) bis \(+\sqrt n\). Erzeuge mindestens 60 Wege.</p>`,
          T`<p>Check it on many paths of 100 steps each. The orange band runs from \(-\sqrt n\) to \(+\sqrt n\). Generate at least 60 paths.</p>`),
        widget: manyPaths,
        explain: L('Die Wolke der Wege wird breiter – aber nicht gleichmäßig schnell: Anfangs wächst das Band rasch, später immer langsamer. Rund drei Viertel der Wege enden innerhalb von ±10.',
          'The cloud of paths widens – but not at a constant rate: at first the band grows quickly, later ever more slowly. About three quarters of the paths end within ±10.')
      },
      {
        type: 'choice',
        given: L(T`Das Band reicht nach \(n\) Schritten von \(-\sqrt n\) bis \(+\sqrt n\).`,
          T`After \(n\) steps the band reaches from \(-\sqrt n\) to \(+\sqrt n\).`),
        body: L(T`<p>Nach 25 Schritten reicht das Band bis \(\pm 5\), nach 100 Schritten bis \(\pm 10\). Nach wie vielen Schritten reicht es bis \(\pm 20\)?</p>`,
          T`<p>After 25 steps the band reaches \(\pm 5\), after 100 steps \(\pm 10\). After how many steps does it reach \(\pm 20\)?</p>`),
        options: [
          { value: 200, label: '200', why: L(T`Doppelt so viele Schritte ergeben nur das \(\sqrt 2\)-Fache, etwa \(\pm 14\).`, T`Twice as many steps give only \(\sqrt 2\) times as much, about \(\pm 14\).`) },
          { value: 400, label: '400' },
          { value: 1000, label: '1000', why: L(T`\(\sqrt{1000} \approx 31{,}6\) – da ist das Band schon weiter.`, T`\(\sqrt{1000} \approx 31.6\) – by then the band is already wider.`) }
        ],
        answer: 400,
        layout: 'grid',
        explain: L(T`<p>\(\sqrt{400} = 20\). Für den doppelten typischen Abstand brauchst du viermal so viele Schritte – dasselbe \(\sqrt n\)-Gesetz wie bei Summen in Wahrscheinlichkeit 7.</p>`,
          T`<p>\(\sqrt{400} = 20\). To double the typical distance you need four times as many steps – the same \(\sqrt n\) law as for sums in Probability 7.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Der Mittelkurs einer Aktie springt bei jeder Änderung um einen Tick nach oben oder unten, beides gleich wahrscheinlich und unabhängig. Wie groß ist die Standardabweichung der Kursänderung nach 400 Änderungen, in Ticks?</p>',
          '<p>The mid-price of a stock jumps one tick up or down at every change, both equally likely and independent. What is the standard deviation of the price change after 400 changes, in ticks?</p>'),
        answer: 20,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 400, message: L('Das ist die Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the variance. The standard deviation is its square root.') },
          { value: 200, message: L('Die Schritte heben sich größtenteils auf – der typische Abstand wächst wie die Wurzel.', 'Most of the steps cancel out – the typical distance grows like the square root.') }
        ],
        explain: L(T`<p>\(\sqrt{400} = 20\) Ticks. Für einen Market Maker heißt das: Inventar, das er hält, ist nach 400 Kursänderungen typischerweise 20 Ticks pro Stück mehr oder weniger wert – obwohl sich der Kurs im Mittel nicht bewegt.</p>`,
          T`<p>\(\sqrt{400} = 20\) ticks. For a market maker this means: inventory he holds is typically worth 20 ticks per unit more or less after 400 price changes – although on average the price does not move.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        given: L(T`Faire Irrfahrt: Start bei \(S_0 = 0\), jeder Schritt unabhängig \(+1\) oder \(-1\), je mit Wahrscheinlichkeit \(\tfrac12\).`,
          T`Fair random walk: start at \(S_0 = 0\), each step independently \(+1\) or \(-1\), each with probability \(\tfrac12\).`),
        body: L(T`<p>Wie wahrscheinlich steht die Irrfahrt nach 6 Schritten wieder bei 0, also wie groß ist \(P(S_6 = 0)\)?</p>`,
          T`<p>How likely is the walk to be back at 0 after 6 steps – that is, what is \(P(S_6 = 0)\)?</p>`),
        answer: ZERO6,
        answerText: L('20/64 ≈ 0,313', '20/64 ≈ 0.313'),
        mistakes: [
          { value: 1 / 64, message: L('Nicht nur ein Weg endet bei 0 – zähle alle mit dreimal hoch und dreimal runter.', 'Not just one path ends at 0 – count all with three ups and three downs.') },
          { value: 1 / 7, message: L('Die 7 möglichen Endpositionen sind nicht gleich wahrscheinlich.', 'The 7 possible end positions are not equally likely.') }
        ],
        explain: L(T`<p>Dreimal hoch, dreimal runter: \(\binom{6}{3} = 20\) von \(2^6 = 64\) Wegen, also \(\tfrac{20}{64} \approx ${tex(ZERO6, 3)}\).</p>`,
          T`<p>Three up, three down: \(\binom{6}{3} = 20\) of \(2^6 = 64\) paths, so \(\tfrac{20}{64} \approx ${tex(ZERO6, 3)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2: information over time ----------

  const P_UP2 = 0.5 * 0.5;
  const P_STAY2 = 2 * 0.5 * 0.5;
  const E_S6 = 4 * P_UP2 + 2 * P_STAY2 + 0 * P_UP2;
  const P_PLUS1_IN3 = binom(3, 2) / 8;

  SL.registerCardLesson({
    id: 'sp6-information',
    area: AREA,
    level: 6,
    order: 2,
    title: L('Information über die Zeit', 'Information over time'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Eine faire Irrfahrt steht nach vier Schritten bei \(S_4 = 2\). Den Rest kennst du noch nicht. Wo erwartest du sie nach 10 Schritten?</p>`,
          T`<p>A fair random walk is at \(S_4 = 2\) after four steps. You don’t know the rest yet. Where do you expect it after 10 steps?</p>`),
        widget: (el) => pathChart(el, HOOK_PATH, 10),
        options: [
          { value: 'two', label: L('Etwa bei 2', 'Around 2'), why: L('Diese Antwort begründen wir gleich.', 'We’ll justify this answer shortly.') },
          { value: 'zero', label: L('Etwa bei 0 – sie kehrt zum Start zurück', 'Around 0 – it returns to the start'),
            why: L('Ein verbreitetes Gefühl. Aber die Münze weiß nicht, wo die Irrfahrt steht – nichts zieht sie zurück.', 'A common feeling. But the coin doesn’t know where the walk is – nothing pulls it back.') },
          { value: 'more', label: L('Über 2 – sie ist auf einem Lauf', 'Above 2 – it is on a run'),
            why: L('Auch Läufe kennt die Münze nicht: Jeder Wurf ist unabhängig von den vorherigen.', 'The coin knows no runs either: every toss is independent of the previous ones.') }
        ],
        explain: L('Um das sauber zu beantworten, müssen wir genau sagen, was du zu einem Zeitpunkt weißt – und was nicht.', 'To answer this properly, we need to say exactly what you know at a given time – and what you don’t.')
      },
      {
        type: 'choice',
        body: L('<p>Du hast die Irrfahrt bis Schritt 4 beobachtet. Was weißt du jetzt?</p>', '<p>You have watched the walk up to step 4. What do you know now?</p>'),
        options: [
          { value: 'past', label: L(T`Alle bisherigen Schritte \(X_1, \dots, X_4\) – also den ganzen bisherigen Weg`, T`All steps so far, \(X_1, \dots, X_4\) – that is, the whole path so far`) },
          { value: 'now', label: L(T`Nur die aktuelle Position \(S_4\)`, T`Only the current position \(S_4\)`),
            why: L('Du hast jeden Schritt gesehen und vergisst ihn nicht – du kennst mehr als nur den Endpunkt.', 'You saw every step and don’t forget it – you know more than just the end point.') },
          { value: 'all', label: L(T`Alle Schritte \(X_1, \dots, X_{10}\)`, T`All steps \(X_1, \dots, X_{10}\)`),
            why: L('Die Schritte 5 bis 10 sind noch nicht geworfen.', 'Steps 5 to 10 have not been tossed yet.') }
        ],
        answer: 'past',
        explain: L(T`<p>Die Information zur Zeit n ist alles, was bis n passiert ist: \(X_1, \dots, X_n\), oder gleichwertig \(S_0, \dots, S_n\). Man schreibt dafür kurz \(\mathcal F_n\) (lies: „F n“). Die Folge \(\mathcal F_0, \mathcal F_1, \dots\) heißt <strong>Filtration</strong>.</p>`,
          T`<p>The information at time n is everything that has happened up to n: \(X_1, \dots, X_n\), or equivalently \(S_0, \dots, S_n\). It is written \(\mathcal F_n\) for short (read: “F n”). The sequence \(\mathcal F_0, \mathcal F_1, \dots\) is called a <strong>filtration</strong>.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt erlebst du eine Irrfahrt live: Du siehst immer nur die Vergangenheit. Mach mindestens 8 Schritte und achte darauf, was du jeweils schon weißt.</p>',
          '<p>Now you experience a random walk live: you only ever see the past. Take at least 8 steps and watch what you know at each point.</p>'),
        widget: stepWalk,
        explain: L('Mit jedem Schritt wächst dein Wissen um genau einen Münzwurf. Die Zukunft bleibt grau – du kannst sie nur mit Wahrscheinlichkeiten beschreiben.',
          'With each step your knowledge grows by exactly one coin toss. The future stays grey – you can only describe it with probabilities.')
      },
      {
        type: 'choice',
        body: L('<p>Du stehst bei Schritt 5. Welche Frage kannst du jetzt schon sicher mit Ja oder Nein beantworten?</p>',
          '<p>You are at step 5. Which question can you already answer with a sure yes or no?</p>'),
        options: [
          { value: 'max', label: L('War die Irrfahrt bis Schritt 5 schon einmal bei +2?', 'Has the walk been at +2 at some point up to step 5?') },
          { value: 'future', label: L(T`Ist \(S_8 > 0\)?`, T`Is \(S_8 > 0\)?`), why: L('Die Schritte 6 bis 8 sind noch offen.', 'Steps 6 to 8 are still open.') },
          { value: 'next', label: L('Geht Schritt 6 nach oben?', 'Will step 6 go up?'), why: L('Der nächste Münzwurf ist noch nicht gefallen – er liegt in der Zukunft.', 'The next toss has not happened yet – it lies in the future.') }
        ],
        answer: 'max',
        explain: L(T`<p>Ob die Irrfahrt bis Schritt 5 schon bei +2 war, siehst du am bisherigen Weg. Solche Ereignisse sind „bis zur Zeit 5 entschieden“ – sie gehören zur Information \(\mathcal F_5\).</p>`,
          T`<p>Whether the walk has been at +2 up to step 5 you can see from the path so far. Such events are “decided by time 5” – they belong to the information \(\mathcal F_5\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zur Zeit 3 weißt du, ob \(S_3 = 1\) ist. Weißt du es zur Zeit 7 noch?</p>`, T`<p>At time 3 you know whether \(S_3 = 1\). Do you still know it at time 7?</p>`),
        options: [
          { value: 'yes', label: L('Ja – Information geht nicht verloren', 'Yes – information is not lost') },
          { value: 'no', label: L(T`Nein – zur Zeit 7 kennst du nur \(S_7\)`, T`No – at time 7 you only know \(S_7\)`),
            why: L('Du hast den ganzen Weg gesehen. Was du zur Zeit 3 wusstest, weißt du später immer noch.', 'You have seen the whole path. Whatever you knew at time 3 you still know later.') },
          { value: 'maybe', label: L(T`Nur wenn \(S_7 = S_3\) ist`, T`Only if \(S_7 = S_3\)`),
            why: L('Ob die Irrfahrt später woanders steht, ändert nichts an dem, was du über Zeit 3 weißt.', 'Where the walk is later changes nothing about what you know about time 3.') }
        ],
        answer: 'yes',
        explain: L(T`<p>Information wächst nur: Alles aus \(\mathcal F_3\) steckt auch in \(\mathcal F_7\). Eine Filtration ist eine wachsende Folge von Informationen.</p>`,
          T`<p>Information only grows: everything in \(\mathcal F_3\) is also in \(\mathcal F_7\). A filtration is a growing sequence of information.</p>`)
      },
      {
        type: 'number',
        given: L(T`Faire Irrfahrt: jeder Schritt unabhängig \(+1\) oder \(-1\), je mit Wahrscheinlichkeit \(\tfrac12\).`,
          T`Fair random walk: each step independently \(+1\) or \(-1\), each with probability \(\tfrac12\).`),
        body: L(T`<p>Zurück zum Anfang: \(S_4 = 2\). Wie wahrscheinlich ist \(S_6 = 4\)?</p>`, T`<p>Back to the start: \(S_4 = 2\). How likely is \(S_6 = 4\)?</p>`),
        widget: (el) => pathChart(el, HOOK_PATH, 6),
        answer: P_UP2,
        answerText: L('1/4 = 0,25', '1/4 = 0.25'),
        hint: L('Was müssen die Schritte 5 und 6 tun?', 'What must steps 5 and 6 do?'),
        mistakes: [
          { value: 0.5, message: L('Ein Schritt nach oben reicht nicht: Von 2 nach 4 braucht es zwei.', 'One step up is not enough: from 2 to 4 takes two.') },
          { value: 1 / 64, message: L('Die ersten vier Schritte sind schon bekannt – zufällig sind nur noch die zwei neuen.', 'The first four steps are already known – only the two new ones are still random.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der zwei neuen Schritte müssen nach oben gehen, damit die Irrfahrt von 2 auf 4 kommt?</p>', '<p>How many of the two new steps must go up for the walk to get from 2 to 4?</p>'),
          options: [{ value: 0, label: '0' }, { value: 1, label: '1' }, { value: 2, label: '2' }],
          answer: 2,
          explain: L(T`Beide – das hat die Wahrscheinlichkeit \(\tfrac12 \cdot \tfrac12\).`, T`Both – which has probability \(\tfrac12 \cdot \tfrac12\).`)
        },
        explain: L(T`<p>Beide neuen Schritte nach oben: \(\tfrac12 \cdot \tfrac12 = \tfrac14\). Als bedingte Wahrscheinlichkeit: \(P(S_6 = 4 \mid S_4 = 2) = \tfrac14\).</p>`,
          T`<p>Both new steps up: \(\tfrac12 \cdot \tfrac12 = \tfrac14\). As a conditional probability: \(P(S_6 = 4 \mid S_4 = 2) = \tfrac14\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Faire Irrfahrt: jeder Schritt unabhängig \(+1\) oder \(-1\), je mit Wahrscheinlichkeit \(\tfrac12\).`,
          T`Fair random walk: each step independently \(+1\) or \(-1\), each with probability \(\tfrac12\).`),
        body: L(T`<p>Und wie wahrscheinlich ist \(S_6 = 2\), gegeben \(S_4 = 2\)?</p>`, T`<p>And how likely is \(S_6 = 2\), given \(S_4 = 2\)?</p>`),
        answer: P_STAY2,
        answerText: L('1/2 = 0,5', '1/2 = 0.5'),
        mistakes: [
          { value: 0.25, message: L('Es gibt zwei Möglichkeiten: erst hoch, dann runter – oder umgekehrt.', 'There are two ways: up then down – or the other way round.') }
        ],
        explain: L(T`<p>Hoch-runter oder runter-hoch: \(\tfrac14 + \tfrac14 = \tfrac12\). Bleibt \(S_6 = 0\) (zweimal runter) mit \(\tfrac14\).</p>`,
          T`<p>Up-down or down-up: \(\tfrac14 + \tfrac14 = \tfrac12\). That leaves \(S_6 = 0\) (down twice) with \(\tfrac14\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(S_6\) ist also 4, 2 oder 0 mit den Wahrscheinlichkeiten \(\tfrac14, \tfrac12, \tfrac14\). Wie groß ist der bedingte Erwartungswert \(E[S_6 \mid S_4 = 2]\)?</p>`,
          T`<p>So \(S_6\) is 4, 2 or 0 with probabilities \(\tfrac14, \tfrac12, \tfrac14\). What is the conditional expectation \(E[S_6 \mid S_4 = 2]\)?</p>`),
        answer: E_S6,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Die Irrfahrt wird nicht zum Start zurückgezogen. Gewichte jeden Wert mit seiner Wahrscheinlichkeit.', 'The walk is not pulled back to the start. Weight each value by its probability.') },
          { value: 3, message: L('Das ist der Mittelwert von 4 und 2. Die 0 gehört auch dazu, und die 2 ist doppelt so wahrscheinlich.', 'That is the mean of 4 and 2. The 0 belongs too, and the 2 is twice as likely.') },
          { value: 6, message: L('Du hast die Werte addiert, ohne sie mit ihren Wahrscheinlichkeiten zu gewichten.', 'You added the values without weighting them by their probabilities.') }
        ],
        scaffold: {
          body: L('<p>Welche Rechnung ist richtig?</p>', '<p>Which calculation is right?</p>'),
          options: [
            { value: 'w', label: T`\(4 \cdot \tfrac14 + 2 \cdot \tfrac12 + 0 \cdot \tfrac14\)` },
            { value: 'u', label: T`\(\tfrac{4 + 2 + 0}{3}\)`, why: L('Die drei Werte sind nicht gleich wahrscheinlich.', 'The three values are not equally likely.') }
          ],
          answer: 'w',
          explain: L('Genau: jeden Wert mit seiner bedingten Wahrscheinlichkeit gewichten.', 'Exactly: weight each value by its conditional probability.')
        },
        explain: L(T`<p>\(4 \cdot \tfrac14 + 2 \cdot \tfrac12 + 0 \cdot \tfrac14 = ${E_S6}\). Die beste Vorhersage ist die aktuelle Position, denn die zwei neuen Schritte tragen im Mittel 0 bei: \(E[S_6 \mid S_4 = 2] = 2 + E[X_5 + X_6] = 2\).</p>`,
          T`<p>\(4 \cdot \tfrac14 + 2 \cdot \tfrac12 + 0 \cdot \tfrac14 = ${E_S6}\). The best forecast is the current position, because the two new steps add 0 on average: \(E[S_6 \mid S_4 = 2] = 2 + E[X_5 + X_6] = 2\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zwei Wege kommen beide bei \(S_4 = 2\) an: ↑↑↓↑ und ↓↑↑↑. Unterscheiden sich die Vorhersagen für \(S_6\)?</p>`,
          T`<p>Two paths both arrive at \(S_4 = 2\): ↑↑↓↑ and ↓↑↑↑. Do the forecasts for \(S_6\) differ?</p>`),
        options: [
          { value: 'same', label: L('Nein – die neuen Schritte sind unabhängig vom bisherigen Weg, nur die Position zählt', 'No – the new steps are independent of the path so far; only the position counts') },
          { value: 'late', label: L('Ja – der zweite Weg ging zuletzt dreimal hoch, also eher weiter hoch', 'Yes – the second path went up three times at the end, so it will likely keep rising'),
            why: L('Das wäre ein „Lauf“. Die Münzwürfe sind aber unabhängig – die Vergangenheit ändert die Zukunft nicht.', 'That would be a “run”. But the tosses are independent – the past does not change the future.') },
          { value: 'due', label: L('Ja – beim zweiten Weg ist jetzt ein Schritt nach unten „fällig“', 'Yes – the second path is now “due” a step down'),
            why: L('Das ist der Spielerfehlschluss aus Wahrscheinlichkeit 1: Die Münze holt nichts nach.', 'That is the gambler’s fallacy from Probability 1: the coin doesn’t catch up on anything.') }
        ],
        answer: 'same',
        explain: L(T`<p>Für die Vorhersage zählt nur, wo die Irrfahrt jetzt steht – die Markov-Eigenschaft aus Prozesse 4: Die Irrfahrt ist eine Markov-Kette auf den ganzen Zahlen. Darum gilt \(E[S_6 \mid \mathcal F_4] = S_4\), egal wie der Weg aussah.</p>`,
          T`<p>For the forecast only the current position counts – the Markov property from Processes 4: the walk is a Markov chain on the integers. That is why \(E[S_6 \mid \mathcal F_4] = S_4\), whatever the path looked like.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Market Maker beobachtet sein Inventar laufend. Um 10:00 Uhr soll eine Regel entscheiden, ob er seinen Spread verbreitert. Welche Regel lässt sich um 10:00 Uhr tatsächlich ausführen?</p>',
          '<p>A market maker watches his inventory continuously. At 10:00 a rule is to decide whether he widens his spread. Which rule can actually be carried out at 10:00?</p>'),
        options: [
          { value: 'now', label: L('Verbreitern, wenn das Inventar um 10:00 über 5 Stück liegt', 'Widen if the inventory at 10:00 is above 5 units') },
          { value: 'future', label: L('Verbreitern, wenn der Kurs in der nächsten Minute fällt', 'Widen if the price falls during the next minute'),
            why: L('Um 10:00 Uhr weiß niemand, wie sich der Kurs in der nächsten Minute bewegt – die Regel braucht die Zukunft.', 'At 10:00 nobody knows how the price will move in the next minute – the rule needs the future.') },
          { value: 'high', label: L('Verbreitern, wenn um 10:00 das Tageshoch des Inventars erreicht ist', 'Widen if the inventory is at its high of the day at 10:00'),
            why: L('Ob 10:00 Uhr das Tageshoch ist, entscheidet sich erst am Abend.', 'Whether 10:00 is the high of the day is only decided in the evening.') }
        ],
        answer: 'now',
        explain: L(T`<p>Eine Handelsregel darf zur Zeit n nur \(\mathcal F_n\) benutzen – sonst ist sie ein Blick in die Zukunft, den es in Wirklichkeit nicht gibt. Diese Idee wird bei den Stoppzeiten wichtig.</p>`,
          T`<p>A trading rule may use only \(\mathcal F_n\) at time n – otherwise it is a peek into the future, which does not exist in reality. This idea becomes important for stopping times.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine faire Irrfahrt steht nach 10 Schritten bei \(S_{10} = -4\). Wie groß ist \(E[S_{14} \mid \mathcal F_{10}]\)?</p>`,
          T`<p>A fair random walk is at \(S_{10} = -4\) after 10 steps. What is \(E[S_{14} \mid \mathcal F_{10}]\)?</p>`),
        answer: -4,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Nichts zieht die Irrfahrt zum Start zurück.', 'Nothing pulls the walk back to the start.') },
          { value: -4 * 14 / 10, message: L('Der bisherige Trend setzt sich nicht fort: Jeder neue Schritt hat Erwartungswert 0.', 'The trend so far does not continue: every new step has expected value 0.') }
        ],
        explain: L(T`<p>\(E[S_{14} \mid \mathcal F_{10}] = S_{10} + E[X_{11} + \dots + X_{14}] = -4 + 0 = -4\).</p>`,
          T`<p>\(E[S_{14} \mid \mathcal F_{10}] = S_{10} + E[X_{11} + \dots + X_{14}] = -4 + 0 = -4\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine faire Irrfahrt steht bei \(S_5 = 1\). Wie wahrscheinlich ist \(S_8 = 2\)?</p>`, T`<p>A fair random walk is at \(S_5 = 1\). How likely is \(S_8 = 2\)?</p>`),
        answer: P_PLUS1_IN3,
        answerText: L('3/8 = 0,375', '3/8 = 0.375'),
        mistakes: [
          { value: 1 / 8, message: L('Zweimal hoch und einmal runter geht in drei verschiedenen Reihenfolgen.', 'Two ups and one down can come in three different orders.') },
          { value: 0.5, message: L('Es kommen drei neue Schritte, nicht einer.', 'Three new steps come, not one.') }
        ],
        explain: L(T`<p>In drei Schritten von 1 nach 2: zweimal hoch, einmal runter. Das geht auf \(\binom{3}{2} = 3\) von \(2^3 = 8\) Arten, also \(\tfrac38\). Die ersten fünf Schritte spielen keine Rolle mehr.</p>`,
          T`<p>From 1 to 2 in three steps: twice up, once down. That works in \(\binom{3}{2} = 3\) of \(2^3 = 8\) ways, so \(\tfrac38\). The first five steps no longer matter.</p>`)
      }
    ]
  });

  // ---------- Lesson 3: fair games – martingales ----------

  const P_BIAS = 0.6;
  const DRIFT = P_BIAS - (1 - P_BIAS);
  const NEXT_BIASED = P_BIAS * 5 + (1 - P_BIAS) * 3;
  const NEXT_SQ = 0.5 * 16 + 0.5 * 4;
  const P_DOWN_BIAS = 0.45;
  const DRIFT_DOWN = P_DOWN_BIAS - (1 - P_DOWN_BIAS);
  const NEXT_SQ2 = 0.5 * 25 + 0.5 * 9;

  SL.registerCardLesson({
    id: 'sp6-martingal',
    area: AREA,
    level: 6,
    order: 3,
    title: L('Faire Spiele: Martingale', 'Fair games: martingales'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Münzspiel: Bei Kopf gewinnst du 1 €, bei Zahl verlierst du 1 €. Dein Gewinn nach n Runden ist \(S_n\). Nach 20 Runden liegst du 4 € vorne. Welchen Gewinn erwartest du nach der nächsten Runde?</p>`,
          T`<p>A coin game: on heads you win €1, on tails you lose €1. Your gain after n rounds is \(S_n\). After 20 rounds you are €4 up. What gain do you expect after the next round?</p>`),
        options: [
          { value: 'same', label: L('4 €', '€4'), why: L('Das rechnen wir gleich nach.', 'We’ll check this right away.') },
          { value: 'less', label: L('Weniger als 4 € – das Glück gleicht sich aus', 'Less than €4 – luck evens out'), why: L('Die Münze weiß nichts von deinem Vorsprung.', 'The coin knows nothing about your lead.') },
          { value: 'more', label: L('Mehr als 4 € – du hast einen Lauf', 'More than €4 – you’re on a roll'), why: L('Auch einen Lauf kennt die Münze nicht.', 'The coin knows no rolls either.') }
        ],
        explain: L('Rechnen wir es aus.', 'Let’s calculate it.')
      },
      {
        type: 'number',
        given: L(T`Münzspiel mit fairer Münze: Kopf +1 €, Zahl −1 €; \(S_n\) ist dein Gewinn nach n Runden; nach 20 Runden liegst du 4 € vorne.`,
          T`Coin game with a fair coin: heads +€1, tails −€1; \(S_n\) is your gain after n rounds; after 20 rounds you are €4 up.`),
        body: L(T`<p>Nach der nächsten Runde hast du 5 € oder 3 € gewonnen, je mit Wahrscheinlichkeit \(\tfrac12\). Wie groß ist \(E[S_{21} \mid \mathcal F_{20}]\), in Euro?</p>`,
          T`<p>After the next round your gain is €5 or €3, each with probability \(\tfrac12\). What is \(E[S_{21} \mid \mathcal F_{20}]\), in euros?</p>`),
        answer: 0.5 * 5 + 0.5 * 3,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 8, message: L('Du hast 5 und 3 addiert, aber nicht gewichtet.', 'You added 5 and 3 but did not weight them.') },
          { value: 0, message: L('Gefragt ist der erwartete Gewinn nach Runde 21, nicht die erwartete Änderung.', 'The question asks for the expected gain after round 21, not the expected change.') }
        ],
        explain: L(T`<p>\(\tfrac12 \cdot 5 + \tfrac12 \cdot 3 = 4\): Gegeben alles, was du jetzt weißt, ist der erwartete nächste Stand der jetzige. Ein Prozess mit</p>\[E[M_{n+1} \mid \mathcal F_n] = M_n\]<p>für jedes n heißt <strong>Martingal</strong> – ein faires Spiel. Die faire Irrfahrt \(S_n\) ist ein Martingal.</p>`,
          T`<p>\(\tfrac12 \cdot 5 + \tfrac12 \cdot 3 = 4\): given everything you know now, the expected next value is the current one. A process with</p>\[E[M_{n+1} \mid \mathcal F_n] = M_n\]<p>for every n is called a <strong>martingale</strong> – a fair game. The fair random walk \(S_n\) is a martingale.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Münzspiel mit fairer Münze: Kopf +1 €, Zahl −1 €; \(S_n\) ist dein Gewinn nach n Runden; nach 20 Runden liegst du 4 € vorne.`,
          T`Coin game with a fair coin: heads +€1, tails −€1; \(S_n\) is your gain after n rounds; after 20 rounds you are €4 up.`),
        body: L(T`<p>\(S_n\) ist ein Martingal. Heißt das, dass dein Gewinn bei 4 € bleibt?</p>`, T`<p>\(S_n\) is a martingale. Does that mean your gain stays at €4?</p>`),
        options: [
          { value: 'no', label: L('Nein – er schwankt weiter um ±1 € pro Runde, nur die Vorhersage bleibt bei 4 €', 'No – it keeps moving by ±€1 per round; only the forecast stays at €4') },
          { value: 'yes', label: L('Ja – fair heißt, dass sich nichts mehr ändert', 'Yes – fair means nothing changes any more'),
            why: L('Ein konstanter Prozess ist zwar auch ein Martingal, aber ein faires Spiel muss nicht stillstehen. Die Irrfahrt bewegt sich bei jedem Schritt.', 'A constant process is a martingale too, but a fair game need not stand still. The walk moves at every step.') },
          { value: 'safe', label: L('Ja – fair heißt risikolos', 'Yes – fair means riskless'),
            why: L(T`Fair heißt nur: kein erwarteter Gewinn oder Verlust. Das Risiko wächst sogar – die Standardabweichung nach n Runden ist \(\sqrt n\).`, T`Fair only means: no expected gain or loss. The risk even grows – the standard deviation after n rounds is \(\sqrt n\).`) }
        ],
        answer: 'no',
        explain: L('<p>Ein Martingal ist fair <em>gegeben die aktuelle Information</em> – es ist weder konstant noch risikolos. Es hat nur keine vorhersagbare Richtung.</p>',
          '<p>A martingale is fair <em>given the current information</em> – it is neither constant nor riskless. It just has no predictable direction.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt eine gezinkte Münze: Kopf (+1) kommt mit Wahrscheinlichkeit \(0{,}6\), Zahl (−1) mit \(0{,}4\). Du stehst bei \(S_n = 4\). Wie groß ist \(E[S_{n+1} \mid \mathcal F_n]\)?</p>`,
          T`<p>Now a biased coin: heads (+1) comes with probability \(0.6\), tails (−1) with \(0.4\). You are at \(S_n = 4\). What is \(E[S_{n+1} \mid \mathcal F_n]\)?</p>`),
        answer: NEXT_BIASED,
        percentHint: false,
        hint: L(T`Rechne zuerst den erwarteten Schritt \(E[X_{n+1}]\) aus.`, T`First calculate the expected step \(E[X_{n+1}]\).`),
        mistakes: [
          { value: 4, message: L('Mit der gezinkten Münze ist der erwartete Schritt nicht mehr 0.', 'With the biased coin the expected step is no longer 0.') },
          { value: 4 + P_BIAS, message: L(T`Der erwartete Schritt ist \(0{,}6 \cdot 1 + 0{,}4 \cdot (-1)\), nicht nur \(0{,}6\).`, T`The expected step is \(0.6 \cdot 1 + 0.4 \cdot (-1)\), not just \(0.6\).`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist der erwartete Schritt \(E[X_{n+1}]\)?</p>`, T`<p>What is the expected step \(E[X_{n+1}]\)?</p>`),
          options: [
            { value: 'a', label: L(T`\(${tex(DRIFT)}\)`, T`\(${tex(DRIFT)}\)`) },
            { value: 'b', label: L(T`\(0{,}6\)`, T`\(0.6\)`), why: L('Die Zahl mit −1 gehört auch dazu.', 'Tails with −1 belongs too.') },
            { value: 'c', label: '0', why: L('Die Münze ist gezinkt – nach oben ist wahrscheinlicher.', 'The coin is biased – up is more likely.') }
          ],
          answer: 'a',
          explain: L(T`\(0{,}6 \cdot 1 + 0{,}4 \cdot (-1) = 0{,}2\).`, T`\(0.6 \cdot 1 + 0.4 \cdot (-1) = 0.2\).`)
        },
        explain: L(T`<p>\(0{,}6 \cdot 5 + 0{,}4 \cdot 3 = ${tex(NEXT_BIASED)}\). Die Vorhersage liegt über dem jetzigen Stand: Die gezinkte Irrfahrt ist <strong>kein</strong> Martingal. Sie hat eine <strong>Drift</strong> von \(${tex(DRIFT)}\) pro Schritt.</p>`,
          T`<p>\(0.6 \cdot 5 + 0.4 \cdot 3 = ${tex(NEXT_BIASED)}\). The forecast lies above the current value: the biased walk is <strong>not</strong> a martingale. It has a <strong>drift</strong> of \(${tex(DRIFT)}\) per step.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Gezinkte Irrfahrt: Schritt \(+1\) mit Wahrscheinlichkeit \(${tex(P_BIAS)}\), Schritt \(-1\) mit \(${tex(1 - P_BIAS)}\); erwarteter Schritt \(${tex(DRIFT)}\).`,
          T`Biased walk: step \(+1\) with probability \(${tex(P_BIAS)}\), step \(-1\) with \(${tex(1 - P_BIAS)}\); expected step \(${tex(DRIFT)}\).`),
        body: L('<p>Kann man die gezinkte Irrfahrt „fair machen“? Welcher Prozess ist ein Martingal?</p>', '<p>Can the biased walk be “made fair”? Which process is a martingale?</p>'),
        options: [
          { value: 'minus', label: L(T`\(S_n - 0{,}2\,n\)`, T`\(S_n - 0.2\,n\)`) },
          { value: 'plus', label: L(T`\(S_n + 0{,}2\,n\)`, T`\(S_n + 0.2\,n\)`), why: L('Damit verdoppelt sich die Drift, statt zu verschwinden.', 'That doubles the drift instead of removing it.') },
          { value: 'div', label: L(T`\(S_n / 0{,}2\)`, T`\(S_n / 0.2\)`), why: L('Teilen ändert die Größe der Schritte, aber die Richtung bleibt vorhersagbar.', 'Dividing changes the size of the steps, but the direction stays predictable.') }
        ],
        answer: 'minus',
        explain: L(T`<p>Pro Schritt steigt \(S_n\) im Mittel um \(0{,}2\), und \(0{,}2\,n\) steigt um genau \(0{,}2\). Die Differenz \(M_n = S_n - 0{,}2\,n\) erfüllt also \(E[M_{n+1} \mid \mathcal F_n] = M_n\). Zieht man die Drift ab, bleibt ein faires Spiel übrig.</p>`,
          T`<p>Per step, \(S_n\) rises by \(0.2\) on average, and \(0.2\,n\) rises by exactly \(0.2\). So the difference \(M_n = S_n - 0.2\,n\) satisfies \(E[M_{n+1} \mid \mathcal F_n] = M_n\). Subtract the drift and a fair game is left.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zur fairen Münze. Ein neues Spiel zahlt dir \(S_n^2\) aus, das Quadrat der Irrfahrt. Du stehst bei \(S_n = 3\), also \(S_n^2 = 9\). Wie groß ist \(E[S_{n+1}^2 \mid \mathcal F_n]\)?</p>`,
          T`<p>Back to the fair coin. A new game pays you \(S_n^2\), the square of the walk. You are at \(S_n = 3\), so \(S_n^2 = 9\). What is \(E[S_{n+1}^2 \mid \mathcal F_n]\)?</p>`),
        answer: NEXT_SQ,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 9, message: L(T`Rechne nach: \(S_{n+1}^2\) ist \(4^2 = 16\) oder \(2^2 = 4\).`, T`Check it: \(S_{n+1}^2\) is \(4^2 = 16\) or \(2^2 = 4\).`) },
          { value: 3, message: L('Gefragt ist das Quadrat, nicht die Position.', 'The question asks for the square, not the position.') }
        ],
        scaffold: {
          body: L(T`<p>Welche zwei Werte kann \(S_{n+1}^2\) annehmen?</p>`, T`<p>Which two values can \(S_{n+1}^2\) take?</p>`),
          options: [
            { value: 'a', label: L('16 und 4', '16 and 4') },
            { value: 'b', label: L('10 und 8', '10 and 8'), why: L('Das wäre 9 ± 1. Quadriert wird aber die neue Position, 4 oder 2.', 'That would be 9 ± 1. But it is the new position, 4 or 2, that gets squared.') },
            { value: 'c', label: L('9 und 9', '9 and 9'), why: L('Die Position ändert sich bei jedem Schritt.', 'The position changes at every step.') }
          ],
          answer: 'a',
          explain: L(T`\(S_{n+1}\) ist 4 oder 2, also \(S_{n+1}^2 = 16\) oder \(4\).`, T`\(S_{n+1}\) is 4 or 2, so \(S_{n+1}^2 = 16\) or \(4\).`)
        },
        explain: L(T`<p>\(\tfrac12 \cdot 16 + \tfrac12 \cdot 4 = ${NEXT_SQ} > 9\). Das Quadrat steigt im Mittel – \(S_n^2\) ist <strong>kein</strong> Martingal, obwohl die Münze fair ist.</p>`,
          T`<p>\(\tfrac12 \cdot 16 + \tfrac12 \cdot 4 = ${NEXT_SQ} > 9\). The square rises on average – \(S_n^2\) is <strong>not</strong> a martingale, although the coin is fair.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Faire Irrfahrt: jeder Schritt \(+1\) oder \(-1\), je mit Wahrscheinlichkeit \(\tfrac12\).`,
          T`Fair random walk: each step \(+1\) or \(-1\), each with probability \(\tfrac12\).`),
        body: L(T`<p>Von \(S_n = 3\) aus stieg \(S_n^2\) im Mittel um 1. Und von einer beliebigen Position s? Es gilt \((s \pm 1)^2 = s^2 \pm 2s + 1\). Um wie viel steigt \(S_n^2\) im Mittel pro Schritt?</p>`,
          T`<p>From \(S_n = 3\), \(S_n^2\) rose by 1 on average. And from any position s? We have \((s \pm 1)^2 = s^2 \pm 2s + 1\). By how much does \(S_n^2\) rise per step on average?</p>`),
        options: [
          { value: 'one', label: L('Immer um 1, egal wo die Irrfahrt steht', 'Always by 1, wherever the walk is') },
          { value: 'lin', label: T`\(2s + 1\)`, why: L(T`Das \(\pm 2s\) kommt je mit Wahrscheinlichkeit \(\tfrac12\) – es hebt sich im Mittel weg.`, T`The \(\pm 2s\) comes with probability \(\tfrac12\) each – it cancels on average.`) },
          { value: 'zero', label: L('Um 0 – die Münze ist ja fair', 'By 0 – the coin is fair after all'), why: L(T`Das \(\pm 2s\) hebt sich weg, die \(+1\) aber nicht: Sie kommt bei beiden Ausgängen dazu.`, T`The \(\pm 2s\) cancels, but the \(+1\) does not: it is added in both outcomes.`) }
        ],
        answer: 'one',
        explain: L(T`<p>\(\tfrac12 (s^2 + 2s + 1) + \tfrac12 (s^2 - 2s + 1) = s^2 + 1\). Weil der Anstieg immer genau 1 ist, kann man ihn abziehen: \(S_n^2 - n\) ist ein Martingal.</p>`,
          T`<p>\(\tfrac12 (s^2 + 2s + 1) + \tfrac12 (s^2 - 2s + 1) = s^2 + 1\). Because the rise is always exactly 1, it can be subtracted: \(S_n^2 - n\) is a martingale.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Die Fair-Spiel-Probe: Simuliere viele faire Irrfahrten mit 20 Schritten. Oben siehst du den Mittelwert von \(S_n\), \(S_n^2\) und \(S_n^2 - n\), unten den mittleren Zuwachs im nächsten Schritt – getrennt nach der aktuellen Lage. Simuliere mindestens 600 Wege.</p>`,
          T`<p>The fair-game check: simulate many fair walks of 20 steps. At the top you see the average of \(S_n\), \(S_n^2\) and \(S_n^2 - n\); below, the average change in the next step – split by the current position. Simulate at least 600 paths.</p>`),
        widget: fairCheck,
        explain: L(T`<p>\(S_n\) und \(S_n^2 - n\) bleiben im Mittel bei 0, und ihr Zuwachs ist in jeder Lage etwa 0. \(S_n^2\) steigt dagegen um etwa 1 pro Schritt – egal, wo die Irrfahrt steht.</p>`,
          T`<p>\(S_n\) and \(S_n^2 - n\) stay at 0 on average, and their change is about 0 in every position. \(S_n^2\), on the other hand, rises by about 1 per step – wherever the walk is.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Fair-Spiel-Probe: viele faire Irrfahrten (Schritte \(\pm 1\), je mit Wahrscheinlichkeit \(\tfrac12\)) mit 20 Schritten; geprüft wurden \(S_n\), \(S_n^2\) und \(S_n^2 - n\); bestanden hat ein Prozess, dessen mittlerer Zuwachs im nächsten Schritt in jeder Lage etwa 0 ist.`,
          T`Fair-game check: many fair walks (steps \(\pm 1\), each with probability \(\tfrac12\)) of 20 steps; \(S_n\), \(S_n^2\) and \(S_n^2 - n\) were checked; a process passed if its average change in the next step is about 0 in every position.`),
        body: L('<p>Welche Prozesse haben die Fair-Spiel-Probe bestanden?</p>', '<p>Which processes passed the fair-game check?</p>'),
        options: [
          { value: 'two', label: L(T`\(S_n\) und \(S_n^2 - n\)`, T`\(S_n\) and \(S_n^2 - n\)`) },
          { value: 'one', label: L(T`Nur \(S_n\)`, T`Only \(S_n\)`), why: L(T`Schau auf die grüne Kurve und die letzte Zeile: Auch \(S_n^2 - n\) bleibt bei 0.`, T`Look at the green curve and the last row: \(S_n^2 - n\) stays at 0 as well.`) },
          { value: 'all', label: L('Alle drei', 'All three'), why: L(T`\(S_n^2\) steigt im Mittel um 1 pro Schritt – kein faires Spiel.`, T`\(S_n^2\) rises by 1 per step on average – not a fair game.`) }
        ],
        answer: 'two',
        explain: L(T`<p>Martingale: \(S_n\) und \(S_n^2 - n\). Keine Martingale: \(S_n^2\) (steigt) und die gezinkte Irrfahrt (driftet). Entscheidend ist der Zuwachs <em>gegeben die aktuelle Lage</em> – ein flacher Mittelwert allein ist noch kein Beweis.</p>`,
          T`<p>Martingales: \(S_n\) and \(S_n^2 - n\). Not martingales: \(S_n^2\) (rises) and the biased walk (drifts). What matters is the change <em>given the current position</em> – a flat average alone is not yet a proof.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Market Maker hält 5 Aktien. Der Mittelkurs ist ein Martingal und springt pro Schritt um einen Tick nach oben oder unten. Was gilt für den Wert seines Inventars im nächsten Schritt?</p>',
          '<p>A market maker holds 5 shares. The mid-price is a martingale and jumps one tick up or down per step. What holds for the value of his inventory in the next step?</p>'),
        options: [
          { value: 'zero', label: L('Die erwartete Wertänderung ist 0, aber der Wert schwankt um ±5 Ticks', 'The expected change in value is 0, but the value swings by ±5 ticks') },
          { value: 'safe', label: L('Die erwartete Wertänderung ist 0, also ist das Inventar risikolos', 'The expected change in value is 0, so the inventory is riskless'),
            why: L('Fair heißt nicht risikolos: Jeder Kurssprung ändert den Wert um 5 Ticks – nach oben oder nach unten.', 'Fair does not mean riskless: every price jump changes the value by 5 ticks – up or down.') },
          { value: 'plus', label: L('Der Wert steigt im Mittel um 5 Ticks', 'The value rises by 5 ticks on average'),
            why: L('Das wäre so, wenn der Kurs sicher stiege. Bei einem Martingal ist der erwartete Sprung 0.', 'That would be the case if the price were sure to rise. For a martingale the expected jump is 0.') }
        ],
        answer: 'zero',
        explain: L(T`<p>Wertänderung \(= 5 \cdot \text{Kurssprung}\), also im Mittel \(5 \cdot 0 = 0\), aber \(\pm 5\) Ticks pro Schritt. Darum verdienen Market Maker am Spread, nicht an der Kursrichtung – und halten ihr Inventar klein, weil es nur Risiko bringt.</p>`,
          T`<p>Change in value \(= 5 \cdot \text{price jump}\), so \(5 \cdot 0 = 0\) on average, but \(\pm 5\) ticks per step. That is why market makers earn on the spread, not on the price direction – and keep their inventory small, because it only brings risk.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine gezinkte Irrfahrt geht mit Wahrscheinlichkeit \(0{,}45\) nach oben und mit \(0{,}55\) nach unten. Für welche Zahl c ist \(S_n - c\,n\) ein Martingal?</p>`,
          T`<p>A biased walk goes up with probability \(0.45\) and down with \(0.55\). For which number c is \(S_n - c\,n\) a martingale?</p>`),
        answer: DRIFT_DOWN,
        percentHint: false,
        mistakes: [
          { value: -DRIFT_DOWN, message: L('Achte auf das Vorzeichen: Diese Irrfahrt driftet nach unten.', 'Watch the sign: this walk drifts downwards.') },
          { value: P_DOWN_BIAS, message: L(T`Der erwartete Schritt ist \(0{,}45 - 0{,}55\), nicht \(0{,}45\).`, T`The expected step is \(0.45 - 0.55\), not \(0.45\).`) }
        ],
        explain: L(T`<p>c ist der erwartete Schritt: \(c = 0{,}45 \cdot 1 + 0{,}55 \cdot (-1) = ${tex(DRIFT_DOWN)}\). Also ist \(S_n + 0{,}1\,n\) ein Martingal.</p>`,
          T`<p>c is the expected step: \(c = 0.45 \cdot 1 + 0.55 \cdot (-1) = ${tex(DRIFT_DOWN)}\). So \(S_n + 0.1\,n\) is a martingale.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine faire Irrfahrt steht bei \(S_{10} = -4\). Wie groß ist \(E[S_{11}^2 \mid \mathcal F_{10}]\)?</p>`, T`<p>A fair random walk is at \(S_{10} = -4\). What is \(E[S_{11}^2 \mid \mathcal F_{10}]\)?</p>`),
        answer: NEXT_SQ2,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 16, message: L(T`Das Quadrat steigt im Mittel: \(S_{11}\) ist \(-5\) oder \(-3\).`, T`The square rises on average: \(S_{11}\) is \(-5\) or \(-3\).`) },
          { value: -4, message: L('Gefragt ist der Erwartungswert des Quadrats.', 'The question asks for the expectation of the square.') }
        ],
        explain: L(T`<p>\(S_{11}\) ist \(-5\) oder \(-3\): \(\tfrac12 \cdot 25 + \tfrac12 \cdot 9 = ${NEXT_SQ2} = 16 + 1\). Passend dazu ist \(S_n^2 - n\) fair: \(${NEXT_SQ2} - 11 = 16 - 10\).</p>`,
          T`<p>\(S_{11}\) is \(-5\) or \(-3\): \(\tfrac12 \cdot 25 + \tfrac12 \cdot 9 = ${NEXT_SQ2} = 16 + 1\). Consistently, \(S_n^2 - n\) is fair: \(${NEXT_SQ2} - 11 = 16 - 10\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4: stopping times ----------

  const DOUBLE_ROUNDS = 6;
  const DOUBLE_LOSE = Math.pow(0.5, DOUBLE_ROUNDS);
  const DOUBLE_LOSS = range(0, DOUBLE_ROUNDS - 1).reduce((s, k) => s + Math.pow(2, k), 0);

  SL.registerCardLesson({
    id: 'sp6-stoppzeiten',
    area: AREA,
    level: 6,
    order: 4,
    title: L('Stoppzeiten', 'Stopping times'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine verlockende Strategie für das faire Münzspiel (±1 € pro Runde): Hör auf, sobald du 1 € vorne liegst – spätestens aber nach 10 Runden. Machst du damit im Mittel Gewinn?</p>',
          '<p>A tempting strategy for the fair coin game (±€1 per round): stop as soon as you are €1 up – but after 10 rounds at the latest. Do you make a profit on average?</p>'),
        options: [
          { value: 'yes', label: L('Ja – meistens gehst du mit +1 € nach Hause', 'Yes – most of the time you go home €1 up'), why: L('Meistens ja – aber was passiert in den übrigen Fällen?', 'Most of the time, yes – but what happens in the other cases?') },
          { value: 'no', label: L('Nein – im Mittel bleibt es bei 0', 'No – on average it stays at 0'), why: L('Das prüfen wir in dieser Lektion.', 'We’ll check this in this lesson.') },
          { value: 'loss', label: L('Nein – im Mittel verlierst du', 'No – on average you lose'), why: L('Ein Gedanke wert – wir rechnen es nach.', 'Worth considering – we’ll do the sums.') }
        ],
        explain: L('<p>Tatsächlich endest du in etwa ' + pct(HOOK_WIN, 0) + ' der Spiele mit +1 €. Ob das für einen Gewinn reicht, klären wir Schritt für Schritt.</p>',
          '<p>In fact you end about ' + pct(HOOK_WIN, 0) + ' of the plays €1 up. Whether that adds up to a profit, we’ll settle step by step.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Eine Stopp-Regel sagt dir nach jeder Runde: weiterspielen oder aufhören. Welche dieser Regeln kannst du beim Spielen wirklich befolgen?</p>',
          '<p>A stopping rule tells you after each round: keep playing or stop. Which of these rules can you really follow while playing?</p>'),
        options: [
          { value: 'ahead', label: L('Hör auf, sobald du 1 € vorne liegst', 'Stop as soon as you are €1 up') },
          { value: 'peak', label: L('Hör in der Runde auf, in der dein Gewinn unter den ersten 10 Runden am höchsten ist', 'Stop in the round where your gain is highest among the first 10 rounds'),
            why: L('Ob jetzt der Höchststand ist, weißt du erst, wenn alle 10 Runden gespielt sind.', 'Whether now is the peak you only know once all 10 rounds have been played.') },
          { value: 'before', label: L('Hör eine Runde vor deinem ersten Verlust auf', 'Stop one round before your first loss'),
            why: L('Dazu müsstest du wissen, dass die nächste Runde verloren geht.', 'For that you would have to know that the next round will be lost.') }
        ],
        answer: 'ahead',
        explain: L('<p>Nur die erste Regel kommt mit dem aus, was du schon gesehen hast. Die anderen beiden schauen in die Zukunft.</p>',
          '<p>Only the first rule gets by with what you have already seen. The other two look into the future.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Sortiere sieben Stopp-Regeln: <strong>erlaubt</strong>, wenn die Entscheidung in Runde n nur von den Runden 1 bis n abhängt, sonst <strong>verboten</strong> (sie braucht die Zukunft).</p>',
          '<p>Sort seven stopping rules: <strong>allowed</strong> if the decision in round n depends only on rounds 1 to n, otherwise <strong>forbidden</strong> (it needs the future).</p>'),
        widget: ruleSorter,
        explain: L('Erlaubte Regeln entscheiden mit dem, was bisher passiert ist. Verbotene Regeln brauchen Wissen über spätere Runden.',
          'Allowed rules decide with what has happened so far. Forbidden rules need knowledge of later rounds.')
      },
      {
        type: 'choice',
        given: L('Erlaubt: bei 3 € Gewinn oder nach genau zehn Runden aufhören. Verboten: eine Runde vor dem ersten Verlust aufhören.',
          'Allowed: stopping at €3 of winnings or after exactly ten rounds. Forbidden: stopping one round before the first loss.'),
        body: L(T`<p>Den Zeitpunkt, zu dem eine Regel stoppt, nennen wir \(\tau\) (tau). Was haben alle erlaubten Regeln gemeinsam?</p>`,
          T`<p>We call the time at which a rule stops \(\tau\) (tau). What do all the allowed rules have in common?</p>`),
        options: [
          { value: 'info', label: L(T`Ob \(\tau = n\) ist, lässt sich zur Zeit n mit der Information \(\mathcal F_n\) entscheiden`, T`Whether \(\tau = n\) can be decided at time n with the information \(\mathcal F_n\)`) },
          { value: 'fixed', label: L('Sie stoppen zu einem festen, vorher bekannten Zeitpunkt', 'They stop at a fixed time known in advance'),
            why: L('„Hör auf, sobald du 3 € vorne liegst“ ist erlaubt, stoppt aber zu einem zufälligen Zeitpunkt.', '“Stop as soon as you are €3 up” is allowed but stops at a random time.') },
          { value: 'win', label: L('Sie stoppen immer mit Gewinn', 'They always stop with a gain'),
            why: L('„Hör nach genau 10 Runden auf“ ist erlaubt und kann mit Verlust enden.', '“Stop after exactly 10 rounds” is allowed and can end with a loss.') }
        ],
        answer: 'info',
        explain: L(T`<p>Eine solche Regel heißt <strong>Stoppzeit</strong>: Das Ereignis \(\{\tau = n\}\) ist zur Zeit n entschieden. Sie darf zufällig sein – nur nicht in die Zukunft schauen.</p>`,
          T`<p>Such a rule is called a <strong>stopping time</strong>: the event \(\{\tau = n\}\) is decided at time n. It may be random – it just must not look into the future.</p>`)
      },
      {
        type: 'number',
        given: L(T`Faires Münzspiel: Kopf +1 €, Zahl −1 €, je mit Wahrscheinlichkeit \(\tfrac12\); du startest bei 0 €.`,
          T`Fair coin game: heads +€1, tails −€1, each with probability \(\tfrac12\); you start at €0.`),
        body: L('<p>Eine kleine Version der Strategie vom Anfang: Hör auf, sobald du 1 € vorne liegst – spätestens nach <strong>3</strong> Runden. Wie wahrscheinlich endest du mit +1 €?</p>',
          '<p>A small version of the strategy from the start: stop as soon as you are €1 up – after <strong>3</strong> rounds at the latest. How likely do you end €1 up?</p>'),
        answer: STOP3_WIN,
        answerText: L('5/8 = 0,625', '5/8 = 0.625'),
        hint: L('Entweder gewinnst du gleich die erste Runde – oder du verlierst sie und musst dich wieder auf +1 hocharbeiten.', 'Either you win the very first round – or you lose it and have to climb back to +1.'),
        mistakes: [
          { value: 0.5, message: L('Das ist nur der Sieg in Runde 1. Auch Zahl, Kopf, Kopf endet bei +1.', 'That is only the win in round 1. Tails, heads, heads also ends at +1.') },
          { value: 7 / 8, message: L('Mindestens einmal Kopf reicht nicht: Nach einer Zahl musst du erst die −1 aufholen.', 'At least one head is not enough: after a tail you first have to make up the −1.') }
        ],
        scaffold: {
          body: L('<p>Du verlierst Runde 1 und stehst bei −1. Welche Würfe in Runde 2 und 3 bringen dich noch auf +1?</p>', '<p>You lose round 1 and are at −1. Which tosses in rounds 2 and 3 still take you to +1?</p>'),
          options: [
            { value: 'kk', label: L('Kopf, Kopf', 'Heads, heads') },
            { value: 'k', label: L('Ein Kopf genügt', 'One head is enough'), why: L('Von −1 bringt dich ein Kopf nur auf 0.', 'From −1 one head only takes you to 0.') },
            { value: 'none', label: L('Gar keine', 'None at all'), why: L('Zweimal Kopf bringt dich von −1 auf +1.', 'Two heads take you from −1 to +1.') }
          ],
          answer: 'kk',
          explain: L(T`Nur Kopf, Kopf: Der ganze Weg Zahl, Kopf, Kopf hat die Wahrscheinlichkeit \(\tfrac18\).`, T`Only heads, heads: the whole path tails, heads, heads has probability \(\tfrac18\).`)
        },
        explain: L(T`<p>\(\tfrac12\) (Kopf in Runde 1) \(+ \tfrac18\) (Zahl, Kopf, Kopf) \(= \tfrac58\). Gut – aber was passiert in den übrigen \(\tfrac38\)?</p>`,
          T`<p>\(\tfrac12\) (heads in round 1) \(+ \tfrac18\) (tails, heads, heads) \(= \tfrac58\). Fine – but what happens in the remaining \(\tfrac38\)?</p>`)
      },
      {
        type: 'number',
        given: L('Faires Münzspiel (Kopf +1 €, Zahl −1 €), Start bei 0 €; Strategie: aufhören, sobald du 1 € vorne liegst, spätestens nach 3 Runden.',
          'Fair coin game (heads +€1, tails −€1), starting at €0; strategy: stop as soon as you are €1 up, after 3 rounds at the latest.'),
        body: L('<p>Hier sind alle Ausgänge dieser Strategie. Wie groß ist dein erwarteter Gewinn in Euro?</p>', '<p>Here are all outcomes of this strategy. What is your expected gain in euros?</p>'),
        widget: stop3Table,
        answer: STOP3_MEAN,
        percentHint: false,
        mistakes: [
          { value: STOP3_WIN, message: L('Das ist die Wahrscheinlichkeit für +1 €. In den Erwartungswert gehören auch die Verluste.', 'That is the probability of +€1. The losses belong in the expectation too.') },
          { value: STOP3_WIN + STOP3_LOSSES + 3 / 8, message: L('Hast du den Weg mit −3 € vergessen?', 'Did you forget the path with −€3?') },
          { value: 1, message: L('Nicht jedes Spiel endet mit +1 € – gewichte alle fünf Ausgänge.', 'Not every play ends €1 up – weight all five outcomes.') }
        ],
        scaffold: {
          body: L('<p>Wie viel tragen die drei Wege mit Verlust zusammen zum Erwartungswert bei?</p>', '<p>How much do the three losing paths contribute to the expectation together?</p>'),
          options: [
            { value: 'a', label: T`\(-\tfrac58\)` },
            { value: 'b', label: T`\(-\tfrac38\)`, why: L('Der Weg mit −3 € zählt dreifach.', 'The path with −€3 counts three times.') },
            { value: 'c', label: T`\(-\tfrac18\)`, why: L('Es sind drei Wege mit Verlust, einer davon mit −3 €.', 'There are three losing paths, one of them with −€3.') }
          ],
          answer: 'a',
          explain: L(T`\(\tfrac{-1 - 1 - 3}{8} = -\tfrac58\).`, T`\(\tfrac{-1 - 1 - 3}{8} = -\tfrac58\).`)
        },
        explain: L(T`<p>\(\tfrac12 \cdot 1 + \tfrac18 \cdot 1 + \tfrac{-1 - 1 - 3}{8} = \tfrac58 - \tfrac58 = 0\). Die häufigen kleinen Gewinne werden genau von den selteneren, größeren Verlusten aufgewogen.</p><p>Bei 10 Runden wie am Anfang ist es genauso: ${pct(HOOK_WIN, 0)} der Spiele enden mit +1 €, die übrigen verlieren im Mittel etwa ${euro(HOOK_LOSS)} – zusammen wieder 0.</p>`,
          T`<p>\(\tfrac12 \cdot 1 + \tfrac18 \cdot 1 + \tfrac{-1 - 1 - 3}{8} = \tfrac58 - \tfrac58 = 0\). The frequent small gains are exactly balanced by the rarer, larger losses.</p><p>With 10 rounds, as at the start, it is the same: ${pct(HOOK_WIN, 0)} of the plays end at +€1, and the others lose about ${euro(HOOK_LOSS)} on average – 0 again in total.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt mit einer Obergrenze von N Runden. Spiele die Strategie viele Male und verändere N. Achte auf den Anteil mit +1 €, auf die übrigen Spiele und auf den Mittelwert. Spiele mindestens 1000-mal.</p>',
          '<p>Now with a limit of N rounds. Play the strategy many times and change N. Watch the share ending at +€1, the other plays and the average. Play at least 1000 times.</p>'),
        widget: stopAheadSim,
        explain: L('<p>Je größer N, desto öfter endest du mit +1 € – aber die übrigen Spiele verlieren mehr. Bei N = 100 enden etwa ' + pct(WIN100, 0) + ' mit +1 €, die übrigen verlieren im Mittel etwa ' + euro(LOSS100) + '. Der Mittelwert bleibt bei 0.</p>',
          '<p>The larger N, the more often you end €1 up – but the other plays lose more. With N = 100 about ' + pct(WIN100, 0) + ' end at +€1, and the others lose about ' + euro(LOSS100) + ' on average. The average stays at 0.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Faires Münzspiel (±1 € pro Runde), Start bei 0 €; Strategie: aufhören, sobald du 1 € vorne liegst, spätestens nach N Runden; viele Spiele für verschiedene N.',
          'Fair coin game (±€1 per round), starting at €0; strategy: stop as soon as you are €1 up, after N rounds at the latest; many plays for different values of N.'),
        body: L('<p>Was hast du beobachtet, als du N vergrößert hast?</p>', '<p>What did you observe as you increased N?</p>'),
        options: [
          { value: 'balance', label: L('Mehr Spiele mit +1 €, aber größere Verluste – im Mittel bleibt es bei 0', 'More plays end at +€1, but the losses get bigger – on average it stays at 0') },
          { value: 'rise', label: L('Der Mittelwert steigt mit N', 'The average rises with N'), why: L('Schau auf den Mittelwert: Er schwankt um 0, egal wie groß N ist.', 'Look at the average: it fluctuates around 0, however large N is.') },
          { value: 'vanish', label: L('Die Verluste verschwinden', 'The losses disappear'), why: L('Sie werden seltener, aber größer – schau auf den linken Rand des Bildes.', 'They become rarer but larger – look at the left end of the chart.') }
        ],
        answer: 'balance',
        explain: L(T`<p>Das ist der <strong>Satz vom optionalen Stoppen</strong>: Ist \(M_n\) ein Martingal und \(\tau\) eine Stoppzeit mit fester Obergrenze, dann gilt \(E[M_\tau] = M_0\). Mit erlaubten, begrenzten Stopp-Regeln lässt sich ein faires Spiel nicht schlagen.</p>`,
          T`<p>This is the <strong>optional stopping theorem</strong>: if \(M_n\) is a martingale and \(\tau\) a stopping time with a fixed upper limit, then \(E[M_\tau] = M_0\). Allowed, bounded stopping rules cannot beat a fair game.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Im fairen Münzspiel startet der Gewinn bei \(S_0 = 0\). Der hier verwendete Satz vom optionalen Stoppen besagt: Für eine Stoppzeit \(\tau\) mit fester endlicher Obergrenze gilt \(E[S_\tau] = 0\).`,
          T`In the fair coin game the winnings start at \(S_0 = 0\). The optional stopping theorem used here says: for a stopping time \(\tau\) with a fixed finite upper bound, \(E[S_\tau] = 0\).`),
        body: L('<p>Ganz ohne Obergrenze erreichst du +1 € mit Wahrscheinlichkeit 1 – irgendwann. Warum widerspricht das dem Satz nicht?</p>',
          '<p>With no limit at all you reach +€1 with probability 1 – eventually. Why does this not contradict the theorem?</p>'),
        options: [
          { value: 'unbounded', label: L('Die Stoppzeit ist nicht begrenzt: Im Mittel dauert es unendlich lange, und der Verlust zwischendurch kann beliebig groß werden', 'The stopping time is not bounded: on average it takes infinitely long, and the loss along the way can become arbitrarily large') },
          { value: 'unfair', label: L('Ohne Obergrenze ist die Münze nicht mehr fair', 'Without a limit the coin is no longer fair'), why: L('Die Münze bleibt fair – nur die Stopp-Regel ändert sich.', 'The coin stays fair – only the stopping rule changes.') },
          { value: 'wrong', label: L('Es widerspricht ihm – der Satz gilt nur in der Theorie', 'It does contradict it – the theorem only holds in theory'), why: L('Der Satz hat eine Voraussetzung: eine begrenzte Stoppzeit. Genau die fehlt hier.', 'The theorem has a condition: a bounded stopping time. That is exactly what is missing here.') }
        ],
        answer: 'unbounded',
        explain: L('<p>Mit unbegrenzter Zeit und unbegrenztem Kredit ginge die Rechnung auf – aber niemand hat beides. Wer bei einem Verlustlimit aufhören muss, spielt wieder eine begrenzte Strategie und landet im Mittel bei 0.</p>',
          '<p>With unlimited time and unlimited credit the trick would work – but nobody has both. Whoever has to stop at a loss limit is back to a bounded strategy and ends at 0 on average.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Market Maker schließt seine Position, sobald sie 1 Tick im Plus ist, spätestens zum Handelsschluss. Der Mittelkurs sei ein Martingal. Verschafft ihm diese Regel einen Vorteil?</p>',
          '<p>A market maker closes his position as soon as it is 1 tick in profit, at the close at the latest. Suppose the mid-price is a martingale. Does this rule give him an edge?</p>'),
        options: [
          { value: 'no', label: L('Nein – erwarteter Gewinn 0: häufige kleine Gewinne gegen seltene große Verluste', 'No – expected profit 0: frequent small gains against rare large losses') },
          { value: 'yes', label: L('Ja – er nimmt ja nur Gewinne mit', 'Yes – after all, he only takes profits'),
            why: L('Die Regel ist eine begrenzte Stoppzeit: Der Handelsschluss ist die Obergrenze. Optionales Stoppen ergibt einen erwarteten Gewinn von 0.', 'The rule is a bounded stopping time: the close is the upper limit. Optional stopping gives an expected profit of 0.') },
          { value: 'loss', label: L('Nein – sie führt im Mittel zu Verlust', 'No – on average it leads to a loss'),
            why: L('Ohne Gebühren ist der erwartete Gewinn genau 0, nicht negativ.', 'Without fees the expected profit is exactly 0, not negative.') }
        ],
        answer: 'no',
        explain: L('<p>Sein Vorteil muss vom Spread kommen, nicht vom geschickten Aussteigen. Die Regel verändert nur die Form der Verteilung: viele kleine Gewinne, wenige große Verluste.</p>',
          '<p>His edge has to come from the spread, not from clever exits. The rule only changes the shape of the distribution: many small gains, a few large losses.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        given: L(T`Faires Münzspiel: Jede Runde gewinnst oder verlierst du deinen Einsatz, je mit Wahrscheinlichkeit \(\tfrac12\), unabhängig von den anderen Runden.`,
          T`Fair coin game: each round you win or lose your stake, each with probability \(\tfrac12\), independently of the other rounds.`),
        body: L('<p>Die Verdopplungsstrategie: Du setzt 1 €; nach jedem Verlust verdoppelst du den Einsatz (2 €, 4 €, …), beim ersten Gewinn hörst du auf. Du hast Geld für höchstens ' + DOUBLE_ROUNDS + ' Runden. Wie wahrscheinlich verlierst du alle ' + DOUBLE_ROUNDS + '?</p>',
          '<p>The doubling strategy: you stake €1; after each loss you double the stake (€2, €4, …), and you stop at the first win. You have money for at most ' + DOUBLE_ROUNDS + ' rounds. How likely are you to lose all ' + DOUBLE_ROUNDS + '?</p>'),
        answer: DOUBLE_LOSE,
        answerText: L('1/64 ≈ 0,0156', '1/64 ≈ 0.0156'),
        mistakes: [
          { value: 1 / DOUBLE_ROUNDS, message: L('Die Runden sind unabhängig: Multipliziere die Wahrscheinlichkeiten.', 'The rounds are independent: multiply the probabilities.') },
          { value: 2 * DOUBLE_LOSE, message: L('Es sind ' + DOUBLE_ROUNDS + ' Runden, nicht ' + (DOUBLE_ROUNDS - 1) + '.', 'There are ' + DOUBLE_ROUNDS + ' rounds, not ' + (DOUBLE_ROUNDS - 1) + '.') }
        ],
        explain: L(T`<p>\(\left(\tfrac12\right)^{${DOUBLE_ROUNDS}} = \tfrac{1}{64} \approx ${tex(DOUBLE_LOSE, 3)}\). In allen anderen Fällen gewinnst du genau 1 €: Der Gewinn deckt alle vorherigen Verluste plus 1 €.</p>`,
          T`<p>\(\left(\tfrac12\right)^{${DOUBLE_ROUNDS}} = \tfrac{1}{64} \approx ${tex(DOUBLE_LOSE, 3)}\). In all other cases you win exactly €1: the win covers all previous losses plus €1.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        given: L('Du verlierst ' + DOUBLE_ROUNDS + ' Runden hintereinander. Der erste Einsatz beträgt 1 € und wird nach jedem Verlust verdoppelt.',
          'You lose ' + DOUBLE_ROUNDS + ' rounds in a row. The first stake is €1 and is doubled after each loss.'),
        body: L('<p>Wie viel Euro verlierst du in diesem seltenen Fall insgesamt?</p>', '<p>How many euros do you lose in total in this rare case?</p>'),
        answer: DOUBLE_LOSS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: DOUBLE_LOSS + 1, message: L('Die Einsätze sind 1, 2, 4, 8, 16 und 32 € – zähle sie genau zusammen.', 'The stakes are €1, 2, 4, 8, 16 and 32 – add them up exactly.') },
          { value: 32, message: L('Das ist nur der letzte Einsatz. Die vorherigen sind auch verloren.', 'That is only the last stake. The earlier ones are lost too.') },
          { value: DOUBLE_ROUNDS, message: L('Der Einsatz verdoppelt sich jede Runde.', 'The stake doubles every round.') }
        ],
        explain: L(T`<p>\(1 + 2 + 4 + 8 + 16 + 32 = ${DOUBLE_LOSS}\) €. Erwarteter Gewinn: \(\tfrac{63}{64} \cdot 1 - \tfrac{1}{64} \cdot 63 = 0\). Auch die Verdopplung schlägt das faire Spiel nicht – sie tauscht viele kleine Gewinne gegen einen seltenen großen Verlust.</p>`,
          T`<p>\(1 + 2 + 4 + 8 + 16 + 32 = ${DOUBLE_LOSS}\) euros. Expected gain: \(\tfrac{63}{64} \cdot 1 - \tfrac{1}{64} \cdot 63 = 0\). Doubling does not beat the fair game either – it trades many small gains for one rare large loss.</p>`)
      }
    ]
  });

  // ---------- Lesson 5: gambler's ruin ----------

  const ruinP = (a, b) => a / (a + b);
  const LIMIT = 5;
  const START = 2;

  SL.registerCardLesson({
    id: 'sp6-ruin',
    area: AREA,
    level: 6,
    order: 5,
    title: L('Der Ruin des Spielers', 'Gambler’s ruin'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Eine faire Irrfahrt startet bei 0 und stoppt, sobald sie <strong>+9</strong> oder <strong>−1</strong> erreicht. Wie wahrscheinlich erreicht sie zuerst +9? Schätze.</p>',
          '<p>A fair random walk starts at 0 and stops as soon as it reaches <strong>+9</strong> or <strong>−1</strong>. How likely is it to reach +9 first? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Merk sie dir – in wenigen Karten rechnest du die genaue Antwort aus.',
            'Your estimate: <strong>' + v + '%</strong>. Remember it – in a few cards you’ll work out the exact answer.');
        }
      },
      {
        type: 'choice',
        given: L(T`Faire Irrfahrt: Start bei 0, jeder Schritt \(+1\) oder \(-1\), je mit Wahrscheinlichkeit \(\tfrac12\); sie stoppt, sobald sie eine der beiden Grenzen erreicht.`,
          T`Fair random walk: start at 0, each step \(+1\) or \(-1\), each with probability \(\tfrac12\); it stops as soon as it reaches one of the two bounds.`),
        body: L('<p>Zum Aufwärmen: Grenzen bei <strong>+3</strong> und <strong>−3</strong>. Wie wahrscheinlich erreicht die Irrfahrt zuerst +3?</p>',
          '<p>To warm up: bounds at <strong>+3</strong> and <strong>−3</strong>. How likely is the walk to reach +3 first?</p>'),
        options: [
          { value: 'half', label: T`\(\tfrac12\)` },
          { value: 'third', label: T`\(\tfrac13\)`, why: L('Beide Grenzen sind gleich weit weg, und die Münze ist fair – keine Seite ist bevorzugt.', 'Both bounds are equally far away, and the coin is fair – neither side is favoured.') },
          { value: 'sure', label: L('Sicher – irgendwann kommt sie hin', 'Certain – it gets there eventually'), why: L('Sie kann vorher bei −3 ankommen und stoppen.', 'It can reach −3 first and stop.') }
        ],
        answer: 'half',
        layout: 'grid',
        explain: L(T`<p>Aus Symmetrie: \(\tfrac12\). Spannend wird es bei ungleichen Abständen.</p>`, T`<p>By symmetry: \(\tfrac12\). It gets interesting with unequal distances.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt Grenzen bei <strong>+1</strong> und <strong>−2</strong>. Sei p die Wahrscheinlichkeit, zuerst +1 zu erreichen. Das faire Spiel bleibt beim Stoppen fair: \(E[S_\tau] = 0\), also</p>\[p \cdot 1 + (1 - p) \cdot (-2) = 0.\]<p>Wie groß ist p?</p>`,
          T`<p>Now bounds at <strong>+1</strong> and <strong>−2</strong>. Let p be the probability of reaching +1 first. The fair game stays fair when stopped: \(E[S_\tau] = 0\), so</p>\[p \cdot 1 + (1 - p) \cdot (-2) = 0.\]<p>What is p?</p>`),
        answer: ruinP(2, 1),
        answerText: L('2/3 ≈ 0,667', '2/3 ≈ 0.667'),
        mistakes: [
          { value: ruinP(1, 2), message: L('Das ist die Wahrscheinlichkeit für −2. Die nähere Grenze +1 wird öfter zuerst erreicht.', 'That is the probability of −2. The nearer bound +1 is reached first more often.') },
          { value: 0.5, message: L('Die Grenzen sind nicht gleich weit entfernt.', 'The bounds are not equally far away.') }
        ],
        scaffold: {
          body: L(T`<p>Multipliziere aus: \(p - 2(1 - p) = 0\). Was ergibt sich?</p>`, T`<p>Expand: \(p - 2(1 - p) = 0\). What do you get?</p>`),
          options: [
            { value: 'a', label: T`\(3p = 2\)` },
            { value: 'b', label: T`\(-p = 2\)`, why: L(T`Achtung: \(-2 \cdot (-p) = +2p\).`, T`Careful: \(-2 \cdot (-p) = +2p\).`) },
            { value: 'c', label: T`\(p = 2\)`, why: L('Eine Wahrscheinlichkeit ist höchstens 1. Fasse die p-Terme zusammen.', 'A probability is at most 1. Collect the p terms.') }
          ],
          answer: 'a',
          explain: L(T`\(p - 2 + 2p = 3p - 2 = 0\), also \(3p = 2\).`, T`\(p - 2 + 2p = 3p - 2 = 0\), so \(3p = 2\).`)
        },
        explain: L(T`<p>\(p = \tfrac23\). Die nähere Grenze gewinnt öfter – genau so oft, dass das Spiel fair bleibt: \(\tfrac23 \cdot 1 - \tfrac13 \cdot 2 = 0\).</p><p>Optionales Stoppen gilt hier, obwohl die Zeit keine feste Obergrenze hat: Bis zum Stopp bleibt die Irrfahrt zwischen −2 und +1, nichts kann davonlaufen.</p>`,
          T`<p>\(p = \tfrac23\). The nearer bound wins more often – exactly so often that the game stays fair: \(\tfrac23 \cdot 1 - \tfrac13 \cdot 2 = 0\).</p><p>Optional stopping applies here although time has no fixed limit: until it stops, the walk stays between −2 and +1, so nothing can run away.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Allgemein: Grenzen bei \(+b\) und \(-a\) mit a, b > 0. Aus \(p \cdot b + (1 - p) \cdot (-a) = 0\) folgt …</p>`,
          T`<p>In general: bounds at \(+b\) and \(-a\) with a, b > 0. From \(p \cdot b + (1 - p) \cdot (-a) = 0\) it follows that …</p>`),
        options: [
          { value: 'ab', label: T`\(p = \dfrac{a}{a+b}\)` },
          { value: 'ba', label: T`\(p = \dfrac{b}{a+b}\)`, why: L(T`Prüfe mit \(a = 2,\ b = 1\): Das ergäbe \(\tfrac13\) statt \(\tfrac23\).`, T`Check with \(a = 2,\ b = 1\): that would give \(\tfrac13\) instead of \(\tfrac23\).`) },
          { value: 'half', label: T`\(p = \tfrac12\)`, why: L('Nur bei a = b. Sonst wird die nähere Grenze öfter zuerst erreicht.', 'Only if a = b. Otherwise the nearer bound is reached first more often.') }
        ],
        answer: 'ab',
        explain: L(T`<p>\(pb - a + pa = 0 \Rightarrow p = \tfrac{a}{a+b}\). Das ist der <strong>Ruin des Spielers</strong>: Mit a € Kapital und dem Ziel, b € zu gewinnen, erreichst du das Ziel mit Wahrscheinlichkeit \(\tfrac{a}{a+b}\) – und bist mit \(\tfrac{b}{a+b}\) pleite.</p>`,
          T`<p>\(pb - a + pa = 0 \Rightarrow p = \tfrac{a}{a+b}\). This is <strong>gambler’s ruin</strong>: with €a of capital and the goal of winning €b, you reach the goal with probability \(\tfrac{a}{a+b}\) – and go broke with \(\tfrac{b}{a+b}\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Prüfe die Formel: Stelle a und b ein und lass viele Irrfahrten laufen. Die untere Kurve zeigt, welcher Anteil der Läufe zuerst \(+b\) erreicht hat. Mindestens 300 Läufe.</p>`,
          T`<p>Check the formula: set a and b and let many walks run. The lower curve shows the share of runs that reached \(+b\) first. At least 300 runs.</p>`),
        widget: ruinSim,
        explain: L(T`<p>Der Anteil pendelt sich bei \(\tfrac{a}{a+b}\) ein. Achte auch auf die mittlere Dauer – sie kommt gleich dran.</p>`,
          T`<p>The share settles at \(\tfrac{a}{a+b}\). Also keep an eye on the mean duration – it comes up shortly.</p>`)
      },
      {
        type: 'number',
        given: L(T`Faire Irrfahrt: Start bei 0, jeder Schritt \(+1\) oder \(-1\), je mit Wahrscheinlichkeit \(\tfrac12\); sie stoppt, sobald sie eine der beiden Grenzen erreicht.`,
          T`Fair random walk: start at 0, each step \(+1\) or \(-1\), each with probability \(\tfrac12\); it stops as soon as it reaches one of the two bounds.`),
        body: L(T`<p>Zurück zur Schätzung vom Anfang: Grenzen +9 und −1, also \(b = 9\) und \(a = 1\). Wie wahrscheinlich erreicht die Irrfahrt zuerst +9? (Du kannst es im Simulator einstellen.)</p>`,
          T`<p>Back to the estimate from the start: bounds +9 and −1, so \(b = 9\) and \(a = 1\). How likely is the walk to reach +9 first? (You can set it in the simulator.)</p>`),
        answer: ruinP(1, 9),
        answerText: L('1/10 = 0,1', '1/10 = 0.1'),
        hint: L(T`\(p = \tfrac{a}{a+b}\), wobei a der Abstand zur unteren Grenze ist.`, T`\(p = \tfrac{a}{a+b}\), where a is the distance to the lower bound.`),
        mistakes: [
          { value: ruinP(9, 1), message: L('Das ist die Wahrscheinlichkeit, zuerst −1 zu erreichen. Die nahe Grenze −1 gewinnt meistens.', 'That is the probability of reaching −1 first. The near bound −1 wins most of the time.') },
          { value: 0.5, message: L('Die Grenzen sind sehr ungleich weit entfernt.', 'The bounds are very unequally far away.') }
        ],
        explain: L(T`<p>\(\tfrac{1}{1 + 9} = ${tex(ruinP(1, 9))}\). Vergleiche mit deiner Schätzung. Fair heißt hier: In 9 von 10 Fällen verlierst du 1, in 1 von 10 gewinnst du 9 – im Mittel 0.</p>`,
          T`<p>\(\tfrac{1}{1 + 9} = ${tex(ruinP(1, 9))}\). Compare with your estimate. Fair here means: in 9 out of 10 cases you lose 1, in 1 out of 10 you win 9 – on average 0.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie lange dauert es bis zum Stopp? Hier hilft das Martingal \(S_n^2 - n\) aus Lektion 3: Optionales Stoppen liefert \(E[S_\tau^2 - \tau] = 0\), also \(E[\tau] = E[S_\tau^2]\).</p><p>Grenzen +1 und −2 (mit \(p = \tfrac23\)): Wie groß ist \(E[S_\tau^2]\)?</p>`,
          T`<p>How long does it take until the walk stops? The martingale \(S_n^2 - n\) from lesson 3 helps: optional stopping gives \(E[S_\tau^2 - \tau] = 0\), so \(E[\tau] = E[S_\tau^2]\).</p><p>Bounds +1 and −2 (with \(p = \tfrac23\)): what is \(E[S_\tau^2]\)?</p>`),
        answer: ruinP(2, 1) * 1 + ruinP(1, 2) * 4,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 0, message: L(T`Das ist \(E[S_\tau]\). Hier wird erst quadriert, dann gemittelt.`, T`That is \(E[S_\tau]\). Here you square first, then average.`) },
          { value: 2.5, message: L('Gewichte mit den Wahrscheinlichkeiten 2/3 und 1/3, nicht je mit 1/2.', 'Weight with the probabilities 2/3 and 1/3, not 1/2 each.') },
          { value: 3, message: L(T`Quadriere auch den Wert an der unteren Grenze: \((-2)^2 = 4\).`, T`Square the value at the lower bound too: \((-2)^2 = 4\).`) }
        ],
        scaffold: {
          body: L(T`<p>Welche Werte nimmt \(S_\tau^2\) an, und wie wahrscheinlich?</p>`, T`<p>Which values does \(S_\tau^2\) take, and how likely?</p>`),
          options: [
            { value: 'a', label: L(T`\(1\) mit \(\tfrac23\), \(4\) mit \(\tfrac13\)`, T`\(1\) with \(\tfrac23\), \(4\) with \(\tfrac13\)`) },
            { value: 'b', label: L(T`\(1\) mit \(\tfrac13\), \(4\) mit \(\tfrac23\)`, T`\(1\) with \(\tfrac13\), \(4\) with \(\tfrac23\)`), why: L('Die Grenze +1 wird mit Wahrscheinlichkeit 2/3 zuerst erreicht.', 'The bound +1 is reached first with probability 2/3.') },
            { value: 'c', label: L(T`\(1\) mit \(\tfrac23\), \(-2\) mit \(\tfrac13\)`, T`\(1\) with \(\tfrac23\), \(-2\) with \(\tfrac13\)`), why: L('Quadriere auch den Wert an der unteren Grenze.', 'Square the value at the lower bound too.') }
          ],
          answer: 'a',
          explain: L(T`Genau: \(S_\tau = 1\) oder \(S_\tau = -2\).`, T`Exactly: \(S_\tau = 1\) or \(S_\tau = -2\).`)
        },
        explain: L(T`<p>\(\tfrac23 \cdot 1 + \tfrac13 \cdot 4 = 2\). Das Spiel dauert also im Mittel 2 Schritte – und \(2 = a \cdot b\) mit \(a = 2,\ b = 1\).</p>`,
          T`<p>\(\tfrac23 \cdot 1 + \tfrac13 \cdot 4 = 2\). So the game lasts 2 steps on average – and \(2 = a \cdot b\) with \(a = 2,\ b = 1\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Allgemein ist \(S_\tau^2 = b^2\) mit Wahrscheinlichkeit \(\tfrac{a}{a+b}\) und \(a^2\) mit \(\tfrac{b}{a+b}\). Was ergibt sich für die mittlere Dauer \(E[\tau]\)?</p>`,
          T`<p>In general \(S_\tau^2 = b^2\) with probability \(\tfrac{a}{a+b}\) and \(a^2\) with \(\tfrac{b}{a+b}\). What does that give for the mean duration \(E[\tau]\)?</p>`),
        options: [
          { value: 'ab', label: T`\(a \cdot b\)` },
          { value: 'sum', label: T`\(a + b\)`, why: L(T`Prüfe mit \(a = 2,\ b = 1\): Das ergäbe 3 statt 2.`, T`Check with \(a = 2,\ b = 1\): that would give 3 instead of 2.`) },
          { value: 'sq', label: T`\((a + b)^2\)`, why: L(T`Prüfe mit \(a = 2,\ b = 1\): Das ergäbe 9 statt 2.`, T`Check with \(a = 2,\ b = 1\): that would give 9 instead of 2.`) }
        ],
        answer: 'ab',
        layout: 'grid',
        explain: L(T`<p>\(\tfrac{a b^2 + b a^2}{a+b} = \tfrac{ab(a+b)}{a+b} = ab\). Beispiel \(a = 99,\ b = 1\): Du erreichst +1 mit 99 % – brauchst dafür aber im Mittel 99 Runden und verlierst in 1 % der Fälle 99 €. Lässt du a immer größer werden, landest du bei der unbegrenzten Strategie aus Lektion 4.</p>`,
          T`<p>\(\tfrac{a b^2 + b a^2}{a+b} = \tfrac{ab(a+b)}{a+b} = ab\). Example \(a = 99,\ b = 1\): you reach +1 with 99% – but need 99 rounds on average and lose €99 in 1% of cases. Let a grow without limit and you arrive at the unbounded strategy from lesson 4.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Market Maker startet mit Inventar 0. Jeder Fill ändert es um ±1 Stück, Käufe und Verkäufe gleich wahrscheinlich. Sein Risikolimit liegt bei ±' + LIMIT + ' Stück: Dort hört er auf, diese Seite zu quoten. Wie viele Fills dauert es im Mittel, bis er ein Limit erreicht?</p>',
          '<p>A market maker starts with inventory 0. Each fill changes it by ±1 unit, buys and sells equally likely. His risk limit is ±' + LIMIT + ' units: there he stops quoting that side. How many fills does it take on average until he hits a limit?</p>'),
        answer: LIMIT * LIMIT,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 2 * LIMIT, message: L(T`Die Dauer ist \(a \cdot b\), nicht \(a + b\).`, T`The duration is \(a \cdot b\), not \(a + b\).`) },
          { value: LIMIT, message: L(T`So schnell ginge es nur, wenn jeder Fill in dieselbe Richtung ginge. Die Dauer ist \(a \cdot b\).`, T`It would only be that fast if every fill went the same way. The duration is \(a \cdot b\).`) }
        ],
        explain: L(T`<p>\(a \cdot b = ${LIMIT} \cdot ${LIMIT} = ${LIMIT * LIMIT}\) Fills. Echtes Inventar ist allerdings keine faire Irrfahrt: Market Maker verschieben ihre Quotes so, dass es zur 0 zurückdriftet – ein Modell dafür folgt in Level 8.</p>`,
          T`<p>\(a \cdot b = ${LIMIT} \cdot ${LIMIT} = ${LIMIT * LIMIT}\) fills. Real inventory is not a fair walk, though: market makers shift their quotes so that it drifts back towards 0 – a model for this follows in level 8.</p>`)
      },
      {
        type: 'number',
        given: L('Jeder Fill ändert das Inventar des Market Makers um ±1 Stück, Käufe und Verkäufe gleich wahrscheinlich; an einem Limit hört er auf, diese Seite zu quoten.',
          'Each fill changes the market maker’s inventory by ±1 unit, buys and sells equally likely; at a limit he stops quoting that side.'),
        body: L('<p>Derselbe Market Maker steht schon bei Inventar <strong>+' + START + '</strong>. Wie wahrscheinlich erreicht er das Limit +' + LIMIT + ' vor dem Limit −' + LIMIT + '?</p>',
          '<p>The same market maker is already at inventory <strong>+' + START + '</strong>. How likely does he hit the limit +' + LIMIT + ' before the limit −' + LIMIT + '?</p>'),
        answer: ruinP(LIMIT + START, LIMIT - START),
        answerText: L('7/10 = 0,7', '7/10 = 0.7'),
        mistakes: [
          { value: ruinP(LIMIT - START, LIMIT + START), message: L('Vertauscht: Das obere Limit ist näher und wird öfter zuerst erreicht.', 'Swapped: the upper limit is nearer and is hit first more often.') },
          { value: 0.5, message: L('Er startet nicht in der Mitte zwischen den Limits.', 'He does not start halfway between the limits.') }
        ],
        scaffold: {
          body: L('<p>Verschiebe alles so, dass er bei 0 startet. Wo liegen dann die Grenzen?</p>', '<p>Shift everything so that he starts at 0. Where are the bounds then?</p>'),
          options: [
            { value: 'a', label: L(T`\(+3\) und \(-7\)`, T`\(+3\) and \(-7\)`) },
            { value: 'b', label: L(T`\(+5\) und \(-5\)`, T`\(+5\) and \(-5\)`), why: L('Er startet aber nicht bei 0, sondern bei +2.', 'But he does not start at 0; he starts at +2.') },
            { value: 'c', label: L(T`\(+7\) und \(-3\)`, T`\(+7\) and \(-3\)`), why: L('Von +2 aus sind es nach oben nur 3 Stück bis zum Limit.', 'From +2 it is only 3 units up to the limit.') }
          ],
          answer: 'a',
          explain: L(T`Also \(b = 3\) und \(a = 7\).`, T`So \(b = 3\) and \(a = 7\).`)
        },
        explain: L(T`<p>\(\tfrac{a}{a+b} = \tfrac{7}{10} = ${tex(ruinP(LIMIT + START, LIMIT - START))}\). Je näher das Inventar schon an einem Limit liegt, desto wahrscheinlicher wird genau dieses Limit getroffen – ein Grund, Inventar früh abzubauen.</p>`,
          T`<p>\(\tfrac{a}{a+b} = \tfrac{7}{10} = ${tex(ruinP(LIMIT + START, LIMIT - START))}\). The closer the inventory already is to a limit, the more likely exactly that limit is hit – one reason to reduce inventory early.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Du hast 4 € und spielst das faire Münzspiel (±1 € pro Runde), bis du 6 € gewonnen hast oder pleite bist. Wie wahrscheinlich erreichst du dein Ziel?</p>',
          '<p>You have €4 and play the fair coin game (±€1 per round) until you have won €6 or gone broke. How likely are you to reach your goal?</p>'),
        answer: ruinP(4, 6),
        answerText: L('4/10 = 0,4', '4/10 = 0.4'),
        mistakes: [
          { value: ruinP(6, 4), message: L('Das ist die Wahrscheinlichkeit, pleitezugehen.', 'That is the probability of going broke.') },
          { value: 0.5, message: L('Ziel und Pleite sind nicht gleich weit entfernt.', 'The goal and ruin are not equally far away.') }
        ],
        explain: L(T`<p>\(a = 4\), \(b = 6\): \(\tfrac{4}{10} = ${tex(ruinP(4, 6))}\).</p>`, T`<p>\(a = 4\), \(b = 6\): \(\tfrac{4}{10} = ${tex(ruinP(4, 6))}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        given: L('Du hast 4 € und spielst das faire Münzspiel (±1 € pro Runde), bis du 6 € gewonnen hast oder pleite bist.',
          'You have €4 and play the fair coin game (±€1 per round) until you have won €6 or gone broke.'),
        body: L('<p>Wie viele Runden dauert dieses Spiel im Mittel?</p>', '<p>How many rounds does this game last on average?</p>'),
        answer: 4 * 6,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 10, message: L(T`Die mittlere Dauer ist \(a \cdot b\), nicht \(a + b\).`, T`The mean duration is \(a \cdot b\), not \(a + b\).`) },
          { value: 6, message: L('So schnell ginge es nur, wenn du jede Runde gewinnst.', 'It would only be that quick if you won every round.') }
        ],
        explain: L(T`<p>\(E[\tau] = a \cdot b = 4 \cdot 6 = 24\) Runden.</p>`, T`<p>\(E[\tau] = a \cdot b = 4 \cdot 6 = 24\) rounds.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Difficulty 1

  function walkPosition(rng) {
    const n = rng.int(5, 9);
    let seq = '';
    for (let i = 0; i < n; i += 1) seq += rng.bernoulli(0.5) ? 'K' : 'Z';
    const up = seq.split('').filter((c) => c === 'K').length;
    const down = n - up;
    const answer = up - down;
    return {
      prompt: L('<p>Eine Irrfahrt startet bei 0. Bei Kopf geht sie einen Schritt nach oben, bei Zahl einen nach unten. Die Münze zeigt ' + coinHtml(seq) + '. Wo steht die Irrfahrt danach?</p>',
        '<p>A random walk starts at 0. On heads it steps up by one, on tails down by one. The coin shows ' + coinHtml(seq) + '. Where is the walk afterwards?</p>'),
      answer,
      tol: INT,
      percentHint: false,
      hints: [L('Zähle die Schritte nach oben und nach unten.', 'Count the steps up and the steps down.')],
      solution: L(T`${up}-mal hoch, ${down}-mal runter: \(S_{${n}} = ${up} - ${down} = ${answer}\).`, T`${up} times up, ${down} times down: \(S_{${n}} = ${up} - ${down} = ${answer}\).`),
      mistakes: mistakesFor(answer, [
        { value: up, message: L('Die Schritte nach unten (Zahl) zählen negativ.', 'The steps down (tails) count negatively.') },
        { value: -answer, message: L('Vorzeichen vertauscht: Kopf geht nach oben.', 'Sign swapped: heads goes up.') }
      ], true)
    };
  }

  function walkSpread(rng) {
    const n = rng.pick([16, 25, 36, 49, 64, 81, 100, 144, 225, 400]);
    const r = Math.round(Math.sqrt(n));
    const sd = rng.bernoulli(0.5);
    const what = sd ? L(T`die Standardabweichung von \(S_{${n}}\)`, T`the standard deviation of \(S_{${n}}\)`) : T`\(\operatorname{Var}(S_{${n}})\)`;
    return {
      prompt: L(T`<p>Eine faire Irrfahrt macht ${n} unabhängige Schritte \(\pm 1\). Wie groß ist ${what}?</p>`, T`<p>A fair random walk takes ${n} independent steps \(\pm 1\). What is ${what}?</p>`),
      answer: sd ? r : n,
      tol: INT,
      percentHint: false,
      hints: [L(T`Jeder Schritt hat Varianz 1, und Varianzen unabhängiger Schritte addieren sich.`, T`Each step has variance 1, and the variances of independent steps add up.`)],
      solution: L(T`\(\operatorname{Var}(S_{${n}}) = ${n} \cdot 1 = ${n}\)` + (sd ? T`, also Standardabweichung \(\sqrt{${n}} = ${r}\).` : '.'),
        T`\(\operatorname{Var}(S_{${n}}) = ${n} \cdot 1 = ${n}\)` + (sd ? T`, so standard deviation \(\sqrt{${n}} = ${r}\).` : '.')),
      mistakes: sd
        ? [{ value: n, message: L('Das ist die Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the variance. The standard deviation is its square root.') },
          { value: n / 2, message: L('Die Schritte heben sich größtenteils auf – der typische Abstand wächst wie die Wurzel.', 'Most steps cancel – the typical distance grows like the square root.') }]
        : [{ value: r, message: L('Das ist die Standardabweichung. Gefragt ist die Varianz.', 'That is the standard deviation. The question asks for the variance.') },
          { value: n * n, message: L(T`Die Varianzen addieren sich: \(${n} \cdot 1\).`, T`The variances add: \(${n} \cdot 1\).`) }]
    };
  }

  function ruinBasic(rng) {
    const a = rng.int(1, 9);
    let b;
    do { b = rng.int(1, 9); } while (b === a); // equally far bounds would give ½ by symmetry alone
    const answer = ruinP(a, b);
    return {
      prompt: L(T`<p>Eine faire Irrfahrt startet bei 0 und stoppt, sobald sie \(+${b}\) oder \(-${a}\) erreicht. Wie wahrscheinlich erreicht sie zuerst \(+${b}\)?</p>`,
        T`<p>A fair random walk starts at 0 and stops as soon as it reaches \(+${b}\) or \(-${a}\). How likely is it to reach \(+${b}\) first?</p>`),
      answer,
      hints: [L(T`Ruin des Spielers: \(P(+b \text{ vor } -a) = \tfrac{a}{a+b}\).`, T`Gambler’s ruin: \(P(+b \text{ before } -a) = \tfrac{a}{a+b}\).`)],
      solution: T`\(\tfrac{${a}}{${a} + ${b}} = \tfrac{${a}}{${a + b}} ${eq(answer, 3)} ${tex(answer, 3)}\).`,
      mistakes: mistakesFor(answer, [
        { value: ruinP(b, a), message: L('Vertauscht: Die nähere Grenze wird öfter zuerst erreicht.', 'Swapped: the nearer bound is reached first more often.') },
        { value: 0.5, message: L('Nur bei gleich weit entfernten Grenzen ist es 1/2.', 'It is 1/2 only when both bounds are equally far away.') }
      ])
    };
  }

  function stopRuleChoice(rng) {
    const k = rng.int(2, 5);
    const m = rng.pick([10, 15, 20, 30]);
    const rules = [
      { ok: true, text: L('Hör auf, sobald du ' + k + ' € vorne liegst.', 'Stop as soon as you are €' + k + ' up.'),
        why: L('Ob du jetzt ' + k + ' € vorne liegst, siehst du am bisherigen Spiel.', 'Whether you are €' + k + ' up now you can see from the game so far.') },
      { ok: true, text: L('Hör nach genau ' + m + ' Runden auf.', 'Stop after exactly ' + m + ' rounds.'),
        why: L('Ein fester Zeitpunkt braucht keine Information über die Zukunft.', 'A fixed time needs no information about the future.') },
      { ok: true, text: L('Hör auf, sobald du ' + k + '-mal hintereinander verloren hast.', 'Stop as soon as you have lost ' + k + ' times in a row.'),
        why: L('Die letzten ' + k + ' Runden hast du schon gesehen.', 'You have already seen the last ' + k + ' rounds.') },
      { ok: true, text: L('Schließ die Position, sobald der Kurs ' + k + ' Ticks über dem Einstieg liegt, spätestens nach ' + m + ' Minuten.', 'Close the position as soon as the price is ' + k + ' ticks above the entry, after ' + m + ' minutes at the latest.'),
        why: L('Beide Bedingungen lassen sich jederzeit mit dem bisherigen Kursverlauf prüfen.', 'Both conditions can be checked at any time with the price path so far.') },
      { ok: false, text: L('Hör in der Runde auf, in der dein Gewinn unter den ersten ' + m + ' Runden am höchsten ist.', 'Stop in the round where your gain is highest among the first ' + m + ' rounds.'),
        why: L('Ob es der Höchststand war, zeigt sich erst nach Runde ' + m + '.', 'Whether it was the peak only shows after round ' + m + '.') },
      { ok: false, text: L('Hör eine Runde vor deinem ersten Verlust auf.', 'Stop one round before your first loss.'),
        why: L('Dafür müsstest du den Ausgang der nächsten Runde kennen.', 'For that you would need to know the outcome of the next round.') },
      { ok: false, text: L('Hör bei deinem letzten Besuch bei 0 vor Runde ' + m + ' auf.', 'Stop at your last visit to 0 before round ' + m + '.'),
        why: L('Ob es der letzte Besuch war, weißt du erst bei Runde ' + m + '.', 'Whether it was the last visit you only know at round ' + m + '.') },
      { ok: false, text: L('Schließ die Position, kurz bevor der Kurs um ' + k + ' Ticks fällt.', 'Close the position just before the price falls by ' + k + ' ticks.'),
        why: L('Dafür müsstest du den künftigen Kursverlauf kennen.', 'For that you would need to know the future price path.') }
    ];
    const r = rng.pick(rules);
    return {
      type: 'choice',
      prompt: L('<p>Ist diese Regel eine Stoppzeit, also ohne Blick in die Zukunft ausführbar?</p><p><strong>' + r.text + '</strong></p>',
        '<p>Is this rule a stopping time – that is, can it be carried out without looking into the future?</p><p><strong>' + r.text + '</strong></p>'),
      options: [
        r.ok ? { value: 'ok', label: L('Ja, erlaubt', 'Yes, allowed') } : { value: 'ok', label: L('Ja, erlaubt', 'Yes, allowed'), why: r.why },
        r.ok ? { value: 'no', label: L('Nein, sie braucht die Zukunft', 'No, it needs the future'), why: r.why } : { value: 'no', label: L('Nein, sie braucht die Zukunft', 'No, it needs the future') }
      ],
      answer: r.ok ? 'ok' : 'no',
      hints: [L('Kannst du in jeder Runde allein mit dem bisherigen Spielverlauf entscheiden, ob du jetzt aufhörst?', 'Can you decide in every round, using only the game so far, whether to stop now?')],
      solution: (r.ok ? L('Erlaubt. ', 'Allowed. ') : L('Verboten. ', 'Forbidden. ')) + r.why
    };
  }

  // Difficulty 2

  function pathProbability(rng) {
    const n = rng.int(3, 8);
    const ks = range(-(n - 2), n - 2, 2);
    const k = rng.pick(ks);
    const u = (n + k) / 2;
    const ways = binom(n, u);
    const total = Math.pow(2, n);
    const answer = ways / total;
    return {
      prompt: L(T`<p>Wie wahrscheinlich steht eine faire Irrfahrt nach ${n} Schritten bei \(${k}\), also wie groß ist \(P(S_{${n}} = ${k})\)?</p>`,
        T`<p>How likely is a fair random walk to be at \(${k}\) after ${n} steps – that is, what is \(P(S_{${n}} = ${k})\)?</p>`),
      answer,
      hints: [
        L(T`Wie viele der ${n} Schritte müssen nach oben gehen, damit die Irrfahrt bei \(${k}\) landet?`, T`How many of the ${n} steps must go up for the walk to land at \(${k}\)?`),
        L(T`Es gibt \(\binom{${n}}{${u}}\) solche Wege von \(2^{${n}}\).`, T`There are \(\binom{${n}}{${u}}\) such paths out of \(2^{${n}}\).`)
      ],
      solution: L(T`${u}-mal hoch, ${n - u}-mal runter: \(\binom{${n}}{${u}} = ${ways}\) von \(2^{${n}} = ${total}\) Wegen, also \(\tfrac{${ways}}{${total}} ${eq(answer, 4)} ${tex(answer, 4)}\).`,
        T`${u} times up, ${n - u} times down: \(\binom{${n}}{${u}} = ${ways}\) of \(2^{${n}} = ${total}\) paths, so \(\tfrac{${ways}}{${total}} ${eq(answer, 4)} ${tex(answer, 4)}\).`),
      mistakes: mistakesFor(answer, [
        { value: 1 / total, message: L('Nicht nur ein Weg führt dorthin – zähle alle mit der richtigen Zahl von Schritten nach oben.', 'Not just one path leads there – count all with the right number of up-steps.') },
        { value: 1 / (n + 1), message: L('Die möglichen Endpositionen sind nicht gleich wahrscheinlich.', 'The possible end positions are not equally likely.') }
      ])
    };
  }

  function biasedDrift(rng) {
    const p = rng.pick([0.3, 0.35, 0.4, 0.45, 0.55, 0.6, 0.65, 0.7]);
    const d = Math.round((2 * p - 1) * 100) / 100;
    const kind = rng.pick(['next', 'mean', 'comp']);
    const intro = L(T`<p>Eine gezinkte Irrfahrt geht mit Wahrscheinlichkeit \(${tex(p)}\) einen Schritt nach oben und sonst einen nach unten.`,
      T`<p>A biased random walk steps up with probability \(${tex(p)}\) and down otherwise.`);
    const stepText = T`\(E[X] = ${tex(p)} \cdot 1 + ${tex(Math.round((1 - p) * 100) / 100)} \cdot (-1) = ${tex(d)}\)`;
    const hints = [L('Berechne zuerst den erwarteten Schritt.', 'First calculate the expected step.')];
    if (kind === 'next') {
      const s = rng.int(-5, 8);
      const answer = Math.round((s + d) * 100) / 100;
      return {
        prompt: intro + L(T` Sie steht bei \(S_n = ${s}\). Wie groß ist \(E[S_{n+1} \mid \mathcal F_n]\)?</p>`, T` It is at \(S_n = ${s}\). What is \(E[S_{n+1} \mid \mathcal F_n]\)?</p>`),
        answer,
        percentHint: false,
        hints,
        solution: stepText + T`, \(E[S_{n+1} \mid \mathcal F_n] = ${s} ${plusTex(d)} = ${tex(answer)}\).`,
        mistakes: mistakesFor(answer, [
          { value: s, message: L('Die Münze ist gezinkt – der erwartete Schritt ist nicht 0.', 'The coin is biased – the expected step is not 0.') },
          { value: s + p, message: L('Der Schritt nach unten zählt −1 und gehört in den Erwartungswert.', 'The step down counts −1 and belongs in the expectation.') }
        ])
      };
    }
    if (kind === 'mean') {
      const m = rng.pick([10, 20, 50, 100]);
      const answer = Math.round(m * d * 100) / 100;
      return {
        prompt: intro + L(T` Sie startet bei 0. Wie groß ist \(E[S_{${m}}]\)?</p>`, T` It starts at 0. What is \(E[S_{${m}}]\)?</p>`),
        answer,
        percentHint: false,
        hints: hints.concat([L('Linearität: Die erwarteten Schritte addieren sich.', 'Linearity: the expected steps add up.')]),
        solution: stepText + T`, \(E[S_{${m}}] = ${m} \cdot ${tex(d)} = ${tex(answer)}\).`,
        mistakes: mistakesFor(answer, [
          { value: m * p, message: L('Das ist die erwartete Anzahl Schritte nach oben. Die Schritte nach unten ziehen ab.', 'That is the expected number of up-steps. The down-steps subtract.') },
          { value: 0, message: L('Die Münze ist gezinkt – die Irrfahrt driftet.', 'The coin is biased – the walk drifts.') }
        ])
      };
    }
    return {
      prompt: intro + L(T` Für welche Zahl c ist \(S_n - c\,n\) ein Martingal?</p>`, T` For which number c is \(S_n - c\,n\) a martingale?</p>`),
      answer: d,
      percentHint: false,
      hints: hints.concat([L('Ziehe genau die Drift pro Schritt ab.', 'Subtract exactly the drift per step.')]),
      solution: stepText + L(T`. Also \(c = ${tex(d)}\): Dann steigt \(c\,n\) pro Schritt genau um die Drift.`, T`. So \(c = ${tex(d)}\): then \(c\,n\) rises per step by exactly the drift.`),
      mistakes: mistakesFor(d, [
        { value: -d, message: L('Achte auf das Vorzeichen der Drift.', 'Watch the sign of the drift.') },
        { value: p, message: L('Der Schritt nach unten zählt −1 und gehört in den Erwartungswert.', 'The step down counts −1 and belongs in the expectation.') }
      ])
    };
  }

  function squareForecast(rng) {
    const n = rng.int(6, 15);
    const ks = range(-6, 6).filter((k) => ((k - n) % 2 + 2) % 2 === 0);
    const s = rng.pick(ks);
    const m = rng.int(1, 5);
    const answer = s * s + m;
    return {
      prompt: L(T`<p>Eine faire Irrfahrt steht bei \(S_{${n}} = ${s}\). Wie groß ist \(E[S_{${n + m}}^2 \mid \mathcal F_{${n}}]\)?</p>`,
        T`<p>A fair random walk is at \(S_{${n}} = ${s}\). What is \(E[S_{${n + m}}^2 \mid \mathcal F_{${n}}]\)?</p>`),
      answer,
      tol: INT,
      percentHint: false,
      hints: [
        L(T`\(S_n^2 - n\) ist ein Martingal.`, T`\(S_n^2 - n\) is a martingale.`),
        L(T`Also \(E[S_{${n + m}}^2 - ${n + m} \mid \mathcal F_{${n}}] = S_{${n}}^2 - ${n}\).`, T`So \(E[S_{${n + m}}^2 - ${n + m} \mid \mathcal F_{${n}}] = S_{${n}}^2 - ${n}\).`)
      ],
      solution: L(T`Das Quadrat steigt im Mittel um 1 pro Schritt: \(${sqTex(s)} + ${m} = ${answer}\). Formal: \(E[S_{${n + m}}^2 - ${n + m} \mid \mathcal F_{${n}}] = ${sqTex(s)} - ${n}\), also \(E[S_{${n + m}}^2 \mid \mathcal F_{${n}}] = ${s * s} - ${n} + ${n + m} = ${answer}\).`,
        T`The square rises by 1 per step on average: \(${sqTex(s)} + ${m} = ${answer}\). Formally: \(E[S_{${n + m}}^2 - ${n + m} \mid \mathcal F_{${n}}] = ${sqTex(s)} - ${n}\), so \(E[S_{${n + m}}^2 \mid \mathcal F_{${n}}] = ${s * s} - ${n} + ${n + m} = ${answer}\).`),
      mistakes: mistakesFor(answer, [
        { value: s * s, message: L(T`\(S_n^2\) ist kein Martingal – es steigt im Mittel um 1 pro Schritt.`, T`\(S_n^2\) is not a martingale – it rises by 1 per step on average.`) },
        { value: s * s - n, message: L(T`Das ist der Wert des Martingals \(S_n^2 - n\). Gefragt ist \(S^2\) selbst.`, T`That is the value of the martingale \(S_n^2 - n\). The question asks for \(S^2\) itself.`) }
      ], true)
    };
  }

  function ruinTwoStep(rng) {
    const a = rng.int(2, 9);
    let b;
    do { b = rng.int(2, 9); } while (b === a); // goal as far as ruin: going broke would be ½ by symmetry alone
    const ruin = rng.bernoulli(0.5);
    const intro = L('<p>Du hast ' + a + ' € und spielst das faire Münzspiel (±1 € pro Runde), bis du ' + b + ' € gewonnen hast oder pleite bist.',
      '<p>You have €' + a + ' and play the fair coin game (±€1 per round) until you have won €' + b + ' or gone broke.');
    if (ruin) {
      const answer = ruinP(b, a);
      return {
        prompt: intro + L(' Wie wahrscheinlich gehst du <strong>pleite</strong>?</p>', ' How likely are you to go <strong>broke</strong>?</p>'),
        answer,
        hints: [L(T`Zuerst die Wahrscheinlichkeit, das Ziel zu erreichen: \(\tfrac{a}{a+b}\).`, T`First the probability of reaching the goal: \(\tfrac{a}{a+b}\).`), L('Pleite ist das Gegenereignis.', 'Going broke is the complement.')],
        solution: T`\(1 - \tfrac{${a}}{${a + b}} = \tfrac{${b}}{${a + b}} ${eq(answer, 3)} ${tex(answer, 3)}\).`,
        mistakes: mistakesFor(answer, [
          { value: ruinP(a, b), message: L('Das ist die Wahrscheinlichkeit, das Ziel zu erreichen.', 'That is the probability of reaching the goal.') },
          { value: 0.5, message: L('Ziel und Pleite sind nicht gleich weit entfernt.', 'The goal and ruin are not equally far away.') }
        ])
      };
    }
    return {
      prompt: intro + L(' Wie viele Runden dauert das Spiel im Mittel?</p>', ' How many rounds does the game last on average?</p>'),
      answer: a * b,
      tol: INT,
      percentHint: false,
      hints: [L(T`Die mittlere Dauer bis \(+b\) oder \(-a\) ist \(a \cdot b\).`, T`The mean duration until \(+b\) or \(-a\) is \(a \cdot b\).`)],
      solution: T`\(E[\tau] = ${a} \cdot ${b} = ${a * b}\).`,
      mistakes: mistakesFor(a * b, [
        { value: a + b, message: L(T`Die Dauer ist \(a \cdot b\), nicht \(a + b\).`, T`The duration is \(a \cdot b\), not \(a + b\).`) },
        { value: Math.min(a, b), message: L('So schnell ginge es nur, wenn alle Runden in dieselbe Richtung gingen.', 'It would only be that quick if all rounds went the same way.') }
      ], true)
    };
  }

  // Difficulty 3

  function inventoryLimits(rng) {
    const lim = rng.int(3, 8);
    let q;
    do { q = rng.int(-(lim - 1), lim - 1); } while (q === 0); // from the middle, the answer would be ½ (or lim²) by symmetry alone
    const a = lim + q;
    const b = lim - q;
    const intro = L('<p>Das Inventar eines Market Makers ändert sich mit jedem Fill um ±1 Stück, Käufe und Verkäufe gleich wahrscheinlich. Seine Limits liegen bei +' + lim + ' und −' + lim + ' Stück, und er steht gerade bei ' + signed(q) + '.',
      '<p>A market maker’s inventory changes by ±1 unit with each fill, buys and sells equally likely. His limits are +' + lim + ' and −' + lim + ' units, and he is currently at ' + signed(q) + '.');
    const shift = L(T`Verschoben auf den Start 0: obere Grenze \(b = ${b}\), untere \(-a\) mit \(a = ${a}\).`, T`Shifted to start at 0: upper bound \(b = ${b}\), lower \(-a\) with \(a = ${a}\).`);
    if (rng.bernoulli(0.5)) {
      const answer = ruinP(a, b);
      return {
        prompt: intro + L(' Wie wahrscheinlich erreicht er das Limit +' + lim + ' vor dem Limit −' + lim + '?</p>', ' How likely is he to hit the limit +' + lim + ' before the limit −' + lim + '?</p>'),
        answer,
        hints: [L('Verschiebe so, dass er bei 0 startet.', 'Shift so that he starts at 0.'), L(T`Dann gilt \(P = \tfrac{a}{a+b}\).`, T`Then \(P = \tfrac{a}{a+b}\).`)],
        solution: shift + T` \(\tfrac{${a}}{${a + b}} ${eq(answer, 3)} ${tex(answer, 3)}\).`,
        mistakes: mistakesFor(answer, [
          { value: ruinP(b, a), message: L('Vertauscht: Das nähere Limit wird öfter zuerst erreicht.', 'Swapped: the nearer limit is hit first more often.') },
          { value: 0.5, message: L('Er startet nicht in der Mitte zwischen den Limits.', 'He does not start halfway between the limits.') }
        ])
      };
    }
    return {
      prompt: intro + L(' Wie viele Fills dauert es im Mittel, bis er eines der Limits erreicht?</p>', ' How many fills does it take on average until he hits one of the limits?</p>'),
      answer: a * b,
      tol: INT,
      percentHint: false,
      hints: [L('Verschiebe so, dass er bei 0 startet.', 'Shift so that he starts at 0.'), L(T`Die mittlere Dauer ist \(a \cdot b\).`, T`The mean duration is \(a \cdot b\).`)],
      solution: shift + T` \(E[\tau] = ${a} \cdot ${b} = ${a * b}\).`,
      mistakes: mistakesFor(a * b, [
        { value: lim * lim, message: L('Das gilt nur beim Start in der Mitte. Er steht aber bei ' + signed(q) + '.', 'That only holds when starting in the middle. But he is at ' + signed(q) + '.') },
        { value: a + b, message: L(T`Die Dauer ist \(a \cdot b\), nicht \(a + b\).`, T`The duration is \(a \cdot b\), not \(a + b\).`) }
      ], true)
    };
  }

  function gcd(x, y) {
    return y ? gcd(y, x % y) : x;
  }

  function ruinBackwards(rng) {
    let a;
    let b;
    // a and b share a factor, so that the reduced probability does not show a and a + b directly (6/7 would give away a = 6).
    do {
      a = rng.int(1, 9);
      b = rng.int(1, 9);
    } while (a === b || gcd(a, b) === 1);
    const g = gcd(a, a + b);
    const P = a / g;
    const Q = (a + b) / g;
    const pTex = T`\tfrac{${P}}{${Q}}`;
    const askB = rng.bernoulli(0.5);
    if (askB) {
      return {
        prompt: L(T`<p>Du startest mit ${a} € im fairen Münzspiel (±1 € pro Runde). Welches Gewinnziel b € erreichst du mit Wahrscheinlichkeit genau \(${pTex}\), bevor du pleite bist?</p>`,
          T`<p>You start with €${a} in the fair coin game (±€1 per round). Which target gain €b do you reach with probability exactly \(${pTex}\) before going broke?</p>`),
        answer: b,
        tol: INT,
        percentHint: false,
        hints: [L(T`Setze \(\tfrac{a}{a+b} = ${pTex}\) mit \(a = ${a}\).`, T`Set \(\tfrac{a}{a+b} = ${pTex}\) with \(a = ${a}\).`), L(T`Das ergibt \(a + b = a \cdot \tfrac{${Q}}{${P}}\).`, T`That gives \(a + b = a \cdot \tfrac{${Q}}{${P}}\).`)],
        solution: L(T`\(\tfrac{${a}}{${a} + b} = ${pTex} \Rightarrow ${a} + b = ${a} \cdot \tfrac{${Q}}{${P}} = ${a + b}\), also \(b = ${b}\).`,
          T`\(\tfrac{${a}}{${a} + b} = ${pTex} \Rightarrow ${a} + b = ${a} \cdot \tfrac{${Q}}{${P}} = ${a + b}\), so \(b = ${b}\).`),
        mistakes: mistakesFor(b, [
          { value: (a * P) / (Q - P), message: L(T`Die Wahrscheinlichkeit für das Ziel ist \(\tfrac{a}{a+b}\), nicht \(\tfrac{b}{a+b}\).`, T`The probability of the goal is \(\tfrac{a}{a+b}\), not \(\tfrac{b}{a+b}\).`) },
          { value: a + b, message: L(T`Das ist \(a + b\). Ziehe noch dein Startkapital ab.`, T`That is \(a + b\). Subtract your starting capital.`) }
        ], true)
      };
    }
    return {
      prompt: L(T`<p>Im fairen Münzspiel (±1 € pro Runde) willst du ${b} € gewinnen, bevor du pleite bist – mit Wahrscheinlichkeit genau \(${pTex}\). Mit wie viel Euro musst du starten?</p>`,
        T`<p>In the fair coin game (±€1 per round) you want to win €${b} before going broke – with probability exactly \(${pTex}\). How many euros must you start with?</p>`),
      answer: a,
      tol: INT,
      percentHint: false,
      hints: [L(T`Setze \(\tfrac{a}{a+b} = ${pTex}\) mit \(b = ${b}\).`, T`Set \(\tfrac{a}{a+b} = ${pTex}\) with \(b = ${b}\).`), L(T`Dann ist \(\tfrac{b}{a+b} = \tfrac{${Q - P}}{${Q}}\).`, T`Then \(\tfrac{b}{a+b} = \tfrac{${Q - P}}{${Q}}\).`)],
      solution: L(T`\(\tfrac{${b}}{a + ${b}} = 1 - ${pTex} = \tfrac{${Q - P}}{${Q}} \Rightarrow a + ${b} = ${b} \cdot \tfrac{${Q}}{${Q - P}} = ${a + b}\), also \(a = ${a}\).`,
        T`\(\tfrac{${b}}{a + ${b}} = 1 - ${pTex} = \tfrac{${Q - P}}{${Q}} \Rightarrow a + ${b} = ${b} \cdot \tfrac{${Q}}{${Q - P}} = ${a + b}\), so \(a = ${a}\).`),
      mistakes: mistakesFor(a, [
        { value: (b * (Q - P)) / P, message: L(T`Die Wahrscheinlichkeit für das Ziel ist \(\tfrac{a}{a+b}\), nicht \(\tfrac{b}{a+b}\).`, T`The probability of the goal is \(\tfrac{a}{a+b}\), not \(\tfrac{b}{a+b}\).`) },
        { value: a + b, message: L(T`Das ist \(a + b\). Ziehe noch das Gewinnziel ab.`, T`That is \(a + b\). Subtract the target gain.`) }
      ], true)
    };
  }

  function sqrtTime(rng) {
    if (rng.bernoulli(0.5)) {
      const D = rng.int(5, 30);
      return {
        prompt: L('<p>Der Mittelkurs springt bei jeder Änderung um einen Tick nach oben oder unten, gleich wahrscheinlich und unabhängig. Nach wie vielen Änderungen beträgt die Standardabweichung der Kursänderung ' + D + ' Ticks?</p>',
          '<p>The mid-price jumps one tick up or down at every change, equally likely and independently. After how many changes is the standard deviation of the price change ' + D + ' ticks?</p>'),
        answer: D * D,
        tol: INT,
        percentHint: false,
        hints: [L(T`Nach n Änderungen ist die Standardabweichung \(\sqrt n\) Ticks.`, T`After n changes the standard deviation is \(\sqrt n\) ticks.`)],
        solution: L(T`\(\sqrt n = ${D} \Rightarrow n = ${D}^2 = ${D * D}\) Änderungen.`, T`\(\sqrt n = ${D} \Rightarrow n = ${D}^2 = ${D * D}\) changes.`),
        mistakes: mistakesFor(D * D, [
          { value: D, message: L('Die Streuung wächst wie die Wurzel, nicht linear: Du brauchst viel mehr Änderungen.', 'The spread grows like the square root, not linearly: you need far more changes.') },
          { value: 2 * D, message: L(T`Löse \(\sqrt n = ${D}\) durch Quadrieren.`, T`Solve \(\sqrt n = ${D}\) by squaring.`) }
        ], true)
      };
    }
    const s = rng.int(2, 9);
    const k = rng.pick([4, 9, 16, 25]);
    const r = Math.round(Math.sqrt(k));
    const n0 = rng.pick([10, 20, 30, 60]);
    return {
      prompt: L('<p>Die Kursänderungen pro Minute sind unabhängig, haben Mittelwert 0 und alle dieselbe Streuung. Nach ' + n0 + ' Minuten beträgt die Standardabweichung der gesamten Kursänderung ' + s + ' Ticks. Wie groß ist sie nach ' + k * n0 + ' Minuten?</p>',
        '<p>The price changes per minute are independent, have mean 0 and all the same spread. After ' + n0 + ' minutes the standard deviation of the total price change is ' + s + ' ticks. What is it after ' + k * n0 + ' minutes?</p>'),
      answer: s * r,
      tol: INT,
      percentHint: false,
      hints: [L('Die Varianzen addieren sich, die Standardabweichung wächst wie die Wurzel der Zeit.', 'The variances add up; the standard deviation grows like the square root of time.')],
      solution: L(T`${k}-mal so viel Zeit ergibt die \(\sqrt{${k}} = ${r}\)-fache Standardabweichung: \(${s} \cdot ${r} = ${s * r}\) Ticks.`,
        T`${k} times as much time gives \(\sqrt{${k}} = ${r}\) times the standard deviation: \(${s} \cdot ${r} = ${s * r}\) ticks.`),
      mistakes: mistakesFor(s * r, [
        { value: s * k, message: L('Die Standardabweichung wächst nicht linear mit der Zeit, sondern wie die Wurzel.', 'The standard deviation does not grow linearly with time but like the square root.') },
        { value: s * s * k, message: L('Das ist die Varianz. Gefragt ist die Standardabweichung.', 'That is the variance. The question asks for the standard deviation.') }
      ], true)
    };
  }

  function doubling(rng) {
    const askLoss = rng.bernoulli(0.5);
    const k = askLoss ? rng.int(3, 8) : rng.int(3, 6);
    const loss = Math.pow(2, k) - 1;
    const pLose = Math.pow(0.5, k);
    const stakes = range(0, k - 1).map((i) => Math.pow(2, i)).join(', ');
    const intro = L('<p>Verdopplungsstrategie im fairen Münzspiel: Einsätze ' + stakes + ' €, nach jedem Verlust wird verdoppelt, beim ersten Gewinn hörst du auf – höchstens ' + k + ' Runden.',
      '<p>Doubling strategy in the fair coin game: stakes €' + stakes + '; after each loss you double, at the first win you stop – at most ' + k + ' rounds.');
    const fair = L(T`Erwarteter Gewinn: \((1 - 2^{-${k}}) \cdot 1 - 2^{-${k}} \cdot ${loss} = 0\).`, T`Expected gain: \((1 - 2^{-${k}}) \cdot 1 - 2^{-${k}} \cdot ${loss} = 0\).`);
    if (askLoss) {
      return {
        prompt: intro + L(' Wie viel Euro verlierst du insgesamt, wenn alle ' + k + ' Runden verloren gehen?</p>', ' How many euros do you lose in total if all ' + k + ' rounds are lost?</p>'),
        answer: loss,
        tol: INT,
        percentHint: false,
        hints: [L('Addiere alle Einsätze.', 'Add up all the stakes.')],
        solution: T`\(${stakes.split(', ').join(' + ')} = ${loss}\). ` + fair,
        mistakes: mistakesFor(loss, [
          { value: loss + 1, message: L('Zähle die Einsätze genau zusammen – der nächste wäre erst ' + (loss + 1) + ' €.', 'Add the stakes exactly – the next one would only be ' + (loss + 1) + '.') },
          { value: Math.pow(2, k - 1), message: L('Das ist nur der letzte Einsatz.', 'That is only the last stake.') },
          { value: k, message: L('Der Einsatz verdoppelt sich jede Runde.', 'The stake doubles every round.') }
        ], true)
      };
    }
    const answer = 1 - pLose;
    return {
      prompt: intro + L(' Wie wahrscheinlich endest du mit +1 €?</p>', ' How likely do you end €1 up?</p>'),
      answer,
      hints: [L('Du verlierst nur, wenn alle Runden verloren gehen. Rechne über das Gegenereignis.', 'You only lose if all rounds are lost. Work via the complement.')],
      solution: T`\(1 - \left(\tfrac12\right)^{${k}} = 1 - \tfrac{1}{${Math.pow(2, k)}} ${eq(answer, 4)} ${tex(answer, 4)}\). ` + fair,
      mistakes: mistakesFor(answer, [
        { value: pLose, message: L('Das ist die Wahrscheinlichkeit, alle Runden zu verlieren.', 'That is the probability of losing all rounds.') },
        { value: 0.5, message: L('Du hast mehrere Versuche – mit jeder Runde wird ein Verlust unwahrscheinlicher.', 'You get several tries – with every round a loss becomes less likely.') }
      ])
    };
  }

  function stopAheadLosses(rng) {
    const m = rng.int(3, 8);
    const total = Math.pow(2, m);
    const win = Math.round(stopAheadWin(m) * total);
    const pWin = win / total;
    const answer = -pWin / (1 - pWin);
    return {
      prompt: L(T`<p>Strategie im fairen Münzspiel (±1 € pro Runde): Hör auf, sobald du 1 € vorne liegst – spätestens nach ${m} Runden. Du endest mit Wahrscheinlichkeit \(\tfrac{${win}}{${total}}\) bei +1 €. Wie groß ist das mittlere Ergebnis der <strong>übrigen</strong> Spiele, in Euro?</p>`,
        T`<p>Strategy in the fair coin game (±€1 per round): stop as soon as you are €1 up – after ${m} rounds at the latest. You end €1 up with probability \(\tfrac{${win}}{${total}}\). What is the average result of the <strong>other</strong> plays, in euros?</p>`),
      answer,
      percentHint: false,
      hints: [
        L('Die Stoppzeit ist begrenzt: Optionales Stoppen gibt einen erwarteten Gesamtgewinn von 0.', 'The stopping time is bounded: optional stopping gives an expected total gain of 0.'),
        L(T`Löse \(p \cdot 1 + (1 - p) \cdot x = 0\) nach x auf.`, T`Solve \(p \cdot 1 + (1 - p) \cdot x = 0\) for x.`)
      ],
      solution: L(T`\(\tfrac{${win}}{${total}} \cdot 1 + \tfrac{${total - win}}{${total}} \cdot x = 0 \Rightarrow x = -\tfrac{${win}}{${total - win}} ${eq(answer, 3)} ${tex(answer, 3)}\) €.`,
        T`\(\tfrac{${win}}{${total}} \cdot 1 + \tfrac{${total - win}}{${total}} \cdot x = 0 \Rightarrow x = -\tfrac{${win}}{${total - win}} ${eq(answer, 3)} ${tex(answer, 3)}\) euros.`),
      mistakes: mistakesFor(answer, [
        { value: -answer, message: L('Achte auf das Vorzeichen: Die übrigen Spiele enden mit Verlust oder bei 0.', 'Watch the sign: the other plays end with a loss or at 0.') },
        { value: -1, message: L('Die übrigen Spiele verlieren im Mittel mehr als 1 € – sonst wäre das Spiel nicht fair.', 'The other plays lose more than €1 on average – otherwise the game would not be fair.') },
        { value: -(1 - pWin) / pWin, message: L('Bruch umgedreht: Der Verlust gleicht den Gewinn aus, also x = −p/(1 − p).', 'Fraction upside down: the loss balances the gain, so x = −p/(1 − p).') }
      ])
    };
  }

  SL.registerPractice(AREA, 6, [
    { difficulty: 1, gen: walkPosition },
    { difficulty: 1, gen: walkSpread },
    { difficulty: 1, gen: ruinBasic },
    { difficulty: 1, gen: stopRuleChoice },
    { difficulty: 2, gen: pathProbability },
    { difficulty: 2, gen: biasedDrift },
    { difficulty: 2, gen: squareForecast },
    { difficulty: 2, gen: ruinTwoStep },
    { difficulty: 3, gen: inventoryLimits },
    { difficulty: 3, gen: ruinBackwards },
    { difficulty: 3, gen: sqrtTime },
    { difficulty: 3, gen: doubling },
    { difficulty: 3, gen: stopAheadLosses }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results; near misses (within 2 %) and repeats are left out, so that a rounded answer still counts.
    const distinct = (answer, list) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer)
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    const EXACT = { abs: 0.01, rel: 0 };
    const ASSUME = L('Jeder Fill ändert dein Inventar um ±1 Stück, Käufe und Verkäufe sind gleich wahrscheinlich (faire Irrfahrt).',
      'Each fill changes your inventory by ±1 share, with buys and sells equally likely (a fair random walk).');

    // Direct application: expected number of fills until a limit is hit.
    const mmFillsToLimit = (rng) => {
      const a = rng.int(2, 8);
      const b = rng.int(2, 8);
      const answer = a * b;
      return {
        prompt: L(T`<p>Du startest flach. ${ASSUME} Deine Risikolimits liegen bei \(-${a}\) und \(+${b}\) Stück: Dort hörst du auf, diese Seite zu quoten. Wie viele Fills dauert es im Mittel, bis du ein Limit erreichst?</p>`,
          T`<p>You start flat. ${ASSUME} Your risk limits are at \(-${a}\) and \(+${b}\) shares: there you stop quoting that side. How many fills does it take on average until you hit a limit?</p>`),
        answer,
        tol: EXACT,
        unit: L('Fills', 'fills'),
        percentHint: false,
        hints: [
          L(T`Ruin des Spielers: Mit Grenzen \(-a\) und \(+b\) ist \(E[\tau] = a \cdot b\).`, T`Gambler's ruin: with limits \(-a\) and \(+b\), \(E[\tau] = a \cdot b\).`)
        ],
        solution: L(T`\(E[\tau] = ${a} \cdot ${b} = ${answer}\) Fills – länger als der direkte Weg von ${Math.min(a, b)} Fills, weil die Irrfahrt hin und her pendelt.`,
          T`\(E[\tau] = ${a} \cdot ${b} = ${answer}\) fills – longer than the direct path of ${Math.min(a, b)} fills, because the walk swings back and forth.`),
        mistakes: distinct(answer, [
          { value: a + b, message: L('Die Irrfahrt läuft nicht geradeaus auf ein Limit zu. Die mittlere Dauer ist das Produkt a · b.', 'The walk does not head straight for a limit. The mean duration is the product a · b.') },
          { value: Math.min(a, b), message: L('So schnell geht es nur, wenn jeder Fill in dieselbe Richtung geht.', 'It is only that fast if every fill goes in the same direction.') }
        ])
      };
    };

    // Two steps: which limit is hit first, from a non-zero inventory?
    const mmWhichLimit = (rng) => {
      const Lim = rng.int(4, 8);
      const k = rng.int(1, Lim - 2);
      const answer = (k + Lim) / (2 * Lim);
      return {
        prompt: L(T`<p>${ASSUME} Deine Risikolimits liegen bei \(\pm ${Lim}\) Stück, und du stehst schon bei Inventar \(+${k}\). Wie wahrscheinlich erreichst du das Limit \(+${Lim}\) vor dem Limit \(-${Lim}\)?</p>`,
          T`<p>${ASSUME} Your risk limits are at \(\pm ${Lim}\) shares, and your inventory is already \(+${k}\). How likely are you to hit the limit \(+${Lim}\) before the limit \(-${Lim}\)?</p>`),
        answer,
        hints: [
          L(T`Verschiebe den Start auf 0: Die Grenzen liegen dann \(b = ${Lim - k}\) darüber und \(a = ${Lim + k}\) darunter.`, T`Shift the start to 0: the limits are then \(b = ${Lim - k}\) above and \(a = ${Lim + k}\) below.`),
          L(T`Faires Spiel bleibt fair: Die obere Grenze kommt mit \(\tfrac{a}{a+b}\) zuerst.`, T`A fair game stays fair: the upper limit comes first with probability \(\tfrac{a}{a+b}\).`)
        ],
        solution: L(T`\(\tfrac{a}{a+b} = \tfrac{${Lim + k}}{${2 * Lim}} \approx ${tex(answer, 3)}\). Je näher du schon an einem Limit stehst, desto eher triffst du genau dieses – ein Grund, Inventar früh abzubauen.`,
          T`\(\tfrac{a}{a+b} = \tfrac{${Lim + k}}{${2 * Lim}} \approx ${tex(answer, 3)}\). The closer you already are to a limit, the more likely you hit exactly that one – a reason to reduce inventory early.`),
        mistakes: distinct(answer, [
          { value: (Lim - k) / (2 * Lim), message: L('Vertauscht: Das ist die Chance, zuerst das untere Limit zu treffen.', 'Swapped: that is the chance of hitting the lower limit first.') },
          { value: 0.5, message: L('Du startest nicht in der Mitte: Das nähere Limit ist wahrscheinlicher.', 'You do not start in the middle: the nearer limit is more likely.') },
          { value: k / Lim, message: L(T`Der Abstand zum unteren Limit ist \(${Lim} + ${k}\), nicht \(${k}\).`, T`The distance to the lower limit is \(${Lim} + ${k}\), not \(${k}\).`) }
        ])
      };
    };

    // Small decision: how wide must the limits be?
    const mmLimitWidth = (rng) => {
      const N = rng.pick([20, 30, 40, 50, 60, 80, 90, 120, 150]);
      const answer = Math.ceil(Math.sqrt(N));
      return {
        prompt: L(T`<p>${ASSUME} Du startest flach und setzt symmetrische Limits bei \(\pm L\) Stück. Du willst im Mittel mindestens ${N} Fills quoten können, bevor ein Limit greift. Welches ist das kleinste ganze \(L\), das reicht?</p>`,
          T`<p>${ASSUME} You start flat and set symmetric limits at \(\pm L\) shares. You want to be able to quote for at least ${N} fills on average before a limit kicks in. What is the smallest whole \(L\) that is enough?</p>`),
        answer,
        tol: EXACT,
        unit: L('Stück', 'shares'),
        percentHint: false,
        hints: [
          L(T`Mit Grenzen \(\pm L\) ist die mittlere Dauer \(L \cdot L = L^2\) Fills.`, T`With limits \(\pm L\) the mean duration is \(L \cdot L = L^2\) fills.`),
          L(T`Gesucht ist das kleinste ganze \(L\) mit \(L^2 \ge ${N}\).`, T`You want the smallest whole \(L\) with \(L^2 \ge ${N}\).`)
        ],
        solution: L(T`\(\sqrt{${N}} \approx ${tex(Math.sqrt(N), 2)}\), also \(L = ${answer}\): \(${answer}^2 = ${answer * answer} \ge ${N}\), aber \(${answer - 1}^2 = ${(answer - 1) * (answer - 1)}\) reicht nicht. Doppelt so viele Fills brauchen nur \(\sqrt 2\)-mal so weite Limits.`,
          T`\(\sqrt{${N}} \approx ${tex(Math.sqrt(N), 2)}\), so \(L = ${answer}\): \(${answer}^2 = ${answer * answer} \ge ${N}\), but \(${answer - 1}^2 = ${(answer - 1) * (answer - 1)}\) is not enough. Twice as many fills need limits only \(\sqrt 2\) times as wide.`),
        mistakes: distinct(answer, [
          { value: answer - 1, message: L(T`Abgerundet: Mit diesem \(L\) ist \(L^2\) kleiner als ${N}.`, T`Rounded down: with this \(L\), \(L^2\) is less than ${N}.`) },
          { value: N / 2, message: L(T`Die Irrfahrt wandert nur wie \(\sqrt n\): Die mittlere Dauer ist \(L^2\), nicht \(2L\).`, T`The walk only wanders like \(\sqrt n\): the mean duration is \(L^2\), not \(2L\).`) },
          { value: N, message: L(T`Die mittlere Dauer bei \(\pm L\) ist \(L^2\), nicht \(L\).`, T`The mean duration with \(\pm L\) is \(L^2\), not \(L\).`) }
        ])
      };
    };

    SL.registerBridge(AREA, 6, {
      title: L('Wann erreicht dein Inventar das Limit?', 'When does your inventory hit its limit?'),
      summary: L('Vereinfacht ist dein Inventar eine Irrfahrt: Es streut wie √n, der Ruin des Spielers sagt dir, wann es ein Risikolimit erreicht, und kein Ausstiegstrick ersetzt den Spread.',
        'Simplified, your inventory is a random walk: it spreads like √n, gambler’s ruin tells you when it hits a risk limit, and no exit trick replaces the spread.'),
      situation: L(T`<p>Du startest flach. Jeder Fill ändert dein Inventar um ±1 Stück, Käufe und Verkäufe gleich wahrscheinlich. Bei ±5 Stück hörst du auf, diese Seite zu quoten. Wie viele Fills dauert es bis zu einem Limit? Und hilft die Regel „Position schließen, sobald sie 1 Tick im Plus ist“?</p>`,
        T`<p>You start flat. Each fill changes your inventory by ±1 share, buys and sells equally likely. At ±5 shares you stop quoting that side. How many fills does it take to hit a limit? And does the rule “close the position as soon as it is 1 tick in profit” help?</p>`),
      contributes: L(T`<p>Im Modell ist das Inventar eine faire Irrfahrt. Ohne Limit läge es nach 100 Fills typischerweise \(\sqrt{100} = 10\) Stück von 0 entfernt, obwohl es im Mittel bei 0 bleibt. Mit den Grenzen \(-a\) und \(+b\) liefert der Ruin des Spielers die mittlere Dauer \[E[\tau] = a \cdot b = 5 \cdot 5 = 25 \text{ Fills}.\] Und ist der Mittelkurs ein Martingal, bringt keine Stopp-Regel mit fester Zeitgrenze im Mittel einen Kursgewinn: Dein Vorteil muss aus dem Spread kommen.</p>`,
        T`<p>In the model the inventory is a fair random walk. Without a limit it would typically be \(\sqrt{100} = 10\) shares away from 0 after 100 fills, although it stays at 0 on average. With limits \(-a\) and \(+b\), gambler's ruin gives the mean duration \[E[\tau] = a \cdot b = 5 \cdot 5 = 25 \text{ fills}.\] And if the mid-price is a martingale, no stopping rule with a fixed time limit makes a price gain on average: your edge has to come from the spread.</p>`),
      later: L(T`<p>In Prozesse 7 wird die Irrfahrt zur Brownschen Bewegung, mit denselben Formeln für Treffwahrscheinlichkeiten. Im Avellaneda–Stoikov-Modell in Prozesse 8 verschieben sich deine Quotes gegen das Inventar: Aus der Irrfahrt wird ein Prozess, der zur 0 zurückgezogen wird.</p>`,
        T`<p>In Processes 7 the random walk becomes Brownian motion, with the same formulas for hitting probabilities. In the Avellaneda–Stoikov model in Processes 8 your quotes shift against your inventory: the random walk becomes a process that is pulled back to 0.</p>`),
      tasks: [mmFillsToLimit, mmWhichLimit, mmLimitWidth]
    });
  }
})(window.SL = window.SL || {});
